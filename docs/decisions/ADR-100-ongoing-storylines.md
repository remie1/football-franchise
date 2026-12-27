# ADR-100: Storylines last, and big games and big seasons move them

- **Date:** 2026-12-18
- **Proposed by:** Orchestrator, for `narrative` (the storyline machine, its storylines and their
  headlines), `franchise` (the season's record, step 2) and `calibration` (player game lines from
  the play events, step 4). Thread "Plan ongoing storylines across the league".
- **Status:** design questions Q1-Q6 ruled by the owner 2026-12-18 03:21Z ("1. A 2. A, (though less
  for other teams) 3. A 4. C, let them happen even for our stand-in league copies of real players.
  I will adjust this down the road. Make a note of it. 5. A 6. B, Yes, make contracts edits S1, S2
  and S3."). Contracts edits S1, S2 and S3 approved by that typed yes and made (§7). Step 1 built
  (§10). Step 2 built (§11). The stand-in league's real past built (§12), no contracts edit. Step 3
  built, and step 7 with it (§13), no contracts edit beyond ADR-105's.
- **Plan doc (plain words, the questions as put to the owner):**
  https://claude.ai/artifact/Rirw2ACVKjyGxUuFkSe6Da
- **Origin:** the owner's note of 2026-12-18 03:13Z: *"There should be ongoing storylines with the
  GM, coaches, some players, news, and more, to help flesh out the story-driven narratives of the
  game. Also, potentially big games or big seasons can either start or impact how storylines are
  going with any of those sources."*

> Phase note: like ADR-081, ADR-084, ADR-094 and ADR-096, this is story work started before
> Charter §6 reaches it, on the owner's direction. Nothing here touches the engine, playbook,
> play-caller or calibration measurement code, or moves any sim number or seed. Until step 5,
> storylines only make news: they change nothing in the game (Q5 a).

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| Spec #7 already describes storylines with a cast, stages, memory, an interrupt queue and a tracker; only the news desk is built | `docs/design/narrative.md` §2, §3, §12; `packages/narrative/src` (news only) | COMPUTED (read) |
| The news desk keeps no state from one season to the next and names teams only | `news/desk.ts` `createNewsDesk` (one per season in `season/main.ts`); ADR-082 Q1 | COMPUTED (read) |
| A finished game hands franchise the score, period scores and snaps; no yards, touchdowns or interceptions | `contracts/src/league.ts` `GameResult`, `GameParticipation`; `GAME_COMPLETED` payload | COMPUTED (read) |
| The engine already folds a game's events into per-player lines (`reduceStatlines`, `StatLine`) | `packages/engine/src/stats/statline.ts` | COMPUTED (read) |
| `AWARD_GIVEN` is in contracts and nothing emits it | grep of `packages/*/src` | COMPUTED (read) |
| `SaveFile.history.seasons` and `world.narrativeState` exist, typed `unknown`, always written empty | `contracts/src/save.ts`; `franchise/src/save/save.ts` lines 128-131 | COMPUTED (read) |
| `NarrativeEffect` lists the allowed effects; only `RELATIONSHIP_DELTA` is wired, and nothing sends it | `contracts/src/events.ts`; `relationships/ledger.ts` | COMPUTED (read) |
| Spec #7 §9 keeps conduct stories away from real, named people | `docs/design/narrative.md` §9 | COMPUTED (read) |
| The stand-in league copies real players under made-up names | owner's direction 2026-10-23; ADR-088 | REPORTED (project memory, not re-read) |
| Every heat step, stage line, cooling rate, cap on live storylines and headline share below | none | CHOSEN (judgment; checked at step 6) |
| Last season's win share carries 0.335 of its distance from .500 into the next (r 0.332); five wins or more off that fit is 4.3% of team-seasons each way (17-game terms; residual SD 3.09 wins) | nflverse `games.csv`, regular seasons 2002-2025, 736 team-season pairs | MEASURED (step 2) |
| Real NFL games within one score (8 points): 50.9% | the rosters thread's count, nflverse 2002-24 | REPORTED (project memory, not re-counted) |
| Our step-2 sample season: 14.7% of games within 8 points, 106 points a game | `season --seed story-2 --development --injuries --mood` (285 games) | COMPUTED |
| The real league's 2006-2025 seasons: each team's record, points, division rank, playoff seed and playoff wins, and each champion | nflverse `schedules/games.parquet` and nfldata `standings.csv`, snapshot 2026-12-18, each checked against the other (§12) | COMPUTED (imported by `standin-seasons`) |
| Twenty past seasons for the stand-in league | none | CHOSEN (§12) |
| How step 3's storylines read in play: 488 headlines in three seasons, 108 of them of the 16 new kinds | the news desk over three seasons of the stand-in league's walk with every switch of ADR-105 on, seed `s22-news-b` (§13) | COMPUTED |
| Storyline names, stage names, event and type names | none | CHOSEN, provenance NONE |

## Conjoined mechanisms

Two things are ruled here: **storylines as news** (steps 1-4 and 6) and **storylines pushing on
decisions** (step 5). They are separately priceable. Step 5 runs behind its own switch, off by
default, and its check runs three arms: switch off (the league's decisions match today's exactly),
heat alone feeding the firing chances, and heat with the other threads' terms re-tuned.

## Implied scope

- Player morale (Spec #14) is not built. Storylines do not touch morale until it is.
- Your choices inside a storyline (Spec #7 §11) wait for the conversation system.
- The storyline tracker screen (Spec #7 §12) belongs to the game's screens.
- **Off-field stories (Q4 c).** The owner allows them even for the stand-in copies of real players,
  "I will adjust this down the road". This sets aside Spec #7 §9's guardrail for now, by the
  owner's ruling. Narrative may not invent facts (Spec #7 §1), so an off-field story needs a fact:
  an off-field event that franchise rolls from real league rates, its own contracts edit and typed
  yes: ADR-105's step 10 (contracts B5). It is told since step 3 (`OFF_FIELD`, §13), and as vaguely as
  the owner asked (ADR-102 Q4 b). Stand-ins keep their made-up names.

## 1. Need

Every story the game writes today is one headline about one team. Nothing carries a story from
week to week or season to season, no player is ever in the news, and the facts the game already
keeps (grudges, stances, mood, injuries, contracts, the draft) mostly go unused.

## 2. The owner's rulings (2026-12-18 03:21Z)

| Q | Ruling |
|---|---|
| Q1 the first set | a: the 16 storylines of §5 |
| Q2 whose stories | a, "though less for other teams": every team gets storylines, the user's team more (§4.4) |
| Q3 how much | a: at most 3 live storylines a team, about 1 of the 4 weekly headlines |
| Q4 off-field stories | c: allowed, even for stand-in copies of real players; to be adjusted later (Implied scope) |
| Q5 pushback | a: news only until step 5 |
| Q6 contracts | b: S1, S2 and S3 now |

## 3. A storyline

A storyline is a record narrative keeps (`StorylineState`, S1). It holds:

- **template**: which storyline it is (`COACH_HOT_SEAT`, ...).
- **cast**: the teams, staff and players it is about.
- **stage**: where it has reached. Each template names its stages in order.
- **heat**: 0 to 100, how loud it is now. Real events raise it; quiet weeks cool it.
- **opened / changed**: when it opened and when its stage last changed.
- **ended**: once it is over, how it ended and when. Ended storylines are kept, so later ones can
  look back.

Narrative never invents a fact (Spec #7 §1). A storyline opens only on a real event, moves only on
real events, and ends on a real outcome.

## 4. The machine

### 4.1 Reading

The machine reads the same event stream as the news desk, one event at a time, and closes each
calendar week with the desk. At a week's close each template looks at what happened that week and
says, for each live storyline of its kind and each team it could open on: open, add heat, move a
stage, or end. A stage is set by heat lines (whispers 25, hot 55, brink 80 for a hot seat) or by an
outcome event (a firing). Heat cools by a template's own rate in a week that adds none.

### 4.2 Writing

Every change of stage, every opening and every ending is a `STORYLINE_CHANGED` event (S1). Each one
is also a story candidate for that week's paper, ranked with the week's other news. A storyline
whose stage did not change does not ask for a headline.

### 4.3 How much (Q3 a)

- At most **3** live storylines on the user's team and **2** on any other team (Q2's "less for
  other teams"). A team that is full opens nothing new until one ends.
- At most **1** storyline headline a week, plus **1** more when it is the user's team's.
- Off-season weeks carry storyline news like any other week; they have room, so a July story runs.
- Step 2's reading (§11): the cap counts step 1's four storylines about the people in charge, which
  move week by week. The long ones (a rebuild, a drought or dynasty, a rivalry, a coaching tree)
  speak only at their moments; a team holds one of each at a time.

### 4.4 The user's team (Q2)

The desk takes an optional `focus` team. Its storylines open on lower lines (×0.8 of the heat
line) and get the second headline place. With no focus team (the command line's seasons), every
team is treated the same, as "other".

### 4.5 Memory

The machine starts from the storylines it is handed (from a save, S1) and the league's past seasons
(S2, from step 2) and hands both on. A storyline that runs across a season's end (a GM's seat that
heats over two years) carries on in the next season's desk.

### 4.6 Big games and big seasons (§6 of the plan, step 2)

A playoff game, a late race game between two teams still in it, a rivalry or revenge game counts
double for every live storyline whose cast is in it. A season five or more wins above or below what
the team was expected to win opens or ends storylines on its own. The expected wins come from the
team-strength read the fan and media mood already uses (ADR-096). The five-win line is CHOSEN, to be
checked against real NFL surprise seasons before it is fixed.

*Step 2 (§11) changed this:* the expected wins are what the league can see, not the true team
strength. Until the preseason outlook (the owner's 5a in the rosters work) exists, they are last
season's record pulled toward the middle by the real carry-over (MEASURED, provenance table), and the
five-win line was checked against the same seasons (4.3% each way). A revenge game waits for step 3.

## 5. The first storylines (Q1 a)

| Storyline | Cast | Opens when | Moves on | Ends | Step |
|---|---|---|---|---|---|
| `COACH_HOT_SEAT` | team, head coach | a losing run (heat from losses) | each loss (+), each win (-), a front-office rift, the fans' mood when on | fired, or cooled, or saved by the playoffs | 1 |
| `FIRST_YEAR_COACH` | team, head coach | a head coach is hired | the record at midseason | end of his first season: good start or rough start; or fired | 1 |
| `FRONT_OFFICE_SPLIT` | team, GM, head coach | a grudge opens between them, or an argument over the course turns to a rift | more open arguments, a split at the trade deadline | one of them leaves, or the grudge is repaired, or it cools | 1 |
| `GM_HOT_SEAT` | team, GM | a season ends without the playoffs | the next season's record; a second miss | fired, or the playoffs | 1 |
| `REBUILD` | team, GM | the meeting turns the course to rebuild or contend | trades, the draft, wins against the plan | first playoffs, or the course turns again | 2 |
| `DROUGHT_OR_DYNASTY` | team | a long playoff drought, or repeat titles | each season's finish | drought ended, dynasty broken | 2 |
| `RIVALRY` | two teams | close or playoff games between them again and again | each meeting | never; it cools with time | 2 |
| `COACHING_TREE` | two teams, coach | a coordinator leaves to be a head coach elsewhere | the two teams' results and meetings | remembered | 2 |
| `REVENGE_GAME` | team, coach or player | a fired coach or a cut or traded starter faces his old team | that game | win or loss, remembered | 3 |
| `COMEBACK` | player | a starter out 6 weeks or more | healed, first game back, snaps back | season end, or retires | 3 |
| `CONTRACT_YEAR` | player | a starter in the last year of his deal | snaps, injuries, the course | re-signed, tagged, or walks | 3 |
| `LAST_RIDE` | player | a starter aged 33 or older at camp | snaps fading, injuries | retires, or is cut | 3 |
| `POSITION_BATTLE` | players | a battle for a starting job is declared | depth chart changes | a winner | 3 |
| `BUST_OR_STEAL` | player | a top-15 pick not starting by year 3; a late pick or undrafted man starting | snaps, extension talks | cut or traded; extended | 3 |
| `HIS_GUYS` | GM, players | the GM pays big for a free agent or trades up for a pick | that man's snaps, injuries, lines | extended, or cut as a miss | 3-4 |
| `BREAKOUT_SEASON` | player | a young man's ratings and snaps jump | his lines | season end, an award, a new deal | 4 |

Step 3 built `COMEBACK` as `COMEBACK_TRAIL`, and added nine more on facts this table did not have yet (§13): `CAMP_HOLDOUT`,
`TRADE_DEMAND`, `REHAB_RIFT`, `RETIREMENT_WATCH`, `PLAYERS_VS_ASSISTANT`, `THE_BOSS` and `OFF_FIELD` on what the players, the
coaches and the presidents do since ADR-105, and `DRAFT_FALL` and `SUCCESSOR` on the draft.

## 6. Words

Every storyline headline is content in `headlines.json` under the template's name and its stage as
the flavor (`COACH_HOT_SEAT.brink`). Staff are named by job (ADR-082 Q1, ADR-084 §16), players by name
since step 3 (§13).

## 7. Contracts edits (approved by the owner's typed yes 2026-12-18 03:21Z; made)

- **S1, storylines on the record.** `StorylineState` (`contracts/src/storylines.ts`); the event
  `STORYLINE_CHANGED { storyline: StorylineState; from?: string }` (`from`: the stage before, absent
  when it opened); `SaveFile.world.narrativeState` typed `{ storylines: StorylineState[] } | null`
  (it was `unknown`, always written `null`).
- **S2, the league's memory.** `SeasonRecord` (one per finished season: champion, and per team its
  record, points, division rank, playoff seed and wins, its head coach and GM at the season's end,
  and the expected wins when known); `SaveFile.history.seasons` typed `SeasonRecord[]` (it was
  `unknown[]`, always written empty); the event `SEASON_RECORDED { record: SeasonRecord }`, sent once
  the champion is decided. Nothing sends it until step 2.
- **S3, player game lines.** `PlayerGameLine` (a player's passing, rushing, receiving, defensive,
  kicking and return numbers in one game: the engine's `StatLine` keys, as data);
  `GAME_COMPLETED.payload.lines?: PlayerGameLine[]` (only players with a nonzero line). Built by the
  season runner from the play events (`reduceStatlines`); the engine is not touched. Nothing sends
  it until step 4.

## 8. Build steps (each its own pull request; nothing merges without the owner's yes)

1. The storyline machine, S1, and `COACH_HOT_SEAT`, `FIRST_YEAR_COACH`, `FRONT_OFFICE_SPLIT`,
   `GM_HOT_SEAT`. (Contracts S2 and S3 land here as types only.)
2. S2 sent by franchise; big games and big seasons; `REBUILD`, `DROUGHT_OR_DYNASTY`, `RIVALRY`,
   `COACHING_TREE`.
3. The player storylines on today's facts: `REVENGE_GAME`, `COMEBACK`, `CONTRACT_YEAR`,
   `LAST_RIDE`, `POSITION_BATTLE`, `BUST_OR_STEAL`, `HIS_GUYS` without lines.
4. S3 sent by the season runner; `BREAKOUT_SEASON`, milestones, four-interception games, season
   awards (`AWARD_GIVEN`).
5. Pushback, behind a switch: hot-seat heat feeds the firing chances, after the win-now (ADR-094)
   and mood (ADR-096) threads agree.
6. A 30-season check: storylines a team a year, how they end, their share of the headlines.
7. Off-field stories (Q4 c): franchise rolls off-field events from real rates (its own contracts
   edit, typed yes). Built: ADR-105's step 10 rolls them, and step 3 tells them (§13).

## 9. Decision

Approved by the owner's rulings of 2026-12-18 03:21Z (§2), contracts S1-S3 included.

## 10. Step 1 build record (2026-12-18)

- **Contracts:** S1, S2 and S3 as §7 (`contracts/src/storylines.ts`; `STORYLINE_CHANGED`,
  `SEASON_RECORDED`, `GAME_COMPLETED.lines`; `narrativeState` and `history.seasons` typed). Nothing
  sends `SEASON_RECORDED` or `lines` yet (steps 2 and 4).
- **Narrative:** `stories/room.ts`, the storyline room, with step 1's four storylines and every
  number named as a constant. The news desk runs it: `NewsInput.storylines` (from a save) and
  `NewsInput.focus` (the user's team), `NewsDesk.storylineChanges()` (each change once, as
  `STORYLINE_CHANGED`, numbered apart from the paper's stories) and `NewsDesk.storylines()` (for a
  save). The week's storyline headlines hold their places in the paper; a team in one is not in
  another story that week (stories that always run still do). Headlines in `headlines.json`, by
  storyline and stage.
- **Readings taken (CHOSEN, unruled):**
  - A head coach's firing ends his hot seat with no headline of its own, since the coaching beat
    already runs one. A GM's departure is no other story's news yet, so his seat's ending runs.
  - Stages only climb while a storyline lives; it cools to an ending, not back down a stage.
  - A head coach still in his seat once the offseason has cooled his storyline "survived".
  - `FIRST_YEAR_COACH` opens with no headline (the hire already has one).
  - The GM's seat opens only after a **losing** season out of the playoffs, so that about half the
    league is not questioned every year.
  - Two rifts over the course in two weeks open the GM and coach's split, whose headline then takes
    the place of that week's course leak for the team (`staff.test.ts` counts either).
  - Heat building before a storyline opens is not saved; it rebuilds from the games. The desk's own
    records were already not restored on load (a loaded season's paper already differs from a
    straight one's), so this adds no new gap. Ended and live storylines are saved.
- **Save and load:** `makeSave({ storylines, seasons })`; the season command saves the desk's
  storylines and hands a loaded save's storylines to the next desk.
- **Sample** (seed `story-1`, `--development --injuries --mood`, one season): 21 storylines by
  week 9 (hot seats at every stage, first-year coaches); headlines such as "Kansas City head coach on
  the hot seat at 1-4" and "On the brink: Empire coach at 2-6". A 4-6 coach reached "brink" with
  the fans furious and rifts over the course; expectations (step 2) should temper hot seats on teams
  that were never meant to win. Checked at step 6.
- **Tests:** `contracts/test/storylines.test.ts` (3), `narrative/test/storylines.test.ts` (13),
  `franchise/test/save.test.ts` (1 new).

## 11. Step 2 build record (2026-12-18)

- **Franchise (S2 sent):** `season/record.ts` `seasonRecord(state, staff)`: once the champion is
  decided, `runSeason` sends `SEASON_RECORDED` with each team's record, points, division rank,
  playoff seed and wins, and its head coach and GM that day. `expectedWins` stays empty: the
  preseason outlook will fill it (agreed with the rosters work, which owns that outlook and will
  send it as its own preseason event; the news desk prefers it once it exists).
  `RunSeasonInput.recorded` takes a save's kept seasons, so a save made after the champion was
  decided sends the same record again (the staff may have moved since); a record naming another
  champion throws.
- **Calibration (the season command):** saves keep the league's finished seasons
  (`season/history.ts`, `history.seasons`); a loaded save's seasons go to the news desk and to
  `runSeason` (`recorded`). Seats carry the season each man took his current job (`since`).
- **Narrative:**
  - *Big games* (`BIG_GAME`): a playoff game, a late race game (`race.ts` `lateRaceGames`: the last
    four weeks of the regular season, both teams neither eliminated nor division champions before the
    week's games) and a game between live rivals count twice for the storylines of the teams that
    play it. A big game lost by 28 or more, or after leading by 14, adds the last straw (15) to the
    head coach's heat. The last straw is heat, not a headline of its own.
  - *Big seasons* (`BIG_SEASON`): at the playoff field, a team five wins or more above or below what
    the league expected is a one-off story (`BIG_SEASON.surprise` or `.collapse`, importance 3, with
    the expected wins); a collapse adds 25 to the head coach's heat and 25 to the GM's seat (opening
    it at "hot"). All season a loss heats a coach by 10 × (0.5 + the share of his games he was
    expected to win). With no last season (a new league) nothing is expected.
  - *Storylines:* `REBUILD`, `DROUGHT_OR_DYNASTY`, `RIVALRY` and `COACHING_TREE`, with headlines in
    `headlines.json` by stage and ending.
  - *The end of an era* (from the real NFL stories doc, https://claude.ai/artifact/VfmKDfqd7QJEcFGiK2a4yu):
    the coaching beat runs `END_OF_AN_ERA` in place of the plain departure for a head coach leaving
    after 8 seasons or more (`ERA_SEASONS`), counted from his current job's first season, or, when
    that is not known, from the finished seasons naming him, the season under way counted. Same
    reasons (fired, retired, hired away, deal run out), importance 4, always runs.
  - *A wording fix on the way:* one staff's coordinator change printed "1 coordinator jobs change
    hands across 1 teams"; it is now that team's news ("Detroit make a coordinator change", "Detroit
    change two coordinators"), the league round-up kept for moves on two staffs or more.
- **Readings taken (CHOSEN, unruled):**
  - The cap (Q3) counts step 1's storylines only (§4.3); one long storyline of each kind a team.
  - `REBUILD` opens quietly (the coaching beat already runs the turn) on a turn of course as the beat
    reads one: a first course counts only when it is a rebuild, so a new league opens one for every
    team its first meetings set to rebuild (13 of 32 in the sample). It wears patience (+25) each
    season out of the playoffs ("growing pains" at 60, "restless" at 90), ends "arrived" at the
    playoffs, "reset" when the GM leaves, quietly "turned" when the course changes. A turn to
    contend opens it as "all in", which ends at the next playoff field: "fell short" runs, "paid off"
    is quiet (the playoff news covers it). Trades and the draft do not move a rebuild yet.
  - `DROUGHT_OR_DYNASTY`: a drought opens at the fifth straight season out of the playoffs, "long"
    at the tenth, counted as far back as the kept seasons go; it ends when the team gets in (also
    when only the kept seasons show it). A dynasty is two titles in four seasons ("empire" at
    three); a missed postseason breaks it with a headline, and it fades quietly once its titles fall
    out of the window.
  - `RIVALRY`: each meeting adds 3, +8 within one score (8 points), +4 in overtime, +10 in a late
    race game, +25 in the playoffs; it opens at 40 ("heated", "bitter" at 70), the home side named
    first unless the user's team is the other. One live rivalry a team. Each offseason cools it by 25,
    and below 15 it fades quietly. Heat before it opens is not saved (§10).
  - `COACHING_TREE`: grows quietly when an offensive, defensive or special teams coordinator becomes
    another team's head coach; it ends at his first meeting with his old team (beat, lost to or tied
    his old team) or quietly at the end of his first season.
- **Every number** above and in `stories/room.ts` is CHOSEN and checked at step 6, except
  `BIG_SEASON.carry` (0.335) and the five-win line, which are MEASURED.
- **What shows today:** the season command plays one season, so a new league has no past seasons:
  no big seasons, droughts or dynasties, and the rebuilds and coaching trees it opens wait for a next
  season. They run in the tests now, and in play once seasons chain (the game host's league year, or
  past seasons seeded for the stand-in league; both later work). Step 6's 30-season check needs the
  same chaining.
- **Sample** (seed `story-2`, `--development --injuries --mood`, one season, 285 games): "End of an
  era: the Blizzard fire their coach after 8 seasons" (week 10), "Baltimore moves on from its head
  coach of 13 seasons" and "18 seasons, and the Breakers say it's over" (the offseason); one rivalry
  opened at the wild-card round (its headline lost the week's one storyline place); 8 coaching
  trees and 13 rebuilds opened quietly; the save kept the season's record. Only 14.7% of our games
  were within one score (real 50.9%), so rivalries open rarely until the engine's scoring comes
  down; their lines stay real football lines (ADR-082 Q3).
- **Tests:** `franchise/test/season.record.test.ts` (9), `narrative/test/storylines.step2.test.ts`
  (19), `narrative/test/staff.test.ts` (1 new), `calibration/test/seasonHistory.test.ts` (3); three
  narrative tests updated for the rivalry headline that now runs in the sample season and for the
  storyline headlines that take places.

## 12. The stand-in league's real past (2026-12-18)

Offered to the owner on 2026-12-18 at 14:03Z as the next storyline work, before personality
(recommended); built while that choice waits, and merged only on the owner's yes.

- **Why:** §11's droughts, dynasties and big seasons read the league's finished seasons, and a new
  league has none, so the one-season command showed none of them. The stand-in league copies the
  real league, so its past is the real league's.
- **No contracts edit:** the past seasons are S2's `SeasonRecord`s (§7), already in contracts.
- **Attributes (the importer, Charter rule 7):** `standin-seasons` (`importer/real/pastSeasons.ts`,
  `seasonsCommand.ts`, `seasonsMain.ts`), built like `standin-injuries`: `--fetch` downloads
  nflverse's schedules (`schedules/games.parquet`) and nfldata's standings (`standings.csv`) into
  `data-cache/real/seasons/<today, UTC>/` with a manifest of their hashes; `--snapshot <dir>` reads a
  kept folder; with neither, the newest kept folder is read; `--dry-run` writes nothing. It writes
  the real league's 20 finished seasons before the league file's season as
  `<league>.seasons.json`, beside the league file (format `ff-standin-seasons/1`), and only when
  they change. The league file is read, never written, so its bytes and every pin on them stay.
  - Real teams take their stand-in slots from the importer's slot table (`REAL_TEAM_SLOTS`). A
    team that moved keeps its slot (Oakland to Las Vegas, San Diego and St. Louis to Los Angeles).
  - From the schedules: each team's regular-season record and points, its playoff wins, and the
    champion (the title game's winner). From the standings: the division rank and the playoff seed.
  - Checked before anything is written: every season finished; 32 teams in each; one title game;
    the two tables agree on every team's record and points; the seeded teams are exactly those
    that played a playoff game; division ranks one to four in each of the league's divisions. A
    refusal names a slot or a count, never a team code, and the printout holds counts, hashes and
    paths only (the importer's leak check).
  - No head coach or GM: the stand-in staffs are made up, so no real coach is named.
    `expectedWins` stays empty, as in §11.
- **Calibration (the season command):** `season/pastSeasons.ts` reads the file beside the league
  file when a new stand-in league plays the file's own season. It checks the file against the
  league (format, season, the seasons just before it, every team once, a champion among them),
  prints `Past seasons: 20, 2006-2025`, and hands the seasons to the news desk and to `runSeason`
  as kept seasons. With no file there is no past, as before. A save cannot hold the stand-in
  league yet; once one can, its history carries the past on.
- **Readings (CHOSEN, unruled):** twenty seasons, 2006-2025: a long drought (ten) twice over, a
  dynasty's window (four) and a whole coaching era. Made-up leagues still start with no past:
  their staffs' made-up history (`buildStaff`) has no points, seeds or division ranks, so giving
  them one is later work.
- **What it shows** (seed `story-3`, the stand-in league, `--development --injuries --mood`, one
  season): the first playoff field ended three real droughts and opened four, one of them long
  (sixteen straight seasons). One drought ending made the news ("Drought over: Atlanta is back in
  the playoffs after eight seasons"), because the week's other storyline place was taken. A
  collapse also ran ("Season of collapse in Minnesota: 3-14", expected 8.7 off its real 9-8). The
  hot-seat headlines shifted, since a loss heats a coach more when his team was expected to win:
  Houston's (expected 9.7) and Pittsburgh's (9.0) came in, Arizona's (6.7) dropped out. No
  dynasty opened: the champion had no title in the window. All 10,475 franchise events, every game
  included, were the same as the same seed's without the file; only the news changed.
- **Tests:** `attributes/test/standinSeasons.test.ts` (7) and
  `calibration/test/standInPastSeasons.test.ts` (6). `attributes/test/standinInjuries.test.ts`
  counts the new entry point.

## 13. Step 3 build record (2026-12-26)

The players' storylines, on the facts the paper can see today: the transaction wire, the depth chart, the injury
report, contracts, the schedule and, once they are public, the acts of ADR-105. No contracts edit. News only (Q5 a):
nothing here changes a game, a deal or a roster.

- **The paper's book of players** (`narrative/news/players.ts`). The desk is handed a card for each man
  (`NewsInput.players`): his name, position, age, seasons, how he came into the league, his team, whether he starts,
  what his deal pays as a share of the cap, and its last season where deals are played. From there it follows him on the
  wire by itself (signings, releases, waivers, trades, the draft, retirements, injuries, the depth chart).
  `NewsDesk.meet` hands it men who come later (a draft class). No rating is ever on a card (ADR-087 §7). Without cards
  the desk writes no player news.
  - Checked against three seasons of the walk (seed `s20-news-a`): on opening day and three weeks on, the only men it
    takes for starters who are not on top of the chart are hurt ones whose place is being kept (one man apart); it
    misses about 2 in 100 starters, who filled a place somebody left (the chart says nothing then).
- **How well known a man is** (`FAME`, 0 to 100): his pay, a high pick while it is fresh, his seasons, and starting.
  Never his position. On other teams a man must be well known (40) for his story to be told, on the user's team almost
  any starter's is (15), which is how Q2's "less for other teams" reads here.
- **Seven storylines** (`narrative/stories/players.ts`):

| Storyline | Opens | Moves | Ends |
|---|---|---|---|
| `REVENGE_GAME` | quietly, when a starter cut or traded, or a fired head coach, has a new team | the week before the two teams meet | the game: won, lost or tied; forgotten after two seasons |
| `COMEBACK_TRAIL` | a starter out six weeks or more, or for the season | back in his place | the season's end; his job lost to the man who covered; cut; never back |
| `CONTRACT_YEAR` | opening week, a starter in his deal's last season | hurt for a month, lost for the season, benched | paid, tagged, gone to a new team, traded, cut |
| `LAST_RIDE` | camp, a starter of 33 or more | hurt, lost for the season, benched | retired, cut, traded, a new team, or one more camp |
| `POSITION_BATTLE` | camp, a job declared open | none | the job held, or taken |
| `BUST_OR_STEAL` | a late pick or undrafted man who starts in his first three seasons; a top-15 pick who does not in his third | none | his place lost, a new deal; for a bust, starting at last, cut or traded |
| `HIS_GUYS` | the GM pays a new man 5% of the cap a year or more, or trades up to draft him | hurt, benched | a hit (two seasons a starter, or extended), a miss, traded on |

- **Four about players who act** (`narrative/stories/acts.ts`), for ADR-105's switches (all off by default, so none of
  them runs in a plain season): `CAMP_HOLDOUT` (he stays away or will not practice; shopped; still out when the games
  start; paid, traded, gave in with his fines counted, sat out the year), `TRADE_DEMAND` (he wants to play, to win, to
  be paid, or just out; his team says no, or takes calls; traded, withdrawn, paid, released), `REHAB_RIFT` (his own way
  with his team's blessing, or a rift; back, traded, released) and `RETIREMENT_WATCH` (heard thinking about it; retires,
  comes back, or signs elsewhere; it takes over his last ride). The paper prints only what is out: a private trade
  request or rehab, its answer and its end are never written of.
- **Two about who runs a team** (`narrative/stories/staffActs.ts`), on ADR-105's steps 7 and 8. `PLAYERS_VS_ASSISTANT`:
  a unit's leaders go to the head coach about their coordinator. Let go, that is the story; backed, it runs until the
  coordinator goes after all or the season ends, and the games since say who was right ("The players had a point", with
  the team's record since they asked). `THE_BOSS`: the president takes over a star's talks, signs a man over his GM's
  head, stops a trade or picks the interim head coach, and later steps in again, loses the star or his GM anyway, sees
  his signing start or sit, or keeps his interim on. Staff are named by job, as everywhere in the news. A man the
  president signed is never "his GM's guy".
- **One about trouble off the field** (`narrative/stories/offField.ts`, step 7 of §10, on ADR-105's step 10):
  `OFF_FIELD`. Legal trouble and suspensions are told of men the readers know, with what his team did about it (stands
  by him, lets him go, or suspends him itself). The grave ones are told whoever he is: no end named, over betting, or
  not his first; so is any on the user's team. (Told of everyone, suspensions took a dozen headlines a season and most
  of the summer's papers; now 5.) It ends when he is back, when another team signs or trades for him, or quietly after a
  season with nothing more. When the fans of the team that takes him on mind, which the mood step says that week, the
  headline is about them (the owner's idea, ADR-102 Q4 b). The words are as vague as the events: no line says what a man
  did, and a test reads them all for it.
- **Two about the draft** (`narrative/stories/draft.ts`), on the draft's buzz, the picks, the wire and the depth chart:
  - `DRAFT_FALL`: a prospect the last buzz before the draft had in the first round goes 15 places or more after the last
    one he was expected at. One a draft, the longest fall, and one more when the user's team ended another. The paper
    says when there were questions about him as a man (the buzz's "CHARACTER", ADR-102 §7), and when the user's team had
    its turn while he was falling and passed. He is news again when he starts. At the first game of his third season he
    is judged: he proved them wrong, he is the one who got away (from the user's team), or they were right to pass; or
    his team cuts him first.
  - `SUCCESSOR`: a team drafts a man in the first round (the user's team, in the first two) at the position of a
    well-known starter of 30 or older: the veteran and his heir. The heir steps in when the veteran is hurt, takes over
    (the coach's choice, a camp battle, or kept in after an injury), or the veteran leaves him the job (cut, traded,
    retired, his deal run out); or he holds him off for two seasons, or outlasts him. It ends quietly when both start. A
    veteran who asks for a trade over his place while his heir waits is told so (`TRADE_DEMAND`'s "heirBehind", ADR-105
    §9's successor moment).
  - An heir who waits, or a man whose fall is still told, is never a bust or a steal as well. The paper's book of
    players now learns a man's pick on draft day.
  - Checked on two kept runs of three seasons (`s20-news-a` and `s22-news-b`): 3 to 6 falls of 15 places or more a draft
    from the first round (the longest 59 to 168 places), one told; 2 to 4 heirs a draft, of whom, by the third season's
    first weeks, some had the job, some were waiting and one was gone. "How did Hawkins last until No. 109?", "Is Fenton
    the heir to Vance?", "Gilmore goes down, and Sutton gets his shot", "The fall goes on: the Sentinels cut Ellison".
- **Names on the way:** §5's `COMEBACK` is `COMEBACK_TRAIL`, because the game stories already use `COMEBACK` for a team
  that comes back in a game.
- **Readings taken (CHOSEN, unruled):**
  - Q3's cap of three (or two) live storylines counts step 1's four about the people in charge, as §11 reads it; a team
    holds one player's storyline of each kind at a time, the best-known man's (three men may wait for a revenge game,
    and each man who acts is his own story).
  - Q3's "about 1 of the 4 weekly headlines" is read as a rule for weeks with games. In a week with none, up to two more
    storylines may take the places the week's other news leaves empty, ahead of the leaks. Before, camp's papers had one
    headline a week.
  - At equal news a kind of storyline the paper told in its last two weeks waits behind the others, so a season does not
    read as one hot seat after another.
  - A line printed in the last six editions waits while its kind has another, in either tone, and when all of them were,
    the one printed longest ago runs, so three springs of contract stories do not all read "Gone: ... walks". A line
    about a team's record waits for its first game. This holds for every kind of story, so a plain season's paper also
    words some headlines another way than before.
  - The coaching and game news that repeated most (hires, leaks, hot seats, a deal that runs out, clinched places,
    playoff wins, comebacks, streaks) has 56 more lines: over three seasons a paper prints 4 to 6 lines more than once,
    where it printed 10 to 13. And no line tells two teams apart by a city they share ("New York upsets New York"): two
    cities have two teams each, and the line that names the teams runs in its place.
  - A man is in one headline a week, told from the user's team's side when it is one of his.
  - An injury in the offseason is told only when it will cost the man games, and a man who heals in the spring is "back"
    when the games are, at opening week.
  - Step 1's `COACH_HOT_SEAT` opens and climbs only in the season, once games are played and on a team that wins fewer
    than six in ten; with a winning record a coach is on the hot seat at the most, never "on the brink". It ends when
    the coaching changes after the season are done: the first week in which nobody leaves or is hired. A coach who was
    in real trouble "survived", told once; whispers just die down. Before, a season's paper had about 19 hot-seat
    headlines, 8 to 13 of them "still standing" lines strung out over the summer; now it has 12, 3 of them survivors.
  - An all-clear is printed only where the trouble was news: a hot seat, a front office split or a locker room that
    never got past its first stage ends without a word (before, "Calm returns upstairs in Washington" when nobody had
    read of a storm).
  - The coaching beat (ADR-084) tells a change made during the season as one: no "Black Monday" in October, the man who
    finishes the season as the interim he is, whose seat is not hot and who is not "in doubt" before a season of his
    own, and an interim who is not kept as that. A leak that ran (who is sour on whom) does not run again for eight
    weeks. A city takes a singular verb there too, as in the rest of the paper.
  - Injuries are told in weeks, or "for the season" when they outlast it; never by body part.
- **The season command** makes the cards on the season's first day (`calibration/season/newsCards.ts`, a new `onStart`
  hook of the season runner) and keeps them in the `--out` file (`cards`), so `news --season` writes the same paper from
  the file. It plays no contracts, so contract years, tags and big signings show only where deals are played (the cap
  check's walk today, the game's league year later).
- **A fix on the way:** a season loaded from a save made in the middle of it counted its storylines' weeks twice (the
  kept storylines, and the same weeks read again from day one). The desk now takes only storylines opened before this
  season from the save, and the rest open again as the season is read, equal to the straight run's.
- **In the game's own paper (ADR-111).** The hometown's lead keeps its own lines, and the rest of its edition follows the
  rules above. So once the lead has told a game the league's paper had a story on, the two papers may word the same stories
  another way (`lead.test.ts` asks for the same stories from then on, and word for word before). The game host hands the
  desk no cards yet, so its paper has no players' storylines until it does: it needs the cards (`NewsInput.players`, made as
  `newsCards.ts` makes them), each draft class by `meet`, and the seasons those stories come from: deals, a draft and the
  acts of ADR-105. Since ADR-111's amendment 1 it hands over the cards, so its paper has the ones its season can tell.
- **Not told, and why:** a head coach's falling out with a coordinator (`STAFF_RIFT`) opened once in three seasons of
  the walk, and the leaks already print it (`RIFT`, ADR-084); a man benched to protect the cap (`GUARANTEE_BENCHING`)
  waits for dated guarantees (ADR-105 §12); bad blood between two players (`BAD_BLOOD`) waits for penalties in games
  (ADR-093).
- **Sample** (three seasons of the walk with every ADR-105 switch on, seed `s22-news-b`, no user's team; the trade requests
  at the size of ADR-105 step 9's second part, which comes in its own pull request): 488 headlines, 108 of them of the 16
  new kinds: all 20 of camp's, 20 of the preseason's 23, 19 of the regular season's 235 (28 to 30
  with a user's team), 13 of free agency's 17 and 17 of the draft weeks' 20. Storylines opened a season: 30 steals and
  busts, 24 waiting revenge games, 22 comebacks, 15 contract years, 11 camp battles, 10 last rides, 8 retirement
  watches, 7 off the field, 6 GM's guys, 6 camp holdouts, 4 trade demands, 2 unit complaints, 2 of the president, 1
  rehab rift, and a fall and two heirs a draft. Some headlines of the two runs: "Empty locker in Boston: Wyatt holds
  out", "Boone waited, and Boone got paid", "Nash bet on himself, and his season is over", "Boston lands nose tackle
  Troy Bragg, who wanted out of Detroit", "Fired, hired, and a winner over the Blizzard", "Avery Goodwin falls past
  Minnesota and lands in Houston at No. 168", "Kansas City hands Adam Porter's job to Anthony Thornton", "The Racers
  want Warren. Their fans do not", "Who runs the Krewe? The president, again".
- **Tests:** narrative 276, ADR-111's 34 among them (`storylines.players.test.ts` 43, `storylines.acts.test.ts` 13,
  `storylines.staffActs.test.ts` 11, `storylines.draft.test.ts` 17, `storylines.offField.test.ts` 13: each storyline
  from its opening to each of its endings, the private acts never told, one a man, two coordinators of one team apart,
  the same paper from a save; every one of the new kinds' lines written from the facts its story sends; and the paper's
  rules above in `storylines.test.ts`, `staff.test.ts` and `words.test.ts`); calibration's `newsCards.test.ts` 4 (the
  cards of a season, kept in its file, and no rating on them). Franchise's whole suite, calibration's tests that the
  change reaches and every package's typecheck pass with it in.
