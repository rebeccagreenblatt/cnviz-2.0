/**
 * Plotly sets window.Plotly when it loads, which would replace the copy of an app that uses its own version.
 * Importing this module first (before Plotly) remembers what was there; restoreHostPlotly puts it back.
 */
const page = window as unknown as Record<string, unknown>;
const had = "Plotly" in page;
const before = page.Plotly;

export function restoreHostPlotly() {
  if (had) page.Plotly = before;
  else delete page.Plotly;
}
