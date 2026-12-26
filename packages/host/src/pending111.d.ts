/**
 * TRIAL, never merged: ADR-111's contracts edits H14 to H16 and ADR-110's H17, which wait for the owner's typed yes, laid
 * over `@ff/contracts` from outside. After the yes the same text goes into contracts and this file goes away.
 */
import type {
  CalendarStamp, HostChoice, HostCommand, HostView, HubView, LeagueGame, ManName, MoodAudience, MoodSeat, SaveFile, TeamId, TeamLabel,
} from "@ff/contracts";

declare module "@ff/contracts" {
  /** H14 (ADR-111): the season's papers in your city, the newest first. Empty before the first game. */
  interface NewsView {
    editions: NewsEdition[];
  }
  interface NewsEdition {
    /** "Week 6", "Wild-card round". */
    label: string;
    /** The last day played before it came out. */
    at: CalendarStamp;
    /** Your own game that week, as your city tells it. Absent in a week without one. */
    lead?: NewsStory;
    /** The rest by heading, in print order: the week's own, then the playoff field's or the season's review when it is out. */
    pages: { label: string; stories: NewsStory[] }[];
  }
  interface NewsStory {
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

  /** H15 (ADR-111): what a team's fans and its writers think, in words. */
  interface PublicView {
    team: TeamLabel;
    /** Whether anybody keeps track in this franchise: one begun before fans and writers were heard goes on without them. */
    heard: boolean;
    /** The strongest first. Empty before the first game. */
    opinions: PublicOpinion[];
  }
  interface PublicOpinion {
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
  type PublicMood = "FURIOUS" | "ANGRY" | "UNHAPPY" | "SPLIT" | "PLEASED" | "HAPPY" | "THRILLED";

  /** H16 (ADR-111): how you look, by the screens' own names for a face and an outfit: a new one needs no contracts edit. The game never reads it. */
  interface CoachLook {
    face: string;
    outfit: string;
  }
  interface NewFranchise {
    /** H16: absent until you have picked one. */
    look?: CoachLook;
  }

  /** H17 (ADR-110, amendment 1): how good somebody takes a man to be, on the scale of the ratings (0 to 99), in whole numbers. Never the rating itself. */
  interface RatingRange {
    low: number;
    high: number;
  }
  interface CoachWord {
    /**
     * H17: how good he takes him to be at this position. He is right about most men, not about all. A better eye sees a man
     * more narrowly, and the same coach sees him less sharply away from the position he is listed at. Absent while nobody
     * holds the job.
     */
    range?: RatingRange;
  }

  /** What cannot be added to from outside: these stand in for the unions, `HubView.you` and `SaveFile.campaign` meanwhile. */
  type HostChoice111 = HostChoice | { kind: "LOOK"; look: CoachLook };
  type HostCommand111 = Exclude<HostCommand, { kind: "SET" }>
    | { kind: "VIEW"; window: "NEWS" }
    | { kind: "VIEW"; window: "PUBLIC"; team?: TeamId }
    | { kind: "SET"; choice: HostChoice111 };
  type HostView111 = HostView | { window: "NEWS"; view: NewsView } | { window: "PUBLIC"; view: PublicView };
  type You111 = HubView["you"] & { look?: CoachLook };
  type Campaign111 = NonNullable<SaveFile["campaign"]> & { look?: CoachLook };
}
