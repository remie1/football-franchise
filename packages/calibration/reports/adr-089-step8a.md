# ADR-089 step 8a: the two situation fixes

Amendments fnv1a:7d18775c (AM-28); source fingerprint d7350bf83fe625c0; commit 29cc2773dadaf49e1e8f092c53673450038f2dd3. Arms U0 (pocket-1.s7j), U1 (two-minute fix), U2 (goal-to-go fix), U3 (both). Seeds: the golden seed sets 1 and 2 of both leagues.

## Clauses

- **s8a.flag** (structural). Filed: no two-minute flag outside a half's last two minutes (U1, U3). **PASS**
  - U1 flat set 1: 72934 snaps, 72934 carry the flag, up on 8211; outside a half's last two minutes 0; differing from the halves' rule 0
  - U1 gen set 1: 42126 snaps, 42126 carry the flag, up on 4754; outside a half's last two minutes 0; differing from the halves' rule 0
  - U1 flat set 2: 72739 snaps, 72739 carry the flag, up on 8100; outside a half's last two minutes 0; differing from the halves' rule 0
  - U1 gen set 2: 42113 snaps, 42113 carry the flag, up on 4747; outside a half's last two minutes 0; differing from the halves' rule 0
  - U3 flat set 1: 72666 snaps, 72666 carry the flag, up on 8140; outside a half's last two minutes 0; differing from the halves' rule 0
  - U3 gen set 1: 41993 snaps, 41993 carry the flag, up on 4696; outside a half's last two minutes 0; differing from the halves' rule 0
  - U3 flat set 2: 72729 snaps, 72729 carry the flag, up on 8086; outside a half's last two minutes 0; differing from the halves' rule 0
  - U3 gen set 2: 42024 snaps, 42024 carry the flag, up on 4723; outside a half's last two minutes 0; differing from the halves' rule 0
- **s8a.distance** (structural). Filed: no distance above the yards to the goal line (U2, U3). **PASS**
  - U2 flat set 1: 0 of 76345 snaps above the yards to the goal line; 1006 interceptions, 29 returned inside the 10
  - U2 gen set 1: 0 of 44169 snaps above the yards to the goal line; 1698 interceptions, 30 returned inside the 10
  - U2 flat set 2: 0 of 76535 snaps above the yards to the goal line; 1072 interceptions, 35 returned inside the 10
  - U2 gen set 2: 0 of 44202 snaps above the yards to the goal line; 1782 interceptions, 32 returned inside the 10
  - U3 flat set 1: 0 of 72666 snaps above the yards to the goal line; 993 interceptions, 21 returned inside the 10
  - U3 gen set 1: 0 of 41993 snaps above the yards to the goal line; 1586 interceptions, 33 returned inside the 10
  - U3 flat set 2: 0 of 72729 snaps above the yards to the goal line; 955 interceptions, 27 returned inside the 10
  - U3 gen set 2: 0 of 42024 snaps above the yards to the goal line; 1626 interceptions, 27 returned inside the 10
- **s8a.off** (structural). Filed: every caller's stream byte-identical under legacy and every named build. **PASS**
  - R-1 at a32d7e54 (sha256 892341d1f73d2c6e0afb9914c663c2d69fc92a78d9087d279c3225419da1d96a): legacy v1, v2, v3, v4, v5, v6, v7 equal the step-0 golden pins and pocket-1.s5b, pocket-1.s6l, pocket-1.s7l, pocket-1.s7j equal their recorded pins, both leagues
- **s8a.q1q3** (graded). Filed: |Q1Q3_END - REST| at most 0.5813000968142927 points, gen set 1 (set 2 beside). **FAIL (split)**
  - flat set 1: U3 Q1Q3_END 4.689 against REST 4.270, gap 0.419 points (SE 0.395)
  - flat set 1: U0 Q1Q3_END 4.355 against REST 4.311, gap 0.043 points (SE 0.276)
  - gen set 1: U3 Q1Q3_END 3.444 against REST 2.809, gap 0.635 points (SE 0.467)
  - gen set 1: U0 Q1Q3_END 2.682 against REST 2.818, gap -0.136 points (SE 0.268)
  - flat set 2: U3 Q1Q3_END 3.879 against REST 4.486, gap -0.607 points (SE 0.390)
  - flat set 2: U0 Q1Q3_END 4.643 against REST 4.539, gap 0.104 points (SE 0.295)
  - gen set 2: U3 Q1Q3_END 2.880 against REST 2.544, gap 0.336 points (SE 0.484)
  - gen set 2: U0 Q1Q3_END 2.352 against REST 2.304, gap 0.048 points (SE 0.290)
  - U3's gap less U0's, seed set 1: flat 0.376, gen 0.771
- **s8a.q1q3.passRate** (graded). Filed: |Q1Q3_END - REST| at most 1.226127717320734 points, gen set 1 (set 2 beside). **PASS**
  - flat set 1: U3 Q1Q3_END 58.009 against REST 58.556, gap -0.547 points (SE 0.814)
  - flat set 1: U0 Q1Q3_END 76.657 against REST 58.957, gap 17.699 points (SE 0.496)
  - gen set 1: U3 Q1Q3_END 57.262 against REST 57.027, gap 0.235 points (SE 1.085)
  - gen set 1: U0 Q1Q3_END 76.316 against REST 57.477, gap 18.839 points (SE 0.710)
  - flat set 2: U3 Q1Q3_END 57.680 against REST 58.481, gap -0.801 points (SE 0.785)
  - flat set 2: U0 Q1Q3_END 76.320 against REST 59.010, gap 17.310 points (SE 0.471)
  - gen set 2: U3 Q1Q3_END 56.888 against REST 57.271, gap -0.383 points (SE 1.045)
  - gen set 2: U0 Q1Q3_END 76.293 against REST 57.334, gap 18.959 points (SE 0.700)
  - U3's gap less U0's, seed set 1: flat -18.246, gen -18.604
- **s8a.q1q3.timeToThrow** (graded). Filed: |Q1Q3_END - REST| at most 0.026064672305034387 s, gen set 1 (set 2 beside). **PASS**
  - flat set 1: U3 Q1Q3_END 1.854 against REST 1.856, gap -0.001 s (SE 0.016)
  - flat set 1: U0 Q1Q3_END 1.857 against REST 1.859, gap -0.002 s (SE 0.012)
  - gen set 1: U3 Q1Q3_END 1.870 against REST 1.868, gap 0.002 s (SE 0.023)
  - gen set 1: U0 Q1Q3_END 1.880 against REST 1.867, gap 0.012 s (SE 0.014)
  - flat set 2: U3 Q1Q3_END 1.874 against REST 1.861, gap 0.013 s (SE 0.019)
  - flat set 2: U0 Q1Q3_END 1.871 against REST 1.864, gap 0.007 s (SE 0.012)
  - gen set 2: U3 Q1Q3_END 1.895 against REST 1.879, gap 0.015 s (SE 0.022)
  - gen set 2: U0 Q1Q3_END 1.917 against REST 1.885, gap 0.032 s (SE 0.015)
  - U3's gap less U0's, seed set 1: flat 0.001, gen -0.010
  - D6 note: flat moves against gen (sent to the owner; gen's verdict stands)

## Graded misses (to the owner by name)

- s8a.q1q3: gen set 1 gap 0.635 against |Q1Q3_END - REST| at most 0.5813000968142927 points, gen set 1 (set 2 beside) (set 2 passes)

D6 notes:
- s8a.q1q3.timeToThrow: flat's gap moves 0.001 against gen's -0.010, each against U0 (D6; sent to the owner, the verdict stands)

## Shown (never graded). Standard errors in brackets.

### flat, seed set 1

| measure | U0 | U1 | U2 | U3 |
|---|---:|---:|---:|---:|
| plays per team-game | 77.13 | 73.52 | 76.96 | 73.25 |
| dropbacks per team-game | 48.32 | 44.63 | 47.94 | 44.25 |
| pass rate % | 62.65 | 60.71 | 62.29 | 60.40 |
| points per game | 101.92 | 99.93 | 102.86 | 100.26 |
| first-and-goal snaps per game | 3.47 | 3.24 | 3.34 | 3.20 |
| first-and-goal mean distance | 10.00 | 10.00 | 6.43 | 6.60 |
| Q1Q3_END snaps per team-game | 8.18 | 4.62 | 8.20 | 4.67 |
| Q1Q3_END huddle seconds per team-game | 61.26 | 75.74 | 62.06 | 75.03 |
| Q2Q4_END snaps per team-game | 8.12 | 8.27 | 8.13 | 8.19 |
| Q2Q4_END huddle seconds per team-game | 62.55 | 61.65 | 61.84 | 61.91 |
| REST snaps per team-game | 60.76 | 60.59 | 60.57 | 60.31 |
| REST huddle seconds per team-game | 937.48 | 938.35 | 939.10 | 939.10 |
| OVERTIME snaps per team-game | 0.06 | 0.05 | 0.06 | 0.09 |
| OVERTIME huddle seconds per team-game | 1.00 | 0.78 | 0.80 | 1.26 |
| Q1Q3_END pass rate % | 76.66 (0.45) | 57.42 (0.77) | 76.24 (0.47) | 58.01 (0.76) |
| Q1Q3_END throwaways per dropback % | 4.35 (0.26) | 4.64 (0.43) | 4.40 (0.26) | 4.69 (0.39) |
| Q1Q3_END time to throw, s | 1.857 (0.011) | 1.852 (0.016) | 1.860 (0.011) | 1.854 (0.016) |
| Q1Q3_END snaps | 8118 | 4580 | 8134 | 4632 |
| Q1Q3_END huddle seconds (gaps: 0 / 32 / two-minute / other) | 60768 (2677 / 611 / 2944 / 0) | 75136 (1031 / 2348 / 0 / 0) | 61560 (2653 / 634 / 2948 / 0) | 74432 (1071 / 2326 / 0 / 0) |
| Q2Q4_END pass rate % | 76.20 (0.49) | 75.85 (0.48) | 75.98 (0.52) | 75.38 (0.50) |
| Q2Q4_END throwaways per dropback % | 3.86 (0.25) | 4.32 (0.26) | 3.95 (0.25) | 4.41 (0.27) |
| Q2Q4_END time to throw, s | 1.849 (0.011) | 1.866 (0.011) | 1.840 (0.011) | 1.855 (0.011) |
| Q2Q4_END snaps | 8059 | 8203 | 8068 | 8120 |
| Q2Q4_END huddle seconds (gaps: 0 / 32 / two-minute / other) | 62046 (2608 / 619 / 3017 / 0) | 61158 (2721 / 614 / 2965 / 0) | 61348 (2649 / 609 / 2990 / 0) | 61418 (2641 / 623 / 2963 / 0) |
| REST pass rate % | 58.96 (0.21) | 58.90 (0.22) | 58.55 (0.21) | 58.56 (0.22) |
| REST throwaways per dropback % | 4.31 (0.10) | 4.36 (0.11) | 4.31 (0.10) | 4.27 (0.12) |
| REST time to throw, s | 1.859 (0.005) | 1.864 (0.005) | 1.857 (0.005) | 1.856 (0.005) |
| REST snaps | 60269 | 60101 | 60084 | 59826 |
| REST huddle seconds (gaps: 0 / 32 / two-minute / other) | 929984 (14144 / 29062 / 0 / 0) | 930848 (14079 / 29089 / 0 / 0) | 931584 (13931 / 29112 / 0 / 0) | 931584 (13835 / 29112 / 0 / 0) |
| OVERTIME pass rate % | 58.73 (8.56) | 52.00 (12.60) | 67.80 (10.08) | 60.23 (5.65) |
| OVERTIME throwaways per dropback % | 16.22 (6.60) | 0.00 (0.00) | 7.50 (4.94) | 13.21 (5.93) |
| OVERTIME time to throw, s | 1.935 (0.351) | 1.833 (0.367) | 2.029 (0.513) | 2.151 (0.087) |
| OVERTIME snaps | 63 | 50 | 59 | 88 |
| OVERTIME huddle seconds (gaps: 0 / 32 / two-minute / other) | 992 (18 / 31 / 0 / 0) | 774 (14 / 22 / 5 / 0) | 796 (17 / 24 / 2 / 0) | 1246 (20 / 35 / 9 / 0) |
| situation_q1q3_last_two Q1Q3_END (registry; real 8.94 / 8.51) | 4.34 (0.31) | 4.27 (0.47) | 4.19 (0.30) | 4.76 (0.49) |
| the same Q1Q3_END, new count | 12.17 (0.74) | 12.31 (1.15) | 12.18 (0.73) | 13.04 (1.18) |
| situation_q1q3_last_two REST (registry; real 8.94 / 8.51) | 4.18 (0.13) | 4.18 (0.13) | 4.19 (0.13) | 4.11 (0.13) |
| the same REST, new count | 11.89 (0.32) | 12.15 (0.32) | 11.79 (0.30) | 11.83 (0.32) |
| first-and-goal snaps: distance below / equal / above yards to goal | 1722: 0 / 444 / 1278 | 1606: 0 / 449 / 1157 | 1655: 0 / 1655 / 0 | 1586: 0 / 1586 / 0 |
| snaps above the yards to goal | 2446 | 2160 | 0 | 0 |
| interceptions returned inside the 10 (their distances) | 28 (10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10) | 22 (10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10) | 29 (9, 5, 1, 4, 2, 2, 5, 3, 2, 9, 9, 6, 7, 1, 7, 4, 4, 7, 4, 9, 4, 8, 7, 9, 4, 8, 9, 2, 4) | 21 (2, 8, 3, 3, 8, 9, 5, 9, 6, 2, 4, 4, 3, 4, 4, 3, 6, 4, 2, 1, 9) |
| snaps with the flag up (outside a half's last two minutes) | not published | 8211 (0) | 16210 (8134) | 8140 (0) |

### gen, seed set 1

| measure | U0 | U1 | U2 | U3 |
|---|---:|---:|---:|---:|
| plays per team-game | 81.43 | 77.44 | 81.19 | 77.19 |
| dropbacks per team-game | 50.17 | 46.22 | 49.76 | 45.71 |
| pass rate % | 61.61 | 59.69 | 61.28 | 59.21 |
| points per game | 134.99 | 132.55 | 136.46 | 134.36 |
| first-and-goal snaps per game | 4.76 | 4.68 | 4.80 | 4.69 |
| first-and-goal mean distance | 10.00 | 10.00 | 6.53 | 6.55 |
| Q1Q3_END snaps per team-game | 8.80 | 4.96 | 8.73 | 4.85 |
| Q1Q3_END huddle seconds per team-game | 63.31 | 77.82 | 63.08 | 78.12 |
| Q2Q4_END snaps per team-game | 8.78 | 8.74 | 8.85 | 8.63 |
| Q2Q4_END huddle seconds per team-game | 62.18 | 62.31 | 62.66 | 62.72 |
| REST snaps per team-game | 63.78 | 63.74 | 63.61 | 63.70 |
| REST huddle seconds per team-game | 951.47 | 953.12 | 958.82 | 953.88 |
| OVERTIME snaps per team-game | 0.07 | 0.00 | 0.00 | 0.01 |
| OVERTIME huddle seconds per team-game | 0.88 | 0.00 | 0.00 | 0.18 |
| Q1Q3_END pass rate % | 76.32 (0.62) | 58.38 (1.08) | 76.13 (0.63) | 57.26 (1.07) |
| Q1Q3_END throwaways per dropback % | 2.68 (0.23) | 3.43 (0.47) | 2.71 (0.25) | 3.44 (0.46) |
| Q1Q3_END time to throw, s | 1.880 (0.013) | 1.881 (0.021) | 1.859 (0.013) | 1.870 (0.022) |
| Q1Q3_END snaps | 4788 | 2696 | 4751 | 2637 |
| Q1Q3_END huddle seconds (gaps: 0 / 32 / two-minute / other) | 34438 (1598 / 360 / 1637 / 0) | 42336 (619 / 1323 / 0 / 0) | 34316 (1573 / 361 / 1626 / 0) | 42496 (573 / 1328 / 0 / 0) |
| Q2Q4_END pass rate % | 76.94 (0.58) | 76.61 (0.63) | 77.11 (0.56) | 76.49 (0.65) |
| Q2Q4_END throwaways per dropback % | 2.31 (0.26) | 2.86 (0.29) | 2.72 (0.26) | 2.53 (0.26) |
| Q2Q4_END time to throw, s | 1.892 (0.013) | 1.899 (0.014) | 1.896 (0.014) | 1.900 (0.014) |
| Q2Q4_END snaps | 4775 | 4754 | 4814 | 4696 |
| Q2Q4_END huddle seconds (gaps: 0 / 32 / two-minute / other) | 33824 (1601 / 336 / 1648 / 0) | 33896 (1585 / 354 / 1612 / 0) | 34088 (1587 / 346 / 1644 / 0) | 34118 (1538 / 357 / 1621 / 0) |
| REST pass rate % | 57.48 (0.25) | 57.47 (0.26) | 57.04 (0.27) | 57.03 (0.27) |
| REST throwaways per dropback % | 2.82 (0.14) | 2.89 (0.13) | 2.87 (0.13) | 2.81 (0.14) |
| REST time to throw, s | 1.867 (0.006) | 1.877 (0.006) | 1.867 (0.006) | 1.868 (0.006) |
| REST snaps | 34699 | 34676 | 34602 | 34652 |
| REST huddle seconds (gaps: 0 / 32 / two-minute / other) | 517600 (7936 / 16175 / 0 / 0) | 518496 (7968 / 16203 / 0 / 0) | 521600 (7811 / 16300 / 0 / 0) | 518912 (7867 / 16216 / 0 / 0) |
| OVERTIME pass rate % | 58.33 (10.94) | n/a (n/a) | 50.00 (23.88) | 25.00 (14.09) |
| OVERTIME throwaways per dropback % | 0.00 (0.00) | n/a (n/a) | 0.00 (0.00) | 50.00 (39.54) |
| OVERTIME time to throw, s | 1.881 (0.226) | n/a (n/a) | 1.500 (0.731) | 1.750 (0.609) |
| OVERTIME snaps | 36 | 0 | 2 | 8 |
| OVERTIME huddle seconds (gaps: 0 / 32 / two-minute / other) | 480 (9 / 15 / 0 / 0) | 0 (0 / 0 / 0 / 0) | 0 (1 / 0 / 0 / 0) | 96 (2 / 3 / 0 / 0) |
| situation_q1q3_last_two Q1Q3_END (registry; real 8.94 / 8.51) | 2.53 (0.30) | 3.73 (0.69) | 2.65 (0.32) | 3.44 (0.65) |
| the same Q1Q3_END, new count | 8.49 (0.76) | 9.50 (1.50) | 9.60 (0.88) | 10.58 (1.55) |
| situation_q1q3_last_two REST (registry; real 8.94 / 8.51) | 2.61 (0.17) | 2.73 (0.16) | 2.65 (0.16) | 2.69 (0.16) |
| the same REST, new count | 9.18 (0.45) | 9.42 (0.41) | 9.46 (0.42) | 9.22 (0.43) |
| first-and-goal snaps: distance below / equal / above yards to goal | 1296: 0 / 356 / 940 | 1274: 0 / 393 / 881 | 1306: 0 / 1306 / 0 | 1277: 0 / 1277 / 0 |
| snaps above the yards to goal | 1699 | 1641 | 0 | 0 |
| interceptions returned inside the 10 (their distances) | 27 (10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10) | 33 (10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10) | 30 (5, 1, 1, 8, 7, 2, 9, 8, 9, 1, 2, 3, 8, 3, 8, 7, 8, 7, 6, 3, 9, 9, 4, 9, 1, 8, 7, 8, 1, 8) | 33 (7, 6, 6, 1, 1, 9, 8, 8, 9, 7, 8, 7, 7, 8, 3, 8, 1, 7, 6, 3, 5, 9, 8, 7, 5, 1, 9, 2, 5, 4, 4, 4, 8) |
| snaps with the flag up (outside a half's last two minutes) | not published | 4754 (0) | 9565 (4751) | 4696 (0) |

### flat, seed set 2

| measure | U0 | U1 | U2 | U3 |
|---|---:|---:|---:|---:|
| plays per team-game | 77.28 | 73.33 | 77.15 | 73.32 |
| dropbacks per team-game | 48.51 | 44.49 | 48.13 | 44.25 |
| pass rate % | 62.77 | 60.67 | 62.38 | 60.36 |
| points per game | 101.51 | 98.74 | 102.36 | 100.61 |
| first-and-goal snaps per game | 3.52 | 3.32 | 3.47 | 3.25 |
| first-and-goal mean distance | 10.00 | 10.00 | 6.34 | 6.46 |
| Q1Q3_END snaps per team-game | 8.25 | 4.63 | 8.12 | 4.64 |
| Q1Q3_END huddle seconds per team-game | 61.32 | 76.32 | 62.27 | 76.03 |
| Q2Q4_END snaps per team-game | 8.18 | 8.17 | 8.20 | 8.14 |
| Q2Q4_END huddle seconds per team-game | 62.01 | 61.87 | 61.83 | 62.50 |
| REST snaps per team-game | 60.75 | 60.50 | 60.75 | 60.44 |
| REST huddle seconds per team-game | 940.16 | 936.00 | 939.84 | 937.00 |
| OVERTIME snaps per team-game | 0.10 | 0.03 | 0.09 | 0.10 |
| OVERTIME huddle seconds per team-game | 1.41 | 0.39 | 1.35 | 1.36 |
| Q1Q3_END pass rate % | 76.32 (0.45) | 57.41 (0.75) | 75.72 (0.48) | 57.68 (0.73) |
| Q1Q3_END throwaways per dropback % | 4.64 (0.27) | 4.29 (0.38) | 4.23 (0.26) | 3.88 (0.36) |
| Q1Q3_END time to throw, s | 1.871 (0.012) | 1.865 (0.018) | 1.867 (0.011) | 1.874 (0.018) |
| Q1Q3_END snaps | 8184 | 4588 | 8053 | 4603 |
| Q1Q3_END huddle seconds (gaps: 0 / 32 / two-minute / other) | 60830 (2712 / 616 / 2937 / 0) | 75712 (1040 / 2366 / 0 / 0) | 61776 (2570 / 639 / 2952 / 0) | 75424 (1037 / 2357 / 0 / 0) |
| Q2Q4_END pass rate % | 77.06 (0.45) | 76.28 (0.47) | 76.57 (0.48) | 75.71 (0.46) |
| Q2Q4_END throwaways per dropback % | 4.33 (0.25) | 4.47 (0.27) | 4.32 (0.26) | 4.32 (0.26) |
| Q2Q4_END time to throw, s | 1.859 (0.011) | 1.859 (0.012) | 1.869 (0.011) | 1.861 (0.011) |
| Q2Q4_END snaps | 8113 | 8100 | 8132 | 8076 |
| Q2Q4_END huddle seconds (gaps: 0 / 32 / two-minute / other) | 61512 (2661 / 650 / 2908 / 0) | 61374 (2670 / 647 / 2905 / 0) | 61332 (2694 / 654 / 2886 / 0) | 62002 (2614 / 657 / 2927 / 0) |
| REST pass rate % | 59.01 (0.22) | 58.81 (0.21) | 58.68 (0.21) | 58.48 (0.22) |
| REST throwaways per dropback % | 4.54 (0.11) | 4.52 (0.11) | 4.48 (0.12) | 4.49 (0.12) |
| REST time to throw, s | 1.864 (0.005) | 1.862 (0.004) | 1.858 (0.005) | 1.861 (0.005) |
| REST snaps | 60261 | 60017 | 60260 | 59955 |
| REST huddle seconds (gaps: 0 / 32 / two-minute / other) | 932640 (14190 / 29145 / 0 / 0) | 928512 (13992 / 29016 / 0 / 0) | 932320 (14147 / 29135 / 0 / 0) | 929504 (13900 / 29047 / 0 / 0) |
| OVERTIME pass rate % | 61.76 (3.38) | 61.76 (14.21) | 63.33 (4.62) | 68.42 (5.85) |
| OVERTIME throwaways per dropback % | 0.00 (0.00) | 4.76 (6.05) | 0.00 (0.00) | 3.08 (2.17) |
| OVERTIME time to throw, s | 1.887 (0.115) | 2.050 (0.336) | 1.870 (0.075) | 1.787 (0.098) |
| OVERTIME snaps | 102 | 34 | 90 | 95 |
| OVERTIME huddle seconds (gaps: 0 / 32 / two-minute / other) | 1400 (26 / 42 / 4 / 0) | 384 (11 / 12 / 0 / 0) | 1340 (22 / 41 / 2 / 0) | 1354 (27 / 41 / 3 / 0) |
| situation_q1q3_last_two Q1Q3_END (registry; real 8.94 / 8.51) | 4.40 (0.31) | 4.23 (0.49) | 4.16 (0.29) | 3.67 (0.44) |
| the same Q1Q3_END, new count | 13.27 (0.79) | 11.27 (1.03) | 11.98 (0.72) | 10.48 (1.09) |
| situation_q1q3_last_two REST (registry; real 8.94 / 8.51) | 4.22 (0.13) | 4.29 (0.13) | 4.19 (0.13) | 4.20 (0.14) |
| the same REST, new count | 12.50 (0.30) | 12.52 (0.32) | 12.24 (0.33) | 12.39 (0.33) |
| first-and-goal snaps: distance below / equal / above yards to goal | 1748: 0 / 392 / 1356 | 1649: 0 / 445 / 1204 | 1722: 0 / 1722 / 0 | 1614: 0 / 1614 / 0 |
| snaps above the yards to goal | 2667 | 2368 | 0 | 0 |
| interceptions returned inside the 10 (their distances) | 31 (10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10) | 27 (10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10) | 35 (6, 3, 7, 1, 7, 7, 5, 8, 7, 3, 5, 9, 7, 7, 6, 1, 9, 5, 7, 5, 4, 5, 1, 6, 6, 2, 8, 5, 5, 8, 4, 9, 5, 6, 7) | 27 (6, 3, 7, 4, 5, 2, 7, 2, 7, 6, 9, 6, 2, 4, 7, 5, 6, 9, 8, 3, 4, 1, 4, 9, 9, 9, 9) |
| snaps with the flag up (outside a half's last two minutes) | not published | 8100 (0) | 16189 (8053) | 8086 (0) |

### gen, seed set 2

| measure | U0 | U1 | U2 | U3 |
|---|---:|---:|---:|---:|
| plays per team-game | 81.55 | 77.41 | 81.25 | 77.25 |
| dropbacks per team-game | 50.04 | 46.26 | 49.67 | 45.85 |
| pass rate % | 61.36 | 59.76 | 61.13 | 59.36 |
| points per game | 137.50 | 132.86 | 137.90 | 134.74 |
| first-and-goal snaps per game | 4.81 | 4.71 | 4.86 | 4.74 |
| first-and-goal mean distance | 10.00 | 10.00 | 6.65 | 6.70 |
| Q1Q3_END snaps per team-game | 8.71 | 4.99 | 8.76 | 4.94 |
| Q1Q3_END huddle seconds per team-game | 63.91 | 79.35 | 63.67 | 76.82 |
| Q2Q4_END snaps per team-game | 8.82 | 8.73 | 8.75 | 8.68 |
| Q2Q4_END huddle seconds per team-game | 65.07 | 62.66 | 64.07 | 63.05 |
| REST snaps per team-game | 64.00 | 63.69 | 63.68 | 63.60 |
| REST huddle seconds per team-game | 955.71 | 953.12 | 957.18 | 956.76 |
| OVERTIME snaps per team-game | 0.02 | 0.01 | 0.06 | 0.03 |
| OVERTIME huddle seconds per team-game | 0.18 | 0.18 | 0.88 | 0.41 |
| Q1Q3_END pass rate % | 76.29 (0.63) | 57.81 (1.05) | 76.24 (0.63) | 56.89 (1.00) |
| Q1Q3_END throwaways per dropback % | 2.35 (0.28) | 2.68 (0.42) | 2.42 (0.27) | 2.88 (0.45) |
| Q1Q3_END time to throw, s | 1.917 (0.014) | 1.883 (0.020) | 1.905 (0.013) | 1.895 (0.021) |
| Q1Q3_END snaps | 4737 | 2716 | 4768 | 2686 |
| Q1Q3_END huddle seconds (gaps: 0 / 32 / two-minute / other) | 34768 (1568 / 369 / 1640 / 0) | 43168 (641 / 1349 / 0 / 0) | 34634 (1598 / 367 / 1635 / 0) | 41792 (633 / 1306 / 0 / 0) |
| Q2Q4_END pass rate % | 75.81 (0.63) | 76.22 (0.62) | 75.99 (0.65) | 76.05 (0.66) |
| Q2Q4_END throwaways per dropback % | 2.31 (0.24) | 2.24 (0.23) | 2.32 (0.23) | 2.31 (0.25) |
| Q2Q4_END time to throw, s | 1.903 (0.014) | 1.901 (0.014) | 1.895 (0.012) | 1.894 (0.014) |
| Q2Q4_END snaps | 4799 | 4747 | 4760 | 4723 |
| Q2Q4_END huddle seconds (gaps: 0 / 32 / two-minute / other) | 35398 (1561 / 355 / 1717 / 0) | 34088 (1584 / 367 / 1596 / 0) | 34856 (1547 / 363 / 1660 / 0) | 34300 (1548 / 357 / 1634 / 0) |
| REST pass rate % | 57.33 (0.29) | 57.65 (0.30) | 57.00 (0.29) | 57.27 (0.29) |
| REST throwaways per dropback % | 2.30 (0.13) | 2.55 (0.13) | 2.31 (0.13) | 2.54 (0.13) |
| REST time to throw, s | 1.885 (0.006) | 1.888 (0.006) | 1.882 (0.007) | 1.879 (0.006) |
| REST snaps | 34817 | 34645 | 34640 | 34597 |
| REST huddle seconds (gaps: 0 / 32 / two-minute / other) | 519904 (7906 / 16247 / 0 / 0) | 518496 (7880 / 16203 / 0 / 0) | 520704 (7750 / 16272 / 0 / 0) | 520480 (7805 / 16265 / 0 / 0) |
| OVERTIME pass rate % | 80.00 (38.30) | 60.00 (28.80) | 67.65 (16.32) | 55.56 (19.62) |
| OVERTIME throwaways per dropback % | 0.00 (0.00) | 0.00 (0.00) | 4.35 (4.05) | 10.00 (5.97) |
| OVERTIME time to throw, s | 2.250 (1.093) | 1.667 (0.801) | 2.000 (0.403) | 1.889 (0.652) |
| OVERTIME snaps | 10 | 5 | 34 | 18 |
| OVERTIME huddle seconds (gaps: 0 / 32 / two-minute / other) | 96 (4 / 3 / 0 / 0) | 96 (1 / 3 / 0 / 0) | 480 (9 / 15 / 0 / 0) | 224 (6 / 7 / 0 / 0) |
| situation_q1q3_last_two Q1Q3_END (registry; real 8.94 / 8.51) | 2.01 (0.29) | 2.27 (0.43) | 1.95 (0.27) | 2.42 (0.51) |
| the same Q1Q3_END, new count | 7.64 (0.91) | 8.79 (1.36) | 8.08 (0.89) | 8.96 (1.44) |
| situation_q1q3_last_two REST (registry; real 8.94 / 8.51) | 1.90 (0.14) | 2.05 (0.14) | 1.91 (0.14) | 2.10 (0.13) |
| the same REST, new count | 7.89 (0.42) | 8.44 (0.41) | 7.74 (0.40) | 8.38 (0.42) |
| first-and-goal snaps: distance below / equal / above yards to goal | 1309: 0 / 367 / 942 | 1281: 0 / 381 / 900 | 1321: 0 / 1321 / 0 | 1289: 0 / 1289 / 0 |
| snaps above the yards to goal | 1693 | 1641 | 0 | 0 |
| interceptions returned inside the 10 (their distances) | 34 (10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10) | 32 (10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10) | 32 (3, 4, 5, 6, 8, 8, 8, 2, 9, 4, 3, 5, 8, 4, 9, 6, 7, 8, 4, 1, 7, 5, 9, 7, 3, 7, 6, 2, 9, 6, 3, 5) | 27 (5, 7, 6, 2, 9, 7, 2, 9, 6, 2, 4, 3, 7, 4, 8, 2, 9, 7, 5, 9, 4, 4, 6, 5, 6, 7, 1) |
| snaps with the flag up (outside a half's last two minutes) | not published | 4747 (0) | 9528 (4768) | 4723 (0) |

## The judgment's pocket rows, U3 against U0 (difference, SE)

| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |
|---|---:|---:|---:|---:|
| thrown away when pressured % (real 8.84) | 11.93 against 11.72: 0.20 (0.38) | 12.24 against 12.48: -0.23 (0.39) | 9.13 against 8.80: 0.34 (0.48) | 8.44 against 7.94: 0.50 (0.47) |
| sacked when pressured % (P2S 22.02 and 15.46, never graded) | 39.53 against 39.16: 0.37 (0.58) | 39.34 against 39.11: 0.23 (0.57) | 30.54 against 30.53: 0.02 (0.78) | 29.69 against 29.64: 0.05 (0.78) |
| sacks of sacks plus throwaways, pressured % (real 71) | 76.82 against 76.96: -0.14 (0.69) | 76.27 against 75.81: 0.45 (0.70) | 76.98 against 77.63: -0.65 (1.12) | 77.87 against 78.88: -1.01 (1.14) |
| pressured % of dropbacks (real about 31) | 31.41 against 31.54: -0.13 (0.31) | 31.45 against 31.44: 0.00 (0.31) | 27.03 against 27.23: -0.20 (0.39) | 26.75 against 26.61: 0.14 (0.39) |
| scrambled when pressured % (real 7.89) | 8.71 against 8.67: 0.04 (0.33) | 8.33 against 8.51: -0.18 (0.33) | 5.24 against 5.42: -0.19 (0.38) | 5.07 against 5.07: -0.00 (0.37) |
| sacks per 100 dropbacks | 12.41 against 12.35: 0.06 (0.22) | 12.37 against 12.30: 0.07 (0.22) | 8.26 against 8.31: -0.06 (0.24) | 7.94 against 7.89: 0.05 (0.24) |
| horizon sacks per 100 | 1.08 against 0.98: 0.10 (0.07) | 1.02 against 1.00: 0.03 (0.07) | 0.50 against 0.55: -0.05 (0.06) | 0.55 against 0.53: 0.02 (0.06) |
| throwaways per 100 | 4.33 against 4.27: 0.06 (0.13) | 4.42 against 4.52: -0.10 (0.14) | 2.81 against 2.73: 0.08 (0.14) | 2.53 against 2.31: 0.22 (0.13) |
| throwaways per 100 clean | 0.85 against 0.83: 0.01 (0.07) | 0.84 against 0.87: -0.03 (0.07) | 0.47 against 0.46: 0.01 (0.07) | 0.38 against 0.27: 0.11 (0.06) |
| completions % of attempts | 31.72 against 31.71: 0.01 (0.33) | 31.75 against 31.69: 0.05 (0.33) | 33.25 against 33.15: 0.10 (0.43) | 33.77 against 33.48: 0.29 (0.43) |
| interceptions % of attempts | 2.68 against 2.51: 0.17 (0.11) | 2.57 against 2.56: 0.01 (0.11) | 7.07 against 7.05: 0.02 (0.24) | 7.19 against 7.36: -0.17 (0.24) |
| QB spread, sacked (points) | 0.00 against 0.17: -0.17 | 0.45 against 0.00: 0.45 | 9.15 against 9.95: -0.80 | 8.66 against 9.29: -0.62 |
| QB spread, thrown away (points) | 0.68 against 1.07: -0.38 | 0.00 against 0.00: 0.00 | 3.33 against 3.28: 0.05 | 2.78 against 2.97: -0.19 |

### Every acceptance row, flat, seed set 1

| row | U0 | U3 |
|---|---:|---:|
| threat_creation_rate | 66.31 | 66.18 |
| hit_or_sack_rate | 21.11 | 21.11 |
| sack_rate | 12.35 | 12.41 |
| time_to_throw | 2.155 | 2.153 |
| sack_share_of_hit_or_sack | 58.51 | 58.81 |
| qb_hit_on_scramble | 1.08 | 1.51 |
| release_distribution | 2.155 | 2.153 |
| pressured_share_by_release_bin | 95.12 | 95.16 |
| hit_rate_by_release_bin | 10.09 | 9.69 |
| hits_on_aimed_throws_per_dropback | 7.73 | 7.62 |
| first_pressure_seconds | 1.615 | 1.615 |
| first_forcing_seconds | 2.336 | 2.344 |
| first_arrival_seconds | 2.743 | 2.759 |
| first_pressure_origin | n/a | n/a |
| quick_pressure_share_by_origin | 99.97 | 99.97 |
| clean_with_live_won_rep_ticks | 0.00 | 0.00 |
| clean_with_live_won_rep_dropbacks | 0.00 | 0.00 |
| clean_with_live_won_rep_push_ticks | n/a | n/a |
| throwaway_rate_pressured | 4.11 | 4.18 |
| throwaway_rate_clean | 4.58 | 4.61 |
| scramble_rate | 8.66 | 8.62 |
| scramble_yards | 2.74 | 2.59 |
| by_down_fixed_calls | 12.44 | 12.97 |
| int_per_aimed_throw | 2.64 | 2.83 |
| completion_per_aimed_throw | 40.15 | 40.23 |
| forced_throw_share | 18.99 | 18.87 |
| completion_by_pocket_status | 31.64 | 31.62 |
| qb_season_spread | 0.53 | 0.17 |
| defence_season_spread | 0.00 | 0.00 |
| unblocked_pressures_per_100 | 8.09 | 7.90 |
| unblocked_share_of_hit_or_sack | 10.46 | 10.06 |
| unblocked_men_per_100 | 19.07 | 18.92 |
| pressured_share_2s_no_free_runner | 99.94 | 99.94 |
| quick_share_no_free_runner | 99.96 | 99.97 |
| clean_outs_rate | 22.06 | 21.82 |
| out_of_pocket_rate | 10.67 | 10.22 |
| clean_drill_share | 2.99 | 2.83 |
| situation_end_of_half | 3.39 | 4.26 |
| situation_q1q3_last_two | 4.34 | 4.76 |
| sack_share_of_contacts_in_out | 63.66 | 63.81 |
| coverage_sack_rows | 30.10 | 30.01 |
| sacker_mix.split.interior | 20.57 | 21.14 |
| sacker_mix.split.edge | 35.67 | 35.18 |
| sacker_mix.split.offball | 12.28 | 12.14 |
| sacker_mix.split.db | 31.48 | 31.54 |
| sacker_mix.unsplit.interior | 20.57 | 21.13 |
| multi_channel_share | 41.88 | 42.39 |
| int_per_aimed_by_throw_class.PROGRESSION | 0.28 | 0.25 |
| int_per_aimed_by_throw_class.RANK_PUSHED | 10.05 | 11.08 |
| int_per_aimed_by_throw_class.CHECKDOWN | 0.31 | 0.34 |
| int_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a |
| int_per_aimed_by_throw_class.DESPERATION | 4.38 | 4.72 |
| int_per_aimed_by_throw_class.ON_THE_RUN | 5.55 | 5.78 |
| completion_per_aimed_by_throw_class.PROGRESSION | 40.40 | 40.24 |
| completion_per_aimed_by_throw_class.RANK_PUSHED | 14.99 | 14.41 |
| completion_per_aimed_by_throw_class.CHECKDOWN | 38.83 | 39.61 |
| completion_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a |
| completion_per_aimed_by_throw_class.DESPERATION | 23.01 | 23.22 |
| completion_per_aimed_by_throw_class.ON_THE_RUN | 23.99 | 24.04 |
| nobody_open_share | 29.46 | 29.53 |
| nobody_open_share.split.CHECKDOWN | 11.93 | 11.92 |
| nobody_open_share.split.DESPERATION | 6.38 | 6.28 |
| nobody_open_share.split.THROWAWAY | 4.27 | 4.33 |
| nobody_open_share.split.SACK | 6.89 | 7.01 |
| clean_checkdown_share | 15.65 | 15.50 |
| clean_later_read_share | 17.46 | 18.24 |

### Every acceptance row, gen, seed set 1

| row | U0 | U3 |
|---|---:|---:|
| threat_creation_rate | 66.12 | 65.82 |
| hit_or_sack_rate | 18.72 | 18.58 |
| sack_rate | 8.31 | 8.26 |
| time_to_throw | 2.153 | 2.154 |
| sack_share_of_hit_or_sack | 44.41 | 44.45 |
| qb_hit_on_scramble | 0.97 | 0.92 |
| release_distribution | 2.153 | 2.154 |
| pressured_share_by_release_bin | 93.89 | 93.97 |
| hit_rate_by_release_bin | 11.93 | 12.00 |
| hits_on_aimed_throws_per_dropback | 9.85 | 9.70 |
| first_pressure_seconds | 1.649 | 1.649 |
| first_forcing_seconds | 2.378 | 2.374 |
| first_arrival_seconds | 2.603 | 2.599 |
| first_pressure_origin | n/a | n/a |
| quick_pressure_share_by_origin | 99.52 | 99.49 |
| clean_with_live_won_rep_ticks | 0.00 | 0.00 |
| clean_with_live_won_rep_dropbacks | 0.00 | 0.00 |
| clean_with_live_won_rep_push_ticks | n/a | n/a |
| throwaway_rate_pressured | 2.53 | 2.66 |
| throwaway_rate_clean | 3.13 | 3.09 |
| scramble_rate | 4.91 | 4.79 |
| scramble_yards | 0.93 | 0.88 |
| by_down_fixed_calls | 9.26 | 8.88 |
| int_per_aimed_throw | 7.27 | 7.30 |
| completion_per_aimed_throw | 38.60 | 38.75 |
| forced_throw_share | 20.65 | 20.38 |
| completion_by_pocket_status | 31.09 | 30.69 |
| qb_season_spread | 4.22 | 4.12 |
| defence_season_spread | 1.30 | 0.67 |
| unblocked_pressures_per_100 | 8.40 | 8.58 |
| unblocked_share_of_hit_or_sack | 11.94 | 13.01 |
| unblocked_men_per_100 | 17.84 | 17.99 |
| pressured_share_2s_no_free_runner | 99.07 | 99.16 |
| quick_share_no_free_runner | 99.44 | 99.39 |
| clean_outs_rate | 16.04 | 15.92 |
| out_of_pocket_rate | 23.26 | 24.24 |
| clean_drill_share | 4.36 | 4.49 |
| situation_end_of_half | 2.12 | 2.19 |
| situation_q1q3_last_two | 2.53 | 3.44 |
| sack_share_of_contacts_in_out | 60.43 | 59.63 |
| coverage_sack_rows | 34.24 | 34.05 |
| sacker_mix.split.interior | 21.80 | 21.69 |
| sacker_mix.split.edge | 39.67 | 40.17 |
| sacker_mix.split.offball | 16.17 | 16.19 |
| sacker_mix.split.db | 22.36 | 21.95 |
| sacker_mix.unsplit.interior | 21.80 | 21.69 |
| multi_channel_share | 55.84 | 54.81 |
| int_per_aimed_by_throw_class.PROGRESSION | 2.16 | 2.27 |
| int_per_aimed_by_throw_class.RANK_PUSHED | 19.34 | 19.42 |
| int_per_aimed_by_throw_class.CHECKDOWN | 2.96 | 3.09 |
| int_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a |
| int_per_aimed_by_throw_class.DESPERATION | 16.36 | 15.11 |
| int_per_aimed_by_throw_class.ON_THE_RUN | 13.37 | 14.46 |
| completion_per_aimed_by_throw_class.PROGRESSION | 42.52 | 42.69 |
| completion_per_aimed_by_throw_class.RANK_PUSHED | 17.37 | 17.50 |
| completion_per_aimed_by_throw_class.CHECKDOWN | 36.59 | 36.55 |
| completion_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a |
| completion_per_aimed_by_throw_class.DESPERATION | 18.77 | 19.29 |
| completion_per_aimed_by_throw_class.ON_THE_RUN | 27.23 | 28.38 |
| nobody_open_share | 28.07 | 28.26 |
| nobody_open_share.split.CHECKDOWN | 10.15 | 10.15 |
| nobody_open_share.split.DESPERATION | 10.21 | 10.30 |
| nobody_open_share.split.THROWAWAY | 2.73 | 2.81 |
| nobody_open_share.split.SACK | 4.98 | 4.99 |
| clean_checkdown_share | 8.29 | 7.97 |
| clean_later_read_share | 21.56 | 22.86 |

### Every acceptance row, flat, seed set 2

| row | U0 | U3 |
|---|---:|---:|
| threat_creation_rate | 66.55 | 66.48 |
| hit_or_sack_rate | 21.11 | 21.18 |
| sack_rate | 12.30 | 12.37 |
| time_to_throw | 2.161 | 2.158 |
| sack_share_of_hit_or_sack | 58.25 | 58.41 |
| qb_hit_on_scramble | 1.30 | 1.31 |
| release_distribution | 2.161 | 2.158 |
| pressured_share_by_release_bin | 94.73 | 94.76 |
| hit_rate_by_release_bin | 9.67 | 9.52 |
| hits_on_aimed_throws_per_dropback | 7.77 | 7.73 |
| first_pressure_seconds | 1.613 | 1.612 |
| first_forcing_seconds | 2.338 | 2.338 |
| first_arrival_seconds | 2.761 | 2.755 |
| first_pressure_origin | n/a | n/a |
| quick_pressure_share_by_origin | 99.94 | 99.98 |
| clean_with_live_won_rep_ticks | 0.00 | 0.00 |
| clean_with_live_won_rep_dropbacks | 0.00 | 0.00 |
| clean_with_live_won_rep_push_ticks | n/a | n/a |
| throwaway_rate_pressured | 4.19 | 4.11 |
| throwaway_rate_clean | 5.18 | 5.06 |
| scramble_rate | 8.31 | 8.34 |
| scramble_yards | 2.57 | 2.22 |
| by_down_fixed_calls | 12.89 | 12.36 |
| int_per_aimed_throw | 2.70 | 2.71 |
| completion_per_aimed_throw | 40.26 | 40.34 |
| forced_throw_share | 19.06 | 18.99 |
| completion_by_pocket_status | 31.71 | 31.59 |
| qb_season_spread | 0.00 | 0.19 |
| defence_season_spread | 0.36 | 0.47 |
| unblocked_pressures_per_100 | 8.09 | 8.28 |
| unblocked_share_of_hit_or_sack | 10.38 | 10.74 |
| unblocked_men_per_100 | 19.14 | 19.33 |
| pressured_share_2s_no_free_runner | 99.88 | 99.90 |
| quick_share_no_free_runner | 99.94 | 99.98 |
| clean_outs_rate | 21.70 | 21.53 |
| out_of_pocket_rate | 9.88 | 10.64 |
| clean_drill_share | 2.71 | 2.89 |
| situation_end_of_half | 3.86 | 3.79 |
| situation_q1q3_last_two | 4.40 | 3.67 |
| sack_share_of_contacts_in_out | 63.79 | 63.57 |
| coverage_sack_rows | 28.54 | 28.52 |
| sacker_mix.split.interior | 21.53 | 20.95 |
| sacker_mix.split.edge | 35.80 | 36.45 |
| sacker_mix.split.offball | 11.45 | 11.85 |
| sacker_mix.split.db | 31.22 | 30.75 |
| sacker_mix.unsplit.interior | 21.53 | 20.95 |
| multi_channel_share | 41.29 | 41.59 |
| int_per_aimed_by_throw_class.PROGRESSION | 0.23 | 0.23 |
| int_per_aimed_by_throw_class.RANK_PUSHED | 10.33 | 10.47 |
| int_per_aimed_by_throw_class.CHECKDOWN | 0.21 | 0.19 |
| int_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a |
| int_per_aimed_by_throw_class.DESPERATION | 4.88 | 5.26 |
| int_per_aimed_by_throw_class.ON_THE_RUN | 6.49 | 5.07 |
| completion_per_aimed_by_throw_class.PROGRESSION | 39.93 | 39.91 |
| completion_per_aimed_by_throw_class.RANK_PUSHED | 14.89 | 15.38 |
| completion_per_aimed_by_throw_class.CHECKDOWN | 39.71 | 39.82 |
| completion_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a |
| completion_per_aimed_by_throw_class.DESPERATION | 25.11 | 24.75 |
| completion_per_aimed_by_throw_class.ON_THE_RUN | 24.01 | 23.32 |
| nobody_open_share | 30.14 | 29.60 |
| nobody_open_share.split.CHECKDOWN | 12.10 | 11.71 |
| nobody_open_share.split.DESPERATION | 6.47 | 6.41 |
| nobody_open_share.split.THROWAWAY | 4.52 | 4.42 |
| nobody_open_share.split.SACK | 7.04 | 7.06 |
| clean_checkdown_share | 16.29 | 15.36 |
| clean_later_read_share | 17.56 | 18.67 |

### Every acceptance row, gen, seed set 2

| row | U0 | U3 |
|---|---:|---:|
| threat_creation_rate | 67.09 | 66.40 |
| hit_or_sack_rate | 18.13 | 18.15 |
| sack_rate | 7.89 | 7.94 |
| time_to_throw | 2.166 | 2.156 |
| sack_share_of_hit_or_sack | 43.51 | 43.75 |
| qb_hit_on_scramble | 1.92 | 1.76 |
| release_distribution | 2.166 | 2.156 |
| pressured_share_by_release_bin | 93.62 | 93.65 |
| hit_rate_by_release_bin | 10.63 | 10.84 |
| hits_on_aimed_throws_per_dropback | 9.69 | 9.64 |
| first_pressure_seconds | 1.661 | 1.654 |
| first_forcing_seconds | 2.369 | 2.370 |
| first_arrival_seconds | 2.554 | 2.592 |
| first_pressure_origin | n/a | n/a |
| quick_pressure_share_by_origin | 99.73 | 99.74 |
| clean_with_live_won_rep_ticks | 0.00 | 0.00 |
| clean_with_live_won_rep_dropbacks | 0.00 | 0.00 |
| clean_with_live_won_rep_push_ticks | 0.00 | 0.00 |
| throwaway_rate_pressured | 1.94 | 2.09 |
| throwaway_rate_clean | 3.07 | 3.40 |
| scramble_rate | 4.21 | 4.33 |
| scramble_yards | 2.08 | 1.51 |
| by_down_fixed_calls | 8.74 | 8.79 |
| int_per_aimed_throw | 7.55 | 7.40 |
| completion_per_aimed_throw | 38.88 | 39.38 |
| forced_throw_share | 21.70 | 21.40 |
| completion_by_pocket_status | 31.72 | 31.95 |
| qb_season_spread | 4.11 | 4.21 |
| defence_season_spread | 0.78 | 0.00 |
| unblocked_pressures_per_100 | 9.29 | 9.44 |
| unblocked_share_of_hit_or_sack | 13.72 | 13.56 |
| unblocked_men_per_100 | 18.96 | 19.00 |
| pressured_share_2s_no_free_runner | 99.45 | 99.33 |
| quick_share_no_free_runner | 99.67 | 99.70 |
| clean_outs_rate | 16.48 | 16.22 |
| out_of_pocket_rate | 29.07 | 25.90 |
| clean_drill_share | 5.55 | 4.88 |
| situation_end_of_half | 2.10 | 1.90 |
| situation_q1q3_last_two | 2.01 | 2.42 |
| sack_share_of_contacts_in_out | 59.41 | 59.42 |
| coverage_sack_rows | 32.56 | 33.32 |
| sacker_mix.split.interior | 21.62 | 20.94 |
| sacker_mix.split.edge | 42.44 | 42.14 |
| sacker_mix.split.offball | 14.71 | 15.23 |
| sacker_mix.split.db | 21.22 | 21.70 |
| sacker_mix.unsplit.interior | 21.62 | 20.94 |
| multi_channel_share | 55.35 | 54.54 |
| int_per_aimed_by_throw_class.PROGRESSION | 2.41 | 2.30 |
| int_per_aimed_by_throw_class.RANK_PUSHED | 19.92 | 19.75 |
| int_per_aimed_by_throw_class.CHECKDOWN | 3.53 | 3.63 |
| int_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a |
| int_per_aimed_by_throw_class.DESPERATION | 15.23 | 14.30 |
| int_per_aimed_by_throw_class.ON_THE_RUN | 14.19 | 14.02 |
| completion_per_aimed_by_throw_class.PROGRESSION | 42.86 | 44.04 |
| completion_per_aimed_by_throw_class.RANK_PUSHED | 16.80 | 16.59 |
| completion_per_aimed_by_throw_class.CHECKDOWN | 37.19 | 36.85 |
| completion_per_aimed_by_throw_class.CLEAN_EXPIRY | n/a | n/a |
| completion_per_aimed_by_throw_class.DESPERATION | 19.76 | 18.62 |
| completion_per_aimed_by_throw_class.ON_THE_RUN | 26.59 | 26.05 |
| nobody_open_share | 27.22 | 27.05 |
| nobody_open_share.split.CHECKDOWN | 9.58 | 9.27 |
| nobody_open_share.split.DESPERATION | 10.20 | 10.20 |
| nobody_open_share.split.THROWAWAY | 2.31 | 2.53 |
| nobody_open_share.split.SACK | 5.12 | 5.04 |
| clean_checkdown_share | 6.25 | 6.23 |
| clean_later_read_share | 22.58 | 22.37 |

Each of U1, U2 and U3 against U0 on every league and seed set is in the measures file (`differences`).
