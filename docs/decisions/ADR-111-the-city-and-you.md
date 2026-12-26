# ADR-111: The City and You in the game: the paper, the fans, the writers and your look

- **Date:** 2026-12-26
- **Proposed by:** Orchestrator, for `packages/contracts`, `packages/host`, `packages/narrative`, `apps/game`
  (`ui-layout`) and `assets/scenes`. Thread "Plan the visual game design".
- **Status:** ACCEPTED. The owner had the whole of it in the playable link and then typed "Yes, make contracts edits H14,
  H15, H16 and H17." (2026-12-26 18:13Z, this thread). They are in, the host fills them, and the City and You are in the
  game. H17, your coordinators' ranges, belongs to the lineup (ADR-110, amendment 1) and came with them.
- **The look, as shown to the owner:** the City ("Down the street", card 2026-12-24 23:30Z) and You ("The dressing room",
  card 2026-12-25 13:33Z) in the walk-through https://claude.ai/artifact/C8YACfpYUjcF9keSqejW4K
- This is step 5, the last, of ADR-106.

> Phase note: no engine or play code changes, and no game plays out differently. A new franchise keeps the fans' and the
> writers' mood (ADR-096 step 2, built and off until now); nothing in the season reads it.

## Provenance of factual claims

| Claim | Source | Kind |
|---|---|---|
| The owner picked the street and the dressing room, and "All five places, one by one" | cards 2026-12-24 23:27Z and 23:30Z, 2026-12-25 13:33Z, this thread | COMPUTED (read) |
| The news desk, the storylines and the fans' and media's mood are built and merged, and the host uses none of them | ADR-082, ADR-096, ADR-100; `packages/host/src/host.ts` | COMPUTED (read) |
| With the mood on, a season is the same to the last game, man and step; it adds 662 events and 1.9 MB to the season's save and about 6% to its time | seed `iron`, set up as the host does, once with and once without | COMPUTED |
| The paper has four headlines in every week with games, and about one team only three in the whole season | the same season, team T01 | COMPUTED |
| That team's fans go from -100 after four losses in a row to +74 four weeks later; the media stay between -44 and +10 | the same season | COMPUTED |
| Reading a save's whole stream again with the news desk takes 0.14 to 0.21 s, without playing a game | saves of weeks 1, 11 and 23 | COMPUTED |
| Of the 573 team-weeks of that season the fans' mood about the team was past +60 or -60 in 44%, the media's in 6% | the same season, all teams | COMPUTED |
| Read over a whole season in all 32 cities' papers, the 570 lead stories fit their scores and no headline comes twice in one city | the same season, every team as yours | COMPUTED |
| The header with its six places, and every name on the street, fits at 21 window sizes from 1920x1080 to 320x568 | the running game | COMPUTED |
| What stands on the signs, the names of the places in all 32 cities, every sentence said about a mood | written for this step | CHOSEN, for the owner to change |

## 1. Need

The owner asked for "a really wide shot of a path and building intersection that labels different parts of it", with
names to click on and people walking by (2026-12-18). The street is drawn. What it is for: outside your walls people read
about you, argue about you and buy your players' shirts, and the game already works all of that out. Nobody sees it yet.
And you are nobody yet either: no face, no jacket, and no word on what they think of you.

## 2. Contracts edits H14 to H16 (the owner's typed yes, 2026-12-26 18:13Z)

Additions only. All of it public: what is in the paper, and how a team's fans and writers feel, in words. Never a number
for a feeling (Spec #14), and never a player's exact rating (ADR-098 §4). No range either: your own men's belong to the
lineup (H17, ADR-110), and everybody else's come with the scouting system.

### H14. The paper

```ts
/** H14 (ADR-111): the season's papers in your city, the newest first. Empty before the first game. */
export interface NewsView {
  editions: NewsEdition[];
}
export interface NewsEdition {
  /** "Week 6", "Wild-card round". */
  label: string;
  /** The last day played before it came out. */
  at: CalendarStamp;
  /** Your own game that week, as your city tells it. Absent in a week without one. */
  lead?: NewsStory;
  /** The rest by heading, in print order: the week's own, then the playoff field's or the season's review when it is out. */
  pages: { label: string; stories: NewsStory[] }[];
}
export interface NewsStory {
  /** The news desk's own name for what happened ("ROUT", "COACH_HOT_SEAT"): a new one needs no contracts edit. */
  kind: string;
  headline: string;
  /** The line under the headline, where there is one. */
  deck?: string;
  importance: 1 | 2 | 3 | 4 | 5;
  /** The games it is about, played or still to come. */
  games: LeagueGame[];
  /** It is about your team. */
  yours: boolean;
}
```

### H15. The fans and the writers

```ts
/** H15 (ADR-111): what a team's fans and its writers think, in words. */
export interface PublicView {
  team: TeamLabel;
  /** Whether anybody keeps track in this franchise: one begun before fans and writers were heard goes on without them. */
  heard: boolean;
  /** The strongest first. Empty before the first game. */
  opinions: PublicOpinion[];
}
export interface PublicOpinion {
  audience: MoodAudience;
  about:
    | { kind: "TEAM" }
    /** `you`: the job is yours. No name while the league has given the man none, as with the made-up league's general managers. */
    | { kind: "SEAT"; seat: MoodSeat; name?: string; you: boolean }
    | { kind: "MAN"; man: ManName };
  mood: PublicMood;
  /** Against the week before. */
  moved: "UP" | "DOWN" | "STEADY";
  /** Why, in franchise's own short strings (ADR-096 M1), the last week's. */
  causes: string[];
}
/** How far it has gone, in the audience's own terms: a writer's anger is quieter than a fan's. */
export type PublicMood = "FURIOUS" | "ANGRY" | "UNHAPPY" | "SPLIT" | "PLEASED" | "HAPPY" | "THRILLED";
```

### H16. Your look

```ts
/** H16 (ADR-111): how you look, by the screens' own names for a face and an outfit: a new one needs no contracts edit. The game never reads it. */
export interface CoachLook {
  face: string;
  outfit: string;
}
```

### The lines that go with them

- `HostWindow` += `"NEWS" | "PUBLIC"`. `HostCommand`: `"NEWS"` joins the windows that take nothing more
  (`"HUB" | "STANDINGS" | "PLAYOFFS"`), `"PUBLIC"` those about one team, any team's, yours when none is named.
  `HostView` += `{ window: "NEWS"; view: NewsView } | { window: "PUBLIC"; view: PublicView }`.
- `HostChoice` += `/** H16: how you look. */ { kind: "LOOK"; look: CoachLook }`.
- `NewFranchise` += `/** H16: absent until you have picked one. */ look?: CoachLook`; `SaveFile.campaign` and `HubView.you`
  each += `look?: CoachLook`, absent the same way.
- The comments beside these lines name the new edits: the head of `host.ts`, the windows about one team, `SET`, and
  `campaign` in `save.ts`.
- One word in a comment, said wrong since ADR-087: at `DEPTH_CHART_CHANGED` in `events.ts`, `decidedBy` is "NPC" unless
  "the user" set it, not "the owner", who never sets a lineup.

## 3. The design

**D1. A place opens only when it has something real to say.** On the street four doors open: the paper, the television
station, the bar and the team store. Three stay shut with a dimmed name and one line on what they wait for: the radio (the
weekly show, ADR-096 step 5), Agents' Row (contracts) and the club (the owner). The stadium at the end of the street leads
into the Stadium while there is a game of yours to see. In your dressing room the mirrors, the wardrobe, the headsets, the
light switch and the tunnel open; your contract, your coaching tree and the wall phone wait.

**D2. One paper a week, and your own game leads it.** The paper comes out when you have pressed Advance: one edition a
stop. The news desk writes it as it does for the season command, with your team as the one it follows most closely
(`focus`), and one thing new, the lead: your game told from your side of it, a headline and one line on where you stand and
who comes next. The desk's four headlines are the league's; a story about the game that leads is not told twice. In the
season's last regular week the playoff field has a page of its own, after the last game the season's review.

**D3. The paper is never saved, it is read again.** The host runs the save's own events through the desk, which takes a
fifth of a second and gives the same words every time (Iron Rule 4). So a save grows by nothing for it, and a franchise begun
before this step has its papers too. The desk must know who sat in which coach's chair on the season's first day; the host
reads that off the save, taking back the season's hires and firings.

**D4. The papers name teams, and staff by their jobs**, as the owner has it for the news (ADR-082 Q1). The bar and the
station name men (ADR-096 Q7 is the owner's word for the show, and these are its two voices).

**D5. The fans and the writers are heard in every new franchise.** The mood is on in a new franchise; nothing in the season
reads it, so the games are the ones they were. A save goes on the way it was begun: without them, and the bar says so.

**D6. A feeling is a word.** The host turns each mood into one of seven words. The lines are the ones ADR-096 has for the
takes: past 60 and past 40 of 100 either way, with 15 for the middle. A writer moves about half as far as a fan for the same
season (counted), so a writer's lines are at half. The strongest feelings come first. Why it moved comes along as the
franchise's own causes, and the screens have a sentence for each, one in a fan's voice and one in a writer's. A cause and a
move can point opposite ways (a narrow win over a bad team makes fans angry), so a sentence says what happened and never
where the feeling went.

**D7. The bar is the fans, the station is the writers, the store is the men.** The Goal Line: what they say about the team,
about you, and the loudest few about the others. Channel 6: tonight's rundown, the same subjects in a calmer voice. The
store: the shirt on the stand has the number of the man of yours the fans like best at the moment, whatever his position,
and the marked-down rack has up to two they like least. When nobody stands out, the stand has a plain shirt.

**D8. When a job is yours, it is about you.** As head coach you have a heading of your own on both sheets, "You"; if you
hold the general manager's seat too, that job is under it as well. In the rookie season they talk about your head coach.

**D9. Your look is yours to pick and changes nothing.** Three faces, four outfits, kept in the save. You pick them at the
mirrors, at the wardrobe, and in the "Your coach" step of a new franchise. The team jacket and the cap are in your team's
colors, and so is what hangs in the wardrobe.

**D10. Every city has its own names.** The street is the same picture in every city for now (own streets cost credits: a
later question to the owner). The paper, the station's number, the radio, the bar, the store and the club have names of
their own in each of the 32 cities, painted onto the walls by the game in that city's light and rain. No real newspaper,
station, bar or club, and no number a real station of that city has. The signs need type of their own: eight free faces
from Google Fonts, loaded like the game's others (`STYLE_GUIDE.md` §3).

**D11. The street lives by the season.** People walk by in the daytime, lamps come on at night, rain falls when it rains, as
in the other places. On the day of a home game it is full: press Advance on the street and the fans fill it, in your team's
colors, on their way to the stadium, and they are still there when you come back out. In a week on the road, a week off, or
for the championship, which is on nobody's street, it is a street like any other.

**D12. The gate.** On the grounds (ADR-109) the front gate opens: it is the way out to the street.

**D13. On a small screen you see a part of a place.** A phone or a tablet held upright shows a slice of the street, of your
room, of the great hall and of the grounds, so an arrow at an edge leads to the nearest name past it. At most three places
besides the office are kept open at a time, two where the screen is touched, because a phone has room for no more.

## 4. Not in this step

- Sound: nobody talks out loud.
- The weekly show, callers, and hot takes (ADR-096 step 3): the radio waits for them.
- Answering the writers, or choosing what your fans hear: the media duty comes with its own step.
- What the players think of you (ADR-102): it is not in the host's franchise.
- Streets of their own for the other cities.

## 5. Rejected

- *A number or a bar for the mood*: Spec #14 has feelings as words only.
- *Keeping the printed papers in the save*: they can be read again from what is there.
- *A photograph from your game on the front page*: only when the game day view can hand one over well; a drawn or generic
  action picture would show a play that never happened.
- *Writing an article under each headline*: nothing in the game knows enough to fill it without making things up.

## 6. Consequences

- A season's save grows by about 1.9 MB (the mood's events) and a week takes about 6% longer.
- `packages/narrative` gets a small addition (the lead); with nothing asked for it the paper is as before, word for word.
- Some of the causes say that a man played better or worse than expected of him, and what is expected comes from his true
  ratings (ADR-096). No number leaves the host, but the scouting system must look at that again when it hides them.
- The host's permitted imports do not grow: `createNewsDesk` is on the list already (Charter Amendment 15).

## 7. Steps

1. The lead in `packages/narrative`, the two windows, the mood and the look in `packages/host`, on trial types. Done.
2. The street with its signs and its four insides; the dressing room (`ui-layout`). Done.
3. What is said there: the front page, the bar, the station, the store, your mirrors (`ui-layout`). Done.
4. All 32 cities' names; every place in six teams' colors; phone, tablet, no pictures. Done.
5. The playable link and the owner's look, the typed yes (2026-12-26 18:13Z), contracts, one pull request with ADR-110's
   amendment 1.

## 8. Conjoined mechanisms

None: the paper reads, the mood is measured already (ADR-096 step 2), the look does nothing.

## 9. Implied scope

- `PRESS_STORY_PUBLISHED` stays as it is: the lead's second line travels beside it.
- `Team.mood` (contracts M2) is read by the host and by nobody else.

## 10. Inertness proof

A new franchise plays the season it played before: the host's own test plays it week by week with the fans and the writers
heard, against one run of the season command without them, and every score, man and coach is the same
(`packages/host/test/host.test.ts`). A save from before goes on without them, as it was begun, and says so
(`packages/host/test/city.test.ts`). With no lead asked for, the news desk writes the paper it wrote, word for word
(`packages/narrative/test/lead.test.ts`).
