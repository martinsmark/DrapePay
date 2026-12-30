const $ = (s) => document.querySelector(s);
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const short = (s) => s.slice(0, 6) + "…" + s.slice(-6);
const steps = ["Materials", "Production", "Delivery"];
const dialog = $("dialog"),
  orders = $("#orders"),
  view = $("#view"),
  msg = $("#message");
let current;
const art = `<svg viewBox="0 0 400 280" aria-hidden="true" fill="none" stroke="#e7ca94">
<defs><pattern id="stitch" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 6L6 0 12 6 6 12Z" stroke-width=".7"/></pattern></defs>
<g opacity=".22"><circle cx="200" cy="140" r="132"/><circle cx="200" cy="140" r="121" stroke-dasharray="3 4"/><path d="M0 140H400M200 0V280"/></g>
<path fill="#16473f" d="M168 32Q200 49 232 32L352 69 327 169 272 149 277 247H123L128 149 73 169 48 69Z"/>
<path d="M169 33Q199 102 231 33M158 35Q200 130 242 35M128 149L137 77M272 149L263 77M123 237H277M54 86L170 46M346 86L230 46M83 165L61 88M317 165L339 88"/>
<path fill="url(#stitch)" d="M163 49L200 87 237 49V166L200 195 163 166Z"/>
<path stroke-width="4" stroke="#16473f" d="M200 77V171"/><path d="M200 77V171M151 52V171L200 210 249 171V52"/></svg>`;
async function api(action, data = {}) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
  });
  const result = await r.json();
  if (result.error) throw Error(result.error);
  return result;
}
function render(o) {
  current = o;
  const { amount, item, client, details } = o.terms;
  const remaining = amount - o.paid;
  const status = o.refunded
    ? "Refunded"
    : o.disputed
      ? "In dispute"
      : o.stage === 3
        ? "Completed"
        : o.funded
          ? "In progress"
          : "Awaiting funds";
  const notes = o.history.filter((h) => h.action === "submit");
  const part = (i) => (amount * [30, 40, 30][i]) / 100;
  const next = o.actions[0];
  const buttons = {
    fund: "Fund " + amount + " XLM",
    submit: "Submit progress",
    approve: "Release " + part(o.stage) + " XLM",
    dispute: "Open dispute",
    resume: "Resume order",
    refund: "Refund " + remaining + " XLM",
  };
  const role = {
    fund: "Buyer",
    submit: "Designer",
    approve: "Buyer",
    resume: "Arbitrator",
  };
  const help = {
    fund: "Deposit the full amount into this order’s contract.",
    submit:
      "Describe the work completed for " +
      steps[o.stage]?.toLowerCase() +
      ". A hash of this note goes on-chain.",
    approve: "Review the designer’s note before releasing this payment.",
    resume:
      "Payments are frozen. Resume the order or return the remaining balance to the buyer.",
  };
  view.innerHTML = `<section class="hero">${art}<small>MACHO DRAPE &nbsp; / &nbsp; ${status.toUpperCase()}</small><h2>${escape(item)}</h2>
 <p>${escape(client)} · ${escape(details)}</p><div class="stats">
 ${[
   ["Order total", amount],
   [
     o.refunded ? "Returned" : "In escrow",
     o.refunded ? remaining : o.funded ? remaining : 0,
   ],
   ["Released", o.paid],
 ]
   .map(
     ([k, v]) =>
       `<div><span>${k}</span><div class="number">${v} <b>XLM</b></div></div>`,
   )
   .join("")}</div></section>
 <div class="grid"><article><div class="between"><h3>Payment milestones</h3><small>${o.stage} / 3 PAID</small></div>
 ${steps.map((s, i) => `<div class="row"><em class="${i < o.stage ? "done" : ""}">${i < o.stage ? "✓" : i + 1}</em><div><b>${s} · ${[30, 40, 30][i]}%</b><p>${i < o.stage ? "Released" : o.refunded ? "Cancelled" : o.disputed ? "Frozen" : i > o.stage ? "Upcoming" : !o.funded ? "Awaiting deposit" : o.proof ? "Awaiting approval" : "Awaiting progress"}${notes[i] ? " · " + escape(notes[i].note) : ""}</p></div><b>${part(i)} XLM</b></div>`).join("")}
 </article><aside><article><small>${next ? role[next].toUpperCase() + " SIGNER" : o.locked ? "VERIFIED EXAMPLE" : "SETTLED"}</small>
 <h3>${next ? (o.disputed ? "Resolve dispute" : steps[o.stage]) : o.refunded ? "Balance returned" : "Order complete"}</h3>
 <p>${next ? help[next] : o.refunded ? "The buyer received " + remaining + " test XLM." : "Macho Drape received all three payments. Create an order to try the full flow."}</p>
 ${o.proof ? `<p>“${escape(o.proof)}”</p>` : ""}
 ${next === "submit" ? '<label>Progress note<textarea maxlength="240" rows="2"></textarea></label>' : ""}
 <div class="tools">${next ? o.actions.map((a, i) => `<button class="${i ? "light" : ""}" data-action="${a}">${buttons[a]}</button>`).join("") : '<button id="again">Create another order →</button>'}</div></article>
 <article><div class="between"><h3>Stellar receipts</h3><button id="refresh" class="light">Refresh</button></div>
 <div class="between">Contract <a target="_blank" rel="noopener" href="https://stellar.expert/explorer/testnet/contract/${o.id}">${short(o.id)} →</a></div>
 <details open><summary>${o.history.length} transactions</summary>
 ${o.history
   .slice()
   .reverse()
   .map(
     (h) =>
       `<div class="between"><span>${h.action[0].toUpperCase() + h.action.slice(1)}</span><a target="_blank" rel="noopener" href="https://horizon-testnet.stellar.org/transactions/${h.hash}">${short(h.hash)} →</a></div>`,
   )
   .join("")}</details>
 <details><summary>Signing accounts</summary>${o.accounts.map((a, i) => `<div class="between">${["Buyer", "Designer", "Arbitrator"][i]}<a href="https://horizon-testnet.stellar.org/accounts/${a}" target="_blank" rel="noopener">${short(a)} →</a></div>`).join("")}</details>
 </article></aside></div>`;
}
async function run(action, id, data = {}) {
  msg.textContent =
    action === "read"
      ? "Reading order from Stellar Testnet…"
      : "Waiting for Stellar Testnet confirmation. Keep this page open…";
  document
    .querySelectorAll("button,select")
    .forEach((el) => (el.disabled = true));
  try {
    if (action !== "read") id = (await api(action, { ...data, id })).id;
    const list = await api("list");
    orders.replaceChildren(
      ...list.map(
        (o, i) => new Option((i < 2 ? "Demo · " : "") + o.item, o.id),
      ),
    );
    orders.value = id || list[0].id;
    render(await api("read", { id: orders.value }));
    msg.textContent = "";
  } catch (e) {
    msg.textContent = e.message + " · Refresh to check the latest state.";
    view.innerHTML = '<button id="refresh">Refresh order</button>';
  } finally {
    document
      .querySelectorAll("button,select")
      .forEach((el) => (el.disabled = false));
  }
}
$("#new").onclick = () => dialog.showModal();
$("#cancel").onclick = () => dialog.close();
$("form").onsubmit = (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  data.amount = Number(data.amount);
  dialog.close();
  run("create", null, data);
};
orders.onchange = () => run("read", orders.value);
view.onclick = (e) => {
  if (e.target.id === "again") return dialog.showModal();
  if (e.target.id === "refresh") return run("read", orders.value);
  const a = e.target.dataset.action;
  if (!a) return;
  const note = $("textarea")?.value.trim();
  if (a === "submit" && !note) {
    msg.textContent = "Add a progress note first.";
    return;
  }
  if (
    ["approve", "refund", "fund", "dispute"].includes(a) &&
    !confirm(e.target.textContent + " on Stellar Testnet?")
  )
    return;
  run(a, current.id, { stage: current.stage, note });
};
run("read");
