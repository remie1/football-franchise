/**
 * ADR-098 §6.3, step S4: the game host's hook on a game's callers (`RunGameInput.wrapCallers`,
 * `RealSeasonInput.wrapCaller`). Absent, every game is today's (the golden digests hold that); here:
 * a hook that hands the callers back unchanged changes nothing, a replay plays the same game again,
 * and a game whose calls were changed by the hook replays the same when the replay is changed alike.
 */
import { describe, expect, it } from "vitest";
import type { FourthDownChoice, FourthDownRequest, PlayCaller } from "@ff/engine";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../src/caller/frozenTendencies.js";
import { runOneGame, type GameCallers, type RunGameInput } from "../src/harness/runGame.js";
import { buildFixture, buildFixtures } from "../src/harness/schedule.js";
import { buildFlatLeague } from "../src/league/flat.js";
import { indexLeague } from "../src/league/snapshot.js";
import { runRealSeason } from "../src/season/realSeason.js";

function game(): RunGameInput {
  const index = indexLeague(buildFlatLeague({ teams: 4 }));
  const fixture = buildFixtures(index, { kind: "SYNTHETIC_ROUND_ROBIN", rounds: 1, season: 2024 })[0]!;
  return { built: buildFixture(index, fixture), seed: "adr-098:s4", tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN };
}

/**
 * The home side goes for it on every fourth down: a stand-in for a person's answers. (Not a changed
 * play call: the frozen pair's defense re-derives the offense's call and refuses one it did not make,
 * which step S4's human caller has to answer; this hook only hands the callers over.)
 */
function stubborn(c: PlayCaller): PlayCaller {
  const wrapped = Object.create(c) as PlayCaller & { decideFourthDown: (r: FourthDownRequest) => FourthDownChoice };
  wrapped.decideFourthDown = (r) => { c.decideFourthDown(r); return "GO_FOR_IT" as FourthDownChoice; };
  return wrapped;
}

const json = (x: unknown): string => JSON.stringify(x);

describe("ADR-098 §6.3: the host's hook on a game's callers", () => {
  it("a hook that hands the callers back plays today's game", () => {
    const plain = runOneGame(game()).observation.events;
    const wrapped = runOneGame({ ...game(), wrapCallers: (callers) => callers }).observation.events;
    expect(json(wrapped)).toBe(json(plain));
  }, 60_000);

  it("a replay plays the same game again, and moves nothing in the game being played", () => {
    let replayed: unknown;
    const out = runOneGame({ ...game(), wrapCallers: (callers, replay) => { replayed = replay((fresh) => fresh); return callers; } }).observation.events;
    expect(json(replayed)).toBe(json(out));
    expect(json(out)).toBe(json(runOneGame(game()).observation.events));
  }, 60_000);

  it("calls changed by the hook change the game, and a replay changed alike plays it again", () => {
    const plain = runOneGame(game()).observation.events;
    let replay!: Parameters<NonNullable<RunGameInput["wrapCallers"]>>[1];
    const changed = runOneGame({
      ...game(),
      wrapCallers: (callers: GameCallers, r) => { replay = r; return { home: stubborn(callers.home), away: callers.away }; },
    }).observation.events;
    expect(json(changed)).not.toBe(json(plain));
    expect(json(replay((fresh) => ({ home: stubborn(fresh.home), away: fresh.away })))).toBe(json(changed));
  }, 60_000);

  it("the season hands the hook every game it plays, and a hook that hands the callers back changes no result", () => {
    const stop = { season: 2027, phase: "REGULAR_SEASON" as const, week: 1, day: 7 };
    const seen: string[] = [];
    const plain = runRealSeason({ seed: "adr-098:s4", rosters: "flat", stopAfter: stop }).run;
    const hooked = runRealSeason({ seed: "adr-098:s4", rosters: "flat", stopAfter: stop, wrapCaller: (callers, g) => { seen.push(String(g.gameId)); return callers; } }).run;
    expect(seen.length).toBeGreaterThan(0);
    expect(json(hooked.state)).toBe(json(plain.state));
  }, 120_000);
});
