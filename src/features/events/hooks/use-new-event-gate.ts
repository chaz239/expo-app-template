import { useRouter } from 'expo-router';

import { brand } from '@/constants/brand';
import { hasRevenueCat } from '@/constants/config';
import { useEntitlement } from '@/features/paywall/hooks/use-entitlement';
import { captureEvent } from '@/lib/analytics';

export function useNewEventGate(eventCount: number, courseCount: number) {
  const router = useRouter();
  const { isPro } = useEntitlement();

  return () => {
    if (courseCount === 0) {
      router.push({ pathname: '/course/[id]', params: { id: 'new' } });
      return;
    }
    if (hasRevenueCat && !isPro && eventCount >= brand.freeEvents) {
      captureEvent('event_gate_hit', { events: eventCount });
      router.push({ pathname: '/paywall', params: { context: 'upsell' } });
      return;
    }
    router.push('/event/new');
  };
}
