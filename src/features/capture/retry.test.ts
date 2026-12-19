import { describe, expect, test } from 'bun:test';

import { ClubError } from '@/features/club/repository';

import { duplicateJob, failureKind, nextAttemptDelay, recoverJob, shouldRetry } from './retry';
import type { RecoverableJob } from './retry';

function job(change: Partial<RecoverableJob>): RecoverableJob {
  return {
    id: 'a',
    eventId: 'e1',
    stage: 'queued',
    cardId: null,
    sourceHash: null,
    attempts: 0,
    nextAttemptAt: null,
    ...change,
  };
}

describe('upload retry policy', () => {
  test('network and server failures are retried, rule refusals are not', () => {
    expect(failureKind(new TypeError('Network request failed'))).toBe('transient');
    expect(failureKind(new ClubError('reader-unavailable', '502'))).toBe('transient');
    expect(failureKind(new ClubError('not-signed-in', 'session restoring'))).toBe('transient');
    expect(failureKind(new ClubError('limit-reached', 'quota'))).toBe('permanent');
    expect(failureKind(new ClubError('duplicate-card', 'dupe'))).toBe('permanent');
    expect(failureKind(new ClubError('event-finalized', 'locked'))).toBe('permanent');
    expect(failureKind(new ClubError('reader-failed', 'unreadable'))).toBe('permanent');
  });

  test('backoff doubles from two seconds and caps at a minute', () => {
    expect(nextAttemptDelay(1)).toBe(2000);
    expect(nextAttemptDelay(2)).toBe(4000);
    expect(nextAttemptDelay(5)).toBe(32_000);
    expect(nextAttemptDelay(9)).toBe(60_000);
  });

  test('retries stop after the attempt limit', () => {
    expect(shouldRetry('transient', 1)).toBe(true);
    expect(shouldRetry('transient', 5)).toBe(true);
    expect(shouldRetry('transient', 6)).toBe(false);
    expect(shouldRetry('permanent', 1)).toBe(false);
  });
});

describe('offline capture recovery', () => {
  test('an interrupted upload starts again from the queue', () => {
    expect(recoverJob(job({ stage: 'uploading' })).stage).toBe('queued');
  });

  test('a card that reached the server resumes at reading, not a second upload', () => {
    const recovered = recoverJob(job({ stage: 'uploading', cardId: 'a' }));
    expect(recovered.stage).toBe('reading');
    expect(recoverJob(job({ stage: 'reading', cardId: 'a' })).stage).toBe('reading');
  });

  test('a waiting retry is due straight away after a restart', () => {
    const recovered = recoverJob(job({ stage: 'waiting', attempts: 2, nextAttemptAt: 99 }));
    expect(recovered.stage).toBe('queued');
    expect(recovered.attempts).toBe(2);
    expect(recovered.nextAttemptAt).toBeNull();
  });

  test('finished and failed jobs are left alone', () => {
    expect(recoverJob(job({ stage: 'done', cardId: 'a' })).stage).toBe('done');
    expect(recoverJob(job({ stage: 'failed' })).stage).toBe('failed');
  });
});

describe('duplicate photo prevention', () => {
  const hash = 'f'.repeat(64);

  test('the same photo twice in one event is caught', () => {
    const earlier = job({ id: 'first', sourceHash: hash, stage: 'done', cardId: 'first' });
    expect(duplicateJob([earlier], job({ id: 'second', sourceHash: hash }))?.id).toBe('first');
  });

  test('a failed attempt or another event does not count', () => {
    const failed = job({ id: 'first', sourceHash: hash, stage: 'failed' });
    const elsewhere = job({ id: 'other', sourceHash: hash, eventId: 'e2', stage: 'done' });
    expect(duplicateJob([failed, elsewhere], job({ id: 'second', sourceHash: hash }))).toBeNull();
  });

  test('a photo without a hash is never treated as a duplicate', () => {
    const earlier = job({ id: 'first', stage: 'done' });
    expect(duplicateJob([earlier], job({ id: 'second' }))).toBeNull();
  });
});
