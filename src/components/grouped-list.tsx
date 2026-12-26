import { Children, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { M3Text, usePalette } from '@/theme/m3';

const OUTER = 24;
const INNER = 4;

/**
 * Material 3 Expressive grouped list: rows joined into one block with large outer corners,
 * small inner corners and a 2dp gap between rows.
 */
export function GroupedList({ title, children }: { title?: string; children: ReactNode }) {
  const c = usePalette();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={styles.section}>
      {title && (
        <M3Text variant="titleSmall" color={c.primary} style={styles.title} accessibilityRole="header">
          {title}
        </M3Text>
      )}
      <View style={styles.group}>
        {rows.map((row, i) => (
          <View
            key={row.key ?? i}
            style={{
              borderTopLeftRadius: i === 0 ? OUTER : INNER,
              borderTopRightRadius: i === 0 ? OUTER : INNER,
              borderBottomLeftRadius: i === rows.length - 1 ? OUTER : INNER,
              borderBottomRightRadius: i === rows.length - 1 ? OUTER : INNER,
              overflow: 'hidden',
              backgroundColor: c.surfaceContainer,
            }}>
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

/** One row: leading slot, a title with supporting text (and optional content below it), and a trailing slot. */
export function ListRow({
  leading,
  title,
  titleLines = 1,
  supporting,
  supportingColor,
  wrapSupporting = false,
  below,
  trailing,
  onPress,
  titleColor,
  accessibilityLabel,
  style,
}: {
  leading?: ReactNode;
  title: string;
  /** How many lines the title may take before it's cut off. */
  titleLines?: number;
  supporting?: string;
  supportingColor?: string;
  /** Let the supporting text run onto more lines instead of cutting it off. For short text beside a wide trailing slot. */
  wrapSupporting?: boolean;
  below?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  titleColor?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = usePalette();
  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <M3Text variant="titleMedium" color={titleColor ?? c.onSurface} numberOfLines={titleLines}>
          {title}
        </M3Text>
        {supporting && (
          <M3Text
            variant="bodyMedium"
            color={supportingColor ?? c.onSurfaceVariant}
            numberOfLines={wrapSupporting ? undefined : 1}
            textBreakStrategy="balanced">
            {supporting}
          </M3Text>
        )}
        {below}
      </View>
      {trailing}
    </>
  );
  // A disabled Pressable would still count as one element for screen readers, hiding controls inside the row.
  if (!onPress) {
    return (
      <View accessibilityLabel={accessibilityLabel} style={[styles.row, style]}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: c.onSurface, foreground: true }}
      style={[styles.row, style]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  title: { paddingHorizontal: 16 },
  group: { gap: 2 },
  row: { minHeight: 80, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 16 },
  text: { flex: 1, gap: 2 },
});
