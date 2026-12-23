import { getMaterialColors } from '@expo/ui/jetpack-compose';
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native';

import { Icon } from '@/components/icons';
import { usePalette } from '@/theme/m3';
import { PRESETS } from '@/theme/presets';

const SIZE = 44;

/**
 * A row of colour presets. Each circle shows the preset's real primary colour in the current
 * light or dark mode, so what you tap is what the app turns into.
 */
export function ColorSwatches({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const c = usePalette();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {PRESETS.map((p) => {
        const colors = getMaterialColors({ scheme, seedColor: p.seed });
        const isSelected = p.id === selected;
        return (
          <Pressable
            key={p.id}
            onPress={() => onSelect(p.id)}
            accessibilityRole="radio"
            accessibilityLabel={p.name}
            accessibilityState={{ checked: isSelected }}
            hitSlop={4}
            style={[styles.ring, { borderColor: isSelected ? c.onSurface : 'transparent' }]}>
            <View style={[styles.swatch, { backgroundColor: colors.primary }]}>
              {isSelected && <Icon name="check" size={20} color={colors.onPrimary} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 12 },
  ring: { width: SIZE + 8, height: SIZE + 8, borderRadius: (SIZE + 8) / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
});
