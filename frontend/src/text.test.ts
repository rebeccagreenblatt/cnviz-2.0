import { describe, expect, it } from "vitest";
import { escapeHtml, hoverLines } from "./plotlyText";
import { loadEmbeddedCase, purityAppliedSettings, readAppliedPurity } from "./embeddedCase";

describe("hover text from input files", () => {
  it("escapes markup so it shows as literal text, and the popup restores it", () => {
    const gene = '<b style="color:red">FAKE</b> & co';
    const hover = `${escapeHtml(gene)}<br>chr1:100`;
    expect(hover).not.toContain("<b ");
    expect(hoverLines(hover)).toEqual([gene, "chr1:100"]);
  });
});

describe("upload screen: purity already applied", () => {
  it("reads the box: blank, a percent, or invalid", () => {
    expect(readAppliedPurity("")).toBeNull();
    expect(readAppliedPurity(" 60 ")).toBe(60);
    expect(readAppliedPurity("59.6")).toBe(60);
    for (const bad of ["0", "101", "0.6", "60%", "abc"]) expect(readAppliedPurity(bad)).toBeNaN();
  });

  it("gives the same settings as a report made with --purity-already-applied", () => {
    expect(purityAppliedSettings(60)).toEqual({ purityPct: 100, purityNote: "Tumor purity: 60% (already applied to the data)", controlPurityPct: 60 });
  });
});

describe("report files (embedded case)", () => {
  it("loads embedded files through the normal parsers, with the pipeline's purity, ploidy and genes", async () => {
    const cns = "chromosome\tstart\tend\tgene\tlog2\tdepth\tprobes\tweight\n7\t0\t1000\t-\t1.2\t300\t5\t4\n";
    const { loaded, info } = await loadEmbeddedCase({
      format: "cnviz-case/1", name: "S1", build: "hg38", generated: "2026-11-02", cnviz_version: "2.0.0",
      purity_pct: 60, chromosomes: 69, files: { cns: { name: "S1.cns", text: cns }, genes: { name: "g.csv", text: "Gene\nEGFR\n" } },
    });
    expect(loaded.segments[0].chromosome).toBe("chr7");
    expect(info).toMatchObject({ name: "S1", purityPct: 60, chromosomes: 69, genesText: "Gene\nEGFR\n" });
    expect(info.purityNote).toBeNull(); // adjustable purity box, as before
    expect(info.controlPurityPct).toBeUndefined(); // the control band follows the purity box
  });

  it("shows read-only purity text and draws the data as is when purity was already applied", async () => {
    const base = { format: "cnviz-case/1" as const, name: "S1", build: "hg38" as const, generated: "2026-11-24", cnviz_version: "2.1.0", chromosomes: 46, files: {} };
    const withPct = await loadEmbeddedCase({ ...base, purity_pct: 60, purity_already_applied: true, purity_applied_pct: 60 });
    expect(withPct.info.purityPct).toBe(100); // never corrected a second time
    expect(withPct.info.controlPurityPct).toBe(60); // the control band is adjusted for the purity that was applied
    expect(withPct.info.purityNote).toBe("Tumor purity: 60% (already applied to the data)");
    const noPct = await loadEmbeddedCase({ ...base, purity_pct: 100, purity_already_applied: true });
    expect(noPct.info.controlPurityPct).toBe(100); // purity not given: control band not adjusted
    expect(noPct.info.purityNote).toBe("Tumor purity: already applied to the data");
  });
});
