import { isNewer, parseRelease, pickApk, shouldAutoCheck } from '../updates';

describe('isNewer', () => {
  it('compares each number, not the text', () => {
    expect(isNewer('v1.10.0', '1.9.0')).toBe(true);
    expect(isNewer('v1.2.0', '1.1.9')).toBe(true);
    expect(isNewer('v2.0.0', '1.99.99')).toBe(true);
  });

  it('is false for the same or an older version', () => {
    expect(isNewer('v1.1.0', '1.1.0')).toBe(false);
    expect(isNewer('v1.0.9', '1.1.0')).toBe(false);
  });

  it('accepts tags with or without the v', () => {
    expect(isNewer('1.2.0', '1.1.0')).toBe(true);
  });

  it('is false when either version cannot be read', () => {
    expect(isNewer('nightly', '1.1.0')).toBe(false);
    expect(isNewer('v1.2.0', '?')).toBe(false);
  });
});

describe('pickApk', () => {
  it('takes the first .apk asset', () => {
    const assets = [
      { name: 'notes.txt', browser_download_url: 'https://x/notes.txt', size: 1 },
      { name: 'streak-1.2.0-20.apk', browser_download_url: 'https://x/a.apk', size: 85_000_000 },
      { name: 'other.apk', browser_download_url: 'https://x/b.apk', size: 2 },
    ];
    expect(pickApk(assets)).toEqual({ url: 'https://x/a.apk', size: 85_000_000 });
  });

  it('is null when there is no APK', () => {
    expect(pickApk([{ name: 'source.zip', browser_download_url: 'https://x/s.zip', size: 1 }])).toBeNull();
  });
});

describe('parseRelease', () => {
  const json = {
    tag_name: 'v1.2.0',
    html_url: 'https://github.com/parxtaa/streak/releases/tag/v1.2.0',
    assets: [{ name: 'streak-1.2.0-20.apk', browser_download_url: 'https://x/a.apk', size: 85_000_000 }],
  };

  it('reads a newer release', () => {
    expect(parseRelease(json, '1.1.0')).toEqual({
      version: '1.2.0',
      apkUrl: 'https://x/a.apk',
      size: 85_000_000,
      pageUrl: 'https://github.com/parxtaa/streak/releases/tag/v1.2.0',
    });
  });

  it('is null when the release is not newer', () => {
    expect(parseRelease(json, '1.2.0')).toBeNull();
  });

  it('is null for a release without an APK or a malformed response', () => {
    expect(parseRelease({ ...json, assets: [] }, '1.1.0')).toBeNull();
    expect(parseRelease({ message: 'API rate limit exceeded' }, '1.1.0')).toBeNull();
    expect(parseRelease(null, '1.1.0')).toBeNull();
  });
});

describe('shouldAutoCheck', () => {
  const now = new Date('2026-12-23T12:00:00Z');

  it('checks when it never has', () => {
    expect(shouldAutoCheck(null, now)).toBe(true);
  });

  it('checks at most once a day', () => {
    expect(shouldAutoCheck('2026-12-23T00:00:01Z', now)).toBe(false);
    expect(shouldAutoCheck('2026-12-22T12:00:00Z', now)).toBe(true);
  });

  it('checks again if the clock went backwards past the last check', () => {
    expect(shouldAutoCheck('2027-01-05T00:00:00Z', now)).toBe(true);
  });
});
