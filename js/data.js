// Hogs Five — Roster, Rinks, Opponents, Difficulty, Crowd Lines, Cones Courses
// PRIVACY RULE: Never expose numeric stats or trait values in any UI screen.

export const SIZE_TIERS = {
  big:        { label: "Big",        build: 1.16, radius: 17.5, mass: 1.24 },
  average:    { label: "Average",    build: 1.00, radius: 15.2, mass: 1.00 },
  large:      { label: "Large",      build: 0.93, radius: 14.4, mass: 0.95 },
  inbetween:  { label: "In-Between", build: 0.90, radius: 13.9, mass: 0.90 },
  small:      { label: "Small",      build: 0.82, radius: 12.8, mass: 0.82 },
};

// Helmet colors
const HELMET = {
  black: "#181a20",
  red: "#d42027",
  white: "#f3f5f8",
  royal: "#163a8a",
};

// Full 14U Hillsborough Hogs Black roster (21 players from official roster)
export const HOGS_ROSTER = [
  // --- BIG (build 1.16) ---
  {
    id: "connor18", number: 18, name: "Connor Donohue", shortName: "Connor", role: "skater", defaultPos: "D",
    tier: "big", build: 1.16, helmet: HELMET.black, pants: "black", ponytail: null,
    traits: { skate: 1.02, shotPower: 1.24, aim: 0.24, grit: 1.25, hitsToStrip: 2, stripInOne: true, heroDefense: true, intercept: 1.0 }
  },
  {
    id: "wyatt97", number: 97, name: "Wyatt Guffey", shortName: "Wyatt", role: "skater", defaultPos: "F",
    tier: "big", build: 1.16, helmet: HELMET.red, pants: "black", ponytail: null,
    traits: { skate: 1.08, shotPower: 1.14, aim: 0.50, grit: 1.15, agility: 1.20, hitsToStrip: 2, intercept: 1.05 }
  },
  {
    id: "carter42", number: 42, name: "Carter Thomas", shortName: "Carter", role: "skater", defaultPos: "D",
    tier: "big", build: 1.16, helmet: HELMET.black, pants: "black", ponytail: null, shield: "fishbowl",
    traits: { skate: 0.98, shotPower: 1.12, aim: 0.36, grit: 1.45, hitsToStrip: 3, intercept: 1.05 }
  },

  // --- LARGE (build 0.93) ---
  {
    id: "ezra82", number: 82, name: "Ezra Lerner", shortName: "Ezra", role: "skater", defaultPos: "D",
    tier: "large", build: 0.93, helmet: HELMET.black, pants: "black", ponytail: null,
    traits: { skate: 1.14, shotPower: 1.16, aim: 0.46, grit: 1.42, aggression: 1.45, hitsToStrip: 2, heroDefense: true, intercept: 1.1 }
  },
  {
    id: "jack83", number: 83, name: "Jack Jenkins", shortName: "Jack", nickname: "Big Jack", role: "skater", defaultPos: "F",
    tier: "large", build: 0.93, helmet: HELMET.black, pants: "black", ponytail: null,
    traits: { skate: 1.05, shotPower: 1.12, aim: 0.42, grit: 1.35, hitsToStrip: 2, intercept: 1.85 }
  },
  {
    id: "brody7", number: 7, name: "Brody Grabe", shortName: "Brody", role: "skater", defaultPos: "F",
    tier: "large", build: 0.93, helmet: HELMET.white, pants: "black", ponytail: null, shield: "fishbowl",
    traits: { skate: 1.05, shotPower: 1.06, aim: 0.40, grit: 1.12, hitsToStrip: 2, intercept: 1.05 }
  },
  {
    id: "thomas28", number: 28, name: "Thomas Pelliccio", shortName: "Thomas", role: "skater", defaultPos: "F",
    tier: "large", build: 0.93, helmet: HELMET.black, pants: "black", ponytail: "long", shield: "fishbowl",
    traits: { skate: 1.06, shotPower: 1.05, aim: 0.41, grit: 1.14, hitsToStrip: 2, intercept: 1.08 }
  },

  // --- AVERAGE (build 1.0) ---
  {
    id: "zane9", number: 9, name: "Zane Greiner", shortName: "Zane", role: "skater", defaultPos: "F",
    tier: "average", build: 1.00, helmet: HELMET.black, pants: "black", ponytail: null,
    traits: { skate: 1.10, shotPower: 1.04, aim: 0.42, grit: 1.85, agility: 1.28, hitsToStrip: 2, intercept: 1.15 }
  },
  {
    id: "benjamin47", number: 47, name: "Benjamin Brenner", shortName: "Benjamin", nickname: "Benny", role: "skater", defaultPos: "D",
    tier: "average", build: 1.00, helmet: HELMET.black, pants: "black", ponytail: null,
    traits: { skate: 1.07, shotPower: 1.08, aim: 0.45, grit: 1.12, hitsToStrip: 2, blueLineHadouken: true, intercept: 1.05 }
  },
  {
    id: "karen74", number: 74, name: "Karen Zhang", shortName: "Karen", role: "skater", defaultPos: "D",
    tier: "average", build: 1.00, helmet: HELMET.black, pants: "black", ponytail: "short",
    traits: { skate: 1.16, shotPower: 1.08, aim: 0.43, grit: 1.40, hitsToStrip: 2, bigHitQueen: true, intercept: 1.12 }
  },
  {
    id: "hawkins26", number: 26, name: "Hawkins Ackereizen", shortName: "Hawkins", role: "skater", defaultPos: "F",
    tier: "average", build: 1.00, helmet: HELMET.red, pants: "red", ponytail: null,
    traits: { skate: 1.11, shotPower: 1.10, aim: 0.46, grit: 1.22, agility: 1.12, hitsToStrip: 2, intercept: 1.14 }
  },
  {
    id: "alexander5", number: 5, name: "Alexander Davis", shortName: "Alexander", role: "skater", defaultPos: "F",
    tier: "average", build: 1.00, helmet: HELMET.black, pants: "black", ponytail: null,
    traits: { skate: 1.15, shotPower: 1.12, aim: 0.46, grit: 1.10, hitsToStrip: 2, intercept: 1.05 }
  },
  {
    id: "isaac8", number: 8, name: "Isaac Benham", shortName: "Isaac", role: "skater", defaultPos: "F",
    tier: "average", build: 1.00, helmet: HELMET.black, pants: "black", ponytail: null,
    traits: { skate: 1.05, shotPower: 1.14, aim: 0.44, grit: 1.32, hitsToStrip: 2, intercept: 1.06 }
  },
  {
    id: "pierce13", number: 13, name: "Pierce Schreiber", shortName: "Pierce", role: "skater", defaultPos: "F",
    tier: "average", build: 1.00, helmet: HELMET.black, pants: "black", ponytail: null, shield: "fishbowl",
    traits: { skate: 1.07, shotPower: 1.06, aim: 0.42, grit: 1.14, hitsToStrip: 2, intercept: 1.08 }
  },
  {
    id: "sofia24", number: 24, name: "Sofia Small", shortName: "Sofia", role: "skater", defaultPos: "F",
    tier: "average", build: 1.00, helmet: HELMET.black, pants: "black", ponytail: "long",
    traits: { skate: 1.08, shotPower: 1.04, aim: 0.42, grit: 1.12, hitsToStrip: 2, intercept: 1.06 }
  },

  // --- IN-BETWEEN (build 0.90) ---
  {
    id: "nico96", number: 96, name: "Nicolas Boytor", shortName: "Nico", role: "skater", defaultPos: "F",
    tier: "inbetween", build: 0.90, helmet: HELMET.white, pants: "black", ponytail: null,
    traits: { skate: 1.21, shotPower: 1.06, aim: 0.53, grit: 1.08, agility: 1.18, hitsToStrip: 2, intercept: 1.12 }
  },

  // --- SMALL (build 0.82) ---
  {
    id: "oliver99", number: 99, name: "Oliver Dwyer", shortName: "Oliver", role: "skater", defaultPos: "D",
    tier: "small", build: 0.82, helmet: HELMET.black, pants: "black", ponytail: null,
    traits: { skate: 1.17, shotPower: 1.02, aim: 0.55, grit: 1.02, agility: 1.20, hitsToStrip: 2, intercept: 1.10 }
  },
  {
    id: "amelia38", number: 38, name: "Amelia Davis", shortName: "Amelia", role: "skater", defaultPos: "F",
    tier: "small", build: 0.82, helmet: HELMET.black, pants: "black", ponytail: "long",
    traits: { skate: 1.16, shotPower: 1.00, aim: 0.45, grit: 1.18, agility: 1.22, hitsToStrip: 2, stripInOne: true, intercept: 1.18 }
  },
  {
    id: "lionel14", number: 14, name: "Lionel Garcia", shortName: "Lionel", role: "skater", defaultPos: "D",
    tier: "small", build: 0.82, helmet: HELMET.white, pants: "black", ponytail: null, shield: "fishbowl",
    traits: { skate: 1.18, shotPower: 1.00, aim: 0.44, grit: 1.18, agility: 1.20, hitsToStrip: 2, stripInOne: true, intercept: 1.18 }
  },
  {
    id: "lucas17", number: 17, name: "Lucas Solander", shortName: "Lucas", role: "skater", defaultPos: "F",
    tier: "small", build: 0.82, helmet: HELMET.royal, pants: "black", ponytail: null,
    traits: { skate: 1.28, shotPower: 1.00, aim: 0.45, grit: 1.06, agility: 1.26, hitsToStrip: 2, intercept: 1.14 }
  },

  // --- GOALIE (simple mask style, NOT full traditional cage) ---
  {
    id: "logan75", number: 75, name: "Logan Emrich", shortName: "Logan", role: "goalie", defaultPos: "G",
    tier: "average", build: 1.02, helmet: HELMET.black, pants: "black", ponytail: null,
    traits: { skate: 0.96, shotPower: 0.95, aim: 0.40, grit: 1.20, hitsToStrip: 3, intercept: 1.30 }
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
  name: "Hillsborough Hogs Black",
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
      name: "Carolina Thunder",
      shortName: "THUNDER",
      // Verified Scalzi palette: white sweater, navy/royal #24337a + cyan #00aed9 accents, white helmets, NO red
      home: {
        jersey: "#ffffff",
        shoulder: "#24337a",
        trim: "#00aed9",
        numberColor: "#24337a",
        pants: "#24337a",
        helmet: "#f5f8fc",
        socks: "#24337a",
        sockBand: "#00aed9",
      },
      away: {
        jersey: "#ffffff",
        shoulder: "#24337a",
        trim: "#00aed9",
        numberColor: "#24337a",
        pants: "#24337a",
        helmet: "#f5f8fc",
        socks: "#24337a",
        sockBand: "#00aed9",
      },
      rosterNames: ["Cole", "Mason", "Eli", "Hunter", "Owen", "Gabe"],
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
      name: "Carolina Junior Hurricanes",
      shortName: "JR CANES",
      // Official brand guide: Red #CC0000, Black #000000, White #FFFFFF + red helmets & red pants!
      home: {
        jersey: "#cc0000",
        shoulder: "#14161b",
        trim: "#ffffff",
        numberColor: "#ffffff",
        pants: "#cc0000",
        helmet: "#cc0000",
        socks: "#cc0000",
        sockBand: "#14161b",
      },
      away: {
        jersey: "#ffffff",
        shoulder: "#cc0000",
        trim: "#14161b",
        numberColor: "#cc0000",
        pants: "#cc0000",
        helmet: "#cc0000",
        socks: "#cc0000",
        sockBand: "#14161b",
      },
      rosterNames: ["Aiden", "Landon", "Vance", "Kaleb", "Jude", "Trey"],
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
      name: "North Carolina Golden Bears",
      shortName: "BEARS",
      // Verified Scalzi palette: forest green #1c5c39, gold #f1c531, white #ffffff
      home: {
        jersey: "#1c5c39",
        shoulder: "#f1c531",
        trim: "#ffffff",
        numberColor: "#fff9e6",
        pants: "#133f26",
        helmet: "#1c5c39",
        socks: "#1c5c39",
        sockBand: "#f1c531",
      },
      away: {
        jersey: "#ffffff",
        shoulder: "#1c5c39",
        trim: "#f1c531",
        numberColor: "#1c5c39",
        pants: "#133f26",
        helmet: "#1c5c39",
        socks: "#1c5c39",
        sockBand: "#f1c531",
      },
      rosterNames: ["Grant", "Miles", "Logan", "Tanner", "Chase", "Brett"],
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
      name: "Raptors Hockey Club",
      shortName: "RAPTORS",
      // Verified Scalzi palette: navy #003667, light blue #7abdea, white #ffffff, white helmets, NO RED!
      home: {
        jersey: "#003667",
        shoulder: "#7abdea",
        trim: "#ffffff",
        numberColor: "#ffffff",
        pants: "#002447",
        helmet: "#f5f8fc",
        socks: "#003667",
        sockBand: "#7abdea",
      },
      away: {
        jersey: "#ffffff",
        shoulder: "#003667",
        trim: "#7abdea",
        numberColor: "#003667",
        pants: "#002447",
        helmet: "#f5f8fc",
        socks: "#003667",
        sockBand: "#7abdea",
      },
      rosterNames: ["Drew", "Caden", "Colton", "Reid", "Bryce", "Sam"],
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
      name: "Cary Comets",
      shortName: "COMETS",
      home: {
        jersey: "#e85d12",
        shoulder: "#1c4ea8",
        trim: "#f8c72d",
        numberColor: "#fffdf7",
        pants: "#18305a",
        helmet: "#1c4ea8",
        socks: "#e85d12",
        sockBand: "#f8c72d",
      },
      away: {
        jersey: "#fbfbfc",
        shoulder: "#e85d12",
        trim: "#1c4ea8",
        numberColor: "#1c4ea8",
        pants: "#18305a",
        helmet: "#1c4ea8",
        socks: "#1c4ea8",
        sockBand: "#f8c72d",
      },
      rosterNames: ["Ryder", "Jaxon", "Blake", "Caleb", "Nolan", "Toby"],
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
    rimColor: "#6d2a8e",
    wallColor: "#eef1f6",
    iceTint: "#edf4ff",
    description: "Olympic 200×100 ft wide ice sheet with wooden bleachers along the left wall.",
    opponent: {
      id: "rabbits",
      name: "Raleigh Rabbits",
      shortName: "RABBITS",
      home: {
        jersey: "#6b2587",
        shoulder: "#e84a98",
        trim: "#f2c12e",
        numberColor: "#fff9fc",
        pants: "#431559",
        helmet: "#6b2587",
        socks: "#e84a98",
        sockBand: "#f2c12e",
      },
      away: {
        jersey: "#fdf7fb",
        shoulder: "#e84a98",
        trim: "#6b2587",
        numberColor: "#6b2587",
        pants: "#431559",
        helmet: "#6b2587",
        socks: "#6b2587",
        sockBand: "#f2c12e",
      },
      rosterNames: ["Finn", "Dante", "Theo", "Milo", "Kieran", "Seth"],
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
      name: "Triad Storm",
      shortName: "STORM",
      // Verified Scalzi palette: Red #e31836, Black #231f20, Yellow-gold #ffc940, White #ffffff
      home: {
        jersey: "#e31836",
        shoulder: "#231f20",
        trim: "#ffc940",
        numberColor: "#ffffff",
        pants: "#1a1a1f",
        helmet: "#1a1a1f",
        socks: "#e31836",
        sockBand: "#ffc940",
      },
      away: {
        jersey: "#ffffff",
        shoulder: "#e31836",
        trim: "#ffc940",
        numberColor: "#231f20",
        pants: "#1a1a1f",
        helmet: "#1a1a1f",
        socks: "#231f20",
        sockBand: "#ffc940",
      },
      rosterNames: ["Knox", "Zeke", "Brogan", "Maddox", "Trent", "Nash"],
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
      name: "Carolina Jr. Pirates",
      shortName: "JR PIRATES",
      // Verified Scalzi palette: Purple #724c9f, Gold #f5b73e, Black #14161b, White #ffffff (black helmet & pants)
      home: {
        jersey: "#724c9f",
        shoulder: "#f5b73e",
        trim: "#14161b",
        numberColor: "#ffffff",
        pants: "#14161b",
        helmet: "#14161b",
        socks: "#724c9f",
        sockBand: "#f5b73e",
      },
      away: {
        jersey: "#ffffff",
        shoulder: "#724c9f",
        trim: "#f5b73e",
        numberColor: "#724c9f",
        pants: "#14161b",
        helmet: "#14161b",
        socks: "#14161b",
        sockBand: "#f5b73e",
      },
      rosterNames: ["Beckett", "Jace", "Sawyer", "Ronan", "Declan", "Bodie"],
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
    hasPuddleView: true,
    description: "Charlotte home of Queen City Royals — black & gold boards, club gallery & Puddle mini-rink.",
    opponent: {
      id: "royals",
      name: "Queen City Royals",
      shortName: "ROYALS",
      // Verified Scalzi palette: Black #14161b, Gold #e5b73b, White #ffffff
      home: {
        jersey: "#14161b",
        shoulder: "#e5b73b",
        trim: "#ffffff",
        numberColor: "#f8e396",
        pants: "#14161b",
        helmet: "#14161b",
        socks: "#14161b",
        sockBand: "#e5b73b",
      },
      away: {
        jersey: "#ffffff",
        shoulder: "#14161b",
        trim: "#e5b73b",
        numberColor: "#14161b",
        pants: "#14161b",
        helmet: "#14161b",
        socks: "#14161b",
        sockBand: "#e5b73b",
      },
      rosterNames: ["Camden", "Grayson", "Weston", "Preston", "Easton", "Hayes"],
    },
  },
];

export const RINK_BY_ID = Object.fromEntries(RINKS.map((r) => [r.id, r]));

// Difficulty scaling — gentle 0.025 base step (NOT 0.25!)
// House barely scores (~0), A (~1), AA (~2), AAA (~3)
export const DIFFICULTIES = {
  House: {
    id: "House",
    label: "House",
    level: 0,
    baseScale: 0.025,
    aiSpeed: 0.80,
    aiShotAcc: 0.14,      // wide/random shots
    aiShotFreq: 0.018,
    aiPassChance: 0.22,
    aiAggression: 0.42,
    aiRandomness: 0.42,
    goalieReact: 0.62,
  },
  A: {
    id: "A",
    label: "A",
    level: 1,
    baseScale: 0.050,
    aiSpeed: 0.89,
    aiShotAcc: 0.28,
    aiShotFreq: 0.028,
    aiPassChance: 0.36,
    aiAggression: 0.58,
    aiRandomness: 0.26,
    goalieReact: 0.72,
  },
  AA: {
    id: "AA",
    label: "AA",
    level: 2,
    baseScale: 0.075,
    aiSpeed: 0.98,
    aiShotAcc: 0.44,
    aiShotFreq: 0.038,
    aiPassChance: 0.52,
    aiAggression: 0.74,
    aiRandomness: 0.14,
    goalieReact: 0.82,
  },
  AAA: {
    id: "AAA",
    label: "AAA",
    level: 3,
    baseScale: 0.100,
    aiSpeed: 1.07,
    aiShotAcc: 0.64,
    aiShotFreq: 0.052,
    aiPassChance: 0.68,
    aiAggression: 0.90,
    aiRandomness: 0.06,
    goalieReact: 0.90,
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

// 10 Randomly Generated Cones Levels with escalating complexity & guaranteed non-overlapping valid bounds
export function buildConesCourse(courseNum, customSeed = null) {
  const idx = Math.max(1, Math.min(10, courseNum));
  let seed = (customSeed != null ? (customSeed >>> 0) : ((Date.now() ^ (idx * 2654435761)) >>> 0)) || (1337 + idx * 7919);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const count = 5 + idx; // 6 cones on Level 1 up to 15 cones on Level 10
  const minSep = idx <= 4 ? 0.12 : 0.10;
  const cones = [];

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    let bestNx = 0.5;
    let bestNy = 0.5;

    for (let attempt = 0; attempt < 28; attempt++) {
      let nx, ny;
      if (idx <= 2) {
        // Clean escalating slalom down the ice with gentle random jitter
        nx = 0.15 + t * 0.70 + (rand() - 0.5) * 0.05;
        ny = 0.5 + (i % 2 === 0 ? -0.22 : 0.22) + (rand() - 0.5) * (0.08 + idx * 0.02);
      } else if (idx <= 5) {
        // Wide figure-8 / sine weave with randomized amplitude & phase
        const freq = 2.0 + idx * 0.4;
        nx = 0.13 + t * 0.74 + (rand() - 0.5) * 0.08;
        ny = 0.5 + Math.sin(t * Math.PI * freq + rand() * 0.5) * 0.30 + (rand() - 0.5) * 0.10;
      } else {
        // Full-rink randomized technical circuit (Levels 6-10)
        const lane = i % 3 === 0 ? 0.22 : i % 3 === 1 ? 0.78 : 0.50;
        nx = 0.13 + rand() * 0.74;
        ny = lane + (rand() - 0.5) * 0.26;
      }
      nx = Math.max(0.12, Math.min(0.88, nx));
      ny = Math.max(0.15, Math.min(0.85, ny));

      // Keep clear of skater starting zone (0.10, 0.50) for cone #1? Actually cone #1 slightly ahead is great
      const tooCloseToStart = i === 0 && Math.hypot(nx - 0.10, ny - 0.50) < 0.08;
      const overlaps = cones.some((c) => Math.hypot(c.nx - nx, c.ny - ny) < minSep);
      bestNx = nx;
      bestNy = ny;
      if (!tooCloseToStart && !overlaps) break;
    }

    cones.push({ id: i + 1, nx: bestNx, ny: bestNy, cleared: false });
  }
  return { courseNum: idx, seed, cones };
}
