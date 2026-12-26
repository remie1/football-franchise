/**
 * ADR-109: one team's men and coaches as the screens get them: the numbers on the shirts (D6), the injury report (H10),
 * the coaches (H11), the lineup of the next game, the season's log and the next opponent's film (H12). What a season
 * brings only now and then is made up in the first day's save; the rest comes from two weeks played.
 */
import { describe, expect, it } from "vitest";
import type {
  AttrId, CalendarStamp, FranchiseEvent, HostCommand, Injury, InjuryNote, PlayerId, SaveFile, TeamId, TeamNote,
} from "@ff/contracts";
import { nextLineup } from "@ff/calibration/host";
import { rosterView, staffView, teamLogView } from "../src/team.js";
import { expectNoRatings, loadedWith, look, ok, play, saveOf, team } from "./play.js";

const host = play(0);
const first = saveOf(host);
for (let i = 0; i < 2; i++) ok(host.handle({ kind: "ADVANCE" }));
const save = saveOf(host);

const TEAMS = save.world.teams.map((t) => t.id);
const squad = (s: SaveFile, id: TeamId): PlayerId[] => {
  const t = s.world.teams.find((x) => x.id === id)!;
  return [...t.roster, ...(t.reserve ?? []), ...(t.practiceSquad ?? [])];
};
const numbers = (s: SaveFile): Map<PlayerId, number> =>
  new Map(s.world.players.flatMap(({ bio }) => (bio.number === undefined ? [] : [[bio.id, bio.number] as const])));

describe("the numbers on the shirts (ADR-109 D6)", () => {
  it("are every man's own on his team, and his for good", () => {
    const [then, now] = [numbers(first), numbers(save)];
    for (const id of TEAMS) {
      const worn = squad(save, id).map((p) => now.get(p));
      expect(worn, String(id)).not.toContain(undefined);
      expect(new Set(worn).size, String(id)).toBe(worn.length);
    }
    expect([...then].filter(([id, n]) => now.get(id) !== n)).toEqual([]);
  });

  it("are handed out to an older franchise when it is loaded; it goes on without injuries, and its log says so (D4)", () => {
    const older = structuredClone(first);
    delete older.world.development;
    for (const p of older.world.players) {
      delete p.bio.number;
      delete p.condition.injury;
    }
    const loaded = loadedWith(older);
    expect(numbers(saveOf(loaded))).toEqual(numbers(first));
    expect(look(loaded, "TEAM_LOG")).toEqual({ team: look(loaded, "ROSTER").team, injuries: false, weeks: [{ at: first.calendar, notes: [] }] });
    expect(teamLogView(first).injuries).toBe(true);
  });
});

describe("a man's size (H10)", () => {
  it("is in whole inches and pounds, though he grows by fractions", () => {
    const at = structuredClone(first);
    const { bio } = at.world.players.find((p) => p.bio.id === squad(at, team)[0])!;
    bio.weightLb = 192.247;
    expect(rosterView(at).players.find((p) => p.player === bio.id)!.weightLb).toBe(192);
    for (const { name, heightIn, weightLb } of look(host, "ROSTER").players) expect([heightIn, weightLb].every(Number.isInteger), name).toBe(true);
  });
});

describe("the injury report (H10)", () => {
  const at = structuredClone(first);
  const man = at.world.players.find((p) => p.bio.id === squad(at, team)[0])!;
  const { season } = first.calendar;
  const since: CalendarStamp = { season, phase: "REGULAR_SEASON", week: 9, day: 7 };
  const listed = () => rosterView(at).players.find((p) => p.player === man.bio.id)!;
  const note = (day: Omit<CalendarStamp, "season">, hurt: Partial<Injury>): InjuryNote | undefined => {
    at.calendar = { season, ...day };
    man.condition.injury = { kind: "hamstring", setting: "GAME", band: "LONG", since, weeksRemaining: 0, playable: false, ...hurt };
    return listed().injury;
  };
  const evening = (week: number) => ({ phase: "REGULAR_SEASON" as const, week, day: 7 });

  it("says what a man has, since when and from where, how long he is out and the week he is due back", () => {
    expect(note(evening(10), { weeksRemaining: 1 })).toEqual({
      what: "hamstring", since, where: "GAME", plays: false, weeks: 1, back: { kind: "REGULAR", week: 12 },
    });
    expect(note(evening(10), { weeksRemaining: 0, playable: true, band: "DAY_TO_DAY" })).toEqual({ what: "hamstring", since, where: "GAME", plays: true, weeks: 0 });
    expect(note(evening(10), { kind: "acl", weeksRemaining: 40 })).toEqual({ what: "torn ACL", since, where: "GAME", plays: false, weeks: 40 });
    delete man.condition.injury;
    expect(listed()).not.toHaveProperty("injury");
  });

  it("counts the weeks with games: into the playoffs, past the one without, to the end of the season", () => {
    const back = (day: Omit<CalendarStamp, "season">, weeksRemaining: number) => note(day, { weeksRemaining })!.back;
    expect(back({ phase: "PRESEASON", week: 1, day: 1 }, 2)).toEqual({ kind: "REGULAR", week: 3 });
    expect(back(evening(10), 7)).toEqual({ kind: "REGULAR", week: 18 });
    expect(back(evening(10), 8)).toEqual({ kind: "WILD_CARD", week: 1 });
    expect(back(evening(10), 11)).toEqual({ kind: "CHAMPIONSHIP", week: 5 });
    expect(back(evening(10), 12)).toEqual({ kind: "CHAMPIONSHIP", week: 5 });
    expect(back(evening(10), 13)).toBeUndefined();
    // The morning the field is set, and the evening of its first round.
    expect(back({ phase: "PLAYOFFS", week: 1, day: 1 }, 1)).toEqual({ kind: "DIVISIONAL", week: 2 });
    expect(back({ phase: "PLAYOFFS", week: 1, day: 7 }, 1)).toEqual({ kind: "CONFERENCE_FINAL", week: 3 });
  });

  it("has nobody due back for a playoff game his team will not play", () => {
    const { bracket: _none, ...season } = at.world.season!;
    const back = (seeds: TeamId[]) => {
      at.world.season = { ...season, bracket: { season: at.calendar.season, seeds: [{ conference: at.world.league.conferences[0]!.id, teams: seeds }], games: [] } };
      return note({ phase: "PLAYOFFS", week: 1, day: 1 }, { weeksRemaining: 1 })!.back;
    };
    expect(back([team])).toEqual({ kind: "DIVISIONAL", week: 2 });
    expect(back([])).toBeUndefined();
    at.world.season = season;
  });

  it("has every hurt man of every team, and a word for whatever he has", () => {
    const hurt = new Map(save.world.players.flatMap((p) => (p.condition.injury ? [[p.bio.id, p.condition.injury] as const] : [])));
    let listed = 0;
    for (const id of TEAMS) {
      for (const p of look(host, "ROSTER", { team: id }).players) {
        expect(p.injury?.plays, p.name).toBe(hurt.get(p.player)?.playable);
        if (p.injury === undefined) continue;
        listed++;
        expect(p.injury.what).toMatch(/^(torn )?[A-Za-z]+( accident)?$/);
        expect(p.injury.weeks > 0).toBe(!p.injury.plays);
      }
    }
    expect(listed).toBeGreaterThan(50);
  });
});

describe("the lineup of the next game (H12)", () => {
  it("has a man for every spot who is fit to play, as the roster names him, or says there is none", () => {
    const people = save.world.players;
    for (const id of TEAMS) {
      const { lineup } = look(host, "DEPTH_CHART", { team: id });
      const roster = new Map(look(host, "ROSTER", { team: id }).players.map((p) => [p.player, p]));
      const units = ["OFFENSE", "DEFENSE", "SPECIAL_TEAMS"].map((unit) => lineup.filter((s) => s.unit === unit));
      expect(units.map((u) => u.length), String(id)).toEqual([11, 11, 3]);
      for (const unit of units) {
        const men = unit.flatMap((s) => s.man ?? []);
        expect(new Set(men.map((m) => m.player)).size).toBe(men.length);
        for (const { player, name, number, position } of men) {
          const p = roster.get(player)!;
          expect({ name, number, position }).toEqual({ name: p.name, number: p.number, position: p.position });
          expect(p.injury?.plays ?? true, name).toBe(true);
        }
      }
      // The season's own answer (D7).
      expect(lineup.map((s) => [s.spot, s.man?.player, s.fillsIn])).toEqual(
        nextLineup(save.world.teams.find((t) => t.id === id)!, people).map((s) => [s.spot, s.player, s.fillsIn]));
    }
  });
});

describe("a team's log (H12)", () => {
  const [a, b, c] = squad(first, team) as [PlayerId, PlayerId, PlayerId];
  const other = squad(first, TEAMS.find((t) => t !== team)!)[0]!;
  const free = first.world.players.find((p) => p.teamId === undefined)!.bio.id;
  const { season } = first.calendar;

  /** The log of a season in which this happened, week by week, with `free` signed on the way. */
  function logOf(weeks: readonly FranchiseEvent[][], day = (_week: number) => 7): { week: number; notes: TeamNote[] }[] {
    const s = structuredClone(first);
    s.world.teams.find((t) => t.id === team)!.roster.push(free);
    s.world.players.find((p) => p.bio.id === free)!.bio.number = 100;
    s.world.development!.events = weeks.flatMap((events, i) => events.map((event, seq) => (
      { seq, at: { season, phase: "REGULAR_SEASON" as const, week: i + 1, day: day(i + 1) }, event })));
    return teamLogView(s).weeks.map(({ at, notes }) => ({ week: at.week, notes }));
  }
  const hurt = (player: PlayerId, kind: string, weeks: number): FranchiseEvent =>
    ({ type: "INJURY_OCCURRED", payload: { player, kind, weeks, setting: "PRACTICE", band: weeks === 0 ? "DAY_TO_DAY" : "SHORT" } });
  const healed = (player: PlayerId): FranchiseEvent =>
    ({ type: "INJURY_HEALED", payload: { player, lasting: [{ attr: "speed" as AttrId, from: 80, to: 78 }] } });
  const by = { authority: "COACH", decidedBy: "NPC" } as const;
  const who = (player: PlayerId) => expect.objectContaining({ player, name: first.world.players.find((p) => p.bio.id === player)!.bio.displayName });

  it("tells who went down, who is back after missing time, who starts now and why", () => {
    const log = logOf([
      [hurt(a, "knee-mcl", 2), hurt(b, "ribs", 0), hurt(other, "foot", 3),
        { type: "DEPTH_CHART_CHANGED", payload: { team, position: "QB", up: c, down: a, situation: "INJURY_COVER", ...by } }],
      [healed(b), { type: "POSITION_BATTLE_DECLARED", payload: { team, position: "QB", players: [b, c], ...by } }],
      [],
      [healed(a), healed(other), { type: "POSITION_BATTLE_ENDED", payload: { team, position: "QB", starter: b, ...by } }],
    ]);
    expect(log).toEqual([
      { week: 1, notes: [
        { kind: "HURT", man: who(a), what: "knee", where: "PRACTICE", plays: false, weeks: 2 },
        { kind: "HURT", man: who(b), what: "ribs", where: "PRACTICE", plays: true, weeks: 0 },
        { kind: "LINEUP", position: "QB", up: who(c), down: who(a), why: "INJURY_COVER", you: false },
      ] },
      { week: 2, notes: [{ kind: "OPEN_SPOT", position: "QB", men: [who(b), who(c)] }] },
      { week: 4, notes: [{ kind: "BACK", man: who(a), what: "knee" }, { kind: "SPOT_WON", position: "QB", man: who(b), you: false }] },
    ]);
  });

  it("tells of a man only while he is on the team", () => {
    const signed: FranchiseEvent = { type: "CONTRACT_SIGNED", payload: { player: free, team, kind: "MINIMUM", years: 1 } };
    const log = logOf([[hurt(free, "calf", 1)], [healed(free), signed], [hurt(free, "groin", 1)], [healed(free)]]);
    expect(log).toEqual([
      { week: 2, notes: [{ kind: "SIGNED", man: who(free) }] },
      { week: 3, notes: [{ kind: "HURT", man: who(free), what: "groin", where: "PRACTICE", plays: false, weeks: 1 }] },
      { week: 4, notes: [{ kind: "BACK", man: who(free), what: "groin" }] },
    ]);
  });

  it("puts what happens before a week's games with the games before them, and ends with the week just played, news or not", () => {
    const signed: FranchiseEvent = { type: "CONTRACT_SIGNED", payload: { player: free, team, kind: "MINIMUM", years: 1 } };
    // Of week 2 there is no news of this team; the man signed on the Tuesday after it is.
    expect(logOf([[hurt(a, "calf", 9)], [hurt(other, "foot", 3)], [signed], [hurt(other, "ribs", 0)]], (week) => (week === 3 ? 2 : 7))).toEqual([
      { week: 1, notes: [{ kind: "HURT", man: who(a), what: "calf", where: "PRACTICE", plays: false, weeks: 9 }] },
      { week: 2, notes: [{ kind: "SIGNED", man: who(free) }] },
      { week: 4, notes: [] },
    ]);
    for (const id of TEAMS) expect(look(host, "TEAM_LOG", { team: id }).weeks.at(-1)!.at, String(id)).toEqual(save.calendar);
  });

  it("after two weeks played has every injury in the league told once, by the man's own team", () => {
    const told = TEAMS.flatMap((id) => look(host, "TEAM_LOG", { team: id }).weeks.flatMap((w) => w.notes)).filter((n) => n.kind === "HURT");
    const signed = new Set(save.world.development!.events.flatMap(({ event: e }) => (e.type === "CONTRACT_SIGNED" ? [e.payload.player] : [])));
    const men = new Set(TEAMS.flatMap((id) => squad(first, id)));
    const happened = save.world.development!.events.filter(({ event: e }) => e.type === "INJURY_OCCURRED" && men.has(e.payload.player));
    expect(told.filter((n) => !signed.has(n.man.player))).toHaveLength(happened.length);
    expect(happened.length).toBeGreaterThan(100);
  });
});

describe("a team's coaches (H11)", () => {
  it("are you and your three, each with the jobs he has held; any other team has a head coach of its own", () => {
    const { coaches } = look(host, "STAFF");
    expect(coaches.map((c) => c.role)).toEqual(["HEAD_COACH", "OC", "DC", "STC"]);
    expect(coaches[0]).toEqual({ role: "HEAD_COACH", name: "Pat Doe", you: true, since: save.calendar.season, jobs: [] });
    for (const id of TEAMS) {
      const theirs = look(host, "STAFF", { team: id }).coaches;
      expect(theirs.filter((c) => c.you).length, String(id)).toBe(id === team ? 1 : 0);
      for (const c of theirs.filter((x) => !x.you)) {
        const [job, ...before] = c.jobs;
        expect(job, c.name).toMatchObject({ role: c.role, from: c.since });
        expect(job!.to).toBeUndefined();
        expect(before.every((j) => j.to !== undefined && j.to >= j.from && j.to < c.since), c.name).toBe(true);
        expect(c.through, c.name).toBeGreaterThanOrEqual(save.calendar.season);
      }
      expect(theirs.filter((c) => c.role === "OC" || c.role === "DC").every((c) => c.scheme !== undefined), String(id)).toBe(true);
    }
  });

  it("in the rookie season have a head coach who is not you", () => {
    const [hc] = staffView({ ...save, campaign: { ...save.campaign!, mode: "TRAINING" } }).coaches;
    expect(hc).toMatchObject({ role: "HEAD_COACH", you: false });
    expect(hc!.jobs.length).toBeGreaterThan(0);
  });

  it("add up a man's seasons in a job", () => {
    const s = structuredClone(save);
    const oc = s.world.staff.find((x) => x.role === "OC" && s.world.teams.find((t) => t.id === team)!.staff.includes(x.id))!;
    const row = { season: 2025, record: { wins: 10, losses: 6, ties: 1 } };
    oc.career[0] = { ...oc.career[0]!, seasons: [
      { ...oc.career[0]!.seasons[0]!, ...row, playoffs: { reached: "CHAMPIONSHIP", champion: true } as never },
      { ...oc.career[0]!.seasons[0]!, ...row, season: 2026, playoffs: { reached: "WILD_CARD", champion: false } as never },
    ] };
    expect(staffView(s).coaches[1]!.jobs.at(-1)).toMatchObject({ record: { wins: 20, losses: 12, ties: 2 }, playoffs: 2, championships: 1 });
  });
});

describe("the film (H12)", () => {
  it("has your own games and the last one your next opponent played, nobody else's", () => {
    const { nextGame } = look(host, "HUB");
    const lastOf = (id: TeamId) => look(host, "SCHEDULE", { team: id }).games.filter((g) => g.result !== undefined).at(-1)!.game;
    const them = nextGame!.opponent.team;
    const film = look(host, "GAME", { game: lastOf(them) });
    expect([film.game.away.team, film.game.home.team]).toContain(them);
    expect(film.yours).toBeUndefined();
    expect(film.plays.length).toBeGreaterThan(80);
    expect(look(host, "GAME", { game: lastOf(team) }).yours).toBe(team);

    // Every man in it wears the number he has on his team's roster, or had when he left it.
    const worn = numbers(save);
    for (const m of film.men) expect(m.number, m.name).toBe(worn.get(m.player));

    const nobody = TEAMS.find((id) => ![film.game.away.team, film.game.home.team].includes(id) && lastOf(id) !== lastOf(team))!;
    const refused = { kind: "ERROR", message: "There is film of your own games, and of the last one your next opponent played." };
    expect(host.handle({ kind: "VIEW", window: "GAME", game: lastOf(nobody) })).toEqual(refused);
    // A save holds no film, theirs neither.
    expect(loadedWith(save).handle({ kind: "VIEW", window: "GAME", game: lastOf(them) })).toEqual(
      { kind: "ERROR", message: "That game was played before you sat down today, and its film is not kept." });
  });
});

describe("what the Building's windows say", () => {
  const asked = TEAMS.flatMap((id) => ["ROSTER", "DEPTH_CHART", "STAFF", "TEAM_LOG"].map((window) => ({ kind: "VIEW", window, team: id }) as unknown as HostCommand));

  it("is what the league knows and what your own coordinators tell you: these fields and no others, so no rating but in their ranges (H17), no feelings, nothing of what an injury costs a man for good", () => {
    expectNoRatings(host, asked);
    const fields = new Set<string>();
    const note = (v: unknown): void => {
      if (typeof v !== "object" || v === null) return;
      for (const [k, x] of Object.entries(v)) {
        if (!Array.isArray(v)) fields.add(k);
        note(x);
      }
    };
    for (const command of asked) note((host.handle(command) as { view: { view: unknown } }).view.view);
    expect([...fields].sort()).toEqual([
      "age", "at", "back", "championships", "city", "coach", "coaches", "colors", "day", "down", "draft", "editable", "employer", "fillsIn",
      "from", "games", "gap", "heightIn", "high", "injuries", "injury", "jobs", "kind", "level", "lineup", "losses", "low", "man", "mark", "men", "name",
      "notes", "number", "orders", "others", "phase", "pick", "place", "player", "players", "playoffs", "plays", "position", "positions",
      "practice", "primary", "range", "record", "role", "round", "says", "scheme", "season", "secondary", "since", "spot", "staff", "status", "team",
      "through", "ties", "to", "unit", "up", "week", "weeks", "weightLb", "what", "where", "why", "wins", "year", "you", "yours",
    ]);
  });

  it("is refused for a team the league does not have", () => {
    for (const window of ["STAFF", "TEAM_LOG"]) {
      expect(host.handle({ kind: "VIEW", window, team: "T99" } as unknown as HostCommand)).toEqual({ kind: "ERROR", message: "There is no team T99 in this league." });
    }
  });
});
