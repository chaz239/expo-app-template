import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';

import { hasSupabase } from '@/constants/config';
import { content } from '@/constants/content';
import { captureEvent } from '@/lib/analytics';
import { runInBackground } from '@/lib/tasks';

const CONSENT_KEY = 'capture.ai-consent.v1';

async function recordConsent(agreed: boolean): Promise<void> {
  captureEvent('ai_consent', { agreed });
  if (agreed) {
    await AsyncStorage.setItem(CONSENT_KEY, new Date().toISOString());
  }
}

export async function withAiConsent(onAgreed: () => void): Promise<void> {
  if (!hasSupabase || (await AsyncStorage.getItem(CONSENT_KEY)) !== null) {
    onAgreed();
    return;
  }
  Alert.alert(content.capture.aiConsentTitle, content.capture.aiConsentBody, [
    {
      text: content.capture.aiConsentDecline,
      style: 'cancel',
      onPress: () => {
        void runInBackground(recordConsent(false));
      },
    },
    {
      text: content.capture.aiConsentAgree,
      onPress: () => {
        void runInBackground(recordConsent(true));
        onAgreed();
      },
    },
  ]);
}

export async function withdrawAiConsent(): Promise<void> {
  await AsyncStorage.removeItem(CONSENT_KEY);
}
