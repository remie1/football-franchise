# ADR-089 relocated step 5b: the distance pass (AM-23)

Filing fnv1a:9a1c90e9; amendments at 5b fnv1a:53a43313; fingerprint 1e7e0e55c921a6d2; commits 64d29f3804b2f70689f9b6dec6431ad3ffefced6; node v22.23.5; caller v7.

The pass plays JF's tree on shape L at R = 4 to 10 and 12 with every distance piece on (V4 to V12), and the pieces alone at R = 8 (VC, VP, VQ), both leagues, both seed sets. The first pass's records (reports/adr-089-step5b.first-pass.json, reports/adr-089-step5b.first-pass.md) are final and untouched. Nothing here is graded against a band: the pick reads the pressured-by-release curve on the new count, generated league, seed set 1 deciding (AM-23 pick).

## The fitted dials

- F1 (the cone's free base): 87.5 (step 3 of 8, OUTSIDE minus INSIDE 0.128 s against 0.25; stopped by bracket; THE BOUND WAS REACHED (high): the cone cannot give 0.25 s within [0, 100], which goes to the owner).
- F2 (the felt horizon): 0.55 s (by the re-read; the re-read picked 0.55, VF2's loss 0.0540, VF3 at 0.5 0.0540).

## Faults

None.

## The pick and the rows

- the new count's loss, generated league seed set 1 (deciding): V9 0.1515, V8 0.1666, V12 0.2250, V7 0.2338, V6 0.2629, V10 0.2691, V4 0.2763, V5 0.3246; winner V9
- beside, deciding nothing: S's best from the first pass (theta 7) 0.2218, the first pass's L:R=8 0.0813 (gen set 1)
- V4 (R 4): new count loss gen 0.2763 / 0.3037, flat 0.4112 / 0.4244; physical loss gen 0.1250 / 0.1443
- V5 (R 5): new count loss gen 0.3246 / 0.2125, flat 0.2551 / 0.2559; physical loss gen 0.1562 / 0.1337
- V6 (R 6): new count loss gen 0.2629 / 0.1619, flat 0.2032 / 0.2224; physical loss gen 0.1185 / 0.1144
- V7 (R 7): new count loss gen 0.2338 / 0.1021, flat 0.2722 / 0.1696; physical loss gen 0.1215 / 0.1045
- V8 (R 8): new count loss gen 0.1666 / 0.0956, flat 0.2863 / 0.1597; physical loss gen 0.1086 / 0.0934
- V9 (R 9): new count loss gen 0.1515 / 0.2002, flat 0.2316 / 0.1736; physical loss gen 0.0923 / 0.0917
- V10 (R 10): new count loss gen 0.2691 / 0.1768, flat 0.2595 / 0.1880; physical loss gen 0.0735 / 0.0737
- V12 (R 12): new count loss gen 0.2250 / 0.2168, flat 0.2578 / 0.3036; physical loss gen 0.0603 / 0.0541
- VC (R 8): new count loss gen 0.0902 / 0.1131, flat 0.4095 / 0.3844; physical loss gen 0.2990 / 0.3009
- VP (R 8): new count loss gen 0.1367 / 0.1509, flat 0.5744 / 0.3972; physical loss gen 0.0412 / 0.0538
- VQ (R 8): new count loss gen 0.2035 / 0.1275, flat 0.3779 / 0.2282; physical loss gen 0.1147 / 0.0979

## Readers: V4 (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 42.8 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 30.4 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 2.0 (0.0 to 2.5) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.9 / 2.5 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 45.6 | 59 |
| sacks per 100 dropbacks | 4.42 | 6.56 |
| hit or sack per pressured dropback % | 46.1 | 48.8 |
| time to throw, mean / median s | 2.10 / 2.27 | (the release curve below) |
| the physical count by release bin % | 23.5 / 61.9 / 77.5 / 70.8 / 79.9 / 63.7 / 100.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.4 / 43.2 / 53.6 / 46.0 / 53.2 / 34.7 / 38.1 | (the new count has no real curve) |
| blocked man in his lap (n 32): ball out / stay / step up / give ground / slide % | 56 / 19 / 6 / 13 / 6 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 83.3 / 58.8 / 0.0 / n/a / 17.1 (n 6/17/1/0/1530) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | 63.6 / 15.5 / 33.8 / 1.4 / n/a (n 11/97/222/19593/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 1.64 / 2.14 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 27.4 (n 6398) / 0.0 (n 22294) | (watch) |
| the cone's share of looks % | 37.2 of 192358 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.504 / 0.389, 0.115 (415 / 6544; middle 467, no look 4686) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

## Readers: V5 (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 39.2 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 24.7 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 2.0 (0.0 to 2.5) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.9 / 2.7 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 52.2 | 59 |
| sacks per 100 dropbacks | 4.01 | 6.56 |
| hit or sack per pressured dropback % | 36.7 | 48.8 |
| time to throw, mean / median s | 2.12 / 2.27 | (the release curve below) |
| the physical count by release bin % | 17.4 / 51.2 / 74.1 / 68.4 / 72.0 / 63.3 / 70.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.4 / 32.1 / 44.8 / 39.5 / 45.6 / 36.7 / 15.0 | (the new count has no real curve) |
| blocked man in his lap (n 30): ball out / stay / step up / give ground / slide % | 50 / 33 / 3 / 13 / 0 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 100.0 / 22.2 / 0.0 / n/a / 17.6 (n 1/9/1/0/1537) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | 38.5 / 14.3 / 34.3 / 1.5 / n/a (n 13/77/245/19481/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 1.26 / 2.17 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 28.1 (n 6313) / 0.0 (n 22218) | (watch) |
| the cone's share of looks % | 37.2 of 190396 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.492 / 0.389, 0.103 (325 / 5706; middle 408, no look 4609) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

## Readers: V6 (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 37.3 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 21.1 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 1.5 (0.0 to 2.5) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.9 / 2.8 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 57.8 | 59 |
| sacks per 100 dropbacks | 3.84 | 6.56 |
| hit or sack per pressured dropback % | 31.5 | 48.8 |
| time to throw, mean / median s | 2.14 / 2.27 | (the release curve below) |
| the physical count by release bin % | 13.8 / 42.4 / 69.4 / 65.5 / 70.5 / 61.8 / 77.8 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.4 / 25.5 / 38.8 / 34.9 / 38.3 / 32.6 / 18.5 | (the new count has no real curve) |
| blocked man in his lap (n 49): ball out / stay / step up / give ground / slide % | 55 / 27 / 8 / 10 / 0 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 50.0 / 47.1 / 0.0 / 0.0 / 16.4 (n 6/17/1/2/1547) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | 33.3 / 22.4 / 33.9 / 1.4 / n/a (n 18/98/280/19332/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 1.31 / 2.28 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 27.8 (n 6341) / 0.0 (n 22008) | (watch) |
| the cone's share of looks % | 37.2 of 189391 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.507 / 0.384, 0.123 (221 / 5206; middle 364, no look 4658) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

## Readers: V7 (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 35.4 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 18.5 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 1.5 (0.0 to 2.5) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.9 / 3.0 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 63.7 | 59 |
| sacks per 100 dropbacks | 3.76 | 6.56 |
| hit or sack per pressured dropback % | 26.7 | 48.8 |
| time to throw, mean / median s | 2.16 / 2.27 | (the release curve below) |
| the physical count by release bin % | 12.8 / 33.2 / 64.9 / 63.5 / 66.7 / 57.9 / 70.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.6 / 22.2 / 30.6 / 30.2 / 35.9 / 27.5 / 16.7 | (the new count has no real curve) |
| blocked man in his lap (n 55): ball out / stay / step up / give ground / slide % | 67 / 16 / 5 / 11 / 0 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 60.0 / 62.5 / 0.0 / 0.0 / 15.9 (n 5/16/2/2/1555) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | 50.0 / 13.7 / 39.7 / 1.3 / n/a (n 16/124/340/19303/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 1.54 / 2.29 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 28.3 (n 6356) / 0.0 (n 21952) | (watch) |
| the cone's share of looks % | 37.3 of 189165 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.534 / 0.381, 0.153 (182 / 4723; middle 308, no look 4665) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

## Readers: V8 (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 34.1 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 17.0 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 1.5 (0.0 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.9 / 3.0 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 67.9 | 59 |
| sacks per 100 dropbacks | 3.58 | 6.56 |
| hit or sack per pressured dropback % | 23.5 | 48.8 |
| time to throw, mean / median s | 2.17 / 2.28 | (the release curve below) |
| the physical count by release bin % | 12.2 / 26.2 / 60.4 / 62.0 / 67.6 / 58.5 / 69.0 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.6 / 21.3 / 24.0 / 27.8 / 30.9 / 26.9 / 20.7 | (the new count has no real curve) |
| blocked man in his lap (n 55): ball out / stay / step up / give ground / slide % | 62 / 22 / 9 / 7 / 0 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 62.5 / 54.5 / 0.0 / n/a / 17.1 (n 8/11/1/0/1565) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | 50.0 / 10.4 / 37.6 / 1.4 / n/a (n 18/154/351/19358/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 1.79 / 2.18 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 27.9 (n 6373) / 0.0 (n 22000) | (watch) |
| the cone's share of looks % | 37.3 of 189261 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.561 / 0.375, 0.186 (166 / 4502; middle 286, no look 4608) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

## Readers: V9 (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 33.1 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 15.6 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 1.0 (0.0 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.9 / 3.1 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 71.9 | 59 |
| sacks per 100 dropbacks | 3.44 | 6.56 |
| hit or sack per pressured dropback % | 20.3 | 48.8 |
| time to throw, mean / median s | 2.18 / 2.28 | (the release curve below) |
| the physical count by release bin % | 11.8 / 21.4 / 53.8 / 60.5 / 66.1 / 58.5 / 69.2 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.5 / 21.0 / 18.3 / 23.8 / 27.6 / 27.2 / 19.2 | (the new count has no real curve) |
| blocked man in his lap (n 74): ball out / stay / step up / give ground / slide % | 72 / 12 / 5 / 8 / 3 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 50.0 / 33.3 / 0.0 / 0.0 / 18.2 (n 8/6/1/2/1557) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | 52.6 / 11.2 / 35.9 / 1.5 / n/a (n 19/161/357/19361/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 2.20 / 2.28 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 28.3 (n 6235) / 0.0 (n 22022) | (watch) |
| the cone's share of looks % | 37.3 of 188495 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.555 / 0.376, 0.180 (155 / 4241; middle 261, no look 4585) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

## Readers: V10 (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 32.3 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 14.8 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 0.0 (0.0 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.9 / 3.1 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 74.5 | 59 |
| sacks per 100 dropbacks | 3.38 | 6.56 |
| hit or sack per pressured dropback % | 19.0 | 48.8 |
| time to throw, mean / median s | 2.18 / 2.28 | (the release curve below) |
| the physical count by release bin % | 12.2 / 18.6 / 48.8 / 59.4 / 63.2 / 56.3 / 76.7 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.7 / 21.4 / 14.8 / 21.0 / 22.9 / 22.6 / 10.0 | (the new count has no real curve) |
| blocked man in his lap (n 72): ball out / stay / step up / give ground / slide % | 67 / 17 / 4 / 11 / 1 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 100.0 / 61.5 / 0.0 / 0.0 / 16.2 (n 4/13/2/3/1567) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | 50.0 / 13.8 / 35.5 / 1.4 / n/a (n 24/174/386/19292/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 2.19 / 2.21 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 28.1 (n 6151) / 0.0 (n 21925) | (watch) |
| the cone's share of looks % | 37.3 of 186904 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.561 / 0.364, 0.197 (159 / 4061; middle 245, no look 4505) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

## Readers: V12 (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 31.4 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 13.7 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 0.0 (0.0 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.9 / 3.1 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 79.5 | 59 |
| sacks per 100 dropbacks | 3.43 | 6.56 |
| hit or sack per pressured dropback % | 17.5 | 48.8 |
| time to throw, mean / median s | 2.19 / 2.28 | (the release curve below) |
| the physical count by release bin % | 12.3 / 16.3 / 40.0 / 56.0 / 63.1 / 54.1 / 76.1 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.5 / 21.4 / 10.5 / 17.2 / 17.8 / 21.0 / 17.4 | (the new count has no real curve) |
| blocked man in his lap (n 97): ball out / stay / step up / give ground / slide % | 62 / 26 / 5 / 6 / 1 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 25.0 / 77.8 / 0.0 / 0.0 / 16.1 (n 4/9/2/1/1528) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | 35.7 / 15.8 / 36.8 / 1.4 / n/a (n 28/228/440/19071/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 2.58 / 2.33 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 27.6 (n 6221) / 0.0 (n 21678) | (watch) |
| the cone's share of looks % | 37.3 of 185713 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.568 / 0.367, 0.201 (137 / 3770; middle 180, no look 4555) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

## Readers: VC (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | n/a | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 18.4 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | n/a (n/a to n/a) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | n/a / n/a | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | n/a | 59 |
| sacks per 100 dropbacks | 2.95 | 6.56 |
| hit or sack per pressured dropback % | n/a | 48.8 |
| time to throw, mean / median s | 2.16 / 2.27 | (the release curve below) |
| the physical count by release bin % | 38.2 / 80.0 / 90.6 / 90.7 / 91.1 / 82.3 / 38.6 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 10.0 / 20.9 / 22.6 / 29.6 / 45.5 / 43.3 / 28.6 | (the new count has no real curve) |
| blocked man in his lap (n 0): ball out / stay / step up / give ground / slide % | n/a / n/a / n/a / n/a / n/a | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | n/a / n/a / n/a / n/a / n/a (n 0/0/0/0/0) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | n/a / n/a / n/a / n/a / n/a (n 0/0/0/0/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 0.01 / 0.00 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | n/a (n 0) / n/a (n 0) | (watch) |
| the cone's share of looks % | 18.6 of 22198 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | n/a / n/a, n/a (0 / 0; middle 0, no look 0) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | n/a / n/a / n/a / n/a / n/a / n/a | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | n/a / n/a / n/a / n/a / n/a / n/a | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

## Readers: VP (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 31.2 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 16.9 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 0.0 (0.0 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.9 / 3.2 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 65.4 | 59 |
| sacks per 100 dropbacks | 3.71 | 6.56 |
| hit or sack per pressured dropback % | 26.8 | 48.8 |
| time to throw, mean / median s | 2.18 / 2.28 | (the release curve below) |
| the physical count by release bin % | 11.9 / 24.0 / 51.0 / 56.2 / 64.8 / 72.7 / 83.3 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 6.8 / 22.6 / 21.9 / 26.7 / 23.6 / 25.4 / 28.3 | (the new count has no real curve) |
| blocked man in his lap (n 63): ball out / stay / step up / give ground / slide % | 67 / 17 / 13 / 0 / 3 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 50.0 / 61.5 / 0.0 / 0.0 / 16.9 (n 6/26/3/2/1571) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | 43.8 / 6.9 / 36.6 / 1.4 / n/a (n 16/29/714/19199/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 0.01 / 0.00 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 27.6 (n 6279) / 0.0 (n 21903) | (watch) |
| the cone's share of looks % | 37.2 of 187644 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.573 / 0.412, 0.161 (185 / 3530; middle 360, no look 4563) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

## Readers: VQ (generated league, seed set 1)

| reading | sim | real |
|---|---:|---:|
| pressure per 100 dropbacks (physical, the moment) | 34.1 | 33.8 NGS, 30 charted |
| the new count per 100 attempts | 17.5 | (the new count has no real number) |
| first pressure, median (10th to 90th) s | 1.5 (0.0 to 3.0) | 2.5 (1.8 to 3.5) |
| the moment's man, median distance engaged / free yd | 2.9 / 3.0 | 2.3 / 2.7 |
| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | 67.8 | 59 |
| sacks per 100 dropbacks | 3.69 | 6.56 |
| hit or sack per pressured dropback % | 23.5 | 48.8 |
| time to throw, mean / median s | 2.17 / 2.28 | (the release curve below) |
| the physical count by release bin % | 11.8 / 26.7 / 60.4 / 61.8 / 67.9 / 57.6 / 66.7 | 9 / 18.1 / 24.6 / 27.9 / 36.9 / 56 / 72.6 |
| the new count by release bin % | 7.0 / 22.5 / 23.7 / 27.2 / 31.0 / 26.7 / 16.7 | (the new count has no real curve) |
| blocked man in his lap (n 61): ball out / stay / step up / give ground / slide % | 64 / 26 / 10 / 0 / 0 | 45 / 42 / 29 / 22 / 7 (stay, step up, give ground, slide are shares of the rest in the real; here of all) |
| P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | 71.4 / 61.5 / n/a / 0.0 / 17.0 (n 7/13/0/1/1564) | 15.5 / 14.1 / 8 / 1.4 / 1 |
| the same, blocked man % | 33.3 / 10.1 / 38.2 / 1.4 / n/a (n 18/148/353/19382/0) | 7.7 / 1.9 / 0.5 / 0.5 / 0.7 |
| PUSH arrivals per game / giving ground per game | 1.86 / 0.00 | (no real number) |
| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | 28.4 (n 6273) / 0.0 (n 22047) | (watch) |
| the cone's share of looks % | 37.3 of 188542 | (no real number) |
| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | 0.567 / 0.375, 0.192 (173 / 4523; middle 279, no look 4525) | 0.65 / 0.4 (medians), 0.25 |
| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |
| the same, gun | 5.0 / 5.0 / 5.3 / 6.4 / 7.4 / 7.9 | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |

