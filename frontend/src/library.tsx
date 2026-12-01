import { restoreHostPlotly } from "./hostPlotly"; // must stay first
import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import EmbeddedCaseView from "./components/EmbeddedCaseView";
import ErrorBoundary from "./components/ErrorBoundary";
import type { EmbeddedCase } from "./embeddedCase";
import { optionsToCase, type CnvizOptions } from "./libraryInput";
import appCss from "./App.css?inline";

/**
 * CNViz as a JavaScript library: shows one case inside an element of another page.
 *   const view = CNViz.mount(element, { build: "hg38", cnr, cns, ... });   // options: see libraryInput.ts
 *   view.unmount();
 * Nothing is fetched or stored; the host page supplies the data.
 */
export const version = __CNVIZ_VERSION__;

restoreHostPlotly();

const mounted = new WeakMap<HTMLElement, Root>();

export function mount(element: HTMLElement, options: CnvizOptions): { unmount: () => void } {
  if (!(element instanceof HTMLElement)) throw new Error("CNViz.mount: the first argument must be a page element");
  mounted.get(element)?.unmount(); // mounting again in the same element replaces the case
  addStyles();

  let embedded: EmbeddedCase | null = null;
  let error: string | null = null;
  if (!evalAllowed()) {
    // Without this check Plotly shows "WebGL is not supported by your browser", which sends people the wrong way
    error = "this page's Content-Security-Policy blocks 'unsafe-eval', which CNViz's plots need (see the CNViz README)";
  } else {
    try { embedded = optionsToCase(options, version); } catch (e) { error = e instanceof Error ? e.message : String(e); }
  }

  const root = createRoot(element);
  mounted.set(element, root);
  root.render(
    <StrictMode>
      <div className="cnviz-embed">
        <ErrorBoundary>
          {embedded ? <EmbeddedCaseView embedded={embedded} /> : <p className="upload-error">CNViz could not show this case: {error}</p>}
        </ErrorBoundary>
      </div>
    </StrictMode>,
  );
  return {
    unmount: () => {
      if (mounted.get(element) !== root) return; // already unmounted or replaced
      mounted.delete(element);
      root.unmount();
    },
  };
}

/** Plotly's fast (WebGL) plots compile code at run time, which a Content-Security-Policy without 'unsafe-eval' blocks. */
function evalAllowed(): boolean {
  try {
    return new Function("return true")() === true;
  } catch {
    return false;
  }
}

/** CNViz's styles, limited to CNViz's own element so they can't change the page around it. Added to the page once. */
function addStyles() {
  if (document.getElementById("cnviz-styles")) return;
  const style = document.createElement("style");
  style.id = "cnviz-styles";
  // The host app's own styles (e.g. for every input, button or table) are undone inside CNViz's element: elements go
  // back to the browser's defaults, then get CNViz's styles. Plots are left to Plotly's own styles.
  style.textContent = `.cnviz-embed {
  font: 400 16px/normal "Inter", system-ui, -apple-system, sans-serif; background: #fff; color: #1a1a1a;
  text-align: left; text-transform: none; letter-spacing: normal; word-spacing: normal;
  :where(:not(svg, svg *, .js-plotly-plot, .js-plotly-plot *)) { all: revert; }
  :where(*) { box-sizing: border-box; margin: 0; padding: 0; }
${appCss}
}`;
  document.head.appendChild(style);
}
