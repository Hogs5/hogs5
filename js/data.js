// Hogs Five — Roster, Rinks, Opponents, Difficulty, Crowd Lines, Cones Courses
// PRIVACY RULE: Never expose numeric stats or trait values in any UI screen.

export const SIZE_TIERS = {
  big:        { label: "Big",        build: 1.00, radius: 15.4, mass: 1.12 },
  average:    { label: "Average",    build: 0.987, radius: 15.1, mass: 1.00 },
  large:      { label: "Large",      build: 0.99, radius: 15.2, mass: 1.06 },
  inbetween:  { label: "In-Between", build: 0.985, radius: 15.0, mass: 0.96 },
  small:      { label: "Small",      build: 0.98, radius: 14.9, mass: 0.92 },
};

// Helmet colors
const HELMET = {
  black: "#181a20",
  red: "#d42027",
  white: "#f3f5f8",
  royal: "#163a8a",
};

// 7-color hair / ponytail palette
export const HAIR_PALETTE = {
  "red":            { base: "#b43c1e", highlight: "#e06838", shadow: "#6e1f0e" },
  "reddish-brown":  { base: "#7c3521", highlight: "#a85236", shadow: "#481c10" },
  "blonde":         { base: "#e2be64", highlight: "#f6df96", shadow: "#a47f30" },
  "dirty blonde":   { base: "#b89652", highlight: "#d7ba7a", shadow: "#7c602b" },
  "brown":          { base: "#5a3822", highlight: "#87593a", shadow: "#331d10" },
  "brownish-black": { base: "#2b201b", highlight: "#4a3830", shadow: "#140e0c" },
  "black":          { base: "#18191f", highlight: "#3b404e", shadow: "#0b0c10" },
};

// Full 14U Hillsborough Hogs Black roster (21 players from official roster)
export const HOGS_ROSTER = [
  // --- BIG (build 1.00) ---
  {
    id: "connor18", number: 18, name: "Connor Donohue", shortName: "Connor", role: "skater", defaultPos: "D",
    tier: "big", build: 1.00, helmet: HELMET.black, pants: "black", ponytail: null, hair: "brown",
    traits: { skate: 1.02, shotPower: 1.24, aim: 0.24, grit: 1.15, hitter: false, hitsToStrip: 2, stripInOne: true, heroDefense: true, intercept: 1.0 }
  },
  {
    id: "wyatt97", number: 97, name: "Wyatt Guffey", shortName: "Wyatt", role: "skater", defaultPos: "F",
    tier: "big", build: 1.00, helmet: HELMET.red, pants: "black", ponytail: null, hair: "dirty blonde",
    traits: { skate: 1.08, shotPower: 1.14, aim: 0.50, grit: 1.10, hitter: false, agility: 1.20, hitsToStrip: 2, intercept: 1.05 }
  },
  {
    id: "carter42", number: 42, name: "Carter Thomas", shortName: "Carter", role: "skater", defaultPos: "D",
    tier: "big", build: 1.00, helmet: HELMET.black, pants: "black", ponytail: null, shield: "fishbowl", hair: "brown",
    traits: { skate: 0.98, shotPower: 1.12, aim: 0.36, grit: 1.12, hitter: false, hitsToStrip: 3, intercept: 1.05 }
  },

  // --- LARGE (build 0.99) ---
  {
    id: "ezra82", number: 82, name: "Ezra Lerner", shortName: "Ezra", role: "skater", defaultPos: "D",
    tier: "large", build: 0.99, helmet: HELMET.black, pants: "black", ponytail: null, hair: "brownish-black",
    traits: { skate: 1.14, shotPower: 1.16, aim: 0.46, grit: 1.50, aggression: 1.55, hitter: true, hitsToStrip: 2, heroDefense: true, intercept: 1.1 }
  },
  {
    id: "jack83", number: 83, name: "Jack Jenkins", shortName: "Jack", nickname: "Big Jack", role: "skater", defaultPos: "F",
    tier: "large", build: 0.99, helmet: HELMET.black, pants: "black", ponytail: null, hair: "brown",
    traits: { skate: 1.05, shotPower: 1.12, aim: 0.42, grit: 1.42, aggression: 1.45, hitter: true, hitsToStrip: 2, intercept: 1.85 }
  },
  {
    id: "brody7", number: 7, name: "Brody Grabe", shortName: "Brody", role: "skater", defaultPos: "F",
    tier: "large", build: 0.99, helmet: HELMET.white, pants: "black", ponytail: null, shield: "fishbowl", hair: "dirty blonde",
    traits: { hitter: false, skate: 1.05, shotPower: 1.06, aim: 0.40, grit: 1.12, hitsToStrip: 2, intercept: 1.05 }
  },
  {
    id: "thomas28", number: 28, name: "Thomas Pelliccio", shortName: "Thomas", role: "skater", defaultPos: "F",
    tier: "large", build: 0.99, helmet: HELMET.black, pants: "black", ponytail: "long", shield: "fishbowl", hair: "brown",
    traits: { hitter: false, skate: 1.06, shotPower: 1.05, aim: 0.41, grit: 1.12, hitsToStrip: 2, intercept: 1.08 }
  },

  // --- AVERAGE (build 0.987) ---
  {
    id: "zane9", number: 9, name: "Zane Greiner", shortName: "Zane", role: "skater", defaultPos: "F",
    tier: "average", build: 0.987, helmet: HELMET.black, pants: "black", ponytail: null, hair: "reddish-brown",
    traits: { skate: 1.10, shotPower: 1.04, aim: 0.42, grit: 1.08, hitter: false, agility: 1.28, pokeTenacity: 1.6, balance: 1.30, hitsToStrip: 3, intercept: 1.15 }
  },
  {
    id: "benjamin47", number: 47, name: "Benjamin Brenner", shortName: "Benjamin", nickname: "Benny", role: "skater", defaultPos: "D",
    tier: "average", build: 0.987, helmet: HELMET.black, pants: "black", ponytail: null, hair: "brownish-black",
    traits: { skate: 1.07, shotPower: 1.08, aim: 0.45, grit: 1.10, hitter: false, hitsToStrip: 2, blueLineHadouken: true, intercept: 1.05 }
  },
  {
    id: "karen74", number: 74, name: "Karen Zhang", shortName: "Karen", role: "skater", defaultPos: "D",
    tier: "average", build: 0.987, helmet: HELMET.black, pants: "black", ponytail: "short", hair: "black",
    traits: { skate: 1.16, shotPower: 1.08, aim: 0.43, grit: 1.46, aggression: 1.50, hitter: true, hitsToStrip: 2, bigHitQueen: true, intercept: 1.12 }
  },
  {
    id: "hawkins26", number: 26, name: "Hawkins Ackereizen", shortName: "Hawkins", role: "skater", defaultPos: "F",
    tier: "average", build: 0.987, helmet: HELMET.red, pants: "red", ponytail: null, hair: "brown",
    traits: { skate: 1.11, shotPower: 1.10, aim: 0.46, grit: 1.36, aggression: 1.38, hitter: true, agility: 1.12, hitsToStrip: 2, intercept: 1.14 }
  },
  {
    id: "alexander5", number: 5, name: "Alexander Davis", shortName: "Alexander", role: "skater", defaultPos: "F",
    tier: "average", build: 0.987, helmet: HELMET.black, pants: "black", ponytail: null, hair: "brown",
    traits: { hitter: false, skate: 1.15, shotPower: 1.12, aim: 0.46, grit: 1.10, hitsToStrip: 2, intercept: 1.05 }
  },
  {
    id: "isaac8", number: 8, name: "Isaac Benham", shortName: "Isaac", role: "skater", defaultPos: "F",
    tier: "average", build: 0.987, helmet: HELMET.black, pants: "black", ponytail: null, hair: "dirty blonde",
    traits: { hitter: false, skate: 1.05, shotPower: 1.14, aim: 0.44, grit: 1.12, hitsToStrip: 2, intercept: 1.06 }
  },
  {
    id: "pierce13", number: 13, name: "Pierce Schreiber", shortName: "Pierce", role: "skater", defaultPos: "F",
    tier: "average", build: 0.987, helmet: HELMET.black, pants: "black", ponytail: null, shield: "fishbowl", hair: "brown",
    traits: { hitter: false, skate: 1.07, shotPower: 1.06, aim: 0.42, grit: 1.12, hitsToStrip: 2, intercept: 1.08 }
  },
  {
    id: "sofia24", number: 24, name: "Sofia Small", shortName: "Sofia", role: "skater", defaultPos: "F",
    tier: "average", build: 0.987, helmet: HELMET.black, pants: "black", ponytail: "long", hair: "brown",
    traits: { hitter: false, skate: 1.08, shotPower: 1.04, aim: 0.42, grit: 1.12, hitsToStrip: 2, intercept: 1.06 }
  },

  // --- IN-BETWEEN (build 0.985) ---
  {
    id: "nico96", number: 96, name: "Nicolas Boytor", shortName: "Nico", role: "skater", defaultPos: "F",
    tier: "inbetween", build: 0.985, helmet: HELMET.white, pants: "black", ponytail: null, hair: "black",
    traits: { hitter: false, skate: 1.21, shotPower: 1.06, aim: 0.53, grit: 1.08, agility: 1.18, hitsToStrip: 2, intercept: 1.12 }
  },

  // --- SMALL (build 0.98) ---
  {
    id: "oliver99", number: 99, name: "Oliver Dwyer", shortName: "Oliver", role: "skater", defaultPos: "D",
    tier: "small", build: 0.98, helmet: HELMET.black, pants: "black", ponytail: null, hair: "blonde",
    traits: { hitter: false, skate: 1.17, shotPower: 1.02, aim: 0.55, grit: 1.02, agility: 1.20, hitsToStrip: 2, intercept: 1.10 }
  },
  {
    id: "amelia38", number: 38, name: "Amelia Davis", shortName: "Amelia", role: "skater", defaultPos: "F",
    tier: "small", build: 0.98, helmet: HELMET.black, pants: "black", ponytail: "long", hair: "dirty blonde",
    traits: { hitter: false, skate: 1.16, shotPower: 1.00, aim: 0.45, grit: 1.12, agility: 1.22, hitsToStrip: 2, stripInOne: true, intercept: 1.18 }
  },
  {
    id: "lionel14", number: 14, name: "Lionel Garcia", shortName: "Lionel", role: "skater", defaultPos: "D",
    tier: "small", build: 0.98, helmet: HELMET.white, pants: "black", ponytail: null, shield: "fishbowl", hair: "brownish-black",
    traits: { hitter: false, skate: 1.18, shotPower: 1.00, aim: 0.44, grit: 1.12, agility: 1.20, hitsToStrip: 2, stripInOne: true, intercept: 1.18 }
  },
  {
    id: "lucas17", number: 17, name: "Lucas Solander", shortName: "Lucas", role: "skater", defaultPos: "F",
    tier: "small", build: 0.98, helmet: HELMET.royal, pants: "black", ponytail: null, hair: "blonde",
    traits: { skate: 1.28, shotPower: 1.00, aim: 0.45, grit: 1.05, hitter: false, agility: 1.32, hitsToStrip: 2, intercept: 1.14 }
  },

  // --- GOALIE (simple mask style, NOT full traditional cage) ---
  {
    id: "logan75", number: 75, name: "Logan Emrich", shortName: "Logan", role: "goalie", defaultPos: "G",
    tier: "average", build: 1.02, helmet: HELMET.black, pants: "black", ponytail: null, hair: "brown", customMask: "hogs_logan",
    traits: { hitter: false, skate: 0.96, shotPower: 0.95, aim: 0.40, grit: 1.12, hitsToStrip: 3, intercept: 1.30 }
  },
];

export const HOGS_BY_ID = Object.fromEntries(HOGS_ROSTER.map((p) => [p.id, p]));

export const DEFAULT_LINEUP = {
  offense: ["benjamin47", "jack83", "lucas17"],
  defense: ["karen74", "connor18"],
  goalie: "logan75",
};

// Hogs uniforms:
// Home (black): black sweater with grey shoulder stripe + thin red line
// Away (white): white sweater with red shoulder stripe + thin grey line
export const HOGS_CLUB = {
  id: "hogs",
  name: "Hillsborough Hogs Black", coach: "Ben Boytor",
  shortName: "HOGS",
  home: {
    jersey: "#14161b",
    shoulder: "#8d95a0",
    trim: "#d42027",
    numberColor: "#f6f8fb",
    pants: "#14161b",
    socks: "#14161b",
    sockBand: "#d42027",
  },
  away: {
    jersey: "#f5f7fa",
    shoulder: "#d42027",
    trim: "#14161b",
    numberColor: "#14161b",
    pants: "#14161b",
    socks: "#14161b",
    sockBand: "#14161b",
  },
};
HOGS_CLUB.home.isLight = false;
HOGS_CLUB.home.isHogs = true;
HOGS_CLUB.away.isLight = true;
HOGS_CLUB.away.isHogs = true;

// HD-31: pre-game Hogs jersey picker. Only the two authentic Hogs sweaters
// (Black home, White away) exist in the club references, so no Red alt.
export const HOGS_JERSEYS = [
  { id: "black", label: "Black", sub: "Home · Dark", kitKey: "home", isLight: false },
  { id: "white", label: "White", sub: "Away · Light", kitKey: "away", isLight: true },
];
export const DEFAULT_HOGS_JERSEY = "black";

export function getHogsJersey(id) {
  return HOGS_JERSEYS.find((j) => j.id === id) || HOGS_JERSEYS.find((j) => j.id === DEFAULT_HOGS_JERSEY);
}

// HD-31: automatic contrast — Hogs dark → opponent Away (white); Hogs light → opponent Home (dark).
export function resolveMatchKits(hogsJerseyId, opponent) {
  const choice = getHogsJersey(hogsJerseyId);
  const hogsKit = HOGS_CLUB[choice.kitKey];
  const oppKit = choice.isLight ? opponent.home : opponent.away;
  return { choice, hogsKit, oppKit, oppWears: choice.isLight ? "home" : "away" };
}

// 9 Venues / Opponents (+ Hillsborough Hogs = 10-Team League)
// Each rink is directly bound to its opponent (NO separate opponent picker)
export const RINKS = [
  {
    id: "sportsplex",
    name: "Orange County Sportsplex",
    shortName: "Sportsplex (Home)",
    isHogsHome: true,
    length: 1280, // NHL 200x85 scale
    width: 680,
    cornerRadius: 118,
    rimColor: "#1b5eb8",
    wallColor: "#f2f5f9",
    iceTint: "#e9f5ff",
    description: "Hogs home ice — blue rim, metal bleachers, wooden parent benches & overlooking gym.",
    opponent: {
      id: "thunder",
      name: "Carolina Thunder", coach: "Greg Kowalski",
      shortName: "THUNDER",
      // HD-31: Home (dark) = royal/navy sweater with white/cyan accents (team photo); Away stays white
      home: {
        isLight: false,
        jersey: "#24337a",
        shoulder: "#ffffff",
        trim: "#00aed9",
        numberColor: "#ffffff",
        pants: "#24337a",
        helmet: "#f5f8fc",
        socks: "#24337a",
        sockBand: "#00aed9",

      },
      // HD-33 distinct Away: white + royal navy yoke, bold cyan chest/waist stripes, navy pants,
      // cyan socks with navy bands, white helmet, navy numbers.
      away: {
        isLight: true,
        jersey: "#ffffff",
        shoulder: "#24337a",
        trim: "#00aed9",
        chestStripe: "#00aed9",
        waistStripe: "#24337a",
        numberColor: "#24337a",
        pants: "#24337a",
        helmet: "#f5f8fc",
        socks: "#00aed9",
        sockBand: "#24337a",

      },
      rosterNames: ["Cole", "Mason", "Eli", "Hunter", "Owen", "Gabe"],
      roster: [
        { number: 12, name: "Cole Pritchard", shortName: "Cole", slot: "F", tier: "average", hair: "brown" },
        { number: 19, name: "Mason Gallagher", shortName: "Mason", slot: "F", tier: "large", hair: "dirty blonde" },
        { number: 9,  name: "Eli Henderson", shortName: "Eli", slot: "F", tier: "small", hair: "blonde" },
        { number: 44, name: "Hunter McAllister", shortName: "Hunter", slot: "D", tier: "big", hair: "brownish-black" },
        { number: 7,  name: "Owen Kowalski", shortName: "Owen", slot: "D", tier: "average", hair: "reddish-brown" },
        { number: 31, name: "Gabe Morales", shortName: "Gabe", slot: "G", tier: "average", hair: "black" },
      ],
    },
  },
  {
    id: "invisalign",
    name: "Lane Arena",
    shortName: "Lane Arena",
    isHogsHome: false,
    isRedRink: true,
    length: 1280, // NHL 200x85 scale (renamed from Invisalign Arena Sept 3, 2026)
    width: 690,
    cornerRadius: 118,
    rimColor: "#cc0000",
    wallColor: "#3a161a",
    iceTint: "#edf5ff",
    hasOrgan: true,
    hasSouthRestaurant: true,
    description: "Red rink aesthetic — red benches, raised organ area & south restaurant viewing.",
    opponent: {
      id: "jrcanes",
      name: "Carolina Junior Hurricanes", coach: "Mike Callahan",
      shortName: "JR CANES",
      // Official brand guide: Red #CC0000, Black #000000, White #FFFFFF + red helmets & red pants!
      home: {
        isLight: false,
        jersey: "#cc0000",
        shoulder: "#14161b",
        trim: "#ffffff",
        numberColor: "#ffffff",
        pants: "#cc0000",
        helmet: "#cc0000",
        socks: "#cc0000",
        sockBand: "#14161b",

      },
      // HD-33 distinct Away: white + bold red yoke, black chest stripe + red waist stripe,
      // red pants, black socks with red bands, red helmet, red numbers.
      away: {
        isLight: true,
        jersey: "#ffffff",
        shoulder: "#cc0000",
        trim: "#14161b",
        chestStripe: "#14161b",
        waistStripe: "#cc0000",
        numberColor: "#cc0000",
        pants: "#cc0000",
        helmet: "#cc0000",
        socks: "#14161b",
        sockBand: "#cc0000",

      },
      rosterNames: ["Aiden", "Thomas", "Ryan", "Kaleb", "Jude", "Trey"],
      roster: [
        { number: 88, name: "Aiden Callahan", shortName: "Aiden", slot: "F", tier: "large", hair: "brown" },
        // HD-33: #49 Thomas Geiger & #25 Ryan Nguyen join the Jr. Canes (starting forward lines)
        { number: 49, name: "Thomas Geiger", shortName: "Thomas", slot: "F", tier: "average", hair: "brown" },
        { number: 25, name: "Ryan Nguyen", shortName: "Ryan", slot: "F", tier: "inbetween", hair: "black" },
        { number: 55, name: "Kaleb Thornton", shortName: "Kaleb", slot: "D", tier: "big", hair: "brownish-black" },
        { number: 4,  name: "Jude Novak", shortName: "Jude", slot: "D", tier: "average", hair: "dirty blonde" },
        { number: 30, name: "Trey Whitaker", shortName: "Trey", slot: "G", tier: "average", hair: "brown" },
      ],
    },
  },
  {
    id: "garner",
    name: "Garner Ice House",
    shortName: "Garner Ice House",
    isHogsHome: false,
    length: 1260, // NHL 200x85 scale
    width: 675,
    cornerRadius: 114,
    rimColor: "#1c5c39",
    wallColor: "#b88954",
    iceTint: "#e9f6f1",
    woodPanelingEverywhere: true,
    description: "Wood paneling everywhere, north-side bleachers & left standing room.",
    opponent: {
      id: "bears",
      name: "North Carolina Golden Bears", coach: "Dave Lindholm",
      shortName: "BEARS",
      // Verified Scalzi palette: forest green #1c5c39, gold #f1c531, white #ffffff
      home: {
        isLight: false,
        jersey: "#1c5c39",
        shoulder: "#f1c531",
        trim: "#ffffff",
        numberColor: "#fff9e6",
        pants: "#133f26",
        helmet: "#1c5c39",
        socks: "#1c5c39",
        sockBand: "#f1c531",

      },
      // HD-33 distinct Away: white + forest green yoke, gold chest stripe + green waist stripe,
      // forest pants, gold socks with forest bands, forest helmet, green numbers.
      away: {
        isLight: true,
        jersey: "#ffffff",
        shoulder: "#1c5c39",
        trim: "#f1c531",
        chestStripe: "#f1c531",
        waistStripe: "#1c5c39",
        numberColor: "#1c5c39",
        pants: "#133f26",
        helmet: "#1c5c39",
        socks: "#f1c531",
        sockBand: "#1c5c39",

      },
      rosterNames: ["Grant", "Miles", "Logan", "Tanner", "Chase", "Brett"],
      roster: [
        { number: 14, name: "Asher Carrillo", shortName: "Asher", slot: "F", tier: "small", hair: "black" },
        { number: 23, name: "Grant Holloway", shortName: "Grant", slot: "F", tier: "large", hair: "brown" },
        { number: 11, name: "Miles Donovan", shortName: "Miles", slot: "F", tier: "average", hair: "dirty blonde" },
        { number: 77, name: "Tanner Westbrook", shortName: "Tanner", slot: "D", tier: "big", hair: "reddish-brown" },
        { number: 5,  name: "Chase Lindholm", shortName: "Chase", slot: "D", tier: "average", hair: "blonde" },
        { number: 33, name: "Brett Caldwell", shortName: "Brett", slot: "G", tier: "average", hair: "brown" },
      ],
    },
  },
  {
    id: "wakeforest",
    name: "Polar Ice Wake Forest",
    shortName: "Wake Forest",
    isHogsHome: false,
    length: 1260, // NHL 200x85 scale
    width: 675,
    cornerRadius: 115,
    rimColor: "#003667",
    wallColor: "#e9edf2",
    iceTint: "#e8f3fb",
    hasCurlingLanes: true,
    description: "Faded curling rings & lanes visible beneath the hockey ice.",
    opponent: {
      id: "raptors",
      name: "Raptors Hockey Club", coach: "Scott MacAllister",
      shortName: "RAPTORS",
      // Verified Scalzi palette: navy #003667, light blue #7abdea, white #ffffff, white helmets, NO RED!
      home: {
        isLight: false,
        jersey: "#003667",
        shoulder: "#7abdea",
        trim: "#ffffff",
        numberColor: "#ffffff",
        pants: "#002447",
        helmet: "#f5f8fc",
        socks: "#003667",
        sockBand: "#7abdea",

      },
      // HD-33 distinct Away: white + light-blue yoke, navy chest/waist stripes, navy pants,
      // light-blue socks with navy bands, white helmet, navy numbers.
      away: {
        isLight: true,
        jersey: "#ffffff",
        shoulder: "#7abdea",
        trim: "#003667",
        chestStripe: "#003667",
        waistStripe: "#7abdea",
        numberColor: "#003667",
        pants: "#002447",
        helmet: "#f5f8fc",
        socks: "#7abdea",
        sockBand: "#003667",

      },
      rosterNames: ["Drew", "Caden", "Colton", "Reid", "Bryce", "Sam"],
      roster: [
        { number: 46, name: "Daniel Radford", shortName: "Daniel", slot: "F", tier: "small", hair: "blonde" },
        { number: 17, name: "Drew Strickland", shortName: "Drew", slot: "F", tier: "average", hair: "brown" },
        { number: 27, name: "Caden Halvorsen", shortName: "Caden", slot: "F", tier: "large", hair: "dirty blonde" },
        { number: 62, name: "Colton Dempsey", shortName: "Colton", slot: "D", tier: "big", hair: "brownish-black" },
        { number: 8,  name: "Reid Carmichael", shortName: "Reid", slot: "D", tier: "average", hair: "red" },
        { number: 35, name: "Samir Patel", shortName: "Samir", slot: "G", tier: "average", hair: "black" },
      ],
    },
  },
  {
    id: "cary",
    name: "Cary Ice House",
    shortName: "Cary Ice House",
    isHogsHome: false,
    length: 1140, // Shorter 187x81 ft scale!
    width: 620,
    cornerRadius: 104,
    rimColor: "#d95b16",
    wallColor: "#e8dcc8",
    iceTint: "#eaf4fd",
    woodPaneling: true,
    description: "Shorter 187×81 ft rink — wood paneling, tall black chairs, hex scorer booth & snack bar.",
    opponent: {
      id: "comets",
      name: "Cary Comets", coach: "Dan Pritchard",
      shortName: "COMETS",
      home: {
        isLight: false,
        jersey: "#e85d12",
        shoulder: "#1c4ea8",
        trim: "#f8c72d",
        numberColor: "#fffdf7",
        pants: "#18305a",
        helmet: "#1c4ea8",
        socks: "#e85d12",
        sockBand: "#f8c72d",

      },
      // HD-33 distinct Away: white + bright orange yoke, royal blue chest stripe + gold waist stripe,
      // navy pants, orange socks with gold bands, royal blue helmet, orange numbers.
      away: {
        isLight: true,
        jersey: "#fbfbfc",
        shoulder: "#e85d12",
        trim: "#1c4ea8",
        chestStripe: "#1c4ea8",
        waistStripe: "#f8c72d",
        numberColor: "#d94f0a",
        pants: "#18305a",
        helmet: "#1c4ea8",
        socks: "#e85d12",
        sockBand: "#f8c72d",

      },
      rosterNames: ["Ryder", "Jaxon", "Blake", "Caleb", "Nolan", "Toby"],
      roster: [
        { number: 15, name: "Ryder MacLeod", shortName: "Ryder", slot: "F", tier: "average", hair: "reddish-brown" },
        { number: 29, name: "Jaxon Alvarez", shortName: "Jaxon", slot: "F", tier: "inbetween", hair: "black" },
        { number: 10, name: "Blake Zimmerman", shortName: "Blake", slot: "F", tier: "small", hair: "blonde" },
        { number: 52, name: "Caleb O'Donnell", shortName: "Caleb", slot: "D", tier: "big", hair: "brown" },
        { number: 6,  name: "Nolan Takahashi", shortName: "Nolan", slot: "D", tier: "large", hair: "black" },
        { number: 1,  name: "Toby Garrison", shortName: "Toby", slot: "G", tier: "average", hair: "dirty blonde" },
      ],
    },
  },
  {
    id: "raleigh",
    name: "Polar Ice Raleigh",
    shortName: "Polar Ice Raleigh",
    isHogsHome: false,
    isOlympic: true,
    length: 1340, // Olympic 200x100 ft wider sheet!
    width: 830,
    cornerRadius: 128,
    rimColor: "#002244", // HD-33: Raleigh Rabbits Seattle Seahawks palette (college navy boards)
    wallColor: "#eef1f6",
    iceTint: "#edf4ff",
    description: "Olympic 200×100 ft wide ice sheet with wooden bleachers along the left wall.",
    opponent: {
      id: "rabbits",
      name: "Raleigh Rabbits", coach: "Keith Holloway",
      shortName: "RABBITS",
      // HD-33: Raleigh Rabbits rebranded to a Seattle Seahawks palette —
      // College Navy #002244, Action Green #69BE28, Wolf Grey #A5ACAF, White #f6f8fb.
      home: {
        isLight: false,
        jersey: "#002244",
        shoulder: "#69BE28",
        trim: "#A5ACAF",
        chestStripe: "#69BE28",
        numberColor: "#f6f8fb",
        pants: "#002244",
        helmet: "#002244",
        socks: "#002244",
        sockBand: "#69BE28",

      },
      away: {
        isLight: true,
        jersey: "#f6f8fb",
        shoulder: "#002244",
        trim: "#69BE28",
        chestStripe: "#69BE28",
        waistStripe: "#002244",
        numberColor: "#002244",
        pants: "#002244",
        helmet: "#002244",
        socks: "#69BE28",
        sockBand: "#002244",
      },
      rosterNames: ["Finn", "Dante", "Theo", "Milo", "Kieran", "Seth"],
      roster: [
        { number: 18, name: "Finn O'Sullivan", shortName: "Finn", slot: "F", tier: "small", hair: "red" },
        { number: 24, name: "Dante Romano", shortName: "Dante", slot: "F", tier: "average", hair: "brownish-black" },
        { number: 13, name: "Theo Bergstrom", shortName: "Theo", slot: "F", tier: "large", hair: "blonde" },
        { number: 41, name: "Milo Krawczyk", shortName: "Milo", slot: "D", tier: "big", hair: "brown" },
        { number: 2,  name: "Kieran Walsh", shortName: "Kieran", slot: "D", tier: "average", hair: "reddish-brown" },
        { number: 32, name: "Seth Halstead", shortName: "Seth", slot: "G", tier: "average", hair: "brown" },
      ],
    },
  },
  {
    id: "greensboro",
    name: "Greensboro Ice House",
    shortName: "Greensboro",
    isHogsHome: false,
    length: 1265, // NHL 200x85 scale
    width: 675,
    cornerRadius: 116,
    rimColor: "#e31836",
    wallColor: "#dfe4ec",
    iceTint: "#eaf4ff",
    hasMezzanine: true,
    description: "Triad Storm home ice — north viewing mezzanine, snack bar & arcade glass overlook.",
    opponent: {
      id: "storm",
      name: "Triad Storm", coach: "Ray Delvecchio",
      shortName: "STORM",
      // Verified Scalzi palette: Red #e31836, Black #231f20, Yellow-gold #ffc940, White #ffffff
      home: {
        isLight: false,
        jersey: "#e31836",
        shoulder: "#231f20",
        trim: "#ffc940",
        numberColor: "#ffffff",
        pants: "#1a1a1f",
        helmet: "#d42027", // HD-33: all Triad Storm players wear red helmets
        goalieHelmet: "#d42027",
        socks: "#e31836",
        sockBand: "#ffc940",
      },
      // HD-33 distinct Away: white + red yoke, gold chest stripe + black waist stripe,
      // black pants, red socks with gold bands, red helmet, red numbers.
      away: {
        isLight: true,
        jersey: "#ffffff",
        shoulder: "#e31836",
        trim: "#ffc940",
        chestStripe: "#ffc940",
        waistStripe: "#231f20",
        numberColor: "#d42027",
        pants: "#1a1a1f",
        helmet: "#d42027",
        goalieHelmet: "#d42027",
        socks: "#e31836",
        sockBand: "#ffc940",
      },
      rosterNames: ["Knox", "Zeke", "Brogan", "Maddox", "Trent", "Nash"],
      roster: [
        { number: 26, name: "Hawkins Ackereizen", shortName: "Hawkins", slot: "F", tier: "average", hair: "brown", helmet: "#d42027", pants: "#d42027" },
        { number: 91, name: "Knox Abernathy", shortName: "Knox", slot: "F", tier: "large", hair: "brownish-black" },
        { number: 19, name: "Zeke Castellano", shortName: "Zeke", slot: "F", tier: "small", hair: "black" },
        { number: 74, name: "Brogan McIntyre", shortName: "Brogan", slot: "D", tier: "big", hair: "reddish-brown" },
        { number: 3,  name: "Maddox Fleming", shortName: "Maddox", slot: "D", tier: "average", hair: "dirty blonde" },
        { number: 39, name: "Nash Underwood", shortName: "Nash", slot: "G", tier: "average", hair: "brown" },
      ],
    },
  },
  {
    id: "greenville",
    name: "Carolina IceZone",
    shortName: "Carolina IceZone",
    isHogsHome: false,
    isCompactSheet: true,
    length: 1050, // Compact 170x75 ft sheet — smallest in the league!
    width: 580,
    cornerRadius: 96,
    rimColor: "#724c9f",
    wallColor: "#241d2e",
    iceTint: "#eff4ff",
    description: "Compact 170×75 ft Greenville sheet — tight corners, fast action & purple/gold boards.",
    opponent: {
      id: "pirates",
      name: "Carolina Jr. Pirates", coach: "Chris Landry",
      shortName: "JR PIRATES",
      // Verified Scalzi palette: Purple #724c9f, Gold #f5b73e, Black #14161b, White #ffffff (black helmet & pants)
      home: {
        isLight: false,
        jersey: "#724c9f",
        shoulder: "#f5b73e",
        trim: "#14161b",
        numberColor: "#ffffff",
        pants: "#14161b",
        helmet: "#14161b",
        socks: "#724c9f",
        sockBand: "#f5b73e",

      },
      // HD-33 distinct Away: white + purple yoke, gold chest stripe + black waist stripe,
      // black pants, purple socks with gold bands, black helmet, purple numbers.
      away: {
        isLight: true,
        jersey: "#ffffff",
        shoulder: "#724c9f",
        trim: "#f5b73e",
        chestStripe: "#f5b73e",
        waistStripe: "#14161b",
        numberColor: "#724c9f",
        pants: "#14161b",
        helmet: "#14161b",
        socks: "#724c9f",
        sockBand: "#f5b73e",

      },
      rosterNames: ["Beckett", "Jace", "Sawyer", "Ronan", "Declan", "Bodie"],
      roster: [
        { number: 22, name: "Beckett Hargrove", shortName: "Beckett", slot: "F", tier: "average", hair: "dirty blonde" },
        { number: 11, name: "Jace Villanueva", shortName: "Jace", slot: "F", tier: "inbetween", hair: "black" },
        { number: 9,  name: "Sawyer Lindqvist", shortName: "Sawyer", slot: "F", tier: "small", hair: "blonde" },
        { number: 58, name: "Ronan Gallagher", shortName: "Ronan", slot: "D", tier: "big", hair: "red" },
        { number: 16, name: "Declan Murphy", shortName: "Declan", slot: "D", tier: "large", hair: "brown" },
        { number: 29, name: "Bodie Prescott", shortName: "Bodie", slot: "G", tier: "average", hair: "brownish-black" },
      ],
    },
  },
  {
    id: "charlotte",
    name: "Extreme Ice Center",
    shortName: "Extreme Ice (CLT)",
    isHogsHome: false,
    length: 1280, // NHL 200x85 scale (Charlotte — Extreme Ice Center / Pineville Ice House)
    width: 680,
    cornerRadius: 118,
    rimColor: "#d4a62a",
    wallColor: "#1d1f26",
    iceTint: "#ecf5ff",
    description: "Charlotte home of Queen City Royals — black & gold boards, club gallery & bottom-left mezzanine restaurant.",
    opponent: {
      id: "royals",
      name: "Queen City Royals", coach: "Steve Boudreau",
      shortName: "ROYALS",
      // Verified Scalzi palette: Black #14161b, Gold #e5b73b, White #ffffff
      home: {
        isLight: false,
        jersey: "#14161b",
        shoulder: "#e5b73b",
        trim: "#ffffff",
        numberColor: "#f8e396",
        pants: "#14161b",
        helmet: "#14161b",
        socks: "#14161b",
        sockBand: "#e5b73b",

      },
      // HD-33 distinct Away: white + black yoke, gold chest/waist stripes, black pants,
      // gold socks with black bands, black helmet, black numbers.
      away: {
        isLight: true,
        jersey: "#ffffff",
        shoulder: "#14161b",
        trim: "#e5b73b",
        chestStripe: "#e5b73b",
        waistStripe: "#14161b",
        numberColor: "#14161b",
        pants: "#14161b",
        helmet: "#14161b",
        socks: "#e5b73b",
        sockBand: "#14161b",

      },
      rosterNames: ["Camden", "Grayson", "Weston", "Preston", "Easton", "Hayes"],
      roster: [
        { number: 99, name: "Preston Sterling", shortName: "Preston", slot: "F", tier: "large", hair: "blonde" },
        { number: 20, name: "Camden Brooks", shortName: "Camden", slot: "F", tier: "average", hair: "brown" },
        { number: 17, name: "Rory Castellanos", shortName: "Rory", slot: "F", tier: "small", hair: "black" },
        { number: 48, name: "Gavin Beaumont", shortName: "Gavin", slot: "D", tier: "big", hair: "brownish-black" },
        { number: 12, name: "Wesley Vance", shortName: "Wesley", slot: "D", tier: "average", hair: "dirty blonde" },
        { number: 34, name: "Julian Mercer", shortName: "Julian", slot: "G", tier: "average", hair: "brown" },
      ],
    },
  },
];

export const RINK_BY_ID = Object.fromEntries(RINKS.map((r) => [r.id, r]));

// HD-32: 4-tier difficulty rebalance. AA is the parity tier (opponents play like the full-strength
// Hogs AI); House / A scale down from AA and AAA scales up with fair levers (decision & reaction
// timing, goalie tracking, shot selection, breakaway reads, poke pressure) instead of speed cheats.
// Opponent skate rating = oppBaseSkate * aiSpeed (oppBaseSkate ~ Hogs team average), so aiSpeed is a
// gentle tier factor around 1.00 (never above 1.05).
// aiShotFreq / aiPassChance / aiPokeChance are per-frame probabilities at 60 Hz; sim.js converts
// them (and the Hogs AI's fixed rates) to dt-scaled probabilities so 60 Hz and 120 Hz play alike.
export const OPP_BASE_SKATE = 1.10;
export const DIFFICULTIES = {
  House: {
    id: "House",
    label: "House",
    level: 0,
    baseScale: 0.025,
    aiSpeed: 0.92,
    shootoutAiSpeed: 0.80, // skills shootout opponent pace unchanged by HD-32
    aiShotAcc: 0.14,      // wide/random shots
    aiShotFreq: 0.003,    // House opponents stay near ~0 goals/game
    aiPassChance: 0.22,
    aiAggression: 0.30,
    aiRandomness: 0.42,
    goalieReact: 0.60,
    aiDecisionDelay: 0.45,  // s between opponent AI action decisions
    aiReactionDelay: 0.60,  // s opponents hesitate after a turnover / loose puck
    aiBreakawayDrive: 0.00, // 0-1 chance an opponent uses breakaway drive / lane-jump reads
    aiShotSelect: 0.10,     // 0-1 tendency to hold low-quality shots for a better look
    aiPokeChance: 0.01,     // per-frame @60Hz poke-check chance when in stick range
    // HD-42: opponent body-check restraint (per-frame @60Hz chance when the closest defender
    // is in range; per-skater + team-wide seconds between opponent check attempts).
    aiCheckChance: 0.00025,
    aiCheckCooldown: 10.0,
    aiCheckTeamCooldown: 120.0,
  },
  A: {
    id: "A",
    label: "A",
    level: 1,
    baseScale: 0.050,
    aiSpeed: 0.96,
    shootoutAiSpeed: 0.89, // skills shootout opponent pace unchanged by HD-32
    aiShotAcc: 0.30,
    aiShotFreq: 0.028,
    aiPassChance: 0.38,
    aiAggression: 0.58,
    aiRandomness: 0.04,
    goalieReact: 0.74,
    aiDecisionDelay: 0.28,
    aiReactionDelay: 0.35,
    aiBreakawayDrive: 0.35,
    aiShotSelect: 0.35,
    aiPokeChance: 0.03,
    // HD-42: opponent body-check restraint (per-frame @60Hz chance when the closest defender
    // is in range; per-skater + team-wide seconds between opponent check attempts).
    aiCheckChance: 0.0018,
    aiCheckCooldown: 7.0,
    aiCheckTeamCooldown: 40.0,
  },
  AA: {
    id: "AA",
    label: "AA",
    level: 2,
    baseScale: 0.075,
    aiSpeed: 1.00,
    shootoutAiSpeed: 0.98, // skills shootout opponent pace unchanged by HD-32
    aiShotAcc: 0.44,
    aiShotFreq: 0.055,
    aiPassChance: 0.52,
    aiAggression: 0.90,
    aiRandomness: 0.03,
    goalieReact: 0.84,
    aiDecisionDelay: 0.15,
    aiReactionDelay: 0.18,
    aiBreakawayDrive: 0.30,
    aiShotSelect: 0.60,
    aiPokeChance: 0.06,
    // HD-42: opponent body-check restraint (per-frame @60Hz chance when the closest defender
    // is in range; per-skater + team-wide seconds between opponent check attempts).
    aiCheckChance: 0.0045,
    aiCheckCooldown: 5.0,
    aiCheckTeamCooldown: 22.0,
  },
  AAA: {
    id: "AAA",
    label: "AAA",
    level: 3,
    baseScale: 0.100,
    aiSpeed: 1.03,
    shootoutAiSpeed: 1.07, // skills shootout opponent pace unchanged by HD-32
    aiShotAcc: 0.56,
    aiShotFreq: 0.045,
    aiPassChance: 0.70,
    aiAggression: 0.88,
    aiRandomness: 0.00,
    goalieReact: 0.90,
    aiDecisionDelay: 0.08,
    aiReactionDelay: 0.10,
    aiBreakawayDrive: 0.30,
    aiShotSelect: 0.85,
    aiPokeChance: 0.066,
    // HD-42: opponent body-check restraint (per-frame @60Hz chance when the closest defender
    // is in range; per-skater + team-wide seconds between opponent check attempts).
    aiCheckChance: 0.008,
    aiCheckCooldown: 4.0,
    aiCheckTeamCooldown: 15.0,
  },
};

export const CROWD_GENERIC = [
  "WOO",
  "SHOOOOOOOT!",
  "GO HOGS",
  "LET'S GO HOGS",
  "SKATE",
  "SHOOT",
  "CLEAR",
];

export const BENCH_YELLS = [
  "HEAD UP!",
  "OPEN ICE!",
  "WHEELS!",
  "BACKCHECK!",
  "NET FRONT!",
  "GOOD SHIFT!",
];

export function getCrowdLineForPlayer(player, context = "general") {
  if (context === "opponentInZone") return "GET IT OUT!";
  if (context === "karenHit") {
    return Math.random() < 0.5 ? "Wow! BIG HIT Karen!" : "Get 'em KAREN!!!";
  }
  if (context === "goalieSave") {
    return Math.random() < 0.5 ? "BRICK WALL LOGAN!" : "WHAT A SAVE #75!";
  }
  if (player) {
    if (player.number === 47) return Math.random() < 0.55 ? "LET'S GO BENNY!" : "BIG BEN FROM THE BLUE LINE!";
    if (player.number === 17) return "C'MON FAST FOOTIES!";
    if (player.number === 83) return Math.random() < 0.55 ? "LET'S GO JACK JACK!" : "BIG JACK!";
    if (player.number === 74) return Math.random() < 0.5 ? "WAY TO GO KAREN!" : "BOOM! KAREN #74!";
    if (player.number === 18) return "HOLD THE LINE CONNOR!";
    if (player.number === 82) return "GET 'EM EZRA!";
    if (player.number === 97) return "WHEELS WYATT!";
    if (player.number === 26) return "GO HAWKINS! RED PANTS!";
    if (player.number === 75) return "LOGAN! BRICK WALL!";
    const label = (player.shortName || player.name || "").split(" ")[0];
    if (label && !label.startsWith("#")) {
      return `LET'S GO ${label.toUpperCase()}!`;
    }
  }
  return CROWD_GENERIC[Math.floor(Math.random() * CROWD_GENERIC.length)];
}

export function getBenchYellForPlayer(player) {
  if (player && Math.random() < 0.65) {
    if (player.number === 83) return "JACK — JUMP THAT PASS!";
    if (player.number === 47) return "BENNY — BLUE LINE BOMB!";
    if (player.number === 74) return "KAREN — STEP UP ON 'EM!";
    if (player.number === 17) return "LUCAS — USE THOSE WHEELS!";
    if (player.number === 18) return "CONNOR — OWN THE SLOT!";
    if (player.number === 82) return "EZRA — SHUT IT DOWN!";
    if (player.number === 26) return "HAWKINS — DRIVE THE NET!";
    if (player.number === 97) return "WYATT — BURY IT!";
    const first = (player.shortName || player.name || "").split(" ")[0];
    if (first && !first.startsWith("#")) {
      const cues = ["HEAD UP", "OPEN ICE", "WHEELS", "NET FRONT", "BACKCHECK"];
      return `${first.toUpperCase()} — ${cues[Math.floor(Math.random() * cues.length)]}!`;
    }
  }
  return BENCH_YELLS[Math.floor(Math.random() * BENCH_YELLS.length)];
}

// 10 Randomly Generated Vertical Cones Levels (bottom -> top up the ice, non-overlapping & valid bounds)
export function buildConesCourse(courseNum, customSeed = null) {
  const idx = Math.max(1, Math.min(10, courseNum));
  let seed = (customSeed != null ? (customSeed >>> 0) : ((Date.now() ^ (idx * 2654435761)) >>> 0)) || (1337 + idx * 7919);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const count = 5 + idx; // 6 cones on Level 1 up to 15 cones on Level 10
  const minSep = idx <= 4 ? 0.11 : 0.095;
  const cones = [];

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    let bestNx = 0.5;
    let bestNy = 0.5;

    for (let attempt = 0; attempt < 28; attempt++) {
      let nx, ny;
      if (idx <= 2) {
        // Clean escalating slalom UP the vertical ice (bottom y=0.84 -> top y=0.14)
        ny = 0.84 - t * 0.70 + (rand() - 0.5) * 0.04;
        nx = 0.5 + (i % 2 === 0 ? -0.24 : 0.24) + (rand() - 0.5) * (0.08 + idx * 0.02);
      } else if (idx <= 5) {
        // Wide figure-8 / sine weave UP the ice
        const freq = 2.0 + idx * 0.4;
        ny = 0.85 - t * 0.72 + (rand() - 0.5) * 0.06;
        nx = 0.5 + Math.sin(t * Math.PI * freq + rand() * 0.5) * 0.30 + (rand() - 0.5) * 0.10;
      } else {
        // Full-rink randomized vertical technical circuit (Levels 6-10)
        const lane = i % 3 === 0 ? 0.22 : i % 3 === 1 ? 0.78 : 0.50;
        ny = 0.86 - t * 0.72 + (rand() - 0.5) * 0.16;
        nx = lane + (rand() - 0.5) * 0.26;
      }
      nx = Math.max(0.15, Math.min(0.85, nx));
      ny = Math.max(0.12, Math.min(0.87, ny));

      const tooCloseToStart = i === 0 && Math.hypot(nx - 0.50, ny - 0.90) < 0.08;
      const overlaps = cones.some((c) => Math.hypot(c.nx - nx, c.ny - ny) < minSep);
      bestNx = nx;
      bestNy = ny;
      if (!tooCloseToStart && !overlaps) break;
    }

    cones.push({ id: i + 1, nx: bestNx, ny: bestNy, cleared: false });
  }
  return { courseNum: idx, seed, cones };
}
