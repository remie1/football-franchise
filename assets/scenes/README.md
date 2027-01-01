# The rooms' pictures

The pictures and films of the game's places (ADR-106). They are not in this repository, because it is public and all the places together are over 230 MB. Each place has a list here, `<place>.json`: every file with what it shows, its dimensions, its size and its SHA-256.

- **Where they are:** the pack named in the list, in the project folder at `design/visual/scenes/`.
- **To put them in the game:** `pnpm --filter game scenes -- <the pack, or the folder it was unpacked to>`. Every file is checked against the list first; if one is missing or different, nothing is copied. They go to `apps/game/public/scenes/`, which git ignores.
- **Without them** the game shows the same windows on plain paper, so a fresh clone, the tests and CI need nothing.
- **A new picture** gets a new pack with the next number, and its list here changes with it.

How a place's files belong together is in `docs/design/art-style.md` §6.1; what each place does with them is in `apps/game/src/scenes/` (`office.ts`, `league.ts`, `building.ts`, `grounds.ts`, `street.ts`, `you.ts`) and `apps/game/src/gameday/` (`files.ts`, `look/stadium.ts`).

| Place | List | Pack | Files |
|---|---|---|---|
| The Office, "Under the stands" | `office.json` | `office-1.tar` | 26 (49 MB) |
| The League, "The map table" | `league.json` | `league-1.tar` | 4 (7 MB) |
| The Stadium, "The top row" | `stadium.json` | `stadium-4.tar` | 37 (18 MB) |
| The Building, "The great hall" and "From above" | `building.json` | `building-1.tar` | 38 (40 MB) |
| The City, "Down the street", and the four places on it that open | `city.json` | `city-1.tar` | 32 (45 MB) |
| You, "The dressing room" | `you.json` | `you-1.tar` | 24 (6 MB) |
