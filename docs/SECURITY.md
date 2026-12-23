# Security Model Overview (Issue #424)

How the Ahjoor frontend handles sign-in, second factors, sessions and browser storage, and how to report a vulnerability.

The frontend is a Next.js client for a Stellar-based savings-circle app. **Funds are controlled by the user's Stellar wallet; the app never sees or stores private keys or seed phrases.** Everything below is about protecting the app session and account settings on top of that.

> **Status:** several features (2FA, passkeys, active sessions) run client-side only until the auth API ships. Each section says what is enforced today and what moves server-side later.

---

## Table of Contents

1. [Auth tokens: storage and refresh](#auth-tokens-storage-and-refresh)
2. [Two-factor authentication (TOTP)](#two-factor-authentication-totp)
3. [Passkeys (WebAuthn)](#passkeys-webauthn)
4. [Session timeout and active sessions](#session-timeout-and-active-sessions)
5. [Anti-phishing phrase](#anti-phishing-phrase)
6. [What is and isn't stored in the browser](#what-is-and-isnt-stored-in-the-browser)
7. [Reporting a vulnerability](#reporting-a-vulnerability)

---

## Auth tokens: storage and refresh

**Code:** [`lib/api/authToken.ts`](../lib/api/authToken.ts), [`lib/api/httpAdapter.ts`](../lib/api/httpAdapter.ts), [`contexts/WalletContext.tsx`](../contexts/WalletContext.tsx)

### Getting a token (SEP-10)

Sign-in uses [SEP-10 Stellar Web Authentication](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0010.md):

1. `WalletContext.authenticateWallet` asks the API for a challenge transaction for the wallet address (`apiClient.getAuthChallenge`).
2. The connected wallet (Freighter or one supported by Stellar Wallets Kit) signs the challenge. The app rejects the result if the wallet signed with a different address than the one requested.
3. The signed transaction is exchanged for a session token (`apiClient.exchangeAuthChallenge`).
4. `storeAuthToken(token, expiresAt, expiresIn)` saves it.

Passkey "wallets" can't sign SEP-10 challenges yet; that path throws a clear error.

### Where the token lives

- **`sessionStorage`**, key `ahjoor_sep10_session`, as `{ token, expiresAt }`. It is scoped to the browser tab and cleared when the tab closes. It is **never** written to `localStorage` or cookies.
- An in-memory copy (`memoryToken`) avoids re-parsing on every request.
- If `sessionStorage` is unavailable (e.g. blocked storage), `storeAuthToken` throws instead of silently falling back to a less safe store.
- Malformed stored values are discarded (`clearAuthToken`).

### Using the token

`httpAdapter` adds `Authorization: Bearer <token>` to API requests (unless a request opts out with `includeAuth: false`).

### Expiry and refresh

There is **no silent refresh token**. Instead:

- `getAuthToken()` checks `expiresAt` before each request. An expired token is cleared and the `stellar-auth-required` event fires.
- A `401` response from the API while a token was sent also calls `notifyAuthRequired()`, which clears the token and fires the same event.
- `WalletContext` listens for `stellar-auth-required` and shows a re-authentication prompt. Signing a fresh SEP-10 challenge stores a new token.
- `disconnect()` in `WalletContext` clears the token.

This keeps long-lived credentials out of the browser: the worst case for a stolen token is the remaining lifetime of one tab's session.

---

## Two-factor authentication (TOTP)

**Code:** [`lib/twoFactor.ts`](../lib/twoFactor.ts), [`components/settings/TwoFactorSetup.tsx`](../components/settings/TwoFactorSetup.tsx), [`components/settings/TwoFactorChallengeModal.tsx`](../components/settings/TwoFactorChallengeModal.tsx)

### Setup flow

1. **Settings → Security → Two-factor authentication.** `startTwoFactorSetup` generates a 160-bit secret and an `otpauth://` URI (SHA-1, 6 digits, 30-second period, issuer "Ahjoor"), shown as a QR code and as text.
2. The user scans it into an authenticator app and enters a code. `verifyTotpToken` accepts it within ±1 time step.
3. Ten one-time backup codes (`XXXX-XXXX`, unambiguous characters) are shown **once**. `completeTwoFactorSetup` stores only their SHA-256 hashes.
4. 2FA can be turned off from the same section (`disableTwoFactor`).

### Where it is enforced

When 2FA is on (`isTwoFactorEnabled()`), these actions require a valid code first:

- **Connecting a wallet** on the wallet page opens `TwoFactorChallengeModal`.
- **Turning off the withdrawal cooldown** (`WithdrawalCooldownSection`) asks for a code, and is only allowed when 2FA is on.
- **Disabling 2FA** itself requires a current code.

`verifyBackupCode` exists for backup-code sign-in but is not wired into the challenge modal yet. New sensitive actions should reuse `TwoFactorChallengeModal` rather than building their own prompt.

### Limitations (until the auth API exists)

- The TOTP **secret is stored in `localStorage`** (`ahjoor:2fa`) so the check can run client-side. Anyone with access to the browser profile, or script running on the page, can read it. 2FA today protects against someone using an unlocked session casually; it is not a server-enforced factor.
- Backup codes are hashed but not yet marked as used after redemption.
- When the auth API ships, the secret and backup-code hashes move server-side and verification happens on the server.

---

## Passkeys (WebAuthn)

**Code:** [`lib/passkeys.ts`](../lib/passkeys.ts), [`components/settings/PasskeyManager.tsx`](../components/settings/PasskeyManager.tsx)

### Registration

1. **Settings → Security → Passkeys → Add passkey.** `isPasskeySupported()` checks for `PublicKeyCredential` and `navigator.credentials`.
2. `registerPasskey(deviceName)` calls `navigator.credentials.create` with a random 32-byte challenge, the current hostname as the relying-party id, ES256 (`-7`) or RS256 (`-257`) keys, resident key and user verification "preferred", and `attestation: "none"`.
3. The browser/OS stores the private key in the platform authenticator (Face ID, fingerprint, PIN, security key). The app stores only metadata: credential id, device name, created and last-used dates.

### Sign-in

`authenticateWithPasskey()` calls `navigator.credentials.get` with a fresh challenge, limited to the registered credential ids, and updates `lastUsedAt` on success.

### Removal

Removing a passkey in settings deletes its metadata (`removePasskey`). The credential itself stays in the user's OS keychain until they delete it there.

### Limitations

- Challenges are generated in the browser and the assertion signature isn't verified by a server yet. Until the auth API verifies assertions, a passkey sign-in proves the device holder passed user verification, not that the server issued the challenge.
- Cancelled or timed-out prompts (`NotAllowedError`) and duplicate registrations (`InvalidStateError`) are reported with friendly messages.

---

## Session timeout and active sessions

**Code:** [`hooks/useIdleTimer.ts`](../hooks/useIdleTimer.ts), `AutoLogoutSection` in [`app/dashboard/settings/page.tsx`](../app/dashboard/settings/page.tsx), [`components/settings/ActiveSessionsManager.tsx`](../components/settings/ActiveSessionsManager.tsx)

### Idle timeout (auto-logout)

- **Off by default.** Turn it on in **Settings → Security → Auto-logout** and pick the timeout (default 5 minutes). The choice is saved in `localStorage` (`ahjoor-auto-logout`).
- `useIdleTimer` treats `mousedown`, `mousemove`, `keydown`, `touchstart` and `scroll` as activity.
- A warning appears 60 seconds before the timeout with an option to stay signed in (`extendSession`).
- On timeout the app clears its saved settings and returns to the home page.

> **Known gap:** the idle logout does not yet call `clearAuthToken()`. The SEP-10 token stays in `sessionStorage` until the tab closes or it expires. Contributions here should make `onIdle` call `clearAuthToken()` (or `disconnect()`).

### Session lifetime

Independently of the idle timer, a session ends when:

- the tab is closed (the token is in `sessionStorage`),
- the token's `expiresAt` passes,
- the API returns `401`, or
- the user disconnects the wallet.

### Active sessions

**Settings → Security → Active sessions** lists signed-in devices with device type, browser, location and last activity, marks the current one, and lets the user revoke one session or all others (with confirmation). The list is mock data (`data/sessions`) until the sessions API exists; revoking currently only updates the UI.

### Account deletion

Deleting the account (`DeleteAccountModal`) clears `sessionStorage` and app data for the device.

---

## Anti-phishing phrase

**Code:** [`lib/antiPhishing.ts`](../lib/antiPhishing.ts), [`components/settings/AntiPhishingPhraseSetting.tsx`](../components/settings/AntiPhishingPhraseSetting.tsx)

Users can set a personal phrase (4–32 characters) in **Settings → Security**. It is shown in the dashboard header menu and on email previews (e.g. the contribution receipt). Genuine Ahjoor emails show it at the top; an email without it, or with the wrong one, should be treated as phishing. The phrase is stored in `localStorage` (`ahjoor:anti-phishing-phrase`) until it is synced to the account server-side. It is not a secret credential and grants no access.

---

## What is and isn't stored in the browser

### Never stored

- Wallet private keys, seed phrases or secret keys. Signing always happens inside the wallet.
- Passwords.
- Passkey private keys (held by the OS authenticator).
- Plaintext 2FA backup codes (only SHA-256 hashes).

### `sessionStorage` (cleared when the tab closes)

| Key | Contents |
| --- | --- |
| `ahjoor_sep10_session` | SEP-10 session token and its expiry |
| `ahjoor_reset_token`, `ahjoor_reset_token_expiry` | Password-reset token while a reset is in progress |
| `ahjoor_pending_deep_link` | Deep link to resume after sign-in |
| Pending transactions | In-flight transaction hashes awaiting confirmation |
| `<list>:count`, `<list>:scroll` | "Load more" position for long lists |

### `localStorage` (persists on the device)

Security-relevant entries:

| Key | Contents | Sensitivity |
| --- | --- | --- |
| `ahjoor:2fa` | TOTP secret, backup-code hashes, enabled date | **High**: moves server-side with the auth API |
| `ahjoor:passkeys` | Passkey credential ids, device names, dates | Low (public identifiers) |
| `ahjoor:anti-phishing-phrase` | Anti-phishing phrase | Low |
| `ahjoor-auto-logout` | Idle-timeout on/off and minutes | Low |
| `ahjoor:spending-limit` | Per-transaction limit | Low |
| `ahjoor:withdrawal-cooldown-settings`, `ahjoor:pending-withdrawal-addresses` | Withdrawal safety settings | Low |
| `ahjoor_linked_wallets`, `ahjoor_active_wallet`, `ahjoor_last_wallet_id`, `ahjoor_network` | Public wallet addresses, last wallet used, network | Low (public addresses) |
| `ahjoor:email-verification` | Email address and verification state | Personal data |

Everything else in `localStorage` is UI state and demo data that will move to the API: preferences (theme, timezone, number format, notification and push settings), bookmarks, recent searches, address book, savings goals, circle data (announcements, renewals, custom circles, tags, payout draws, invites), dismissed banners and spotlights.

All `localStorage` access goes through [`lib/safeStorage.ts`](../lib/safeStorage.ts) (or equivalent `try/catch`), so blocked storage, private browsing and quota errors don't crash the app.

### Rules for contributors

- Never put credentials, private keys or long-lived tokens in `localStorage`. Session tokens go through `lib/api/authToken.ts`.
- Store hashes, not plaintext, for anything that verifies a secret.
- Use the `ahjoor:` key prefix and add new security-relevant keys to the table above.
- Remember that anything in web storage is readable by any script on the page; avoid `dangerouslySetInnerHTML` and unvetted third-party scripts.

---

## Reporting a vulnerability

**Please do not open a public GitHub issue for security problems.**

1. Report privately through GitHub: go to the repository's **Security** tab → **Report a vulnerability** (GitHub private vulnerability reporting). If that option isn't available, contact a maintainer privately through GitHub and ask for a private channel before sharing details.
2. Include:
   - what is affected (page, component, file) and the impact,
   - steps to reproduce or a proof of concept,
   - browser / wallet / network (testnet or mainnet) used,
   - any suggested fix.
3. Don't access other users' data, move funds that aren't yours, or run tests against mainnet accounts you don't own. Use testnet wherever possible.
4. Give maintainers reasonable time to fix the issue before disclosing it publicly. We'll acknowledge the report, keep you updated, and credit you in the fix if you'd like.

Out of scope for this repository: vulnerabilities in third-party wallets (report to the wallet vendor), in the Stellar network itself (report to the Stellar Development Foundation), and in the backend API (report to that repository).
