// The app's entry file: the usual Expo Router start, plus the home screen widgets, which Android
// can run without opening the app.
import 'expo-router/entry';

import { WIDGETS_SUPPORTED } from '@/widgets/refresh';

if (WIDGETS_SUPPORTED) require('@/widgets/register');
