# ADR-098: The game host runs the league for the game screens, and you can call plays from week 1

- **Date:** 2026-12-03
- **Proposed by:** Orchestrator, for a new package `packages/host` (`@ff/host`), `apps/game`
  (`ui-layout`), `contracts` (the host's messages) and `calibration` (one inert hook, §6.3).
  Thread "Plan the game interface and first-season tutorial".
- **Status:** proposed. The owner ruled the plan's questions on 2026-12-03 02:34Z (§2). Ruled since: how the game
  ships (§3: both, from one codebase). The owner typed the yes for X1 and H1-H4
  on 2026-12-03 15:32Z ("Yes for X1, H1 to H4"). Built: H1-H4, X1 (Charter Amendment 15) and step
  S1 (see "Build record").
- **Proposal doc (plain words, as put to the owner):**
  https://claude.ai/artifact/CsePiySZL6XU9YiZYGmT9o

> Phase note: no engine or play code changes. The human play-caller (§6) stands in the engine's
> existing play-caller seam; the CPU caller it wraps is read, never edited. The one calibration
> change (§6.3) is inert when unused, so every golden game and every pocket-fix cache is unchanged.
> Merges are timed with the pocket-fix thread so no measurement's source changes under it.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| v1 runs in a local browser tab; React is "wrappable in Tauri/Electron later" | `ARCHITECTURE_CHARTER.md` §1, §2 (lines 25, 56) | COMPUTED (read) |
| No later decision makes the game a desktop app; the only later talk of a desktop wrapper was the Dia voice question (2026-10-23), dropped for Kokoro | project memory `post-game-podcast-idea`; grep of `docs/` and the Charter for desktop/Electron/Tauri | COMPUTED (read) |
| `apps/game` imports only `@ff/contracts` and holds no game logic | Charter §3 D7; CLAUDE.md Iron Rule 1; `ui.md` §1 | COMPUTED (read) |
| Today a season is played only by `calibration`'s `season` command, which imports `buildLeague`, `buildStaff`, `makeSave`, `readSave` (franchise) and `createNewsDesk`, `formatEdition` (narrative) | `packages/calibration/src/season/main.ts` lines 94-104 | COMPUTED (read) |
| The season runner (`runRealSeason`) and the CPU play-caller (`frozenCallerPair`, `CALLER_VERSIONS`) live in calibration | `calibration/src/season/realSeason.ts`, `harness/runGame.ts`, `caller/anticipate.ts` | COMPUTED (read) |
| The engine asks a `PlayCaller` synchronously for every offensive and defensive call, each fourth-down choice and the coin toss | `packages/engine/src/game/types.ts` lines 274-297 | COMPUTED (read) |
| The stand-in league file is 8,170,843 bytes | `ls -l packages/attributes/leagues/standin-2026-10-23.json` | COMPUTED |
| A season plays in about 38 to 43 seconds under `legacy` and `pocket-1.s5a` | CLAUDE.md, the `pocket-1.s5a` command line | REPORTED |
| The perception system (who sees which ratings) is not built in franchise | grep of `packages/franchise/src` for perceiv/perception: no hits | COMPUTED |
| Electron about 150 MB installed, Tauri about 10 MB, Tauri builds need Rust | general knowledge, not looked up | REPORTED (memory; check before §3 is ruled on numbers) |
| Message names, step order and the call-log shape in §4-§7 | — | CHOSEN, provenance NONE |

## 1. Need

The owner asked to start the game's interface: a start screen, settings, a new-franchise flow,
the weekly hub and its rooms, and the first-season tutorial. Specs #8 and #13 describe those
screens, but no screen can do anything yet. A season is played only by typing a command, and the
screens may hold no game rules (Iron Rule 1, Charter D7), so they cannot call the engine or the
franchise code themselves. Something has to hold the league, play it a week at a time, and hand the
screens what they may show. That is the game host.

## 2. The owner's rulings (2026-12-03 02:34Z)

| Question (proposal doc) | Ruling |
|---|---|
| Q1 Browser tab or local program | The owner believes the game was meant as a desktop app. Put to him as a card (§3) |
| Q2 Keep Spec #13's rookie-assistant story | **Keep it** |
| Q3 Play-calling in week 1 | **Keep it in week 1** (Spec #13 as written). Build it after the pocket fix if it must wait; **build it at the same time if it can.** It can (§6) |
| Q4 Plain screens or room art first | **Plain screens first** |
| Q5 Mock-up or straight to building | **Straight to this ADR and the game host** |
| Spec #8's open questions 1-3 | **The spec's leans**: dense tables with roomy story scenes; a handful of rooms first; the debug view as a hidden switch |

## 3. How the game ships (ruled 2026-12-03 15:32Z: both, from one codebase)

The owner wants a Steam release (which needs an installed desktop program), the widest reach
(a free browser version that sports media can link or embed), and later a free weekly online mode
played with other managers, as a funnel to the full game. Ruled: **one codebase, shipped two ways.**

- **The host is browser-safe.** It runs in a web worker in a page, with no `node:` imports. Files
  come in as text (the league file, a save) and go out as text; reading and writing disk stays in
  the shells around it. Only the command-line entry points (`season/main.ts` and the other
  `*Main.ts` files) touch the disk today, so the season code the host calls is expected to need
  little or no change; S1 checks it with a browser-bundle build in CI.
- **Browser build:** the Vite page plus the host's worker. Saves go to browser storage, with
  download and upload of a save file.
- **Desktop build (Steam):** the same page and worker inside a desktop wrapper (Electron, Tauri or
  NW.js, chosen at S5), which adds real save files and the store's features. Desktop-only extras
  (heavy local voices) can be added there later.
- **Online mode (later, unruled):** a server runs the same host in Node; determinism (§4) means
  every manager sees the same games from the same seed and recorded choices.

The options put earlier (Electron with a Node host; Tauri; browser now, desktop later) are replaced
by this ruling.

## 4. The design: the screens send commands, the host sends views

```
apps/game (screens) --HostCommand--> @ff/host --> franchise, engine (via the season runner), narrative
                    <--HostReply----            --> save files
```

- **Commands:** `NEW_FRANCHISE` (mode, team, coach, seats), `LOAD`, `SAVE`, `ADVANCE` (to the next
  thing that needs you), `SET` (a choice: a depth-chart move, an involvement switch, a press answer),
  `VIEW` (ask for a window), `CALL` (an answer to a play-call prompt, §6).
- **Views:** ready-made and plain: the hub (date, week, record, next opponent, what's waiting on
  you, which windows are open or locked), schedule, standings, roster, depth chart, a game (today's
  `ff-game` file shape), news (today's `ff-news` shape). A view never carries a number the screen
  must compute (Charter D7).
- **What a view may show.** Spec #8 rule 2 says the screens show perceived values only. The
  perception system is not built, so until it is, views carry **no player ratings at all**: names,
  ages, positions, depth spots, contracts, injuries, stats and results only. A ratings column waits
  for the perception system; nothing true is shown in the meantime.
- **Determinism (Iron Rule 4).** A franchise's world seed is set at `NEW_FRANCHISE`. Every choice
  the player makes is a recorded input. Same seed plus same inputs gives the same event stream; the
  host's tests assert it.
- **Saves.** Today's `SaveFile` (`ff-save`), plus what H4 adds (§7). Autosave each week (Settings).

## 5. The import exception (X1, needs the owner's typed yes)

The host's purpose is to run the game, so it exercises other domains. Under Charter §4 rule 1
(Amendment 6) that needs a ratified, one-directional exception with a **named surface**. Proposed
as Charter Amendment 15:

- `host` → `calibration`: `runRealSeason`, `RealSeasonInput`, `seasonToPlay`, `officiatingFor`,
  `readStandInFile`, `CALLER_VERSIONS`, `DEFAULT_CALLER_VERSION`, `CallerVersion`, `readAgingFlag`,
  `seasonAging`, `seasonPlayers`, `AgingFlags`, `savePlayedWith`, `seasonRules`, `LEGACY_RULES`,
  `rulesTunables`, and the hook of §6.3 (the same entry points the `season` command uses).
- `host` → `franchise`: `buildLeague`, `buildStaff`, `makeSave`, `readSave`.
- `host` → `narrative`: `createNewsDesk`, `formatEdition`.
- `host` → `engine`: the types `PlayCaller`, `OffensiveCallRequest`, `DefensiveCallRequest`,
  `FourthDownRequest`, `CoinTossRequest` (types only).

Held by a surface test in `host/test/`, as `calibration/test/attributesSurface.test.ts` holds
calibration's. Nothing imports `host` except the worker entry that `apps/game` starts; the screens import no
host code and only pass messages.

**Later (unruled, after the pocket fix):** move the season runner and the CPU caller out of
calibration into a package of their own, so the host reads no measuring package. Not now: moving
those files would change the sources the pocket-fix caches are keyed on.

## 6. Calling plays from week 1, without touching the engine

### 6.1 The seam already exists

The engine asks a `PlayCaller` for each offensive call, each defensive call, each fourth-down choice
and the coin toss, and waits for the answer. A human caller is a `PlayCaller` whose answers come
from the player. The engine cannot tell the difference, so nothing in it changes.

### 6.2 How the game waits for you

The engine's question is synchronous, so the game runs in a worker. When the user's team needs a
call, the human caller posts a prompt to the screen and the worker sleeps (`Atomics.wait` on a
shared buffer) until the screen's `CALL` answer arrives. A page needs cross-origin isolation for
this (two response headers, which our own pages and the desktop wrapper set); Node worker threads
support it directly.

- **The prompt** shows the situation and **the coordinator's call** (the CPU caller's answer to the
  same request, made with the same seeded `rng`, so asking does not move any other roll), plus the
  playbook's other legal calls for that personnel. One click takes the coordinator's call.
- **What stays with the coordinator:** where men line up (`lineUp`) and the quarterback's count
  (`cadence`), and every call when the involvement switch is set to staff. The tutorial's week-1
  clipboard offer is that switch.
- **Determinism:** each answer is recorded in a call log (H4) keyed by play number. A replay feeds
  the log back as the caller's answers, so the stream is identical. Test: play a game with scripted
  answers, replay it from the log, compare streams byte for byte.

### 6.3 The one calibration change

`runRealSeason` builds the CPU caller pair inside `runOneGame`. The host needs to wrap the pair for
the user's games. Proposed: an optional `wrapCaller?(pair, game)` on `RealSeasonInput`, passed down;
absent, the code path is today's exactly. Test: the golden games' digests are unchanged with the
option absent. Built on this ADR's branch; merged only when the pocket-fix thread says its runs are
not reading the tree.

## 7. Contracts edits (each needs the owner's typed yes at build)

- **H1** `HostCommand` and `HostReply` unions (§4), in a new `contracts/src/host.ts`.
- **H2** The view types: `HubView`, `ScheduleView`, `StandingsView`, `RosterView`,
  `DepthChartView`; games and news reuse today's file shapes.
- **H3** `CallPrompt` (the situation, the coordinator's call, the legal options) and `CallAnswer`.
- **H4** `SaveFile` gains optional `campaign?` (the training campaign's state: which jobs are yours,
  the involvement switches, story flags) and `calls?` (the call log, §6.2). Optional, so every
  existing save still reads.

## 8. Build steps

| Step | What | Needs |
|---|---|---|
| S1 | `@ff/host` plays a season week by week from commands, headless; test: same seed gives the same results as the `season` command | X1, H1 |
| S2 | Dev transport and the shell screens: start, settings, new franchise, hub with Advance, schedule, standings, roster, depth chart (plain office look) | H2 |
| S3 | Gameday from the schedule: today's viewer, restyled to the broadcast look | none |
| S4 | The human caller and the clipboard screen (§6) | H3, H4, §6.3 |
| S5 | The desktop package for Steam (wrapper chosen then) | none |
| S6 | Training campaign part 1: Harlan, the unlocks, camp to the trade deadline; press conference and player-talk screens | its own ADR or a Spec #13 revision |

## Conjoined mechanisms

The ADR rules on a host, an import exception, a human caller and contracts edits. They are not
measured mechanisms: none changes a simulated rate (§9), so there is nothing to price in arms.

## Implied scope

- Moving the season runner and CPU caller out of calibration (§5) — `unruled`.
- The perception system the ratings columns wait for (§4) — `unruled`, its own spec (Spec #6).
- Live in-game decisions beyond the four the seam asks (timeouts, challenges, two-point tries): the
  seam has no question for them yet; adding one is engine work after the pocket fix — `unruled`.
- Multiplayer or fantasy mode over the same message protocol — `unruled`; the protocol does not
  foreclose it.

## Inertness proof

No simulated rate changes. The engine is untouched; the CPU caller is read, never edited; §6.3's
option is absent everywhere except the host, and the golden-digest test proves the absent path
unchanged.

## Rulings

- 2026-12-03 02:34Z, the owner: Q2 keep the story; Q3 play-calling in week 1, built at the same time
  if it can be; Q4 plain screens first; Q5 straight to this ADR and the host; Spec #8 Q1-Q3 as the
  spec leans.
- 2026-12-03 15:32Z, the owner (card): §3, both from one codebase.
- 2026-12-03 15:32Z, the owner (typed): "Yes for X1, H1 to H4".
- 2026-12-03 19:46Z, the owner (typed): "Yes, make H5."

## Build record

- **H1-H4** (`contracts/src/host.ts`, `SaveFile.campaign?` and `SaveFile.calls?`), test `contracts/test/host.test.ts`.
- **X1**: Charter Amendment 15; `@ff/calibration/host` (`calibration/src/host.ts`, re-exports only,
  and an `exports` map in calibration's `package.json`); held by `host/test/surface.test.ts`.
- **S1**: `packages/host`. `NEW_FRANCHISE`, `ADVANCE` (to the end of the next week, regular season
  then playoffs, through the championship), `SAVE`, `LOAD` and the five views; `SET` and `CALL`
  answer "later" until S2 and S4. Each week carries on from an in-memory save, as the season
  command's `--stop-after` and `--load` do. Tests: three weeks played one at a time give the same
  results and calendar as one `runRealSeason` to the same day; the same seed and commands give the
  same save byte for byte; a loaded save carries on with the same games; no view carries a rating;
  the host bundles for the browser with no `node:` import. A whole season to the champion took
  about 34 seconds here (2 seconds a week).
- **Limits of S1, named:** the made-up league only (the stand-in league cannot be saved yet, ADR-088
  R5); growth, injuries and mood off; `legacy` rules. Contract numbers stay off the roster view until
  franchise hands a cap hit. The new-franchise screen needs the league's teams before a franchise
  exists; a command for that is a small contracts addition to put to the owner at S2.
- **H5** (`5df26c3`): `LIST_TEAMS { seed }` answered by `TEAMS`, the seed's teams with conference and
  division, before any franchise exists; the host builds the league from the seed and keeps nothing.
- **S2** (`apps/game/src/shell/`, `apps/game/worker/hostWorker.ts`): the host runs in a module worker;
  the screens send commands and draw the replies, importing only `@ff/contracts`. The start screen
  (Continue from the autosave, New franchise, Load a save file, Settings, the game viewer and news as
  a side door); Settings (this computer's: autosave, tips, text size, look, reduced motion, the dice
  view; kept in local storage); the five new-franchise steps; the building: the desk bar with
  Advance, your desk (next and last game, who does what with the training campaign's locks), and the
  schedule, standings, roster and depth chart windows. Saves stay in IndexedDB (about 3.6 MB each)
  and download as a file. The dev and preview servers send the cross-origin isolation headers S4's
  caller needs. The old viewer is `ViewerApp`, reached from the start screen or `?game`/`?news`.
  Tests: `apps/game/test/shell.test.ts` (the client's command pairing, the words, settings,
  grouping teams); driven in Chromium from start to week 3 and back to Continue, desktop and phone
  width, no console errors and no sideways scroll.
- **Limits of S2, named:** nothing can be changed yet: the depth chart is view-only (user depth
  charts need franchise to keep them, since made-up squads are rebuilt from the seed), and play-calling
  shows as opened to you but stays with the staff until S4. The coach is a name only (age, background
  and personality are not in the contracts). Scores run high because the engine is still being tuned
  (the pocket fix).
- **After S2 (ADR-106 step 1):** the season is laid out before the first game, the last regular week
  runs on to the day the playoff field is set, and the desk is a room: its windows open from the things
  in it. The desk bar and rail of S2 stay for Pictures off and for a browser that cannot draw the room.
- **§6.3's hook** (step S4's first piece, inert): `RealSeasonInput.wrapCaller?(callers, game, replay)`,
  threaded through both resolvers to `RunGameInput.wrapCallers`. It is handed every game's callers and
  returns the callers to play it with. `replay(wrap)` plays the same game again from the kickoff (same
  seed, tunables and snapshot, fresh state and fresh frozen callers wrapped by `wrap`) and returns its
  whole stream. The engine shows no stream until a game ends, so the host reads the plays already run
  (H9's `CallPrompt.played`) by replaying the calls made so far, about a tenth of a second a prompt. It
  adds no engine name. Tests (`calibration/test/callerWrap.test.ts`):
  - a hook that hands the callers back plays today's game;
  - a replay plays the same game and moves nothing in the game being played;
  - a game whose fourth-down choices the hook changed replays the same when the replay is changed alike;
  - a season with the hook gives the same state.

  Absent, the golden digests hold. Merged after ADR-109's PR #185 on the pocket thread's word, so
  their fingerprints move once.
- **Found for S4:** the frozen pair's defense re-derives the offense's call from the same inputs and
  refuses a call it did not make (`FrozenCallerError`, "the two sides of the frozen pair disagree").
  So when the person calls the offense, the computer's defense needs its own resolution of the
  person's call. Hold to an option the frozen offense could have drawn and resolve the defense from
  it, or give the defense a resolver that takes the call as stated. This is S4's design question; the
  hook does not answer it.
