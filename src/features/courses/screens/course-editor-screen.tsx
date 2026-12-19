import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PrimaryCTA } from '@/components/ui/primary-cta';
import { HeaderButton, ScreenHeader } from '@/components/ui/screen-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { TextField } from '@/components/ui/text-field';
import { content } from '@/constants/content';
import { colors, layout } from '@/constants/theme';
import {
  useCourses,
  useDeleteCourse,
  useOrganization,
  useSaveCourse,
} from '@/features/club/hooks/use-club';
import { ClubError } from '@/features/club/repository';
import type { Course, HoleCount } from '@/features/scoring/types';
import { captureEvent } from '@/lib/analytics';

import { checkForm, initialForm, withHoles } from '../form';
import type { CourseForm } from '../form';

function HoleRow({
  label,
  values,
  onChange,
  invalid,
}: {
  label: string;
  values: readonly string[];
  onChange: (hole: number, value: string) => void;
  invalid?: boolean;
}) {
  const halves = values.length > 9 ? [values.slice(0, 9), values.slice(9)] : [values];
  return (
    <View style={styles.holeBlock}>
      <Text style={styles.holeLabel}>{label}</Text>
      {halves.map((half, halfIndex) => (
        <View key={halfIndex === 0 ? 'out' : 'in'} style={styles.holeLine}>
          {half.map((value, offset) => {
            const hole = halfIndex * 9 + offset;
            return (
              <View key={hole} style={styles.holeCell}>
                <Text style={styles.holeNumber}>{content.courseEditor.hole(hole + 1)}</Text>
                <TextInput
                  value={value}
                  onChangeText={(next) => onChange(hole, next.replaceAll(/\D/gu, ''))}
                  keyboardType="number-pad"
                  maxLength={2}
                  selectTextOnFocus
                  accessibilityLabel={`${label} ${hole + 1}`}
                  style={[styles.holeInput, invalid && styles.holeInvalid]}
                />
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function CourseFormView({
  course,
  organizationId,
}: {
  course: Course | null;
  organizationId: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const saveCourse = useSaveCourse(organizationId);
  const deleteCourse = useDeleteCourse(organizationId);
  const [form, setForm] = useState(() => initialForm(course));
  const [showErrors, setShowErrors] = useState(false);
  const check = checkForm(form, course?.id);
  const edit = (change: Partial<CourseForm>) => setForm({ ...form, ...change });

  const save = async () => {
    const { input } = check;
    if (!input) {
      setShowErrors(true);
      return;
    }
    try {
      await saveCourse.mutateAsync(input);
      captureEvent('course_saved', { holes: input.holes, has_rating: input.courseRating !== null });
      router.back();
    } catch {
      Alert.alert(content.common.genericErrorTitle, content.common.genericErrorBody);
    }
  };

  const remove = () => {
    if (!course) {
      return;
    }
    Alert.alert(content.courseEditor.deleteTitle, content.courseEditor.deleteBody, [
      { text: content.common.cancel, style: 'cancel' },
      {
        text: content.common.delete,
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteCourse.mutateAsync(course.id);
              router.back();
            } catch (error) {
              const inUse = error instanceof ClubError && error.code === 'course-in-use';
              Alert.alert(
                content.common.genericErrorTitle,
                inUse ? content.courseEditor.inUse : content.common.genericErrorBody,
              );
            }
          })();
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={course ? content.courseEditor.editTitle : content.courseEditor.newTitle}
        showBack
        trailing={
          course ? (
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
            label={content.courseEditor.name}
            value={form.name}
            onChangeText={(name) => edit({ name })}
            placeholder={content.courseEditor.namePlaceholder}
            autoCapitalize="words"
          />
          <TextField
            label={content.courseEditor.tee}
            value={form.teeName}
            onChangeText={(teeName) => edit({ teeName })}
            placeholder={content.courseEditor.teePlaceholder}
            autoCapitalize="words"
          />
          <Text style={styles.fieldLabel}>{content.courseEditor.holes}</Text>
          <SegmentedControl<HoleCount>
            options={[
              { value: 18, label: '18' },
              { value: 9, label: '9' },
            ]}
            value={form.holes}
            onChange={(holes) => setForm(withHoles(form, holes))}
          />
          <View style={styles.pair}>
            <View style={styles.flex}>
              <TextField
                label={content.courseEditor.rating}
                value={form.rating}
                onChangeText={(rating) => edit({ rating })}
                placeholder={content.courseEditor.ratingPlaceholder}
                keyboardType="decimal-pad"
                maxLength={4}
              />
            </View>
            <View style={styles.flex}>
              <TextField
                label={content.courseEditor.slope}
                value={form.slope}
                onChangeText={(slope) => edit({ slope })}
                placeholder={content.courseEditor.slopePlaceholder}
                keyboardType="number-pad"
                maxLength={3}
              />
            </View>
          </View>
          <Text style={styles.help}>
            {showErrors && !check.ratingValid
              ? content.courseEditor.invalidRating
              : content.courseEditor.ratingHelp}
          </Text>
          <HoleRow
            label={content.courseEditor.par}
            values={form.par}
            invalid={showErrors && !check.parValid}
            onChange={(hole, value) =>
              edit({ par: form.par.map((current, index) => (index === hole ? value : current)) })
            }
          />
          <HoleRow
            label={content.courseEditor.strokeIndex}
            values={form.strokeIndex}
            invalid={showErrors && !check.indexValid}
            onChange={(hole, value) =>
              edit({
                strokeIndex: form.strokeIndex.map((current, index) =>
                  index === hole ? value : current,
                ),
              })
            }
          />
          {showErrors && !check.indexValid ? (
            <Text style={styles.error}>{content.courseEditor.invalidStrokeIndex}</Text>
          ) : null}
          <PrimaryCTA
            title={content.common.save}
            enabled={!saveCourse.isPending}
            onPress={() => {
              void save();
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export default function CourseEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organization } = useOrganization();
  const { courses, isLoading } = useCourses(organization?.id);
  const isNew = id === 'new';
  const course = courses.find((item) => item.id === id) ?? null;

  if (!organization || (!isNew && (isLoading || !course))) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="" showBack />
        <ActivityIndicator color={colors.fairway} style={styles.spinner} />
      </View>
    );
  }

  return (
    <CourseFormView key={course?.id ?? 'new'} course={course} organizationId={organization.id} />
  );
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
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryText,
    marginBottom: -6,
  },
  pair: {
    flexDirection: 'row',
    gap: 12,
  },
  help: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.secondaryText,
  },
  holeBlock: {
    gap: 6,
    padding: 12,
    borderRadius: layout.cardRadius,
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardStroke,
  },
  holeLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  holeLine: {
    flexDirection: 'row',
    gap: 4,
  },
  holeCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  holeNumber: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.tertiaryText,
  },
  holeInput: {
    alignSelf: 'stretch',
    height: 36,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.cardStroke,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
    padding: 0,
  },
  holeInvalid: {
    borderColor: colors.danger,
  },
  error: {
    fontSize: 13,
    color: colors.danger,
  },
});
