import type { EmbeddedCase, EmbeddedFile } from "./embeddedCase";
import type { Build } from "./types";

/**
 * Input for the JavaScript library (CNViz.mount). Each file can be CNVkit-style text or an array of JSON rows with the
 * same column names. JSON rows are written out as that same tab-separated text and then read by the normal parsers,
 * so both forms go through identical checks. The options match report/cnviz_report.py.
 */
export type JsonRow = Record<string, string | number | boolean | null | undefined>;
export type TableInput = string | JsonRow[];

export interface CnvizOptions {
  name?: string | null;
  build: Build;
  cnr?: TableInput | null;
  cns?: TableInput | null;
  baf?: TableInput | null; // VCF, MAF (ref/alt counts) or DRAGEN .baf text, or MAF / .baf rows
  variants?: TableInput | null; // MAF
  controls?: TableInput[] | null; // .cns, one per control
  genes?: string | string[] | null;
  purity?: number | null; // percent, default 100
  purityAlreadyApplied?: boolean | number | null; // true, or the percent that was applied
  ploidy?: number | null; // default 2
}

export function rowsToText(rows: JsonRow[], what: string): string {
  const columns = new Set<string>();
  const lower = rows.map((row, i) => {
    if (typeof row !== "object" || row === null || Array.isArray(row)) throw new Error(`${what}: row ${i + 1} is not an object`);
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(row)) {
      if (value !== null && typeof value === "object") throw new Error(`${what}: row ${i + 1}, "${key}" must be text or a number`);
      const column = clean(key).toLowerCase();
      if (column in out) throw new Error(`${what}: row ${i + 1} has the column "${column}" more than once`);
      columns.add(column);
      out[column] = value === null || value === undefined ? "" : clean(String(value));
    }
    return out;
  });
  // The chromosome goes first, so no line can start with "#" and be taken for a comment
  const first = ["chromosome", "chrom"].filter((c) => columns.has(c));
  const header = [...first, ...[...columns].filter((c) => !first.includes(c))];
  return [header, ...lower.map((r) => header.map((c) => r[c] ?? ""))].map((cells) => cells.join("\t")).join("\n") + "\n";
}

const clean = (s: string) => s.replace(/[\t\r\n]+/g, " ").trim();

function tableText(input: TableInput, what: string): string {
  if (Array.isArray(input)) return rowsToText(input, what);
  if (typeof input !== "string") throw new Error(`${what} must be text or an array of rows`);
  if (/^\s*[[{]/.test(input)) throw new Error(`${what} looks like JSON text; parse it first (JSON.parse) and pass the array of rows`);
  return input;
}

/** Which allele-frequency format the text is, from its content (there is no file name to go by). */
function bafExtension(text: string): "vcf" | "maf" | "baf" {
  if (/^\s*(##fileformat=VCF|#CHROM\t)/i.test(text)) return "vcf";
  const header = text.split(/\r?\n/).find((l) => l.trim() !== "" && !l.startsWith("#")) ?? "";
  const columns = header.toLowerCase().split("\t").map((c) => c.trim());
  if (columns.includes("t_alt_count")) return "maf";
  if (columns.includes("baf")) return "baf";
  throw new Error("baf: expected VCF text, or t_ref_count/t_alt_count columns (MAF), or a baf column");
}

/** Check the options and turn them into the same case format report files use. */
export function optionsToCase(o: CnvizOptions, version: string): EmbeddedCase {
  if (o.build !== "hg19" && o.build !== "hg38") throw new Error('build must be "hg19" or "hg38"');
  const has = <T>(x: T | null | undefined): x is T => x !== null && x !== undefined;
  if (!has(o.cnr) && !has(o.cns)) throw new Error("give at least cnr or cns");

  const applied = has(o.purityAlreadyApplied) && o.purityAlreadyApplied !== false;
  const appliedPct = typeof o.purityAlreadyApplied === "number" ? o.purityAlreadyApplied : undefined;
  if (applied && o.purityAlreadyApplied !== true && appliedPct === undefined) throw new Error("purityAlreadyApplied must be true or a number (percent)");
  if (applied && has(o.purity)) throw new Error("use either purity or purityAlreadyApplied, not both");
  if (applied && !has(o.cnr)) throw new Error("purityAlreadyApplied needs the purity-adjusted cnr");
  const percent = (x: number, what: string) => {
    if (typeof x !== "number" || !(x >= 1 && x <= 100)) throw new Error(`${what} must be a number from 1 to 100 (percent)`);
    return Math.round(x);
  };
  const ploidy = o.ploidy ?? 2;
  if (typeof ploidy !== "number" || !Number.isFinite(ploidy) || ploidy <= 0) throw new Error("ploidy must be a number greater than 0");

  const file = (input: TableInput, what: string): EmbeddedFile => ({ name: what, text: tableText(input, what) });
  const files: EmbeddedCase["files"] = {};
  if (has(o.cnr)) files.cnr = file(o.cnr, "cnr");
  if (has(o.cns)) files.cns = file(o.cns, "cns");
  if (has(o.variants)) files.variants = file(o.variants, "variants");
  // No rows means no allele frequencies, not an error
  if (has(o.baf) && o.baf.length > 0) {
    const text = tableText(o.baf, "baf");
    files.baf = { name: `baf.${bafExtension(text)}`, text };
  }
  if (has(o.controls)) {
    if (!Array.isArray(o.controls)) throw new Error("controls must be a list, with one entry per control");
    files.controls = o.controls.map((c, i) => file(c, `control ${i + 1}`));
  }
  if (has(o.genes)) files.genes = { name: "genes", text: Array.isArray(o.genes) ? o.genes.join("\n") : o.genes };

  return {
    format: "cnviz-case/1",
    name: o.name ?? "",
    build: o.build,
    generated: "",
    cnviz_version: version,
    purity_pct: has(o.purity) ? percent(o.purity, "purity") : 100,
    ...(applied ? { purity_already_applied: true } : {}),
    ...(appliedPct !== undefined ? { purity_applied_pct: percent(appliedPct, "purityAlreadyApplied") } : {}),
    chromosomes: Math.max(1, Math.round(ploidy * 23)),
    files,
  };
}
