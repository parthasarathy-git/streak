import { Text as ComposeText, SegmentedButton, SingleChoiceSegmentedButtonRow } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { AppStyle, ThemeMode } from '@/lib/db';
import { blobPath, COOKIE } from '@/lib/shape';
import { M3Host, M3Text, radius, typeFor, useAppearance, usePalette, useStylePalette } from '@/theme/m3';

const STYLES: { value: AppStyle; label: string }[] = [
  { value: 'material', label: 'Material' },
  { value: 'dots', label: 'Dot matrix' },
];
const THEME_MODES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];
const LINK = 18;
const COOKIE_PATH = blobPath(LINK, COOKIE.lobes, COOKIE.amplitude);

/** The two styles as small samples of the app, side by side. Tapping one restyles everything at once. */
export function StylePicker() {
  const { prefs, setPrefs } = useAppearance();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {STYLES.map(({ value, label }) => (
        <StyleCard key={value} value={value} label={label} selected={prefs.appStyle === value} onPress={() => setPrefs({ appStyle: value })} />
      ))}
    </View>
  );
}

function StyleCard({ value, label, selected, onPress }: { value: AppStyle; label: string; selected: boolean; onPress: () => void }) {
  const c = usePalette();
  const sample = useStylePalette(value);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      style={styles.option}>
      <View style={[styles.ring, { borderColor: selected ? c.primary : c.outlineVariant }]}>
        <View style={[styles.sample, { backgroundColor: sample.surface }]}>
          <Text style={[typeFor(value).displaySmall, { color: sample.onSurface }]}>24</Text>
          <Text style={[typeFor(value).labelMedium, { color: sample.onSurfaceVariant }]}>days in a row</Text>
          <View style={styles.links}>
            {[0, 1, 2, 3].map((i) => (
              <Svg key={i} width={LINK} height={LINK}>
                {value === 'dots' || i === 3 ? (
                  <Circle cx={LINK / 2} cy={LINK / 2} r={LINK / 2} fill={i === 3 ? sample.surfaceContainerHighest : sample.primary} />
                ) : (
                  <Path d={COOKIE_PATH} fill={sample.primary} />
                )}
              </Svg>
            ))}
          </View>
        </View>
      </View>
      <M3Text variant="labelLarge" color={selected ? c.onSurface : c.onSurfaceVariant}>
        {label}
      </M3Text>
    </Pressable>
  );
}

export function ThemePicker() {
  const { prefs, setPrefs } = useAppearance();
  return (
    <M3Host matchContents={{ vertical: true }} style={styles.segments}>
      <SingleChoiceSegmentedButtonRow modifiers={[fillMaxWidth()]}>
        {THEME_MODES.map(({ value, label }) => (
          <SegmentedButton key={value} selected={prefs.themeMode === value} onClick={() => setPrefs({ themeMode: value })}>
            <SegmentedButton.Label>
              <ComposeText>{label}</ComposeText>
            </SegmentedButton.Label>
          </SegmentedButton>
        ))}
      </SingleChoiceSegmentedButtonRow>
    </M3Host>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingTop: 12 },
  option: { flex: 1, alignItems: 'center', gap: 8 },
  ring: { alignSelf: 'stretch', borderWidth: 2, borderRadius: radius.lg + 6, padding: 4 },
  sample: { borderRadius: radius.lg, padding: 16 },
  links: { flexDirection: 'row', gap: 6, marginTop: 12 },
  segments: { marginTop: 12 },
});
