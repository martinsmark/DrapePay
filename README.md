# DrapePay 2.0 · Macho Drape

[Open the live fitting room](https://martinsmark.github.io/DrapePay/) · [Watch the 64-second demo](https://martinsmark.github.io/DrapePay/DrapePay-2-Demo.mp4) · [DoraHacks entry](https://dorahacks.io/build/57653)

A buyer ordering a wedding agbada remotely wants the agreed fit. A designer needs to buy fabric before sewing. Macho Drape's remote measurement workflow inspired this prototype. Buyer and designer agree on seven garment dimensions, fabric, price and a 30/40/30 release schedule. Each order gets its own Soroban escrow. The examples are fictional. All transfers use Stellar Testnet XLM.

**Judge in 60 seconds.** Open the live example without a wallet. Expand “Try changing the chest measurement”, change 42 to 44 and observe the agreement mismatch. Restore 42. Check the signing accounts, then open a receipt. Select Ivory kaftan to inspect a partial refund.

## How to run

Use Node.js 24 with npm and internet access. No environment variables or keys required. From the repository root run:

```sh
npm ci
npm run studio
```

Open [the 2.0 app](http://127.0.0.1:4175/). The same static files are hosted on GitHub Pages. Run `npm run build` after changing the sources in web/. Only docs/ is published. The original single-user demo is also available via `npm start` on port 4173.

## Three-party walkthrough

1. Open the app in three independent browser profiles. In each, select **Choose wallet** and **Create test account**. Keep those tabs open. Do not duplicate tabs. Alternatively, connect an extension compatible with the Freighter API using a funded Testnet account. The browser tests used disposable accounts, not a live extension.
2. In the designer profile choose **New order**. Enter the buyer and arbitrator public addresses. Confirm fictional garment measurements in quarter inches and a whole-XLM price. The designer signs the WASM upload and order creation. Each party pays their own network fees.
3. Use **Copy order link** and send it privately to the buyer. Check sizes, price and all addresses against what was agreed independently. The app verifies the pinned WASM hash, native token contract, participants, terms digest and amount against the Testnet ledger. The buyer accepts by signing the funding transaction.
4. The designer refreshes, enters a note, optionally selects a JPEG, PNG or WebP up to 8 MB, signs and sends the **updated link** and original file separately. The buyer pastes the new link in the same wallet tab and selects the same file locally. A file mismatch blocks approval in the app. The contract binds approval to the exact submitted digest. The contract cannot tell whether the photo is accurate or a person inspected it.
5. Release 30% for materials. Repeat for production (40%) and delivery (remainder). To test a dispute, either party freezes payments. Share the latest link with the arbitrator. Only that account can resume or refund the unpaid balance. Previous payments stay released.

### What is private and what is public

- The hash of the salted JSON fit agreement is on-chain. The proof commits to order ID, stage, note, optional file digest and a fresh random salt. A photo stays local. The underlying contract is unchanged from the original demo.
- The URL fragment is **not encrypted**. Anyone with the link can read the terms, measurements and any included note. Use only fictional data. The latest submission link is needed to recover the note. The link carries a convenience list of receipts. Different copies can have incomplete histories. Verify against the ledger.
- A disposable key is stored in the tab's session storage. Closing a tab can lose access. Never import a real secret. For a persistent role use a supported Testnet wallet. There is no recovery service, independent arbitrator marketplace, automatic expiry, USDC or mainnet support. This is an unaudited prototype.

### Verification

| Check | Command |
| --- | --- |
| Ten offline application tests | `npm test` |
| Five Rust tests, including missing signatures and token balances | `cd contract && cargo test --locked` |
| Four contract outcomes and 36 successful transaction receipts | `npm run verify` |
| Additional RPC checks of signers, calls, transfer amounts and recipients | `npm run events` |

Run Node commands from the root. The events check needs recent RPC transaction metadata and can expire earlier than Horizon history. Testnet resets, rate limits and archival can affect live checks. CI runs offline tests and checks generated files against source.

The **Indigo wedding agbada** was executed in three isolated browser sessions with three different Testnet signers. A mismatched image was rejected locally. A submitted image was matched, the second milestone was frozen and resumed, and 30, 40 and 30 test XLM were released. See [indigo.json](indigo.json) for the complete link history. Contract ID:

`CDWHAN2IXT5YLN5ZQABXJYYN542ZQ4X5J2U4WC2FXEMZOJD357KO7RUV`

The 2.0 walkthrough follows a separate **embroidered kaftan** costing 20 test XLM. The designer signed a design card digest. Selecting a different image disabled approval. The buyer matched the original, released 6 and opened a dispute. The arbitrator returned the remaining 14. See [kaftan.json](kaftan.json) and [the refund receipt](https://horizon-testnet.stellar.org/transactions/787868ab1bd3be05c0c63aefaec8a99ead5a47d5df0b2365ff7c219cd19f379e). Contract ID:

`CDKKODUDRY5QBUPN4PFGBPAPDNLL3Z7U3DV3HIO7NDOEXYHDSIKIL5WO`

## Original local demo

Use `npm start` for the guided single-process demo. This separate mode controls all three signing keys on localhost. Keep it on loopback.

Open [the local workspace](http://127.0.0.1:4173). Use this exact host. No environment variables, wallet extensions, accounts or Rust toolchain are required to run the demo. The compiled contract is included. The app contacts Stellar Testnet RPC and Friendbot. The receipt checker uses Horizon.

## Try it

1. Inspect the completed Midnight agbada. Expand Stellar receipts and follow any transaction link. Select the Ivory kaftan example for a partial refund.
2. Choose **New order**. Enter a fictional alias, garment, details and a whole number from 1 to 1,000 test XLM. Create the contract. First use provisions three disposable Testnet accounts. Allow time for network confirmation.
3. **Buyer** funds the entire order. **Designer** submits a materials note such as “Indigo linen reserved, sample M14.” **Buyer** reviews and releases 30%. The workspace selects the signer for each action.
4. Repeat for production (40%) and delivery (the remainder). Only approve delivery after checking receipt. For 100 XLM the releases are 30, 40 and 30.
5. On a separate order, open a dispute after the first approval. The arbitrator can resume the order or refund the unpaid 70%. After a refund the order is closed. The designer keeps prior releases.

## Evidence from 30 December 2026

These examples are fictional commissions with real Testnet transactions. No commercial settlement took place.

| Order | Contract | Evidence |
| --- | --- | --- |
| Midnight agbada | CAS5JI7BBZALGRZYYKT4JCKFHPHOTHACFZ72HRHLCNUE5M6WORWZMLAV | [Deposit 500](https://horizon-testnet.stellar.org/transactions/108e286012c00246793bc451f6d0e8abbce54e43e17338c4261e89c3addba95c) · [Release 150](https://horizon-testnet.stellar.org/transactions/19e5478c904410a9f54bcaa59245f208a5095f6805ab3517f3b598286429aec9) · [Release 200](https://horizon-testnet.stellar.org/transactions/ed1cc6b797d2b04cb101c1cc8d9dff709a75db68d7a3b85c4bb99dd06be1b4ea) · [Release 150](https://horizon-testnet.stellar.org/transactions/44ee486868afd47a27b6dac281a15c9f2d41871b7f92ca5f445feef170866729) |
| Ivory kaftan | CD7BTZJU6ZMQSKUEYUZZTOMWZLI6H5Z5LBCZGWWIE3LUX7UA6UMB5TVL | [Refund 14 after paying 6](https://horizon-testnet.stellar.org/transactions/dbb3a096bdc89be96fcec1a55f533e78acc1a15b8c5609239c1f11d48d57ce7c) |

## Original local demo implementation

- contract/src/lib.rs defines one contract instance per order. The buyer authorizes funding and each release, the maker submits a SHA-256 digest of each progress note, and either party can dispute. The UI uses the buyer to dispute. The arbitrator can only resume or refund the remaining balance to the original buyer. The contract checks the current stage and evidence digest on approval. Transfers use integer base units.
- chain.mjs builds, simulates, signs and submits transactions with the Stellar JavaScript SDK. The app passes the native XLM asset contract on Testnet. The constructor binds the parties, asset, amount and SHA-256 digest of the JSON terms. The fields in order are item, amount, client and details.
- server.mjs serves only the local UI and API. It compares on-chain state against local order terms and active evidence before allowing actions. app.js renders the workspace. Order and note text stays on disk for new orders. Digests can still reveal predictable information through guessing.

## Rebuild the contract

The supplied WASM was built with Stellar CLI 30.1.0 and Rust 1.101.0. From the project root on a POSIX shell with both tools installed, run

```sh
rustup target add wasm32v1-none
(cd contract && stellar contract build)
cp contract/target/wasm32v1-none/release/drapepay.wasm drapepay.wasm
```

Bundled WASM SHA-256 is `4cb85408b986d035b70dd638e3bd7a3d59f16d53034e315cef523ac85976423d`.

## Local demo limits and recovery

This is an unaudited local demonstration. Use test XLM and fictitious data only. A single process controls all three keys. Roles demonstrate contract authorization, with no independent user login, external wallet connection or independent dispute service. Never expose this server publicly. No USDC, photo uploads, delivery tracking, due dates, automatic timeouts, contract restoration or mainnet support. A progress hash binds text and cannot verify workmanship or delivery.

Keep .demo-keys and .demo-orders.json together and private. Do not commit them. Order history is a local receipt log. If interrupted after submission, check the printed hash on Testnet and refresh before retrying. A lost local note or key can prevent continuing that order. There is no automatic recovery. If Friendbot is busy, retry later. To start fresh, stop the app and move both hidden files to a private backup folder, then restart. This disconnects earlier orders from the local workspace.

MIT licensed. See LICENSE.
