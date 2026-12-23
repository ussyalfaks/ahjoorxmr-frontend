# Stellar Transaction Lifecycle

How a payment moves from a form in the UI to a confirmed (or failed) transaction on Stellar, where each step lives in the code, and how errors and retries are handled.

Main files:

- [`lib/stellar.ts`](../lib/stellar.ts): address validation for every form that takes a Stellar address.
- [`lib/contracts/circleContract.ts`](../lib/contracts/circleContract.ts): the Soroban savings-circle client. Builds, simulates, has the wallet sign, and submits.
- [`lib/pendingTransactions.ts`](../lib/pendingTransactions.ts): tracks submitted transactions until they are confirmed or failed.

> **Status:** parts of this pipeline are still placeholders. They are marked **⚠ placeholder** below, so you can tell what runs today apart from what a step is meant to do once it's wired to the real network.

---

## Table of Contents

1. [Lifecycle diagram](#lifecycle-diagram)
2. [Step by step: where each step lives](#step-by-step-where-each-step-lives)
3. [Errors and retries](#errors-and-retries)
4. [Testnet vs mainnet](#testnet-vs-mainnet)
5. [Known gaps](#known-gaps)

---

## Lifecycle diagram

```mermaid
flowchart LR
    F[Form input<br/>validate] --> B[Build<br/>invoke XDR]
    B --> S{Simulate<br/>simulateTransaction}
    S -- error --> X1[Show simulation error<br/>no wallet prompt]
    S -- ok --> SG{Sign<br/>wallet}
    SG -- rejected --> X2[Show signing error]
    SG -- signed XDR --> SU{Submit<br/>sendTransaction}
    SU -- error --> X3[Show submit error<br/>Retry]
    SU -- hash --> P[Poll<br/>pending tracker]
    P -- still pending --> P
    P --> C([Confirmed])
    P --> FL([Failed])
```

The same flow in plain text:

```
 form ──▶ build ──▶ simulate ──▶ sign ──▶ submit ──▶ poll ──┬─▶ confirmed
            │           │          │         │        ▲   │  └─▶ failed
            │           ▼          ▼         ▼        └───┘
            │      sim error   wallet     submit
            │      (no sign)   rejected   error ──▶ Retry (back to simulate)
            ▼
      validation error (inline, nothing sent)
```

| Step | Function / component | File |
| --- | --- | --- |
| Validate input | `isValidStellarAddress()`, `validateMemo()` | `lib/stellar.ts`, `lib/sendTransfer.ts` |
| Confirm (UI) | `TxConfirmModal` (`handleConfirm`) | `components/modals/TxConfirmModal.tsx` |
| Build | `buildInvokeXdr()` | `lib/contracts/circleContract.ts` |
| Simulate | `simulateContractCall()` | `lib/contracts/circleContract.ts` |
| Sign | `ContributeParams.signTransaction` (from the wallet) | `contexts/WalletContext.tsx` |
| Submit | `contribute()` → RPC `sendTransaction` | `lib/contracts/circleContract.ts` |
| Track / poll | `addPendingTransaction()`, `advancePendingTransactions()` | `lib/pendingTransactions.ts` |
| Show status | `PendingTransactionsTracker` | `components/layout/Navbar/PendingTransactionsTracker.tsx` |
| Refresh chain state | `useCircleChainState().refresh()` → `fetchCircleChainState()` | `hooks/useCircleChainState.ts` |

---

## Step by step: where each step lives

### 0. Form and validation

Before anything goes to the network, form input is checked in the browser:

- `isValidStellarAddress(address, { allowMuxed })` in `lib/stellar.ts` accepts `G…` public keys, plus `M…` muxed accounts when `allowMuxed` is set. It uses `StrKey` from `@stellar/stellar-sdk` when the SDK loads, and falls back to a Base32 regex (`^G[A-Z2-7]{55}$`) when it doesn't. Show `INVALID_STELLAR_ADDRESS_MESSAGE` for invalid input.
- `validateMemo()` in `lib/sendTransfer.ts` limits text memos to 28 bytes and ID memos to an unsigned 64-bit integer.
- `TxConfirmModal` blocks confirmation while the amount is over the user's spending limit (`lib/spendingLimit.ts`), until they tick the acknowledgement checkbox.

### 1. Build

`buildInvokeXdr(contractId, method, args)` (private, in `circleContract.ts`) produces the transaction envelope that invokes a contract method, for example `contribute(circleId, stroops, sourcePublicKey)`.

- Amounts are passed in XLM and converted to **stroops** inside `contribute()`: `Math.round(amount * 1e7)`. Callers should never convert amounts themselves.
- The contract ID comes from `CIRCLE_CONTRACT_ID` (`NEXT_PUBLIC_CIRCLE_CONTRACT_ID`).

**⚠ placeholder:** `buildInvokeXdr` currently returns `btoa(JSON.stringify({ contractId, method, args }))`, not real XDR. The real version should use `@stellar/stellar-sdk` (`TransactionBuilder` + `Contract.call(...)`, then the source account's sequence number, a fee, and the network passphrase).

### 2. Simulate

`simulateContractCall(method, args, network)` sends a JSON-RPC `simulateTransaction` request to the Soroban RPC.

- It runs **before** the wallet is asked to sign, so contract errors (circle full, already contributed, not a member) are shown to the user without a pointless signature prompt.
- Returns `{ success, error?, footprint? }` and never throws. RPC errors, HTTP errors and network failures all become `{ success: false, error }`.
- Reads use the same call: `fetchCircleChainState()` simulates `get_round_number`, `get_members`, `get_pool_balance` and `get_contribution_status` in parallel, with no signing. **⚠ placeholder:** the `decode*` helpers return fixed values until real XDR decoding (`scValToNative`) is in place.

In a real Soroban flow the simulation result (footprint, resource fee, auth entries) is also applied to the transaction with `assembleTransaction` / `prepareTransaction` before signing.

### 3. Sign

`contribute()` takes `signTransaction: (xdr) => Promise<string>` as a parameter instead of talking to a wallet itself, so the contract client never needs to know which wallet is connected.

Wallet signing lives in `contexts/WalletContext.tsx`:

- **Freighter:** `signTransaction(xdr, { networkPassphrase, address })` from `@stellar/freighter-api`.
- **Other wallets** (via `@creit.tech/stellar-wallets-kit`): `StellarWalletsKit.signTransaction(...)`, after `setNetwork(Networks.PUBLIC | Networks.TESTNET)` and `setWallet(walletId)`.
- Both pass `publicEnv.stellarNetworkPassphrase`, and reject when `signerAddress` doesn't match the expected address.
- Passkey wallets can't sign yet and throw.

If the user rejects the signature, or the wallet throws, `contribute()` returns `{ success: false, simulationError: <message> }`.

### 4. Submit

`contribute()` posts the signed XDR to the RPC with `sendTransaction` and returns `{ success: true, transactionHash }`. HTTP errors and JSON-RPC `error` responses become `{ success: false, simulationError }`.

Soroban's `sendTransaction` returns a `status` of `PENDING`, `DUPLICATE`, `TRY_AGAIN_LATER` or `ERROR`. Only `PENDING` (and `DUPLICATE`, which means the network already has the transaction) mean it was accepted. A hash alone does **not** mean it succeeded. See [Known gaps](#known-gaps).

On the UI side, `TxConfirmModal.handleConfirm` calls the `onConfirm(attempt)` prop. That prop must **resolve with the hash or throw**. Once it resolves, the modal:

1. calls `addPendingTransaction({ hash, network, label, amount })`,
2. switches to its success state, with an explorer link.

### 5. Poll

`lib/pendingTransactions.ts` keeps a list of submitted transactions in `sessionStorage` (`ahjoor:pending-transactions`), so the list survives route changes but not closing the tab.

- `addPendingTransaction()` stores the transaction with status `submitted`.
- `PendingTransactionsTracker` (navbar clock icon) calls `advancePendingTransactions()` every second and re-renders on `ahjoor:pending-transactions-updated` and `storage` events. The `storage` event keeps other tabs in sync.
- Statuses: `submitted` → `confirming` → `confirmed`, or `failed`. `updatePendingTransactionStatus(id, status)` sets a status directly, and `dismissPendingTransaction(id)` removes an entry.

**⚠ placeholder:** `advancePendingTransactions()` moves statuses on timers (`submitted` after 2s, `confirming` after 5s) instead of asking the network. The real version should call the RPC's `getTransaction(hash)` and map its result:

| `getTransaction` status | Tracker status |
| --- | --- |
| `NOT_FOUND` (not in a ledger yet) | stay `submitted` / `confirming` |
| `SUCCESS` | `confirmed` |
| `FAILED` | `failed` |

Poll with a backoff (for example every 1–2s, about one ledger close) and give up after a deadline of about 30–60s, marking the transaction `failed` with a "timed out, check the explorer" message, rather than polling forever.

### 6. Confirmed / failed

- **Confirmed:** the tracker shows a green check with an explorer link (`getTransactionExplorerUrl()`). Call `useCircleChainState(circleId).refresh()` so the circle's on-chain round, pool balance and contribution status reload without waiting for the 30s cache to expire.
- **Failed:** the tracker shows a red cross. The user can dismiss the entry, or retry the action from the page that started it.

---

## Errors and retries

### Where errors come from

| Stage | How it fails | What the user sees |
| --- | --- | --- |
| Validation | Bad address or memo, over the spending limit | Inline field error. Nothing is sent. |
| Network guard | Wallet on a different network from the app | Blocking `NetworkMismatchModal` (`components/wallet/NetworkGuard.tsx`). Transaction buttons are disabled. |
| Simulate | Contract error, RPC down, HTTP error | `simulationError` shown in the modal. **The wallet is never opened.** |
| Sign | User rejects, wallet locked, wrong signer | Wallet error message. Nothing was submitted. |
| Submit | RPC/HTTP error, `ERROR` / `TRY_AGAIN_LATER` status | Error state in `TxConfirmModal` with **Retry**. |
| Poll | `FAILED` on-chain, or timeout | Tracker entry marked `failed`. |

`contribute()` and `simulateContractCall()` **never throw**. They return a result object with an error string. `TxConfirmModal`'s `onConfirm` is the opposite: it must throw on failure. When you wire `contribute()` into a modal, turn its result into an exception:

```ts
onConfirm={async () => {
  const result = await contribute({ circleId, amount, sourcePublicKey, signTransaction, network });
  if (!result.success) throw new Error(result.simulationError ?? "Contribution failed");
  return result.transactionHash;
}}
```

### How retries work

- `TxConfirmModal` counts attempts in `attemptRef` and passes a `TxAttempt` to `onConfirm`: `{ isRetry, attempt, fee, previousFailure }`.
- On a retry it calls `refresh()` on the gas fee estimate first (`useGasFeeEstimate`), so the new attempt isn't sent with a stale fee.
- Errors are normalised to a `TxFailure` (`reason`, optional `hash` / `txHash`, `code`, `attempt`) and passed to `onFailure`. `app/dashboard/page.tsx` keeps the last failure in `failedTx` and shows a **Retry** banner that reopens the modal with `retryFailure`, so the user can retry after closing the modal.
- The modal ignores clicks while `status === "pending"` and can't be closed mid-transaction, which prevents double submission.

Rules for retrying safely:

1. **Retry from simulate, not from submit.** Build and simulate a fresh transaction. Re-sending the same signed XDR fails if the sequence number has moved on, and simulation catches state that changed since the first attempt.
2. **If a failure carries a hash, check it before retrying.** A timeout after submit may still land on-chain. Look the hash up (`getTransaction`) first, or the user could contribute twice.
3. `TRY_AGAIN_LATER` means the network is busy: retrying is safe after a short wait. `ERROR` from submit, or a simulation error, usually needs the user to change something first.
4. Reads (`useCircleChainState`) don't retry automatically. When the RPC is unreachable they set `isRpcUnreachable` and the page falls back to API data, with a visible notice and a manual `refresh()`.

---

## Testnet vs mainnet

The network is chosen at build time by `NEXT_PUBLIC_STELLAR_NETWORK` (`testnet` by default), parsed in [`lib/env.ts`](../lib/env.ts) and exposed as `publicEnv.stellarNetwork` and `APP_NETWORK` ([`config/network.ts`](../config/network.ts)).

| | Testnet | Mainnet |
| --- | --- | --- |
| `NEXT_PUBLIC_STELLAR_NETWORK` | `testnet` (default) | `mainnet` |
| Network passphrase | `Test SDF Network ; September 2015` | `Public Global Stellar Network ; September 2015` |
| Default Soroban RPC (`RPC_TESTNET` / `RPC_MAINNET`) | `https://soroban-testnet.stellar.org` | `https://soroban.stellar.org` |
| Wallet network | `Networks.TESTNET` | `Networks.PUBLIC` |
| Funds | Free test XLM from Friendbot; reset periodically | Real XLM |
| Contract ID | Testnet deployment | Separate mainnet deployment |

Points to watch:

- **Passphrase.** The passphrase is part of what gets signed. A transaction signed for testnet is invalid on mainnet. `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE` overrides the default (for example for a local standalone network), and `NEXT_PUBLIC_STELLAR_NETWORK_LABEL` overrides the label shown in the UI.
- **RPC URL.** `getRpcUrl(network)` uses `NEXT_PUBLIC_STELLAR_RPC_URL` when it's set, whichever network is asked for. Make sure the override points at the same network as `NEXT_PUBLIC_STELLAR_NETWORK`. The public mainnet endpoint is rate limited, so production should use a dedicated RPC provider.
- **Contract ID.** `NEXT_PUBLIC_CIRCLE_CONTRACT_ID` must be the contract deployed on the selected network. Contract IDs differ between networks. When it's unset, a placeholder `CAAA…` ID is used, which only works with mocked RPC responses.
- **Network mismatch guard.** `NetworkGuard` compares the wallet's passphrase (Freighter `getNetworkDetails()`) with `publicEnv.stellarNetworkPassphrase` and blocks transactions while they differ. The navbar also shows a mismatch warning when the active wallet's `network` differs from `APP_NETWORK`.
- **Testnet resets.** Testnet is wiped from time to time. Contracts, accounts and balances disappear, and the contract has to be redeployed and `NEXT_PUBLIC_CIRCLE_CONTRACT_ID` updated.
- **Balances.** `WalletContext` reads balances from Horizon (`HORIZON_TESTNET` / `HORIZON_MAINNET`) based on the selected network.

---

## Known gaps

These are worth knowing before you build on the pipeline:

1. `buildInvokeXdr` and the `decode*` helpers in `circleContract.ts` are placeholders. They need `@stellar/stellar-sdk` XDR building, `prepareTransaction`, and `scValToNative` decoding.
2. `contribute()` doesn't check the `status` field returned by `sendTransaction`. It treats any hash as success. It should treat `ERROR` / `TRY_AGAIN_LATER` as failures.
3. The pending tracker advances on timers, not `getTransaction` polling. `PendingTransaction.network` and the explorer URLs (`EXPLORER_URLS`, and `EXPLORER_BASE_URL` in `TxConfirmModal`) are still Starknet/Ethereum/Polygon. They need a Stellar entry that points to the testnet or mainnet explorer, depending on `APP_NETWORK`.
4. The dashboard's `submitContribution` / `submitClaim` (`app/dashboard/page.tsx`) are mocks that wait 1.5s and return a fixed hash. They are where `contribute()` should be wired in.
5. `useCircleChainState` defaults to `"testnet"`. Pass `APP_NETWORK` from callers so mainnet builds read mainnet state.
