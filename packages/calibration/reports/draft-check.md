# Draft check (ADR-086 D7; made with the players' rules on, §17, and the public board that weighs position, §18)

`pnpm --filter @ff/calibration draft-check -- --league packages/attributes/leagues/standin-2026-10-23.json --seasons 20 --development --injuries --ability-rules --growth curve --out packages/calibration/reports/draft-check.json`

Twenty seasons of the stand-in league through the cap check's walk (the league year, the draft and the year turn), with the players' rules on: men grow, age by their ability groups on their own hidden growth curves, get hurt by their depth-chart spots and may retire by choice (ADR-087's `--ability-rules --growth curve`). As in every walk the command line starts, the computer teams' trade market and the early draft classes are on (ADR-095 §10 step 7). Measured 2026-12-25 with the public board that weighs position and round 1's values refitted on it (ADR-086 §18), on main as of d962214f, which brings the stand-in league's measured skills (ADR-088 R7, PR #157) and the trade market's price of a second pick (ADR-095 §10, PR #159); the runs were made on 6238b2fe, this change with that main merged in. `draft-check.json` is seed `draft-check`; two more seeds (`fit-x`, `fit-y`) were run the same way to show the spread. The column "Rules off, seed draft-check" is that seed on the same walk with the players' rules off (nobody grows, ages or is hurt), the walk the draft check made before §17.

The real league's numbers come from nflverse-data `draft_picks.csv` (the draft_picks release tag). Round-1 positions use 2011-2024 (446 picks); its linebackers are split into pass rushers (EDGE) and off-ball men (LB) by career sacks a game (above 0.26 is EDGE; a man with under 16 games keeps his listed position). Starter seasons use the drafts of 2011-2018, counting PFR's `seasons_started` against seasons in the league. The week-8 count is nflverse's weekly rosters and depth charts, 2018-2024.

## Round 1 by position group

| Group | Ours | Seed fit-x | Seed fit-y | Three seeds | Rules off, seed draft-check | NFL |
|---|---|---|---|---|---|---|
| QB | 7.7% | 9.5% | 10.5% | 9.2% | 15.6% | 10.5% |
| RB | 4.2% | 3.9% | 2.0% | 3.4% | 2.2% | 4.0% |
| WR | 12.7% | 15.0% | 14.8% | 14.2% | 12.5% | 13.5% |
| TE | 2.5% | 2.5% | 3.3% | 2.8% | 3.8% | 2.5% |
| OL | 20.9% | 19.5% | 18.3% | 19.6% | 20.8% | 20.0% |
| EDGE | 17.5% | 14.8% | 14.2% | 15.5% | 15.2% | 14.6% |
| IDL | 6.9% | 8.4% | 9.1% | 8.1% | 7.8% | 10.3% |
| LB | 8.9% | 7.8% | 9.2% | 8.6% | 6.9% | 7.2% |
| DB | 18.8% | 18.4% | 18.4% | 18.5% | 15.3% | 17.5% |

Each seed is 640 first-round picks, so a group moves a point or two between seeds by chance alone.

## How often each round's picks start

Starter seasons over seasons on a 53 (our depth chart at each season's end; PFR's primary starters for the real side):

| Round | Ours | Seed fit-x | Seed fit-y | Three seeds | Rules off, seed draft-check | NFL |
|---|---|---|---|---|---|---|
| 1 | 63.2% | 63.7% | 63.3% | 63.4% | 61.4% | 63.5% |
| 2 | 54.8% | 54.8% | 55.2% | 54.9% | 33.5% | 51.2% |
| 3 | 43.1% | 43.4% | 44.5% | 43.7% | 21.5% | 41.0% |
| 4-7 | 25.5% | 26.0% | 25.3% | 25.6% | 8.7% | 23.9% |

Share of picks who were ever a starter, counting only drafts with at least 3 seasons played:

| Round | Ours | Seed fit-x | Seed fit-y | Three seeds | Rules off, seed draft-check | NFL |
|---|---|---|---|---|---|---|
| 1 | 93.2% | 92.8% | 92.6% | 92.9% | 73.0% | 93.3% |
| 2 | 88.6% | 89.2% | 89.9% | 89.2% | 49.1% | 80.2% |
| 3 | 78.2% | 80.0% | 78.3% | 78.8% | 36.3% | 65.3% |
| 4-7 | 47.1% | 47.5% | 48.1% | 47.6% | 14.7% | 34.1% |

Every man on a 53 at week 8 who starts, by his draft round (the stand-in file's men by their real rounds; one rule for both sides: a man in his position's first spots on his team's depth chart, `STARTING` in `draftCheck.ts`, K, P and LS one each):

| Round | Ours | Seed fit-x | Seed fit-y | Three seeds | NFL 2018-2024 | Men a team, ours | Men a team, NFL |
|---|---|---|---|---|---|---|---|
| 1 | 74.2% | 73.9% | 73.1% | 73.7% | 76.0% | 8.3 | 7.85 |
| 2 | 61.4% | 63.5% | 63.2% | 62.7% | 63.3% | 7.1 | 6.48 |
| 3 | 49.0% | 50.8% | 51.5% | 50.4% | 50.8% | 7.0 | 6.69 |
| 4-7 | 40.5% | 39.8% | 39.3% | 39.9% | 35.6% | 17.2 | 18.04 |
| undrafted | 45.2% | 43.3% | 45.6% | 44.7% | 32.6% | 7.4 | 14.76 |

Men counted a team: ours 47.0, the NFL's 53.8. A man out four weeks or more is left out on both sides (the real count drops injured reserve); our teams keep such men on their 53s, since injured reserve is off by default (ADR-085 step 15), so they play with fewer healthy men.

## Compensatory picks and waiver claims

- **Compensatory picks:** 32 a year from the second draft on (the league-wide limit is 32, ADR-086 §5).
- **Waiver claims on cut-down day**, from the third draft on: 36 to 86 a year over the three seeds, 53 on average; with the rules off 15 to 59, 28 on average. Real reports put the figure at about 30 to 41.

