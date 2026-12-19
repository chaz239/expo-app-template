import { ClubError } from '@/features/club/repository';
import type { ClubErrorCode } from '@/features/club/repository';

export type IntakeStage = 'queued' | 'uploading' | 'reading' | 'waiting' | 'done' | 'failed';

export type RecoverableJob = {
  id: string;
  eventId: string;
  stage: IntakeStage;
  cardId: string | null;
  sourceHash: string | null;
  attempts: number;
  nextAttemptAt: number | null;
};

export type FailureKind = 'transient' | 'permanent';

const MAX_ATTEMPTS = 6;
const BASE_DELAY_MS = 2000;
const MAX_DELAY_MS = 60_000;

const TRANSIENT_CODES = new Set<ClubErrorCode>(['reader-unavailable', 'not-signed-in']);

export function failureKind(error: unknown): FailureKind {
  if (error instanceof ClubError) {
    return TRANSIENT_CODES.has(error.code) ? 'transient' : 'permanent';
  }
  return 'transient';
}

export function nextAttemptDelay(attempts: number): number {
  return Math.min(BASE_DELAY_MS * 2 ** Math.max(attempts - 1, 0), MAX_DELAY_MS);
}

export function shouldRetry(kind: FailureKind, attempts: number): boolean {
  return kind === 'transient' && attempts < MAX_ATTEMPTS;
}

export function recoverJob<T extends RecoverableJob>(job: T): T {
  const interrupted = job.stage === 'uploading' || job.stage === 'reading';
  if (!interrupted && job.stage !== 'waiting') {
    return job;
  }
  const stage: IntakeStage = job.cardId ? 'reading' : 'queued';
  return job.stage === 'waiting' ? { ...job, stage, nextAttemptAt: null } : { ...job, stage };
}

export function duplicateJob<T extends RecoverableJob>(jobs: T[], candidate: T): T | null {
  if (!candidate.sourceHash) {
    return null;
  }
  return (
    jobs.find(
      (job) =>
        job.id !== candidate.id &&
        job.eventId === candidate.eventId &&
        job.sourceHash === candidate.sourceHash &&
        job.stage !== 'failed',
    ) ?? null
  );
}
