import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import entries from '../changelog.json';

// The generator is a plain Node script so it runs in CI without a build step.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { render, problems, hasRelease } = require('../../../scripts/changelog.js');

describe('changelog script', () => {
  const sample = [
    { version: 'Unreleased', date: null, new: ['Coming soon'] },
    { version: '1.1.0', date: '2026-12-23', new: ['A'], improved: ['B'], fixed: ['C'] },
  ];

  it('renders Keep a Changelog markdown, sections in the order New, Improved, Fixed', () => {
    const md = render(sample);
    expect(md).toContain('## Unreleased\n\n### New\n\n- Coming soon\n');
    expect(md).toContain('## [1.1.0] - 2026-12-23\n\n### New\n\n- A\n\n### Improved\n\n- B\n\n### Fixed\n\n- C\n');
    expect(md).toContain('[1.1.0]: https://github.com/parxtaa/streak/releases/tag/v1.1.0');
  });

  it('finds problems: duplicates, bad dates, wrong order, empty entries, Unreleased not first', () => {
    expect(problems(sample)).toEqual([]);
    expect(problems([...sample, { version: '1.1.0', date: '2026-12-01', new: ['x'] }])).toContain('1.1.0 appears more than once');
    expect(problems([{ version: '1.0.0', date: '22/12/2026', new: ['x'] }])).toContain('1.0.0 has a bad date: 22/12/2026');
    expect(
      problems([
        { version: '1.0.0', date: '2026-12-22', new: ['x'] },
        { version: '1.1.0', date: '2026-12-23', new: ['y'] },
      ]),
    ).toContain('1.1.0 must come before 1.0.0 (newest first)');
    expect(problems([{ version: '1.0.0', date: '2026-12-22' }])).toContain('1.0.0 lists no changes');
    expect(problems([sample[1], sample[0]])).toContain('Unreleased must be the first entry');
  });

  it('knows which versions are released', () => {
    expect(hasRelease(sample, '1.1.0')).toBe(true);
    expect(hasRelease(sample, '1.2.0')).toBe(false);
    expect(hasRelease(sample, 'Unreleased')).toBe(false);
  });
});

describe('the real changelog', () => {
  it('has no problems', () => {
    expect(problems(entries)).toEqual([]);
  });

  it('matches CHANGELOG.md. Run `npm run changelog` after editing src/lib/changelog.json', () => {
    const file = readFileSync(join(__dirname, '../../../CHANGELOG.md'), 'utf8');
    expect(file).toBe(render(entries));
  });
});
