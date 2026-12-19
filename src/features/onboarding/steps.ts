import type { Href } from 'expo-router';

export const STEPS = [
  'index',
  'welcome',
  'organization-kind',
  'scoring-software',
  'card-volume',
  'how-it-works',
  'sign-in',
  'club-setup',
  'paywall',
] as const;

export type Step = (typeof STEPS)[number];

const CHROME_HIDDEN = new Set<Step>(['index', 'welcome', 'paywall']);

const PROGRESS_STEPS = STEPS.filter((step) => !CHROME_HIDDEN.has(step));

export function showsChrome(step: Step): boolean {
  return !CHROME_HIDDEN.has(step);
}

export function progressFor(step: Step): number {
  const index = PROGRESS_STEPS.indexOf(step);
  if (index === -1) {
    return 0;
  }
  return (index + 1) / PROGRESS_STEPS.length;
}

export function routePath(step: Step): Href {
  return step === 'index' ? '/' : `/${step}`;
}

export function nextStep(step: Step): Step | undefined {
  const index = STEPS.indexOf(step);
  if (index === -1 || index + 1 >= STEPS.length) {
    return undefined;
  }
  return STEPS[index + 1];
}
