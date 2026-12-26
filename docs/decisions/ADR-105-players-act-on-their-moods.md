# ADR-105: Players act on their moods: holdouts, trade requests, rehab, retirement, the staff and the president

- **Date:** 2026-12-24
- **Proposed by:** Orchestrator, for `franchise` (the players' stances and their teams' answers, mood out of
  the season, the staff's and the president's acts), `contracts` (petitions B1-B5) and `narrative` (the
  storylines that read the new events). Thread "Plan ongoing storylines across the league".
- **Status:** design questions ruled by the owner 2026-12-25: Q10 to Q16 (§17, numbered on from ADR-102's
  Q7-Q9), typed in the project chat at 02:39Z: 10 a, 11 b, 12 a, 13 a, 14 a, 15 a, 16 a (§18). Q11 b brings
  holdouts into the regular season now (§4.1) and a sixth petition (B6). No contracts edit is made before the
  owner's typed yes naming it, at its build step. Built so far: steps 1 to 8 and 10, with B1 to B6, and step 9's first part (§19).
- **Origin:** ADR-102 (player personality, first part): its implied scope ("Behaviors ... are the next note,
  built on this one"), its build order (§10 step 6: "Checks (§11), then the behaviors note") and what its
  steps left here; the owner's answers in the real NFL stories doc
  (https://claude.ai/artifact/VfmKDfqd7QJEcFGiK2a4yu): Q4 b (off-field stories kept vague, and the
  public-image cost to the team that signs a man the public dislikes), Q6 b (the president never fires a
  coordinator the coach backs; backing him costs only the room), Q7 a (whether mood ever touches growth is
  decided here), Q8 a (the GMs' many flavors of tolerance, which the first part said would read trades and
  free agency here) and Q9 a (no hand-listed holdouts or trade requests for the stand-ins).

> Phase note: like ADR-100 and ADR-102, this is story work started before Charter §6 reaches it, on the
> owner's direction. Nothing here touches the engine, playbook, play-caller or calibration measurement code.
> Each part runs behind its own switch, off by default; with every switch off, every game, deal, pick and
> firing is today's.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| Morale's consumption points: re-signing willingness and price, trade-request likelihood, holdout risk, effort at the extremes through existing channels, a development-rate modifier, the room's contagion and story thresholds; "a decision-and-development force, not a hidden performance dial" | `docs/design/player-personality.md` (Spec #14) §3 | COMPUTED (read) |
| ADR-102 leaves to this note: the behaviors (holdouts, hold-ins, trade requests, rehab rifts, retirement watch, benching to protect the cap, players against an assistant, the president's overrides), all of the sheet in contract talks, growth from mood, off-field stories and public image, the tolerances in trades and free agency, what moves mood out of the season, and hands-on | ADR-102 Implied scope, §5, §7, §8 and the step records of §14 | COMPUTED (read) |
| Camp fines under the 2020 labor deal: a veteran under contract who is late for or absent from training camp is fined $50,000 a day through 2025 and $60,000 a day from 2026 to 2030, mandatory and never waived; a man signed as an unrestricted free agent the same, plus a week's base salary for each preseason game missed; a man on his rookie deal $40,000, then $45,000 (the text does not make those mandatory); a first-round pick on his fifth-year option as Article 7 sets (news reports: a week's base salary a preseason game too). Camp runs from his mandatory reporting date to the Sunday before the first regular-season game | the deal's text, Article 42 §1(b)(vi)-(ix) and its Exhibit A, as Over The Cap hosts it (overthecap.com/collective-bargaining-agreement/article/42/section/1), read 2026-12-25; news reports of the deal (NBC Sports and Pro Football Talk, CBS Sports, Over The Cap), found by search 2026-12-24 | REPORTED |
| A player earns an accrued season for six or more regular-season games on full pay status. One under contract earns none for a league year in which he does not report to camp on his mandatory reporting date, or afterward fails to perform for a material period, unless he shows extreme personal hardship; the deal before drew the line 30 days before the first game | the deal's text, Article 8 §1(a) and (b), as Over The Cap hosts it, read 2026-12-25; the news reports above for the old line | REPORTED |
| A team may take back part of a holdout's signing, roster, option and reporting bonuses: none for five days of camp or fewer; after six days up to 15%, then 1% more a day to 25%; if he is still away at the first regular-season game, a quarter more of what remains, and after the fourth week the rest by the week. A man who retires may be asked to repay the bonus for that year (prorated) and the years ahead. None of it is mandatory | the deal's text, Article 4 §9(a)(i)-(iii) and (vi), as Over The Cap hosts it, read 2026-12-25; its 2020 piece on one camp holdout (overthecap.com/?p=16762), read 2026-12-24 | REPORTED |
| A tagged player who has not signed his tender is not under contract and is not fined for staying away | ESPN's 2023 camp coverage (a running back's unsigned tag), found by search 2026-12-24 | REPORTED |
| A hold-in: the player reports to camp to avoid the fines but does not practice while he waits for a new deal | ESPN's 2025 holdout tracker, read 2026-12-24 | REPORTED |
| ESPN's camp tracker named ten players in 2024: three stayed away (one of them also asking for a trade) and the rest reported, some sitting out practice; most ended in an extension before the first game; one was traded during camp. In 2025 four were still open in late August: two agreed to new terms, one was traded to a team that gave him a new deal, one took a reworked deal the day before the opener | ESPN's 2024 and 2025 holdout trackers (www.espn.com, story ids 40632499 and 45956147), read 2026-12-24 | REPORTED (two camps, not a full count) |
| Holdouts into the regular season are rare: at the trackers' last camp updates one star each was still away in 2023 (a defensive tackle) and 2024 (a pass rusher), and none of 2025's last four. The 2024 one missed all of camp and the first six games; he asked for a trade in August (his GM said no, and that he would go on being fined under the deal), was let seek one in mid-October, ended it days later with a reworked deal and played ten games. That the 2023 one missed a game is from general reporting, not re-read here | ESPN's 2023 camp coverage and its 2024 and 2025 trackers; en.wikipedia.org, the 2024 player's page (wiki text read 2026-12-25) | REPORTED |
| In the regular season a holdout is not paid his weekly base salary for the weeks he is away (a 2024 holdout's week was reported at $791,667, his base over the season's 18 weeks); base salary already earned can never be taken back | CBS Sports' 2024 report as a search summary gave it (the article not read: its host is outside this session's network); the deal's text, Article 4 §9 | REPORTED |
| A team may place a camp holdout on its reserve/did not report list | Over The Cap's 2020 piece (overthecap.com/?p=16762) | REPORTED |
| A tagged man, franchise or transition, who has not signed by 4:00pm New York time on the Tuesday after the regular season's tenth week may not play in the league for the rest of that league year, unless he shows extreme hardship | the deal's text, Article 10 §15(a) and §14(b), as Over The Cap hosts it (overthecap.com/collective-bargaining-agreement/article/10/section/15 and 14), read 2026-12-25 for step 2's second half; en.wikipedia.org "Franchise tag" before it | REPORTED |
| How holdouts into the season end: of seven from 2010 to 2024, five reported without a new deal after missing 2 to 10 games (one was given his deal days later, one was traded a week later), one took a reworked deal after six games, and one tagged man sat out the year | en.wikipedia.org, the seven players' pages (wiki text read 2026-12-25 for step 2's second half) | REPORTED (examples, not a count) |
| A team may fine a player for a material failure to follow the rehabilitation program its doctors prescribe: progressively (40%, 70%, then all of the most), at most $14,650 in 2020-21 and $16,984 in 2026 (each year's most to 2030: `REHAB.fine`) | the deal's text, Article 42 §1(a), (b)(xii) and Exhibit A, as Over The Cap hosts it, read 2026-12-25 | REPORTED |
| A player has the right to follow the reasonable medical advice of a second doctor of his own on the diagnosis, surgery, treatment and rehabilitation, but only after consulting his team's doctor and giving his recommendation due consideration | the deal's text, Article 39 §6, as Over The Cap hosts it (overthecap.com/collective-bargaining-agreement/article/39/section/6), read 2026-12-25 for step 4 | REPORTED |
| Men weighing retirement before one offseason: ESPN's team reporters listed 16 in January 2020, 13 of them 31 or older, one 30 and two under 30, 11 of them regulars that season (half their side's snaps in eight games or more). 11 of the 16 played at least a snap the next season, five of them for the same team; five did not play | ESPN's list of 15 January 2020 ("NFL players considering retirement in the 2020 offseason", www.espn.com), read 2026-12-25 for step 5; nflverse's snap counts of 2019 and 2020 | COUNTED (one REPORTED list, one year) |
| When those 16 settled it: about a quarter by the middle of February, about three quarters by the week free agency opened, the rest by summer | general knowledge of their news, not re-read | REPORTED (memory) |
| Which team signs a free agent, by what it had been to him: of 10,439 who changed teams in 2013-26, the 2,665 whose deal paid $2 million a year or more in 2026 money joined a team whose head coach had been theirs ×2.29 as often as a like team (×2.9 where the coach had moved, ×1.7 at their old club with the coach still there), and one ×1.12 as often for each doubling of the men there they had played with, a division rival ×1.41 as often after a release and ×1.16 after a deal ran out (step 6's record, §19, has the ranges) | Over The Cap's deals as nflverse kept them on 2026-10-23 (`historical_contracts`), joined to nflverse's rosters of 2002-25 and nfldata's `games.csv`; counted 2026-12-26 for step 6 | COUNTED |
| What agents say free agents weigh: most take the most money; winning, playing time, the place and state taxes settle near ties | a 2019 poll of 15 agents (www.si.com/nfl/2019/03/12/best-worst-destinations-free-agents-dallas-atlanta-buffalo-cleveland-detroit-oakland) and a Bleacher Report piece (bleacherreport.com/articles/2386057), as search summaries gave them (the articles not read: their hosts are outside this session's network) | REPORTED |
| Free agents who go back to their old team once the market is open: of the unrestricted free agents who signed between its opening and late July, 104 of 258 in 2006, 100 of 224 in 2005 and 86 of 214 in a year not named, about four in ten | the league's own releases at the period's end, as search summaries gave them on 2026-12-26 for step 6 (patriots.com, packers.com and neworleanssaints.com, "Unrestricted free agency period ends"; the pages not read: their hosts are outside this session's network) | REPORTED |
| Trade requests, rehab disputes, early retirements, coordinators fired in season and owners stepping in, 2016-2026: about sixty real stories by kind | the real NFL stories doc, "The real stories by kind" | REPORTED (examples, not counted) |
| Coordinators fired in season: at least one or two a season lately (one in 2023, two in 2024, one in 2025 among the doc's examples) | the real NFL stories doc, "Coaches at war" | REPORTED (examples; not a full count) |
| Suspensions: in 2016-2018, 32 to 54 a year under the drug policies (most for 4 games) and 5 or 6 a year under the personal conduct policy (1 to 8 games); 9 for gambling in 2023 | en.wikipedia.org "List of suspensions in the NFL" (its wiki text read and counted 2026-12-24); the list calls itself incomplete and thins out after 2019, the year before the new deal ended suspensions for marijuana alone | COUNTED (from a REPORTED list) |
| Contract talks weigh five needs (money, winning, playing time, loyalty, the deal's structure); an offer's non-money side moves its worth by at most 25% | `franchise/src/cap/negotiation.ts` (`needWeights`, `offerWorth`, `NON_MONEY_REACH`) | COMPUTED (read) |
| Each man's week of practice is 1 with his team and healthy, 0.5 playing hurt and 0 out or away from the team; growth's practice points and practice injuries scale with it, and a man away from his team works out on his own | `franchise/src/players/steps.ts` (`practiced`), `development.ts`, `availability.ts`, `curves.ts` (`workoutShare`) | COMPUTED (read) |
| One count, credited seasons (three games on full pay, read from the 53 at the season's end), sets both a man's minimum pay and his tender status (exclusive rights, restricted, unrestricted) | `franchise/src/cap/rules.ts` (`CREDITED_SEASON_GAMES`), `draft/steps.ts` (`creditSeason`), `cap/leagueYear.ts` | COMPUTED (read) |
| A shopping team samples its tradeable men and shops the one whose worth to it falls most without its ties to him | `franchise/src/trades/market.ts` (the `SHOPPING_PLAYER` call) | COMPUTED (read) |
| A deal year can carry injury-only guarantees, as a flag with no date when they turn full; the stand-in importer never sets the flag | `contracts/src/players.ts` (`ContractYear.guarantees`); grep of `attributes/src` | COMPUTED (read) |
| Retirement by his own choice (ADR-087 AB8, off by default) runs at three moments a year from real age rates, and its pushes (the hurt man's) change who goes, not how many | `franchise/src/players/retirement.ts` | COMPUTED (read) |
| Presidents fire head coaches and GMs in season (never the user); no coordinator is fired in season (one moves up only when his head coach is fired); each unit's acceptance of its coaches moves weekly with the personality switch; mood holds still out of the season | `franchise/src/staff/midseason.ts`; `personality/steps.ts` (`acceptanceAfter`; ADR-102 step 3's record) | COMPUTED (read) |
| The reserve list keeps one log, injured reserve's; "did not report" and "suspended" are not kinds of it (as this note was written; B6 has since added "did not report", §19) | `contracts/src/players.ts` (`ReserveEntry`) | COMPUTED (read) |
| Coaches carry `motivation`, `culture` and `intervention` (the engagement director's), and no team has an engagement director | `contracts/src/registry.ts`; ADR-102's provenance | COMPUTED (read) |
| Every rate, share, threshold and size below | none | CHOSEN (judgment; checked at the checks step, §16) |
| Event, stance and storyline names | none | CHOSEN, provenance NONE |

## Conjoined mechanisms

The behaviors reach the game only through channels that already exist: practice (growth and practice injuries),
the depth chart (who takes a man's snaps at camp, and in games while a holdout is away), the trade market (who
is shopped, and for what), contract talks and extensions, retirement by choice, the staff's firings, the fans'
and media's mood (ADR-096) and the room (ADR-102). None touches a play (Spec #14 §3). Each part is switched
alone and checked alone against the switch off, then all together (§16), because each moves the others: a
holdout's lost practice moves growth (the career check), a trade request moves the market (the trade check), a
rehab rift moves who is available (the injury checks), and every one of them moves the room.

## Implied scope

- **The user's own calls** inside these moments wait for the game host's screens (§13). Until then his team's
  computer staff answer by their traits, and the news tells it. `unruled`
- **Off-field marks** (§11) are ADR-100's step 7, with their own petition. Designed here, built last. `unruled`
- **Benching to protect the cap** (`GUARANTEE_BENCHING`) needs deals whose injury guarantees turn full on a
  spring date. That is the cap work's (§12). `unruled`
- **The players' survey, facilities, market size, home region and business market** (Spec #14 §2) wait for team
  facts the game does not keep yet (§8). `unruled`
- **The engagement director's seat** stays empty (ADR-102). A talk that settles a grievance reads the head
  coach's `motivation` and `culture` until the seat is filled (§5). `unruled`
- **A holdout's unpaid weeks and taken-back bonus** reach the news, never the cap, in this note (§4, §4.1); how
  the cap counts forfeited pay is the cap work's. `unruled`
- **Fantasy mode** (`docs/design/fantasy-brief.md`): every stance is a typed event (B1, B2), so a league tied
  to real results can take real holdouts and trade requests from outside in place of rolling them. `unruled`

## 1. Need

ADR-102 gave every player a sheet, a weekly mood and a room to carry it, and it reads them. Nothing acts on
them yet: a star outplaying his deal reports to camp like everyone else, a buried veteran never asks out, a man
who wants his own doctors heals on the team's clock, and the president's hands-on trait is rolled and kept
but read by nothing. Seven of the twelve storylines the real stories doc added wait on these acts
(`REHAB_RIFT`, `TRADE_DEMAND`, `RETIREMENT_WATCH`, `THE_BOSS`, `STAFF_RIFT`, `PLAYERS_VS_ASSISTANT`, and
`SUCCESSOR`'s veteran who reacts), and so do `CONTRACT_YEAR`'s new stages (he holds out or holds in, he asks
for a trade); `GUARANTEE_BENCHING` waits on the cap work (§12). Spec #14 §3 lists the acts mood is for; this
note makes them.

## 2. What this rests on

- **Spec #14 §3 and §4:** mood moves decisions and development, never play; the same sheet drives talks.
- **ADR-102:** the sheets and the three ratings (football identity, body control, leadership), weekly mood
  with "winning hides grievances" and the injury effect, the room and each unit's acceptance of its coaches,
  the draft's character reads and the GMs' tolerances, the president's patience, hands-on and players' voice.
- **The owner's rulings:** Q4 b, Q6 b, Q7 a, Q8 a and Q9 a (Origin); and from the cap thread
  (2026-12-18), the user's own team gets the cap habits as warnings, never blocks, unless a move would be
  illegal in the real league.
- **The owner's standing direction (2026-11-07):** mirror real NFL systems, no stiff rules made to hit
  numbers. So the camp rules (fines, the lost accrued season, hold-ins) are the real deal's, and the counts
  of §16 are marks to check against, not targets forced.
- **Every story has a right call** (the real stories doc): each behavior here has an answer that avoids or
  softens it, and that answer costs something else.

## 3. A stance

A **stance** is something a player does about a grievance, at a moment, that his team must answer:

| Stance | What he does | When it can start |
|---|---|---|
| `HOLDOUT` | stays away from camp until he is paid, and into the season if it comes to that (§4.1) | camp's reporting day |
| `HOLD_IN` | reports to camp but does not practice until he is paid | camp's reporting day |
| `TRADE_REQUEST` | asks his team to trade him, privately first | any week the trade window is open; the offseason's moments |
| `OWN_REHAB` | rehabs his own way, with his own people, on his own clock | an injury that keeps him out four weeks or more |
| `RETIREMENT_WATCH` | thinks about retiring, and people hear it | the retirement moments (ADR-087 AB8) |

- **The cause** is a need (Spec #14 §2), the one behind most of his grievance in recent weeks.
- **Taking one** is a chance, by a log-odds sum: his grievance (that need's recent scores, by his sheet's
  weight and his career stage), his mood, his volatility, his leverage (how much his team needs him: his
  standing and his worth at his position), and the costs the real rules put on him (fines, the lost season).
  Loyalty and a winning team (the damper) keep it rare. Sizes are CHOSEN to land the counts of §16.
- **A camp stance and a trade request can stand together** ("pay me or trade me"); otherwise one at a time.
- **Public or private:** camp stances are public (the whole league sees who is missing). A trade request starts
  private and goes public with his volatility, or after weeks with no answer.
- **The answer** is his team's, with an authority tag (Iron Rule 6, §13) and an event (B2).
- **Memory:** each man's stance, its cause, its weeks, the fines paid and whether it is public live in the steps'
  memory (`people.playerMemory.personality`), which a save keeps, so a stopped walk carried on is the straight
  walk.

## 4. Camp: holdouts and hold-ins

**Who weighs it:** on camp's reporting day, each man under contract for the season, and each man under the
franchise or transition tag (the game signs his tender the day he is tagged; a real tagged man signs it when he
chooses). His money grievance is the weekly money score's (his place in his position's pay against his place in
its talent), heavier in the last year of his deal or the year before, and heavier after a big season. Volatility
raises it, the loyalty need lowers it, men in their prime weigh money most (the shared stage curve).

**Holdout or hold-in** (Q10 a, the real rules): he weighs what the real deal puts on each. Staying away costs
$60,000 a day on a veteran deal from 2026 ($50,000 before; $45,000 on a rookie deal, which his team may waive),
a week's pay for each preseason game missed if he signed as a free agent, part of his bonuses if his team takes
them back, and the season's accrued credit toward free agency (which matters most to a man short of four).
Holding in costs none of those, so most men hold in, as most of the stars in ESPN's 2024 and 2025 trackers did.
A tagged man is the exception: in the real league he has not signed his tender, owes no fines and keeps nothing
by reporting, so he stays away, and ours does too. The deal's amounts run to 2030, its last league year; after
it they stay at 2030's (CHOSEN).

**His team's answer, each week of camp and the preseason (GM):**

- **Extend him** at his price (today's talks and extensions; on the user's team the cap habits warn).
  Since step 9 (§19) it comes to the table sooner the more it needs him this season, by last season's record and the
  course it has set; the years are for a man young enough for them, and an older starter on a later deal gets at most
  a raise for this season, from a team not set to rebuild, as 52 real stances ended.
- **Shop him:** he goes on the trade market's list (§5), at a lower price, since every GM knows.
- **Wait.** Fines add up; each week a chance that he gives in, rising with the fines paid and as the first game
  nears.

A hands-on president may take the talks over (§10.2).

**How it ends:** a new deal, a trade, giving in (he reports and practices, plays out his deal, and his mood and
his loyalty bond fall), or the season: a hold-in plays in the first game, and a holdout still away weighs going
on into it (§4.1).

**What it does:** a holdout is away from his team (his weeks are `withTeam` false: no practice growth, no
practice injuries, his own workouts); a hold-in is with it but does not practice (`practiced` 0). Either way
his backup takes his camp snaps (playing time, role clarity, position battles). A holdout on the reporting day
loses the season's accrued credit: franchise keeps a count of seasons lost that way in its memory and takes it
off his tender status (exclusive rights, restricted, unrestricted) when that is read, while credited seasons
keep setting his minimum pay, as the real deal keeps the two apart. Fines and any bonus taken back go on the
stance's end event for the news; neither touches the cap in this note (the real bonus credit comes the next
league year, CHOSEN to leave out). A stance settled by a deal lifts his mood; one he lost sours it.

### 4.1 Into the season (the owner's Q11 b)

**Who goes on:** a holdout still away on the Sunday before the first game, when camp's fines stop, weighs going
on by the same sum with the season's costs: a week's base salary for each week away (his base over the season's
weeks, as real game checks are paid), the bonus his team may take back (a quarter of what remains at the first
game he misses, the rest by the week after the fourth) and his place on the field. A tagged man who has not
signed weighs no pay, since he has none until he signs. Most give in or settle before the first game; going on
is rare, as in the real league (§16).

**Where he is:** on his team's reserve list as "did not report" (B6): off the 53, unpaid, his team free to sign a
man in his place. Injured reserve's rules (its four games, its returns) never read him.

**His team's answer, each week (GM):** extend him, shop him (the trade market may deal him until its deadline),
or wait. A hands-on president may take the talks over (§10.2), as in camp.

**How it ends:**

- **A deal or a trade,** as in camp. The 2024 holdout ended with a reworked deal after six games.
- **Giving in:** he reports and comes back to the 53 as a man back from injured reserve does, and practices a
  week before he plays (CHOSEN; the 2024 man played ten of the eleven games after his return).
- **The tag's deadline:** a tagged man unsigned at week 10 cannot play that season, as in the real league; he
  sits it out, and his stance ends at the season's end.
- **The season's end,** for a man still away (rare). His deal's year counts as served (CHOSEN; the real rules
  for a man away all season were not read).

**What it does:** his team plays without him (the depth chart), his weeks are away from his team (no practice
growth, Q14 a), and the news, the room and the fans' and media's mood read it as the weeks pass. His accrued
season is already gone (he missed the reporting day), and his credited season still counts from the games he
plays. The pay he gives up and any bonus taken back go on the stance's end event (`payLost`, `bonusTaken`, B1)
for the news, not the cap in this note (implied scope).

## 5. Trade requests

**When:** each regular-season week while the trade window is open, and at the offseason's moments (the
season's end, the draft, the opening of free agency, camp).

**Who:** a man whose mood has sat below a line for a few weeks, whose main grievance is one his team could
change: playing time, his role, a clash with his coach's style, a veteran's championship window on a team
that turned to rebuild, a successor drafted at his position, a coach he followed fired, or money (with a camp
stance). Volatility raises the chance and the loyalty need lowers it; winning damps it as it damps the mood.

**His team's answer (GM):**

- **Trade him.** He is always among the men his team shops, and his team's ties to him (the own-player bias
  of ADR-095's habits) fall away. Public, he goes for less (Q12): other GMs know his team has to move him.
- **Talk.** Settle the cause if it can move: more snaps (the head coach's call, through the depth chart), a
  clearer role. The talk works by the head coach's `motivation` and `culture` (the engagement director's
  `intervention` once that seat is filled).
- **Refuse.** He stays; his mood keeps sliding, and a leader's grievance carries into the room.

**How it ends:** traded, withdrawn (his mood back above the line), or the season's end (he may ask again).
The fans' and media's watch list (ADR-096's player readings) hears a public request.

## 6. Rehab plans and rifts

**When:** an injury that keeps him out four weeks or more, its length known the day it happens.

**The plan:** the team's doctors set his return week (today's healing). His body control decides how he takes
it: low takes the plan; in the middle he wants his own people beside the team's (a shared plan: no rift, his
return up to a week later, CHOSEN); high, with little trust in the team (his mood, his loyalty bond, and a
chance that he doubts the diagnosis; teams have no medical staff to rate yet, so every team's doctors read
alike), he goes his own way: `OWN_REHAB`.

**His team's answer (COACH, with the medical staff):** agree to his plan (a slower return, less control, the
rift avoided) or insist (the rift stands). A team that insists may fine him as the real deal lets it, for a
material failure to follow its doctors' program (progressively, at most $16,984 in 2026); the fine goes on the
stance's end event.

**What a rift does** (Q13): his return comes later by a spread (CHOSEN, one to four weeks), the weekly sour note
of ADR-102 §5 grows, his team's read of him falls (its durability and character reads), and a leader's rift
reaches the room. It ends when he is back, or gone (released, traded, retired). Voiding guarantees for missed
rehab (a real team did) is contract language, not the labor deal's, and is left out.

## 7. Retirement watch

**Built on retirement by choice** (ADR-087 AB8, `--retirement choice`, off by default): football identity and
mood join each man's yearly chance on the log-odds side, low identity and a bad mood toward stopping, with one
shift per group (age band by role, as the hurt push does) so each group's mean chance holds. The same number of
men retire; which men go changes, toward those for whom football is less of their life and the unhappy.

**The watch:** when a man's chance at the coming moment crosses a line, `RETIREMENT_WATCH` opens: people hear
it, and his GM may answer with rest, a lighter role or a new deal (the right call), or plan for his exit. It
ends when he retires, signs, or the moment passes. A walkaway in the middle of a season is not here. The real
deal lets his team ask a retiring man to repay the bonus for the years ahead; whether that weighs in his chance
is left to the step's tuning (CHOSEN to weigh it only if the checks hold).

## 8. Signings read the whole sheet

**Contract talks and free agency** weigh, inside today's 25% reach, every need with facts behind it, each by
the man's own weight (personality on):

| Need | Read from |
|---|---|
| Co-star gravity | the offering team's best players at the key spots; for a man who wants to be the centerpiece, the opposite |
| Reunion pull | a coach he played under, or teammates from before, on the offering team (the coaching tree becomes a recruiting asset) |
| Organizational competence | the offering team's last three seasons and its staff changes |
| Positional competition | the starter at his position there: a clear path or a fight, by his taste |
| Championship window | the offering team's stance and course (ADR-094) |
| Coaching style | the style match with the offering head coach (Spec #11 §5) |
| Spite | the team that let him go: its rival pulls him, it pushes him |

Market size, home region, business market and facilities wait for team facts (the players' survey); influence
waits for the game host.

**The GMs' tolerances** (ADR-102 §7) read free agents and trade targets as they read prospects: within a GM's
tolerance nothing changes, past it the man is marked down, far past it he is off his list. A team reads its own
men sharply and other teams' men through fog, and every public stance (a holdout, a public trade request, a
rehab rift) joins the public read of the man, as real teams know who held out.

## 9. Mood out of the season

ADR-102 left moods holding still between seasons. Here the weekly step runs through the offseason too, with
the needs that have facts then: money (deals signed, tags), loyalty (a coach he played under fired), coaching
style (a new coach), positional competition (a high pick or a signing at his position: the `SUCCESSOR`
moment), the championship window (the course set at the meeting), role clarity (the depth chart's moves) and
the room. Winning reads the last season, its damper fading through the spring; playing time is not scored with
no games. The pull keeps fading grievances whose causes are gone. So a veteran whose team drafted his successor
or fired his coach starts camp unhappy, and camp's stances read that.

## 10. The staff and the president

### 10.1 Players against an assistant, and coordinators fired in season

- **The complaint:** when a unit's acceptance of its coordinator (ADR-102 §6.3) stays below a line for three
  weeks while the unit plays below what was expected of it, its leaders go to the head coach (B3).
- **His answer (COACH):** fire the coordinator (the best position coach on that side takes the seat, as an
  interim does today), or back him (the unit's acceptance stays low and the room pays; the president's players'
  voice hears the room, but he never fires a coordinator the coach backs, Q6 b). The head coach's choice reads
  his view of the coordinator (ADR-084), his edge and his own seat's heat (a coach on the hot seat gives up his
  coordinator sooner).
- **Without a complaint,** a head coach may still fire a coordinator whose unit is far below expectation
  (`STAFF_RIFT`). Together they land coordinators fired in season at the real one or two a season (§16), and
  the carousel's coordinator changes stay in ADR-080's bands.

### 10.2 The president's hand

Hands-on (ADR-102 P2, rolled and kept) gives each president a small chance at three moments, the most
hands-on about once every few seasons (CHOSEN):

- **A star's holdout or extension:** he takes the talks over himself. A deal comes sooner and dearer, or the
  talks break and the star is traded, by his own read.
- **A big signing or trade:** he overrules his GM, signing the man the GM passed on or blocking a trade.
- **An interim head coach:** he picks his favorite (a former player of the team, or a coach he likes) over the
  rule's coordinator.

He never fires a coordinator the coach backs (Q6 b). Each act sends B4, moves his GM's and head coach's views of
him (ADR-084: being overruled opens a grudge), and `THE_BOSS` reads it (Q15).

## 11. Off-field marks and the public (Q4 b; ADR-100 step 7)

- **The marks**, kept vague in words: "legal trouble" (a personal conduct matter), "a suspension" under the drug policies,
  "a gambling violation", "conduct detrimental" (a team's own suspension). Each is rolled from real rates by kind.
- **The real count** (men and weeks COUNTED from nflverse's weekly rosters, 2020 to 2025; each man's reason REPORTED, from news
  reports and memory): 65 men with a team missed games for something off the field, 10.8 a season, 35 of them from week 1;
  his own club suspended 1.5 more a season, nearly all from week 13 on.

  | A season | men | games (the most common first) |
  |---|---|---|
  | performance drugs | 5.2 | 6 (two in three), 2, 4 |
  | personal conduct | 3.0 | 1 to 11, 6 or 1 the most common |
  | other substances, mostly drink-driving | 2.2 | 3 (two in three), 2, 4, 5 |
  | gambling | 0.3, and 0.7 indefinitely | 4, or a year |

  Men of 29 or older missed games more than twice as often as men under 25 (6.4 and 2.7 of every 1,000 on a week-1 list).
  Of the men suspended once, 3 were suspended again in their next 106 seasons, about eight times the rest's rate, on very few
  men. Arrests and citations that cost nobody a game are more common: about 38 a year since 2015 (REPORTED, a newspaper's
  database, to 2018).
- **Each man's propensity** is a hidden rating rolled fresh for every man, made-up and stand-in alike, never from a real man's
  record (Q2 a, Q4 b). How much it matters is read off the men suspended twice.
- **His team's answer** to legal trouble is its GM's: it stands by him or lets him go, by what the man is worth to it, how
  grave the matter is and the GM's tolerance. A suspended man is on his team's reserve list (petition B5), off the 53 and
  unpaid, and comes back when his games are served. A team may also suspend a man itself, for a game or a few, when his
  unhappiness boils over.
- **The public:** a man with a fresh mark is disliked by fans and media (ADR-096's player readings), the graver the matter the
  more, fading over seasons; signing or trading for him costs the team's fans' and media's mood (the owner's Q4 b idea), and
  the GMs' off-field tolerance (ADR-102 §7) reads him.

## 12. Benching to protect the cap: the cap work's

A real team out of the race may sit a man for the last games so that an injury cannot lock in next year's
money. It needs injury-only guarantees that turn full on a spring date (a date on the deal year, a contracts
edit) and deals that carry them; the made-up league could roll them, but the stand-ins' copied deals carry only
totals. Once deals carry it the behavior is small (a GM out of the race benches such a man; the room's trust
falls) and `GUARANTEE_BENCHING` tells it. Passed to the cap thread (Q16 a, ruled).

## 13. The user's team

Every answer is the team's call, with its authority (Iron Rule 6): extend, shop or wait, and a trade request's
answer (GM); the rehab plan and backing or firing a coordinator (COACH); the president's acts (PRESIDENT,
always the computer's). The user holds COACH and GM, so on his team each call is his. Until the game host has
the screens, every team's computer staff answer by their traits (`decidedBy` NPC), the user's included, and the
news tells it; the host then brings each call to him, as ADR-095's trade talks bring deals, with the cap habits
as warnings.

## 14. Growth and mood (the stories doc's Q7, decided here: a, Q14)

- **a (recommended, ruled):** mood never scales growth. Missed practice is the path, and it is the real one: a
  holdout, a hold-in and a man rehabbing away from his team all lose practice weeks, and their practice points
  with them. The career check moves only through that.
- **b:** also scale each week's practice gain by his mood, at most about 10% either way and league-neutral. A
  bust gets a cause, but no free data sizes it, it moves the most carefully tuned part of the game, and the
  career check runs again (Q14).

## 15. Contracts edits (proposed; each needs the owner's typed yes at its build step)

- **B1, stances.** `PlayerStance = "HOLDOUT" | "HOLD_IN" | "TRADE_REQUEST" | "OWN_REHAB" | "RETIREMENT_WATCH"`;
  events `PLAYER_STANCE_TAKEN { player; team; stance; cause: NeedId; public: boolean }` and
  `PLAYER_STANCE_ENDED { player; team; stance; how: "DEAL" | "TRADED" | "GAVE_IN" | "FIRST_GAME" | "WITHDRAWN" |
  "BACK" | "RETIRED" | "RELEASED" | "SEASON_END"; fines?: number; bonusTaken?: number; payLost?: number }` (money
  in dollars; `FIRST_GAME` is a hold-in's end, `payLost` an in-season holdout's unpaid weeks, §4.1). A private
  request going public sends `PLAYER_STANCE_TAKEN` again with `public: true`.
- **B2, the answers.** `STANCE_ANSWERED { player; team; stance; answer: "EXTEND" | "SHOP" | "WAIT" | "TALK" |
  "REFUSE" | "AGREE_PLAN" | "INSIST"; authority: Authority; decidedBy: "HUMAN" | "NPC" }`.
- **B3, the complaint.** `UNIT_COMPLAINT { team; seat: "OC" | "DC" | "STC"; coach: StaffId; answer: "FIRED" |
  "BACKED"; authority: "COACH"; decidedBy: "HUMAN" | "NPC" }`. A firing also sends today's `STAFF_DEPARTED`.
- **B4, the president's hand.** `PRESIDENT_STEPPED_IN { team; act: "TOOK_OVER_TALKS" | "OVERRULED_SIGNING" |
  "OVERRULED_TRADE" | "PICKED_INTERIM"; subject?: PlayerId | StaffId; talk?: TradeId; authority: "PRESIDENT";
  decidedBy: "NPC" }`. `talk` is the trade he stopped, whose talk ends `VETOED` (ADR-095 X6), a reason whose comment in
  contracts then names him beside the head coach (`talk` and the comment added 2026-12-26, before the owner's yes).
- **B5, off-field marks (with ADR-100 step 7).** Written in full 2026-12-26.
  - *The rating:* `offFieldRisk`, every position, `mental`, "How likely he is to find trouble away from the field: low stays out
    of it (ADR-105)", at the registry's next free version, with no default as the last three additions have (a map without it
    reads 50).
  - *The kinds:* `OffFieldKind = "LEGAL_TROUBLE" | "DRUG_POLICY" | "GAMBLING" | "TEAM_CONDUCT"`. The words stay this vague
    everywhere (Q4 b).
  - *The events:* `OFF_FIELD_MARK { player; team?; kind: OffFieldKind }` the day it comes out;
    `OFF_FIELD_ANSWERED { player; team; kind; answer: "STOOD_BY" | "RELEASED" | "SUSPENDED"; authority: "GM"; decidedBy: "HUMAN" |
    "NPC" }`, his team's answer; `PLAYER_SUSPENDED { player; team?; kind; by: "LEAGUE" | "TEAM"; games?: number }` (`games`
    absent = indefinitely); `SUSPENSION_ENDED { player; team?; games: number }`, the games he missed.
  - *The list:* `ReserveEntry.kind?: "DID_NOT_REPORT" | "SUSPENDED"`.
- **B6, did not report (Q11 b).** `ReserveEntry.kind?: "DID_NOT_REPORT"` (absent = injured reserve, as today; B5
  adds `"SUSPENDED"`): a holdout still away at the first game goes on `Team.reserve` with an entry of this kind in
  `reserveLog`, whose comment then reads "this season's reserve placements"; injured reserve's rules read only
  the entries without a kind. Old saves read as today.
- **No edit:** the lost accrued season (franchise memory), mood out of the season (`MORALE_CHANGED`), the needs
  (the sheet has all 21), coordinators' firings (`STAFF_DEPARTED`).

## 16. Build steps, and the checks

Each step is its own pull request, behind its own switch, off by default, merged only on the owner's yes.

1. Contracts B1 and B2; mood out of the season (§9).
2. Camp and into the season: holdouts and hold-ins (§4, §4.1); contracts B6.
3. Trade requests (§5).
4. Rehab plans and rifts (§6).
5. Retirement watch (§7).
6. Signings read the whole sheet; the tolerances in free agency and trades (§8).
7. Players against an assistant and coordinators fired in season (§10.1); contracts B3.
8. The president's hand (§10.2); contracts B4.
9. The checks below over many seasons, each part alone against its switch off, then together.
10. Off-field marks and the public (§11); contracts B5, with ADR-100 step 7.

The storylines that tell these (ADR-100 step 3 and the new kinds' stages) follow in narrative's own steps.

**The checks** (marks CHOSEN before tuning; real figures where they exist):

- **Switch off = today:** every game, deal, pick and firing of the sample seasons unchanged.
- **Camp:** 5 to 10 stances a camp league-wide, 2 to 4 of them away from camp; at least half settled by a new
  deal before the first game; 0 to 2 a camp ending in a trade (ESPN's two camps, REPORTED).
- **Into the season:** 0 to 2 holdouts a season league-wide, under one a season on average (one each in 2023 and
  2024, none of 2025's last four, REPORTED); most ending by the trade deadline; a tagged man sitting out a whole
  season rare.
- **Trade requests:** 3 to 10 a season league-wide, most on losing teams; a third or fewer ending in a trade
  that season.
- **Rehab rifts:** 1 to 4 a season league-wide.
- **Retirement:** each age band's count unchanged (by construction); men who retire before 30 lower in
  football identity than those who play on.
- **Coordinators fired in season:** 1 to 3 a season (the real one or two, REPORTED).
- **The president:** 1 to 5 acts a season league-wide; firing totals unchanged (ADR-102 step 5's).
- **No "good GM"** (added 2026-12-26, from step 6's look): with every step on, a GM's tolerance for personalities and his
  team's wins, each team against itself with the GMs' lists off, lean neither way by more than 0.1 of a win a season for
  10 points of tolerance. In step 6's look, with the steps that make a troubled man costly off, it leaned 0.09 ± 0.05 to
  the forgiving.
- **Held:** the career check's rows in their bands with camp stances and rifts on (missed practice only); the
  trade check's counts (ADR-095) with trade requests on; ADR-102's room marks with everything on; the draft check
  (ADR-086 D7) by ADR-102's D7 mark with signings' reads and the GMs' tolerances on, watching round 2's share ever
  a starter, which ADR-102's own reads left 2.2 points lower (ADR-102 §14, step 6's D7).

## 17. Questions for the owner

- **Q10** Camp holdouts. Since the 2020 labor deal, a star who skips camp is fined $50,000 a day and loses that
  season toward free agency, so most now "hold in": they show up and don't practice. Should ours follow those
  real rules?
  a) Yes, the real rules: fines, the lost season for staying away, so most hold in (recommended).
  b) Simpler: a holdout costs only the practice he misses, no fines and no lost season.
  **Answer (2026-12-25): a.** (The deal's text raises the fines to $60,000 a day from 2026, §4.)
- **Q11** A holdout into the regular season. It is rare: in 2023 and in 2024 one star each was still away as
  the season began (the 2024 one also asking for a trade).
  a) Not yet: every holdout reports by the first game, until the roster's reserve list gets a "did not report"
  kind, a later contracts edit (recommended).
  b) Now, with that edit; he misses games and their pay.
  **Answer (2026-12-25): b.** Built in §4.1, with petition B6.
- **Q12** A public trade request. When a player asks out in public, real teams usually get less for him.
  a) Yes: a public request lowers his price, and his team may still refuse and keep him (recommended).
  b) No: requests stay private and the price never moves.
  **Answer (2026-12-25): a.**
- **Q13** A rehab disagreement. A man who wants his own doctors and timing disagrees with the team's plan.
  a) He may come back later than the team's doctors say, and it costs his team's trust and the room
  (recommended).
  b) His return date never moves; only his mood and the room do.
  **Answer (2026-12-25): a.**
- **Q14** Mood and growth (your question 7 from the stories doc, which you left for this note).
  a) Mood never touches growth; a man who holds out, holds in or rehabs away from the team loses practice
  weeks, which is the real effect (recommended).
  b) Also make deeply unhappy men grow up to about 10% slower and happy men 10% faster in practice.
  **Answer (2026-12-25): a.**
- **Q15** The president's hand. How far may a hands-on president reach?
  a) Rarely, by his trait: take over a star's contract talks, overrule his GM on a big signing or trade, and pick
  his favorite as interim head coach; never fire a coordinator the coach backs (recommended).
  b) Only take over a star's contract talks.
  c) Nothing until the game has screens for him.
  **Answer (2026-12-25): a.**
- **Q16** Benching to protect the cap (a team out of the race sits a man so an injury can't lock in next year's
  money). Our deals don't yet have guarantees that turn full on a spring date, and the real contract data
  doesn't show them.
  a) Leave it to the cap work, which owns deal structures (recommended).
  b) Build a simple version now, for the made-up league only.
  **Answer (2026-12-25): a.**

## 18. Decision

The owner answered Q10 to Q16 on 2026-12-25 at 02:39Z, typed in the project chat: 10 a, 11 b, 12 a, 13 a,
14 a, 15 a, 16 a. So: camp follows the real deal's rules, fines, the lost accrued season and all, and most stars
hold in (§4); a holdout may stay away into the regular season, unpaid, on the reserve list's new "did not
report" kind (§4.1, B6); a public trade request lowers his price (§5); a rehab rift may bring a man back later
than the doctors' date (§6); mood never touches growth, missed practice being the path, which settles the
stories doc's Q7 (§14); a hands-on president's rare reach is a star's talks, a big signing or trade and an
interim's pick, never a coordinator the coach backs (§10.2); and benching to protect the cap is the cap work's
(§12). Each build step comes back as its own pull request; each contracts edit (B1 to B6) waits for the owner's
typed yes naming it.

## 19. Build record

**Step 1 (2026-12-25): contracts B1 and B2, and mood out of the season (§9).**

- **B1 and B2**, by the owner's typed yes of 2026-12-25 ("Yes, make contracts edits B1 and B2"): `PlayerStance`,
  `PLAYER_STANCE_TAKEN`, `PLAYER_STANCE_ENDED` and `STANCE_ANSWERED` as §15 writes them, their shapes pinned in
  `packages/contracts/test/behaviors.test.ts`. Nothing sends them until step 2.
- **Mood out of the season**, behind its own switch, off by default: franchise's `personality.offseason`, the
  season command's `--offseason-mood` (with `--personality`; `--load` carries on with the save's own) and the
  walk's `players.offseasonMood`. Every team is read at each week's end from the offseason's first to
  the preseason's last, by the needs that have facts then. Sizes, all CHOSEN:
  - last season's winning score, its damper and the room's last reading fade over the spring's 13 weeks (the
    season's review, free agency and the draft), a thirteenth less each week, none from the rookies' weeks on;
  - the room is read again only when the team is together, at camp and in the preseason (a `LOCKER_ROOM_READ` a
    team a week); camp's first week reads no room, the weeks after it camp's own; the units' acceptance of their
    coaches moves only in the season;
  - a teammate in his first league year with the team paid in his position's top third
    (`OFFSEASON_MOOD.newcomerPayPlace`) is positional competition out of the season, as a high pick is. In a
    first look it ran all year, and in-season moods came out about 4 points lower with twice the lost-room weeks
    (21 to 10 over three seasons), so it stops at the season's start: in the season his snaps and the depth
    chart carry it;
  - the weekly rate and pull are ADR-102's, and loyalty's fade after a head coach leaves keeps its eight weeks,
    so a coach fired at the season's end has faded by camp while a clashing new coach's style still weighs.
- **Switch off = today:** the season command's `--out` and printout are main's byte for byte on three seasons
  (the made-up league with and without `--personality`, the stand-in league with it); in franchise's tests,
  `offseason` false or left out gives the same walk, event for event, and with it on nothing but mood and the
  room changes.
- **A look** at three seasons of the stand-in league's walk (seed `s1-look`; growth, injuries, the trade market,
  the early classes and every part of personality on), the switch on against off (`/tmp`, not kept):
  - out of the season the step reported about 3,900 moves an offseason and 500 to 700 a camp and preseason, led
    by the pull back to calm, the window, money, coaching style and positional competition;
  - on camp's eve the league sat at -3.8 to -5.0 on average against +0.6 to +4.0 with moods held, a fifth to a
    quarter below -25 against a sixth, and 2 to 3% above 50 against 8 to 10% (the winning glow fades too);
  - veterans whose team drafted a successor high in the first two rounds were 11 to 12 points below the other
    veterans on camp's eve (with moods held, 2 to 10, whatever the season left); men under a new head coach 7 to
    13 points below;
  - camp's and the preseason's rooms averaged -2 to -7, the lowest -42, none lost; the season opened about 8 to
    12 points lower and closed the gap by mid-season: at the season's end the men the step reads every week (the
    53s and the reserve lists) were 0.4 points lower, 9.3% below -50 against 9.1% (the mood part alone, so the
    presidents' firings could not differ);
  - the practice squads are never read in the season (ADR-102 reads the 53s and the reserve lists), so their
    moods freeze at the cut-down: with the switch on at camp's lower level, 11 points lower at the season's end.
    The room never reads them. Reading them is left to ADR-102's own scope;
  - no measurable cost in time (about 110 seconds a stand-in season either way).
- **Not here:** the many-season checks of §16 (step 9) and the stances that read camp's moods (step 2). The
  season command's stop-and-load already parts from the straight season at the first week after the stop with
  the switch off (a coach and GM course argument, ADR-094, not kept in saves), so the exact carry-on through a
  save is checked in franchise's own test.

**Step 2, first half (2026-12-25): camp's holdouts and hold-ins (§4).** No contracts edit (B1 and B2 carry it).
Going on into the season (§4.1) is the second half, with B6.

- **The switch**, off by default: franchise's `personality.holdouts`, which needs the league year (it answers
  the stances; `runSeason` refuses it without one), the cap check's `--holdouts` (with `--personality`) and the
  walk's `players.holdouts`. The season command plays no contracts, so it has no `--holdouts`
  (`runRealSeason` refuses it). The step is `personality/stances.ts`, a day step after the weekly mood step, so
  it reads the week's moods; its sizes are `CAMP_STANCE` (`personality/rates.ts`).
- **Camp's reporting day** (training camp week 1 day 1, after the league year's camp extensions): each man on a
  team's roster weighs a stance when his deal for the season is one he has played under that a new deal could
  replace (a rookie deal once his third season is done, the real rule), or a tag. A man out hurt reports to
  rehabilitate (CHOSEN). The chance is a log-odds sum of his money grievance times his leverage, his
  unhappiness and his volatility, less his loyalty bond, as §3 has it, with two changes the looks below forced:
  - **his leverage counts his worth** (§3: "his standing and his worth at his position"): his place in his
    position's talent, a quarter of it off its starting lineup, times his worth over the league's yardstick (at
    most 1). His worth is what his position pays men of his talent (the pay at his place in its talent), less
    with age as the market's prices are; the yardstick is the pay at the league's 95th place among every deal;
  - **his grievance also reads the gap to his worth:** the larger of the weekly money score's (§4) and the log
    of his worth over his pay (at most 1.5), by his weight on money, × 1.5 in his deal's last year and × 1.25
    the year before. The weekly score reads places among every deal at his position, so it barely moves at the
    top of a position's pay, where real holdouts come from: a star paid like the fifteenth best sits at his
    position's 95th place against his 99th.
  One who takes it stays away (a holdout) or reports without practicing (a hold-in) by a second sum:
  volatility and grievance against what staying away all camp would cost him over his year's pay (camp's fines,
  half of them on a rookie deal, which his team may waive; a free agent's preseason pay; the bonus his team may
  take back), and the accrued season when he is short of free agency's four. A tagged man always stays away
  (Q10 a). A holdout under contract loses the season's accrued credit (`accruedLost` in the personality memory),
  which re-signing day takes off his tender status while his credited seasons keep setting his minimum pay.
- **Each week's end of camp and the preseason:** his team's GM answers (`STANCE_ANSWERED`, decided by the computer
  until the game host has the screens, §13). The league year extends him at his asking price when it is within
  the team's value of him × (1 + 0.06 × the weeks the stance has stood, at most 0.35) and every check of today's
  camp extensions passes (his age, the room, restructuring the team's other deals if short, next year's cap, his
  acceptance); otherwise it waits. A tagged man is never extended before the season is over. A holdout's fines
  add up ($60,000 a day on a veteran's deal from 2026, $45,000 on a rookie deal, REPORTED), and a man not
  extended may give in, more likely as the fines grow against his pay and as the first game nears. Shopping him
  waits for the trade market's list (§5, step 3); a president taking the talks over for step 8.
- **Camp's last day** (the Sunday before the first game): a hold-in plays in the first game without a new deal
  (`FIRST_GAME`); a holdout reports (`GAVE_IN`, with the bonus his team takes back) until the second half.
- **What a stance does:** a holdout is away from his team (no practice growth, no practice injuries, his own
  workouts); a hold-in is with it but does not practice; both are off the depth chart, so their backups take the
  camp snaps and the chart's cover labels read as an injury's (the stance events say why). A hold-in is back on
  the chart on camp's last day, for the first game; a holdout who settles or gives in that day misses it and
  practices a week first (CHOSEN, as §4.1 has for a man back in the season).
- **How it ends:** a deal lifts his mood 15 points; giving in or playing without a deal sours it 15 points and
  starts his loyalty bond's fade (all CHOSEN). The fines and the bonus taken back go on the end event, for the
  news, never the cap: a veteran's fines stand on a deal (mandatory, REPORTED), a rookie deal's are waived with it
  (CHOSEN). A man traded, released or retired ends his stance that day.
- **Sizes** (CHOSEN, `CAMP_STANCE`): a stance `base` -4.2, `grievance` 1.25, the gap at most 1.5, the yardstick
  the 95th place, `mood` 1, `volatility` 0.5, `bond` 1.5, the year before × 1.25, off the lineup × 0.25, a tag's
  floor 0.5; staying away `base` 1.5, `volatility` 0.5, `grievance` 0.5, `cost` 4, short of free agency 2.5, a
  rookie deal's fines at half; giving in `base` -3.5, `fines` 4, `near` 1.5; the team's stretch 0.06 a week, at
  most 0.35; the mood 15 either way.
- **Three looks** at the stand-in league's walk (the cap check's, four seasons a seed, growth, injuries, the trade
  market, the early classes and every part of personality on; `/tmp`, not kept). The stand-in file keeps a
  deal's years from its own season on, so its first camp (2026) has no deal a new one could replace, for camp
  extensions as for stances; the camps counted are 2027 to 2029.
  - **First, at the first sizes** (seeds `s2-look-a` to `c`): 3.6 stances a camp, none away, 7 of 43 settled by a
    deal. The men were cheap backups, a long snapper and kickers among them: the weekly score finds them
    underpaid against their talent, but they have little worth to hold out for. So leverage took his worth.
  - **The sizing:** every man who could take a stance on four seeds' reporting days (`f-a` to `f-d`, 16 camps,
    about 210 a camp) with his inputs, the sizes then found offline: with worth in leverage alone, about 7
    stances a camp but almost all cheap stars on rookie deals, who hold in, and half a holdout a camp; with the
    gap to his worth too, well-paid veterans whose market has moved past them take stances, and stay away more
    often than not.
  - **Second, on fresh seeds** (`s2-look2-a` to `d`, 15 camps): 8.7 stances a camp, 2.7 away, but 11% settled by
    a deal and 60% given in. A temporary log of the league year's answer (removed) found why: a fifth of the
    stances were over deals that only began that season, which the answer cannot replace (so the reporting day
    now takes only deals he has played under), and the rest stopped on the camp extensions' own checks: no camp
    extension for a man 29 or older (the market's age rule), his ask more than the team's stretch above its
    value, next year's cap or this year's room. Men also gave in before their teams had stretched, so giving in
    was slowed and the stretch widened (from 0.04 a week, at most 0.25).
  - **Third, on fresh seeds** (`s2-look3-a` to `d`, 12 camps):

    | Mark (§16) | Look | |
    |---|---|---|
    | 5 to 10 stances a camp | 8.7 (3 to 18); 2027's camps 9 to 18, 2028's and 2029's 3 to 12 | mean in, 5 of 12 camps in |
    | 2 to 4 of them away | 2.2 (0 to 8), a quarter of the stances | mean in, 2 of 12 camps in |
    | at least half settled by a deal | 15 of 104 (14%) | **missed** |
    | 0 to 2 ending in a trade | 4 in 12 camps, none above 2 | in |

    The rest ended with the man giving in (44) or a hold-in playing without a deal (40), and one released.
    Stars on their rookie deals were more than half the stances and a deal settled 7% of theirs (4 of 59);
    veterans under 29 got one 26% of the time (7 of 27), men 29 and older 22% (4 of 18: the age rule reads
    the age at which men change as his GM expects him to, which for some is younger than his own). What stops the rookie-deal stars' deals is the camp extensions'
    cap checks: in the log, next year's cap 10 of 24 and this year's room 5, his ask 9. Real teams plan room
    for their own stars' second deals; ours do not, so these stars' teams did not extend them before camp
    either. That planning is the cap work's (ADR-085), so the step leaves its checks as they are and keeps the
    miss; the cap thread is told.
- **Tests** (`personality.stances.test.ts`, 27): the real sizes, the chances' directions, each day of the step,
  what a stance does to the players' week and the chart, the league year's answer, the tender status with a lost
  season, and the walk (stances answered each week and over by camp's last day, a deal ending one on its day,
  stopped mid-camp and carried on through a save, and off, left out or false, event for event).
- **Switch off = today:** the season command's `--out` and printout are step 1's byte for byte on three seasons
  (the made-up league with and without `--personality`, the stand-in league with it); the cap check's two years
  on the stand-in league with `--personality` likewise, but for its timings; franchise's 109 test files pass.
- **Not modeled:** a heavier grievance after a big season (§4; the season keeps no player production yet).


**Step 3 (2026-12-25): trade requests (§5).** No contracts edit (B1's `TRADE_REQUEST` stance and B2's `SHOP`,
`TALK` and `REFUSE` answers carry it).

- **The switch**, off by default: franchise's `personality.requests`, which needs the trade market (`runSeason`
  refuses it without `trades`: his team shops him through it), the cap check's `--trade-requests` (with
  `--personality`; it refuses `--no-trades`) and the walk's `players.tradeRequests`. The season command plays no
  trade market, so it has none (`runRealSeason` refuses it). The step is `personality/requests.ts`, a day step
  after the weekly mood step (and camp's stances), so it reads the week's moods; its sizes are `TRADE_REQUEST`
  (`personality/rates.ts`).
- **His grievance against his team:** with the switch on, the weekly step keeps each man's recent grievance by
  need (each need's negative part of his week, cut by the winning damper as his mood's is, × his weight on it,
  over three quarters of last week's) and his weekly readings in a row with his mood below the line (-30), in
  the personality memory, which a save keeps. A man who leaves his team leaves them behind; on a new team he
  starts over.
- **Who asks, and when** (§5's moments): each regular-season week's end while the trade window is open (weeks 1 to
  9), and the offseason's four: the season's end, free agency's opening, the draft, camp's reporting day. A man on a
  roster with no request standing, his mood below the line for three readings, weighs asking once for each new
  reading, and again the day he takes a camp stance ("pay me or trade me"). With moods held still out of the season
  (step 1's switch off, as the cap check's command line plays it) that is the season's end and not the spring's
  three moments: a first one-season smoke, at the first sizes and weighing every man at every moment, asked about
  190 times in its one season, three fifths of them at the offseason's moments, all with the moods of the season's
  end. His cause is the need behind most of his grievance among those his team could change and that count for him
  now: playing time, his role, coaching style, a successor at his position, loyalty while its fade runs after a head
  coach he followed left, the championship window for a man 29 or older on a team that turned to selling or
  rebuilding, and money with a camp stance. The chance is §3's log-odds sum: his grievance on the cause × (0.15 +
  0.85 × his leverage), his unhappiness and his volatility, less his loyalty bond (camp's). His leverage is his
  place in his position's talent, half of it off the starting lineup. A request starts private
  (`PLAYER_STANCE_TAKEN`, `public: false`).
- **His team's answer** (its GM, decided by the computer until the game host has the screens, §13), the day he
  asks and each week's end while it stands with the window open:
  - **a talk** first when the cause can move (playing time, his role), once a request: the head coach's, which
    works by his `motivation` and `culture` and less with a volatile man (no team has an engagement director
    yet, whose `intervention` §5 reads once that seat is filled). One that works promises playing time (3
    points on the head coach's view of him in the depth chart, which can win him a close spot, until the season's
    end or he leaves) or a clear role (his role churn cleared); he withdraws, his mood 10 points up, and his
    weeks below the line start over;
  - **shop him or refuse:** shopping more on a selling or rebuilding team, less the more it needs him, more the
    longer the request has stood and once it is public. Shopping stands; a refusal is weighed again each week's
    end and told only when it turns. Refused, his mood slides each week, and a leader's grievance carries into
    the room through the room's own weekly read.
- **On the block** (the trade market, ADR-095): a man his team shops is first among the men it shops each time it
  calls, and his team calls to shop, whatever its stance; when the market draws a trade day's callers his team
  weighs 4 more (2 a seller or buyer, 1 a holder), so the league's calls keep the real timing and his team makes
  more of them; his team's ties to him (the GM's own-player bias) fall away; and once his request is public his
  team's keep value of him falls by a quarter of itself, so he goes for less (Q12 a).
- **Each week's end:** a private request goes public with his volatility, and surely after six weeks unsettled
  (`PLAYER_STANCE_TAKEN` again, `public: true`); he withdraws once his mood is back above -20 (`WITHDRAWN`). The
  fans' and media's watch list (ADR-096) hears a public request, with the cause `TRADE_REQUEST`.
- **How it ends:** traded, withdrawn, released or retired, or at the season's end, with every promise (he may ask
  again that day).
- **Sizes** (CHOSEN, `TRADE_REQUEST`): the line -30, three readings, three quarters kept a week; asking `base`
  -10.7, `grievance` 1.5, `floor` 0.15, off the lineup × 0.5, `mood` 2, `volatility` 0.6, `bond` 1.5, a veteran
  29; public `base` -2.5, `volatility` 1.5, sure after 6 weeks; shopping `base` -1, selling 1.5, rebuilding 1,
  `importance` 2.5, 0.2 a week, public 1; the talk `base` -0.5, `motivation` 1, `culture` 0.75, `volatility`
  0.5, the promise 3 points, the lift 10; refused, 2 a week × (0.5 + volatility / 100); withdrawn 10 above the
  line; public, a quarter off; the caller weight 4.
- **Looks** at the stand-in league's walk (the cap check's, four seasons a seed; growth, injuries, the trade
  market, the early classes, every part of personality and camp's stances on, moods held still out of the
  season; `/tmp`, not kept). The walk starts in the file's October, so its first season is part of one; the
  seasons counted are 2027 to 2029.
  - **First** (seeds `s3-look-a` to `d`, asking `base` -10): about 24 requests a season and 10.1 of them public
    (13.8, 7.8 and 8.8 in 2027 to 2029), just past the mark's top; 81% on losing teams; 2 a season
    traded that season (8%). Over the four seasons the causes were playing time 176, the championship window 75,
    coaching style 35, role 12, loyalty 8, a successor 5 and money 4.
  - **The sizing:** every man the first look weighed (28,684 man-moments, 25,086 in its full seasons) with his
    grievance, leverage, mood, volatility and bond, the chance then summed offline at other bases. At -10 the sum
    was 22.2 a season against the 23.9 drawn; -10.5 gave 16.0, -11 11.6, and -10.7 14.1 (9.3 in the season and
    4.3 at its end), about 6 of them public at the first look's share. -10.7 was chosen.
  - **Second, on fresh seeds** (`s3-look2-a` to `d`, 12 seasons):

    | Mark (§16) | Look | |
    |---|---|---|
    | 3 to 10 a season league-wide | 7.4 public a season (3 to 11; 7.5, 9.2 and 5.5 in 2027 to 2029), of 16.7 requests with the private ones | in; 11 of 12 seasons in |
    | most on losing teams | 81% on teams with a losing record when he asked, 7% even, 12% winning | in |
    | a third or fewer ending in a trade that season | 13 of the 89 public (15%); 18 of the 200 requests (9%) | in |

    The men who asked were starters 92% of the time (40% of the men weighed), the middle of their talent places
    0.82 and their ages 24 to 31 for the middle half. Their causes: playing time 106 (mostly starters whose
    snaps fell short of what their standing expects, ADR-102's need), the championship window 76, coaching style
    12, and 6 others. They asked in the season's weeks 140 times (8 to 24 a week, more from the sixth), at the
    season's end 58 and on camp's reporting day 2; they went public in the season 51 times, at the season's
    review 16, in free agency 21 and at camp once. Their teams talked 106 times and settled 49 (46%), shopped 105
    and refused 94. The requests ended withdrawn 86 times (49 by a talk, 37 with his mood back), at the season's
    end 77, traded 22 and released 4, and 11 stood at the walks' end.
  - **Trades, the switch on against off** (seeds `s3-look2-a` and `b` played again with it off, 6 seasons
    paired): 87.8 trades a season against 83.3 (the paired seasons' gaps -5 to +13), 55.7 with a man against
    53.0. Camp and the preseason had 20.5 against 14.3, where men who asked at the season's end stand on the
    block, and the spring a little fewer; the season's weeks 16.3 against 15.8. Each sits inside the trade
    check's real ranges (ADR-095 step 7: 50 to 102 a season; with a man 24 to 65, from camp to cut-down 9 to 27,
    in the season to the deadline 5 to 20). The trade check's own grade with requests on is §16's held check,
    for step 9. The walk took 20 to 23 minutes a seed either way, four processes at once.
- **Tests** (`personality.requests.test.ts`, 30): the chances' directions, his cause, the moments, who asks (the
  line, its weeks, once a reading, a camp stance, the causes that count only sometimes), the answer (the talk and
  what it settles, shopping or refusing, nothing while the window is shut), each week's end, the season's end, a
  man who leaves, quiet days and the seed; the market (on the block, valued without ties and for less once
  public, his team calling more and shopping him first), the depth chart's promise, the watch list; and the walk
  (requests only at the moments, every answer the GM's by the computer, each request ended once, the shopped men
  in their teams' calls, each grievance against his own team, stopped mid-season and carried on through a save,
  and off, left out or false, event for event, and refused without the trade market). The cap check's flag
  tests list `--trade-requests` with its run flags.
- **Switch off = today:** the cap check's two plain years and one year with `--personality --holdouts`, and the
  season command's `--out` (the made-up league with `--development --injuries --personality --offseason-mood`),
  are step 2's (a38876a5) byte for byte, but for timings; franchise's 110 test files pass (1,680 tests), and
  calibration's source scanners and touched tests (10 files, 134 tests).
- **Not modeled:** money as a cause without a camp stance (§5 ties it to one); the president's hand in the talks
  (step 8); the user's own team's answer on the screens (§13).

**Step 2, second half (2026-12-25): holdouts that go on into the season (§4.1).** Contracts B6, by the owner's typed
yes of 2026-12-25 ("Yes to B6"): `ReserveEntry.kind?: "DID_NOT_REPORT"` as §15 writes it, its shape and old saves'
reading pinned in `packages/contracts/test/behaviors.test.ts`.

- **The first half's switch**, off by default (`personality.holdouts`, the cap check's `--holdouts`, the walk's
  `players.holdouts`): with it on, camp's holdouts may now go on. It now needs the players' week too (`runSeason`
  refuses it with neither growth nor injuries on), which brings a man back to the 53. The day step is the same
  (`personality/stances.ts`); the list's moves are `personality/didNotReport.ts`, the sizes `SEASON_HOLDOUT` and
  `CAMP_STANCE.shop` (`personality/rates.ts`).
- **Shopping him, in camp too** (§4's second answer, which the first half left for step 3's list): each week a man is
  not extended, with the trade market on and its window open, his team may shop him instead of waiting, more on a
  rebuilding team (in the season, on one selling too) and as the weeks pass, less the more it needs him. Shopping
  stands. He is then on step 3's block: first among the men his team shops, its ties to him gone, for a quarter less,
  since every GM knows of a camp stance. A team shopping him over his trade request (§5) shops him over his stance
  too, and the other way round. His leverage is the one he had the day he took the stance, since a man off the depth
  chart no longer reads as a starter; his trade request reads the same one.
- **Camp's last day:** a holdout his team has not extended weighs going on by a log-odds sum: his volatility and his
  money grievance against what the season's first four weeks away would cost him over his year's pay (a week's base
  each, and the bonus his team may take back), and his place on the field (the less his team needs him, the likelier it
  plays another man for good). A tagged man weighs no pay but goes on less often: no deal can come before the season is
  over. A man who does not go on reports, as in the first half.
- **Where he is:** on `Team.reserve`, his entry in `reserveLog` of the kind DID_NOT_REPORT: off the 53 and its depth
  charts, his deal still counting in full against the cap (the pay he gives up goes on the end event alone), his place on
  the 53 filled at the next week's end with injured reserve on (without it, only when his team cannot field a side).
  Injured reserve's week, its four games, its eight returns and its season's end read only the entries without a kind.
  The list's moves send no events of their own.
- **Each week's end of the season:** his team answers as in camp. It extends him at his price, which comes down 5% for
  each week he has missed (at most 25%) and must pass every check of a camp extension, with every deal counted against
  the cap as from the first game; or shops him until the trade deadline; or waits. A man not extended may give in, more
  likely as the pay adds up against his year's and as the season's tenth week nears.
- **How it ends:** a deal, or giving in: he practices the next week, still on the list, and is back on the 53 at its end,
  before the depth chart is set, so he plays the week after (the 2019 man reported in the season's fourth week and played
  in its fifth); a bye makes it a week later, and a full 53 lets its weakest spare man go for him. A trade: straight to
  his new team's 53 that day. The tag's deadline: at the tenth week's end he may still give in; after it nobody answers
  and he sits the season out. The season's end (the offseason's first day): `SEASON_END`, his deal's year served, and
  everyone still on the list back on his team's roster.
- **The end event** carries camp's fines, `payLost` (a week's base, an eighteenth of the season's, for each week away) and
  the bonus his team takes back: a quarter of what camp left at the first game missed, then a seventeenth of the
  year's a week past the fourth, never more than all of it (REPORTED); taken from a man who gives in or sits the season
  out, left when a deal or a trade ends it (CHOSEN).
- **What reads him:** the weekly mood, as any man on the reserve list (no playing time to read); the room, his reach cut
  as a long injury's, in camp too; the fans' and media's watch list each week his team answers (the cause `HOLDOUT`);
  and his credited season, earned from the games his team played while he was not on the list (three or more, as for
  everyone).
- **Sizes** (CHOSEN): going on `base` 0.4, `volatility` 0.5, `grievance` 0.5, `cost` 4 over four weeks, `place` 1,
  `tagged` 3; giving in `base` -2.5, `cost` 3, `near` 1.5; his price 0.05 a week, at most 0.25; shopping `base` -3.4,
  selling 1.5, rebuilding 1, `importance` 1, 0.15 a week.
- **Three looks** at the stand-in league's walk (the cap check's, four seasons a seed; growth, injuries, the trade
  market, the early classes, every part of personality, camp's stances and trade requests on, moods held still out of the
  season; injured reserve on in two of the second and third looks' four seeds; `/tmp`, not kept). The seasons counted are
  2027 to 2029, 12 a look.
  - **First** (seeds `s5-look-a` to `d`; shopping at `base` -3.2, a team's last buy, hold or sell read in camp too): 9
    holdouts went on. But teams shopped 51 of camp's 121 stances (42%) and 16 ended in a trade, three in each of two
    camps: a team's buy, hold or sell is last season's until its first week's games, and nearly half the men's teams had
    ended it selling. So in camp only a rebuild counts now.
  - **Second, on fresh seeds** (`s5-look2-a` to `d`, `base` -2.8): 6 went on; 35 of 120 stances shopped (29%), 15 of the
    120 traded. Each answer's chance summed from its own inputs gave 32% at this size and 21% at -3.4, which was chosen.
  - **Third, on fresh seeds at the final sizes** (`s5-look3-a` to `d`):

    | Mark (§16) | Look | |
    |---|---|---|
    | 0 to 2 holdouts a season going on into it, under one on average | 5 in 12 seasons (0.4), never more than one; over the three looks 20 in 36 (0.6), never more than two | in |
    | most over by the trade deadline | 4 of the 5; 18 of the 20 | in |
    | a tagged man sitting out a whole season rare | none of the 20 was tagged | in (none seen) |
    | 5 to 10 stances a camp | 9.4 (4 to 14) | mean in, 6 of 12 camps in |
    | 2 to 4 of them away | 2.3 (1 to 4) | mean in, 9 of 12 camps in |
    | at least half settled by a deal | 11 of 113 (10%) in camp, one more in the season | **missed**, as in the first half, on the camp extensions' own checks |
    | 0 to 2 a camp ending in a trade | 10 in 12 camps, none above two | in |

    Teams shopped 32 of the 113 (28%). Of the 20 who went on in the three looks, 17 gave in, after 1 to 13 weeks (the
    middle one 6), two got a deal after two weeks each, and one was traded after seven and played for his new team that
    week; of the seven real ones, five reported, one got a deal and one, tagged, sat out the year. The pay each gave up was
    $0.1 to 1.2 million (their deals pay mostly in bonus money), and the bonus taken back from those who gave in $0.7 to
    12.8 million. Every man back played in the first game he could, and in the second and third looks nobody was ever in
    two places at once.
- **Tests** (`personality.seasonHoldouts.test.ts`, 26, and 10 more in the stance, request and injured-reserve files): the
  real sizes, the chances' directions, each day of the step (going on, each way it ends, the tag's deadline, the season's
  last week and its end), the list and who has reported, the credited season, the room and the watch list, shopping in
  camp and in the season, a trade off the list, injured reserve leaving him alone, and the walk (every man answered each
  week and back after his week's practice, nobody in two places, a full 53 making room, stopped with a man away and
  carried on through a save, and refused without the players' week).
- **Switch off = today:** four runs are main's byte for byte, but for timings, at 0886f112 and again at 178b0064 (the
  pocket fix's merge, brought into this branch): the cap check's two plain years, its two years with `--development
  --injuries --injured-reserve --personality --trade-requests` and its one year with `--development --injuries
  --personality`, and the season command's `--out` (the made-up league with `--development --injuries --personality
  --offseason-mood`). Franchise's 111 test files pass (1,716 tests), and calibration's source scanners and touched tests
  (14 files, 198 tests).
- **Not modeled:** the president taking the talks over (step 8); the user's own team's answer on the screens (§13); an
  in-season deal's first year counts whole against the cap, as every deal signed in the season does today.

**Step 4 (2026-12-25): rehab plans and rifts (§6).** No contracts edit (B1's `OWN_REHAB` stance and B2's
`AGREE_PLAN` and `INSIST` answers carry it).

- **The switch**, off by default: franchise's `personality.rehab`, which needs the players' injuries (`runSeason`
  refuses it without `players.injuries`), the cap check's and the season command's `--rehab-plans` (each with
  `--personality` and `--injuries`; `--load` carries on with the save's own) and the walk's `players.rehabPlans`. The
  step is `personality/rehab.ts`, the last of the personality's day steps; its sizes are `REHAB`
  (`personality/rates.ts`).
- **Whose plan he takes**, the day a man on a roster or reserve list is hurt for four weeks or more (practice squads
  are not read):
  - **his own way** (`OWN_REHAB`, private at first) by a log-odds sum: his body control, his unhappiness and whether he
    doubts the diagnosis, less his loyalty bond. He doubts it by a chance that grows with his weight on facilities and
    medical, and more when he has been hurt the same way before (an addition: the same doctors cleared him then);
  - else **a shared plan**, by his body control: none at 30, all at 70, a share between;
  - else **the doctors' plan**. A shared plan and the doctors' are quiet, with no stance and no event.

  A man in a camp stance or with a trade request standing takes no second stance (§3), and a man rehabbing his own way
  does not ask for a trade.
- **His team's answer**, the same day: its head coach's (COACH, decided by the computer until the game host has the
  screens, §13). He agrees more with a strong culture, less with an edgy temper, more to a man he needs (his place in
  his position's talent, half of it off the lineup), more when none of the weeks a rift could add has a game in it, and
  less on a team buying this season. Agreeing lifts the man's mood 10 points and stays between them. Insisting is a rift.
- **Each week's end of a rift:** for its first three weeks his team presses him.
  - It fines him as the labor deal lets it (REPORTED): 40%, 70%, then all of the league year's most, $6,794, $11,889 and
    $16,984 in 2026. The deal also lets a man follow the reasonable advice of a second doctor of his own (REPORTED), so
    two rifts in three (CHOSEN) have one behind them and draw no fine.
  - He may give in (an addition): less with his body control, his unhappiness and his volatility, more with a loyalty
    bond and as the fines weigh against a week's pay. He is back on the doctors' plan and date, his mood 10 points down,
    and his team forgets the rift.
  - A rift goes public with his volatility, and surely the week the doctors' date passes without him
    (`PLAYER_STANCE_TAKEN` again, `public: true`). The fans' and media's watch list hears it (the cause `REHAB_RIFT`).
- **How much later he is back**, in whole weeks drawn once, a week before the doctors' date, and put on his injury: 0 or
  1 on a shared plan, 0 to 2 on his own plan when his team agreed, 1 to 4 in a rift. No event of its own tells it;
  `INJURY_HEALED`'s day does. The practice he misses is the only thing that reaches his growth (Q14 a).
- **What a rift does** besides: the weekly sour note doubles (it stops under a plan he trusts, shared or agreed); his
  voice in the room stays whole, and a starter's if he was one the day he was hurt, so a leader's rift reaches the room;
  his team reads him lower that season and the next, wherever it judges its own men (cuts, extensions, re-signings and
  trades): his points over the replacement grade count for two and a half weeks of the season fewer, half as much again
  or half as much by its GM's tolerance for men who trust their own doctors (ADR-102's, which every GM holds from the
  first rift on); and its ties to him fall away when it weighs a trade. Other teams do not read it yet (step 6).
- **How it ends:** over that injury (`BACK`), giving in (`GAVE_IN`), or gone (`TRADED`, `RELEASED`, his deal running out
  too, or `RETIRED`), with the fines on the end event.
- **Sizes** (CHOSEN but the fines, `REHAB`): doubt 0.12 × his weight, 0.12 more hurt the same way before; his own way
  `base` -6.2, `control` 4, `mood` 3, `doubt` 2.5, `bond` 1.5; agreeing `base` -0.75, `culture` 1, `edge` 1,
  `importance` 1, `noGames` 1.5, `race` 0.75; giving in `base` -1, `control` 1, `mood` 2, `volatility` 1, `bond` 1.5,
  `fines` 0.5; public `base` -2, `volatility` 1.5; the read 2.5 weeks, one season more, `tolerance` 0.5.
- **The sizing:** every man hurt for four weeks or more over 16 test seasons of the stand-in league's walk (the cap
  check's, four seasons a seed, seeds `s6-size-a` to `d`; growth, injuries, injured reserve, the trade market, the early
  classes, every part of personality, moods moving out of the season too, camp's stances and trade requests on; `/tmp`,
  not kept), about 600 a season, 460 of them in the season's weeks and 76% starters, with his body control, mood, bond
  and history. The chances summed over them gave 4.9 men a season going their own way and 2.1 rifts at the sizes chosen.
- **The look** at the same walk with `--rehab-plans` on too (three seasons a seed; `/tmp`, not kept): six fresh seeds at
  the sizes chosen (`s6-look-a` to `f`), and nothing changed after them. The walk starts in the file's October, so the
  seasons counted are 2027 and 2028, 12 in all; the men described are those of all 18.

  | Mark (§16) | Look | |
  |---|---|---|
  | 1 to 4 rifts a season league-wide | 2.6 (1 to 5) | mean in, 11 of 12 seasons in |

  Besides the rifts, 4.2 men a season went their own way with their team's agreement and about 180 shared the plan, of
  the 620 hurt that long. The 107 who went their own way were men who trust their own people (the middle one's body
  control 59, against 39 among everyone hurt that long) and unhappy ones (the middle mood -20 against 2), 83 of them
  starters. Of the 37 rifts 13 ended with the man giving in, 14 with him back, 9 with him gone (for most his deal ran
  out) and one stood at a walk's end; 23 went public and 19 drew fines, $6,998 to $37,840 a man. All the plans together
  brought men back 80 weeks later a season league-wide, 39 of them weeks of the season, against the 5,250 player-weeks a
  regular season misses. Two of the seeds played again with the switch off missed 20,422 player-weeks over their four
  full regular seasons against 20,499 with it on, and made about as many trades (466 against 479 over six seasons).
- **The right call** for the head coach is not the same for every man: insisting won back the doctors' date with a
  content, even-tempered man often enough (the 13 who gave in had a mean mood of -8 and volatility of 44, the 24 who
  stood -27 and 56), and with the rest cost a longer absence, a sour man with a whole voice in the room and a lower read
  of him. Agreeing cost a week on average and nothing else.
- **Tests** (`personality.rehab.test.ts`, 38, and one in the request file for the trade market's ties): the chances'
  directions and the labor deal's fines; whether games are at stake; who chooses (four weeks or more, a roster or reserve
  list, the injury he has now, no second stance) and his head coach's answer; each week's end (the fines, giving in, going
  public, the later weeks drawn once and bringing him back exactly then); each way a plan ends; quiet days and the seed;
  the weekly mood and the room; the team's read and its GM's tolerance; the watch list; and the walk (plans only the day a
  man is hurt, every answer the head coach's by the computer, nobody back before his team's date, stopped mid-season and
  carried on through a save, off, left out or false, event for event, and refused without injuries). The cap check's and
  the season runner's switch tests cover `--rehab-plans`.
- **Switch off = today:** four runs are main's (e29c39ab) byte for byte, but for timings: the cap check's two plain years,
  its two years with `--development --injuries --injured-reserve --personality --trade-requests` and its one year with
  `--development --injuries --personality`, and the season command's `--out` (the made-up league with `--development
  --injuries --personality --offseason-mood`). Franchise's 112 test files pass (1,755 tests), and calibration's source
  scanners and touched tests (14 files, 200 tests).
- **Not modeled:** a medical staff to rate (every team's doctors read alike); a new head coach taking up an old rift
  again; the user's own team's answer on the screens (§13); the news of a rift, which follows in narrative's own steps.

**Step 5 (2026-12-26): who stops, and the retirement watch (§7).** No contracts edit (B1's `RETIREMENT_WATCH` stance and
B2's `TALK` and `WAIT` answers carry it).

- **The switch**, off by default: franchise's `personality.retirement`, which needs players who retire by their own
  choice (`runSeason` refuses it without `players.retirement: "choice"` and growth or injuries), the season command's
  `--retirement-watch` (with `--personality`, and `--retirement choice` or `--ability-rules`; `--load` carries on with
  the save's own) and the walk's `players.retirementWatch`. The cap check's command has no flag for it, for it has none
  for retiring by choice. The step is `personality/watch.ts`, the first of the personality's day steps after the weekly
  one; its sizes are `RETIREMENT_WATCH` (`personality/rates.ts`).
- **Who stops:** at each of the year's three own-choice moments (ADR-087 §12.4) a man's log-odds move by how little of
  his life football is (his football identity) and by his unhappiness, then one shift per age band and role (free agents,
  the season's starters, the rest) brings each group's mean chance back to what it was (`pushEach`,
  `players/retirement.ts`). As many men go as without it. The stop chance of the men just let go (ADR-087 §12.15) moves
  the same way. `retirement.ts` still reads no sheet and no position: it is handed one number a man.
- **The day men are heard**, the offseason's first (`RETIREMENT_WATCH`, public at once): every man on a roster or a
  reserve list is heard thinking about it by a chance that grows with his own chance of going that year.
  - The older he is, the more people ask: all of it from 32 on, a tenth of it at 29 and under, whose retirements come as
    a surprise.
  - The better he is, the more people ask: nobody asks about a man in the lower half of his position's talent, everybody
    about its best, as reporters do (the real list was mostly regulars).
  - The cause is the largest of his reasons: home and family (a low football identity), his health, a lost job, fading
    ratings, or his unhappiness (the need behind his grievance, or winning).
  - A man who signs for the coming season that same day (a practice squad's man, his future deal) has decided. One in a
    camp stance or rehabbing his own way takes no second stance (§3), and a man on a watch asks for no trade and takes no
    rehab of his own.
  - Heard weighing it, he is likelier to go: 3 on his log-odds, in the same groups, so as many still go in all.
- **His team's answer**, the same day: its GM's (GM, decided by the computer until the game host has the screens, §13).
  - **Talk to him** (`TALK`: rest, and an early word about his part), more the more his team needs him (his place in his
    position's talent, half of it off the starting lineup) and on a contender, less on a rebuilding team. The talk takes
    up to 2 off his log-odds, by his head coach's motivation and culture and his bond with the team, and lifts his mood
    10 points. What it costs: his team goes on counting on him, so it has nobody ready if he goes all the same, and back
    on that team he takes part in half of camp's practices, the only thing that reaches his growth (Q14 a).
  - **Plan for his exit** (`WAIT`): wherever it judges its men (cuts, re-signings, extensions, trades) his points over
    the replacement grade count 30% less, and on draft day it chooses, and answers its phones, as if he were gone.

  Every other team counts on him 30% less too until he decides, in free agency and in trades.
- **How a watch ends:** he retires (`RETIRED`), signs a deal of his own (`DEAL`), is traded (`TRADED`), or says he is back
  (`WITHDRAWN`): one in ten of those still thinking after the first moment has passed, just over half after the second,
  and everybody on camp's first day. A tag or a tender is his team's doing and ends nothing; a man whose deal runs out, or
  whose team cuts him, is still thinking.
- **Changed from §7's words:**
  - the watch opens by a draw from his chance over the year, once, the day the season is over, not by a line crossed at
    each moment, which would name every man past it and none short of it;
  - the answers are two. A lighter role in games waits for the coaches' snap sharing (ADR-097), so his rest is a lighter
    camp. A new deal is no answer of its own: a man whose deal is up is re-signed or not by the market's own rules, and
    camp's extensions, by their age rule, would refuse nearly every man this is about;
  - the bonus his team could ask back does not weigh in his chance: the count of retirements by deal size (2026-12-19)
    fitted any weight on money ahead, so there is nothing to fit it to.
- **Sizes** (CHOSEN, `RETIREMENT_WATCH`): the lean `identity` 1.5, `mood` 1; heard `rate` 3.5, `asked` a tenth at 29 to
  all at 32, `standing` none at 0.5 to all at 1, `heard` 3; the answer `base` -0.5, `importance` 2, `bench` 0.5, `contend`
  0.5, `rebuild` 1; the talk `most` 2, `base` 0.5, `motivation`, `culture` and `bond` 0.25 each, `lift` 10; `rest` 0.5;
  `leaving` 0.3; `back` 0.1 and 0.55. The lean is a guess kept near what the rules give a man's health and his job (0.7 and
  0.6): a man for whom football is little of his life (25) and who is very unhappy (-55) is pushed as hard as by a long
  injury and a lost job together.
- **The sizing:** every man's own-choice inputs, sheet, mood, role and team at the season's end and at each moment, over
  12 offseasons of the stand-in league's walk (the cap check's, four seasons a seed, seeds `s7-size-a` to `d`; the aging
  redesign's rules and the money rules, growth, injuries, the trade market, the early classes and every earlier part of
  this ADR on; `/tmp`, not kept), replayed 200 to 300 times an offseason at each set of sizes. Opened by a man's chance
  alone, nearly half the watches fell to men under 30, whom the real list hardly names; hence people ask an older man more.
- **What a first look found** (four fresh seeds, `s7-look-a` to `d`), put right before the look below:
  - a team's need of a man read next season's deals only, so a good man whose deal was up was worth nothing to it and it
    planned for his exit;
  - a man who had signed for the coming season that same day could be heard thinking about retiring;
  - by their chance and age alone, the men heard were often men no team wanted back: 85 of 205 were on a team in the next
    season's first week. Hence people ask a good man more. In the replay 59% then play the next season, at 15.5 watches
    an offseason, 81% of the men 31 or older and 27% going.
- **The look** at the same walk with the switch on too, on the first look's seeds again (four seasons a seed, 12 finished
  offseasons; `/tmp`, not kept), at the sizes the replay chose, and nothing changed after it. The marks were set before any
  of the league's numbers were read; the third was first read as "did not retire", and is read here as the real count is.

  | Mark (CHOSEN 2026-12-25 from the real count) | Look | |
  |---|---|---|
  | 8 to 20 men heard an offseason (real 16) | 15.7 (7 to 23) | mean in, 9 of 12 offseasons in |
  | at least 60% of them 31 or older (real 81%) | 79% | in |
  | 55% to 80% of them on a team's 53 at some time the next season (real 69% played) | 59% | in |
  | retirements by choice as with the switch off, in each age band | 430 against 438 over the 12 offseasons: 65 and 56 to 25, 100 and 108 at 26-28, 110 and 107 at 29-30, 76 and 82 at 31-32, 79 and 85 from 33 | in, within the draws' noise |
  | men under 30 who go at least 5 points lower in football identity than those who play on (§16) | 51.1 against 60.6 | in |
  | nobody still thinking after camp's first day | nobody, in 16 camps | in |
  | teams talk to 35% to 75% of them (a guess), more the more they need the man | 57%: 85% on contenders, 36% on rebuilding teams; 62% of the third they need most, 54% of the rest | in |

  Of the 188 men 52 went, 29 signed a deal of their own while they thought about it, and 107 said they were back; 29% had
  settled it by the first moment and 67% by the second. 47 of the 111 who played the next season were with the same team in
  its first week (five of the real 11). Their reasons were their health (65), a veteran's window on a team that had turned
  to selling or rebuilding (42), fading ratings (32), home and family (21), a lost job (17), money (9) and the coach (2).
- **The right call** for the GM is not the same for every man. Of the 88 with a deal for the next season, 8 of the 59 he
  talked to went, against 13 of the 29 whose exits he planned for, and 35 of the 59 were back in the first week: a talk is
  right for a man he wants and has under contract. Of the 100 whose deals were up, 7 of 48 went after a talk against 24 of
  52, but the talk mostly did another team the favor: 28 of the 48 were elsewhere in the first week and 3 with him. Its
  costs are a lighter camp (about five men a season) and nobody ready behind a man who goes all the same (15 of the 107).
- **Tests** (`personality.watch.test.ts`, 36): the chances' directions; each man's push with his group's total held, the
  let-go men's too, and no push as today to the byte; the day men are heard (who, the cause, the answer, one stance at a
  time, a good man whose deal is up, a man who signed that day); each way a watch ends and the lighter camp; the teams' read
  of him in the market and on draft day; the other steps and the fans' and media's watch list; and the walk (stopped in the
  spring and carried on through a save, off, left out or false, event for event, and refused without retiring by choice).
  The season runner's and the cap check's switch tests cover the walk's switch and `--retirement-watch`.
- **Switch off = today:** seven runs are main's (21ddb28b) but for timings: two seasons of the stand-in league's walk with
  every earlier part of this ADR on, every event and the people after each season, once as the look plays them and once
  with the push after injuries and the let-go men's stop chance on (ADR-087 §12.15 and §12.16, whose code this step
  shares); the season command's `--out` with `--ability-rules --hurt-retire --let-go-stop --deal-rates`, and with
  `--personality --offseason-mood`; and the cap check's `--out` for two plain years, for two with `--development --injuries
  --injured-reserve --personality --trade-requests`, and for one with `--development --injuries --personality`. Franchise's
  whole suite passes (113 test files, 1,791 tests), and calibration's source scanners and touched tests (14 files,
  202 tests).
- **Not modeled:** walking away in the middle of a season; coming out of retirement; less work in games (it waits for
  ADR-097); the user's own team's answer on the screens (§13); the news of a watch, which follows in narrative's own steps.

**Step 6 (2026-12-26): signings read the whole sheet, and the GMs' tolerances outside the draft (§8).** No contracts edit.

- **Two switches**, both off by default; each needs the players' personality and the league year (`runSeason` refuses either
  without them), so the season command has neither:
  - the players' side: franchise's `personality.signings`, the walk's `players.wholeSheet`, the cap check's `--whole-sheet`;
    `personality/offers.ts`, its sizes `SIGNING`;
  - the GMs' side: `personality.tolerances`, `players.gmTolerances`, `--gm-tolerances`; `personality/character.ts`, its sizes
    `LEAGUE_CHARACTER` (both in `personality/rates.ts`). Its one day step is the last of the personality's.
- **What a team is to a man**, wherever he weighs an offer: his own team's when it re-signs him, extends him in camp or
  answers his stance, and every offer in free agency. Each need is a score from -1 to 1, weighed by his own sheet and his
  career stage, inside the same 25% of an offer's worth its other terms already shared; a full score on a need of
  ordinary weight is worth about 5% of the offer's money:
  - **co-stars:** how many men of the best twentieth of their own positions play there; a man who wants to be the
    centerpiece (his own production a top need, co-stars not) likes fewer;
  - **how it is run:** its mean record over three seasons, less each head coach and GM it has changed in them;
  - **competition:** his path to a job there, a clear one or a fight for one by his taste (football identity);
  - **the window:** the course it has set, and in the season its stance;
  - **coaching style:** his match with its head coach and his side's coordinator;
  - **the locker room:** its last reading (an addition; §8's table left it out, and the facts are there);
  - **reunion:** the head coach there has coached him before, or his side's coordinator there has (0.3 as much), either of
    them at half when that was at this same club, which has let the man go since, and the men there he has played with, a
    doubling at a time;
  - **spite:** the team that let him go pushes him away, and its division rivals pull him, more after a release than after
    a deal that ran out.

  The first six are read against the league's mean, so they move a man between teams and lift nobody's price alone. A
  reunion and spite are his own history, read off the contracts book and the coaches' careers. A copied league's book starts
  with its first day's deals, so old ties are few at first and grow as the walk goes on.
- **The team's half of a tie** (an addition). In our market a free agent mostly hears from one team at a time: 94% of the
  rounds in which a man got an offer had one, so how he weighs it settles little and who calls him settles much. So when a
  team picks which free agent to call first, a man it has ties to counts as helping it more, each tie on top of the others:
  a coach asks for the men he has had, players for their old teammates, and a rival knows a man from two games a year. The
  team he has just left knows him the same way, its coach at half, and less if it let him go. Only the order of its calls
  moves, not what it thinks he is worth nor what it would pay.
- **Whose list he is on:** each GM weighs every man of the league by the tolerances ADR-102 §7 gave him for the draft, in
  everything that judges men by the view ahead: free agency, re-signing, extensions, cap cuts, cut-down day, claims, practice
  squads, the season's signings and trades. Never a depth chart or a game.
  - Within his lines nothing changes. Past one the man is marked down by the draft's own mark, his own men too. Far past one
    he is off the list: a man of another team, or of none, is one his team neither signs nor trades for, and his own man gets
    no new deal, unless he is its last at a starting seat.
  - A GM knows his own men, and last season's, as they are. Everyone else he reads through fog, as the draft's prospects: the
    typical man, what the league has heard of him (one lasting reputation, as blurry for a rookie as the draft's public read
    and sharper with his years), his own scouts' read of him that league year, and what his public stances say.
  - A stance the league heard of joins that read for its league year and the next: a holdout or a public trade request reads
    as a temper (the request more), a public rehab rift as a man who trusts his own doctors.
- **The real counts** (COUNTED; Over The Cap's deals as nflverse kept them on 2026-10-23, joined to nflverse's 2002-25
  rosters and nfldata's games): 10,439 free agents who changed teams in 2013-26. For the 2,665 whose deal paid $2 million a
  year or more in 2026 money, a choice among the other 31 teams, each weighed by how many others it signed that spring:

  | What the team was to him | Signed him, against a like team |
  |---|---|
  | its head coach had been his head coach before | ×2.29 (1.8 to 2.9) |
  | each doubling of the men there he had played with | ×1.12 (1.06 to 1.2) |
  | a division rival of the team that had released him | ×1.41 (1.1 to 1.7) |
  | a division rival of the team his deal ran out with | ×1.16 (1.0 to 1.3) |
  | a club he had been with before, that alone | ×0.87 (0.7 to 1.1), none |
  | its win share last season, 31 and older against 27-28 | ×1.55 a full share (1.05 to 2.3) |
  | the same, 26 and younger | ×0.52 (0.3 to 0.9) |

  They fold in both halves, the player's pull and the team's asking for him. Split in two, the old head coach pulled ×2.9 (2.2
  to 3.9) where he had moved to a new team, and ×1.7 (1.2 to 2.3) where it was the man's old club with the coach still there:
  that club had let him go once already. Near the minimum they were ×3.0 and ×1.6. The coach's tie lasts: ×2.4 in his later
  seasons with a team against ×2.6 in his first (all 10,439 deals, simple shares). Not in that count, which reads men who
  changed teams: about four in ten of the unrestricted free agents who sign once the market is open go back to the team
  they had just left (REPORTED, the league's own releases for three springs of the 2000s).
- **Sizes** (`SIGNING`, `LEAGUE_CHARACTER`). FITTED to the count, both halves together (below): on a reunion's scale, where
  a head coach who has moved is 1, his side's coordinator is 0.3, either at the old club half of that, and each doubling of
  old teammates 0.115; a rival of the team that released him is 0.16, of the one his deal ran out with 0.06; and a team
  counts a man it has ties to as helping it 0.75 more for each point of them. These are not in proportion to the count: a
  small tie settles between men a team would call at about the same time, so a team's calls turn on it by more than its
  size. The rest are CHOSEN: 0.15 a co-star past the league's mean; 2 times a win share past even, less 0.15 a change; 8
  rating points to a clear path or none, and a taste for the fight from a football identity of 50 up to 100; -0.3 the team
  that let him go. The GMs' side takes ADR-102's lines, marks and scouts; its own are a reputation twice as sharp after six
  seasons, what a stance reads as (a holdout 70 on volatility, a request 80, a rift 90 on trusting his own doctors, each
  with an error) and that it is remembered for its league year and the next.
- **Changed from §8's words:**
  - "the key spots" are the best twentieth of every position, whatever it is: nothing here goes by position;
  - scheme fit, his own production and a clear role are on the sheet too, but no offer shows them yet, so they wait, beside
    the needs §8 already left out.
- **The sizing, in two rounds** (the stand-in league's walk as the earlier looks played it: the cap check's, with growth,
  injuries, the aging redesign's rules, the money rules, the trade market, the early classes and the players' personality;
  `/tmp`, not kept).
  - *First* (seeds `s8-size-a` to `d`, three seasons each): with the man's half alone, a team whose head coach had coached
    him signed a man ×1.1 as often as a like team, where the real count says ×2.3: what a team is to him moves its offer by
    4% (1 SD), and decided 45 of the 370 rounds in which he had two or more. So the team's half came, its size fitted with
    every spring market day also played from the same morning without it.
  - *The first look missed its mark on it* (seeds `s8-look-a` to `c`, below): fresh leagues, an old head coach at ×1.06 and
    ×1.21. A coach and a dozen old teammates counted for no more than the coach alone, the team a man had just left did not
    count its own ties to him, and with both switches off our league starts lower than even: a team whose head coach had been
    his signs him ×0.8 as often as a like one. The real count, split in two, then showed how much more a coach pulls from a
    new team than from the club that already let the man go.
  - *Second* (seeds `s8-size-a` to `d` again, and `e` to `h`, four seasons each): fifteen versions of the team's half on
    the same mornings. With the ties adding up, what a walk would show among the deals of $2 million a year or more (the
    switched-off leagues' own odds, times each version's change on the same mornings):

    | A point of ties counts as | Head coach who has moved | Head coach at the old club | His side's coordinator | Rival, after a release | Rival, deal ran out | A doubling of old teammates |
    |---|---|---|---|---|---|---|
    | the real count | ×2.92 | ×1.67 | | ×1.41 | ×1.16 | ×1.12 |
    | both switches off | ×0.79 | ×0.65 | ×0.99 | ×0.97 | ×0.99 | ×0.98 |
    | 0.4 more help | ×1.95 | ×1.38 | ×1.86 | ×1.56 | ×1.10 | ×1.05 |
    | 0.6 | ×2.19 | ×1.57 | ×2.25 | ×1.70 | ×1.15 | ×1.08 |
    | 0.8 | ×2.42 | ×1.57 | ×2.48 | ×2.13 | ×1.19 | ×1.13 |
    | 1.1 | ×2.78 | ×1.54 | ×2.79 | ×2.39 | ×1.28 | ×1.17 |

    Those versions had a coordinator at half a head coach and a rival at 0.4 and 0.2, which pulled too much. The sizes above
    were read between them: 0.75, with the coordinator at 0.3 and a rival at 0.16 and 0.06.
- **The look**: twelve fresh leagues of five seasons (seeds `s8-look-f` to `i`, each with both switches off, the players'
  side alone and both; the walk of the sizing), against marks set before any league number of this step was read. The GMs'
  side alone was played in the first look (three leagues, five seasons) and met every mark of its own there (its median GM
  1.2%, tenths 0.2% and 5.6%, 84% on a 53, +8.8 ± 0.9); its code is unchanged since.

  | Mark | Goal (real) | Both off | Players' side | Both |
  |---|---|---|---|---|
  | An old head coach's pull, deals of $2 million a year or more | ×1.3 to ×2.9, above off (×2.29) | ×1.01 | ×2.54 (1.9 to 3.5) | ×2.07 (1.5 to 2.8) |
  | A doubling of old teammates | ×1.02 to ×1.20, above off (×1.12) | ×0.99 | ×1.16 | ×1.16 |
  | A division rival, after a release | ×1.1 to ×1.9, above off (×1.41) | ×0.79 | ×1.22 | ×1.22 |
  | Winning's pull at 31 and older, less at 27-28, a full win share | 0 to +0.85 (+0.44) | -0.17 | +0.17 | +0.17 |
  | Men with two teams or more after them who chose the one that would pay most | 70% or more | 85% | 80% | 81% |
  | New-team deals of $2 million or more a year | within 5% of off | 181 | **170, 6.1% fewer** | 173, 4.6% fewer |
  | Men 25 and older kept by their teams at the deadline | within 2 points of off | 15.3% | 16.0% | 14.5% |
  | New money a year, a team's share of the cap | within 3% of off | 49.7% | 50.7% | 50.1% |
  | Of other teams' men, off a GM's list: the median GM | 1% to 5% | | | 1.5% |
  | the most forgiving tenth of GMs; the strictest tenth | under 1%; 5% to 20% | | | 0.2%; 7.8% |
  | The spring's best 100 free agents off five lists or more: on a 53 in week 1 | 80% or more | | | 87% (the rest 86%) |
  | GMs who sign a man truly past a line: more forgiving on it than the mean GM | 5 points or more | +0.5 ± 0.9 | -0.9 ± 0.9 | +11.7 ± 0.8 |
  | Trades a year | within 10% of off | 91 | 89 | 85 |
  | Teams short of 53 in week 1 | no more than off | none | none | none |

  - *The one miss*, by a little: with the players' side alone, 6.1% fewer of the larger deals went to a new team. As many men
    signed them as before (185 a year, 187 with both, 186 with neither): 15 a year, 14 with both, now go back to the team
    that had let them go, against 5. Those are the ties at work, and the real count points the same way (four in ten go
    back, above), so nothing was changed for it.
  - *The old head coach, split as the real count is*: ×3.3 and ×3.2 where he had moved (real ×2.9), ×2.0 and ×1.8 at the
    man's old club (real ×1.7).
  - *Off a GM's list and signed by him all the same*, with both on: no other team's man in the spring, by claim or by trade
    (7,569, 3,002 and 1,400 of them); 38 of 12,732 at the minimum in camp and the season; and of his own, 1.6% of the men he
    put on his practice squad and 2.3% of its futures.
  - *Locker rooms* lost at the season's end: 1.1 a season, 1.5 with both, against 1.5 with neither.
  - *Every switch of this ADR on at once* (seeds `s8-look-d` and `e`, three seasons, this step's first code): no fault.
- **The right call**: no kind of signing and no kind of GM is always right, with one lean to watch.
  - *A tie is no bargain and no trap.* At the same pay, age and position, a man signed by his old head coach was half a
    rating point worse than the rest with the players' side on (-0.5 ± 0.2; -0.4 ± 0.25 with both) and with it off (-0.5 ±
    0.3). A team that calls its old men first is right when the men are about even, and wrong when the better one is a
    stranger another team calls meanwhile.
  - *A man past a line is a bargain, and what he may cost shows elsewhere.* With the lists on, a man 10 points or more past
    one of the league's middle lines was 2.1 ± 0.45 rating points better than others at the same pay, age and position (0.6 ±
    0.4 with them off): the stricter GMs are out of the bidding. What he may cost lies in this ADR's other steps, which the
    look had off: the holdouts, trade requests and rehab fights his traits make likelier, the room they sour, and step 10's
    suspensions. Moods never touch a play (ADR-102), so on the field he is all gain.
  - *So a forgiving GM may win a little more.* With both on, the most forgiving quarter of GMs won 52.0% of its games and the
    strictest 47.8% (each ± 1.3); with the players' side alone 49.6% and 50.7%. Each team against itself with the lists off,
    over the seven pairs of leagues of both looks, a GM 10 points more forgiving won 0.09 ± 0.05 games more a season. The
    same comparison between two arms whose lists were both off read -0.11 ± 0.09, so this is a hint and no more. Step 9
    grades it with every step on, against a mark (§16).
- **Tests** (51: `personality.offers.test.ts`, 31, and `personality.character.test.ts`, 20): an offer's worth with the team's
  side (today's to the byte with nothing said, each need's direction and size, the 25% never passed); a man's past off the
  contracts book; each score, and the reunion's and the rival's against the real counts; the day's reader; two equal offers,
  a team's calls and a bidding war with an old coach in them; a GM's verdict, how he knows a man, what a stance says; the
  view ahead, the market, his own team's table and camp with a man off the list; and the walk (off, left out or false,
  event for event; the same twice; no signing or trade off a list; in a league with nobody a GM could worry about, the walk
  without it; stopped and carried on through a save; refused without the league year). The cap check's and the season
  runner's switch tests cover the two flags.
- **Switch off = today:** five runs are main's (030d6286) but for timings: two seasons of the stand-in league's walk with
  every earlier part of this ADR on, every event and the people after each season, once with the money rules and once
  without them; the season command's `--out` with `--ability-rules --growth curve --personality --offseason-mood
  --rehab-plans --retirement-watch`; and the cap check's `--out` for two plain years, and for two with `--development
  --injuries --injured-reserve --personality --holdouts --trade-requests`. The whole suite passes on GitHub's machines at
  this step's code (every package and calibration's three shards; franchise's 115 test files, 1,842 tests).
- **Found on the way** (there before this step, with every switch off):
  - a walk with the trade market on, stopped in the offseason and carried on through a save, already parts from the
    straight walk on re-signing's first day;
  - few of our free agents go home. Of the men who sign once the market is open about four in ten go back to the team they
    had just left (REPORTED, above); of ours 3% do with both switches off, 7% with the players' side on and 6% with both.
    A lead for the cap work, whose own count of the men teams keep (ADR-085) points the same way.
- **Not modeled:** the needs §8 left out (market size, home region, the business market, facilities, influence) and the three
  no offer shows yet; seasons before the copied league's first day, so nobody has an old coach or teammate from the real
  past; a coach's old men in trades, claims and cut-down day; a trouble of money or loyalty; a hold-in or a retirement watch
  as something a team hears; a rookie's draft-day reads, whose reputation is drawn anew once he is in the league; a man a
  team had only in this year's camp, whom it reads through fog like any other; futures signed to a practice squad, which no
  list stops; men off a list in claims, cut-down day, squads and the season's signings, who are marked down so far that they
  are taken only when nobody else is there; picks traded on draft day; and the user's own trade desk, which shows the
  marked-down grade and leaves the deal to the user.

**Step 9 (2026-12-26), first part: what a team gives the man who stays away.** Step 2 left one of §16's marks missed: 14% of
camp stances ended in a new deal before the first game, where at least half should. No contracts edit, and the same switch
(`--holdouts`).

- **The real count** (how each ended REPORTED, from news reports found by search and from memory; the clubs' records, the
  kinds of deal and when each was signed COUNTED, from nfldata's games and Over The Cap's contract histories): 52 camp stances
  of 2017 to 2025. 19 were settled with years added, 11 with a reworked deal that added none, a raise for that season; 5 ended
  in a trade and 17 in neither, so 58% were settled. How many years the old deal still ran made no difference. Three things
  did: the club, the deal he was on, and how long ago he had signed it.

  | By the club's record the season before | over .600 | .400 to .600 | under .400 |
  |---|---|---|---|
  | stances for each club a season | 0.29 | 0.15 | 0.12 |
  | settled, every stance | 80% of 25 | 41% of 17 | 30% of 10 |
  | on his rookie deal, years added | 11 of 12 | 5 of 8 | 1 of 6 |
  | on a later one, years or a raise | 8 of 8 | 2 of 7 | 1 of 1 |

  | By the deal he was on (one unknown) | stances | years added | a raise for the season | traded | neither |
  |---|---|---|---|---|---|
  | his rookie deal | 26 | 17 | 0 | 2 | 7 |
  | his second or a later one | 16 | 2 | 9 | 0 | 5 |
  | the franchise tag | 9 | 0 | 2 | 2 | 5 |

  | Seasons since he signed his later deal | one | two | three | four or more |
  |---|---|---|---|---|
  | camps of men on such deals, at 2% of the cap a year or more | 1,043 | 558 | 290 | 187 |
  | stances for every 1,000 of them | 2 | 5 | 17 | 32 |

- **Why ours were not settled.** Read one by one on a test league (25 stances in three camps): 13 were men with next to
  nothing to win, a raise in prospect under 1% of the cap. Of the 12 with real money at stake three were settled, and six more
  were stopped only by room their team had: it kept $5 to $10 million back for the season's surprises, kept the same back
  again when it checked the new deal's second year, and did not count what this season's leftover would add to it. And no team
  had an answer for a starter on his second deal. With all of that mended, 16 of the 51 men not settled on three more test
  leagues were stopped by next year's cap alone, which no real team lets stop it: it clears the room in March.
- **What a team gives.**
  - *It comes to the table sooner the more it needs him this season* (`tableChance`, `CAMP_STANCE.table`): each week a chance,
    by last season's record, which the staff carries, and the course the meeting set. A team that can wait him out does. The
    record and the course both, because in our league the course follows the record only a little (r 0.05) and records carry
    over less than real ones (r 0.1 against about 0.33), so the course alone gave losing teams' stars a new deal as often as
    winners'.
  - *Years are for a man young enough for them* by the market's age rule (ADR-085 step 7), as camp's extensions want a man: at
    least one more than his old deal had left. On a later deal the years come after the one to three his deal has, so he must
    be young enough six seasons on, not two as on his rookie deal; past that a man on his rookie deal gets nothing: no real
    team reworked one for a single season.
  - *A raise for this season* is what an older starter on a later deal can get, from any team not set to rebuild
    (`CAMP_STANCE.raise`): no years added; a share of the gap between his ask and his pay, growing each week he is not with it
    and with his place on the field, while the share he wants falls; a hot head wants more. When the two meet he is back.
  - *The room a team keeps in reserve is his.* A star away over money is one of the surprises it is kept for, so a team may
    spend it on him.
  - *Next year's cap is next March's work.* The check of his deal's second year counts what the team leaves unspent this
    season, which rolls over under the real rule, and the room it could still make next March by moving other men's pay into
    bonus, as a real team over next year's cap does then.
- **Who takes one.** A man's chance is what it was, times what he stands to win and how much ground he has to stand on:
  - *What he stands to win* (`stakeOf`): his worth over what his deal pays him a year, against the pay at the league's 95th
    place (about 5% of the cap), at most the whole. **The real count** (COUNTED, the same histories): the 19 men who were
    given more years had been after a raise of 2.1% of the cap at the least, 9.4% in the middle. A tagged man's stake is
    whole, for the long deal the tag keeps from him.
  - *How long ago he signed his deal* (`signedShare`): in the season after he signs a deal as a veteran a quarter of the
    chance, the season after that half of it, then the whole: he agreed to it himself, and nobody reworks last year's deal. A
    rookie deal, whose pay his draft slot set, and a tag count whole. Part of the real slope above is the raise in prospect,
    which grows as his pay ages, so the two shares are CHOSEN for the rest of it.
  - *What his team would say.* His agent has asked: a man it would give nothing takes one less often, and the rest by the
    chance that it comes to the table before the first game. Its word is read on camp's reporting day (`campWants`), after the
    day's camp extensions.
- **Sizes** (`CAMP_STANCE`; CHOSEN, but for who is given what and the seasons since he signed, which are the counts above):
  - *The table:* log-odds a week of -0.6, plus 8 times (last season's share of games won less a half), plus 0.5 for a team set
    to contend or less 0.5 for one set to rebuild: 35% a week for a team that won half its games and is on its way, 82% for
    one that won 70% and contends, 6% for one that won 30% and rebuilds.
  - *Years:* the market's age rule still at nine tenths two seasons on (a rule age of 28) on a rookie deal, six seasons on
    (24) on a later one. The rule's age is how his abilities age (ADR-087), so some men of 28 and over are still under it.
  - *The raise:* his team offers half of the gap in the first week and a tenth more each week, with up to 15 points more or
    less by his place on the field; he wants nine tenths, a tenth less each week, 20 points either way by his volatility,
    never under two fifths. They meet in the third or fourth week, near two thirds of the gap.
  - *Who takes one:* log-odds of -2.6 before his grievance, times his stake and `signedShare`, times 0.35 for a man his team
    would give nothing and from there up to 1 by the chance that it comes to the table.
- **Two graded looks, the first with two misses.** The marks were written down (10:49Z) before a league was graded. The
  stand-in league's walk with growth, injuries, the aging redesign's rules and its growth curve, the money rules, the players'
  personality, camp stances, the trade market and the early classes on; five seasons a league, camps from its second season
  on. The first look (`s11-look-a` to `d`) played an earlier rule: every team came to the table at once, any man past his
  first deal could get a raise for the season, young or old, but only from a team set to contend, and how long ago he had
  signed counted for nothing. Losing clubs then settled more often than winning ones, and half of the raises went to men under
  28. The rule above came of those two misses, sized on three leagues of their own (`s16-size-a` to `c`), and the second look
  played it on eight leagues nothing had been sized on (`s17-look-a` to `h`):

  | A camp | The mark | Real | First look, 16 camps | Second look, 32 camps |
  |---|---|---|---|---|
  | stances | 5 to 10 | - | 9.4 ± 0.8 (3 to 15) | 6.2 ± 0.5 (2 to 12) |
  | away from camp | 2 to 4 | - | 3.8 ± 0.5 | 3.0 ± 0.3 |
  | settled by a new deal before the first game | half or more | 58% of 52 | 52% of 150 | 54% of 200 |
  | ended in a trade | 0 to 2 | 5 in nine camps | 0.4, never over 2 | 0.5, never over 2 |
  | on into the season | under 1, never over 2, most over by the trade deadline | - | 0.4, never over 1; 6 of 6 | 0.1, never over 1; 4 of 4 |
  | settled, by the club's record the season before: over .600, .400 to .600, under .400 | the first more than the last | 80%, 41%, 30% | 54%, 46%, 64% (**missed**) | 74% of 57, 50% of 113, 27% of 30 |
  | deals that added no years; how many of them to men of 28 or older | some; most | 11 of 30; 10 of 11 | 17 of 78; 8 of 17 (**missed**) | 19 of 107; 16 of 19 |
  | stood to win 2% of the cap or more, tagged men aside | three in four | all 19 given years | 76% of 146 | 83% of 88 (four leagues) |

  The last row is read on the second look's last four leagues only: in its first four a fault in the reading script, not in
  the game, read each man's prospects a year late, so those four say nothing about it. Men on their rookie deals were settled
  54% of the time (142) and men on later deals 54% (56), where the real ones were 65% and 69%; the later deals' men got a
  raise for the season 19 times in 30 (real 9 of 11). Two tagged men took a stance; one was traded and one gave in. With the
  president's hand on, which comes with step 8, two of the leagues had 6.1 stances a camp, 47% of 49 settled and 77% with 2%
  of the cap or more to win: reported here, and graded with every step on in this step's second part.

- **The right call** is not the same for every team, and each road has its price. A camp later (the 157 stances of the second
  look with a next camp to read): of the 77 men given years 76 were still with their team, worth nine tenths of their pay in
  the middle and all of it or more in 28 of the 77, so a team that pays has its star this season and from then on is a little
  behind on the deal. Of the 14 given a raise 9 were still there, worth about what they were paid. Of the 54 who got nothing
  17 were still there and 35 played elsewhere; they were worth 1.8 times their pay in the middle, so waiting is the cheap road
  and the one that loses the man. The 12 traded were worth 2.7 times theirs, to the team that took them.
- **Tests:** 73 in the three files it touches. `personality.stances.test.ts` (38) has the new rule's: what he stands to win;
  how soon a team comes to the table, by its record and its course, its own draw each week; who is given years and who a
  raise, by his deal, his age and his team's course; the raise week by week, and that it adds no years; how long ago he
  signed; the word his agent has on reporting day, and only that day; the reserve spent on him, and this season's leftover and
  next March's room counted in his deal's second year. `personality.seasonHoldouts.test.ts` (26) plays the holdouts that go
  on. `cap.secondDeals.test.ts` (9, ADR-085) checks that the leftover room counts for a stance with `--second-deals` or
  without it.
- **Switch off = today.** Against step 6 as it was merged (`9d81b47d`; main has since gained only the pocket's step 8b, itself
  switched off), the runs step 6 was checked by, with camp stances off and everything else this note has merged on: two
  two-season walks of the stand-in league (one with the money rules, one that signs by the calendar; every event, and the
  people after each season), a season of the season command (what it prints and what it saves), and the cap check plain and
  with injured reserve. The same, byte for byte but for timings.
- **Found on the way.** A new deal's first cap number is 0.45 to 0.6 of its yearly pay in ours, the old deal's leftover bonus
  with it; the 19 real ones' was 0.32 in the middle (0.19 to 0.59, COUNTED), so a real team fits its star more easily. The
  shape of own men's new deals is the cap work's (ADR-085, own young stars' second deals). Tags are rare in our league: 10 men
  were on one at the 24 camps of the sizing leagues and none of them took a stance, where 9 of the 52 real stances were tagged
  men's. How often a team tags a man is the cap work's too.
- **Not modeled:** a sweetened tag (2 of the 9 real tagged men got one), incentives in a reworked deal (real raises were
  partly earned on the field), and a new deal's guarantees as the thing fought over.

**Step 7 (2026-12-26): players against an assistant, and coordinators let go in season (§10.1).** Contracts B3, by the owner's
typed yes of 2026-12-26 ("Yes, make contract edits B3 and B4").

- **B3:** `UNIT_COMPLAINT` as §15 writes it, its shape pinned in `packages/contracts/test/behaviors.test.ts`.
- **One switch**, off by default: franchise's `personality.complaints` (it needs the coaches' steps), the walk's
  `players.unitComplaints`, `--unit-complaints` in the season command (`--load` carries on with the save's own) and the cap
  check. `personality/complaints.ts`, its sizes `COMPLAINT` in `personality/rates.ts`; the firing itself is
  `staff/midseason.ts`'s (`fireCoordinators`), which shares the steps of a head coach's firing.
- **The complaint.** Each regular-season week's end, after the moods and the room, in the weeks a head coach may be fired in
  (the fourth to the third from last), for an offense against its coordinator and a defense against its:
  - its acceptance of him (ADR-102 §6.3) has sat at -12 or below for three readings in a row;
  - it plays below its men: its place in the league by points a game against its men's place by the talent the depth chart
    can field today, so a unit whose best men are hurt is asked for less, by six places of 32 or more as far as its games
    can tell (below);
  - it has leaders whose own moods have soured. Each of them makes it likelier that they go this week (25% each).
- **How soon a unit's points tell the truth** (COUNTED: nfldata's games, regular seasons 2013-25, 416 team-seasons): half of
  an offense's gap to the league in points a game is its own after 7 games; for a defense's points allowed it takes 18. So
  a gap counts games / (games + 7) for an offense and games / (games + 18) for a defense: a head coach learns little from
  a bad September, and less from a defense's than from an offense's.
- **The real count** (COUNTED from the coaches' own Wikipedia pages, the men found in the 416 team-season pages' summaries
  and from memory, so a floor; special teams left out): 33 offensive and defensive coordinators were let go between a
  season's first week and its last in 2013-25, 2.5 a season (0 to 6), where §16 had one or two (REPORTED). 23 ran offenses
  and 10 defenses; half were gone by week 10, and four in five went from week 5 to week 13. Three went with their head coach
  the same day, which leaves the head coaches 2.3 a season.
- **His answer**, the same day (COACH, decided by the computer's coach until the game host has the screen): he gives the
  coordinator up, or backs him. What moves it, in log-odds:
  - his view of the man, and the man's politics, as after the season (ADR-084 §7.1, ADR-080 §6);
  - his own seat's heat, which is his chance of being fired if the season ended today;
  - his edge, for a hard man does not let the players pick his staff;
  - how far below its men the unit plays, and how much of the season is left for a change to pay;
  - his own read of the man's work against that of the assistant who would take over. The read has an error, smaller the
    better he judges people (half an interview's, for he works beside the man), drawn once a season, so he holds an opinion.
    And it counts with him the more, the better he judges people: a head coach who cannot tell a good coach from a poor one
    goes by the record, his own seat and what his players say.

  Then:
  - *Given up:* the coordinator goes that day and the best position coach on that side finishes the year, as when a head
    coach is fired; the coaches who thought well of him hold it against the head coach (ADR-084); the men who went feel
    heard (+5); and the unit starts over with the new man.
  - *Backed:* the coordinator remembers it (`BACKED_IN_CLASH`); the men who went are worse for it (-8), which the room
    reads; the unit's acceptance of him stays where it was; and they do not go again for four weeks. The president's players'
    voice hears the room, but he never fires a coordinator his coach backs (Q6 b).
- **With nobody asking**, a head coach may still let go a coordinator whose unit plays far below its men (eight places of
  32 as far as its games can tell), by the same weighing, his edge aside, at 15% of the chance a week.
- **Left out:** the user's own team, until the game host has the screens (§13); an interim coordinator in the season he took
  over; more than one coordinator a team a week; and the special teams' coordinator, whose unit nothing measures yet
  (ADR-104).
- **Sizes** (`COMPLAINT`): the 7 and 18 games are the count above. FITTED to the real count, on six leagues of the stand-in
  league's walk with the switch off (20 seasons; the cap check's, with growth, injuries, the aging redesign's rules, the
  money rules, the trade market, the early classes and the players' personality; seeds `s9-m-a` to `f`; `/tmp`, not kept),
  the step played over each week's readings: the case's six places, the season left (3 in log-odds, from all of it to
  none), and with nobody asking the eight places and the 15%. CHOSEN: the rest, among them the line at -12 (a unit in
  twenty sits below -14 in week 12) and the three readings, 25% a leader, four weeks' wait, the answer's base -2 and 1 more
  when asked, 2 for a head coach sure to be fired, 1 for the hardest man, 4 a whole league's places, 1 for each 10 points
  of the man's work over his stand-in's with a middling judge of people, near 2 with the best and near nothing with the
  worst (0.5 with everyone until the first look and 1 until the second, below), and the moods of the men who went.

  | A season | Real, 2013-25 | The sizing |
  |---|---|---|
  | coordinators let go by their head coach | 2.3 | 2.0 |
  | on offense | 70% | 69% |
  | the weeks they go in: one in ten by, half by, nine in ten by | 5, 10, 13 | 6, 11, 14 |

  Nothing in the rule favors either side: the split comes from how soon a unit's points tell the truth. Had a defense's
  counted as soon as an offense's, 36% would be on offense. Of the 2.0, 0.8 are asked for by their unit's leaders (1.9
  complaints a season, 41% of them granted) and 1.2 go with nobody asking.
- **The look.** The marks were written down (07:42Z) before a league was played with the switch on. The stand-in league's
  walk as in the sizing, with the growth curve, four seeds of five seasons a round, on leagues no size had seen: `s9-look-a`
  to `d` with the switch on and off, then `s9-look2-a` to `d` and `s9-look3-a` to `d` with it on, each round after a change to
  the head coach's answer (below), and a fourth, `s11-look-a` to `d`, at the third's sizes, on and off, with step 8 and
  step 9's camp change played as well.

  | A season | The mark | First | Second | Third | Fourth | Switch off |
  |---|---|---|---|---|---|---|
  | offensive and defensive coordinators let go in season | 1 to 3, never more than 7 | 3.0 ± 0.4 (0 to 7) | 2.8 ± 0.3 (1 to 6) | 2.1 ± 0.4 (0 to 7) | 2.3 ± 0.3 (0 to 4) | - |
  | complaints, on teams losing at the time | 1 to 6, two thirds | 2.5, 96% | 3.2, 97% | 2.3, 100% | 2.6, 98% | - |
  | the man backed, given up | 40%, 25% or more | 42%, 58% of 50 | 43%, 57% of 63 | 59%, 41% of 46 | 63%, 37% of 51 | - |
  | given up by head coaches on the hot seat, by the rest | the first more often | 70% of 33, 35% of 17 | 58% of 43, 55% of 20 | 42% of 31, 40% of 15 | 49% of 37, 7% of 14 | - |
  | better at the job than the man behind him: backed, let go | by 2 points more | 9.4, 3.3 | 8.0, 4.0 | 8.8, 2.5 | 10.1, 7.2 | - |
  | let go though ten points better, by the better judges of people, by the rest | the first fewer | 8 of 28, 5 of 31 (**missed**) | 9 of 30, 5 of 26 (**missed**) | 3 of 20, 3 of 22 (**missed**) | 4 of 22, 12 of 23 | - |
  | teams with a new offensive coordinator a year on | 10 to 18 | 15.0 ± 0.8 | 13.8 ± 0.7 | 13.4 ± 1.0 | 14.1 ± 0.8 | 13.3 ± 0.7 |
  | with a new defensive one | 9 to 15 | 11.9 ± 0.8 | 11.8 ± 0.5 | 11.5 ± 0.5 | 12.3 ± 0.6 | 10.3 ± 0.5 |
  | with a new head coach, a new GM | within 1 of off | 7.3 ± 0.5, 1.3 ± 0.3 | 7.3 ± 0.4, 2.1 ± 0.5 | 7.0 ± 0.6, 2.1 ± 0.4 | 7.7 ± 0.6, 2.0 ± 0.4 | 6.7 ± 0.3, 1.6 ± 0.3 |
  | locker rooms lost | within 1 of off | 1.1 ± 0.2 | 1.3 ± 0.3 | 1.6 ± 0.3 | 1.1 ± 0.2 | 1.3 ± 0.2 |

  The fourth round's own four leagues with the switches off had 12.1 ± 0.6 and 11.9 ± 0.7 new coordinators, 7.2 ± 0.5 new head
  coaches, 2.0 ± 0.4 new GMs and 1.1 ± 0.2 lost rooms.

- **The one miss, and what it was.** Head coaches who judge people better than most should lose fewer good men, and did not.
  After the first round every head coach's own read of the man was made to count double, which changed nothing between them.
  The two rounds' own 113 complaints, answered again by head coaches of every eye, said why: a poor judge's errors fall on
  both sides and wash out over an answer that is a matter of chances, so a man ten points or more better than the one behind
  him was given up 30% of the time by a head coach who judges people at 15 and 28% by one at 85. So how much the read counts
  now goes with the eye as well (`trust`), and those two read 47% and 16%. The third round,
  played at that size, still had too few men to tell (3 of 20 against 3 of 22). The fourth, at the same sizes, had 4 of 22
  against 12 of 23: over the two rounds under today's rule the better judges let 7 good men go of 42 and the rest 15 of 45, so
  the mark is met on 87 men, not on either round alone.
- **The right call** is not the same for every head coach, and he never knows if he made it. By the two men's own work alone,
  which nobody in the league sees, the better judges of people answered 32 of 48 complaints rightly and the rest 29 of 49
  over the last two rounds (backing a man better at the job than the one behind him, giving up one who is worse). Of the 49
  men let go with nobody asking in those rounds 11 were worse than the man who took over, 24 better by less than ten points
  and 14 by ten or more: most of the time a new voice is bought with a fair coach. A hot seat pushes the same way, for a head
  coach who may be gone by January gives his man up to buy time.
- **Tests** (`personality.complaints.test.ts`, 24): how a unit plays beside its men (points a game against the
  talent it can field); the weekly count, over again with a new man or a new season, and what a case needs; each thing that
  moves the answer, and his read of the man's work, drawn once a season; the step both ways (the firing and who takes the
  seat, the friends on the staff, the men who feel heard or worse, the four weeks' wait, one coordinator a week); letting one
  go with nobody asking; who is left out; and the walk (the same twice; stopped and carried on through a save; off, left out
  or false, event for event; refused without the coaches' steps). The season runner's and the cap check's switch tests cover
  the flag, and contracts' `behaviors.test.ts` the event.
- **Switch off = today:** five runs are main's (030d6286) but for timings: two seasons of the stand-in league's walk with
  every earlier part of this ADR on, every event and the people after each season, once with the money rules and once
  without them; the season command's `--out` with `--ability-rules --growth curve --personality --offseason-mood
  --rehab-plans --retirement-watch`; and the cap check's `--out` for two plain years, and for two with `--development
  --injuries --injured-reserve --personality --holdouts --trade-requests`. Played again once the camp change was in (this step
  and step 8 both in the copy and off, against the camp change alone), with step 6's two switches on as well: the same.
- **Not modeled:** the special teams' coordinator (his unit is not measured yet); an assistant who resigns, or a head coach who
  takes the calls over himself (the talks on who calls the plays belong to ADR-076); a coordinator's quality in how plays go
  (ADR-075 and ADR-076 wait), so today his work shows in his men's growth, the mood and the season-end meeting; the user's own
  answer on the screens (§13); and the news of a complaint, which follows in narrative's own steps.

**Step 8 (2026-12-26): the president's hand (§10.2).** Contracts B4, by the owner's typed yes of 2026-12-26 ("Yes, make contract edits B3 and B4").

- **B4:** `PRESIDENT_STEPPED_IN` as §15 writes it, with the trade talk he ended (`talk`), its shape pinned in
  `packages/contracts/test/behaviors.test.ts`; `VETOED`'s comment names the president beside the coach.
- **One switch**, off by default: franchise's `personality.presidentsHand` (it needs the coaches' steps), the walk's
  `players.presidentsHand`, `--presidents-hand` in the cap check and the season command (`--load` carries on with the
  save's own). `staff/hand.ts`, its sizes `PRESIDENT_HAND`; `staff/handStep.ts`, the day's last step but the fans' and
  media's mood. In the season command, which plays no contracts, he only picks interims.
- **His reach** comes from the hands-on rating ADR-102 step 5 rolled and nothing read until now: nothing at 35 or below,
  all of it at 100, by the square in between, so the middle president's is 0.05, one at 65's 0.21 and one at 80's 0.48.
  Every chance below is times it.
- **A star's talks.** Over a camp stance (a holdout or a hold-in, in camp or on into the season) of a man of the most
  leverage, he may take the talks over at any week's end (35% a week, all the way hands-on). From then on his own read
  of the man decides, not his GM's rules (the age he will not go past, his tolerance's line, the camp's read of the
  53): at his price or above, he pays 8% more than the man asks; below it, the talks break and he has the man
  shopped. His read is the team's own value of the man, 15% more, with an error, smaller the better he judges people. This
  season's cap still holds him; next year's books are his GM's worry, not his. In the first draft they held him too, and of
  12 talks on a test league, every star's talks taken over, 3 ended in a deal, 7 in a trade and 2 in the man giving in, 5 of
  those 9 for next year's room alone. A tagged man's he leaves alone.
- **A big signing.** At most once a spring (20%, all the way hands-on), he goes for a name before his GM spends the
  money: on the market's opening day the first offer his team makes is his, to the biggest star on the market by his own
  eye, the man who stands highest at his position, whichever it is, among those who ask 4% of the cap or more and would
  start for his team; for 10% more than the man asks. If his GM is after the same man already he leaves it to him. The team
  must have the room and a seat, though he spends next March's free-agency room on him as a team does on a man of its own,
  and the man weighs the offer beside the others he has. Two earlier drafts were worse: picking from what was left at the
  day's end, his GM had spent the money (of 96 wishes on a test league, 8 ended in a signing); and picking the dearest man,
  nearly every president of a test league wanted a quarterback, whoever his own was.
- **A trade.** An agreed deal that sends away a man near the top of his position (the top 7% of the men under contract) he
  may stop (60%, all the way hands-on), once the physicals are done: the talk ends `VETOED` and both teams keep their
  men. His word stands until the next camp opens: the man is not for trade, so nobody calls about him, and a GM who was
  shopping him over a trade request or a camp stance stops (`PersonalityMemory.kept`). Not a man whose talks he took over
  and broke off himself: that one he wants gone.
- **The interim head coach.** When a head coach is fired in season (ADR-094), the better head coach of his two
  coordinators took over until now. **The real count** (COUNTED from the 416 team-season pages' summaries, 2013-25): of 29
  interims, 12 were one of the two, 4 the special teams' coordinator, 9 a position coach and 4 somebody else, a former
  player from outside among them. So most presidents pick for themselves here, the hands-off too (nine times in ten, and
  always for one all the way hands-on). He picks among all the team's coaches the one he likes: his own read of the man as a
  head coach, how the two men's types go together, a man who played for the team, one who has been a head coach, and plain
  taste. Only a pick that is not the rule's man is an act. A position coach leaves no seat open; a coordinator's is filled as
  before.
- **What it does to the men he steps over:** his GM's view of him falls by 12 and a grudge can open
  (`OVERRULED_BY_PRESIDENT`); the man he put in the chair thinks the better of him (`HIRED`). The ledger (ADR-084) keeps
  the GM's and the head coach's views of their president with the switch on, and only then.
- **He never** fires a coordinator his coach backs (Q6 b), touches the user's own team before the game host has the
  screens (§13), or breaks a cap or roster rule.
- **Sizes** (`PRESIDENT_HAND`), every one CHOSEN but the interims' count above: they were set on seven sizing leagues of the
  stand-in league's walk (`/tmp`, not kept) to land §16's 1 to 5 acts a season and the real share of interims who were not a
  coordinator. A star is a man in the top fifth of his position by his standing and worth (talks) or the top 7% by talent
  (trades); his read of a man errs by 8% in the best judge of talent and 28% in the worst; of the coaches he likes the one
  whose head coach's score, by an interviewer's error halved, comes out best with up to 4 points for how the two men's types
  go together, 6 for a man who played for the team, 4 for one who has been a head coach, and 5 of plain taste.
- **The look.** The marks were written down (08:56Z) before a league was played with the switch on. The stand-in league's walk
  as in step 7's rounds, four seeds of five seasons no size had seen (`s11-look-a` to `d`), once with this step, step 7 and
  step 9's camp change on and once with the camp change alone.

  | A season | The mark | On | Off |
  |---|---|---|---|
  | times a president steps in, league-wide | 1 to 5 | 2.4 ± 0.4 (0 to 7) | - |
  | each president of hands-on 75 or more; under 50, his interims aside | 0.15 to 0.6; 0.03 or less | 0.47 (on 15 president-seasons); 0.004 | - |
  | interims who were neither the offensive nor the defensive coordinator | 40% to 75% (real 59%) | 50% of 34 | none |
  | the four acts, over the 20 seasons | each happens, none over two thirds | 19 interims, 12 talks, 9 trades stopped, 7 signings | - |
  | the talks he took over: ended in a deal, broken off | a fifth or more each | 8 of 12, 4 of 12 | - |
  | his own interims: better head coaches than the rule's man, worse | some of each | 10, 9 | - |
  | teams with a new head coach a year on, a new GM | within 1 of off | 7.7 ± 0.6, 2.0 ± 0.4 | 7.2 ± 0.5, 2.0 ± 0.4 |
  | head coaches fired in season | within 1 of off | 1.7 | 1.9 |
  | the most men on a 53; his acts that put a team over the cap | none that off does not have; none | 53; none of 20 | 53; - |
  | his GM's view of him by the season's end, after he went over him | falls 5 points or more | falls 6.6 ± 1.0 (16 GMs) | the rest rise 0.4 |

  The cap half of the seventh mark was read on two later leagues (`s17-look-a` and `b`, the same code; the four above did not
  keep the teams' books): the morning after each of 20 acts, 16 teams were under the cap and 4 over it, and those 4 were over
  before he acted, on interims, who cost no room.

- **The right call** is not always his GM's. Of the 19 interims he picked himself 10 were better head coaches than the
  coordinator the rule would have taken and 9 worse, half a point better in the middle: he takes a man he likes. The 8 stars
  he paid himself cost 8% more than they asked; 3 of the 4 he broke with were traded, and 1 played the first game while his
  team shopped him. The 9 deals he stopped kept a star his GM had
  agreed to sell. What it costs him every time is his GM: the man he went over thinks 7 points less of him by the season's end.
- **Tests** (`staff.presidentsHand.test.ts`, 29): his reach; the interims (who may take the chair, whom he likes, when it is
  told, whose seat stays open); a star's talks (whose, the week he takes them, dearer or broken off, the same week read the
  same by the two steps that need it); the spring's name (never the man his GM is after, inside the room and the seats); a
  trade stopped and the man no longer for sale; the views of him, kept only with the switch; and the walk (each act with what
  it does the same day; stopped and carried on through a save; off, left out or false, event for event; refused without the
  coaches' steps). The season runner's and the cap check's switch tests cover the flag, and contracts' `behaviors.test.ts` the
  event.
- **Switch off = today:** the five runs step 7 was checked by are main's (030d6286) but for timings: two seasons of the stand-in
  league's walk with every earlier part of this ADR on, every event and the people after each season, once with the money rules and
  once without them; the season command's `--out`; and the cap check's `--out`, plain and with injured reserve, camp stances and trade
  requests. Played again once the camp change was in, with steps 7 and 8 both in and off: the same.
- **Not modeled:** a president who hires or fires over his GM's head (the carousel is his already, ADR-094 and ADR-102 step 5);
  his hand in the draft; an owner, who stays in the news (Iron Rule 6); the talks over a tagged man, which wait for the
  season's end; the user's own team, until the game host has the screens (§13); and the news of what he did, which follows in
  narrative's own steps.

**Step 10 (2026-12-26): off-field marks and the public (§11).** Contracts B5, by the owner's typed yes of 2026-12-26 ("Yes, make contracts edit B5.").

- **B5:** the rating `offFieldRisk`, the four kinds, the four events and the reserve list's second kind, as §15 writes them, their
  shapes pinned in `packages/contracts/test/behaviors.test.ts` and the registry's (`registryV7.test.ts`). The registry goes to
  version 7; a save of an earlier one reads 50 until the switch rolls him his own.
- **One switch**, off by default: franchise's `personality.offField` (it needs the players' week), the walk's `players.offField`,
  `--off-field` in the cap check and the season command (`--load` carries on with the save's own). `personality/offField.ts` (the
  rules), `personality/offFieldStep.ts` (the days), sizes `OFF_FIELD` in `personality/rates.ts`; the public's side is
  `mood/steps.ts`'s, with the fans' and media's mood on.
- **Each man's risk** is rolled the first day the switch is on, on his own stream, for made-up men and stand-ins alike, never from a
  real man's record (Q2 a, Q4 b): 40 in the middle, a spread of 18. A rookie's is rolled the day he is first seen.
- **A mark** can come out at any week's end of the year, at the real league's rates (§11), a man's share of them by his risk: the
  rate doubles every 9 points or so. The drug policies catch older men more, as they do in the league; trouble with the law does
  not read his age, and nothing reads his position.
- **His GM answers trouble with the law** the day it comes out: he stands by the man or lets him go. What moves it, in log-odds: how
  grave it is, his marks before it, how likely the team reads the next one to be, how much it needs him, and the GM's tolerance
  for such things, a key of his own beside his three others (ADR-102 §7). Drugs and betting are the league's to answer.
- **The league suspends** him at once under the drug policies and over betting, and 4 to 30 weeks later over the gravest matters with
  the law, for the real lengths by kind. **His own team** may suspend him itself, for a game or three, when his unhappiness has
  boiled over, likelier once its season is lost.
- **A suspended man** is on his team's reserve list (the kind `SUSPENDED`) from cut-down day until his games are served, off the 53
  and unpaid, his season's credit with them. He trains on his own. What he still owes when the season ends he owes the next.
- **The public:** fans and media think less of a man the day it comes out, the graver the more; half as much is left a season later. A
  team that signs or trades for him, whatever it pays, loses some of both, by what is still held against him. Other teams' GMs read his marks as they
  read the rest of his character, with `--gm-tolerances` on.
- **Sizes** (`OFF_FIELD`): the rates, the lengths, the drug policies' age and how much a man's risk matters are §11's counts. CHOSEN:
  the spread of the risk, the weeks before a ruling, how grave each kind is held to be, the GM's answer (nobody has a usable count
  of how often teams let a man go after an arrest), the boiling point, and the public's points.
- **The look.** The marks were written down (12:50Z) before a league was graded. Four fresh leagues of five seasons (`s15-look-a` to `d`), the
  stand-in league's walk as in step 9's looks with the fans' and media's mood on, each once with the switch on and once off:

  | A season | The mark | Real | On | Off |
  |---|---|---|---|---|
  | men with a team the league suspends | 7 to 15 | 10.8 | 8.6 ± 0.6 (4 to 13) | none |
  | for drugs; trouble with the law; gambling | 4 to 8; 2.5 to 7; 0.3 to 2 | 5.8; 4.6; 1.0 | 4.5; 3.0; 1.0 | |
  | men their own teams suspend | 0.5 to 3, never over 7 | 1.5 | 2.0 ± 0.3 (0 to 4), 29 of 41 from week 9 on | none |
  | the middle suspension, in games | 3 to 6 | 6, half of them 3 to 6 | 4 | |
  | per 1,000 men listed: under 25; 25 to 28; 29 or older | the oldest 1.5 times the youngest or more | 2.7; 3.7; 6.4 | 2.9; 3.4; 5.3 | |
  | a man suspended before against the rest | 3 to 17 times as often | about 8, on 3 men | **2.0, on 2 men: missed** | |
  | GMs' answers to trouble with the law: let go | 15% to 50% (CHOSEN) | no usable count | 28% of 633; the tolerant half 21%, the strict 36% | |
  | the most men on a 53; suspended men who played | 53; none | | 53; none in 339,500 player-games | 53 |
  | a team that signs or trades for a marked man within a season | its fans like it less that day | | 2.2 points less, where other arrivals gain it 3.5 | |
  | signings; releases; trades | within the noise of off | | 2,811; 1,567; 86 | 2,805; 1,565; 88 |
  | head coaches fired; GMs fired | within the noise of off | | 6.0 ± 0.4; 1.6 | 5.0 ± 0.5; 1.6 |

  **The miss** is one man. Two of the 276 seasons that followed a man's first suspension brought another, and three would have
  been inside the mark. The rule gives the suspended men a risk about six times the rest's. Counting men with no team when the
  league ruled, whom the real lists cannot show, it is 10 of 493 seasons, five times. The real eight times rests on three men
  itself, so nothing was resized. That same count of men with no team puts the league's own total at 13.4 a season; the real 10.8
  had a team when they served and ours are counted the day the league rules, so the like number lies between 8.6 and 13.4.

- **The right call** is not always the same one. Of 364 men stood by, with a season or more to see what came of it, 17% were in trouble
  again and 18% were suspended later; of 137 let go, 22% and 35%, and seven in ten of them signed with another team. So a team that
  lets a man go is right about one in three or so and loses a man who would have been no trouble the rest of the time; the men it
  lets go matter less to it (a place of .34 against .51 for the men it keeps), and a tolerant GM keeps more of both kinds.
- **Tests** (`personality.offField.test.ts`, 35): a man's risk and what it does to his rate; each kind's rate and lengths over a year; the
  GM's answer, a star's and a spare man's, and his tolerance; the boiling man; the games served; the step (the first day's rolls, a
  week's marks and answers, the league's ruling, the list from cut-down day, back once served, a man signed while he serves, what
  he owes the next season, the same day twice); practice and call-ups; the public (the man, the team that signs or trades for him,
  not his own team's new deal); and the walk (a suspended man plays in none of his team's
  games; stopped and carried on through a save; off, left out or false, event for event; refused without the players' week). The
  season runner's and the cap check's switch tests cover the flag, and contracts' tests the rating and the events. The new rating
  moves four pinned tables (its group's digests, the count of fixed ratings, the old save's table), each kept with a test that
  taking it out gives the old pin back; a save of version 6 loads at version 7 with every man at 50 until the switch rolls him.
- **Switch off = today:** the five runs step 7 was checked by, on steps 7 and 8's code with and without this step, are the same but
  for timings: two seasons of the stand-in league's walk with every earlier part of this ADR on, every event and the people after
  each season, once with the money rules and once without them; the season command's `--out` with every switch it takes; and the
  cap check's `--out`, plain and with injured reserve, camp stances, trade requests and steps 6 to 8's switches.
- **Not modeled:** the exempt list (a man paid but kept away while his case runs); the guarantees a suspension voids and the pay a team
  saves on the cap while he serves; trouble in college, which the draft's red flags do not name yet; that arrests are commoner in
  the offseason; an appeal; and the news of a mark, which follows in narrative's own steps.
