import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { ListCard } from '@/components/ui/list-card';
import { PrimaryCTA } from '@/components/ui/primary-cta';
import { HeaderButton, ScreenHeader } from '@/components/ui/screen-header';
import { content } from '@/constants/content';
import { colors } from '@/constants/theme';
import { useOrganization, usePlayers } from '@/features/club/hooks/use-club';
import { normalizeName } from '@/features/scoring/names';
import type { Player } from '@/features/scoring/types';

function subtitle(player: Player): string {
  const index =
    player.handicapIndex === null
      ? content.players.noIndex
      : content.players.index(player.handicapIndex);
  return player.ghinNumber ? `${index} · GHIN ${player.ghinNumber}` : index;
}

export default function PlayersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { organization } = useOrganization();
  const { players, isLoading } = usePlayers(organization?.id);
  const [query, setQuery] = useState('');
  const needle = normalizeName(query);
  const visible =
    needle.length === 0
      ? players
      : players.filter(
          (player) =>
            normalizeName(player.name).includes(needle) ||
            (player.ghinNumber ?? '').startsWith(query.trim()),
        );
  const openPlayer = (id: string) => router.push({ pathname: '/player/[id]', params: { id } });

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={content.players.title}
        large
        trailing={
          <HeaderButton
            symbol="plus"
            label={content.players.add}
            onPress={() => openPlayer('new')}
          />
        }
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {players.length > 0 ? (
          <View style={styles.search}>
            <Icon name="magnifyingglass" size={15} color={colors.secondaryText} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={content.players.searchPlaceholder}
              placeholderTextColor={colors.tertiaryText}
              autoCorrect={false}
              clearButtonMode="while-editing"
              accessibilityLabel={content.players.searchPlaceholder}
              style={styles.searchInput}
            />
          </View>
        ) : null}
        {isLoading ? <ActivityIndicator color={colors.fairway} style={styles.spinner} /> : null}
        {!isLoading && players.length === 0 ? (
          <EmptyState
            symbol="person.2.fill"
            title={content.players.emptyTitle}
            body={content.players.emptyBody}
            action={<PrimaryCTA title={content.players.add} onPress={() => openPlayer('new')} />}
          />
        ) : null}
        {visible.map((player) => (
          <ListCard
            key={player.id}
            title={player.name}
            subtitle={subtitle(player)}
            symbol="person.fill"
            symbolTint={colors.fairway}
            onPress={() => openPlayer(player.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.cardFill,
  },
  content: {
    paddingHorizontal: 20,
    gap: 10,
  },
  spinner: {
    marginTop: 40,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.ink,
  },
});
