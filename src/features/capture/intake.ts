import { create } from 'zustand';

import { club } from '@/features/club/api';
import { clubKeys } from '@/features/club/keys';
import { prepareCardPhoto } from '@/features/club/photos';
import { ClubError } from '@/features/club/repository';
import { captureEvent } from '@/lib/analytics';
import { queryClient } from '@/lib/query-client';
import { runInBackground } from '@/lib/tasks';

const CONCURRENCY = 2;

export type IntakeStage = 'queued' | 'uploading' | 'reading' | 'done' | 'failed';

export type IntakeJob = {
  id: string;
  organizationId: string;
  eventId: string;
  uri: string;
  source: 'camera' | 'library';
  stage: IntakeStage;
  error: string | null;
  cardId: string | null;
};

type IntakeState = {
  jobs: IntakeJob[];
  enqueue: (jobs: Omit<IntakeJob, 'stage' | 'error' | 'cardId'>[]) => void;
  patch: (id: string, change: Partial<IntakeJob>) => void;
  clearFinished: (eventId: string) => void;
};

export const useIntake = create<IntakeState>()((set) => ({
  jobs: [],
  enqueue: (jobs) => {
    set((state) => ({
      jobs: [
        ...state.jobs,
        ...jobs.map((job) => ({ ...job, stage: 'queued' as const, error: null, cardId: null })),
      ],
    }));
  },
  patch: (id, change) => {
    set((state) => ({
      jobs: state.jobs.map((job) => (job.id === id ? { ...job, ...change } : job)),
    }));
  },
  clearFinished: (eventId) => {
    set((state) => ({
      jobs: state.jobs.filter(
        (job) => job.eventId !== eventId || (job.stage !== 'done' && job.stage !== 'failed'),
      ),
    }));
  },
}));

let active = 0;

function describe(error: unknown): string {
  if (error instanceof ClubError) {
    return error.code;
  }
  return error instanceof Error ? error.message : 'failed';
}

async function refresh(eventId: string): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: clubKeys.scorecards(eventId) });
}

async function process(job: IntakeJob): Promise<void> {
  const { patch } = useIntake.getState();
  const startedAt = Date.now();
  try {
    patch(job.id, { stage: 'uploading' });
    const prepared = await prepareCardPhoto(job.uri);
    const card = await club.addScorecard(job.organizationId, job.eventId, prepared);
    patch(job.id, { cardId: card.id });
    captureEvent('card_captured', { source: job.source });
    await refresh(job.eventId);
    patch(job.id, { stage: 'reading' });
    await club.readScorecard(card.id);
    captureEvent('card_read', { duration_ms: Date.now() - startedAt });
    patch(job.id, { stage: 'done' });
  } catch (error) {
    const reason = describe(error);
    captureEvent('card_read_failed', { reason });
    patch(job.id, { stage: 'failed', error: reason });
  } finally {
    await refresh(job.eventId);
  }
}

function pump(): void {
  while (active < CONCURRENCY) {
    const next = useIntake.getState().jobs.find((job) => job.stage === 'queued');
    if (!next) {
      return;
    }
    active += 1;
    useIntake.getState().patch(next.id, { stage: 'uploading' });
    void runInBackground(runJob(next));
  }
}

async function runJob(job: IntakeJob): Promise<void> {
  try {
    await process(job);
  } finally {
    active -= 1;
    pump();
  }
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
