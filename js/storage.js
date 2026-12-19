// localStorage persistence for Hogs Five
import { DEFAULT_LINEUP, HOGS_BY_ID, HOGS_CLUB, RINKS } from "./data.js";

const KEYS = {
  lineup: "hogs5_lineup_v2",
  season: "hogs5_season_v2",
  banners: "hogs5_banners_v2",
  skills: "hogs5_skills_v2",
  prefs: "hogs5_prefs_v2",
};

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota issues
  }
}

// --- Lineup ---
export function loadLineup() {
  const saved = readJSON(KEYS.lineup, null);
  if (!saved || !Array.isArray(saved.offense) || !Array.isArray(saved.defense)) {
    return structuredClone(DEFAULT_LINEUP);
  }
  const validOff = saved.offense.filter((id) => HOGS_BY_ID[id]?.role === "skater").slice(0, 3);
  const validDef = saved.defense.filter((id) => HOGS_BY_ID[id]?.role === "skater").slice(0, 2);
  if (validOff.length !== 3 || validDef.length !== 2) {
    return structuredClone(DEFAULT_LINEUP);
  }
  return {
    offense: validOff,
    defense: validDef,
    goalie: HOGS_BY_ID[saved.goalie]?.role === "goalie" ? saved.goalie : DEFAULT_LINEUP.goalie,
  };
}

export function saveLineup(lineup) {
  writeJSON(KEYS.lineup, lineup);
}

// --- Preferences ---
export function loadPrefs() {
  return {
    difficulty: "A",
    muted: false,
    rinkId: "sportsplex",
    ...readJSON(KEYS.prefs, {}),
  };
}

export function savePrefs(prefs) {
  writeJSON(KEYS.prefs, prefs);
}

// --- Championship Banners ---
export function loadBanners() {
  return readJSON(KEYS.banners, []);
}

export function addBanner(banner) {
  const list = loadBanners();
  list.push(banner);
  writeJSON(KEYS.banners, list);
  return list;
}

// --- Skills Records (Cones 1..10 & Zamboni) ---
export function loadSkillsRecords() {
  return {
    cones: {}, // { "1": bestMs, ... }
    zamboniBestMs: null,
    shootoutWins: 0,
    ...readJSON(KEYS.skills, {}),
  };
}

export function recordConesTime(courseNum, ms) {
  const rec = loadSkillsRecords();
  const key = String(courseNum);
  const prev = rec.cones[key];
  const isBest = !prev || ms < prev;
  if (isBest) {
    rec.cones[key] = Math.round(ms);
    writeJSON(KEYS.skills, rec);
  }
  return { isBest, bestMs: rec.cones[key], records: rec };
}

export function recordZamboniTime(ms) {
  const rec = loadSkillsRecords();
  const isBest = !rec.zamboniBestMs || ms < rec.zamboniBestMs;
  if (isBest) {
    rec.zamboniBestMs = Math.round(ms);
    writeJSON(KEYS.skills, rec);
  }
  return { isBest, bestMs: rec.zamboniBestMs, records: rec };
}

export function recordShootoutWin() {
  const rec = loadSkillsRecords();
  rec.shootoutWins = (rec.shootoutWins || 0) + 1;
  writeJSON(KEYS.skills, rec);
  return rec;
}

// --- Season & Playoffs ---
export function createFreshSeason(seasonNumber = 1) {
  const clubs = [
    { id: HOGS_CLUB.id, name: HOGS_CLUB.name, shortName: HOGS_CLUB.shortName },
    ...RINKS.map((r) => ({ id: r.opponent.id, name: r.opponent.name, shortName: r.opponent.shortName })),
  ];
  const standings = {};
  for (const c of clubs) {
    standings[c.id] = {
      id: c.id,
      name: c.name,
      shortName: c.shortName,
      gp: 0, w: 0, l: 0, otl: 0, pts: 0, gf: 0, ga: 0,
    };
  }
  // 6-game regular season: 1 game at each of the 6 rinks against its bound opponent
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
    phase: "regular", // "regular" | "playoffs" | "complete"
    schedule,
    standings,
    headToHead: {}, // key "a|b" -> points earned by a vs b
    playoffs: null, // { teams: [id...], matches: [...], standings: {...}, championId: null }
  };
}

export function loadSeason() {
  const saved = readJSON(KEYS.season, null);
  if (!saved || !saved.schedule || !saved.standings) {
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

// Exact tiebreaker order:
// 1. Points
// 2. Head-to-head
// 3. Goal difference
// 4. Goals scored
// 5. Club id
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
  let ptsA = 0, ptsB = 0;
  if (scoreA > scoreB) {
    a.w++; ptsA = 2;
    if (wentOT) { b.otl++; ptsB = 1; } else { b.l++; }
  } else {
    b.w++; ptsB = 2;
    if (wentOT) { a.otl++; ptsA = 1; } else { a.l++; }
  }
  a.pts += ptsA;
  b.pts += ptsB;
  const kAB = `${teamA}|${teamB}`;
  const kBA = `${teamB}|${teamA}`;
  h2h[kAB] = (h2h[kAB] || 0) + ptsA;
  h2h[kBA] = (h2h[kBA] || 0) + ptsB;
}

// Simulate AI vs AI games on each matchday so standings feel alive
function simAiRegularRound(season, roundIdx) {
  const aiIds = RINKS.map((r) => r.opponent.id).filter((id) => id !== season.schedule[roundIdx].opponentId);
  // Pair up the remaining 5 AI clubs (2 games per round)
  for (let i = 0; i + 1 < aiIds.length; i += 2) {
    const t1 = aiIds[(i + roundIdx) % aiIds.length];
    const t2 = aiIds[(i + 1 + roundIdx) % aiIds.length];
    if (t1 === t2) continue;
    let s1 = Math.floor(Math.random() * 5);
    let s2 = Math.floor(Math.random() * 5);
    let ot = false;
    if (s1 === s2) {
      ot = true;
      if (Math.random() < 0.5) s1++; else s2++;
    }
    applyMatchToTable(season.standings, season.headToHead, t1, t2, s1, s2, ot);
  }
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
    simAiRegularRound(season, gameIndex);

    const allDone = season.schedule.every((m) => m.played);
    if (allDone) {
      const sorted = sortStandings(season.standings, season.headToHead);
      const top4 = sorted.slice(0, 4).map((t) => t.id);
      const pStandings = {};
      for (const id of top4) {
        const base = season.standings[id];
        pStandings[id] = { id, name: base.name, shortName: base.shortName, gp: 0, w: 0, l: 0, otl: 0, pts: 0, gf: 0, ga: 0 };
      }
      // Round-robin: every pair plays once (6 total matches)
      const matches = [];
      let mIdx = 0;
      for (let i = 0; i < top4.length; i++) {
        for (let j = i + 1; j < top4.length; j++) {
          const teamA = top4[i];
          const teamB = top4[j];
          const oppId = teamA === "hogs" ? teamB : teamB === "hogs" ? teamA : teamB;
          const rink = RINKS.find((r) => r.opponent.id === oppId) || RINKS[0];
          matches.push({
            matchIndex: mIdx++,
            teamA,
            teamB,
            rinkId: rink.id,
            involvesHogs: teamA === "hogs" || teamB === "hogs",
            played: false,
            scoreA: null,
            scoreB: null,
            ot: false,
          });
        }
      }
      season.phase = "playoffs";
      season.playoffs = {
        teams: top4,
        hogsQualified: top4.includes("hogs"),
        matches,
        standings: pStandings,
        headToHead: {},
        championId: null,
      };
      // If Hogs didn't qualify, sim all playoff matches immediately
      if (!season.playoffs.hogsQualified) {
        finishRemainingAiPlayoffs(season);
      }
    }
    saveSeason(season);
    return season;
  }

  if (season.phase === "playoffs" && season.playoffs) {
    const m = season.playoffs.matches[gameIndex];
    if (!m || m.played) return season;
    m.played = true;
    if (m.teamA === "hogs") {
      m.scoreA = hogsScore;
      m.scoreB = oppScore;
    } else {
      m.scoreA = oppScore;
      m.scoreB = hogsScore;
    }
    m.ot = !!(wentOT || wentSO);
    applyMatchToTable(season.playoffs.standings, season.playoffs.headToHead, m.teamA, m.teamB, m.scoreA, m.scoreB, m.ot);

    // Sim one unplayed AI-only playoff match alongside each user playoff game
    const aiMatch = season.playoffs.matches.find((pm) => !pm.played && !pm.involvesHogs);
    if (aiMatch) {
      let sA = Math.floor(Math.random() * 5);
      let sB = Math.floor(Math.random() * 5);
      let ot = false;
      if (sA === sB) { ot = true; if (Math.random() < 0.5) sA++; else sB++; }
      aiMatch.played = true;
      aiMatch.scoreA = sA;
      aiMatch.scoreB = sB;
      aiMatch.ot = ot;
      applyMatchToTable(season.playoffs.standings, season.playoffs.headToHead, aiMatch.teamA, aiMatch.teamB, sA, sB, ot);
    }

    // If all Hogs playoff games are done, sim any leftover AI playoff matches
    const hogsLeft = season.playoffs.matches.some((pm) => !pm.played && pm.involvesHogs);
    if (!hogsLeft) {
      finishRemainingAiPlayoffs(season);
    }
    saveSeason(season);
    return season;
  }
  return season;
}

function finishRemainingAiPlayoffs(season) {
  const po = season.playoffs;
  for (const pm of po.matches) {
    if (pm.played) continue;
    let sA = Math.floor(Math.random() * 5);
    let sB = Math.floor(Math.random() * 5);
    let ot = false;
    if (sA === sB) { ot = true; if (Math.random() < 0.5) sA++; else sB++; }
    pm.played = true;
    pm.scoreA = sA;
    pm.scoreB = sB;
    pm.ot = ot;
    applyMatchToTable(po.standings, po.headToHead, pm.teamA, pm.teamB, sA, sB, ot);
  }
  const ranked = sortStandings(po.standings, po.headToHead);
  po.championId = ranked[0]?.id || null;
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
