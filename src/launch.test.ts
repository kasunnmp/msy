import { launchHash, parseLaunch } from './launch';

describe('launch config', () => {
  it('opens the picker when no version is given', () => {
    expect(parseLaunch('', '')).toBeNull();
  });

  it('round-trips hashes', () => {
    for (const versionId of ['c', 'b', 'a'])
      for (const accounts of [10, 4, 1])
        for (const showUnreadCounts of [false, true]) {
          const config = { versionId, accounts, showUnreadCounts };
          expect(parseLaunch(launchHash(config), '')).toEqual(config);
        }
    expect(launchHash({ versionId: 'c', accounts: 10, showUnreadCounts: false })).toBe('#c');
    expect(launchHash({ versionId: 'b', accounts: 1, showUnreadCounts: true })).toBe('#b-1-account-unread');
  });

  it('keeps the earlier preview links working', () => {
    expect(parseLaunch('#single-account', '')).toEqual({ versionId: 'a', accounts: 1, showUnreadCounts: false });
    expect(parseLaunch('#v1-4-accounts', '')).toEqual({ versionId: 'a', accounts: 4, showUnreadCounts: false });
    expect(parseLaunch('#d-unread', '')).toEqual({ versionId: 'c', accounts: 10, showUnreadCounts: true });
    expect(parseLaunch('', '?version=d')).toMatchObject({ versionId: 'c' });
  });

  it('reads the query form', () => {
    expect(parseLaunch('', '?version=b&accounts=4&unread=1')).toEqual({ versionId: 'b', accounts: 4, showUnreadCounts: true });
  });
});
