/**
 * Pure helpers for the GitHub Releases update check. No network or native code here,
 * so all of it is tested in Jest. See src/lib/update-store.ts for the side that runs it.
 */

export interface ReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

export interface AvailableUpdate {
  /** Like "1.2.0", without the v. */
  version: string;
  apkUrl: string;
  /** APK size in bytes. */
  size: number;
  /** The release page, for its notes or a manual download. */
  pageUrl: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function parseVersion(v: string): number[] | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v.trim());
  return m ? m.slice(1).map(Number) : null;
}

/** Whether the release tag (v1.2.0) is a newer version than the installed one (1.1.0). */
export function isNewer(latestTag: string, installed: string): boolean {
  const a = parseVersion(latestTag);
  const b = parseVersion(installed);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

/** The release's APK: the first asset whose name ends in .apk. */
export function pickApk(assets: ReleaseAsset[]): { url: string; size: number } | null {
  const apk = assets.find((a) => a.name.toLowerCase().endsWith('.apk'));
  return apk ? { url: apk.browser_download_url, size: apk.size } : null;
}

/** Reads GitHub's "latest release" response. Null unless it's newer than installed and has an APK. */
export function parseRelease(json: unknown, installed: string): AvailableUpdate | null {
  if (!json || typeof json !== 'object') return null;
  const r = json as { tag_name?: unknown; html_url?: unknown; assets?: unknown };
  if (typeof r.tag_name !== 'string' || typeof r.html_url !== 'string' || !Array.isArray(r.assets)) return null;
  if (!isNewer(r.tag_name, installed)) return null;
  const apk = pickApk(r.assets as ReleaseAsset[]);
  if (!apk) return null;
  return { version: r.tag_name.replace(/^v/, ''), apkUrl: apk.url, size: apk.size, pageUrl: r.html_url };
}

/** Automatic checks run at most once a day. A last check in the future (clock changed) doesn't block. */
export function shouldAutoCheck(lastCheckedAt: string | null, now: Date): boolean {
  if (!lastCheckedAt) return true;
  const elapsed = now.getTime() - new Date(lastCheckedAt).getTime();
  return Number.isNaN(elapsed) || elapsed < 0 || elapsed >= DAY_MS;
}
