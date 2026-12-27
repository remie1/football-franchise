/**
 * ADR-098 X1 (Charter Amendment 15): the host imports from other domains only the names ADR-098 §5
 * lists, and from calibration only through `@ff/calibration/host`. Any other name is a new
 * exception, which needs its own ADR: `nextLineup` came with ADR-109 (Charter Amendment 17), the lineup's two functions
 * with ADR-110 (Charter Amendment 18), and `newsCards` with ADR-111's amendment 1 (Charter Amendment 19).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const PERMITTED: Record<string, ReadonlySet<string>> = {
  "@ff/calibration/host": new Set([
    "runRealSeason", "RealSeasonInput", "seasonToPlay", "officiatingFor", "readStandInFile", "CALLER_VERSIONS",
    "DEFAULT_CALLER_VERSION", "CallerVersion", "readAgingFlag", "seasonAging", "seasonPlayers", "AgingFlags",
    "savePlayedWith", "seasonRules", "LEGACY_RULES", "rulesTunables", "nextLineup", "newsCards",
  ]),
  "@ff/franchise": new Set(["buildLeague", "buildStaff", "makeSave", "readSave", "setLineupOrder", "lineupOrders"]),
  "@ff/narrative": new Set(["createNewsDesk", "formatEdition"]),
  "@ff/engine": new Set(["PlayCaller", "OffensiveCallRequest", "DefensiveCallRequest", "FourthDownRequest", "CoinTossRequest"]),
};

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []);
}

describe("host's import surface (ADR-098 X1)", () => {
  it("imports only @ff/contracts and the ratified names, never another package's internals", () => {
    const root = join(__dirname, "..");
    const used: Record<string, Set<string>> = {};
    for (const f of [...files(join(root, "src")), ...files(join(root, "test"))]) {
      const src = readFileSync(f, "utf8");
      for (const m of src.matchAll(/from\s+"(@ff\/[^"]+)"/g)) {
        const spec = m[1]!;
        expect(spec === "@ff/contracts" || spec in PERMITTED, `${f} imports ${spec}`).toBe(true);
      }
      for (const m of src.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+"(@ff\/[^"]+)"/g)) {
        if (m[2] === "@ff/contracts") continue;
        for (const name of m[1]!.split(",").map((s) => s.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0]!).filter(Boolean)) {
          (used[m[2]!] ??= new Set()).add(name);
        }
      }
      expect(src, `${f} reaches into a package's src`).not.toMatch(/packages\/[a-z]+\/src/);
    }
    for (const [spec, names] of Object.entries(used)) {
      expect([...names].filter((n) => !PERMITTED[spec]!.has(n)), spec).toEqual([]);
    }
    expect(Object.keys(used).length).toBeGreaterThan(0);
  });

  it("the screens import nothing from the host or the domains: only contracts", () => {
    const app = join(__dirname, "..", "..", "..", "apps", "game", "src");
    for (const f of files(app)) {
      for (const m of readFileSync(f, "utf8").matchAll(/from\s+"(@ff\/[^"]+)"/g)) expect(m[1], f).toBe("@ff/contracts");
    }
  });
});
