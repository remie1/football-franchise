# ADR-100: Storylines last, and big games and big seasons move them

- **Date:** 2026-12-18
- **Proposed by:** Orchestrator, for `narrative` (the storyline machine, its storylines and their
  headlines), `franchise` (the season's record, step 2) and `calibration` (player game lines from
  the play events, step 4). Thread "Plan ongoing storylines across the league".
- **Status:** design questions Q1-Q6 ruled by the owner 2026-12-18 03:21Z ("1. A 2. A, (though less
  for other teams) 3. A 4. C, let them happen even for our stand-in league copies of real players.
  I will adjust this down the road. Make a note of it. 5. A 6. B, Yes, make contracts edits S1, S2
  and S3."). Contracts edits S1, S2 and S3 approved by that typed yes and made (§7). Step 1 built
  (§10).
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
  yes. It is listed as step 7, unbuilt. Stand-ins keep their made-up names.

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

## 6. Words

Every storyline headline is content in `headlines.json` under the template's name and its stage as
the flavor (`COACH_HOT_SEAT.brink`). Teams only for now, staff by job (ADR-082 Q1, ADR-084 §16):
players are named once step 3 lands.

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
   edit, typed yes).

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
