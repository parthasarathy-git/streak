import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { M3Text, radius, usePalette } from '@/theme/m3';

const ICONS: Record<string, IconName> = { index: 'habits', tasks: 'tasks' };

/** Material 3 navigation bar: the open tab's icon sits in a filled pill. */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const c = usePalette();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { backgroundColor: c.surfaceContainer, paddingBottom: insets.bottom }]}>
      {state.routes.map((route, i) => {
        const focused = i === state.index;
        const label = descriptors[route.key].options.title ?? route.name;
        return (
          <Pressable
            key={route.key}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            }}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            android_ripple={{ color: c.onSurface, borderless: true, radius: 56 }}
            style={styles.tab}>
            <View style={[styles.pill, focused && { backgroundColor: c.secondaryContainer }]}>
              <Icon name={ICONS[route.name]} color={focused ? c.onSecondaryContainer : c.onSurfaceVariant} />
            </View>
            <M3Text variant="labelMedium" color={focused ? c.onSurface : c.onSurfaceVariant}>
              {label}
            </M3Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row' },
  tab: { flex: 1, height: 72, alignItems: 'center', justifyContent: 'center', gap: 4 },
  pill: { width: 56, height: 32, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
