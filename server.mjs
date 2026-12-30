import { createServer } from "node:http";
import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { wallets, deploy, invoke, read, digest, asset } from "./chain.mjs";
import { terms, validate, actions } from "./rules.mjs";
const port = 4173,
  host = "127.0.0.1:" + port;
const load = (p) => JSON.parse(readFileSync(p));
const file = ".demo-orders.json";
const examples = [load("receipts.json"), load("refund.json")];
const orders = existsSync(file) ? load(file) : [];
function save() {
  writeFileSync(file + ".tmp", JSON.stringify(orders), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
let keys,
  busy = false;
async function api(input) {
  if (input.action === "list")
    return [...examples, ...orders].map(({ id, terms }) => ({
      id,
      item: terms.item,
    }));
  if (input.action === "create") {
    const t = terms(input);
    keys ??= await wallets();
    const o = await deploy(keys, t);
    orders.push(o);
    save();
    return { id: o.id };
  }
  const o = [...examples, ...orders].find((x) => x.id === input.id);
  if (!o) throw Error("Unknown order");
  const locked = examples.includes(o);
  if (locked && input.action !== "read") throw Error("Read-only example");
  if (!locked) keys ??= await wallets();
  const source = { publicKey: () => o.accounts[0] };
  const s = await read(source, o.id);
  if (
    !digest(JSON.stringify(o.terms)).equals(s.terms) ||
    s.asset !== asset ||
    s.total !== BigInt(o.terms.amount) * 10000000n ||
    [s.buyer, s.maker, s.judge].some(
      (a, i) => a !== o.accounts[i] || (!locked && keys[i].publicKey() !== a),
    )
  )
    throw Error("Order verification failed");
  const note = o.history.findLast((h) => h.action === "submit")?.note;
  if (s.proof && (!note || !digest(note).equals(s.proof)))
    throw Error("Missing or mismatched evidence. Inspect the contract.");
  if (input.action === "read")
    return {
      ...o,
      locked,
      stage: s.stage,
      paid: Number(s.paid) / 1e7,
      proof: s.proof ? note : null,
      disputed: s.disputed,
      refunded: s.refunded,
      funded: s.funded,
      actions: locked ? [] : actions(s),
    };
  validate(s, input);
  const { hash } = await invoke(keys, o, s, input.action, input.note);
  o.history.push({
    action: input.action,
    hash,
    note: input.action === "submit" ? input.note : undefined,
  });
  save();
  return { id: o.id };
}
const files = {
  "/": ["index.html", "text/html"],
  "/app.js": ["app.js", "text/javascript"],
  "/style.css": ["style.css", "text/css"],
};
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  if (req.headers.host !== host) {
    res.writeHead(403);
    return res.end();
  }
  if (req.method === "GET" && Object.hasOwn(files, req.url)) {
    const [path, type] = files[req.url];
    res.setHeader("Content-Type", type + "; charset=utf-8");
    return res.end(readFileSync(path));
  }
  if (
    req.method !== "POST" ||
    req.url !== "/api" ||
    req.headers.origin !== "http://" + host ||
    req.headers["content-type"] !== "application/json"
  ) {
    res.writeHead(403);
    return res.end();
  }
  res.setHeader("Content-Type", "application/json");
  if (busy)
    return res.end(
      JSON.stringify({
        error: "Another action is running. Try again shortly.",
      }),
    );
  busy = true;
  try {
    let data = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      data += chunk;
      if (data.length > 4096) throw Error("Request too large");
    }
    res.end(JSON.stringify(await api(JSON.parse(data))));
  } catch (e) {
    console.error(e.message);
    res.end(JSON.stringify({ error: e.message.slice(0, 170) }));
  } finally {
    busy = false;
  }
}).listen(port, "127.0.0.1", () => console.log("DrapePay  http://" + host));
