/**
 * @ff/narrative — see ARCHITECTURE_CHARTER.md §3 and docs/design/narrative.md.
 *
 * v0 is the news desk (ADR-082): headlines built from results, which change nothing in the game;
 * then the team podcast's rundown and hot takes (ADR-096 step 3), read off a saved season.
 */
export {
  createNewsDesk, writeNews, selectStories,
  type NewsDesk, type NewsInput, type Edition, type StoryEnvelope,
} from "./news/desk.js";
export { formatEdition } from "./news/format.js";
export { createStaffBeat, wordOfScore, LEAK_CHANCE, COURSE_LEAK_CHANCE, TRADE_DEADLINE, type StaffBeat, type StaffSeat, type StaffView } from "./news/staff.js";
export { newsFile, NEWS_FILE_FORMAT, type NewsFile, type NewsFileInput, type NewsFileTeam } from "./news/file.js";
export { indexLeague, nicknameOf, type LeagueIndex, type TeamEntry, type TeamNames } from "./news/league.js";
export { LINES, STORY_FACTS, ONCE_A_SEASON, DEFAULT_PER_WEEK, MAX_PER_KIND, type Candidate, type Importance } from "./news/stories.js";
export { WORDING, fill, placeholders, numberWord, ordinalWord, type Wording, type Lines, type Facts, type Tone } from "./news/words.js";
export { readPodcastSeason, subjectKey, type PodcastSeason, type PodcastSeasonFile, type Moment, type SavedContract, type SavedPlayer } from "./podcast/season.js";
export { liveTakes, playoffChance, TAKE_LINES, DECLINE_AGE, STARTERS, type Take, type TakeKind, type Fact } from "./podcast/takes.js";
export { episodes, rundown, toneOf, TONE_LINES, type Rundown, type EpisodeRef, type TalkingPoint, type PointKind, type MoodTone } from "./podcast/rundown.js";
export { formatRundown, formatFacts } from "./podcast/format.js";
