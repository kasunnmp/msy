import { launchHash, parseLaunch } from './launch';

describe('launch config', () => {
  it('opens the picker when no version is given', () => {
    expect(parseLaunch('', '')).toBeNull();
  });

  it('round-trips hashes', () => {
    for (const versionId of ['d', 'b', 'v1'])
      for (const accounts of [10, 4, 1])
        for (const showUnreadCounts of [false, true]) {
          const config = { versionId, accounts, showUnreadCounts };
          expect(parseLaunch(launchHash(config), '')).toEqual(config);
        }
    expect(launchHash({ versionId: 'd', accounts: 10, showUnreadCounts: false })).toBe('#d');
    expect(launchHash({ versionId: 'b', accounts: 1, showUnreadCounts: true })).toBe('#b-1-account-unread');
  });

  it('keeps the earlier preview links working', () => {
    expect(parseLaunch('#single-account', '')).toEqual({ versionId: 'v1', accounts: 1, showUnreadCounts: false });
    expect(parseLaunch('#v1-4-accounts', '')).toEqual({ versionId: 'v1', accounts: 4, showUnreadCounts: false });
  });

  it('reads the query form', () => {
    expect(parseLaunch('', '?version=b&accounts=4&unread=1')).toEqual({ versionId: 'b', accounts: 4, showUnreadCounts: true });
  });
});
