# Trade check (ADR-095 step 7)

Rules ability-curve-spot-durability0.037-injuryrecord-choice-stop-hurt+money-trades-classesahead; build eb6713f7e7c16063; 4 seeds (s7-m1, s7-m2, s7-m3, s7-m4), up to 10 seasons each.

Real: nflverse trades 2016-2025 (`REAL_TRADES`); ours: the mean a season over every seed and season, with the lowest and highest season.

| A season | Ours | Lowest-highest | Real | Real lowest-highest | In the real range |
|---|---|---|---|---|---|
| all trades | 76.9 | 58.0-94.0 | 85.3 | 50-102 | yes |
| trades with a player | 60.1 | 44.0-75.0 | 52.4 | 24-65 | yes |
|   with a player: new league year to 19 April | 16.0 | 11.0-25.0 | 13.7 | 5-19 | yes |
|   with a player: draft week | 4.1 | 2.0-7.0 | 3.4 | 1-7 | yes |
|   with a player: May to July | 2.6 | 0.0-7.0 | 2.6 | 0-5 | yes |
|   with a player: camp to cut-down | 20.9 | 12.0-30.0 | 18.8 | 9-27 | yes |
|   with a player: the season to the deadline | 16.6 | 4.0-22.0 | 13.9 | 5-20 | yes |
| picks-only trades on draft day | 16.9 | 7.0-25.0 | 32.1 | 24-41 | no |
|   earliest pick in round 1 | 6.5 | 3.0-13.0 | 5.3 | - | - |
|   earliest pick in rounds 2-3 | 5.7 | 1.0-11.0 | 12.8 | - | - |
|   earliest pick in rounds 4-7 | 4.7 | 0.0-10.0 | 14.0 | - | - |
|   with a later draft's pick | 2.9 | 0.0-7.0 | 7.6 | - | - |
| player swaps (each side sends a man) | 7.9 | 4.0-14.0 | 7.3 | 4-12 | yes |
| one man and picks | 52.2 | 37.0-67.0 | 44.0 | 17-54 | yes |
|   one man for picks alone | 42.9 | 27.0-63.0 | 26.4 | 13-36 | no |
|   picks the other way too, or with him | 9.3 | 4.0-18.0 | 17.6 | 4-25 | yes |
| first-round picks traded before the draft | 10.9 | 5.0-20.0 | 10.7 | 5-16 | yes |
|   then used on a quarterback | 0.7 | 0.0-4.0 | 1.6 | 0-4 | yes |

Calls a season 182.3; deals voided after the physical 3.9; talks ended with no trade: NO_DEAL 101.5, VOIDED 3.9.

Traded picks by draft (the next at the trade / the one after / later): in trades with a player ours 70.2% / 20.9% / 8.9%, real 66.0% / 29.6% / 4.4%; in picks-only trades ours 95.3% / 3.7% / 1.0%, real 91.7% / 7.9% / 0.3%.

One man for picks alone, the picks on the Market curve (pick 1 = 1):

| His deal a year | Trades | Ours (median) | Real (median) |
|---|---|---|---|
| under 4% of the cap | 1580 | 0.006 | 0.003 |
| 4% to 10% | 125 | 0.016 | 0.010 |
| 10% and over | 10 | 0.013 | 0.085 |

Picks for picks: the two sides' Market values apart by 0.042 (median |log ratio|, 674 trades); the real curve's typical miss 0.100.

Health: the lowest roster at a summer's end 24; team-seasons over the coming cap 18.5%; dead money 12.3% of the cap.

The league: wins' spread across teams 2.5 a season, carry-over to the next season r = 0.150; with no trades 2.5 and r = 0.036 (lowest roster 27, dead money 10.1%).

Styles (ADR-095 §3.3): analytic-leaning less traditional-leaning team-seasons, each seed played as drawn and flipped.

| Measure | Gap | Standard error | Seeds | Balanced |
|---|---|---|---|---|
| wins a season | -0.029 | 0.138 | 4 | yes |
| playoff places a season | -0.016 | 0.020 | 4 | yes |
| cap used next year (share of the cap) | -0.001 | 0.001 | 4 | yes |
| dead money next year (share of the cap) | 0.003 | 0.003 | 4 | yes |
| trade value got less given a season (pick 1 = 1) | 0.014 | 0.011 | 4 | yes |

Seasons each side won more games a team: analytic 42, traditional 38, of 80 (both runs of each seed); longest stretch analytic 5 seasons, traditional 5.

