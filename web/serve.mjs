import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const content = {
  "index.html": "text/html; charset=utf-8",
  "studio.css": "text/css",
  "studio.js": "text/javascript",
  "drapepay.wasm": "application/wasm",
  "DrapePay-2-Demo.mp4": "video/mp4",
};
createServer((req, res) => {
  const file = req.url === "/" ? "index.html" : req.url.slice(1);
  if (!Object.hasOwn(content, file)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader("Content-Type", content[file]);
  res.end(readFileSync("docs/" + file));
}).listen(4175, "127.0.0.1", () =>
  console.log("DrapePay 2.0  http://127.0.0.1:4175"),
);
