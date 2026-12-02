import type { Account } from './types';

/**
 * Opaque proof that the platform passkey prompt succeeded for one account.
 *
 * Only this module can mint proofs, and each proof can be redeemed once. The
 * OS controller refuses to open or restore a session without a matching proof,
 * so no code path can switch into a session without that account's passkey.
 */
export interface SignInProof {
  readonly __brand: 'SignInProof';
}

interface ProofRecord {
  accountId: string;
  redeemed: boolean;
}

const issued = new WeakMap<SignInProof, ProofRecord>();

function mintProof(accountId: string): SignInProof {
  const proof = Object.freeze({}) as SignInProof;
  issued.set(proof, { accountId, redeemed: false });
  return proof;
}

/** True once per proof, and only for the account the passkey was used for. */
export function redeemProof(proof: SignInProof, accountId: string): boolean {
  const record = issued.get(proof);
  if (!record || record.redeemed || record.accountId !== accountId) return false;
  record.redeemed = true;
  return true;
}

/** True if the proof was minted for this account (redeemed or not). */
export function proofIsFor(proof: SignInProof, accountId: string): boolean {
  return issued.get(proof)?.accountId === accountId;
}

export type PasskeyResult =
  | { status: 'success'; proof: SignInProof }
  | { status: 'cancelled' }
  | { status: 'failed'; reason?: string };

export interface PasskeyProvider {
  request(account: Account, signal: AbortSignal): Promise<PasskeyResult>;
}

/* ------------------------------------------------------------------ */
/* WebAuthn: the real platform prompt                                  */
/* ------------------------------------------------------------------ */

function base64UrlToBytes(value: string): Uint8Array {
  const b64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

export interface WebAuthnOptions {
  /** Fetches a fresh challenge for this account from the auth server. */
  getChallenge: (account: Account) => Promise<Uint8Array>;
  /** Sends the assertion to the auth server and resolves true if it verifies. */
  verifyAssertion: (account: Account, credential: PublicKeyCredential) => Promise<boolean>;
  rpId?: string;
  timeoutMs?: number;
}

/**
 * Triggers the platform passkey prompt for one specific account. Because the
 * account's credential IDs are passed as `allowCredentials`, the prompt goes
 * straight to that account's passkey and never asks for the email again.
 */
export function createWebAuthnProvider(options: WebAuthnOptions): PasskeyProvider {
  return {
    async request(account, signal) {
      if (!('credentials' in navigator) || typeof PublicKeyCredential === 'undefined') {
        return { status: 'failed', reason: 'Passkeys are not supported on this device.' };
      }
      try {
        const challenge = await options.getChallenge(account);
        const credential = (await navigator.credentials.get({
          signal,
          mediation: 'required',
          publicKey: {
            challenge: challenge as BufferSource,
            rpId: options.rpId,
            timeout: options.timeoutMs ?? 60_000,
            userVerification: 'required',
            allowCredentials: account.credentialIds.map((id) => ({
              type: 'public-key' as const,
              id: base64UrlToBytes(id) as BufferSource,
            })),
          },
        })) as PublicKeyCredential | null;
        if (!credential) return { status: 'cancelled' };
        const ok = await options.verifyAssertion(account, credential);
        return ok ? { status: 'success', proof: mintProof(account.id) } : { status: 'failed', reason: 'Passkey not recognised.' };
      } catch (error) {
        // WebAuthn reports a user dismissal (and a timeout) as NotAllowedError.
        if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError')) {
          return { status: 'cancelled' };
        }
        return { status: 'failed', reason: error instanceof Error ? error.message : String(error) };
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Simulated prompt for the prototype (no auth server, no credentials) */
/* ------------------------------------------------------------------ */

export interface PendingPasskeyRequest {
  account: Account;
  approve(): void;
  cancel(): void;
  fail(): void;
}

type Listener = (request: PendingPasskeyRequest | null) => void;

/**
 * Stands in for the native OS passkey dialog in the prototype. The pending
 * request is shown by <SimulatedPasskeyDialog>, where the person testing can
 * approve, cancel or fail it.
 */
export class SimulatedPasskeyProvider implements PasskeyProvider {
  private listeners = new Set<Listener>();
  private current: PendingPasskeyRequest | null = null;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.current);
    return () => this.listeners.delete(listener);
  }

  get pending() {
    return this.current;
  }

  private emit() {
    for (const l of this.listeners) l(this.current);
  }

  request(account: Account, signal: AbortSignal): Promise<PasskeyResult> {
    return new Promise((resolve) => {
      const settle = (result: PasskeyResult) => {
        if (this.current !== request) return;
        this.current = null;
        signal.removeEventListener('abort', onAbort);
        this.emit();
        resolve(result);
      };
      const onAbort = () => settle({ status: 'cancelled' });
      const request: PendingPasskeyRequest = {
        account,
        approve: () => settle({ status: 'success', proof: mintProof(account.id) }),
        cancel: () => settle({ status: 'cancelled' }),
        fail: () => settle({ status: 'failed', reason: 'Simulated failure' }),
      };
      this.current = request;
      signal.addEventListener('abort', onAbort);
      this.emit();
    });
  }
}
