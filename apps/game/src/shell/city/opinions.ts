/**
 * What the fans at the bar and the writers on television say (ADR-111 D6, D7). The host sends a feeling as one of
 * seven words and why it is so as short strings; everything said here is a wording of those two. A feeling and its
 * reason can point different ways, so a sentence about a reason says what happened and never where the feeling went.
 *
 * The words are picked by the week and by who is talking about whom: the same sheet reads the same when it is opened
 * again, and another week reads differently.
 */
import type { MoodAudience, MoodSeat, PublicMood, PublicOpinion, PublicView } from "@ff/contracts";
import { wild } from "../../scenes/pens.js";

/** What a reason is said about. */
export type Subject = "team" | "coach" | "gm" | "offense" | "defense" | "man";
/** Whose feeling is put into words: the team's, yours, another coach's, a man's. */
export type Who = "team" | "you" | "coach" | "man";

export const MOODS: readonly PublicMood[] = ["FURIOUS", "ANGRY", "UNHAPPY", "SPLIT", "PLEASED", "HAPPY", "THRILLED"];
type Feelings = Readonly<Record<PublicMood, readonly string[]>>;

export const FEELINGS: Readonly<Record<MoodAudience, Readonly<Record<Who, Feelings>>>> = {
  FANS: {
    team: {
      FURIOUS: ["Fit to be tied", "Ready to throw the remote", "Do not even bring it up"],
      ANGRY: ["Hot under the collar", "Mad, and saying so", "Grumbling into their glasses"],
      UNHAPPY: ["Down in the mouth", "Not having much fun", "Sighing a lot"],
      SPLIT: ["Arguing both ways", "Half in, half out", "Depends which stool you ask"],
      PLEASED: ["Feeling all right about it", "Nodding along", "Cautiously buying a round"],
      HAPPY: ["In a very good mood", "Grinning into their beers", "Loving this team"],
      THRILLED: ["Walking on air", "Out of their minds, the good way", "Already pricing playoff tickets"],
    },
    you: {
      FURIOUS: ["They want your head", "Your name is a bad word in here", "Nobody would buy you a drink tonight"],
      ANGRY: ["They are sore at you", "You are getting an earful", "Plenty of them think you are blowing it"],
      UNHAPPY: ["Not sold on you", "They wish you would do better", "You get more groans than cheers"],
      SPLIT: ["The bar cannot agree on you", "Some back you, some do not", "You are good for an argument"],
      PLEASED: ["They like what they see from you", "You are all right by them", "You have them on your side, mostly"],
      HAPPY: ["They are glad you are here", "Your name gets a cheer", "They think you know your business"],
      THRILLED: ["They would carry you home", "They want a statue of you", "You drink free in here"],
    },
    coach: {
      FURIOUS: ["They want somebody else in that job", "Nobody in here will defend this one", "Booed by name"],
      ANGRY: ["Getting it in the neck", "Very short of friends in here", "Blamed, and loudly"],
      UNHAPPY: ["Under the hairy eyeball", "Not winning them over", "Getting some side-eye"],
      SPLIT: ["The jury is still out", "Some for, some against", "No verdict yet"],
      PLEASED: ["Getting a friendly nod", "Well thought of just now", "Earning some credit"],
      HAPPY: ["A favorite at the bar", "Getting plenty of love", "Toasted by name"],
      THRILLED: ["They think this one walks on water", "To hear them tell it, a genius", "Nobody is allowed to say a bad word"],
    },
    man: {
      FURIOUS: ["They have had it with him", "Booed every time his face comes on", "They want him on the bench yesterday"],
      ANGRY: ["They are all over him", "He is catching it", "Not a popular man in here"],
      UNHAPPY: ["They want more from him", "Some muttering when he comes up", "Losing patience with him"],
      SPLIT: ["Two camps on him", "Nobody can make up their mind", "Start an argument with his name"],
      PLEASED: ["They are warming to him", "He gets a thumbs-up", "Liked, and getting more so"],
      HAPPY: ["A favorite in here", "They love this guy", "His shirt is all over the room"],
      THRILLED: ["They would follow him anywhere", "King of the bar", "They cannot stop talking about him"],
    },
  },
  MEDIA: {
    team: {
      FURIOUS: ["Scathing", "Out of patience", "Writing it as a collapse"],
      ANGRY: ["Sharply critical", "Unimpressed, and saying why", "Asking hard questions"],
      UNHAPPY: ["Doubtful", "Not yet persuaded", "Finding more faults than merits"],
      SPLIT: ["Reserving judgment", "Of two minds", "Seeing a case either way"],
      PLEASED: ["Quietly approving", "Giving fair credit", "Inclined to believe"],
      HAPPY: ["Openly complimentary", "Taking this team seriously", "Running warm pieces"],
      THRILLED: ["Close to gushing, for them", "Reaching for big words", "Calling it the story of the season"],
    },
    you: {
      FURIOUS: ["The columns are asking for a change", "They have stopped giving you the benefit of the doubt", "Your decisions are being taken apart in print"],
      ANGRY: ["They are pointed about your work", "You are the subject of a hard column", "They hold you responsible"],
      UNHAPPY: ["They have doubts about you", "Your choices are being questioned", "Not yet convinced by you"],
      SPLIT: ["The press box is divided on you", "They have not reached a verdict on you", "Good and bad in about equal type"],
      PLEASED: ["They give you your due", "Your work is read kindly", "They lean your way"],
      HAPPY: ["They rate your work highly", "You are getting good ink", "They say you have this team pointed right"],
      THRILLED: ["They write about you as if you invented it", "Your name is in the best-coach talk on the air", "About as much praise as a desk will print"],
    },
    coach: {
      FURIOUS: ["The case for a change is being made", "Under open fire", "Written off for now"],
      ANGRY: ["Criticized by name", "Facing hard questions", "Getting a rough press"],
      UNHAPPY: ["Viewed with some doubt", "Under review", "Not getting much credit"],
      SPLIT: ["No settled view", "Judgment withheld", "Mixed notices"],
      PLEASED: ["Getting fair notices", "Credited for the work", "Well regarded at present"],
      HAPPY: ["Praised by name", "Getting very good notices", "Mentioned as a reason things work"],
      THRILLED: ["Talked of as a future head man", "Held up as the model", "Receiving rare praise"],
    },
    man: {
      FURIOUS: ["The desk wants a change at his spot", "Singled out, harshly", "Treated as a problem that needs solving"],
      ANGRY: ["Criticized, with film to back it", "Named among the faults", "Getting a hard look"],
      UNHAPPY: ["Seen as falling short", "Under some scrutiny", "Not impressing"],
      SPLIT: ["No agreement on him", "Still being weighed", "Reviews are split"],
      PLEASED: ["Getting a good mention", "Winning people over", "Noted with approval"],
      HAPPY: ["Praised in print", "Earning real praise", "Picked out as a strength"],
      THRILLED: ["The subject of the glowing piece", "Spoken of among the best", "Given the full feature treatment"],
    },
  },
};

export type Moved = PublicOpinion["moved"];
/** Where a feeling went, said by itself: a label beside the feeling. */
export const MOVED: Readonly<Record<MoodAudience, Readonly<Record<Moved, string>>>> = {
  FANS: { UP: "Warmer this week", DOWN: "Cooler this week", STEADY: "No change this week" },
  MEDIA: { UP: "Kinder this week", DOWN: "Harsher this week", STEADY: "No change this week" },
};

// ---- the reasons -------------------------------------------------------------------------------------

type ByAudience = Readonly<Record<MoodAudience, readonly string[]>>;
const both = (fans: readonly string[], media: readonly string[]): ByAudience => ({ FANS: fans, MEDIA: media });

type Reasons = Readonly<Record<string, ByAudience>>;

/** {n} is the length of a streak. */
const TEAM: Reasons = {
  WIN_OVER_BETTER_TEAM: both(
    ["We were supposed to lose that one. Nobody told the boys.", "Took down a team that was meant to beat us.", "They had the better team on paper. Paper does not tackle."],
    ["The win came against a side most people had ahead of them.", "They beat an opponent that was expected to beat them.", "That was not a result many had penciled in."],
  ),
  WIN_OVER_WORSE_TEAM: both(
    ["We were supposed to win that and we did. I will take it.", "Beat a team we ought to beat. That is the job.", "No prizes for beating that lot, but a win is a win."],
    ["The win was the expected one.", "They beat a side they were favored over, which settles little.", "An opponent they should handle was handled."],
  ),
  LOSS_TO_BETTER_TEAM: both(
    ["They are a good team. Still hate it.", "Lost to the better side. Doesn't mean I have to like it.", "We were underdogs and we played like it."],
    ["The defeat came against a stronger opponent.", "Few expected them to win it, and they did not.", "The better team on paper was the better team on the field."],
  ),
  LOSS_TO_WORSE_TEAM: both(
    ["How do you lose to that team? I am asking.", "That is a team we beat in our sleep. Somebody was asleep.", "Losing to that bunch is going to follow us around."],
    ["They lost to a side they were expected to beat.", "This was a game they had every reason to win.", "The opponent was there to be beaten and was not."],
  ),
  TIE: both(
    ["A tie. What are we supposed to do with a tie?", "All that yelling and nobody wins."],
    ["The game finished level, which pleases nobody.", "Neither side could settle it."],
  ),
  BLOWOUT_WIN: both(
    ["We ran them out of the building.", "That was a good old-fashioned stomping.", "You could have gone home at the half and missed nothing."],
    ["The margin left no room for argument.", "They won it by three scores or more.", "It was not a contest for long."],
  ),
  BLOWOUT_LOSS: both(
    ["We got flattened. I turned it off, then turned it back on like a fool.", "That was not a football game, that was a mugging.", "Got run clean off the field."],
    ["The size of the defeat is the story.", "They were beaten by three scores or more.", "They were never close enough to matter."],
  ),
  BLOWN_LEAD: both(
    ["We had that game. Had it. Gave it away.", "A lead like that and we hand it back with a bow on it.", "Never sit back on a lead. Every kid on every block knows that."],
    ["A two-score lead was allowed to get away.", "They were well ahead and did not stay there.", "The game was theirs to close and they did not close it."],
  ),
  COMEBACK: both(
    ["Dead and buried, then up out of the ground. What a team.", "I had my coat on. I took it off again.", "Down two scores and they would not quit."],
    ["They recovered from two scores down.", "A large deficit was erased.", "The comeback will be replayed all week."],
  ),
  WON_LATE: both(
    ["Took ten years off my life, but we got it.", "Left it late, like always. Do they enjoy this?", "Snatched it right at the end. Beautiful."],
    ["The game was decided late, in their favor.", "They found the winning points when it was nearly gone.", "A close finish went their way."],
  ),
  LOST_LATE: both(
    ["Right at the end. It is always right at the end.", "One stop, one play, that is all I wanted.", "We let it slip with the clock running out."],
    ["It was lost in the closing stretch.", "A close finish went against them.", "The last word belonged to the other side."],
  ),
  HOME_LOSS: both(
    ["And in our own house, with all of us yelling.", "Losing at home stings twice.", "I paid for that seat."],
    ["It happened in front of their own crowd.", "Home field gave them nothing.", "Their own stadium saw it."],
  ),
  WINNING_STREAK: both(
    ["That is {n} straight. Do not touch anything.", "{n} in a row and I am not washing this jersey.", "Winners of {n} on the trot. Say it again."],
    ["They have now won {n} in a row.", "The winning run stands at {n}.", "That makes {n} straight victories, long enough to be no accident."],
  ),
  LOSING_STREAK: both(
    ["That is {n} in a row. I counted twice.", "{n} straight losses. My kids think this is normal.", "Somebody stop the bleeding. It has been {n} games."],
    ["They have now lost {n} in a row.", "The losing run stands at {n}.", "That makes {n} straight defeats, too many to call bad luck."],
  ),
  COACH_FIRED: both(
    ["They fired the coach. About time somebody did something.", "New voice on the sideline coming. Fine by me."],
    ["The head coach has been dismissed.", "The club has made a change at head coach."],
  ),
  GM_FIRED: both(
    ["The front office got a shake. Somebody upstairs is listening.", "They showed the general manager the door. Now build us something."],
    ["The general manager has been dismissed.", "The club has made a change in the front office."],
  ),
  BIG_SIGNING: both(
    ["We went shopping and came back with a big one.", "Finally, somebody opened the wallet."],
    ["The club spent heavily on a free agent.", "One of the larger deals on the market was theirs."],
  ),
  FIRST_ROUND_PICK: both(
    ["New first-rounder in town. I have already watched his college tape twice.", "Draft night came and we got our man."],
    ["A first-round pick has joined the roster.", "The first-round choice is in."],
  ),
  NEW_HIRE: both(
    ["New face in the building. Let's see what he's got.", "Somebody new on the staff. I'm listening."],
    ["A new hire has joined the staff.", "The staff has a new member."],
  ),
  NO_GAME: both(
    ["No game, so it's the last one all over again.", "A Sunday with no team. I mowed the lawn.", "Nothing to yell at this week, and they're yelling at each other."],
    ["They did not play.", "There was no game to add to the record.", "With no game, there is nothing new to judge."],
  ),
};
/** The same reasons once your season is over. */
const TEAM_DONE: ByAudience = both(
  ["Season's over. Doesn't stop anybody going back over it.", "No more games, and they're still replaying them in here.", "Nothing left to do but talk about next year."],
  ["The season is finished and the accounting goes on.", "With no games left, the year is being reviewed.", "Attention has turned from the schedule to the record."],
);

/** About the head coach. No "he" and no "she": the job may be yours. */
const COACH: Reasons = {
  WIN_OVER_BETTER_TEAM: both(
    ["Outcoached them, plain and simple.", "That game plan beat a team that should have beaten us."],
    ["The sideline got the better of a stronger opponent.", "Beating that opponent reflects well on the preparation."],
  ),
  WIN_OVER_WORSE_TEAM: both(
    ["Had them ready for a game we had to win.", "No slipping on a banana peel. Good."],
    ["The expected result was delivered without giving it away.", "Winning the games one should win is part of the job."],
  ),
  LOSS_TO_BETTER_TEAM: both(
    ["Good team, sure. Still needed a better plan.", "Nobody expected it, but somebody could have tried something."],
    ["The opponent was stronger, which explains part of it.", "Losing to a better side is the lesser charge against any sideline."],
  ),
  LOSS_TO_WORSE_TEAM: both(
    ["Losing to them is on the sideline. Has to be.", "You cannot show up that flat against that team."],
    ["A defeat by a weaker side is laid at the head coach's door.", "Questions about preparation follow a loss like that."],
  ),
  TIE: both(
    ["Somebody go for it next time.", "Playing for a tie is no way to live."],
    ["The late decisions that produced a tie will be debated.", "A level finish leaves the clock management under discussion."],
  ),
  BLOWOUT_WIN: both(
    ["Had them so ready it was not fair.", "Foot on their throats from start to finish."],
    ["A margin like that speaks well of the week's work.", "The preparation showed in the margin."],
  ),
  BLOWOUT_LOSS: both(
    ["Getting run over like that starts at the top.", "Where was the adjustment? Any adjustment."],
    ["A rout puts the whole week of preparation in question.", "No adjustment from the sideline made a dent."],
  ),
  BLOWN_LEAD: both(
    ["Sat on the lead and got bit. Classic.", "Who let off the gas? We all know who."],
    ["Game management with the lead is the obvious question.", "The handling of a big lead will not survive review."],
  ),
  COMEBACK: both(
    ["Never let them quit. That's coaching.", "Whatever got said on that sideline, say it again."],
    ["Keeping a team in it from that far back is to the sideline's credit.", "The team did not fold, and that is usually coached."],
  ),
  WON_LATE: both(
    ["Cool head at the end, I'll give you that.", "Got the last calls right for once."],
    ["The late decisions held up.", "The closing minutes were handled well."],
  ),
  LOST_LATE: both(
    ["That clock work at the end. Don't get me started.", "Two minutes left and nobody had a plan?"],
    ["The closing minutes invite a second look at the calls.", "The end-game choices did not come off."],
  ),
  HOME_LOSS: both(
    ["Protect the house. Is that too much?", "Home crowd deserved a better plan."],
    ["Home games are the ones a coach is expected to bank.", "A home defeat is counted twice against a staff."],
  ),
  WINNING_STREAK: both(
    ["{n} straight. Whoever is steering this, keep steering.", "You do not win {n} in a row by luck."],
    ["A run of {n} wins is a coaching record worth noting.", "{n} consecutive wins settle a good deal about the sideline."],
  ),
  LOSING_STREAK: both(
    ["{n} in a row. At some point that is coaching.", "{n} straight and I still hear 'we'll look at the film.'"],
    ["A run of {n} defeats puts the job under discussion.", "After {n} straight losses the explanations are wearing thin."],
  ),
  NEW_IN_SEAT: both(
    ["New at this job, so I'm keeping my powder dry.", "Still unpacking boxes up there."],
    ["The appointment is recent, and views are early.", "There is little record in this job to judge."],
  ),
  NEW_HIRE: both(
    ["Just hired. Prove it.", "Fresh start on the sideline."],
    ["The hire is new and untested here.", "A new appointment starts with a clean sheet."],
  ),
  NO_GAME: both(
    ["Week off. Draw up something nice.", "Hard to mess up a week with no game."],
    ["No game means no new decisions to weigh.", "There was nothing on the sideline to assess."],
  ),
};
const COACH_DONE: ByAudience = both(
  ["Long winter to think about it.", "Spring can't come soon enough to fix things."],
  ["The head coach's season is now judged as a whole.", "The verdict on the sideline is for the full year."],
);

/** About the general manager: what was built, more than what was called. */
const GM: Reasons = {
  WIN_OVER_BETTER_TEAM: both(
    ["Turns out the roster can play.", "Built a team that can knock off a big one. Fine."],
    ["The roster held its own against a stronger one.", "A win like that flatters the way the team was put together."],
  ),
  WIN_OVER_WORSE_TEAM: both(
    ["Good enough to beat that bunch. I'd hope so.", "The roster did what it was bought to do."],
    ["The roster was the stronger one and showed it.", "Beating a weaker side says little about how it was built."],
  ),
  LOSS_TO_BETTER_TEAM: both(
    ["They have better players. Whose job is that?", "You want to beat teams like that? Go get the guys."],
    ["The gap in talent was visible.", "The defeat underlined what the roster still lacks."],
  ),
  LOSS_TO_WORSE_TEAM: both(
    ["We paid for this roster to lose to that one?", "If that team can beat us, somebody shopped badly."],
    ["A loss to a weaker side raises questions about the roster's depth of quality.", "The roster looked better on paper than on the field."],
  ),
  TIE: both(
    ["Built to tie. Wonderful.", "A tie. Somebody find me one more player."],
    ["One more difference-maker might have settled it.", "The tie neither helps nor hurts the case for the roster."],
  ),
  THIN_BEHIND_HURT_STARTER: both(
    ["A starter goes down and there's nobody behind him. Nobody.", "Who was the plan if he got hurt? There was no plan.", "Get us a backup who can play."],
    ["An injured starter has exposed a lack of cover.", "The depth behind an injured starter is not there.", "No adequate replacement was lined up for a hurt starter."],
  ),
  AGING_OFFENSE: both(
    ["That offense has a lot of miles on it.", "The offense is getting long in the tooth. Who's next?"],
    ["The offense is aging and the succession is unclear.", "Several starters on offense are near the age where play slips."],
  ),
  AGING_DEFENSE: both(
    ["That defense needs young legs.", "Our defense is getting old before our eyes."],
    ["The defense is aging and will need replacing.", "Age on defense is a problem that is coming due."],
  ),
  TIGHT_CAP_NEXT_YEAR: both(
    ["And next year's money is already spent. Great.", "Heard the cupboard's bare for next year."],
    ["Next season's cap leaves little room to move.", "The books for next year are unusually tight."],
  ),
  NEW_IN_SEAT: both(
    ["New in the chair. I'll wait to see the draft.", "Hasn't had time to break anything yet."],
    ["The tenure is too short to read.", "It is early in this front office's time."],
  ),
  NEW_HIRE: both(
    ["New boss upstairs. Get to work.", "Just in the door. Surprise me."],
    ["The new general manager inherits this roster.", "The appointment is recent."],
  ),
  NO_GAME: both(
    ["No game. Go find us a player, then.", "Quiet week upstairs, I hope not too quiet."],
    ["Without a game, the roster questions stand where they were.", "Nothing on the field tested the roster this week."],
  ),
};
const GM_DONE: ByAudience = both(
  ["Now comes the part where you fix it upstairs.", "Draft and free agency. Don't blow it."],
  ["The work moves to contracts and the draft.", "The front office's answer will come in the offseason."],
);

const OFFENSE: Reasons = {
  OFFENSE_ABOVE_EXPECTED: both(
    ["The offense put up more points than anybody figured.", "We moved it on them. More of that.", "That offense had some juice."],
    ["The offense scored more than the matchup suggested.", "The points total beat expectation.", "Production on offense ran ahead of forecast."],
  ),
  OFFENSE_BELOW_EXPECTED: both(
    ["The offense should have scored more. A lot of punting going on.", "Where were the points?", "I have seen better drives in traffic."],
    ["The offense scored less than the matchup suggested.", "The points total fell short of expectation.", "Production on offense ran behind forecast."],
  ),
  NEW_IN_SEAT: both(
    ["New to calling our offense. Early days.", "Still learning where the bathrooms are."],
    ["New in the role, with a short record.", "The appointment is recent."],
  ),
  NEW_HIRE: both(
    ["New offense man. Show me some points.", "Just hired. Open it up."],
    ["The offense has a new coordinator.", "A new voice is running the offense."],
  ),
  NO_GAME: both(
    ["Nothing to complain about on offense this week. Give it time.", "No snaps, no gripes about the play calls."],
    ["The offense did not play.", "There were no play calls to review."],
  ),
};
const OFFENSE_DONE: ByAudience = both(
  ["A whole winter to draw up new plays.", "Go back to the drawing board and stay a while."],
  ["The offense will be judged on the full season.", "The year's offensive work is under review."],
);

const DEFENSE: Reasons = {
  DEFENSE_ABOVE_EXPECTED: both(
    ["The defense gave up less than anybody figured.", "Those boys hit somebody. Loved it.", "Stingy. My favorite word."],
    ["The defense allowed fewer points than the matchup suggested.", "The opponent was held below expectation.", "The defense ran ahead of forecast."],
  ),
  DEFENSE_BELOW_EXPECTED: both(
    ["The defense let them walk up and down the field.", "Somebody tackle somebody.", "Way too many points given up."],
    ["The defense allowed more points than the matchup suggested.", "The opponent scored above expectation.", "The defense ran behind forecast."],
  ),
  NEW_IN_SEAT: both(
    ["New to our defense. Jury's out.", "Just got here. We'll see."],
    ["New in the role, and thinly documented.", "The defensive appointment is recent."],
  ),
  NEW_HIRE: both(
    ["New defense man. Make them hurt.", "Just hired. Bring some nasty."],
    ["The defense has a new coordinator.", "A new voice is running the defense."],
  ),
  NO_GAME: both(
    ["The defense didn't give up a point this week. Because there was no game.", "Week off for the defense, and for my blood pressure."],
    ["The defense did not play.", "There was no defensive performance to weigh."],
  ),
};
const DEFENSE_DONE: ByAudience = both(
  ["Fix the pass rush, fix the tackling, fix it all.", "See you in September. Tackle better."],
  ["The defense will be judged on the full season.", "The year's defensive work is under review."],
);

const MAN: Reasons = {
  PLAYED_ABOVE_RATING: both(
    ["He showed out in his last game.", "Did you see him last time out? Goodness.", "Best I've seen him look, that last one."],
    ["His last game was better than expected of him.", "He outperformed expectations in his most recent outing.", "The most recent film shows more than was anticipated."],
  ),
  PLAYED_BELOW_RATING: both(
    ["That last game of his was rough.", "He left a lot out there last time.", "I've seen him play. That last one wasn't it."],
    ["His last game fell short of what is expected of him.", "His most recent outing was below his standard.", "The most recent film is not flattering."],
  ),
  PLAYING_ABOVE_RATING: both(
    ["It's not just one game. He's been doing it for weeks.", "Week after week the guy delivers.", "He's been on a tear for a while now."],
    ["He has been ahead of expectations for several weeks.", "The strong play is now a pattern.", "It has held up over more than one game."],
  ),
  PLAYING_BELOW_RATING: both(
    ["It's been weeks of this.", "Not one bad day. A bad month.", "Same story every week with him lately."],
    ["He has been short of expectations for several weeks.", "The poor stretch is now a pattern.", "This has run over more than one game."],
  ),
  LONG_INJURY: both(
    ["Hurt, and it's a long one. Heal up, big man.", "He's on the shelf for a good while. Brutal.", "Bad injury. That one's going to take time."],
    ["He has an injury that costs several weeks.", "A lengthy injury has sidelined him.", "His absence is expected to be a long one."],
  ),
  BIG_CONTRACT: both(
    ["For that money he'd better be good.", "He just got paid. Really paid.", "One of the fattest checks on the team. Earn it."],
    ["He has signed one of the club's larger contracts.", "His new deal is among the team's biggest.", "The size of his contract sets the bar."],
  ),
  BIG_SIGNING: both(
    ["The big free agent. Show us.", "We went and got him, and it wasn't cheap.", "New toy. A pricey one."],
    ["He arrived as a prominent free agent signing.", "His signing was one of the larger ones on the market.", "He came with a large price."],
  ),
  FIRST_ROUND_PICK: both(
    ["First-rounder. All eyes on him.", "We spent a first on the kid.", "Took him in round one. No pressure."],
    ["He was a first-round selection.", "A first-round pick carries first-round expectations.", "The club used its first-round choice on him."],
  ),
  OWN_REHAB: both(
    ["Doing his rehab his own way. Is that smart?", "Gone off to heal by his own playbook.", "He's doing this comeback his way."],
    ["He is handling his rehab his own way.", "He has chosen his own course of treatment.", "His recovery is being run outside the usual plan."],
  ),
  REHAB_RIFT: both(
    ["Him and the club can't agree on his rehab, and now everybody knows.", "Fighting over how to get healthy. Sort it out.", "That rehab business is out in the open now."],
    ["A disagreement over his rehab has become public.", "He and the club differ, openly, on his recovery.", "The dispute over his treatment is no longer private."],
  ),
  HOLDOUT: both(
    ["Holding out. Get in here or don't.", "No-showing over money. Not in my bar.", "He wants a new deal and he's staying home until he gets it."],
    ["He is holding out over his contract.", "A contract holdout has kept the matter open.", "His holdout remains unresolved in the public mind."],
  ),
  TRADE_REQUEST: both(
    ["Wants out. Door's right there.", "Asked to be traded. That one hurts.", "If he doesn't want to be here, fine. Get something for him."],
    ["He has asked to be traded.", "His request for a trade is on the record.", "He has made it known that he wants to move."],
  ),
  RETIREMENT_WATCH: both(
    ["Word is he's thinking about hanging them up. Say it ain't so.", "Might be his last go-round. Savor it.", "Retirement talk. I'm not ready."],
    ["There is talk that he is weighing retirement.", "His future beyond this season is in question.", "He is said to be considering the end of his career."],
  ),
  NO_GAME: both(
    ["Didn't play this week, and they're going on memory.", "Nothing new from him, and they're still talking.", "No game, same old arguments about him."],
    ["He had no game this week.", "There is no new film on him.", "He did not play, so the assessment rests on what came before."],
  ),
};
const MAN_DONE: ByAudience = both(
  ["His season's in the books. They still have opinions.", "Nothing more from him till next year.", "All winter to chew on him."],
  ["His season is complete.", "The judgment now rests on the whole year.", "There are no games left to revise it."],
);

export const REASONS: Readonly<Record<Subject, Reasons>> = { team: TEAM, coach: COACH, gm: GM, offense: OFFENSE, defense: DEFENSE, man: MAN };
export const DONE: Readonly<Record<Subject, ByAudience>> = { team: TEAM_DONE, coach: COACH_DONE, gm: GM_DONE, offense: OFFENSE_DONE, defense: DEFENSE_DONE, man: MAN_DONE };

/** Which reasons matter most, the weightiest first. At most two are said. */
const WEIGHT: readonly string[] = [
  "BLOWN_LEAD", "COMEBACK", "COACH_FIRED", "GM_FIRED",
  "HOLDOUT", "TRADE_REQUEST", "REHAB_RIFT", "RETIREMENT_WATCH", "OWN_REHAB", "LONG_INJURY",
  "THIN_BEHIND_HURT_STARTER", "TIGHT_CAP_NEXT_YEAR", "AGING_OFFENSE", "AGING_DEFENSE",
  "WINNING_STREAK", "LOSING_STREAK", "BLOWOUT_WIN", "BLOWOUT_LOSS", "WON_LATE", "LOST_LATE",
  "TIE", "WIN_OVER_BETTER_TEAM", "WIN_OVER_WORSE_TEAM", "LOSS_TO_BETTER_TEAM", "LOSS_TO_WORSE_TEAM", "HOME_LOSS",
  "PLAYED_ABOVE_RATING", "PLAYED_BELOW_RATING", "PLAYING_ABOVE_RATING", "PLAYING_BELOW_RATING",
  "BIG_CONTRACT", "BIG_SIGNING", "FIRST_ROUND_PICK", "OFFENSE_ABOVE_EXPECTED", "OFFENSE_BELOW_EXPECTED",
  "DEFENSE_ABOVE_EXPECTED", "DEFENSE_BELOW_EXPECTED", "NEW_HIRE", "NEW_IN_SEAT", "NO_GAME",
];

export interface Cause {
  key: string;
  /** The length of a streak. */
  n?: number;
}
export function readCause(raw: string): Cause {
  const streak = /^(WINNING_STREAK|LOSING_STREAK)_(\d+)$/.exec(raw);
  return streak === null ? { key: raw } : { key: streak[1]!, n: Number(streak[2]) };
}

/**
 * The order the two are told in, where it is not the order of their weight: about the general manager the game comes
 * before what was built, and about a man his play comes before his injury.
 */
const TOLD_FIRST: Partial<Record<Subject, RegExp>> = { gm: /^(WIN_|LOSS_|TIE)/, man: /^PLAY/ };

/** The two that matter most about `subject`; the rest, and whatever is not known here, is left out. */
export function mainCauses(subject: Subject, causes: readonly string[]): Cause[] {
  return causes.map(readCause)
    .filter(({ key }) => Object.hasOwn(REASONS[subject], key))
    .sort((a, b) => WEIGHT.indexOf(a.key) - WEIGHT.indexOf(b.key))
    .slice(0, 2)
    .sort((a, b) => Number(TOLD_FIRST[subject]?.test(b.key) ?? false) - Number(TOLD_FIRST[subject]?.test(a.key) ?? false));
}

const COUNTS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

function filled(sentence: string, { n }: Cause): string {
  if (n === undefined) return sentence;
  const word = COUNTS[n] ?? String(n);
  const text = sentence.replaceAll("{n}", word);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ---- picking ---------------------------------------------------------------------------------------

/** When it is said. `step` counts the weeks of a season up; `done` is when your season is over. */
export interface When {
  season: number;
  step: number;
  done: boolean;
}

function number(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 9973;
  return h;
}

/**
 * One of `options`: where `key` starts in the list is the dice's, and each week moves one on, so that a week never
 * repeats the one before. One already on the sheet (`used`) is passed over.
 */
export function pick(options: readonly string[], when: When, key: string, used: Set<string>): string {
  const start = Math.floor((wild(number(`${when.season} ${key}`)) + 0.5) * options.length) + when.step;
  for (let i = 0; i < options.length; i++) {
    const line = options[(start + i) % options.length]!;
    if (!used.has(line)) {
      used.add(line);
      return line;
    }
  }
  return "";
}

/** The sentences for the reasons behind one feeling: two at most, one of each. */
export function reasons(subject: Subject, audience: MoodAudience, causes: readonly string[], when: When, about: string, used: Set<string>): string[] {
  return mainCauses(subject, causes).flatMap((cause) => {
    const options = cause.key === "NO_GAME" && when.done ? DONE[subject] : REASONS[subject][cause.key]!;
    const filledIn = options[audience].map((line) => filled(line, cause));
    const line = pick(filledIn, when, `${audience} ${about} ${cause.key}`, used);
    return line === "" ? [] : [line];
  });
}

export function feeling(audience: MoodAudience, who: Who, mood: PublicMood, when: When, about: string, used: Set<string>): string {
  return pick(FEELINGS[audience][who][mood], when, `${audience} ${about} ${mood}`, used);
}

// ---- the mirror -------------------------------------------------------------------------------------

export interface MirrorLine {
  who: "The fans" | "The writers";
  says: string;
}

const VOICES = [["FANS", "The fans"], ["MEDIA", "The writers"]] as const;

/** What the fans and the writers think of you as head coach, for your dressing room; nothing before anything is heard. */
export function aboutYou(view: PublicView | undefined, when: When = { season: 0, step: 0, done: false }): MirrorLine[] {
  if (view === undefined || !view.heard) return [];
  return VOICES.flatMap(([audience, who]) => {
    const opinion = view.opinions.find((o) => o.audience === audience && o.about.kind === "SEAT" && o.about.seat === "HEAD_COACH" && o.about.you);
    return opinion === undefined ? [] : [{ who, says: feeling(audience, "you", opinion.mood, when, "mirror", new Set()) }];
  });
}

export const seatSubject = (seat: MoodSeat): Subject => (seat === "HEAD_COACH" ? "coach" : seat === "GM" ? "gm" : seat === "OC" ? "offense" : "defense");
