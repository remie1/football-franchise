/**
 * Who is on the field for a kick, and where. The league names only the kicker and the man who brings it back; the other twenty
 * are men of the two squads, picked the way teams do it, mostly from behind the regulars. No screen may name them.
 */
import type { GameMan, GamePlay, PlayerId, Position, TeamId } from "@ff/contracts";
import { clamp } from "./math.js";
import type { Entry, SideOfBall } from "./man.js";
import type { Spot } from "./path.js";
import { GUN, HOLDER, STAND, type Pose } from "./pose.js";

/** Both squads of a game, and who plays the regular downs. */
export class Squads {
  private readonly men: ReadonlyMap<PlayerId, GameMan>;
  private readonly snaps = new Map<PlayerId, number>();

  constructor(men: readonly GameMan[], plays: readonly GamePlay[]) {
    this.men = new Map(men.map((m) => [m.player, m]));
    for (const play of plays) for (const { player } of [...(play.snap?.offense ?? []), ...(play.snap?.defense ?? [])]) this.snaps.set(player, (this.snaps.get(player) ?? 0) + 1);
  }
  find(player: PlayerId | undefined): GameMan | undefined {
    return player === undefined ? undefined : this.men.get(player);
  }
  other(team: TeamId): TeamId {
    return [...this.men.values()].find((m) => m.team !== team)?.team ?? team;
  }
  /** A team's men who are free for a kick, the ones who play least first. */
  bench(team: TeamId, named: readonly (GameMan | undefined)[]): Bench {
    const free = [...this.men.values()].filter((m) => m.team === team && !named.includes(m));
    return new Bench(free.sort((a, b) => (this.snaps.get(a.player) ?? 0) - (this.snaps.get(b.player) ?? 0)));
  }
}
class Bench {
  constructor(private readonly free: GameMan[]) {}
  take(...wanted: readonly Position[]): GameMan {
    const who = wanted.map((p) => this.free.find((m) => m.position === p)).find((m) => m !== undefined) ?? this.free.find((m) => m.position !== "QB") ?? this.free[0];
    if (who === undefined) throw new Error("a squad has too few men for a kick");
    this.free.splice(this.free.indexOf(who), 1);
    return who;
  }
}

/** How far behind the ball a punter stands and a kick is held, in yards. */
const PUNT_DEPTH = 14.5;
export const HELD_AT = -7;
/** Kicking team first: the kicker, then the other ten; then the returner, or the men who rush the kick. */
export function onTheField(film: GamePlay, squads: Squads): Entry[] {
  const { ball, yardsToGo: toGo } = film.start;
  const kick = film.beats.find((b) => b.kind === "KICK");
  const back = film.beats.find((b) => b.kind === "RETURN");
  const [kicker, returner] = [squads.find(kick?.by), squads.find(back?.by)];
  const [ours, theirs] = [squads.bench(ball, [kicker]), squads.bench(squads.other(ball), [returner])];
  const entry = (side: SideOfBall) => (who: GameMan, home: Spot, down = false, set?: Pose): Entry => ({ who, side, home, down, jobs: [], ...(set !== undefined ? { set } : {}) });
  const [us, them] = [entry("ball"), entry("other")];
  const punts = film.kind === "PUNT";
  const kicks = kicker ?? ours.take(punts ? "P" : "K");

  if (film.kind === "KICKOFF") {
    // ten on the receivers' 40, their front on the 35 and the 30, and nobody moves until the ball comes down
    const across = [-23, -18, -13, -8, -3, 3, 8, 13, 18, 23];
    const cover: Position[][] = [["CB"], ["WR"], ["OLB"], ["SS"], ["ILB", "MLB"], ["TE"], ["OLB", "MLB"], ["FS"], ["RB"], ["CB", "WR"]];
    const front: Position[][] = [["CB", "FS"], ["OLB"], ["TE"], ["ILB", "MLB"], ["TE", "FB"], ["OLB"], ["SS", "CB"]];
    return [
      us(kicks, [-6.8, -5], false, STAND), ...across.map((r, i) => us(ours.take(...cover[i]!), [toGo - 40, r])),
      them(returner ?? theirs.take("WR", "RB", "CB"), [toGo - 3, 1.5]),
      ...front.map((p, i) => them(theirs.take(...p), [toGo - 35, (i - 3) * 6.6])), ...[-13, 0, 13].map((r, i) => them(theirs.take(...([["FB", "RB"], ["RB", "FB"], ["CB", "WR"]] as Position[][])[i]!), [toGo - 30.5, r])),
    ];
  }
  if (punts) {
    // never over the line at the back of his own end zone
    const deep = -Math.min(PUNT_DEPTH, 100 - toGo + 8.6);
    const wall: Position[][] = [["OLB", "TE"], ["TE", "OLB"], ["ILB", "MLB"], ["LS", "C"], ["MLB", "OLB"], ["FB", "TE"], ["TE", "OLB"]];
    const far = (kick?.yards ?? 42) + 1;
    return [
      us(kicks, [deep, 0], false, GUN), ...wall.map((p, i) => us(ours.take(...p), [i === 3 ? -0.5 : -0.9, (i - 3) * 1.35], true)), us(ours.take("SS", "FS", "RB"), [Math.max(-5.5, deep + 5), 1.6]),
      us(ours.take("CB", "WR"), [-0.5, -20]), us(ours.take("WR", "CB"), [-0.5, 20]),
      them(returner ?? theirs.take("WR", "CB", "RB"), [Math.min(far, toGo - 6), 0]),
      ...([["DE"], ["OLB"], ["DT", "NT"], ["DE", "DT"], ["OLB", "ILB"], ["TE", "ILB"]] as Position[][]).map((p, i) => them(theirs.take(...p), [0.9, (i - 2.5) * 1.6], i === 2 || i === 3)),
      them(theirs.take("ILB", "MLB"), [4.5, -3]), them(theirs.take("SS", "FS"), [6, 4]), them(theirs.take("CB"), [1.1, -19.4]), them(theirs.take("CB", "FS"), [1.1, 19.4]),
    ];
  }
  // a field goal or an extra point: nine on the line, the holder on a knee, the kicker two steps behind and two to the side
  const wall: Position[][] = [["TE", "DE"], ["TE", "LT"], ["LT", "RT"], ["LG", "RG"], ["LS", "C"], ["RG", "LG"], ["RT", "LT"], ["TE", "OLB"], ["FB", "TE"]];
  const rush: Position[][] = [["CB"], ["OLB"], ["DE"], ["DT", "NT"], ["NT", "DT"], ["DT", "DE"], ["DE"], ["OLB"], ["CB", "SS"]];
  return [
    us(kicks, [HELD_AT - 1.9, -2.2], false, STAND), us(ours.take("P", "QB"), [HELD_AT - 0.1, 0.55], false, HOLDER), ...wall.map((p, i) => us(ours.take(...p), [i === 0 || i === 8 ? -1.6 : -0.5 - Math.abs(i - 4) * 0.1, clamp((i - 4) * 1.15, -4.4, 4.4)], i > 0 && i < 8)),
    ...rush.map((p, i) => them(theirs.take(...p), [0.9, (i - 4) * 1.22], i > 1 && i < 7)), them(theirs.take("ILB", "MLB"), [4.5, -1.5]), them(theirs.take("FS", "SS"), [Math.min(9, toGo - 1), 2]),
  ];
}
