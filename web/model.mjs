export const measures = [
  "Shoulder",
  "Chest",
  "Sleeve length",
  "Sleeve opening",
  "Waist",
  "Thigh",
  "Trouser length",
];
export const stages = ["Materials", "Production", "Delivery"];
export const hex = (data) =>
  Array.from(data, (b) => b.toString(16).padStart(2, "0")).join("");
export const salt = () => hex(crypto.getRandomValues(new Uint8Array(16)));
export const hash = async (data) =>
  new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      data instanceof ArrayBuffer
        ? data
        : new TextEncoder().encode(JSON.stringify(data)),
    ),
  );
export function check(ok, msg) {
  if (!ok) throw Error(msg);
}
export function fit(input) {
  const values = measures.map((name) => Number(input[name]));
  check(
    values.every(
      (v) =>
        Number.isFinite(v) && v >= 1 && v <= 100 && Number.isInteger(v * 4),
    ),
    "Enter measurements in quarter inches from 1 to 100.",
  );
  check(
    Number.isInteger(+input.amount) &&
      +input.amount > 0 &&
      +input.amount <= 1000,
    "Use 1–1,000 whole test XLM.",
  );
  check(
    typeof input.item === "string" &&
      input.item.trim() &&
      input.item.length <= 72,
    "Enter the garment name.",
  );
  check(
    typeof input.fabric === "string" &&
      input.fabric.trim() &&
      input.fabric.length <= 100,
    "Enter the fabric and finish.",
  );
  return {
    version: 2,
    item: input.item.trim(),
    fabric: input.fabric.trim(),
    amount: +input.amount,
    inches: values,
    salt: salt(),
  };
}
export function permission(s, address) {
  if (!address || s.stage === 3 || s.refunded) return [];
  if (s.disputed) return address === s.judge ? ["resume", "refund"] : [];
  if (!s.funded) return address === s.buyer ? ["fund"] : [];
  if (address === s.maker) return s.proof ? ["dispute"] : ["submit", "dispute"];
  if (address === s.buyer)
    return s.proof ? ["approve", "dispute"] : ["dispute"];
  return [];
}
export async function verifyTerms(o, s, asset) {
  check(
    o.accounts.length === 3 &&
      [s.buyer, s.maker, s.judge].every((a, i) => a === o.accounts[i]),
    "Account mismatch",
  );
  check(
    s.asset === asset && s.total === BigInt(o.terms.amount) * 10000000n,
    "Asset or price mismatch",
  );
  check(
    hex(await hash(o.terms)) === hex(s.terms),
    "Fit agreement does not match this contract.",
  );
}
export async function evidence(id, stage, note, photo) {
  check(
    typeof note === "string" && note.trim().length > 0 && note.length <= 180,
    "Add a progress note.",
  );
  return { id, stage, note: note.trim(), photo: photo || null, salt: salt() };
}
export async function matches(proof, s, id) {
  return !!(
    proof &&
    s.proof &&
    proof.id === id &&
    proof.stage === s.stage &&
    hex(await hash(proof)) === hex(s.proof)
  );
}
