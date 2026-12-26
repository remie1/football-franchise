# ADR-089 M.17: the quarterback's judgment

Amendments fnv1a:0d711e0f (AM-27); source fingerprint 2d1827c1bb597261; commit dd582796591f23be763b2620890659741f3e1208. Seeds: the golden seed sets 1 and 2 of both leagues.
Fitted throwaway base -1.40625 (8.799% against 8.84, 7 play(s)). A baseline quarterback ranks RUN first at the deadline: yes (RUN 26).

## Predictions

- **J1** (gen) thrown away when pressured, percent of pressured dropbacks on the new count; set 1 is the fit's and is shown. Filed: 7 to 10.5. **PASS**
  - gen set 2: Q1 7.94 (n 7244), SE 0.32
  - gen set 1: Q1 8.80 (n 7433), SE 0.33 (shown: the fit's own set)
  - flat set 1: Q1 11.72 (n 15119), SE 0.26 (shown)
  - flat set 2: Q1 12.48 (n 15131), SE 0.27 (shown)
- **J2** (gen) throwaways per 100 dropbacks. Filed: 2.5 to 4.5. **PASS (split)**
  - gen set 1: Q1 2.73 (n 27293), SE 0.10
  - gen set 2: Q1 2.31 (n 27222), SE 0.09
  - flat set 1: Q1 4.27 (n 47934), SE 0.09 (shown)
  - flat set 2: Q1 4.52 (n 48121), SE 0.09 (shown)
- **J3** (gen) throwaways per 100 clean dropbacks on the new count. Filed: at most 2.5. **PASS**
  - gen set 1: Q1 0.46 (n 19860), SE 0.05
  - gen set 2: Q1 0.27 (n 19978), SE 0.04
  - flat set 1: Q1 0.83 (n 32815), SE 0.05 (shown)
  - flat set 2: Q1 0.87 (n 32990), SE 0.05 (shown)
- **J4** (gen) sacked when pressured, P90 at least 3 points under P50. Filed: P90 at least 3 points lower than P50. **PASS (split)**
  - gen set 1: P90 27.26 (n 7495), P50 30.28 (n 7417), difference -3.02 (SE 0.74)
  - gen set 2: P90 26.69 (n 7316), P50 29.39 (n 7304), difference -2.70 (SE 0.74)
  - flat set 1: P90 36.88 (n 15118), P50 40.15 (n 15018), difference -3.28 (SE 0.56) (shown)
  - flat set 2: P90 36.84 (n 15134), P50 39.83 (n 15189), difference -2.99 (SE 0.56) (shown)
- **J5** (gen) thrown away when pressured, D90 at least 3 points over D50. Filed: D90 at least 3 points higher than D50. **PASS**
  - gen set 1: D90 15.44 (n 7408), D50 7.77 (n 7440), difference 7.67 (SE 0.52)
  - gen set 2: D90 15.28 (n 7251), D50 6.34 (n 7291), difference 8.94 (SE 0.51)
  - flat set 1: D90 17.22 (n 14586), D50 11.59 (n 15095), difference 5.62 (SE 0.41) (shown)
  - flat set 2: D90 17.57 (n 14749), D50 12.44 (n 15186), difference 5.13 (SE 0.41) (shown)
- **J6** (gen) QB-season spread of sacked when pressured, luck taken out, points. Filed: 2.5 to 4.5. **FAIL**
  - gen set 1: Q1 9.95 (n 32)
  - gen set 2: Q1 9.29 (n 32)
  - flat set 1: Q1 0.17 (n 32) (shown)
  - flat set 2: Q1 0.00 (n 32) (shown)
- **J7** (gen) QB-season spread of thrown away when pressured, luck taken out, points. Filed: 1.2 to 3.6. **PASS**
  - gen set 1: Q1 3.28 (n 32)
  - gen set 2: Q1 2.97 (n 32)
  - flat set 1: Q1 1.07 (n 32) (shown)
  - flat set 2: Q1 0.00 (n 32) (shown)
- **J8** (gen) interceptions per attempt not above Q0's by more than two independent-arm standard errors, each league. Filed: Q1 not above Q0 by more than two standard errors of the difference. **FAIL**
  - gen set 1: Q1 7.05 (n 24595), Q0 6.30 (n 28144), difference 0.75 (SE 0.22)
  - gen set 2: Q1 7.36 (n 24680), Q0 6.56 (n 27877), difference 0.80 (SE 0.22)
- **J8** (flat) interceptions per attempt not above Q0's by more than two independent-arm standard errors, each league. Filed: Q1 not above Q0 by more than two standard errors of the difference. **FAIL**
  - flat set 1: Q1 2.51 (n 40481), Q0 1.98 (n 51595), difference 0.52 (SE 0.10)
  - flat set 2: Q1 2.56 (n 40730), Q0 1.86 (n 51891), difference 0.70 (SE 0.10)
- **J9** (gen) sacks per 100 dropbacks above Q0's by more than two independent-arm standard errors. Filed: Q1 above Q0 by more than two standard errors of the difference. **PASS**
  - gen set 1: Q1 8.31 (n 27293), Q0 3.05 (n 29169), difference 5.26 (SE 0.20)
  - gen set 2: Q1 7.89 (n 27222), Q0 3.23 (n 28933), difference 4.66 (SE 0.19)
  - flat set 1: Q1 12.35 (n 47934), Q0 3.34 (n 53846), difference 9.01 (SE 0.17) (shown)
  - flat set 2: Q1 12.30 (n 48121), Q0 3.47 (n 54260), difference 8.83 (SE 0.17) (shown)

## Graded misses (to the owner by name, R52)

- J6 gen: QB-season spread of sacked when pressured, luck taken out, points: gen set 1: Q1 9.95 (n 32) against 2.5 to 4.5
- J8 gen: interceptions per attempt not above Q0's by more than two independent-arm standard errors, each league: gen set 1: Q1 7.05 (n 24595), Q0 6.30 (n 28144), difference 0.75 (SE 0.22) against Q1 not above Q0 by more than two standard errors of the difference
- J8 flat: interceptions per attempt not above Q0's by more than two independent-arm standard errors, each league: flat set 1: Q1 2.51 (n 40481), Q0 1.98 (n 51595), difference 0.52 (SE 0.10) against Q1 not above Q0 by more than two standard errors of the difference

Splits:
- J2 gen: throwaways per 100 dropbacks: gen set 1: Q1 2.73 (n 27293), SE 0.10 against 2.5 to 4.5
- J4 gen: sacked when pressured, P90 at least 3 points under P50: gen set 1: P90 27.26 (n 7495), P50 30.28 (n 7417), difference -3.02 (SE 0.74) against P90 at least 3 points lower than P50

## Shown (never graded)

### flat, seed set 1

| measure | Q0 | Q1 | Q2 | Q3 | Q4 | P50 | P90 | D50 | D90 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 38.19 | 11.72 | 11.72 | 15.77 | 11.72 | 11.19 | 13.01 | 11.59 | 17.22 |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | 14.89 | 39.16 | 39.16 | 31.06 | 39.16 | 40.15 | 36.88 | 39.11 | 34.75 |
| sacks of sacks plus throwaways, pressured % (real 71) | 28.05 | 76.96 | 76.96 | 66.33 | 76.96 | 78.21 | 73.92 | 77.13 | 66.87 |
| pressured % of dropbacks (real about 31) | 22.45 | 31.54 | 31.54 | 23.60 | 31.54 | 31.34 | 31.37 | 31.46 | 29.98 |
| scrambled when pressured % (real 7.89) | 3.36 | 8.67 | 8.67 | 10.16 | 8.67 | 8.52 | 9.19 | 8.72 | 8.47 |
| link of the two habits (real -0.02) | n/a | -4.47 | -4.47 | n/a | -4.47 | -2.17 | n/a | -3.79 | n/a |
| sacks per 100 dropbacks | 3.34 | 12.35 | 12.35 | 7.33 | 12.35 | 12.58 | 11.57 | 12.30 | 10.42 |
| horizon sacks per 100 | 0.00 | 0.98 | 0.98 | 0.00 | 0.98 | 1.00 | 1.00 | 0.99 | 0.85 |
| throwaways per 100 | 21.12 | 4.27 | 4.27 | 14.78 | 4.27 | 4.07 | 4.68 | 4.20 | 6.99 |
| throwaways per 100 clean | 16.18 | 0.83 | 0.83 | 14.48 | 0.83 | 0.82 | 0.87 | 0.81 | 2.62 |
| completions % of attempts | 27.24 | 31.71 | 31.71 | 28.98 | 31.71 | 31.85 | 31.42 | 31.55 | 31.69 |
| interceptions % of attempts | 1.98 | 2.51 | 2.51 | 2.17 | 2.51 | 2.65 | 2.54 | 2.59 | 2.22 |
| QB spread, sacked (points) | 0.17 | 0.17 | 0.17 | 1.33 | 0.17 | 0.53 | 0.00 | 0.18 | 0.00 |
| QB spread, thrown away (points) | 0.00 | 1.07 | 1.07 | 0.00 | 1.07 | 0.74 | 1.17 | 1.03 | 0.57 |
| time to throw, s | 2.050 | 2.155 | 2.155 | 2.042 | 2.155 | 2.152 | 2.168 | 2.156 | 2.132 |
| threat_creation_rate | 66.22 | 66.31 | 66.31 | 66.19 | 66.31 | 66.49 | 66.48 | 66.43 | 65.09 |
| hit_or_sack_rate | 10.41 | 21.11 | 21.11 | 14.41 | 21.11 | 21.05 | 20.66 | 21.04 | 18.46 |
| sack_rate | 3.34 | 12.35 | 12.35 | 7.33 | 12.35 | 12.58 | 11.57 | 12.30 | 10.42 |
| time_to_throw | 2.050 | 2.155 | 2.155 | 2.042 | 2.155 | 2.152 | 2.168 | 2.156 | 2.132 |
| sack_share_of_hit_or_sack | 32.11 | 58.51 | 58.51 | 50.86 | 58.51 | 59.76 | 56.01 | 58.48 | 56.42 |
| qb_hit_on_scramble | 0.08 | 1.08 | 1.08 | 0.55 | 1.08 | 0.92 | 1.67 | 1.11 | 0.80 |
| release_distribution | 2.050 | 2.155 | 2.155 | 2.042 | 2.155 | 2.152 | 2.168 | 2.156 | 2.132 |
| pressured_share_by_release_bin | 89.29 | 95.12 | 95.12 | 95.90 | 95.12 | 95.38 | 94.71 | 95.12 | 95.27 |
| hit_rate_by_release_bin | 9.36 | 10.09 | 10.09 | 9.81 | 10.09 | 9.29 | 10.18 | 10.06 | 9.93 |
| hits_on_aimed_throws_per_dropback | 5.99 | 7.73 | 7.73 | 6.37 | 7.73 | 7.48 | 7.85 | 7.73 | 7.14 |
| first_pressure_seconds | 1.612 | 1.615 | 1.615 | 1.615 | 1.615 | 1.617 | 1.613 | 1.614 | 1.607 |
| first_forcing_seconds | 2.092 | 2.336 | 2.336 | 2.097 | 2.336 | 2.341 | 2.330 | 2.338 | 2.322 |
| first_arrival_seconds | 2.054 | 2.743 | 2.743 | 2.183 | 2.743 | 2.715 | 2.776 | 2.751 | 2.617 |
| first_pressure_origin | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| quick_pressure_share_by_origin | 99.97 | 99.97 | 99.97 | 99.97 | 99.97 | 99.96 | 99.99 | 99.97 | 99.97 |
| clean_with_live_won_rep_ticks | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| clean_with_live_won_rep_dropbacks | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| clean_with_live_won_rep_push_ticks | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| throwaway_rate_pressured | 24.15 | 4.11 | 4.11 | 19.98 | 4.11 | 3.95 | 4.49 | 4.03 | 8.37 |
| throwaway_rate_clean | 15.19 | 4.58 | 4.58 | 4.61 | 4.58 | 4.31 | 5.06 | 4.56 | 4.42 |
| scramble_rate | 2.25 | 8.66 | 8.66 | 7.44 | 8.66 | 8.40 | 8.95 | 8.64 | 7.75 |
| scramble_yards | 2.81 | 2.74 | 2.74 | 3.22 | 2.74 | 2.80 | 2.71 | 2.68 | 3.31 |
| by_down_fixed_calls | 2.83 | 12.44 | 12.44 | 5.80 | 12.44 | 12.81 | 11.51 | 12.35 | 10.15 |
| int_per_aimed_throw | 2.55 | 2.64 | 2.64 | 2.60 | 2.64 | 2.78 | 2.69 | 2.72 | 2.41 |
| completion_per_aimed_throw | 41.55 | 40.15 | 40.15 | 41.40 | 40.15 | 40.26 | 40.01 | 40.07 | 40.81 |
| forced_throw_share | 16.91 | 18.99 | 18.99 | 17.65 | 18.99 | 18.51 | 19.48 | 19.07 | 17.91 |
| completion_by_pocket_status | 25.99 | 31.64 | 31.64 | 27.10 | 31.64 | 31.67 | 31.21 | 31.65 | 30.38 |
| qb_season_spread | 0.11 | 0.53 | 0.53 | 0.00 | 0.53 | 0.66 | 0.21 | 0.80 | 0.00 |
| defence_season_spread | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| unblocked_pressures_per_100 | 8.03 | 8.09 | 8.09 | 7.99 | 8.09 | 8.09 | 7.92 | 8.08 | 8.07 |
| unblocked_share_of_hit_or_sack | 17.27 | 10.46 | 10.46 | 12.96 | 10.46 | 11.22 | 9.41 | 10.24 | 11.41 |
| unblocked_men_per_100 | 19.15 | 19.07 | 19.07 | 19.19 | 19.07 | 18.99 | 19.02 | 18.99 | 18.90 |
| pressured_share_2s_no_free_runner | 99.86 | 99.94 | 99.94 | 99.94 | 99.94 | 99.91 | 99.94 | 99.93 | 99.90 |
| quick_share_no_free_runner | 99.96 | 99.96 | 99.96 | 99.96 | 99.96 | 99.95 | 99.98 | 99.97 | 99.97 |
| clean_outs_rate | 22.23 | 22.06 | 22.06 | 22.36 | 22.06 | 21.25 | 23.11 | 22.08 | 20.94 |
| out_of_pocket_rate | 10.64 | 10.67 | 10.67 | 10.00 | 10.67 | 10.55 | 10.42 | 10.71 | 9.84 |
| clean_drill_share | 3.00 | 2.99 | 2.99 | 2.85 | 2.99 | 2.83 | 3.08 | 3.00 | 2.59 |
| situation_end_of_half | 24.60 | 3.39 | 3.39 | 19.21 | 3.39 | 3.58 | 3.68 | 3.57 | 7.72 |
| situation_q1q3_last_two | 23.30 | 4.34 | 4.34 | 20.59 | 4.34 | 3.96 | 4.31 | 4.06 | 8.05 |
| sack_share_of_contacts_in_out | 42.12 | 63.66 | 63.66 | 49.62 | 63.66 | 64.83 | 59.51 | 63.75 | 60.95 |
| coverage_sack_rows | 44.39 | 30.10 | 30.10 | 51.75 | 30.10 | 29.04 | 31.64 | 29.98 | 35.56 |
| sacker_mix.split.interior | 16.70 | 20.57 | 20.57 | 13.90 | 20.57 | 21.03 | 19.39 | 20.45 | 18.66 |
| sacker_mix.split.edge | 39.55 | 35.67 | 35.67 | 29.10 | 35.67 | 36.88 | 34.40 | 35.79 | 35.90 |
| sacker_mix.split.offball | 14.30 | 12.28 | 12.28 | 15.09 | 12.28 | 12.34 | 11.84 | 12.39 | 12.60 |
| sacker_mix.split.db | 29.44 | 31.48 | 31.48 | 41.90 | 31.48 | 29.76 | 34.38 | 31.36 | 32.84 |
| sacker_mix.unsplit.interior | 16.70 | 20.57 | 20.57 | 13.90 | 20.57 | 21.03 | 19.39 | 20.45 | 18.66 |
| multi_channel_share | 34.18 | 41.88 | 41.88 | 34.36 | 41.88 | 41.72 | 42.16 | 41.98 | 41.65 |
| int_per_aimed_by_throw_class.PROGRESSION | 0.20 | 0.28 | 0.28 | 0.25 | 0.28 | 0.29 | 0.28 | 0.27 | 0.31 |
| int_per_aimed_by_throw_class.RANK_PUSHED | 10.65 | 10.05 | 10.05 | 10.55 | 10.05 | 10.58 | 10.12 | 10.03 | 10.16 |
| int_per_aimed_by_throw_class.CHECKDOWN | 0.22 | 0.31 | 0.31 | 0.29 | 0.31 | 0.32 | 0.24 | 0.32 | 0.24 |
| int_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| int_per_aimed_by_throw_class.DESPERATION | 4.45 | 4.38 | 4.38 | 4.55 | 4.38 | 4.76 | 4.73 | 4.59 | 4.12 |
| int_per_aimed_by_throw_class.ON_THE_RUN | 7.95 | 5.55 | 5.55 | 7.66 | 5.55 | 5.77 | 6.03 | 5.44 | 4.90 |
| completion_per_aimed_by_throw_class.PROGRESSION | 41.01 | 40.40 | 40.40 | 40.88 | 40.40 | 40.61 | 39.75 | 40.34 | 40.51 |
| completion_per_aimed_by_throw_class.RANK_PUSHED | 15.33 | 14.99 | 14.99 | 15.57 | 14.99 | 14.42 | 14.99 | 14.87 | 15.74 |
| completion_per_aimed_by_throw_class.CHECKDOWN | 40.50 | 38.83 | 38.83 | 40.33 | 38.83 | 39.39 | 39.96 | 39.08 | 39.59 |
| completion_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| completion_per_aimed_by_throw_class.DESPERATION | 25.52 | 23.01 | 23.01 | 24.64 | 23.01 | 22.72 | 23.09 | 22.97 | 25.02 |
| completion_per_aimed_by_throw_class.ON_THE_RUN | 26.99 | 23.99 | 23.99 | 25.60 | 23.99 | 23.86 | 24.88 | 24.26 | 25.79 |
| nobody_open_share | 40.08 | 29.46 | 29.46 | 34.61 | 29.46 | 29.71 | 29.24 | 29.28 | 31.22 |
| nobody_open_share.split.CHECKDOWN | 11.65 | 11.93 | 11.93 | 11.61 | 11.93 | 11.85 | 12.02 | 11.77 | 12.22 |
| nobody_open_share.split.DESPERATION | 5.38 | 6.38 | 6.38 | 5.52 | 6.38 | 6.44 | 6.54 | 6.45 | 6.39 |
| nobody_open_share.split.THROWAWAY | 21.12 | 4.27 | 4.27 | 14.78 | 4.27 | 4.07 | 4.68 | 4.20 | 6.99 |
| nobody_open_share.split.SACK | 1.93 | 6.89 | 6.89 | 2.70 | 6.89 | 7.34 | 5.99 | 6.86 | 5.62 |
| clean_checkdown_share | 16.15 | 15.65 | 15.65 | 15.71 | 15.65 | 15.53 | 15.59 | 15.65 | 15.34 |
| clean_later_read_share | 17.55 | 17.46 | 17.46 | 17.90 | 17.46 | 17.56 | 17.59 | 17.61 | 22.95 |

### gen, seed set 1

| measure | Q0 | Q1 | Q2 | Q3 | Q4 | P50 | P90 | D50 | D90 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 26.73 | 8.80 | 8.91 | 10.57 | 8.37 | 8.88 | 10.30 | 7.77 | 15.44 |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | 13.16 | 30.53 | 30.45 | 24.74 | 30.44 | 30.28 | 27.26 | 30.74 | 25.27 |
| sacks of sacks plus throwaways, pressured % (real 71) | 33.00 | 77.63 | 77.37 | 70.06 | 78.43 | 77.31 | 72.58 | 79.83 | 62.07 |
| pressured % of dropbacks (real about 31) | 23.20 | 27.23 | 27.25 | 23.90 | 27.37 | 27.06 | 27.16 | 27.45 | 26.64 |
| scrambled when pressured % (real 7.89) | 1.80 | 5.42 | 5.28 | 5.47 | 5.41 | 5.16 | 5.78 | 5.44 | 3.90 |
| link of the two habits (real -0.02) | 0.47 | 0.51 | 0.58 | 0.57 | 0.51 | 0.67 | 0.65 | 0.90 | 0.08 |
| sacks per 100 dropbacks | 3.05 | 8.31 | 8.30 | 5.91 | 8.33 | 8.19 | 7.40 | 8.44 | 6.73 |
| horizon sacks per 100 | 0.00 | 0.55 | 0.55 | 0.00 | 0.56 | 0.53 | 0.57 | 0.56 | 0.41 |
| throwaways per 100 | 11.78 | 2.73 | 2.77 | 7.54 | 2.59 | 2.69 | 3.16 | 2.41 | 4.97 |
| throwaways per 100 clean | 7.26 | 0.46 | 0.47 | 6.58 | 0.41 | 0.40 | 0.49 | 0.39 | 1.17 |
| completions % of attempts | 30.38 | 33.15 | 33.08 | 32.04 | 33.18 | 33.17 | 32.70 | 33.23 | 32.71 |
| interceptions % of attempts | 6.30 | 7.05 | 7.03 | 6.47 | 7.09 | 6.95 | 6.88 | 7.19 | 6.50 |
| QB spread, sacked (points) | 4.37 | 9.95 | 9.83 | 6.82 | 9.66 | 8.84 | 8.09 | 8.16 | 7.48 |
| QB spread, thrown away (points) | 5.91 | 3.28 | 3.51 | 4.43 | 3.29 | 3.30 | 4.16 | 3.54 | 8.61 |
| time to throw, s | 2.113 | 2.153 | 2.155 | 2.114 | 2.153 | 2.153 | 2.162 | 2.155 | 2.140 |
| threat_creation_rate | 66.11 | 66.12 | 66.24 | 66.10 | 66.09 | 66.17 | 66.45 | 66.40 | 64.86 |
| hit_or_sack_rate | 12.76 | 18.72 | 18.77 | 15.72 | 18.88 | 18.52 | 18.65 | 19.15 | 17.04 |
| sack_rate | 3.05 | 8.31 | 8.30 | 5.91 | 8.33 | 8.19 | 7.40 | 8.44 | 6.73 |
| time_to_throw | 2.113 | 2.153 | 2.155 | 2.114 | 2.153 | 2.153 | 2.162 | 2.155 | 2.140 |
| sack_share_of_hit_or_sack | 23.93 | 44.41 | 44.22 | 37.61 | 44.14 | 44.26 | 39.71 | 44.06 | 39.49 |
| qb_hit_on_scramble | 0.47 | 0.97 | 1.12 | 0.32 | 1.04 | 0.87 | 1.81 | 1.13 | 0.92 |
| release_distribution | 2.113 | 2.153 | 2.155 | 2.114 | 2.153 | 2.153 | 2.162 | 2.155 | 2.140 |
| pressured_share_by_release_bin | 89.68 | 93.89 | 94.01 | 94.17 | 93.91 | 94.09 | 93.70 | 94.24 | 91.20 |
| hit_rate_by_release_bin | 11.90 | 11.93 | 12.04 | 11.70 | 12.15 | 11.68 | 12.94 | 12.50 | 11.81 |
| hits_on_aimed_throws_per_dropback | 8.96 | 9.85 | 9.89 | 9.24 | 9.97 | 9.74 | 10.54 | 10.20 | 9.61 |
| first_pressure_seconds | 1.651 | 1.649 | 1.651 | 1.651 | 1.649 | 1.648 | 1.640 | 1.648 | 1.645 |
| first_forcing_seconds | 2.264 | 2.378 | 2.379 | 2.270 | 2.375 | 2.379 | 2.368 | 2.370 | 2.367 |
| first_arrival_seconds | 2.096 | 2.603 | 2.613 | 2.243 | 2.612 | 2.576 | 2.694 | 2.577 | 2.502 |
| first_pressure_origin | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| quick_pressure_share_by_origin | 99.59 | 99.52 | 99.50 | 99.59 | 99.58 | 99.50 | 99.77 | 99.57 | 99.65 |
| clean_with_live_won_rep_ticks | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| clean_with_live_won_rep_dropbacks | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| clean_with_live_won_rep_push_ticks | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| throwaway_rate_pressured | 13.14 | 2.53 | 2.58 | 9.72 | 2.33 | 2.55 | 2.86 | 2.12 | 4.53 |
| throwaway_rate_clean | 9.14 | 3.13 | 3.14 | 3.28 | 3.10 | 2.97 | 3.74 | 2.99 | 5.79 |
| scramble_rate | 1.46 | 4.91 | 4.89 | 4.39 | 4.92 | 4.63 | 5.01 | 4.89 | 3.53 |
| scramble_yards | 2.10 | 0.93 | 0.78 | 1.17 | 0.96 | 1.41 | 1.01 | 0.81 | 1.75 |
| by_down_fixed_calls | 3.02 | 9.26 | 9.03 | 5.39 | 9.50 | 8.65 | 8.08 | 9.60 | 7.42 |
| int_per_aimed_throw | 7.18 | 7.27 | 7.25 | 7.04 | 7.30 | 7.16 | 7.13 | 7.39 | 6.87 |
| completion_per_aimed_throw | 39.01 | 38.60 | 38.47 | 39.08 | 38.56 | 38.61 | 38.25 | 38.60 | 38.88 |
| forced_throw_share | 19.82 | 20.65 | 20.71 | 19.99 | 20.86 | 20.42 | 21.58 | 21.16 | 20.09 |
| completion_by_pocket_status | 27.96 | 31.09 | 30.84 | 29.07 | 31.12 | 30.80 | 30.76 | 31.17 | 30.68 |
| qb_season_spread | 0.95 | 4.22 | 4.11 | 1.88 | 4.17 | 3.93 | 3.40 | 3.77 | 2.92 |
| defence_season_spread | 0.27 | 1.30 | 1.21 | 0.42 | 1.26 | 0.99 | 0.98 | 1.05 | 0.49 |
| unblocked_pressures_per_100 | 8.43 | 8.40 | 8.52 | 8.50 | 8.44 | 8.40 | 8.59 | 8.69 | 8.62 |
| unblocked_share_of_hit_or_sack | 16.30 | 11.94 | 11.96 | 13.98 | 11.79 | 12.59 | 10.30 | 12.62 | 13.35 |
| unblocked_men_per_100 | 17.90 | 17.84 | 17.93 | 18.12 | 17.91 | 17.72 | 18.01 | 18.18 | 18.25 |
| pressured_share_2s_no_free_runner | 99.09 | 99.07 | 99.10 | 99.13 | 99.11 | 99.07 | 99.47 | 99.12 | 98.69 |
| quick_share_no_free_runner | 99.50 | 99.44 | 99.41 | 99.52 | 99.50 | 99.40 | 99.73 | 99.48 | 99.58 |
| clean_outs_rate | 15.99 | 16.04 | 16.11 | 16.37 | 16.18 | 15.38 | 17.57 | 16.05 | 15.99 |
| out_of_pocket_rate | 22.26 | 23.26 | 23.36 | 23.50 | 23.71 | 24.33 | 22.94 | 23.48 | 23.16 |
| clean_drill_share | 4.16 | 4.36 | 4.39 | 4.50 | 4.48 | 4.35 | 4.72 | 4.40 | 4.32 |
| situation_end_of_half | 12.03 | 2.12 | 2.18 | 9.26 | 1.98 | 2.52 | 3.01 | 1.48 | 4.82 |
| situation_q1q3_last_two | 11.02 | 2.53 | 2.60 | 9.46 | 2.41 | 2.58 | 3.26 | 2.05 | 4.04 |
| sack_share_of_contacts_in_out | 42.24 | 60.43 | 59.50 | 49.40 | 60.15 | 60.30 | 54.53 | 60.16 | 56.77 |
| coverage_sack_rows | 46.13 | 34.24 | 33.95 | 48.42 | 33.83 | 33.62 | 35.19 | 33.45 | 33.71 |
| sacker_mix.split.interior | 15.22 | 21.80 | 21.86 | 15.69 | 22.05 | 22.33 | 20.95 | 23.18 | 21.42 |
| sacker_mix.split.edge | 45.66 | 39.67 | 39.66 | 38.26 | 39.57 | 39.67 | 39.00 | 38.90 | 42.38 |
| sacker_mix.split.offball | 20.86 | 16.17 | 16.11 | 19.67 | 15.82 | 17.14 | 15.51 | 15.67 | 16.22 |
| sacker_mix.split.db | 18.26 | 22.36 | 22.37 | 26.37 | 22.57 | 20.86 | 24.54 | 22.24 | 19.99 |
| sacker_mix.unsplit.interior | 15.22 | 21.80 | 21.86 | 15.69 | 22.05 | 22.33 | 21.00 | 23.18 | 21.42 |
| multi_channel_share | 53.29 | 55.84 | 55.97 | 53.52 | 55.49 | 55.50 | 56.18 | 55.25 | 54.43 |
| int_per_aimed_by_throw_class.PROGRESSION | 2.31 | 2.16 | 2.17 | 2.27 | 2.17 | 2.18 | 2.27 | 2.20 | 2.30 |
| int_per_aimed_by_throw_class.RANK_PUSHED | 19.83 | 19.34 | 19.14 | 18.84 | 19.30 | 19.57 | 18.77 | 19.40 | 18.74 |
| int_per_aimed_by_throw_class.CHECKDOWN | 2.99 | 2.96 | 3.21 | 2.99 | 2.89 | 2.84 | 3.00 | 3.38 | 3.07 |
| int_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| int_per_aimed_by_throw_class.DESPERATION | 15.36 | 16.36 | 16.25 | 16.04 | 16.64 | 15.28 | 15.70 | 14.73 | 14.66 |
| int_per_aimed_by_throw_class.ON_THE_RUN | 12.41 | 13.37 | 13.24 | 12.02 | 13.36 | 11.81 | 11.63 | 12.27 | 13.34 |
| completion_per_aimed_by_throw_class.PROGRESSION | 42.68 | 42.52 | 42.21 | 42.93 | 42.48 | 42.46 | 42.35 | 42.84 | 42.53 |
| completion_per_aimed_by_throw_class.RANK_PUSHED | 17.31 | 17.37 | 17.60 | 18.16 | 17.80 | 17.67 | 16.55 | 18.59 | 16.34 |
| completion_per_aimed_by_throw_class.CHECKDOWN | 37.08 | 36.59 | 36.90 | 36.47 | 36.36 | 36.83 | 36.22 | 36.08 | 37.23 |
| completion_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| completion_per_aimed_by_throw_class.DESPERATION | 18.86 | 18.77 | 18.77 | 19.36 | 18.18 | 18.72 | 18.53 | 18.54 | 20.46 |
| completion_per_aimed_by_throw_class.ON_THE_RUN | 29.74 | 27.23 | 28.28 | 29.57 | 28.13 | 27.80 | 28.59 | 28.04 | 27.78 |
| nobody_open_share | 33.11 | 28.07 | 27.99 | 29.85 | 27.97 | 28.12 | 27.62 | 27.64 | 29.79 |
| nobody_open_share.split.CHECKDOWN | 9.86 | 10.15 | 10.12 | 10.04 | 10.13 | 10.16 | 10.16 | 9.73 | 10.18 |
| nobody_open_share.split.DESPERATION | 9.42 | 10.21 | 10.17 | 9.36 | 10.24 | 10.19 | 10.25 | 10.35 | 10.28 |
| nobody_open_share.split.THROWAWAY | 11.78 | 2.73 | 2.77 | 7.54 | 2.59 | 2.69 | 3.16 | 2.41 | 4.97 |
| nobody_open_share.split.SACK | 2.05 | 4.98 | 4.94 | 2.91 | 5.01 | 5.07 | 4.06 | 5.15 | 4.36 |
| clean_checkdown_share | 7.81 | 8.29 | 8.23 | 7.91 | 8.24 | 8.40 | 8.48 | 7.81 | 7.49 |
| clean_later_read_share | 21.68 | 21.56 | 21.57 | 22.16 | 21.53 | 21.38 | 22.25 | 20.92 | 27.21 |

### flat, seed set 2

| measure | Q0 | Q1 | Q2 | Q3 | Q4 | P50 | P90 | D50 | D90 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 37.60 | 12.48 | 12.48 | 16.15 | 12.48 | 12.13 | 13.39 | 12.44 | 17.57 |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | 15.47 | 39.11 | 39.11 | 30.90 | 39.11 | 39.83 | 36.84 | 39.02 | 35.32 |
| sacks of sacks plus throwaways, pressured % (real 71) | 29.15 | 75.81 | 75.81 | 65.67 | 75.81 | 76.66 | 73.35 | 75.83 | 66.78 |
| pressured % of dropbacks (real about 31) | 22.45 | 31.44 | 31.44 | 23.39 | 31.44 | 31.54 | 31.31 | 31.44 | 30.28 |
| scrambled when pressured % (real 7.89) | 3.72 | 8.51 | 8.51 | 9.71 | 8.51 | 8.24 | 9.13 | 8.47 | 8.40 |
| link of the two habits (real -0.02) | -0.72 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | 0.44 |
| sacks per 100 dropbacks | 3.47 | 12.30 | 12.30 | 7.23 | 12.30 | 12.56 | 11.54 | 12.27 | 10.70 |
| horizon sacks per 100 | 0.00 | 1.00 | 1.00 | 0.00 | 1.00 | 1.05 | 1.03 | 1.00 | 0.83 |
| throwaways per 100 | 20.90 | 4.52 | 4.52 | 14.90 | 4.52 | 4.34 | 4.76 | 4.49 | 7.21 |
| throwaways per 100 clean | 16.07 | 0.87 | 0.87 | 14.52 | 0.87 | 0.75 | 0.82 | 0.85 | 2.71 |
| completions % of attempts | 27.06 | 31.69 | 31.69 | 28.84 | 31.69 | 31.70 | 31.35 | 31.36 | 31.38 |
| interceptions % of attempts | 1.86 | 2.56 | 2.56 | 2.08 | 2.56 | 2.58 | 2.61 | 2.63 | 2.31 |
| QB spread, sacked (points) | 0.43 | 0.00 | 0.00 | 0.00 | 0.00 | 0.62 | 0.00 | 0.00 | 0.16 |
| QB spread, thrown away (points) | 0.40 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.96 |
| time to throw, s | 2.051 | 2.161 | 2.161 | 2.043 | 2.161 | 2.159 | 2.169 | 2.162 | 2.130 |
| threat_creation_rate | 66.21 | 66.55 | 66.55 | 66.34 | 66.55 | 66.71 | 66.51 | 66.57 | 65.14 |
| hit_or_sack_rate | 10.58 | 21.11 | 21.11 | 14.37 | 21.11 | 21.24 | 20.72 | 21.14 | 18.80 |
| sack_rate | 3.47 | 12.30 | 12.30 | 7.23 | 12.30 | 12.56 | 11.54 | 12.27 | 10.70 |
| time_to_throw | 2.051 | 2.161 | 2.161 | 2.043 | 2.161 | 2.159 | 2.169 | 2.162 | 2.130 |
| sack_share_of_hit_or_sack | 32.83 | 58.25 | 58.25 | 50.28 | 58.25 | 59.16 | 55.67 | 58.03 | 56.89 |
| qb_hit_on_scramble | 0.08 | 1.30 | 1.30 | 0.55 | 1.30 | 1.03 | 1.92 | 1.39 | 0.89 |
| release_distribution | 2.051 | 2.161 | 2.161 | 2.043 | 2.161 | 2.159 | 2.169 | 2.162 | 2.130 |
| pressured_share_by_release_bin | 89.65 | 94.73 | 94.73 | 95.67 | 94.73 | 94.81 | 94.63 | 94.80 | 94.81 |
| hit_rate_by_release_bin | 9.55 | 9.67 | 9.67 | 9.73 | 9.67 | 9.24 | 9.96 | 9.50 | 9.79 |
| hits_on_aimed_throws_per_dropback | 6.00 | 7.77 | 7.77 | 6.40 | 7.77 | 7.64 | 7.94 | 7.78 | 7.22 |
| first_pressure_seconds | 1.609 | 1.613 | 1.613 | 1.609 | 1.613 | 1.614 | 1.610 | 1.613 | 1.604 |
| first_forcing_seconds | 2.088 | 2.338 | 2.338 | 2.094 | 2.338 | 2.345 | 2.335 | 2.339 | 2.329 |
| first_arrival_seconds | 2.057 | 2.761 | 2.761 | 2.185 | 2.761 | 2.731 | 2.838 | 2.764 | 2.611 |
| first_pressure_origin | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| quick_pressure_share_by_origin | 99.97 | 99.94 | 99.94 | 99.96 | 99.94 | 99.94 | 99.99 | 99.95 | 99.97 |
| clean_with_live_won_rep_ticks | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| clean_with_live_won_rep_dropbacks | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| clean_with_live_won_rep_push_ticks | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| throwaway_rate_pressured | 24.37 | 4.19 | 4.19 | 19.99 | 4.19 | 4.03 | 4.54 | 4.21 | 8.52 |
| throwaway_rate_clean | 14.10 | 5.18 | 5.18 | 4.87 | 5.18 | 4.96 | 5.18 | 5.07 | 4.75 |
| scramble_rate | 2.37 | 8.31 | 8.31 | 7.02 | 8.31 | 8.06 | 8.71 | 8.33 | 7.80 |
| scramble_yards | 3.62 | 2.57 | 2.57 | 3.08 | 2.57 | 2.51 | 2.64 | 2.52 | 3.01 |
| by_down_fixed_calls | 3.12 | 12.89 | 12.89 | 5.59 | 12.89 | 13.44 | 11.86 | 13.28 | 10.69 |
| int_per_aimed_throw | 2.38 | 2.70 | 2.70 | 2.49 | 2.70 | 2.72 | 2.77 | 2.78 | 2.52 |
| completion_per_aimed_throw | 41.39 | 40.26 | 40.26 | 41.29 | 40.26 | 40.23 | 40.06 | 39.99 | 40.57 |
| forced_throw_share | 17.05 | 19.06 | 19.06 | 17.52 | 19.06 | 18.95 | 19.44 | 19.01 | 17.97 |
| completion_by_pocket_status | 25.66 | 31.71 | 31.71 | 26.70 | 31.71 | 31.68 | 31.36 | 31.45 | 30.08 |
| qb_season_spread | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.11 | 0.00 | 0.00 | 0.00 |
| defence_season_spread | 0.00 | 0.36 | 0.36 | 0.36 | 0.36 | 0.00 | 0.00 | 0.00 | 0.00 |
| unblocked_pressures_per_100 | 8.08 | 8.09 | 8.09 | 8.04 | 8.09 | 8.20 | 8.02 | 8.09 | 8.13 |
| unblocked_share_of_hit_or_sack | 18.19 | 10.38 | 10.38 | 13.52 | 10.38 | 11.33 | 9.38 | 10.21 | 11.59 |
| unblocked_men_per_100 | 19.16 | 19.14 | 19.14 | 19.05 | 19.14 | 19.12 | 19.13 | 19.12 | 19.13 |
| pressured_share_2s_no_free_runner | 99.80 | 99.88 | 99.88 | 99.93 | 99.88 | 99.86 | 99.94 | 99.88 | 99.90 |
| quick_share_no_free_runner | 99.96 | 99.94 | 99.94 | 99.96 | 99.94 | 99.94 | 99.99 | 99.94 | 99.97 |
| clean_outs_rate | 21.34 | 21.70 | 21.70 | 21.18 | 21.70 | 20.77 | 22.55 | 21.62 | 20.94 |
| out_of_pocket_rate | 10.30 | 9.88 | 9.88 | 10.00 | 9.88 | 9.91 | 10.13 | 10.34 | 10.15 |
| clean_drill_share | 2.76 | 2.71 | 2.71 | 2.67 | 2.71 | 2.59 | 2.90 | 2.82 | 2.67 |
| situation_end_of_half | 23.94 | 3.86 | 3.86 | 20.35 | 3.86 | 4.08 | 4.46 | 3.85 | 9.18 |
| situation_q1q3_last_two | 23.80 | 4.40 | 4.40 | 19.03 | 4.40 | 4.13 | 4.63 | 4.40 | 8.36 |
| sack_share_of_contacts_in_out | 41.65 | 63.79 | 63.79 | 49.33 | 63.79 | 65.05 | 59.18 | 63.07 | 60.82 |
| coverage_sack_rows | 44.16 | 28.54 | 28.54 | 48.92 | 28.54 | 27.59 | 30.43 | 28.46 | 34.40 |
| sacker_mix.split.interior | 15.67 | 21.53 | 21.53 | 14.68 | 21.53 | 22.10 | 20.23 | 21.69 | 18.73 |
| sacker_mix.split.edge | 40.42 | 35.80 | 35.80 | 31.65 | 35.80 | 36.60 | 34.83 | 35.50 | 36.34 |
| sacker_mix.split.offball | 15.08 | 11.45 | 11.45 | 14.19 | 11.45 | 11.83 | 10.92 | 11.57 | 11.81 |
| sacker_mix.split.db | 28.82 | 31.22 | 31.22 | 39.47 | 31.22 | 29.47 | 34.02 | 31.24 | 33.12 |
| sacker_mix.unsplit.interior | 15.67 | 21.53 | 21.53 | 14.68 | 21.53 | 22.10 | 20.23 | 21.69 | 18.73 |
| multi_channel_share | 32.81 | 41.29 | 41.29 | 33.19 | 41.29 | 41.61 | 41.73 | 41.19 | 40.57 |
| int_per_aimed_by_throw_class.PROGRESSION | 0.24 | 0.23 | 0.23 | 0.29 | 0.23 | 0.23 | 0.25 | 0.22 | 0.19 |
| int_per_aimed_by_throw_class.RANK_PUSHED | 9.78 | 10.33 | 10.33 | 10.14 | 10.33 | 10.61 | 10.42 | 10.46 | 10.38 |
| int_per_aimed_by_throw_class.CHECKDOWN | 0.27 | 0.21 | 0.21 | 0.29 | 0.21 | 0.24 | 0.26 | 0.19 | 0.24 |
| int_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| int_per_aimed_by_throw_class.DESPERATION | 4.07 | 4.88 | 4.88 | 4.09 | 4.88 | 4.82 | 5.24 | 4.90 | 5.10 |
| int_per_aimed_by_throw_class.ON_THE_RUN | 6.64 | 6.49 | 6.49 | 6.55 | 6.49 | 5.78 | 5.75 | 6.48 | 5.87 |
| completion_per_aimed_by_throw_class.PROGRESSION | 40.42 | 39.93 | 39.93 | 40.41 | 39.93 | 39.95 | 39.75 | 39.68 | 39.96 |
| completion_per_aimed_by_throw_class.RANK_PUSHED | 15.40 | 14.89 | 14.89 | 15.43 | 14.89 | 14.79 | 14.33 | 14.60 | 15.71 |
| completion_per_aimed_by_throw_class.CHECKDOWN | 40.01 | 39.71 | 39.71 | 40.13 | 39.71 | 39.57 | 39.53 | 39.40 | 40.37 |
| completion_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| completion_per_aimed_by_throw_class.DESPERATION | 27.57 | 25.11 | 25.11 | 27.08 | 25.11 | 24.86 | 25.22 | 25.17 | 25.49 |
| completion_per_aimed_by_throw_class.ON_THE_RUN | 26.66 | 24.01 | 24.01 | 25.82 | 24.01 | 23.12 | 24.17 | 24.29 | 25.18 |
| nobody_open_share | 40.15 | 30.14 | 30.14 | 35.05 | 30.14 | 30.42 | 29.27 | 29.80 | 31.41 |
| nobody_open_share.split.CHECKDOWN | 11.77 | 12.10 | 12.10 | 11.88 | 12.10 | 12.02 | 11.98 | 11.99 | 12.10 |
| nobody_open_share.split.DESPERATION | 5.48 | 6.47 | 6.47 | 5.47 | 6.47 | 6.55 | 6.44 | 6.33 | 6.32 |
| nobody_open_share.split.THROWAWAY | 20.90 | 4.52 | 4.52 | 14.90 | 4.52 | 4.34 | 4.76 | 4.49 | 7.21 |
| nobody_open_share.split.SACK | 2.00 | 7.04 | 7.04 | 2.80 | 7.04 | 7.51 | 6.10 | 6.98 | 5.78 |
| clean_checkdown_share | 16.35 | 16.29 | 16.29 | 16.43 | 16.29 | 16.16 | 16.03 | 16.17 | 15.41 |
| clean_later_read_share | 17.29 | 17.56 | 17.56 | 17.62 | 17.56 | 17.36 | 17.71 | 17.35 | 22.77 |

### gen, seed set 2

| measure | Q0 | Q1 | Q2 | Q3 | Q4 | P50 | P90 | D50 | D90 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 25.03 | 7.94 | 8.20 | 9.34 | 8.04 | 8.12 | 9.05 | 6.34 | 15.28 |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | 13.66 | 29.64 | 28.89 | 24.04 | 29.76 | 29.39 | 26.69 | 30.08 | 24.67 |
| sacks of sacks plus throwaways, pressured % (real 71) | 35.31 | 78.88 | 77.89 | 72.03 | 78.74 | 78.36 | 74.68 | 82.60 | 61.75 |
| pressured % of dropbacks (real about 31) | 23.63 | 26.61 | 26.45 | 23.80 | 26.67 | 26.80 | 26.66 | 26.73 | 26.04 |
| scrambled when pressured % (real 7.89) | 1.65 | 5.07 | 5.04 | 5.28 | 4.86 | 5.02 | 5.18 | 5.50 | 3.05 |
| link of the two habits (real -0.02) | 0.36 | 0.61 | 0.58 | 0.71 | 0.46 | 0.66 | 0.71 | 0.97 | 0.35 |
| sacks per 100 dropbacks | 3.23 | 7.89 | 7.64 | 5.72 | 7.94 | 7.88 | 7.12 | 8.04 | 6.43 |
| horizon sacks per 100 | 0.00 | 0.53 | 0.53 | 0.00 | 0.55 | 0.51 | 0.57 | 0.53 | 0.46 |
| throwaways per 100 | 10.34 | 2.31 | 2.38 | 6.16 | 2.36 | 2.40 | 2.67 | 1.85 | 4.72 |
| throwaways per 100 clean | 5.80 | 0.27 | 0.28 | 5.17 | 0.29 | 0.30 | 0.35 | 0.21 | 1.00 |
| completions % of attempts | 31.18 | 33.48 | 33.61 | 32.74 | 33.58 | 33.54 | 33.39 | 33.22 | 33.29 |
| interceptions % of attempts | 6.56 | 7.36 | 7.40 | 6.80 | 7.35 | 7.38 | 7.20 | 7.52 | 7.06 |
| QB spread, sacked (points) | 4.29 | 9.29 | 8.85 | 6.88 | 9.31 | 8.81 | 8.01 | 9.66 | 7.50 |
| QB spread, thrown away (points) | 6.45 | 2.97 | 3.20 | 3.41 | 3.91 | 2.78 | 3.63 | 2.37 | 8.47 |
| time to throw, s | 2.126 | 2.166 | 2.167 | 2.131 | 2.165 | 2.165 | 2.168 | 2.165 | 2.143 |
| threat_creation_rate | 66.36 | 67.09 | 67.11 | 66.40 | 67.05 | 67.04 | 67.17 | 67.02 | 65.27 |
| hit_or_sack_rate | 12.75 | 18.13 | 17.95 | 15.47 | 18.18 | 18.03 | 18.18 | 18.46 | 16.40 |
| sack_rate | 3.23 | 7.89 | 7.64 | 5.72 | 7.94 | 7.88 | 7.12 | 8.04 | 6.43 |
| time_to_throw | 2.126 | 2.166 | 2.167 | 2.131 | 2.165 | 2.165 | 2.168 | 2.165 | 2.143 |
| sack_share_of_hit_or_sack | 25.32 | 43.51 | 42.57 | 36.98 | 43.64 | 43.68 | 39.15 | 43.56 | 39.18 |
| qb_hit_on_scramble | 0.79 | 1.92 | 2.13 | 1.09 | 1.88 | 2.01 | 1.63 | 1.89 | 1.18 |
| release_distribution | 2.126 | 2.166 | 2.167 | 2.131 | 2.165 | 2.165 | 2.168 | 2.165 | 2.143 |
| pressured_share_by_release_bin | 89.30 | 93.62 | 93.62 | 93.71 | 93.45 | 93.43 | 93.54 | 94.38 | 91.16 |
| hit_rate_by_release_bin | 10.65 | 10.63 | 10.65 | 10.97 | 10.65 | 10.51 | 11.37 | 10.82 | 10.45 |
| hits_on_aimed_throws_per_dropback | 8.82 | 9.69 | 9.71 | 9.26 | 9.71 | 9.65 | 10.35 | 9.92 | 9.41 |
| first_pressure_seconds | 1.657 | 1.661 | 1.661 | 1.657 | 1.662 | 1.660 | 1.652 | 1.660 | 1.651 |
| first_forcing_seconds | 2.279 | 2.369 | 2.370 | 2.282 | 2.367 | 2.373 | 2.358 | 2.371 | 2.362 |
| first_arrival_seconds | 2.091 | 2.554 | 2.564 | 2.234 | 2.556 | 2.537 | 2.655 | 2.565 | 2.462 |
| first_pressure_origin | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| quick_pressure_share_by_origin | 99.75 | 99.73 | 99.73 | 99.77 | 99.73 | 99.76 | 99.88 | 99.73 | 99.76 |
| clean_with_live_won_rep_ticks | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| clean_with_live_won_rep_dropbacks | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| clean_with_live_won_rep_push_ticks | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | n/a | n/a | 0.00 | 0.00 |
| throwaway_rate_pressured | 11.01 | 1.94 | 2.02 | 7.75 | 1.87 | 1.96 | 2.31 | 1.60 | 4.10 |
| throwaway_rate_clean | 9.02 | 3.07 | 3.09 | 3.02 | 3.34 | 3.28 | 3.42 | 2.35 | 5.89 |
| scramble_rate | 1.31 | 4.21 | 4.14 | 3.93 | 4.10 | 4.19 | 4.25 | 4.46 | 2.74 |
| scramble_yards | 1.78 | 2.08 | 1.88 | 1.91 | 2.00 | 1.95 | 2.14 | 1.99 | 1.17 |
| by_down_fixed_calls | 3.64 | 8.74 | 8.40 | 5.61 | 8.69 | 8.14 | 8.04 | 8.91 | 8.13 |
| int_per_aimed_throw | 7.35 | 7.55 | 7.60 | 7.29 | 7.55 | 7.59 | 7.42 | 7.68 | 7.44 |
| completion_per_aimed_throw | 39.50 | 38.88 | 38.96 | 39.74 | 39.01 | 38.89 | 39.06 | 38.61 | 39.46 |
| forced_throw_share | 20.63 | 21.70 | 21.74 | 21.03 | 21.74 | 21.47 | 22.48 | 21.80 | 20.67 |
| completion_by_pocket_status | 29.46 | 31.72 | 31.82 | 30.63 | 31.92 | 31.70 | 31.68 | 31.75 | 31.53 |
| qb_season_spread | 0.93 | 4.11 | 3.99 | 1.84 | 4.19 | 4.12 | 3.63 | 4.33 | 3.18 |
| defence_season_spread | 0.00 | 0.78 | 0.91 | 0.36 | 0.57 | 0.69 | 0.95 | 0.62 | 0.81 |
| unblocked_pressures_per_100 | 9.37 | 9.29 | 9.35 | 9.33 | 9.29 | 9.40 | 9.50 | 9.30 | 9.45 |
| unblocked_share_of_hit_or_sack | 17.70 | 13.72 | 13.66 | 16.05 | 13.68 | 14.77 | 12.41 | 13.62 | 15.70 |
| unblocked_men_per_100 | 19.30 | 18.96 | 18.93 | 19.06 | 18.95 | 19.31 | 18.95 | 18.90 | 19.25 |
| pressured_share_2s_no_free_runner | 99.44 | 99.45 | 99.44 | 99.39 | 99.45 | 99.32 | 99.74 | 99.45 | 99.22 |
| quick_share_no_free_runner | 99.70 | 99.67 | 99.67 | 99.73 | 99.68 | 99.71 | 99.85 | 99.68 | 99.73 |
| clean_outs_rate | 16.77 | 16.48 | 16.28 | 16.44 | 16.38 | 16.32 | 17.55 | 16.22 | 15.90 |
| out_of_pocket_rate | 28.37 | 29.07 | 29.20 | 27.98 | 28.96 | 28.04 | 28.84 | 28.51 | 27.39 |
| clean_drill_share | 5.54 | 5.55 | 5.50 | 5.34 | 5.50 | 5.33 | 5.87 | 5.36 | 5.05 |
| situation_end_of_half | 9.52 | 2.10 | 2.38 | 7.58 | 1.98 | 2.33 | 2.17 | 1.46 | 4.33 |
| situation_q1q3_last_two | 10.38 | 2.01 | 2.02 | 7.75 | 1.90 | 1.94 | 2.36 | 1.71 | 4.27 |
| sack_share_of_contacts_in_out | 45.11 | 59.41 | 57.73 | 49.10 | 60.05 | 58.15 | 55.23 | 59.43 | 57.63 |
| coverage_sack_rows | 42.61 | 32.56 | 32.71 | 46.59 | 31.76 | 32.70 | 33.49 | 33.42 | 33.37 |
| sacker_mix.split.interior | 13.66 | 21.62 | 21.52 | 14.35 | 21.77 | 21.97 | 22.18 | 20.77 | 21.83 |
| sacker_mix.split.edge | 50.22 | 42.44 | 42.21 | 41.72 | 42.65 | 41.09 | 40.28 | 42.38 | 44.21 |
| sacker_mix.split.offball | 18.28 | 14.71 | 14.69 | 19.09 | 14.75 | 15.38 | 14.40 | 15.24 | 15.14 |
| sacker_mix.split.db | 17.85 | 21.22 | 21.57 | 24.84 | 20.83 | 21.57 | 23.15 | 21.61 | 18.82 |
| sacker_mix.unsplit.interior | 13.66 | 21.62 | 21.52 | 14.35 | 21.77 | 21.97 | 22.15 | 20.77 | 21.83 |
| multi_channel_share | 53.49 | 55.35 | 55.35 | 53.79 | 55.11 | 54.66 | 55.26 | 55.58 | 54.99 |
| int_per_aimed_by_throw_class.PROGRESSION | 2.45 | 2.41 | 2.41 | 2.35 | 2.36 | 2.43 | 2.34 | 2.28 | 2.41 |
| int_per_aimed_by_throw_class.RANK_PUSHED | 19.46 | 19.92 | 20.22 | 18.98 | 19.81 | 19.94 | 19.09 | 19.26 | 20.01 |
| int_per_aimed_by_throw_class.CHECKDOWN | 3.41 | 3.53 | 3.46 | 3.31 | 3.64 | 3.89 | 3.63 | 3.72 | 3.94 |
| int_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| int_per_aimed_by_throw_class.DESPERATION | 15.87 | 15.23 | 15.12 | 15.61 | 15.26 | 15.56 | 15.80 | 15.55 | 15.01 |
| int_per_aimed_by_throw_class.ON_THE_RUN | 13.51 | 14.19 | 14.43 | 14.24 | 14.14 | 12.25 | 13.22 | 14.46 | 15.22 |
| completion_per_aimed_by_throw_class.PROGRESSION | 43.40 | 42.86 | 43.04 | 43.95 | 43.14 | 43.03 | 43.35 | 42.91 | 43.41 |
| completion_per_aimed_by_throw_class.RANK_PUSHED | 16.85 | 16.80 | 16.81 | 16.85 | 16.55 | 17.27 | 16.23 | 16.90 | 17.28 |
| completion_per_aimed_by_throw_class.CHECKDOWN | 36.22 | 37.19 | 37.69 | 36.85 | 37.46 | 36.98 | 37.59 | 37.09 | 37.26 |
| completion_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| completion_per_aimed_by_throw_class.DESPERATION | 19.57 | 19.76 | 19.65 | 19.65 | 19.93 | 18.92 | 18.30 | 18.69 | 20.04 |
| completion_per_aimed_by_throw_class.ON_THE_RUN | 28.98 | 26.59 | 26.97 | 26.41 | 26.84 | 27.95 | 27.09 | 27.07 | 27.45 |
| nobody_open_share | 31.32 | 27.22 | 27.06 | 28.52 | 27.44 | 27.22 | 26.99 | 26.60 | 29.24 |
| nobody_open_share.split.CHECKDOWN | 9.11 | 9.58 | 9.54 | 9.40 | 9.57 | 9.44 | 9.65 | 9.36 | 9.49 |
| nobody_open_share.split.DESPERATION | 9.52 | 10.20 | 10.22 | 9.83 | 10.29 | 10.26 | 10.31 | 10.26 | 10.50 |
| nobody_open_share.split.THROWAWAY | 10.34 | 2.31 | 2.38 | 6.16 | 2.36 | 2.40 | 2.67 | 1.85 | 4.72 |
| nobody_open_share.split.SACK | 2.34 | 5.12 | 4.92 | 3.13 | 5.23 | 5.13 | 4.35 | 5.14 | 4.53 |
| clean_checkdown_share | 6.39 | 6.25 | 6.12 | 6.53 | 6.26 | 6.02 | 6.37 | 6.12 | 6.20 |
| clean_later_read_share | 21.94 | 22.58 | 22.52 | 22.29 | 22.67 | 22.25 | 22.16 | 21.89 | 27.51 |

## Differences (standard errors in brackets; independent arms)

### Q2 against Q1

| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |
|---|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 0.00 (0.37) | 0.00 (0.38) | 0.11 (0.47) | 0.26 (0.45) |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | 0.00 (0.56) | 0.00 (0.56) | -0.07 (0.75) | -0.75 (0.76) |
| sacks of sacks plus throwaways, pressured % (real 71) | 0.00 (0.68) | 0.00 (0.69) | -0.25 (1.09) | -0.99 (1.12) |
| pressured % of dropbacks (real about 31) | 0.00 (0.30) | 0.00 (0.30) | 0.02 (0.38) | -0.16 (0.38) |
| scrambled when pressured % (real 7.89) | 0.00 (0.32) | 0.00 (0.32) | -0.15 (0.37) | -0.03 (0.36) |
| link of the two habits (real -0.02) | 0.00 | n/a | 0.06 | -0.03 |
| sacks per 100 dropbacks | 0.00 (0.21) | 0.00 (0.21) | -0.01 (0.24) | -0.24 (0.23) |
| horizon sacks per 100 | 0.00 (0.06) | 0.00 (0.06) | -0.01 (0.06) | -0.00 (0.06) |
| throwaways per 100 | 0.00 (0.13) | 0.00 (0.13) | 0.04 (0.14) | 0.06 (0.13) |
| throwaways per 100 clean | 0.00 (0.07) | 0.00 (0.07) | 0.01 (0.07) | 0.01 (0.05) |
| completions % of attempts | 0.00 (0.33) | 0.00 (0.33) | -0.08 (0.42) | 0.13 (0.42) |
| interceptions % of attempts | 0.00 (0.11) | 0.00 (0.11) | -0.02 (0.23) | 0.04 (0.24) |
| QB spread, sacked (points) | 0.00 | 0.00 | -0.13 | -0.44 |
| QB spread, thrown away (points) | 0.00 | 0.00 | 0.23 | 0.24 |

### Q3 against Q1

| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |
|---|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 4.05 (0.42) | 3.68 (0.43) | 1.78 (0.50) | 1.40 (0.48) |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | -8.09 (0.58) | -8.22 (0.58) | -5.78 (0.75) | -5.60 (0.75) |
| sacks of sacks plus throwaways, pressured % (real 71) | -10.63 (0.79) | -10.15 (0.80) | -7.57 (1.21) | -6.85 (1.23) |
| pressured % of dropbacks (real about 31) | -7.94 (0.28) | -8.06 (0.28) | -3.34 (0.37) | -2.81 (0.37) |
| scrambled when pressured % (real 7.89) | 1.49 (0.36) | 1.19 (0.35) | 0.05 (0.38) | 0.21 (0.38) |
| link of the two habits (real -0.02) | n/a | n/a | 0.06 | 0.10 |
| sacks per 100 dropbacks | -5.02 (0.19) | -5.07 (0.19) | -2.40 (0.22) | -2.17 (0.21) |
| horizon sacks per 100 | -0.98 (0.05) | -1.00 (0.05) | -0.55 (0.04) | -0.53 (0.04) |
| throwaways per 100 | 10.51 (0.18) | 10.38 (0.18) | 4.81 (0.19) | 3.85 (0.17) |
| throwaways per 100 clean | 13.64 (0.19) | 13.65 (0.18) | 6.13 (0.18) | 4.90 (0.16) |
| completions % of attempts | -2.72 (0.31) | -2.86 (0.31) | -1.11 (0.42) | -0.74 (0.42) |
| interceptions % of attempts | -0.33 (0.10) | -0.48 (0.10) | -0.58 (0.22) | -0.56 (0.23) |
| QB spread, sacked (points) | 1.16 | 0.00 | -3.13 | -2.41 |
| QB spread, thrown away (points) | -1.07 | 0.00 | 1.16 | 0.44 |

### Q4 against Q1

| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |
|---|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 0.00 (0.37) | 0.00 (0.38) | -0.43 (0.46) | 0.10 (0.45) |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | 0.00 (0.56) | 0.00 (0.56) | -0.08 (0.75) | 0.12 (0.76) |
| sacks of sacks plus throwaways, pressured % (real 71) | 0.00 (0.68) | 0.00 (0.69) | 0.81 (1.09) | -0.14 (1.11) |
| pressured % of dropbacks (real about 31) | 0.00 (0.30) | 0.00 (0.30) | 0.14 (0.38) | 0.06 (0.38) |
| scrambled when pressured % (real 7.89) | 0.00 (0.32) | 0.00 (0.32) | -0.01 (0.37) | -0.21 (0.36) |
| link of the two habits (real -0.02) | 0.00 | n/a | -0.00 | -0.15 |
| sacks per 100 dropbacks | 0.00 (0.21) | 0.00 (0.21) | 0.02 (0.24) | 0.05 (0.23) |
| horizon sacks per 100 | 0.00 (0.06) | 0.00 (0.06) | 0.01 (0.06) | 0.03 (0.06) |
| throwaways per 100 | 0.00 (0.13) | 0.00 (0.13) | -0.14 (0.14) | 0.04 (0.13) |
| throwaways per 100 clean | 0.00 (0.07) | 0.00 (0.07) | -0.04 (0.07) | 0.02 (0.05) |
| completions % of attempts | 0.00 (0.33) | 0.00 (0.33) | 0.03 (0.42) | 0.10 (0.42) |
| interceptions % of attempts | 0.00 (0.11) | 0.00 (0.11) | 0.04 (0.23) | -0.01 (0.23) |
| QB spread, sacked (points) | 0.00 | 0.00 | -0.29 | 0.03 |
| QB spread, thrown away (points) | 0.00 | 0.00 | 0.01 | 0.94 |

### P90 against P50

| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |
|---|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 1.82 (0.38) | 1.26 (0.38) | 1.42 (0.48) | 0.93 (0.46) |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | -3.28 (0.56) | -2.99 (0.56) | -3.02 (0.74) | -2.70 (0.74) |
| sacks of sacks plus throwaways, pressured % (real 71) | -4.29 (0.69) | -3.31 (0.70) | -4.74 (1.14) | -3.67 (1.16) |
| pressured % of dropbacks (real about 31) | 0.03 (0.30) | -0.23 (0.30) | 0.10 (0.38) | -0.14 (0.38) |
| scrambled when pressured % (real 7.89) | 0.67 (0.33) | 0.89 (0.32) | 0.61 (0.37) | 0.16 (0.36) |
| link of the two habits (real -0.02) | n/a | n/a | -0.02 | 0.05 |
| sacks per 100 dropbacks | -1.01 (0.21) | -1.03 (0.21) | -0.79 (0.23) | -0.76 (0.23) |
| horizon sacks per 100 | -0.00 (0.06) | -0.01 (0.07) | 0.04 (0.06) | 0.06 (0.06) |
| throwaways per 100 | 0.61 (0.13) | 0.42 (0.13) | 0.46 (0.14) | 0.28 (0.13) |
| throwaways per 100 clean | 0.05 (0.07) | 0.07 (0.07) | 0.10 (0.07) | 0.05 (0.06) |
| completions % of attempts | -0.43 (0.33) | -0.34 (0.32) | -0.46 (0.42) | -0.15 (0.42) |
| interceptions % of attempts | -0.11 (0.11) | 0.03 (0.11) | -0.07 (0.23) | -0.18 (0.23) |
| QB spread, sacked (points) | -0.53 | -0.62 | -0.75 | -0.80 |
| QB spread, thrown away (points) | 0.43 | 0.00 | 0.86 | 0.85 |

### D90 against D50

| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |
|---|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 5.62 (0.41) | 5.13 (0.41) | 7.67 (0.52) | 8.94 (0.51) |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | -4.36 (0.56) | -3.70 (0.56) | -5.47 (0.74) | -5.41 (0.74) |
| sacks of sacks plus throwaways, pressured % (real 71) | -10.26 (0.72) | -9.04 (0.72) | -17.76 (1.16) | -20.85 (1.16) |
| pressured % of dropbacks (real about 31) | -1.49 (0.30) | -1.16 (0.30) | -0.81 (0.38) | -0.68 (0.38) |
| scrambled when pressured % (real 7.89) | -0.24 (0.33) | -0.07 (0.32) | -1.54 (0.35) | -2.45 (0.33) |
| link of the two habits (real -0.02) | n/a | n/a | -0.82 | -0.62 |
| sacks per 100 dropbacks | -1.89 (0.20) | -1.57 (0.20) | -1.71 (0.23) | -1.61 (0.22) |
| horizon sacks per 100 | -0.13 (0.06) | -0.17 (0.06) | -0.15 (0.06) | -0.07 (0.06) |
| throwaways per 100 | 2.79 (0.15) | 2.71 (0.15) | 2.56 (0.16) | 2.87 (0.15) |
| throwaways per 100 clean | 1.81 (0.10) | 1.86 (0.10) | 0.78 (0.09) | 0.79 (0.08) |
| completions % of attempts | 0.14 (0.32) | 0.02 (0.32) | -0.52 (0.42) | 0.06 (0.42) |
| interceptions % of attempts | -0.37 (0.11) | -0.32 (0.11) | -0.69 (0.23) | -0.46 (0.23) |
| QB spread, sacked (points) | -0.18 | 0.16 | -0.69 | -2.16 |
| QB spread, thrown away (points) | -0.45 | 0.96 | 5.07 | 6.10 |

### Q1 against Q0

| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |
|---|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | -26.47 (0.51) | -25.12 (0.51) | -17.93 (0.63) | -17.09 (0.61) |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | 24.27 (0.51) | 23.65 (0.51) | 17.36 (0.67) | 15.98 (0.68) |
| sacks of sacks plus throwaways, pressured % (real 71) | 48.91 (0.74) | 46.67 (0.74) | 44.63 (1.19) | 43.56 (1.21) |
| pressured % of dropbacks (real about 31) | 9.09 (0.28) | 8.99 (0.28) | 4.03 (0.37) | 2.98 (0.37) |
| scrambled when pressured % (real 7.89) | 5.31 (0.28) | 4.79 (0.28) | 3.62 (0.31) | 3.41 (0.30) |
| link of the two habits (real -0.02) | n/a | n/a | 0.04 | 0.25 |
| sacks per 100 dropbacks | 9.01 (0.17) | 8.83 (0.17) | 5.26 (0.20) | 4.66 (0.19) |
| horizon sacks per 100 | 0.98 (0.05) | 1.00 (0.05) | 0.55 (0.04) | 0.53 (0.04) |
| throwaways per 100 | -16.85 (0.20) | -16.38 (0.20) | -9.05 (0.21) | -8.03 (0.20) |
| throwaways per 100 clean | -15.35 (0.19) | -15.20 (0.19) | -6.80 (0.18) | -5.53 (0.16) |
| completions % of attempts | 4.46 (0.30) | 4.64 (0.30) | 2.78 (0.41) | 2.30 (0.41) |
| interceptions % of attempts | 0.52 (0.10) | 0.70 (0.10) | 0.75 (0.22) | 0.80 (0.22) |
| QB spread, sacked (points) | 0.00 | -0.43 | 5.58 | 5.00 |
| QB spread, thrown away (points) | 1.07 | -0.40 | -2.63 | -3.49 |

The s6 and s7 rows on their own counts, and the throwaways by cause, are in the measures file, by arm and seed set.
