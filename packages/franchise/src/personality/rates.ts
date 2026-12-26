/**
 * ADR-102 §5 and §6 (build step 3): the sizes of the weekly mood step, the locker-room reading and the
 * coaches' acceptance. Every number is CHOSEN (provenance NONE) and checked by §11's marks (step 6); none
 * is fitted to a real count (no free table counts moods).
 */
import type { CalendarPhase, InjuryBand, PersonalityType, TeamDirection, TeamStance } from "@ff/contracts";

/** The random stream a coach's edge is drawn from, forked by his id (`room.ts` `drawEdge`). */
export const EDGE_STREAM = "franchise:personality:edge";

/** §5: each man's weekly mood move. */
export const WEEKLY_MOOD = {
  /**
   * Points of mood a week for each point of the needs' sum (each need's score, -1 to 1, times its
   * stage-weighted weight, about 1), before volatility: × (`volatilityBase` + volatility / 100), as the
   * depth chart's moves scale (`MORALE`).
   */
  rate: 5,
  volatilityBase: 0.5,
  /** Volatility read when a man has none. */
  typicalVolatility: 50,
  /** The share of his gap to his resting mood closed each week (a grievance whose cause is gone fades). */
  pull: 0.2,
  /** Every man's resting mood. */
  rest: 0,
  /** The winning score reads his team's last this-many games (regular season and playoffs), each win +1 and loss -1, over this. */
  lastGames: 4,
  /**
   * Winning hides grievances: every negative score is cut by `perWin` × the winning score, between 0 and
   * `most`, so three wins in four (and four) cut most of it and a .500 run or worse cuts nothing.
   */
  damper: { perWin: 1.5, most: 0.75 },
  /** Playing time: the share of his side's snaps his standing expects is `base` + `perStanding` × standing; the score is `gain` × (his share − that). */
  playingTime: { base: 0.25, perStanding: 0.7, gain: 2 },
  /**
   * Role clarity: each move of his spot (a depth-chart change naming him, or a battle he is in) adds 1 to
   * his churn, which halves (`keep`) each week; the score is `steady` − `perChurn` × churn, at least -1
   * (a steady role is no news: it adds nothing).
   */
  roleClarity: { keep: 0.5, steady: 0, perChurn: 0.5 },
  /**
   * Money (needs the contracts book): `gain` × (his place in his position's pay − his place in its talent),
   * places 0 (least) to 1 (most), between -1 and `most`; a contract year (his deal's last season) weighs it
   * `contractYear` times; a rookie deal in its first `rookieSeasons` seasons counts `rookie` of it.
   */
  money: { gain: 2, most: 0.5, contractYear: 1.5, rookie: 0.5, rookieSeasons: 2 },
  /** Coaching style: the style match with his head coach and with his side's coordinator (each -0.4 to 0.4), averaged, over this. */
  coachingStyle: { scale: 0.4 },
  /**
   * Loyalty: `base` + `perSeason` × his seasons here (at most `seasons`); a head coach he played under
   * leaving takes `lostCoach` off at once, fading to nothing over `lostWeeks` weeks.
   */
  loyalty: { base: 0, perSeason: 0.05, seasons: 4, lostCoach: 0.8, lostWeeks: 8 },
  /** The championship window: his team's stance (ADR-094) and course (ADR-081), added, between -1 and 1. */
  window: {
    stance: { BUY: 0.5, HOLD: 0, SELL: -0.6 } as Readonly<Record<TeamStance, number>>,
    direction: { CONTEND: 0.25, RETOOL: 0, REBUILD: -0.5 } as Readonly<Record<TeamDirection, number>>,
  },
  /** Positional competition: a teammate at his position picked in this season's draft in the first `rounds` rounds. */
  competition: { score: -0.6, rounds: 2 },
  /** Spite: his team's game against a team that released or traded him (needs the contracts book). */
  spite: { won: 1, tied: 0.25, lost: -0.5 },
  /** The room: last week's team reading over 100, times this (small, so the loop cannot run away). */
  room: 0.5,
  /**
   * An injury surfaces grievances: while he is out with an injury of these bands (four weeks or more) the
   * winning damper is off for him, his reach into the room is `reach` of itself, and body control adds a
   * weekly sour note, − body control / 100 × `sour`, at weight 1 (with rehab plans on, ADR-105 §6: none under a
   * plan he trusts, more in a rift, `REHAB.sour`).
   */
  injury: { bands: ["LONG", "MAJOR"] as readonly InjuryBand[], sour: 1, reach: 0.5 },
  /** A man's weekly moves are reported (`MORALE_CHANGED`, the sum since his last) once they add to this much either way. */
  report: 15,
  /** Mood's range (contracts `PlayerCondition`) and its places. */
  min: -100, max: 100, decimals: 2,
} as const;

/**
 * ADR-105 §9 (build step 1): mood out of the season, with `personalitySteps({ offseason: true })`. Every
 * number is CHOSEN (provenance NONE), checked by the behaviors note's checks (its step 9).
 */
export const OFFSEASON_MOOD = {
  /**
   * Last season's winning score, its damper and the room's last reading fade to nothing over these phases,
   * a share of `1 / their weeks` a week from the offseason's first: through the spring (the season's review,
   * free agency and the draft). From the rookies' weeks on, nothing of last season is read, and camp reads
   * its own room.
   */
  fadePhases: ["OFF_EVAL", "OFF_RESET_FA", "OFF_DRAFT"] as readonly CalendarPhase[],
  /** The phases the team is together in, out of the season: its room is read each week, as in the season. */
  together: ["TRAINING_CAMP", "PRESEASON"] as readonly CalendarPhase[],
  /**
   * Positional competition from a signing, out of the season: a teammate at his position in his first league
   * year with the team whose pay is at this place or above in his position's (0 least to 1 most), scored as a
   * high pick is. In the season his snaps and the depth chart carry it.
   */
  newcomerPayPlace: 2 / 3,
} as const;

/** §6.1 and §6.2: the weekly locker-room reading. */
export const ROOM = {
  /** Reach = 1 + leadership / 100 × standing × this (standing 0 to 1). */
  reachPerStanding: 3,
  /**
   * Standing (§3): `starter` for a man in his position's first places on the depth chart, `tenure` × his
   * seasons here over `seasons` (at most 1), `pay` for one of his team's `topPaid` best paid (needs the
   * contracts book).
   */
  standing: { starter: 0.5, tenure: 0.3, seasons: 5, pay: 0.2, topPaid: 10 },
  /**
   * A leader: reach this or more (a starter needs leadership 67, a starter in his fifth season among the
   * team's best paid 34). Step 6 moved it from 2.5, which read about one leader a team in the many-season
   * walk, to read about five, beside the six captains an NFL club may name (since 2007): at 2.5 a third of
   * lost rooms had no leader at all (ADR-102 §14, step 6).
   */
  leader: 2.0,
  /** His needs unmet: a leader whose mood is below `below` counts `weight` times. */
  soured: { below: -30, weight: 2 },
  /** A leader on a team that won `won` of its last four games, with his mood above `above`, counts `weight` times. */
  lifted: { above: 30, won: 3, weight: 2 },
  /**
   * Two strong voices: among men of reach `voices` or more, moods `gap` or more apart split the room, which
   * drops by `share` × (the gap − `from`), at most `most`.
   */
  split: { voices: 3, gap: 60, from: 40, share: 0.5, most: 40 },
  /** A reading is kept to this many places. */
  decimals: 1,
} as const;

/** §6.3: how fast a unit accepts its coach, or turns on him. */
export const ACCEPTANCE = {
  /**
   * Each week, with the winning score r (-1 to 1, the mood step's): winning, `win` × (`edgeBase` + edge /
   * 100) × r × (`steadyBase` − the unit's mean volatility / 100); losing, `lose` × (`edgeBase` + edge / 100)
   * × r × (`volatileBase` + its mean volatility / 100). So a high-edge coach is accepted faster while his
   * unit wins with steady men and turned on faster while it loses with volatile ones: a season of losing
   * turns a unit on a coach of edge 90 with volatile men, and not one of edge 30 with steady men.
   */
  win: 3, lose: 4, edgeBase: 0.5, steadyBase: 1.5, volatileBase: 0.5,
  /**
   * While the team loses, the leaders whose type clashes with the head coach's (style match at most
   * `clash`) pull the room against him: `push` × their share of the room's reach × how badly it loses (-r).
   */
  clash: -0.2, push: 10,
  /** The share of the way back to 0 each week, the range, and a turned unit (at or below `turned`). */
  pull: 0.1, limit: 100, turned: -50,
  decimals: 1,
} as const;

/**
 * ADR-102 P2: a coach's edge, drawn the first time the weekly step reads him (no coach carries one yet:
 * `PERSONALITY_SKILLS` are drawn by no hiring step), around his type's mean, kept in the step's memory.
 */
export const EDGE = {
  mean: { demanding: 65, fiery: 70, cerebral: 45, playersCoach: 30, quiet: 35 } as Readonly<Record<PersonalityType, number>>,
  sd: 12, min: 1, max: 99,
} as const;

/**
 * ADR-105 §4 (build step 2): camp stances, holdouts and hold-ins, with `personalitySteps({ holdouts: true })`.
 * The fines, the bonus a team may take back, a free agent's preseason pay and the lost accrued season are the
 * real deal's (REPORTED: the note's provenance, the 2020 labor deal's Articles 4, 8 and 42 as Over The Cap hosts
 * them); every other number is CHOSEN (provenance NONE), sized to the note's marks (§16) and checked at its
 * step 9.
 */
export const CAMP_STANCE = {
  /**
   * REPORTED (Article 42 §1(b) and Exhibit A): each day away from camp costs a veteran's deal $50,000 through
   * the 2025 league year and $60,000 from 2026, a rookie deal $40,000, then $45,000; each pair is [the last
   * league year it applies to, dollars]. Past 2030, the deal's last league year, 2030's stand (CHOSEN).
   */
  finePerDay: {
    veteran: [[2025, 50_000], [2030, 60_000]] as readonly (readonly [number, number])[],
    rookie: [[2025, 40_000], [2030, 45_000]] as readonly (readonly [number, number])[],
  },
  /**
   * REPORTED (Article 4 §9(a)): the share of the year's bonus money (its signing and option bonus shares and its
   * roster bonus) a team may take back from a holdout: none for `freeDays` days away or fewer, `first` on the
   * day after, `perDay` more each day after that, at most `most`. Not mandatory: a team takes it back from a
   * man who gives in, and leaves it when a new deal settles the stance (CHOSEN).
   */
  bonusBack: { freeDays: 5, first: 0.15, perDay: 0.01, most: 0.25 },
  /**
   * REPORTED: a man on a free agent's deal also loses a week's base salary (his base over the season's weeks) for
   * each preseason game he misses. Our preseason plays no games; its weeks stand for the real three (CHOSEN).
   */
  preseasonGames: 3,
  /** Free agency needs four accrued seasons (`cap/rules.ts` `RFA_SEASONS` + 1, REPORTED); a man short of them weighs the lost one most. */
  freeAgencySeasons: 4,
  /**
   * Taking a stance on camp's reporting day, a log-odds sum: `base` + `grievance` × his money grievance × his
   * leverage + `mood` × his unhappiness (−mood / 100, when below 0) + `volatility` × (volatility − 50) / 50 −
   * `bond` × his loyalty bond (the weekly loyalty score × his weight on loyalty, when above 0).
   *
   * His grievance is the larger of −(the weekly money score) and the log of his worth over his pay (at most
   * `gapMost`), × his weight on money (sheet × stage), × `WEEKLY_MOOD.money.contractYear` in his deal's last year
   * and × `yearBefore` the year before; a tagged man's is at least `tagged` × his weight on money (the tag is one
   * year, with no deal beyond it). The weekly score reads places among every deal at his position, so it barely
   * moves at the top of a position's pay, where real holdouts come from (a star paid like the fifteenth best is
   * at its 95th place against his 99th); the gap to his worth sees him. His worth is what his position pays men
   * of his talent (the pay at his place in its talent), less with age as the market's prices are (`ageFactorAt`).
   *
   * His leverage (§3: his standing and his worth at his position) is his place in his position's talent (0 to
   * 1), × `bench` when he is not among its starters, × his worth over the pay at the league's `worthPlace` place
   * among every deal (at most 1): a cheap position's best man has little to hold out for.
   *
   * All of it × what he stands to win (`stakeOf`, step 9): the raise in prospect, his worth over what his deal pays him a
   * year, against the same yardstick (the pay at the league's `worthPlace` place, about 5% of the cap), at most 1; a tagged
   * man's is whole, for the long deal the tag keeps from him. COUNTED: the 19 men of 2017 to 2025 whose camp stance won them
   * more years were after a raise of 2% of the cap at the least and 9% in the middle, by the deals they had and got. ×
   * `unwanted` when his team would give him neither a new deal nor a raise (`campWants` in the league year): his agent has
   * asked, and what is left to win is a trade or a change of heart. Where it would, × `unwanted` + the rest of it × the
   * chance that it talks at all before the first game (`table`): a team that can wait him out is a poor one to stand up to.
   * COUNTED: teams over .600 the season before had a stance every 3.5 camps, the rest one every 7.5. A tagged man's team
   * has said it wants him. And × `signed` by the seasons he has played under a deal he signed as a veteran (one, two; the
   * whole from three on): he agreed to it himself, and nobody reworks last year's deal. COUNTED (camps of 2017 to 2025, Over
   * The Cap's contracts on nflverse's rosters): of 1,000 men on such a deal at 2% of the cap a year or more, 2 took a stance
   * one season after signing it, 5 after two, 17 after three and 32 after that; part of that is the raise in prospect, which
   * grows as his pay ages.
   *
   * CHOSEN to land §16's 5 to 10 stances a camp on the stand-in league's walk (ADR-105 §19, step 2 and step 9).
   */
  take: {
    base: -2.6, grievance: 1.25, gapMost: 1.5, worthPlace: 0.95, mood: 1, volatility: 0.5, bond: 1.5, yearBefore: 1.25,
    bench: 0.25, tagged: 0.5, unwanted: 0.35, signed: [0.25, 0.5] as readonly number[],
  },
  /**
   * Holding out or holding in (Q10 a, the real rules), for a man not on a tag (who always stays away): the
   * chance he stays away, a log-odds sum: `base` + `volatility` × (volatility − 50) / 50 + `grievance` × his
   * grievance − `cost` × what staying away all camp would cost him over his pay a year (camp's fines, a free
   * agent's preseason pay, the most bonus his team may take back) − `accrued` when he is short of the accrued
   * seasons free agency needs (the lost season delays it). A rookie deal's fines are his team's to waive (not
   * mandatory, REPORTED), so he weighs `rookieFines` of them (CHOSEN). CHOSEN to land §16's 2 to 4 away a camp:
   * a well-paid veteran stays away more often than not, a cheap star on his rookie deal mostly holds in.
   */
  holdout: { base: 2, volatility: 0.5, grievance: 0.5, cost: 4, accrued: 2.5, rookieFines: 0.5 },
  /**
   * Giving in, each week his team waits: `base` + `fines` × his fines so far over his pay a year + `near` × the
   * share of camp gone (so a man holding in, with no fines, gives in as the first game nears).
   */
  giveIn: { base: -3.5, fines: 4, near: 1.5 },
  /**
   * His team's answer: it extends him at his price (the league year's `stanceExtensions`) when his ask is no more
   * than its value of him × (1 + `stretch` × the weeks the stance has stood, at most `most`): it gives a little
   * more each week he is not with it.
   */
  extend: { stretch: 0.06, most: 0.35 },
  /**
   * How soon his team talks (step 9): the chance each week that it comes to the table at all, a log-odds sum: `base` +
   * `record` × (its share of last season's games won − a half) + `course` by the one it set at the season-end meeting. A
   * team that won wants its star on the field now; one that lost holds his deal and can wait him out. COUNTED on the 52 real
   * stances of 2017 to 2025 (endings REPORTED, the clubs' records COUNTED): clubs over .600 the season before settled with 11
   * of 12 men on their rookie deals and all 8 on later ones; those from .400 to .600 with 5 of 8 and 2 of 7; those under .400
   * with 1 of 6 on their rookie deals. `course` is CHOSEN, the rest CHOSEN for that slope and §16's half settled.
   */
  table: { base: -0.6, record: 8, course: { CONTEND: 0.5, RETOOL: 0, REBUILD: -0.5 } as Readonly<Record<TeamDirection, number>> },
  /**
   * What it gives a man it would start who signed his deal as a veteran (step 9): years while the market's age rule would
   * still give them `youngFor` seasons on (a man on his first deal, two), since they come after the ones his deal has; past
   * that a raise for this season, no years added, from a team not set to rebuild. The real stances of 2017 to 2025 (endings
   * REPORTED, the deals COUNTED): of 26 men on their rookie deals, 24 of them 26 or younger, 17 got years added and none a
   * raise; of 16 on a second deal or later the one under 27 got years, and of the 15 from 28 up 9 got a raise and 1 got years.
   * The gap is his ask over what his deal pays him a year.
   * His team offers `from` of it + `step` a week the stance has stood + `importance` × (his leverage − 0.5); he takes `want`
   * of it − `ease` a week + `volatility` × (volatility − 50) / 50, never under `least`: they meet after three weeks or so,
   * near two thirds of the gap, a proud man's later. CHOSEN, but for who gives it and to whom.
   */
  raise: { youngFor: 6, from: 0.4, step: 0.1, importance: 0.3, want: 1, ease: 0.1, volatility: 0.2, least: 0.4 },
  /**
   * Shopping him instead of waiting (with the trade market on and its window open), each week he is not extended: a
   * log-odds `base` + `selling` on a team selling this season (never in camp, whose stance is last season's) +
   * `rebuild` on a rebuilding one − `importance` × his leverage + `weeks` × the weeks the stance has stood. A team that
   * shops him keeps shopping him, for less, since every GM knows (`TRADE_REQUEST.publicDiscount`). CHOSEN for a fifth
   * to a quarter of camp's stances, more on a rebuilding team: §16 marks 0 to 2 a camp ending in a trade (ESPN's two
   * trackers name one each, REPORTED).
   */
  shop: { base: -3.4, selling: 1.5, rebuild: 1, importance: 1, weeks: 0.15 },
  /** A stance settled by a deal lifts his mood `settled` points; one he lost sours it `lost` points, and his loyalty bond falls (`WEEKLY_MOOD.loyalty`'s fade). */
  mood: { settled: 15, lost: 15 },
} as const;

/**
 * ADR-105 §4.1 (step 2's second half, the owner's Q11 b): a holdout who goes on into the season. The real rules' amounts
 * are REPORTED; every other number is CHOSEN (provenance NONE) for §16's marks (0 to 2 a season league-wide, under one
 * on average, most over by the trade deadline, a tagged man sitting out a whole season rare; ADR-105 §19).
 */
export const SEASON_HOLDOUT = {
  /**
   * REPORTED (Article 4 §9(a)(ii)): away from camp into the season, a team may take back `firstGame` of what camp left
   * of the year's bonus money when he misses the first game, and past the `freeWeeks`th week `perWeek` of it for each
   * week missed after that, never more than all of it. As in camp, a team takes it from a man who gives in and leaves
   * it when a new deal settles the holdout (CHOSEN).
   */
  bonusBack: { firstGame: 0.25, freeWeeks: 4, perWeek: 1 / 17 },
  /**
   * REPORTED (Article 10 §15(a), and §14(b) for the transition tag): a tagged man who has not signed by the Tuesday
   * after the season's tenth week may not play that season, so that week's end is his last chance to give in.
   */
  tagWeek: 10,
  /**
   * Going on, weighed on camp's last day by staying away's own sum (`CAMP_STANCE.holdout`): `base` + `volatility` ×
   * (volatility − 50) / 50 + `grievance` × his money grievance − `cost` × what the season's first `weeks` weeks away
   * would cost him over his pay a year (a week's base salary each, and the bonus his team may take back) − `place` ×
   * (1 − his leverage), his place on the field: the less his team needs him, the likelier it plays another man
   * for good. A tagged man weighs no pay, since he has none until he signs, but `tagged`: no deal can come before the
   * season is over, so staying away wins him nothing but his health.
   */
  goOn: { base: 0.4, volatility: 0.5, grievance: 0.5, cost: 4, weeks: 4, place: 1, tagged: 3 },
  /**
   * Giving in, each week's end of the season while his team waits or shops him: `base` + `cost` × what the season has
   * cost him so far over his pay a year (the pay lost, and the bonus his team may take back beyond camp's; a tagged man
   * weighs none) + `near` × the weeks he has missed over `tagWeek`, at most 1 (the trade deadline falls a week before
   * it): past them no trade can come, and little season is left to play for.
   */
  giveIn: { base: -2.5, cost: 3, near: 1.5 },
  /** His price comes down as the season goes on without him: his ask less `perWeek` of itself a week missed, at most `most`. */
  ask: { perWeek: 0.05, most: 0.25 },
} as const;

/**
 * ADR-105 §5 (build step 3): trade requests, with `personalitySteps({ requests: true })`. Every number is CHOSEN
 * (provenance NONE) to land §16's marks on the stand-in league's walk (3 to 10 a season league-wide, most on
 * losing teams, a third or fewer ending in a trade that season; ADR-105 §19, step 3).
 */
export const TRADE_REQUEST = {
  /**
   * Who may ask: a man whose mood has sat below `line` for `weeks` straight weekly readings. His grievance by
   * need is kept each week he is read: each need's negative part of his week (−score, cut by the winning damper
   * as the mood's is, × his weight on it), added to `keep` × last week's, so a grievance that has stopped fades.
   */
  line: -30,
  weeks: 3,
  keep: 0.75,
  /**
   * The needs a team could change (§5), and when each counts: playing time, his role, a clash with his coach's
   * style, a successor drafted at his position, a head coach he followed gone (loyalty, while its fade runs),
   * a veteran's (`veteranAge` or older) championship window on a team that turned to selling or rebuilding,
   * and money with a camp stance ("pay me or trade me"). His cause is the largest of them.
   */
  causes: ["playingTime", "roleClarity", "coachingStyle", "positionalCompetition", "loyalty", "championshipWindow", "money"] as const,
  veteranAge: 29,
  /**
   * Asking, a log-odds sum: `base` + `grievance` × his grievance on the cause × (`floor` + (1 − `floor`) × his
   * leverage) + `mood` × his unhappiness (−mood / 100) + `volatility` × (volatility − 50) / 50 − `bond` × his
   * loyalty bond (as the camp stance reads it). His leverage is his place in his position's talent, × `bench`
   * off its starting lineup (the camp stance's), so a buried star asks more than a buried backup.
   */
  take: { base: -10.7, grievance: 1.5, floor: 0.15, bench: 0.5, mood: 2, volatility: 0.6, bond: 1.5 },
  /**
   * A request starts private and goes public with his volatility: each week's end it stands unsettled, a
   * log-odds `base` + `volatility` × (volatility − 50) / 50; and surely once it has stood `afterWeeks` weeks with
   * no deal (the press finds out).
   */
  public: { base: -2.5, volatility: 1.5, afterWeeks: 6 },
  /**
   * His team's answer (GM), on the day he asks and each week's end while it stands with the trade window open:
   * a cause that can move (`talkable`) gets one talk first (the head coach's); then shop him or refuse, shopping
   * a log-odds `base` + `selling` on a selling team + `rebuild` on a rebuilding one − `importance` × his
   * leverage + `weeks` × the weeks it has stood + `public` once it is public. A team that shops him keeps
   * shopping him.
   */
  talkable: ["playingTime", "roleClarity"] as const,
  answer: { base: -1, selling: 1.5, rebuild: 1, importance: 2.5, weeks: 0.2, public: 1 },
  /**
   * The talk works by the head coach's `motivation` and `culture` (each 1 to 99), a log-odds `base` +
   * `motivation` × (motivation − 50) / 50 + `culture` × (culture − 50) / 50 − `volatility` × (volatility − 50) / 50.
   * One that works settles the cause: a man asking for playing time is promised it (`promise` points on the
   * head coach's view of him in the depth chart, until the season's end or he leaves), a man unsure of his role
   * gets a clear one (his role churn cleared); either way he withdraws, his mood lifted `lift` points.
   */
  talk: { base: -0.5, motivation: 1, culture: 0.75, volatility: 0.5, promise: 3, lift: 10 },
  /** Refused, he stays: his mood slides `slide` points a week (× his volatility's scale) while the request stands. */
  refused: { slide: 2 },
  /** He withdraws once his mood is back above `line` + `margin`. */
  withdraw: { margin: 10 },
  /** Q12 a: a public request lowers his price: his team's keep value of him less this share of itself. */
  publicDiscount: 0.25,
  /**
   * A team shopping a man who asked out calls more: this much on its weight when the market draws a trade day's
   * callers (`CALLER_WEIGHT`: 2 a selling or buying team, 1 a holding one), so the league's calls stay the real
   * timing's and his team makes more of them; and when it calls, it shops him first.
   */
  callerWeight: 4,
} as const;

/**
 * ADR-105 §6 (build step 4): rehab plans and rifts, with `personalitySteps({ rehab: true })`. The fines are the real
 * deal's (REPORTED: the 2020 labor deal's Article 42 as Over The Cap hosts it); every other number is CHOSEN
 * (provenance NONE), sized to §16's mark (1 to 4 rifts a season league-wide) on the stand-in league's walk
 * (ADR-105 §19, step 4).
 */
export const REHAB = {
  /** An injury that keeps him out this many weeks or more, its length known the day it happens. */
  weeks: 4,
  /**
   * He doubts the team's diagnosis: a chance of `chance` × his weight on facilities and medical (his sheet's), and
   * `again` more when he has been hurt the same way before (the same doctors cleared him). Every team's doctors read
   * alike until teams have a medical staff to rate.
   */
  doubt: { chance: 0.12, again: 0.12 },
  /**
   * Going his own way, a log-odds sum: `base` + `control` × (body control − 50) / 50 + `mood` × his unhappiness
   * (−mood / 100, when below 0) + `doubt` when he doubts the diagnosis − `bond` × his loyalty bond (the weekly loyalty
   * score × his weight on loyalty, when above 0).
   */
  own: { base: -6.2, control: 4, mood: 3, doubt: 2.5, bond: 1.5 },
  /**
   * Otherwise he takes a shared plan, his own people beside the team's, with a chance rising from none at body control
   * `from` to all at `to`; else the team's plan.
   */
  shared: { from: 30, to: 70 },
  /** The weeks later than the team's date each plan brings him back, whole weeks from the first to the second, each alike. */
  later: { shared: [0, 1], agreed: [0, 2], rift: [1, 4] } as Readonly<Record<"shared" | "agreed" | "rift", readonly [number, number]>>,
  /**
   * His team's answer (COACH, the day he goes his own way): agreeing to his plan, a log-odds `base` + `culture` × (the
   * head coach's culture − 50) / 50 − `edge` × (his edge − 50) / 50 + `importance` × the man's leverage (his place in
   * his position's talent, × `bench` off its starting lineup) + `noGames` when none of the weeks a rift could add
   * would cost a regular-season game − `race` on a team buying this season, which wants him back on its date.
   */
  agree: { base: -0.75, culture: 1, edge: 1, importance: 1, bench: 0.5, noGames: 1.5, race: 0.75 },
  /**
   * An insisting team presses him at its first `weeks` weeks' ends (every such injury has that many before its date):
   * it fines him, and he may give in, a log-odds `base` − `control` × (body control − 50) / 50 − `mood` × his
   * unhappiness − `volatility` × (volatility − 50) / 50 + `bond` × his loyalty bond + `fines` × his fines so far over
   * a week's pay. After them neither moves.
   */
  press: { weeks: 3, base: -1, control: 1, mood: 2, volatility: 1, bond: 1.5, fines: 0.5 },
  /**
   * REPORTED (Article 42 §1(b)(xii) and its Exhibit A): the most a team may fine a man for a material failure to follow
   * its doctors' rehab program, by league year ([the last league year it applies to, dollars]; past 2030, the deal's
   * last, 2030's stand, CHOSEN), and (§1(a)) the share of it a first, second and third offense may cost. The deal also
   * lets him follow the reasonable advice of a second doctor of his own (Article 39 §6), whom the team then cannot
   * fine: `backed` is the share of rifts such advice stands behind (CHOSEN).
   */
  fine: {
    most: [
      [2021, 14_650], [2022, 15_090], [2023, 15_543], [2024, 16_009], [2025, 16_489], [2026, 16_984], [2027, 17_494], [2028, 18_019],
      [2029, 18_560], [2030, 19_117],
    ] as readonly (readonly [number, number])[],
    share: [0.4, 0.7, 1] as readonly number[],
    backed: 2 / 3,
  },
  /**
   * A rift goes public with his volatility, each week's end a log-odds `base` + `volatility` × (volatility − 50) / 50,
   * and surely the week the team's date passes without him. An agreed plan stays between them.
   */
  public: { base: -2, volatility: 1.5 },
  /** In a rift the weekly sour note of an injury (`injurySour`) counts this many times; under a plan he trusts (shared, or his own agreed to) it stops. */
  sour: 2,
  /**
   * His team's read of him after a rift, for the rest of the season and the next `seasons`: his points over the
   * replacement grade count for `weeks` fewer weeks of a season (a rift's usual delay), more or less by his GM's
   * tolerance for men who trust their own doctors (`tolerance`: half as much again at 0, half as much at 100); and its
   * ties to him fall away when it weighs a trade.
   */
  read: { weeks: 2.5, seasons: 1, tolerance: 0.5 },
  /** His team agreeing to his plan lifts his mood `agreed` points; giving in sours it `gaveIn`. */
  mood: { agreed: 10, gaveIn: 10 },
} as const;

/**
 * ADR-105 §7 (build step 5): who stops, and the retirement watch, with `personalitySteps({ retirement: true })` on top of
 * retiring by his own choice (`players/retirement.ts`). Every number is CHOSEN (provenance NONE). Who is heard, how many
 * go and when they decide are sized on the stand-in league's walk (ADR-105 §19, step 5) against one real offseason's list
 * of men heard weighing it (ADR-105's facts: 16 men, 13 of them 31 or older and 2 under 30, 11 of whom played on). The
 * rest are guesses.
 */
export const RETIREMENT_WATCH = {
  /**
   * Who stops: at every own-choice moment his log-odds move by `identity` × (50 − football identity) / 50 + `mood` × his
   * unhappiness (−mood / 100, when below 0), and one shift per age band and role holds each group's mean chance
   * (`pushEach`), so as many men go as without it.
   */
  lean: { identity: 1.5, mood: 1 },
  /**
   * People hear a man weighing it with a chance `rate` × his own chance of going this year, never more than `most`:
   * all of that at `asked.to` and older, down to `asked.least` of it at `asked.from` and younger (everybody asks a
   * veteran about next year, and hardly anybody a young man, whose retirement comes as a surprise), and by his place in
   * his position's talent: none of it at `standing.from`, all of it for the best (reporters ask about good players).
   */
  open: { rate: 3.5, asked: { from: 29, to: 32, least: 0.1 }, standing: { from: 0.5, to: 1 }, most: 0.8 },
  /** Heard weighing it, he is likelier to go: this on his log-odds, in the same groups. */
  heard: 3,
  /**
   * His GM's answer, the same day: a talk (rest, and an early word about his part), a log-odds `base` + `importance` ×
   * his leverage (his place in his position's talent, × `bench` off its starting lineup) + `contend` on a team set to
   * contend − `rebuild` on one set to rebuild; else his team plans for his exit.
   */
  answer: { base: -0.5, importance: 2, bench: 0.5, contend: 0.5, rebuild: 1 },
  /**
   * The talk takes up to `most` off his log-odds, by how it goes: `base` + `motivation` × (his head coach's motivation −
   * 50) / 50 + `culture` × (culture − 50) / 50 + `bond` × his loyalty bond, kept to 0 and 1. It lifts his mood `lift` points.
   */
  talk: { most: 2, base: 0.5, motivation: 0.25, culture: 0.25, bond: 0.25, lift: 10 },
  /** What the talk costs: back on that team, he practices this share of camp. */
  rest: 0.5,
  /** Until he decides, a team that has not talked to him counts his points over the replacement grade less this share: about how often such men do go. */
  leaving: 0.3,
  /** Still playing after a moment has passed, he says he is back with this chance (after the first moment, after the second); by camp's first day everybody has. */
  back: [0.1, 0.55],
} as const;

/**
 * ADR-105 §8 (build step 6): what a team offers a man beside its money, with `runSeason`'s `personality.signings`
 * (`offers.ts`): each need's score, -1 (unmet) to 1 (met), which `offerWorth` weighs by his sheet inside its 25% reach.
 * A score of 1 on a need of weight 1 is worth about 5% of an offer. `calls` is the team's half of it.
 *
 * COUNTED (ADR-105 §19, step 6: the 2,665 real deals of $2 million or more a year, in 2026 money, that free agents
 * signed with a new team in 2013-26, Over The Cap's deals joined to nflverse's rosters and nfldata's games): a team
 * whose head coach he had played under signed him 2.3 times as often as another team with as many signings that spring,
 * 2.9 times where the coach had moved to it since and 1.7 where it was the old club with the coach still there; each
 * doubling of the men on its roster he had played with, 1.12 times; a division rival of the team that had cut him, 1.4
 * times, and of the team whose deal with him ran out, 1.16 times; a former club without its old coach was no likelier than
 * any other. The reunion's and the rivals' sizes and `calls` were fitted together, so that with both halves on the
 * stand-in league shows those numbers. They are not in the count's proportions: a small tie settles many near-equal calls,
 * so a rival needs less than his share of a coach's. Every other number is CHOSEN, among them the push away from the team
 * that let him go (`spite.letGo`) and a coordinator's pull (no count has the coordinators; it comes out at about half a
 * head coach's).
 */
export const SIGNING = {
  /**
   * Co-star gravity: `each` for each man there in the best 5% of his own position on the league's rosters (at place
   * `place` or above, 0 to 1), whatever the position; the other way around for a man who wants to be the centerpiece:
   * his own production is a top need of his (`topNeed` or more on his sheet) and co-stars are not.
   */
  coStars: { place: 0.95, each: 0.15, topNeed: 1.5 },
  /**
   * How the team is run: `record` × (its mean win share over its last `seasons` finished seasons − 0.5) − `change` for
   * each time it has changed its head coach or its GM since the first of them.
   */
  orgCompetence: { seasons: 3, record: 2, change: 0.15 },
  /**
   * Positional competition: his path to a job there, 1 for an open seat or a starter `points` or more below him today,
   * -1 for one as far above him; a competitor (his football identity above `from`, all of it at `to`) wants the fight
   * instead: best where he would have to win the job from his equal, nothing where it is his for the asking.
   */
  competition: { points: 8, from: 50, to: 100 },
  /**
   * Reunion: a head coach there who has coached him (as his head coach or his side's coordinator); his side's coordinator
   * there who has; `oldClub` of either when he had him at that same club, which has let the man go since; and the men on its
   * roster he has played with, a doubling at a time.
   */
  reunion: { headCoach: 1, coordinator: 0.3, oldClub: 0.5, perDoubling: 0.115 },
  /** Spite: the team that let him go (released or traded him) itself, and a division rival of it; `ranOut`, a rival of the team whose deal with him ran out. */
  spite: { letGo: -0.3, rival: 0.16, ranOut: 0.06 },
  /**
   * The team's half: a coach asks for the men he has had, players for their old teammates, and a rival knows a man from two
   * games a year. When a team picks which free agent to call first, a man it has such ties to counts as helping it this
   * share more for each point of them: what `reunion` says of him there, each tie on top of the others and not held to 1,
   * and its rival's pull; the team he has just left too, less if it let him go. Whom it calls first is all it moves: what
   * the team thinks he is worth, and what it would pay, are as they were.
   */
  calls: 0.75,
} as const;

/**
 * ADR-105 §8 (build step 6): how each GM knows the men of the league when he weighs their character by his tolerances,
 * with `runSeason`'s `personality.tolerances` (`character.ts`). The kinds of trouble, the lines, the marks and a team's own
 * scouts are the draft's (`CHARACTER`, `../draft/character.ts`). CHOSEN, every number.
 */
export const LEAGUE_CHARACTER = {
  /**
   * What the whole league has heard of him: one lasting measurement of his ratings, as blurry for a rookie as the draft's
   * public read of a prospect (`CHARACTER.read.public`) and sharper with the years, its error over the square root of
   * 1 + his seasons in the league / `seasons` (a man with 6 has half a rookie's).
   */
  reputation: { seasons: 2 },
  /**
   * What a public stance says of him to the teams that do not know him: one more measurement of one rating, `reads` with
   * an error of `sd` (1 SD), for the league year he took it in and `stays` more. A hold-in says nothing (he is at work),
   * nor does thinking about retiring.
   */
  stances: {
    HOLDOUT: { rating: "volatility", reads: 70, sd: 14 },
    TRADE_REQUEST: { rating: "volatility", reads: 80, sd: 10 },
    OWN_REHAB: { rating: "bodyControl", reads: 90, sd: 10 },
  },
  stays: 1,
  /** Grade points off a man of another team, or of none, who is off a GM's list, so nothing his team does wants him. */
  off: 100,
} as const;

/**
 * ADR-105 §10.1 (build step 7): players against an assistant, and coordinators let go in season
 * (`personalitySteps({ complaints: true })`, `complaints.ts`). `tells` is COUNTED. `behind`, `answer.left` and `unasked` are
 * FITTED to the real count: 2.3 coordinators a season let go by their head coaches in 2013-25, seven in ten of them on
 * offense, half by week 10 (ADR-105 §19). Every other number is CHOSEN.
 */
export const COMPLAINT = {
  /** A unit has rejected its coordinator once its acceptance of him sits at `line` or below for `weeks` weekly readings in a row. */
  line: -12,
  weeks: 3,
  /**
   * How many games a unit's points a game must cover before half of its gap to the league is its own. COUNTED: nfldata's games,
   * regular seasons 2013-25, 416 team-seasons: 7 for the points a team scores, 18 for the points it allows.
   */
  tells: { OC: 7, DC: 18 },
  /** It plays below its men: as far as its games can tell, its place in the league by points is this much worse than theirs (0.2 is six places of 32). */
  behind: 0.2,
  /** A leader (reach `ROOM.leader` or more) who has soured: his own mood below this. */
  leader: 0,
  /** With a case, the chance a week that each such leader goes. */
  go: 0.25,
  /** After an answer they do not go again for this many weeks. */
  again: 4,
  /**
   * The head coach's answer, in log-odds, as `giveUpChance` reads it: `base`, `asked` more when his players ask, `heat` for a
   * head coach sure to be fired, `edge` off for the hardest man, `short` for a whole league's places, `worth` off for each
   * 10 points the man is better at the job than his stand-in, `left` from none to all of the season still to come. `trust`:
   * how much more that read of the man counts with the best judge of people (and less with the worst, who goes by the record,
   * his own seat and what his players say). `share`: his error on the man, of an interviewer's; `stranger`: the seat's score
   * with no assistant to take over.
   */
  answer: { base: -2, asked: 1, heat: 2, edge: 1, short: 4, worth: 1, trust: 1, left: 3, share: 0.5, stranger: 45 },
  /** Nobody asking: only a unit this far below its men, at `scale` of the same chance a week. */
  unasked: { short: 0.25, scale: 0.15 },
  /** What the answer does to the mood of each man who went: `heard` when the coordinator goes, `unheard` when he is backed. */
  heard: 5,
  unheard: -8,
} as const;

/**
 * ADR-105 §11 (its build step 10): off-field marks. COUNTED: nflverse's weekly rosters, 2020 to 2025 (men with a team who
 * missed regular-season games), each man's reason REPORTED from news reports. The rest CHOSEN.
 */
export const OFF_FIELD = {
  /** Each man's hidden risk, rolled once on his own stream, whoever he is (Q2 a, Q4 b): mean and spread, 1 to 99. */
  risk: { mean: 40, sd: 18 },
  /**
   * How much a point of it matters, in the log of his rate. Read off the men suspended twice: a man once suspended was
   * suspended again about eight times as often as the rest (3 times in his next 106 seasons, so a rough number).
   */
  perPoint: 0.08,
  /** Marks a season for every 1,000 men with a team, a typical man's risk averaged over the league's. */
  rate: {
    /** Arrests and citations: about 38 a year in the league since 2015 (REPORTED, a newspaper's count to 2018), fewer lately: 30. */
    LEGAL_TROUBLE: 12.5,
    /** The league's two drug policies, drink-driving aside (that is trouble with the law): 5.8 men a season. */
    DRUG_POLICY: 2.4,
    /** One a season (12 men in 2018 to 2025, ten of them in one spring). */
    GAMBLING: 0.4,
  },
  /** A drug-policy mark's age: the rate rises by this much of its log a year around `age` (1.1, 1.9 and 3.4 of 1,000 men under 25, 25 to 28, 29 or older). */
  drugAge: { perYear: 0.145, age: 27, from: 21, to: 34 },
  /** How grave a matter with the law is, 0 to 1, evenly spread: the league suspends for the gravest (4.5 of the 30 a season). */
  suspendedFrom: 0.85,
  /** The weeks before the league rules on it. */
  ruling: [4, 30] as const,
  /** Games by kind: cumulative shares (COUNTED: 27 matters with the law, 35 drug-policy ones). */
  games: {
    LEGAL_TROUBLE: [[1, 0.11], [2, 0.22], [3, 0.63], [4, 0.7], [5, 0.78], [6, 0.93], [8, 0.97], [11, 1]],
    DRUG_POLICY: [[2, 0.28], [4, 0.4], [6, 1]],
    /** 0 stands for "indefinitely": a whole season's games (4 of the 6). */
    GAMBLING: [[4, 0.33], [0, 1]],
    /** His own team's (COUNTED: six of 1 game, three of 3). */
    TEAM_CONDUCT: [[1, 0.67], [3, 1]],
  } as const,
  /** A second drug-policy suspension is a season's games (REPORTED: the policy on performance drugs since 2020). */
  secondDrug: 17,
  /** How grave the public and the other teams hold each kind to be, 0 to 1; trouble with the law is as grave as it is. */
  grave: { DRUG_POLICY: 0.35, GAMBLING: 0.6, TEAM_CONDUCT: 0.25 },
  /**
   * His GM's answer to trouble with the law, the day it comes out: the log-odds he lets him go. More the graver it is, for
   * each mark before it and the likelier he reads the next one to be (`risk`, each 50 points past the typical man); less for a
   * man he needs (`importance`, 0 to 1) and the more he tolerates (-1 to 1).
   */
  answer: { base: -2.6, grave: 3, before: 0.5, risk: 1.5, importance: 3, tolerance: 1.2 },
  /**
   * How a team reads a man's risk: as the draft's teams read a prospect's character (the typical man, the league's word and
   * its own scouts', `LEAGUE_CHARACTER`), and by each mark he has, which says he is at `from` and `grave` more for its
   * gravity, with an error of `sd` that grows by `fades` of itself a season. Its own man it knows twice as well (`own`).
   */
  read: { from: 50, grave: 40, sd: 14, fades: 0.25, own: 0.5 },
  /** With the GMs' tolerances outside the draft: the middle GM's line for it, about the league's 97th percentile, as `CHARACTER.lines`. */
  line: 74,
  /**
   * His own team suspends him: each week of the regular season, a man whose mood sits below `line`. More for each 100
   * points below it and each 50 of volatility past the middle, and once the season is lost (COUNTED: eight of the nine real
   * ones came in week 13 or later).
   */
  conduct: { line: -30, base: -10, mood: 3, volatility: 1, lost: 1.5 },
  /** What it does to his mood: his team stands by him, lets him go, or suspends him itself. */
  mood: { stoodBy: 6, letGo: -10, suspended: -6 },
} as const;
