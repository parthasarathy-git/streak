#!/usr/bin/env node
/**
 * Streak's changelog. The entries live in src/lib/changelog.json, which the app also shows
 * under Settings → About → What's new. This script writes CHANGELOG.md from them.
 *
 *   node scripts/changelog.js                       write CHANGELOG.md
 *   node scripts/changelog.js --require-version 1.3.0  fail unless 1.3.0 has a dated entry (used by the release build)
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'src/lib/changelog.json');
const OUTPUT = path.join(ROOT, 'CHANGELOG.md');
const RELEASES = 'https://github.com/parxtaa/streak/releases/tag';

const SECTIONS = [
  ['new', 'New'],
  ['improved', 'Improved'],
  ['fixed', 'Fixed'],
];

function isUnreleased(entry) {
  return entry.date === null;
}

/** [1, 2, 0] for "1.2.0", or null. */
function versionParts(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  return m ? m.slice(1).map(Number) : null;
}

function compareVersions(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Everything wrong with the entries, as sentences. Empty when the changelog is fine. */
function problems(entries) {
  const found = [];
  const seen = new Set();
  let previous = null;
  entries.forEach((entry, i) => {
    const { version, date } = entry;
    if (seen.has(version)) found.push(`${version} appears more than once`);
    seen.add(version);
    if (!SECTIONS.some(([key]) => (entry[key] ?? []).length > 0)) found.push(`${version} lists no changes`);
    if (isUnreleased(entry)) {
      if (i !== 0) found.push('Unreleased must be the first entry');
      if (version !== 'Unreleased') found.push(`An entry without a date must be called Unreleased, not ${version}`);
      return;
    }
    const parts = versionParts(version);
    if (!parts) found.push(`${version} is not a version like 1.2.0`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) found.push(`${version} has a bad date: ${date}`);
    if (parts && previous && compareVersions(parts, previous.parts) >= 0) {
      found.push(`${version} must come before ${previous.version} (newest first)`);
    }
    if (parts) previous = { version, parts };
  });
  return found;
}

/** Whether `version` (like 1.2.0) has a dated, released entry. */
function hasRelease(entries, version) {
  return entries.some((e) => e.version === version && !isUnreleased(e));
}

/** CHANGELOG.md, in the Keep a Changelog format. */
function render(entries) {
  const lines = [
    '# Changelog',
    '',
    "What changed in each version of Streak. The app shows the same list under Settings → About → What's new.",
    '',
    '<!-- Generated from src/lib/changelog.json by `npm run changelog`. Edit that file, not this one. -->',
  ];
  for (const entry of entries) {
    lines.push('', isUnreleased(entry) ? '## Unreleased' : `## [${entry.version}] - ${entry.date}`);
    for (const [key, title] of SECTIONS) {
      const items = entry[key] ?? [];
      if (items.length === 0) continue;
      lines.push('', `### ${title}`, '', ...items.map((item) => `- ${item}`));
    }
  }
  const released = entries.filter((e) => !isUnreleased(e));
  if (released.length > 0) {
    lines.push('', ...released.map((e) => `[${e.version}]: ${RELEASES}/v${e.version}`));
  }
  return lines.join('\n') + '\n';
}

function main(args) {
  const entries = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const found = problems(entries);
  if (found.length > 0) {
    console.error(`src/lib/changelog.json has problems:\n- ${found.join('\n- ')}`);
    process.exit(1);
  }

  const requireIndex = args.indexOf('--require-version');
  if (requireIndex !== -1) {
    const version = args[requireIndex + 1];
    if (!hasRelease(entries, version)) {
      console.error(
        `The changelog has no entry for ${version}. In src/lib/changelog.json, rename "Unreleased" to "${version}", ` +
          "give it today's date, run `npm run changelog`, and commit before tagging.",
      );
      process.exit(1);
    }
    console.log(`Changelog has an entry for ${version}.`);
    return;
  }

  fs.writeFileSync(OUTPUT, render(entries));
  console.log(`Wrote ${path.relative(ROOT, OUTPUT)} (${entries.length} entries).`);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { render, problems, hasRelease };
