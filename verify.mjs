import { verifyEvent } from "./transfers.mjs";
// Read-only integration check. No keys or transaction submissions.
import { read, digest, asset } from "./chain.mjs";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
for (const name of ["indigo", "receipts", "refund", "kaftan"]) {
  const o = JSON.parse(readFileSync(name + ".json"));
  const s = await read({ publicKey: () => o.accounts[0] }, o.id);
  assert.equal(s.asset, asset);
  assert.deepEqual([s.buyer, s.maker, s.judge], o.accounts);
  assert(digest(JSON.stringify(o.terms)).equals(s.terms));
  assert.equal(s.total, BigInt(o.terms.amount) * 10000000n);
  assert.equal(s.refunded, ["refund", "kaftan"].includes(name));
  assert.equal(s.paid, s.refunded ? 60000000n : s.total);
  assert.equal(s.stage, s.refunded ? 1 : 3);
  assert.equal(s.disputed, false);
  for (let i = 0; i < o.history.length; i += 3) {
    await Promise.all(
      o.history.slice(i, i + 3).map(async ({ hash, action }, offset) => {
        if (process.argv.includes("--events")) await verifyEvent(o, i + offset);
        const r = await fetch(
          "https://horizon-testnet.stellar.org/transactions/" + hash,
        );
        assert(r.ok, "Horizon HTTP " + r.status);
        const tx = await r.json();
        assert.equal(tx.hash, hash);
        assert(tx.successful);
        console.log(name, action, hash);
      }),
    );
  }
  console.log("Verified", o.id);
}
