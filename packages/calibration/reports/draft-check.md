# Draft check (ADR-086 D7; made with the players' rules on, §17)

`pnpm --filter @ff/calibration draft-check -- --league packages/attributes/leagues/standin-2026-10-23.json --seasons 20 --development --injuries --ability-rules --growth curve --out packages/calibration/reports/draft-check.json`

Twenty seasons of the stand-in league through the cap check's walk (the league year, the draft and the year turn), with the players' rules on: men grow, age by their ability groups on their own hidden growth curves, get hurt by their depth-chart spots and may retire by choice (ADR-087's `--ability-rules --growth curve`). As in every walk the command line starts, the computer teams' trade market and the early draft classes are on (ADR-095 §10 step 7). Measured 2026-12-19 with ADR-086 §17's refitted position values, on main 525c81e (the side check every day, §16, and the trade market's check that no GM trades away a man his team needs to field a side, PR #149) with the cap's fix to post-draft cuts and futures deals at the season's end (PR #145, not yet merged) merged in. `draft-check.json` is seed `draft-check`; two more seeds (`fit-x`, `fit-y`) were run the same way to show the spread. The column "Rules off, seed draft-check" is that seed on the same walk with the players' rules off (nobody grows, ages or is hurt), the walk the draft check made before §17.

The real league's numbers come from nflverse-data `draft_picks.csv` (the draft_picks release tag). Round-1 positions use 2011-2024 (446 picks); its linebackers are split into pass rushers (EDGE) and off-ball men (LB) by career sacks a game (above 0.26 is EDGE; a man with under 16 games keeps his listed position). Starter seasons use the drafts of 2011-2018, counting PFR's `seasons_started` against seasons in the league. The week-8 count is nflverse's weekly rosters and depth charts, 2018-2024.

## Round 1 by position group

| Group | Ours | Seed fit-x | Seed fit-y | Three seeds | Rules off, seed draft-check | NFL |
|---|---|---|---|---|---|---|
| QB | 7.3% | 6.9% | 9.2% | 7.8% | 11.2% | 10.5% |
| RB | 4.5% | 4.5% | 2.5% | 3.9% | 2.8% | 4.0% |
| WR | 14.7% | 15.9% | 15.6% | 15.4% | 16.6% | 13.5% |
| TE | 2.3% | 2.5% | 3.3% | 2.7% | 4.1% | 2.5% |
| OL | 23.9% | 21.7% | 20.9% | 22.2% | 25.0% | 20.0% |
| EDGE | 14.1% | 14.2% | 14.2% | 14.2% | 11.9% | 14.6% |
| IDL | 7.3% | 8.1% | 9.4% | 8.3% | 9.5% | 10.3% |
| LB | 7.3% | 7.7% | 7.8% | 7.6% | 5.2% | 7.2% |
| DB | 18.4% | 18.3% | 16.9% | 17.9% | 13.8% | 17.5% |

Each seed is 640 first-round picks, so a group moves a point or two between seeds by chance alone.

## How often each round's picks start

Starter seasons over seasons on a 53 (our depth chart at each season's end; PFR's primary starters for the real side):

| Round | Ours | Seed fit-x | Seed fit-y | Three seeds | Rules off, seed draft-check | NFL |
|---|---|---|---|---|---|---|
| 1 | 63.9% | 64.0% | 64.4% | 64.1% | 61.2% | 63.5% |
| 2 | 53.9% | 54.5% | 54.5% | 54.3% | 36.8% | 51.2% |
| 3 | 45.2% | 44.8% | 43.4% | 44.5% | 21.8% | 41.0% |
| 4-7 | 24.7% | 24.8% | 25.6% | 25.0% | 10.0% | 23.9% |

Share of picks who were ever a starter, counting only drafts with at least 3 seasons played:

| Round | Ours | Seed fit-x | Seed fit-y | Three seeds | Rules off, seed draft-check | NFL |
|---|---|---|---|---|---|---|
| 1 | 91.4% | 92.8% | 93.6% | 92.6% | 77.0% | 93.3% |
| 2 | 86.6% | 88.1% | 87.1% | 87.3% | 52.6% | 80.2% |
| 3 | 79.1% | 79.7% | 77.6% | 78.8% | 37.3% | 65.3% |
| 4-7 | 47.4% | 46.7% | 48.8% | 47.6% | 16.3% | 34.1% |

Every man on a 53 at week 8 who starts, by his draft round (the stand-in file's men by their real rounds; one rule for both sides: a man in his position's first spots on his team's depth chart, `STARTING` in `draftCheck.ts`, K, P and LS one each):

| Round | Ours | Seed fit-x | Seed fit-y | Three seeds | NFL 2018-2024 | Men a team, ours | Men a team, NFL |
|---|---|---|---|---|---|---|---|
| 1 | 72.9% | 74.6% | 74.4% | 74.0% | 76.0% | 8.3 | 7.85 |
| 2 | 61.7% | 61.7% | 62.1% | 61.8% | 63.3% | 7.1 | 6.48 |
| 3 | 53.9% | 51.9% | 50.4% | 52.0% | 50.8% | 7.1 | 6.69 |
| 4-7 | 39.8% | 39.8% | 40.7% | 40.1% | 35.6% | 17.3 | 18.04 |
| undrafted | 44.1% | 43.0% | 44.0% | 43.7% | 32.6% | 7.1 | 14.76 |

Men counted a team: ours 46.9, the NFL's 53.8. A man out four weeks or more is left out on both sides (the real count drops injured reserve); our teams keep such men on their 53s, since injured reserve is off by default (ADR-085 step 15), so they play with fewer healthy men.

## Compensatory picks and waiver claims

- **Compensatory picks:** 32 a year from the second draft on (the league-wide limit is 32, ADR-086 §5).
- **Waiver claims on cut-down day**, from the third draft on: 33 to 78 a year over the three seeds, 51 on average; with the rules off 16 to 63, 26 on average. Real reports put the figure at about 30 to 41.

