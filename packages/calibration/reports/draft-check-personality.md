# Draft check with the players' personality on (ADR-102 §11's D7)

`pnpm --filter @ff/calibration draft-check -- --league packages/attributes/leagues/standin-2026-10-23.json --seasons 20 --development --injuries --ability-rules --growth curve --personality --seed <seed> --out <file>`

The draft check's own walk (ADR-086 D7, with §17's players' rules and §18's public board that weighs position) with the players' personality on, every part as the season command's `--personality` plays it: the weekly mood and the locker room, the teams' character reads and the GMs' tolerances on draft day, and the presidents' traits. Seeds `draft-check`, `fit-x` and `fit-y`, 20 seasons each, measured 2026-12-25 on the public board's pull request head (`7ad1a052`, ADR-086 §18, PR #164, with main `d962214f` merged in); the three ran at once on four cores in 76 to 78 minutes.

The switch off is the same three seeds on the same walk in `draft-check.md` (made on `6238b2fe`, the same code but one comment): seed `draft-check` from `draft-check.json`, `fit-x` and `fit-y` from that report's columns, which give one decimal.

**The mark**, set before step 6's arms were played (ADR-102 §11, `MARKS.d7` in `personalityGrade.ts`): D7 holds when no round-1 share or starter rate moves 2 points and 2.5 standard errors from the switch off, each arm's error being its seed-to-seed standard error of the mean, the two combined. Round 1 by group, starter seasons by round and week-8 starters by round are graded, as the personality check's grade reads them (`d7Moves`); "ever a starter" is shown, not graded.

**D7 holds with the reads on.** No graded number moved 2 points and 2.5 standard errors. Round 1's groups moved 0.6 points or less, starter seasons by round 1.2 or less and week-8 starters 1.1 or less; the largest, round 2's starter seasons at -1.2 points (±0.3), is past 2.5 standard errors but under 2 points.

Not graded, and past both bars: round 2's share ever a starter, from 89.2% to 87.1% (-2.2 points before rounding, ±0.7). With round 2's starter seasons and week-8 starters each a point lower, round-2 picks start a little less often with the reads on. A guess at why, not checked: a team that leaves a flagged man off its board takes the next man, a little weaker, and the flagged man goes later. It is watched in the behaviors note's checks (ADR-105 §16).

## Round 1 by position group

| | Off: draft-check | fit-x | fit-y | Off, three seeds | On: draft-check | fit-x | fit-y | On, three seeds | Moved (± standard error) | Mark |
|---|---|---|---|---|---|---|---|---|---|---|
| QB | 7.7% | 9.5% | 10.5% | 9.2% | 8.8% | 8.1% | 10.5% | 9.1% | -0.1 (±1.1) | holds |
| RB | 4.2% | 3.9% | 2.0% | 3.4% | 4.1% | 3.9% | 2.3% | 3.4% | +0.1 (±0.9) | holds |
| WR | 12.7% | 15.0% | 14.8% | 14.2% | 13.3% | 14.5% | 14.7% | 14.2% | +0.0 (±0.9) | holds |
| TE | 2.5% | 2.5% | 3.3% | 2.8% | 2.3% | 2.3% | 3.0% | 2.6% | -0.2 (±0.3) | holds |
| OL | 20.9% | 19.5% | 18.3% | 19.6% | 21.9% | 18.9% | 18.0% | 19.6% | +0.0 (±1.4) | holds |
| EDGE | 17.5% | 14.8% | 14.2% | 15.5% | 16.9% | 15.3% | 16.1% | 16.1% | +0.6 (±1.1) | holds |
| IDL | 6.9% | 8.4% | 9.1% | 8.1% | 6.2% | 8.8% | 8.8% | 7.9% | -0.2 (±1.1) | holds |
| LB | 8.9% | 7.8% | 9.2% | 8.6% | 8.3% | 8.0% | 8.0% | 8.1% | -0.6 (±0.4) | holds |
| DB | 18.8% | 18.4% | 18.4% | 18.5% | 18.3% | 20.2% | 18.6% | 19.0% | +0.5 (±0.6) | holds |

Points off the real round-1 mix (the sum over the groups): switch off 14.1, 6.7, 10.3 (mean 10.4); on 12.3, 10.4, 10.3 (mean 11.0).

## Starter seasons over seasons on a 53, by round

| | Off: draft-check | fit-x | fit-y | Off, three seeds | On: draft-check | fit-x | fit-y | On, three seeds | Moved (± standard error) | Mark |
|---|---|---|---|---|---|---|---|---|---|---|
| Round 1 | 63.2% | 63.7% | 63.3% | 63.4% | 62.2% | 64.6% | 65.1% | 64.0% | +0.5 (±0.9) | holds |
| Round 2 | 54.8% | 54.8% | 55.2% | 54.9% | 54.2% | 53.3% | 53.7% | 53.7% | -1.2 (±0.3) | holds |
| Round 3 | 43.1% | 43.4% | 44.5% | 43.7% | 41.6% | 43.3% | 42.8% | 42.6% | -1.1 (±0.7) | holds |
| Round 4-7 | 25.5% | 26.0% | 25.3% | 25.6% | 25.6% | 24.8% | 25.5% | 25.3% | -0.3 (±0.3) | holds |

## Every man on a 53 at week 8 who starts, by his draft round

| | Off: draft-check | fit-x | fit-y | Off, three seeds | On: draft-check | fit-x | fit-y | On, three seeds | Moved (± standard error) | Mark |
|---|---|---|---|---|---|---|---|---|---|---|
| Round 1 | 74.2% | 73.9% | 73.1% | 73.7% | 73.7% | 74.9% | 73.6% | 74.0% | +0.3 (±0.5) | holds |
| Round 2 | 61.4% | 63.5% | 63.2% | 62.7% | 61.2% | 62.0% | 61.6% | 61.6% | -1.1 (±0.7) | holds |
| Round 3 | 49.0% | 50.8% | 51.5% | 50.4% | 49.5% | 50.6% | 51.7% | 50.6% | +0.2 (±1.0) | holds |
| Round 4-7 | 40.5% | 39.8% | 39.3% | 39.9% | 40.4% | 40.4% | 40.1% | 40.3% | +0.4 (±0.4) | holds |
| Undrafted | 45.2% | 43.3% | 45.6% | 44.7% | 45.4% | 43.9% | 45.0% | 44.8% | +0.1 (±0.8) | holds |

## Share of picks who were ever a starter (drafts with 3 or more seasons played)

| | Off: draft-check | fit-x | fit-y | Off, three seeds | On: draft-check | fit-x | fit-y | On, three seeds | Moved (± standard error) | Mark |
|---|---|---|---|---|---|---|---|---|---|---|
| Round 1 | 93.2% | 92.8% | 92.6% | 92.9% | 92.5% | 92.5% | 92.1% | 92.3% | -0.5 (±0.2) | not graded |
| Round 2 | 88.6% | 89.2% | 89.9% | 89.2% | 86.2% | 88.1% | 86.9% | 87.1% | -2.2 (±0.7) | not graded |
| Round 3 | 78.2% | 80.0% | 78.3% | 78.8% | 78.2% | 78.5% | 78.8% | 78.5% | -0.3 (±0.6) | not graded |
| Round 4-7 | 47.1% | 47.5% | 48.1% | 47.6% | 48.2% | 46.3% | 47.1% | 47.2% | -0.4 (±0.6) | not graded |

## Compensatory picks and waiver claims

- **Compensatory picks:** 32 a year from the second draft on in every seed, as with the switch off.
- **Waiver claims on cut-down day**, from the third draft on: 36 to 87 a year over the three seeds, 52 on average (switch off: 36 to 86, 53 on average).
