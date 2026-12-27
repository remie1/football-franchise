/**
 * @ff/franchise — see ARCHITECTURE_CHARTER.md §3 and docs/design/.
 * Season shell plan: /mnt/project-files/design/season-shell-plan.md (S1 = ADR-078).
 */
export { buildLeague, type League } from "./league/buildLeague.js";
export {
  advance, nextDay, seasonStart, seasonDeadlines, phaseWeeks, assertValidStamp,
  PHASE_WEEKS, DAYS_PER_WEEK,
  type ClockWorld, type CalendarDeadline, type AdvanceOptions, type AdvanceResult,
} from "./calendar/clock.js";
export { buildSchedule, BYE_WINDOW, GAME_DAY, type ScheduleOptions } from "./schedule/buildSchedule.js";
export {
  computeStandings, rankConference,
  type StandingsOptions, type ConferenceRankRow, type ConferenceTiebreakStep,
} from "./standings/computeStandings.js";
export {
  seedPlayoffs, advanceBracket, conferenceRounds, roundKind, roundWeek, seedOf,
} from "./playoffs/bracket.js";
export {
  runSeason, gameSeed, MAX_PLAYOFF_REPLAYS,
  type GameContext, type GameResolver, type ResolvedGame, type RunSeasonInput, type SeasonRun,
} from "./season/runSeason.js";
// ADR-100 S2: the finished season's record, sent as SEASON_RECORDED once the champion is decided.
export { seasonRecord } from "./season/record.js";
// ADR-086: the league's people through the year, and the day steps that change them.
export { isDay, type LeaguePeople, type DayStep, type DayStepContext } from "./season/people.js";
export { makeSave, readSave, SaveError, type MakeSaveInput, type LoadedSave } from "./save/save.js";
// ADR-080: coaching staffs, hiring and firing.
export { buildStaff, freshStaff, recentreDisguise, type BuildStaffOptions, type BuiltStaff } from "./staff/buildStaff.js";
export {
  runStaffOffseason, headCoachFireChance, headCoachVerdict, coordinatorFireChance, retireChance, seatScores,
  type StaffOffseasonInput, type StaffOffseasonResult, type StaffDecision, type StaffDecisionType,
  type StaffMove, type HireSource, type HeadCoachVerdict, type CoordinatorVerdict, type GmMove,
} from "./staff/offseason.js";
// ADR-094 §8: GMs hired and fired, and the front office they come from.
export {
  GM_TUNING, LADDER_ROLES, drawGmSource, gmCandidate, gmCandidateReport, gmFireChance, gmSalary, gmScore, gmSourceOf, gmVerdict,
  isFrontOfficeRole, ladderJob, makeLadderMan, makeOutsider,
  type GmCandidateReport, type GmSource, type GmVerdict, type LadderRole,
} from "./staff/frontOffice.js";
export {
  FORMER_PLAYERS, enterFormerPlayers, fromPlayer, retireeGoes, scoutsReady, standInRetirees, type Retiree,
} from "./staff/formerPlayers.js";
// ADR-094 Q13 a: midseason firings, an interim finishing the year.
export { MIDSEASON, fireCoordinators, interimFor, interimNow, runMidseasonWeek, type CoordinatorFiringInput, type MidseasonInput, type MidseasonResult } from "./staff/midseason.js";
export {
  PRESIDENT, PRESIDENT_STREAM, PRESIDENT_TRAITS, drawPresidentTraits, holdPresidentTraits, holdPresidentTraitsIn, holdPresidentTraitsWorld,
  holdsPresidentTraits, patienceScale, patient, roomsOf, voiced, type PresidentInput, type PresidentTrait,
} from "./staff/president.js";
export { INTERIM_KEEP } from "./staff/offseason.js";
export { isInterimContract } from "./staff/world.js";
export {
  candidateReport, readResume, reputation, experiencePoints, inTree, firedStigma, hasRunSomething,
  sideLean, unprovenPenalty, expectedShare, rosterExpectation,
  type CandidateReport, type ResumeLine, type Evaluator, type ReportInput,
} from "./staff/evaluate.js";
export { summariseSeason } from "./staff/summarise.js";
export { staffSteps, STAFF_STEP_PREFIX, STAFF_DAYS, type StaffStepsConfig } from "./staff/steps.js";
export { rosterFit } from "./staff/style.js";
export { makeCoach, drawDisguise, type Cohort } from "./staff/makeCoach.js";
export { makeRatings, seatScore, averageSkill, COACH_SKILLS, MEETING_SKILLS, PERSONALITY_SKILLS, type CoachRatings } from "./staff/ratings.js";
export { initStandIn, standInSeason, collegeRecord, programStrength, type StandInState } from "./staff/standIn.js";
export { FORMER_WARMUP, NFL_HC_SPREAD, staffTurnoverCheck, type FormerTally, type TurnoverReport, type SeasonTally, type Band } from "./staff/check.js";
export {
  currentJob, isRetired, seatOf, sideOf, winShare,
  type StaffWorld, type TeamSeasonSummary,
} from "./staff/world.js";
export {
  SEATS, COORDINATOR_SEATS, SEAT_SIDE, SCHEMES, SEAT_WEIGHTS, STYLE_MATCH, STAFF_TUNING, COLLEGE_PROGRAMS,
  type Seat, type Side,
} from "./staff/tables.js";
// ADR-084: relationships (the ledger, L1; the carousel's own moves, L2).
export {
  wordFor, restPoint, seatRelationships, syncViews, checkViews, driftWeek, applyMove, applyStoryEffect, bossOf,
  viewHolders, viewKey, partyKey, STORY_MOVE_MAX,
  type RelationshipContext, type LedgerStep, type MoveRequest, type MoveOptions,
} from "./relationships/ledger.js";
export { applySeasonResults, applyFiring, applyHire, applyExtension } from "./relationships/staffMoves.js";
export {
  RELATIONSHIP_TUNING, RELATIONSHIP_MOVES, sitDownChance,
  type RelationshipMove, type RelationshipMoveId, type RiftRule,
} from "./relationships/tables.js";
// ADR-085: the salary cap and player contracts (the money rules).
export {
  leagueYear, transactionYear, isAfterJune1, isTop51Window, proration, capNumber, guaranteedOf, withCapHits, prorate,
  endedYear, liveIn, designatedIn, releasePlayer, releaseRest, expireContract, restructure, teamCapTotal,
  type ReleaseOptions, type ReleaseResult, type RestructureOptions, type CapTotal,
} from "./cap/money.js";
export {
  earnsCreditedSeason, minimumSalary, minimumContract, seasonDealYears, signPracticeSquad, rookieContract, tagPrice, tagContract, tenderPrice,
  type SigningBase, type RookieSigning,
} from "./cap/signings.js";
export * as capRules from "./cap/rules.js";
export { ROOKIE_SCALE_2026 } from "./cap/rookieScale2026.js";
export {
  projectCaps, drawGrowth, historyGrowth, CAP_HISTORY, CAP_GROWTH,
  type CapForecast, type CapDrivers,
} from "./cap/capGrowth.js";
// ADR-086: the draft (order, compensatory picks, boards, draft day, cut-down day, the year turn).
export {
  draftOrder, draftGroups, draftPicks, settleConditions, strengthOfSchedule,
  type DraftGroup, type DraftOrderRow,
} from "./draft/order.js";
export {
  compensatoryPicks, compValue, netLosses, COMP_BANDS, COMP_SNAPS,
  type FreeAgentMove, type CompValue,
} from "./draft/compensatory.js";
export {
  buildBoard, boardError, gradeSd, consensusBoard, choose, needAt, boardValue,
  BOARD_ERROR, CONSENSUS_ERROR, OFF_BOARD, POSITION_VALUE, REPLACEMENT_GRADE, STARTERS, WANTED, CHOICE,
  type Rate, type Board, type ChooseInput,
} from "./draft/board.js";
export { runDraftDay, UDFA, type DraftDayInput, type DraftDayResult } from "./draft/draftDay.js";
export { campRate, campViews, type CampRead } from "./draft/campRead.js";
export { runCutdown, seasonsIn, LEAN_POINTS, NEWER_PLAYER_SEASONS, CLAIM_MARGIN, SAVING_MOST, STREET_MARGIN, SQUAD_VETERANS, type CoachLean, type CutdownInput } from "./draft/cutdown.js";
export {
  draftSteps, turnYear, creditSeason, peopleFromSave, draftForSave, draftsAhead, waiverOrderFrom, movesFromPeople, averagePerYear, headCoachEvaluation, reserveMoves, DRAFT_DAYS, type DraftStepsConfig, type TurnYearOptions,
} from "./draft/steps.js";
export {
  placeSeasonEnding, reserveSeasonEnd, reserveWeek, waiverOrderOn, outForTheSeason, returnable, cutdownStamp, RESERVE_GAMES, RESERVE_RETURNS, RESERVE_WEEKS,
  type ReserveWeekInput,
} from "./draft/reserve.js";
export { signRookie, signSquad, signFuture, signStreetVeteran, release, retire, claimedDeal, liveContract, flatCap, type CapForSeason } from "./draft/money.js";
export {
  apyOf, newPayOf, marketCurves, percentileOf, pointPrice, quantile, ageFactor, ageFactorAt, legacyRuleAge, termFor, termAt, REAL_STRUCTURE, realStructure, valuePlayer, veteranContract, guaranteedShare, firstYearShareFor, REAL_FIRST_YEAR,
  REAL_TERM_VETERAN, REAL_TERM_MIX_VETERAN, termDrawn,
  type MarketCurve, type MarketCurves, type PriceList, type TermMix, type TermTable, type Valuation, type ValueAhead, type VeteranDeal,
} from "./cap/value.js";
export { TYPICAL_PAY_2026 } from "./cap/typicalPay2026.js";
// ADR-085 step 13: teams judge a man ahead, through their GMs' eyes.
export {
  aheadView, aheadOptionsOf, rookieYearsLeft, seasonMarks, decisionSeason, outlookPeriod, gmOf, gmEvaluation, outlookSkill, outlookError, AHEAD, type AheadView, type AheadContext, type AheadOptions,
  // ADR-085 step 14: the games a man is fit for (built switched off).
  DURABILITY_READ, type AheadDurability,
  // ADR-105 §8: a GM's tolerances on men who are not the draft's (built switched off).
  type AheadCharacter,
} from "./cap/ahead.js";
export { seatFuture, marketPayAt, type SeatDoubt, type SeatOptions, type SeatFutureInput } from "./cap/seatFuture.js";
export {
  needWeights, offerWorth, askingPrice, NON_MONEY_REACH, WINDOW_ASK, BARGAIN_WEEKLY, AGENT_SPREAD,
  lowestPrice, lastPays, takesMinimum, LOWEST_PRICE, TEAM_NEEDS,
  type NegotiationNeed, type OfferTerms, type MarketWindow, type LowestPrice, type LowestPriceRule, type TeamNeed, type TeamScores,
} from "./cap/negotiation.js";
export {
  leagueYearSteps, countsForComp, marketWindow, teamGrade, TAPE_SEASONS, winShareOf, rookieReserve, LEAGUE_YEAR_DAYS, MARKET, type LeagueYearConfig,
} from "./cap/leagueYear.js";
export { adjustedCap } from "./cap/seasonRoom.js";
export { secondDealShape, SECOND_DEAL_SHAPE } from "./cap/secondDeals.js";
export { marketError, knownMen, springSeasonOf } from "./cap/grades.js";
export { capForecast } from "./cap/forecast.js";
export { CAP_LEANING, capLeaning, capPlan, floorShortfall, planWithFloor, presidentOf, teamCapPlan, type CapPlan } from "./cap/leaning.js";
// ADR-103: the GM's read of the coach's money moves (nothing calls it yet), and his outlook for the briefings.
export {
  GM_READ, gmOutlook, gmRead,
  type GmOutlook, type GmRead, type GmReadInput, type GmRefusal, type GmWarning, type GmWarningKind, type GmWarningLevel, type MoneyMove,
  type RoutineRestructure, type SeasonBooks,
} from "./cap/gmRead.js";
// ADR-103 step 3: the GM's cap briefings at the money moments (only the coach's team; runSeason's `briefings`, which no walk names).
export {
  briefingInput, capBriefingSteps, capMomentDays, capMomentOn, weekBefore, type CalendarDay, type CapBriefingConfig,
} from "./cap/briefings.js";
// ADR-087: players age, grow and get hurt (off unless runSeason's `players` switches them on).
export { PLAYER_STEP_PREFIX, playerSteps, playerWeeks, emergencySignings, teamsPlayingNextWeek, type PlayerStepsConfig, type PlayerGameExtras } from "./players/steps.js";
export { developmentWeek, learningRate, RATING_GROUPS, type DevelopmentWeekInput, type DevelopmentWeekResult } from "./players/development.js";
// ADR-087 §12.2 (AB3): aging by ability, behind `aging: "ability"` (default "position").
export {
  ABILITY_CURVES, ABILITY_GROUP_MEMBERS, GROWTH_CURVE_SET, TECHNIQUE_KNEE, abilityRules,
  type AbilityCurveName, type AbilityCurves, type AgingOptions, type AgingRule,
} from "./players/aging.js";
// ADR-087 §12.13: each man's own hidden growth curve, behind `growth: "curve"` (default "standard").
export {
  BLIND_GROWTH, GROWTH_CURVE, TIMING_SEASONS, USE_YARDSTICK, curveGrowthOf, timingOf,
  type GrowthRule, type GrowthTiming,
} from "./players/growthCurve.js";
// ADR-087 §5, for the cap thread: expected availability over the regular-season games ahead (draw-free).
export {
  EXPECTED_BACKUP_SNAPS_PER_GAME, expectedAvailability, type Availability, type AvailabilityOptions,
} from "./players/availability.js";
export {
  gameInjuries, weekInjuries, healWeek, isAvailable, bandFor, seedPastInjuries,
  type InjuryResult, type GameInjuryInput, type WeekInjuryInput, type HealInput, type InjuryRiskInput,
} from "./players/injuries.js";
// ADR-087 §12.3.1 (AB5): injury risk by the depth-chart spot, behind `injuryRisk: "spot"` (default "group").
export { spotOf, spotAgeFactor, type InjuryRisk, type InjuryRiskProfile } from "./players/injurySpot.js";
// ADR-087 §12.3.7 (AB7): a copied `real:` kind read as this game's kind on the spot path (heal and the seeded past injuries).
export { realKindOf } from "./players/injurySpot.js";
export { REAL_OTHER_KIND, REAL_PART_KINDS } from "./players/injuryTables.js";
export { INJURY_RATES, INJURY_KINDS, REAL_SPOT_RATES, CONCUSSION_MARK, CONCUSSION_REPEAT, HEALING_BY_AGE } from "./players/injuryTables.js";
// ADR-087's AB9 refit (step S3): a steeper durability slope with the league's level held; `durabilityPerPoint` absent (today's slope) by default.
export { DURABILITY_SLOPE } from "./players/injuryTables.js";
// ADR-087's AB9 refit (the injury record a GM reads): each man's O and E by season, kept only with `keepInjuryRecord`, and its reader.
export { injuryRecordRead, type InjuryRecord } from "./players/injuryRecord.js";
export { timeLossShare, type ExpectedInput } from "./players/injuries.js";
// ADR-087 §12.3.6 (AB6): wear from contact taken, counted on the ability path; `perContact` 0 (no wear) by default.
export { CONTACT_ROLL_SETS, WEAR } from "./players/wear.js";
export { depthChartWeek, type DepthWeekInput, type DepthWeekResult, type WeekHope } from "./players/depthChart.js";
// ADR-110: a team's lineup set by hand.
export { lineupOrders, setLineupOrder, type LineupOrders, type PositionLine, type TeamOrders } from "./players/orders.js";
export { unsignedDay, drawPatience, forget, type UnsignedInput, type UnsignedResult } from "./players/unsigned.js";
export {
  FREE_AGENT_CHANCE, FREE_AGENT_CHANCE_DEALS, HURT_RETIRE, LET_GO_STOP, OWN_MOMENTS, RETIREMENT_CHANCE, RETIREMENT_CHANCE_DEALS, RETIREMENT_STREAM, ageRate, cashOwed, chanceByAgeBand, countStarts, hasDealAhead, hurtThisSeason, momentChance, ownMoment, ownRetirements, pushEach, pushHurt,
  STARTER_SHARE, bestProfile, mostCharted, retirementChance, retirementInputs, retirementRule, reviewOf, reviewSeason, startedIn, yearlyChances,
  type OwnRetirementInput, type OwnRetirementResult, type OwnTiming, type RetirementChanceModel, type RetirementInputs, type RetirementRule,
} from "./players/retirement.js";
export { lineupFor, teamLineup, type Lineup } from "./players/lineup.js";
export { changeBody, addPoints, type BodyChange } from "./players/body.js";
export { emptyMemory, type PlayerMemory, type PlayerWeek, type PastInjury, type RatingGroup, type RetirementReview, type SeasonStarts } from "./players/types.js";
// ADR-081 M1: the end-of-season meeting's truth side.
export { LUCK, pythagorean, seasonLuck, verdictOf, type LuckVerdict, type TeamLuck } from "./meeting/luck.js";
export {
  GROUP_OF, GROUP_WEIGHTS, GROUP_WEIGHTS_SOURCE, STRENGTH, UNIT_OF, leagueStrength, normalShare, startersOf, strengthWinShare, teamStrength,
  type MeetingGroup, type Starter, type TeamStrength, type Unit,
} from "./meeting/strength.js";
export {
  AGING_FROM, YEARLY_CHANGE, expectedChange, lastSeasonOf, projectPlayer, projectTeam, weakestGroups, type TeamProjection,
} from "./meeting/projection.js";
export { CHANGE_MARK, SEASON_GAMES, WINDOW, leagueTruth, windowOf, type LeagueTruthInput, type MeetingTruth } from "./meeting/truth.js";
export {
  DIFFICULTY, GRADES, LEANINGS, POINTS, POINT_MIX, certaintyOf, gmReport, gradeOdds, makeGm, pointSkill, rollGrade, volunteerChance,
  type GmReportInput,
} from "./meeting/gm.js";
export { broughtInBy, gmSince } from "./meeting/candour.js";
export { BAND_ORDER, COORDINATOR_POINTS, bandOf, coordinatorReport, type CoordinatorReportInput, type UnitBand } from "./meeting/coordinators.js";
export { HEAT, TEMPER, findClashes, stepsApart, type ClashInput, type ClashResult } from "./meeting/clash.js";
export { HEAD_COACH_POINTS, MEETING_LEAN, headCoachReport, tiltWindow, type HeadCoachReportInput } from "./meeting/headCoach.js";
export {
  MEET_HALFWAY_VIEW, applyMeetingMoves, holdMeeting, meetingStaff, reportCard, type MeetingInput, type MeetingOutcome, type ReportCardLine,
} from "./meeting/meeting.js";
export { MEETING_STEP_PREFIX, meetingLeans, meetingSteps, seasonOverAt, type MeetingStepsConfig } from "./meeting/steps.js";
// ADR-093 step 1: the league's officiating crews (made for a new league, carried into each new season).
export { CREW_RULES } from "./officials/tables.js";
export {
  makeCrews, carryCrews, crewsProblem, crewIdFor, officialsRng, type CrewAssignment, type SeasonOfficiating,
} from "./officials/crews.js";
export { assignWeek, crewWeek, weekRng, type AssignWeekInput } from "./officials/assign.js";
export { seasonOfficials, type OfficiatingInput, type SeasonOfficials } from "./officials/season.js";

// ADR-094: leans from patient to win-now, and job pressure.
export {
  LEAN_CENTER, LEAN_NUDGE, LEAN_SPREAD, WIN_NOW_LEAN, WIN_NOW_STREAM, drawWinNowLean, leanHolderOf, winNowLean, withWinNowLean,
  type LeanHolder,
} from "./winNow/lean.js";
export { CONTRACT_YEAR_PRESSURE, PRESSURE_PUSH, gmPressure, headCoachPressure, workingLean, type SeasonSoFar } from "./winNow/pressure.js";
export {
  PLAYOFF_ODDS, STANCE, guessChance, missSd, playoffChance, readSkill, recordsAfter, stanceFor, stepToward, stepsBetween, weeklyStance,
  type WeekRead, type WeeklyStanceInput, type WeeklyStanceResult,
} from "./winNow/stance.js";
export { LINEUP_HOPES, lineupHopes, losingStreaks, type LineupHope } from "./winNow/lineupHopes.js";

export { tradePlayer, salaryLeft, type TradeMoneyResult } from "./trades/money.js";
export { tradeWindowOpen, tradeableDrafts } from "./trades/window.js";
export {
  PICK_COUNT, marketValue, surplusValue, surplusCapShare, SURPLUS_BANDS, objectiveValue, marketWeight, MARKET_WEIGHT,
  FUTURE_DISCOUNT, BLEND, GM_CURVES, GM_CURVE_NAMES, ANALYTIC_CURVES, TRADITIONAL_CURVES,
  gmCurveValue, PICK_CURVE, FUTURE_PICK_DIAL, drawPickCurve, pickCurveOf, drawFuturePickDial, futurePickDialOf, HOT_SEAT_HURRY,
  COURSE_TILT, CLASS_SPREAD, classGrade, classMultiplier, landingSpread, gmPickValue,
  type GmCurve, type ClassGrade, type Landing, type PickValueInput,
} from "./trades/pickValue.js";
export {
  FRONT_OFFICE_STYLE, FRONT_OFFICE_STYLE_STREAM, drawFrontOfficeStyle, frontOfficeStyleOf, analyticShare, styleLean,
  TRADE_STYLE, TRADE_STYLE_STREAM, tradeStyleOf,
} from "./trades/style.js";
export { TRADE_TRAITS, holdsTradeTraits, withTradeTraits, holdTradeTraits, type StyleDraw } from "./trades/traits.js";
export {
  PLAYER_VALUE, BIAS, OWN_CURVE_READ, netSurplus, biasFactor, styleRead, pickUnitDollars, toPickUnits, equivalentPick,
  type SeasonAhead, type SurplusInput, type OwnBiasInput,
} from "./trades/playerValue.js";
export { seasonsAheadFor, playerTradeValue, type TradeValueContext } from "./trades/valueOf.js";
export {
  windowDeals, heldPicks, physicalRead, TRADE_STREAM, TRADE_DAY, CALLS_PER_DEAL, ROUNDS, CONCERN_DISCOUNT, COLD_FEET,
  tradeSide, movePick, marketContext, marketDay, callsToday, executeDeal, dealFits, tradeableMen, keepsSide, sidesHold,
  type TradeStepsConfig, type TradeSide, type MarketContext, type MarketDay, type UserCall, type HeldDeal,
} from "./trades/market.js";
export { tradeSteps, BUZZ_DAYS } from "./trades/steps.js";
export {
  USER_TALKS, EMPTY_BOOK, bookOf, withBook, isEmptyBook, patienceOf, callWeight, standsUntil, addDays, bookForSave, bookFromSave,
  type UserSeat, type TalkEndReason, type TalkRecord, type TradeBook, type Patience,
} from "./trades/book.js";
export {
  tradeDesk, userTalks, usersTurn, dealWorth, checkPieces, proposeAround, openToUser, holdForCoach, talkUpkeep, piecesStand,
  type TradeDesk, type DeskAsk, type DeskAnswer, type DeskRefusal, type DeskReply, type DeskResult, type UserTalkView,
} from "./trades/talks.js";
export { draftBuzz, qbRansom, draftDayTrades, survivalGone, waitRatio, BUZZ, QB_RANSOM, DRAFT_TRADES, type BuzzPayload, type DraftTradeConfig } from "./trades/draftDay.js";
export {
  CLASS_READ, REGRADE_MOMENTS, classValue, classNorm, trueStrength, regradesPassed, isRegradeDay, fogAt, publicStrength, classMen, classReads,
  landingMissSd, landingReads, type ClassStrength, type ClassNorm, type MakeClass,
} from "./trades/reads.js";
export type { OnTheClock, OnTheClockView, OnTheClockTrade } from "./draft/draftDay.js";

// ADR-096 step 2: fan and media mood.
export { MOOD, MOOD_STREAM } from "./mood/rates.js";
export { expectedPoints, readGame, type GameRead, type LeagueBase } from "./mood/game.js";
export { emptyMoodMemory, type MoodMemory } from "./mood/memory.js";
export { MOOD_STEP_PREFIX, moodSteps, seatedMen, subjectKey, type MoodStepsConfig } from "./mood/steps.js";

// ADR-102 step 3: the players' weekly mood, the locker room and the coaches' acceptance.
export { STAGE_AGES, STAGE_WEIGHTS, careerStage, stageWeight, type CareerStage } from "./personality/stage.js";
export {
  ACCEPTANCE, CAMP_STANCE, COMPLAINT, EDGE, EDGE_STREAM, LEAGUE_CHARACTER, OFF_FIELD, OFFSEASON_MOOD, REHAB, RETIREMENT_WATCH, ROOM, SEASON_HOLDOUT, SIGNING, TRADE_REQUEST, WEEKLY_MOOD,
} from "./personality/rates.js";
export {
  emptyPersonalityMemory, type AcceptanceSeat, type GrudgeMemory, type OffFieldMark, type PersonalityMemory, type PublicStance, type RehabMemory,
  type RequestMemory, type RiftMemory, type StanceMemory, type SuspensionMemory, type UnitMemory, type WatchMemory,
} from "./personality/memory.js";
export {
  coachingStyleScore, damperOf, injurySour, loyaltyScore, moneyScore, moodMove, playingTimeScore, roleClarityScore, roomScore,
  spiteScore, windowScore, winningScore, type NeedTerm,
} from "./personality/needs.js";
export { acceptanceAfter, drawEdge, reachOf, readRoom, standingOf, type RoomVoice } from "./personality/room.js";
export { PERSONALITY_STEP_PREFIX, personalitySteps, springFade, type PersonalityStepsConfig } from "./personality/steps.js";
export {
  STANCE_STREAM, bonusBackShare, campFinePerDay, campStanceChance, campStanceOf, campStanceWeek, campWeeks, giveInChance, goOnChance,
  holdoutChance, isCampsLastDay, isReportingDay, isTagDeal, offChartForStances, seasonAsk, seasonBonusBackShare, seasonGiveInChance,
  raiseOffered, raiseWanted, signedShare, stakeOf, stanceLimit, stanceShopChance, stanceStep, tableChance, tableReader, yearBonus, type StanceStepConfig,
} from "./personality/stances.js";
export { didNotReport, gamesNotReported, hasNotReported, placeDidNotReport, reportedMen, returnDidNotReport, suspendedMen } from "./personality/didNotReport.js";
// ADR-105 step 3: trade requests.
export {
  REQUEST_STREAM, causeOf, isRequestMoment, isTalkable, onTheBlock, promisedPlayingTime, publicChance, requestChance, requestMoments,
  requestOf, requestStep, shopChance, talkChance,
} from "./personality/requests.js";
// ADR-105 step 4: rehab plans and rifts.
export {
  REHAB_STREAM, agreeChance, doubtChance, gamesAtStake, isRift, ownWayChance, rehabFine, rehabOf, rehabStep, riftGiveInChance, riftPublicChance,
  sharedChance,
} from "./personality/rehab.js";
export { holdsRift, riftShare } from "./personality/rift.js";
// ADR-105 step 5: who stops, and the retirement watch.
export {
  WATCH_DAY, WATCH_STREAM, answerTalkChance, restShare, stopLean, stopPushes, talkStays, watchCause, watchChance, watchStep, type WatchStepConfig,
} from "./personality/watch.js";
export { leavingShare, plansForExit, watchOf } from "./personality/leaving.js";
// ADR-105 step 7: players against an assistant, and coordinators let go in season.
export {
  COMPLAINT_STREAM, complaintStep, giveUpChance, goChance, hasCase, keepUnit, shortfall, unitPlay, workRead,
  type ComplaintStepConfig, type UnitPlay, type UnitReading, type UnitSeat,
} from "./personality/complaints.js";
// ADR-105 step 8: the president's hand.
export {
  PRESIDENT_HAND, PRESIDENT_HAND_STREAM, fancied, handReach, hasTheTalks, interimCandidates, interimLiking, interimOfHis, keepHim, notForTrade,
  playedForReader, wantsAName, worthToHim, type MarketMen, type PlayedFor,
} from "./staff/hand.js";
export { handStep } from "./staff/handStep.js";
// ADR-105 step 6: what each team is to a man who weighs its offer, and the GMs' tolerances outside the draft.
export {
  coStarScore, competitionScore, lastExits, offerReader, orgCompetenceScore, pastSeasons, reunionScore, sharedPast, spitePull,
  type CoachedAt, type LastExit, type OfferFacts, type OfferPeople, type OfferReader, type PastSeasons,
} from "./personality/offers.js";
// ADR-105 step 10: off-field marks and suspensions.
export {
  OFF_FIELD_STREAM, OFF_FIELD_TOLERANCE_KEY, conductChance, gamesFor, gamesForGrave, gamesServed, graveOf, holdOffFieldTolerances, isSuspended,
  letGoChance, markChance, marksOf, offFieldTolerance, publicImage, readRisk, rollRisk, servingMen,
} from "./personality/offField.js";
export { offFieldStep } from "./personality/offFieldStep.js";
export { characterStep, leagueCharacter, publicStancesAfter, type LeagueCharacter, type LeagueCharacterInput } from "./personality/character.js";
export {
  CHARACTER, CHARACTER_KINDS, CHARACTER_TRAITS, KIND_TRAITS, PRIOR, TOLERANCE_KEYS, TOLERANCE_STREAM,
  concern, draftCharacter, drawTolerances, gmLine, holdCharacterTolerances, holdsTolerances, readAccuracyOf, tolerancesOf,
  type CharacterKind, type CharacterLeak, type CharacterRead, type CharacterTrait, type DraftCharacter, type DraftCharacterInput, type Tolerances,
} from "./draft/character.js";
