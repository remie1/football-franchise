/**
 * `pnpm --filter @ff/calibration cap-check -- --league <file> [--seed <seed>] [--seasons 5] [--out <file>] [--development] [--injuries] [--personality] [--holdouts] [--trade-requests] [--rehab-plans] [--whole-sheet] [--gm-tolerances] [--unit-complaints] [--presidents-hand] [--off-field] [--market-prices offers] [--tape] [--street-market] [--squad-veterans] [--ahead-seasons] [--ahead-rookie-deals] [--injured-reserve] [--asks-from-bidders] [--medical-read] [--medical-read-contract] [--lowest-price] [--camp-read] [--futures-at-season-end] [--no-trades] [--no-classes-ahead] [--styles-flipped] [--seat-future wide|view] [--seat-cost] [--market-pick-seats] [--gm-durability truth|record] [--resign-bid] [--own-read] [--extension-read] [--second-deals] [--room-bids] [--veteran-terms] [--backup-starts] [--weekly-pay] [--season-room] [--roster-swaps]`
 *
 * Plays the stand-in league for several seasons with the league year and the draft in the walk
 * (ADR-085 §7) and prints each year's money: how full teams are against the cap, dead money, each
 * position group's share, the biggest deals, and how much moved (signings, cuts, free agents,
 * compensatory picks). `--out` saves the numbers as JSON. `--development` and `--injuries` switch
 * on the players' growth and aging and their injuries (ADR-087; both off by default, as before).
 * `--personality` (with either) plays the players' personality through the walk, every part as the season
 * command's `--personality` plays it: weekly mood, the locker room, the sheets' readers, the teams' character
 * reads in the draft and the presidents' traits (ADR-102 step 6; off by default, as before). `--holdouts` (with
 * `--personality`) adds camp's holdouts and hold-ins, and holdouts that go on into the season, which the league year
 * answers (ADR-105 step 2; off by default).
 * `--trade-requests` (with `--personality`, and the trade market on) adds the players' trade requests, which their
 * GMs answer by a talk, shopping them or refusing (ADR-105 step 3; off by default). `--rehab-plans` (with
 * `--personality` and `--injuries`) has the men out four weeks or more choose whose rehab plan they follow: their
 * team's doctors', one shared with their own people, or their own way, which their head coach agrees to or fights, a
 * rift (ADR-105 step 4; off by default).
 * `--whole-sheet` (with `--personality`) has every man weigh an offer by his whole sheet, in free agency and when his
 * team re-signs or extends him: beside its money, what the team itself is to him (its stars, a coach he played under and
 * old teammates, how it is run, his path to a job, its course, its coaches, its locker room, and the team that let him
 * go), all inside the same quarter of an offer's worth; and a team calls sooner a free agent it has ties to (ADR-105
 * step 6; off by default). `--gm-tolerances` (with `--personality`) has every GM weigh the league's men by his character
 * tolerances, as he does the draft's prospects: past his line a man is marked down, far past it he is off his list, in
 * free agency, re-signings, extensions, cuts, claims and trades (ADR-105 step 6; off by default). `--unit-complaints`
 * (with `--personality`) has the leaders of a unit that has rejected its offensive or defensive coordinator for weeks, and
 * plays below its men, go to the head coach, who gives him up or backs him; a head coach may also let one go with nobody
 * asking (ADR-105 step 7; off by default). `--presidents-hand` (with `--personality`) lets a hands-on president step in
 * himself: over a star's camp talks (with `--holdouts`), a free agent his GM passed on, an agreed trade that sends a star
 * away, and the interim head coach (ADR-105 step 8; off by default). `--off-field` (with `--personality`) has trouble with
 * the law, the drug policies and betting find a few men each year, at the real league's rates: suspensions, which take a
 * man off the 53 unpaid, his GM's answer, and what the public and the other teams hold against him (ADR-105 step 10; off
 * by default).
 * `--market-prices offers` plays free agency under ADR-085 step 14's prices from the offers (the
 * default, `calendar`, is today's market). `--tape` has teams scout veterans by their tape (step 14,
 * `LeagueYearConfig.veteranTape`; off by default). `--street-market` and `--squad-veterans` play step 15's
 * cut-down day: a street market for veterans after the waivers, and veterans on practice squads (off by default).
 * `--ahead-seasons` has teams judge a man at the middles of the seasons ahead on every day, so the market
 * and cut-down day judge the same seasons (step 13's seasons view, `LeagueYearConfig.aheadSeasons`; off by default).
 * `--ahead-rookie-deals` has every team judge a man on his rookie deal over the seasons it has left when that
 * is longer than its usual years, three at most (step 13's view, `LeagueYearConfig.aheadRookieDeals`; off by default).
 * `--injured-reserve` plays step 15's injured reserve and the season's signings, with the league file's
 * reserve lists (`DraftStepsConfig.injuredReserve`; needs `--injuries`; off by default).
 * `--asks-from-bidders` has a free agent's ask come down only to what the teams that could sign him
 * would pay, not to the room of a team that cannot fit him (step 14, `LeagueYearConfig.asksFromBidders`;
 * needs `--market-prices offers`; off by default).
 * `--medical-read` has every team's doctors read the same on a man coming off a long injury, so a man
 * not cleared signs nowhere until the next season ends (step 14, `LeagueYearConfig.medicalRead`; needs
 * `--injuries`; off by default). `--medical-read-contract` reads men under contract too: a man his team's
 * doctors do not clear is out at camp, is not extended there, and on cut-down day cannot win a place on
 * its 53 (step 14, `MedicalRead.underContract`; needs `--medical-read`; off by default).
 * `--lowest-price` is the small walk-away: past 32 a man will not sign for less than a share of his last
 * deal's pay around a draw of his own, so one who earned well turns the minimum down (step 14,
 * `LeagueYearConfig.lowestPrice`; off by default).
 * `--camp-read` has every team see its men from camp on, at cut-down and in the season's moves, as its scouts
 * last graded them: its draft board's draw for a man drafted that spring, the spring's grade for the rest, shrunk
 * by his tape with `--tape` (step 14, `DraftStepsConfig.campRead`; off by default).
 * The computer teams' trade market plays through the year (ADR-095 step 5a; on by default since step 7, the
 * owner's yes to the many-season check), with each draft class made two years early for it to grade (ADR-086
 * §14), and the walk prints its calls and deals beside the real count: `--no-trades` turns the market off and
 * `--no-classes-ahead` (with `--no-trades`) the early classes; `--trades` and `--classes-ahead` add nothing.
 * `--styles-flipped` flips every GM's front-office style, 100 less the draw, for the many-season check's
 * second run (ADR-095 step 7).
 * `--futures-at-season-end` puts last season's practice squads on the offseason roster, on their
 * reserve/future deals, the day the season ends instead of at camp (step 14's calendar). That is the
 * default since 2026-12-18; the flag is kept so that older command lines still run.
 * `--seat-future wide|view` has a team count a man's coming seasons on his deal over their pay, in free agency
 * and at cut-down, under the GM's doubt about how he will play ("wide" counts the man's own unknowns and the
 * league's, "view" the view's alone); a signing pays for the men it puts off the 53 (step 14's seat, the
 * future, `LeagueYearConfig.seat.future`; off by default). `--seat-cost` has a signing pay what letting go
 * the man it puts off the 53 would cost beyond what it saves (`LeagueYearConfig.seat.cost`; off by default).
 * `--market-pick-seats` keeps seats for the coming draft's picks in the spring market
 * (`LeagueYearConfig.seat.picks`; off by default).
 * `--gm-durability truth` has teams weigh each man's expected games, read from his true durability, in every
 * decision that judges him ahead (step 14, the owner's yes of 2026-11-27, `LeagueYearConfig.durability`; needs
 * `--injuries`; off by default); `--gm-durability record` reads them from his own injury record instead, as a
 * GM would (the walk then keeps the records).
 * `--resign-bid` has a team price its offer to its own free agent on re-signing day as free agency prices a
 * deal, in place of offering its full value of him and letting him go when he is worth less than that to it
 * (step 14's re-signing bids, `LeagueYearConfig.resignBid`; off by default).
 * `--own-read` has a team read the men it had last season without its scouts' error, in its spring's calls
 * and, with `--camp-read`, from camp on (`LeagueYearConfig.ownRead`, `CampRead.ownRead`);
 * `--extension-read` has camp extensions grade each man as cut-down day will and extend only men who make
 * the 53 by it (`LeagueYearConfig.extensionRead`). Both off by default (cut-down day's dead money, 2026-12-24).
 * `--second-deals` has a team extending its own man before his deal runs out build the deal light in its first
 * two seasons, as real second deals are, count the room it leaves this season in next season's check, and at
 * camp extend only a man it sees as one of its starters (`LeagueYearConfig.secondDeals`; own young stars'
 * second deals, 2026-12-25; off by default).
 * `--room-bids` has a team with spare room bid more in free agency, weighing a dollar of a man's pay less the more
 * room it has (`LeagueYearConfig.roomBids`); `--veteran-terms` has each veteran's deal run as long as one drawn at its
 * pay from real veterans' deals that size signed by men his age, counted without the rookie deals
 * (`LeagueYearConfig.veteranTerms`); `--backup-starts` has value
 * for money count each backup seat at the share of games its man would start when the men ahead of him are hurt
 * (`LeagueYearConfig.backupStarts`). All three off by default (unspent cap room's fixes, 2026-12-26).
 * `--weekly-pay` pays base salaries by the week: a man signed in the season counts the paychecks left, and one let go
 * in it the checks he has earned, or his whole season when he is a vested veteran who was there when it opened
 * (`LeagueYearConfig.weeklyPay`); `--season-room` (with `--injured-reserve`) keeps every team under its cap through the
 * season: its fund for the season's moves grows with the cap, it restructures before it signs a man it has no room for,
 * or leaves the place open, and what it is over by comes off its next cap; around cut-down day it claims men within its
 * room and fills its bench with rookies when it has none, and a retirement before June 1 splits its bonus over two years
 * (`LeagueYearConfig.seasonRoom`). Both off by default (money in the season, ADR-085 step 15 part 3, 2026-12-26).
 * `--roster-swaps` lets a team with no place left on its roster in free agency still sign a man who would make its 53 by
 * a clear margin, letting go the man whose going costs it least (`LeagueYearConfig.rosterSwaps`; ADR-085, "Roster places
 * in free agency", 2026-12-27; off by default).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { readStandInFile } from "./standInLeague.js";
import { runCapCheck, type CapYear } from "./capCheck.js";

function parse(argv: readonly string[]) {
  let seed = "cap-check";
  let seasons = 5;
  let league: string | undefined;
  let out: string | undefined;
  let development = false;
  let injuries = false;
  let personality = false;
  let holdouts = false;
  let tradeRequests = false;
  let rehabPlans = false;
  let wholeSheet = false;
  let gmTolerances = false;
  let unitComplaints = false;
  let presidentsHand = false;
  let offField = false;
  let marketPrices: "calendar" | "offers" | undefined;
  let veteranTape = false;
  let streetMarket = false;
  let squadVeterans = false;
  let aheadSeasons = false;
  let aheadRookieDeals = false;
  let injuredReserve = false;
  let asksFromBidders = false;
  let medicalRead = false;
  let medicalReadUnderContract = false;
  let lowestPrice = false;
  let campRead = false;
  let futuresAtSeasonEnd = false;
  let trades = true;
  let classesAhead = true;
  let stylesFlipped = false;
  let seatFuture: "wide" | "view" | undefined;
  let seatCost = false;
  let marketPickSeats = false;
  let durability: "truth" | "record" | undefined;
  let resignBid = false;
  let ownRead = false;
  let extensionRead = false;
  let secondDeals = false;
  let roomBids = false;
  let veteranTerms = false;
  let backupStarts = false;
  let weeklyPay = false;
  let seasonRoom = false;
  let rosterSwaps = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const next = (): string => {
      const v = argv[++i];
      if (v === undefined) throw new SyntaxError(`${arg} requires a value`);
      return v;
    };
    if (arg === "--") continue;
    else if (arg === "--seed") seed = next();
    else if (arg === "--seasons") seasons = Number(next());
    else if (arg === "--league") league = next();
    else if (arg === "--out") out = next();
    else if (arg === "--development") development = true;
    else if (arg === "--injuries") injuries = true;
    else if (arg === "--personality") personality = true;
    else if (arg === "--holdouts") holdouts = true;
    else if (arg === "--trade-requests") tradeRequests = true;
    else if (arg === "--rehab-plans") rehabPlans = true;
    else if (arg === "--whole-sheet") wholeSheet = true;
    else if (arg === "--gm-tolerances") gmTolerances = true;
    else if (arg === "--unit-complaints") unitComplaints = true;
    else if (arg === "--presidents-hand") presidentsHand = true;
    else if (arg === "--off-field") offField = true;
    else if (arg === "--tape") veteranTape = true;
    else if (arg === "--street-market") streetMarket = true;
    else if (arg === "--squad-veterans") squadVeterans = true;
    else if (arg === "--ahead-seasons") aheadSeasons = true;
    else if (arg === "--ahead-rookie-deals") aheadRookieDeals = true;
    else if (arg === "--injured-reserve") injuredReserve = true;
    else if (arg === "--asks-from-bidders") asksFromBidders = true;
    else if (arg === "--medical-read") medicalRead = true;
    else if (arg === "--medical-read-contract") medicalReadUnderContract = true;
    else if (arg === "--lowest-price") lowestPrice = true;
    else if (arg === "--camp-read") campRead = true;
    else if (arg === "--market-prices") {
      const v = next();
      if (v !== "calendar" && v !== "offers") throw new SyntaxError("--market-prices is calendar or offers");
      marketPrices = v;
    }
    else if (arg === "--futures-at-season-end") futuresAtSeasonEnd = true;
    else if (arg === "--trades" || arg === "--classes-ahead") continue;
    else if (arg === "--no-trades") trades = false;
    else if (arg === "--no-classes-ahead") classesAhead = false;
    else if (arg === "--styles-flipped") stylesFlipped = true;
    else if (arg === "--seat-future") {
      const v = next();
      if (v !== "wide" && v !== "view") throw new SyntaxError("--seat-future is wide or view");
      seatFuture = v;
    }
    else if (arg === "--seat-cost") seatCost = true;
    else if (arg === "--market-pick-seats") marketPickSeats = true;
    else if (arg === "--gm-durability") {
      const v = next();
      if (v !== "truth" && v !== "record") throw new SyntaxError("--gm-durability is truth or record");
      durability = v;
    }
    else if (arg === "--resign-bid") resignBid = true;
    else if (arg === "--own-read") ownRead = true;
    else if (arg === "--extension-read") extensionRead = true;
    else if (arg === "--second-deals") secondDeals = true;
    else if (arg === "--room-bids") roomBids = true;
    else if (arg === "--veteran-terms") veteranTerms = true;
    else if (arg === "--backup-starts") backupStarts = true;
    else if (arg === "--weekly-pay") weeklyPay = true;
    else if (arg === "--season-room") seasonRoom = true;
    else if (arg === "--roster-swaps") rosterSwaps = true;
    else throw new SyntaxError(`unknown argument ${arg}`);
  }
  if (league === undefined) throw new SyntaxError("--league <file> is required (the stand-in league)");
  if (!Number.isInteger(seasons) || seasons < 1) throw new SyntaxError("--seasons must be a whole number, 1 or more");
  if (injuredReserve && !injuries) throw new SyntaxError("--injured-reserve needs --injuries");
  if (seasonRoom && !injuredReserve) throw new SyntaxError("--season-room needs --injured-reserve (the season's moves read the room)");
  if (asksFromBidders && marketPrices !== "offers") throw new SyntaxError("--asks-from-bidders needs --market-prices offers");
  if (medicalRead && !injuries) throw new SyntaxError("--medical-read needs --injuries");
  if (medicalReadUnderContract && !medicalRead) throw new SyntaxError("--medical-read-contract needs --medical-read");
  if (durability && !injuries) throw new SyntaxError("--gm-durability needs --injuries (with no injuries there is nothing to weigh)");
  if (stylesFlipped && !trades) throw new SyntaxError("--styles-flipped needs the trade market: drop --no-trades");
  if (!classesAhead && trades) throw new SyntaxError("the trade market reads the early classes: --no-classes-ahead needs --no-trades");
  if (personality && !development && !injuries) throw new SyntaxError("--personality needs --development or --injuries (the weekly mood runs in the players' walk)");
  if (holdouts && !personality) throw new SyntaxError("--holdouts needs --personality (the stances read the players' moods and sheets)");
  if (tradeRequests && !personality) throw new SyntaxError("--trade-requests needs --personality (the requests read the players' moods and sheets)");
  if (tradeRequests && !trades) throw new SyntaxError("--trade-requests needs the trade market, which shops a man his team agrees to move: drop --no-trades");
  if (rehabPlans && !personality) throw new SyntaxError("--rehab-plans needs --personality (the plans read the players' moods and sheets)");
  if (rehabPlans && !injuries) throw new SyntaxError("--rehab-plans needs --injuries (with no injuries there is nothing to rehab)");
  if (wholeSheet && !personality) throw new SyntaxError("--whole-sheet needs --personality (the offers read the players' sheets and the teams' locker rooms)");
  if (gmTolerances && !personality) throw new SyntaxError("--gm-tolerances needs --personality (the GMs hold their tolerances with it, from the draft)");
  if (presidentsHand && !personality) throw new SyntaxError("--presidents-hand needs --personality (the presidents' traits and the staffs' views come from it)");
  if (unitComplaints && !personality) throw new SyntaxError("--unit-complaints needs --personality (the units' acceptance of their coaches and the players' moods come from it)");
  if (offField && !personality) throw new SyntaxError("--off-field needs --personality (the marks move the players' moods, and their GMs' tolerances answer them)");
  const players = development || injuries ? {
    development, injuries, ...(personality ? { personality: true } : {}), ...(holdouts ? { holdouts: true } : {}),
    ...(tradeRequests ? { tradeRequests: true } : {}), ...(rehabPlans ? { rehabPlans: true } : {}),
    ...(wholeSheet ? { wholeSheet: true } : {}), ...(gmTolerances ? { gmTolerances: true } : {}),
    ...(unitComplaints ? { unitComplaints: true } : {}),
    ...(presidentsHand ? { presidentsHand: true } : {}), ...(offField ? { offField: true } : {}),
  } : undefined;
  return { seed, seasons, league, out, players, marketPrices, veteranTape, streetMarket, squadVeterans, aheadSeasons, aheadRookieDeals, injuredReserve, asksFromBidders, medicalRead, medicalReadUnderContract, lowestPrice, campRead, futuresAtSeasonEnd, trades, classesAhead, stylesFlipped, seatFuture, seatCost, marketPickSeats, durability, resignBid, ownRead, extensionRead, secondDeals, roomBids, veteranTerms, backupStarts, weeklyPay, seasonRoom, rosterSwaps };
}

const fromCaller = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);
const m = (x: number) => `$${(x / 1e6).toFixed(1)}M`;
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const mid = (xs: readonly number[]) => xs[Math.floor(xs.length / 2)] ?? 0;
const mean = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);

function print(y: CapYear): void {
  console.log(`\nLeague year ${y.leagueYear}: cap ${m(y.cap)} (${y.seconds.toFixed(0)}s)`);
  console.log(`  cap used (top 51 + dead): lowest ${pct(y.capUse[0]!)}, median ${pct(mid(y.capUse))}, highest ${pct(y.capUse[y.capUse.length - 1]!)}`);
  console.log(`  carried over a team: mean ${m(mean(y.carryover))}, median ${m(mid(y.carryover))}, most ${m(y.carryover[y.carryover.length - 1]!)}`);
  console.log(`  dead money a team: mean ${m(mean(y.deadMoney))}, median ${m(mid(y.deadMoney))}, most ${m(y.deadMoney[y.deadMoney.length - 1]!)} (before its cut-down and season)`);
  const played = y.playedYearDead;
  console.log(`  league year ${played.leagueYear} over, dead money a team: mean ${m(mean(played.perTeam))} (${pct(mean(played.perTeam) / played.cap)} of its cap), median ${m(mid(played.perTeam))}, most ${m(played.perTeam[played.perTeam.length - 1]!)}   [real 2026: $49.3M, 16.4%, counted from the league file]`);
  console.log(`  share by group: ${Object.entries(y.groupShare).map(([g, s]) => `${g} ${pct(s)}`).join(", ")}`);
  if (y.weekOne) {
    const w = y.weekOne;
    const part = (label: string, b: keyof typeof w.men) => `${label} ${w.men[b].toFixed(1)} men ${pct(w.share[b])}`;
    console.log(`  week 1 of ${w.season}, a team: ${part("big deals (4% of the cap and up)", "big")}, ${part("middle class (0.66% to 4%)", "middle")}   [real 2026 53s: 7.7 men 39.5%, 13.7 men 21.4%]`);
    console.log(`    ${part("above the minimum", "aboveMinimum")}, ${part("minimum", "minimum")}, ${part("rookie", "rookie")}, ${part("tender or tag", "tenderOrTag")}, ${part("practice squad", "practiceSquad")}`);
  }
  if (y.reserve) {
    const r = y.reserve;
    const f = (x: number) => x.toFixed(1);
    console.log(`  injured reserve in league year ${y.leagueYear - 1}'s season, a team: on it at the first game ${f(r.atWeekOne.file + r.atWeekOne.cutdown + r.atWeekOne.weekBefore)} ` +
      `(the league file's ${f(r.atWeekOne.file)}, cut-down day's ${f(r.atWeekOne.cutdown)}, after it ${f(r.atWeekOne.weekBefore)}); put on it in the season ${f(r.placedInSeason)}, ` +
      `in the playoffs ${f(r.placedInPlayoffs)}; back from it ${f(r.returned)}   [real 2019-2024: 5.4 at the first game, 12.2 in the season]`);
    console.log(`    the season's moves, a team: signed ${f(r.signed)}, claimed off waivers ${f(r.claimed)}, let go ${f(r.released)}`);
  }
  console.log(`  biggest deals: ${y.topDeals.map((d) => `${d.position} ${m(d.apy)}`).join(", ")}`);
  const c = y.counts;
  console.log(`  signed: ${Object.entries(c.signed).map(([k, n]) => `${k} ${n}`).join(", ")}`);
  console.log(`  expired ${c.expired}, released ${c.released}, restructured ${c.restructured}, free agents to new teams ${c.freeAgentMoves}, comp picks ${c.compPicks}`);
  console.log(`  veteran deals with a new team: ${c.newTeam2M} at $2M+ a year, ${c.newTeam5M} at $5M+; own team, 2+ years: ${c.ownTeamMultiYear} (above the minimum ${c.ownTeamMultiYearAboveMinimum}; real about 135)`);
  if (c.trades.calls > 0) console.log(`  trades: ${c.trades.calls} calls, ${c.trades.deals} deals, ${c.trades.voided} voided after the physical   [real 2016-25: about 52 trades with a player a year]`);
  console.log(`  players on teams: ${y.rosterSizes[0]}-${y.rosterSizes[y.rosterSizes.length - 1]}`);
}

const args = parse(process.argv.slice(2));
const file = readStandInFile(readFileSync(fromCaller(args.league), "utf8"));
const market = {
  ...(args.marketPrices !== undefined ? { marketPrices: args.marketPrices } : {}), ...(args.veteranTape ? { veteranTape: true } : {}),
  ...(args.streetMarket ? { streetMarket: true } : {}), ...(args.squadVeterans ? { squadVeterans: true } : {}),
  ...(args.aheadSeasons ? { aheadSeasons: true } : {}), ...(args.aheadRookieDeals ? { aheadRookieDeals: true } : {}),
  ...(args.injuredReserve ? { injuredReserve: true } : {}),
  ...(args.asksFromBidders ? { asksFromBidders: true } : {}), ...(args.medicalRead ? { medicalRead: true } : {}),
  ...(args.medicalReadUnderContract ? { medicalReadUnderContract: true } : {}),
  ...(args.lowestPrice ? { lowestPrice: true } : {}), ...(args.campRead ? { campRead: true } : {}),
  ...(args.futuresAtSeasonEnd ? { futuresAtSeasonEnd: true } : {}),
  ...(args.trades ? { trades: true } : {}),
  ...(args.classesAhead ? { classesAhead: true } : {}),
  ...(args.stylesFlipped ? { stylesFlipped: true } : {}),
  ...(args.seatFuture ? { seatFuture: args.seatFuture } : {}), ...(args.seatCost ? { seatCost: true } : {}),
  ...(args.marketPickSeats ? { marketPickSeats: true } : {}),
  ...(args.durability ? { durability: args.durability } : {}),
  ...(args.resignBid ? { resignBid: true } : {}),
  ...(args.ownRead ? { ownRead: true } : {}), ...(args.extensionRead ? { extensionRead: true } : {}),
  ...(args.secondDeals ? { secondDeals: true } : {}),
  ...(args.roomBids ? { roomBids: true } : {}), ...(args.veteranTerms ? { veteranTerms: true } : {}),
  ...(args.backupStarts ? { backupStarts: true } : {}),
  ...(args.weeklyPay ? { weeklyPay: true } : {}), ...(args.seasonRoom ? { seasonRoom: true } : {}),
  ...(args.rosterSwaps ? { rosterSwaps: true } : {}),
};
const years = runCapCheck({ seed: args.seed, file, seasons: args.seasons, onYear: print, weekOneSplit: true, ...(args.players ? { players: args.players } : {}), ...market });
if (args.out) {
  const players = args.players ? { players: args.players } : {};
  writeFileSync(fromCaller(args.out), JSON.stringify({ seed: args.seed, league: args.league, ...players, ...market, years }, null, 2));
  console.log(`Saved ${fromCaller(args.out)}`);
}
