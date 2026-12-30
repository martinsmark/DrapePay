import {
  rpc,
  Networks,
  TransactionBuilder,
  StrKey,
  scValToNative as native,
  Address,
} from "@stellar/stellar-sdk";
import { asset, digest } from "./chain.mjs";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const code = digest(readFileSync("drapepay.wasm"));
const server = new rpc.Server("https://soroban-testnet.stellar.org");
export async function verifyEvent(o, index) {
  const { hash, action } = o.history[index];
  const [buyer, maker, judge] = o.accounts;
  const tx = await server.getTransaction(hash);
  assert.equal(
    tx.status,
    "SUCCESS",
    "RPC history unavailable or expired for " + hash,
  );
  const t = TransactionBuilder.fromXDR(tx.envelopeXdr, Networks.TESTNET);
  assert.equal(Buffer.from(t.hash()).toString("hex"), hash);
  const signer = {
    Upload: maker,
    Create: maker,
    fund: buyer,
    submit: maker,
    approve: buyer,
    dispute: buyer,
    resume: judge,
    refund: judge,
  }[action];
  assert.equal(t.source, signer);
  assert.equal(t.operations.length, 1);
  const op = t.operations[0];
  assert.equal(op.source || t.source, signer);
  const f = op.func;
  if (action === "Upload") {
    assert.equal(f.type, "hostFunctionTypeUploadContractWasm");
    assert(code.equals(native(tx.returnValue)));
    return;
  }
  if (action === "Create") {
    assert.equal(f.type, "hostFunctionTypeCreateContractV2");
    assert.equal(native(tx.returnValue), o.id);
    return;
  }
  const call = f.invokeContract;
  assert.equal(Address.fromScAddress(call.contractAddress).toString(), o.id);
  const name = Buffer.from(call.functionName.bytes).toString();
  assert.equal(
    name,
    ["resume", "refund"].includes(action) ? "resolve" : action,
  );
  if (name === "resolve")
    assert.equal(native(call.args[0]), action === "refund");
  const stage = o.history
    .slice(0, index)
    .filter((h) => h.action === "approve").length;
  if (["submit", "approve"].includes(action)) {
    assert.equal(native(call.args[0]), stage);
    const note = o.history[action === "submit" ? index : index - 1].note;
    if (note) assert(digest(note).equals(native(call.args[1])));
  }
  const total = BigInt(o.terms.amount) * 10000000n;
  const pct = [30n, 40n, 30n];
  const moves = {
    fund: [buyer, o.id, total],
    approve: [o.id, maker, (total * (pct[stage] || 0n)) / 100n],
    refund: [o.id, buyer, (total * [100n, 70n, 30n, 0n][stage]) / 100n],
  };
  const events = tx.events.contractEventsXdr
    .flat()
    .filter(
      (x) =>
        StrKey.encodeContract(x.contractId.value) === asset &&
        native(x.body.v0.topics[0]) === "transfer",
    );
  assert.equal(events.length, moves[action] ? 1 : 0);
  if (events.length) {
    const { topics, data } = events[0].body.v0;
    assert.deepEqual(
      [native(topics[1]), native(topics[2]), native(data)],
      moves[action],
    );
  }
}
