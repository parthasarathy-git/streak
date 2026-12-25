import { Pressable, StyleSheet, View } from 'react-native';

import { FAB_SIZE } from '@/components/fab-menu';
import { Icon } from '@/components/icons';
import { usePalette } from '@/theme/m3';

/** A plain FAB for a screen with one thing to add. Looks like the closed FabMenu. */
export function Fab({ label, bottom, onPress }: { label: string; bottom: number; onPress: () => void }) {
  const c = usePalette();
  return (
    <View style={[styles.fab, { bottom, backgroundColor: c.primaryContainer }]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        android_ripple={{ color: c.onPrimaryContainer, foreground: true }}
        style={styles.press}>
        <Icon name="add" color={c.onPrimaryContainer} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', right: 16, width: FAB_SIZE, height: FAB_SIZE, borderRadius: 16, overflow: 'hidden', elevation: 3 },
  press: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
