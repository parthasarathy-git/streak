import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

/** Same values as the expo-splash-screen plugin in app.json, so the hand-over is seamless. */
const SPLASH = { light: '#F7EDE2', dark: '#211A16', imageWidth: 120 };
const FADE_MS = 240;

/**
 * Android's native splash screen disappears in one frame. This overlay looks exactly like it
 * (same colour, same logo, same size), takes over once React has drawn its first frame, then
 * fades away to reveal the app.
 */
export function SplashOverlay() {
  const dark = useColorScheme() === 'dark';
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  // Once this first frame is on screen, hide the native splash underneath it, then unmount,
  // which plays the fade-out.
  return (
    <Animated.View
      exiting={FadeOut.duration(FADE_MS)}
      onLayout={() => {
        SplashScreen.hideAsync().finally(() => setVisible(false));
      }}
      style={[styles.overlay, { backgroundColor: dark ? SPLASH.dark : SPLASH.light }]}>
      <Image style={styles.logo} source={require('@/assets/images/splash-icon.png')} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  logo: { width: SPLASH.imageWidth, height: SPLASH.imageWidth },
});
