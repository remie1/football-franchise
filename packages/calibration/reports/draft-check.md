# Draft check (ADR-086 D7; made with the players' rules on, §17)

`pnpm --filter @ff/calibration draft-check -- --league packages/attributes/leagues/standin-2026-10-23.json --seasons 20 --development --injuries --ability-rules --growth curve --out packages/calibration/reports/draft-check.json`

Twenty seasons of the stand-in league through the cap check's walk (the league year, the draft and the year turn), with the players' rules on: men grow, age by their ability groups on their own hidden growth curves, get hurt by their depth-chart spots and may retire by choice (ADR-087's `--ability-rules --growth curve`). As in every walk the command line starts, the computer teams' trade market and the early draft classes are on (ADR-095 §10 step 7). Measured 2026-12-19 with ADR-086 §17's refitted position values, on main as of 0698d4c8: the side check every day (§16), the trade market's check that no GM trades away a man his team needs to field a side (PR #149), draft-day trades in every round (PR #151) and the cap's fix to post-draft cuts with futures deals at the season's end (PR #145). The runs were made on main 18cdc460 with PR #145 merged in; what merged after changes nothing in this walk. `draft-check.json` is seed `draft-check`; two more seeds (`fit-x`, `fit-y`) were run the same way to show the spread. The column "Rules off, seed draft-check" is that seed on the same walk with the players' rules off (nobody grows, ages or is hurt), the walk the draft check made before §17.

The real league's numbers come from nflverse-data `draft_picks.csv` (the draft_picks release tag). Round-1 positions use 2011-2024 (446 picks); its linebackers are split into pass rushers (EDGE) and off-ball men (LB) by career sacks a game (above 0.26 is EDGE; a man with under 16 games keeps his listed position). Starter seasons use the drafts of 2011-2018, counting PFR's `seasons_started` against seasons in the league. The week-8 count is nflverse's weekly rosters and depth charts, 2018-2024.

## Round 1 by position group

| Group | Ours | Seed fit-x | Seed fit-y | Three seeds | Rules off, seed draft-check | NFL |
|---|---|---|---|---|---|---|
| QB | 7.7% | 6.9% | 9.2% | 7.9% | 12.5% | 10.5% |
| RB | 4.7% | 4.2% | 2.5% | 3.8% | 3.0% | 4.0% |
| WR | 13.3% | 15.9% | 15.6% | 14.9% | 14.5% | 13.5% |
| TE | 2.7% | 3.0% | 3.1% | 2.9% | 4.1% | 2.5% |
| OL | 21.6% | 22.0% | 20.0% | 21.2% | 25.0% | 20.0% |
| EDGE | 14.8% | 13.1% | 13.3% | 13.7% | 10.0% | 14.6% |
| IDL | 8.8% | 9.4% | 9.7% | 9.3% | 10.9% | 10.3% |
| LB | 7.3% | 7.5% | 8.1% | 7.7% | 5.5% | 7.2% |
| DB | 19.2% | 18.0% | 18.4% | 18.5% | 14.5% | 17.5% |

Each seed is 640 first-round picks, so a group moves a point or two between seeds by chance alone.

## How often each round's picks start

Starter seasons over seasons on a 53 (our depth chart at each season's end; PFR's primary starters for the real side):

| Round | Ours | Seed fit-x | Seed fit-y | Three seeds | Rules off, seed draft-check | NFL |
|---|---|---|---|---|---|---|
| 1 | 64.8% | 64.3% | 64.4% | 64.5% | 64.7% | 63.5% |
| 2 | 53.6% | 54.8% | 56.1% | 54.8% | 33.1% | 51.2% |
| 3 | 42.8% | 42.5% | 42.2% | 42.5% | 20.3% | 41.0% |
| 4-7 | 25.2% | 25.8% | 25.2% | 25.4% | 10.0% | 23.9% |

Share of picks who were ever a starter, counting only drafts with at least 3 seasons played:

| Round | Ours | Seed fit-x | Seed fit-y | Three seeds | Rules off, seed draft-check | NFL |
|---|---|---|---|---|---|---|
| 1 | 91.5% | 93.6% | 93.6% | 92.9% | 74.3% | 93.3% |
| 2 | 87.5% | 88.4% | 88.8% | 88.2% | 51.5% | 80.2% |
| 3 | 76.5% | 76.5% | 78.2% | 77.1% | 38.6% | 65.3% |
| 4-7 | 48.3% | 47.7% | 47.2% | 47.7% | 15.9% | 34.1% |

Every man on a 53 at week 8 who starts, by his draft round (the stand-in file's men by their real rounds; one rule for both sides: a man in his position's first spots on his team's depth chart, `STARTING` in `draftCheck.ts`, K, P and LS one each):

| Round | Ours | Seed fit-x | Seed fit-y | Three seeds | NFL 2018-2024 | Men a team, ours | Men a team, NFL |
|---|---|---|---|---|---|---|---|
| 1 | 74.7% | 74.0% | 73.3% | 74.0% | 76.0% | 8.3 | 7.85 |
| 2 | 61.8% | 61.9% | 63.8% | 62.5% | 63.3% | 7.1 | 6.48 |
| 3 | 51.0% | 52.0% | 50.8% | 51.3% | 50.8% | 7.1 | 6.69 |
| 4-7 | 39.5% | 40.5% | 39.7% | 39.9% | 35.6% | 17.2 | 18.04 |
| undrafted | 44.1% | 42.3% | 43.1% | 43.2% | 32.6% | 7.3 | 14.76 |

Men counted a team: ours 47.0, the NFL's 53.8. A man out four weeks or more is left out on both sides (the real count drops injured reserve); our teams keep such men on their 53s, since injured reserve is off by default (ADR-085 step 15), so they play with fewer healthy men.

## Compensatory picks and waiver claims

- **Compensatory picks:** 32 a year from the second draft on (the league-wide limit is 32, ADR-086 §5).
- **Waiver claims on cut-down day**, from the third draft on: 28 to 80 a year over the three seeds, 52 on average; with the rules off 18 to 52, 26 on average. Real reports put the figure at about 30 to 41.

