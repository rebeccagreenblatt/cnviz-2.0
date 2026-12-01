// License notices for the open-source software built into CNViz. The MIT licenses of plotly.js and React require their
// notices to go with every copy, and the build's minifier drops license comments, so the build scripts add these back:
// in the library file (check-library.mjs), the offline file (inline-offline.mjs) and the website (write-notices.mjs).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8").trim();

export function noticesText(version) {
  const licenses = [
    ["CNViz", "../LICENSE"],
    ["plotly.js", "node_modules/plotly.js-dist-min/LICENSE"],
    ["React, React DOM and scheduler", "node_modules/react/LICENSE"],
  ].map(([what, path]) => `${what}\n\n${read(path)}`);
  // plotly.js lists the licenses of the software inside it in one comment at the end of its file
  const bundled = read("node_modules/plotly.js-dist-min/plotly.min.js").match(/\/\*!? ?(Bundled license information:[\s\S]*?)\*\//)?.[1].trim();
  if (!bundled) throw new Error("plotly.js's bundled license information was not found");
  return [`CNViz ${version} - https://github.com/rebeccagreenblatt/cnviz-2.0\nThis software includes:`, ...licenses, `plotly.js: ${bundled}`]
    .join("\n\n----------\n\n");
}
