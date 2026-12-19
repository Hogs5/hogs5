// Hogs Five — LocalStorage Persistence
// Lineup, 10-Team Season + Semifinal/Final Playoffs Bracket, Championship Banners + Team Photo,
// Mid-Game Save & Resume, and Skills Records.

import { DEFAULT_LINEUP, HOGS_CLUB, RINKS, RINK_BY_ID } from "./data.js";

const KEYS = {
  lineup: "hogs5_lineup_v1",
  season: "hogs5_season_v2",
  banners: "hogs5_banners_v1",
  skills: "hogs5_skills_v1",
  settings: "hogs5_settings_v1",
  activeGame: "hogs5_saved_game_v1",
  teamPhoto: "hogs5_team_photo_v1",
};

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

export function loadLineup() {
  const saved = readJSON(KEYS.lineup, null);
  if (
    saved &&
    Array.isArray(saved.offense) && saved.offense.length === 3 &&
    Array.isArray(saved.defense) && saved.defense.length === 2 &&
    typeof saved.goalie === "string"
  ) {
    return saved;
  }
  return structuredClone(DEFAULT_LINEUP);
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

// =========================================================================
// CHAMPIONSHIP BANNERS & TEAM PHOTO
// =========================================================================
export function loadBanners() {
  return readJSON(KEYS.banners, []);
}

export function addBanner(banner) {
  const list = loadBanners();
  list.push(banner);
  writeJSON(KEYS.banners, list);
  return list;
}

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
// 10-TEAM SEASON & TOP-4 PLAYOFFS BRACKET (SEMIFINALS + CHAMPIONSHIP FINAL)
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
  // 9-game regular season: 1 game at each of the 9 venues against its bound opponent (all 10 teams!)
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

export function loadSeason() {
  const saved = readJSON(KEYS.season, null);
  const expectedTeams = RINKS.length + 1; // 10
  if (
    !saved ||
    !saved.schedule ||
    !saved.standings ||
    Object.keys(saved.standings).length !== expectedTeams
  ) {
    const fresh = createFreshSeason(1);
    saveSeason(fresh);
    return fresh;
  }
  return saved;
}

export function saveSeason(season) {
  writeJSON(KEYS.season, season);
}

export function resetSeason() {
  const prev = readJSON(KEYS.season, null);
  const nextNum = (prev?.seasonNumber || 0) + 1;
  const fresh = createFreshSeason(nextNum);
  saveSeason(fresh);
  return fresh;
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
  // Shuffle & pair opponents for realistic full-league standings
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

function startPlayoffs(season) {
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

  // Auto-sim any semifinal that doesn't involve Hogs
  for (const sm of season.playoffs.semis) {
    if (!sm.involvesHogs) simOneAiPlayoffGame(sm);
  }

  // If Hogs didn't make the Top 4, sim the Final immediately and conclude season
  if (!top4.includes("hogs")) {
    advancePlayoffBracket(season);
  }
}

function advancePlayoffBracket(season) {
  const po = season.playoffs;
  if (!po) return;

  // Check if both semis are done and Final hasn't been created yet
  if (po.semis.every((s) => s.played) && !po.final) {
    po.final = buildPlayoffMatch("final", "final", po.semis[0].winnerId, po.semis[1].winnerId, season.standings);
    if (!po.final.involvesHogs) {
      simOneAiPlayoffGame(po.final);
    }
  }

  // Check if Final is complete
  if (po.final && po.final.played) {
    po.championId = po.final.winnerId;
    season.phase = "complete";
    if (po.championId === "hogs") {
      addBanner({
        seasonNumber: season.seasonNumber,
        title: `SEASON ${season.seasonNumber} CHAMPIONS`,
        year: new Date().getFullYear(),
        record: `${season.standings.hogs.w}-${season.standings.hogs.l}-${season.standings.hogs.otl}`,
      });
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

export function recordSeasonGameResult(season, gameIndex, hogsScore, oppScore, wentOT, wentSO) {
  if (season.phase === "regular") {
    const g = season.schedule[gameIndex];
    if (!g || g.played) return season;
    g.played = true;
    g.hogsScore = hogsScore;
    g.oppScore = oppScore;
    g.ot = !!wentOT;
    g.so = !!wentSO;

    applyMatchToTable(season.standings, season.headToHead, "hogs", g.opponentId, hogsScore, oppScore, wentOT || wentSO);
    simAiRound(season, [g.opponentId]);

    if (season.schedule.every((m) => m.played)) {
      startPlayoffs(season);
    }
    saveSeason(season);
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

    // If Hogs lost in the semifinal, sim the Final immediately
    advancePlayoffBracket(season);
    saveSeason(season);
    return season;
  }

  return season;
}
