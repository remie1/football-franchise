/**
 * THE PLAYERS WHO ACT, IN THE NEWS (ADR-100 step 3's second half): ADR-105's stances, told from the day
 * people hear of them to the day they end.
 *
 *  - `CAMP_HOLDOUT`: a man stays away from camp, or reports and will not practice, until he has a new deal.
 *  - `TRADE_DEMAND`: a man asks out, a veteran whose team drafted his heir (`SUCCESSOR`) among them.
 *  - `REHAB_RIFT`: a man hurt for a month or more heals his own way, with his team's blessing or against it.
 *  - `RETIREMENT_WATCH`: a well-known veteran thinks about stopping. It takes over his `LAST_RIDE`.
 *
 * The paper prints only what is out. A trade request or a rehab of his own starts in private (`public: false`),
 * and until it comes out nothing is written of it, its answer or its end; the answer it got in private is
 * remembered and tells the story right once it is out.
 *
 * How much: these acts are rare (ADR-105 §16: 5 to 10 camp stances, 3 to 10 public requests and 1 to 4 rifts a
 * season in the whole league), so each is a story of its own whoever the man is, one per man and kind, and its heat
 * is at least `ACT_HEAT`. A retirement watch is told of men the readers know (`KNOWN`), as a last ride is.
 *
 * Every number here is CHOSEN and checked at step 6.
 */
import type { FranchiseEvent, NeedId, PlayerId, PlayerStance, StorylineState, TeamId } from "@ff/contracts";
import type { LeagueIndex } from "../news/league.js";
import { lastNameOf, playerFacts, seasonAhead, type Man, type PlayerBook } from "../news/players.js";
import { moneyWord, type Facts } from "../news/words.js";
import { KNOWN, type Ledger } from "./players.js";

export const ACT_TEMPLATES = ["CAMP_HOLDOUT", "TRADE_DEMAND", "REHAB_RIFT", "RETIREMENT_WATCH"] as const;
export type ActTemplate = (typeof ACT_TEMPLATES)[number];

/** The least heat of each act: what he did is news even when nobody knew his name. */
export const ACT_HEAT = { holdOut: 55, holdIn: 45, tradeDemand: 45, rehab: 35 } as const;

const TEMPLATE_OF: Readonly<Record<PlayerStance, ActTemplate>> = {
  HOLDOUT: "CAMP_HOLDOUT", HOLD_IN: "CAMP_HOLDOUT", TRADE_REQUEST: "TRADE_DEMAND", OWN_REHAB: "REHAB_RIFT", RETIREMENT_WATCH: "RETIREMENT_WATCH",
};
/** What a man who asks out wants, by the need behind it: the ball, a winner, or his money. The rest just want out. */
const WANTS: Readonly<Partial<Record<NeedId, string>>> = {
  playingTime: "wantsToPlay", production: "wantsToPlay", roleClarity: "wantsToPlay", positionalCompetition: "wantsToPlay",
  winning: "wantsToWin", championshipWindow: "wantsToWin",
  money: "payMe",
};

type Taken = Extract<FranchiseEvent, { type: "PLAYER_STANCE_TAKEN" }>["payload"];
type Answered = Extract<FranchiseEvent, { type: "STANCE_ANSWERED" }>["payload"];
type Ended = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>["payload"];

export interface ActStories {
  take(event: FranchiseEvent): void;
  close(ledger: Ledger): void;
}

export function createActStories(book: PlayerBook, league: LeagueIndex): ActStories {
  /** The week's stances in the order they came. */
  let week: (Taken | Answered | Ended)[] = [];
  let opening = false;
  /** His team's last answer to each stance, kept while it is still private. */
  const answers = new Map<string, Answered["answer"]>();
  const keyOf = (x: { player: PlayerId; stance: PlayerStance }) => `${String(x.player)}/${x.stance}`;

  return {
    take(e) {
      if (e.type === "PLAYER_STANCE_TAKEN" || e.type === "STANCE_ANSWERED" || e.type === "PLAYER_STANCE_ENDED") week.push(e.payload);
      if (e.type === "CALENDAR_PHASE_ENTERED" && e.payload.phase === "REGULAR_SEASON") opening = true;
    },

    close(l) {
      const acts = week;
      const started = opening;
      week = [];
      opening = false;
      const season = seasonAhead(l.at);
      const fame = (m: Man) => book.fame(m, season);
      const who = (m: Man): Facts => playerFacts(book, m, season);
      const elsewhere = (team: TeamId): Facts => ({ newTeam: league.team(team).nickname, newCity: league.team(team).city });
      const of = (template: ActTemplate, id: PlayerId) => l.live(template).find((s) => s.cast.players[0] === id);

      for (const act of acts) {
        const man = book.man(act.player);
        if (man === undefined) continue;
        const template = TEMPLATE_OF[act.stance];
        const story = of(template, act.player);
        if ("cause" in act) {
          if (!act.public || story !== undefined) continue;
          if (act.stance === "RETIREMENT_WATCH") {
            if (fame(man) < (l.isFocus(act.team) ? KNOWN.focus : KNOWN.other)) continue;
            for (const s of l.live("LAST_RIDE")) if (s.cast.players[0] === act.player) l.end(s, "hisCall", false);
          }
          const [stage, least] = opens(act);
          const heir = stage === "wantsToPlay" ? heirTo(act.player) : undefined;
          l.open({
            template, teams: [act.team], players: [act.player], stage: heir === undefined ? stage : "heirBehind", heat: Math.max(least, fame(man)), headline: true,
            facts: { ...who(man), ...(heir === undefined ? {} : { other: heir.card.name, otherLast: lastNameOf(heir.card.name) }) },
          });
        } else if ("answer" in act) {
          answers.set(keyOf(act), act.answer);
          if (story === undefined) continue;
          if (act.answer === "SHOP" && story.stage !== "shopped") l.move(story, "shopped", true, who(man));
          else if (act.answer === "REFUSE" && story.stage !== "notForSale") l.move(story, "notForSale", true, who(man));
          else if (act.answer === "INSIST" && story.stage !== "rift") l.move(story, "rift", true, who(man));
        } else {
          answers.delete(keyOf(act));
          if (story !== undefined) ends(l, story, act, man);
        }
      }
      // The games start, and he is still away.
      if (started) {
        for (const s of l.live("CAMP_HOLDOUT")) {
          const man = s.cast.players[0] === undefined ? undefined : book.man(s.cast.players[0]);
          if (man !== undefined && s.stage !== "holdIn" && s.stage !== "missesGames") l.move(s, "missesGames", true, who(man));
        }
      }

      /** The man his team drafted to follow him. */
      function heirTo(id: PlayerId): Man | undefined {
        const heir = l.live("SUCCESSOR").find((s) => s.cast.players[0] === id)?.cast.players[1];
        return heir === undefined ? undefined : book.man(heir);
      }

      function opens(act: Taken): [stage: string, least: number] {
        switch (act.stance) {
          case "HOLDOUT": return ["holdOut", ACT_HEAT.holdOut];
          case "HOLD_IN": return ["holdIn", ACT_HEAT.holdIn];
          case "TRADE_REQUEST": return [WANTS[act.cause] ?? "asksOut", ACT_HEAT.tradeDemand];
          case "OWN_REHAB": return [answers.get(keyOf(act)) === "INSIST" ? "rift" : "ownWay", ACT_HEAT.rehab];
          case "RETIREMENT_WATCH": return ["thinking", 0];
        }
      }

      function ends(ledger: Ledger, s: StorylineState, act: Ended, man: Man): void {
        const f = who(man);
        const team = s.cast.teams[0]!;
        const gone = man.team === undefined || man.team === team ? undefined : elsewhere(man.team);
        const away = act.stance === "HOLDOUT";
        switch (act.how) {
          case "DEAL":
            // A veteran whose deal was up may sign elsewhere; the rest settle with their own team.
            if (gone !== undefined) return ledger.end(s, "newTeam", true, { ...f, ...gone });
            return ledger.end(s, s.template === "RETIREMENT_WATCH" ? "oneMore" : "paid", true, f);
          case "TRADED":
            return ledger.end(s, "traded", gone !== undefined && s.template !== "RETIREMENT_WATCH", { ...f, ...gone });
          case "GAVE_IN":
            if ((act.fines ?? 0) > 0) return ledger.end(s, "gaveInFined", true, { ...f, fines: moneyWord(act.fines!) });
            return ledger.end(s, "gaveIn", true, f);
          case "WITHDRAWN":
            return ledger.end(s, s.template === "RETIREMENT_WATCH" ? "oneMore" : "withdrawn", true, f);
          case "BACK":
            return ledger.end(s, "back", s.stage === "rift", f);
          case "RETIRED":
            return ledger.end(s, "hungItUp", true, f);
          case "RELEASED":
            return ledger.end(s, "released", true, f);
          case "SEASON_END":
            return ledger.end(s, away ? "satOut" : "seasonOver", away, f);
          case "FIRST_GAME":
            return ledger.end(s, "plays", false, f);
        }
      }
    },
  };
}
