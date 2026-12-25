# ADR-106: The game's rooms: places you stand in, instead of menus

- **Date:** 2026-12-25
- **Proposed by:** Orchestrator, for `apps/game` (`ui-layout`), `assets/scenes` and `packages/host`.
  Thread "Plan the visual game design".
- **Status:** ratified by the owner on 2026-12-25 18:42Z, by card: "Yes, merge and build the Office", on the
  plan below. They had picked all six places and their looks before that (§1). Step 1 is built, and the
  team's color with it (Build record); each later step that edits contracts still needs their typed yes.
- **Plan (plain words, as put to the owner):** https://claude.ai/artifact/8ArqribrqBTNva1hhicib7
- **Walk-through of all six places, private to the owner:** https://claude.ai/artifact/C8YACfpYUjcF9keSqejW4K

> Phase note: no engine or play code changes, and no contracts edit in step 1. The host change is in what its
> views carry (team colors and marks, ADR-099 D3), when the season is laid out (from day one) and when the
> playoff field is set (the morning after the last week).

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| The owner asked for places with moving pictures (2026-12-18 03:13Z) and for graphics "to the standards of today's leading games" (2026-12-24 20:24Z) | the project's chat and this thread | COMPUTED (read) |
| The repository is public | `gh api repos/remie1/football-franchise`: `"private": false` | COMPUTED |
| The Office's pictures are 26 files, 48,798,932 bytes; all six places are 310 files, 234.5 million bytes | the files' sizes; the walk-through's publish on 2026-12-25 | COMPUTED |
| The game's renderer shows the same room as the walk-through's | four moments compared at 1100 x 619: mean difference 0.24 to 0.42 of 255, all of it on the whiteboard and the television, which were still empty in the new one | COMPUTED |
| Real NFL division winners always reach the playoffs, and the best one of each conference has the first round off | the NFL's playoff format since 2020; `franchise/src/playoffs/bracket.ts` seeds the same way | COMPUTED (read) |
| After the last week, a division winner without a game is one of the two top seeds, and every other team without one is out | `host/test/host.test.ts`, all 32 teams of one league | COMPUTED |
| The championship is on neutral ground | `franchise/src/playoffs/bracket.ts`, `neutralSite` | COMPUTED (read) |
| How long a room may take to open, the camera's speeds, the sizes of the films | picked by eye | CHOSEN, provenance NONE |
| The limits that tell the old paint from everything around it (D10) | read off the tints in the Office's own pictures, then tried by eye: all 32 teams' colors on the room, the practice and the game day; every other picture and five to ten moments of every film in one to three colors | CHOSEN, by eye |

## 1. The owner's rulings

- 2026-12-18 03:17Z: calm motion yes; start in the office; the City and the League are two places; Claude
  picks the names, the owner edits them.
- 2026-12-18 03:28Z and 2026-12-24 20:24Z: drawn placeholder art is out. Realistic and cool, a mix of
  old-school and modern realism.
- The looks, by card: the Office "Under the stands" (2026-12-24 20:56Z), the City "Down the street"
  (23:30Z), the League "The map table" (2026-12-25 03:05Z), the Building "The great hall" with the view from
  above (03:06Z, 03:08Z), the Stadium "The top row" and "The tunnel" together (13:31Z), You "The dressing
  room" (13:33Z).
- 2026-12-25 18:42Z, by card: the first game screens (ADR-098 S2) go into the game after one last full
  check, then the Office becomes the real desk.

## 2. Need

Spec #8 §5 asks for scenes: a backdrop, who is there, and hotspots, as a view of the franchise's state. The
first screens (ADR-098 S2) are plain windows. The owner wants to stand in a place and find the windows on
the things in it.

## 3. The design

**D1. A room is a view of the league, not decoration.** The things in it carry the host's views: the
whiteboard the next opponent, the page on the desk the season, the television the last score and the
standings. A thing opens the window it stands for. The words are worked out by plain functions
(`scenes/notes.ts`) from the views alone.

**D2. A room opens only when it has something real to show.** No made-up numbers, names or news to fill it.

**D3. One living picture, drawn by the browser.** A room is one large picture for each light, with the
nearest things cut out, a map of how near every point is, and a view outside: a sharp still with a looping
film. A small WebGL 2 program puts them together, so the camera can lean, walk up to a thing and turn from
day to night. No library and no new package. Four looks of a place share one frame, so they fade into each
other without a jump.

**D4. The pictures stay out of the repository.** It is public, and all the places together are over 230 MB.
`assets/scenes/<place>.json` lists every file with its size and SHA-256; the packs are in the project folder
(`design/visual/scenes/<place>-<n>.tar`). `pnpm --filter game scenes -- <pack>` checks them against the list
and puts them in `apps/game/public/scenes/`, which git ignores.

**D5. The game never needs them.** Without the pictures, without WebGL 2, or with Pictures set to Off, every
screen shows on plain paper with the same windows (`shell/windows.tsx` is shared). So tests, CI and a fresh
clone work as before.

**D6. Two films for each view.** AV1 for computers and a smaller H.264 one for phones and for browsers that
cannot play AV1. Settings has Full, Light (the small films), Still and Off; "Reduce motion" and the
computer's own setting for it make every room stand still.

**D7. The two looks never mix on one screen** (Spec #9 §3). What lies on the desk is paper. The television
fills the screen when you walk up to it, and that page and the final score are in the broadcast look. The
schedule is the exception to Spec #9's table: in the Office it is your own page on your own desk, so it is
paper; the public one comes with the League.

**D8. People are realistic.** The people in the rooms' pictures look photographed, and nobody in them is
meant to be anyone: no real people, teams, colleges, companies or logos. Spec #9 §3.2 asked for one
illustrated portrait style; the plan changes that line to a realistic one, and Charter §1.2's "illustrated
static scenes" with it (Amendment 16). How real a portrait of one of the league's own people looks is tested
when the first ones are made (`assets/style/PORTRAIT_SYSTEM_v0.md`).

**D9. In the rookie-assistant season the Office is the head coach's**, and your desk is the big table in the
Coaches' Room, until he retires. That needs the Building (step 4), so for now an assistant starts in the
Office too, with every job marked as still the staff's.

**D10. The team's color is put in by code.** The pictures were made once. In them, whatever carries the home
team's color has one telling old paint: in the Office green steel, a green wall and a blue goal-post pad
around the field, green practice shirts, and dark blue on the home team and its crowd on game day. Before a
picture or a film frame is shown, one pass on the graphics card finds that paint by its tint, inside outlines
where something else comes close to it, and puts the team's primary color there in the light that fell on the
old one. So chips, folds and shadows stay, and one set of pictures serves all 32 teams. What to look for is
listed beside each picture's file name (`scenes/office.ts`).

- In the game, the room wears your team's color. In the new-franchise steps it wears the picked team's.
  Behind the start screen it wears that of the franchise you can continue.
- With no franchise yet, or a team that has no color, the pictures show as they came.
- The television wears its own game's color: the home team's, whoever that is. A practice is your own team's.
- The visitors stay in white. Helmets, pants and trim stay as they were made: only the primary color is used.

## 4. Contracts edits

None in step 1. The host used to stop on the last Sunday of the regular season, before the playoff field was
set, so no team had a next game then and the desk could not say who was in. It now plays that week on to the
next morning, when `runSeason` sets the field: a team that is in has its game. A team without one is out, or
has the first round off, and the Office tells the two apart from the standings (`firstRoundOff`): a division
winner without a game is a top seed. A field that says so outright goes into the petition for the League's
views (step 2). *It did: since ADR-107 H8 the host says it (`playoffs` on the hub), and `firstRoundOff` is gone.*

## 5. Build steps

1. **The Office** as the desk: next game, schedule, depth chart, roster, who does what, the last result and
   the standings on the television, and Advance. The start screen in the same room, at night and out of focus.
2. The League: the map table, all results, the standings (contracts edits, typed yes).
3. The Stadium with game day (ADR-098 S3).
4. The Building: staff, injuries, practice (contracts edits, typed yes).
5. The City and You: headlines, the fans' mood, your look and your settings.

## Conjoined mechanisms

None that change a number: this ADR changes no simulation.

## Implied scope

- The game viewer and the news page keep their own screens until the Stadium and the City. Unruled.
- The desktop package (ADR-098 S5) must carry the pictures inside it. Unruled.
- A team's logo on things in the rooms (a wall, the middle of the field): only the whiteboard, the page on the
  desk and the television carry logos so far. Unruled.
- The other five places need their own list of old paints (D10). An earlier trial on their pictures, with
  outlines, is in the project folder (`design/visual/places/all-teams/`).

## Inertness proof

The host plays the same games: its tests hold the same seed to the same season, played in one go or week by
week, as before. The season is now laid out before the first game instead of with it, and the playoff field
is set with the last regular week instead of with the first playoff week.

## Build record

- **Host** (`packages/host`): every team in a view carries its colors and its mark (ADR-099 D3). A new
  franchise has its schedule, squad and depth chart from day one: the season is laid out by playing up to a
  stop before the first game. The last regular week runs on to the playoffs' first day, when the field is set
  (`nextStop`). Tests: `host/test/host.test.ts`.
- **The pictures:** `assets/scenes/office.json` lists the Office's 26 files; the pack is `office-1.tar` in the
  project folder. `pnpm --filter game scenes -- <pack>` (`apps/game/scripts/scenes.mjs`) checks every file
  against the list and copies nothing if one is missing or different. Tests: `game/test/scenesScript.test.ts`.
- **The Office** (`apps/game/src/scenes/`, `apps/game/src/shell/Office.tsx`): `LivingScene` draws a room
  (D3), `OfficeStage` writes the league on the things in this one, `notes.ts` works out the words from the
  views, `writing.ts` puts them on the whiteboard, the page and the television. The windows are in
  `shell/windows.tsx`, shared with the plain desk (`Building.tsx`), which also takes over when the graphics
  give out. The start screen, the new-franchise steps and Settings lie in front of the same room, at night and
  out of focus. Settings has Pictures (D6), and Text size now sizes all of the game's text. Tests:
  `game/test/office.test.ts` and `officeWindows.test.tsx`, every state of a season among them.
- **Driven in Chromium** on a built copy, computer and phone: a new franchise, weeks at home, away and off,
  the playoffs as a wild card, a top seed, out, knocked out and champion, night and rain, by mouse, keyboard
  and finger, with the pictures, without them and with them switched off. No page errors.
- **Limits of step 1, named:** the league has no kickoff times and no weather, so Night and Rain are switches
  of your own. The visitors outside the window are always the same team in white. Writing on the things in the
  room does not follow Text size; the window each one opens does. How fast the room runs on a real graphics
  card has not been measured.
- **The team's color** (D10; `scenes/paint.ts`, `shell/roomColor.ts`): `Painter` draws every picture and
  film frame into the texture that is shown, with up to four old paints a picture. A picked team's color fades
  in; a franchise that opens again is painted before the room is seen. Tests: `game/test/paint.test.ts`, whose
  color shows where, the paints' limits, and pictures made again without losing or leaking one. Driven in
  Chromium on a built copy as eleven teams, computer and phone: the picker, home and away, night and rain, the
  playoffs, the season's end, the game opened again, and a change of team. No page errors.
