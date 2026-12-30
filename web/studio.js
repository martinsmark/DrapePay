import { read, connect, account, create, invoke } from "./stellar.js";
import {
  measures,
  stages,
  hex,
  hash,
  check,
  fit,
  permission,
  evidence,
  matches,
} from "./model.mjs";
import indigo from "../indigo.json";
import paid from "../receipts.json";
import refund from "../refund.json";
const art = `<svg viewBox="0 0 400 280" aria-hidden="true" fill="none" stroke="#e7ca94">
<defs><pattern id="stitch" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 6L6 0 12 6 6 12Z" stroke-width=".7"/></pattern></defs>
<g opacity=".22"><circle cx="200" cy="140" r="132"/><circle cx="200" cy="140" r="121" stroke-dasharray="3 4"/><path d="M0 140H400M200 0V280"/></g>
<path fill="#16473f" d="M168 32Q200 49 232 32L352 69 327 169 272 149 277 247H123L128 149 73 169 48 69Z"/>
<path d="M169 33Q199 102 231 33M158 35Q200 130 242 35M128 149L137 77M272 149L263 77M123 237H277M54 86L170 46M346 86L230 46M83 165L61 88M317 165L339 88"/>
<path fill="url(#stitch)" d="M163 49L200 87 237 49V166L200 195 163 166Z"/>
<path stroke-width="4" stroke="#16473f" d="M200 77V171"/><path d="M200 77V171M151 52V171L200 210 249 171V52"/></svg>`;
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const short = (s) => s.slice(0, 6) + "…" + s.slice(-5);
const view = $("#view"),
  message = $("#message"),
  select = $("#orders");
const samples = [indigo, refund, paid];
let order,
  state,
  photo = null,
  preview = null,
  busy = false;
const repoLink = "https://horizon-testnet.stellar.org/transactions/";
const receipt = (h) =>
  /^[a-f0-9]{64}$/.test(h)
    ? `<a href="${repoLink + h}" target="_blank" rel="noopener">${short(h)} ↗</a>`
    : "";
function progress(text, tx) {
  message.innerHTML = esc(text) + (tx ? " " + receipt(tx) : "");
}
function wallet() {
  $("#identity").innerHTML = account
    ? `<div><small>YOUR TESTNET ADDRESS</small><p><code id="address">${account}</code></p></div><button class="light" id="copy">Copy address</button>`
    : '<p>Sign independently with your extension or a disposable Testnet account.</p><button id="connect">Choose wallet</button>';
}
async function run(fn) {
  if (busy) return;
  busy = true;
  $("main").inert = true;
  progress("Checking Stellar Testnet…");
  try {
    await fn();
  } catch (e) {
    progress(e.message || "Check your connection and retry.");
  } finally {
    busy = false;
    $("main").inert = false;
  }
}
function remember(o) {
  const list = JSON.parse(sessionStorage.getItem("orders") || "[]").filter(
    (v) => v.id !== o.id,
  );
  sessionStorage.setItem("orders", JSON.stringify([o, ...list].slice(0, 15)));
  history.replaceState(
    null,
    "",
    "#order=" + encodeURIComponent(JSON.stringify(o)),
  );
}
function menu() {
  const list = [
    ...samples,
    ...JSON.parse(sessionStorage.getItem("orders") || "[]"),
  ];
  select.replaceChildren(
    ...list.map(
      (o, i) =>
        new Option(
          (i < samples.length ? "Example · " : "") + o.terms.item,
          o.id,
        ),
    ),
  );
  select.onchange = () =>
    run(async () => {
      const o = list.find((x) => x.id === select.value);
      history.replaceState(
        null,
        "",
        "#" +
          (samples.includes(o)
            ? samples.indexOf(o)
            : "order=" + encodeURIComponent(JSON.stringify(o))),
      );
      await load();
    });
}
function readLink() {
  if (location.hash.startsWith("#order=")) {
    check(location.hash.length <= 16000, "Order link too long");
    const o = JSON.parse(decodeURIComponent(location.hash.slice(7)));
    check(
      o.terms.version === 2 &&
        Array.isArray(o.terms.inches) &&
        o.terms.inches.length === 7 &&
        o.terms.inches.every((x) => Number.isFinite(x) && x >= 1 && x <= 100) &&
        Number.isInteger(o.terms.amount) &&
        o.terms.amount >= 1 &&
        o.terms.amount <= 1000 &&
        typeof o.terms.item === "string" &&
        typeof o.terms.fabric === "string" &&
        Array.isArray(o.accounts) &&
        Array.isArray(o.history) &&
        o.history.every(
          (x) => typeof x === "string" && /^[0-9a-f]{64}$/.test(x),
        ),
      "Malformed order link",
    );
    return o;
  }
  return samples[location.hash === "#1" ? 1 : location.hash === "#2" ? 2 : 0];
}
async function load() {
  photo = null;
  if (preview) URL.revokeObjectURL(preview);
  view.innerHTML =
    '<article><h3>Reading the escrow record…</h3><p>Checking the contract code and terms against Stellar Testnet.</p><button id="refresh" class="light">Retry</button></article>';
  menu();
  const o = readLink();
  const s = await read(o);
  const sample = samples.includes(o);
  if (!sample) remember(o);
  order = o;
  state = s;
  menu();
  select.value = o.id;
  const valid = await matches(o.proof, s, o.id);
  const t = o.terms,
    amount = t.amount,
    paidAmount = Number(s.paid) / 1e7;
  const status = s.refunded
    ? "Refunded"
    : s.disputed
      ? "In dispute"
      : s.stage === 3
        ? "Complete"
        : s.funded
          ? "In progress"
          : "Awaiting funds";
  const parties = ["Buyer", "Designer", "Arbitrator"];
  const role = parties[o.accounts.indexOf(account)] || "Viewer";
  const part = (i) => (amount * [30, 40, 30][i]) / 100;
  const acts = sample ? [] : permission(s, account);
  const labels = {
    fund: "Accept & fund " + amount + " XLM",
    submit: "Sign progress",
    approve: "Release " + part(s.stage) + " XLM",
    dispute: "Freeze payments",
    resume: "Resume order",
    refund: "Return " + (amount - paidAmount) + " XLM",
  };
  let next = s.refunded
    ? "The buyer received the unpaid balance."
    : s.stage === 3
      ? "The designer received all three payments."
      : s.disputed
        ? "Only the arbitrator can resume or refund."
        : !s.funded
          ? "The buyer should review the fit agreement and all addresses before funding."
          : !s.proof
            ? "The designer can submit progress for " +
              stages[s.stage].toLowerCase() +
              "."
            : valid
              ? "The buyer can review the signed evidence."
              : "Open the latest link from the designer to see the evidence.";
  const photoNeeded = valid && o.proof.photo != null;
  let proofUI = valid
    ? `<p>“${esc(o.proof.note)}”</p><small class="stamp">Note matches Stellar</small>`
    : "";
  if (photoNeeded)
    proofUI +=
      '<label>Choose the original photo to verify<input id="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>';
  if (acts.includes("submit"))
    proofUI =
      '<label>Progress note<textarea id="note" maxlength="180" placeholder="Describe the work completed"></textarea></label><label>Optional production photo<input id="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><p>Only a digest goes on-chain. Share the original file separately and send the updated order link.</p>';
  const stats = [
    ["Order total", amount],
    [s.refunded ? "Returned" : "In escrow", s.funded ? amount - paidAmount : 0],
    ["Released", paidAmount],
  ];
  view.innerHTML = `<section class="hero">${art}<small>MACHO DRAPE &nbsp; / &nbsp; ${status.toUpperCase()}</small><h2>${esc(t.item)}</h2><p>${esc(t.fabric || t.details)}</p><div class="stats">${stats.map(([label, n]) => `<div><span>${label}</span><div class="number">${n} <b>XLM</b></div></div>`).join("")}</div></section>
 <div class="grid"><div><article><div class="between"><h3>Payment milestones</h3><small>${s.stage} / 3 PAID</small></div>
 ${stages.map((label, i) => `<div class="row"><em class="${i < s.stage ? "done" : ""}">${i < s.stage ? "✓" : i + 1}</em><div><b>${label} · ${[30, 40, 30][i]}%</b><p>${i < s.stage ? "Released" : s.refunded ? "Cancelled" : s.disputed ? "Frozen" : i > s.stage ? "Upcoming" : !s.funded ? "Awaiting deposit" : s.proof ? "Under review" : "Awaiting evidence"}${sample && o.history.filter((h) => h.note)[i] ? " · " + esc(o.history.filter((h) => h.note)[i].note) : ""}</p></div><b>${part(i)} XLM</b></div>`).join("")}</article>
 ${!t.inches ? "" : `<article><h3>Fit agreement · inches</h3><p>Salted specifications match the contract.</p><br><div class="sizes">${measures.map((m, i) => `<span>${m} <b>${t.inches[i]}</b></span>`).join("")}</div>${sample ? '<details id="testfit"><summary>Try changing the chest measurement</summary><label>Chest in inches<input id="trial" type="number" step="0.25" value="42"></label><p id="trialresult">Matches the signed fit agreement.</p></details>' : ""}<details><summary>Agreement digest</summary><code>${hex(s.terms)}</code></details></article>`}
 </div><aside><article><small>${sample ? "VERIFIED EXAMPLE" : role.toUpperCase() + " VIEW"}</small><h3>${status}</h3><p>${next}</p>
 ${proofUI}<p id="match"></p><img hidden id="preview" alt="Production evidence">
 ${sample ? '<button id="try">Start a commission →</button>' : ""}
 ${acts.includes("fund") ? `<label><input type="checkbox" id="agree">I accept the fit agreement, payout schedule and accounts below.</label>` : ""}
 <div class="tools">${acts.map((a) => `<button data-act="${a}" class="${a === "dispute" ? "light" : ""}" ${(a === "approve" && (!valid || photoNeeded)) || a === "fund" ? "disabled" : ""}>${labels[a]}</button>`).join("")}</div>
 ${!sample ? '<p>Share only with participants. Paste the link in the existing wallet tab. It includes measurements and any active note.</p><button id="share" class="light">Copy order link</button>' : ""}
 </article><article><div class="between"><h3>Stellar Testnet</h3><button id="refresh" class="light">Refresh</button></div><small class="stamp">Code &amp; terms verified</small><p>Escrow contract</p><code>${o.id}</code>
 <details ${sample ? "" : "open"}><summary>Signing accounts</summary>${o.accounts.map((a, i) => `<small>${parties[i]}</small><code>${a}</code>`).join("")}</details>
 <details><summary>Receipt links (${o.history.length})</summary><p>Links from the ${sample ? "sample record" : "shared link"}. Refresh reads state, not missing receipts.</p>${o.history
   .slice()
   .reverse()
   .map(
     (h) =>
       `<div class="between">${sample ? esc(h.action) : "Transaction"} ${receipt(sample ? h.hash : h)}</div>`,
   )
   .join("")}</details></article></aside></div>`;
  if ($("#trial"))
    $("#trial").oninput = async (e) => {
      const copy = structuredClone(t);
      copy.inches[1] = Number(e.target.value);
      $("#trialresult").textContent =
        hex(await hash(copy)) === hex(s.terms)
          ? "Matches the signed fit agreement."
          : "Mismatch. The signed order stays unchanged.";
    };
  if ($("#agree"))
    $("#agree").onchange = (e) =>
      ($("[data-act=fund]").disabled = !e.target.checked);
  if ($("#photo"))
    $("#photo").onchange = async (e) => {
      const file = e.target.files[0],
        approval = $("[data-act=approve]"),
        result = $("#match"),
        img = $("#preview");
      if (approval) approval.disabled = true;
      photo = null;
      img.hidden = true;
      if (
        !file ||
        file.size > 8 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type)
      ) {
        result.textContent = "Choose a JPEG, PNG or WebP up to 8 MB.";
        return;
      }
      const digest = hex(await hash(await file.arrayBuffer()));
      if (e.target.files[0] !== file) return;
      if (photoNeeded && digest !== o.proof.photo) {
        result.textContent = "Photo mismatch. Approval blocked.";
        return;
      }
      photo = digest;
      preview = URL.createObjectURL(file);
      img.src = preview;
      img.hidden = false;
      result.textContent = photoNeeded
        ? "Photo verified against the signed submission."
        : "Photo fingerprint ready. Send the original separately.";
      if (approval) approval.disabled = false;
    };
  progress("");
}
$("#sizes").innerHTML = [...measures, "Test XLM"]
  .map(
    (m, i) =>
      `<label>${m}${i < 7 ? " (in)" : ""}<input name="${i === 7 ? "amount" : m}" type="number" min="1" max="${i === 7 ? 1000 : 100}" step="${i === 7 ? 1 : 0.25}" required value="${[18, 42, 25, 9, 34, 26, 43, 100][i]}"></label>`,
  )
  .join("");
$("#create").onsubmit = (e) => {
  e.preventDefault();
  const input = Object.fromEntries(new FormData(e.target));
  $("#commission").close();
  run(async () => {
    progress("Preparing designer signatures…");
    const o = await create(
      fit(input),
      input.buyer.trim(),
      input.judge.trim(),
      progress,
    );
    remember(o);
    await load();
    progress("Escrow created. Send the order link to the buyer.");
  });
};
document.addEventListener("click", (e) => {
  const { id, dataset } = e.target;
  if (id === "new" || id === "try" || id === "connect")
    return $(account ? "#commission" : "#wallet").showModal();
  if (id === "dismiss" || id === "cancel")
    return e.target.closest("dialog").close();
  if (id === "guest" || id === "extension") {
    $("#wallet").close();
    return run(async () => {
      progress("Connecting to Testnet…");
      await connect(id === "guest");
      wallet();
      await load();
    });
  }
  if (id === "refresh") return run(load);
  if (id === "copy" || id === "share")
    return run(async () => {
      await navigator.clipboard.writeText(
        id === "copy" ? account : location.href,
      );
      progress("Copied. Share privately with the other participants.");
    });
  const action = dataset.act;
  if (!action) return;
  run(async () => {
    let proof = null;
    if (action === "submit") {
      check(
        !$("#photo").files.length || photo,
        "Wait for a valid photo or clear the file.",
      );
      proof = await evidence(order.id, state.stage, $("#note").value, photo);
    }
    if (action === "approve")
      check(
        (await matches(order.proof, state, order.id)) &&
          (!order.proof.photo || photo === order.proof.photo),
        "Check the evidence again.",
      );
    if (!confirm(e.target.textContent + " on Stellar Testnet?")) {
      progress("");
      return;
    }
    const tx = await invoke(
      order,
      state,
      action,
      proof && (await hash(proof)),
      progress,
    );
    if (proof) order.proof = proof;
    else if (action === "approve" || action === "refund") delete order.proof;
    order.history.push(tx.hash);
    remember(order);
    await load();
    progress(
      proof
        ? "Progress signed. Send the updated link and any original photo."
        : "Confirmed on Testnet.",
      tx.hash,
    );
  });
});
window.addEventListener("hashchange", () => {
  if (!busy) run(load);
});
wallet();
run(load);
$("#guideLink").onclick = (e) => {
  e.preventDefault();
  $("#guide").open = true;
  $("#guide").scrollIntoView();
};
