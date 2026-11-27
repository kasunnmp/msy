export interface Organisation {
  name: string;
  /** Image layers for the small organisation avatar, bottom to top. */
  logoLayers: AvatarLayer[];
}

export interface AvatarLayer {
  src: string;
  /** Optional crop used by a few logos in the design (e.g. Origin). */
  style?: 'cover-tall';
}

export interface Account {
  id: string;
  firstName: string;
  lastName: string;
  organisation: Organisation;
  avatarLayers: AvatarLayer[];
  /** Epoch ms of the last successful sign-in on this device. */
  lastUsedAt: number;
  /**
   * WebAuthn credential IDs (base64url) registered for this account on this
   * device. Used as `allowCredentials` so the platform prompt only offers this
   * account's passkey: the user is never asked for their email again.
   */
  credentialIds: string[];
}

export type AppId = 'workspace' | 'mail' | 'messages' | 'files';

export interface AppWindow {
  id: string;
  appId: AppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  /** User content in the window. Part of the session, so it is sealed on lock. */
  text: string;
}

/** Everything that makes up a user's running session. */
export interface SessionSnapshot {
  windows: AppWindow[];
}

/** Where a passkey request was started from, so cancel can return there. */
export type Origin =
  | { kind: 'session' }
  | { kind: 'lock'; mode: LockMode; page?: number };

export type LockMode = 'default' | 'all';

export type View =
  | { kind: 'desktop' }
  | { kind: 'session' }
  | { kind: 'lock'; mode: LockMode; page: number }
  | { kind: 'passkey'; accountId: string; origin: Origin; phase: 'prompt' | 'failed'; attempt: number }
  | { kind: 'loading'; accountId: string }
  | { kind: 'add-account'; origin: Origin };

export const fullName = (a: Pick<Account, 'firstName' | 'lastName'>) => `${a.firstName} ${a.lastName}`;
