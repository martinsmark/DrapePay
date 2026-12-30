import {
  rpc,
  Networks,
  Keypair,
  Address,
  Contract,
  Asset,
  Operation,
  TransactionBuilder,
  nativeToScVal as val,
  scValToNative as native,
  StrKey,
} from "@stellar/stellar-sdk";
import {
  requestAccess,
  signTransaction,
  getNetwork,
} from "@stellar/freighter-api";
import { check, hash, hex, verifyTerms, permission } from "./model.mjs";
const server = new rpc.Server("https://soroban-testnet.stellar.org", {
  timeout: 45000,
});
const networkPassphrase = Networks.TESTNET;
const asset = Asset.native().contractId(networkPassphrase);
const code = "4cb85408b986d035b70dd638e3bd7a3d59f16d53034e315cef523ac85976423d";
const addr = (x) => new Address(x).toScVal();
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const secret = sessionStorage.getItem("dp-test");
let key = secret ? Keypair.fromSecret(secret) : null;
export let account = key?.publicKey();
export async function connect(local) {
  if (local) {
    const k = key || Keypair.random();
    const pk = k.publicKey();
    const r = await fetch("https://friendbot.stellar.org/?addr=" + pk);
    if (!r.ok) await server.getAccount(pk);
    key = k;
    account = pk;
    sessionStorage.setItem("dp-test", k.secret());
  } else {
    const result = await requestAccess();
    check(
      !result.error && result.address,
      "Install or unlock the Freighter-compatible extension and select Testnet.",
    );
    check(
      (await getNetwork()).networkPassphrase === networkPassphrase,
      "Switch your wallet to Stellar Testnet.",
    );
    key = null;
    account = result.address;
    sessionStorage.removeItem("dp-test");
  }
}
export async function read(o) {
  check(StrKey.isValidContract(o.id), "Invalid Stellar contract");
  const entry = (
    await server.getLedgerEntries(new Contract(o.id).getFootprint())
  ).entries[0];
  check(entry, "Contract unavailable. Check the link or Testnet reset date.");
  const instance = entry.val.contractData.val.instance;
  check(
    instance.executable.wasmHash &&
      hex(instance.executable.wasmHash.value) === code,
    "Unexpected escrow code",
  );
  const s = native(
    instance.storage.find((row) => native(row.key) === "order").val,
  );
  await verifyTerms(o, s, asset);
  return s;
}
async function send(op, progress) {
  const source = await server.getAccount(account);
  let tx = await server.prepareTransaction(
    new TransactionBuilder(source, { networkPassphrase, fee: "10000" })
      .addOperation(op)
      .setTimeout(120)
      .build(),
  );
  if (key) tx.sign(key);
  else {
    const signed = await signTransaction(tx.toXDR(), {
      networkPassphrase,
      address: account,
    });
    check(
      !signed.error && signed.signedTxXdr,
      "Transaction signature declined.",
    );
    const returned = TransactionBuilder.fromXDR(
      signed.signedTxXdr,
      networkPassphrase,
    );
    check(
      hex(returned.hash()) === hex(tx.hash()),
      "Wallet returned a different transaction",
    );
    tx = returned;
  }
  const r = await server.sendTransaction(tx);
  check(
    ["PENDING", "DUPLICATE"].includes(r.status),
    "Submission failed. Refresh and check the account.",
  );
  progress("Waiting for Stellar confirmation…", r.hash);
  for (let i = 0; i < 35; i++) {
    await sleep(1600);
    const result = await server.getTransaction(r.hash);
    if (result.status === "SUCCESS")
      return {
        hash: r.hash,
        value: result.returnValue && native(result.returnValue),
      };
    check(result.status !== "FAILED", "Transaction failed: " + r.hash);
  }
  throw Error(
    "Confirmation timed out. Check the receipt and refresh before retrying: " +
      r.hash,
  );
}
export async function create(terms, buyer, judge, progress) {
  const accounts = [buyer, account, judge];
  check(
    accounts.every((a) => StrKey.isValidEd25519PublicKey(a)) &&
      new Set(accounts).size === 3,
    "Use three distinct G addresses.",
  );
  const wasm = new Uint8Array(
    await (await fetch("./drapepay.wasm")).arrayBuffer(),
  );
  const wasmHash = await hash(wasm.buffer);
  check(hex(wasmHash) === code, "Unexpected WASM");
  const upload = await send(Operation.uploadContractWasm({ wasm }), progress);
  progress("Creating the escrow contract…");
  const constructorArgs = [
    ...accounts.map(addr),
    addr(asset),
    val(await hash(terms)),
    val(BigInt(terms.amount) * 10000000n, { type: "i128" }),
  ];
  const result = await send(
    Operation.createCustomContract({
      address: new Address(account),
      wasmHash,
      constructorArgs,
    }),
    progress,
  );
  return {
    id: String(result.value),
    accounts,
    terms,
    history: [upload.hash, result.hash],
  };
}
export async function invoke(o, previous, action, proof, progress) {
  const s = await read(o);
  check(
    s.stage === previous.stage &&
      permission(s, account).includes(action) &&
      hex(s.proof || []) === hex(previous.proof || []),
    "Order changed. Refresh to continue.",
  );
  const step = val(s.stage, { type: "u32" });
  const calls = {
    fund: () => ["fund"],
    submit: () => ["submit", step, val(proof)],
    approve: () => ["approve", step, val(s.proof)],
    dispute: () => ["dispute", addr(account)],
    resume: () => ["resolve", val(false)],
    refund: () => ["resolve", val(true)],
  };
  return send(new Contract(o.id).call(...calls[action]()), progress);
}
