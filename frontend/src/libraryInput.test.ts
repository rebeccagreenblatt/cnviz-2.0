import { describe, expect, it } from "vitest";
import { loadEmbeddedCase } from "./embeddedCase";
import { optionsToCase, type CnvizOptions, type JsonRow } from "./libraryInput";

const demoFiles = import.meta.glob<string>("../public/demo/*", { query: "?raw", import: "default", eager: true });
const demo = (name: string) => demoFiles[`../public/demo/${name}`];
/** What an API would send: one object per row, numbers as numbers. */
const toJson = (text: string): JsonRow[] => {
  const [header, ...lines] = text.trim().split(/\r?\n/).map((l) => l.split("\t"));
  const rows = lines.map((cells) => Object.fromEntries(header.map((h, i) => {
    const v = cells[i] ?? "";
    return [h, v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : v];
  })));
  return JSON.parse(JSON.stringify(rows)) as JsonRow[];
};
const load = async (o: CnvizOptions) => loadEmbeddedCase(optionsToCase(o, "2.1.0"));

const CNR: JsonRow[] = [{ chromosome: "7", start: 100, end: 200, gene: "EGFR", log2: 1.5, depth: 300, weight: 0.9 }];
const base: CnvizOptions = { build: "hg38", cnr: CNR };

describe("library input: CNVkit text and JSON rows", () => {
  it("gives the same case from text and from JSON, for every file of the demo case", async () => {
    const t = { cnr: demo("demo_gbm.cnr"), cns: demo("demo_gbm.cns"), baf: demo("demo_gbm_baf.maf"), variants: demo("demo_gbm_variants.maf") };
    const controls = [1, 2, 3].map((i) => demo(`demo_control_${i}.cns`));
    const common = { name: "S1", build: "hg38" as const, purity: 60, ploidy: 3 };
    const text = await load({ ...common, ...t, controls, genes: "EGFR\nMET" });
    const json = await load({
      ...common, cnr: toJson(t.cnr), cns: toJson(t.cns), baf: toJson(t.baf), variants: toJson(t.variants),
      controls: controls.map(toJson), genes: ["EGFR", "MET"],
    });
    expect(json).toEqual(text);
    expect(text.loaded.probes.length).toBe(9103);
    expect(text.loaded.variants.length).toBe(9828);
    expect(text.loaded.somaticVariants.length).toBe(2);
    expect(text.loaded.controlSamples?.length).toBe(3);
    expect(text.info).toMatchObject({ name: "S1", purityPct: 60, chromosomes: 69 });
  });

  it("ignores column order and capitals, and reads columns that only some rows have", async () => {
    const { loaded } = await load({ build: "hg38", cnr: [
      { Log2: 0.5, END: 200, Start: 100, Chromosome: "chr7" },
      { chromosome: "chr7", start: 300, end: 400, log2: "0.7", gene: "EGFR", depth: 0 },
    ] });
    expect(loaded.probes).toEqual([
      { chromosome: "chr7", start: 100, end: 200, gene: "", log2: 0.5, depth: null, weight: 1 },
      { chromosome: "chr7", start: 300, end: 400, gene: "EGFR", log2: 0.7, depth: 0, weight: 1 },
    ]);
  });

  it("treats null and NaN as missing, never as 0, and counts skipped rows", async () => {
    const { loaded } = await load({ build: "hg38", cnr: [...CNR, { ...CNR[0], log2: null }, { ...CNR[0], log2: NaN }] });
    expect(loaded.probes.length).toBe(1);
    expect(loaded.skipped).toEqual({ cnr: 2 });
  });

  it("keeps tabs, line breaks and # in values from breaking the rows", async () => {
    const { loaded } = await load({ ...base, variants: [
      { id: "#1", Hugo_Symbol: "TP53", Chromosome: "17", Start_Position: 7674220, HGVSc: "c.\t524G>A\n", CLIN_SIG: "# Pathogenic" },
    ] });
    expect(loaded.somaticVariants).toHaveLength(1);
    expect(loaded.somaticVariants[0]).toMatchObject({ gene: "TP53", hgvsc: "c. 524G>A", significance: "# Pathogenic" });
  });

  it("accepts the same alternative variant column names as text", async () => {
    const { loaded } = await load({ ...base, variants: [{ id: "#1", gene: "TP53", chrom: "17", start: 7674220 }] });
    expect(loaded.somaticVariants[0]).toMatchObject({ gene: "TP53", chromosome: "chr17", position: 7674220 });
  });

  it("recognizes the allele-frequency format from its content", async () => {
    const vcf = "##fileformat=VCFv4.2\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tT\nchr7\t100\t.\tA\tG\t.\tPASS\t.\tAF\t0.4\n";
    expect((await load({ ...base, baf: vcf })).loaded.variants[0].baf).toBe(0.4);
    expect((await load({ ...base, baf: "chromosome\tstart\tend\tbaf\nchr7\t100\t101\t0.3\n" })).loaded.variants[0].baf).toBe(0.3);
    expect((await load({ ...base, baf: [{ chromosome: "7", start: 100, end: 101, baf: 0.2 }] })).loaded.variants[0].baf).toBe(0.2);
    expect((await load({ ...base, baf: [{ Chromosome: "7", Start_Position: 1, t_ref_count: 75, t_alt_count: 25 }] })).loaded.variants[0].baf).toBe(0.25);
    expect(() => optionsToCase({ ...base, baf: [{ chromosome: "7", start: 1 }] }, "2.1.0")).toThrow(/baf: expected/);
  });

  it("accepts null and empty optional inputs", async () => {
    const { loaded } = await load({ ...base, cns: null, baf: [], variants: [], controls: [], genes: null, purity: null });
    expect(loaded).toMatchObject({ segments: [], variants: [], somaticVariants: [] });
  });
});

describe("library input: errors", () => {
  const fails = (o: unknown, message: RegExp) => expect(() => optionsToCase(o as CnvizOptions, "2.1.0")).toThrow(message);

  it("explains input in the wrong form", async () => {
    fails({ ...base, build: "hg37" }, /build must be/);
    fails({ build: "hg38" }, /cnr or cns/);
    fails({ ...base, cnr: JSON.stringify(CNR) }, /looks like JSON text/);
    fails({ ...base, cnr: { rows: CNR } }, /must be text or an array/);
    fails({ ...base, cnr: [[1, 2]] }, /not an object/);
    fails({ ...base, cnr: [{ ...CNR[0], gene: ["EGFR"] }] }, /"gene" must be text or a number/);
    fails({ ...base, cnr: [{ ...CNR[0], Log2: 2 }] }, /more than once/);
    fails({ ...base, controls: demo("demo_control_1.cns") }, /controls must be a list/);
    await expect(load({ ...base, cnr: [{ chromosome: "7", start: 1, end: 2 }] })).rejects.toThrow(/cnr is missing required columns: log2/);
    await expect(load({ ...base, cnr: [{ start: 1, end: 2, log2: 0 }] })).rejects.toThrow(/cnr is missing required columns: chromosome/);
    await expect(load({ ...base, cnr: [] })).rejects.toThrow(/no data rows/);
  });

  it("checks purity and ploidy like the report script", () => {
    fails({ ...base, purity: 0.6 }, /1 to 100/);
    fails({ ...base, purity: "60" }, /1 to 100/);
    fails({ ...base, ploidy: 0 }, /ploidy/);
    fails({ ...base, purity: 60, purityAlreadyApplied: 60 }, /not both/);
    fails({ ...base, purityAlreadyApplied: 0 }, /1 to 100/);
    fails({ ...base, purityAlreadyApplied: "60" }, /true or a number/);
    fails({ build: "hg38", cns: CNR, purityAlreadyApplied: true }, /purity-adjusted cnr/);
  });

  it("passes the purity lock through", async () => {
    expect((await load({ ...base, purityAlreadyApplied: 60 })).info).toMatchObject({ purityPct: 100, controlPurityPct: 60, purityNote: "Tumor purity: 60% (already applied to the data)" });
    expect((await load({ ...base, purityAlreadyApplied: true })).info.purityNote).toBe("Tumor purity: already applied to the data");
    expect((await load({ ...base, purityAlreadyApplied: false })).info.purityNote).toBeNull();
  });
});
