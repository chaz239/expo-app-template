import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isRecord } from '@/lib/guards';
import { runInBackground } from '@/lib/tasks';

import type { OnboardingAnswers } from './types';

type OnboardingState = OnboardingAnswers & {
  set: <K extends keyof OnboardingAnswers>(key: K, value: OnboardingAnswers[K]) => void;
  reset: () => void;
};

const PERSIST_KEY = 'onboarding';

const PERSIST_VERSION = 2;

let rehydrateRecovered = false;

const initialState: OnboardingAnswers = {
  organizationKind: undefined,
  scoringSoftware: undefined,
  cardVolume: undefined,
};

function answersOf(state: OnboardingState): OnboardingAnswers {
  return {
    organizationKind: state.organizationKind,
    scoringSoftware: state.scoringSoftware,
    cardVolume: state.cardVolume,
  };
}

async function recoverPersistedState(): Promise<void> {
  await AsyncStorage.removeItem(PERSIST_KEY);
  await useOnboarding.persist.rehydrate();
}

export const useOnboarding = create<OnboardingState>()(
  persist(
    (setState) => ({
      ...initialState,
      set: (key, value) => {
        setState((state) => ({ ...state, [key]: value }));
      },
      reset: () => {
        setState(initialState);
      },
    }),
    {
      name: PERSIST_KEY,
      version: PERSIST_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: answersOf,
      migrate: (persisted, version) =>
        version === PERSIST_VERSION && isRecord(persisted) ? persisted : initialState,
      onRehydrateStorage: () => (_state, error) => {
        if (!error || rehydrateRecovered) {
          return;
        }
        rehydrateRecovered = true;
        void runInBackground(recoverPersistedState());
      },
    },
  ),
);

export function onboardingAnswers(): Record<string, unknown> {
  return { ...answersOf(useOnboarding.getState()) };
}
