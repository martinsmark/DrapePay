import test from "node:test";
import assert from "node:assert/strict";
import { actions, validate, terms } from "./rules.mjs";
const open = { funded: true, stage: 0, proof: null };
const t = { item: "Agbada", amount: 500, client: "Buyer", details: "Indigo" };
test("order validation accepts whole test amounts only", () => {
  assert.deepEqual(terms(t), t);
  for (const amount of [-10, 0, 0.5, 1001, "500", null])
    assert.throws(() => terms({ ...t, amount }));
  assert.throws(() => terms({ ...t, item: " " }));
});
test("only unfunded orders accept a deposit", () => {
  assert.deepEqual(actions({ ...open, funded: false }), ["fund"]);
  assert.throws(() => validate(open, { stage: 0, action: "fund" }));
});
test("evidence gates approval", () => {
  assert.throws(() => validate(open, { stage: 0, action: "approve" }));
  assert.throws(() =>
    validate(open, { stage: 0, action: "submit", note: " " }),
  );
  validate({ ...open, proof: "hash" }, { stage: 0, action: "approve" });
});
test("stale approval fails", () =>
  assert.throws(() =>
    validate(
      { ...open, stage: 1, proof: "hash" },
      { stage: 0, action: "approve" },
    ),
  ));
test("dispute locks releases", () =>
  assert.deepEqual(actions({ ...open, proof: "hash", disputed: true }), [
    "resume",
    "refund",
  ]));
test("terminal states cannot move funds", () => {
  assert.deepEqual(actions({ ...open, stage: 3 }), []);
  assert.deepEqual(actions({ ...open, refunded: true }), []);
});
