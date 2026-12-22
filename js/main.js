// Hogs Five — UI Router, Controls (Mobile Analog Stick + 4 Xbox Buttons + Zamboni Wheel + Keyboard), Loop
import { DIFFICULTIES, HOGS_BY_ID, HOGS_ROSTER, RINK_BY_ID, RINKS } from "./data.js";
import { sound } from "./audio.js";
import {
  clearActiveGame,
  clearActiveGameForSlot,
  getActiveSlotId,
  getNextPlayoffMatchForHogs,
  getSlotSummaries,
  loadActiveGame,
  loadActiveSlot,
  loadBanners,
  loadLineup,
  loadPrefs,
  loadSeason,
  loadSkillsRecords,
  loadTeamPhoto,
  recordConesTime,
  recordSeasonGameResult,
  recordShootoutWin,
  recordZamboniTime,
  resetSeasonSlot,
  saveActiveGame,
  saveLineup,
  savePrefs,
  saveTeamPhoto,
  setActiveSlotId,
  sortStandings,
  startNextSeason,
} from "./storage.js";
import { HogsSim } from "./sim.js";
import { drawGame, registerCenterLogo } from "./draw.js";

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
  activeSlotId: getActiveSlotId(),
  confirmResetSlot: false,
  sim: null,
  rafId: null,
  lastFrameAt: 0,
  lastAutoSaveAt: 0,
  teamPhoto: loadTeamPhoto(),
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
  state.activeSlotId = getActiveSlotId();
  state.banners = loadBanners(state.activeSlotId);
  $("btn-menu-mute").textContent = state.prefs.muted ? "SFX: OFF" : "SFX: ON";
  $("menu-banner-count").textContent =
    state.banners.length > 0
      ? `🏆 ${state.banners.length} NCHL Championship Banner${state.banners.length > 1 ? "s" : ""} hanging at Sportsplex (Slot ${state.activeSlotId})`
      : "10-Team North Carolina Hockey League (NCHL) • NHL '95 Arcade";

  const resumeBox = $("menu-resume-box");
  const saved = loadActiveGame();
  if (resumeBox) {
    if (saved && RINK_BY_ID[saved.rinkId]) {
      const r = RINK_BY_ID[saved.rinkId];
      const perLabel = saved.phase === "shootout" ? "SO" : saved.period <= 3 ? `P${saved.period}` : saved.period === 4 ? "OT" : "SO";
      const slotTag = saved.mode === "season" && saved.slotId ? `Slot ${saved.slotId} S${saved.seasonNumber || 1} • ` : "";
      resumeBox.classList.remove("hidden");
      resumeBox.innerHTML = `
        <div class="resume-info">
          <div class="resume-title">SAVED GAME IN PROGRESS</div>
          <div class="resume-sub">${slotTag}HOGS ${saved.score?.hogs ?? 0} - ${saved.score?.opp ?? 0} ${r.opponent.shortName} • ${perLabel} ${formatClock(saved.clock ?? 0)} @ ${r.shortName}</div>
        </div>
        <div class="resume-actions">
          <button id="btn-resume-saved" class="btn btn-primary btn-sm">Resume Game</button>
          <button id="btn-discard-saved" class="btn btn-ghost btn-sm">Discard</button>
        </div>
      `;
      $("btn-resume-saved").onclick = () => {
        if (saved.mode === "season" && saved.slotId) {
          const slot = setActiveSlotId(saved.slotId);
          state.activeSlotId = slot.slotId;
          state.season = slot.season;
          if (saved.seasonNumber && Number(slot.seasonNumber) !== Number(saved.seasonNumber)) {
            clearActiveGame();
            renderMenu();
            return;
          }
        }
        state.activeSeasonGameIndex = saved.activeSeasonGameIndex ?? null;
        state.prefs.difficulty = saved.difficulty || state.prefs.difficulty;
        launchGame({ mode: saved.mode, rinkId: saved.rinkId, restoreSnapshot: saved });
      };
      $("btn-discard-saved").onclick = () => {
        clearActiveGame();
        renderMenu();
      };
    } else {
      resumeBox.classList.add("hidden");
      resumeBox.innerHTML = "";
    }
  }
}

const DIFFICULTY_ROW_IDS = ["quick-diff-row", "season-diff-row", "lineup-diff-row"];

// Re-render every difficulty row (Quick Game, Season, Lineup / Locker) so they always stay in sync.
function renderAllDifficultyPills() {
  for (const id of DIFFICULTY_ROW_IDS) {
    if ($(id)) renderDifficultyPills(id);
  }
}

function renderDifficultyPills(containerId) {
  const el = $(containerId);
  if (!el) return;
  el.innerHTML = "";
  for (const key of Object.keys(DIFFICULTIES)) {
    const b = document.createElement("button");
    b.className = `pill ${state.prefs.difficulty === key ? "active" : ""}`;
    b.textContent = key;
    b.onclick = () => {
      state.prefs.difficulty = key;
      savePrefs(state.prefs);
      renderAllDifficultyPills();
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
  const slot = loadActiveSlot();
  state.activeSlotId = slot.slotId;
  state.season = slot.season;
  state.banners = slot.championshipBanners || [];
  const s = state.season;
  const totalGames = s.schedule.length;

  $("season-title").textContent = `NCHL Season ${s.seasonNumber} • Slot ${slot.slotId}`;
  const resetBtn = $("btn-reset-slot");
  if (resetBtn) {
    resetBtn.textContent = state.confirmResetSlot ? `Confirm Reset Slot ${slot.slotId}?` : "Reset Slot";
  }

  // Render 3 Separate Save Slots
  const slotsEl = $("season-slots");
  if (slotsEl) {
    const summaries = getSlotSummaries();
    slotsEl.innerHTML = "";
    for (const sm of summaries) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `slot-card ${sm.isActive ? "active" : ""}`;
      card.dataset.slotId = String(sm.slotId);
      const statusText = !sm.started
        ? "Empty — New Career"
        : sm.phase === "complete"
          ? `Season ${sm.seasonNumber} Complete`
          : sm.phase === "playoffs"
            ? `S${sm.seasonNumber} • NCHL Playoffs`
            : `S${sm.seasonNumber} • ${sm.record.w}-${sm.record.l}-${sm.record.otl} (${sm.gamesPlayed}/${sm.totalGames})`;
      card.innerHTML = `
        <div class="slot-head">
          <span class="slot-name">${sm.name}</span>
          <span class="slot-badge">${sm.isActive ? "ACTIVE" : sm.started ? "RESUME" : "NEW"}</span>
        </div>
        <div class="slot-meta">${statusText}</div>
        <div class="slot-titles">🏆 ${sm.titlesWon} NCHL Title${sm.titlesWon === 1 ? "" : "s"} • Career ${sm.careerWins}-${sm.careerLosses}-${sm.careerTies}</div>
      `;
      card.onclick = () => {
        if (sm.slotId !== state.activeSlotId) {
          state.confirmResetSlot = false;
          setActiveSlotId(sm.slotId);
          state.activeSeasonGameIndex = null;
          renderSeason();
        }
      };
      slotsEl.appendChild(card);
    }
  }

  const careerEl = $("season-career-bar");
  if (careerEl) {
    const bannerChips = (slot.championshipBanners || []).map(
      (b) => `<span class="banner-chip">🏆 S${b.season} NCHL CHAMPS${b.record ? ` (${b.record})` : ""}</span>`
    ).join("");
    careerEl.innerHTML = `
      <div><strong>Slot ${slot.slotId} Career:</strong> ${slot.careerWins}W - ${slot.careerLosses}L - ${slot.careerTies}OTL • <strong>${slot.titlesWon}</strong> NCHL Title${slot.titlesWon === 1 ? "" : "s"}</div>
      ${bannerChips ? `<div class="banner-list-row">${bannerChips}</div>` : `<span class="muted">Win the NCHL Finals to hang banners in the Sportsplex rafters!</span>`}
    `;
  }

  renderDifficultyPills("season-diff-row");

  const champBox = $("season-champion-box");
  const nextBox = $("season-next-box");

  if (s.phase === "complete" && s.playoffs) {
    const champId = s.playoffs.championId;
    const champName = s.standings[champId]?.name || champId;
    const nextSeasonNum = Number(s.seasonNumber) + 1;
    champBox.classList.remove("hidden");
    const starters = [...state.lineup.offense, ...state.lineup.defense, state.lineup.goalie]
      .map((id) => HOGS_BY_ID[id])
      .filter(Boolean);
    const photoSrc = state.teamPhoto || "assets/nchl-championship-screen.png";
    const isCustomPhoto = !!state.teamPhoto;
    champBox.innerHTML = `
      <div class="champ-trophy">🏆</div>
      <h4>${champId === "hogs" ? "HILLSBOROUGH HOGS BLACK ARE NCHL CHAMPIONS!" : `${champName} Won the NCHL Championship`}</h4>
      <div class="champ-banner-box">SEASON ${s.seasonNumber} NCHL CHAMPIONS • ${champName.toUpperCase()}</div>
      ${champId === "hogs" ? `
        <div class="champ-photo-frame">
          <img src="${photoSrc}" alt="NCHL Championship Celebration" />
          <div style="margin-top:8px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <label class="btn btn-ghost btn-sm" style="cursor:pointer;">
              ${isCustomPhoto ? "Change Team Photo" : "Upload Custom Team Photo"}
              <input id="input-team-photo" type="file" accept="image/*" style="display:none;" />
            </label>
            ${isCustomPhoto ? `<button id="btn-reset-team-photo" class="btn btn-ghost btn-sm">Use Default NCHL Art</button>` : ""}
          </div>
        </div>
        <p class="muted">S${s.seasonNumber} NCHL Championship banner hung permanently in the rafters at Orange County Sportsplex!</p>
        <div class="champ-pose-row">
          ${starters.map((p) => `<span class="champ-player-badge">#${p.number} ${p.name}</span>`).join("")}
        </div>
      ` : ""}
      <div style="margin-top:14px;">
        <button id="btn-start-next-season-champ" class="btn btn-primary btn-lg">Start Season ${nextSeasonNum}</button>
      </div>
    `;
    const photoInput = $("input-team-photo");
    if (photoInput) {
      photoInput.onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          state.teamPhoto = String(reader.result || "");
          saveTeamPhoto(state.teamPhoto);
          renderSeason();
        };
        reader.readAsDataURL(file);
      };
    }
    const resetPhotoBtn = $("btn-reset-team-photo");
    if (resetPhotoBtn) {
      resetPhotoBtn.onclick = () => {
        state.teamPhoto = null;
        saveTeamPhoto(null);
        renderSeason();
      };
    }
    const goNextSeason = () => {
      state.confirmResetSlot = false;
      const res = startNextSeason(state.activeSlotId);
      state.season = res.season;
      state.banners = res.slot.championshipBanners;
      renderSeason();
    };
    const champNextBtn = $("btn-start-next-season-champ");
    if (champNextBtn) champNextBtn.onclick = goNextSeason;

    nextBox.innerHTML = `
      <h4>Season ${s.seasonNumber} Complete</h4>
      <p class="muted" style="margin:0 0 10px;">Your NCHL championship banners and career record carry forward into Season ${nextSeasonNum}!</p>
      <button id="btn-start-next-season" class="btn btn-primary btn-lg">Start Season ${nextSeasonNum}</button>
    `;
    const nextBtn = $("btn-start-next-season");
    if (nextBtn) nextBtn.onclick = goNextSeason;
  } else {
    champBox.classList.add("hidden");
    if (s.phase === "regular") {
      const nextGame = s.schedule.find((g) => !g.played);
      const rink = nextGame ? RINK_BY_ID[nextGame.rinkId] : null;
      nextBox.innerHTML = nextGame && rink
        ? `<h4>Next NCHL Regular Season Game (${nextGame.gameIndex + 1}/${totalGames})</h4>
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
      const nextPo = getNextPlayoffMatchForHogs(s);
      const rink = nextPo ? RINK_BY_ID[nextPo.rinkId] : null;
      const roundLabel = nextPo?.round === "final" ? "NCHL Championship Final" : "NCHL Playoff Semifinal";
      nextBox.innerHTML = nextPo && rink
        ? `<h4>NCHL Top-4 Playoffs — ${roundLabel}</h4>
           <p style="margin:0 0 10px;"><strong>${rink.name}</strong> vs <strong>${rink.opponent.name}</strong></p>
           <button id="btn-play-season-next" class="btn btn-primary btn-lg">Play ${roundLabel}</button>`
        : "";
      const btn = $("btn-play-season-next");
      if (btn && nextPo) {
        btn.onclick = () => {
          state.activeSeasonGameIndex = nextPo.id;
          launchGame({ mode: "season", rinkId: nextPo.rinkId });
        };
      }
    }
  }

  // Regular season 10-team standings table (always visible; W=2, OTL=1, L=0)
  $("season-table-heading").textContent = "NCHL 10-Team Standings (W=2 • OTL=1 • Top 4 Make Playoffs)";
  const rows = sortStandings(s.standings, s.headToHead);

  $("season-standings").innerHTML = `
    <table class="standings-table">
      <thead><tr><th>#</th><th>Team</th><th>GP</th><th>W</th><th>L</th><th>OTL</th><th>PTS</th><th>GD</th><th>GF</th></tr></thead>
      <tbody>
        ${rows.map((r, i) => `
          <tr class="${r.id === "hogs" ? "is-hogs" : ""}">
            <td>${i + 1}${i < 4 ? "★" : ""}</td>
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

  // Schedule OR Playoff Bracket
  const showBracket = s.phase !== "regular" && s.playoffs;
  $("season-sched-heading").textContent = showBracket ? "NCHL Top-4 Playoff Bracket (Semifinals → Final)" : `NCHL ${totalGames}-Game Regular Season Slate`;
  if (showBracket) {
    const po = s.playoffs;
    const renderMatchCard = (m, title) => {
      if (!m) {
        return `<div class="bracket-card"><div class="bracket-round">${title}</div><div class="muted">Awaiting semifinal winners</div></div>`;
      }
      const aName = s.standings[m.teamA]?.shortName || m.teamA;
      const bName = s.standings[m.teamB]?.shortName || m.teamB;
      return `
        <div class="bracket-card">
          <div class="bracket-round">${title}${m.ot ? " (OT)" : ""}</div>
          <div class="bracket-team ${m.winnerId === m.teamA ? "winner" : ""}"><span>${aName}</span><span>${m.played ? m.scoreA : "—"}</span></div>
          <div class="bracket-team ${m.winnerId === m.teamB ? "winner" : ""}"><span>${bName}</span><span>${m.played ? m.scoreB : "—"}</span></div>
        </div>
      `;
    };
    $("season-schedule").innerHTML = `
      <div class="playoff-bracket">
        ${renderMatchCard(po.semis[0], "Semifinal 1 (#1 vs #4)")}
        ${renderMatchCard(po.semis[1], "Semifinal 2 (#2 vs #3)")}
        ${renderMatchCard(po.final, "NCHL Championship Final")}
      </div>
    `;
  } else {
    $("season-schedule").innerHTML = s.schedule.map((g) => {
      const rink = RINK_BY_ID[g.rinkId];
      const res = g.played ? `${g.hogsScore} - ${g.oppScore}${g.so ? " (SO)" : g.ot ? " (OT)" : ""}` : "Upcoming";
      return `<div class="sched-row"><span>#${g.gameIndex + 1} ${rink.shortName} vs ${rink.opponent.shortName}</span><strong>${res}</strong></div>`;
    }).join("");
  }
}

// =========================================================================
// LINEUP / LOCKER (DRAG-AND-DROP + TAP-TO-SWAP — ZERO NUMERIC STATS!)
// =========================================================================
function lastNameOf(p) {
  return String(p.name || "").trim().split(/\s+/).slice(-1)[0] || "";
}

function compareByLastName(a, b) {
  const la = lastNameOf(a).toLowerCase();
  const lb = lastNameOf(b).toLowerCase();
  if (la !== lb) return la < lb ? -1 : 1;
  const fa = String(a.name || "").trim().split(/\s+/)[0].toLowerCase();
  const fb = String(b.name || "").trim().split(/\s+/)[0].toLowerCase();
  if (fa !== fb) return fa < fb ? -1 : 1;
  return (a.number || 0) - (b.number || 0);
}

function renderLineup() {
  renderDifficultyPills("lineup-diff-row");
  const activeIds = new Set([...state.lineup.offense, ...state.lineup.defense, state.lineup.goalie]);
  // Anyone not starting (offense / defense / goalie) is on the bench — including #75 Logan if benched.
  // HD-20: bench is sorted strictly alphabetically by LAST name (then first name, then number) —
  // never grouped or ranked by size tier.
  const benchPlayers = HOGS_ROSTER.filter((p) => !activeIds.has(p.id)).sort(compareByLastName);

  const makeCard = (playerId, loc) => {
    const p = HOGS_BY_ID[playerId];
    const div = document.createElement("div");
    div.className = "player-card";
    div.draggable = true; // any Hogs player (incl. #75 Logan) can move to any slot, Goalie included
    if (state.swapPick && state.swapPick.playerId === playerId) div.classList.add("selected-swap");

    // Roster cards stay clean: number + name only (no helmet/pants color swatches or gear labels).
    div.innerHTML = `
      <div class="player-num">#${p.number}</div>
      <div class="player-name">${p.name}</div>
    `;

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
  benchPlayers.forEach((p) => benchEl.appendChild(makeCard(p.id, { group: "bench", idx: -1 })));
}

function swapLineupPlayers(a, b) {
  const setSlot = (loc, id) => {
    if (loc.group === "offense") state.lineup.offense[loc.idx] = id;
    if (loc.group === "defense") state.lineup.defense[loc.idx] = id;
    if (loc.group === "goalie") state.lineup.goalie = id;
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
  for (const p of [...HOGS_ROSTER].sort(compareByLastName)) {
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
    teamPhotoUrl: state.teamPhoto,
    restoreSnapshot: opts.restoreSnapshot || null,
    onFinish: (result) => handleGameFinish(result),
  });
  state.lastAutoSaveAt = performance.now();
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
      if (now - state.lastAutoSaveAt > 2500 && !state.sim.finished && (state.sim.mode === "quick" || state.sim.mode === "season")) {
        state.lastAutoSaveAt = now;
        const snap = state.sim.serializeState({ activeSeasonGameIndex: state.activeSeasonGameIndex, slotId: state.activeSlotId, seasonNumber: state.season?.seasonNumber ?? 1 });
        if (snap) saveActiveGame(snap);
      }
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

  // Dynamically hide PASS / HIT / SWITCH during post-OT match shootouts (just like Skills Shootout)
  if (sim.mode !== "skills_zamboni") {
    const isSO = sim.phase === "shootout" || sim.mode === "skills_shootout";
    const isCones = sim.mode === "skills_cones";
    $("btn-shoot").classList.toggle("hidden", isCones);
    $("btn-pass").classList.toggle("hidden", isCones || isSO);
    $("btn-hit").classList.toggle("hidden", isCones || isSO);
    $("btn-switch").classList.toggle("hidden", isCones || isSO);
  }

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
    bEl.classList.toggle("zam-start-banner", sim.mode === "skills_zamboni" && sim.bannerText === "ZAMBONI CHALLENGE");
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
    clearActiveGame();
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
    title.textContent = `100% ICE CLEARED! (GRADE ${res.grade || "A"})`;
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
let wheelLastAngle = 0;
let wheelDragging = false;
let wheelValue = 0;
let zamPadSteer = 0; // -1 = holding ◀ pad, +1 = holding ▶ pad
// Radians of wheel spin that equal full steering lock (~72°)
const WHEEL_FULL_LOCK_RAD = 1.25;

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
    const padOrKey = kx !== 0 ? kx : zamPadSteer;
    if (padOrKey !== 0) {
      wheelValue = Math.max(-1, Math.min(1, wheelValue + padOrKey * dt * 4.5));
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
    let heldPointerId = null;
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      sound.unlock();
      // HD-21: capture the pointer so a slight thumb slide off SHOOT / PASS keeps charging
      // instead of firing an early shot/pass.
      heldPointerId = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch {}
      el.classList.add("pressed");
      if (state.sim) { state.sim.input[field] = true; markManualInput(); }
    });
    const up = (e) => {
      if (e && heldPointerId !== null && e.pointerId !== undefined && e.pointerId !== heldPointerId) return;
      heldPointerId = null;
      el.classList.remove("pressed");
      if (state.sim) state.sim.input[field] = false;
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("lostpointercapture", up);
  };

  const bindTap = (id, field) => {
    const el = $(id);
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      sound.unlock();
      try { el.setPointerCapture(e.pointerId); } catch {}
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
// HD-21: true rotational tracking — the angle of the thumb around the wheel's center is
// unwrapped frame to frame, so spinning clockwise on ANY part of the rim turns RIGHT and
// spinning counter-clockwise turns LEFT (screen coords: clockwise = increasing atan2).
function setupZamboniWheel() {
  const wheel = $("zam-wheel");
  const pointerAngle = (e) => {
    const rect = wheel.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return { a: Math.atan2(e.clientY - cy, e.clientX - cx), r: Math.hypot(e.clientX - cx, e.clientY - cy) };
  };
  wheel.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    wheelPointerId = e.pointerId;
    wheelDragging = true;
    wheelLastAngle = pointerAngle(e).a;
    try { wheel.setPointerCapture(e.pointerId); } catch {}
  });
  wheel.addEventListener("pointermove", (e) => {
    if (e.pointerId !== wheelPointerId) return;
    const { a, r } = pointerAngle(e);
    // Too close to the hub the angle is unstable; keep the last angle until the thumb moves out.
    if (r < 10) return;
    let d = a - wheelLastAngle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    wheelLastAngle = a;
    wheelValue = Math.max(-1, Math.min(1, wheelValue + d / WHEEL_FULL_LOCK_RAD));
  });
  const endWheel = (e) => {
    if (e.pointerId !== wheelPointerId) return;
    wheelPointerId = null;
    wheelDragging = false;
  };
  wheel.addEventListener("pointerup", endWheel);
  wheel.addEventListener("pointercancel", endWheel);
  wheel.addEventListener("lostpointercapture", endWheel);

  // Flanking ◀ / ▶ hold-to-steer thumb pads
  const bindPad = (id, dir) => {
    const el = $(id);
    if (!el) return;
    let pid = null;
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      sound.unlock();
      pid = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch {}
      zamPadSteer = dir;
      el.classList.add("pressed");
      markManualInput();
    });
    const up = (e) => {
      if (pid !== null && e && e.pointerId !== undefined && e.pointerId !== pid) return;
      pid = null;
      if (zamPadSteer === dir) zamPadSteer = 0;
      el.classList.remove("pressed");
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("lostpointercapture", up);
  };
  bindPad("zam-steer-left", -1);
  bindPad("zam-steer-right", 1);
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
  if (state.sim.paused) persistActiveGameNow();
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
$("btn-reset-slot").onclick = () => {
  if (!state.confirmResetSlot) {
    state.confirmResetSlot = true;
    renderSeason();
    return;
  }
  state.confirmResetSlot = false;
  const res = resetSeasonSlot(state.activeSlotId);
  state.season = res.season;
  state.banners = res.slot.championshipBanners;
  renderSeason();
};
$("btn-lineup-reset").onclick = () => {
  localStorage.removeItem("hogs5_lineup_v1");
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
  persistActiveGameNow();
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
  startNextSeason,
  resetSeasonSlot,
  setActiveSlotId,
  loadActiveSlot,
  getSlotSummaries,
  loadBanners,
  clearActiveGameForSlot,
  registerCenterLogo,
};

// Auto-save active 5v5 game state when pausing, switching apps, or closing tab
function persistActiveGameNow() {
  if (state.screen === "game" && state.sim && !state.sim.finished && (state.sim.mode === "quick" || state.sim.mode === "season")) {
    const snap = state.sim.serializeState({ activeSeasonGameIndex: state.activeSeasonGameIndex, slotId: state.activeSlotId, seasonNumber: state.season?.seasonNumber ?? 1 });
    if (snap) saveActiveGame(snap);
  }
}
window.addEventListener("pagehide", persistActiveGameNow);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") persistActiveGameNow();
});
