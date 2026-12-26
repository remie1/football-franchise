# SPEC #9 — ART STYLE & ASSET PIPELINE

**Status:** Draft for owner review — **§3 requires an owner decision before assets are generated**
**Owner agent:** `art-director`
**Governed by:** ARCHITECTURE_CHARTER.md §3-D8

## 1. WHAT THIS DOMAIN OWNS

Image generation happens outside the repo (AI-generated under strict guideline is the chosen process). This domain owns the **system that keeps it consistent**: the locked style guide, the versioned prompt-template library, the asset manifest the scene system consumes, and consistency review. The art director agent never generates images; it governs how they're made and admitted.

## 2. ASSET CLASSES

| Class | Purpose | Volume (v1) | Consistency risk |
|---|---|---|---|
| Scene backdrops | rooms the player visits (scouting room, press room, practice facility, staff office, draft room, stadium) | ~6–10 | **highest** — a room must look like the same room every visit |
| Character portraits | staff, players, agents, media, ownership | hundreds → thousands | **highest by volume** — style drift is obvious when two portraits sit side by side |
| Environment/atmosphere | weather, time of day, stadium exteriors, city establishing shots | ~20 | moderate |
| UI iconography | window icons, status glyphs, confidence marks | ~40 | low but must feel of-a-piece |
| Diagram assets | field, hash marks, route/X-O glyphs | ~20 | must be functional first, styled second |

**Portraits are the hard problem.** Volume is unbounded (every generated player across decades), and demographic representation must be broad and natural without stereotyping. The pipeline must produce them at scale, on-style, and coherently with a player's actual bio (age, position, era).

## 3. AESTHETIC DIRECTION — **DECIDED: THE TWO-REGISTER SPLIT (A + B)**

The game runs **two visual registers**, and the divide between them is deliberate and large.

- **Register A — The Working World.** Grounded, tactile, mid-century-institutional: legal pads, laminated call sheets, corkboard, painted cinderblock, film-room dark, muted oxidized-green / oatmeal / oxblood / warm-grey palette, matte surfaces, film grain. Everything that is *your job*: offices, staff, scouting, practice, contracts, the draft room, conversations, the calendar, the advance loop.
- **Register B — The Broadcast World.** Near-black, high contrast, saturated accent, hard rim light, bold condensed type, screen glow, motion energy. Everything that is *football as the public consumes it*: gameday presentation, the play log, scoreboard and standings, media rankings, news, press coverage, highlights and recaps, awards.

**Why the split is right and not a compromise:** it is diegetic. A is the world the coach lives in; B is the world that watches him. Broadcast aesthetics aren't a generic default here — they are the literal visual language through which football reaches the public, so using them *only* for public-facing surfaces makes them meaningful rather than borrowed. It also delivers an emotional rhythm that matches the real job: six days of quiet, tactile work, then one day of noise and light. The familiarity of B is a feature in its place — the owner's point that a user should sometimes get to slip into an easy, expected experience — precisely because it is bounded.

### 3.1 Register map (boundary rules)

| Surface | Register | Note |
|---|---|---|
| Hub, calendar, advance loop, digests | A | the game's home |
| Staff, scouting, practice, development, health | A | |
| Contracts, cap, trades, draft room | A | |
| Conversations, story beats, scenes | A | even when the topic is a broadcast event |
| **The press room as a place** | **A** | it's a room in your building |
| **The resulting coverage** | **B** | the story that airs is a public artifact |
| Gameday: play log, scoreboard, in-game decisions | B | |
| Post-game recap, highlights, box score | B | |
| Standings, schedule, league news, media rankings, awards | B | |
| Post-game *staff debrief* | A | you're back in the building |

Rule of thumb: **if the public can see it, it's B; if only the organization can, it's A.**

### 3.2 Binding the two together (so it reads as one product)

Two registers risk looking like two products. Four bindings prevent that:

1. **Shared skeleton.** Identical type scale, spacing system, and layout grid across both. Only surface treatment changes — never structure.
2. **Shared portrait treatment.** One portrait style used in *both* registers, realistic like the people in the rooms (ADR-106 D8; until then this line asked for one illustrated style, Direction C's). Portraits become the connective tissue and the thing that reads as "this game" in either world. How real, and how the look holds over thousands of faces (§2), is settled by the test in `assets/style/PORTRAIT_SYSTEM_v0.md` when the first portraits are made.
3. **Inherited palette.** Register B's saturated accents derive from A's palette pushed to full chroma — an oxidized green becomes an electric green, oxblood becomes a hot red — rather than defaulting to the standard broadcast neon. B should look like *our* broadcast, not any broadcast.
4. **Deliberate transitions.** Crossing registers is a designed moment, not a jump cut mid-screen: entering gameday cuts to broadcast; returning after the game settles back into the quiet building. The transition is where the two-world premise gets *felt*, and it's worth spending motion budget on (Spec #8 §7 allots motion to exactly two moments — this is now the second).

**Never mix registers within a single screen.** A screen belongs to one world.

## 4. THE STYLE GUIDE (structure to be filled once §3 is decided)

Palette (4–6 named hex values plus team-color injection rules); lighting and time-of-day rules; camera framing conventions per class (portrait crop, room eye-line, establishing distance); material and texture vocabulary; era rules (how a 1990s-set flashback or a 2040s simulated season differs); what is explicitly **out of bounds** (visual clichés, logo-adjacent marks, real-league trade dress).

## 5. PROMPT TEMPLATE LIBRARY

Versioned templates per asset class with slot variables:

```
portrait.v3 → { role, ageBand, build, era, framing, mood }
scene.v2    → { room, timeOfDay, occupancy, season, mood }
```

Every generated asset records the template ID and version that produced it. When drift appears, the fix is a template revision plus a regeneration list — not hand-patching individual images. Templates are content, not code, and live in `assets/style/`.

## 6. ASSET MANIFEST (the contract with the UI)

```
{ id, class, path, dimensions, slots?, templateId, templateVersion, guideVersion, generatedAt, reviewStatus }
```

The scene system resolves `sceneId → backdrop + character slots` through this manifest (Spec #8 §5), so **art is swappable without code changes** — the requirement that makes placeholder-first viable.

### 6.1 The rooms' pictures

The rooms (ADR-106) are realistic pictures and looping films, picked by the owner. They are **not in the repository**: it is public, and all the places together are over 230 MB.

- **The list:** `assets/scenes/<place>.json` names every file of a place with what it shows, its dimensions, its size in bytes and its SHA-256.
- **The pack:** `design/visual/scenes/<place>-<n>.tar` in the project folder. A changed picture means a new pack with the next number and a new list.
- **To put them in place:** `pnpm --filter game scenes -- <the pack, or the folder it was unpacked to>`. It checks every file against the list first and copies nothing if one is wrong.
- **Without them** the game shows the same windows on plain paper.

What a place needs: one picture for each light (day, gray, night) in exactly the same frame; the nearest things cut out of each; one map with how near every point is (red), the window glass (green) and the desk top (blue); and each view outside as a sharp still with a film that ends where it starts, in two sizes. How the Office's were made, with the scripts, is in the project folder (`design/visual/living-scene/README.md`).

The League's table (ADR-107) lies flat and needs less: the table by day and at night in exactly the same frame, one map with the black water (blue) over the cities' lights (red), and a picture of clouds for the mist when it rains. The discs, their wires and the threads of light are drawn by the game, so a changed logo needs no new picture.

The Stadium (ADR-108) is one photo from one seat, with 22 men drawn into it. It needs the photo with its painted field taken out (the game paints its own, in the home team's colors), the place, direction and lens of its camera, measured from its yard lines, and one map each of where the sun falls on the field and how far away every seat is. The near goal posts are cut out, and the people in the row in front are a film that ends where it starts.

The Building (ADR-109) is walked through, so its pictures come in pairs that must meet: the great hall and, under a map of its glass, what lies behind it; the grounds from above; and one picture for each room, by day and at night in exactly the same frame, with a map of how near every point is. What a coach writes on, a whiteboard, a clipboard or a screen, is empty in the picture, seen as straight on as the room allows, and the game writes on it. Shirts, seats and walls have no number, name or mark, for the game puts them there. People walk only through the hall and over the practice fields, as films with a small map of where something moves.

The City (ADR-111) is one street for all 32 cities, so it is made with nothing written on it: a bare brick wall for the newspaper's painted name, a blank round board over the bar's door, a gray wall for the station's number, blank plates for the radio, the store and the club. The game paints each city's own names there, in the light that falls on the place, with their wear, and the wall shows through. The street comes in five lights, all in exactly the same frame: day, rain, night, and a home game day dry and wet, each with what lies far away on a sheet of its own and a film of the people in it. The bar's television, the newspaper on the desk, the station's monitors and the shirt in the store are empty too, and the game writes on them.

You (ADR-111) stand in your dressing room as a picture of your own, cut out and lit by that room, once for each of three faces in each of four outfits, with your back and your side for the three mirrors. So the room is made with nobody in it, by day and at night, and the wardrobe once more for each outfit, without what you have on.

**The team's color.** Whatever carries the home team's color in a picture is made in one telling paint, and the game puts the team's color there (ADR-106 D10). The Office has green steel, a green wall, green practice shirts, and dark blue on the home team and its crowd. The City and You have two, for a team's two colors: blue for the first and orange for the second. Keep to one paint for one thing in every light, keep that tint off everything else in the picture, and leave the visitors white. What the game looks for is listed beside the picture's file name (`apps/game/src/scenes/office.ts`).

Nothing in a picture may read as a real team, college, company or person. Look at every sign, shirt, book and screen at full size before a picture goes in.

## 7. PLACEHOLDER-FIRST WORKFLOW

v1 ships AI-generated placeholders that *conform to the locked guide*. The guide is written so that future replacement art — commissioned, or regenerated with better tools — can conform to the same spec. Placeholder is a quality level, not a separate style.

**Consistency review:** new assets are checked against the guide before `reviewStatus: approved`. Drift is documented as a template defect, not fixed per-image.

## 8. LEGAL & CONTENT GUARDRAILS

- **No real-league trade dress.** No NFL team marks, logos, uniform designs, or wordmarks — including in shipped fictional mode, and including "close enough" imitations. Team visual identity is generated (color pairs, marks, wordmarks) alongside the fictional league.
- **No real-person likenesses.** Development builds may import real names for calibration, but no portrait is ever generated to resemble a real player, and shipped builds are fictional throughout.
- **Representation:** portrait generation must produce broad, natural demographic variety across roles including staff and ownership, without tying appearance to attributes or personality types.
- Generated-asset provenance is recorded in the manifest.

## 9. OPEN QUESTIONS FOR OWNER

1. ~~Aesthetic direction~~ — **decided: the two-register split (§3).**
2. ~~Portrait treatment~~ — **realistic, shared across both registers (ADR-106 D8; it was "illustrated" by implication of §3.2 binding 2).** Remaining sub-question: photographs, or photographs with a light painted touch (`PORTRAIT_SYSTEM_v0` L1 or L2)? Test both at volume before choosing.
3. **Team identity generation:** hand-author a set of fictional franchises with fixed identities, or generate names/colors/marks procedurally per save? Lean: hand-authored core set for familiarity, procedural for expansion and relocation.
