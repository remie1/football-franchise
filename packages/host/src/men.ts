/**
 * ADR-108: a man as he looks from the stands. The league keeps his height and weight, and the number on his shirt once
 * the host has handed him one (ADR-109 D6). It draws no one's `Appearance` yet, so the host hands out his skin tone too.
 */
import { createRng, type GameMan, type PlayerBio, type PlayerId, type PlayerState, type Position, type Team, type TeamId } from "@ff/contracts";

const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const BACK = [...span(20, 49), ...span(0, 19)];
const LINE = span(50, 79);
const RUSH = [...span(90, 99), ...LINE];
const BACKER = [...span(0, 59), ...span(90, 99)];

/** The numbers a position usually wears, tried first, and all the NFL's rule allows it (5-1-2). */
const NUMBERS: Readonly<Record<Position, { usual: readonly number[]; allowed: readonly number[] }>> = {
  QB: { usual: span(1, 19), allowed: span(0, 19) },
  K: { usual: span(1, 19), allowed: [...BACK, ...span(90, 99)] },
  P: { usual: span(1, 19), allowed: [...BACK, ...span(90, 99)] },
  RB: { usual: span(20, 39), allowed: [...BACK, ...span(80, 89)] },
  FB: { usual: span(30, 49), allowed: [...BACK, ...span(80, 89)] },
  WR: { usual: [...span(10, 19), ...span(80, 89)], allowed: [...span(0, 49), ...span(80, 89)] },
  TE: { usual: span(80, 89), allowed: [...span(40, 49), ...BACK] },
  LT: { usual: span(70, 79), allowed: LINE },
  LG: { usual: span(60, 79), allowed: LINE },
  C: { usual: span(50, 69), allowed: LINE },
  RG: { usual: span(60, 79), allowed: LINE },
  RT: { usual: span(70, 79), allowed: LINE },
  DE: { usual: span(90, 99), allowed: RUSH },
  DT: { usual: span(90, 99), allowed: RUSH },
  NT: { usual: span(90, 99), allowed: RUSH },
  OLB: { usual: span(50, 59), allowed: BACKER },
  MLB: { usual: span(50, 59), allowed: BACKER },
  ILB: { usual: span(50, 59), allowed: BACKER },
  CB: { usual: span(20, 39), allowed: BACK },
  FS: { usual: span(20, 49), allowed: BACK },
  SS: { usual: span(20, 49), allowed: BACK },
  LS: { usual: span(40, 49), allowed: [...LINE, ...BACK] },
};

/** A number nobody in `taken` wears: one his position usually has, else one it may have, else any that is left. */
function freeNumber(seed: string, { id, position }: PlayerBio, taken: ReadonlySet<number>): number {
  const { usual, allowed } = NUMBERS[position];
  const free = [usual, allowed, span(0, 99)].map((ns) => ns.filter((n) => !taken.has(n))).find((ns) => ns.length > 0);
  if (free === undefined) throw new Error("more than a hundred men on one team");
  return createRng(seed, `number/${String(id)}`).pick(free);
}

/** These men's numbers: each keeps his own; if two have the same, it is the first one's. A man without one gets a free one. */
function numbersOf(seed: string, men: readonly PlayerBio[]): Map<PlayerId, number> {
  const numbers = new Map<PlayerId, number>();
  const taken = new Set<number>();
  const give = (id: PlayerId, n: number): void => void (numbers.set(id, n), taken.add(n));
  for (const { id, number } of men) if (number !== undefined && !taken.has(number)) give(id, number);
  for (const man of men) if (!numbers.has(man.id)) give(man.id, freeNumber(seed, man, taken));
  return numbers;
}

/**
 * ADR-109 D6: the league's men, everybody on a team with a number of his own. He has it for good; a man who leaves keeps
 * it in his record and wears it at his next team too, unless somebody there has it (a team lists its newest man last).
 */
export function numbered(seed: string, teams: readonly Team[], players: readonly PlayerState[]): PlayerState[] {
  const people = new Map(players.map((p) => [p.bio.id, p.bio]));
  const numbers = new Map(teams.flatMap((t) =>
    [...numbersOf(seed, [...t.roster, ...(t.reserve ?? []), ...(t.practiceSquad ?? [])].flatMap((id) => people.get(id) ?? []))]));
  return players.map((p) => {
    const number = numbers.get(p.bio.id);
    return number === undefined || number === p.bio.number ? p : { ...p, bio: { ...p.bio, number } };
  });
}

/** How many men of a hundred have each of `Appearance.skinTone`'s ten tones, over the league: a guess, the same at every position. */
const TONES = [3, 8, 10, 9, 8, 10, 14, 16, 14, 8];

function skinTone(seed: string, id: PlayerId): number {
  let left = createRng(seed, `skin tone/${String(id)}`).next() * TONES.reduce((a, b) => a + b, 0);
  const tone = TONES.findIndex((n) => (left -= n) < 0);
  return tone < 0 ? TONES.length : tone + 1;
}

/** A team's whole squad that day, in whole inches and pounds (a man grows by fractions of one). A man who has no number yet gets one for the day. */
export function menOf(seed: string, team: TeamId, squad: readonly PlayerBio[]): GameMan[] {
  const numbers = numbersOf(seed, squad);
  return [...squad].sort((a, b) => (a.id < b.id ? -1 : 1)).map((bio) => ({
    player: bio.id, team, name: bio.displayName, position: bio.position, number: numbers.get(bio.id)!,
    heightIn: Math.round(bio.heightIn), weightLb: Math.round(bio.weightLb), skinTone: bio.appearance?.skinTone ?? skinTone(seed, bio.id),
  }));
}
