import type { CardVolume } from '@/constants/content';
import type { OrganizationKind, ScoringSoftware } from '@/features/scoring/types';

export type OnboardingAnswers = {
  organizationKind?: OrganizationKind;
  scoringSoftware?: ScoringSoftware;
  cardVolume?: CardVolume;
};
