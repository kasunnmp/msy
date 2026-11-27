# Maisey OS: faster account switching

A prototype of quick switching between accounts saved on the same device.
Design: Figma "Maisey OS – Core", flow section `4837:5572`.

- **From the desktop:** Power → click a person → passkey (2 clicks + passkey).
- **From the lock screen:** click a person → passkey (1 click + passkey).

## Run

```bash
npm install
npm run dev
```

Useful URL parameters:

| Parameter | Effect |
| --- | --- |
| `?accounts=1` | Single-account device (no account rows) |
| `?accounts=4` | Any number of saved accounts, 1–10 (default 10) |
| `#single-account`, `#four-accounts` | Same as `?accounts=1` / `?accounts=4`, for hosted previews |
| `?passkey=webauthn` | Use the real platform prompt instead of the simulated one (needs an auth server, see below) |

```bash
npm test          # unit + UI tests (Vitest, Testing Library)
npm run build     # typecheck + production build
```

## How it works

| Area | File |
| --- | --- |
| Flow and state (session screen, lock screen, passkey, sign-in) | `src/os/controller.ts` |
| Passkey prompt: WebAuthn provider + simulated provider, one-time sign-in proofs | `src/os/passkey.ts` |
| Locked sessions, encrypted with AES-GCM | `src/os/vault.ts` |
| Account tile (Login), large and small size | `src/components/AccountTile.tsx` |
| Session action screen | `src/screens/SessionScreen.tsx` |
| Lock screen (default state + account grid) | `src/screens/LockScreen.tsx` |
| Focused state, passkey and loading | `src/screens/FocusedAccountScreen.tsx` |

### Security model

- Selecting an account only shows the focused state and asks for that account's
  passkey. The WebAuthn request passes the account's credential IDs as
  `allowCredentials`, so the email is never asked for again.
- A successful prompt mints a **one-time proof** bound to that account. The
  controller will not open or restore a session without redeeming a matching
  proof, and the vault will not decrypt a session without one. A proof for
  account C cannot unlock account B.
- When a user is switched away from, their windows are removed from UI state
  (nothing is rendered) and the snapshot is **encrypted** in the vault. It is
  decrypted only when that user signs in with their own passkey.
- Cancel returns to the screen the user came from with nothing changed. A
  failure shakes the avatar and nothing is unlocked.

**Before production:**

1. `verifyAssertion` must verify the assertion on the auth server.
2. The vault key should be bound to the authenticator (for example with the
   WebAuthn PRF extension) instead of being held in memory.

`?passkey=webauthn` wires the real prompt but deliberately fails verification
until (1) is connected.

### Decisions to confirm with design

- **Lock screen with many accounts:** "SOMEONE ELSE?" shows the 3 most
  recently used other accounts (as in the design, mirroring the 4-tile limit on
  the session screen). With more accounts, an "All accounts" tertiary button
  appears next to "Add account" and opens the account grid, so every account
  stays reachable.
- **Single-account lock screen:** the whole block under the locked user is
  hidden, including "Add account", to match the current single-user lock
  screen.
- **Passkey failed:** the focused avatar shakes and becomes a button to try
  again. The Login back-arrow button returns to the previous screen.
- **Log out:** ends the session (nothing is kept) and shows the account grid.
  Other users' locked sessions are untouched.
- **Add account:** a placeholder screen stands in for the existing Login "Add
  account" flow, which is not in this repository.
