// Hogs Five — Complete Simulation Engine
// Covers: 5v5 Quick/Season (with 60s OT + Best-of-3 Overhead Shootout),
// Skills Overhead Shootout (5 rounds + SD, NO first-person), Cones (10 courses), Zamboni.

import {
  BENCH_YELLS,
  DIFFICULTIES,
  OPP_BASE_SKATE,
  HOGS_BY_ID,
  HOGS_ROSTER,
  HOGS_CLUB,
  resolveMatchKits,
  RINK_BY_ID,
  SIZE_TIERS,
  buildConesCourse,
  getCrowdLineForPlayer,
  getBenchYellForPlayer,
} from "./data.js";
import { sound } from "./audio.js";

// HD-20: kids skate ~14% faster everywhere (5v5, 3v3, OT, Skills). Relative HOG_TRAITS preserved.
const SKATE_SPEED_SCALE = 1.14;
// HD-40: hat-trick celebration timeline (seconds since the goal). Total goal phase = 4.8 s (<= 5.0 s).
const HAT_TRICK_DURATION = 4.8;
const HAT_TRICK_CREW_IN = 1.8;
const HAT_TRICK_CREW_OUT = 4.2;
const HAT_TRICK_CREW_EXIT_BY = 4.42; // HD-40b: all helpers are through the Zamboni doors by here
const HAT_POOL = 36;
const LANE_KID_RUN_DUR = 5.0;
const LANE_KID_RETURN_DUR = 4.2;
// HD-38 #47 blue-line shot: half-width of the offensive blue-line band (px) and the minimum
// wind-up beat so the blue sparkly aura is always clearly visible before the blue fireball launches.
const HD38_BLUE_BAND = 28;
const HD38_BLUE_WINDUP = 0.36;
// HD-38b: blue-line eligibility is locked when the wind-up starts. Only if #47 keeps holding Shoot
// and actively skates farther than this (px) from the offensive blue line does it downgrade.
const HD38_BLUE_HOLD_LEAVE = 48;
// HD-38b: heavy skate braking while planted for the blue-line clapper (fraction of speed kept per second).
const HD38_BLUE_PLANT_KEEP = 1e-12; // ~stops within ~0.1s (glide <= ~14px from full speed)
// HD-38b: #47's blue fireball is a power bomb: when it reaches the OPPONENT goalie inside his
// reach, the goalie only stops it this often (by difficulty). Otherwise it blows through him into
// the net if it's on target. Never 0 (always saveable), and only applies to the blue fireball.
const HD38_FIREBALL_STOP = { House: 0.42, A: 0.52, AA: 0.58, AAA: 0.64 };
// HD-26: stamina removed entirely. Skating gets a quick baseline for everyone plus an extra
// top gear that grows with the hidden skate rating, so slow kids stay snappy and fast kids pull away.
// pace(k) = 1.26 + 0.50 * max(0, k - 1.0)  -> k=0.96..0.98: x1.26, k=1.08: x1.30, k=1.28: x1.40
const SKATE_BASE_BOOST = 1.26;
const SKATE_TOP_GEAR = 0.50;
function skatePace(skate) {
  const k = Number.isFinite(skate) ? skate : 1.0;
  return SKATE_BASE_BOOST + SKATE_TOP_GEAR * Math.max(0, k - 1.0);
}
// HD-26: idle auto-play - after 5 s without any control input during live 5v5 play, the AI skates the user's skater.
const IDLE_AUTOPLAY_SECONDS = 5.0;
// HD-42: seconds after being knocked down by an opponent check during which a Hogs skater
// cannot be knocked down / stunned by another opponent check.
const HOGS_HIT_GRACE_SECONDS = 3.0;
// HD-22: HD-20 made skaters 14% faster, so pass/shot launch speeds scale by the same 1.14
// to restore the NHL '94 / NHL 2002 GBA puck-to-skater ratios (tap pass ~1.76x, full pass ~2.14x,
// wrist ~2.24x, slap ~3.24x, one-timer slap ~3.37x of the ~285 px/s default skater).
const PUCK_SPEED_SCALE = 1.14;
const FACEOFF_DURATION = 1.9;
const FACEOFF_GOAL_DURATION = 1.1;

// HD-32: convert a per-frame probability tuned at 60 Hz into the equivalent probability for this
// step's dt, so 60 Hz and 120 Hz devices roll AI decisions at the same average rate per second.
// Hogs non-hitter AI poke-check chance per frame @60Hz when contesting the puck carrier.
const HOGS_AI_POKE_CHANCE = 0.12;

function chancePerStep(p60, dt) {
  if (!(p60 > 0) || !(dt > 0)) return 0;
  if (p60 >= 1) return 1;
  return 1 - Math.pow(1 - p60, dt * 60);
}

// HD-32: subtle opponent-only "game story" variance (no stamina, no meters, never score-based).
const OPP_STORY = {
  teamForm: 0.04,      // pre-game opponent team form +/-4% on non-speed levers
  goalieForm: 0.05,    // pre-game opponent goalie "dialed in / off" +/-5% on goalieReact
  hotSkater: 0.035,    // one "hot" opponent skater gets +3.5% on decision speed / poke pressure
  waveAmp: 0.03,       // shift-intensity wave +/-3% over ~30-45 s of active play
  waveMinS: 30,
  waveMaxS: 45,
  speedShare: 0.25,    // speed only takes a quarter of the form/wave swing ...
  speedClamp: 0.04,    // ... and total opponent speed variance is clamped to +/-4%
  thirdPeriodWave: 0.85, // 3rd period (and OT) waves shrink slightly
};
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pointToSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 <= 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const hypot = (x, y) => Math.hypot(x, y);
const lerp = (a, b, t) => a + (b - a) * t;

// =========================================================================
// HD-46: 3x3 OFFENSE / DEFENSE TEAM STRATEGY (Hogs only; Balanced/Balanced = HD-44 baseline)
// Modifiers from the Offense & Defense strategy brief. Opponents always play Balanced.
// =========================================================================
const STRATEGY_TIERS = ["conservative", "balanced", "aggressive"];
export function normalizeStrategy(st) {
  const pick = (v) => (typeof v === "string" && STRATEGY_TIERS.includes(v) ? v : "balanced");
  const o = st && typeof st === "object" ? st : {};
  return { offense: pick(o.offense), defense: pick(o.defense) };
}
const OFF_STRAT = {
  conservative: {
    f1FromD: 140, f1Carry: null, f2Low: 90, f2High: 165, f3Low: 225, f3High: 150, f3LowX: 0.14, f3HighX: 0.26,
    d1: 26, d2: 34, hero: 130, wingAhead: 45, midTrail: 80, dTrail: 0.22, breakoutD: 34, stretchWing: 10,
    shotMul: 0.80, shotRange: 280, passMul: 1.35, pointBias: 0.4, bennyMul: 1.4, f3Bonus: 0,
    heroEzra: 0.40, heroConnor: 0.35, heroCornerOnly: true, forecheckers: 1, foreF: 150, foreLane: 0.18, foreD: 55,
    rushTempo: 0.95,
  },
  balanced: {
    f1FromD: 120, f1Carry: 60, f2Low: 72, f2High: 150, f3Low: 200, f3High: 115, f3LowX: 0.14, f3HighX: 0.26,
    d1: 18, d2: 26, hero: 95, wingAhead: 70, midTrail: 60, dTrail: 0.18, breakoutD: 22, stretchWing: -20,
    shotMul: 1, shotRange: 310, passMul: 1, pointBias: 0, bennyMul: 1, f3Bonus: 0,
    heroEzra: 0.8, heroConnor: 0.7, heroCornerOnly: false, forecheckers: 1, foreF: 120, foreLane: 0.24, foreD: 40,
    rushTempo: 1,
  },
  aggressive: {
    f1FromD: 95, f1Carry: 50, f2Low: 58, f2High: 120, f3Low: 120, f3High: 90, f3LowX: 0.12, f3HighX: 0.20,
    d1: -6, d2: 14, hero: 70, wingAhead: 100, midTrail: 45, dTrail: 0.14, breakoutD: 14, stretchWing: -70,
    shotMul: 1.30, shotRange: 340, passMul: 0.90, pointBias: -0.1, bennyMul: 1.2, f3Bonus: 0.3,
    heroEzra: 0.95, heroConnor: 0.90, heroCornerOnly: false, forecheckers: 2, foreF: 90, foreLane: 0.24, foreD: 25,
    rushTempo: 1.06,
  },
};
const DEF_STRAT = {
  conservative: {
    sdOff: 10, sdHigh: 44, sdDeep: 160, wdX: 0.18, wd: 40, cX: 0.06, c: 170,
    nzGap: 135, nzPressGap: 140, nzF: 140, nzLane: 0.20, hitMul: 0.75, leashMul: 0.9, pokeMul: 0.90,
    backcheck: 1.0, minDGoal: 160, shadeLane: false,
  },
  balanced: {
    sdOff: 20, sdHigh: 36, sdDeep: 145, wdX: 0.22, wd: 26, cX: 0.10, c: 150,
    nzGap: 115, nzPressGap: 120, nzF: 110, nzLane: 0.26, hitMul: 1, leashMul: 1, pokeMul: 1,
    backcheck: 1.0, minDGoal: 145, shadeLane: false,
  },
  aggressive: {
    sdOff: 28, sdHigh: 22, sdDeep: 130, wdX: 0.22, wd: 18, cX: 0.10, c: 135,
    nzGap: 90, nzPressGap: 95, nzF: 80, nzLane: 0.28, hitMul: 1.35, leashMul: 1.15, pokeMul: 1.30,
    backcheck: 1.08, minDGoal: 130, shadeLane: true,
  },
};

export class HogsSim {
  constructor(opts) {
    this.mode = opts.mode || "quick"; // "quick" | "season" | "skills_shootout" | "skills_cones" | "skills_zamboni"
    this.rink = RINK_BY_ID[opts.rinkId] || RINK_BY_ID.sportsplex;
    this.difficultyKey = opts.difficulty || "A";
    this.diff = DIFFICULTIES[this.difficultyKey] || DIFFICULTIES.A;
    // HD-39: own a copy so between-period lineup changes never mutate the saved locker-room lineup.
    this.lineup = HogsSim.cloneLineup(opts.lineup) || opts.lineup;
    // HD-46: Hogs team strategy (from the saved lineup; defaults Balanced / Balanced)
    this.strategy = normalizeStrategy(opts.strategy || (opts.lineup && opts.lineup.strategy));
    this.selectedSkaterId = opts.selectedSkaterId || "benjamin47";
    this.conesCourseNum = opts.conesCourseNum || 1;
    this.conesSeed = opts.conesSeed ?? null;
    // HD-32: optional seed for the opponent "game story" rolls (reproducible QA / replays).
    this.storySeed = Number.isFinite(opts.storySeed) ? opts.storySeed >>> 0 : null;
    this.banners = opts.banners || [];
    this.teamPhotoUrl = opts.teamPhotoUrl || null;
    this.onFinish = opts.onFinish || (() => {});

    // HD-31: Uniforms follow the pre-game Hogs jersey pick (not the venue).
    // Hogs dark (Black) → opponent wears Away (white); Hogs light (White) → opponent wears Home (dark).
    this.hogsJerseyId = opts.hogsJersey || null;
    const kits = resolveMatchKits(this.hogsJerseyId, this.rink.opponent);
    this.hogsKit = kits.hogsKit;
    this.oppKit = kits.oppKit;

    // Vertical Rink Geometry (North-South: Hogs defend BOTTOM, attack UP to TOP!)
    this.marginX = 76;
    this.marginY = 88;
    this.rinkLeft = this.marginX;
    this.rinkRight = this.rink.width - this.marginX;
    this.rinkTop = this.marginY;
    this.rinkBottom = this.rink.length - this.marginY;
    this.iceW = this.rinkRight - this.rinkLeft;
    this.iceH = this.rinkBottom - this.rinkTop;
    this.centerX = (this.rinkLeft + this.rinkRight) * 0.5;
    this.centerY = (this.rinkTop + this.rinkBottom) * 0.5;
    this.blueTopY = this.rinkTop + this.iceH * 0.34;
    this.blueBotY = this.rinkBottom - this.iceH * 0.34;

    // Vertical Net Geometry (front-only goals: Top net faces DOWN, Bottom net faces UP!)
    this.topGoalY = this.rinkTop + 92;
    this.botGoalY = this.rinkBottom - 92;
    this.netHalfW = 44;
    this.netDepth = 36;

    // Zoomed tracking camera with critically damped velocity + directional look-ahead
    this.cam = {
      x: this.centerX,
      y: this.centerY,
      vx: 0,
      vy: 0,
      lookX: 0,
      lookY: 0,
    };

    // Shared visual effects & feedback
    this.crowdBubbles = [];
    this.benchYells = [];
    this.sparks = [];
    // HD-22: iOS-friendly visual micro-feedback (checks, post clangs, goals) + haptic event queue
    this.fx = { clock: 0, shockwaves: [], edge: null, shake: null, goal: null, hitPause: 0 };
    this.fxEvents = [];
    this.bannerText = "";
    this.bannerSub = "";
    this.bannerTimer = 0;
    this.paused = false;
    this.finished = false;

    // Input state
    this.input = {
      moveX: 0,
      moveY: 0,
      shootHeld: false,
      passHeld: false,
      hitPressed: false,
      dekePressed: false,
      pokePressed: false,
      switchPressed: false,
      shootCancel: false, // HD-22: pointercancel aborts a held shot without firing
      passCancel: false,
      wheelAngle: 0, // -1..1 for Zamboni
      lastManualInputAt: 0,
    };
    this.elapsed = 0;
    this.resetLaneHeater();
    this.resetHatTrick(); // HD-40
    this.crowdTimer = 2.0;
    this.benchTimer = 4.5;

    // Mode-specific setup
    if (this.mode === "quick" || this.mode === "season") {
      this.initMatch();
      if (opts.restoreSnapshot) {
        this.restoreState(opts.restoreSnapshot);
      }
    } else if (this.mode === "skills_shootout") {
      this.initSkillsShootout();
    } else if (this.mode === "skills_cones") {
      this.initSkillsCones();
    } else if (this.mode === "skills_zamboni") {
      this.initSkillsZamboni();
    }
  }

  // =========================================================================
  // 5v5 MATCH INIT
  // =========================================================================
  initMatch() {
    this.period = 1; // 1, 2, 3, 4 (OT), 5 (SO)
    this.periodLength = 90;
    this.otLength = 60; // 60-second sudden-death OT
    this.clock = this.periodLength;
    this.phase = "faceoff"; // "faceoff" | "play" | "goal" | "intermission" | "shootout" | "over"
    this.faceoffDuration = FACEOFF_DURATION;
    this.phaseTimer = FACEOFF_DURATION;
    this.score = { hogs: 0, opp: 0 };
    this.shots = { hogs: 0, opp: 0 };
    this.hits = { hogs: 0, opp: 0 };
    // HD-42: team-wide opponent body-check cooldown (seconds until any opponent may attempt a check)
    this.oppCheckTeamCd = 0;
    this.wentOT = false;
    this.wentSO = false;
    this.lastScorerId = null;
    this.goalLog = [];
    this.initSheetStats(); // HD-45
    this.iceScuffs = [];
    this.iceWearVersion = (this.iceWearVersion || 0) + 1;
    this.goalLightPulse = 0;

    this.skaters = [];
    this.createTeams5v5();
    this.initOppStory();
    this.registerSheetDressed(); // HD-45

    this.puck = {
      x: this.centerX,
      y: this.centerY,
      prevX: this.centerX,
      prevY: this.centerY,
      vx: 0,
      vy: 0,
      r: 5.5,
      ownerId: null,
      lastTeam: null,
      lastShooterId: null,
      isOneTimer: false,
      hadouken: false,
      isDirtyDangle: false, shotSeq: 0,
      pickupLock: 0,
      trail: [],
    };

    this.controlledId = this.skaters.find((s) => s.team === "hogs" && s.role === "skater")?.id || null;
    this.shootout = null;
    this.resetFaceoff(this.centerX, this.centerY);
    this.showBanner("PERIOD 1", `HOGS vs ${this.rink.opponent.shortName}`, 1.8);
  }

  createTeams5v5() {
    this.skaters = [];
    const offIds = this.lineup.offense;
    const defIds = this.lineup.defense;
    const goalieId = this.lineup.goalie;

    // 3 offense slots + 2 defense slots
    const hogsSlots = [
      { id: offIds[0], slot: "F", lane: -1 },
      { id: offIds[1], slot: "F", lane: 0 },
      { id: offIds[2], slot: "F", lane: 1 },
      { id: defIds[0], slot: "D", lane: -0.75 },
      { id: defIds[1], slot: "D", lane: 0.75 },
    ];
    for (const entry of hogsSlots) {
      const p = HOGS_BY_ID[entry.id] || HOGS_BY_ID.benjamin47;
      // Whoever sits in a Forward / Defense slot skates out (even #75 Logan).
      this.skaters.push(this.makeSkater(p, "hogs", entry.slot, entry.lane, "skater"));
    }
    const gData = HOGS_BY_ID[goalieId] || HOGS_BY_ID.logan75;
    // Whoever sits in the Goalie slot plays goalie (regardless of roster identity).
    this.skaters.push(this.makeSkater(gData, "hogs", "G", 0, "goalie"));

    // Opponent 5 skaters + goalie (uses named team rosters including Easter egg players!)
    const oppNames = this.rink.opponent.rosterNames || ["A", "B", "C", "D", "E", "G"];
    const oppRoster = Array.isArray(this.rink.opponent.roster) ? this.rink.opponent.roster : [];
    const oppSkaterRoster = oppRoster.filter((p) => p.slot !== "G");
    const oppGoalieRoster = oppRoster.find((p) => p.slot === "G") || null;
    const oppTiers = ["average", "large", "small", "big", "average"];
    const oppSlots = [
      { slot: "F", lane: -1, num: 11 },
      { slot: "F", lane: 0, num: 19 },
      { slot: "F", lane: 1, num: 22 },
      { slot: "D", lane: -0.75, num: 4 },
      { slot: "D", lane: 0.75, num: 44 },
    ];
    oppSlots.forEach((s, i) => {
      const rp = oppSkaterRoster[i] || null;
      const tier = rp?.tier || oppTiers[i];
      const tierCfg = SIZE_TIERS[tier] || SIZE_TIERS.average;
      const oppPlayer = {
        id: `opp_${i}`,
        number: rp?.number ?? s.num,
        name: rp?.name || oppNames[i] || `#${s.num}`,
        shortName: rp?.shortName || rp?.name || oppNames[i] || `#${s.num}`,
        role: "skater",
        tier,
        build: tierCfg.build,
        helmet: rp?.helmet || this.oppKit.helmet,
        pants: rp?.pants || this.oppKit.pants,
        hair: rp?.hair || "brown",
        ponytail: rp?.ponytail || null,
        shield: rp?.shield || null,
        traits: {
          // HD-32: opponents skate at ~Hogs team-average base; aiSpeed is a gentle tier factor.
          skate: OPP_BASE_SKATE * this.diff.aiSpeed,
          shotPower: 0.96 + this.diff.baseScale * 1.4,
          aim: this.diff.aiShotAcc,
          grit: 0.95 + this.diff.level * 0.08,
          agility: 1.0,
          hitsToStrip: 2,
          intercept: 0.95 + this.diff.level * 0.08,
        },
      };
      this.skaters.push(this.makeSkater(oppPlayer, "opp", rp?.slot || s.slot, s.lane));
    });
    this.skaters.push(
      this.makeSkater(
        {
          id: "opp_g",
          number: oppGoalieRoster?.number ?? 31,
          name: oppGoalieRoster?.name || oppNames[5] || "Goalie",
          shortName: oppGoalieRoster?.shortName || oppNames[5] || "Goalie",
          role: "goalie",
          tier: oppGoalieRoster?.tier || "average",
          build: 1.02,
          helmet: oppGoalieRoster?.helmet || this.oppKit.helmet,
          pants: oppGoalieRoster?.pants || this.oppKit.pants,
          hair: oppGoalieRoster?.hair || "brown",
          ponytail: null,
          traits: { skate: 0.92, shotPower: 0.9, aim: 0.35, grit: 1.1, hitsToStrip: 3, intercept: 1.2 },
        },
        "opp",
        "G",
        0,
        "goalie"
      )
    );
  }

  // playRole: in-game position ("goalie" = crease/saves, "skater" = skates/passes/shoots).
  // Defaults to the slot when omitted. The drawn sprite is always the player's own
  // roster identity (useGoalieSprite), independent of where they are lined up.
  makeSkater(rosterObj, team, slot, lane, playRole = null) {
    const tierCfg = SIZE_TIERS[rosterObj.tier] || SIZE_TIERS.average;
    return {
      id: rosterObj.id,
      number: rosterObj.number,
      name: rosterObj.name,
      shortName: rosterObj.shortName || rosterObj.name,
      role: playRole || (slot === "G" ? "goalie" : "skater"),
      spriteRole: rosterObj.role === "goalie" ? "goalie" : "skater",
      useGoalieSprite: rosterObj.role === "goalie",
      team,
      slot, // "F" | "D" | "G"
      lane,
      tier: rosterObj.tier,
      build: rosterObj.build || tierCfg.build,
      radius: tierCfg.radius,
      mass: tierCfg.mass,
      helmet: rosterObj.helmet,
      pants: rosterObj.pants,
      hair: rosterObj.hair || "brown",
      ponytail: rosterObj.ponytail,
      shield: rosterObj.shield || null,
      customMask: rosterObj.customMask || null,
      traits: {
        skate: 1.05,
        shotPower: 1.05,
        aim: 0.42,
        grit: 1.10,
        agility: 1.05,
        hitsToStrip: 2,
        intercept: 1.05,
        ...(rosterObj.traits || {}),
      },
      x: this.centerX,
      y: this.centerY,
      vx: 0,
      vy: 0,
      dirX: 0,
      dirY: team === "hogs" ? -1 : 1,
      charge: 0,
      passCharge: 0,
      hitCooldown: 0,
      stunTimer: 0,
      // HD-23: DEKE (offense) & POKE CHECK (defense) state
      dekeTimer: 0,
      dekeDuration: 0.24,
      dekeCooldown: 0,
      dirtyDangleWindow: 0,
      dekeSide: 1,
      dekePerpX: 0,
      dekePerpY: 0,
      dekeOffset: 0,
      dekeBurstTimer: 0,
      dekeAfterimages: [],
      dekeSampleAcc: 0,
      pokeTimer: 0,
      pokeDuration: 0.25,
      pokeActiveTimer: 0,
      pokeCooldown: 0,
      pokeHit: false,
      pokeDirX: 0,
      pokeDirY: 0,
      pokeSparkTimer: 0,
      pokeSparkX: 0,
      pokeSparkY: 0,
      biteTimer: 0,
      biteOffsetX: 0,
      hitStagger: 0,
      hitStaggerDecay: 0,
      oneTimerWindow: 0,
      catchTimer: 0,
      blueSparkActive: false,
      blueWindup: null,
      blueChargeGlow: 0,
      streakGoals: 0,
      onFire: false,
      stridePhase: Math.random() * Math.PI * 2,
      animAction: null,     // "slapshot" | "poke" | "check" | "recoil" | "celly"
      animTimer: 0,
      animDuration: 0.4,
      goalieAnim: "ready",  // "ready" | "butterfly" | "glove" | "padkick"
      goalieAnimTimer: 0,
    };
  }

  resetFaceoff(fx, fy) {
    this.resetHatTrick(); // HD-40
    // HD-32: shift-intensity wave resets toward neutral on whistles / face-offs (goals, periods).
    if (this.oppStory) this.oppStory.shiftT = 0;
    this.puck.x = fx;
    this.puck.y = fy;
    this.puck.prevX = fx;
    this.puck.prevY = fy;
    this.puck.vx = 0;
    this.puck.vy = 0;
    this.puck.ownerId = null;
    this.puck.isOneTimer = false;
    this.puck.hadouken = false;
    this.puck.isDirtyDangle = false;
    this.puck.pickupLock = 0.25;
    this.puck.trail = [];

    for (const s of this.skaters) {
      s.vx = 0;
      s.vy = 0;
      s.charge = 0;
      s.passCharge = 0;
      s.stunTimer = 0;
      s.hitStagger = 0;
      s.catchTimer = 0;
      s.blueSparkActive = false;
      s.blueWindup = null;
      s.blueChargeGlow = 0;
      const sign = s.team === "hogs" ? 1 : -1; // Hogs below (+y) facing UP (-y)
      s.dirX = 0;
      s.dirY = -sign;

      if (s.slot === "G") {
        s.x = this.centerX;
        s.y = s.team === "hogs" ? this.botGoalY - 26 : this.topGoalY + 26;
      } else if (s.slot === "F") {
        s.x = clamp(fx + s.lane * 115, this.rinkLeft + 65, this.rinkRight - 65);
        s.y = clamp(fy + sign * (s.lane === 0 ? 34 : 76), this.rinkTop + 110, this.rinkBottom - 110);
      } else {
        s.x = clamp(fx + s.lane * 115, this.rinkLeft + 70, this.rinkRight - 70);
        s.y = clamp(fy + sign * 175, this.rinkTop + 140, this.rinkBottom - 140);
      }
    }
    this.cam.x = fx;
    this.cam.y = fy;
    // HD-44: fresh face-off — clear pressurer / role memory so the centers take the draw
    if (this.tactics) {
      for (const team of ["hogs", "opp"]) {
        this.tactics[team].pressurerId = null;
        this.tactics[team].challengerId = null;
        this.tactics[team].challengerT = 0;
      }
    }
    for (const sk of this.skaters) { sk.aiRole = null; sk.aiRoleAge = 0; sk.aiSmX = null; sk.aiSmY = null; }
  }

  // =========================================================================
  // SKILLS: OVERHEAD SHOOTOUT (5 SHOTS PER SIDE + SUDDEN DEATH, NO FIRST-PERSON)
  // =========================================================================
  initSkillsShootout() {
    this.phase = "shootout";
    this.shootout = {
      isSkills: true,
      maxRounds: 5,
      round: 1,
      turn: "hogs", // "hogs" | "opp"
      hogsGoals: 0,
      oppGoals: 0,
      hogsAttempts: 0,
      oppAttempts: 0,
      hogsLog: [],
      oppLog: [],
      attemptTimer: 0,
      resultTimer: 0,
      shotTaken: false,
      resultBanner: "",
    };
    this.skaters = [];
    const chosen = HOGS_BY_ID[this.selectedSkaterId] || HOGS_BY_ID.benjamin47;
    let hogsGoalie = HOGS_BY_ID[this.lineup.goalie] || HOGS_BY_ID.logan75;
    // If the chosen skills shooter is the player currently lined up in net, put #75 Logan
    // (or any other roster player) in the skills net so no player appears twice.
    if (hogsGoalie.id === chosen.id) {
      hogsGoalie = (HOGS_BY_ID.logan75 && HOGS_BY_ID.logan75.id !== chosen.id)
        ? HOGS_BY_ID.logan75
        : HOGS_ROSTER.find((p) => p.id !== chosen.id) || hogsGoalie;
    }
    this.skaters.push(this.makeSkater(chosen, "hogs", "F", 0, "skater"));
    this.skaters.push(this.makeSkater(hogsGoalie, "hogs", "G", 0, "goalie"));
    this.skaters.push(
      this.makeSkater(
        {
          id: "opp_so_s", number: 19, name: this.rink.opponent.rosterNames[0] || "Shooter",
          role: "skater", tier: "average", build: 1.0,
          helmet: this.oppKit.helmet, pants: this.oppKit.pants, ponytail: null,
          traits: { skate: 1.02 * (this.diff.shootoutAiSpeed ?? this.diff.aiSpeed), shotPower: 1.04, aim: this.diff.aiShotAcc, grit: 1.1, hitsToStrip: 2 },
        },
        "opp", "F", 0
      )
    );
    this.skaters.push(
      this.makeSkater(
        {
          id: "opp_g", number: 31, name: "Goalie",
          role: "goalie", tier: "average", build: 1.02,
          helmet: this.oppKit.helmet, pants: this.oppKit.pants, ponytail: null,
          traits: { skate: 0.94, shotPower: 0.9, aim: 0.35, grit: 1.1, hitsToStrip: 3 },
        },
        "opp", "G", 0, "goalie"
      )
    );
    this.puck = {
      x: this.centerX, y: this.centerY, prevX: this.centerX, prevY: this.centerY,
      vx: 0, vy: 0, r: 5.5, ownerId: null, lastTeam: null, lastShooterId: null,
      isOneTimer: false, hadouken: false, pickupLock: 0, trail: [],
    };
    this.setupShootoutAttempt();
    this.showBanner("OVERHEAD SHOOTOUT", "5 SHOTS PER SIDE", 1.8);
  }

  startMatchShootout() {
    this.period = 5;
    this.wentSO = true;
    this.phase = "shootout";
    this.shootout = {
      isSkills: false,
      maxRounds: 3, // Best-of-3 alternating in Quick/Season
      round: 1,
      turn: "hogs",
      hogsGoals: 0,
      oppGoals: 0,
      hogsAttempts: 0,
      oppAttempts: 0,
      hogsLog: [],
      oppLog: [],
      shooterIdx: 0,
      attemptTimer: 0,
      resultTimer: 0,
      shotTaken: false,
      resultBanner: "",
    };
    this.setupShootoutAttempt();
    this.showBanner("SHOOTOUT!", "BEST OF 3 ROUNDS", 2.0);
  }

  setupShootoutAttempt() {
    const so = this.shootout;
    so.attemptTimer = 11.0;
    so.resultTimer = 0;
    so.shotTaken = false;
    so.resultBanner = "";

    const hogsSkaters = this.skaters.filter((s) => s.team === "hogs" && s.role === "skater");
    const oppSkaters = this.skaters.filter((s) => s.team === "opp" && s.role === "skater");
    const hogsG = this.skaters.find((s) => s.team === "hogs" && s.role === "goalie");
    const oppG = this.skaters.find((s) => s.team === "opp" && s.role === "goalie");

    // Park unused skaters off-ice on bench
    for (const s of this.skaters) {
      s.vx = 0; s.vy = 0; s.charge = 0; s.passCharge = 0; s.blueSparkActive = false;
      s.x = this.centerX;
      s.y = this.rinkTop - 60;
      s.activeInShootout = false;
    }

    if (so.turn === "hogs") {
      const shooter = hogsSkaters[(so.hogsAttempts) % hogsSkaters.length];
      shooter.activeInShootout = true;
      shooter.x = this.centerX;
      shooter.y = this.centerY;
      shooter.dirX = 0; shooter.dirY = -1;
      oppG.activeInShootout = true;
      oppG.x = this.centerX;
      oppG.y = this.topGoalY + 28;
      oppG.dirX = 0; oppG.dirY = 1;
      this.controlledId = shooter.id;
      this.puck.ownerId = shooter.id;
      this.puck.x = shooter.x;
      this.puck.y = shooter.y - 18;
      this.puck.prevX = this.puck.x;
      this.puck.prevY = this.puck.y;
      this.puck.vx = 0; this.puck.vy = 0;
      this.puck.hadouken = false;
      this.puck.trail = [];
      this.cam.x = shooter.x;
      this.cam.y = shooter.y;
    } else {
      const shooter = oppSkaters[(so.oppAttempts) % oppSkaters.length];
      shooter.activeInShootout = true;
      shooter.x = this.centerX;
      shooter.y = this.centerY;
      shooter.dirX = 0; shooter.dirY = 1;
      hogsG.activeInShootout = true;
      hogsG.x = this.centerX;
      hogsG.y = this.botGoalY - 28;
      hogsG.dirX = 0; hogsG.dirY = -1;
      this.controlledId = null; // Goalie is partially nudged by stick, not manually selected
      this.puck.ownerId = shooter.id;
      this.puck.x = shooter.x;
      this.puck.y = shooter.y + 18;
      this.puck.prevX = this.puck.x;
      this.puck.prevY = this.puck.y;
      this.puck.vx = 0; this.puck.vy = 0;
      this.puck.hadouken = false;
      this.puck.trail = [];
      this.cam.x = shooter.x;
      this.cam.y = shooter.y;
    }
  }

  // =========================================================================
  // SKILLS: CONES (10 COURSES)
  // =========================================================================
  initSkillsCones() {
    this.phase = "cones";
    const chosen = HOGS_BY_ID[this.selectedSkaterId] || HOGS_BY_ID.lucas17;
    const skater = this.makeSkater(chosen, "hogs", "F", 0);
    skater.x = this.centerX;
    skater.y = this.rinkBottom - 95;
    skater.dirX = 0;
    skater.dirY = -1;
    this.skaters = [skater];
    this.controlledId = skater.id;

    this.puck = {
      x: skater.x, y: skater.y - 18, prevX: skater.x, prevY: skater.y - 18,
      vx: 0, vy: 0, r: 5.5, ownerId: skater.id, lastTeam: "hogs",
      lastShooterId: null, isOneTimer: false, hadouken: false, pickupLock: 0, trail: [],
    };

    const course = buildConesCourse(this.conesCourseNum, this.conesSeed);
    this.conesSeed = course.seed;
    this.cones = course.cones.map((c) => ({
      ...c,
      x: this.rinkLeft + 55 + c.nx * (this.iceW - 110),
      y: this.rinkTop + 45 + c.ny * (this.iceH - 90),
      r: 18,
    }));
    this.conesNextIdx = 0;
    this.conesStarted = false;
    this.conesTimeMs = 0;
    this.cam.x = skater.x;
    this.cam.y = skater.y;
    this.showBanner(`CONES COURSE ${this.conesCourseNum}`, "SKATE THROUGH EVERY CONE IN ORDER!", 1.8);
  }

  // =========================================================================
  // SKILLS: ZAMBONI
  // =========================================================================
  initSkillsZamboni() {
    this.phase = "zamboni";
    const chosen = HOGS_BY_ID[this.selectedSkaterId] || HOGS_BY_ID.benjamin47;
    this.skaters = [];
    this.puck = null;

    // HD-20: fine internal coverage grid (visual clearing is a smooth offscreen frost mask in draw.js)
    this.zamCols = 88;
    this.zamRows = 168;
    this.zamGrid = new Uint8Array(this.zamCols * this.zamRows);
    this.zamValidCells = 0;
    this.zamClearedCells = 0;

    const cellW = this.iceW / this.zamCols;
    const cellH = this.iceH / this.zamRows;
    for (let r = 0; r < this.zamRows; r++) {
      for (let c = 0; c < this.zamCols; c++) {
        const cx = this.rinkLeft + (c + 0.5) * cellW;
        const cy = this.rinkTop + (r + 0.5) * cellH;
        if (this.isPointInsideIce(cx, cy, 18)) {
          this.zamGrid[r * this.zamCols + c] = 1; // 1 = snowy/scuffed, 2 = resurfaced
          this.zamValidCells++;
        } else {
          this.zamGrid[r * this.zamCols + c] = 0; // outside rounded corner
        }
      }
    }

    // Zamboni starts inside its tunnel; Sportsplex doors are at the TOP (north) end, others south.
    // HD-20: driving slowed ~35% (178 -> 116 px/s) for smooth, controllable resurfacing.
    this.zamNorthDoors = this.rink.id === "sportsplex";
    this.zamboni = {
      x: this.centerX,
      y: this.zamNorthDoors ? this.rinkTop - 36 : this.rinkBottom + 36,
      angle: this.zamNorthDoors ? Math.PI / 2 : -Math.PI / 2,
      speed: 116,
      length: 64,
      width: 38,
      jerseyNumber: chosen.number,
      playerName: chosen.name,
      enteredIce: false,
      doorOpen: 1.0, // 1 = open, 0 = closed
      timeMs: 0,
      pctCleared: 0,
    };
    this.zamCondW = 76; // HD-21: wider conditioner blade sweep (world px) so S/A grades are reachable
    this.zamPrevBlade = null;
    this.zamStrokes = []; // swept blade segments consumed by the frost mask renderer
    this.zamStrokeSeq = 0;
    this.zamFinishedClear = false;
    this.cam.x = this.zamboni.x;
    this.cam.y = this.zamboni.y + (this.zamNorthDoors ? 40 : -40);
    this.showBanner("ZAMBONI CHALLENGE", "CLEAR 100% OF THE ICE!", 1.8);
  }

  isPointInsideIce(x, y, pad = 0) {
    const cr = this.rink.cornerRadius - pad;
    const l = this.rinkLeft + pad;
    const r = this.rinkRight - pad;
    const t = this.rinkTop + pad;
    const b = this.rinkBottom - pad;
    if (x < l || x > r || y < t || y > b) return false;
    if (x < l + cr && y < t + cr) return hypot(x - (l + cr), y - (t + cr)) <= cr;
    if (x > r - cr && y < t + cr) return hypot(x - (r - cr), y - (t + cr)) <= cr;
    if (x < l + cr && y > b - cr) return hypot(x - (l + cr), y - (b - cr)) <= cr;
    if (x > r - cr && y > b - cr) return hypot(x - (r - cr), y - (b - cr)) <= cr;
    return true;
  }

  // =========================================================================
  // MAIN STEP
  // =========================================================================

  // =========================================================================
  // HD-40: HAT-TRICK CELEBRATION (4.8 s total, strictly <= 5.0 s)
  // A Hogs skater's 3rd goal of the match: double horn + "HAT TRICK!" banner,
  // ~half the crowd tosses hats (30 hats in 3 waves) -> 3 ice-crew helpers
  // skate out of the Zamboni doors and scoop every hat -> crew exits, doors close.
  // =========================================================================
  resetHatTrick() {
    this.hatTrick = null;
  }

  startHatTrick(scorer) {
    const rng = mulberry32(((Math.random() * 1e9) >>> 0) || 7);
    const north = this.rink && this.rink.id === "sportsplex";
    const L = this.rinkLeft, R = this.rinkRight, T = this.rinkTop, B = this.rinkBottom;
    const hats = [];
    const N = 30;
    let creaseTop = 0, creaseBot = 0;
    const inCrease = (x, y, top) => {
      const gy = top ? this.topGoalY : this.botGoalY;
      const dy = top ? y - gy : gy - y;
      return Math.abs(x - this.centerX) < this.netHalfW + 22 && dy > -this.netDepth - 6 && dy < 62;
    };
    const waves = [[0.35, 0.55], [0.70, 0.90], [1.05, 1.25]];
    for (let i = 0; i < N; i++) {
      const wave = Math.floor(i / 10);
      const launchAt = waves[wave][0] + rng() * (waves[wave][1] - waves[wave][0]);
      // Launch from real spectator edges: mostly the left stands, some from the end galleries / bench side
      const sideRoll = rng();
      let sx, sy;
      if (sideRoll < 0.62) { sx = L - 30 - rng() * 50; sy = T + 120 + rng() * (this.iceH - 240); }
      else if (sideRoll < 0.80) { sx = R + 26 + rng() * 50; sy = T + 140 + rng() * (this.iceH - 280); }
      else if (sideRoll < 0.90) { sx = L + 60 + rng() * (this.iceW - 120); sy = T - 30 - rng() * 30; }
      else { sx = L + 60 + rng() * (this.iceW - 120); sy = B + 30 + rng() * 30; }
      let tx = 0, ty = 0;
      for (let tries = 0; tries < 30; tries++) {
        tx = L + 34 + rng() * (this.iceW - 68);
        ty = T + 40 + rng() * (this.iceH - 80);
        const ct = inCrease(tx, ty, true), cb = inCrease(tx, ty, false);
        if (ct && creaseTop >= 4) continue;
        if (cb && creaseBot >= 4) continue;
        if (!this.isPointInsideIce(tx, ty, 22)) continue;
        if (ct) creaseTop++;
        if (cb) creaseBot++;
        break;
      }
      const flight = 0.62 + rng() * 0.16;
      const kr = rng();
      const kind = kr < 0.62 ? "cap" : kr < 0.90 ? "beanie" : "bucket";
      const capColors = ["#d42027", "#14161b", "#f8fafc", "#1e3a8a", "#6b7280", "#166534", "#cc0000"];
      const beanieColors = ["#d42027", "#14161b", "#1d4ed8", "#f8fafc", "#b45309"];
      const bucketColors = ["#f8fafc", "#1e3a8a", "#d42027"];
      const pal = kind === "cap" ? capColors : kind === "beanie" ? beanieColors : bucketColors;
      hats.push({
        sx, sy, tx, ty, x: sx, y: sy, z: 0, vz: 0, vx: 0, vy: 0,
        launchAt, flight, launched: false, landed: false, bounces: 0,
        kind, color: pal[Math.floor(rng() * pal.length)],
        backwards: kind === "cap" && rng() < 0.18,
        spin: rng() * Math.PI * 2, spinV: (rng() - 0.5) * 14,
        collected: false, collectT: -1,
      });
    }
    const doorY = north ? T : B;
    const crew = [];
    for (let i = 0; i < 3; i++) {
      crew.push({
        band: i,
        x: this.centerX + (i - 1) * 14,
        y: doorY + (north ? -26 : 26),
        vx: 0, vy: 0, face: north ? 1 : -1,
        target: -1, carried: 0, scoopT: 0, exited: false,
        tool: i === 1 ? "bucket" : "shovel",
        delay: i * 0.08,
      });
    }
    this.hatTrick = {
      active: true, t: 0, scorerId: scorer ? scorer.id : null,
      north, hats, crew, secondHorn: false, doorOpen: 0,
      pops: [],
    };
  }

  updateHatTrick(dt) {
    const h = this.hatTrick;
    if (!h || !h.active) return;
    if (this.phase !== "goal") { this.resetHatTrick(); return; }
    h.t += dt;
    const t = h.t;
    if (!h.secondHorn && t >= 0.35) {
      h.secondHorn = true;
      if (sound && sound.hatTrickHorn) sound.hatTrickHorn();
    }
    const G = 520;
    for (const hat of h.hats) {
      if (hat.collected) {
        if (hat.collectT >= 0) hat.collectT += dt;
        continue;
      }
      if (!hat.launched) {
        if (t >= hat.launchAt) hat.launched = true;
        else continue;
      }
      hat.spin += hat.spinV * dt;
      if (!hat.landed) {
        const k = Math.min(1, (t - hat.launchAt) / hat.flight);
        hat.x = hat.sx + (hat.tx - hat.sx) * k;
        hat.y = hat.sy + (hat.ty - hat.sy) * k;
        // parabolic arc: peak ~70-95 px
        const peak = 78;
        hat.z = 4 * peak * k * (1 - k) + 10 * (1 - k);
        if (k >= 1) {
          hat.landed = true;
          hat.z = 0;
          hat.vz = 150;
          const dx = hat.tx - hat.sx, dy = hat.ty - hat.sy;
          const d = Math.hypot(dx, dy) || 1;
          hat.vx = (dx / d) * 70;
          hat.vy = (dy / d) * 70;
        }
        continue;
      }
      // bounce + slide
      if (hat.z > 0 || hat.vz > 0) {
        hat.z += hat.vz * dt;
        hat.vz -= G * dt;
        if (hat.z <= 0) {
          hat.z = 0;
          hat.bounces++;
          hat.vz = hat.bounces <= 2 ? -hat.vz * 0.38 : 0;
          if (hat.vz < 30) hat.vz = 0;
        }
      }
      hat.x += hat.vx * dt;
      hat.y += hat.vy * dt;
      const fr = Math.pow(hat.z > 0 ? 0.985 : 0.9, dt * 60);
      hat.vx *= fr; hat.vy *= fr;
      if (Math.abs(hat.vx) < 2) hat.vx = 0;
      if (Math.abs(hat.vy) < 2) hat.vy = 0;
      hat.x = clamp(hat.x, this.rinkLeft + 14, this.rinkRight - 14);
      hat.y = clamp(hat.y, this.rinkTop + 14, this.rinkBottom - 14);
      hat.spinV *= Math.pow(0.95, dt * 60);
    }

    // Doors: open 1.80 -> 2.05, close 4.40 -> 4.65
    if (t < HAT_TRICK_CREW_IN) h.doorOpen = 0;
    else if (t < HAT_TRICK_CREW_IN + 0.25) h.doorOpen = (t - HAT_TRICK_CREW_IN) / 0.25;
    else {
      // HD-40b: doors stay open until every helper is through, then swing shut (closed by ~4.65 s)
      if (h.doorCloseAt == null && t >= HAT_TRICK_CREW_IN + 0.25 && h.crew.every((c) => c.exited)) h.doorCloseAt = Math.max(t, 4.40);
      if (h.doorCloseAt == null && t >= 4.40 && h.crew.every((c) => c.exited)) h.doorCloseAt = t;
      h.doorOpen = h.doorCloseAt == null ? 1 : Math.max(0, 1 - (t - h.doorCloseAt) / 0.2);
    }

    const north = h.north;
    const doorX = this.centerX;
    const doorY = north ? this.rinkTop : this.rinkBottom;
    const outY = doorY + (north ? -30 : 30);
    const speed = 640; // ~1.4x normal skater top speed
    const bandW = this.iceW / 3;
    const remaining = () => h.hats.filter((q) => q.landed && !q.collected);
    // HD-40b (Testy P2-1): once every hat is scooped the crew skates off right away (no waiting for 4.2 s),
    // and a helper with nothing left to scoop heads back early while the others finish.
    const allScooped = h.hats.every((q) => q.collected);
    const exiting = allScooped || t >= HAT_TRICK_CREW_OUT;

    if (t >= HAT_TRICK_CREW_IN + 0.12) {
      for (const c of h.crew) {
        if (c.exited) continue;
        if (c.scoopT > 0) c.scoopT = Math.max(0, c.scoopT - dt);
        let tx, ty;
        let cExit = exiting || !!c.leaving;
        if (!cExit && t >= 3.0) {
          const mine = c.target >= 0 && h.hats[c.target] && !h.hats[c.target].collected;
          const unclaimed = remaining().some((q) => !h.crew.some((o) => o !== c && o.target >= 0 && h.hats[o.target] === q));
          if (!mine && !unclaimed && c.scoopT <= 0) { c.leaving = true; cExit = true; }
        }
        if (cExit) {
          tx = doorX + (c.band - 1) * 12; ty = outY;
        } else {
          // validate / pick target
          let tgt = c.target >= 0 ? h.hats[c.target] : null;
          if (tgt && tgt.collected) tgt = null;
          if (!tgt) {
            const free = remaining().filter((q) => !h.crew.some((o) => o !== c && o.target >= 0 && h.hats[o.target] === q));
            // Prefer own third of the ice (by x band); after 3.4 s any helper takes any leftover hat
            let pool = t < 3.4 ? free.filter((q) => Math.min(2, Math.max(0, Math.floor((q.x - this.rinkLeft) / bandW))) === c.band) : free;
            if (!pool.length && t >= 3.0) pool = free;
            if (!pool.length && t >= 3.6) pool = remaining();
            let best = null, bd = Infinity;
            for (const q of pool) {
              const d = Math.hypot(q.x - c.x, q.y - c.y);
              if (d < bd) { bd = d; best = q; }
            }
            if (best) { c.target = h.hats.indexOf(best); tgt = best; }
            else c.target = -1;
          }
          if (tgt) { tx = tgt.x; ty = tgt.y; }
          else {
            // idle in own band near middle until reassignment
            tx = this.rinkLeft + bandW * (c.band + 0.5);
            ty = this.centerY + (c.band - 1) * 120;
          }
        }
        const dx = tx - c.x, dy = ty - c.y;
        const d = Math.hypot(dx, dy);
        // During the safety window speed up so every helper reaches the door by 4.8 s
        // Fast skate-off: ~2.2x pace, and always quick enough to be through the doors by 4.42 s
        const spd = cExit ? Math.max(speed * 2.2, d / Math.max(0.1, HAT_TRICK_CREW_EXIT_BY - t)) : speed * (t > 3.4 ? 1.35 : 1);
        if (d > 1) {
          const step = Math.min(d, spd * dt);
          c.x += (dx / d) * step;
          c.y += (dy / d) * step;
          if (Math.abs(dy) > 0.5) c.face = dy > 0 ? 1 : -1;
          c.moving = step > 0.2;
        } else c.moving = false;
        if (cExit) {
          if (d <= 3) c.exited = true;
          continue;
        }
        // pickup
        if (c.target >= 0) {
          const q = h.hats[c.target];
          if (q && !q.collected && Math.hypot(q.x - c.x, q.y - c.y) < 16) {
            q.collected = true;
            q.collectT = 0;
            c.carried++;
            c.scoopT = 0.18;
            c.target = -1;
            if (sound && sound.hatPlop && (h.lastPlop == null || t - h.lastPlop > 0.09)) { h.lastPlop = t; sound.hatPlop(); }
          }
        }
      }
    }
    // Guaranteed safety sweep at 4.2 s: any hat somehow left is scooped (should never trigger)
    if (t >= HAT_TRICK_CREW_OUT) {
      for (const q of h.hats) {
        if (!q.collected) { q.collected = true; q.collectT = 0; }
      }
    }
  }

  // =========================================================================
  // LANE ARENA (Red Rink @ WCC) EASTER EGG: 30s overhead ceiling-heater timer.
  // Heaters glow ON -> timer expires -> heaters click OFF, crowd shivers, the
  // Heater Kid runs down from the red stands -> presses the wall button under
  // the organ platform -> heaters snap back ON -> fist pump + crowd cheer ->
  // kid jogs back up into the stands while the fresh 30s timer counts down.
  // =========================================================================
  resetLaneHeater() {
    this.laneHeater = {
      active: !!(this.rink && (this.rink.isRedRink || this.rink.id === "invisalign")),
      phase: "on", // "on" | "run" | "press" | "cheer" | "return"
      t: 0, // seconds elapsed in the current phase
      timer: 12.0, // ON countdown; first cycle starts at 12s so the egg shows quickly
      cycle: 0,
      heatersOn: true,
      buttonLit: true,
    };
  }

  updateLaneHeater(dt) {
    const h = this.laneHeater;
    if (!h || !h.active) return;
    h.t += dt;
    if (h.phase === "on") {
      h.timer -= dt;
      if (h.timer <= 0) {
        h.timer = 0;
        h.phase = "run";
        h.t = 0;
        h.heatersOn = false;
        h.buttonLit = false;
      }
    } else if (h.phase === "run") {
      // HD-40: longer run — the kid sprints the full concourse from the bottom-end bleachers
      if (h.t >= LANE_KID_RUN_DUR) {
        h.phase = "press";
        h.t = 0;
      }
    } else if (h.phase === "press") {
      if (h.t >= 0.3 && !h.heatersOn) {
        // Button pressed: heaters snap back ON and a fresh 30s timer starts
        h.heatersOn = true;
        h.buttonLit = true;
        h.cycle += 1;
        h.timer = 30.0;
        if (sound && sound.heaterClick) sound.heaterClick();
      }
      if (h.t >= 0.8) {
        h.phase = "cheer";
        h.t = 0;
      }
    } else if (h.phase === "cheer") {
      h.timer = Math.max(0, h.timer - dt);
      if (h.t >= 2.4) {
        h.phase = "return";
        h.t = 0;
      }
    } else if (h.phase === "return") {
      h.timer = Math.max(0, h.timer - dt);
      // HD-40: hustle all the way back down the concourse to the bottom-end bleachers
      if (h.t >= LANE_KID_RETURN_DUR) {
        h.phase = "on";
        h.t = 0;
      }
    }
  }

  step(dt) {
    if (this.paused || this.finished) return;
    dt = Math.min(dt, 0.05);
    this.fx.clock += dt;
    if (this.fx.hitPause > 0) {
      // HD-22: 60 ms hit-pause on big checks / big post clangs (visual timers keep running)
      this.fx.hitPause = Math.max(0, this.fx.hitPause - dt);
      this.updateEffects(dt);
      return;
    }
    this.updateLaneHeater(dt);
    this.elapsed += dt;
    if (this.goalLightPulse > 0) this.goalLightPulse = Math.max(0, this.goalLightPulse - dt);

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    this.updateEffects(dt);

    if (this.mode === "skills_cones") {
      this.stepCones(dt);
      return;
    }
    if (this.mode === "skills_zamboni") {
      this.stepZamboni(dt);
      return;
    }
    if (this.phase === "shootout") {
      this.stepShootout(dt);
      return;
    }
    this.stepMatch5v5(dt);
    this.trackSheetTouches(); // HD-45
  }

  updateEffects(dt) {
    for (let i = this.crowdBubbles.length - 1; i >= 0; i--) {
      this.crowdBubbles[i].ttl -= dt;
      this.crowdBubbles[i].y -= dt * 10;
      if (this.crowdBubbles[i].ttl <= 0) this.crowdBubbles.splice(i, 1);
    }
    for (let i = this.benchYells.length - 1; i >= 0; i--) {
      this.benchYells[i].ttl -= dt;
      this.benchYells[i].y -= dt * 8;
      if (this.benchYells[i].ttl <= 0) this.benchYells.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.ttl -= dt;
      if (sp.ttl <= 0) this.sparks.splice(i, 1);
    }
  }

  showBanner(text, sub = "", dur = 1.8) {
    this.bannerText = text;
    this.bannerSub = sub;
    this.bannerTimer = dur;
  }

  spawnCrowdBubble(text, side = "left") {
    // Anchor near active camera Y along side boards so bubbles stay visible in vertical camera!
    const baseY = Number.isFinite(this.cam.y) ? this.cam.y : this.centerY;
    const y = clamp(baseY + (Math.random() - 0.5) * 220, this.rinkTop + 100, this.rinkBottom - 100);
    const x = side === "right" || side === "bottom" ? this.rinkRight - 46 : this.rinkLeft + 46;
    this.crowdBubbles.push({ text, x, y, ttl: 2.5 });
    if (this.crowdBubbles.length > 4) this.crowdBubbles.shift();
  }

  spawnBenchYell(text) {
    const baseY = Number.isFinite(this.cam.y) ? this.cam.y : this.centerY;
    const y = clamp(baseY + (Math.random() - 0.5) * 180, this.rinkTop + 120, this.rinkBottom - 120);
    // HD-20: benches are on the RIGHT (east) side at every venue, Sportsplex included
    const x = this.rinkRight - 52;
    this.benchYells.push({ text, x, y, ttl: 2.1 });
    if (this.benchYells.length > 2) this.benchYells.shift();
  }

  // HD-22 micro-feedback helpers -------------------------------------------------
  emitFx(type, extra = {}) {
    this.fxEvents.push({ type, at: this.fx.clock, ...extra });
    if (this.fxEvents.length > 32) this.fxEvents.shift();
  }

  addShockwave(x, y, kind, big = false) {
    this.fx.shockwaves.push({ x, y, kind, big, t0: this.fx.clock });
    if (this.fx.shockwaves.length > 12) this.fx.shockwaves.shift();
  }

  addShake(amp, dur, stepped = false) {
    const cur = this.fx.shake;
    if (cur && this.fx.clock - cur.t0 < cur.dur && cur.amp > amp) return;
    this.fx.shake = { amp, dur, t0: this.fx.clock, stepped };
  }

  addEdgeFlash(color, dur, accent = null) {
    this.fx.edge = { color, dur, accent, t0: this.fx.clock };
  }

  // Offense = Hogs control the puck OR a Hogs pass is in flight (so one-timers still hit SHOOT).
  getControlContext() {
    if (this.mode === "skills_shootout" || this.phase === "shootout") return "offense";
    const owner = this.getPuckOwner();
    if (owner) return owner.team === "hogs" ? "offense" : "defense";
    const pk = this.puck;
    if (pk && pk.lastTeam === "hogs" && this.skaters.some((t) => t.team === "hogs" && t.role === "skater" && t.oneTimerWindow > 0)) {
      return "offense";
    }
    return "defense";
  }

  spawnSparks(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 110;
      this.sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, ttl: 0.35 + Math.random() * 0.25 });
    }
  }

  // HD-38: #47 Benjamin's blue power shot lives ONLY on the OFFENSIVE blue line (the attacking
  // zone's blue line: top blue line for the Hogs, who always attack the top net). The defensive
  // blue line, neutral zone, slot, etc. never trigger it.
  isOnBlueLine(skater) {
    if (!skater) return false;
    if (this.mode === "skills_shootout" || this.phase === "shootout") return false;
    const offY = skater.team === "hogs" ? this.blueTopY : this.blueBotY;
    return Math.abs(skater.y - offY) <= HD38_BLUE_BAND;
  }

  blueLineDist(skater) {
    const offY = skater.team === "hogs" ? this.blueTopY : this.blueBotY;
    return Math.abs(skater.y - offY);
  }

  // HD-38b: #47 plants his skates for the blue-line clapper. Planted through the whole aura beat;
  // if he keeps holding Shoot past the beat he can skate again (and downgrades only if he goes >48px off).
  isBluePlanted(s) {
    const w = s && s.blueWindup;
    if (!w) return false;
    if (w.byPlayer && !w.autoFire && w.t >= HD38_BLUE_WINDUP && this.input.shootHeld && !this.input.shootCancel) return false;
    return true;
  }

  // HD-38c: hidden Easter egg - #47's blue-line aura / charge boost / one-timer capture / fireball
  // only happen when a HUMAN is actively controlling him. An AI-run #47 (a Hogs teammate the user
  // isn't controlling, or the 5 s idle auto-play skating the user's #47) shoots completely normally.
  isHumanBlue47(s) {
    if (!s || s.id !== "benjamin47" || s.team !== "hogs") return false;
    if (!s.traits || !s.traits.blueLineHadouken) return false;
    if (this.controlledId !== s.id || this.idleAutoplay) return false;
    if (this.mode === "skills_shootout" || this.phase === "shootout") return false;
    return true;
  }

  // HD-38: true while #47 is winding up / charging his blue-line shot (aura is showing).
  isBlueShotCharging(s) {
    if (!s || !s.traits || !s.traits.blueLineHadouken) return false;
    if (s.blueWindup) return true;
    return !!(s.blueSparkActive && s.charge > 0 && this.puck && this.puck.ownerId === s.id);
  }

  clearBlueWindup(s) {
    s.blueWindup = null;
    s.blueChargeGlow = 0;
  }

  // HD-38: advance #47's blue-line wind-up. The shot only launches once the sparkly aura has
  // been clearly visible for at least HD38_BLUE_WINDUP seconds (quick taps included).
  stepBlueWindup(s, dt) {
    const w = s.blueWindup;
    if (!w) { s.blueChargeGlow = 0; return; }
    const hasPuck = this.puck && this.puck.ownerId === s.id;
    if (!hasPuck || s.stunTimer > 0 || (this.phase !== "play" && this.phase !== "shootout")) {
      this.clearBlueWindup(s);
      s.charge = 0;
      return;
    }
    w.t += dt;
    // HD-38b: eligibility was locked at wind-up start (strict 28px band), so gliding out of the
    // band during the committed beat no longer downgrades the shot.
    const stillHeld = w.byPlayer && !w.autoFire && this.input.shootHeld && !this.input.shootCancel;
    if (stillHeld && this.blueLineDist(s) > HD38_BLUE_HOLD_LEAVE) {
      // kept holding Shoot and actively skated far (>48px) off the offensive blue line: normal charged shot
      this.clearBlueWindup(s);
      return;
    }
    if (!stillHeld) w.released = true;
    else s.charge = Math.min(1, s.charge + dt * 4.2);
    s.charge = Math.max(s.charge, 0.3); // keep the slapshot wind-up pose during the beat
    s.blueChargeGlow = Math.min(1, w.t / HD38_BLUE_WINDUP);
    // crackling energy sparks converging on the stick / puck while charging
    if (Math.random() < 0.7) {
      const px = this.puck.x, py = this.puck.y;
      const a = Math.random() * Math.PI * 2;
      const d = 16 + Math.random() * 18;
      this.sparks.push({ x: px + Math.cos(a) * d, y: py + Math.sin(a) * d, vx: -Math.cos(a) * 70, vy: -Math.sin(a) * 70, color: Math.random() < 0.5 ? "#e0f2fe" : "#38bdf8", ttl: 0.22 + Math.random() * 0.12 });
    }
    if (w.released && w.t >= HD38_BLUE_WINDUP) {
      const charge = Math.max(w.charge, s.charge, 0.6);
      this.clearBlueWindup(s);
      s.charge = 0;
      s._blueRelease = true;
      s._blueAimNet = !!w.oneTimer; // blue-line one-timer: clean aim at the net
      this.fireShot(s, charge, !!w.oneTimer);
      s._blueAimNet = false;
      s._blueRelease = false;
    }
  }

  // =========================================================================
  // 5v5 MATCH STEP
  // =========================================================================
  stepMatch5v5(dt) {
    // HD-38b: a fireball still in flight when play stops (goal celebration, intermission, face-off)
    // loses its blue fireball look right away instead of waiting for the next face-off reset.
    if (this.phase !== "play" && (this.puck.hadouken || this.puck.trail.some((q) => q.hadouken))) {
      this.puck.hadouken = false;
      this.puck.trail = [];
    }
    // HD-26: goal / face-off / intermission / shootout lockouts never count toward the 5 s idle timer
    if (this.phase !== "play") this.input.lastManualInputAt = this.elapsed;
    if (this.phase !== "play") this.idleAutoplay = false;
    if (this.phase === "faceoff" || this.phase === "goal" || this.phase === "intermission") {
      this.phaseTimer -= dt;
      if (this.hatTrick) this.updateHatTrick(dt); // HD-40
      if (this.phaseTimer <= 0) {
        if (this.phase === "goal") {
          this.resetHatTrick(); // HD-40: no leftover hats / crew after the celebration
          if (this.period === 4) {
            // Sudden-death OT winner!
            this.finishMatch();
            return;
          }
          this.resetFaceoff(this.centerX, this.centerY);
          this.phase = "faceoff";
          this.faceoffDuration = FACEOFF_GOAL_DURATION;
          this.phaseTimer = FACEOFF_GOAL_DURATION;
        } else if (this.phase === "intermission") {
          // HD-39: intermission waits for the coach (START PERIOD / START OVERTIME) so there is
          // always time to switch up the lineup. Never auto-advance past the intermission board.
          this.phaseTimer = 0;
          this.intermissionHold = true;
        } else {
          this.phase = "play";
          sound.whistle();
        }
      }
      for (const s of this.skaters) {
        if (s.animTimer > 0) {
          s.animTimer = Math.max(0, s.animTimer - dt);
          if (s.animTimer === 0) s.animAction = null;
        }
      }
      const focusSkater = this.phase === "goal"
        ? (this.skaters.find((s) => s.id === this.puck.lastShooterId) || this.puck)
        : this.puck;
      this.updateCamera(focusSkater.x, focusSkater.y, dt);
      return;
    }

    // HD-32: advance opponent game-story wave (elapsed active play time only) + reaction tracking
    this.updateOppStory(dt);

    // Active play clock
    this.clock = Math.max(0, this.clock - dt);
    if (this.clock <= 0) {
      sound.buzzer();
      if (this.period < 3) {
        this.phase = "intermission";
        this.phaseTimer = 2.0;
        this.intermissionHold = true; // HD-39
        this.showBanner(`END OF PERIOD ${this.period}`, `HOGS ${this.score.hogs} - ${this.score.opp} ${this.rink.opponent.shortName}`, 2.0);
      } else if (this.period === 3) {
        if (this.score.hogs === this.score.opp) {
          this.phase = "intermission";
          this.phaseTimer = 2.2;
          this.intermissionHold = true; // HD-39
          this.showBanner("TIED AFTER REGULATION!", "60s OVERTIME NEXT", 2.2);
        } else {
          this.finishMatch();
        }
      } else if (this.period === 4) {
        // Still tied after 60s OT -> Best-of-3 Shootout!
        this.startMatchShootout();
      }
      return;
    }

    // Periodic crowd bubbles & quiet bench yells
    this.crowdTimer -= dt;
    if (this.crowdTimer <= 0) {
      this.crowdTimer = 3.2 + Math.random() * 2.8;
      const owner = this.getPuckOwner();
      if (owner && owner.team === "opp" && owner.y > this.blueBotY) {
        this.spawnCrowdBubble(getCrowdLineForPlayer(null, "opponentInZone"), "top");
      } else if (owner && owner.team === "hogs") {
        this.spawnCrowdBubble(getCrowdLineForPlayer(owner), Math.random() < 0.5 ? "top" : "bottom");
      } else {
        const hogsActive = this.skaters.find((s) => s.id === this.controlledId);
        this.spawnCrowdBubble(getCrowdLineForPlayer(Math.random() < 0.55 ? hogsActive : null), "top");
      }
    }
    this.benchTimer -= dt;
    if (this.benchTimer <= 0) {
      this.benchTimer = 5.2 + Math.random() * 3.8;
      const hogsActive = this.skaters.find((s) => s.id === this.controlledId) || this.getPuckOwner();
      this.spawnBenchYell(getBenchYellForPlayer(hogsActive && hogsActive.team === "hogs" ? hogsActive : null));
    }

    // Switch skater button
    if (this.input.switchPressed) {
      this.input.switchPressed = false;
      this.switchToClosestHogsSkater();
    }

    // Auto-switch to Hogs skater if they pick up the puck
    const currentOwner = this.getPuckOwner();
    if (currentOwner && currentOwner.team === "hogs" && currentOwner.role === "skater") {
      this.controlledId = currentOwner.id;
    }

    // HD-26: 5 s idle auto-play in live Quick Game / Season play only. Any control input
    // stamps lastManualInputAt, so control returns to the user on the very next step.
    const liveIdleMode = (this.mode === "quick" || this.mode === "season") && this.phase === "play";
    if (!liveIdleMode) this.input.lastManualInputAt = this.elapsed; // face-off / goal / intermission / skills / shootout: never count idle
    const autoplayActive = liveIdleMode && (this.elapsed - this.input.lastManualInputAt > IDLE_AUTOPLAY_SECONDS);
    this.idleAutoplay = autoplayActive;

    // HD-44: assign 5v5 roles / pressurer once per step before skaters move
    this.updateTactics(dt);
    // Lucas carry tracking: a carry ends when he no longer has the puck
    for (const s of this.skaters) { if (s.id === "lucas17" && this.puck.ownerId !== s.id) s.lucasCarryOwner = false; }

    // Update all skaters
    for (const s of this.skaters) {
      if (s.hitCooldown > 0) s.hitCooldown = Math.max(0, s.hitCooldown - dt);
      // HD-42: post-hit grace window — a Hogs skater who was just checked can't be knocked down again.
      if (s.hitImmuneTimer > 0) s.hitImmuneTimer = Math.max(0, s.hitImmuneTimer - dt);
      if (s.pokeRecoverLock > 0) s.pokeRecoverLock = Math.max(0, s.pokeRecoverLock - dt);
      if (s.stunTimer > 0) {
        s.stunTimer = Math.max(0, s.stunTimer - dt);
        if (s.dekeTimer > 0) { s.dekeTimer = 0; s.dekeOffset = 0; s.dekeCooldown = Math.max(s.dekeCooldown, 0.55); }
      }
      this.stepDekeAndPokeTimers(s, dt);
      if (s.animTimer > 0) {
        s.animTimer = Math.max(0, s.animTimer - dt);
        if (s.animTimer === 0) s.animAction = null;
      }
      if (s.goalieAnimTimer > 0) {
        s.goalieAnimTimer = Math.max(0, s.goalieAnimTimer - dt);
        if (s.goalieAnimTimer === 0) s.goalieAnim = "ready";
      }
      if (s.oneTimerWindow > 0) s.oneTimerWindow = Math.max(0, s.oneTimerWindow - dt);
      if (s.hitStagger > 0) {
        s.hitStaggerDecay += dt;
        if (s.hitStaggerDecay > 2.2) {
          s.hitStagger = 0;
          s.hitStaggerDecay = 0;
        }
      }

      // #47 Benjamin blue-line energy check (ONLY on the blue line!)
      // HD-38c: only human-controlled #47 can arm the hidden blue-line shot; no idle pre-shot sparks.
      s.blueSparkActive = !!(s.traits.blueLineHadouken && this.isOnBlueLine(s) && this.isHumanBlue47(s));
      if (s.blueWindup) this.stepBlueWindup(s, dt);
      else s.blueChargeGlow = this.isBlueShotCharging(s) ? Math.min(1, 0.35 + s.charge * 0.65) : 0;

      const prevVx = s.vx;
      const prevVy = s.vy;
      if (s.slot === "G") {
        this.updateGoalie(s, dt);
      } else if (s.team === "hogs" && s.id === this.controlledId && !autoplayActive) {
        this.updateControlledSkater(s, dt);
      } else {
        this.updateAiSkater(s, dt);
      }
      if (this.iceScuffs && this.iceScuffs.length < 24 && s.role === "skater") {
        const spd = hypot(s.vx, s.vy);
        const dv = hypot(s.vx - prevVx, s.vy - prevVy);
        const carving = (spd > 85 && dv > 16) || s.dekeTimer > 0;
        if (carving && Math.random() < (s.dekeTimer > 0 ? 0.55 : 0.24)) {
          this.iceScuffs.push({
            x: s.x,
            y: s.y + s.radius * 0.48,
            vx: s.vx,
            vy: s.vy,
            strength: s.dekeTimer > 0 ? 0.9 : Math.min(1, dv / 45),
          });
        }
      }

      this.integrateSkater(s, dt);
    }

    // Clear one-shot action flags
    if (this.oppCheckTeamCd > 0) this.oppCheckTeamCd = Math.max(0, this.oppCheckTeamCd - dt);
    this.input.hitPressed = false;
    this.input.dekePressed = false;
    this.input.pokePressed = false;

    // Skater-to-skater separation
    this.resolveSkaterCollisions();

    // Update puck
    this.updatePuck(dt);

    // Zoomed tracking camera:
    // Carrying puck -> ~65% controlled skater + ~35% puck + directional look-ahead
    // Chasing/loose -> ~60% puck + ~40% controlled skater + subtle puck velocity lead
    const ctrl = this.skaters.find((s) => s.id === this.controlledId);
    const owner = this.getPuckOwner();
    let targetX = this.puck.x;
    let targetY = this.puck.y;
    let desiredLookX = 0;
    let desiredLookY = 0;

    if (ctrl && owner && owner.id === ctrl.id) {
      targetX = ctrl.x * 0.65 + this.puck.x * 0.35;
      targetY = ctrl.y * 0.65 + this.puck.y * 0.35;
      desiredLookX = (ctrl.dirX || 0) * 38 + ctrl.vx * 0.08;
      desiredLookY = (ctrl.dirY || 0) * 86 + ctrl.vy * 0.13;
    } else if (ctrl) {
      targetX = this.puck.x * 0.60 + ctrl.x * 0.40;
      targetY = this.puck.y * 0.60 + ctrl.y * 0.40;
      desiredLookX = clamp(this.puck.vx * 0.08, -42, 42);
      desiredLookY = clamp(this.puck.vy * 0.12, -75, 75);
    } else {
      desiredLookX = clamp(this.puck.vx * 0.08, -45, 45);
      desiredLookY = clamp(this.puck.vy * 0.12, -75, 75);
    }

    const lookLerp = 1 - Math.exp(-dt * 3.8);
    this.cam.lookX = lerp(this.cam.lookX, desiredLookX, lookLerp);
    this.cam.lookY = lerp(this.cam.lookY, desiredLookY, lookLerp);

    this.updateCamera(targetX + this.cam.lookX, targetY + this.cam.lookY, dt, true);
  }

  updateControlledSkater(s, dt) {
    if (s.stunTimer > 0) return;
    const mx = this.input.moveX;
    const my = this.input.moveY;
    const mag = clamp(hypot(mx, my), 0, 1);

    // #75 Logan skating out still wears full goalie pads: slightly bulkier / slower-turning.
    const padBulk = s.useGoalieSprite ? 0.93 : 1.0;
    const dekeBoost = s.dekeBurstTimer > 0 ? 1.14 : 1.0;
    const maxSpeed = 238 * SKATE_SPEED_SCALE * s.traits.skate * skatePace(s.traits.skate) * (s.onFire ? 1.06 : 1.0) * padBulk * dekeBoost;
    const accel = 920 * SKATE_SPEED_SCALE * SKATE_BASE_BOOST * (s.traits.agility || 1.05) * (s.useGoalieSprite ? 0.86 : 1.0);

    if (mag > 0.08 && !this.isBluePlanted(s)) {
      const nx = mx / mag;
      const ny = my / mag;
      s.vx += nx * accel * mag * dt;
      s.vy += ny * accel * mag * dt;
      const spd = hypot(s.vx, s.vy);
      if (spd > maxSpeed) {
        s.vx = (s.vx / spd) * maxSpeed;
        s.vy = (s.vy / spd) * maxSpeed;
      }
      s.dirX = lerp(s.dirX, nx, Math.min(1, dt * 14));
      s.dirY = lerp(s.dirY, ny, Math.min(1, dt * 14));
      const dl = hypot(s.dirX, s.dirY) || 1;
      s.dirX /= dl; s.dirY /= dl;
    }

    const hasPuck = this.puck.ownerId === s.id;

    // Shoot button (hold to charge, release to shoot)
    if (this.input.shootCancel) {
      this.input.shootCancel = false;
      s.charge = 0;
      if (s.blueWindup) this.clearBlueWindup(s);
    }
    if (this.input.passCancel) {
      this.input.passCancel = false;
      s.passCharge = 0;
    }
    if (s.blueWindup) {
      // HD-38: #47 is mid blue-line wind-up; stepBlueWindup owns the release.
    } else if (this.input.shootHeld) {
      if (hasPuck) {
        // #47 Benjamin charges ~4x faster on the blue line!
        const chargeRate = (s.blueSparkActive && this.isHumanBlue47(s)) ? 4.2 : 1.05;
        s.charge = Math.min(1, s.charge + dt * chargeRate);
        // HD-38: holding Shoot on the offensive blue line starts the sparkly aura immediately
        if (s.blueSparkActive && s.traits.blueLineHadouken && this.isHumanBlue47(s)) {
          s.blueWindup = { t: 0, charge: s.charge, released: false, byPlayer: true };
          s.blueChargeGlow = 0.35;
          sound.blueCharge();
        }
      } else if (s.oneTimerWindow > 0 && hypot(this.puck.x - s.x, this.puck.y - s.y) < 58 && !this.puck.ownerId) {
        // Immediate one-timer strike!
        if (s.traits.blueLineHadouken && s.blueSparkActive && this.isOnBlueLine(s) && this.puck.lastTeam === "hogs" && this.isHumanBlue47(s)) {
          // HD-38b: true blue-line one-timer -> channel the incoming pass onto #47's stick and play
          // the sparkly aura wind-up, then launch the blue fireball (keeps the one-timer flag so the
          // ONE-TIMER! banner still only appears after a scored goal).
          this.puck.ownerId = s.id;
          this.puck.pickupLock = 0;
          this.puck.vx = 0; this.puck.vy = 0;
          this.puck.hadouken = false;
          s.blueWindup = { t: 0, charge: 0.92, released: true, byPlayer: true, autoFire: true, oneTimer: true };
          s.blueChargeGlow = 0.35;
          s.charge = Math.max(s.charge, 0.3);
          sound.blueCharge();
        } else {
          this.fireShot(s, 0.92, true);
        }
        s.oneTimerWindow = 0;
      }
    } else if (s.charge > 0) {
      if (hasPuck) {
        if (s.blueSparkActive && this.isHumanBlue47(s)) {
          // HD-38: tap or hold-release on the offensive blue line -> visible aura wind-up beat first
          s.blueWindup = { t: 0, charge: s.charge, released: true, byPlayer: true };
          s.blueChargeGlow = 0.35;
          sound.blueCharge();
        } else {
          this.fireShot(s, s.charge, s.oneTimerWindow > 0);
        }
      }
      if (!s.blueWindup) s.charge = 0;
    }

    // Pass button (hold for pass strength, release to pass)
    if (this.input.passHeld && hasPuck) {
      s.passCharge = Math.min(1, s.passCharge + dt * 1.4);
    } else if (s.passCharge > 0) {
      if (hasPuck) {
        this.firePass(s, s.passCharge);
      }
      s.passCharge = 0;
    }

    // DEKE button (offense one-tap)
    if (this.input.dekePressed && hasPuck) {
      this.performDeke(s);
    }

    // POKE CHECK button (defense fast stick-reach one-tap)
    if (this.input.pokePressed && !hasPuck) {
      this.performPoke(s);
    }

    // BODY CHECK button (defense heavy hit)
    if (this.input.hitPressed && !hasPuck && s.hitCooldown <= 0) {
      this.performHitOrPoke(s);
    }
  }

  // =========================================================================
  // HD-32: OPPONENT "GAME STORY" VARIANCE (opponent-only, invisible, never score-based)
  // =========================================================================
  initOppStory() {
    const seed = this.storySeed != null ? this.storySeed : Math.floor(Math.random() * 4294967296) >>> 0;
    const rnd = mulberry32(seed ^ 0x9e3779b9);
    const oppSkaters = this.skaters.filter((s) => s.team === "opp" && s.role === "skater");
    this.oppStory = {
      seed,
      teamForm: (rnd() * 2 - 1) * OPP_STORY.teamForm,
      goalieForm: (rnd() * 2 - 1) * OPP_STORY.goalieForm,
      hotId: oppSkaters.length ? oppSkaters[Math.floor(rnd() * oppSkaters.length)].id : null,
      wavePeriod: OPP_STORY.waveMinS + rnd() * (OPP_STORY.waveMaxS - OPP_STORY.waveMinS),
      wavePhase: rnd() * Math.PI * 2,
      shiftT: 0,
    };
    this.oppLastOwnerKey = null;
  }

  updateOppStory(dt) {
    const st = this.oppStory;
    if (!st) return;
    if (this.phase === "play") st.shiftT += dt;
    // Turnover / loose-puck change → opponents take aiReactionDelay seconds to read it.
    const owner = this.getPuckOwner();
    const key = owner ? owner.id : "loose";
    if (this.oppLastOwnerKey !== null && key !== this.oppLastOwnerKey && this.phase === "play") {
      const delay = this.diff.aiReactionDelay || 0;
      if (delay > 0) {
        for (const s of this.skaters) {
          if (s.team === "opp" && s.role === "skater" && (!owner || owner.id !== s.id)) {
            s.aiReactTimer = delay * this.oppDelayScale(s);
          }
        }
      }
      this.possessionSeq = (this.possessionSeq || 0) + 1;
    }
    this.oppLastOwnerKey = key;
    for (const s of this.skaters) {
      if (s.aiReactTimer > 0) s.aiReactTimer = Math.max(0, s.aiReactTimer - dt);
    }
  }

  // Current opponent intensity swing (team form + shift wave), as a fraction.
  oppStorySwing() {
    const st = this.oppStory;
    if (!st) return 0;
    const amp = OPP_STORY.waveAmp * (this.period >= 3 ? OPP_STORY.thirdPeriodWave : 1);
    const wave = amp * Math.sin((st.shiftT / st.wavePeriod) * Math.PI * 2 + st.wavePhase);
    return st.teamForm + wave;
  }

  // Multiplier for opponent non-speed levers (pressure, poke, pass, decision speed).
  oppLeverScale(s) {
    let m = 1 + this.oppStorySwing();
    if (s && this.oppStory && s.id === this.oppStory.hotId) m *= 1 + OPP_STORY.hotSkater;
    return clamp(m, 0.9, 1.1);
  }

  // Delay multiplier (higher form → slightly shorter delays).
  oppDelayScale(s) {
    return 1 / this.oppLeverScale(s);
  }

  // Opponent effective speed multiplier: tiny share of the swing, clamped to +/-4%.
  oppSpeedScale() {
    const m = 1 + this.oppStorySwing() * OPP_STORY.speedShare;
    return clamp(m, 1 - OPP_STORY.speedClamp, 1 + OPP_STORY.speedClamp);
  }

  oppGoalieReactScale() {
    return this.oppStory ? 1 + this.oppStory.goalieForm : 1;
  }

  // =========================================================================
  // HD-44: 5v5 strategic positioning (roles, zones, strong/weak side, one pressurer)
  // =========================================================================
  // HD-46 strategy helpers (opponents are always Balanced)
  offStrat(team) {
    return OFF_STRAT[team === "hogs" && this.strategy ? this.strategy.offense : "balanced"] || OFF_STRAT.balanced;
  }

  defStrat(team) {
    return DEF_STRAT[team === "hogs" && this.strategy ? this.strategy.defense : "balanced"] || DEF_STRAT.balanced;
  }

  setStrategy(st) {
    this.strategy = normalizeStrategy(st);
    return this.strategy;
  }

  teamGeom(team) {
    const isHogs = team === "hogs";
    const attackY = isHogs ? this.topGoalY : this.botGoalY;
    const defendY = isHogs ? this.botGoalY : this.topGoalY;
    const fwd = isHogs ? -1 : 1; // attack direction along y
    const attackBlueY = isHogs ? this.blueTopY : this.blueBotY;
    const ownBlueY = isHogs ? this.blueBotY : this.blueTopY;
    return {
      isHogs, attackY, defendY, fwd, gSign: -fwd, attackBlueY, ownBlueY,
      blueDepth: Math.abs(attackBlueY - attackY),
      ownBlueDepth: Math.abs(defendY - ownBlueY),
    };
  }

  zoneOfY(team, y) {
    const g = this.teamGeom(team);
    const d = (y - g.attackY) * -g.fwd; // depth from attacking goal line toward own end
    if (d < g.blueDepth) return "OZ";
    if (d > Math.abs(g.ownBlueY - g.attackY)) return "DZ"; // depth of own blue line from the attacking goal line
    return "NZ";
  }

  teamSkaters(team) {
    return this.skaters.filter((s) => s.team === team && s.role === "skater");
  }

  // Called once per simulation step (before skaters update).
  updateTactics(dt) {
    if (!this.tactics) {
      this.tactics = {
        hogs: { strong: 0, pressurerId: null, pressurerT: 0, challengerId: null, challengerT: 0, possTeam: null, teamPossSeq: 0 },
        opp: { strong: 0, pressurerId: null, pressurerT: 0, challengerId: null, challengerT: 0 },
      };
    }
    const T = this.tactics;
    const owner = this.getPuckOwner();
    const ownerTeam = owner ? owner.team : null;
    // Team possession sequence: increments when a team gains the puck from the other team
    // (passes within a team keep the same possession).
    if (ownerTeam && ownerTeam !== T.hogs.possTeam) {
      T.hogs.possTeam = ownerTeam;
      T.hogs.teamPossSeq++;
    }
    const px = this.puck.x;
    const band = 0.06 * this.iceW;
    for (const team of ["hogs", "opp"]) {
      const t = T[team];
      if (!t.strong) t.strong = px < this.centerX ? -1 : 1;
      else if (t.strong < 0 && px > this.centerX + band) t.strong = 1;
      else if (t.strong > 0 && px < this.centerX - band) t.strong = -1;
      const sk = this.teamSkaters(team);
      for (const s of sk) {
        s.aiRoleAge = (s.aiRoleAge || 0) + dt;
        if (s.aiRoleLock > 0) s.aiRoleLock = Math.max(0, s.aiRoleLock - dt);
      }
      const hasPuck = ownerTeam === team;
      const zone = this.zoneOfY(team, this.puck.y);
      t.zone = zone;
      t.hasPuck = hasPuck;
      t.owner = owner;
      t.roles = {};
      if (hasPuck) {
        this.assignOffenseRoles(team, t, owner, zone);
        t.pressurerId = null;
      } else {
        this.assignDefenseRoles(team, t, owner, zone);
        this.pickPressurer(team, t, dt, zone);
      }
    }
  }

  setRole(s, role) {
    if (s.aiRole !== role) {
      // 0.3 s role-swap hysteresis: keep the previous role briefly unless the skater has no role yet
      if (s.aiRole && s.aiRoleAge < 0.3 && s.aiRoleLock > 0) return;
      s.aiRole = role;
      s.aiRoleAge = 0;
    }
  }

  assignOffenseRoles(team, t, owner, zone) {
    const sk = this.teamSkaters(team);
    const F = sk.filter((s) => s.slot !== "D");
    const D = sk.filter((s) => s.slot === "D");
    const strong = t.strong;
    const sideOf = (s) => (s.x < this.centerX ? -1 : 1);
    // F1: carrier if a forward, else the forward closest to the puck
    let f1 = null;
    if (owner.slot !== "D" && F.includes(owner)) f1 = owner;
    else {
      let bd = Infinity;
      for (const f of F) { const d = hypot(f.x - this.puck.x, f.y - this.puck.y); if (d < bd) { bd = d; f1 = f; } }
    }
    const rest = F.filter((f) => f !== f1);
    let f2 = null, f3 = null;
    if (rest.length === 2) {
      const [a, b] = rest;
      const aStrong = a.lane === strong || (a.lane === 0 && sideOf(a) === strong);
      const bStrong = b.lane === strong || (b.lane === 0 && sideOf(b) === strong);
      if (aStrong && !bStrong) { f2 = a; f3 = b; }
      else if (bStrong && !aStrong) { f2 = b; f3 = a; }
      else if (a.lane === 0) { f2 = a; f3 = b; }
      else if (b.lane === 0) { f2 = b; f3 = a; }
      else { f2 = a; f3 = b; }
    } else if (rest.length === 1) {
      f2 = rest[0];
    }
    if (f1) t.roles[f1.id] = "F1";
    if (f2) t.roles[f2.id] = "F2";
    if (f3) t.roles[f3.id] = "F3";
    // D1 strong-side point, D2 weak-side point / safety. A D carrying the puck is D1.
    let d1 = null, d2 = null;
    if (D.length === 2) {
      const [a, b] = D;
      if (owner === a) { d1 = a; d2 = b; }
      else if (owner === b) { d1 = b; d2 = a; }
      else if ((a.lane < 0 ? -1 : 1) === strong) { d1 = a; d2 = b; }
      else { d1 = b; d2 = a; }
    } else if (D.length === 1) d1 = D[0];
    if (d1) t.roles[d1.id] = "D1";
    if (d2) t.roles[d2.id] = "D2";
    for (const s of sk) this.setRole(s, t.roles[s.id] || null);
    t.f1 = f1; t.f2 = f2; t.f3 = f3; t.d1 = d1; t.d2 = d2;

    // HD-44 hero hockey: #18 Connor & #82 Ezra on D join as a 4th attacker ONLY during Hogs O-zone possession.
    t.heroId = null;
    if (team === "hogs" && zone === "OZ") {
      const heroes = D.filter((d) => d.id === "connor18" || d.id === "ezra82");
      const seq = this.tactics.hogs.teamPossSeq;
      const willing = [];
      for (const h of heroes) {
        if (h.heroKey !== seq) {
          h.heroKey = seq;
          const os = this.offStrat(team);
          let joinP = h.id === "ezra82" ? os.heroEzra : os.heroConnor;
          // Conservative: heroes only jump when the puck is worked into a corner
          if (os.heroCornerOnly && Math.abs(this.puck.x - this.centerX) <= 0.2 * this.iceW) joinP = 0;
          h.heroJoin = Math.random() < joinP;
        }
        if (h.heroJoin && owner !== h) willing.push(h);
      }
      if (willing.length) {
        willing.sort((a, b) => hypot(a.x - this.puck.x, a.y - this.puck.y) - hypot(b.x - this.puck.x, b.y - this.puck.y));
        t.heroId = willing[0].id;
      }
    }
  }

  assignDefenseRoles(team, t, owner, zone) {
    const sk = this.teamSkaters(team);
    const F = sk.filter((s) => s.slot !== "D");
    const D = sk.filter((s) => s.slot === "D");
    const strong = t.strong;
    // Strong-side D = the D on the puck side; in the DZ, don't swap to the far corner while the
    // new strong D is far away (weak D holds the net, strong D rotates).
    let sd = null, wd = null;
    if (D.length === 2) {
      const [a, b] = D;
      const aSide = a.lane < 0 ? -1 : 1;
      let want = aSide === strong ? a : b;
      const prev = D.find((d) => d.aiRole === "SD");
      if (prev && prev !== want && zone === "DZ") {
        const dWant = hypot(want.x - this.puck.x, want.y - this.puck.y);
        if (dWant > 120 && (prev.aiRoleAge || 0) < 2.5) want = prev;
      }
      sd = want; wd = want === a ? b : a;
    } else if (D.length === 1) sd = D[0];
    if (sd) t.roles[sd.id] = "SD";
    if (wd) t.roles[wd.id] = "WD";
    let c = F.find((f) => f.lane === 0) || null;
    const wings = F.filter((f) => f !== c);
    if (!c && F.length) { c = F[0]; }
    const ws = wings.filter((f) => f !== c);
    let sw = null, ww = null;
    if (ws.length === 2) {
      const [a, b] = ws;
      if ((a.lane < 0 ? -1 : 1) === strong) { sw = a; ww = b; } else { sw = b; ww = a; }
    } else if (ws.length === 1) sw = ws[0];
    if (c && c !== sw && c !== ww) t.roles[c.id] = "C";
    if (sw) t.roles[sw.id] = "SW";
    if (ww) t.roles[ww.id] = "WW";
    for (const s of sk) { if (!t.roles[s.id]) t.roles[s.id] = "C"; this.setRole(s, t.roles[s.id]); }
    t.sd = sd; t.wd = wd; t.c = c; t.sw = sw; t.ww = ww;
  }

  pickPressurer(team, t, dt, zone) {
    const sk = this.teamSkaters(team);
    const strong = t.strong;
    const px = this.puck.x;
    const corner = Math.abs(px - this.centerX) > 0.2 * this.iceW;
    const eligible = sk.filter((s) => {
      const role = t.roles[s.id];
      if (zone === "DZ") {
        if (role === "WD") {
          // weak-side D anchors the net-front and never leaves it to pressure the puck
          return false;
        }
        if (role === "SD") {
          const mySide = s.lane < 0 ? -1 : 1;
          return mySide === strong || Math.abs(px - this.centerX) < 0.08 * this.iceW;
        }
      }
      return true;
    });
    let pool = eligible.length ? eligible : sk;
    // HD-44: a human-controlled Hogs skater (not idle auto-play) isn't driven by the AI, so never
    // rely on them as the lone pressurer — otherwise nobody pressures while the player is idle.
    const humanId = team === "hogs" && !this.idleAutoplay ? this.controlledId : null;
    if (humanId && pool.some((q) => q.id !== humanId)) pool = pool.filter((q) => q.id !== humanId);
    const dist = (s) => hypot(s.x - this.puck.x, s.y - this.puck.y);
    let best = null, bd = Infinity;
    for (const s of pool) {
      let d = dist(s);
      // prefer a strong-side forward in the DZ when the D can't go
      if (zone === "DZ" && t.roles[s.id] === "SW") d -= 20;
      if (d < bd) { bd = d; best = s; }
    }
    const cur = pool.find((s) => s.id === t.pressurerId) || null;
    if (!cur) {
      t.pressurerId = best ? best.id : null;
      t.challengerId = null; t.challengerT = 0;
    } else if (best && best !== cur && dist(cur) - dist(best) >= 30) {
      if (t.challengerId === best.id) t.challengerT += dt; else { t.challengerId = best.id; t.challengerT = dt; }
      if (t.challengerT >= 0.25) { t.pressurerId = best.id; t.challengerId = null; t.challengerT = 0; }
    } else {
      t.challengerId = null; t.challengerT = 0;
    }
    if (t.pressurerId && !sk.some((s) => s.id === t.pressurerId)) t.pressurerId = best ? best.id : null;
    // HD-46: Aggressive offense = 2-man forecheck, only while forechecking in our O-zone
    t.secondPressurerId = null;
    if (team === "hogs" && zone === "OZ" && this.offStrat(team).forecheckers === 2 && t.pressurerId) {
      let sb = null, sd = Infinity;
      for (const s of pool) {
        if (s.id === t.pressurerId || s.slot === "D") continue;
        const d = dist(s);
        if (d < sd) { sd = d; sb = s; }
      }
      if (sb) t.secondPressurerId = sb.id;
    }
  }

  // HD-46: opposing point man on a given side (the opponent D nearest their own blue line / high in our DZ)
  oppPointMan(team, side) {
    const g = this.teamGeom(team);
    let best = null, bd = Infinity;
    for (const o of this.skaters) {
      if (o.team === team || o.role !== "skater") continue;
      const oSide = o.x < this.centerX ? -1 : 1;
      const d = Math.abs(o.y - g.ownBlueY) + (oSide === side ? 0 : 140) + (o.slot === "D" ? 0 : 60);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  // Returns { x, y, anchor } target for an off-puck AI skater, or null to fall back.
  tacticalTarget(s, owner) {
    if (!this.tactics) return null;
    const team = s.team;
    const t = this.tactics[team];
    const g = this.teamGeom(team);
    const W = this.iceW;
    const cx = this.centerX;
    const strong = t.strong;
    const role = t.roles ? t.roles[s.id] : null;
    const fwd = g.fwd;
    const L = this.rinkLeft, R = this.rinkRight;
    const laneX = (f) => cx + f * W;
    const clampX = (x) => clamp(x, L + 40, R - 40);
    const isPressurer = !t.hasPuck && t.pressurerId === s.id;
    const zone = t.zone;
    let tx, ty, anchor = false, desire = 0.84;
    // HD-46 strategy tiers (Balanced = unchanged HD-44 targets)
    const OS = this.offStrat(team);
    const DS = this.defStrat(team);
    const stratOff = OS !== OFF_STRAT.balanced;
    const stratDef = DS !== DEF_STRAT.balanced;
    const secondPressurer = !t.hasPuck && team === "hogs" && !!t.secondPressurerId && t.secondPressurerId === s.id;

    if (t.hasPuck) {
      const puckZone = zone;
      if (puckZone === "OZ") {
        const puckDepth = (this.puck.y - g.attackY) * -fwd;
        const puckLow = puckDepth < 0.55 * g.blueDepth;
        const hero = t.heroId;
        if (s.id === hero) {
          // 4th offensive option: weak-side slot / backdoor
          tx = laneX(-strong * 0.18); ty = g.attackY - fwd * OS.hero; desire = 0.96;
        } else if (role === "F1") {
          // low support / forecheck spot near the puck, goal side-ish
          tx = this.puck.x + strong * 0; ty = this.puck.y;
          const lucasBase = s.id === "lucas17" && OS === OFF_STRAT.conservative; // Lucas keeps his crease drive / baseline support
          if (owner && owner.slot === "D") {
            const fx = OS === OFF_STRAT.conservative && !lucasBase ? 0.18 : OS === OFF_STRAT.aggressive ? 0.10 : 0.14;
            tx = laneX(strong * fx); ty = g.attackY - fwd * (lucasBase ? 120 : OS.f1FromD);
          } else { tx = laneX(strong * 0.20); ty = g.attackY - fwd * (lucasBase ? 60 : (OS.f1Carry ?? 60)); }
        } else if (role === "F2") {
          if (puckLow) { tx = laneX(strong * 0.05); ty = g.attackY - fwd * OS.f2Low; anchor = true; }
          else { tx = laneX(strong * 0.12); ty = g.attackY - fwd * OS.f2High; }
        } else if (role === "F3") {
          if (puckLow) { tx = laneX(-strong * OS.f3LowX); ty = g.attackY - fwd * OS.f3Low; }
          else { tx = laneX(-strong * OS.f3HighX); ty = g.attackY - fwd * OS.f3High; }
        } else if (role === "D1") {
          tx = laneX(strong * 0.24); ty = g.attackBlueY - fwd * OS.d1; desire = 0.74;
          if (hero) { /* other D stays middle safety */ }
        } else if (role === "D2") {
          tx = laneX(-strong * 0.08); ty = g.attackBlueY - fwd * OS.d2; desire = 0.74;
        } else {
          tx = laneX(s.lane * 0.25); ty = g.attackBlueY - fwd * 30;
        }
        if (hero && s.slot === "D" && s.id !== hero) {
          // the partner of a pinching hero holds the middle as safety
          tx = cx; ty = g.attackBlueY - fwd * 26; desire = 0.74;
        }
        // Non-hitting Hogs forwards slide into open ice for a pass
        if (team === "hogs" && s.slot !== "D" && s.traits.hitter !== true && s.id !== hero) {
          const open = this.openSpaceOffset(s, tx, ty);
          tx = lerp(tx, open.x, 0.5); ty = lerp(ty, open.y, 0.5);
        }
      } else if (puckZone === "NZ") {
        // 3-lane rush
        const lanes = [-0.28 * W, 0, 0.28 * W];
        const carrier = owner || s;
        let ci = 0, bd = Infinity;
        for (let i = 0; i < 3; i++) { const d = Math.abs(carrier.x - (cx + lanes[i])); if (d < bd) { bd = d; ci = i; } }
        if (s.slot === "D") {
          tx = cx + (s.lane < 0 ? -1 : 1) * 0.16 * W;
          ty = this.puck.y - fwd * OS.dTrail * this.iceH;
          desire = 0.76;
        } else {
          const others = this.teamSkaters(team).filter((o) => o.slot !== "D" && o.id !== carrier.id);
          const free = [0, 1, 2].filter((i) => i !== ci);
          // assign by lane order
          others.sort((a, b) => a.lane - b.lane);
          const idx = others.indexOf(s);
          const li = idx >= 0 && idx < free.length ? free[idx] : ci;
          tx = cx + lanes[li];
          const middle = li === 1;
          ty = this.puck.y + (middle ? -fwd * OS.midTrail : fwd * OS.wingAhead);
          desire = 0.88 * OS.rushTempo;
          // HD-26 jump-up stretch for Lucas/Ezra/Connor (forwards) kept as a lane runner ahead
        }
      } else {
        // Breakout from own DZ
        const gs = g.gSign;
        if (s.slot === "D") {
          const weave = Math.sin(this.clock * 1.5 + (s.lane < 0 ? 0.3 : 2.6)) * 0.08 * W;
          const baseLane = s.lane < 0 ? -0.22 : 0.22;
          tx = cx + baseLane * W + weave;
          ty = g.ownBlueY + gs * OS.breakoutD; // stay active near the top of their own blue line
          desire = 0.80;
        } else if (role === "F1" || s.lane === 0) {
          tx = cx; ty = g.defendY - gs * 190; // center curls low middle
        } else {
          const mySide = s.lane < 0 ? -1 : 1;
          if (mySide === strong) { tx = strong < 0 ? L + 0.10 * W : R - 0.10 * W; ty = g.defendY - gs * 0.20 * this.iceH; }
          else { tx = strong < 0 ? R - 0.12 * W : L + 0.12 * W; ty = g.ownBlueY - gs * OS.stretchWing; } // stretch (strategy: + = stay back, - = stretch up-ice)
        }
      }
    } else {
      // Defending or loose puck
      if (isPressurer) {
        tx = this.puck.x; ty = this.puck.y; desire = 0.96;
        if (team === "opp" && s.aiReactTimer > 0) desire = 0.35;
        // NZ gap: a defending D pressuring a rush holds gap instead of lunging at center ice
        if (zone === "NZ" && s.slot === "D" && owner) {
          const gap = DS.nzPressGap;
          const gs = g.gSign;
          const gy = owner.y + gs * gap;
          // stay goal-side
          const goalSide = gs > 0 ? s.y > owner.y : s.y < owner.y;
          if (goalSide && Math.abs(s.y - owner.y) > 60) { ty = gy; tx = lerp(owner.x, cx + (s.lane < 0 ? -0.18 : 0.18) * W, 0.3); }
        }
      } else if (secondPressurer) {
        // HD-46 Aggressive offense: 2-man O-zone forecheck
        tx = this.puck.x; ty = this.puck.y; desire = 0.94;
      } else if (zone === "DZ") {
        const gs = g.gSign;
        if (role === "SD") {
          const weave = Math.sin(this.clock * 1.6 + (s.lane < 0 ? 0.4 : 2.4)) * 0.07 * W;
          tx = lerp(this.puck.x, cx + (s.lane < 0 ? -0.20 : 0.20) * W, 0.55) + weave;
          // Patrol near the top of their own blue line / high slot, never getting pinned near the goal
          const highY = g.ownBlueY + gs * DS.sdHigh;
          const maxDeepY = g.defendY - gs * DS.sdDeep;
          ty = gs > 0 ? Math.min(Math.max(this.puck.y + gs * DS.sdOff, highY), maxDeepY)
                      : Math.max(Math.min(this.puck.y + gs * DS.sdOff, highY), maxDeepY);
        } else if (role === "WD") {
          const weave = Math.sin(this.clock * 1.45 + (s.lane < 0 ? 0.9 : 3.1)) * 0.09 * W;
          tx = cx + (s.lane < 0 ? -DS.wdX : DS.wdX) * W + weave;
          ty = g.ownBlueY + gs * DS.wd; // skate around the top of their own blue line, never stuck near the goal
        } else if (role === "C") {
          tx = laneX(strong * DS.cX); ty = g.defendY - gs * DS.c;
        } else if (role === "SW") {
          tx = strong < 0 ? L + 0.14 * W : R - 0.14 * W; ty = g.ownBlueY + gs * 10;
          if (DS === DEF_STRAT.conservative) { tx = laneX(strong * 0.24); ty = g.ownBlueY + gs * 30; } // shade inside to high slot
          else if (DS === DEF_STRAT.aggressive) {
            // tight point: press the opposing strong-side point man
            const pt = this.oppPointMan(team, strong);
            if (pt) tx = pt.x;
            ty = g.ownBlueY - gs * 10;
          }
        } else if (role === "WW") {
          tx = laneX(-strong * 0.22); ty = g.ownBlueY - gs * 30;
          if (DS === DEF_STRAT.conservative) { tx = laneX(-strong * 0.14); ty = g.ownBlueY + gs * 20; }
          else if (DS === DEF_STRAT.aggressive) {
            const pt = this.oppPointMan(team, -strong);
            if (pt) tx = pt.x;
            ty = g.ownBlueY - gs * 5;
          }
        } else {
          tx = cx; ty = g.defendY - gs * 150;
        }
        desire = 0.8;
      } else if (zone === "NZ") {
        const gs = g.gSign;
        if (s.slot === "D") {
          const rusher = owner || this.puck;
          const weave = Math.sin(this.clock * 1.5 + (s.lane < 0 ? 0.2 : 2.5)) * 0.07 * W;
          const gap = DS.nzGap;
          const closing = Math.max(0, (rusher.vy || 0) * gs);
          let ty0 = rusher.y + gs * (gap + Math.min(70, closing * 0.35));
          // Keep D patrolling close to the top of their own blue line (never backing all the way to the net)
          const minUp = g.ownBlueY - gs * 42;
          const maxBack = g.ownBlueY + gs * 38;
          ty = gs > 0 ? clamp(ty0, minUp, maxBack) : clamp(ty0, maxBack, minUp);
          tx = lerp(rusher.x, cx + (s.lane < 0 ? -0.22 : 0.22) * W, 0.6) + weave;
          desire = 0.84;
        } else {
          const li = s.lane;
          tx = cx + li * DS.nzLane * W;
          ty = this.puck.y + gs * DS.nzF;
          desire = 0.82 * DS.backcheck;
        }
      } else {
        // puck in our OZ (we are forechecking / opponent breaking out): one pressurer, others hold lanes
        const gs = g.gSign;
        // Opponent has the puck in our OZ: our D don't pinch — they fall back goal-side toward the NZ / own blue.
        const rushOut = !!owner && owner.team !== team;
        if (s.slot === "D" && rushOut && !isPressurer) {
          // Opponent breaking out toward our net: D skate back goal-side with a ~96-120 px gap
          const rusher = owner;
          ty = rusher.y + gs * 110;
          tx = lerp(rusher.x, cx + (s.lane < 0 ? -0.18 : 0.18) * W, 0.55);
          desire = 0.95;
        } else if (s.slot === "D") {
          tx = cx + (s.lane < 0 ? -0.18 : 0.18) * W;
          ty = g.attackBlueY + gs * OS.foreD; // hold the offensive blue line (D never pinch on the forecheck)
          desire = 0.74;
        } else {
          tx = cx + s.lane * OS.foreLane * W;
          ty = this.puck.y + gs * OS.foreF;
          desire = 0.82;
        }
      }
      // D leash: a non-pressurer D never strays more than ~0.42 iceH from own goal line when defending own end
      if (s.slot === "D" && !isPressurer && zone === "DZ") {
        const gs = g.gSign;
        const maxUp = 0.42 * this.iceH;
        // stay within maxUp of own goal line (toward center ice is -gs)
        if (gs > 0) ty = Math.max(ty, g.defendY - maxUp); else ty = Math.min(ty, g.defendY + maxUp);
      }
    }
    // HD-44: gap control — a defending D that is already goal-side of the attacking carrier never
    // skates back up-ice toward a shallower gap spot; it holds its depth and gives ground slowly.
    if (!t.hasPuck && s.slot === "D" && !isPressurer && zone !== "DZ") {
      const threat = owner && owner.team !== team ? owner : (!owner ? this.puck : null);
      if (threat) {
        const gs = g.gSign;
        const goalSide = (s.y - threat.y) * gs > 20;
        const aboveOwnBlue = (s.y - g.ownBlueY) * gs < 18;
        const targetUpIce = (ty - s.y) * gs < -8;
        if (goalSide && aboveOwnBlue && targetUpIce) {
          ty = s.y + gs * 4; // only hold depth above own blue line; never ratchet back into the net
        }
      }
    }
    // HD-44: a defending D caught up-ice of the puck carrier (odd-man rush) sprints back goal-side
    if (!t.hasPuck && s.slot === "D" && owner && owner.team !== team && zone !== "DZ") {
      const gs = g.gSign;
      const upIce = (s.y - owner.y) * gs < -10;
      if (upIce) {
        const backY = owner.y + gs * 100;
        if ((backY - ty) * gs > 0) ty = backY;
        desire = 1.0;
        anchor = false;
        s.aiBackcheck = upIce;
      } else s.aiBackcheck = false;
    } else s.aiBackcheck = false;
    // HD-46 guardrails ------------------------------------------------------
    if (team === "hogs") {
      const gs = g.gSign;
      // Traditional D: every D except a pinching #18 / #82 hero stays at or behind the offensive blue line
      if (t.hasPuck && zone === "OZ" && s.slot === "D" && s.id !== t.heroId) {
        const depth = (ty - g.attackY) * -fwd;
        const minDepth = g.blueDepth - 10;
        if (depth < minDepth) ty = g.attackY - fwd * minDepth;
      }
      // No net-parking: non-pressurer defending D stay active near the top of their own blue line
      if (!t.hasPuck && s.slot === "D" && !isPressurer && !secondPressurer) {
        const fromGoal = (ty - g.defendY) * -gs; // distance from own goal line toward center
        if (zone === "DZ" && fromGoal < DS.minDGoal) ty = g.defendY - gs * DS.minDGoal;
        if (zone === "DZ" || zone === "NZ") {
          const upLimit = g.ownBlueY - gs * 42;
          if ((ty - upLimit) * gs < 0) ty = upLimit; // no further up-ice than ownBlueY - gs*42
        }
      }
      // Aggressive defense: non-pressurer defenders shade into the lane between carrier and nearest outlet
      if (DS.shadeLane && !t.hasPuck && !isPressurer && owner && owner.team !== team && s.slot !== "D" && zone !== "OZ") {
        let outlet = null, bd = Infinity;
        for (const o of this.skaters) {
          if (o.team === team || o === owner || o.role !== "skater") continue;
          const d = hypot(o.x - owner.x, o.y - owner.y);
          if (d < bd) { bd = d; outlet = o; }
        }
        if (outlet) {
          const lx = (owner.x + outlet.x) * 0.5, ly = (owner.y + outlet.y) * 0.5;
          if ((ly - ty) * gs > -40) { tx = lerp(tx, lx, 0.25); ty = lerp(ty, ly, 0.25); }
        }
      }
    }
    tx = clampX(tx);
    ty = clamp(ty, this.rinkTop + 60, this.rinkBottom - 60);
    return { x: tx, y: ty, anchor, desire, pressurer: isPressurer || secondPressurer };
  }

  // Anti-bunching: push this skater's target away from teammates closer than R = 0.17 iceW.
  applyRepulsion(s, tx, ty, anchor) {
    if (anchor) return { x: tx, y: ty };
    const Rm = 0.17 * this.iceW;
    let ox = 0;
    for (const o of this.skaters) {
      if (o === s || o.team !== s.team || o.role !== "skater") continue;
      if (this.puck.ownerId === o.id) continue;
      const d = hypot(o.x - s.x, o.y - s.y);
      if (d < Rm && d > 0.01) {
        const sgn = s.x === o.x ? (s.lane <= o.lane ? -1 : 1) : Math.sign(s.x - o.x);
        ox += sgn * (Rm - d) * 0.5;
      }
    }
    return { x: clamp(tx + clamp(ox, -50, 50), this.rinkLeft + 40, this.rinkRight - 40), y: ty };
  }

  // HD-44: Hogs AI body-check hierarchy (per 60 Hz frame). Everyone else: 0 (poke / contain only).
  hogsHitChance(s) {
    switch (s.id) {
      case "ezra82": return 0.26;
      case "karen74": return 0.18;
      case "jack83": return 0.13;
      case "hawkins26": return 0.10;
      case "connor18": return 0.03;
      default: return 0;
    }
  }

  // Contest the opposing carrier: body checks (hierarchy) + stick poke checks. Runs for every
  // defending AI skater, not only the pressurer, but hitters only check when the carrier is near
  // their role spot (no hunting across the ice).
  aiContest(s, owner, actDt, lever, roleTarget) {
    if (!owner || owner.team === s.team || owner.role === "goalie") return;
    const isHogs = s.team === "hogs";
    const dOwner = hypot(owner.x - s.x, owner.y - s.y);
    const contact = s.radius + owner.radius;
    if (isHogs) {
      // HD-46: defense strategy scales ONLY designated hitters (hierarchy preserved); cap 0.36
      const p = Math.min(0.36, this.hogsHitChance(s) * this.defStrat("hogs").hitMul);
      const ezra = s.id === "ezra82";
      if (p > 0 && dOwner < contact + 14 + (ezra ? 8 : 0) && s.hitCooldown <= 0) {
        const leash = (ezra ? 130 : 90) * this.defStrat("hogs").leashMul;
        const nearRole = !roleTarget || hypot(owner.x - roleTarget.x, owner.y - roleTarget.y) <= leash ||
          hypot(s.x - roleTarget.x, s.y - roleTarget.y) < 40;
        if (nearRole && Math.random() < chancePerStep(p, actDt)) { this.performHitOrPoke(s); return; }
      }
      if (p <= 0 && dOwner < contact + 26 + ((s.traits.pokeTenacity || 1) - 1) * 12 &&
          s.pokeCooldown <= 0 && s.pokeTimer <= 0) {
        const pokeProb = HOGS_AI_POKE_CHANCE * (s.traits.pokeTenacity || 1) * this.defStrat("hogs").pokeMul;
        if (Math.random() < chancePerStep(pokeProb, actDt)) {
          const pdx = owner.x - s.x, pdy = owner.y - s.y;
          const pdl = hypot(pdx, pdy) || 1;
          s.dirX = pdx / pdl; s.dirY = pdy / pdl;
          this.performPoke(s);
        }
      }
    } else {
      if (dOwner < contact + 14 && s.hitCooldown <= 0 && this.canOpponentBodyCheck(s, owner)) {
        // HD-42: opponent checks are rare, tier-scaled, single-defender, and never chain hits.
        const hitProb = (this.diff.aiCheckChance ?? 0.02) * lever;
        if (Math.random() < chancePerStep(hitProb, actDt)) { this.performHitOrPoke(s); return; }
      }
      if ((this.diff.aiPokeChance || 0) > 0 && dOwner < contact + 26 && s.pokeCooldown <= 0 && s.pokeTimer <= 0) {
        if (Math.random() < chancePerStep(this.diff.aiPokeChance * lever, actDt)) {
          const pdx = owner.x - s.x, pdy = owner.y - s.y;
          const pdl = hypot(pdx, pdy) || 1;
          s.dirX = pdx / pdl; s.dirY = pdy / pdl;
          this.performPoke(s);
        }
      }
    }
  }

  updateAiSkater(s, dt) {
    if (s.stunTimer > 0) return;
    if (s.blueWindup) return; // HD-38: committed to the blue-line wind-up
    const isHogs = s.team === "hogs";
    const attackY = isHogs ? this.topGoalY : this.botGoalY;
    const defendY = isHogs ? this.botGoalY : this.topGoalY;
    const fwd = isHogs ? -1 : 1;
    const hasPuck = this.puck.ownerId === s.id;
    const owner = this.getPuckOwner();
    const teamHasPuck = owner && owner.team === s.team;

    let tx = this.puck.x;
    let ty = this.puck.y;
    let desire = 0.85;
    let anchor = false;
    let roleTarget = null;

    // HD-32: opponent decision cadence. Opponents re-decide actions every aiDecisionDelay seconds
    // (hesitant on House, crisp on AAA); each decision rolls the probability accumulated since the
    // previous one, so average action rates stay the same and stay frame-rate independent.
    let actDt = dt;
    let lever = 1;
    if (!isHogs) {
      lever = this.oppLeverScale(s);
      const delay = (this.diff.aiDecisionDelay || 0) * this.oppDelayScale(s);
      s.aiDecideAccum = (s.aiDecideAccum || 0) + dt;
      if (delay > 0 && s.aiDecideAccum < delay) {
        actDt = 0;
      } else {
        actDt = s.aiDecideAccum;
        s.aiDecideAccum = 0;
      }
    }

    if (hasPuck) {
      // Drive UP toward top net (Hogs) or DOWN toward bottom net (Opp)
      tx = this.centerX + s.lane * 55;
      ty = attackY + (isHogs ? 85 : -85);
      desire = 0.95;

      // #47 Benjamin loves firing from the blue line
      if (s.blueWindup) return; // HD-38: committed to the blue-line wind-up
      if (s.blueSparkActive && Math.random() < chancePerStep(0.14, dt)) {
        this.fireShot(s, 1.0, false);
        return;
      }

      const distToNet = hypot(this.centerX - s.x, attackY - s.y);

      // HD-44: #17 Lucas signature drive — straight to the net, one classic side-deke per carry
      // at 70-120 px from the net, then a shot right in the crease.
      if (isHogs && s.id === "lucas17") {
        if (this.aiLucasDrive(s, dt, distToNet, attackY, fwd)) return;
        tx = s.aiTx; ty = s.aiTy; desire = 1.0;
      } else {

      // HD-26 breakaway drivers: #82 Ezra & #18 Connor always look to break away.
      const hogsDriver = isHogs && (s.id === "ezra82" || s.id === "connor18");
      // HD-32: opponents get graduated breakaway reads (aiBreakawayDrive), rolled once per possession.
      // Opponent drivers only attack an OPEN lane (never the #82/#18 "always break" read).
      let oppDriver = false;
      if (!isHogs && (this.diff.aiBreakawayDrive || 0) > 0) {
        const key = this.possessionSeq || 0;
        if (s.aiDriveKey !== key) {
          s.aiDriveKey = key;
          s.aiDriveOn = Math.random() < this.diff.aiBreakawayDrive;
        }
        oppDriver = !!s.aiDriveOn;
      }
      const driver = hogsDriver || oppDriver;
      if (driver) {
        const alwaysBreak = hogsDriver;
        const laneOpen = this.isBreakawayLaneOpen(s, attackY, isHogs);
        if (laneOpen || alwaysBreak) {
          const side = this.openLaneSide(s, attackY, isHogs);
          tx = this.centerX + side * 46;
          ty = attackY + (isHogs ? 70 : -70);
          desire = 1.0;
        }
        if (distToNet < 250 && Math.random() < chancePerStep(laneOpen ? 0.10 : 0.06, actDt)) {
          this.fireShot(s, 0.7 + Math.random() * 0.3, false);
          return;
        }
        // Keep driving instead of giving the puck away while the lane is open
        if (!laneOpen && distToNet > 200 && Math.random() < chancePerStep(0.012, actDt)) {
          this.firePass(s, 0.7, true);
          return;
        }
      } else {
      const hogsOS = isHogs ? this.offStrat("hogs") : OFF_STRAT.balanced;
      const shootChance = isHogs ? 0.055 * hogsOS.shotMul : this.diff.aiShotFreq;
      if (distToNet < (isHogs ? hogsOS.shotRange : 310) && Math.random() < chancePerStep(shootChance, actDt)) {
        // HD-32: shot selection — sharper opponents hold low-quality looks (far out / wide angle)
        // and keep driving toward the slot instead of firing muffins.
        if (!isHogs && this.oppHoldsShot(s, distToNet, attackY)) {
          // keep skating toward the net
        } else {
          this.fireShot(s, 0.55 + Math.random() * 0.45, false);
          return;
        }
      }

      // HD-44: #47 Benjamin (AI) takes a normal heavy point shot from the offensive blue line when a
      // teammate is at the net front. Never the hidden blue fireball (strictly human-only).
      if (isHogs && s.id === "benjamin47" && this.zoneOfY("hogs", s.y) !== "DZ") {
        const blueY = this.blueTopY;
        if (Math.abs(s.y - blueY) < 46) {
          const netFront = this.teamSkaters("hogs").some((o) => o !== s && Math.abs(o.y - this.topGoalY) < 120 && Math.abs(o.x - this.centerX) < 110);
          if (netFront && Math.random() < chancePerStep(0.10 * hogsOS.bennyMul, actDt)) {
            this.fireShot(s, 0.85 + Math.random() * 0.15, false);
            return;
          }
        }
      }

      // Pass to open teammate (HD-44: Hogs AI use the passing triangle more in the O-zone)
      let passChance = (isHogs ? 0.018 : this.diff.aiPassChance * 0.035) * (isHogs ? 1 : lever);
      if (isHogs && this.zoneOfY("hogs", s.y) === "OZ" && this.aiHasOpenOutlet(s)) passChance = 0.035;
      if (isHogs) passChance *= hogsOS.passMul; // HD-46 offense strategy
      if (distToNet > 180 && Math.random() < chancePerStep(passChance, actDt)) {
        this.firePass(s, 0.65, true);
        return;
      }
      }
      }
    } else {
      const tt = this.tacticalTarget(s, owner);
      if (tt) {
        tx = tt.x; ty = tt.y; desire = tt.desire; anchor = tt.anchor;
        roleTarget = { x: tt.x, y: tt.y };
        const rp = this.applyRepulsion(s, tx, ty, anchor);
        tx = rp.x; ty = rp.y;
        // smooth role targets to avoid snapping
        if (s.aiSmX == null || hypot(s.aiSmX - tx, s.aiSmY - ty) > 260) { s.aiSmX = tx; s.aiSmY = ty; }
        else { const k = Math.min(1, dt * 8); s.aiSmX = lerp(s.aiSmX, tx, k); s.aiSmY = lerp(s.aiSmY, ty, k); }
        tx = s.aiSmX; ty = s.aiSmY;
      }
      if (!teamHasPuck) this.aiContest(s, owner, actDt, lever, roleTarget);
    }

    // Add gentle randomness for lower difficulty opponents (HD-44: capped so structure survives)
    if (!isHogs && this.diff.aiRandomness > 0) {
      const amp = Math.min(25, 85 * this.diff.aiRandomness);
      tx += Math.sin(this.elapsed * 2.1 + s.number) * amp;
      ty += Math.cos(this.elapsed * 1.9 + s.number) * amp;
    }

    const dx = tx - s.x;
    const dy = ty - s.y;
    const dist = hypot(dx, dy);
    if (dist > 6) {
      const nx = dx / dist;
      const ny = dy / dist;
      const effort = clamp(dist / 65, 0.25, desire);
      // HD-44: a D caught up-ice of an attacking carrier turns and races back at full stride
      const backcheckBoost = s.aiBackcheck && !hasPuck ? 1.16 : 1.0;
      const maxSpeed = 232 * SKATE_SPEED_SCALE * s.traits.skate * skatePace(s.traits.skate) * (s.useGoalieSprite ? 0.93 : 1.0) * (isHogs ? 1 : this.oppSpeedScale()) * backcheckBoost;
      const accel = 840 * SKATE_SPEED_SCALE * SKATE_BASE_BOOST * (s.traits.agility || 1.0) * (s.useGoalieSprite ? 0.86 : 1.0);
      s.vx += nx * accel * effort * dt;
      s.vy += ny * accel * effort * dt;
      const spd = hypot(s.vx, s.vy);
      if (spd > maxSpeed) {
        s.vx = (s.vx / spd) * maxSpeed;
        s.vy = (s.vy / spd) * maxSpeed;
      }
      s.dirX = lerp(s.dirX, nx, Math.min(1, dt * 10));
      s.dirY = lerp(s.dirY, ny, Math.min(1, dt * 10));
      const dl = hypot(s.dirX, s.dirY) || 1;
      s.dirX /= dl; s.dirY /= dl;
    }
  }

  aiHasOpenOutlet(s) {
    for (const t of this.skaters) {
      if (t.team !== s.team || t.id === s.id || t.role !== "skater") continue;
      if (this.passLaneOpen(s, t) >= 0.4) return true;
    }
    return false;
  }

  passLaneOpen(a, b) {
    let best = Infinity;
    for (const o of this.skaters) {
      if (o.team === a.team || o.role === "goalie") continue;
      const d = pointToSegDist(o.x, o.y, a.x, a.y, b.x, b.y);
      if (d < best) best = d;
    }
    if (best < 26) return 0;
    if (best < 48) return 0.4;
    return 1;
  }

  // HD-44 role-aware AI pass target score: alignment + open lane + role bonus - distance.
  aiPassScore(passer, t) {
    const dx = t.x - passer.x, dy = t.y - passer.y;
    const dist = hypot(dx, dy) || 1;
    const align = (dx / dist) * passer.dirX + (dy / dist) * passer.dirY;
    const laneOpen = this.passLaneOpen(passer, t);
    let score = 1.4 * align + 0.9 * laneOpen - 0.0015 * dist;
    // HD-46: a lane blocked by an opposing skater (within ~26 px) is heavily penalized so the AI
    // picks an open teammate instead of firing the puck into a defender's skates.
    if (laneOpen === 0) score -= 2.2;
    const team = passer.team;
    const tac = this.tactics ? this.tactics[team] : null;
    if (tac && tac.roles && this.zoneOfY(team, passer.y) === "OZ") {
      const role = tac.roles[t.id];
      const g = this.teamGeom(team);
      const strong = tac.strong;
      if (role === "F3") {
        const netClear = this.passLaneOpen(t, { x: this.centerX, y: g.attackY }) >= 0.4;
        if (netClear) score += 0.8;
      } else if (role === "D1" || role === "D2") {
        let pressured = false;
        for (const o of this.skaters) {
          if (o.team !== team && o.role === "skater" && hypot(o.x - passer.x, o.y - passer.y) < 70) pressured = true;
        }
        const low = (passer.y - g.attackY) * -g.fwd < 0.45 * g.blueDepth;
        if (pressured || low) score += 0.6;
        if (t.id === "benjamin47" && team === "hogs") score += 0.5; // Benjamin point option (+1.1 total)
      } else if (role === "F2") {
        const belowDots = (passer.y - g.attackY) * -g.fwd < 0.5 * g.blueDepth;
        if (belowDots && Math.abs(t.y - g.attackY) < 110) score += 0.5;
      }
      if (tac.heroId === t.id) score += 0.5;
      void strong;
    }
    // HD-46: strategic passing by Offense tier (Hogs AI only)
    if (team === "hogs" && tac) {
      const OS = this.offStrat("hogs");
      const g = this.teamGeom(team);
      const zone = this.zoneOfY(team, passer.y);
      const role = tac.roles ? tac.roles[t.id] : null;
      const lane = this.passLaneOpen(passer, t);
      if (zone === "OZ") {
        if (role === "D1" || role === "D2") score += OS.pointBias; // Conservative: wing-to-point / D-to-D
        if (OS === OFF_STRAT.conservative && lane < 1) score -= 0.6; // avoid passes through traffic
        if (OS.f3Bonus && role === "F3") {
          const tDepth = (t.y - g.attackY) * -g.fwd;
          if (tDepth < 0.6 * g.blueDepth) score += OS.f3Bonus; // low-slot one-timer feed
        }
        if (OS === OFF_STRAT.aggressive) {
          // cross-crease feed: receiver on the opposite side of the slot, close to the net
          const crossSide = (t.x - this.centerX) * (passer.x - this.centerX) < 0;
          if (crossSide && Math.abs(t.y - g.attackY) < 150 && lane >= 0.4) score += 0.35;
        }
      } else if (zone === "DZ" && lane >= 0.4) {
        // breakouts
        const upIce = (t.y - passer.y) * g.fwd; // >0 if receiver is up-ice of passer
        if (OS === OFF_STRAT.aggressive && upIce > 120) score += 0.55; // quick vertical stretch
        else if (OS === OFF_STRAT.conservative && upIce < 60 && lane >= 1) score += 0.2; // safe support
      } else if (zone === "NZ" && OS === OFF_STRAT.aggressive && (t.y - passer.y) * g.fwd > 80 && lane >= 0.4) {
        score += 0.3; // stretch the rush
      }
    }
    return score;
  }

  // HD-44: #17 Lucas Solander — drives straight to the net, one side-deke per carry at 70-120 px,
  // then shoots in the crease. Returns true if Lucas shot this frame. Sets s.aiTx / s.aiTy.
  aiLucasDrive(s, dt, distToNet, attackY, fwd) {
    const carryKey = s.lucasCarrySeq || 0;
    if (s.lucasCarryOwner !== true) {
      // new carry
      s.lucasCarryOwner = true;
      s.lucasDekeDone = false;
      s.lucasOutcome = null;
      s.lucasDekeT = 0;
      s.lucasSide = s.x < this.centerX ? 1 : -1;
    }
    void carryKey;
    const side = s.lucasSide || 1;
    s.aiTx = this.centerX + side * 22;
    s.aiTy = attackY - fwd * 70; // drive to the top of the crease, then shoot
    if (s.lucasOutcome === "partial") s.aiTx = this.centerX + side * 70; // pushed wide: bad-angle shot

    // one side-deke per carry, 70-120 px from the net
    if (!s.lucasDekeDone && distToNet >= 70 && distToNet <= 120) {
      if (this.performDeke(s)) {
        s.lucasDekeDone = true;
        s.lucasDekeT = 0;
        const shift = { House: 0.10, A: 0.05, AA: 0, AAA: -0.10 }[this.diff.id] ?? 0;
        const clean = 0.55 + shift;
        const stuffed = 0.20 - shift;
        const r = Math.random();
        if (r < clean) s.lucasOutcome = "clean";
        else if (r < clean + 0.25) s.lucasOutcome = "partial";
        else s.lucasOutcome = "stuffed";
        if (this.lucasStats) {
          this.lucasStats.dekes++;
          this.lucasStats[s.lucasOutcome]++;
          this.lucasStats.dists.push(Math.round(distToNet));
        }
        if (s.lucasOutcome === "stuffed") {
          // defender poke / goalie read: puck comes loose
          this.puck.ownerId = null;
          this.puck.pickupLock = 0.25;
          this.puck.vx = side * 160 + (Math.random() - 0.5) * 60;
          this.puck.vy = fwd * 120;
          s.lucasCarryOwner = false;
          return true;
        }
      }
    }
    if (s.lucasDekeDone) s.lucasDekeT += dt;
    // shoot right in the crease
    const afterDeke = s.lucasDekeDone && s.lucasDekeT > 0.25 + Math.random() * 0.2;
    // Shoot right in the crease: just after the side-deke (0.25-0.45 s), once inside ~100 px, or if he
    // reaches the crease edge. Never carry the puck onto the goal line / into the goalie.
    const inCreaseShot = s.lucasDekeDone && s.lucasDekeT >= 0.2 && distToNet < 120;
    if (distToNet < 80 || inCreaseShot || (s.lucasOutcome === "partial" && afterDeke) ||
        (!s.lucasDekeDone && distToNet < 84)) {
      if (this.lucasStats) { this.lucasStats.shots++; this.lucasStats.shotDists.push(Math.round(distToNet)); }
      this.fireShot(s, 0.7 + Math.random() * 0.2, false);
      // HD-44: the classic side-deke sometimes works and sometimes doesn't. Point-blank crease shots
      // otherwise beat the goalie almost every time, so on a failed finish Lucas's shot is steered
      // into the goalie's pads / just wide (clean deke: usually scores; partial: usually stopped).
      if (this.puck.ownerId === null && this.puck.lastShooterId === s.id) {
        const failP = s.lucasOutcome === "clean" ? 0.42 : s.lucasOutcome === "partial" ? 0.8 : 0.6;
        if (Math.random() < failP) {
          const g = this.skaters.find((q) => q.team !== "hogs" && q.role === "goalie");
          if (g) {
            const wide = Math.random() < 0.3;
            const aimX = wide ? g.x + (s.x >= g.x ? 1 : -1) * (this.netHalfW + 16) : g.x + (Math.random() - 0.5) * 10;
            const dx = aimX - this.puck.x, dy = g.y - this.puck.y;
            const dl = hypot(dx, dy) || 1;
            const spd = hypot(this.puck.vx, this.puck.vy);
            this.puck.vx = (dx / dl) * spd;
            this.puck.vy = (dy / dl) * spd;
            if (this.lucasStats) this.lucasStats.failedFinish = (this.lucasStats.failedFinish || 0) + 1;
          }
        }
      }
      s.lucasCarryOwner = false;
      return true;
    }
    // no early pull-up shots from distance
    return false;
  }

  // Non-hitting Hogs support: nudge a support spot away from the nearest opponent defender
  // (within ~70 px of the spot) so the skater gets open for a pass instead of standing covered.
  openSpaceOffset(s, tx, ty) {
    let best = null;
    let bestD = 95;
    for (const o of this.skaters) {
      if (o.team === s.team || o.role === "goalie") continue;
      const d = hypot(o.x - tx, o.y - ty);
      if (d < bestD) { bestD = d; best = o; }
    }
    if (!best) return { x: tx, y: ty };
    let ax = tx - best.x;
    let ay = ty - best.y;
    const al = hypot(ax, ay);
    if (al < 1) { ax = tx >= this.centerX ? 1 : -1; ay = 0; } else { ax /= al; ay /= al; }
    const push = 60 * (1 - bestD / 95) + 14;
    return {
      x: clamp(tx + ax * push, this.rinkLeft + 60, this.rinkRight - 60),
      y: clamp(ty + ay * push, this.rinkTop + 120, this.rinkBottom - 120),
    };
  }

  // HD-32: opponent shot selection. A low-quality look = far from the net or a wide angle.
  // Returns true when the opponent decides to hold the puck and keep driving instead of shooting.
  oppHoldsShot(s, distToNet, attackY) {
    const sel = this.diff.aiShotSelect || 0;
    if (sel <= 0) return false;
    const lateral = Math.abs(s.x - this.centerX);
    const goodLook = (distToNet < 210 && lateral < 120) || s.oneTimerWindow > 0;
    if (goodLook) return false;
    return Math.random() < sel;
  }

  // HD-26: true when no opposing skater stands between s and the attacking net in a wide lane.
  isBreakawayLaneOpen(s, attackY, isHogs) {
    for (const o of this.skaters) {
      if (o.team === s.team || o.role === "goalie" || o.slot === "G") continue;
      const ahead = isHogs ? (o.y < s.y + 6 && o.y > attackY - 20) : (o.y > s.y - 6 && o.y < attackY + 20);
      if (ahead && Math.abs(o.x - s.x) < 120) return false;
    }
    return true;
  }

  // HD-26: pick the side (-1 left / +1 right) of the net with fewer defenders ahead.
  openLaneSide(s, attackY, isHogs) {
    let left = 0, right = 0;
    for (const o of this.skaters) {
      if (o.team === s.team || o.role === "goalie" || o.slot === "G") continue;
      const ahead = isHogs ? o.y < s.y : o.y > s.y;
      if (!ahead) continue;
      if (o.x < this.centerX) left++; else right++;
    }
    if (left === right) return s.x < this.centerX ? -1 : 1;
    return left < right ? -1 : 1;
  }

  updateGoalie(g, dt) {
    const isHogs = g.team === "hogs";
    const homeY = isHogs ? this.botGoalY - 26 : this.topGoalY + 26;

    // If goalie caught the puck, hold briefly then pass it out to an open teammate
    if (this.puck.ownerId === g.id) {
      g.catchTimer -= dt;
      if (g.catchTimer <= 0) {
        this.firePass(g, 0.72);
      }
      return;
    }

    let react = isHogs ? 0.84 : this.diff.goalieReact * this.oppGoalieReactScale();
    // Unpadded skater in net: weaker lateral goalie positioning (slower to slide across).
    if (isHogs && !g.useGoalieSprite) react *= 0.68;
    if (g.biteTimer > 0) g.biteTimer = Math.max(0, g.biteTimer - dt);
    const biteShift = g.biteTimer > 0 ? g.biteOffsetX * Math.min(1, g.biteTimer / 0.12) : 0;
    let targetX = clamp(this.puck.x + biteShift, this.centerX - this.netHalfW + 8, this.centerX + this.netHalfW - 8);

    // User's analog stick partially nudges Hogs goalie left-right when defending!
    if (isHogs && Math.abs(this.input.moveX) > 0.15) {
      targetX = clamp(targetX + this.input.moveX * 26, this.centerX - this.netHalfW + 6, this.centerX + this.netHalfW - 6);
    }

    const puckClose = Math.abs(this.puck.y - homeY) < 260;
    const targetY = homeY + (puckClose ? (isHogs ? -10 : 10) : 0);

    g.vx = (targetX - g.x) * 7.2 * react;
    g.vy = (targetY - g.y) * 6.5 * react;

    // NHL 2002 GBA-style lateral tracking floor: when a live shot/pass is loose,
    // the goalie keeps shuffling at a minimum lateral speed instead of easing to a
    // crawl as the gap closes (stops cheap cross-crease / wrap goals). Scaled by
    // reaction rating so House (0.025 baseScale) stays weak, and eased vs one-timers.
    const pk = this.puck;
    const livePuck = !pk.ownerId && hypot(pk.vx, pk.vy) > 300;
    const dxTrack = targetX - g.x;
    if (livePuck && Math.abs(dxTrack) > 1.5) {
      const floor = 170 * clamp(react / 0.84, 0.3, 1.1) * (pk.isOneTimer ? 0.8 : 1.0);
      if (Math.abs(g.vx) < floor) {
        const dir = Math.sign(dxTrack);
        // never overshoot the target within this step
        const cap = Math.abs(dxTrack) / Math.max(dt, 1e-3);
        g.vx = dir * Math.min(floor, Math.max(Math.abs(g.vx), Math.min(floor, cap)));
      }
    }
    g.dirX = 0;
    g.dirY = isHogs ? -1 : 1;
  }

  integrateSkater(s, dt) {
    // Ice glide friction
    let drag = Math.pow(0.24, dt);
    if (s.blueWindup && this.isBluePlanted(s)) {
      // HD-38b: plant the skates hard during the blue-line wind-up (like setting up a real clapper)
      drag = Math.min(drag, Math.pow(HD38_BLUE_PLANT_KEEP, dt));
    }
    s.vx *= drag;
    s.vy *= drag;
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    const spd = hypot(s.vx, s.vy);
    if (spd > 20) s.stridePhase += dt * (spd * 0.055);

    this.constrainToRink(s, s.radius, 0.35);
    this.keepOutsideNets(s, s.radius);
  }

  resolveSkaterCollisions() {
    for (let i = 0; i < this.skaters.length; i++) {
      const a = this.skaters[i];
      for (let j = i + 1; j < this.skaters.length; j++) {
        const b = this.skaters[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = hypot(dx, dy);
        const minD = a.radius + b.radius;
        if (dist > 0.001 && dist < minD) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minD - dist) * 0.5;
          const totalM = a.mass + b.mass;
          a.x -= nx * overlap * (b.mass / totalM) * 2;
          a.y -= ny * overlap * (b.mass / totalM) * 2;
          b.x += nx * overlap * (a.mass / totalM) * 2;
          b.y += ny * overlap * (a.mass / totalM) * 2;
        }
      }
    }
  }

  // HD-42: an opponent may body-check only if it is the single closest opponent skater to the
  // carrier, its own + the team-wide check cooldowns are clear, and the carrier is not inside the
  // post-hit grace window (no chain hits / stunlocks while getting back up).
  canOpponentBodyCheck(s, owner) {
    if ((this.oppCheckTeamCd || 0) > 0 || s.hitCooldown > 0) return false;
    if (owner.hitImmuneTimer > 0) return false;
    let bestD = Infinity, bestId = null;
    for (const o of this.skaters) {
      if (o.team !== "opp" || o.role !== "skater") continue;
      const d = hypot(o.x - owner.x, o.y - owner.y);
      if (d < bestD) { bestD = d; bestId = o.id; }
    }
    return bestId === s.id;
  }

  performHitOrPoke(attacker) {
    attacker.hitCooldown = 0.45;
    const oppChecker = attacker.team === "opp";
    if (oppChecker) {
      // HD-42: longer per-skater + team-wide opponent check cooldowns
      attacker.hitCooldown = Math.max(0.45, this.diff.aiCheckCooldown ?? 0.45);
      this.oppCheckTeamCd = Math.max(this.oppCheckTeamCd || 0, this.diff.aiCheckTeamCooldown ?? 0);
    }
    attacker.vx += attacker.dirX * 135;
    attacker.vy += attacker.dirY * 135;

    let landed = false;
    for (const target of this.skaters) {
      if (target.team === attacker.team || target.role === "goalie") continue;
      const dx = target.x - attacker.x;
      const dy = target.y - attacker.y;
      const dist = hypot(dx, dy);
      if (dist < attacker.radius + target.radius + 24) {
        // HD-42: inside the post-hit grace window an opponent check glances off (no knockdown,
        // no stun, no strip) so nobody gets chain-hit while recovering.
        if (oppChecker && target.team === "hogs" && target.hitImmuneTimer > 0) continue;
        landed = true;
        const nx = dx / (dist || 1);
        const ny = dy / (dist || 1);
        // HD-23: Mid-deke evasion window — incoming checks have 50% miss chance and halve knockback/stun
        if (target.dekeTimer > 0) {
          if (Math.random() < 0.50) {
            continue;
          }
        }
        const dekeMitigate = target.dekeTimer > 0 ? 0.5 : 1.0;
        if (target.dekeTimer > 0) {
          target.dekeTimer = 0;
          target.dekeOffset = 0;
          target.dekeCooldown = Math.max(target.dekeCooldown, 0.55);
        }
        const power = (attacker.mass / target.mass) * (attacker.traits.grit || 1.0) * dekeMitigate;
        const balanceResist = target.traits.balance || 1.0; // #9 Zane: above-average skating balance
        target.vx += nx * 210 * power / balanceResist;
        target.vy += ny * 210 * power / balanceResist;
        target.stunTimer = Math.max(target.stunTimer, 0.28 * dekeMitigate / balanceResist);
        target.animAction = "recoil";
        target.animDuration = 0.36;
        target.animTimer = 0.36;

        if (attacker.team === "hogs") this.hits.hogs++;
        else {
          this.hits.opp++;
          if (target.team === "hogs") target.hitImmuneTimer = HOGS_HIT_GRACE_SECONDS;
        }

        // Direct angle check (frontal hit dislodges faster)
        const dot = nx * attacker.dirX + ny * attacker.dirY;
        const directAngle = dot > 0.82;
        const bigHit = power > 1.2 || attacker.traits.bigHitQueen;
        this.noteSheetHit(attacker); // HD-45
        sound.hit(bigHit);
        const hx = (attacker.x + target.x) * 0.5;
        const hy = (attacker.y + target.y) * 0.5;
        this.spawnSparks(hx, hy, "#f8fafc", bigHit ? 10 : 5);
        // HD-22: pixel shockwave + 3 px camera nudge + 90 ms white rink-edge frame; 60 ms hit-pause on big checks
        this.addShockwave(hx, hy, "check", bigHit);
        this.addShake(3, 0.13, true);
        this.addEdgeFlash("#ffffff", 0.09);
        if (bigHit) this.fx.hitPause = Math.max(this.fx.hitPause, 0.06);
        this.emitFx("check", { big: !!bigHit });

        // #74 Karen special hit crowd lines!
        if (attacker.traits.bigHitQueen) {
          this.spawnCrowdBubble(getCrowdLineForPlayer(attacker, "karenHit"), "top");
        }

        // Puck strip logic:
        // #38 Amelia & #14 Lionel strip in 1 hit; #42 Carter takes 3 hits; default 2 (or 1 on direct angle)
        if (this.puck.ownerId === target.id) {
          const needed = target.traits.hitsToStrip || 2;
          const step = attacker.traits.stripInOne ? needed : directAngle ? 2 : 1;
          target.hitStagger += step;
          target.hitStaggerDecay = 0;
          if (target.hitStagger >= needed) {
            target.hitStagger = 0;
            this.puck.ownerId = null;
            this.puck.pickupLock = 0.22;
            // Clear defensive-zone body-check strips toward the boards instead of blasting into own net
            let sx = nx, sy = ny;
            const ownGoalY = attacker.team === "hogs" ? this.botGoalY : this.topGoalY;
            const towardOwnNet = attacker.team === "hogs" ? sy > 0.25 : sy < -0.25;
            if (towardOwnNet && Math.abs(target.y - ownGoalY) < 260) {
              sx = (target.x >= this.centerX ? 1 : -1) * 0.85;
              sy = attacker.team === "hogs" ? -0.52 : 0.52;
            }
            this.puck.vx = sx * 300 + (Math.random() - 0.5) * 60;
            this.puck.vy = sy * 300 + (Math.random() - 0.5) * 60;
          }
        }
        break;
      }
    }
    attacker.animAction = landed ? "check" : "poke";
    attacker.animDuration = 0.34;
    attacker.animTimer = 0.34;
    if (!landed) sound.skate();
  }

  stepDekeAndPokeTimers(s, dt) {
    // Update violet afterimages
    if (s.dekeAfterimages && s.dekeAfterimages.length) {
      for (let i = s.dekeAfterimages.length - 1; i >= 0; i--) {
        s.dekeAfterimages[i].ttl -= dt;
        if (s.dekeAfterimages[i].ttl <= 0) s.dekeAfterimages.splice(i, 1);
      }
    }
    if (s.dekeBurstTimer > 0) s.dekeBurstTimer = Math.max(0, s.dekeBurstTimer - dt);
    if (s.dekeTimer > 0) {
      s.dekeTimer = Math.max(0, s.dekeTimer - dt);
      const hasPuck = this.puck && this.puck.ownerId === s.id;
      if (!hasPuck) {
        s.dekeTimer = 0;
        s.dekeOffset = 0;
        s.dekeCooldown = Math.max(s.dekeCooldown, 0.55);
      } else {
        const prog = 1 - s.dekeTimer / s.dekeDuration;
        // Smooth lateral shift peaking at 24 px (within 22-26 px spec)
        s.dekeOffset = Math.sin(Math.min(1, prog) * Math.PI) * 24 * s.dekeSide;
        s.dekeSampleAcc += dt;
        if (s.dekeSampleAcc >= 0.055 && s.dekeAfterimages.length < 3) {
          s.dekeSampleAcc = 0;
          s.dekeAfterimages.push({ x: s.x, y: s.y, dirX: s.dirX, dirY: s.dirY, ttl: 0.22, maxTtl: 0.22 });
        }
        if (s.dekeTimer === 0) {
          s.dekeOffset = 0;
        }
      }
    }
    if (s.dekeCooldown > 0) {
      s.dekeCooldown = Math.max(0, s.dekeCooldown - dt);
    }
    if (s.dirtyDangleWindow > 0) {
      s.dirtyDangleWindow = Math.max(0, s.dirtyDangleWindow - dt);
    }

    if (s.pokeSparkTimer > 0) s.pokeSparkTimer = Math.max(0, s.pokeSparkTimer - dt);
    if (s.pokeTimer > 0) {
      s.pokeTimer = Math.max(0, s.pokeTimer - dt);
      if (s.pokeActiveTimer > 0) {
        s.pokeActiveTimer = Math.max(0, s.pokeActiveTimer - dt);
        if (!s.pokeHit) this.checkPokeContact(s);
      }
    }
    if (s.pokeCooldown > 0) s.pokeCooldown = Math.max(0, s.pokeCooldown - dt);
  }

  performDeke(s) {
    if (s.dekeTimer > 0 || s.dekeCooldown > 0) {
      this.emitFx("dekeCooldown");
      return false;
    }
    const dl = hypot(s.dirX, s.dirY) || 1;
    const fx = s.dirX / dl;
    const fy = s.dirY / dl;
    const px = -fy;
    const py = fx;

    let side = 0;
    const mx = this.input.moveX;
    const my = this.input.moveY;
    if (hypot(mx, my) > 0.15) {
      const dot = mx * px + my * py;
      if (Math.abs(dot) > 0.12) side = dot >= 0 ? 1 : -1;
    }
    if (side === 0) {
      // Shift toward more open ice relative to rink center
      side = (s.x > this.centerX ? -1 : 1) * (px >= 0 ? 1 : -1);
      if (side === 0) side = 1;
    }

    s.dekeDuration = 0.24;
    s.dekeTimer = 0.24;
    s.dekeCooldown = 0.79; // HD-24: starts immediately on tap (0.24s active + 0.55s recovery)
    s.dekeBurstTimer = 0.18;
    s.dekeSide = side;
    s.dekePerpX = px;
    s.dekePerpY = py;
    s.dekeOffset = 10 * side;
    s.dekeSampleAcc = 0;
    s.dekeAfterimages = [{ x: s.x, y: s.y, dirX: s.dirX, dirY: s.dirY, ttl: 0.22, maxTtl: 0.22 }];

    // Quick 14% speed burst + lateral slip impulse (clean burst)
    s.vx += (fx * 36 + px * side * 95);
    s.vy += (fy * 36 + py * side * 95);

    // Breakaway goalie bite: nearby opposing goalie leans 12 px toward the fake for 0.30 s
    const oppGoalie = this.skaters.find((g) => g.team !== s.team && g.role === "goalie");
    if (oppGoalie && hypot(oppGoalie.x - s.x, oppGoalie.y - s.y) < 165) {
      const fakeXDir = px * side;
      oppGoalie.biteOffsetX = (fakeXDir === 0 ? side : Math.sign(fakeXDir)) * 12;
      oppGoalie.biteTimer = 0.30;
      s.dirtyDangleWindow = 1.0; // HD-24: scoring within 1.0s of goalie bite triggers DIRTY DANGLE!
    }

    sound.deke();
    this.emitFx("deke");
    return true;
  }

  performPoke(attacker) {
    if (attacker.pokeTimer > 0 || attacker.pokeCooldown > 0) {
      this.emitFx("pokeCooldown");
      return false;
    }
    const dl = hypot(attacker.dirX, attacker.dirY) || 1;
    attacker.pokeDirX = attacker.dirX / dl;
    attacker.pokeDirY = attacker.dirY / dl;
    attacker.pokeDuration = 0.25;
    attacker.pokeTimer = 0.25;
    attacker.pokeActiveTimer = 0.12;
    attacker.pokeCooldown = 0.40;
    attacker.pokeHit = false;
    attacker.animAction = "poke";
    attacker.animDuration = 0.25;
    attacker.animTimer = 0.25;
    // Small forward lunge (+60 px/s vs +135 for body check)
    attacker.vx += attacker.pokeDirX * 60;
    attacker.vy += attacker.pokeDirY * 60;

    const hit = this.checkPokeContact(attacker);
    if (!hit) {
      sound.poke(false);
      this.emitFx("poke");
    }
    return true;
  }

  checkPokeContact(attacker) {
    const p = this.puck;
    if (!p) return false;
    // 46-50 px stick reach from skater center; #9 Zane's poke tenacity extends it slightly.
    const reach = 48 + ((attacker.traits.pokeTenacity || 1) - 1) * 8;
    const tipX = attacker.x + attacker.pokeDirX * reach;
    const tipY = attacker.y + attacker.pokeDirY * reach;
    const d = pointToSegDist(p.x, p.y, attacker.x, attacker.y, tipX, tipY);
    if (d > p.r + 13) return false;

    const owner = this.getPuckOwner();
    if (owner) {
      if (owner.team === attacker.team || owner.role === "goalie") return false;
      // Mid-deke evasion window halves poke success
      if (owner.dekeTimer > 0 && Math.random() < 0.50) return false;
      if (owner.dekeTimer > 0) {
        owner.dekeTimer = 0;
        owner.dekeOffset = 0;
        owner.dekeCooldown = Math.max(owner.dekeCooldown, 0.55);
      }
      p.ownerId = null;
      if (attacker.team === "hogs") owner.pokeRecoverLock = 0.6;
      if (attacker.team === "hogs") owner.stunTimer = Math.max(owner.stunTimer, 0.28 / (owner.traits.balance || 1.0)); // stick-lift: poked carrier is briefly tied up and needs a beat to re-gather the loose puck
      p.pickupLock = 0.22;
    } else {
      p.pickupLock = 0.12;
    }

    const pokeSpd = 290 + (Math.random() - 0.5) * 40; // 270-310 px/s (spec: 260-320)
    const spread = (Math.random() - 0.5) * 0.22;
    const ang = Math.atan2(attacker.pokeDirY, attacker.pokeDirX) + spread;
    p.vx = Math.cos(ang) * pokeSpd;
    p.vy = Math.sin(ang) * pokeSpd;
    p.lastTeam = attacker.team;
    // Same safety as body-check strips: a Hogs poke in front of its own net that would send the
    // loose puck back toward the Hogs goal is angled off toward the boards instead.
    if (attacker.team === "hogs") {
      const pspd = hypot(p.vx, p.vy) || 1;
      if (p.vy / pspd > 0.25 && Math.abs(p.y - this.botGoalY) < 260) {
        const sx = (p.x >= this.centerX ? 1 : -1) * 0.85;
        const sy = -0.52;
        const sl = hypot(sx, sy);
        p.vx = (sx / sl) * pspd;
        p.vy = (sy / sl) * pspd;
      }
    }
    p.hadouken = false;
    p.isOneTimer = false;

    attacker.pokeHit = true;
    attacker.pokeSparkTimer = 0.12;
    attacker.pokeSparkX = p.x;
    attacker.pokeSparkY = p.y;
    // HD-24: crisp ice-spray puff on poke contact steals
    this.spawnSparks(p.x, p.y, "#e0f2fe", 6);
    this.spawnSparks(p.x, p.y, "#ffffff", 4);
    sound.poke(true);
    this.emitFx("pokeHit");
    return true;
  }

  firePass(passer, charge, structured = false) {
    // Pick best teammate in front / toward aim direction
    const teammates = this.skaters.filter((t) => t.team === passer.team && t.id !== passer.id && t.role === "skater");
    let best = null;
    let bestScore = -999;
    for (const t of teammates) {
      const dx = t.x - passer.x;
      const dy = t.y - passer.y;
      const dist = hypot(dx, dy) || 1;
      const align = (dx / dist) * passer.dirX + (dy / dist) * passer.dirY;
      // HD-44: AI passes score by alignment + open lane + role (point / weak-side one-timer / net-front)
      const score = structured ? this.aiPassScore(passer, t) : align * 2.2 - dist * 0.0018;
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    }
    let ax = passer.dirX;
    let ay = passer.dirY;
    if (best) {
      const dx = best.x + best.vx * 0.22 - passer.x;
      const dy = best.y + best.vy * 0.22 - passer.y;
      const d = hypot(dx, dy) || 1;
      ax = dx / d;
      ay = dy / d;
      best.oneTimerWindow = 0.85; // Enables crisp one-timer if user hits Shoot!
    }
    if (passer.dekeTimer > 0) {
      passer.dekeTimer = 0;
      passer.dekeOffset = 0;
      passer.dekeCooldown = Math.max(passer.dekeCooldown, 0.55);
    }
    // HD-23 fresh-ice pass curve: tap ~560 px/s -> full charge ~660 px/s
    const speed = (490 + charge * 90) * PUCK_SPEED_SCALE;
    this.puck.ownerId = null;
    this.puck.pickupLock = 0.14;
    this.puck.lastTeam = passer.team;
    this.puck.lastShooterId = passer.id;
    this.puck.shotSeq = (this.puck.shotSeq || 0) + 1; // new puck flight → fresh block roll
    this.puck.isOneTimer = false;
    this.puck.hadouken = false;
    this.puck.vx = ax * speed;
    this.puck.vy = ay * speed;
    sound.pass();
  }

  fireShot(shooter, charge, isOneTimer = false) {
    const isHogs = shooter.team === "hogs";
    const targetNetY = isHogs ? this.topGoalY : this.botGoalY;

    // Directional aim blended toward vertical net mouth
    const toNetX = this.centerX - shooter.x;
    const toNetY = targetNetY - shooter.y;
    const toNetDist = hypot(toNetX, toNetY) || 1;
    let ax = toNetX / toNetDist;
    let ay = toNetY / toNetDist;

    // Let user steer left/right corner with analog stick!
    if (isHogs && this.controlledId === shooter.id && !shooter._blueAimNet && hypot(this.input.moveX, this.input.moveY) > 0.15) {
      ax = clamp(ax + this.input.moveX * 0.36, -0.75, 0.75);
      const len = hypot(ax, ay) || 1;
      ax /= len; ay /= len;
    }

    // Accuracy spread (higher aim = tighter spread; House AI is much more random)
    const acc = clamp(shooter.traits.aim || 0.42, 0.08, 0.85);
    const maxSpread = (1.0 - acc) * 0.34;
    // HD-21: House opponents shoot much wilder so they rarely beat the Hogs goalie
    const houseWild = (!isHogs && this.diff.id === "House") ? 5.0 : 1.0;
    const angle = Math.atan2(ay, ax) + (Math.random() - 0.5) * maxSpread * houseWild;

    if (shooter.dekeTimer > 0) {
      shooter.dekeTimer = 0;
      shooter.dekeOffset = 0;
      shooter.dekeCooldown = Math.max(shooter.dekeCooldown, 0.55);
    }
    // HD-38c: only a shot started by a HUMAN actively controlling #47 from the offensive blue line
    // plays the sparkly-aura wind-up beat and launches as the blue fireball. AI / idle auto-play
    // shots from #47 are completely normal shots.
    if (!shooter._blueRelease && shooter.blueSparkActive && this.isOnBlueLine(shooter) && this.puck.ownerId === shooter.id && this.isHumanBlue47(shooter)) {
      if (!shooter.blueWindup) {
        shooter.blueWindup = { t: 0, charge: Math.max(charge, 0.6), released: true, byPlayer: false };
        shooter.blueChargeGlow = 0.35;
        shooter.charge = Math.max(shooter.charge, 0.3);
        sound.blueCharge();
      }
      return;
    }
    if (shooter.blueWindup && !shooter._blueRelease) return;
    // HD-38b: the wind-up locked blue-line eligibility at its start, so the release is a fireball
    // even if #47 glided slightly out of the 28px band during the beat.
    const isHadouken = !!(shooter._blueRelease && shooter.traits.blueLineHadouken && this.isHumanBlue47(shooter) &&
      this.mode !== "skills_shootout" && this.phase !== "shootout");
    // HD-23 fresh-ice shot curve: tap wrist ~700 px/s -> full slap ~990 px/s
    const baseSpd = (615 + charge * 255) * PUCK_SPEED_SCALE;
    // One-timers ~3.45x (full charge ~3.55x); goalies instead get reduced reach vs one-timers
    const houseSoft = (!isHogs && this.diff.id === "House") ? 0.52 : 1.0;
    const speed = baseSpd * (shooter.traits.shotPower || 1.0) * (isOneTimer ? 1.04 : 1.0) * (isHadouken ? 1.28 : 1.0) * houseSoft;

    this.puck.ownerId = null;
    this.puck.pickupLock = 0.16;
    this.puck.lastTeam = shooter.team;
    this.puck.lastShooterId = shooter.id;
    this.puck.shotSeq = (this.puck.shotSeq || 0) + 1; // new shot → skaters get a fresh block roll
    this.puck.isOneTimer = !!isOneTimer;
    this.puck.hadouken = isHadouken;
    this.puck.isDirtyDangle = !!(isHogs && shooter.dirtyDangleWindow > 0);
    this.puck.vx = Math.cos(angle) * speed;
    this.puck.vy = Math.sin(angle) * speed;

    if (this.shots) {
      if (isHogs) this.shots.hogs++;
      else this.shots.opp++;
    }
    if (this.phase !== "shootout") this.noteSheetShot(shooter); // HD-45

    shooter.animAction = "slapshot";
    shooter.animDuration = 0.42;
    shooter.animTimer = 0.42;

    if (isHadouken) {
      sound.hadouken();
      this.spawnSparks(shooter.x + Math.cos(angle) * 20, shooter.y + Math.sin(angle) * 20, "#38bdf8", 16);
    } else {
      sound.shot(charge);
    }
  }

  // =========================================================================
  // PUCK PHYSICS + FRONT-ONLY GOAL DETECTION
  // =========================================================================
  updatePuck(dt) {
    const p = this.puck;
    p.prevX = p.x;
    p.prevY = p.y;
    if (p.pickupLock > 0) p.pickupLock = Math.max(0, p.pickupLock - dt);

    const owner = this.getPuckOwner();
    if (owner) {
      const stickDist = owner.radius + 7;
      const latX = owner.dekeTimer > 0 ? owner.dekePerpX * owner.dekeOffset : 0;
      const latY = owner.dekeTimer > 0 ? owner.dekePerpY * owner.dekeOffset : 0;
      p.x = owner.x + owner.dirX * stickDist + latX;
      p.y = owner.y + owner.dirY * stickDist + latY;
      p.vx = owner.vx;
      p.vy = owner.vy;
      p.hadouken = false;
      p.isDirtyDangle = false;
      if (p.trail.length) p.trail = [];
      return;
    }

    // HD-23 fresh-ice glide: puck keeps 90% of its speed per second (hadouken 94%), settles below 12 px/s
    const friction = Math.pow(p.hadouken ? 0.94 : 0.90, dt);
    p.vx *= friction;
    p.vy *= friction;
    if (hypot(p.vx, p.vy) < 12) { p.vx = 0; p.vy = 0; }

    const frameStartX = p.x;
    const frameStartY = p.y;
    const spd = hypot(p.vx, p.vy);
    // HD-23: remove 4-substep cap so 990-1466 px/s shots stay <= 8 px/substep and never skip posts or goalies
    const steps = Math.min(24, Math.max(1, Math.ceil((spd * dt) / 8)));
    const subDt = dt / steps;
    let hitBoards = false;

    for (let stepIdx = 0; stepIdx < steps; stepIdx++) {
      p.prevX = p.x;
      p.prevY = p.y;
      p.x += p.vx * subDt;
      p.y += p.vy * subDt;

      // 0. Swept goalie save check inside substep for fast shots so pucks can't tunnel past goalies into net
      if (p.pickupLock <= 0 && spd > 900) {
        if (this.checkGoalieSaves(spd, true)) return;
      }

      // 1. Check FRONT-ONLY goals & net post/mesh bounces each substep!
      if (this.checkFrontGoalAndNetBounce()) return;

      // 2. Board collisions
      // Boards: ~0.45 normal rebound, ~0.95 tangential rim-around glide
      if (this.constrainToRink(p, p.r, 0.45, 0.95)) {
        hitBoards = true;
        p.isOneTimer = false;
        p.hadouken = false;
      }
    }
    if (hitBoards && spd > 150) sound.board();

    if (spd < 240) p.hadouken = false;
    if (spd > 70 || p.hadouken) {
      p.trail.push({ x: p.x, y: p.y, hadouken: p.hadouken, ttl: 0.3 });
      if (p.trail.length > 26) p.trail.shift();
    }
    for (let i = p.trail.length - 1; i >= 0; i--) {
      p.trail[i].ttl -= dt;
      if (p.trail[i].ttl <= 0) p.trail.splice(i, 1);
    }

    // 3. Goalie saves / catches & skater pickups / pass interceptions / shot blocks
    if (p.pickupLock <= 0) {
      if (this.checkGoalieSaves(spd, false)) return;
      for (const s of this.skaters) {
        if (this.phase === "shootout" && !s.activeInShootout) continue;
        if (s.stunTimer > 0 || s.role === "goalie") continue;
        if (s.pokeRecoverLock > 0) continue;

        const d = (!hitBoards && spd > 800)
          ? pointToSegDist(s.x, s.y, frameStartX, frameStartY, p.x, p.y)
          : hypot(p.x - s.x, p.y - s.y);

        // HD-32: symmetric shot blocks — skaters on either team have a 25% chance to block
        // a shot fired by the other team (was Hogs-only).
        // Frame-rate parity: each skater gets ONE 25% block roll per shot. The roll is locked to
        // the shot's shotSeq, so a puck that lingers in range for more frames (120 Hz) never earns extra rolls.
        if (p.lastTeam && s.team !== p.lastTeam && spd > 360 && d < s.radius + p.r + 12 &&
            s.blockRollSeq !== p.shotSeq) {
          s.blockRollSeq = p.shotSeq;
          if (Math.random() < 0.25) {
            sound.save();
            p.vx *= -0.35;
            p.vy *= 0.45;
            p.lastTeam = s.team;
            p.pickupLock = 0.14;
            this.spawnSparks(p.x, p.y, "#e2e8f0", 5);
            return;
          }
        }

        // Interception / pickup radius (#83 Jack intercepts passes quicker than anyone!)
        const interceptBoost = p.lastTeam !== s.team && spd > 180 ? (s.traits.intercept || 1.0) : 1.0;
        const reach = (s.radius + p.r + 8) * Math.min(1.55, interceptBoost);
        if (d < reach) {
          // If it's a fast shot from opponent, don't effortlessly magnet-catch unless Jack intercepts
          if (spd > 520 && p.lastTeam !== s.team && interceptBoost < 1.5) continue;
          p.ownerId = s.id;
          p.lastTeam = s.team;
          p.hadouken = false;
          p.trail = [];
          if (s.team === "hogs" && this.phase === "play") {
            this.controlledId = s.id;
          }
          return;
        }
      }
    }
  }

  checkGoalieSaves(spd, useSegment = false) {
    const p = this.puck;
    for (const s of this.skaters) {
      if (s.role !== "goalie") continue;
      if (this.phase === "shootout" && !s.activeInShootout) continue;
      if (s.stunTimer > 0) continue;

      const d = useSegment
        ? pointToSegDist(s.x, s.y, p.prevX, p.prevY, p.x, p.y)
        : hypot(p.x - s.x, p.y - s.y);
      const unpadded = s.team === "hogs" && !s.useGoalieSprite;
      const goaliePad = unpadded ? (p.isOneTimer ? 0 : 1) : (p.isOneTimer ? 2 : 7);
      if (d < s.radius + p.r + goaliePad) {
        // HD-38b: blue fireball power vs the opponent goalie (one roll per shot)
        if (s.team !== "hogs" && p.hadouken && p.lastTeam === "hogs" && this.phase !== "shootout") {
          if (p.fireballRollSeq !== p.shotSeq) {
            p.fireballRollSeq = p.shotSeq;
            const stop = HD38_FIREBALL_STOP[this.diff.id] ?? 0.58;
            p.fireballBlowsThrough = Math.random() >= stop;
          }
          if (p.fireballBlowsThrough) {
            // beats the goalie: keep flying (goal check runs right after in the same substep path)
            p.pickupLock = Math.max(p.pickupLock, 0.12);
            continue;
          }
        }
        if (unpadded) {
          const stopped = Math.random() < (p.isOneTimer ? 0.30 : 0.48);
          const dxSave0 = p.x - s.x;
          s.goalieAnim = dxSave0 < -10 ? "glove" : Math.abs(dxSave0) > 10 ? "padkick" : "butterfly";
          s.goalieAnimTimer = 0.62;
          if (!stopped) {
            const pspd = hypot(p.vx, p.vy) || 1;
            const clear = s.radius + p.r + 3;
            p.x += (p.vx / pspd) * clear;
            p.y += (p.vy / pspd) * clear;
            p.vx *= 0.9;
            p.vy *= 0.9;
            p.pickupLock = 0.08;
            continue;
          }
        }
        const dxSave = p.x - s.x;
        s.goalieAnim = dxSave < -10 ? "glove" : Math.abs(dxSave) > 10 ? "padkick" : "butterfly";
        s.goalieAnimTimer = 0.62;
        if (s.team === "hogs" && Math.random() < 0.38) {
          this.spawnCrowdBubble(getCrowdLineForPlayer(s, "goalieSave"), "left");
        }
        sound.save();
        this.emitFx("save", { speed: Math.round(spd) });
        p.hadouken = false;
        p.isOneTimer = false;
        if (this.phase === "shootout") {
          p.vx = (Math.random() - 0.5) * 140;
          p.vy = (s.team === "hogs" ? -1 : 1) * 160;
          this.finishShootoutAttempt(false, "SAVE!");
          return true;
        }
        // ~40% of 5v5 saves kick out a crisp pad rebound (300-520 px/s fresh-ice speed)
        if (Math.random() < (unpadded ? 0.75 : 0.40)) {
          const side = dxSave === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(dxSave);
          const outSign = s.team === "hogs" ? -1 : 1;
          const reb = clamp(Math.max(spd * 0.50, 300), 300, 520);
          const wide = unpadded
            ? 0.55 + Math.random() * 0.42
            : Math.abs(dxSave) > 10 ? 0.86 : 0.66;
          p.vx = side * reb * wide;
          p.vy = outSign * reb * Math.sqrt(Math.max(0.05, 1 - wide * wide));
          p.x = s.x + side * (s.radius + p.r + 3);
          p.y = s.y + outSign * (s.radius + p.r + 3);
          p.ownerId = null;
          p.lastTeam = s.team;
          p.pickupLock = 0.22;
          p.trail = [];
          this.spawnSparks(p.x, p.y, "#e2e8f0", 4);
          return true;
        }
        p.ownerId = s.id;
        s.catchTimer = 0.55;
        p.vx = 0; p.vy = 0;
        return true;
      }
    }
    return false;
  }

  checkFrontGoalAndNetBounce() {
    const p = this.puck;
    const leftX = this.centerX - this.netHalfW;
    const rightX = this.centerX + this.netHalfW;

    // --- TOP NET (Hogs attack UP, mouth faces DOWN at y = topGoalY) ---
    if (p.prevY >= this.topGoalY && p.y < this.topGoalY) {
      const denom = p.y - p.prevY;
      const t = denom !== 0 ? (this.topGoalY - p.prevY) / denom : 1;
      const crossX = p.prevX + (p.x - p.prevX) * t;
      if (crossX > leftX + p.r && crossX < rightX - p.r) {
        this.onGoalScored("hogs");
        return true;
      }
    }
    // Bounce off back (top), left, right, and posts of top net
    if (this.bounceOffNetBox(p, leftX, rightX, this.topGoalY - this.netDepth, this.topGoalY, "bottom")) {
      return false;
    }

    // --- BOTTOM NET (Opp attacks DOWN, mouth faces UP at y = botGoalY) ---
    if (p.prevY <= this.botGoalY && p.y > this.botGoalY) {
      const denom = p.y - p.prevY;
      const t = denom !== 0 ? (this.botGoalY - p.prevY) / denom : 1;
      const crossX = p.prevX + (p.x - p.prevX) * t;
      if (crossX > leftX + p.r && crossX < rightX - p.r) {
        this.onGoalScored("opp");
        return true;
      }
    }
    // Bounce off back (bottom), left, right, and posts of bottom net
    if (this.bounceOffNetBox(p, leftX, rightX, this.botGoalY, this.botGoalY + this.netDepth, "top")) {
      return false;
    }
    return false;
  }

  bounceOffNetBox(p, minX, maxX, minY, maxY, openSide) {
    // Check vertical goal posts first (left post & right post on the open goal line)
    const postY = openSide === "bottom" ? maxY : minY;
    for (const px of [minX, maxX]) {
      const dx = p.x - px;
      const dy = p.y - postY;
      const dist = hypot(dx, dy);
      const minD = p.r + 4.5;
      if (dist < minD && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        p.x = px + nx * minD;
        p.y = postY + ny * minD;
        const dot = p.vx * nx + p.vy * ny;
        if (dot < 0) {
          p.vx -= 1.85 * dot * nx;
          p.vy -= 1.85 * dot * ny;
        }
        sound.post();
        // HD-22: amber spark burst + amber edge frame (180 ms); 60 ms hit-pause on big clangs
        const clangSpd = hypot(p.vx, p.vy);
        this.addShockwave(px, postY, "post", clangSpd > 520);
        this.addEdgeFlash("#FBBF24", 0.18);
        this.addShake(2, 0.1, true);
        if (clangSpd > 520) this.fx.hitPause = Math.max(this.fx.hitPause, 0.06);
        this.emitFx("post");
        p.isOneTimer = false;
        p.hadouken = false;
        return true;
      }
    }

    // Open front mouth check: NEVER bounce pucks approaching the open mouth between the two goal posts!
    if (p.x > minX + p.r && p.x < maxX - p.r) {
      if (openSide === "bottom" && p.prevY >= maxY && p.y <= maxY + p.r) {
        return false;
      }
      if (openSide === "top" && p.prevY <= minY && p.y >= minY - p.r) {
        return false;
      }
    }

    // Solid exterior walls ONLY (back wall + left/right side mesh — openSide is NEVER a solid wall!)
    if (p.x + p.r > minX && p.x - p.r < maxX && p.y + p.r > minY && p.y - p.r < maxY) {
      const dLeft = Math.abs(p.x - minX);
      const dRight = Math.abs(maxX - p.x);
      const dTop = openSide === "top" ? Infinity : Math.abs(p.y - minY);
      const dBot = openSide === "bottom" ? Infinity : Math.abs(maxY - p.y);
      const m = Math.min(dLeft, dRight, dTop, dBot);
      if (m === dTop) { p.y = minY - p.r; p.vy = -Math.abs(p.vy) * 0.65; }
      else if (m === dBot) { p.y = maxY + p.r; p.vy = Math.abs(p.vy) * 0.65; }
      else if (m === dLeft) { p.x = minX - p.r; p.vx = -Math.abs(p.vx) * 0.65; }
      else { p.x = maxX + p.r; p.vx = Math.abs(p.vx) * 0.65; }
      sound.board();
      p.isOneTimer = false;
      p.hadouken = false;
      return true;
    }
    return false;
  }

  onGoalScored(scoringTeam) {
    sound.goal();
    this.spawnSparks(this.puck.x, this.puck.y, scoringTeam === "hogs" ? "#ef4444" : "#38bdf8", 22);
    // HD-22: goal-light screen-edge pulse (3 pulses / 900 ms) + net pixel burst + camera shake
    this.fx.goal = { team: scoringTeam, x: this.puck.x, y: this.puck.y, t0: this.fx.clock };
    this.goalLightPulse = 0.22; // HD-24: Direction B arena lights pulse
    this.addShake(scoringTeam === "hogs" ? 4 : 3, scoringTeam === "hogs" ? 0.25 : 0.2, false);
    this.emitFx("goal", { team: scoringTeam });

    if (this.phase === "shootout") {
      const soLabel = (this.puck.isDirtyDangle && scoringTeam === "hogs") ? "DIRTY DANGLE!" : "GOAL!";
      this.puck.isDirtyDangle = false;
      this.finishShootoutAttempt(true, soLabel);
      return;
    }

    if (scoringTeam === "hogs") this.score.hogs++;
    else this.score.opp++;

    const scorer = this.skaters.find((s) => s.id === this.puck.lastShooterId);
    // On-fire streak tracking (consecutive goals by same skater)
    if (scorer) {
      if (this.lastScorerId === scorer.id) {
        scorer.streakGoals++;
        if (scorer.streakGoals >= 2) scorer.onFire = true;
      } else {
        for (const sk of this.skaters) { sk.streakGoals = 0; sk.onFire = false; }
        scorer.streakGoals = 1;
        this.lastScorerId = scorer.id;
      }
      this.goalLog.push({ team: scoringTeam, number: scorer.number, name: scorer.name, period: this.period });
    }
    this.noteSheetGoal(scoringTeam, scorer || null); // HD-45 (adds time + assist to the goalLog entry)

    // HD-40: per-player goal count this match (goalLog only records 5v5 / OT goals, never shootout goals)
    let scorerGoals = 0;
    if (scorer) {
      scorerGoals = this.goalLog.filter((gl) => gl.team === scoringTeam && gl.number === scorer.number && gl.name === scorer.name).length;
    }
    const hogsHatTrick = !!scorer && scoringTeam === "hogs" && scorerGoals === 3;
    this.resetHatTrick();

    // IMPORTANT: "ONE-TIMER!" banner ONLY appears AFTER the goal is actually scored!
    let title = scoringTeam === "hogs" ? "HOGS GOAL!" : `${this.rink.opponent.shortName} GOAL!`;
    if (this.puck.isOneTimer) {
      title = "ONE-TIMER!";
    } else if (this.puck.hadouken) {
      title = "BLUE LINE BLAST!";
    } else if (this.puck.isDirtyDangle && scoringTeam === "hogs") {
      title = "DIRTY DANGLE!";
    }
    if (scorer) {
      scorer.animAction = "celly";
      scorer.animDuration = 2.1;
      scorer.animTimer = 2.1;
    }
    for (const sk of this.skaters) {
      if (sk.team === scoringTeam && sk.role === "skater" && sk !== scorer) {
        sk.animAction = "celly";
        sk.animDuration = 1.9;
        sk.animTimer = 1.9;
      }
    }
    if (scoringTeam === "hogs" && scorer) {
      this.spawnCrowdBubble(getCrowdLineForPlayer(scorer), "top");
    }

    let sub = scorer ? `#${scorer.number} ${scorer.name}${scorer.onFire ? " 🔥 ON FIRE!" : ""}` : "";
    let bannerDur = 2.1;
    if (scorer && scorerGoals === 3) {
      title = "HAT TRICK!";
      sub = `#${scorer.number} ${scorer.name} — 3 GOALS!`;
      if (hogsHatTrick) bannerDur = 2.8;
    } else if (scorer && scoringTeam === "hogs" && scorerGoals >= 4) {
      title = `${scorerGoals} GOALS!`;
      sub = `#${scorer.number} ${scorer.name}`;
    }
    this.showBanner(title, sub, bannerDur);

    this.puck.vx *= 0.12;
    this.puck.vy *= 0.12;
    this.puck.isOneTimer = false;
    this.puck.hadouken = false;
    this.puck.trail = [];
    this.phase = "goal";
    this.phaseTimer = 2.1;
    if (hogsHatTrick) {
      // HD-40: extended 4.8 s hat-trick celebration (OT sudden-death winner still ends in finishMatch)
      this.phaseTimer = HAT_TRICK_DURATION;
      this.startHatTrick(scorer);
      scorer.animDuration = 3.0;
      scorer.animTimer = 3.0;
      for (const sk of this.skaters) {
        if (sk.team === "hogs" && sk.role === "skater" && sk !== scorer) {
          sk.animDuration = 2.8;
          sk.animTimer = 2.8;
        }
      }
    }
  }

  // =========================================================================
  // SHOOTOUT STEP (OVERHEAD ONLY — BOTH MATCH & SKILLS)
  // =========================================================================
  stepShootout(dt) {
    const so = this.shootout;
    if (so.resultTimer > 0) {
      so.resultTimer -= dt;
      if (so.resultTimer <= 0) {
        this.advanceShootoutTurn();
      }
      return;
    }

    so.attemptTimer -= dt;
    if (so.attemptTimer <= 0) {
      this.finishShootoutAttempt(false, "TIME UP!");
      return;
    }

    for (const s of this.skaters) {
      if (!s.activeInShootout) continue;
      this.stepDekeAndPokeTimers(s, dt);
      s.blueSparkActive = !!(s.traits.blueLineHadouken && this.isOnBlueLine(s));
      if (s.blueWindup) this.stepBlueWindup(s, dt);

      if (s.role === "goalie") {
        this.updateGoalie(s, dt);
      } else if (so.turn === "hogs" && s.team === "hogs") {
        this.updateControlledSkater(s, dt);
        if (!this.puck.ownerId && !so.shotTaken) so.shotTaken = true;
      } else if (so.turn === "opp" && s.team === "opp") {
        // AI shootout skater drives DOWN toward Hogs bottom net and shoots
        const dx = (this.centerX + Math.sin(this.elapsed * 3.1) * 42) - s.x;
        const dy = (this.botGoalY - 85) - s.y;
        const dist = hypot(dx, dy) || 1;
        const spd = 215 * s.traits.skate * skatePace(s.traits.skate);
        s.vx = lerp(s.vx, (dx / dist) * spd, Math.min(1, dt * 6));
        s.vy = lerp(s.vy, (dy / dist) * spd, Math.min(1, dt * 6));
        s.dirX = dx / dist;
        s.dirY = dy / dist;
        if (this.puck.ownerId === s.id && s.y > this.botGoalY - 210 && Math.random() < chancePerStep(0.045 + this.diff.level * 0.015, dt)) {
          this.fireShot(s, 0.72 + Math.random() * 0.25, false);
          so.shotTaken = true;
        }
      }
      this.integrateSkater(s, dt);
    }
    this.input.dekePressed = false;
    this.input.pokePressed = false;
    this.input.hitPressed = false;

    this.updatePuck(dt);

    // If shot was taken and puck slowed/missed past goal line without scoring -> miss/save
    if (so.shotTaken && !this.puck.ownerId && so.resultTimer <= 0) {
      const spd = hypot(this.puck.vx, this.puck.vy);
      const pastEnd = so.turn === "hogs" ? this.puck.y < this.topGoalY - 18 : this.puck.y > this.botGoalY + 18;
      if (spd < 55 || pastEnd) {
        this.finishShootoutAttempt(false, pastEnd ? "WIDE!" : "STOPPED!");
      }
    }

    const netY = so.turn === "hogs" ? this.topGoalY : this.botGoalY;
    const soCamX = lerp(this.puck.x, this.centerX, 0.30);
    const soCamY = lerp(this.puck.y, netY, 0.26);
    this.updateCamera(soCamX, soCamY, dt, false);
  }

  finishShootoutAttempt(scored, label) {
    const so = this.shootout;
    if (so.resultTimer > 0) return;
    if (so.turn === "hogs") {
      so.hogsAttempts++;
      if (scored) so.hogsGoals++;
      so.hogsLog.push(scored);
    } else {
      so.oppAttempts++;
      if (scored) so.oppGoals++;
      so.oppLog.push(scored);
    }
    so.resultBanner = label;
    so.resultTimer = 1.45;
    this.showBanner(label, `SHOOTOUT: HOGS ${so.hogsGoals} - ${so.oppGoals} ${this.rink.opponent.shortName}`, 1.45);
  }

  advanceShootoutTurn() {
    const so = this.shootout;
    // Check early clinch within regulation rounds
    const hogsRem = Math.max(0, so.maxRounds - so.hogsAttempts);
    const oppRem = Math.max(0, so.maxRounds - so.oppAttempts);
    const regulationOver = so.hogsAttempts >= so.maxRounds && so.oppAttempts >= so.maxRounds;
    const evenAttempts = so.hogsAttempts === so.oppAttempts;

    const clinchedEarly =
      so.hogsGoals > so.oppGoals + oppRem ||
      so.oppGoals > so.hogsGoals + hogsRem;

    if (clinchedEarly || (regulationOver && evenAttempts && so.hogsGoals !== so.oppGoals)) {
      const hogsWon = so.hogsGoals > so.oppGoals;
      if (!so.isSkills) {
        if (hogsWon) this.score.hogs++;
        else this.score.opp++;
        this.sheetSO = hogsWon ? "hogs" : "opp"; // HD-45
        this.finishMatch();
      } else {
        this.finished = true;
        this.onFinish({
          mode: "skills_shootout",
          hogsWon,
          hogsGoals: so.hogsGoals,
          oppGoals: so.oppGoals,
          rounds: so.round,
        });
      }
      return;
    }

    if (so.turn === "hogs") {
      so.turn = "opp";
    } else {
      so.turn = "hogs";
      so.round++;
    }
    this.setupShootoutAttempt();
  }

  // =========================================================================
  // HD-45: OFFICIAL SCORESHEET STATS (per-period scoring, scoring log with assists,
  // per-player box score, goalie shots/saves, three stars). Earned in-game stats only.
  // =========================================================================
  initSheetStats() {
    this.periodScores = { hogs: [0, 0, 0, 0], opp: [0, 0, 0, 0] }; // P1 P2 P3 OT
    this.sheetSO = null; // "hogs" | "opp" when a match shootout decided the game
    this.sheetPlayers = {}; // key -> entry
    this.sheetTouches = []; // recent puck touches { id, team, goalie, t }
    this.sheetLastTouchId = null;
    this.sheetPlayClock = 0; // seconds of live play (face-offs / celebrations excluded)
    this.registerSheetDressed();
  }

  sheetKey(s) {
    return s.team === "hogs" ? `h:${s.id}` : `o:${s.number}:${s.name}`;
  }

  sheetEntry(s) {
    if (!this.sheetPlayers) this.initSheetStats();
    const key = this.sheetKey(s);
    let e = this.sheetPlayers[key];
    if (!e) {
      e = this.sheetPlayers[key] = {
        key, team: s.team, id: s.team === "hogs" ? s.id : null,
        number: s.number, name: s.name, shortName: s.shortName || s.name,
        goals: 0, assists: 0, sog: 0, hits: 0,
        isGoalie: false, goalieShots: 0, goalieGA: 0, dressed: s.team === "hogs",
      };
    }
    return e;
  }

  // Every Hogs kid on the ice (starters + anyone swapped in at an intermission) is "dressed".
  registerSheetDressed() {
    if (!this.sheetPlayers || !Array.isArray(this.skaters)) return;
    for (const s of this.skaters) {
      if (s.team !== "hogs") continue;
      const e = this.sheetEntry(s);
      e.dressed = true;
      if (s.role === "goalie") e.isGoalie = true;
    }
  }

  sheetGoalieOf(team) {
    return this.skaters.find((s) => s.team === team && s.role === "goalie") || null;
  }

  noteSheetHit(attacker) {
    if (!attacker || this.phase === "shootout" || !this.sheetPlayers) return;
    this.sheetEntry(attacker).hits++;
  }

  noteSheetShot(shooter) {
    if (!shooter || !this.sheetPlayers) return;
    this.sheetEntry(shooter).sog++;
    const g = this.sheetGoalieOf(shooter.team === "hogs" ? "opp" : "hogs");
    if (g) {
      const ge = this.sheetEntry(g);
      ge.isGoalie = true;
      ge.goalieShots++;
    }
  }

  noteSheetGoal(scoringTeam, scorer) {
    if (!this.sheetPlayers) this.initSheetStats();
    const idx = Math.max(0, Math.min(3, (this.period || 1) - 1));
    this.periodScores[scoringTeam][idx]++;

    // Clock time elapsed in the period, like a real scoresheet (e.g. "1:12")
    const len = this.period === 4 ? this.otLength : this.periodLength;
    const el = Math.max(0, Math.min(len, len - (this.clock || 0)));
    const timeStr = `${Math.floor(el / 60)}:${String(Math.floor(el % 60)).padStart(2, "0")}`;

    // Assist: last teammate (not the scorer) to touch the puck before the goal, within ~6 s of
    // live play, with no opponent possession in between.
    let assist = null;
    if (scorer) {
      const log = this.sheetTouches;
      for (let i = log.length - 1; i >= 0; i--) {
        const t = log[i];
        if (this.sheetPlayClock - t.t > 6) break;
        if (t.team !== scoringTeam) {
          if (t.goalie) continue; // a save / rebound off the defending goalie doesn't erase the play
          break; // opponent gained the puck
        }
        if (t.id === scorer.id) continue;
        assist = t;
        break;
      }
    }
    const entry = this.goalLog[this.goalLog.length - 1];
    const rec = {
      timeStr,
      assistNumber: assist ? assist.number : null,
      assistName: assist ? assist.name : null,
      assistId: assist ? assist.id : null,
    };
    if (scorer && entry && entry.team === scoringTeam && entry.number === scorer.number && entry.timeStr === undefined) {
      Object.assign(entry, rec, { scorerId: scoringTeam === "hogs" ? scorer.id : null });
    } else {
      // Goal with no recorded shooter (e.g. loose puck / deflection): still log it on the sheet
      this.goalLog.push({ team: scoringTeam, number: scorer ? scorer.number : "", name: scorer ? scorer.name : "Unassisted", period: this.period, ...rec, uncredited: !scorer });
    }
    if (scorer) this.sheetEntry(scorer).goals++;
    if (assist) {
      const a = this.skaters.find((k) => k.id === assist.id);
      if (a) this.sheetEntry(a).assists++;
      else {
        const key = assist.team === "hogs" ? `h:${assist.id}` : `o:${assist.number}:${assist.name}`;
        if (this.sheetPlayers[key]) this.sheetPlayers[key].assists++;
      }
    }
    const dg = this.sheetGoalieOf(scoringTeam === "hogs" ? "opp" : "hogs");
    if (dg) { const de = this.sheetEntry(dg); de.isGoalie = true; de.goalieGA++; }
    this.sheetTouches = [];
    this.sheetLastTouchId = null;
  }

  // Called once per frame: record who has the puck (or who last played it).
  trackSheetTouches() {
    if (!this.sheetPlayers || !this.puck || this.mode === "skills_shootout") return;
    if (this.phase !== "play") return;
    this.sheetPlayClock = this.elapsed;
    const p = this.puck;
    let who = null;
    if (p.ownerId) who = this.skaters.find((s) => s.id === p.ownerId) || null;
    if (!who) {
      // loose puck: closest skater/goalie touching it counts as the touch
      let best = null, bd = Infinity;
      for (const s of this.skaters) {
        const d = Math.hypot(p.x - s.x, p.y - s.y);
        if (d < s.radius + p.r + 6 && d < bd) { bd = d; best = s; }
      }
      who = best;
    }
    if (!who || who.id === this.sheetLastTouchId) return;
    this.sheetLastTouchId = who.id;
    this.sheetTouches.push({ id: who.id, team: who.team, goalie: who.role === "goalie", number: who.number, name: who.name, t: this.sheetPlayClock });
    if (this.sheetTouches.length > 24) this.sheetTouches.shift();
  }

  serializeSheetStats() {
    if (!this.sheetPlayers) return null;
    return {
      periodScores: { hogs: [...this.periodScores.hogs], opp: [...this.periodScores.opp] },
      sheetSO: this.sheetSO,
      players: Object.values(this.sheetPlayers).map((e) => ({ ...e })),
      touches: this.sheetTouches.map((t) => ({ ...t })),
      playClock: this.sheetPlayClock,
    };
  }

  restoreSheetStats(sh) {
    this.initSheetStats();
    if (sh && typeof sh === "object") {
      for (const tm of ["hogs", "opp"]) {
        if (sh.periodScores && Array.isArray(sh.periodScores[tm])) {
          this.periodScores[tm] = [0, 1, 2, 3].map((i) => Number(sh.periodScores[tm][i]) || 0);
        }
      }
      this.sheetSO = sh.sheetSO === "hogs" || sh.sheetSO === "opp" ? sh.sheetSO : null;
      if (Array.isArray(sh.players)) {
        for (const e of sh.players) if (e && e.key) this.sheetPlayers[e.key] = { ...e };
      }
      if (Array.isArray(sh.touches)) this.sheetTouches = sh.touches.map((t) => ({ ...t }));
      this.sheetPlayClock = Number(sh.playClock) || 0;
    } else if (Array.isArray(this.goalLog)) {
      // Older mid-game saves: rebuild per-period goals from the goal log
      for (const g of this.goalLog) {
        const idx = Math.max(0, Math.min(3, (g.period || 1) - 1));
        if (this.periodScores[g.team]) this.periodScores[g.team][idx]++;
      }
    }
    this.registerSheetDressed();
  }

  getResult() {
    if (!this.sheetPlayers) this.initSheetStats();
    this.registerSheetDressed();
    const ps = { hogs: this.periodScores.hogs.slice(0, 3), opp: this.periodScores.opp.slice(0, 3) };
    if (this.wentOT || this.period >= 4) { ps.hogs.push(this.periodScores.hogs[3]); ps.opp.push(this.periodScores.opp[3]); }
    if (this.wentSO || this.sheetSO) {
      if (ps.hogs.length === 3) { ps.hogs.push(this.periodScores.hogs[3]); ps.opp.push(this.periodScores.opp[3]); }
      ps.hogs.push(this.sheetSO === "hogs" ? 1 : 0);
      ps.opp.push(this.sheetSO === "opp" ? 1 : 0);
    }
    const all = Object.values(this.sheetPlayers);
    const playerStats = all
      .filter((e) => e.team === "hogs" && (e.dressed || e.goals || e.assists || e.sog || e.hits))
      .map((e) => ({
        id: e.id, number: e.number, name: e.name,
        goals: e.goals, assists: e.assists, points: e.goals + e.assists,
        sog: e.sog, hits: e.hits,
        isGoalie: !!e.isGoalie,
        goalieShots: e.goalieShots || 0,
        goalieSaves: Math.max(0, (e.goalieShots || 0) - (e.goalieGA || 0)),
      }))
      .sort((a, b) => b.points - a.points || b.goals - a.goals || a.number - b.number);
    const og = all.find((e) => e.team === "opp" && e.isGoalie);
    const oppGoalieRoster = this.skaters.find((s) => s.team === "opp" && s.role === "goalie");
    const oppShots = this.shots ? this.shots.hogs : 0;
    const oppGoalieStats = {
      name: og ? og.name : (oppGoalieRoster ? oppGoalieRoster.name : "Goalie"),
      number: og ? og.number : (oppGoalieRoster ? oppGoalieRoster.number : null),
      shots: oppShots,
      saves: Math.max(0, oppShots - this.score.hogs + (this.sheetSO === "hogs" ? 1 : 0)),
    };
    // keep opponent goalie saves consistent with tracked goals against when available
    if (og && og.goalieShots) {
      oppGoalieStats.shots = Math.max(og.goalieShots, oppGoalieStats.saves);
    }
    const hogsWon = this.score.hogs > this.score.opp;
    const cands = all
      .filter((e) => e.team === "opp" || e.dressed || e.goals || e.assists)
      .map((e) => {
        let v = e.goals * 3 + e.assists * 2 + e.sog * 0.35 + e.hits * 0.25;
        if (e.isGoalie) {
          const saves = Math.max(0, (e.goalieShots || 0) - (e.goalieGA || 0));
          v += saves * 0.3;
          if ((e.goalieGA || 0) === 0 && (e.goalieShots || 0) > 0) v += 3;
          const won = e.team === "hogs" ? hogsWon : !hogsWon;
          if (won) v += 1.5;
        }
        return { e, v };
      })
      .sort((a, b) => b.v - a.v || b.e.goals - a.e.goals || b.e.assists - a.e.assists);
    const threeStars = cands.slice(0, 3).map(({ e }, i) => ({
      star: i + 1, team: e.team, number: e.number, name: e.name,
      goals: e.goals, assists: e.assists, isGoalie: !!e.isGoalie,
      saves: e.isGoalie ? Math.max(0, (e.goalieShots || 0) - (e.goalieGA || 0)) : 0,
    }));
    const goalLog = (this.goalLog || []).map((g) => ({
      team: g.team, period: g.period, timeStr: g.timeStr ?? "",
      number: g.number, name: g.name,
      assistNumber: g.assistNumber ?? null, assistName: g.assistName ?? null,
    }));
    return {
      periodScores: ps,
      goalLog,
      playerStats,
      oppGoalieStats,
      threeStars,
      hogsJerseyId: this.hogsJerseyId || null,
      rinkName: this.rink?.name || "",
      oppName: this.rink?.opponent?.name || this.rink?.opponent?.shortName || "Opponent",
    };
  }

  finishMatch() {
    this.resetHatTrick(); // HD-40
    this.phase = "over";
    this.finished = true;
    this.onFinish({
      mode: this.mode,
      rinkId: this.rink.id,
      hogsScore: this.score.hogs,
      oppScore: this.score.opp,
      shots: this.shots,
      hits: this.hits,
      wentOT: this.wentOT,
      wentSO: this.wentSO,
      goalLog: this.goalLog,
      ...this.getResult(), // HD-45: periodScores, playerStats, oppGoalieStats, threeStars, ...
    });
  }

  // =========================================================================
  // SKILLS: CONES STEP
  // =========================================================================
  stepCones(dt) {
    const s = this.skaters[0];
    if (hypot(this.input.moveX, this.input.moveY) > 0.1) {
      this.conesStarted = true;
    }
    if (this.conesStarted) {
      this.conesTimeMs += dt * 1000;
    }
    this.updateControlledSkater(s, dt);
    this.integrateSkater(s, dt);
    this.puck.ownerId = s.id;
    this.puck.x = s.x + s.dirX * (s.radius + 7);
    this.puck.y = s.y + s.dirY * (s.radius + 7);

    const nextCone = this.cones[this.conesNextIdx];
    if (nextCone && hypot(s.x - nextCone.x, s.y - nextCone.y) < s.radius + nextCone.r + 8) {
      nextCone.cleared = true;
      this.conesNextIdx++;
      sound.cone();
      this.spawnSparks(nextCone.x, nextCone.y, "#f97316", 10);
      if (this.conesNextIdx >= this.cones.length) {
        sound.goal();
        this.finished = true;
        this.onFinish({
          mode: "skills_cones",
          courseNum: this.conesCourseNum,
          timeMs: Math.round(this.conesTimeMs),
          skaterName: s.name,
          skaterNumber: s.number,
        });
      }
    }

    this.updateCamera(s.x, s.y, dt);
  }

  // =========================================================================
  // SKILLS: ZAMBONI STEP
  // =========================================================================
  stepZamboni(dt) {
    const z = this.zamboni;
    z.timeMs += dt * 1000;

    // Steering wheel OR keyboard Left/Right drives turn rate smoothly
    const steer = Math.abs(this.input.wheelAngle) > 0.02 ? this.input.wheelAngle : this.input.moveX;
    const turnRate = 2.65;
    z.angle += steer * turnRate * dt;

    z.x += Math.cos(z.angle) * z.speed * dt;
    z.y += Math.sin(z.angle) * z.speed * dt;

    // Once Zamboni drives fully onto the ice, close the tunnel doors!
    const onIceNow = this.zamNorthDoors ? z.y > this.rinkTop + 26 : z.y < this.rinkBottom - 26;
    if (!z.enteredIce && onIceNow) {
      z.enteredIce = true;
      sound.board();
    }
    if (z.enteredIce) {
      z.doorOpen = Math.max(0, z.doorOpen - dt * 2.2);
      // Keep Zamboni inside rink boards once doors close (pad 18 allows hugging boards & corners cleanly!)
      const body = { x: z.x, y: z.y, vx: Math.cos(z.angle) * z.speed, vy: Math.sin(z.angle) * z.speed };
      if (this.constrainToRink(body, 18, 0.2)) {
        z.x = body.x;
        z.y = body.y;
      }
    } else {
      z.x = clamp(z.x, this.centerX - 40, this.centerX + 40);
      if (this.zamNorthDoors) z.y = clamp(z.y, this.rinkTop - 54, this.rinkBottom - 26);
      else z.y = clamp(z.y, this.rinkTop + 26, this.rinkBottom + 54);
    }

    // HD-20: resurface along the rear conditioner blade's exact swept path.
    // Coverage uses a fine grid; the visuals use a smooth frost mask fed by these swept segments.
    const bladeX = z.x - Math.cos(z.angle) * (z.length * 0.5 + 15);
    const bladeY = z.y - Math.sin(z.angle) * (z.length * 0.5 + 15);
    const halfW = this.zamCondW * 0.5;
    const prev = this.zamPrevBlade || { x: bladeX, y: bladeY };
    const segLen = hypot(bladeX - prev.x, bladeY - prev.y);
    // Ignore teleports (shouldn't happen) so a jump never erases a stripe across the rink.
    const from = segLen > 80 ? { x: bladeX, y: bladeY } : prev;
    this.zamPrevBlade = { x: bladeX, y: bladeY };

    const stroke = { x0: from.x, y0: from.y, x1: bladeX, y1: bladeY, w: this.zamCondW, seq: ++this.zamStrokeSeq };
    this.zamStrokes.push(stroke);
    if (this.zamStrokes.length > 4000) this.zamStrokes.splice(0, this.zamStrokes.length - 4000);

    const cellW = this.iceW / this.zamCols;
    const cellH = this.iceH / this.zamRows;
    const minX = Math.min(from.x, bladeX) - halfW - cellW;
    const maxX = Math.max(from.x, bladeX) + halfW + cellW;
    const minY = Math.min(from.y, bladeY) - halfW - cellH;
    const maxY = Math.max(from.y, bladeY) + halfW + cellH;
    const cMin = Math.max(0, Math.floor((minX - this.rinkLeft) / cellW));
    const cMax = Math.min(this.zamCols - 1, Math.floor((maxX - this.rinkLeft) / cellW));
    const rMin = Math.max(0, Math.floor((minY - this.rinkTop) / cellH));
    const rMax = Math.min(this.zamRows - 1, Math.floor((maxY - this.rinkTop) / cellH));
    const sx = bladeX - from.x;
    const sy = bladeY - from.y;
    const segL2 = sx * sx + sy * sy;

    let clearedThisTick = 0;
    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        const idx = r * this.zamCols + c;
        if (this.zamGrid[idx] !== 1) continue;
        const cx = this.rinkLeft + (c + 0.5) * cellW;
        const cy = this.rinkTop + (r + 0.5) * cellH;
        const t = segL2 > 0 ? clamp(((cx - from.x) * sx + (cy - from.y) * sy) / segL2, 0, 1) : 0;
        const d = hypot(cx - (from.x + sx * t), cy - (from.y + sy * t));
        if (d <= halfW) {
          this.zamGrid[idx] = 2;
          this.zamClearedCells++;
          clearedThisTick++;
        }
      }
    }

    // Crisp shaved-snow spray & fresh-water mist from the rear conditioner towel
    if (clearedThisTick > 0 && Math.random() < 0.65) {
      this.spawnSparks(bladeX + (Math.random() - 0.5) * this.zamCondW * 0.8, bladeY, Math.random() < 0.5 ? "#ffffff" : "#bae6fd", 2);
    }

    z.pctCleared = this.zamValidCells > 0 ? Math.min(100, (this.zamClearedCells / this.zamValidCells) * 100) : 0;
    if (z.pctCleared >= 98.5) {
      for (let i = 0; i < this.zamGrid.length; i++) {
        if (this.zamGrid[i] === 1) this.zamGrid[i] = 2;
      }
      this.zamClearedCells = this.zamValidCells;
      z.pctCleared = 100;
      this.zamFinishedClear = true;
      sound.goal();
      this.finished = true;
      const secs = z.timeMs / 1000;
      // HD-21: grade thresholds for 116 px/s + 76 px blade (Sportsplex lower bound ~64.8s)
      const grade = secs <= 82 ? "S" : secs <= 112 ? "A" : "B";
      this.onFinish({
        mode: "skills_zamboni",
        timeMs: Math.round(z.timeMs),
        jerseyNumber: z.jerseyNumber,
        grade,
      });
    }

    this.updateCamera(z.x, z.y, dt);
  }

  // =========================================================================
  // MID-GAME SAVE & RESUME SERIALIZATION
  // =========================================================================
  // =========================================================================
  // HD-39: BETWEEN-PERIOD INTERMISSION + LINEUP SWITCHING
  // =========================================================================
  static cloneLineup(l) {
    if (!l || !Array.isArray(l.offense) || !Array.isArray(l.defense)) return null;
    const out = { offense: [...l.offense], defense: [...l.defense], goalie: l.goalie };
    if (l.strategy && typeof l.strategy === "object") out.strategy = normalizeStrategy(l.strategy); // HD-46
    return out;
  }

  static isValidLineup(l) {
    if (!l || !Array.isArray(l.offense) || l.offense.length !== 3) return false;
    if (!Array.isArray(l.defense) || l.defense.length !== 2 || typeof l.goalie !== "string") return false;
    const ids = [...l.offense, ...l.defense, l.goalie];
    return ids.every((id) => typeof id === "string" && !!HOGS_BY_ID[id]) && new Set(ids).size === ids.length;
  }

  nextPeriodNumber() {
    return Math.min(4, (this.period || 1) + 1);
  }

  // Drop the puck for the next period / OT from the intermission board.
  startNextPeriod() {
    if (this.phase !== "intermission" || this.finished) return false;
    if (this.mode !== "quick" && this.mode !== "season") return false;
    this.period++;
    this.intermissionHold = false;
    if (this.period === 4) {
      this.wentOT = true;
      this.clock = this.otLength; // 60s sudden-death OT
      this.showBanner("OVERTIME!", "60s SUDDEN DEATH", 2.0);
    } else {
      this.clock = this.periodLength;
      this.showBanner(`PERIOD ${this.period}`, "", 1.5);
    }
    this.iceScuffs = [];
    this.iceWearVersion = (this.iceWearVersion || 0) + 1;
    this.resetFaceoff(this.centerX, this.centerY);
    this.phase = "faceoff";
    this.faceoffDuration = FACEOFF_DURATION;
    this.phaseTimer = FACEOFF_DURATION;
    this.ensureControlledHogsSkater();
    return true;
  }

  ensureControlledHogsSkater() {
    const cur = this.skaters.find((s) => s.id === this.controlledId);
    if (cur && cur.team === "hogs" && cur.role === "skater") return;
    this.controlledId = this.skaters.find((s) => s.team === "hogs" && s.role === "skater")?.id || null;
  }

  getMatchLineup() {
    const hogs = this.skaters.filter((s) => s.team === "hogs");
    const offense = hogs.filter((s) => s.slot === "F").map((s) => s.id);
    const defense = hogs.filter((s) => s.slot === "D").map((s) => s.id);
    const goalie = hogs.find((s) => s.slot === "G")?.id;
    const live = { offense, defense, goalie };
    if (HogsSim.isValidLineup(live)) return live;
    return HogsSim.cloneLineup(this.lineup);
  }

  // Swap the active Hogs (3 O, 2 D, 1 G) — only allowed while the intermission board is up.
  // Keeps score, clock, period, shots/hits, goal log, rink, opponent, difficulty, kits,
  // opponent story, ice wear, and each returning kid's streak / on-fire state.
  applyLineup(newLineup, opts = {}) {
    if (!opts.force && this.phase !== "intermission") return false;
    if (this.mode !== "quick" && this.mode !== "season") return false;
    if (!HogsSim.isValidLineup(newLineup)) return false;
    const next = HogsSim.cloneLineup(newLineup);

    const slots = [
      { id: next.offense[0], slot: "F", lane: -1, role: "skater" },
      { id: next.offense[1], slot: "F", lane: 0, role: "skater" },
      { id: next.offense[2], slot: "F", lane: 1, role: "skater" },
      { id: next.defense[0], slot: "D", lane: -0.75, role: "skater" },
      { id: next.defense[1], slot: "D", lane: 0.75, role: "skater" },
      { id: next.goalie, slot: "G", lane: 0, role: "goalie" },
    ];
    const prevHogs = new Map(this.skaters.filter((s) => s.team === "hogs").map((s) => [s.id, s]));
    const newHogs = slots.map((e) => {
      const p = HOGS_BY_ID[e.id];
      // Same builder as game start: slot decides skater vs goalie play (Logan can skate out,
      // any skater can play net unpadded); the sprite always follows the kid's own identity.
      const ns = this.makeSkater(p, "hogs", e.slot, e.lane, e.role);
      const prev = prevHogs.get(e.id);
      if (prev) {
        ns.streakGoals = prev.streakGoals || 0;
        ns.onFire = !!prev.onFire;
      }
      return ns;
    });
    const opp = this.skaters.filter((s) => s.team !== "hogs");
    this.skaters = [...newHogs, ...opp];
    this.lineup = next;
    this.lineupChanges = (this.lineupChanges || 0) + 1;
    this.registerSheetDressed(); // HD-45: players swapped in between periods join the box score

    for (const s of this.skaters) {
      s.blueWindup = null;
      s.blueSparkActive = false;
      s.blueChargeGlow = 0;
      s.charge = 0;
      s.passCharge = 0;
    }
    this.puck.ownerId = null;
    this.puck.lastShooterId = null;
    this.puck.isOneTimer = false;
    this.puck.hadouken = false;
    this.puck.trail = [];
    this.ensureControlledHogsSkater();
    if (this.phase === "intermission" || opts.resetPositions) this.resetFaceoff(this.centerX, this.centerY);
    this.ensureControlledHogsSkater();
    return true;
  }

  serializeState(meta = {}) {
    if (this.mode !== "quick" && this.mode !== "season") return null;
    if (this.finished || this.phase === "over") return null;
    // Do not snapshot mid-celebration after an OT sudden-death winner (game is already decided)
    if (this.phase === "goal" && this.period >= 4) return null;
    const savedPhase = this.phase === "goal" ? "faceoff" : this.phase;
    // HD-40: transient hats/crew are never serialized; goal phase is saved as a faceoff
    return {
      mode: this.mode,
      rinkId: this.rink.id,
      difficulty: this.difficultyKey,
      lineup: HogsSim.cloneLineup(this.lineup) || this.lineup, // HD-39: the match's current (possibly switched) lineup
      strategy: { ...normalizeStrategy(this.strategy) }, // HD-46
      // HD-31 QA (P3): snapshot the kit this match started in so a Resume keeps it
      // even if the Lineup jersey pref is changed while the game is saved.
      hogsJerseyId: this.hogsJerseyId || null,
      // HD-32: keep the opponent "game story" rolls across a mid-game Resume
      oppStory: this.oppStory ? { ...this.oppStory } : null,
      activeSeasonGameIndex: meta.activeSeasonGameIndex ?? null,
      slotId: meta.slotId ?? null,
      seasonNumber: meta.seasonNumber ?? null,
      period: this.period,
      clock: this.clock,
      phase: savedPhase,
      phaseTimer: Math.min(1.5, Math.max(0, this.phaseTimer || 0)),
      score: { ...this.score },
      shots: { ...this.shots },
      hits: { ...this.hits },
      wentOT: this.wentOT,
      wentSO: this.wentSO,
      shootout: this.shootout ? { ...this.shootout } : null,
      lastScorerId: this.lastScorerId,
      goalLog: (this.goalLog || []).map((g) => ({ ...g })),
      sheet: this.serializeSheetStats(), // HD-45
      controlledId: this.controlledId,
      puck: this.puck ? {
        x: this.puck.x, y: this.puck.y, vx: this.puck.vx, vy: this.puck.vy,
        ownerId: this.puck.ownerId, lastTeam: this.puck.lastTeam,
      } : null,
      skaters: this.skaters.map((s) => ({
        id: s.id, x: s.x, y: s.y, vx: s.vx, vy: s.vy,
        dirX: s.dirX, dirY: s.dirY,
        streakGoals: s.streakGoals, onFire: s.onFire,
        activeInShootout: !!s.activeInShootout,
      })),
    };
  }

  restoreState(snap) {
    this.resetHatTrick(); // HD-40
    if (!snap) return;
    // HD-31 QA (P3): restore the match's own Hogs jersey (legacy saves without it keep the current pref).
    if (snap.hogsJerseyId && snap.hogsJerseyId !== this.hogsJerseyId) {
      this.hogsJerseyId = snap.hogsJerseyId;
      const kits = resolveMatchKits(this.hogsJerseyId, this.rink.opponent);
      this.hogsKit = kits.hogsKit;
      this.oppKit = kits.oppKit;
    }
    if (snap.oppStory && typeof snap.oppStory === "object") this.oppStory = { ...snap.oppStory };
    // HD-46: Resume keeps the match's active strategy (legacy snapshots keep the launch strategy)
    if (snap.strategy && typeof snap.strategy === "object") this.strategy = normalizeStrategy(snap.strategy);
    // HD-39: rebuild the Hogs from the saved match lineup (between-period switches survive Resume).
    if (HogsSim.isValidLineup(snap.lineup)) {
      const cur = this.getMatchLineup();
      const same = cur && cur.goalie === snap.lineup.goalie &&
        cur.offense.every((id, i) => id === snap.lineup.offense[i]) &&
        cur.defense.every((id, i) => id === snap.lineup.defense[i]);
      if (!same) this.applyLineup(snap.lineup, { force: true });
      else this.lineup = HogsSim.cloneLineup(snap.lineup);
    }
    this.period = snap.period ?? 1;
    this.clock = snap.clock ?? this.periodLength;
    this.score = snap.score ? { ...snap.score } : { hogs: 0, opp: 0 };
    this.shots = snap.shots ? { ...snap.shots } : { hogs: 0, opp: 0 };
    this.hits = snap.hits ? { ...snap.hits } : { hogs: 0, opp: 0 };
    this.wentOT = !!snap.wentOT;
    this.wentSO = !!snap.wentSO;
    this.shootout = snap.shootout ? { ...snap.shootout } : null;
    this.lastScorerId = snap.lastScorerId || null;
    this.goalLog = Array.isArray(snap.goalLog) ? snap.goalLog.map((g) => ({ ...g })) : [];
    this.restoreSheetStats(snap.sheet); // HD-45
    if (snap.controlledId) this.controlledId = snap.controlledId;

    if (snap.phase === "shootout" && this.shootout) {
      this.phase = "shootout";
      this.phaseTimer = snap.phaseTimer ?? 0;
    } else if (snap.phase === "intermission" && (this.mode === "quick" || this.mode === "season")) {
      // HD-39: resuming during an intermission returns to the intermission board.
      this.phase = "intermission";
      this.phaseTimer = 0;
      this.intermissionHold = true;
    } else if (snap.phase === "period_end") {
      this.phase = "period_end";
      this.phaseTimer = Math.max(0.25, snap.phaseTimer ?? 0.6);
    } else if (snap.phase === "play") {
      this.phase = "play";
      this.phaseTimer = 0;
    } else {
      this.phase = "faceoff";
      this.faceoffDuration = FACEOFF_DURATION;
      this.phaseTimer = FACEOFF_DURATION;
    }

    if (Array.isArray(snap.skaters)) {
      const byId = Object.fromEntries(snap.skaters.map((sk) => [sk.id, sk]));
      for (const s of this.skaters) {
        const saved = byId[s.id];
        if (!saved) continue;
        s.x = saved.x; s.y = saved.y;
        s.vx = saved.vx || 0; s.vy = saved.vy || 0;
        s.dirX = saved.dirX ?? s.dirX; s.dirY = saved.dirY ?? s.dirY;
        // (older saves may carry a stamina field; it is ignored)
        s.streakGoals = saved.streakGoals || 0;
        s.onFire = !!saved.onFire;
        s.activeInShootout = !!saved.activeInShootout;
      }
    }
    if (snap.puck && this.puck) {
      this.puck.x = snap.puck.x;
      this.puck.y = snap.puck.y;
      this.puck.prevX = snap.puck.x;
      this.puck.prevY = snap.puck.y;
      this.puck.vx = snap.puck.vx || 0;
      this.puck.vy = snap.puck.vy || 0;
      this.puck.ownerId = snap.puck.ownerId || null;
      this.puck.lastTeam = snap.puck.lastTeam || null;
      this.cam.x = this.puck.x;
      this.cam.y = this.puck.y;
    }
    if (this.puck && this.puck.ownerId && !this.skaters.some((s) => s.id === this.puck.ownerId)) this.puck.ownerId = null;
    this.ensureControlledHogsSkater();
    const perLabel = this.phase === "shootout" ? "SO" : this.period === 4 ? "OT" : `P${this.period}`;
    this.showBanner("GAME RESUMED", `${perLabel} • HOGS ${this.score.hogs} - ${this.score.opp} ${this.rink.opponent.shortName}`, 1.6);
  }

  // =========================================================================
  // HELPERS
  // =========================================================================
  updateCamera(tx, ty, dt, useDeadzone = false) {
    let dx = tx - this.cam.x;
    let dy = ty - this.cam.y;

    // Soft deadzone prevents micro-jitter during tight stickhandling
    if (useDeadzone) {
      const dzX = 26;
      const dzY = 18;
      if (Math.abs(dx) <= dzX) dx = 0;
      else dx -= Math.sign(dx) * dzX;
      if (Math.abs(dy) <= dzY) dy = 0;
      else dy -= Math.sign(dy) * dzY;
    }

    // Critically damped spring smoothing for silky camera weight
    const omega = 6.2;
    const step = Math.min(dt, 0.05);
    const f = 1 + 2 * step * omega;
    const oo = omega * omega;
    const hoo = step * oo;
    const hhoo = step * hoo;
    const detInv = 1 / (f + hhoo);

    const newX = (f * this.cam.x + step * this.cam.vx + hhoo * (this.cam.x + dx)) * detInv;
    const newVx = (this.cam.vx + hoo * dx) * detInv;
    const newY = (f * this.cam.y + step * this.cam.vy + hhoo * (this.cam.y + dy)) * detInv;
    const newVy = (this.cam.vy + hoo * dy) * detInv;

    this.cam.x = newX;
    this.cam.vx = newVx;
    this.cam.y = newY;
    this.cam.vy = newVy;
  }

  // Clamp camera cleanly to the arena perimeter (boards + architectural surround) so no empty void shows
  getClampedCamera(viewW, viewH, zoom) {
    const padX = 148;
    const padY = 148;
    const worldMinX = this.rinkLeft - padX;
    const worldMaxX = this.rinkRight + padX;
    const worldMinY = this.rinkTop - padY;
    const worldMaxY = this.rinkBottom + padY;

    const halfW = (viewW * 0.5) / zoom;
    const halfH = (viewH * 0.5) / zoom;

    let cx = this.cam.x;
    let cy = this.cam.y;

    if (worldMaxX - worldMinX <= halfW * 2) {
      cx = this.centerX;
    } else {
      cx = clamp(cx, worldMinX + halfW, worldMaxX - halfW);
    }

    if (worldMaxY - worldMinY <= halfH * 2) {
      cy = this.centerY;
    } else {
      cy = clamp(cy, worldMinY + halfH, worldMaxY - halfH);
    }

    return { x: cx, y: cy };
  }

  getPuckOwner() {
    if (!this.puck || !this.puck.ownerId) return null;
    return this.skaters.find((s) => s.id === this.puck.ownerId) || null;
  }

  isClosestSkaterToPuck(skater) {
    let bestD = Infinity;
    let bestId = null;
    for (const s of this.skaters) {
      if (s.team !== skater.team || s.role !== "skater") continue;
      const d = hypot(s.x - this.puck.x, s.y - this.puck.y);
      if (d < bestD) { bestD = d; bestId = s.id; }
    }
    return bestId === skater.id;
  }

  switchToClosestHogsSkater() {
    let bestD = Infinity;
    let bestId = this.controlledId;
    for (const s of this.skaters) {
      if (s.team !== "hogs" || s.role !== "skater") continue;
      const d = hypot(s.x - this.puck.x, s.y - this.puck.y);
      if (d < bestD) { bestD = d; bestId = s.id; }
    }
    this.controlledId = bestId;
  }

  constrainToRink(obj, r, bounce = 0.5, tangential = null) {
    let hit = false;
    const l = this.rinkLeft + r;
    const ri = this.rinkRight - r;
    const t = this.rinkTop + r;
    const b = this.rinkBottom - r;

    if (obj.x < l) { obj.x = l; obj.vx = Math.abs(obj.vx) * bounce; if (tangential !== null) obj.vy *= tangential; hit = true; }
    if (obj.x > ri) { obj.x = ri; obj.vx = -Math.abs(obj.vx) * bounce; if (tangential !== null) obj.vy *= tangential; hit = true; }
    if (obj.y < t) { obj.y = t; obj.vy = Math.abs(obj.vy) * bounce; if (tangential !== null) obj.vx *= tangential; hit = true; }
    if (obj.y > b) { obj.y = b; obj.vy = -Math.abs(obj.vy) * bounce; if (tangential !== null) obj.vx *= tangential; hit = true; }

    // Rounded corners
    const cr = this.rink.cornerRadius - r;
    const corners = [
      { cx: l + cr, cy: t + cr, cond: obj.x < l + cr && obj.y < t + cr },
      { cx: ri - cr, cy: t + cr, cond: obj.x > ri - cr && obj.y < t + cr },
      { cx: l + cr, cy: b - cr, cond: obj.x < l + cr && obj.y > b - cr },
      { cx: ri - cr, cy: b - cr, cond: obj.x > ri - cr && obj.y > b - cr },
    ];
    for (const c of corners) {
      if (!c.cond) continue;
      const dx = obj.x - c.cx;
      const dy = obj.y - c.cy;
      const dist = hypot(dx, dy);
      if (dist > cr && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        obj.x = c.cx + nx * cr;
        obj.y = c.cy + ny * cr;
        const dot = obj.vx * nx + obj.vy * ny;
        if (dot > 0) {
          if (tangential !== null) {
            // Split corner response: normal rebound "bounce", tangential rim glide "tangential"
            const tgx = (obj.vx - dot * nx) * tangential;
            const tgy = (obj.vy - dot * ny) * tangential;
            obj.vx = tgx - bounce * dot * nx;
            obj.vy = tgy - bounce * dot * ny;
          } else {
            obj.vx -= (1 + bounce) * dot * nx;
            obj.vy -= (1 + bounce) * dot * ny;
          }
        }
        hit = true;
      }
    }
    return hit;
  }

  keepOutsideNets(s, r) {
    const leftX = this.centerX - this.netHalfW;
    const rightX = this.centerX + this.netHalfW;
    const cr = Math.min(14, this.netDepth * 0.45, this.netHalfW * 0.45);
    const boxes = [
      { minX: leftX, maxX: rightX, minY: this.topGoalY - this.netDepth, maxY: this.topGoalY },
      { minX: leftX, maxX: rightX, minY: this.botGoalY, maxY: this.botGoalY + this.netDepth },
    ];
    for (const box of boxes) {
      // Rounded-rectangle (capsule-corner) pushout so skaters glide cleanly around the net corners without snagging
      const cMinX = box.minX + cr;
      const cMaxX = box.maxX - cr;
      const cMinY = box.minY + cr;
      const cMaxY = box.maxY - cr;
      const cx = Math.max(cMinX, Math.min(cMaxX, s.x));
      const cy = Math.max(cMinY, Math.min(cMaxY, s.y));
      let dx = s.x - cx;
      let dy = s.y - cy;
      const dist = Math.hypot(dx, dy);
      const minDist = r + cr;
      if (dist < minDist) {
        let nx, ny;
        if (dist > 1e-4) {
          nx = dx / dist;
          ny = dy / dist;
        } else {
          // Center fallback: push out nearest face
          const dL = Math.abs(s.x - box.minX), dR = Math.abs(box.maxX - s.x);
          const dT = Math.abs(s.y - box.minY), dB = Math.abs(box.maxY - s.y);
          const m = Math.min(dL, dR, dT, dB);
          if (m === dT) { nx = 0; ny = -1; }
          else if (m === dB) { nx = 0; ny = 1; }
          else if (m === dL) { nx = -1; ny = 0; }
          else { nx = 1; ny = 0; }
        }
        s.x = cx + nx * minDist;
        s.y = cy + ny * minDist;
        // Slide smoothly along tangent instead of sticking against the net
        const vn = s.vx * nx + s.vy * ny;
        if (vn < 0) {
          s.vx -= vn * nx;
          s.vy -= vn * ny;
        }
      }
    }
  }
}
