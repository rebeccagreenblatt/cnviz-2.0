import { useEffect, useState } from "react";
import { loadEmbeddedCase, type EmbeddedCase, type ReportInfo } from "../embeddedCase";
import { useCase } from "../useCase";
import CaseView from "./CaseView";

/** One case shown by the library (see library.tsx), without the website parts. */
export default function EmbeddedCaseView({ embedded }: { embedded: EmbeddedCase }) {
  const current = useCase();
  const { handleFilesLoaded, caseId } = current;
  const [info, setInfo] = useState<ReportInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false; // the host may unmount while the data is still being read
    loadEmbeddedCase(embedded).then(
      (r) => { if (!cancelled) { setInfo(r.info); handleFilesLoaded(r.loaded); } },
      (e) => { if (!cancelled) setError(e instanceof Error ? e.message : String(e)); },
    );
    return () => { cancelled = true; };
  }, [embedded, handleFilesLoaded]);

  if (error) return <p className="upload-error">CNViz could not show this case: {error}</p>;
  if (caseId === null) return <p className="case-summary">Loading…</p>;
  return (
    <>
      <CaseView current={current} info={info} allowUploads={false} />
      <p className="case-summary">
        CNViz {embedded.cnviz_version} · <a href="https://cnviz.com/#about" target="_blank" rel="noopener noreferrer">About CNViz</a>
      </p>
    </>
  );
}
