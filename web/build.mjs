import { build } from "esbuild";
import { copyFileSync } from "node:fs";
for (const path of ["drapepay.wasm", "web/index.html", "web/studio.css"])
  copyFileSync(path, "docs/" + path.split("/").at(-1));
await build({
  entryPoints: ["web/studio.js"],
  bundle: true,
  platform: "browser",
  outfile: "docs/studio.js",
  minify: true,
  legalComments: "eof",
  inject: ["web/polyfill.js"],
});
