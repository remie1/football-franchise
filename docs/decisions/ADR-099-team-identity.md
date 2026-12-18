# ADR-099: The league's 32 teams carry their names, colors and marks into the game

- **Date:** 2026-12-16
- **Proposed by:** Orchestrator, for `contracts` (two optional fields), `franchise` (`buildLeague`'s
  names), `host` (the team label) and `apps/game` (`ui-layout`). Thread "Plan the visual game design".
- **Status:** proposed. Q1 ruled 2026-12-18 01:06Z (card: "American and National"). The owner typed
  "Yes, make contracts edits I1 and I2." on 2026-12-18 01:11Z; I1 and I2 are built (see Build record).
  D1-D4 are not built yet; Q2 is open.

> Phase note: no engine or play code changes. Team names and colors are never read by play
> resolution. The `buildLeague` change (D1) still waits for a check that the pocket fix's corpora and
> golden games do not move (§5), because those corpora build their league with `buildLeague`.

## 1. What exists

- The owner named the 32 teams and approved their colors on 2026-10-31; their marks (logos) were merged
  as PR #59 (`assets/teams/`, ids T01-T32, `manifest.json` with city, name, two colors and a file per team).
- The real-player stand-in league carries the new names once PR #111 merges.
- The made-up league the game plays (`franchise` `buildLeague`, used by `@ff/host`) still draws 32
  invented cities ("Harbor City", "Ironvale" ...) and nicknames (one of them, "Rams", a real NFL
  nickname), shuffled by seed, in an "Atlantic" and a "Pacific" conference.
- The shared `Team` record has `displayName` and `city` and nothing for colors or a mark. The host's
  `TeamLabel` (what screens get) has `team`, `name` and `city`.

## 2. Decisions

- **D1. The made-up league uses the 32 teams.** `buildLeague` gives slot T01..T32 the owner's city and
  name, in the same divisions as the stand-in league (T01-T04 one division, and so on). No shuffle of
  names by seed: every league has the same 32 teams. The seed still draws the players.
- **D2. Colors and marks live on the team.** Two optional fields on `Team` (I1) are filled by both
  leagues' builders from `assets/teams/manifest.json`'s values (copied into `franchise` and the
  importer as data, since packages do not read `assets/`). Absent fields read as "no colors yet", so
  every old save still loads.
- **D3. Screens get them through the label.** `TeamLabel` gains the same two optional fields (I2); the
  host copies them from the team. `apps/game` shows the mark from `assets/teams/logos/` and uses the
  two colors for the score bug, the team totals bars and the leader columns, as the style guide shows.
- **D4. Dark marks on the broadcast look.** Marks whose main color is too dark for the near-black
  broadcast background get a thin light outline there (style guide entry). Waits on the owner's answer.

## 3. Contracts edits (each needs the owner's typed yes)

- **I1.** `Team.colors?: { primary: string; secondary: string }` (hex, "#45566a") and
  `Team.mark?: string` (the mark's file name, "baltimore-phantoms.png").
- **I2.** `TeamLabel.colors?` and `TeamLabel.mark?`, the same shapes.

## 4. Questions for the owner

- **Q1. Conference names.** RULED 2026-12-18 01:06Z (card tap): "American" and "National"
  (American Conference, National Conference); divisions stay North, South, East and West, T01-T16
  American, T17-T32 National.
- **Q2. The four flagged marks** (Milwaukee's star near the Cowboys' star, Minnesota's helmet near
  Michigan State's plus a stray "M", Washington's letter-only S, the four marks that spell a city) and
  D4's outline.

## 5. Build order

1. Owner answers Q1; typed yes for I1 and I2.
2. Contracts I1, I2 with tests (saves without the fields still load).
3. `buildLeague` names and colors (D1, D2); check first that the pocket fix's base corpora and the 100
   golden games give identical event streams with the new names (names are not read in play, but the
   corpora build leagues with `buildLeague`), and tell the pocket-fix thread before merging.
4. Stand-in importer fills the two fields (a step like `withTeamNames`, provenance kept).
5. Host label (D3) and the game screens' colors and marks.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| `buildLeague` draws shuffled invented cities and nicknames, including "Rams" | `packages/franchise/src/league/buildLeague.ts` lines 23-35, 53-54 | COMPUTED (read) |
| The host plays `buildLeague` | `packages/host/src/host.ts` line 87 | COMPUTED (read) |
| Pocket corpora build their generated league with `buildLeague` | `packages/calibration/src/pocket/corpus.ts` line 218, `s6Checks.ts` line 873 | COMPUTED (read) |
| `Team` has no color or mark field; `TeamLabel` has team, name, city | `packages/contracts/src/players.ts` line 284; `host.ts` line 78 | COMPUTED (read) |
| Names are not read by play resolution | grep of `packages/engine/src` for displayName and city: no hits | COMPUTED |
| Names, colors and marks | owner, thread "Plan the visual game design", 2026-10-31; PR #59 | REPORTED (owner's rulings) |

## Conjoined mechanisms

D1 (names) and D2 (colors and marks) are separately priceable but neither changes play; they are
built together because both are display data on the same record.

## Implied scope

- The flat and archetype calibration leagues ("Team 00", "City 00") keep their names: `unruled`.
- News text already uses `city` and the nickname, so it follows D1 with no change: `unruled`.

## Build record

- 2026-12-18: I1 (`TeamColors`, `Team.colors?`, `Team.mark?` in `contracts/src/players.ts`) and I2
  (`TeamLabel.colors?`, `TeamLabel.mark?` in `contracts/src/host.ts`), with
  `contracts/test/teamIdentity.test.ts` (type pins: both fields optional on both shapes; JSON round trip
  with and without them). Nothing fills them yet, so every save and every game is unchanged.
