import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { content } from '@/constants/content';
import { colors } from '@/constants/theme';
import { retryFailedUploads, useIntake } from '@/features/capture/intake';
import type { IntakeJob } from '@/features/capture/intake';

type Props = {
  eventId: string;
};

function countIntake(jobs: IntakeJob[], eventId: string) {
  let waiting = 0;
  let failed = 0;
  let duplicates = 0;
  for (const job of jobs) {
    if (job.eventId !== eventId || job.cardId !== null) {
      continue;
    }
    if (job.stage === 'waiting') {
      waiting += 1;
    } else if (job.stage === 'failed' && job.error === 'duplicate-card') {
      duplicates += 1;
    } else if (job.stage === 'failed') {
      failed += 1;
    }
  }
  return { waiting, failed, duplicates };
}

function failureMessage(failed: number, duplicates: number): string {
  const parts: string[] = [];
  if (failed > 0) {
    parts.push(content.event.uploadFailed(failed));
  }
  if (duplicates > 0) {
    parts.push(content.event.duplicates(duplicates));
  }
  return parts.join(' ');
}

export function IntakeNotices({ eventId }: Props) {
  const jobs = useIntake((state) => state.jobs);
  const clearFinished = useIntake((state) => state.clearFinished);
  const { waiting, failed, duplicates } = countIntake(jobs, eventId);

  return (
    <>
      {waiting > 0 ? (
        <View style={[styles.banner, styles.waiting]} accessibilityLiveRegion="polite">
          <Icon name="wifi.exclamationmark" size={16} color={colors.warning} />
          <Text style={styles.text}>{content.event.waiting(waiting)}</Text>
        </View>
      ) : null}
      {failed > 0 || duplicates > 0 ? (
        <View style={[styles.banner, styles.failed]} accessibilityLiveRegion="polite">
          <Icon name="exclamationmark.triangle.fill" size={16} color={colors.danger} />
          <Text style={styles.text}>{failureMessage(failed, duplicates)}</Text>
          {failed > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => retryFailedUploads(eventId)}
              hitSlop={12}
            >
              <Text style={styles.action}>{content.event.retry}</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => clearFinished(eventId)} hitSlop={12}>
            <Text style={styles.action}>{content.event.dismiss}</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
  },
  waiting: {
    backgroundColor: colors.warningSoft,
  },
  failed: {
    backgroundColor: colors.dangerSoft,
  },
  text: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
    color: colors.ink,
  },
  action: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.danger,
  },
});
