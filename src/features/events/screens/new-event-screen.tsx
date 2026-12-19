import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PrimaryCTA } from '@/components/ui/primary-cta';
import { ScreenHeader } from '@/components/ui/screen-header';
import { SelectionRow } from '@/components/ui/selection-row';
import { TextField } from '@/components/ui/text-field';
import { content } from '@/constants/content';
import { colors } from '@/constants/theme';
import { useCourses, useCreateEvent, useOrganization } from '@/features/club/hooks/use-club';
import { ClubError } from '@/features/club/repository';
import { parTotal } from '@/features/scoring/totals';
import { captureEvent } from '@/lib/analytics';

import { isIsoDate, todayIso } from '../format';

export default function NewEventScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { organization } = useOrganization();
  const { courses } = useCourses(organization?.id);
  const createEvent = useCreateEvent(organization?.id);
  const [name, setName] = useState('');
  const [date, setDate] = useState(todayIso);
  const [chosenCourseId, setChosenCourseId] = useState<string | null>(null);
  const courseId = chosenCourseId ?? courses[0]?.id ?? null;
  const dateValid = isIsoDate(date);
  const canCreate =
    name.trim().length > 0 && dateValid && courseId !== null && !createEvent.isPending;

  const create = async () => {
    if (!canCreate || courseId === null) {
      return;
    }
    try {
      const event = await createEvent.mutateAsync({ name, date, courseId });
      const course = courses.find((item) => item.id === courseId);
      captureEvent('event_created', { holes: course?.holes ?? 18 });
      router.replace({ pathname: '/event/[id]', params: { id: event.id } });
    } catch (error) {
      if (error instanceof ClubError && error.code === 'subscription-required') {
        Alert.alert(content.common.genericErrorTitle, content.event.subscriptionRequired);
        router.push('/paywall');
        return;
      }
      Alert.alert(content.common.genericErrorTitle, content.common.genericErrorBody);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title={content.newEvent.title} showBack />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          <TextField
            label={content.newEvent.nameLabel}
            value={name}
            onChangeText={setName}
            placeholder={content.newEvent.namePlaceholder}
            autoCapitalize="words"
            maxLength={120}
            autoFocus
          />
          <TextField
            label={content.newEvent.dateLabel}
            value={date}
            onChangeText={setDate}
            placeholder={content.newEvent.datePlaceholder}
            keyboardType="numbers-and-punctuation"
            autoCapitalize="none"
            maxLength={10}
            error={date.length === 10 && !dateValid ? content.newEvent.dateInvalid : null}
          />
          <Text style={styles.label}>{content.newEvent.courseLabel}</Text>
          <View style={styles.courses}>
            {courses.map((course) => (
              <SelectionRow
                key={course.id}
                title={course.teeName ? `${course.name} · ${course.teeName}` : course.name}
                caption={content.courses.summary(course.holes, parTotal(course.par))}
                showRadio
                height={60}
                selected={course.id === courseId}
                onPress={() => setChosenCourseId(course.id)}
              />
            ))}
          </View>
          <PrimaryCTA
            title={content.newEvent.create}
            enabled={canCreate}
            onPress={() => {
              void create();
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    gap: 18,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryText,
    marginBottom: -8,
  },
  courses: {
    gap: 10,
  },
});
