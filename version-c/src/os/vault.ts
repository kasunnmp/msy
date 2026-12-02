import { proofIsFor, type SignInProof } from './passkey';
import type { SessionSnapshot } from './types';

interface Sealed {
  iv: Uint8Array;
  ciphertext: ArrayBuffer;
}

/**
 * Holds the sessions of users who are signed in but locked.
 *
 * When a session is locked its snapshot (open apps, window layout, window
 * content) is encrypted with AES-GCM and the plaintext is dropped from the
 * UI state, so nothing of it is rendered or reachable while someone else is
 * active. It can only be opened again with a sign-in proof for that account.
 *
 * Prototype limitation: the per-account key is a non-extractable CryptoKey
 * kept in memory. On a real device it should be derived from or wrapped by the
 * account's authenticator (for example the WebAuthn PRF extension), so the key
 * itself is unavailable without that user's passkey.
 */
export class SessionVault {
  private sealed = new Map<string, Sealed>();
  private keys = new Map<string, CryptoKey>();

  constructor(private readonly subtle: SubtleCrypto = globalThis.crypto.subtle) {}

  has(accountId: string): boolean {
    return this.sealed.has(accountId);
  }

  async seal(accountId: string, snapshot: SessionSnapshot): Promise<void> {
    let key = this.keys.get(accountId);
    if (!key) {
      key = await this.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      this.keys.set(accountId, key);
    }
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const plaintext = new TextEncoder().encode(JSON.stringify(snapshot));
    const ciphertext = await this.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: new TextEncoder().encode(accountId) }, key, plaintext);
    this.sealed.set(accountId, { iv, ciphertext });
  }

  /** Decrypts and removes the session. Requires a passkey proof for this account. */
  async open(accountId: string, proof: SignInProof): Promise<SessionSnapshot> {
    if (!proofIsFor(proof, accountId)) throw new Error('A passkey for this account is required.');
    const entry = this.sealed.get(accountId);
    const key = this.keys.get(accountId);
    if (!entry || !key) throw new Error('No kept session for this account.');
    const plaintext = await this.subtle.decrypt(
      { name: 'AES-GCM', iv: entry.iv as BufferSource, additionalData: new TextEncoder().encode(accountId) },
      key,
      entry.ciphertext,
    );
    this.sealed.delete(accountId);
    return JSON.parse(new TextDecoder().decode(plaintext)) as SessionSnapshot;
  }

  discard(accountId: string): void {
    this.sealed.delete(accountId);
    this.keys.delete(accountId);
  }
}
