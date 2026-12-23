import data from './changelog.json';

/** One version's changes. Edit src/lib/changelog.json, then run `npm run changelog` to update CHANGELOG.md. */
export interface ChangelogEntry {
  /** Like "1.2.0", or "Unreleased" for changes not shipped yet. */
  version: string;
  /** Release day as YYYY-MM-DD, or null while unreleased. */
  date: string | null;
  new?: string[];
  improved?: string[];
  fixed?: string[];
}

export const CHANGELOG: ChangelogEntry[] = data;

export const CHANGELOG_SECTIONS = [
  { key: 'new', title: 'New' },
  { key: 'improved', title: 'Improved' },
  { key: 'fixed', title: 'Fixed' },
] as const;

/** "23 Dec 2026" in the phone's language. Built from the parts so no time zone can shift the day. */
export function releaseDateLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
