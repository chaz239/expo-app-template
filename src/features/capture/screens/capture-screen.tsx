import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { PrimaryCTA } from '@/components/ui/primary-cta';
import { content } from '@/constants/content';
import { colors } from '@/constants/theme';
import { useOrganization } from '@/features/club/hooks/use-club';
import { runInBackground } from '@/lib/tasks';

import { submitPhotos } from '../intake';

function PermissionPrompt({ canAsk, onAsk }: { canAsk: boolean; onAsk: () => void }) {
  return (
    <View style={styles.permission}>
      <Icon name="camera.fill" size={34} color={colors.fairway} />
      <Text style={styles.permissionTitle}>{content.capture.permissionTitle}</Text>
      <Text style={styles.permissionBody}>{content.capture.permissionBody}</Text>
      <View style={styles.permissionAction}>
        <PrimaryCTA
          title={canAsk ? content.capture.permissionAllow : content.capture.permissionSettings}
          onPress={onAsk}
        />
      </View>
    </View>
  );
}

export default function CaptureScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { organization } = useOrganization();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [torch, setTorch] = useState(false);
  const [taken, setTaken] = useState(0);
  const [busy, setBusy] = useState(false);

  const shoot = async () => {
    if (!camera.current || !organization || busy) {
      return;
    }
    setBusy(true);
    try {
      const picture = await camera.current.takePictureAsync({
        quality: 0.9,
        skipProcessing: false,
      });
      void runInBackground(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
      submitPhotos(organization.id, id, [{ id: Crypto.randomUUID(), uri: picture.uri }], 'camera');
      setTaken((count) => count + 1);
    } finally {
      setBusy(false);
    }
  };

  if (!permission) {
    return <View style={styles.dark} />;
  }

  if (!permission.granted) {
    return (
      <View style={[styles.light, { paddingTop: insets.top }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={content.common.close}
          onPress={() => router.back()}
          style={styles.closeLight}
        >
          <Icon name="xmark" size={18} color={colors.ink} />
        </Pressable>
        <PermissionPrompt
          canAsk={permission.canAskAgain}
          onAsk={() => {
            if (permission.canAskAgain) {
              void runInBackground(requestPermission());
              return;
            }
            void runInBackground(Linking.openSettings());
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.dark}>
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} />
      <View
        style={[styles.overlay, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={torch ? content.capture.torchOff : content.capture.torchOn}
            onPress={() => setTorch((value) => !value)}
            style={styles.roundButton}
          >
            <Icon
              name={torch ? 'flashlight.on.fill' : 'flashlight.off.fill'}
              size={18}
              color={colors.white}
            />
          </Pressable>
          <Text style={styles.counter}>{content.capture.taken(taken)}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={content.capture.done}
            onPress={() => router.back()}
            style={styles.doneButton}
          >
            <Text style={styles.doneLabel}>{content.capture.done}</Text>
          </Pressable>
        </View>
        <View style={styles.frameWrap} pointerEvents="none">
          <View style={styles.frame} />
          <Text style={styles.hint}>{content.capture.hint}</Text>
        </View>
        <View style={styles.bottomBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={content.capture.shutter}
            disabled={busy}
            onPress={() => {
              void shoot();
            }}
            style={({ pressed }) => [styles.shutter, (pressed || busy) && styles.shutterPressed]}
          >
            <View style={styles.shutterInner} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dark: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  light: {
    flex: 1,
    backgroundColor: colors.white,
  },
  closeLight: {
    alignSelf: 'flex-end',
    margin: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  permission: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  permissionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.ink,
    textAlign: 'center',
  },
  permissionBody: {
    fontSize: 16,
    lineHeight: 22,
    color: colors.secondaryText,
    textAlign: 'center',
  },
  permissionAction: {
    alignSelf: 'stretch',
    marginTop: 12,
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roundButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  counter: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  doneButton: {
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  doneLabel: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  frameWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  frame: {
    width: '92%',
    aspectRatio: 0.62,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.white,
  },
  hint: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  bottomBar: {
    alignItems: 'center',
  },
  shutter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPressed: {
    opacity: 0.6,
  },
  shutterInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.white,
  },
});
