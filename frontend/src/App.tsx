import { useEffect, useState } from "react";
import { DEMO_ONLY } from "./buildMode";
import FileUpload from "./components/FileUpload";
import AboutPage from "./components/AboutPage";
import CaseView from "./components/CaseView";
import ForLabsPage from "./components/ForLabsPage";
import { loadDemoCase } from "./demoCase";
import { loadEmbeddedCase, purityAppliedSettings, readEmbeddedCase, type CaseSettings, type ReportInfo } from "./embeddedCase";
import { useCase } from "./useCase";
import "./App.css";

// Report files: read the embedded case once, before first render (null for the plain app)
const EMBEDDED = (() => {
  try { return { case: readEmbeddedCase(), error: null }; } catch (e) { return { case: null, error: String(e) }; }
})();

function App() {
  const current = useCase();
  const { caseId, handleFilesLoaded, resetCase } = current;
  const [page, setPage] = useState<"app" | "about" | "labs">(DEMO_ONLY && window.location.hash === "#about" ? "about" : "app");
  const [report, setReport] = useState<ReportInfo | null>(null); // set when this page is a CNViz report file
  const [reportError, setReportError] = useState<string | null>(EMBEDDED.error);
  // Offline viewer: settings from the upload screen ("Purity already applied?")
  const [uploadSettings, setUploadSettings] = useState<CaseSettings | null>(null);

  // Report files open straight to their embedded case
  useEffect(() => {
    if (!EMBEDDED.case) return;
    loadEmbeddedCase(EMBEDDED.case).then(
      ({ loaded, info }) => { setReport(info); handleFilesLoaded(loaded); },
      (e) => setReportError(e instanceof Error ? e.message : String(e)),
    );
  }, [handleFilesLoaded]);

  // cnviz.com opens straight to the demo case
  useEffect(() => {
    if (!DEMO_ONLY) return;
    loadDemoCase().then(handleFilesLoaded, (e) => setReportError(e instanceof Error ? e.message : String(e)));
  }, [handleFilesLoaded]);

  return (
    <div className="app">
      <div className="header">
        <h1>CNViz</h1>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          {DEMO_ONLY && (
            <button className="btn btn-light" onClick={() => setPage("labs")}>
              For labs
            </button>
          )}
          <button className="btn btn-light" onClick={() => setPage("about")}>
            About
          </button>
        </div>
      </div>

      {report && (
        <div className="report-banner">
          Report: <strong>{report.name}</strong> · generated {report.generated} · CNViz {report.version}
        </div>
      )}
      {DEMO_ONLY && page === "app" && (
        <div className="report-banner">
          Demo case (synthetic data). To view your own data, see{" "}
          <button className="link-button" onClick={() => setPage("labs")}>For labs</button>.
        </div>
      )}
      {reportError && <p className="upload-error">Could not open {DEMO_ONLY ? "the demo case" : "this report"}: {reportError}</p>}

      {page === "about" ? (
        <AboutPage onBack={() => setPage("app")} />
      ) : page === "labs" ? (
        <ForLabsPage onBack={() => setPage("app")} />
      ) : !caseId ? (
        DEMO_ONLY || EMBEDDED.case || EMBEDDED.error
          ? (reportError ? null : <p className="case-summary">{DEMO_ONLY ? "Loading demo case…" : "Opening report…"}</p>)
          : <FileUpload onFilesLoaded={(data, purityAppliedPct) => {
              setUploadSettings(purityAppliedPct === undefined ? null : purityAppliedSettings(purityAppliedPct));
              handleFilesLoaded(data);
            }} />
      ) : (
        <CaseView
          current={current}
          info={report ?? uploadSettings}
          allowUploads={!DEMO_ONLY && !report}
          actions={!report && !DEMO_ONLY && <button className="btn" onClick={resetCase}>Load New Case</button>}
        />
      )}
    </div>
  );
}

export default App;
