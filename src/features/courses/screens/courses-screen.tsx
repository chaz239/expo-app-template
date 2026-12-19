import { useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { ListCard } from '@/components/ui/list-card';
import { PrimaryCTA } from '@/components/ui/primary-cta';
import { HeaderButton, ScreenHeader } from '@/components/ui/screen-header';
import { content } from '@/constants/content';
import { colors } from '@/constants/theme';
import { useCourses, useOrganization } from '@/features/club/hooks/use-club';
import { parTotal } from '@/features/scoring/totals';
import type { Course } from '@/features/scoring/types';

function ratingLabel(course: Course): string {
  return course.courseRating !== null && course.slope !== null
    ? content.courses.rating(course.courseRating, course.slope)
    : content.courses.noRating;
}

export default function CoursesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { organization } = useOrganization();
  const { courses, isLoading } = useCourses(organization?.id);
  const openCourse = (id: string) => router.push({ pathname: '/course/[id]', params: { id } });

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={content.courses.title}
        large
        trailing={
          <HeaderButton
            symbol="plus"
            label={content.courses.add}
            onPress={() => openCourse('new')}
          />
        }
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        {isLoading ? <ActivityIndicator color={colors.fairway} style={styles.spinner} /> : null}
        {!isLoading && courses.length === 0 ? (
          <EmptyState
            symbol="map.fill"
            title={content.courses.emptyTitle}
            body={content.courses.emptyBody}
            action={<PrimaryCTA title={content.courses.add} onPress={() => openCourse('new')} />}
          />
        ) : null}
        {courses.map((course) => (
          <ListCard
            key={course.id}
            title={course.teeName ? `${course.name} · ${course.teeName}` : course.name}
            subtitle={`${content.courses.summary(course.holes, parTotal(course.par))} · ${ratingLabel(course)}`}
            symbol="map.fill"
            symbolTint={colors.fairway}
            onPress={() => openCourse(course.id)}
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
});
