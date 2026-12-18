/**
 * ADR-089 relocated step 5b: the first pass of record is committed (shape L won, the step stopped, no pocket-1.s5b). This reads
 * the committed file and checks it, its twin and the write refusals.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { RESELECT_VIEW_PIN, reselectFromFile } from "../src/pocket/reselectCommand.js";
import { STEP5B_FIRST_PASS_FILE, STEP5B_FIRST_PASS_FINAL, STEP5B_FIRST_PASS_FORMAT, STEP5B_FIRST_PASS_REPORT, closedStep5bWrites } from "../src/pocket/step5b.js";
import { STEP5B_RECORDS_FINAL } from "../src/pocket/step5.js";

const PKG = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = join(PKG, STEP5B_FIRST_PASS_FILE);
const j = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, any>;

describe("the committed first pass of the relocated 5b", () => {
  it("is the pass of record: format, fingerprint, amendments, no faults, L:R=8 winning and the step stopped", () => {
    expect(STEP5B_FIRST_PASS_FORMAT).toBe("adr-089-step5b-first-pass/v1");
    expect(j.format).toBe(STEP5B_FIRST_PASS_FORMAT);
    expect(j.fingerprint).toBe("193fb0727fa53829");
    expect(j.amendments).toBe("fnv1a:36801a39");
    expect(j.faults).toEqual([]);
    expect(j.selection.count).toBe("new");
    expect(j.selection.recorded.winner).toBe("L:R=8");
    expect(j.selection.recorded.stopped).toBe(true);
    const keys = Object.keys(j.bins).sort();
    expect(keys).toHaveLength(30);
    const ids = [...Array.from({ length: 14 }, (_, i) => `N${String(i + 1)}`), "JF"];
    expect(keys).toEqual(ids.flatMap((id) => [`${id}.set1`, `${id}.set2`]).sort());
  });

  it("is agreed with by its twin (R-7's recomputation on the committed file)", () => {
    const lines = reselectFromFile(FILE, join(PKG, FILED_PATH), join(PKG, AMENDMENTS_PATH), RESELECT_VIEW_PIN, FILE);
    expect(lines[0]).toMatch(/agrees with the record/);
    expect(lines.join("\n")).toContain("winner L:R=8");
  });

  it("is final, the step's own records are not, and both files are refused as write targets", () => {
    expect(STEP5B_FIRST_PASS_FINAL).toBe(true);
    expect(STEP5B_RECORDS_FINAL).toBe(false);
    const refused = closedStep5bWrites({ report: join(PKG, STEP5B_FIRST_PASS_REPORT), out: join(PKG, STEP5B_FIRST_PASS_FILE) }, PKG);
    expect(refused).toHaveLength(2);
    expect(closedStep5bWrites({ report: STEP5B_FIRST_PASS_REPORT, out: STEP5B_FIRST_PASS_FILE }, PKG)).toHaveLength(2);
    expect(closedStep5bWrites({ report: "/tmp/elsewhere.md", out: "/tmp/elsewhere.json" }, PKG)).toEqual([]);
  });
});
