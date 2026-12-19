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
    trim: "#8d95a0",
    numberColor: "#14161b",
    pants: "#14161b",
    socks: "#14161b",
    sockBand: "#d42027",
  },
};

// 6 Triangle Rinks — each rink is directly bound to its opponent (NO separate opponent picker)
export const RINKS = [
  {
    id: "sportsplex",
    name: "Orange County Sportsplex",
    shortName: "Sportsplex (Home)",
    isHogsHome: true,
    length: 1280,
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
      // White sweater, Duke blue + Carolina blue highlights, white helmets, NO red
      home: {
        jersey: "#f7faff",
        shoulder: "#003087",
        trim: "#56a0d3",
        numberColor: "#003087",
        pants: "#003087",
        helmet: "#f5f8fc",
        socks: "#003087",
        sockBand: "#56a0d3",
      },
      away: {
        jersey: "#f7faff",
        shoulder: "#003087",
        trim: "#56a0d3",
        numberColor: "#003087",
        pants: "#003087",
        helmet: "#f5f8fc",
        socks: "#003087",
        sockBand: "#56a0d3",
      },
      rosterNames: ["Cole", "Mason", "Eli", "Hunter", "Owen", "Gabe"],
    },
  },
  {
    id: "cary",
    name: "Cary Ice House",
    shortName: "Cary Ice House",
    isHogsHome: false,
    length: 1100, // Shorter rink
    width: 640,
    cornerRadius: 106,
    woodPaneling: true,
    rimColor: "#d95b16",
    wallColor: "#e8dcc8",
    iceTint: "#eaf4fd",
    description: "Shorter rink — wood paneling, tall black chairs, hexagonal scorer booth & snack bar door.",
    opponent: {
      id: "comets",
      name: "Comets",
      shortName: "COMETS",
      // Orange / yellow / blue comet logo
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
    id: "garner",
    name: "Garner Ice House",
    shortName: "Garner Ice House",
    isHogsHome: false,
    length: 1250,
    width: 670,
    cornerRadius: 114,
    rimColor: "#1e6e3e",
    wallColor: "#b88954",
    iceTint: "#e9f6f1",
    woodPanelingEverywhere: true,
    description: "Wood paneling everywhere, north-side bleachers & left standing room.",
    opponent: {
      id: "bears",
      name: "North Carolina Golden Bears",
      shortName: "BEARS",
      // Green / gold, green helmets
      home: {
        jersey: "#145c32",
        shoulder: "#e0b326",
        trim: "#f5e396",
        numberColor: "#fff7db",
        pants: "#103f23",
        helmet: "#145c32",
        socks: "#145c32",
        sockBand: "#e0b326",
      },
      away: {
        jersey: "#f8f6ec",
        shoulder: "#145c32",
        trim: "#e0b326",
        numberColor: "#145c32",
        pants: "#103f23",
        helmet: "#145c32",
        socks: "#145c32",
        sockBand: "#e0b326",
      },
      rosterNames: ["Grant", "Miles", "Logan", "Tanner", "Chase", "Brett"],
    },
  },
  {
    id: "raleigh",
    name: "Polar Ice Raleigh",
    shortName: "Polar Ice Raleigh",
    isHogsHome: false,
    isOlympic: true,
    length: 1340,
    width: 830, // Olympic size (noticeably wider!)
    cornerRadius: 128,
    rimColor: "#6d2a8e",
    wallColor: "#eef1f6",
    iceTint: "#edf4ff",
    description: "Olympic-width ice sheet with wooden bleachers along the left wall.",
    opponent: {
      id: "rabbits",
      name: "Rabbits",
      shortName: "RABBITS",
      // Pink / purple / gold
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
    id: "wakeforest",
    name: "Wake Forest Ice House",
    shortName: "Wake Forest Ice House",
    isHogsHome: false,
    length: 1260,
    width: 675,
    cornerRadius: 115,
    rimColor: "#24476e",
    wallColor: "#e9edf2",
    iceTint: "#e8f3fb",
    hasCurlingLanes: true,
    description: "Faded curling rings & lanes visible beneath the hockey ice.",
    opponent: {
      id: "raptors",
      name: "Carolina Raptors",
      shortName: "RAPTORS",
      home: {
        jersey: "#193b5c",
        shoulder: "#c62828",
        trim: "#cfd8e3",
        numberColor: "#f7fafc",
        pants: "#112840",
        helmet: "#193b5c",
        socks: "#193b5c",
        sockBand: "#c62828",
      },
      away: {
        jersey: "#f5f7fa",
        shoulder: "#193b5c",
        trim: "#c62828",
        numberColor: "#193b5c",
        pants: "#112840",
        helmet: "#193b5c",
        socks: "#193b5c",
        sockBand: "#c62828",
      },
      rosterNames: ["Drew", "Caden", "Colton", "Reid", "Bryce", "Sam"],
    },
  },
  {
    id: "invisalign",
    name: "Lane Arena / Invisalign Arena",
    shortName: "Invisalign Arena",
    isHogsHome: false,
    isRedRink: true,
    length: 1280,
    width: 690,
    cornerRadius: 118,
    rimColor: "#c81d25",
    wallColor: "#3a161a",
    iceTint: "#edf5ff",
    hasOrgan: true,
    hasSouthRestaurant: true,
    description: "Red rink aesthetic — red benches, raised organ area & south restaurant viewing.",
    opponent: {
      id: "jrcanes",
      name: "Junior Hurricanes",
      shortName: "JR CANES",
      home: {
        jersey: "#c81d25",
        shoulder: "#16181d",
        trim: "#e3e7ed",
        numberColor: "#ffffff",
        pants: "#16181d",
        helmet: "#c81d25",
        socks: "#c81d25",
        sockBand: "#16181d",
      },
      away: {
        jersey: "#f8f9fb",
        shoulder: "#c81d25",
        trim: "#16181d",
        numberColor: "#c81d25",
        pants: "#16181d",
        helmet: "#16181d",
        socks: "#c81d25",
        sockBand: "#16181d",
      },
      rosterNames: ["Aiden", "Landon", "Vance", "Kaleb", "Jude", "Trey"],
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

// 10 Cones courses with increasing randomness/complexity
// Coordinates are normalized (0..1) inside the playable rink bounds
export function buildConesCourse(courseNum) {
  const idx = Math.max(1, Math.min(10, courseNum));
  // Deterministic seeded PRNG per course so course 1..10 are repeatable & get more varied
  let seed = 1337 + idx * 7919;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const count = 6 + idx; // 7 cones on course 1 up to 16 cones on course 10
  const jitter = (idx - 1) * 0.032; // increasing randomness
  const cones = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    let nx, ny;
    if (idx <= 2) {
      // Clean slalom down the ice
      nx = 0.16 + t * 0.68;
      ny = 0.5 + (i % 2 === 0 ? -0.22 : 0.22) + (rand() - 0.5) * jitter;
    } else if (idx <= 5) {
      // Figure-8 / wide weave
      nx = 0.14 + t * 0.72 + (rand() - 0.5) * jitter;
      ny = 0.5 + Math.sin(t * Math.PI * (2 + idx * 0.45)) * 0.30 + (rand() - 0.5) * jitter;
    } else {
      // Full-rink technical circuit with higher randomness
      const zig = i % 3 === 0 ? -0.32 : i % 3 === 1 ? 0.30 : 0.0;
      nx = 0.12 + ((i * 0.37 + t * 0.63) % 0.76) * 0.96 + (rand() - 0.5) * jitter * 1.4;
      ny = 0.5 + zig + (rand() - 0.5) * jitter * 1.8;
    }
    nx = Math.max(0.11, Math.min(0.89, nx));
    ny = Math.max(0.14, Math.min(0.86, ny));
    cones.push({ id: i + 1, nx, ny, cleared: false });
  }
  return { courseNum: idx, cones };
}
