import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { ListCard } from '@/components/ui/list-card';
import { PrimaryCTA } from '@/components/ui/primary-cta';
import { HeaderButton, ScreenHeader } from '@/components/ui/screen-header';
import { hasSupabase } from '@/constants/config';
import { content } from '@/constants/content';
import { colors } from '@/constants/theme';
import { useCourses, useEvents, useOrganization } from '@/features/club/hooks/use-club';
import { runInBackground } from '@/lib/tasks';

import { formatEventDate } from '../format';
import { useNewEventGate } from '../hooks/use-new-event-gate';

export default function EventsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { organization } = useOrganization();
  const { courses, isLoading: coursesLoading } = useCourses(organization?.id);
  const { events, isLoading, isRefetching, refetch } = useEvents(organization?.id);
  const startNewEvent = useNewEventGate(events.length, courses.length);
  const courseNames = new Map(courses.map((course) => [course.id, course.name]));
  const loading = isLoading || coursesLoading;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={organization?.name ?? content.events.title}
        large
        trailing={
          <HeaderButton symbol="plus" label={content.events.newEvent} onPress={startNewEvent} />
        }
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void runInBackground(refetch());
            }}
          />
        }
      >
        {hasSupabase ? null : (
          <View style={styles.demo}>
            <Badge label={content.common.demoBadge} tone="info" symbol="info.circle.fill" />
            <Text style={styles.demoBody}>{content.common.demoBody}</Text>
          </View>
        )}
        {loading ? <ActivityIndicator color={colors.fairway} style={styles.spinner} /> : null}
        {!loading && courses.length === 0 ? (
          <EmptyState
            symbol="flag.fill"
            title={content.events.needCourseTitle}
            body={content.events.needCourseBody}
            action={
              <PrimaryCTA
                title={content.events.addCourse}
                onPress={() => router.push({ pathname: '/course/[id]', params: { id: 'new' } })}
              />
            }
          />
        ) : null}
        {!loading && courses.length > 0 && events.length === 0 ? (
          <EmptyState
            symbol="calendar.badge.plus"
            title={content.events.emptyTitle}
            body={content.events.emptyBody}
            action={<PrimaryCTA title={content.events.newEvent} onPress={startNewEvent} />}
          />
        ) : null}
        {events.map((event) => (
          <ListCard
            key={event.id}
            title={event.name}
            subtitle={`${formatEventDate(event.date)} · ${courseNames.get(event.courseId) ?? ''}`}
            symbol="flag.fill"
            symbolTint={event.status === 'finalized' ? colors.secondaryText : colors.fairway}
            trailing={
              <Badge
                label={
                  event.status === 'finalized' ? content.events.finalized : content.events.open
                }
                tone={event.status === 'finalized' ? 'neutral' : 'good'}
              />
            }
            onPress={() => router.push({ pathname: '/event/[id]', params: { id: event.id } })}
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
    gap: 12,
  },
  spinner: {
    marginTop: 40,
  },
  demo: {
    gap: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardStroke,
  },
  demoBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.secondaryText,
  },
});
