import Constants from 'expo-constants';

export const REPO_URL = 'https://github.com/parxtaa/streak';
// Opens the bug report form directly; the Feature idea form is one tap away on GitHub.
export const ISSUES_URL = `${REPO_URL}/issues/new?template=bug_report.yml`;

/**
 * The installed version, like "1.1.0 (build 12)". Release builds get both numbers from CI,
 * which writes the tag's version and the run number into app.json before building.
 */
export function appVersionLabel(): string {
  const version = Constants.expoConfig?.version ?? '?';
  const build = Constants.expoConfig?.android?.versionCode;
  return build ? `${version} (build ${build})` : version;
}
