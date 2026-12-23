import { isRunningInExpoGo } from 'expo';
import { File, Paths } from 'expo-file-system';
import { getContentUriAsync } from 'expo-file-system/legacy';
import { startActivityAsync } from 'expo-intent-launcher';
import { useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';

import { installedVersion, LATEST_RELEASE_API } from '@/lib/app-info';
import { getSettings, updateSettings, type Db } from '@/lib/db';
import { isNewer, parseRelease, shouldAutoCheck, type AvailableUpdate } from '@/lib/updates';

/**
 * In-app updates from GitHub Releases. Android can't update itself silently: Streak downloads
 * the new APK and hands it to Android's package installer, which asks the user to confirm.
 *
 * Only an installed release build can do that. In Expo Go and development builds the check
 * still runs (so the banner can be tried), but Update opens the release page instead.
 */
export const canInstallUpdates = Platform.OS === 'android' && !__DEV__ && !isRunningInExpoGo();

export type UpdatePhase = { kind: 'idle' } | { kind: 'downloading'; progress: number } | { kind: 'failed' };

export interface UpdateState {
  available: AvailableUpdate | null;
  dismissed: string | null;
  phase: UpdatePhase;
}

let state: UpdateState = { available: null, dismissed: null, phase: { kind: 'idle' } };
const listeners = new Set<() => void>();

function set(patch: Partial<UpdateState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useUpdateState(): UpdateState {
  return useSyncExternalStore(subscribe, () => state);
}

/** Whether the Today banner should show. */
export function bannerUpdate({ available, dismissed }: UpdateState): AvailableUpdate | null {
  return available && available.version !== dismissed ? available : null;
}

/** Asks GitHub for the latest release. Throws when offline or rate limited. */
async function fetchLatest(): Promise<AvailableUpdate | null> {
  const res = await fetch(LATEST_RELEASE_API, { headers: { Accept: 'application/vnd.github+json' } });
  if (res.status === 404) return null; // No release published yet.
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  return parseRelease(await res.json(), installedVersion());
}

async function check(db: Db): Promise<AvailableUpdate | null> {
  const found = await fetchLatest();
  await updateSettings(db, { lastUpdateCheck: new Date().toISOString(), pendingUpdate: found });
  set({ available: found });
  return found;
}

/**
 * On app start: restore a previously found update, then check GitHub if automatic checks are on
 * and the last check was over a day ago. Failures are silent.
 */
export async function startUpdateChecks(db: Db): Promise<void> {
  const s = await getSettings(db);
  const pending = s.pendingUpdate && isNewer(s.pendingUpdate.version, installedVersion()) ? s.pendingUpdate : null;
  set({ available: pending, dismissed: s.dismissedUpdate });
  if (!s.updateChecks || !shouldAutoCheck(s.lastUpdateCheck, new Date())) return;
  try {
    await check(db);
  } catch (e) {
    console.warn('[updates] automatic check failed', e);
  }
}

/** "Check now" in Settings. Also brings back a banner the user dismissed. */
export async function checkNow(db: Db): Promise<'available' | 'up-to-date' | 'failed'> {
  try {
    const found = await check(db);
    if (found) {
      await updateSettings(db, { dismissedUpdate: null });
      set({ dismissed: null });
    }
    return found ? 'available' : 'up-to-date';
  } catch (e) {
    console.warn('[updates] check failed', e);
    return 'failed';
  }
}

/** Hides the banner for this version. A newer one shows it again. */
export async function dismissUpdate(db: Db): Promise<void> {
  const version = state.available?.version ?? null;
  set({ dismissed: version });
  await updateSettings(db, { dismissedUpdate: version });
}

// Android's Intent.FLAG_GRANT_READ_URI_PERMISSION: lets the installer read our downloaded file.
const FLAG_GRANT_READ_URI_PERMISSION = 1;

/** Downloads the APK (with progress) and opens Android's installer for it. */
export async function installUpdate(): Promise<void> {
  const update = state.available;
  if (!update || state.phase.kind === 'downloading') return;
  if (!canInstallUpdates) {
    await Linking.openURL(update.pageUrl);
    return;
  }

  set({ phase: { kind: 'downloading', progress: 0 } });
  try {
    // The cache folder: Android may clear it when space runs low, which is fine for an installer.
    const apk = new File(Paths.cache, `streak-${update.version}.apk`);
    if (!(apk.exists && apk.size === update.size)) {
      let shown = 0;
      await File.downloadFileAsync(update.apkUrl, apk, {
        idempotent: true,
        onProgress: ({ bytesWritten, totalBytes }) => {
          const progress = bytesWritten / (totalBytes > 0 ? totalBytes : update.size);
          // Re-render at most once per percent.
          if (progress - shown >= 0.01) {
            shown = progress;
            set({ phase: { kind: 'downloading', progress } });
          }
        },
      });
    }
    // Other apps can't read our files directly; a content:// link grants the installer access.
    const contentUri = await getContentUriAsync(apk.uri);
    set({ phase: { kind: 'idle' } });
    await startActivityAsync('android.intent.action.VIEW', {
      data: contentUri,
      type: 'application/vnd.android.package-archive',
      flags: FLAG_GRANT_READ_URI_PERMISSION,
    });
  } catch (e) {
    console.warn('[updates] install failed', e);
    set({ phase: { kind: 'failed' } });
  }
}
