import test from "node:test";
import assert from "node:assert/strict";
import {
  fit,
  measures,
  hash,
  evidence,
  matches,
  permission,
  verifyTerms,
} from "./model.mjs";
const input = {
  item: "Agbada",
  fabric: "Indigo",
  amount: 100,
  ...Object.fromEntries(measures.map((m) => [m, 20.25])),
};
const s = {
  buyer: "b",
  maker: "m",
  judge: "a",
  asset: "XLM",
  total: 1000000000n,
  stage: 0,
  funded: true,
};
test("fixed fit units, validation and independent salt", async () => {
  const a = fit(input),
    b = fit(input);
  assert.notDeepEqual(await hash(a), await hash(b));
  for (const value of [0, 500, 2.1, undefined, NaN])
    assert.throws(() => fit({ ...input, Chest: value }));
});
test("fit, recipient and amount must match contract", async () => {
  const o = { accounts: ["b", "m", "a"], terms: fit(input) };
  const state = { ...s, terms: await hash(o.terms) };
  await verifyTerms(o, state, "XLM");
  for (const change of [{ asset: "other" }, { total: 1n }, { maker: "other" }])
    await assert.rejects(verifyTerms(o, { ...state, ...change }, "XLM"));
  o.terms.inches[1]++;
  await assert.rejects(verifyTerms(o, state, "XLM"));
});
test("evidence binds order, stage, text and original file digest", async () => {
  const note = await evidence("order", 0, "Cut", "photo");
  const state = { ...s, proof: await hash(note) };
  assert(await matches(note, state, "order"));
  for (const change of [
    { note: "different" },
    { stage: 1 },
    { id: "other" },
    { photo: "other" },
  ])
    assert.equal(await matches({ ...note, ...change }, state, "order"), false);
});
test("separate views and closed orders", () => {
  assert.deepEqual(permission(s, "unknown"), []);
  assert.deepEqual(permission({ ...s, funded: false }, "b"), ["fund"]);
  assert.deepEqual(permission(s, "m"), ["submit", "dispute"]);
  assert.deepEqual(permission({ ...s, proof: 1 }, "b"), ["approve", "dispute"]);
  assert.deepEqual(permission({ ...s, disputed: true }, "a"), [
    "resume",
    "refund",
  ]);
  for (const a of ["b", "m", "a"])
    for (const change of [{ stage: 3 }, { refunded: true }])
      assert.deepEqual(permission({ ...s, ...change }, a), []);
});
