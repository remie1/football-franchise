/**
 * The seven officials, where the league has them stand and how they go with the play. They decide nothing: what they signal is
 * what the film says.
 */
import type { GamePlay } from "@ff/contracts";
import { HZ, Track } from "./body.js";
import { clamp, ease, lerp } from "./math.js";
import { Mover } from "./man.js";
import { apart, type Legs, type Spot } from "./path.js";
import { FROM, type Play } from "./play.js";
import { STAND } from "./pose.js";

const LEGS: Legs = { top: 6.6, first: 4.6 };
/** Just outside the sideline, and how near a man may come to them on the field. */
const SIDELINE = 27.35;
const ROOM = 2.4;

type Post = "referee" | "umpire" | "down judge" | "line judge" | "field judge" | "side judge" | "back judge";
const POSTS: readonly Post[] = ["referee", "umpire", "down judge", "line judge", "field judge", "side judge", "back judge"];

export class Official extends Mover {
  readonly set = STAND;
  constructor(readonly post: Post, home: Spot, nth: number) {
    super(home, LEGS, "official", 0.955 + ((nth * 5) % 7) * 0.012, -0.012 + ((nth * 3) % 4) * 0.004, 31 + nth * 21);
  }
}

/** Where each of them stands for the snap, or for the kick. */
function stands(film: GamePlay): Record<Post, Spot> {
  const { yardsToGo: toGo } = film.start;
  const goal = toGo + 0.4;
  switch (film.kind) {
    case "KICKOFF":
      return {
        "referee": [toGo + 1.5, -9], "umpire": [1, -SIDELINE], "back judge": [-1, SIDELINE - 6], "down judge": [toGo - 35, -SIDELINE], "line judge": [toGo - 35, SIDELINE],
        "side judge": [goal, -SIDELINE], "field judge": [goal, SIDELINE],
      };
    case "PUNT": {
      const far = (film.beats.find((b) => b.kind === "KICK")?.yards ?? 42) + 1;
      const deep = Math.min(far - 2, toGo);
      return {
        "referee": [Math.max(-13, toGo - 108), 5.5], "umpire": [7.5, 1.2], "down judge": [0, -SIDELINE], "line judge": [0, SIDELINE],
        "side judge": [deep, -SIDELINE], "field judge": [deep, SIDELINE], "back judge": [Math.min(far + 5, toGo + 10), 3],
      };
    }
    case "FIELD_GOAL":
    case "EXTRA_POINT":
      return {
        "referee": [-12.5, 5.5], "umpire": [8, -4.5], "side judge": [7, 6], "down judge": [0, -SIDELINE + 8], "line judge": [0, SIDELINE - 8],
        "back judge": [toGo + 11.2, -3.9], "field judge": [toGo + 11.2, 3.9],
      };
    default: {
      // from the 20 in, the deep three stand at the goal line and behind it
      const judges = Math.min(20, goal);
      const deep = Math.min(25, toGo + 9);
      return {
        "referee": [Math.max(-12, toGo - 108), 4.6], "umpire": [Math.max(-12, toGo - 108), -4.6], "down judge": [0, -SIDELINE], "line judge": [0, SIDELINE],
        "side judge": [judges, -SIDELINE], "field judge": [judges, SIDELINE], "back judge": [deep, 2.2],
      };
    }
  }
}

export interface Crew {
  men: Official[];
  tracks: Track[];
}
/** `ball`: where the ball is, as the officials see it. */
export function officiate(play: Play, ball: (t: number) => Spot): Crew {
  const { film, end } = play;
  const { yardsToGo: toGo } = film.start;
  const n = play.tracks[0]!.length;
  const homes = stands(film);
  const men = POSTS.map((post, i) => new Official(post, homes[post], i));
  const tracks = men.map(() => new Track(n));
  const long = film.kind === "KICKOFF" || film.kind === "PUNT";
  const kicks = film.kind === "FIELD_GOAL" || film.kind === "EXTRA_POINT";
  const good = film.end.points !== undefined && film.end.points.how !== "SAFETY";
  const nothing = film.end.by === "INCOMPLETE" || film.end.by === "NO_GOOD";
  /** Who shows what became of it. */
  const shows = (post: Post): boolean =>
    kicks ? post === "back judge" || post === "field judge" : good ? post === "referee" || post === "down judge" || post === "line judge" || post === "back judge" : nothing ? post === "referee" || post === "back judge" : false;
  const last = ball(end);
  // the nearer of the two at the sides comes in to where it is dead
  const marks = last[1] < 0 ? "down judge" : "line judge";
  const marksDeep = last[1] < 0 ? "side judge" : "field judge";
  const comes: Post = Math.abs(last[0]) > 14 ? marksDeep : marks;

  for (let i = 0; i < n; i++) {
    const t = FROM + i / HZ;
    const now = ball(clamp(t, 0, end));
    const over = t - end;
    men.forEach((man, m) => {
      const { post, home } = man;
      man.begin();
      if (i === 0) man.turn = post === "referee" || post === "umpire" ? 0 : man.toward([0, 0]);
      let to: Spot = home;
      let quick = 2;
      if (t > 0 && !kicks) {
        const side = Math.abs(home[1]) > 20 ? Math.sign(home[1]) * SIDELINE : undefined;
        const deep = post === "side judge" || post === "field judge" || post === "back judge";
        if (side !== undefined) {
          // level with the ball, or ahead of it; at the goal line they wait for it
          const ahead = deep ? clamp(now[0] + (long ? 0 : 6), Math.min(home[0], now[0] + 8), toGo + 0.4) : now[0];
          const least = long && t < end ? (deep ? now[0] - 6 : home[0]) : -30;
          to = [t < 0.7 && !deep ? home[0] : clamp(ahead, least, toGo + 0.4), side];
        } else if (deep) to = [clamp(Math.max(home[0], now[0] + 9), -20, toGo + 9.5), lerp(home[1], now[1], 0.35)];
        else {
          const behind = film.kind === "PASS" && t < end ? 10 : 9;
          to = [now[0] - behind > home[0] ? now[0] - behind : home[0], home[1] + now[1] * 0.35];
        }
        quick = t < end ? 6 : 2.6;
        if (over > 0.25 && over < 5 && post === comes && film.end.by !== "INCOMPLETE" && !good) {
          to = [last[0], last[1] + Math.sign(home[1]) * 3.2];
          quick = 4.6;
        }
      }
      // out of everybody's way
      let [du, dr] = [0, 0];
      for (const track of play.tracks) {
        const at: Spot = [track.u[i]!, track.r[i]!];
        const far = apart(at, man.spot);
        if (far < ROOM && far > 1e-3) {
          du += ((man.u - at[0]) / far) * (ROOM - far);
          dr += ((man.r - at[1]) / far) * (ROOM - far);
        }
      }
      if (du !== 0 || dr !== 0) {
        to = [man.u + du * 2, man.r + dr * 2];
        quick = 5;
      }
      const far = man.from(to);
      if (far > (man.speed > 0.4 ? 0.15 : 1)) man.steer(to, clamp(far * 1.6, 1.1, quick), { arrive: 0.7 });
      else man.coast(0.9);
      const watches = kicks && t > 1 ? ([toGo + 10, 0] as const) : now;
      man.eyes = man.toward(watches);
      const showing = over > (kicks ? 0.25 : 0.5) && over < 3.4 && shows(post);
      if (showing) man.face(post === "referee" ? Math.PI : man.toward(kicks ? [0, 0] : now), 6);
      else if (man.speed > 2.6) man.face(man.going, 6);
      else man.face(man.toward(watches), 4);
      if (showing && (good || !nothing)) man.does("cheer", ease((over - 0.5) / 0.35) * (1 - ease((over - 2.8) / 0.5)));
      else if (showing) man.does("waves", clamp((over - (kicks ? 0.25 : 0.5)) / 2.2, 0, 1));
      else man.does(man.speed > 0.4 ? "run" : "stand");
      man.record(tracks[m]!, i);
    });
  }
  return { men, tracks };
}
