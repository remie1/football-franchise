/**
 * What TV says of a play, in plain football words (ADR-108 D4): the call before it, and who did what, how far and how it ended
 * after it. Wording only: every name and every number is the film's.
 */
import type { DriveResult, GameDrive, GameMan, GamePlay, GameView, PlayBeat, PlayerId, PossessionCause, RunGap, RunSide, TeamId, TeamLabel } from "@ff/contracts";
import { nickname } from "../scenes/notes.js";

type Beat<K extends PlayBeat["kind"]> = Extract<PlayBeat, { kind: K }>;
const ORDINAL = ["", "1st", "2nd", "3rd", "4th"] as const;

/** "1st", "4th", "OT", "2nd OT". */
export const quarterWord = (period: number): string => ORDINAL[period] ?? (period === 5 ? "OT" : `${ORDINAL[period - 4] ?? `${period - 4}th`} OT`);
export function clockWord(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
/** The part of his name everybody calls him by. */
export function lastName(name: string): string {
  const words = name.split(" ");
  const last = words.at(-1)!;
  return words.length > 2 && /^(jr\.?|sr\.?|i{2,3}|iv|v)$/i.test(last) ? words.at(-2)! : last;
}
export const yardsWord = (yards: number): string => `${yards} yard${Math.abs(yards) === 1 ? "" : "s"}`;
/** Where the ball is, for the team that has it: "own 26", "opp 26", "midfield". */
export const spotWord = (yardsToGo: number): string => (Math.round(yardsToGo) === 50 ? "midfield" : yardsToGo > 50 ? `own ${100 - Math.round(yardsToGo)}` : `opp ${Math.round(yardsToGo)}`);
/** "3rd & 4", "1st & goal"; a kick by its name. */
export function downWord({ kind, start: { down, distance, yardsToGo } }: GamePlay): string {
  if (kind === "EXTRA_POINT") return "Extra point";
  if (kind === "KICKOFF") return yardsToGo > 70 ? "Free kick" : "Kickoff";
  if (down === undefined || distance === undefined) return "";
  return `${ORDINAL[down]} & ${distance >= yardsToGo ? "goal" : Math.max(1, Math.round(distance))}`;
}

/** Where a run goes, as the play-by-play says it. */
const LANES: Record<RunGap, (side: string) => string> = {
  A: () => "up the middle", B: (side) => `off ${side} guard`, C: (side) => `off ${side} tackle`, D: (side) => `around the ${side} end`,
};
const laneWord = (side: RunSide | undefined, gap: RunGap | undefined): string => (side === undefined || gap === undefined ? "" : LANES[gap](side.toLowerCase()));
const upper = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** "Ames", "Ames and Bell", "Ames, Bell and Cole". */
const listed = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

export interface Told {
  /** Whose play it was in the end: his colors go beside it. */
  team: TeamId;
  /** The large words: a man's name, or what it came to ("Incomplete"). */
  who: string;
  how: string;
  /** The large number beside it, in yards. */
  yards?: number;
  story: string;
  /** Points for somebody, or the ball lost. */
  tone?: "SCORE" | "LOST";
}

/** A game's names and what they did. */
export class Teller {
  private readonly men: ReadonlyMap<PlayerId, GameMan>;
  /** What each is called: his last name, with his first letter where a teammate has the same one. */
  private readonly called = new Map<PlayerId, string>();
  constructor(private readonly view: Pick<GameView, "men" | "game" | "yours">) {
    this.men = new Map(view.men.map((m) => [m.player, m]));
    const alike = new Map<string, number>();
    const key = (m: GameMan): string => `${m.team} ${lastName(m.name)}`;
    for (const m of view.men) alike.set(key(m), (alike.get(key(m)) ?? 0) + 1);
    for (const m of view.men) this.called.set(m.player, alike.get(key(m)) === 1 ? lastName(m.name) : `${m.name.charAt(0)}. ${lastName(m.name)}`);
  }
  man(id: PlayerId | undefined): GameMan | undefined {
    return id === undefined ? undefined : this.men.get(id);
  }
  /** What he is called; with his first letter too where somebody else in `play` has the same last name. */
  name(id: PlayerId | undefined, play?: GamePlay): string {
    const man = this.man(id);
    if (man === undefined) return "";
    return play !== undefined && this.twoIn(play, lastName(man.name)) ? `${man.name.charAt(0)}. ${lastName(man.name)}` : this.called.get(man.player)!;
  }
  private twoIn({ beats }: GamePlay, last: string): boolean {
    const men = new Set(beats.flatMap((beat) => Object.values(beat).flatMap((value) => this.men.get(value as PlayerId) ?? [])));
    return [...men].filter((man) => lastName(man.name) === last).length > 1;
  }
  private full(id: PlayerId | undefined): string {
    return this.man(id)?.name ?? "";
  }
  label(team: TeamId): TeamLabel {
    const { home, away } = this.view.game;
    return team === home.team ? home : away;
  }
  other(team: TeamId): TeamId {
    const { home, away } = this.view.game;
    return team === home.team ? away.team : home.team;
  }
  nick(team: TeamId): string {
    return nickname(this.label(team));
  }

  // ---- before the snap

  /** Your own call, for the plate before the snap: what, out of what, and what it is after. Nothing on a kick. */
  call(play: GamePlay): { yours: "OFFENSE" | "DEFENSE"; name: string; from: string; look: string } | undefined {
    const { calls, start, reads, jobs } = play;
    const { yours } = this.view;
    if (calls === undefined || yours === undefined) return undefined;
    if (start.ball === yours) {
      const { call, formation } = calls.offense;
      const carry = jobs.find((j) => j.kind === "CARRY");
      const passer = jobs.find((j) => j.kind === "QUARTERBACK")?.player;
      const look = carry !== undefined ? `${this.name(carry.player)} ${laneWord(carry.side, carry.gap)}` : reads?.[0] === undefined ? "" : `${this.name(passer)} looks to ${this.name(reads[0])} first`;
      return { yours: "OFFENSE", name: call, from: formation, look };
    }
    const { call, front, personnel, tags } = calls.defense;
    const covering = jobs.filter((j) => j.kind === "MAN" || j.kind === "ZONE").length;
    const rushing = jobs.filter((j) => j.kind === "RUSH").length;
    return { yours: "DEFENSE", name: call, from: [`${personnel}, ${front.toLowerCase()} front`, ...tags].join(", "), look: rushing === 0 ? "" : `${rushing} rush, ${covering} cover` };
  }
  /** The other side's call, which nobody on your side knew until now. Nothing on a kick. */
  theirs({ calls, start }: GamePlay): string {
    const { yours } = this.view;
    if (calls === undefined || yours === undefined) return "";
    const { offense, defense } = calls;
    return start.ball === yours ? `They had called ${defense.call} out of ${defense.personnel.toLowerCase()}.` : `They had called ${offense.call} out of ${offense.formation}.`;
  }

  // ---- after it

  private last<K extends PlayBeat["kind"]>({ beats }: GamePlay, ...kinds: K[]): Beat<K> | undefined {
    return beats.filter((b): b is Beat<K> => (kinds as string[]).includes(b.kind)).at(-1);
  }
  /** What the man with the ball got past, and who had him in the end. */
  private ran(play: GamePlay): string[] {
    const { beats, end, start } = play;
    const missed = beats.flatMap((b) => (b.kind === "MISSED_TACKLE" ? [this.name(b.by, play)] : []));
    const tackle = this.last(play, "TACKLE");
    const said = missed.length === 0 ? [] : [`Slipped ${listed([...new Set(missed)])}.`];
    if (end.by === "TOUCHDOWN") {
      if (this.last(play, "BREAKAWAY") !== undefined) said.push("Nobody left in front of him.");
    } else if (tackle?.by !== undefined) said.push(`Brought down by ${this.name(tackle.by, play)}.`);
    if (end.by === "TACKLE" && start.distance !== undefined && end.lost === undefined && (end.yards ?? 0) >= start.distance) said.push("First down.");
    return said;
  }
  /** Where the other side gets the ball. */
  private over({ start, end: { yardsToGo } }: GamePlay): string[] {
    if (yardsToGo === undefined) return [];
    const where = yardsToGo === 50 ? "midfield" : yardsToGo < 50 ? `their own ${yardsToGo}` : `the ${this.nick(start.ball)} ${100 - yardsToGo}`;
    return [`The ${this.nick(this.other(start.ball))} start at ${where}.`];
  }
  private turned(play: GamePlay): string[] {
    return play.end.lost === "DOWNS" ? ["Short on fourth down.", ...this.over(play)] : [];
  }
  private safety({ start }: GamePlay): string {
    return `Caught in his own end zone: two points for the ${this.nick(this.other(start.ball))}.`;
  }
  private scored({ end }: GamePlay): Pick<Told, "tone"> {
    return end.points === undefined ? {} : { tone: "SCORE" };
  }

  tell(play: GamePlay): Told {
    const { kind } = play;
    if (kind === "PASS") return this.pass(play);
    if (kind === "RUN") return this.run(play);
    return this.kick(play);
  }
  private run(play: GamePlay): Told {
    const { start, end, beats } = play;
    const carry = this.last(play, "CARRY");
    const lane = laneWord(carry?.side, carry?.gap);
    const spoiled = beats.find((b): b is Beat<"BLOCK"> => b.kind === "BLOCK" && b.went === "IN_THE_BACKFIELD")?.on;
    const met = (end.yards ?? 0) >= 0 || spoiled === undefined ? undefined : spoiled === this.last(play, "TACKLE")?.by;
    const story = [
      ...(met === false ? [`${this.name(spoiled, play)} was in the backfield at once.`] : []),
      ...(end.by === "SAFETY" ? [this.safety(play)] : met === true ? [`${this.name(spoiled, play)} met him in the backfield.`] : this.ran(play)), ...this.turned(play),
    ];
    return {
      team: end.by === "SAFETY" ? this.other(start.ball) : start.ball, who: this.full(carry?.by), how: end.by === "TOUCHDOWN" ? `Touchdown, ${lane || "on the ground"}` : upper(lane || "on the ground"),
      yards: end.yards ?? 0, story: story.join(" "), ...this.scored(play), ...(end.lost === undefined ? {} : { tone: "LOST" as const }),
    };
  }
  private pass(play: GamePlay): Told {
    const { start, end } = play;
    const passer = play.jobs.find((j) => j.kind === "QUARTERBACK")?.player;
    const qb = this.name(passer, play);
    const thrown = this.last(play, "THROW");
    const others = this.other(start.ball);
    const lost = end.lost === undefined ? {} : { tone: "LOST" as const };
    const sack = this.last(play, "SACK");
    if (sack !== undefined) {
      const loose = play.beats.filter((b): b is Beat<"RUSHER"> => b.kind === "RUSHER" && b.rusher === sack.by).at(-1);
      const how = loose === undefined ? "" : loose.how === "UNBLOCKED" ? "Nobody had him." : loose.past === undefined ? "" : `Past ${this.name(loose.past, play)}.`;
      const safety = end.by === "SAFETY" ? `In the end zone: two points for the ${this.nick(others)}.` : "";
      return { team: others, who: sack.by === undefined ? "Sacked" : this.full(sack.by), how: sack.by === undefined ? qb : `Sacked ${qb}`, yards: sack.yards, story: [how, safety, ...this.turned(play)].filter(Boolean).join(" "), ...this.scored(play), ...lost };
    }
    if (thrown === undefined) {
      const carry = this.last(play, "CARRY");
      if (carry !== undefined) {
        const how = end.by === "TOUCHDOWN" ? "Touchdown, on his own" : "Nobody open, so he ran";
        const story = [...(end.by === "SAFETY" ? [this.safety(play)] : this.ran(play)), ...this.turned(play)];
        return { team: end.by === "SAFETY" ? others : start.ball, who: this.full(carry.by), how, yards: end.yards ?? 0, story: story.join(" "), ...this.scored(play), ...lost };
      }
      const why = { POCKET_DURESS: "With the rush on top of him.", CLOCK_EXPIRED: "Nobody came open.", OUT_OF_POCKET: "On the run, with nobody open." }[this.last(play, "THROWN_AWAY")?.why ?? "CLOCK_EXPIRED"];
      return { team: start.ball, who: "Incomplete", how: `${qb} threw it away`, story: [why, ...this.turned(play)].join(" "), ...lost };
    }
    const hit = play.beats.find((b): b is Beat<"HIT"> => b.kind === "HIT" && b.when === "THROWING");
    const tipped = this.last(play, "TIPPED", "BROKEN_UP");
    const picked = this.last(play, "PICKED_OFF");
    if (picked !== undefined) {
      const story = [...(tipped !== undefined && tipped.by !== picked.by ? [`${this.name(tipped.by, play)} got a hand on it first.`] : []), ...(hit === undefined ? [] : [`${this.name(hit.by, play)} hit ${qb} as he threw.`]), ...this.over(play)];
      return { team: others, who: this.full(picked.by), how: `Intercepted ${qb}, meant for ${this.name(thrown.to, play)}`, story: story.join(" "), tone: "LOST" };
    }
    const caught = this.last(play, "CATCH");
    if (caught !== undefined) {
      const yards = end.yards ?? 0;
      const air = Math.min(caught.yards, start.yardsToGo);
      const after = yards - air;
      const where = air > 0 ? `${air} in the air${after > 0 ? `, ${after} after the catch` : ""}` : air === 0 ? "caught at the line" : "caught behind the line";
      const story = [...(caught.contested ? ["Taken in traffic."] : []), ...(end.by === "SAFETY" ? [this.safety(play)] : this.ran(play)), ...this.turned(play)];
      return { team: end.by === "SAFETY" ? others : start.ball, who: this.full(caught.by), how: `${end.by === "TOUCHDOWN" ? "Touchdown from" : "From"} ${qb}: ${where}`, yards, story: story.join(" "), ...this.scored(play), ...lost };
    }
    const dropped = this.last(play, "DROP");
    const why = dropped !== undefined ? `${this.name(dropped.by, play)} had it in his hands and dropped it.` : tipped !== undefined ? `Broken up by ${this.name(tipped.by, play)}.` : "Out of reach.";
    return { team: start.ball, who: "Incomplete", how: `${qb} for ${this.name(thrown.to, play)}`, story: [...(hit === undefined ? [] : [`${this.name(hit.by, play)} hit him as he threw.`]), why, ...this.turned(play)].join(" "), ...lost };
  }
  private kick(play: GamePlay): Told {
    const { kind, start, end } = play;
    const kick = this.last(play, "KICK");
    const back = this.last(play, "RETURN");
    const others = this.other(start.ball);
    const starts = this.over(play).join("");
    const good = end.by === "GOOD";
    if (kind === "EXTRA_POINT") return { team: start.ball, who: this.full(kick?.by), how: good ? "The extra point is good" : "Missed the extra point", story: "", ...this.scored(play) };
    if (kind === "FIELD_GOAL") {
      return { team: start.ball, who: this.full(kick?.by), how: good ? "The field goal is good" : "No good", ...(kick?.yards === undefined ? {} : { yards: kick.yards }), story: good ? "" : starts, ...this.scored(play) };
    }
    if (kind === "KICKOFF") {
      if (back !== undefined) return { team: others, who: this.full(back.by), how: "Brought the kick back", yards: back.yards, story: starts };
      return { team: start.ball, who: this.full(kick?.by), how: end.by === "TOUCHBACK" ? "Touchback" : "Kicked it deep", story: starts };
    }
    const how = back !== undefined ? `Punted, and ${this.name(back.by, play)} brought it back ${back.yards}` : end.by === "TOUCHBACK" ? "Punted into the end zone" : "Punted, and nobody brought it back";
    return { team: start.ball, who: this.full(kick?.by), how, ...(kick?.yards === undefined ? {} : { yards: kick.yards }), story: starts };
  }

  /** The play on one line, for the list of plays. */
  line(play: GamePlay): string {
    const { who, how, yards, story } = this.tell(play);
    if (who === "Incomplete") return `Incomplete, ${how}. ${story}`;
    const { kind, end } = play;
    const far = yards === undefined ? "" : yards === 0 ? "no gain" : yards < 0 ? `a loss of ${-yards}` : yardsWord(yards);
    const more = end.by === "SAFETY" ? " Safety." : end.lost === "DOWNS" ? " Short on fourth down." : "";
    // "Sacked D. Ames" goes on from his name as "Bell sacked D. Ames"
    const did = `${who} ${how.charAt(0).toLowerCase()}${how.slice(1)}`;
    if (kind === "PUNT") return `${far === "" ? did : did.replace("punted", `punted ${far}`)}.`;
    if (this.last(play, "RETURN") !== undefined) return `${did}${yards === 0 ? "," : ""} ${far}.`;
    if (this.last(play, "SACK")?.by !== undefined) return `${did}, ${far}.${more}`;
    if (this.last(play, "PICKED_OFF") !== undefined || (kind === "EXTRA_POINT" && end.by !== "GOOD")) return `${did}.`;
    return `${who}${far && `, ${far}`}. ${how}.${more}`;
  }
}

const STARTS: Record<PossessionCause, string> = {
  OPENING_KICKOFF: "Opening kickoff", SECOND_HALF_KICKOFF: "Second-half kickoff", OVERTIME_KICKOFF: "Overtime kickoff", KICKOFF_AFTER_SCORE: "Kickoff", FREE_KICK_AFTER_SAFETY: "Free kick",
  PUNT: "Punt", INTERCEPTION: "Interception", DOWNS: "Stop on fourth down", MISSED_FIELD_GOAL: "Missed field goal", END_OF_PERIOD: "New period",
};
const RESULTS: Record<DriveResult, string> = {
  TOUCHDOWN: "Touchdown", FIELD_GOAL: "Field goal", MISSED_FIELD_GOAL: "Missed field goal", PUNT: "Punt", INTERCEPTION: "Intercepted", TURNOVER_ON_DOWNS: "Stopped on fourth down", SAFETY: "Safety",
  END_OF_HALF: "End of the half", END_OF_GAME: "End of the game",
};
export const driveStart = ({ start }: GameDrive): string => `${STARTS[start.after]}, ${spotWord(start.yardsToGo)}`;
export const driveResult = ({ result }: GameDrive): string => RESULTS[result];
export const driveWork = ({ plays, yards, seconds }: GameDrive): string => `${plays} play${plays === 1 ? "" : "s"}, ${yardsWord(yards)}, ${clockWord(seconds)}`;
