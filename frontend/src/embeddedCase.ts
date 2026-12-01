import { parseBafFile, parseCnr, parseCns, parseSomaticMaf } from "./parsers";
import type { Build, LoadedCase, Probe, Segment, SkippedRows, SomaticVariant, VcfVariant } from "./types";

/**
 * CNViz report files: report/cnviz_report.py copies the offline build and embeds one case as a
 * <script type="application/json" id="cnviz-case"> data block (never executed, so the page's
 * hash-locked Content-Security-Policy still allows only the reviewed app code to run).
 * The embedded files go through the same parsers as uploaded files.
 */
export interface EmbeddedFile { name: string; text: string }
export interface EmbeddedCase {
  format: "cnviz-case/1";
  name: string;
  build: Build;
  generated: string; // date the report was written
  cnviz_version: string; // version of the template the report was built from
  purity_pct: number;
  purity_already_applied?: boolean; // --purity-already-applied: log2 values are already corrected; purity can't be changed
  purity_applied_pct?: number; // the purity that was applied, if given (shown for information only)
  chromosomes: number; // ploidy × 23, as the Chromosomes control uses
  files: { cnr?: EmbeddedFile; cns?: EmbeddedFile; baf?: EmbeddedFile; variants?: EmbeddedFile; controls?: EmbeddedFile[]; genes?: EmbeddedFile };
}

/** Purity, ploidy and gene list that come with a case (reports, library, or the upload screen). */
export type CaseSettings = Partial<Pick<ReportInfo, "chromosomes" | "purityPct" | "purityNote" | "controlPurityPct" | "genesText">>;

/** Settings for data already corrected for purity: drawn as is, read-only purity text, control band at that purity. */
export function purityAppliedSettings(pct: number | undefined): Required<Pick<CaseSettings, "purityPct" | "purityNote">> & Pick<CaseSettings, "controlPurityPct"> {
  return { purityPct: 100, purityNote: purityAppliedNote(true, pct), controlPurityPct: pct ?? 100 };
}

/** The upload screen's "Purity already applied?" box: a whole percent from 1 to 100, null when blank, NaN when invalid. */
export function readAppliedPurity(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  return n >= 1 && n <= 100 ? Math.round(n) : NaN;
}

export interface ReportInfo { name: string; generated: string; version: string; purityPct: number; purityNote: string | null; controlPurityPct?: number; chromosomes: number; genesText: string }

/** Text shown in place of the purity box when the log2 values are already purity-corrected; null otherwise. */
export function purityAppliedNote(applied: boolean | undefined, pct: number | undefined): string | null {
  if (!applied) return null;
  return pct === undefined ? "Tumor purity: already applied to the data" : `Tumor purity: ${pct}% (already applied to the data)`;
}

/** The embedded case, if this page is a report; null for the plain app. */
export function readEmbeddedCase(): EmbeddedCase | null {
  const el = document.getElementById("cnviz-case");
  if (!el?.textContent) return null;
  const data = JSON.parse(el.textContent) as EmbeddedCase;
  if (data.format !== "cnviz-case/1") throw new Error(`Unsupported report format: ${String(data.format)}`);
  return data;
}

export async function loadEmbeddedCase(c: EmbeddedCase): Promise<{ loaded: LoadedCase; info: ReportInfo }> {
  const toFile = (f: EmbeddedFile) => new File([f.text], f.name);
  const { cnr, cns, baf, variants, controls = [] } = c.files;
  const skipped: SkippedRows = {};
  const [probes, segments, vcfVariants, somaticVariants, ...controlSamples] = await Promise.all([
    cnr ? parseCnr(toFile(cnr), skipped) : Promise.resolve([] as Probe[]),
    cns ? parseCns(toFile(cns), skipped) : Promise.resolve([] as Segment[]),
    baf ? parseBafFile(toFile(baf)) : Promise.resolve([] as VcfVariant[]),
    variants ? parseSomaticMaf(toFile(variants)) : Promise.resolve([] as SomaticVariant[]),
    ...controls.map((f) => parseCns(toFile(f))),
  ]);
  return {
    loaded: { caseId: c.name, build: c.build, probes, segments, variants: vcfVariants, somaticVariants, controlSamples, skipped },
    info: {
      name: c.name, generated: c.generated, version: c.cnviz_version,
      // Already-corrected data is drawn as is; the controls are not pre-corrected, so their band is adjusted for the
      // purity that was applied to the case (if given; otherwise not at all)
      ...(c.purity_already_applied
        ? purityAppliedSettings(c.purity_applied_pct)
        : { purityPct: c.purity_pct, purityNote: null, controlPurityPct: undefined }),
      chromosomes: c.chromosomes, genesText: c.files.genes?.text ?? "",
    },
  };
}
