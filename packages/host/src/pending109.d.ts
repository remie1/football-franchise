/**
 * TRIAL, never merged: ADR-109's contracts edits H10 to H12 and ADR-110's H13 as they wait for the owner's typed yes, laid
 * over `@ff/contracts` from outside. After the yes the same text goes into contracts and this file goes away.
 */
import type {
  CalendarStamp, CoachingLevel, DepthChartSituation, HostCommand, HostView, InjurySetting, PlayerId, Position, SeasonWeek, StaffId, StaffRole, TeamId,
  TeamLabel, WinLossTie,
} from "@ff/contracts";

declare module "@ff/contracts" {
  interface PlayerBio {
    /**
     * ADR-109 H10: the number on his shirt, his for good: he takes it with him to another team, unless somebody there
     * wears it. Absent until he is handed one.
     */
    number?: number;
  }

  interface RosterRow {
    /** H10: on his shirt. */
    number: number;
    /** H10: in whole inches and whole pounds. */
    heightIn: number;
    weightLb: number;
    /** H10: how he came into the league. */
    draft: PlayerBio["draft"];
    /** H10: he is on the injury report. */
    injury?: InjuryNote;
  }

  /** H10 (ADR-109): a hurt man, as an injury report has him. */
  interface InjuryNote {
    /** In plain words: "hamstring". */
    what: string;
    since: CalendarStamp;
    where: InjurySetting;
    /** He is hurt and plays. */
    plays: boolean;
    /** How many weeks he still misses; 0 when he plays. */
    weeks: number;
    /** The first week he is due back for. Absent when he plays, and when his season is over. */
    back?: SeasonWeek;
  }

  /** H11 (ADR-109): a team's coaches: the head coach, the offense, the defense, special teams. */
  interface StaffView {
    team: TeamLabel;
    coaches: CoachRow[];
  }
  interface CoachRow {
    /** Absent for you. */
    staff?: StaffId;
    role: StaffRole;
    name: string;
    /** This one is you. */
    you: boolean;
    age?: number;
    /** What he likes to run, in plain words: "Tampa 2". */
    scheme?: string;
    /** His first season in the job he has now. */
    since: number;
    /** The last season he is signed for. */
    through?: number;
    /** Every job he has held, the present one first. */
    jobs: CoachJob[];
  }
  interface CoachJob {
    level: CoachingLevel;
    role: StaffRole;
    employer: string;
    from: number;
    /** Absent while he holds it. */
    to?: number;
    /** His teams' regular seasons over it. */
    record: WinLossTie;
    /** Seasons that reached the playoffs, and that won it all. */
    playoffs: number;
    championships: number;
  }

  interface DepthChartView {
    /** H12: who takes the field in the next game, spot by spot, the hurt left out. */
    lineup: LineupSpot[];
    /** H13: your order at every position and what your coordinators make of it. Only while the lineup is yours to set. */
    orders?: PositionOrder[];
  }

  /** H13 (ADR-110): who is in line at a position of yours. */
  interface PositionOrder {
    position: Position;
    /** You have set it, and it stays so until you give it back (`SET` with an empty order). Else your staff set it after each game. */
    yours: boolean;
    /** Whose words these are. Absent while nobody holds that job. */
    coach?: { role: StaffRole; name: string };
    /** Everybody in line, first to last, the hurt in the place they come back to. */
    men: ManInLine[];
    /** Everybody else on the team, the best here first. */
    others: ManInLine[];
  }
  interface ManInLine {
    player: PlayerId;
    says: CoachWord;
  }
  /** H13: what your coordinator makes of a man at a position. He can be wrong about him. */
  interface CoachWord {
    /** Where he would have him among the men in line: 1 is his first choice. */
    place: number;
    /** How he sees him against the man he has one place ahead: about even, or well behind. Absent for what lies between, and for the first. */
    gap?: "EVEN" | "WELL_BEHIND";
    /** How he has looked in practice lately, against what he makes of him. */
    practice?: "BETTER" | "WORSE";
    /** How his last games went. */
    games?: "GOOD" | "POOR";
  }

  /** H12 (ADR-109): a man by name. `position` is the one he is listed at. */
  interface ManName {
    player: PlayerId;
    name: string;
    number: number;
    position: Position;
  }
  interface LineupSpot {
    unit: "OFFENSE" | "DEFENSE" | "SPECIAL_TEAMS";
    /** The position whose men come first for it, or the kick returner's spot, which is nobody's own. */
    spot: Position | "KR";
    /** Absent when nobody healthy is left for it: a man is signed before the game. */
    man?: ManName;
    /** He is listed somewhere else and fills in. */
    fillsIn: boolean;
  }

  /** H12: a team's season as everybody was told it, week by week, oldest first. */
  interface TeamLogView {
    team: TeamLabel;
    /** Whether men get hurt in this franchise: one that began before the league had injuries goes on without them. */
    injuries: boolean;
    weeks: { at: CalendarStamp; notes: TeamNote[] }[];
  }
  type TeamNote =
    | { kind: "HURT"; man: ManName; what: string; where: InjurySetting; plays: boolean; weeks: number }
    | { kind: "BACK"; man: ManName; what: string }
    /**
     * The lineup changed. `you`: by your own decision, not your staff's. H13: `untold`: you have decided it, and nobody has
     * been told: that happens when the next week begins.
     */
    | { kind: "LINEUP"; position: Position; up?: ManName; down?: ManName; why: DepthChartSituation; you: boolean; untold?: true }
    | { kind: "OPEN_SPOT"; position: Position; men: ManName[]; you: boolean }
    | { kind: "SPOT_WON"; position: Position; man: ManName; you: boolean; untold?: true }
    | { kind: "SIGNED"; man: ManName }
    | { kind: "RETIRED"; man: ManName };

  /** The unions cannot be added to from outside: these stand in for `HostCommand` and `HostView` meanwhile. */
  type HostCommand109 = HostCommand | { kind: "VIEW"; window: "STAFF" | "TEAM_LOG"; team?: TeamId };
  type HostView109 = HostView | { window: "STAFF"; view: StaffView } | { window: "TEAM_LOG"; view: TeamLogView };
}
