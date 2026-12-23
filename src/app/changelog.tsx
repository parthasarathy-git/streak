import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { installedVersion } from '@/lib/app-info';
import { CHANGELOG, CHANGELOG_SECTIONS, releaseDateLabel, type ChangelogEntry } from '@/lib/changelog';
import { M3Text, radius, usePalette } from '@/theme/m3';

/** What's new: every version's changes, newest first. Bundled with the app, so it works offline. */
export default function ChangelogScreen() {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const installed = installedVersion();

  return (
    <ScrollView style={{ backgroundColor: c.surface }} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
      {CHANGELOG.map((entry) => (
        <Release key={entry.version} entry={entry} installed={entry.version === installed} />
      ))}
    </ScrollView>
  );
}

function Release({ entry, installed }: { entry: ChangelogEntry; installed: boolean }) {
  const c = usePalette();
  const label = entry.date ? `Version ${entry.version}, ${releaseDateLabel(entry.date)}` : 'Not released yet';
  return (
    <View style={styles.release}>
      <View style={styles.heading} accessibilityRole="header" accessible accessibilityLabel={installed ? `${label}, installed` : label}>
        <M3Text variant="titleLarge" color={c.onSurface}>
          {entry.date ? entry.version : 'Coming next'}
        </M3Text>
        <M3Text variant="bodyMedium" color={c.onSurfaceVariant}>
          {entry.date ? releaseDateLabel(entry.date) : 'Not released yet'}
        </M3Text>
        {installed && (
          <M3Text variant="labelMedium" color={c.primary} style={styles.installed}>
            Installed
          </M3Text>
        )}
      </View>

      <View style={[styles.card, { backgroundColor: c.surfaceContainer }]}>
        {CHANGELOG_SECTIONS.map(({ key, title }) => {
          const items = entry[key] ?? [];
          if (items.length === 0) return null;
          return (
            <View key={key} style={styles.section}>
              <M3Text variant="labelLarge" color={c.primary}>
                {title}
              </M3Text>
              {items.map((item) => (
                <View key={item} style={styles.item}>
                  <View style={[styles.dot, { backgroundColor: c.onSurfaceVariant }]} />
                  <M3Text variant="bodyMedium" color={c.onSurface} style={styles.itemText}>
                    {item}
                  </M3Text>
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 32 },
  release: { gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingHorizontal: 4 },
  installed: { marginLeft: 'auto' },
  card: { borderRadius: radius.xl, padding: 20, gap: 20 },
  section: { gap: 8 },
  item: { flexDirection: 'row', gap: 12 },
  // Sits on the first line of the item: bodyMedium is 20 high, so 7 from the top centres a 6 dot.
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  itemText: { flex: 1 },
});
