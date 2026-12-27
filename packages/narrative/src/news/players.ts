/**
 * THE PLAYERS IN THE NEWS (ADR-100 step 3): what the paper knows of a man, all of it public.
 *
 * The desk starts with a card for each man (`PlayerCard`) and is handed cards for new ones as they come
 * in (`NewsDesk.meet`). From there the book below keeps itself: it reads the same events the desk does,
 * and follows who a man plays for, whether he starts, how his deal runs and whether he is hurt. It never
 * sees a rating (ADR-087 §7), and it never guesses: a man traded or signed is no starter at his new team
 * until its depth chart says so.
 *
 * `fame` is how well the paper's readers know him: what he is paid, where he was drafted while that is
 * fresh, how long he has been around and whether he starts. It picks whose story is told when two men
 * have one, and it never reads his position.
 */
import {
  CALENDAR_PHASE_ORDER,
  type CalendarStamp, type FranchiseEvent, type PlayerBio, type PlayerId, type Position, type TeamId,
} from "@ff/contracts";
import type { LeagueIndex, TeamEntry } from "./league.js";
import { listed, type Facts } from "./words.js";

/** What the desk is told of a player: his biography and his place on the day the desk meets him. */
export interface PlayerCard {
  readonly id: PlayerId;
  /** "Marcus Hale". */
  readonly name: string;
  readonly position: Position;
  /** His age in the season the cards are for. */
  readonly age: number;
  /** Credited seasons before that season (0: a rookie). */
  readonly seasons: number;
  /** How he came into the league; `pick` counts from the draft's first pick. */
  readonly draft: PlayerBio["draft"];
  /** Absent: a free agent. */
  readonly team?: TeamId;
  /** Is he one of his team's starters. */
  readonly starter?: boolean;
  /** What an average year of his deal pays, as a share of the cap, when it is known. */
  readonly pay?: number;
  /** The last season his deal covers, where deals are played (they run out and are signed again). */
  readonly through?: number;
}

/** A man as the desk knows him today. */
export interface Man {
  /** The card he was met with; the day he is drafted it learns his pick. */
  card: PlayerCard;
  /** The season his card is for, from which his age and his years in the league are counted on. */
  readonly met: number;
  team?: TeamId;
  starter: boolean;
  /** He plays for a starter who is hurt, whose place it still is. */
  standsIn?: boolean;
  pay?: number;
  through?: number;
  /** Hurt: how many weeks he was given, and when. Cleared when he is back in his place. */
  hurt?: { readonly weeks: number; readonly since: CalendarStamp };
  retired: boolean;
}

/**
 * How well a man is known, 0 to 100 (CHOSEN). `pay`: points for each hundredth of the cap an average
 * year of his deal pays (a tenth of the cap is 45). `firstPick` and `perPick`: the first pick of a draft
 * is worth `firstPick`, each later one `perPick` less, for `fresh` seasons after his draft. `perSeason`:
 * each credited season up to `seasonsMost`. `starts`: for a starter.
 */
export const FAME = { pay: 4.5, firstPick: 45, perPick: 1.2, fresh: 4, perSeason: 1.5, seasonsMost: 12, starts: 10 } as const;

const OFFSEASON_FROM = CALENDAR_PHASE_ORDER.indexOf("OFF_EVAL");
/** The season a day's moves are for: the one ahead once the season is over. */
export const seasonAhead = (at: CalendarStamp): number => at.season + (CALENDAR_PHASE_ORDER.indexOf(at.phase) >= OFFSEASON_FROM ? 1 : 0);

/** "Hale" of "Marcus Hale", "St. Clair Jr." of "Devon St. Clair Jr."; a one-word name is kept whole. */
export function lastNameOf(name: string): string {
  const cut = name.indexOf(" ");
  return cut < 0 ? name : name.slice(cut + 1);
}

const POSITION_WORD: Readonly<Record<Position, string>> = {
  QB: "quarterback", RB: "running back", FB: "fullback", WR: "wide receiver", TE: "tight end",
  LT: "left tackle", LG: "left guard", C: "center", RG: "right guard", RT: "right tackle",
  DE: "defensive end", DT: "defensive tackle", NT: "nose tackle", OLB: "outside linebacker", MLB: "middle linebacker", ILB: "inside linebacker",
  CB: "cornerback", FS: "free safety", SS: "strong safety", K: "kicker", P: "punter", LS: "long snapper",
};
/** "quarterback" for a QB. */
export const positionWord = (p: Position): string => POSITION_WORD[p];
/** What a headline may say of a man: his name, his position and his age that season. */
export const playerFacts = (book: Pick<PlayerBook, "ageIn">, man: Man, season: number): Facts =>
  ({ player: man.card.name, lastName: lastNameOf(man.card.name), position: positionWord(man.card.position), age: book.ageIn(man, season) });

/**
 * The line under a headline that doesn't say who its men are (ADR-111, amendment 1): "Right tackle Marcus Hale, Boston Comets",
 * "Left guards Marcus Hale and Troy Bragg, Boston Comets". Undefined when the headline has every man's whole name, position and team.
 * `team`: the story's own, for a man who is on none today.
 */
export function whoTheyAre(men: readonly Man[], headline: string, league: Pick<LeagueIndex, "team" | "teams">, team?: TeamId): string | undefined {
  const known = men.map((man) => {
    const on = man.team ?? team;
    return { name: man.card.name, position: positionWord(man.card.position), team: on === undefined ? undefined : league.team(on) };
  });
  /** Its nickname, or its city where no other team plays. */
  const names = (t: TeamEntry) => headline.includes(t.nickname) || (headline.includes(t.city) && [...league.teams.values()].filter((o) => o.city === t.city).length === 1);
  if (known.every((m) => headline.includes(m.name) && headline.toLowerCase().includes(m.position) && (m.team === undefined || names(m.team)))) return undefined;
  const teams = [...new Set(known.map((m) => m.team))];
  const line = teams.map((t) => {
    const its = known.filter((m) => m.team === t);
    const who = its.length > 1 && its.every((m) => m.position === its[0]!.position)
      ? `${its[0]!.position}s ${listed(its.map((m) => m.name))}`
      : listed(its.map((m) => `${m.position} ${m.name}`));
    return t === undefined ? who : `${who}, ${t.city} ${t.nickname}`;
  }).join("; ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** How a man leaves his team: cut, traded, his deal run out, or retired. */
export type How = "CUT" | "TRADED" | "EXPIRED" | "RETIRED";
/** A man off his team; `to`: the team that has him now, when it is the same news. */
export interface Leaving { readonly man: Man; readonly team: TeamId | undefined; readonly how: How; readonly to?: TeamId }

/** Who leaves his team by this event, read before the book takes it (his old place is still in it). */
export function whoLeaves(e: FranchiseEvent, book: Pick<PlayerBook, "man">): Leaving[] {
  switch (e.type) {
    case "CONTRACT_SIGNED": {
      const man = e.payload.kind === "PRACTICE_SQUAD" ? undefined : book.man(e.payload.player);
      return man?.team === undefined || man.team === e.payload.team ? [] : [{ man, team: man.team, how: "EXPIRED", to: e.payload.team }];
    }
    case "PLAYER_RELEASED":
    case "CONTRACT_EXPIRED": {
      const man = book.man(e.payload.player);
      return man === undefined || man.team !== e.payload.team ? [] : [{ man, team: man.team, how: e.type === "PLAYER_RELEASED" ? "CUT" : "EXPIRED" }];
    }
    case "WAIVER_CLAIMED": {
      const man = book.man(e.payload.player);
      return man?.team === undefined || man.team === e.payload.to ? [] : [{ man, team: man.team, how: "CUT", to: e.payload.to }];
    }
    case "TRADE_EXECUTED":
      return (e.payload.pieces ?? []).flatMap((p): Leaving[] => {
        const man = p.kind === "PLAYER" ? book.man(p.player) : undefined;
        return man === undefined ? [] : [{ man, team: p.from, how: "TRADED", to: p.to }];
      });
    case "PLAYER_RETIRED": {
      const man = book.man(e.payload.player);
      return man === undefined ? [] : [{ man, team: e.payload.team ?? man.team, how: "RETIRED" }];
    }
    default:
      return [];
  }
}

export interface PlayerBook {
  /** New cards, or newer ones for men already known; `season` is the season their ages are for. */
  meet(cards: readonly PlayerCard[], season: number): void;
  /** Read an event: moves on the wire, the depth chart, injuries. */
  take(event: FranchiseEvent, at: CalendarStamp): void;
  man(id: PlayerId): Man | undefined;
  /** Every man on a team today, in id order. */
  on(team: TeamId): Man[];
  /** His age in a season. */
  ageIn(man: Man, season: number): number;
  /** The seasons since his draft in a season (0: his first); an undrafted man's credited seasons. */
  yearsIn(man: Man, season: number): number;
  fame(man: Man, season: number): number;
}

/** `cap`: the salary cap of the cards' season, when it is known; later ones come by `CAP_SET`. */
export function createPlayerBook(cards: readonly PlayerCard[] = [], season = 0, cap?: number): PlayerBook {
  const men = new Map<string, Man>();
  /** The league's cap by season, off `CAP_SET`, to read a new deal's size. */
  const caps = new Map<number, number>(cap === undefined ? [] : [[season, cap]]);

  function meet(list: readonly PlayerCard[], when: number): void {
    for (const card of list) {
      const hurt = men.get(String(card.id))?.hurt;
      men.set(String(card.id), {
        card, met: when, starter: card.starter === true, retired: false,
        ...(card.team === undefined ? {} : { team: card.team }),
        ...(card.pay === undefined ? {} : { pay: card.pay }),
        ...(card.through === undefined ? {} : { through: card.through }),
        ...(hurt === undefined ? {} : { hurt }),
      });
    }
  }
  meet(cards, season);

  /** He is on this team from today (absent: on none); a starter's place does not come with him. */
  function move(m: Man, team: TeamId | undefined): void {
    if (m.team === team) return;
    if (team === undefined) delete m.team; else m.team = team;
    m.starter = false;
    delete m.standsIn;
  }
  const seasonsIn = (m: Man, when: number) => m.card.seasons + Math.max(0, when - m.met);
  const yearsIn = (m: Man, when: number) => (typeof m.card.draft === "object" ? when - m.card.draft.year : seasonsIn(m, when));

  return {
    meet,
    take(e, at) {
      const known = (id: PlayerId | undefined): Man | undefined => (id === undefined ? undefined : men.get(String(id)));
      switch (e.type) {
        case "CAP_SET":
          caps.set(e.payload.season, e.payload.cap);
          return;
        case "CONTRACT_SIGNED": {
          const { player, team, kind, years, value } = e.payload;
          const m = known(player);
          if (m === undefined || kind === "PRACTICE_SQUAD") return;
          move(m, team);
          // What his old deal paid says nothing about this one; a minimum deal, or one whose size the paper cannot tell, has no pay.
          delete m.pay;
          if (years === undefined || years < 1) return;
          m.through = seasonAhead(at) + years - 1;
          const cap = caps.get(seasonAhead(at));
          if (value !== undefined && cap !== undefined) m.pay = value / years / cap;
          return;
        }
        case "PLAYER_RELEASED":
        case "CONTRACT_EXPIRED": {
          const m = known(e.payload.player);
          if (m === undefined || m.team !== e.payload.team) return;
          move(m, undefined);
          delete m.through;
          return;
        }
        case "WAIVER_CLAIMED": {
          const m = known(e.payload.player);
          if (m !== undefined) move(m, e.payload.to);
          return;
        }
        case "TRADE_EXECUTED":
          for (const p of e.payload.pieces ?? []) {
            const m = p.kind === "PLAYER" ? known(p.player) : undefined;
            if (m !== undefined) move(m, p.to);
          }
          return;
        case "DRAFT_PICK_MADE": {
          const m = known(e.payload.player);
          if (m === undefined) return;
          move(m, e.payload.team);
          m.card = { ...m.card, draft: { year: seasonAhead(at), round: e.payload.round, pick: e.payload.overall ?? e.payload.pick } };
          return;
        }
        case "PLAYER_RETIRED": {
          const m = known(e.payload.player);
          if (m === undefined) return;
          move(m, undefined);
          m.retired = true;
          return;
        }
        case "INJURY_OCCURRED": {
          const m = known(e.payload.player);
          if (m !== undefined && e.payload.weeks > 0) m.hurt = { weeks: e.payload.weeks, since: at };
          return;
        }
        case "DEPTH_CHART_CHANGED": {
          const up = known(e.payload.up);
          const down = known(e.payload.down);
          delete up?.standsIn;
          delete down?.standsIn;
          // A starter whose place is only covered while he is hurt is still the starter.
          if (e.payload.situation === "INJURY_COVER") {
            if (up !== undefined) up.standsIn = true;
            return;
          }
          if (down !== undefined) down.starter = false;
          if (up !== undefined) up.starter = true;
          if (e.payload.situation === "STARTER_RETURNS") delete up?.hurt;
          if (e.payload.situation === "KEPT_AFTER_INJURY") delete down?.hurt;
          return;
        }
        case "POSITION_BATTLE_ENDED": {
          const m = known(e.payload.starter);
          if (m !== undefined) m.starter = true;
          return;
        }
        default:
          return;
      }
    },
    man: (id) => men.get(String(id)),
    on: (team) => [...men.values()].filter((m) => m.team === team).sort((a, b) => (String(a.card.id) < String(b.card.id) ? -1 : 1)),
    ageIn: (m, when) => m.card.age + (when - m.met),
    yearsIn,
    fame(m, when) {
      const pick = typeof m.card.draft === "object" && yearsIn(m, when) < FAME.fresh ? Math.max(0, FAME.firstPick - FAME.perPick * (m.card.draft.pick - 1)) : 0;
      const known = FAME.pay * 100 * (m.pay ?? 0) + pick + FAME.perSeason * Math.min(FAME.seasonsMost, seasonsIn(m, when)) + (m.starter ? FAME.starts : 0);
      return Math.max(0, Math.min(100, known));
    },
  };
}
