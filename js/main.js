// Hogs Five — UI Router, Controls (Mobile Analog Stick + 4 Xbox Buttons + Zamboni Wheel + Keyboard), Loop
import { DIFFICULTIES, HOGS_BY_ID, HOGS_ROSTER, RINK_BY_ID, RINKS } from "./data.js";
import { sound } from "./audio.js";
import {
  loadBanners,
  loadLineup,
  loadPrefs,
  loadSeason,
  loadSkillsRecords,
  recordConesTime,
  recordSeasonGameResult,
  recordShootoutWin,
  recordZamboniTime,
  resetSeason,
  saveLineup,
  savePrefs,
  sortStandings,
} from "./storage.js";
import { HogsSim } from "./sim.js";
import { drawGame } from "./draw.js";

const $ = (id) => document.getElementById(id);

const state = {
  screen: "splash",
  prefs: loadPrefs(),
  lineup: loadLineup(),
  season: loadSeason(),
  banners: loadBanners(),
  skillsRecords: loadSkillsRecords(),
  selectedSkillsSkaterId: "benjamin47",
  selectedConesCourse: 1,
  swapPick: null, // for tap-to-swap in Lineup
  activeSeasonGameIndex: null,
  sim: null,
  rafId: null,
  lastFrameAt: 0,
};

sound.setMuted(state.prefs.muted);

function formatMs(ms) {
  if (ms == null) return "—";
  const sec = ms / 1000;
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(2).padStart(5, "0");
  return m > 0 ? `${m}:${s}` : `${s}s`;
}

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = String(s % 60).padStart(2, "0");
  return `${m}:${r}`;
}

// =========================================================================
// SCREEN ROUTING
// =========================================================================
function showScreen(name) {
  state.screen = name;
  document.querySelectorAll(".screen").forEach((el) => el.classList.remove("screen-active"));
  const target = $(`screen-${name}`);
  if (target) target.classList.add("screen-active");

  if (name !== "game") stopLoop();
  if (name === "menu") renderMenu();
  if (name === "quick") renderQuickSetup();
  if (name === "season") renderSeason();
  if (name === "lineup") renderLineup();
  if (name === "skills") renderSkills();
}

function renderMenu() {
  state.banners = loadBanners();
  $("btn-menu-mute").textContent = state.prefs.muted ? "SFX: OFF" : "SFX: ON";
  $("menu-banner-count").textContent =
    state.banners.length > 0
      ? `🏆 ${state.banners.length} Championship Banner${state.banners.length > 1 ? "s" : ""} hanging at Sportsplex`
      : "Triangle Youth Hockey • Top-Down 5v5 Arcade";
}

function renderDifficultyPills(containerId) {
  const el = $(containerId);
  el.innerHTML = "";
  for (const key of Object.keys(DIFFICULTIES)) {
    const b = document.createElement("button");
    b.className = `pill ${state.prefs.difficulty === key ? "active" : ""}`;
    b.textContent = key;
    b.onclick = () => {
      state.prefs.difficulty = key;
      savePrefs(state.prefs);
      renderDifficultyPills(containerId);
    };
    el.appendChild(b);
  }
}

// =========================================================================
// QUICK GAME SETUP
// =========================================================================
function renderQuickSetup() {
  renderDifficultyPills("quick-diff-row");
  const list = $("quick-rink-list");
  list.innerHTML = "";
  for (const r of RINKS) {
    const card = document.createElement("button");
    card.className = `rink-card ${state.prefs.rinkId === r.id ? "selected" : ""}`;
    card.innerHTML = `
      <div class="rink-name">${r.name}</div>
      <div class="rink-opp">vs ${r.opponent.name}</div>
      <div class="rink-desc">${r.description}</div>
    `;
    card.onclick = () => {
      state.prefs.rinkId = r.id;
      savePrefs(state.prefs);
      renderQuickSetup();
    };
    list.appendChild(card);
  }
}

// =========================================================================
// SEASON & PLAYOFFS
// =========================================================================
function renderSeason() {
  state.season = loadSeason();
  const s = state.season;
  $("season-title").textContent = `Season ${s.seasonNumber}`;
  renderDifficultyPills("season-diff-row");

  const champBox = $("season-champion-box");
  const nextBox = $("season-next-box");

  if (s.phase === "complete" && s.playoffs) {
    const champId = s.playoffs.championId;
    const champName = s.standings[champId]?.name || champId;
    champBox.classList.remove("hidden");
    const starters = [...state.lineup.offense, ...state.lineup.defense, state.lineup.goalie]
      .map((id) => HOGS_BY_ID[id])
      .filter(Boolean);
    champBox.innerHTML = `
      <div class="champ-trophy">🏆</div>
      <h4>${champId === "hogs" ? "HILLSBOROUGH HOGS BLACK ARE CHAMPIONS!" : `${champName} Won the Championship`}</h4>
      <div class="champ-banner-box">SEASON ${s.seasonNumber} CHAMPIONS • ${champName.toUpperCase()}</div>
      ${champId === "hogs" ? `
        <p class="muted">Banner hung in the rafters at Orange County Sportsplex!</p>
        <div class="champ-pose-row">
          ${starters.map((p) => `<span class="champ-player-badge">#${p.number} ${p.name}</span>`).join("")}
        </div>
      ` : ""}
    `;
    nextBox.innerHTML = `<p class="muted">Season ${s.seasonNumber} is complete. Tap <strong>New Season</strong> above to start fresh.</p>`;
  } else {
    champBox.classList.add("hidden");
    if (s.phase === "regular") {
      const nextGame = s.schedule.find((g) => !g.played);
      const rink = nextGame ? RINK_BY_ID[nextGame.rinkId] : null;
      nextBox.innerHTML = nextGame && rink
        ? `<h4>Next Regular Season Game (${nextGame.gameIndex + 1}/6)</h4>
           <p style="margin:0 0 10px;"><strong>${rink.name}</strong> vs <strong>${rink.opponent.name}</strong></p>
           <button id="btn-play-season-next" class="btn btn-primary btn-lg">Play Game ${nextGame.gameIndex + 1}</button>`
        : "";
      const btn = $("btn-play-season-next");
      if (btn && nextGame) {
        btn.onclick = () => {
          state.activeSeasonGameIndex = nextGame.gameIndex;
          launchGame({ mode: "season", rinkId: nextGame.rinkId });
        };
      }
    } else if (s.phase === "playoffs" && s.playoffs) {
      const nextPo = s.playoffs.matches.find((m) => !m.played && m.involvesHogs);
      const rink = nextPo ? RINK_BY_ID[nextPo.rinkId] : null;
      nextBox.innerHTML = nextPo && rink
        ? `<h4>Top-4 Round-Robin Playoffs</h4>
           <p style="margin:0 0 10px;"><strong>${rink.name}</strong> vs <strong>${rink.opponent.name}</strong></p>
           <button id="btn-play-season-next" class="btn btn-primary btn-lg">Play Playoff Game</button>`
        : "";
      const btn = $("btn-play-season-next");
      if (btn && nextPo) {
        btn.onclick = () => {
          state.activeSeasonGameIndex = nextPo.matchIndex;
          launchGame({ mode: "season", rinkId: nextPo.rinkId });
        };
      }
    }
  }

  // Standings table (sorted with exact tiebreaker order)
  const usePo = s.phase !== "regular" && s.playoffs;
  $("season-table-heading").textContent = usePo ? "Playoff Round-Robin Standings (Top 4)" : "Regular Season Standings (Top 4 Make Playoffs)";
  const rows = usePo
    ? sortStandings(s.playoffs.standings, s.playoffs.headToHead)
    : sortStandings(s.standings, s.headToHead);

  $("season-standings").innerHTML = `
    <table class="standings-table">
      <thead><tr><th>#</th><th>Team</th><th>GP</th><th>W</th><th>L</th><th>OTL</th><th>PTS</th><th>GD</th><th>GF</th></tr></thead>
      <tbody>
        ${rows.map((r, i) => `
          <tr class="${r.id === "hogs" ? "is-hogs" : ""}">
            <td>${i + 1}</td>
            <td>${r.shortName}</td>
            <td>${r.gp}</td><td>${r.w}</td><td>${r.l}</td><td>${r.otl}</td>
            <td><strong>${r.pts}</strong></td>
            <td>${r.gf - r.ga >= 0 ? "+" : ""}${r.gf - r.ga}</td>
            <td>${r.gf}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

  // Schedule list
  $("season-sched-heading").textContent = usePo ? "Playoff Matches" : "6-Game Regular Season Slate";
  if (usePo) {
    $("season-schedule").innerHTML = s.playoffs.matches.map((m) => {
      const aName = s.standings[m.teamA]?.shortName || m.teamA;
      const bName = s.standings[m.teamB]?.shortName || m.teamB;
      const res = m.played ? `${m.scoreA} - ${m.scoreB}${m.ot ? " (OT)" : ""}` : "Upcoming";
      return `<div class="sched-row"><span>${aName} vs ${bName}</span><strong>${res}</strong></div>`;
    }).join("");
  } else {
    $("season-schedule").innerHTML = s.schedule.map((g) => {
      const rink = RINK_BY_ID[g.rinkId];
      const res = g.played ? `HOGS ${g.hogsScore} - ${g.oppScore}${g.so ? " (SO)" : g.ot ? " (OT)" : ""}` : "Upcoming";
      return `<div class="sched-row"><span>G${g.gameIndex + 1}: ${rink.shortName} vs ${rink.opponent.shortName}</span><strong>${res}</strong></div>`;
    }).join("");
  }
}

// =========================================================================
// LINEUP / LOCKER (DRAG-AND-DROP + TAP-TO-SWAP — ZERO NUMERIC STATS!)
// =========================================================================
function renderLineup() {
  const activeIds = new Set([...state.lineup.offense, ...state.lineup.defense, state.lineup.goalie]);
  const benchSkaters = HOGS_ROSTER.filter((p) => p.role === "skater" && !activeIds.has(p.id));

  const makeCard = (playerId, loc) => {
    const p = HOGS_BY_ID[playerId];
    const div = document.createElement("div");
    div.className = "player-card";
    div.draggable = p.role === "skater";
    if (state.swapPick && state.swapPick.playerId === playerId) div.classList.add("selected-swap");

    const pantsSwatch = p.pants === "red" ? "#d42027" : "#14161b";
    div.innerHTML = `
      <div class="player-num">#${p.number}</div>
      <div class="player-name">${p.name}</div>
      <div class="player-dots" title="Helmet &amp; Pants">
        <span class="dot-swatch" style="background:${p.helmet}"></span>
        <span class="dot-swatch" style="background:${pantsSwatch}"></span>
      </div>
    `;

    if (p.role === "skater") {
      // Tap-to-swap (mobile friendly)
      div.onclick = () => {
        if (!state.swapPick) {
          state.swapPick = { playerId, loc };
          renderLineup();
        } else if (state.swapPick.playerId === playerId) {
          state.swapPick = null;
          renderLineup();
        } else {
          swapLineupPlayers(state.swapPick, { playerId, loc });
          state.swapPick = null;
          renderLineup();
        }
      };

      // Drag-and-drop (desktop / touch-drag)
      div.ondragstart = (e) => {
        e.dataTransfer.setData("text/plain", JSON.stringify({ playerId, loc }));
      };
      div.ondragover = (e) => { e.preventDefault(); div.classList.add("drag-over"); };
      div.ondragleave = () => div.classList.remove("drag-over");
      div.ondrop = (e) => {
        e.preventDefault();
        div.classList.remove("drag-over");
        try {
          const src = JSON.parse(e.dataTransfer.getData("text/plain"));
          if (src.playerId !== playerId) {
            swapLineupPlayers(src, { playerId, loc });
            state.swapPick = null;
            renderLineup();
          }
        } catch {}
      };
    }
    return div;
  };

  const offEl = $("lineup-offense");
  const defEl = $("lineup-defense");
  const gEl = $("lineup-goalie");
  const benchEl = $("lineup-bench");
  offEl.innerHTML = ""; defEl.innerHTML = ""; gEl.innerHTML = ""; benchEl.innerHTML = "";

  state.lineup.offense.forEach((id, idx) => offEl.appendChild(makeCard(id, { group: "offense", idx })));
  state.lineup.defense.forEach((id, idx) => defEl.appendChild(makeCard(id, { group: "defense", idx })));
  gEl.appendChild(makeCard(state.lineup.goalie, { group: "goalie", idx: 0 }));
  benchSkaters.forEach((p) => benchEl.appendChild(makeCard(p.id, { group: "bench", idx: -1 })));
}

function swapLineupPlayers(a, b) {
  const setSlot = (loc, id) => {
    if (loc.group === "offense") state.lineup.offense[loc.idx] = id;
    if (loc.group === "defense") state.lineup.defense[loc.idx] = id;
  };
  if (a.loc.group !== "bench" && b.loc.group !== "bench") {
    setSlot(a.loc, b.playerId);
    setSlot(b.loc, a.playerId);
  } else if (a.loc.group !== "bench" && b.loc.group === "bench") {
    setSlot(a.loc, b.playerId);
  } else if (a.loc.group === "bench" && b.loc.group !== "bench") {
    setSlot(b.loc, a.playerId);
  }
  saveLineup(state.lineup);
}

// =========================================================================
// SKILLS HUB
// =========================================================================
function renderSkills() {
  state.skillsRecords = loadSkillsRecords();
  const chips = $("skills-skater-list");
  chips.innerHTML = "";
  for (const p of HOGS_ROSTER) {
    if (p.role !== "skater") continue;
    const b = document.createElement("button");
    b.className = `skater-chip ${state.selectedSkillsSkaterId === p.id ? "active" : ""}`;
    b.textContent = `#${p.number} ${p.name}`;
    b.onclick = () => {
      state.selectedSkillsSkaterId = p.id;
      renderSkills();
    };
    chips.appendChild(b);
  }

  $("skills-so-rec").textContent = `Shootout Wins: ${state.skillsRecords.shootoutWins || 0}`;

  const courseRow = $("cones-course-row");
  courseRow.innerHTML = "";
  for (let i = 1; i <= 10; i++) {
    const b = document.createElement("button");
    b.className = `course-btn ${state.selectedConesCourse === i ? "active" : ""}`;
    b.textContent = String(i);
    b.onclick = () => {
      state.selectedConesCourse = i;
      renderSkills();
    };
    courseRow.appendChild(b);
  }
  const bestCone = state.skillsRecords.cones[String(state.selectedConesCourse)];
  $("skills-cones-rec").textContent = `Course ${state.selectedConesCourse} Best: ${formatMs(bestCone)}`;
  $("skills-zam-rec").textContent = `Best 100% Clear: ${formatMs(state.skillsRecords.zamboniBestMs)}`;
}

// =========================================================================
// LAUNCH GAME & MAIN LOOP
// =========================================================================
function launchGame(opts) {
  sound.unlock();
  state.banners = loadBanners();
  $("overlay-pause").classList.add("hidden");
  $("overlay-summary").classList.add("hidden");

  const sim = new HogsSim({
    mode: opts.mode,
    rinkId: opts.rinkId || state.prefs.rinkId,
    difficulty: state.prefs.difficulty,
    lineup: state.lineup,
    selectedSkaterId: state.selectedSkillsSkaterId,
    conesCourseNum: state.selectedConesCourse,
    banners: state.banners,
    onFinish: (result) => handleGameFinish(result),
  });
  state.sim = sim;
  showScreen("game");
  configureControlsForMode(opts.mode);
  resizeCanvas();
  startLoop();
}

function configureControlsForMode(mode) {
  const isZam = mode === "skills_zamboni";
  $("controls-hockey").classList.toggle("hidden", isZam);
  $("controls-zamboni").classList.toggle("hidden", !isZam);

  const isCones = mode === "skills_cones";
  const isSO = mode === "skills_shootout";
  $("btn-shoot").classList.toggle("hidden", isCones);
  $("btn-pass").classList.toggle("hidden", isCones || isSO);
  $("btn-hit").classList.toggle("hidden", isCones || isSO);
  $("btn-switch").classList.toggle("hidden", isCones || isSO);
}

function resizeCanvas() {
  const canvas = $("game-canvas");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener("resize", () => { if (state.screen === "game") resizeCanvas(); });

function startLoop() {
  stopLoop();
  state.lastFrameAt = performance.now();
  const tick = (now) => {
    const dt = (now - state.lastFrameAt) / 1000;
    state.lastFrameAt = now;
    if (state.sim) {
      applyKeyboardToSim(dt);
      state.sim.step(dt);
      const canvas = $("game-canvas");
      const ctx = canvas.getContext("2d");
      drawGame(ctx, canvas, state.sim);
      updateHud(state.sim);
    }
    state.rafId = requestAnimationFrame(tick);
  };
  state.rafId = requestAnimationFrame(tick);
}

function stopLoop() {
  if (state.rafId) cancelAnimationFrame(state.rafId);
  state.rafId = null;
}

function updateHud(sim) {
  $("btn-game-mute").textContent = state.prefs.muted ? "🔇" : "🔊";

  if (sim.mode === "skills_zamboni") {
    const z = sim.zamboni;
    $("hud-left").innerHTML = `ZAMBONI #${z.jerseyNumber}`;
    $("hud-center").innerHTML = `CLEARED: ${z.pctCleared.toFixed(1)}% • ${formatMs(z.timeMs)}`;
  } else if (sim.mode === "skills_cones") {
    $("hud-left").innerHTML = `COURSE ${sim.conesCourseNum}`;
    $("hud-center").innerHTML = `CONES ${sim.conesNextIdx}/${sim.cones.length} • ${formatMs(sim.conesTimeMs)}`;
  } else if (sim.phase === "shootout") {
    const so = sim.shootout;
    $("hud-left").innerHTML = `HOGS ${so.hogsGoals} - ${so.oppGoals} ${sim.rink.opponent.shortName}`;
    $("hud-center").innerHTML = `SHOOTOUT RD ${so.round} • ${so.turn === "hogs" ? "YOUR SHOT" : "DEFEND"}`;
  } else {
    const perLabel = sim.period <= 3 ? `P${sim.period}` : sim.period === 4 ? "OT" : "SO";
    const ctrl = sim.skaters.find((s) => s.id === sim.controlledId);
    const stamPct = ctrl ? Math.round(ctrl.stamina * 100) : 100;
    const stamColor = stamPct < 25 ? "#ef4444" : stamPct < 55 ? "#f59e0b" : "#22c55e";
    $("hud-left").innerHTML = `HOGS ${sim.score.hogs} - ${sim.score.opp} ${sim.rink.opponent.shortName}`;
    $("hud-center").innerHTML = `${perLabel} ${formatClock(sim.clock)} ${ctrl ? `• #${ctrl.number} <span class="hud-stamina-wrap"><span class="hud-stamina-fill" style="width:${stamPct}%;background:${stamColor}"></span></span>` : ""}`;
  }

  // Charge ring around red Shoot button
  const ctrl = sim.skaters?.find((s) => s.id === sim.controlledId);
  const charge = ctrl ? ctrl.charge : 0;
  const ring = $("charge-ring");
  if (ring) {
    const circ = 276.46;
    ring.style.strokeDashoffset = String(circ * (1 - charge));
    ring.classList.toggle("blue-spark", !!(ctrl && ctrl.blueSparkActive));
  }

  // Center Banner
  const bEl = $("game-banner");
  if (sim.bannerTimer > 0 && sim.bannerText) {
    bEl.classList.remove("hidden");
    $("game-banner-title").textContent = sim.bannerText;
    $("game-banner-sub").textContent = sim.bannerSub || "";
  } else {
    bEl.classList.add("hidden");
  }
}

function handleGameFinish(res) {
  const modal = $("overlay-summary");
  const title = $("summary-title");
  const body = $("summary-body");
  const actions = $("summary-actions");
  actions.innerHTML = "";

  if (res.mode === "quick" || res.mode === "season") {
    const won = res.hogsScore > res.oppScore;
    const suffix = res.wentSO ? " (SO)" : res.wentOT ? " (OT)" : "";
    title.textContent = won ? `HOGS WIN!${suffix}` : `FINAL${suffix}`;
    body.innerHTML = `
      <p style="font-size:20px;font-weight:900;margin:0 0 8px;">HOGS ${res.hogsScore} - ${res.oppScore} ${RINK_BY_ID[res.rinkId].opponent.shortName}</p>
      <p class="muted">Shots: ${res.shots.hogs} - ${res.shots.opp} • Hits: ${res.hits.hogs} - ${res.hits.opp}</p>
    `;
    if (res.mode === "season" && state.activeSeasonGameIndex !== null) {
      state.season = recordSeasonGameResult(state.season, state.activeSeasonGameIndex, res.hogsScore, res.oppScore, res.wentOT, res.wentSO);
      state.activeSeasonGameIndex = null;
      const btn = document.createElement("button");
      btn.className = "btn btn-primary";
      btn.textContent = "Back to Season";
      btn.onclick = () => showScreen("season");
      actions.appendChild(btn);
    } else {
      const btnRematch = document.createElement("button");
      btnRematch.className = "btn btn-primary";
      btnRematch.textContent = "Play Again";
      btnRematch.onclick = () => launchGame({ mode: "quick", rinkId: res.rinkId });
      const btnMenu = document.createElement("button");
      btnMenu.className = "btn btn-ghost";
      btnMenu.textContent = "Main Menu";
      btnMenu.onclick = () => showScreen("menu");
      actions.append(btnRematch, btnMenu);
    }
  } else if (res.mode === "skills_shootout") {
    if (res.hogsWon) recordShootoutWin();
    title.textContent = res.hogsWon ? "SHOOTOUT WINNER!" : "SHOOTOUT COMPLETE";
    body.innerHTML = `<p style="font-size:18px;font-weight:900;">HOGS ${res.hogsGoals} - ${res.oppGoals}</p>`;
    const btnAgain = document.createElement("button");
    btnAgain.className = "btn btn-primary"; btnAgain.textContent = "Shoot Again";
    btnAgain.onclick = () => launchGame({ mode: "skills_shootout" });
    const btnSkills = document.createElement("button");
    btnSkills.className = "btn btn-ghost"; btnSkills.textContent = "Skills Hub";
    btnSkills.onclick = () => showScreen("skills");
    actions.append(btnAgain, btnSkills);
  } else if (res.mode === "skills_cones") {
    const rec = recordConesTime(res.courseNum, res.timeMs);
    title.textContent = `COURSE ${res.courseNum} CLEARED!`;
    body.innerHTML = `
      <p style="font-size:20px;font-weight:900;">${formatMs(res.timeMs)}</p>
      <p class="rec-line">${rec.isBest ? "★ NEW BEST TIME!" : `Best: ${formatMs(rec.bestMs)}`}</p>
    `;
    if (res.courseNum < 10) {
      const btnNext = document.createElement("button");
      btnNext.className = "btn btn-primary"; btnNext.textContent = `Next: Course ${res.courseNum + 1}`;
      btnNext.onclick = () => { state.selectedConesCourse = res.courseNum + 1; launchGame({ mode: "skills_cones" }); };
      actions.appendChild(btnNext);
    }
    const btnSkills = document.createElement("button");
    btnSkills.className = "btn btn-ghost"; btnSkills.textContent = "Skills Hub";
    btnSkills.onclick = () => showScreen("skills");
    actions.appendChild(btnSkills);
  } else if (res.mode === "skills_zamboni") {
    const rec = recordZamboniTime(res.timeMs);
    title.textContent = "100% ICE CLEARED!";
    body.innerHTML = `
      <p style="font-size:20px;font-weight:900;">${formatMs(res.timeMs)}</p>
      <p class="rec-line">${rec.isBest ? "★ NEW BEST TIME!" : `Best: ${formatMs(rec.bestMs)}`}</p>
    `;
    const btnAgain = document.createElement("button");
    btnAgain.className = "btn btn-primary"; btnAgain.textContent = "Drive Again";
    btnAgain.onclick = () => launchGame({ mode: "skills_zamboni" });
    const btnSkills = document.createElement("button");
    btnSkills.className = "btn btn-ghost"; btnSkills.textContent = "Skills Hub";
    btnSkills.onclick = () => showScreen("skills");
    actions.append(btnAgain, btnSkills);
  }

  modal.classList.remove("hidden");
}

// =========================================================================
// INPUT: VIRTUAL ANALOG STICK + 4 XBOX BUTTONS + ZAMBONI WHEEL + KEYBOARD
// =========================================================================
const keys = new Set();
let stickPointerId = null;
let stickVec = { x: 0, y: 0 };
let wheelPointerId = null;
let wheelStartX = 0;
let wheelDragging = false;
let wheelValue = 0;

function markManualInput() {
  if (state.sim) state.sim.input.lastManualInputAt = state.sim.elapsed;
}

function applyKeyboardToSim(dt) {
  const sim = state.sim;
  if (!sim) return;

  let kx = 0, ky = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) kx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) kx += 1;
  if (keys.has("KeyW") || keys.has("ArrowUp")) ky -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) ky += 1;

  if (kx !== 0 || ky !== 0) {
    const l = Math.hypot(kx, ky) || 1;
    sim.input.moveX = kx / l;
    sim.input.moveY = ky / l;
    markManualInput();
  } else if (stickPointerId !== null) {
    sim.input.moveX = stickVec.x;
    sim.input.moveY = stickVec.y;
    markManualInput();
  } else {
    sim.input.moveX = 0;
    sim.input.moveY = 0;
  }

  // Zamboni steering wheel: snaps back to center when released!
  if (sim.mode === "skills_zamboni") {
    if (kx !== 0) {
      wheelValue = Math.max(-1, Math.min(1, wheelValue + kx * dt * 4.5));
    } else if (!wheelDragging) {
      // Snap smoothly back to center when released
      wheelValue *= Math.pow(0.002, dt);
      if (Math.abs(wheelValue) < 0.02) wheelValue = 0;
    }
    sim.input.wheelAngle = wheelValue;
    const wEl = $("zam-wheel");
    if (wEl) wEl.style.transform = `rotate(${(wheelValue * 75).toFixed(1)}deg)`;
  }
}

window.addEventListener("keydown", (e) => {
  if (state.screen !== "game" || !state.sim) return;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  sound.unlock();
  markManualInput();

  if (e.code === "Space" || e.code === "KeyJ") state.sim.input.shootHeld = true;
  if (e.code === "KeyK" || e.code === "ShiftLeft" || e.code === "ShiftRight") state.sim.input.passHeld = true;
  if (e.code === "KeyL" || e.code === "KeyE") state.sim.input.hitPressed = true;
  if (e.code === "KeyQ" || e.code === "Tab") state.sim.input.switchPressed = true;
  if (e.code === "KeyM") toggleMute();
  if (e.code === "Escape" || e.code === "KeyP") togglePause();
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (!state.sim) return;
  if (e.code === "Space" || e.code === "KeyJ") state.sim.input.shootHeld = false;
  if (e.code === "KeyK" || e.code === "ShiftLeft" || e.code === "ShiftRight") state.sim.input.passHeld = false;
});

// Virtual Analog Stick (touch + mouse pointer events)
function setupAnalogStick() {
  const zone = $("stick-zone");
  const knob = $("stick-knob");
  const maxR = 42;

  const updateStick = (clientX, clientY) => {
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    stickVec.x = dx / maxR;
    stickVec.y = dy / maxR;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    markManualInput();
  };

  zone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    stickPointerId = e.pointerId;
    zone.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  });
  zone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== stickPointerId) return;
    updateStick(e.clientX, e.clientY);
  });
  const endStick = (e) => {
    if (e.pointerId !== stickPointerId) return;
    stickPointerId = null;
    stickVec.x = 0; stickVec.y = 0;
    knob.style.transform = "translate(-50%, -50%)";
  };
  zone.addEventListener("pointerup", endStick);
  zone.addEventListener("pointercancel", endStick);
}

// 4 Xbox-Style Action Buttons
function setupActionButtons() {
  const bindHold = (id, field) => {
    const el = $(id);
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      sound.unlock();
      el.classList.add("pressed");
      if (state.sim) { state.sim.input[field] = true; markManualInput(); }
    });
    const up = () => {
      el.classList.remove("pressed");
      if (state.sim) state.sim.input[field] = false;
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
  };

  const bindTap = (id, field) => {
    const el = $(id);
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      sound.unlock();
      el.classList.add("pressed");
      if (state.sim) { state.sim.input[field] = true; markManualInput(); }
    });
    const up = () => el.classList.remove("pressed");
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  bindHold("btn-shoot", "shootHeld");
  bindHold("btn-pass", "passHeld");
  bindTap("btn-hit", "hitPressed");
  bindTap("btn-switch", "switchPressed");
}

// Zamboni Steering Wheel (snaps back to center when released!)
function setupZamboniWheel() {
  const wheel = $("zam-wheel");
  wheel.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    wheelPointerId = e.pointerId;
    wheelDragging = true;
    wheelStartX = e.clientX;
    wheel.setPointerCapture(e.pointerId);
  });
  wheel.addEventListener("pointermove", (e) => {
    if (e.pointerId !== wheelPointerId) return;
    wheelValue = Math.max(-1, Math.min(1, (e.clientX - wheelStartX) / 70));
  });
  const endWheel = (e) => {
    if (e.pointerId !== wheelPointerId) return;
    wheelPointerId = null;
    wheelDragging = false;
  };
  wheel.addEventListener("pointerup", endWheel);
  wheel.addEventListener("pointercancel", endWheel);
}

function toggleMute() {
  state.prefs.muted = !state.prefs.muted;
  savePrefs(state.prefs);
  sound.setMuted(state.prefs.muted);
  if (state.screen === "menu") renderMenu();
}

function togglePause() {
  if (!state.sim || state.sim.finished) return;
  state.sim.paused = !state.sim.paused;
  $("overlay-pause").classList.toggle("hidden", !state.sim.paused);
}

// =========================================================================
// WIRE UP BUTTONS & INIT
// =========================================================================
$("btn-start-game").onclick = () => { sound.unlock(); showScreen("menu"); };
$("btn-menu-mute").onclick = toggleMute;
$("nav-quick").onclick = () => showScreen("quick");
$("nav-season").onclick = () => showScreen("season");
$("nav-lineup").onclick = () => { state.swapPick = null; showScreen("lineup"); };
$("nav-skills").onclick = () => showScreen("skills");

document.querySelectorAll("[data-back]").forEach((btn) => {
  btn.onclick = () => showScreen(btn.getAttribute("data-back"));
});

$("btn-play-quick").onclick = () => launchGame({ mode: "quick", rinkId: state.prefs.rinkId });
$("btn-new-season").onclick = () => { state.season = resetSeason(); renderSeason(); };
$("btn-lineup-reset").onclick = () => {
  localStorage.removeItem("hogs5_lineup_v2");
  state.lineup = loadLineup();
  state.swapPick = null;
  renderLineup();
};
$("btn-play-shootout").onclick = () => launchGame({ mode: "skills_shootout", rinkId: "sportsplex" });
$("btn-play-cones").onclick = () => launchGame({ mode: "skills_cones", rinkId: "sportsplex" });
$("btn-play-zamboni").onclick = () => launchGame({ mode: "skills_zamboni", rinkId: "sportsplex" });

$("btn-game-mute").onclick = toggleMute;
$("btn-game-pause").onclick = togglePause;
$("btn-resume").onclick = togglePause;
$("btn-restart").onclick = () => {
  if (!state.sim) return;
  launchGame({ mode: state.sim.mode, rinkId: state.sim.rink.id });
};
$("btn-quit").onclick = () => {
  const m = state.sim?.mode;
  state.sim = null;
  if (m === "season") showScreen("season");
  else if (m?.startsWith("skills_")) showScreen("skills");
  else showScreen("menu");
};

setupAnalogStick();
setupActionButtons();
setupZamboniWheel();

// Lightweight verification hook
window.__HOGS5__ = {
  state,
  showScreen,
  launchGame,
  sortStandings,
  recordSeasonGameResult,
};
