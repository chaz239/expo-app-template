import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { TextField } from '@/components/ui/text-field';
import { TitleBlock } from '@/components/ui/title-block';
import { hasSupabase } from '@/constants/config';
import { content } from '@/constants/content';
import { colors, layout } from '@/constants/theme';
import {
  useCreateOrganization,
  useJoinOrganization,
  useOrganization,
} from '@/features/club/hooks/use-club';
import { ClubError } from '@/features/club/repository';
import { captureEvent } from '@/lib/analytics';

import { OnboardingScaffold } from '../components/onboarding-scaffold';
import { useFlow } from '../hooks/use-flow';
import { useOnboarding } from '../store';

type Mode = 'create' | 'join';

const NAME_MAX = 120;
const CODE_LENGTH = 10;

function joinError(error: unknown): string {
  if (error instanceof ClubError && error.code === 'invite-not-found') {
    return content.clubSetup.inviteNotFound;
  }
  return content.clubSetup.failed;
}

export default function ClubSetupScreen() {
  const flow = useFlow('club-setup');
  const { finish } = flow;
  const { organization, isLoading } = useOrganization();
  const kind = useOnboarding((state) => state.organizationKind) ?? 'club';
  const software = useOnboarding((state) => state.scoringSoftware) ?? 'other';
  const create = useCreateOrganization();
  const join = useJoinOrganization();
  const [mode, setMode] = useState<Mode>('create');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const finished = useRef(false);

  useEffect(() => {
    if (!organization || finished.current) {
      return;
    }
    finished.current = true;
    void finish();
  }, [organization, finish]);

  const busy = create.isPending || join.isPending;
  const trimmedName = name.trim();
  const trimmedCode = code.trim();
  const canSubmit =
    !busy && (mode === 'create' ? trimmedName.length > 0 : trimmedCode.length === CODE_LENGTH);

  const submit = async () => {
    if (!canSubmit) {
      return;
    }
    setError(null);
    if (mode === 'create') {
      try {
        await create.mutateAsync({ name: trimmedName, kind, scoringSoftware: software });
        captureEvent('organization_created', { kind, scoring_software: software });
      } catch {
        setError(content.clubSetup.failed);
      }
      return;
    }
    if (!hasSupabase) {
      setError(content.clubSetup.demoJoin);
      return;
    }
    try {
      await join.mutateAsync(trimmedCode);
      captureEvent('organization_joined');
    } catch (error_) {
      setError(joinError(error_));
    }
  };

  const toggleMode = () => {
    setError(null);
    setMode(mode === 'create' ? 'join' : 'create');
  };

  if (isLoading || organization) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.fairway} />
      </View>
    );
  }

  return (
    <OnboardingScaffold
      flow={flow}
      ctaTitle={mode === 'create' ? content.clubSetup.create : content.clubSetup.join}
      ctaEnabled={canSubmit}
      onContinue={() => {
        void submit();
      }}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TitleBlock
            title={mode === 'create' ? content.clubSetup.title : content.clubSetup.joinTitle}
            subtitle={
              mode === 'create' ? content.clubSetup.subtitle : content.clubSetup.joinSubtitle
            }
          />
          <View style={styles.form}>
            {mode === 'create' ? (
              <TextField
                label={content.clubSetup.nameLabel}
                value={name}
                onChangeText={setName}
                placeholder={content.clubSetup.namePlaceholder}
                autoCapitalize="words"
                maxLength={NAME_MAX}
                returnKeyType="done"
                onSubmitEditing={() => {
                  void submit();
                }}
                autoFocus
              />
            ) : (
              <TextField
                label={content.clubSetup.codeLabel}
                value={code}
                onChangeText={(next) => setCode(next.replaceAll(/[^0-9a-z]/giu, '').toUpperCase())}
                placeholder={content.clubSetup.codePlaceholder}
                autoCapitalize="characters"
                maxLength={CODE_LENGTH}
                returnKeyType="done"
                onSubmitEditing={() => {
                  void submit();
                }}
                autoFocus
              />
            )}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {busy ? <ActivityIndicator color={colors.fairway} /> : null}
            <Pressable
              onPress={toggleMode}
              accessibilityRole="button"
              accessibilityLabel={
                mode === 'create'
                  ? `${content.clubSetup.joinPrompt}${content.clubSetup.joinAction}`
                  : content.clubSetup.createInstead
              }
              style={styles.toggle}
            >
              {mode === 'create' ? (
                <Text style={styles.toggleText}>
                  {content.clubSetup.joinPrompt}
                  <Text style={styles.toggleBold}>{content.clubSetup.joinAction}</Text>
                </Text>
              ) : (
                <Text style={[styles.toggleText, styles.toggleBold]}>
                  {content.clubSetup.createInstead}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </OnboardingScaffold>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  content: {
    paddingBottom: 32,
    gap: 28,
  },
  form: {
    paddingHorizontal: layout.margin,
    gap: 16,
  },
  error: {
    fontSize: 14,
    color: colors.danger,
  },
  toggle: {
    paddingVertical: 8,
  },
  toggleText: {
    fontSize: 15,
    color: colors.secondaryText,
  },
  toggleBold: {
    fontWeight: '700',
    color: colors.ink,
  },
});
