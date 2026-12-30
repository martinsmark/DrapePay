import {
  rpc,
  Asset,
  Keypair,
  Networks,
  Address,
  Operation,
  Contract,
  TransactionBuilder,
  nativeToScVal as val,
  scValToNative as native,
} from "@stellar/stellar-sdk";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

const networkPassphrase = Networks.TESTNET;
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const address = (id) => new Address(id).toScVal();
export const digest = (data) => createHash("sha256").update(data).digest();
export const asset = Asset.native().contractId(networkPassphrase);
export async function wallets() {
  const path = ".demo-keys";
  if (!existsSync(path))
    writeFileSync(
      path,
      JSON.stringify(
        Array.from({ length: 3 }, () => Keypair.random().secret()),
      ),
      { mode: 0o600, flag: "wx" },
    );
  const keys = JSON.parse(readFileSync(path)).map((s) => Keypair.fromSecret(s));
  await Promise.all(
    keys.map(async (key) => {
      try {
        await server.getAccount(key.publicKey());
      } catch {
        const response = await fetch(
          "https://friendbot.stellar.org/?addr=" + key.publicKey(),
        );
        if (!response.ok) throw Error("Friendbot unavailable. Retry shortly.");
      }
    }),
  );
  return keys;
}
async function build(key, op) {
  const account = await server.getAccount(key.publicKey());
  return new TransactionBuilder(account, { networkPassphrase, fee: "10000" })
    .addOperation(op)
    .setTimeout(120)
    .build();
}
export async function send(key, op) {
  const tx = await server.prepareTransaction(await build(key, op));
  tx.sign(key);
  const r = await server.sendTransaction(tx);
  console.log(r.status, r.hash);
  if (!["PENDING", "DUPLICATE"].includes(r.status))
    throw Error("Submission failed " + r.status);
  for (let i = 0; i < 40; i++) {
    await sleep(1500);
    const result = await server.getTransaction(r.hash);
    if (result.status === "SUCCESS")
      return {
        hash: r.hash,
        value: result.returnValue && native(result.returnValue),
      };
    if (result.status === "FAILED") throw Error("Failed " + r.hash);
  }
  throw Error("Unconfirmed " + r.hash);
}
export async function deploy(keys, terms) {
  const wasm = readFileSync("drapepay.wasm");
  const maker = keys[1];
  const upload = await send(maker, Operation.uploadContractWasm({ wasm }));
  const constructorArgs = [
    ...keys.map((k) => address(k.publicKey())),
    address(asset),
    val(digest(JSON.stringify(terms))),
    val(BigInt(terms.amount) * 10000000n, { type: "i128" }),
  ];
  const creation = await send(
    maker,
    Operation.createCustomContract({
      address: new Address(maker.publicKey()),
      wasmHash: digest(wasm),
      constructorArgs,
    }),
  );
  return {
    id: String(creation.value),
    terms,
    accounts: keys.map((k) => k.publicKey()),
    history: [
      { action: "Upload", hash: upload.hash },
      { action: "Create", hash: creation.hash },
    ],
  };
}
export async function read(key, id) {
  const sim = await server.simulateTransaction(
    await build(key, new Contract(id).call("read")),
  );
  if (!sim.result) throw Error(sim.error || "No order state");
  return native(sim.result.retval);
}
export function invoke(keys, order, state, action, note) {
  const [buyer, maker, judge] = keys;
  const stage = val(state.stage, { type: "u32" });
  const calls = {
    fund: () => [buyer, "fund"],
    submit: () => [maker, "submit", stage, val(digest(note))],
    approve: () => [buyer, "approve", stage, val(Buffer.from(state.proof))],
    dispute: () => [buyer, "dispute", address(buyer.publicKey())],
    refund: () => [judge, "resolve", val(true)],
    resume: () => [judge, "resolve", val(false)],
  };
  const [key, fn, ...args] = calls[action]();
  return send(key, new Contract(order.id).call(fn, ...args));
}
