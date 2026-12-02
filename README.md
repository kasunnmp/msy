# Maisey OS: faster account switching

> **Archived A/B/C prototype.** This root app (Versions A, B and C with the
> version picker, deployed at https://msy-green.vercel.app/) is frozen as of
> commit `e611e21`. Work continues on Version C alone in
> [`version-c/`](version-c/README.md), a separate project and deployment.

A prototype of quick switching between accounts saved on the same device.
Three versions for user testing share one switching core:

| Version | Where you switch | Target |
| --- | --- | --- |
| **Version A** | Power screen: Power → person → passkey | 2 clicks + passkey |
| | Lock screen: "SOMEONE ELSE?" row → person → passkey | 1 click + passkey |
| **Version B** | Account menu, right end of the Status Bar: avatar → person → passkey | 2 clicks + passkey |
| | Lock screen: "Switch accounts" → person → passkey | 2 clicks + passkey |
| **Version C** | Account switcher, left end of the Status Bar: current person → person → passkey | 2 clicks + passkey |
| | Lock screen: "Switch accounts" → person → passkey | 2 clicks + passkey |

In B and C the Power screen shows only its three actions (Lock screen, All
accounts, Log out), and the lock screen shows only the locked person and
"Switch accounts".

In code, B and C are the device setting
`statusBarAccountSwitcher = "B" | "D" | "off"`. Version C is `"D"` (the
spec's original name) and Version A is `"off"`. Only one switcher renders.

Design: Figma "Maisey OS – Core", flow section `4837-5572` (Version A).

## Notifications

Built from the ClickUp pages "Notifications" and "Notification Tray" and the
Figma pages `31-7473` and `31-8943`:

- **Cards:** Type A (1-on-1 and group messages), B (informational), C (Maisey AI)
  and D (critical, warning, auto-fixing). Glass card, 4-line preview (3 with
  actions), media thumbnail, unread dot, timestamps ("Now", "12m ago", "2h ago",
  "Yesterday", "24 Oct").
- **Bell:** the badge counts unviewed standard notifications plus unresolved
  persistent ones (critical alerts, @mentions, birthdays and time-sensitive
  events, action-required prompts). Closing the tray clears the standard ones.
  The bell rings when something arrives.
- **Tray:** slides in from the right (shadcn Drawer curve, closes faster) while
  its fog fades in place. The fog is the tray's own soft blur, fading out
  leftwards over about 700 px as in Figma. The rest of the desktop is not
  darkened. It closes on an outside click, the bell or Esc.
  Critical alerts are pinned first, then Today, Yesterday and Previous 7 days,
  newest first. It fills up to 85vh (minimum 340 px), then scrolls. "Load more"
  shows skeletons, and at the end of the 7 days becomes "View all in Action
  Hub". Notifications older than 7 days are archived.
- **Stacks:** in the tray, two or more from the same source stack (deck of
  cards, with a counter). On screen, a source stacks from its 4th
  notification. Clicking expands a stack (up to 8, then "View N more in Action
  Hub") and "Show less" collapses it.
- **Interactions:** clicking resolves a notification (moves it to the Action Hub
  and opens the app). Hover shows × (dismiss; "Clear all" on a stack) and the
  Ask Maisey dot with a tooltip. Right-click shows Ask Maisey and Dismiss.
  Swiping right dismisses. Type D alerts can't be dismissed, only resolved with
  their actions.
- **On screen:** new notifications slide in at the top right for 6 s (alerts
  stay). Hovering pauses them. While the tray is open they are hidden, not
  dismissed. Screen readers hear critical alerts assertively and the rest
  politely. Ctrl/Cmd+Shift+N focuses the latest notification.
- **Per person and private:** each person has their own notifications. They
  are encrypted with the session on lock and restored with their passkey. The
  lock screen shows only a redacted summary: sender or app name and "Sent a
  message" / "{App} Notification", with no actions or dismiss, and Level 3
  alerts hidden.
- **Demo:** two notifications arrive a few seconds after someone reaches their
  desktop. Turn them off in the version picker ("Incoming notifications", or the
  `-quiet` link ending).

Not included: notification sounds (the spec links licensed audio) and the
native OS hand-off when Maisey OS is in the background.

## Live

https://msy-green.vercel.app/ (Vercel). Participant links: `#a`, `#b`, `#c`,
e.g. https://msy-green.vercel.app/#c-4-accounts

## Run

```bash
npm install
npm run dev
```

### Version picker (user testing)

Opening the app with nothing after `#` shows a facilitator screen. On it you
choose:

- the version: A, B or C (C is the default);
- how many accounts are saved on the device;
- whether "Show unread counts for other accounts" is on (default off).

**Start** opens that setup full screen. **Copy link** gives a participant link
that opens straight into it.

| Link ending | Opens |
| --- | --- |
| `#c` | Version C, 10 accounts |
| `#b` | Version B, 10 accounts |
| `#a` | Version A, 10 accounts |
| `#c-4-accounts` | …with 4 accounts |
| `#b-1-account` | …on a single-account device |
| `#c-unread` | …with unread counts for other accounts on |

Links from before the rename still work: `#v1…` opens Version A and `#d…`
opens Version C.

Inside any version, the small faint button in the bottom-left corner (showing
the version letter) goes back to the picker.

To add a version, add an entry to `versions` in `src/versions/index.ts`.

Useful URL parameters (local dev):

| Parameter | Effect |
| --- | --- |
| `?version=c&accounts=4&unread=1` | Same as `#c-4-accounts-unread` |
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
| Account tile (Login), large and small size; signed-in dot, unread badge | `src/components/AccountTile.tsx` |
| Versions B and C: triggers, account menu / dropdown | `src/components/AccountSwitcher.tsx` |
| Status Bar surfaces (one open at a time), Quick Settings | `src/components/StatusBar.tsx`, `Popover.tsx`, `StatusPanels.tsx` |
| Accessible names | `src/os/labels.ts` |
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

- **Power screen background (all versions):** per review, the session action
  screen opens over the live desktop: the same wallpaper, with the Fog
  blurring the windows, Status Bar and Dock. The original Figma frame showed
  only the base wallpaper. The Fog and actions fade in.
- **Versions B and C Power screen:** per review, the session action screen shows
  only Lock screen, All accounts and Log out. Switching in B and C goes through the
  Status Bar switcher. Set per version with
  `sessionScreenAccounts: "row" | "none"`.
- **Versions B and C lock screen:** per review, the lock screen shows only the
  clock, the locked person and a "Switch accounts" button (the original
  design's tertiary button, 104 px from the bottom). The button opens the
  account grid, and "Back" returns here. Set per version with
  `lockScreenOtherAccounts: "row" | "switch-button"`. Version A keeps
  the "SOMEONE ELSE?" row and the Power screen row.
- **Account order (all lists):** per review, every list shows the most
  recently used account first: the Power screen row, "SOMEONE ELSE?", the
  account grid, and the B and C menus. This replaces the spec's fixed order by
  date added. A person counts as used until their session is locked, so after
  switching away from them they are at the top of the list.
- **Lock screen with many accounts:** "SOMEONE ELSE?" shows the 3 most
  recently used other accounts, mirroring the 4-tile limit on the session
  screen. With more accounts, an "All accounts" tertiary button appears below
  and opens the account grid, so every account stays reachable. Per review,
  there is no "Add account" here; it stays in the account grid.
- **Single-account lock screen:** the whole block under the locked person is
  hidden, including "Add account", to match the current single-user lock
  screen.
- **Passkey failed:** the focused avatar shakes and becomes a button to try
  again. The Login back-arrow button returns to where the switch started.
- **Cancel from B or C:** the menu reopens with focus on the row that was
  used ("return to where the switch started, unchanged").
- **Menu row highlight:** "primary" is taken as base/foreground `#202020`
  with white text. No primary colour token came through from Figma.
- **"Signed in":** the green dot appears on every account list (tiles, rows).
  The "Signed in" text appears only in the B and C rows, which have a text
  line for it. Tiles keep their organisation line as in Figma.
- **Unread counts:** a red badge on the avatar (tiles) or at the row end
  (B/C), only for other accounts and only when the setting is on. The setting
  is in the version picker and in Quick Settings.
- **"Manage accounts on this device":** opens the Login grid in the same way
  as "All accounts", so it locks the current session first.
- **Removing an account (Login grid, Figma `638-1197`):** hovering a tile (or
  focusing it with the keyboard) shows its hover variant and the "Dismiss" ×
  at the top-left. The × is its own button, "Remove {Name}, {Organisation}
  from this device". The design has no confirmation step, so a small dialog
  asks to confirm, in the style of the existing alert card, with Cancel
  focused first. It also says when a locked session will be closed. Removing
  closes and discards any kept session and takes the account off every list.
  It never deletes the account itself. Removing works only from the grid,
  where nobody is signed in on screen. Fewer than 4 tiles are centred, as in
  the Login frame.
- **Quick Settings, Notifications, Action Hub:** minimal panels, so that "one
  Status Bar surface open at a time" can be tested.
- **Wallpapers:** each demo person has a tint of the wallpaper, so the
  cross-fade to "their wallpaper" can be seen.
- **Log out:** ends the session (nothing is kept) and shows the account grid.
  Other people's locked sessions are untouched.
- **Add account:** a placeholder screen stands in for the existing Login "Add
  account" flow, which is not in this repository.
