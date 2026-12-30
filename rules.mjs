export function terms(input) {
  const { amount, item, client, details } = input;
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000)
    throw Error("Choose 1–1,000 whole test XLM.");
  for (const s of [item, client, details])
    if (typeof s !== "string" || !s.trim() || s.length > 160)
      throw Error("Fill out each field with up to 160 characters.");
  return { item, amount, client, details };
}
export function actions(state) {
  if (state.refunded || state.stage === 3) return [];
  if (!state.funded) return ["fund"];
  if (state.disputed) return ["resume", "refund"];
  return [state.proof ? "approve" : "submit", "dispute"];
}
export function validate(state, input) {
  if (!actions(state).includes(input.action) || input.stage !== state.stage)
    throw Error("Order changed. Refresh before continuing.");
  if (
    input.action === "submit" &&
    (typeof input.note !== "string" ||
      !input.note.trim() ||
      input.note.length > 240)
  )
    throw Error("Enter a progress note (1–240 characters).");
}
