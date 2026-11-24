import { useCallback, useMemo, useState } from "react";
import { computeControlBand, computeGeneMeans, mergeGenes } from "./compute";
import { getGenes, getReference } from "./data/reference";
import type { Build, ControlBand, Gene, GeneMean, LoadedCase, Probe, Segment, SomaticVariant, VcfVariant } from "./types";

/** One loaded case and what is selected in it. Used by the website / offline viewer / reports (App) and by the library. */
export function useCase() {
  const [caseId, setCaseId] = useState<string | null>(null);
  const [build, setBuild] = useState<Build>("hg38");
  const [segments, setSegments] = useState<Segment[]>([]);
  const [probes, setProbes] = useState<Probe[]>([]);
  const [geneMeans, setGeneMeans] = useState<GeneMean[]>([]);
  const [genes, setGenes] = useState<Gene[]>([]);
  const [loadingSummary, setLoadingSummary] = useState<string | null>(null);
  const [selectedGene, setSelectedGene] = useState<Gene | null>(null);
  const [variants, setVariants] = useState<VcfVariant[]>([]);
  const [somaticVariants, setSomaticVariants] = useState<SomaticVariant[]>([]);
  const [controlBand, setControlBand] = useState<ControlBand[]>([]);
  const [controlCount, setControlCount] = useState(0);

  const reference = useMemo(() => getReference(build), [build]);

  const handleFilesLoaded = useCallback(
    (data: LoadedCase) => {
      setCaseId(data.caseId);
      setBuild(data.build);

      const ucscGenes = getGenes(data.build);
      const means = computeGeneMeans(data.probes, ucscGenes);
      const merged = mergeGenes(ucscGenes, data.probes);

      setProbes(data.probes);
      setSegments(data.segments);
      setGeneMeans(means);
      setGenes(merged);
      setVariants(data.variants);
      setSomaticVariants(data.somaticVariants);
      setSelectedGene(null);
      if (data.controlSamples && data.controlSamples.length > 0) {
        setControlBand(computeControlBand(data.controlSamples));
        setControlCount(data.controlSamples.length);
      } else {
        setControlBand([]);
        setControlCount(0);
      }
      const parts: string[] = [];
      if (data.probes.length > 0)
        parts.push(count(data.probes.length, "probe"));
      if (data.segments.length > 0)
        parts.push(count(data.segments.length, "segment"));
      if (data.variants.length > 0)
        parts.push(count(data.variants.length, "SNP"));
      const nHidden = data.somaticVariants.filter((v) => v.hiddenByDefault).length;
      const nShown = data.somaticVariants.length - nHidden;
      if (data.somaticVariants.length > 0)
        parts.push(count(nShown, "variant") + (nHidden ? ` (${nHidden.toLocaleString()} hidden)` : ""));
      const nSkipped = Object.values(data.skipped ?? {}).reduce((a, b) => a + b, 0);
      setLoadingSummary(`Loaded ${parts.join(", ")}` +
        (nSkipped ? ` (${nSkipped.toLocaleString()} row${nSkipped === 1 ? "" : "s"} skipped: unreadable values)` : ""));
    },
    []
  );

  const handleControlFiles = useCallback((samples: Segment[][]) => {
    setControlBand(computeControlBand(samples));
    setControlCount(samples.length);
  }, []);

  const handleGeneSelect = useCallback((gene: Gene) => {
    setSelectedGene(gene);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedGene(null);
  }, []);

  const resetCase = () => {
    setCaseId(null);
    setSegments([]);
    setProbes([]);
    setGeneMeans([]);
    setGenes([]);
    setLoadingSummary(null);
    setSelectedGene(null);
    setVariants([]);
    setSomaticVariants([]);
    setControlBand([]);
    setControlCount(0);
  };

  return {
    caseId, build, segments, probes, geneMeans, genes, loadingSummary, selectedGene, variants, somaticVariants,
    controlBand, controlCount, reference, handleFilesLoaded, handleControlFiles, handleGeneSelect, handleClearSelection, resetCase,
  };
}

/** "1 probe", "9,103 probes" */
function count(n: number, noun: string): string {
  return `${n.toLocaleString()} ${noun}${n === 1 ? "" : "s"}`;
}
