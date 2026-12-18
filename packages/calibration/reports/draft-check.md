# Draft check (ADR-086 D7, refreshed for §15)

`pnpm --filter @ff/calibration draft-check -- --league packages/attributes/leagues/standin-2026-10-23.json --seasons 20 --out packages/calibration/reports/draft-check.json`

Twenty seasons of the stand-in league through the cap check's walk (the league year, the draft and the year turn; development and injuries off). Measured 2026-12-18 with ADR-086 §15: boards grade each man on his own position's scale, draft classes come in the real draft's position mix, inside linebackers count as one group for the draft's need, and `POSITION_VALUE` is refitted. `draft-check.json` is seed `draft-check`. Two more seeds (`fit-x`, `fit-y`) were run the same way to show the spread, and the column "Before §15" is seed `draft-check` on main just before the change (c1cded3).

The real league's numbers come from nflverse-data `draft_picks.csv` (the draft_picks release tag). Round-1 positions use 2011-2024 (446 picks). Its linebackers are split into pass rushers (EDGE) and off-ball men (LB) by career sacks a game: above 0.26 counts as EDGE, and a man with under 16 games keeps his listed position. Starter numbers use the drafts of 2011-2018, counting PFR's `seasons_started` against seasons in the league.

## Round 1 by position group

| Group | Ours | Seed fit-x | Seed fit-y | Before §15 | NFL |
|---|---|---|---|---|---|
| QB | 9.8% | 9.8% | 10.0% | 8.6% | 10.5% |
| RB | 6.2% | 6.1% | 3.9% | 2.2% | 4.0% |
| WR | 13.8% | 15.0% | 18.1% | 14.5% | 13.5% |
| TE | 3.3% | 3.0% | 4.2% | 0.8% | 2.5% |
| OL | 18.6% | 16.9% | 17.0% | 19.7% | 20.0% |
| EDGE | 15.2% | 14.7% | 14.7% | 16.1% | 14.6% |
| IDL | 7.2% | 10.2% | 8.3% | 12.0% | 10.3% |
| LB | 7.2% | 7.7% | 7.2% | 2.5% | 7.2% |
| DB | 18.8% | 16.7% | 16.6% | 23.6% | 17.5% |

Each seed is 640 first-round picks, so a group moves a point or two between seeds by chance alone.

## How often each round's picks start

Starter seasons over seasons on a 53:

| Round | Ours | Seed fit-x | Seed fit-y | Before §15 | NFL |
|---|---|---|---|---|---|
| 1 | 51.7% | 52.8% | 52.4% | 49.6% | 63.5% |
| 2 | 23.0% | 22.7% | 21.7% | 22.8% | 51.2% |
| 3 | 11.5% | 10.1% | 13.1% | 12.7% | 41.0% |
| 4-7 | 5.2% | 4.9% | 4.7% | 5.4% | 23.9% |

Share of picks who were ever a starter, counting only drafts with at least 3 seasons played:

| Round | Ours | Seed fit-x | Seed fit-y | Before §15 | NFL |
|---|---|---|---|---|---|
| 1 | 69.1% | 71.1% | 69.7% | 69.1% | 93.3% |
| 2 | 37.7% | 37.9% | 38.6% | 39.9% | 80.2% |
| 3 | 23.1% | 22.9% | 24.3% | 22.7% | 65.3% |
| 4-7 | 6.8% | 6.2% | 6.0% | 7.5% | 34.1% |

The two sides don't measure quite the same thing. Ours counts a starter as a man in the top spots of his team's depth chart at the end of a season, using `STARTING` in `draftCheck.ts`. The real numbers use PFR's "primary starter". Our classes have had 3 to 19 seasons to play, the real 2011-2018 classes 7 to 14, which lowers our "ever a starter" numbers.

§15 leaves these where they were. They have fallen a long way since the D7 run of 2026-10-31 (round 1 started 68% of seasons then), and the "Before §15" column shows the fall was already on main: it came with the offseason work that landed since (cap step 14, the camp read and the rest), not with the draft.

## Compensatory picks and waiver claims

- **Compensatory picks:** 32 a year from the second draft on, the league-wide limit (ADR-086 §5).
- **Waiver claims on cut-down day:** 7 to 59 a year (before §15: 9 to 63); about 10 to 20 from the sixth draft on. Real reports put the figure at about 30 to 41. In the D7 run it was 19 to 54. Like the starter rates, this fell before §15.

## Left for later

- **Starter rates and waiver claims:** both well under the NFL on today's main; worth their own look with the cap and aging threads, since the drop came from the offseason walk.
- **Roster shape:** under one trial set of position values during the fit, a team drifted to 5 defensive backs and 5 left tackles and could not field a dime package (the game stops with `PersonnelUnavailableError`). The final values ran 60 seasons without it, but nothing stops a roster from drifting that way: the cut-down keeps the best men up to each position's count, and it cannot keep men the team does not have.
