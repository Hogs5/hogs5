// Hogs Five — LocalStorage Persistence
// Lineup, 3 Separate NCHL Season Save Slots with Unlimited Sequential Seasons,
// Top-4 Playoffs Bracket, Per-Slot Championship Banners + Team Photo,
// Mid-Game Save & Resume, and Skills Records.

import { DEFAULT_LINEUP, HOGS_CLUB, HOGS_BY_ID, RINKS, RINK_BY_ID } from "./data.js";

const KEYS = {
  lineup: "hogs5_lineup_v1",
  seasonLegacy: "hogs5_season_v2",
  seasonSlots: "hogs5_season_slots_v3",
  bannersLegacy: "hogs5_banners_v1",
  skills: "hogs5_skills_v1",
  settings: "hogs5_settings_v1",
  activeGame: "hogs5_saved_game_v2",
  teamPhoto: "hogs5_team_photo_v1",
};

export const SLOT_IDS = [1, 2, 3];

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/private mode errors
  }
}

// =========================================================================
// SETTINGS & LINEUP
// =========================================================================
export function loadPrefs() {
  return {
    muted: false,
    difficulty: "A",
    rinkId: "sportsplex",
    hogsJersey: "black", // HD-31: pre-game Hogs jersey pick (black | white)
    ...readJSON(KEYS.settings, {}),
  };
}

export function savePrefs(partial) {
  const merged = { ...loadPrefs(), ...partial };
  writeJSON(KEYS.settings, merged);
  return merged;
}

export const loadSettings = loadPrefs;
export const saveSettings = savePrefs;

// HD-46: optional team strategy (Offense / Defense tiers). Missing or invalid values
// default to "balanced" so every existing saved lineup / season loads unchanged.
export const STRATEGY_TIERS = ["conservative", "balanced", "aggressive"];
export function normalizeStrategy(st) {
  const pick = (v) => (typeof v === "string" && STRATEGY_TIERS.includes(v) ? v : "balanced");
  const o = st && typeof st === "object" ? st : {};
  return { offense: pick(o.offense), defense: pick(o.defense) };
}

export function loadLineup() {
  const saved = readJSON(KEYS.lineup, null);
  if (
    saved &&
    Array.isArray(saved.offense) && saved.offense.length === 3 &&
    Array.isArray(saved.defense) && saved.defense.length === 2 &&
    typeof saved.goalie === "string"
  ) {
    // Full position freedom: ANY valid Hogs roster player (skaters or #75 Logan) may
    // sit in offense, defense, or goalie — as long as all six starters are real,
    // distinct roster IDs. Otherwise fall back to the default lineup (Logan in net).
    const ids = [...saved.offense, ...saved.defense, saved.goalie];
    const allValid = ids.every((id) => typeof id === "string" && !!HOGS_BY_ID[id]);
    const noDupes = new Set(ids).size === ids.length;
    if (allValid && noDupes) {
      return {
        offense: [...saved.offense],
        defense: [...saved.defense],
        goalie: saved.goalie,
        strategy: normalizeStrategy(saved.strategy),
      };
    }
  }
  return { ...structuredClone(DEFAULT_LINEUP), strategy: normalizeStrategy(null) };
}

export function saveLineup(lineup) {
  writeJSON(KEYS.lineup, lineup);
}

// =========================================================================
// MID-GAME SAVE & RESUME
// =========================================================================
export function saveActiveGame(snapshot) {
  if (!snapshot) return;
  writeJSON(KEYS.activeGame, {
    ...snapshot,
    savedAt: Date.now(),
  });
}

export function loadActiveGame() {
  const snap = readJSON(KEYS.activeGame, null);
  if (!snap || !snap.rinkId || !RINK_BY_ID[snap.rinkId]) return null;
  if (snap.phase === "over") return null;
  return snap;
}

export function clearActiveGame() {
  try {
    localStorage.removeItem(KEYS.activeGame);
  } catch {
    // Ignore
  }
}

export function clearActiveGameForSlot(slotId) {
  const snap = loadActiveGame();
  if (snap && snap.mode === "season" && (snap.slotId == null || Number(snap.slotId) === Number(slotId))) {
    clearActiveGame();
  }
}

// =========================================================================
// TEAM PHOTO (CUSTOM UPLOAD OVERRIDE FOR CHAMPIONSHIP SCREEN)
// =========================================================================
export function loadTeamPhoto() {
  try {
    return localStorage.getItem(KEYS.teamPhoto) || null;
  } catch {
    return null;
  }
}

export function saveTeamPhoto(dataUrl) {
  try {
    if (dataUrl) localStorage.setItem(KEYS.teamPhoto, dataUrl);
    else localStorage.removeItem(KEYS.teamPhoto);
  } catch {
    // Ignore quota errors
  }
}

// =========================================================================
// SKILLS RECORDS (SHOOTOUT, 10 CONES COURSES, ZAMBONI)
// =========================================================================
export function loadSkillsRecords() {
  const base = {
    shootoutWins: 0,
    shootoutPlayed: 0,
    cones: {},
    zamboniBestMs: null,
    ...readJSON(KEYS.skills, {}),
  };
  if (!base.cones) base.cones = base.conesBestMs || {};
  return base;
}

export function recordShootoutWin() {
  const rec = loadSkillsRecords();
  rec.shootoutPlayed++;
  rec.shootoutWins++;
  writeJSON(KEYS.skills, rec);
  return rec;
}

export function recordConesTime(courseNum, timeMs) {
  const rec = loadSkillsRecords();
  const key = String(courseNum);
  const prev = rec.cones[key];
  const isBest = prev == null || timeMs < prev;
  if (isBest) rec.cones[key] = timeMs;
  writeJSON(KEYS.skills, rec);
  return { rec, isBest, bestMs: rec.cones[key] };
}

export function recordZamboniTime(timeMs) {
  const rec = loadSkillsRecords();
  const isBest = rec.zamboniBestMs == null || timeMs < rec.zamboniBestMs;
  if (isBest) rec.zamboniBestMs = timeMs;
  writeJSON(KEYS.skills, rec);
  return { rec, isBest, bestMs: rec.zamboniBestMs };
}

// =========================================================================
// NCHL 10-TEAM UNLIMITED SEASONS + 3 SEPARATE SEASON SAVE SLOTS
// Points: Win = 2 pts, OTL/SOL = 1 pt, Loss = 0 pts
// =========================================================================
function getAllLeagueClubs() {
  const clubs = [
    { id: HOGS_CLUB.id, name: HOGS_CLUB.name, shortName: HOGS_CLUB.shortName, rinkId: "sportsplex" },
  ];
  for (const r of RINKS) {
    clubs.push({
      id: r.opponent.id,
      name: r.opponent.name,
      shortName: r.opponent.shortName,
      rinkId: r.id,
    });
  }
  return clubs;
}

export function createFreshSeason(seasonNumber = 1) {
  const clubs = getAllLeagueClubs();
  const standings = {};
  for (const c of clubs) {
    standings[c.id] = {
      id: c.id,
      name: c.name,
      shortName: c.shortName,
      rinkId: c.rinkId,
      gp: 0, w: 0, l: 0, otl: 0, pts: 0, gf: 0, ga: 0,
    };
  }
  // 9-game NCHL regular season: 1 game at each of the 9 venues against its bound opponent (all 10 teams!)
  const schedule = RINKS.map((r, idx) => ({
    gameIndex: idx,
    rinkId: r.id,
    opponentId: r.opponent.id,
    played: false,
    hogsScore: null,
    oppScore: null,
    ot: false,
    so: false,
  }));

  return {
    seasonNumber,
    leagueSize: clubs.length, // 10 teams
    phase: "regular", // "regular" | "playoffs" | "complete"
    schedule,
    standings,
    headToHead: {},
    playoffs: null, // { seeds: [id1, id2, id3, id4], semis: [m1, m2], final: m3|null, championId: null }
  };
}

function isValidSeason(s) {
  const expectedTeams = RINKS.length + 1; // 10
  return !!(
    s &&
    Array.isArray(s.schedule) &&
    s.schedule.length === RINKS.length &&
    s.standings &&
    Object.keys(s.standings).length === expectedTeams
  );
}

function normalizeStars(stars) {
  if (!Array.isArray(stars)) return null;
  const out = stars
    .filter((x) => x && typeof x === "object")
    .slice(0, 3)
    .map((x) => ({
      id: typeof x.id === "string" ? x.id : "",
      number: x.number ?? "",
      name: typeof x.name === "string" ? x.name : "",
      statLine: typeof x.statLine === "string" ? x.statLine : "",
      goalie: !!x.goalie,
    }));
  return out.length ? out : null;
}

function normalizeBanner(b, fallbackSeason = 1) {
  const season = Number(b.season ?? b.seasonNumber ?? fallbackSeason) || fallbackSeason;
  const out = {
    season,
    seasonNumber: season,
    title: "NCHL CHAMPIONS",
    record: b.record || "",
    opponent: b.opponent || "",
    year: b.year || new Date().getFullYear(),
  };
  // HD-46: optional Stars of the Season (older banners simply have none)
  const stars = normalizeStars(b.stars);
  if (stars) out.stars = stars;
  return out;
}

// HD-46: 1st / 2nd / 3rd Stars of the Season from cumulative season.playerStats.
// Skaters: goals*3 + assists*2 + sog*0.25 + hits*0.3. Goalies: wins*5 + saves*0.35 + games*1.5.
export function computeSeasonStars(season) {
  const ps = season && season.playerStats && typeof season.playerStats === "object" ? season.playerStats : null;
  if (!ps) return [];
  const rows = [];
  for (const e of Object.values(ps)) {
    if (!e || typeof e !== "object") continue;
    const n = (v) => Number(v) || 0;
    const goals = n(e.goals), assists = n(e.assists), sog = n(e.sog), hits = n(e.hits);
    const gGames = n(e.goalieGames), gSaves = n(e.goalieSaves), gShots = n(e.goalieShots), gWins = n(e.goalieWins);
    const skaterScore = goals * 3 + assists * 2 + sog * 0.25 + hits * 0.3;
    const goalieScore = gGames > 0 ? gWins * 5 + gSaves * 0.35 + gGames * 1.5 : -1;
    const goalie = goalieScore > skaterScore;
    const score = goalie ? goalieScore : skaterScore;
    if (score <= 0) continue;
    const roster = HOGS_BY_ID[e.id] || null;
    let statLine;
    if (goalie) {
      const pct = gShots > 0 ? (gSaves / gShots).toFixed(3).replace(/^0/, "") : "—";
      statLine = gWins + "W · " + gSaves + "SV · " + pct + " SV%";
    } else {
      statLine = goals + "G · " + assists + "A · " + (goals + assists) + "PTS";
    }
    rows.push({
      id: e.id || "",
      number: e.number ?? (roster ? roster.number : ""),
      name: e.name || (roster ? roster.name : String(e.id || "")),
      statLine,
      goalie,
      score,
      points: goals + assists,
    });
  }
  rows.sort((a, b) => b.score - a.score || b.points - a.points || String(a.name).localeCompare(String(b.name)));
  return rows.slice(0, 3).map(({ score, points, ...rest }) => rest);
}

function createEmptySlot(slotId) {
  return {
    slotId,
    name: `Slot ${slotId}`,
    started: false,
    seasonNumber: 1,
    careerWins: 0,
    careerLosses: 0,
    careerTies: 0,
    titlesWon: 0,
    championshipBanners: [],
    season: createFreshSeason(1),
  };
}

function normalizeSlot(raw, slotId) {
  if (!raw || typeof raw !== "object") return createEmptySlot(slotId);
  const season = isValidSeason(raw.season) ? raw.season : createFreshSeason(raw.seasonNumber || 1);
  const banners = Array.isArray(raw.championshipBanners)
    ? raw.championshipBanners.map((b, idx) => normalizeBanner(b, idx + 1))
    : [];
  const seasonNumber = Number(raw.seasonNumber || season.seasonNumber || 1);
  season.seasonNumber = seasonNumber;
  return {
    slotId,
    name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : `Slot ${slotId}`,
    started: !!raw.started || season.schedule.some((g) => g.played) || seasonNumber > 1 || banners.length > 0,
    seasonNumber,
    careerWins: Number(raw.careerWins || 0),
    careerLosses: Number(raw.careerLosses || 0),
    careerTies: Number(raw.careerTies || 0),
    titlesWon: Math.max(Number(raw.titlesWon || 0), banners.length),
    championshipBanners: banners,
    season,
  };
}

export function loadSeasonSlots() {
  let store = readJSON(KEYS.seasonSlots, null);
  if (!store || typeof store !== "object" || !store.slots) {
    // One-time migration from legacy single-season keys into Slot 1
    const slots = {
      1: createEmptySlot(1),
      2: createEmptySlot(2),
      3: createEmptySlot(3),
    };
    const legacySeason = readJSON(KEYS.seasonLegacy, null);
    const legacyBanners = readJSON(KEYS.bannersLegacy, []);
    if (isValidSeason(legacySeason) || (Array.isArray(legacyBanners) && legacyBanners.length > 0)) {
      const s1 = slots[1];
      if (isValidSeason(legacySeason)) {
        s1.season = legacySeason;
        s1.seasonNumber = Number(legacySeason.seasonNumber || 1);
        const h = legacySeason.standings?.hogs;
        if (h) {
          s1.careerWins = Number(h.w || 0);
          s1.careerLosses = Number(h.l || 0);
          s1.careerTies = Number(h.otl || 0);
        }
        s1.started = legacySeason.schedule.some((g) => g.played) || s1.seasonNumber > 1;
      }
      if (Array.isArray(legacyBanners) && legacyBanners.length > 0) {
        s1.championshipBanners = legacyBanners.map((b, i) => normalizeBanner(b, i + 1));
        s1.titlesWon = s1.championshipBanners.length;
        s1.started = true;
      }
    }
    store = { activeSlotId: 1, slots };
    writeJSON(KEYS.seasonSlots, store);
    return store;
  }

  const activeSlotId = SLOT_IDS.includes(Number(store.activeSlotId)) ? Number(store.activeSlotId) : 1;
  const normalized = {
    activeSlotId,
    slots: {
      1: normalizeSlot(store.slots[1] || store.slots["1"], 1),
      2: normalizeSlot(store.slots[2] || store.slots["2"], 2),
      3: normalizeSlot(store.slots[3] || store.slots["3"], 3),
    },
  };
  return normalized;
}

function saveSeasonSlots(store) {
  writeJSON(KEYS.seasonSlots, store);
}

export function getActiveSlotId() {
  return loadSeasonSlots().activeSlotId;
}

export function setActiveSlotId(slotId) {
  const id = SLOT_IDS.includes(Number(slotId)) ? Number(slotId) : 1;
  const store = loadSeasonSlots();
  store.activeSlotId = id;
  saveSeasonSlots(store);
  return store.slots[id];
}

export function loadActiveSlot() {
  const store = loadSeasonSlots();
  return store.slots[store.activeSlotId];
}

export function getSlotSummaries() {
  const store = loadSeasonSlots();
  return SLOT_IDS.map((id) => {
    const slot = store.slots[id];
    const h = slot.season.standings?.hogs || { w: 0, l: 0, otl: 0, gp: 0 };
    const gamesPlayed = slot.season.schedule.filter((g) => g.played).length;
    return {
      slotId: id,
      name: slot.name,
      isActive: store.activeSlotId === id,
      started: slot.started,
      seasonNumber: slot.seasonNumber,
      phase: slot.season.phase,
      gamesPlayed,
      totalGames: slot.season.schedule.length,
      record: { w: h.w, l: h.l, otl: h.otl },
      careerWins: slot.careerWins,
      careerLosses: slot.careerLosses,
      careerTies: slot.careerTies,
      titlesWon: slot.titlesWon,
      bannerCount: slot.championshipBanners.length,
    };
  });
}

export function loadBanners(slotId = null) {
  const store = loadSeasonSlots();
  const id = SLOT_IDS.includes(Number(slotId)) ? Number(slotId) : store.activeSlotId;
  return store.slots[id].championshipBanners || [];
}

export function addBanner(banner, slotId = null) {
  const store = loadSeasonSlots();
  const id = SLOT_IDS.includes(Number(slotId)) ? Number(slotId) : store.activeSlotId;
  const slot = store.slots[id];
  const norm = normalizeBanner(banner, slot.seasonNumber);
  if (!slot.championshipBanners.some((b) => Number(b.season) === Number(norm.season))) {
    slot.championshipBanners.push(norm);
    slot.titlesWon = slot.championshipBanners.length;
    slot.started = true;
    saveSeasonSlots(store);
  }
  return slot.championshipBanners;
}

export function loadSeason(slotId = null) {
  const store = loadSeasonSlots();
  const id = SLOT_IDS.includes(Number(slotId)) ? Number(slotId) : store.activeSlotId;
  return store.slots[id].season;
}

export function saveSeason(season, slotId = null) {
  const store = loadSeasonSlots();
  const id = SLOT_IDS.includes(Number(slotId)) ? Number(slotId) : store.activeSlotId;
  const slot = store.slots[id];
  slot.season = season;
  slot.seasonNumber = Number(season.seasonNumber || slot.seasonNumber || 1);
  saveSeasonSlots(store);
}

// Advance to Season N+1 within the active (or specified) save slot, preserving banners & career totals!
export function startNextSeason(slotId = null) {
  const store = loadSeasonSlots();
  const id = SLOT_IDS.includes(Number(slotId)) ? Number(slotId) : store.activeSlotId;
  const slot = store.slots[id];
  const nextNum = Number(slot.seasonNumber || slot.season?.seasonNumber || 1) + 1;
  slot.seasonNumber = nextNum;
  slot.started = true;
  slot.season = createFreshSeason(nextNum);
  saveSeasonSlots(store);
  clearActiveGameForSlot(id);
  return { slot, season: slot.season };
}

// Completely wipe & reset a single save slot back to a fresh Season 1 career
export function resetSeasonSlot(slotId = null) {
  const store = loadSeasonSlots();
  const id = SLOT_IDS.includes(Number(slotId)) ? Number(slotId) : store.activeSlotId;
  store.slots[id] = createEmptySlot(id);
  saveSeasonSlots(store);
  clearActiveGameForSlot(id);
  return { slot: store.slots[id], season: store.slots[id].season };
}

// Backwards-compatible alias that starts Season N+1 in the active slot
export function resetSeason() {
  return startNextSeason().season;
}

// Tiebreaker order: Points -> Head-to-Head -> Goal Diff -> Goals For -> Club ID
export function sortStandings(standingsMap, headToHead = {}) {
  return Object.values(standingsMap).sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const h2hA = headToHead[`${a.id}|${b.id}`] || 0;
    const h2hB = headToHead[`${b.id}|${a.id}`] || 0;
    if (h2hB !== h2hA) return h2hB - h2hA;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.id.localeCompare(b.id);
  });
}

function applyMatchToTable(table, h2h, teamA, teamB, scoreA, scoreB, wentOT) {
  const a = table[teamA];
  const b = table[teamB];
  if (!a || !b) return;
  a.gp++; b.gp++;
  a.gf += scoreA; a.ga += scoreB;
  b.gf += scoreB; b.ga += scoreA;

  if (scoreA > scoreB) {
    a.w++; a.pts += 2;
    h2h[`${teamA}|${teamB}`] = (h2h[`${teamA}|${teamB}`] || 0) + 2;
    if (wentOT) {
      b.otl++; b.pts += 1;
      h2h[`${teamB}|${teamA}`] = (h2h[`${teamB}|${teamA}`] || 0) + 1;
    } else {
      b.l++;
    }
  } else {
    b.w++; b.pts += 2;
    h2h[`${teamB}|${teamA}`] = (h2h[`${teamB}|${teamA}`] || 0) + 2;
    if (wentOT) {
      a.otl++; a.pts += 1;
      h2h[`${teamA}|${teamB}`] = (h2h[`${teamA}|${teamB}`] || 0) + 1;
    } else {
      a.l++;
    }
  }
}

function simAiRound(season, excludedIds = []) {
  const oppIds = Object.keys(season.standings).filter(
    (id) => id !== "hogs" && !excludedIds.includes(id)
  );
  for (let i = oppIds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [oppIds[i], oppIds[j]] = [oppIds[j], oppIds[i]];
  }
  for (let i = 0; i + 1 < oppIds.length; i += 2) {
    const tA = oppIds[i];
    const tB = oppIds[i + 1];
    let sA = Math.floor(Math.random() * 5);
    let sB = Math.floor(Math.random() * 5);
    let ot = false;
    if (sA === sB) {
      ot = true;
      if (Math.random() < 0.5) sA++; else sB++;
    }
    applyMatchToTable(season.standings, season.headToHead, tA, tB, sA, sB, ot);
  }
}

function simOneAiPlayoffGame(m) {
  let sA = Math.floor(Math.random() * 5);
  let sB = Math.floor(Math.random() * 5);
  let ot = false;
  if (sA === sB) {
    ot = true;
    if (Math.random() < 0.5) sA++; else sB++;
  }
  m.played = true;
  m.scoreA = sA;
  m.scoreB = sB;
  m.ot = ot;
  m.winnerId = sA > sB ? m.teamA : m.teamB;
}

function buildPlayoffMatch(id, round, teamA, teamB, standings) {
  const involvesHogs = teamA === "hogs" || teamB === "hogs";
  const otherId = teamA === "hogs" ? teamB : teamA;
  const rinkId = involvesHogs
    ? (standings[otherId]?.rinkId || "sportsplex")
    : (standings[teamA]?.rinkId || "sportsplex");
  return {
    id,
    round, // "semi" | "final"
    teamA,
    teamB,
    rinkId,
    involvesHogs,
    played: false,
    scoreA: null,
    scoreB: null,
    ot: false,
    winnerId: null,
  };
}

function startPlayoffs(season, slot) {
  const ranked = sortStandings(season.standings, season.headToHead);
  const top4 = ranked.slice(0, 4).map((t) => t.id);

  // Semifinal 1: #1 vs #4, Semifinal 2: #2 vs #3
  const semi1 = buildPlayoffMatch("semi1", "semi", top4[0], top4[3], season.standings);
  const semi2 = buildPlayoffMatch("semi2", "semi", top4[1], top4[2], season.standings);

  season.phase = "playoffs";
  season.playoffs = {
    seeds: top4,
    semis: [semi1, semi2],
    final: null,
    championId: null,
  };

  for (const sm of season.playoffs.semis) {
    if (!sm.involvesHogs) simOneAiPlayoffGame(sm);
  }

  if (!top4.includes("hogs")) {
    advancePlayoffBracket(season, slot);
  }
}

function advancePlayoffBracket(season, slot) {
  const po = season.playoffs;
  if (!po) return;

  if (po.semis.every((s) => s.played) && !po.final) {
    po.final = buildPlayoffMatch("final", "final", po.semis[0].winnerId, po.semis[1].winnerId, season.standings);
    if (!po.final.involvesHogs) {
      simOneAiPlayoffGame(po.final);
    }
  }

  if (po.final && po.final.played) {
    po.championId = po.final.winnerId;
    season.phase = "complete";
    if (po.championId === "hogs" && slot) {
      const oppId = po.final.teamA === "hogs" ? po.final.teamB : po.final.teamA;
      const oppName = season.standings[oppId]?.name || oppId;
      const h = season.standings.hogs;
      const banner = normalizeBanner({
        season: season.seasonNumber,
        title: "NCHL CHAMPIONS",
        record: `${h.w}-${h.l}-${h.otl}`,
        opponent: oppName,
        year: new Date().getFullYear(),
        stars: computeSeasonStars(season), // HD-46
      }, season.seasonNumber);
      if (!slot.championshipBanners.some((b) => Number(b.season) === Number(banner.season))) {
        slot.championshipBanners.push(banner);
        slot.titlesWon = slot.championshipBanners.length;
      }
    }
  }
}

export function getNextPlayoffMatchForHogs(season) {
  if (!season || season.phase !== "playoffs" || !season.playoffs) return null;
  const po = season.playoffs;
  const semi = po.semis.find((m) => !m.played && m.involvesHogs);
  if (semi) return semi;
  if (po.final && !po.final.played && po.final.involvesHogs) return po.final;
  return null;
}

// HD-45: cumulative per-player season stats stored on the season object (season.playerStats).
// Backward compatible: older seasons without playerStats simply start an empty sheet.
export function accumulateSeasonPlayerStats(season, matchStats, hogsWon) {
  if (!season || !matchStats || !Array.isArray(matchStats.playerStats)) return;
  if (!season.playerStats || typeof season.playerStats !== "object" || Array.isArray(season.playerStats)) season.playerStats = {};
  const ps = season.playerStats;
  for (const p of matchStats.playerStats) {
    if (!p || !p.id) continue;
    const e = ps[p.id] && typeof ps[p.id] === "object" ? ps[p.id] : (ps[p.id] = {
      id: p.id, number: p.number, name: p.name,
      gp: 0, goals: 0, assists: 0, points: 0, sog: 0, hits: 0,
      goalieGames: 0, goalieShots: 0, goalieSaves: 0, goalieWins: 0,
    });
    e.number = p.number ?? e.number;
    e.name = p.name || e.name;
    e.gp = (Number(e.gp) || 0) + 1;
    e.goals = (Number(e.goals) || 0) + (Number(p.goals) || 0);
    e.assists = (Number(e.assists) || 0) + (Number(p.assists) || 0);
    e.points = e.goals + e.assists;
    e.sog = (Number(e.sog) || 0) + (Number(p.sog) || 0);
    e.hits = (Number(e.hits) || 0) + (Number(p.hits) || 0);
    if (p.isGoalie) {
      e.goalieGames = (Number(e.goalieGames) || 0) + 1;
      e.goalieShots = (Number(e.goalieShots) || 0) + (Number(p.goalieShots) || 0);
      e.goalieSaves = (Number(e.goalieSaves) || 0) + (Number(p.goalieSaves) || 0);
      if (hogsWon) e.goalieWins = (Number(e.goalieWins) || 0) + 1;
    }
  }
  season.gamesRecorded = (Number(season.gamesRecorded) || 0) + 1;
}

export function recordSeasonGameResult(season, gameIndex, hogsScore, oppScore, wentOT, wentSO, slotId = null, matchStats = null) {
  const store = loadSeasonSlots();
  const id = SLOT_IDS.includes(Number(slotId)) ? Number(slotId) : store.activeSlotId;
  const slot = store.slots[id];
  // Operate on the passed season object and persist back into the slot
  slot.season = season;
  slot.started = true;
  // HD-45: accumulate official season stats once per newly recorded Hogs game
  const hd45Already = season.phase === "regular"
    ? !!(season.schedule[gameIndex] && season.schedule[gameIndex].played)
    : !(season.phase === "playoffs" && getNextPlayoffMatchForHogs(season));
  if (!hd45Already && matchStats && Array.isArray(matchStats.playerStats)) {
    accumulateSeasonPlayerStats(season, matchStats, hogsScore > oppScore);
  }

  if (season.phase === "regular") {
    const g = season.schedule[gameIndex];
    if (!g || g.played) return season;
    g.played = true;
    g.hogsScore = hogsScore;
    g.oppScore = oppScore;
    g.ot = !!wentOT;
    g.so = !!wentSO;

    if (hogsScore > oppScore) slot.careerWins++;
    else if (wentOT || wentSO) slot.careerTies++;
    else slot.careerLosses++;

    applyMatchToTable(season.standings, season.headToHead, "hogs", g.opponentId, hogsScore, oppScore, wentOT || wentSO);
    simAiRound(season, [g.opponentId]);

    if (season.schedule.every((m) => m.played)) {
      startPlayoffs(season, slot);
    }
    saveSeasonSlots(store);
    return season;
  }

  if (season.phase === "playoffs" && season.playoffs) {
    const match = getNextPlayoffMatchForHogs(season);
    if (!match) return season;
    match.played = true;
    if (match.teamA === "hogs") {
      match.scoreA = hogsScore;
      match.scoreB = oppScore;
    } else {
      match.scoreA = oppScore;
      match.scoreB = hogsScore;
    }
    match.ot = !!(wentOT || wentSO);
    match.winnerId = match.scoreA > match.scoreB ? match.teamA : match.teamB;

    if (hogsScore > oppScore) slot.careerWins++;
    else slot.careerLosses++;

    advancePlayoffBracket(season, slot);
    saveSeasonSlots(store);
    return season;
  }

  return season;
}
