/**
 * WHAT THE PAPER KNOWS OF EACH MAN (ADR-100 step 3): the news desk's cards for a season's players, as the season's first
 * day finds them. All of it is public: his name, age and seasons, how he came into the league, his team, whether he starts,
 * and what his deal pays. No rating is on a card, and the desk is handed nothing else about a player.
 *
 * The season command plays no contracts, so a card never says when a deal runs out (`through`): a contract year is only a
 * story where deals do run out.
 */
import type { PlayerBio, PlayerContract, PlayerId, PlayerState, Position, Team, TeamId } from "@ff/contracts";
import { apyOfDeal } from "./careerCheck.js";
import { fieldedStarters } from "./playerChecks.js";

/** The shape the news desk reads (`createNewsDesk`'s `players`). */
export interface NewsCard {
  readonly id: PlayerId;
  readonly name: string;
  readonly position: Position;
  readonly age: number;
  readonly seasons: number;
  readonly draft: PlayerBio["draft"];
  readonly team?: TeamId;
  readonly starter?: boolean;
  /** A year of his deal, as a share of the cap. */
  readonly pay?: number;
}

export function newsCards(
  people: { readonly teams: readonly Team[]; readonly players: readonly PlayerState[] },
  money?: { readonly contracts: readonly PlayerContract[]; readonly cap: number },
): NewsCard[] {
  const team = new Map<string, TeamId>();
  for (const t of people.teams) for (const id of [...t.roster, ...(t.reserve ?? [])]) team.set(String(id), t.id);
  const starters = fieldedStarters(people.teams);
  const pay = new Map(money === undefined ? [] : money.contracts.filter((c) => c.kind !== "PRACTICE_SQUAD").map((c) => [String(c.player), apyOfDeal(c) / money.cap]));
  return people.players.filter((p) => p.bio.draft !== "PROSPECT").map((p) => {
    const id = String(p.bio.id), on = team.get(id), paid = pay.get(id);
    return {
      id: p.bio.id, name: p.bio.displayName, position: p.bio.position, age: p.bio.age, seasons: p.bio.creditedSeasons ?? 0, draft: p.bio.draft,
      ...(on === undefined ? {} : { team: on }), ...(starters.has(id) ? { starter: true } : {}), ...(paid === undefined ? {} : { pay: paid }),
    };
  });
}
