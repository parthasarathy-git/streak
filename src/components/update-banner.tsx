import { Button, Text as ComposeText, LinearWavyProgressIndicator, TextButton } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, View } from 'react-native';

import { bannerUpdate, canInstallUpdates, dismissUpdate, installUpdate, useUpdateState } from '@/lib/update-store';
import { M3Host, M3Text, radius, usePalette } from '@/theme/m3';

/** "Streak 1.2.0 is available" on Today, with Update and Not now. Hidden when there's nothing new. */
export function UpdateBanner() {
  const db = useSQLiteContext();
  const c = usePalette();
  const updateState = useUpdateState();
  const update = bannerUpdate(updateState);
  if (!update) return null;

  const { phase } = updateState;
  const downloading = phase.kind === 'downloading';
  const megabytes = Math.round(update.size / 1_000_000);

  let detail: string;
  if (downloading) detail = `Downloading… ${Math.floor(phase.progress * 100)}%`;
  else if (phase.kind === 'failed') detail = "The download didn't finish. Check your connection and try again.";
  else if (!canInstallUpdates) detail = 'Opens the release page. Updates install from the release build, not Expo Go.';
  else detail = `${megabytes} MB. The first time, Android asks you to allow Streak to install apps.`;

  return (
    <View style={[styles.card, { backgroundColor: c.surfaceContainerHigh }]} accessibilityLiveRegion="polite">
      <M3Text variant="titleMedium" color={c.onSurface}>
        Streak {update.version} is available
      </M3Text>
      <M3Text variant="bodyMedium" color={c.onSurfaceVariant}>
        {detail}
      </M3Text>

      {downloading ? (
        <M3Host matchContents={{ vertical: true }} style={styles.progress}>
          <LinearWavyProgressIndicator
            progress={phase.progress}
            color={c.primary}
            trackColor={c.surfaceContainerHighest}
            modifiers={[fillMaxWidth()]}
          />
        </M3Host>
      ) : (
        <View style={styles.actions}>
          <M3Host matchContents>
            <TextButton onClick={() => dismissUpdate(db)}>
              <ComposeText>Not now</ComposeText>
            </TextButton>
          </M3Host>
          <M3Host matchContents>
            <Button onClick={() => installUpdate()}>
              <ComposeText>{phase.kind === 'failed' ? 'Try again' : 'Update'}</ComposeText>
            </Button>
          </M3Host>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12, gap: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
  progress: { alignSelf: 'stretch', marginTop: 12, marginBottom: 8 },
});
