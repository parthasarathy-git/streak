import { CircularWavyProgressIndicator, LinearWavyProgressIndicator } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, size as sizeModifier } from '@expo/ui/jetpack-compose/modifiers';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { filledDots } from '@/theme/dots';
import { M3Host, useIsDots, usePalette } from '@/theme/m3';

const LINE_DOTS = 14;

/** A bar from 0 to 1 that fills its parent's width: a wavy line, or a row of dots in the Dot matrix style. */
export function ProgressBar({ progress, moving = false }: { progress: number; moving?: boolean }) {
  const c = usePalette();
  const dots = useIsDots();
  if (dots) {
    const filled = filledDots(progress, LINE_DOTS);
    return (
      <View style={styles.dotRow}>
        {Array.from({ length: LINE_DOTS }, (_, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i < filled ? c.primary : c.surfaceContainerHighest }]} />
        ))}
      </View>
    );
  }
  return (
    <M3Host matchContents={{ vertical: true }} style={styles.bar}>
      <LinearWavyProgressIndicator
        progress={progress}
        color={c.primary}
        trackColor={c.surfaceContainerHighest}
        waveSpeed={moving ? undefined : 0}
        modifiers={[fillMaxWidth()]}
      />
    </M3Host>
  );
}

/** A ring from 0 to 1: a wavy arc, or a circle of dots in the Dot matrix style. */
export function ProgressRing({
  progress,
  size,
  color,
  trackColor,
  dotCount = 24,
  clock = false,
}: {
  progress: number;
  size: number;
  color: string;
  trackColor: string;
  dotCount?: number;
  /** Mark the newest dot in red, like a clock's second hand. */
  clock?: boolean;
}) {
  const c = usePalette();
  const dots = useIsDots();
  if (!dots) {
    return (
      <M3Host matchContents>
        <CircularWavyProgressIndicator progress={progress} color={color} trackColor={trackColor} waveSpeed={0} modifiers={[sizeModifier(size, size)]} />
      </M3Host>
    );
  }
  // A clock always has a current dot, even in its first minutes.
  const filled = clock ? Math.min(dotCount, Math.floor(progress * dotCount) + 1) : filledDots(progress, dotCount);
  const r = Math.min(size / 28, (Math.PI * size) / dotCount / 3.2);
  const middle = size / 2;
  return (
    <Svg width={size} height={size}>
      {Array.from({ length: dotCount }, (_, i) => {
        const angle = (2 * Math.PI * i) / dotCount - Math.PI / 2;
        const now = clock && i === filled - 1;
        const reach = middle - r * 1.4;
        return (
          <Circle
            key={i}
            cx={middle + reach * Math.cos(angle)}
            cy={middle + reach * Math.sin(angle)}
            r={now ? r * 1.4 : r}
            fill={now ? c.tertiary : i < filled ? color : trackColor}
          />
        );
      })}
    </Svg>
  );
}

const styles = StyleSheet.create({
  bar: { flex: 1 },
  dotRow: { flex: 1, height: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
});
