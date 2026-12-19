import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { club } from '@/features/club/api';
import { clubKeys } from '@/features/club/keys';
import {
  keepPhotoUntilUploaded,
  photoFingerprint,
  prepareCardPhoto,
  releasePendingPhoto,
} from '@/features/club/photos';
import { ClubError } from '@/features/club/repository';
import { captureEvent } from '@/lib/analytics';
import { isRecord } from '@/lib/guards';
import { queryClient } from '@/lib/query-client';
import { runInBackground } from '@/lib/tasks';

import { duplicateJob, failureKind, nextAttemptDelay, recoverJob, shouldRetry } from './retry';
import type { IntakeStage } from './retry';

const CONCURRENCY = 2;
const PERSIST_KEY = 'capture.intake';
const PERSIST_VERSION = 1;

export type IntakeJob = {
  id: string;
  organizationId: string;
  eventId: string;
  uri: string;
  source: 'camera' | 'library';
  stage: IntakeStage;
  error: string | null;
  cardId: string | null;
  sourceHash: string | null;
  attempts: number;
  nextAttemptAt: number | null;
};

type NewJob = Pick<IntakeJob, 'id' | 'organizationId' | 'eventId' | 'uri' | 'source'>;

type IntakeState = {
  jobs: IntakeJob[];
  enqueue: (jobs: NewJob[]) => void;
  patch: (id: string, change: Partial<IntakeJob>) => void;
  retryFailed: (eventId: string) => void;
  clearFinished: (eventId: string) => void;
};

function isFinished(job: IntakeJob): boolean {
  return job.stage === 'done' || job.stage === 'failed';
}

function isIntakeJob(value: unknown): value is IntakeJob {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.organizationId === 'string' &&
    typeof value.eventId === 'string' &&
    typeof value.uri === 'string' &&
    typeof value.stage === 'string'
  );
}

function storedJobs(persisted: unknown): IntakeJob[] {
  if (!isRecord(persisted) || !Array.isArray(persisted.jobs)) {
    return [];
  }
  return persisted.jobs.flatMap((job: unknown) =>
    isIntakeJob(job)
      ? [
          {
            ...job,
            sourceHash: job.sourceHash ?? null,
            attempts: job.attempts ?? 0,
            nextAttemptAt: job.nextAttemptAt ?? null,
          },
        ]
      : [],
  );
}

export const useIntake = create<IntakeState>()(
  persist(
    (set) => ({
      jobs: [],
      enqueue: (jobs) => {
        set((state) => ({
          jobs: [
            ...state.jobs,
            ...jobs.map((job) => ({
              ...job,
              uri: keepPhotoUntilUploaded(job.uri, job.id),
              stage: 'queued' as const,
              error: null,
              cardId: null,
              sourceHash: null,
              attempts: 0,
              nextAttemptAt: null,
            })),
          ],
        }));
      },
      patch: (id, change) => {
        set((state) => ({
          jobs: state.jobs.map((job) => (job.id === id ? { ...job, ...change } : job)),
        }));
      },
      retryFailed: (eventId) => {
        set((state) => ({
          jobs: state.jobs.map((job) =>
            job.eventId === eventId && job.stage === 'failed' && job.error !== 'duplicate-card'
              ? { ...job, stage: job.cardId ? 'reading' : 'queued', error: null, attempts: 0 }
              : job,
          ),
        }));
      },
      clearFinished: (eventId) => {
        set((state) => {
          const keep = state.jobs.filter((job) => job.eventId !== eventId || !isFinished(job));
          for (const job of state.jobs) {
            if (job.eventId === eventId && isFinished(job)) {
              releasePendingPhoto(job.uri);
            }
          }
          return { jobs: keep };
        });
      },
    }),
    {
      name: PERSIST_KEY,
      version: PERSIST_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ jobs: state.jobs }),
      merge: (persisted, initial) => ({
        ...initial,
        jobs: storedJobs(persisted).map(recoverJob),
      }),
      onRehydrateStorage: () => () => {
        pump();
      },
    },
  ),
);

let active = 0;
const running = new Set<string>();
let wakeTimer: ReturnType<typeof setTimeout> | null = null;

function describe(error: unknown): string {
  if (error instanceof ClubError) {
    return error.code;
  }
  return error instanceof Error ? error.message : 'failed';
}

async function refresh(eventId: string): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: clubKeys.scorecards(eventId) });
}

function current(id: string): IntakeJob | undefined {
  return useIntake.getState().jobs.find((job) => job.id === id);
}

async function upload(job: IntakeJob): Promise<string> {
  const { patch, jobs } = useIntake.getState();
  const sourceHash = job.sourceHash ?? (await photoFingerprint(job.uri));
  patch(job.id, { sourceHash });
  if (duplicateJob(jobs, { ...job, sourceHash })) {
    throw new ClubError('duplicate-card', 'This photo is already in the event.');
  }
  const prepared = await prepareCardPhoto(job.uri);
  const card = await club.addScorecard(job.organizationId, job.eventId, {
    id: job.id,
    uri: prepared,
    sourceHash,
  });
  patch(job.id, { cardId: card.id });
  captureEvent('card_captured', { source: job.source });
  await refresh(job.eventId);
  return card.id;
}

function scheduleWake(delay: number): void {
  if (wakeTimer) {
    clearTimeout(wakeTimer);
  }
  wakeTimer = setTimeout(() => {
    wakeTimer = null;
    pump();
  }, delay);
}

function handleFailure(job: IntakeJob, error: unknown): void {
  const { patch } = useIntake.getState();
  const reason = describe(error);
  const attempts = (current(job.id)?.attempts ?? job.attempts) + 1;
  if (shouldRetry(failureKind(error), attempts)) {
    const delay = nextAttemptDelay(attempts);
    patch(job.id, { stage: 'waiting', error: reason, attempts, nextAttemptAt: Date.now() + delay });
    scheduleWake(delay);
    return;
  }
  captureEvent('card_read_failed', { reason });
  patch(job.id, { stage: 'failed', error: reason, attempts, nextAttemptAt: null });
}

async function process(job: IntakeJob): Promise<void> {
  const { patch } = useIntake.getState();
  const startedAt = Date.now();
  try {
    const cardId = job.cardId ?? (await upload(job));
    patch(job.id, { stage: 'reading' });
    await club.readScorecard(cardId);
    captureEvent('card_read', { duration_ms: Date.now() - startedAt });
    patch(job.id, { stage: 'done', error: null, nextAttemptAt: null });
    releasePendingPhoto(job.uri);
  } catch (error) {
    handleFailure(job, error);
  } finally {
    await refresh(job.eventId);
  }
}

function nextRunnable(): IntakeJob | undefined {
  const now = Date.now();
  return useIntake
    .getState()
    .jobs.find(
      (job) =>
        job.stage === 'queued' ||
        (job.stage === 'reading' && job.cardId !== null && !running.has(job.id)) ||
        (job.stage === 'waiting' && (job.nextAttemptAt ?? 0) <= now),
    );
}

function pump(): void {
  while (active < CONCURRENCY) {
    const next = nextRunnable();
    if (!next || running.has(next.id)) {
      return;
    }
    active += 1;
    running.add(next.id);
    useIntake.getState().patch(next.id, { stage: next.cardId ? 'reading' : 'uploading' });
    void runInBackground(runJob(next));
  }
}

async function runJob(job: IntakeJob): Promise<void> {
  try {
    await process(job);
  } finally {
    active -= 1;
    running.delete(job.id);
    pump();
  }
}

function retryWaitingNow(): void {
  const { jobs, patch } = useIntake.getState();
  for (const job of jobs) {
    if (job.stage === 'waiting') {
      patch(job.id, { nextAttemptAt: Date.now() });
    }
  }
  pump();
}

AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    retryWaitingNow();
  }
});

export function resumeIntake(): void {
  pump();
}

export function retryFailedUploads(eventId: string): void {
  useIntake.getState().retryFailed(eventId);
  pump();
}

export function submitPhotos(
  organizationId: string,
  eventId: string,
  photos: { id: string; uri: string }[],
  source: IntakeJob['source'],
): void {
  useIntake
    .getState()
    .enqueue(photos.map((photo) => ({ ...photo, organizationId, eventId, source })));
  pump();
}
