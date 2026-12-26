/**
 * ADR-107 H6, ADR-109 H10-H12 and ADR-110 H13: one team's men and coaches as the host hands them to the screens, read off
 * the save: the roster with its injury report, the depth chart with the lineup of the next game and your orders, the
 * season's log, the staff's résumés. All of it public in the league, but for what your own coordinators tell you: no
 * ratings (ADR-098 §4), never what an injury costs a man for good (ADR-087 §7), nor how anybody feels. And no number the
 * host would have to work out by a domain's rules: contracts' cap hits wait until franchise hands one.
 */
import type {
  CalendarStamp,
  CoachJob,
  CoachRow,
  DepthChartView,
  FranchiseEvent,
  GameKind,
  InjuryNote,
  LineupSpot,
  ManName,
  PlayerId,
  PlayerState,
  Position,
  PositionOrder,
  RosterRow,
  RosterView,
  SaveFile,
  SeasonWeek,
  StaffJob,
  StaffRole,
  StaffView,
  Team,
  TeamId,
  TeamLogView,
  TeamNote,
} from "@ff/contracts";
import { nextLineup } from "@ff/calibration/host";
import { lineupOrders } from "@ff/franchise";
import { campaignOf, hubView, teamLabel, teamOf } from "./views.js";

type People = ReadonlyMap<PlayerId, PlayerState>;
const peopleOf = (save: SaveFile): People => new Map(save.world.players.map((p) => [p.bio.id, p]));

/** Everybody on a team has a number: the host hands them out before it shows a save (`numbered`). */
const named = ({ bio }: PlayerState): ManName => ({ player: bio.id, name: bio.displayName, number: bio.number!, position: bio.position });

// --- the injury report ---------------------------------------------------------------------------

/** The league's kinds of injury in a trainer's words, where the kind's own name is not one. */
const INJURIES: Readonly<Record<string, string>> = {
  "knee-mcl": "knee", acl: "torn ACL", achilles: "torn Achilles", "hand-wrist": "hand", "elbow-arm": "arm",
  "car-accident": "car accident", "bicycle-accident": "bicycle accident", fireworks: "fireworks accident",
};
const injuryWords = (kind: string): string => INJURIES[kind] ?? kind;

/** The playoffs' weeks. The week before the championship has no game. */
const PLAYOFF_WEEKS: Readonly<Record<number, GameKind>> = { 1: "WILD_CARD", 2: "DIVISIONAL", 3: "CONFERENCE_FINAL", 5: "CHAMPIONSHIP" };

/** The first week with games once a man has missed `weeks` more. Undefined when the season is over by then. */
function backFor({ calendar, leagueRules: { weeksPerSeason } }: SaveFile, weeks: number): SeasonWeek | undefined {
  // The weeks played so far, the playoffs' after the regular season's; a week's games are on its last day.
  const over = calendar.phase === "PLAYOFFS" ? weeksPerSeason + calendar.week - (calendar.day < 7 ? 1 : 0)
    : calendar.phase === "REGULAR_SEASON" ? calendar.week - (calendar.day < 7 ? 1 : 0) : 0;
  const week = over + weeks + 1;
  if (week <= weeksPerSeason) return { kind: "REGULAR", week };
  const round = Object.keys(PLAYOFF_WEEKS).map(Number).find((w) => w >= week - weeksPerSeason);
  return round === undefined ? undefined : { kind: PLAYOFF_WEEKS[round]!, week: round };
}

function injuryNote(save: SaveFile, { condition: { injury } }: PlayerState): InjuryNote | undefined {
  if (injury === undefined) return undefined;
  const { kind, since, setting, playable } = injury;
  const weeks = playable ? 0 : Math.ceil(injury.weeksRemaining);
  const back = playable ? undefined : backFor(save, weeks);
  return { what: injuryWords(kind), since, where: setting, plays: playable, weeks, ...(back === undefined ? {} : { back }) };
}

// --- the men -------------------------------------------------------------------------------------

/** A team's men (H6, H10): yours unless another is named. */
export function rosterView(save: SaveFile, team: TeamId = campaignOf(save).team): RosterView {
  const t = teamOf(save, team);
  const people = peopleOf(save);
  const rows = (ids: readonly PlayerId[] | undefined, status: RosterRow["status"]): RosterRow[] => (ids ?? []).flatMap((id) => {
    const p = people.get(id);
    if (p === undefined) return [];
    const { position, age, draft } = p.bio;
    // A man who grows does so by fractions of a pound.
    const size = { heightIn: Math.round(p.bio.heightIn), weightLb: Math.round(p.bio.weightLb) };
    const injury = injuryNote(save, p);
    return [{ ...named(p), position, age, status, ...size, draft, ...(injury === undefined ? {} : { injury }) }];
  });
  return {
    team: teamLabel(t),
    players: [...rows(t.roster, "ACTIVE"), ...rows(t.reserve, "RESERVE"), ...rows(t.practiceSquad, "PRACTICE_SQUAD")],
  };
}

/** Who takes the field in the team's next game: the season's own answer (ADR-109 D7). */
function lineupOf(team: Team, people: People): LineupSpot[] {
  return nextLineup(team, [...people.values()]).map(({ unit, spot, player, fillsIn }) => {
    const p = player === undefined ? undefined : people.get(player);
    return { unit, spot, ...(p === undefined ? {} : { man: named(p) }), fillsIn };
  });
}

/** Why you cannot set your team's lineup, in plain words; nothing when it is yours to set. */
export function notYours(save: SaveFile): string | undefined {
  const { duties, unlocked } = campaignOf(save);
  if (duties.find((d) => d.duty === "ROSTER")?.holder !== "YOU" || !unlocked.includes("ROSTER")) return "Your head coach sets the lineup.";
  // Its squads are rebuilt from the seed whenever it is carried on.
  if (save.world.development === undefined) return "This franchise began before men could get hurt, and its lineup stays as it is.";
  const { nextGame, playoffs, seasonOver } = hubView(save);
  return seasonOver || (nextGame === undefined && playoffs !== "FIRST_ROUND_OFF") ? "Your season is over. There is no game left to set a lineup for." : undefined;
}

/** ADR-110: your order at every position, and what the coach of that side makes of the men (H13). */
function ordersOf(save: SaveFile, team: TeamId): PositionOrder[] {
  const staff = new Map(save.world.staff.map((s) => [s.id, s]));
  return lineupOrders(save, team).positions.map(({ position, yours, coach, men, others }) => {
    const c = coach === undefined ? undefined : staff.get(coach);
    return { position, yours, ...(c === undefined ? {} : { coach: { role: c.role, name: c.displayName } }), men, others };
  });
}

/** A team's depth chart (H6) and the lineup of its next game (H12): yours unless another is named. Only your own can ever be changed. */
export function depthChartView(save: SaveFile, team: TeamId = campaignOf(save).team): DepthChartView {
  const t = teamOf(save, team);
  const people = peopleOf(save);
  const editable = team === campaignOf(save).team && notYours(save) === undefined;
  return {
    team: teamLabel(t),
    positions: (Object.entries(t.depthChart) as [Position, PlayerId[] | undefined][]).map(([position, ids]) => ({
      position,
      players: (ids ?? []).flatMap((id) => {
        const p = people.get(id);
        return p === undefined ? [] : [{ player: p.bio.id, name: p.bio.displayName }];
      }),
    })),
    editable,
    lineup: lineupOf(t, people),
    ...(editable ? { orders: ordersOf(save, team) } : {}),
  };
}

// --- the log -------------------------------------------------------------------------------------

/**
 * A team's season as everybody was told it (H12), from the players' weekly steps: who went down and who is back, who
 * starts now and why, who won an open spot, who was signed. A man's return is told, never what the injury took from him.
 * Of your own team it holds too what you have decided and nobody has been told (H13).
 */
export function teamLogView(save: SaveFile, team: TeamId = campaignOf(save).team): TeamLogView {
  const t = teamOf(save, team);
  const { calendar, world: { development } } = save;
  const people = peopleOf(save);
  const man = (id: PlayerId | undefined): ManName | undefined => {
    const p = id === undefined ? undefined : people.get(id);
    return p === undefined ? undefined : named(p);
  };
  const events = development?.events ?? [];
  // Who is on the team when a thing happens to him: its men of today, less those who joined later, with those who left since.
  const here = new Set<PlayerId>([...t.roster, ...(t.reserve ?? []), ...(t.practiceSquad ?? [])]);
  for (const { event: e } of [...events].reverse()) {
    if (e.type === "CONTRACT_SIGNED" && e.payload.team === team) here.delete(e.payload.player);
    else if (e.type === "PLAYER_RETIRED" && e.payload.team === team) here.add(e.payload.player);
  }

  /** The men who are missing time, wherever they are, and with what. */
  const out = new Map<PlayerId, string>();
  const told = (e: FranchiseEvent): TeamNote | undefined => {
    switch (e.type) {
      case "INJURY_OCCURRED": {
        const { player, kind, setting, band, weeks } = e.payload;
        const plays = band === "DAY_TO_DAY";
        if (!plays) out.set(player, kind);
        const who = here.has(player) ? man(player) : undefined;
        return who && { kind: "HURT", man: who, what: injuryWords(kind), where: setting, plays, weeks };
      }
      case "INJURY_HEALED": {
        const kind = out.get(e.payload.player);
        out.delete(e.payload.player);
        const who = kind !== undefined && here.has(e.payload.player) ? man(e.payload.player) : undefined;
        return who && { kind: "BACK", man: who, what: injuryWords(kind!) };
      }
      case "DEPTH_CHART_CHANGED": {
        const up = man(e.payload.up);
        const down = man(e.payload.down);
        return e.payload.team !== team ? undefined : {
          kind: "LINEUP", position: e.payload.position, ...(up === undefined ? {} : { up }), ...(down === undefined ? {} : { down }),
          why: e.payload.situation, you: e.payload.decidedBy === "HUMAN",
        };
      }
      case "POSITION_BATTLE_DECLARED":
        return e.payload.team !== team ? undefined
          : { kind: "OPEN_SPOT", position: e.payload.position, men: e.payload.players.flatMap((id) => man(id) ?? []), you: e.payload.decidedBy === "HUMAN" };
      case "POSITION_BATTLE_ENDED": {
        const who = e.payload.team === team ? man(e.payload.starter) : undefined;
        return who && { kind: "SPOT_WON", position: e.payload.position, man: who, you: e.payload.decidedBy === "HUMAN" };
      }
      case "CONTRACT_SIGNED": {
        if (e.payload.team !== team) return undefined;
        here.add(e.payload.player);
        const who = man(e.payload.player);
        return who && { kind: "SIGNED", man: who };
      }
      case "PLAYER_RETIRED": {
        if (e.payload.team !== team) return undefined;
        here.delete(e.payload.player);
        const who = man(e.payload.player);
        return who && { kind: "RETIRED", man: who };
      }
      default: return undefined;
    }
  };

  const weeks: TeamLogView["weeks"] = [];
  // Games are on a week's last day: what happens before it belongs to the week whose games are over (ADR-110 D8).
  const add = (at: CalendarStamp, note: TeamNote): void => {
    const last = weeks.at(-1);
    if (last !== undefined && (at.day < 7 || (last.at.phase === at.phase && last.at.week === at.week))) last.notes.push(note);
    else weeks.push({ at, notes: [note] });
  };
  for (const { at, event } of events) {
    const note = told(event);
    if (note !== undefined) add(at, note);
  }
  if (team === campaignOf(save).team && notYours(save) === undefined) {
    for (const event of lineupOrders(save, team).untold) {
      const note = told(event);
      if (note?.kind === "LINEUP" || note?.kind === "SPOT_WON") add(calendar, { ...note, untold: true });
    }
  }
  return { team: teamLabel(t), injuries: development !== undefined, weeks };
}

// --- the coaches ---------------------------------------------------------------------------------

const SEATS: readonly StaffRole[] = ["HEAD_COACH", "OC", "DC", "STC"];

/** What a coach likes to run, by his scheme family (ADR-080). A special teams coach's says no more than his job does. */
const SCHEMES: Readonly<Record<string, string>> = {
  OFF_WEST_COAST: "West Coast", OFF_AIR_CORYELL: "Air Coryell", OFF_ERHARDT_PERKINS: "Erhardt-Perkins", OFF_SPREAD: "Spread",
  OFF_OUTSIDE_ZONE: "Outside zone and play-action", OFF_POWER_RUN: "Power run",
  DEF_43_OVER: "4-3 Over", DEF_34_TWO_GAP: "3-4 two-gap", DEF_34_ONE_GAP: "3-4 one-gap", DEF_NICKEL_425: "Nickel 4-2-5", DEF_TAMPA_2: "Tampa 2",
  DEF_TWO_HIGH_MATCH: "Two-high match", DEF_SINGLE_HIGH: "Single-high Cover 3",
};

const jobOf = ({ level, role, employer, firstSeason, lastSeason, seasons }: StaffJob): CoachJob => ({
  level, role, employer, from: firstSeason, ...(lastSeason === undefined ? {} : { to: lastSeason }),
  record: seasons.reduce((sum, { record: r }) => ({ wins: sum.wins + r.wins, losses: sum.losses + r.losses, ties: sum.ties + r.ties }), { wins: 0, losses: 0, ties: 0 }),
  playoffs: seasons.filter((s) => s.playoffs !== undefined).length,
  championships: seasons.filter((s) => s.playoffs?.champion === true).length,
});

/** A team's coaches (H11): yours unless another is named. Where the head coach's job is yours, you stand in his place. */
export function staffView(save: SaveFile, team: TeamId = campaignOf(save).team): StaffView {
  const c = campaignOf(save);
  const t = teamOf(save, team);
  const mine = c.mode === "HEAD_COACH" && team === c.team;
  const staff = save.world.staff.filter((s) => t.staff.includes(s.id));
  return {
    team: teamLabel(t),
    coaches: SEATS.flatMap((role): CoachRow[] => {
      // The host plays a franchise's first season only, so this is the one you began in.
      if (mine && role === "HEAD_COACH") return [{ role, name: c.coachName, you: true, since: save.calendar.season, jobs: [] }];
      const s = staff.find((x) => x.role === role);
      if (s === undefined) return [];
      const jobs = [...s.career].reverse().map(jobOf);
      const scheme = s.schemeFamily === undefined ? undefined : SCHEMES[s.schemeFamily];
      const through = save.world.staffContracts?.filter((k) => k.staff === s.id && k.team === team && k.role === role && k.terminated === undefined)
        .reduce<number | undefined>((last, k) => Math.max(last ?? 0, k.lastSeason), undefined);
      return [{
        staff: s.id, role, name: s.displayName, you: false, age: s.age, ...(scheme === undefined ? {} : { scheme }),
        since: jobs[0]?.from ?? save.calendar.season, ...(through === undefined ? {} : { through }), jobs,
      }];
    }),
  };
}
