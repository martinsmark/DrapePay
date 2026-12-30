# DrapePay

Macho Drape makes clothing to order. A distant buyer may hesitate to pay the entire price before seeing the garment. The designer needs a way to get paid as the work progresses. DrapePay gives each commission its own Soroban escrow contract with three releases on Stellar Testnet.

## How to run

Use Node.js 24 with npm and an internet connection. Run these commands from the repository root.

```sh
npm ci
npm start
```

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

- `npm test` runs six offline tests of application validation and transitions.
- `npm run verify` reads both contract states, compares accounts, terms hashes, totals and outcomes, then checks all 18 transaction hashes for success via Horizon. See receipts.json and refund.json. Historical verification depends on network retention. After a Testnet reset or archival, use New order to create a fresh example.

## Implementation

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

## Limits and recovery

This is an unaudited local demonstration. Use test XLM and fictitious data only. A single process controls all three keys. Roles demonstrate contract authorization, with no independent user login, external wallet connection or independent dispute service. Never expose this server publicly. No USDC, photo uploads, delivery tracking, due dates, automatic timeouts, contract restoration or mainnet support. A progress hash binds text and cannot verify workmanship or delivery.

Keep .demo-keys and .demo-orders.json together and private. Do not commit them. Order history is a local receipt log. If interrupted after submission, check the printed hash on Testnet and refresh before retrying. A lost local note or key can prevent continuing that order. There is no automatic recovery. If Friendbot is busy, retry later. To start fresh, stop the app and move both hidden files to a private backup folder, then restart. This disconnects earlier orders from the local workspace.

MIT licensed. See LICENSE.
