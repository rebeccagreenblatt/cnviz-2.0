// Checks the `vite build --mode library` output, adds the license notices and writes its checksum:
//   dist-library/cnviz-<version>.js  and  dist-library/cnviz-<version>.js.sha256
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = join(root, "dist-library");
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const fail = (msg) => { console.error(`check-library: ${msg}`); process.exit(1); };

const name = `cnviz-${version}.js`;
const files = readdirSync(out);
if (files.length !== 1 || files[0] !== name) fail(`expected only ${name}, found ${files.join(", ")}`);
let js = readFileSync(join(out, name), "utf8");
if (/(^|[;}\n])import[\s{*"']/.test(js.slice(0, 2000))) fail("the file imports something from outside itself");
if (js.includes("process.env.NODE_ENV")) fail("the file refers to process.env, which browsers don't have");
if (js.includes("demo_gbm") || js.includes("Demo — GBM")) fail("the demo case is included");
const tail = js.slice(-200);
if (!/export\s*\{[^}]*\bmount\b[^}]*\}/.test(tail) || !/\bversion\b/.test(tail)) fail("mount and version are not exported");

// The minifier drops license comments; the MIT licenses of the included software require their notices to be kept
const license = (path) => readFileSync(join(root, path), "utf8").trim();
const notices = [
  ["CNViz", "../LICENSE"],
  ["plotly.js", "node_modules/plotly.js-dist-min/LICENSE"],
  ["React, React DOM and scheduler", "node_modules/react/LICENSE"],
].map(([what, path]) => `${what}\n\n${license(path)}`).join("\n\n----------\n\n");
// plotly.js lists the licenses of the software inside it in one comment at the end of its file
const plotly = readFileSync(join(root, "node_modules/plotly.js-dist-min/plotly.min.js"), "utf8");
const bundled = plotly.match(/\/\*!? ?(Bundled license information:[\s\S]*?)\*\//)?.[1].trim();
if (!bundled) fail("plotly.js's bundled license information was not found");
if (notices.includes("*/")) fail("a license text contains '*/'");
js = `/*!\nCNViz ${version} - https://github.com/rebeccagreenblatt/cnviz-2.0\nThis file includes:\n\n${notices}\n\n----------\n\nplotly.js: ${bundled}\n*/\n${js}`;
writeFileSync(join(out, name), js);

const digest = createHash("sha256").update(js, "utf8").digest("hex");
writeFileSync(join(out, `${name}.sha256`), `${digest}  ${name}\n`);
console.log(`${name}  ${(Buffer.byteLength(js) / 1e6).toFixed(1)} MB\nsha256 ${digest}`);
