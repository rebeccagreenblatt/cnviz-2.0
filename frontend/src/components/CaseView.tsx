import type { ReactNode } from "react";
import type { ReportInfo } from "../embeddedCase";
import type { useCase } from "../useCase";
import GeneSearch from "./GeneSearch";
import GenomeView from "./GenomeView";

interface CaseViewProps {
  current: ReturnType<typeof useCase>;
  info: ReportInfo | null; // purity, ploidy and gene list that came with the case (reports, library)
  allowUploads: boolean;
  actions?: ReactNode; // extra buttons in the case bar
}

/** The case bar, plots and tables for one case. */
export default function CaseView({ current, info, allowUploads, actions }: CaseViewProps) {
  const {
    caseId, build, segments, probes, geneMeans, genes, loadingSummary, selectedGene, variants, somaticVariants,
    controlBand, controlCount, reference, handleControlFiles, handleGeneSelect, handleClearSelection,
  } = current;
  return (
    <div>
      <div className="case-bar">
        {caseId && <span className="case-id">Case: {caseId}</span>}
        <span className="build-badge">{build}</span>
        {loadingSummary && (
          <span className="case-summary">
            {loadingSummary}
          </span>
        )}
        <div className="case-actions">
          <GeneSearch genes={genes} selectedGene={selectedGene} onSelect={handleGeneSelect} />
          {actions}
        </div>
      </div>

      {(segments.length > 0 || probes.length > 0) && (
        <GenomeView
          segments={segments}
          probes={probes}
          geneMeans={geneMeans}
          genes={genes}
          reference={reference}
          variants={variants}
          somaticVariants={somaticVariants}
          selectedGene={selectedGene}
          onGeneSelect={handleGeneSelect}
          onClearSelection={handleClearSelection}
          controlBand={controlBand}
          controlSampleCount={controlCount}
          onControlFiles={handleControlFiles}
          initialChromCount={info?.chromosomes}
          initialPurityPct={info?.purityPct}
          purityNote={info?.purityNote}
          controlPurityPct={info?.controlPurityPct}
          initialGenesText={info?.genesText}
          allowUploads={allowUploads}
        />
      )}
    </div>
  );
}
