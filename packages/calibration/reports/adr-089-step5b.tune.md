# ADR-089 relocated step 5b: the tune round (AM-24)

Filing fnv1a:9a1c90e9; amendments at 5b fnv1a:c671c14b; fingerprint 31d93c6501f67e9b; commits d41db28622547dbae4960ddef1d9d0f6f689cfe4; node v22.23.5; caller v7.

The round plays JF's tree on shape L at R = 3 to 10 with every distance piece on (T3 to T10), a man in his block timed from his pace (PACE), both leagues, both seed sets. AM-23's records (reports/adr-089-step5b.distance.md, reports/adr-089-step5b.distance.json) are final and untouched. Nothing here is graded against a band: the pick reads the pressured-by-release curve on the new count, generated league, seed set 1 deciding.

## The fitted dials

- F0 (extra yards under PACE): -0.53125 (step 5 of 5; the engaged moment's median distance 2.30 yd against 2.3).
- F2 (the felt horizon): 0.9 s, new count loss 0.0110 (every distinct value played: 0.5 0.2610, 0.6 0.2510, 0.7 0.1964, 0.8 0.0867, 0.9 0.0110, 1 0.0213, 1.1 0.0233, 1.2 0.0217, 1.3 0.0216, 1.4 0.0216, 1.5 0.0216). For information, the physical count re-read from F0's stream picks 0.75.
- F1 (the cone's free base) is AM-23's, 87.5 (reports/adr-089-step5b.distance.f1.json).

## Faults

None.

## The pick

- the new count's loss, generated league seed set 1 (deciding): T6 0.0089, T8 0.0110, T7 0.0138, T5 0.0174, T9 0.0218, T4 0.0501, T3 0.0773, T10 0.3087; winner T6
- beside, deciding nothing: AM-23's V9 0.1515 and V8 0.1666, the first pass's L:R=8 0.0813, S's best (theta 7) 0.2218 (gen set 1)

| arm | R | new count loss gen 1 / 2 | flat 1 / 2 | physical loss gen 1 | hit or sack per pressured % | sacks per 100 | engaged distance yd (2.3) | engaged % (59) | pressure per 100 | first pressure s (2.5) | under-center flag at 0.5 s % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| T3 | 3 | 0.0773 / n/a | 0.0841 / 0.0827 | 0.1625 | 65.4 | 4.72 | 0.00 | 2.1 | 36.4 | 2.0 | 0.0 |
| T4 | 4 | 0.0501 / 0.0384 | n/a / 0.0696 | 0.1602 | 61.2 | 3.97 | 2.20 | 4.2 | 30.7 | 2.0 | 0.0 |
| T5 | 5 | 0.0174 / 0.0255 | 0.3595 / 0.3673 | 0.1601 | 53.4 | 3.43 | 2.40 | 7.3 | 26.0 | 2.0 | 0.0 |
| T6 | 6 | 0.0089 / 0.0086 | 0.3900 / 0.0944 | 0.1611 | 48.5 | 3.05 | 2.40 | 10.3 | 22.4 | 2.5 | 0.0 |
| T7 | 7 | 0.0138 / 0.0059 | 0.1829 / 0.4111 | 0.1615 | 43.3 | 2.91 | 2.40 | 14.0 | 19.8 | 2.5 | 0.0 |
| T8 | 8 | 0.0110 / 0.0146 | 0.2415 / n/a | 0.1629 | 39.8 | 2.79 | 2.40 | 18.3 | 17.7 | 2.5 | 0.0 |
| T9 | 9 | 0.0218 / 0.0230 | 0.1989 / n/a | 0.1644 | 38.0 | 2.63 | 2.40 | 22.6 | 15.8 | 2.5 | 0.0 |
| T10 | 10 | 0.3087 / 0.0410 | n/a / n/a | 0.1639 | 37.1 | 2.60 | 2.40 | 23.8 | 14.6 | 2.5 | 0.0 |
| real | | | | | 48.8 | 6.56 | 2.3 | 59 | 33.8 | 2.5 | |

## Readers: T3 (generated league, seed set 1)

F0's target: the engaged moment's median distance 0.00 yd against 2.3.

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 36.4 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 37.0 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 2.0 (1.5 to 2.5) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 0.0 / 2.4 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 2.1 | 59 |
| sacks per 100 dropbacks | 4.72 | 6.56 |
| hit or sack per pressured dropback % | 65.4 | 48.8 |
| time to throw, mean / median s | 2.06 / 2.25 | (the release curve below) |
| the physical count by release bin % | 40.1 / 90.4 / 97.7 / 98.5 / 99.7 / 100.0 / 100.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 8.5 / 54.2 / 59.8 / 56.6 / 79.2 / 70.0 / 100.0 | (the new count has no real curve) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): blocked man in his lap (n 21): ball out / stay / step up / give ground / slide % | 43 / 57 / 0 / 0 / 0 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 0.0 / 57.1 / 0.0 / n/a / 20.3 (n 2/7/1/0/1702) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): the same, blocked man % | 0.0 / 0.0 / 3.8 / 1.8 / n/a (n 10/52/131/20206/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 2.46 / 0.03 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 0.0 (n 6518) / 0.0 (n 22949) | (watch) |
| the cone's share of looks % | 37.6 of 219040 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.490 / 0.408, 0.083 (892 / 9105; middle 639, no look 0) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

Fix 4: the moves rows read as the real script reads them.

| reading | sim | real |
|---|---:|---:|
| set frames (at 1.5 s on, under 0.75 yd since the last, ball not out within 0.5 s); P(move) % | 1012; 17.4 | 2.8 |
| P(move), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd (no blocked man within 6) % | n/a / n/a / n/a / n/a / n/a (n 0/0/0/0/0) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man (no free man within 6) % | 12.2 / 0.0 / 0.0 / n/a / n/a (n 41/246/406/0/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| blocked man within 3 yd of a set QB (n 568): ball out / of the rest stay / step up / give ground / slide % | 90 / 64 / 5 / 22 / 8 | 45 / 42 / 29 / 22 / 7 |
| the engaged pressure moment, an5's own population (n 229): the same | 95 / 58 / 0 / 42 / 0 | 45 / 42 / 29 / 22 / 7 |
| set frames with nothing to read a move from, left out | 9 | |

## Readers: T4 (generated league, seed set 1)

F0's target: the engaged moment's median distance 2.20 yd against 2.3.

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 30.7 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 30.2 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 2.0 (2.0 to 2.5) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.2 / 2.5 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 4.2 | 59 |
| sacks per 100 dropbacks | 3.97 | 6.56 |
| hit or sack per pressured dropback % | 61.2 | 48.8 |
| time to throw, mean / median s | 2.09 / 2.27 | (the release curve below) |
| the physical count by release bin % | 33.4 / 90.1 / 98.0 / 97.7 / 100.0 / 100.0 / 100.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.5 / 42.7 / 48.6 / 47.6 / 73.7 / 61.8 / 100.0 | (the new count has no real curve) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): blocked man in his lap (n 31): ball out / stay / step up / give ground / slide % | 39 / 52 / 0 / 6 / 3 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 50.0 / 50.0 / 0.0 / n/a / 20.7 (n 4/12/2/0/1655) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): the same, blocked man % | 20.0 / 1.4 / 4.5 / 1.8 / n/a (n 15/70/179/20110/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 1.20 / 0.08 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 0.0 (n 6488) / 0.0 (n 22810) | (watch) |
| the cone's share of looks % | 37.7 of 217430 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.473 / 0.391, 0.082 (682 / 7695; middle 529, no look 0) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

Fix 4: the moves rows read as the real script reads them.

| reading | sim | real |
|---|---:|---:|
| set frames (at 1.5 s on, under 0.75 yd since the last, ball not out within 0.5 s); P(move) % | 1379; 15.6 | 2.8 |
| P(move), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd (no blocked man within 6) % | n/a / n/a / n/a / n/a / n/a (n 0/0/0/0/0) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man (no free man within 6) % | 15.4 / 0.0 / 0.0 / n/a / n/a (n 65/402/555/0/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| blocked man within 3 yd of a set QB (n 805): ball out / of the rest stay / step up / give ground / slide % | 89 / 62 / 3 / 27 / 8 | 45 / 42 / 29 / 22 / 7 |
| the engaged pressure moment, an5's own population (n 375): the same | 95 / 22 / 11 / 67 / 0 | 45 / 42 / 29 / 22 / 7 |
| set frames with nothing to read a move from, left out | 17 | |

## Readers: T5 (generated league, seed set 1)

F0's target: the engaged moment's median distance 2.40 yd against 2.3.

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 26.0 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 24.4 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 2.0 (1.5 to 2.5) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.4 / 2.6 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 7.3 | 59 |
| sacks per 100 dropbacks | 3.43 | 6.56 |
| hit or sack per pressured dropback % | 53.4 | 48.8 |
| time to throw, mean / median s | 2.10 / 2.27 | (the release curve below) |
| the physical count by release bin % | 28.6 / 89.8 / 97.9 / 97.8 / 99.7 / 100.0 / 100.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.3 / 30.5 / 42.2 / 42.7 / 65.5 / 68.6 / 100.0 | (the new count has no real curve) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): blocked man in his lap (n 35): ball out / stay / step up / give ground / slide % | 26 / 71 / 0 / 3 / 0 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 66.7 / 33.3 / 0.0 / n/a / 19.0 (n 3/12/1/0/1654) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): the same, blocked man % | 4.3 / 2.6 / 3.1 / 1.6 / n/a (n 23/77/194/20089/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 0.80 / 0.07 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 0.0 (n 6544) / 0.0 (n 22806) | (watch) |
| the cone's share of looks % | 37.6 of 217069 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.522 / 0.390, 0.132 (449 / 6681; middle 449, no look 0) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

Fix 4: the moves rows read as the real script reads them.

| reading | sim | real |
|---|---:|---:|
| set frames (at 1.5 s on, under 0.75 yd since the last, ball not out within 0.5 s); P(move) % | 1604; 14.2 | 2.8 |
| P(move), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd (no blocked man within 6) % | n/a / n/a / n/a / n/a / n/a (n 0/0/0/0/0) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man (no free man within 6) % | 12.7 / 0.0 / 0.0 / n/a / n/a (n 71/509/649/0/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| blocked man within 3 yd of a set QB (n 942): ball out / of the rest stay / step up / give ground / slide % | 90 / 63 / 7 / 24 / 5 | 45 / 42 / 29 / 22 / 7 |
| the engaged pressure moment, an5's own population (n 554): the same | 97 / 26 / 0 / 63 / 11 | 45 / 42 / 29 / 22 / 7 |
| set frames with nothing to read a move from, left out | 14 | |

## Readers: T6 (generated league, seed set 1)

F0's target: the engaged moment's median distance 2.40 yd against 2.3.

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 22.4 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 20.4 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 2.5 (1.5 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.4 / 2.8 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 10.3 | 59 |
| sacks per 100 dropbacks | 3.05 | 6.56 |
| hit or sack per pressured dropback % | 48.5 | 48.8 |
| time to throw, mean / median s | 2.11 / 2.27 | (the release curve below) |
| the physical count by release bin % | 25.2 / 89.7 / 98.1 / 97.3 / 100.0 / 100.0 / 100.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.2 / 23.9 / 34.5 / 36.9 / 59.0 / 66.9 / 100.0 | (the new count has no real curve) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): blocked man in his lap (n 47): ball out / stay / step up / give ground / slide % | 34 / 62 / 0 / 4 / 0 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 66.7 / 18.8 / 0.0 / 0.0 / 20.0 (n 3/16/1/1/1628) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): the same, blocked man % | 4.8 / 0.0 / 3.7 / 1.7 / n/a (n 21/101/191/20034/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 0.69 / 0.10 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 0.0 (n 6450) / 0.0 (n 22719) | (watch) |
| the cone's share of looks % | 37.8 of 215000 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.528 / 0.385, 0.143 (363 / 5751; middle 377, no look 0) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

Fix 4: the moves rows read as the real script reads them.

| reading | sim | real |
|---|---:|---:|
| set frames (at 1.5 s on, under 0.75 yd since the last, ball not out within 0.5 s); P(move) % | 1746; 12.9 | 2.8 |
| P(move), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd (no blocked man within 6) % | n/a / n/a / n/a / n/a / n/a (n 0/0/0/0/0) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man (no free man within 6) % | 15.3 / 0.0 / 0.0 / n/a / n/a (n 85/605/699/0/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| blocked man within 3 yd of a set QB (n 1116): ball out / of the rest stay / step up / give ground / slide % | 91 / 66 / 5 / 26 / 3 | 45 / 42 / 29 / 22 / 7 |
| the engaged pressure moment, an5's own population (n 670): the same | 96 / 23 / 19 / 58 / 0 | 45 / 42 / 29 / 22 / 7 |
| set frames with nothing to read a move from, left out | 17 | |

## Readers: T7 (generated league, seed set 1)

F0's target: the engaged moment's median distance 2.40 yd against 2.3.

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 19.8 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 17.9 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 2.5 (1.5 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.4 / 3.0 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 14.0 | 59 |
| sacks per 100 dropbacks | 2.91 | 6.56 |
| hit or sack per pressured dropback % | 43.3 | 48.8 |
| time to throw, mean / median s | 2.13 / 2.27 | (the release curve below) |
| the physical count by release bin % | 22.5 / 88.9 / 98.4 / 97.5 / 99.8 / 100.0 / 100.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.3 / 20.8 / 26.8 / 31.9 / 55.2 / 59.5 / 100.0 | (the new count has no real curve) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): blocked man in his lap (n 53): ball out / stay / step up / give ground / slide % | 28 / 66 / 0 / 6 / 0 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 20.0 / 41.7 / 50.0 / n/a / 19.4 (n 5/12/4/0/1634) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): the same, blocked man % | 10.3 / 0.9 / 4.3 / 1.6 / n/a (n 29/112/231/20025/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 0.83 / 0.11 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 0.0 (n 6484) / 0.0 (n 22749) | (watch) |
| the cone's share of looks % | 37.9 of 215602 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.542 / 0.376, 0.166 (322 / 5090; middle 346, no look 0) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

Fix 4: the moves rows read as the real script reads them.

| reading | sim | real |
|---|---:|---:|
| set frames (at 1.5 s on, under 0.75 yd since the last, ball not out within 0.5 s); P(move) % | 1971; 10.3 | 2.8 |
| P(move), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd (no blocked man within 6) % | n/a / n/a / n/a / n/a / n/a (n 0/0/0/0/0) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man (no free man within 6) % | 19.7 / 0.0 / 0.0 / n/a / n/a (n 76/704/854/0/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| blocked man within 3 yd of a set QB (n 1232): ball out / of the rest stay / step up / give ground / slide % | 93 / 66 / 4 / 28 / 2 | 45 / 42 / 29 / 22 / 7 |
| the engaged pressure moment, an5's own population (n 810): the same | 97 / 8 / 17 / 75 / 0 | 45 / 42 / 29 / 22 / 7 |
| set frames with nothing to read a move from, left out | 19 | |

## Readers: T8 (generated league, seed set 1)

F0's target: the engaged moment's median distance 2.40 yd against 2.3.

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 17.7 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 16.0 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 2.5 (1.5 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.4 / 3.0 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 18.3 | 59 |
| sacks per 100 dropbacks | 2.79 | 6.56 |
| hit or sack per pressured dropback % | 39.8 | 48.8 |
| time to throw, mean / median s | 2.14 / 2.27 | (the release curve below) |
| the physical count by release bin % | 19.9 / 88.7 / 98.2 / 97.3 / 100.0 / 100.0 / 100.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.3 / 19.7 / 20.0 / 27.5 / 47.1 / 56.1 / 75.0 | (the new count has no real curve) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): blocked man in his lap (n 57): ball out / stay / step up / give ground / slide % | 40 / 53 / 2 / 4 / 2 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 57.1 / 35.7 / 50.0 / 0.0 / 19.4 (n 7/14/2/1/1626) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): the same, blocked man % | 13.3 / 1.4 / 3.0 / 1.6 / n/a (n 30/138/266/20068/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 0.82 / 0.13 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 0.0 (n 6440) / 0.0 (n 22725) | (watch) |
| the cone's share of looks % | 37.9 of 215229 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.558 / 0.379, 0.179 (284 / 4538; middle 296, no look 0) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

Fix 4: the moves rows read as the real script reads them.

| reading | sim | real |
|---|---:|---:|
| set frames (at 1.5 s on, under 0.75 yd since the last, ball not out within 0.5 s); P(move) % | 2158; 9.0 | 2.8 |
| P(move), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd (no blocked man within 6) % | n/a / n/a / n/a / n/a / n/a (n 0/0/0/0/0) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man (no free man within 6) % | 18.6 / 0.0 / 0.0 / n/a / n/a (n 86/799/976/0/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| blocked man within 3 yd of a set QB (n 1366): ball out / of the rest stay / step up / give ground / slide % | 93 / 69 / 3 / 26 / 2 | 45 / 42 / 29 / 22 / 7 |
| the engaged pressure moment, an5's own population (n 937): the same | 97 / 31 / 6 / 63 / 0 | 45 / 42 / 29 / 22 / 7 |
| set frames with nothing to read a move from, left out | 14 | |

## Readers: T9 (generated league, seed set 1)

F0's target: the engaged moment's median distance 2.40 yd against 2.3.

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 15.8 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 14.7 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 2.5 (1.5 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.4 / 3.0 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 22.6 | 59 |
| sacks per 100 dropbacks | 2.63 | 6.56 |
| hit or sack per pressured dropback % | 38.0 | 48.8 |
| time to throw, mean / median s | 2.14 / 2.27 | (the release curve below) |
| the physical count by release bin % | 17.9 / 88.5 / 98.3 / 97.7 / 100.0 / 100.0 / 100.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.5 / 19.7 / 14.8 / 23.6 / 42.7 / 54.3 / 75.0 | (the new count has no real curve) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): blocked man in his lap (n 68): ball out / stay / step up / give ground / slide % | 43 / 53 / 1 / 1 / 1 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 66.7 / 35.3 / n/a / 0.0 / 19.0 (n 6/17/0/1/1609) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): the same, blocked man % | 11.5 / 0.6 / 3.1 / 1.6 / n/a (n 26/164/260/20006/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 0.94 / 0.14 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 0.0 (n 6378) / 0.0 (n 22661) | (watch) |
| the cone's share of looks % | 37.8 of 213493 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.544 / 0.373, 0.170 (243 / 4085; middle 246, no look 0) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

Fix 4: the moves rows read as the real script reads them.

| reading | sim | real |
|---|---:|---:|
| set frames (at 1.5 s on, under 0.75 yd since the last, ball not out within 0.5 s); P(move) % | 2306; 7.9 | 2.8 |
| P(move), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd (no blocked man within 6) % | 100.0 / n/a / n/a / n/a / n/a (n 1/0/0/0/0) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man (no free man within 6) % | 20.0 / 0.0 / 0.0 / n/a / n/a (n 95/906/1036/0/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| blocked man within 3 yd of a set QB (n 1506): ball out / of the rest stay / step up / give ground / slide % | 93 / 66 / 6 / 26 / 2 | 45 / 42 / 29 / 22 / 7 |
| the engaged pressure moment, an5's own population (n 1036): the same | 96 / 25 / 15 / 58 / 3 | 45 / 42 / 29 / 22 / 7 |
| set frames with nothing to read a move from, left out | 22 | |

## Readers: T10 (generated league, seed set 1)

F0's target: the engaged moment's median distance 2.40 yd against 2.3.

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 14.6 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 14.2 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 2.5 (1.5 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.4 / 3.1 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 23.8 | 59 |
| sacks per 100 dropbacks | 2.60 | 6.56 |
| hit or sack per pressured dropback % | 37.1 | 48.8 |
| time to throw, mean / median s | 2.14 / 2.27 | (the release curve below) |
| the physical count by release bin % | 16.5 / 87.8 / 97.9 / 97.5 / 100.0 / 100.0 / 100.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.5 / 20.3 / 11.5 / 22.2 / 35.4 / 47.1 / 0.0 | (the new count has no real curve) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): blocked man in his lap (n 59): ball out / stay / step up / give ground / slide % | 41 / 53 / 3 / 3 / 0 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 100.0 / 46.2 / 0.0 / 0.0 / 19.9 (n 2/13/1/1/1604) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| AM-23's rows (set to 0.05 yd, a move 0.5 yd): the same, blocked man % | 14.3 / 1.3 / 2.4 / 1.6 / n/a (n 28/153/292/19973/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 0.86 / 0.13 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 0.0 (n 6302) / 0.0 (n 22700) | (watch) |
| the cone's share of looks % | 37.7 of 212872 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.538 / 0.368, 0.171 (221 / 3805; middle 197, no look 0) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

Fix 4: the moves rows read as the real script reads them.

| reading | sim | real |
|---|---:|---:|
| set frames (at 1.5 s on, under 0.75 yd since the last, ball not out within 0.5 s); P(move) % | 2401; 6.4 | 2.8 |
| P(move), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd (no blocked man within 6) % | n/a / n/a / n/a / n/a / n/a (n 0/0/0/0/0) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man (no free man within 6) % | 18.5 / 0.1 / 0.0 / n/a / n/a (n 92/954/1131/0/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| blocked man within 3 yd of a set QB (n 1459): ball out / of the rest stay / step up / give ground / slide % | 93 / 69 / 6 / 23 / 1 | 45 / 42 / 29 / 22 / 7 |
| the engaged pressure moment, an5's own population (n 1008): the same | 97 / 37 / 13 / 50 / 0 | 45 / 42 / 29 / 22 / 7 |
| set frames with nothing to read a move from, left out | 18 | |

