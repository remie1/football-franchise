# ADR-107: The League in the game: a table that shows any week, and everything the league knows in public

- **Date:** 2026-12-25
- **Proposed by:** Orchestrator, for `packages/contracts`, `packages/host`, `apps/game` (`ui-layout`) and
  `assets/scenes`. Thread "Plan the visual game design".
- **Status:** the contracts edits H6, H7 and H8 are ratified: the owner typed "Yes, make contracts edits H6, H7
  and H8" on 2026-12-25 20:42Z. The room itself is step 2 of ADR-106, which the owner ratified by card.
- **Plan (plain words, as put to the owner):** https://claude.ai/artifact/8ArqribrqBTNva1hhicib7

> Phase note: no engine or play code changes, and no number of the simulation changes. The host reads more of
> its own save and hands it over.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| The owner picked the map table for the League | card, 2026-12-25 03:05Z, this thread | COMPUTED (read) |
| Today's views know only your own schedule, roster and depth chart, and the standings | `contracts/src/host.ts` before this ADR | COMPUTED (read) |
| A regular season has 272 games: 32 teams, 17 games each | `franchise`'s schedule; counted in `host/test/host.test.ts` | COMPUTED |
| Seven teams a conference get in, the first seed has the first round off, and the championship is on neutral ground | `franchise/src/playoffs/bracket.ts`; seen in `host/test/host.test.ts` | COMPUTED |
| A playoff game never ends level | `winnerOf` in the same file throws on one | COMPUTED (read) |
| The League's pictures are 4 files, 6,549,589 bytes | `assets/scenes/league.json` | COMPUTED |
| How large the discs are, how bright the threads, how long the camera takes | tried by eye in the walk-through and on the trial page | CHOSEN, by eye |

## 1. Need

The map table shows 32 teams in their cities and a thread of light between the week's opponents. Today's views
(ADR-098 H2) cannot say who else plays whom, how those games ended, who is in the playoffs, or anything about
another team's men.

## 2. Contracts edits

All public facts, no ratings (ADR-098 §4). `contracts/src/host.ts` has the shapes.

**H6. Any team.** `VIEW` may name a team for the three windows that are about one: the schedule, the roster and
the depth chart. Without one it is yours, as before. A depth chart that is not yours is never `editable`, and a
team the league does not have gets an `ERROR` in plain words. A depth chart's order says whom that staff thinks
the better man, for all 32 teams. That is meant to be public, as real depth charts are; what a team would rather
hide is for the perception system to say, once there is one.

**H7. A week around the league.** A new window, `WEEK`: every game of one week as everybody sees it
(`LeagueGame`: visitors, home team, neutral ground or not, and once played the score and the winner), the teams
that are off, the teams that are out, and the list of all weeks that have games so far, to leaf through. With no
week named it is the next one that has a game to play, or the last one when the season is over.

- A week is named by its round and its number (`SeasonWeek`: `REGULAR` 5, `WILD_CARD` 1).
- A result without a `winner` was a tie. The screens never compare two scores to find out who won.
- `out` is for the playoffs: the teams whose season is over with that week, those it knocked out among them. So
  the table shows any week as it stood then, not as things stand now.

**H8. The playoffs.** A new window, `PLAYOFFS`: each conference's seeds, best first (none until the field is set,
on the morning after the last regular week), every round drawn so far with its games, and the champion. And one
line on the hub, `playoffs`: `IN` (the champion too), `FIRST_ROUND_OFF` until that team has a game, or `OUT`.
The Office's own way of telling the last two apart from the standings (`firstRoundOff` and `untold` in
`scenes/notes.ts`) goes.

## 3. The design

**D1. The places that are open have their names at the top**, and only those: the Office and the League. A place
comes up over the last one when its pictures are there. Until then the last one stays, out of focus.

**D2. The table shows a week.** A disc for every team, on its city, or beside it on a brass wire where it would
lie on another disc or behind the header; and a thread of light for every game of the week that is showing. It
opens on the week that comes next, and leafs back through every week played and on to the end of the schedule. A
game to play has light running along its thread. A played one has gone still: the winner's disc shines, the
loser's is dull. Your own disc has a ring of light. In the playoffs the discs of the teams that are out go dark,
until one is left.

**D3. A disc opens that team's folder:** paper, because it is your staff's file on them (ADR-106 D7). Its record
and place, and three pages: season, roster, depth chart. Your own disc opens yours.

**D4. The League Office has the public's pages**, so the broadcast look, full screen like the television: scores
for any week, standings, playoffs. The whistle and the rule book at the edge of the table open it, and so does a
line under the table, because that edge is out of sight on a narrow screen. The Office's television opens the
same pages, at the standings.

**D5. Nothing on the table claims what the league does not know yet** (ADR-106 D2). The general managers' offices
stay shut until trades are in the playable game, the scout's red wagon stays off the table until scouting is, and
the stopwatch lies there without a name until there is a combine.

**D6. The discs are made in the browser from the teams' marks** (ADR-099), so a changed logo needs no new picture.
A league whose teams have no place on the map (a save older than the 32 names) shows the same pages without the
table.

**D7. One hour and one weather** for all the places: Night and Rain are set once.

## 4. Rejected

- *A number on every disc.* 32 records at once turn the table into a chart. Pointing at a disc says it, and the
  standings are one click away.
- *Working out "in if the season ended today".* It is a staple of real coverage and worth having, but ranking a
  conference is franchise's rule (`rankConference`), which the host may not call (ADR-098 X1). A petition of its
  own.
- *Every team's schedule at once in one view.* 272 games with two labels each, to show 16.

## Conjoined mechanisms

None that change a number: this ADR changes no simulation.

## Implied scope

- The general managers' offices, the combine and the scout on the road each wait for their system. Unruled.
- An archive of earlier seasons: the host plays one season so far, so every week there is belongs to it. Unruled.

## Inertness proof

The host's new views only read the save. The same seed still gives the same season, played in one go or week by
week (`host/test/host.test.ts`, unchanged there).

## Build record

- **Contracts** (`contracts/src/host.ts`, `contracts/test/host.test.ts`): H6, H7 and H8, additions only. No event,
  no save field and no format changes, so every save opens as before. The `contracts-guardian`'s review
  (2026-12-25) asked for no change to them; the host tests it missed and its sentence on depth charts are in.
- **Host** (`packages/host/src/views.ts`): the schedule, roster and depth chart of any team, `weekView` and
  `playoffsView`. Tests (`host/test/host.test.ts`): another team's three windows, the same as when that team is
  yours; every week of a season, each team once, playing or off, with the season's own scores; a tie; the playoffs
  before the field is set, round by round, in the week off before the last game, and with a champion; and every
  week still showing as it stood then once there is one.
- **The pictures:** `assets/scenes/league.json` lists the table's 4 files; the pack is `league-1.tar` in the
  project folder.
- **The table** (`apps/game/src/scenes/`): `Scene` is what every place shares (the canvas, the files, the camera,
  the dust), taken out of the Office's `LivingScene`. `TableScene` draws the map, the threads, the wires, the
  cities and the discs; `coins.ts` makes the discs' logos from the marks (D6); `league.ts` has where each team
  lies; `tableNotes.ts` turns a week into light; `LeagueStage` is what the screens talk to; `discs.ts` keeps a
  button on every disc. `Backdrop.tsx` holds any place behind the screens. Tests: `game/test/league.test.ts`,
  `table.test.ts`.
- **The camera glides** from one thing straight to the next, in the Office too, where it used to jump when a
  second thing was opened before it had stepped back. Tests: `game/test/camera.test.ts`, which fail without it.
- **The screens** (`apps/game/src/shell/`): `Game.tsx` is the frame around every place (`Header`, `Footer`,
  `Final`, and the playing of a week), `Office.tsx` and `League.tsx` the places in it. The public's pages are
  `LeagueOffice.tsx`, `ScoresPage.tsx` and `leagueWindows.tsx`, a team's folder is `TeamFolder.tsx`. The plain
  desk (`Building.tsx`) has the same pages and folders. The Office tells a first round off from being out by
  what the host says (`hub.playoffs`), no longer from the standings. Tests: `game/test/leagueScreen.test.tsx`,
  `leagueWindows.test.tsx`, `officeWindows.test.tsx`.
- **When a picture is missing:** without the table's files the League is the League Office's pages, over the
  Office out of focus. Without any pictures, or without WebGL 2, everything is on plain paper.
- **Driven in Chromium** on a built copy, computer, phone upright and phone sideways: discs, folders, weeks
  leafed through, the public's pages, weeks played at the table and in the Office, night and rain, the wild card,
  a top seed and a champion, by mouse, keyboard and finger, with the pictures, without the table's, without any,
  without WebGL 2 and with reduced motion. No page errors.
- **Limit, named:** how fast the table runs on a real graphics card has not been measured.
