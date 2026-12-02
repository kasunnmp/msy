# Maisey OS: account switching, Version C

The project for improving **Version C**: the account switcher at the left end of
the Status Bar. It started as a copy of Version C from the A/B/C prototype at
the repository root, with the version picker and Versions A and B removed.

| Where | How you switch |
| --- | --- |
| Desktop | Current person (top left) → person → passkey: 2 clicks + passkey |
| Lock screen | "Switch accounts" → person → passkey |
| Power screen | Lock screen, All accounts, Log out only |

Included: the passkey switching core (sealed sessions, one-time passkey proofs,
toasts, cross-fade), notifications (tray, on-screen cards, lock-screen
redaction), account removal from the Login grid, Quick Settings and the Action
Hub.

## Run

```bash
npm install
npm run dev
```

```bash
npm test          # Vitest + Testing Library
npm run build     # typecheck + production build (dist/)
```

URL parameters for testing:

| Parameter | Effect |
| --- | --- |
| `?accounts=4` | Number of saved accounts (1–10, default 10) |
| `?unread=1` | Show unread counts for other accounts |
| `?incoming=0` | No scripted incoming notifications |
| `?passkey=webauthn` | Real platform passkey prompt (needs an auth server) |

## Deploy (Vercel)

This folder is its own Vercel project. In Vercel: **Add New → Project**, import
this repository, set **Root Directory** to `version-c`, then deploy. Vercel
detects Vite: build command `npm run build`, output directory `dist`. The A/B/C
prototype at the repository root stays a separate Vercel project.
