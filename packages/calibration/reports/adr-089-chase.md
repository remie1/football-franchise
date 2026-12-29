# ADR-089 the sack fix: the chase, the room and the takeoff

Amendments fnv1a:9585e44f (AM-34); source fingerprint 2def5f88c78ce302; commit c304558e414de03c39f05a52df1993a24fb8aa72. Arms SF0 (pocket-1.s9h), SF1 (the chase and the room), SF2 (the takeoff), SF3 (both, graded). Seeds: the golden seed sets 1 and 2 of both leagues.

## Clauses

- **chase.runsGained** (graded). Filed: runs at the pursuit deadline that gain, per 100 dropbacks without a blitzer, 4 to 7.5. A miss outside 4.0 to 7.5 (real 5.6). **FAIL**
  - flat set 1: SF3: 2.51 (SE 0.09)
  - flat set 1: SF0: 2.08 (SE 0.08)
  - gen set 1: SF3: 1.77 (SE 0.11)
  - gen set 1: SF0: 1.18 (SE 0.08)
  - flat set 2: SF3: 2.55 (SE 0.09)
  - flat set 2: SF0: 2.12 (SE 0.08)
  - gen set 2: SF3: 1.44 (SE 0.09)
  - gen set 2: SF0: 1.05 (SE 0.08)
  - SF3 less SF0, seed set 1: flat 0.43, gen 0.58
- **chase.runMeanGain** (graded). Filed: the mean yards of the runs that gain, without a blitzer, 5.5 to 9. A miss outside 5.5 to 9.0 yards (real 7.3). **PASS**
  - flat set 1: SF3: 11.78 (SE 0.54)
  - flat set 1: SF0: 13.71 (SE 0.84)
  - gen set 1: SF3: 8.16 (SE 0.59)
  - gen set 1: SF0: 9.63 (SE 1.06)
  - flat set 2: SF3: 11.40 (SE 0.52)
  - flat set 2: SF0: 13.74 (SE 0.84)
  - gen set 2: SF3: 8.25 (SE 0.60)
  - gen set 2: SF0: 11.42 (SE 1.34)
  - SF3 less SF0, seed set 1: flat -1.92, gen -1.46
- **chase.outSacks** (graded). Filed: sacks on dropbacks whose escape he won, failed runs included, per 100 dropbacks without a blitzer, at most 2. A miss above 2.0 (real 1.5). **PASS**
  - flat set 1: SF3: 0.43 (SE 0.04)
  - flat set 1: SF0: 4.24 (SE 0.11)
  - gen set 1: SF3: 0.48 (SE 0.05)
  - gen set 1: SF0: 3.16 (SE 0.13)
  - flat set 2: SF3: 0.44 (SE 0.04)
  - flat set 2: SF0: 4.28 (SE 0.11)
  - gen set 2: SF3: 0.43 (SE 0.05)
  - gen set 2: SF0: 3.17 (SE 0.14)
  - SF3 less SF0, seed set 1: flat -3.81, gen -2.68
- **chase.blitzEscapeGap** (graded). Filed: won escapes per 100 dropbacks with a blitzer less without, -3 to 3. A miss outside -3 to +3 (real about -1). **FAIL**
  - flat set 1: SF3: 4.72 (SE 0.35)
  - flat set 1: SF0: 14.97 (SE 0.46)
  - gen set 1: SF3: 4.55 (SE 0.42)
  - gen set 1: SF0: 13.17 (SE 0.51)
  - flat set 2: SF3: 5.27 (SE 0.34)
  - flat set 2: SF0: 15.91 (SE 0.46)
  - gen set 2: SF3: 4.76 (SE 0.42)
  - gen set 2: SF0: 12.51 (SE 0.58)
  - SF3 less SF0, seed set 1: flat -10.25, gen -8.62
- **s9t.noBlitzSacks** (graded). Filed: sacks per 100 dropbacks without a blitzer, 5 to 7.5. A miss outside 5.0 to 7.5 (real 6.0). **PASS**
  - flat set 1: SF3: 6.34 (SE 0.13)
  - flat set 1: SF0: 9.98 (SE 0.16)
  - gen set 1: SF3: 6.48 (SE 0.19)
  - gen set 1: SF0: 9.23 (SE 0.22)
  - flat set 2: SF3: 6.29 (SE 0.13)
  - flat set 2: SF0: 9.88 (SE 0.17)
  - gen set 2: SF3: 6.54 (SE 0.20)
  - gen set 2: SF0: 9.22 (SE 0.26)
  - SF3 less SF0, seed set 1: flat -3.64, gen -2.75

## Graded misses (to the owner by name)

- chase.runsGained: gen set 1 1.77 against runs at the pursuit deadline that gain, per 100 dropbacks without a blitzer, 4 to 7.5
- chase.blitzEscapeGap: gen set 1 4.55 against won escapes per 100 dropbacks with a blitzer less without, -3 to 3

## Shown (never graded)

Rates are per 100 dropbacks. The real figures (R131, R132) are beside their rows. A blitzer is a rusher off the defensive line.

### flat, seed set 1

| measure | SF0 | SF1 | SF2 | SF3 |
|---|---:|---:|---:|---:|
| runs that gain, no blitzer (real 5.6) | 2.08 | 4.44 | 1.50 | 2.51 |
| their mean gain, yd (real 7.3) | 13.71 | 12.11 | 13.85 | 11.78 |
| sacks after a won escape, no blitzer (real 1.5) | 4.24 | 0.52 | 2.94 | 0.43 |
| won escapes with a blitzer less without (real -1) | 14.97 | 14.94 | 5.24 | 4.72 |
| sacks, no blitzer (real 6) | 9.98 | 6.15 | 8.93 | 6.34 |
| sacks, with a blitzer (real 8.3) | 17.36 | 8.49 | 14.21 | 9.92 |
| gaining run yards against MAN (real 8.3) | 22.61 (75) | 20.99 (136) | 24.03 (33) | 18.44 (59) |
| gaining run yards against ZONE (real 6.9) | 12.77 (656) | 13.40 (1913) | 12.84 (406) | 12.23 (932) |
| gaining run yards against MIXED | 19.82 (756) | 15.39 (1131) | 19.92 (397) | 13.96 (465) |
| gaining run yards against NONE | n/a (0) | n/a (0) | n/a (0) | n/a (0) |
| escape rolls before 2.0 s, no blitzer | 8.08 | 8.35 | 4.13 | 4.34 |
| won escapes before 2.0 s, no blitzer | 5.56 | 5.73 | 2.65 | 2.76 |
| escape rolls before 2.0 s, with a blitzer | 27.79 | 28.04 | 10.92 | 10.53 |
| won escapes before 2.0 s, with a blitzer | 20.56 | 20.81 | 7.15 | 6.99 |
| run start yard, ALL, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 1 / 3 / 3 | n/a / n/a / n/a | 1 / 3 / 3 |
| run start at or behind the line, ALL, % (real 9.8) | n/a | 19.8 | n/a | 24.3 |
| run start yard, NO_BLITZ, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 1 / 3 / 3 | n/a / n/a / n/a | -4 / 3 / 3 |
| run start at or behind the line, NO_BLITZ, % (real 9.8) | n/a | 24.3 | n/a | 28.4 |
| run start yard, BLITZ, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 2 / 3 / 4 | n/a / n/a / n/a | 2 / 3 / 3 |
| run start at or behind the line, BLITZ, % (real 9.8) | n/a | 15.8 | n/a | 18.2 |
| first man to reach him, ALL: UNDERNEATH, % (real 44.9) | 66.5 | 47.8 | 67.6 | 51.1 |
| first man to reach him, ALL: RUSHER, % (real 36) | 0.0 | 13.4 | 0.0 | 16.2 |
| first man to reach him, ALL: MAN, % (real 11.2) | 31.0 | 25.2 | 30.0 | 22.1 |
| first man to reach him, ALL: DEEP, % (real 5.1) | 0.6 | 10.2 | 0.9 | 7.6 |
| first man to reach him, ALL: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, ALL: NONE, % | 1.9 | 3.5 | 1.6 | 3.0 |
| first man to reach him, NO_BLITZ: UNDERNEATH, % (real 44.9) | 76.5 | 55.6 | 72.6 | 54.0 |
| first man to reach him, NO_BLITZ: RUSHER, % (real 36) | 0.0 | 15.8 | 0.0 | 18.9 |
| first man to reach him, NO_BLITZ: MAN, % (real 11.2) | 22.2 | 15.1 | 25.6 | 16.8 |
| first man to reach him, NO_BLITZ: DEEP, % (real 5.1) | 0.3 | 11.3 | 0.4 | 8.1 |
| first man to reach him, NO_BLITZ: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, NO_BLITZ: NONE, % | 1.1 | 2.2 | 1.4 | 2.2 |
| first man to reach him, BLITZ: UNDERNEATH, % (real 44.9) | 55.9 | 40.9 | 58.9 | 46.7 |
| first man to reach him, BLITZ: RUSHER, % (real 36) | 0.0 | 11.2 | 0.0 | 12.2 |
| first man to reach him, BLITZ: MAN, % (real 11.2) | 40.3 | 34.1 | 37.6 | 30.1 |
| first man to reach him, BLITZ: DEEP, % (real 5.1) | 0.9 | 9.2 | 1.6 | 6.9 |
| first man to reach him, BLITZ: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, BLITZ: NONE, % | 2.9 | 4.6 | 1.9 | 4.1 |
| nearest rusher to the run's start, ALL, median yd (real 3.11) | 3.45 | 4.23 | 3.06 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, ALL, % (real 1.6 / 21.7 / 46.3) | 2.5 / 17.0 / 35.1 | 1.0 / 15.0 / 23.2 | 4.7 / 12.8 / 49.3 | 2.6 / 8.8 / 27.8 |
| runs with no nearest rusher read, ALL | 0 | 0 | 0 | 0 |
| nearest rusher to the run's start, NO_BLITZ, median yd (real 3.11) | 3.16 | 3.45 | 2.79 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, NO_BLITZ, % (real 1.6 / 21.7 / 46.3) | 4.0 / 18.4 / 43.8 | 1.8 / 15.3 / 26.9 | 5.9 / 15.1 / 56.4 | 3.9 / 11.3 / 33.6 |
| runs with no nearest rusher read, NO_BLITZ | 0 | 0 | 0 | 0 |
| nearest rusher to the run's start, BLITZ, median yd (real 3.11) | 4.23 | 4.23 | 3.16 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, BLITZ, % (real 1.6 / 21.7 / 46.3) | 1.0 / 15.6 / 25.9 | 0.3 / 14.7 / 19.9 | 2.6 / 8.7 / 37.0 | 0.8 / 5.1 / 19.3 |
| runs with no nearest rusher read, BLITZ | 0 | 0 | 0 | 0 |
| timing step's s9t.under2 | 29.26 | 29.19 | 30.39 | 29.92 |
| timing step's s9t.over35 | 7.37 | 8.65 | 7.43 | 9.01 |
| timing step's s9t.firstRead | 0.123 | 0.130 | 0.125 | 0.120 |
| timing step's s9t.noBlitzPressure | 24.55 | 23.82 | 23.68 | 23.10 |
| timing step's s9.blitz.pressure | 21.72 | 21.95 | 17.42 | 16.19 |
| timing step's s9.blitz.p2s | -3.12 | -7.26 | -3.16 | -2.19 |
| timing step's s9t.hitOrSack | 67.88 | 54.04 | 69.80 | 61.22 |

### gen, seed set 1

| measure | SF0 | SF1 | SF2 | SF3 |
|---|---:|---:|---:|---:|
| runs that gain, no blitzer (real 5.6) | 1.18 | 2.96 | 0.73 | 1.77 |
| their mean gain, yd (real 7.3) | 9.63 | 8.55 | 10.00 | 8.16 |
| sacks after a won escape, no blitzer (real 1.5) | 3.16 | 0.52 | 2.28 | 0.48 |
| won escapes with a blitzer less without (real -1) | 13.17 | 13.32 | 4.53 | 4.55 |
| sacks, no blitzer (real 6) | 9.23 | 6.49 | 8.49 | 6.48 |
| sacks, with a blitzer (real 8.3) | 17.34 | 10.41 | 14.94 | 11.76 |
| gaining run yards against MAN (real 8.3) | 22.72 (50) | 18.66 (62) | 18.00 (20) | 9.91 (23) |
| gaining run yards against ZONE (real 6.9) | 8.57 (222) | 10.41 (767) | 8.56 (106) | 9.48 (369) |
| gaining run yards against MIXED | 17.55 (293) | 11.46 (450) | 13.67 (132) | 10.01 (199) |
| gaining run yards against NONE | n/a (0) | n/a (0) | n/a (0) | n/a (0) |
| escape rolls before 2.0 s, no blitzer | 5.77 | 5.74 | 2.62 | 2.74 |
| won escapes before 2.0 s, no blitzer | 4.08 | 3.95 | 1.68 | 1.78 |
| escape rolls before 2.0 s, with a blitzer | 24.13 | 23.92 | 8.11 | 8.20 |
| won escapes before 2.0 s, with a blitzer | 16.65 | 16.82 | 5.08 | 5.38 |
| run start yard, ALL, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 2 / 3 / 3 | n/a / n/a / n/a | -4 / 3 / 3 |
| run start at or behind the line, ALL, % (real 9.8) | n/a | 17.7 | n/a | 28.5 |
| run start yard, NO_BLITZ, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 0 / 3 / 3 | n/a / n/a / n/a | -5 / 2 / 3 |
| run start at or behind the line, NO_BLITZ, % (real 9.8) | n/a | 25.6 | n/a | 36.9 |
| run start yard, BLITZ, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 2 / 3 / 4 | n/a / n/a / n/a | 2 / 3 / 3 |
| run start at or behind the line, BLITZ, % (real 9.8) | n/a | 11.5 | n/a | 17.1 |
| first man to reach him, ALL: UNDERNEATH, % (real 44.9) | 68.1 | 46.0 | 73.4 | 46.5 |
| first man to reach him, ALL: RUSHER, % (real 36) | 0.0 | 13.8 | 0.0 | 20.4 |
| first man to reach him, ALL: MAN, % (real 11.2) | 28.7 | 26.9 | 23.8 | 23.4 |
| first man to reach him, ALL: DEEP, % (real 5.1) | 1.4 | 10.2 | 1.6 | 8.4 |
| first man to reach him, ALL: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, ALL: NONE, % | 1.8 | 3.0 | 1.2 | 1.4 |
| first man to reach him, NO_BLITZ: UNDERNEATH, % (real 44.9) | 79.9 | 55.9 | 81.6 | 48.4 |
| first man to reach him, NO_BLITZ: RUSHER, % (real 36) | 0.0 | 19.6 | 0.0 | 25.8 |
| first man to reach him, NO_BLITZ: MAN, % (real 11.2) | 18.1 | 15.4 | 16.9 | 18.9 |
| first man to reach him, NO_BLITZ: DEEP, % (real 5.1) | 0.9 | 7.7 | 0.9 | 6.4 |
| first man to reach him, NO_BLITZ: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, NO_BLITZ: NONE, % | 1.0 | 1.4 | 0.6 | 0.5 |
| first man to reach him, BLITZ: UNDERNEATH, % (real 44.9) | 57.1 | 38.3 | 60.6 | 43.8 |
| first man to reach him, BLITZ: RUSHER, % (real 36) | 0.0 | 9.4 | 0.0 | 13.0 |
| first man to reach him, BLITZ: MAN, % (real 11.2) | 38.4 | 35.9 | 34.5 | 29.4 |
| first man to reach him, BLITZ: DEEP, % (real 5.1) | 1.9 | 12.1 | 2.6 | 11.0 |
| first man to reach him, BLITZ: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, BLITZ: NONE, % | 2.6 | 4.3 | 2.3 | 2.7 |
| nearest rusher to the run's start, ALL, median yd (real 3.11) | 3.45 | 4.23 | 2.86 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, ALL, % (real 1.6 / 21.7 / 46.3) | 1.1 / 19.0 / 37.9 | 1.0 / 12.7 / 23.2 | 2.5 / 12.3 / 53.0 | 1.3 / 8.4 / 33.7 |
| runs with no nearest rusher read, ALL | 0 | 0 | 0 | 0 |
| nearest rusher to the run's start, NO_BLITZ, median yd (real 3.11) | 3.16 | 3.45 | 2.77 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, NO_BLITZ, % (real 1.6 / 21.7 / 46.3) | 1.8 / 19.7 / 47.4 | 1.9 / 13.5 / 30.1 | 3.7 / 14.5 / 63.1 | 1.5 / 10.8 / 42.3 |
| runs with no nearest rusher read, NO_BLITZ | 0 | 0 | 0 | 0 |
| nearest rusher to the run's start, BLITZ, median yd (real 3.11) | 4.23 | 4.23 | 3.16 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, BLITZ, % (real 1.6 / 21.7 / 46.3) | 0.5 / 18.3 / 29.2 | 0.3 / 12.1 / 17.8 | 0.6 / 8.9 / 37.4 | 1.0 / 5.0 / 22.1 |
| runs with no nearest rusher read, BLITZ | 0 | 0 | 0 | 0 |
| timing step's s9t.under2 | 29.21 | 29.89 | 30.25 | 30.32 |
| timing step's s9t.over35 | 9.48 | 9.97 | 9.30 | 10.29 |
| timing step's s9t.firstRead | 0.135 | 0.124 | 0.129 | 0.127 |
| timing step's s9t.noBlitzPressure | 23.47 | 22.44 | 22.61 | 21.89 |
| timing step's s9.blitz.pressure | 22.85 | 22.64 | 18.81 | 19.06 |
| timing step's s9.blitz.p2s | -1.90 | -5.82 | -1.49 | -0.90 |
| timing step's s9t.hitOrSack | 66.61 | 56.04 | 70.60 | 62.00 |

### flat, seed set 2

| measure | SF0 | SF1 | SF2 | SF3 |
|---|---:|---:|---:|---:|
| runs that gain, no blitzer (real 5.6) | 2.12 | 4.50 | 1.48 | 2.55 |
| their mean gain, yd (real 7.3) | 13.74 | 12.97 | 12.18 | 11.40 |
| sacks after a won escape, no blitzer (real 1.5) | 4.28 | 0.54 | 3.07 | 0.44 |
| won escapes with a blitzer less without (real -1) | 15.91 | 15.81 | 5.46 | 5.27 |
| sacks, no blitzer (real 6) | 9.88 | 6.03 | 9.11 | 6.29 |
| sacks, with a blitzer (real 8.3) | 17.37 | 8.37 | 14.33 | 10.39 |
| gaining run yards against MAN (real 8.3) | 27.47 (76) | 19.48 (129) | 28.14 (29) | 20.52 (50) |
| gaining run yards against ZONE (real 6.9) | 12.50 (712) | 12.91 (2002) | 10.47 (426) | 11.94 (999) |
| gaining run yards against MIXED | 20.89 (769) | 16.28 (1154) | 17.23 (386) | 14.12 (447) |
| gaining run yards against NONE | n/a (0) | n/a (0) | n/a (0) | n/a (0) |
| escape rolls before 2.0 s, no blitzer | 8.13 | 8.30 | 4.39 | 4.35 |
| won escapes before 2.0 s, no blitzer | 5.60 | 5.85 | 2.81 | 2.79 |
| escape rolls before 2.0 s, with a blitzer | 28.84 | 28.81 | 10.60 | 10.71 |
| won escapes before 2.0 s, with a blitzer | 21.40 | 21.55 | 6.90 | 6.82 |
| run start yard, ALL, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 1 / 3 / 3 | n/a / n/a / n/a | 1 / 3 / 3 |
| run start at or behind the line, ALL, % (real 9.8) | n/a | 19.5 | n/a | 24.5 |
| run start yard, NO_BLITZ, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 1 / 3 / 3 | n/a / n/a / n/a | -5 / 3 / 3 |
| run start at or behind the line, NO_BLITZ, % (real 9.8) | n/a | 24.2 | n/a | 29.0 |
| run start yard, BLITZ, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 2 / 3 / 3 | n/a / n/a / n/a | 2 / 3 / 3 |
| run start at or behind the line, BLITZ, % (real 9.8) | n/a | 15.5 | n/a | 18.3 |
| first man to reach him, ALL: UNDERNEATH, % (real 44.9) | 67.6 | 47.3 | 71.4 | 49.8 |
| first man to reach him, ALL: RUSHER, % (real 36) | 0.0 | 14.4 | 0.0 | 17.8 |
| first man to reach him, ALL: MAN, % (real 11.2) | 30.3 | 25.0 | 27.0 | 20.3 |
| first man to reach him, ALL: DEEP, % (real 5.1) | 0.7 | 10.4 | 0.5 | 9.1 |
| first man to reach him, ALL: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, ALL: NONE, % | 1.4 | 2.9 | 1.0 | 3.0 |
| first man to reach him, NO_BLITZ: UNDERNEATH, % (real 44.9) | 78.3 | 54.3 | 75.9 | 52.3 |
| first man to reach him, NO_BLITZ: RUSHER, % (real 36) | 0.0 | 17.8 | 0.0 | 21.1 |
| first man to reach him, NO_BLITZ: MAN, % (real 11.2) | 20.8 | 15.2 | 23.2 | 15.8 |
| first man to reach him, NO_BLITZ: DEEP, % (real 5.1) | 0.3 | 10.4 | 0.5 | 7.9 |
| first man to reach him, NO_BLITZ: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, NO_BLITZ: NONE, % | 0.6 | 2.2 | 0.5 | 2.9 |
| first man to reach him, BLITZ: UNDERNEATH, % (real 44.9) | 56.9 | 41.3 | 64.2 | 46.2 |
| first man to reach him, BLITZ: RUSHER, % (real 36) | 0.0 | 11.4 | 0.0 | 13.2 |
| first man to reach him, BLITZ: MAN, % (real 11.2) | 39.7 | 33.4 | 33.3 | 26.7 |
| first man to reach him, BLITZ: DEEP, % (real 5.1) | 1.1 | 10.5 | 0.5 | 10.8 |
| first man to reach him, BLITZ: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, BLITZ: NONE, % | 2.2 | 3.5 | 2.0 | 3.1 |
| nearest rusher to the run's start, ALL, median yd (real 3.11) | 3.45 | 4.23 | 3.11 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, ALL, % (real 1.6 / 21.7 / 46.3) | 3.0 / 17.4 / 35.8 | 1.0 / 15.3 / 23.5 | 4.4 / 11.3 / 49.2 | 2.9 / 8.3 / 29.2 |
| runs with no nearest rusher read, ALL | 0 | 0 | 0 | 0 |
| nearest rusher to the run's start, NO_BLITZ, median yd (real 3.11) | 3.16 | 3.45 | 2.79 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, NO_BLITZ, % (real 1.6 / 21.7 / 46.3) | 5.0 / 18.8 / 45.4 | 1.8 / 15.2 / 27.8 | 5.9 / 14.3 / 56.9 | 4.1 / 10.2 / 34.9 |
| runs with no nearest rusher read, NO_BLITZ | 0 | 0 | 0 | 0 |
| nearest rusher to the run's start, BLITZ, median yd (real 3.11) | 4.23 | 4.23 | 3.16 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, BLITZ, % (real 1.6 / 21.7 / 46.3) | 0.9 / 15.9 / 26.3 | 0.3 / 15.4 / 19.8 | 2.0 / 6.4 / 36.6 | 1.3 / 5.7 / 21.1 |
| runs with no nearest rusher read, BLITZ | 0 | 0 | 0 | 0 |
| timing step's s9t.under2 | 29.05 | 28.74 | 30.46 | 29.92 |
| timing step's s9t.over35 | 7.50 | 8.80 | 7.72 | 9.16 |
| timing step's s9t.firstRead | 0.136 | 0.127 | 0.119 | 0.124 |
| timing step's s9t.noBlitzPressure | 24.76 | 23.79 | 24.19 | 23.07 |
| timing step's s9.blitz.pressure | 23.02 | 23.18 | 17.13 | 17.92 |
| timing step's s9.blitz.p2s | -3.55 | -7.56 | -2.98 | -1.94 |
| timing step's s9t.hitOrSack | 67.41 | 53.46 | 69.59 | 60.84 |

### gen, seed set 2

| measure | SF0 | SF1 | SF2 | SF3 |
|---|---:|---:|---:|---:|
| runs that gain, no blitzer (real 5.6) | 1.05 | 2.71 | 0.79 | 1.44 |
| their mean gain, yd (real 7.3) | 11.42 | 8.23 | 13.83 | 8.25 |
| sacks after a won escape, no blitzer (real 1.5) | 3.17 | 0.45 | 2.11 | 0.43 |
| won escapes with a blitzer less without (real -1) | 12.51 | 13.18 | 4.73 | 4.76 |
| sacks, no blitzer (real 6) | 9.22 | 6.58 | 8.34 | 6.54 |
| sacks, with a blitzer (real 8.3) | 17.47 | 10.28 | 14.95 | 12.06 |
| gaining run yards against MAN (real 8.3) | 15.14 (37) | 11.65 (46) | 24.05 (21) | 21.00 (12) |
| gaining run yards against ZONE (real 6.9) | 8.84 (191) | 9.37 (710) | 10.43 (121) | 9.15 (294) |
| gaining run yards against MIXED | 19.52 (279) | 12.57 (440) | 21.85 (123) | 9.60 (174) |
| gaining run yards against NONE | n/a (0) | n/a (0) | n/a (0) | n/a (0) |
| escape rolls before 2.0 s, no blitzer | 5.46 | 5.54 | 2.46 | 2.52 |
| won escapes before 2.0 s, no blitzer | 3.88 | 3.74 | 1.55 | 1.55 |
| escape rolls before 2.0 s, with a blitzer | 23.64 | 23.81 | 8.20 | 8.04 |
| won escapes before 2.0 s, with a blitzer | 15.82 | 16.31 | 4.89 | 4.95 |
| run start yard, ALL, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 2 / 3 / 3 | n/a / n/a / n/a | -4 / 3 / 3 |
| run start at or behind the line, ALL, % (real 9.8) | n/a | 16.7 | n/a | 27.6 |
| run start yard, NO_BLITZ, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 0 / 3 / 3 | n/a / n/a / n/a | -5 / 3 / 3 |
| run start at or behind the line, NO_BLITZ, % (real 9.8) | n/a | 25.2 | n/a | 35.2 |
| run start yard, BLITZ, quartiles (real 2 / 5 / 9) | n/a / n/a / n/a | 2 / 3 / 4 | n/a / n/a / n/a | 2 / 3 / 3 |
| run start at or behind the line, BLITZ, % (real 9.8) | n/a | 10.3 | n/a | 16.8 |
| first man to reach him, ALL: UNDERNEATH, % (real 44.9) | 68.5 | 48.4 | 74.5 | 45.5 |
| first man to reach him, ALL: RUSHER, % (real 36) | 0.0 | 12.3 | 0.0 | 21.0 |
| first man to reach him, ALL: MAN, % (real 11.2) | 28.6 | 27.6 | 22.6 | 23.3 |
| first man to reach him, ALL: DEEP, % (real 5.1) | 1.2 | 8.8 | 1.0 | 7.1 |
| first man to reach him, ALL: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, ALL: NONE, % | 1.8 | 3.0 | 1.9 | 3.1 |
| first man to reach him, NO_BLITZ: UNDERNEATH, % (real 44.9) | 81.6 | 57.2 | 79.8 | 46.7 |
| first man to reach him, NO_BLITZ: RUSHER, % (real 36) | 0.0 | 18.1 | 0.0 | 27.8 |
| first man to reach him, NO_BLITZ: MAN, % (real 11.2) | 17.0 | 16.2 | 18.3 | 17.5 |
| first man to reach him, NO_BLITZ: DEEP, % (real 5.1) | 0.8 | 7.5 | 0.8 | 6.2 |
| first man to reach him, NO_BLITZ: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, NO_BLITZ: NONE, % | 0.5 | 1.1 | 1.2 | 1.8 |
| first man to reach him, BLITZ: UNDERNEATH, % (real 44.9) | 56.3 | 41.7 | 66.4 | 43.7 |
| first man to reach him, BLITZ: RUSHER, % (real 36) | 0.0 | 7.9 | 0.0 | 11.3 |
| first man to reach him, BLITZ: MAN, % (real 11.2) | 39.2 | 36.2 | 29.2 | 31.5 |
| first man to reach him, BLITZ: DEEP, % (real 5.1) | 1.5 | 9.8 | 1.5 | 8.4 |
| first man to reach him, BLITZ: OTHER, % (real 2.8) | 0.0 | 0.0 | 0.0 | 0.0 |
| first man to reach him, BLITZ: NONE, % | 3.0 | 4.4 | 2.9 | 5.0 |
| nearest rusher to the run's start, ALL, median yd (real 3.11) | 4.21 | 4.23 | 2.84 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, ALL, % (real 1.6 / 21.7 / 46.3) | 0.8 / 17.6 / 37.4 | 0.3 / 12.7 / 21.6 | 2.2 / 10.2 / 53.7 | 0.9 / 5.7 / 32.3 |
| runs with no nearest rusher read, ALL | 0 | 0 | 0 | 0 |
| nearest rusher to the run's start, NO_BLITZ, median yd (real 3.11) | 3.16 | 3.45 | 2.77 | 3.16 |
| nearest rusher within 1 / 2 / 3 yd, NO_BLITZ, % (real 1.6 / 21.7 / 46.3) | 1.5 / 16.4 / 47.0 | 0.7 / 11.7 / 27.9 | 3.1 / 11.3 / 63.7 | 0.6 / 6.2 / 40.2 |
| runs with no nearest rusher read, NO_BLITZ | 0 | 0 | 0 | 0 |
| nearest rusher to the run's start, BLITZ, median yd (real 3.11) | 4.23 | 4.23 | 3.16 | 3.22 |
| nearest rusher within 1 / 2 / 3 yd, BLITZ, % (real 1.6 / 21.7 / 46.3) | 0.1 / 18.7 / 28.5 | 0.0 / 13.5 / 16.8 | 0.9 / 8.5 / 38.6 | 1.3 / 5.0 / 21.0 |
| runs with no nearest rusher read, BLITZ | 0 | 0 | 0 | 0 |
| timing step's s9t.under2 | 29.48 | 29.59 | 30.45 | 30.27 |
| timing step's s9t.over35 | 9.86 | 10.68 | 9.82 | 10.78 |
| timing step's s9t.firstRead | 0.141 | 0.122 | 0.120 | 0.117 |
| timing step's s9t.noBlitzPressure | 22.19 | 22.04 | 21.88 | 21.36 |
| timing step's s9.blitz.pressure | 24.23 | 23.04 | 20.09 | 20.57 |
| timing step's s9.blitz.p2s | -3.90 | -7.08 | -2.49 | -1.86 |
| timing step's s9t.hitOrSack | 67.31 | 56.49 | 69.59 | 62.18 |

Each arm's judgment rows are in the measures file (`arms.*.metrics`).
