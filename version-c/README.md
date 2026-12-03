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
| `?recent=5` | Minutes after leaving an account in which switching back skips the passkey (default 5, `0` always asks) |

### Switching back without the passkey

If someone switches back to their own account within 5 minutes of leaving it, from a signed-in desktop, the passkey is not asked again. After 5 minutes it is. The pass is issued only from a real passkey sign-in, used once, and dropped whenever the device locks (Lock screen, All accounts, Log out), so a locked device always asks for the passkey. See `RecentPass` in `src/os/passkey.ts`.

## Patients app

Open **Patients** from the Dock (the red heart). It follows the Reporting app's design: each patient has a **Patient Card**, a dashboard of tiles on a 12-column grid with 64px rows. All patients in it are fictional.

- **Sidebar:** *My patients* and *Shared with me* (shown only when something is shared). Pinned cards come first; hover a row to pin or unpin it; *View all* shows the rest. **+** starts a new, empty card.
- **Header:** title with Tag dots, a caret menu (Info, Rename, Pin, Share, Auto refresh, Export, Duplicate, Move to Trash) and pin. Click **Refreshed 1m ago** to refresh the whole card. On the right are **Edit**, the care-team avatars (4, then +N; they open Share) and **Export** (PDF, HTML, Markdown, CSV, Print).
- **Range:** Today, Week and Month, plus a menu with Last week, Last month, This year and Save view. Deltas name the period they compare with.
- **Tiles:** stats with a delta, a red alert tile, line charts (hover or arrow keys for exact values), and a medication list. Hover a tile and its footer becomes a grey pill that refreshes just that tile; its ⋮ menu exports it as PDF, PNG or CSV, with a progress toast you can cancel. A failed tile names which source failed and which loaded; there are also *No data* and *Not connected* tiles, and export is off for all three.
- **Edit:** shows the grid; each tile's menu has Duplicate and Delete.
- **Cara, the Care Minion:** the pill at the bottom left opens a chat.

Shared cards are read-only: no Edit, Rename, Share or Trash.

## Deploy (Vercel)

This folder is its own Vercel project. In Vercel: **Add New → Project**, import
this repository, set **Root Directory** to `version-c`, then deploy. Vercel
detects Vite: build command `npm run build`, output directory `dist`. The A/B/C
prototype at the repository root stays a separate Vercel project.
