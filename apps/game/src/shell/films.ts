/**
 * The films of games, kept so that they can be watched again (ADR-109 D8): the host has them only until the game is closed.
 */
import type { GameId, GameView, TeamId } from "@ff/contracts";

export interface Film {
  key: string;
  view: GameView;
  /** What the final score meant for you; "" for a game that is not yours. */
  word: string;
}

interface Side {
  team: TeamId;
  score: number;
}
/** What a film goes by. The game's own id is the same in every franchise, so the two teams and the score are in it too. */
export const filmKey = (game: GameId, away: Side, home: Side): string => `${game} ${away.team} ${away.score} ${home.team} ${home.score}`;

const kept = new Map<string, Film>();
export const keptFilms = (): Promise<ReadonlySet<string>> => Promise.resolve(new Set(kept.keys()));
export const readFilm = (key: string): Promise<Film | undefined> => Promise.resolve(kept.get(key));
export const keepFilm = (film: Film): Promise<void> => {
  kept.set(film.key, film);
  return Promise.resolve();
};
