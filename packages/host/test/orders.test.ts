/**
 * ADR-110: your lineup, set position by position (SET), as the host keeps it: who may set one, that the men you set are
 * the men who play, that nobody hears of it before the week begins, and that a change taken back never happened. The
 * rules of an order are franchise's own tests (`players.orders.test.ts`).
 */
import { describe, expect, it } from "vitest";
import { ATTR_SCALE, type HostReply, type LineupSpot, type PlayerId, type Position, type PositionOrder, type SaveFile, type TeamNote } from "@ff/contracts";
import type { Host } from "../src/index.js";
import { depthChartView, notYours } from "../src/team.js";
import { loadedWith, look, ok, play, saveOf, team, textOf } from "./play.js";

const week1 = textOf(play(1));
const save = JSON.parse(week1) as SaveFile;

const set = (h: Host, position: Position, order: readonly PlayerId[]): HostReply => h.handle({ kind: "SET", choice: { kind: "DEPTH_CHART", position, order: [...order] } });
const lineAt = (h: Host, position: Position): PositionOrder => look(h, "DEPTH_CHART").orders!.find((o) => o.position === position)!;
const inLine = (h: Host, position: Position): PlayerId[] => lineAt(h, position).men.map((m) => m.player);
const spotsAt = (h: Host, spot: Position): LineupSpot[] => look(h, "DEPTH_CHART").lineup.filter((s) => s.spot === spot);
const onTheBoard = (h: Host, spot: Position): (PlayerId | undefined)[] => spotsAt(h, spot).map((s) => s.man?.player);
const fit = (h: Host): Set<PlayerId> => new Set(look(h, "ROSTER").players.filter((p) => p.status === "ACTIVE" && p.injury?.plays !== false).map((p) => p.player));
/** The men of a position who can play, in line. */
const fitInLine = (h: Host, position: Position): PlayerId[] => { const can = fit(h); return inLine(h, position).filter((id) => can.has(id)); };

describe("setting your lineup (ADR-110)", () => {
  it("shows who is in line at every position, everybody else behind them, whose words are said of them, and how good he takes each to be", () => {
    const h = loadedWith(week1);
    const chart = look(h, "DEPTH_CHART");
    const active = look(h, "ROSTER").players.filter((p) => p.status === "ACTIVE").map((p) => p.player).sort();
    const coaches = look(h, "STAFF").coaches;
    expect(chart.orders!.map((o) => o.position)).toEqual(expect.arrayContaining(chart.positions.map((p) => p.position)));
    for (const { position, yours, coach, men, others } of chart.orders!) {
      expect(yours, position).toBe(false);
      expect([...men, ...others].map((m) => m.player).sort(), position).toEqual(active);
      const role = ["K", "P", "LS"].includes(position) ? "STC" : ["QB", "RB", "FB", "WR", "TE", "LT", "LG", "C", "RG", "RT"].includes(position) ? "OC" : "DC";
      expect(coach, position).toEqual({ role, name: coaches.find((c) => c.role === role)!.name });
      // A range on the scale of the ratings, never one number (H17).
      for (const { says } of [...men, ...others]) {
        const { low, high } = says.range!;
        expect([low, high].every(Number.isInteger), position).toBe(true);
        expect(low, position).toBeGreaterThanOrEqual(ATTR_SCALE.min);
        expect(high, position).toBeGreaterThan(low);
        expect(high, position).toBeLessThanOrEqual(ATTR_SCALE.max);
      }
    }
    // Nobody tells you what another team's coaches make of their men.
    expect(look(h, "DEPTH_CHART", { team: save.world.teams.find((t) => t.id !== team)!.id })).not.toHaveProperty("orders");
  });

  it("sends the men you set out for the next game, tells the team once the week begins, and keeps the order after it", () => {
    const h = loadedWith(week1);
    const [first, second] = fitInLine(h, "QB") as [PlayerId, PlayerId];
    const [rightTackle] = fitInLine(h, "RT") as [PlayerId];
    ok(set(h, "QB", [second, first]));
    ok(set(h, "LT", [rightTackle, ...inLine(h, "LT")]));
    expect(onTheBoard(h, "QB")).toEqual([second]);
    expect(onTheBoard(h, "LT")).toEqual([rightTackle]);
    expect(onTheBoard(h, "RT")).not.toContain(rightTackle);
    expect([lineAt(h, "QB").yours, lineAt(h, "LT").yours, lineAt(h, "RT").yours]).toEqual([true, true, false]);
    // The board says which men are yours, and for whom his backup starts.
    expect(look(h, "DEPTH_CHART").lineup.filter((s) => s.yours).map((s) => s.spot)).toEqual(["LT", "QB"]);
    expect(look(h, "DEPTH_CHART").lineup.filter((s) => s.standsInFor !== undefined)).toEqual(spotsAt(h, "RT"));
    expect(spotsAt(h, "RT")[0]!.standsInFor).toMatchObject({ man: { player: rightTackle }, at: "LT" });
    const eleven = look(h, "DEPTH_CHART").lineup.filter((s) => s.unit === "OFFENSE").map((s) => s.man!.player).sort();

    // Until the week begins only you know. It is in the log of the week just played, as what will be told.
    const notes = (of: Host): TeamNote[] => look(of, "TEAM_LOG").weeks.flatMap((w) => w.notes);
    const untold = notes(h).filter((n): n is Extract<TeamNote, { kind: "LINEUP" }> => n.kind === "LINEUP" && n.untold === true);
    expect(untold.map((n) => [n.position, n.up?.player, n.down?.player, n.you])).toContainEqual(["QB", second, first, true]);
    expect(untold.map((n) => [n.position, n.up?.player])).toContainEqual(["LT", rightTackle]);
    expect(saveOf(h).world.development!.events).toEqual(save.world.development!.events);

    // A save in between changes nothing about the week.
    const carriedOn = loadedWith(textOf(h));
    ok(h.handle({ kind: "ADVANCE" }));
    ok(carriedOn.handle({ kind: "ADVANCE" }));
    expect(textOf(carriedOn)).toBe(textOf(h));

    const told = notes(h).filter((n) => n.kind === "LINEUP" && n.you);
    expect(notes(h).some((n) => "untold" in n)).toBe(false);
    for (const { untold: _untold, ...note } of untold) expect(told.filter((n) => JSON.stringify(n) === JSON.stringify(note))).toHaveLength(1);
    expect(look(h, "TEAM_LOG").weeks.find((w) => w.at.phase === "REGULAR_SEASON" && w.at.week === 1)!.notes).toEqual(expect.arrayContaining(untold.map(({ untold: _untold, ...note }) => note)));

    // The plays' own pictures: the eleven most sent out are the board's, and nobody else took a snap at quarterback.
    const sent = new Map<string, number>();
    for (const { start, snap } of look(h, "GAME").plays) {
      if (snap === undefined || start.ball !== team) continue;
      const men = snap.offense.map((m) => m.player);
      expect(men).toContain(second);
      expect(men).not.toContain(first);
      const key = men.sort().join(" ");
      sent.set(key, (sent.get(key) ?? 0) + 1);
    }
    expect([...sent].sort((a, b) => b[1] - a[1])[0]![0]).toBe(eleven.join(" "));

    expect(lineAt(h, "QB").yours).toBe(true);
    expect(inLine(h, "QB").slice(0, 2)).toEqual([second, first]);
    expect(inLine(h, "LT")[0]).toBe(rightTackle);
  }, 60_000);

  it("leaves no trace of a change you take back before the week begins", () => {
    const h = loadedWith(week1);
    const [first, second] = fitInLine(h, "QB") as [PlayerId, PlayerId];
    ok(set(h, "QB", [second, first]));
    ok(set(h, "K", [first]));
    expect(textOf(h)).not.toBe(week1);
    ok(set(h, "K", []));
    ok(set(h, "QB", []));
    expect(textOf(h)).toBe(week1);
  });

  it("is refused in plain words", () => {
    const why = (r: HostReply): string => (r.kind === "ERROR" ? r.message : r.kind);
    const h = loadedWith(week1);
    const [first] = inLine(h, "QB") as [PlayerId];
    const theirs = save.world.teams.find((t) => t.id !== team)!.roster[0]!;
    expect(why(set(h, "QB", [first, theirs]))).toBe("Only the men on your active roster can play.");
    expect(why(h.handle({ kind: "SET", choice: { kind: "DUTY", duty: "ROSTER", holder: "STAFF" } }))).toBe("Handing a job to your staff comes in a later build.");
    expect(textOf(h)).toBe(week1);

    /** What a changed save answers; its windows offer no change either. */
    const refused = (change: (s: SaveFile) => void): string => {
      const s = structuredClone(save);
      change(s);
      const of = loadedWith(s);
      expect(look(of, "DEPTH_CHART").editable).toBe(false);
      expect(look(of, "DEPTH_CHART")).not.toHaveProperty("orders");
      return why(set(of, "QB", [first]));
    };
    expect(refused((s) => { for (const d of s.campaign!.duties) if (d.duty === "ROSTER") d.holder = "STAFF"; })).toBe("Your head coach sets the lineup.");
    expect(refused((s) => { delete s.world.development; for (const p of s.world.players) delete p.condition.injury; }))
      .toBe("This franchise began before men could get hurt, and its lineup stays as it is.");

    // Out of the playoffs, or out of games: not a season that could be loaded, so asked of the save itself.
    const over = structuredClone(save);
    over.world.season!.schedule.games = over.world.season!.schedule.games.filter((g) => g.at.week === 1);
    expect(notYours(over)).toBe("Your season is over. There is no game left to set a lineup for.");
    expect(depthChartView(over)).not.toHaveProperty("orders");
  });
});
