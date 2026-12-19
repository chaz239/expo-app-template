import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PrimaryCTA } from '@/components/ui/primary-cta';
import { HeaderButton, ScreenHeader } from '@/components/ui/screen-header';
import { TextField } from '@/components/ui/text-field';
import { content } from '@/constants/content';
import { colors } from '@/constants/theme';
import {
  useDeletePlayer,
  useOrganization,
  usePlayers,
  useSavePlayer,
} from '@/features/club/hooks/use-club';
import type { Player } from '@/features/scoring/types';
import { captureEvent } from '@/lib/analytics';

const GHIN_PATTERN = /^\d{5,10}$/u;
const MIN_INDEX = -10;
const MAX_INDEX = 54;

function parseIndex(value: string): number | null | undefined {
  const trimmed = value.trim().replace(',', '.');
  if (trimmed.length === 0) {
    return null;
  }
  const normalized = trimmed.startsWith('+') ? `-${trimmed.slice(1)}` : trimmed;
  const parsed = Number(normalized);
  if (Number.isNaN(parsed) || parsed < MIN_INDEX || parsed > MAX_INDEX) {
    return undefined;
  }
  return Math.round(parsed * 10) / 10;
}

function PlayerForm({ player, organizationId }: { player: Player | null; organizationId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const savePlayer = useSavePlayer(organizationId);
  const deletePlayer = useDeletePlayer(organizationId);
  const [name, setName] = useState(player?.name ?? '');
  const [ghin, setGhin] = useState(player?.ghinNumber ?? '');
  const [index, setIndex] = useState(
    player?.handicapIndex === null || player?.handicapIndex === undefined
      ? ''
      : String(player.handicapIndex),
  );
  const [showErrors, setShowErrors] = useState(false);
  const ghinValid = ghin.trim().length === 0 || GHIN_PATTERN.test(ghin.trim());
  const indexValue = parseIndex(index);
  const valid = name.trim().length > 0 && ghinValid && indexValue !== undefined;

  const save = async () => {
    if (!valid || indexValue === undefined) {
      setShowErrors(true);
      return;
    }
    const ghinNumber = ghin.trim().length > 0 ? ghin.trim() : null;
    try {
      await savePlayer.mutateAsync({
        id: player?.id,
        name: name.trim(),
        ghinNumber,
        handicapIndex: indexValue,
      });
      captureEvent('player_saved', {
        has_ghin: ghinNumber !== null,
        has_index: indexValue !== null,
      });
      router.back();
    } catch {
      Alert.alert(content.common.genericErrorTitle, content.common.genericErrorBody);
    }
  };

  const remove = () => {
    if (!player) {
      return;
    }
    Alert.alert(content.playerEditor.deleteTitle, content.playerEditor.deleteBody, [
      { text: content.common.cancel, style: 'cancel' },
      {
        text: content.common.delete,
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deletePlayer.mutateAsync(player.id);
              router.back();
            } catch {
              Alert.alert(content.common.genericErrorTitle, content.common.genericErrorBody);
            }
          })();
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={player ? content.playerEditor.editTitle : content.playerEditor.newTitle}
        showBack
        trailing={
          player ? (
            <HeaderButton
              symbol="trash"
              label={content.common.delete}
              tint={colors.danger}
              onPress={remove}
            />
          ) : null
        }
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          <TextField
            label={content.playerEditor.name}
            value={name}
            onChangeText={setName}
            placeholder={content.playerEditor.namePlaceholder}
            autoCapitalize="words"
            autoFocus={!player}
          />
          <TextField
            label={content.playerEditor.ghin}
            value={ghin}
            onChangeText={(next) => setGhin(next.replaceAll(/\D/gu, ''))}
            placeholder={content.playerEditor.ghinPlaceholder}
            keyboardType="number-pad"
            maxLength={10}
            error={showErrors && !ghinValid ? content.playerEditor.invalidGhin : null}
          />
          <TextField
            label={content.playerEditor.index}
            value={index}
            onChangeText={setIndex}
            placeholder={content.playerEditor.indexPlaceholder}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            error={
              showErrors && indexValue === undefined ? content.playerEditor.invalidIndex : null
            }
          />
          <PrimaryCTA
            title={content.common.save}
            enabled={!savePlayer.isPending}
            onPress={() => {
              void save();
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export default function PlayerEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organization } = useOrganization();
  const { players, isLoading } = usePlayers(organization?.id);
  const isNew = id === 'new';
  const player = players.find((item) => item.id === id) ?? null;

  if (!organization || (!isNew && (isLoading || !player))) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="" showBack />
        <ActivityIndicator color={colors.fairway} style={styles.spinner} />
      </View>
    );
  }

  return <PlayerForm key={player?.id ?? 'new'} player={player} organizationId={organization.id} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.cardFill,
  },
  flex: {
    flex: 1,
  },
  spinner: {
    marginTop: 40,
  },
  content: {
    paddingHorizontal: 20,
    gap: 14,
  },
});
