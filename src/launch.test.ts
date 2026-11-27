import { launchHash, parseLaunch } from './launch';

describe('launch config', () => {
  it('opens the picker when no version is given', () => {
    expect(parseLaunch('', '')).toBeNull();
  });

  it('round-trips hashes', () => {
    for (const accounts of [10, 4, 1]) {
      const config = { versionId: 'v1', accounts };
      expect(parseLaunch(launchHash(config), '')).toEqual(config);
    }
    expect(launchHash({ versionId: 'v1', accounts: 1 })).toBe('#v1-1-account');
    expect(launchHash({ versionId: 'v2', accounts: 10 })).toBe('#v2');
  });

  it('keeps the earlier preview links working', () => {
    expect(parseLaunch('#single-account', '')).toEqual({ versionId: 'v1', accounts: 1 });
    expect(parseLaunch('#four-accounts', '')).toEqual({ versionId: 'v1', accounts: 4 });
  });

  it('reads the query form', () => {
    expect(parseLaunch('', '?version=v1&accounts=4')).toEqual({ versionId: 'v1', accounts: 4 });
  });
});
