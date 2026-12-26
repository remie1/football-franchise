/**
 * What is written on the street of every team's city (ADR-111 D10). The street itself is the same picture everywhere;
 * the paper, the television channel, the radio, the bar and the club on it have names of their own in each city. All of
 * them are made up: none is a real paper, station, bar or club of that city, and no real station there has that channel.
 */

export interface City {
  /** The paper's name in its two words, without "The". */
  paper: readonly [string, string];
  /** What stands under the paper's name on its wall and in its masthead. */
  motto: string;
  channel: number;
  /** The word before "Sports Radio". */
  radio: string;
  /** The bar's name in two words, without "The". */
  bar: readonly [string, string];
  /** The word before "Club", without "The". */
  club: string;
}

const city = (paper: readonly [string, string], motto: string, channel: number, radio: string, bar: readonly [string, string], club: string): City =>
  ({ paper, motto, channel, radio, bar, club });

const CITIES: Readonly<Record<string, City>> = {
  T01: city(["Harbor", "Ledger"], "First with the score", 6, "Harbor", ["Goal", "Line"], "Harbor"),
  T02: city(["Hilltop", "Echo"], "Seven hills, one paper", 8, "Hilltop", ["Coin", "Toss"], "Steamboat"),
  T03: city(["Lakefront", "Courier"], "News off the lake", 10, "Lakefront", ["Drop", "Kick"], "Breakwater"),
  T04: city(["Bridgeside", "Standard"], "Still warm at breakfast", 8, "Bridgeside", ["Goal", "Post"], "Incline"),
  T05: city(["Bayou", "Clarion"], "Big city, big type", 7, "Bayou", ["Flare", "Route"], "Gusher"),
  T06: city(["Circle", "Register"], "Around every morning", 9, "Crossroads", ["Quick", "Snap"], "Monument"),
  T07: city(["Dockside", "Current"], "In with the tide", 3, "Dockside", ["Fair", "Catch"], "Lighthouse"),
  T08: city(["Cumberland", "Herald"], "Every word in tune", 11, "Cumberland", ["Hard", "Count"], "Limestone"),
  T09: city(["Snowbelt", "Leader"], "Through any snow", 12, "Snowbelt", ["Snow", "Plow"], "Winter"),
  T10: city(["Causeway", "Courier"], "Sunny side up", 9, "Causeway", ["Fade", "Route"], "Palmwood"),
  T11: city(["Bay State", "Lantern"], "A light on the doorstep", 3, "Bay State", ["Flea", "Flicker"], "Cobblestone"),
  T12: city(["Seaport", "Telegraph"], "From the docks up", 3, "Seaport", ["Fourth", "Down"], "Spyglass"),
  T13: city(["Foothills", "Tribune"], "Clear air, clear words", 10, "Foothills", ["Thin", "Air"], "Timberline"),
  T14: city(["Stockyard", "Bulletin"], "No bull, just news", 7, "Stockyard", ["Smoke", "Draw"], "Stockman"),
  T15: city(["Sunset", "Dispatch"], "Last light, first word", 12, "Sunset", ["Late", "Kickoff"], "Sycamore"),
  T16: city(["Neon", "Courier"], "Open all night", 7, "Neon", ["Point", "Spread"], "Ivory"),
  T17: city(["Lakeside", "Examiner"], "Comes with the wind", 3, "Lakeside", ["Wind", "Sprint"], "Cornerstone"),
  T18: city(["Motor City", "Monitor"], "Runs every day", 8, "Motor City", ["Strong", "Side"], "Assembly"),
  T19: city(["Cream City", "Reporter"], "Plain and in print", 9, "Cream City", ["Extra", "Point"], "Cooper"),
  T20: city(["Northland", "Courier"], "Worth the cold walk", 8, "Northland", ["Cold", "Snap"], "Birchwood"),
  T21: city(["Peachtree", "Herald"], "Good morning, neighbor", 7, "Peachtree", ["Triple", "Option"], "Dogwood"),
  T22: city(["Piedmont", "Dispatch"], "Hills to coast by seven", 6, "Piedmont", ["Pulling", "Guard"], "Longleaf"),
  T23: city(["Crescent", "Messenger"], "Never too late to read", 11, "Crescent", ["Second", "Line"], "Magnolia"),
  T24: city(["Gulfside", "Mirror"], "The bay before breakfast", 5, "Gulfside", ["Safety", "Valve"], "Mangrove"),
  T25: city(["Prairie", "Banner"], "Wide pages, straight talk", 9, "Prairie", ["Hitch", "Route"], "Drovers"),
  T26: city(["Skyline", "Journal"], "Up before the city", 8, "Skyline", ["Last", "Drive"], "Observatory"),
  T27: city(["Liberty", "Gazette"], "Let it ring", 5, "Liberty", ["Bell", "Cow"], "Quill"),
  T28: city(["Potomac", "Docket"], "On the record", 3, "Potomac", ["Draw", "Play"], "Marble"),
  T29: city(["Saguaro", "Herald"], "Cool news, hot days", 9, "Saguaro", ["Hot", "Route"], "Copper"),
  T30: city(["Freeway", "Press"], "Moving when you are not", 6, "Freeway", ["Trick", "Play"], "Arroyo"),
  T31: city(["Raincoast", "Signal"], "Best read indoors", 10, "Raincoast", ["False", "Start"], "Ferryman"),
  T32: city(["Headlands", "Beacon"], "Cuts through the fog", 12, "Headlands", ["Fault", "Line"], "Foghorn"),
};

/** For a team the league does not have yet. */
const ANYWHERE = city(["Morning", "Huddle"], "Every day but Monday", 6, "Hometown", ["Goal", "Line"], "Founders");

export const cityOf = (team: string): City => CITIES[team] ?? ANYWHERE;

export const paperName = (c: City): string => `The ${c.paper.join(" ")}`;
export const channelName = (c: City): string => `Channel ${c.channel}`;
export const radioName = (c: City): string => `${c.radio} Sports Radio`;
export const barName = (c: City): string => `The ${c.bar.join(" ")}`;
export const clubName = (c: City): string => `The ${c.club} Club`;
