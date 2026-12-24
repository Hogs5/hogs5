import { clearSpriteCache } from "./sprites.js";
// Hogs Five — UI Router, Controls (Mobile Analog Stick + 4 Xbox Buttons + Zamboni Wheel + Keyboard), Loop
import { DIFFICULTIES, HOGS_BY_ID, HOGS_JERSEYS, HOGS_ROSTER, RINK_BY_ID, RINKS, getHogsJersey, resolveMatchKits } from "./data.js";
import { sound } from "./audio.js";
import { drawStartScreen, initStartScreen } from "./startscreen.js";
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
  computeSeasonStars,
  normalizeStrategy,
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
import { drawGame, clearArenaCaches, registerCenterLogo } from "./draw.js";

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
  // HD-39: between-period lineup editing ({ draft, backupLocker, changed }) while the intermission board is up
  intermissionEdit: null,
  intermissionApplied: false,
  pendingLaunch: null, // HD-23: pre-game Lineup context ({ mode, rinkId, seasonGameIndex, label, backScreen })
  poppedIds: new Set(),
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
  // HD-39: any navigation away from the intermission lineup editor without APPLY discards the draft.
  if (state.intermissionEdit && name !== "lineup") cancelIntermissionLineup(false);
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

const scheduleStartScreen = initStartScreen();

function renderMenu() {
  state.activeSlotId = getActiveSlotId();
  state.banners = loadBanners(state.activeSlotId);
  $("btn-menu-mute").textContent = state.prefs.muted ? "SFX: OFF" : "SFX: ON";
  {
    // HD-35: start-screen SFX chip keeps its speaker icon; only the label text changes.
    const muteBtn = $("btn-menu-mute");
    const lbl = muteBtn.querySelector(".sfx-label");
    if (lbl) lbl.textContent = state.prefs.muted ? "SFX: OFF" : "SFX: ON";
    muteBtn.classList.toggle("is-muted", !!state.prefs.muted);
  }
  // HD-35: banner pill only appears when banners > 0 (league name lives on the jumbotron).
  $("menu-banner-count").textContent =
    state.banners.length > 0
      ? `🏆 ${state.banners.length} NCHL Championship Banner${state.banners.length > 1 ? "s" : ""} hanging at Sportsplex (Slot ${state.activeSlotId})`
      : "";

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
          <div class="resume-kicker">● SAVED MATCH</div>
          <div class="resume-title">RESUME GAME</div>
          <div class="resume-sub">${perLabel} ${formatClock(saved.clock ?? 0)} · ${slotTag}HOGS ${saved.score?.hogs ?? 0} - ${saved.score?.opp ?? 0} ${r.opponent.shortName}</div>
        </div>
        <div class="resume-actions">
          <button id="btn-resume-saved" class="btn btn-primary btn-sm" aria-label="Resume Game" title="Resume Game"><span class="resume-play" aria-hidden="true">▶</span></button>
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
  scheduleStartScreen();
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
      (b) => `<button type="button" class="banner-chip banner-chip-btn" data-champ-season="${b.season}" title="View championship photo &amp; season stars" aria-label="View Season ${b.season} championship photo and stars">🏆 S${b.season} NCHL CHAMPS${b.record ? ` (${b.record})` : ""}<span class="banner-chip-cue">VIEW PHOTO</span></button>`
    ).join("");
    careerEl.innerHTML = `
      <div><strong>Slot ${slot.slotId} Career:</strong> ${slot.careerWins}W - ${slot.careerLosses}L - ${slot.careerTies}OTL • <strong>${slot.titlesWon}</strong> NCHL Title${slot.titlesWon === 1 ? "" : "s"}</div>
      ${bannerChips ? `<div class="banner-list-row">${bannerChips}</div>` : `<span class="muted">Win the NCHL Finals to hang banners in the Sportsplex rafters!</span>`}
    `;
    // HD-46: every won season banner chip re-opens that season's championship photo + stars
    careerEl.querySelectorAll(".banner-chip-btn").forEach((btn) => {
      btn.onclick = () => openChampPhotoModal(Number(btn.dataset.champSeason));
    });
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
      <div class="champ-banner-box"><span>SEASON ${s.seasonNumber} NCHL CHAMPIONS</span><span class="champ-banner-team">${champName.toUpperCase()}</span></div>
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
        ${champId === "hogs" ? renderSeasonStarsHtml(starsForSeason(s.seasonNumber, s)) : ""}
        <p class="muted">S${s.seasonNumber} NCHL Championship banner hung permanently in the rafters at Orange County Sportsplex!</p>
        <p class="champ-dedication">Special thanks to all our 14U Hogs Black coaches, staff, and hockey parents!</p>
        <div class="champ-pose-row">
          ${starters.map((p) => `<span class="champ-player-badge">#${p.number} ${p.name}</span>`).join("")}
        </div>
      ` : ""}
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
          openPregameLineup({
            mode: "season",
            rinkId: nextGame.rinkId,
            seasonGameIndex: nextGame.gameIndex,
            kicker: `NCHL SEASON ${s.seasonNumber} · GAME ${nextGame.gameIndex + 1}/${totalGames}`,
            sub: `${rink.name} vs ${rink.opponent.name}`,
            btnLabel: "Drop Puck →",
            backScreen: "season",
          });
        };
      }
    } else if (s.phase === "playoffs" && s.playoffs) {
      const nextPo = getNextPlayoffMatchForHogs(s);
      const rink = nextPo ? RINK_BY_ID[nextPo.rinkId] : null;
      const roundLabel = nextPo?.round === "final" ? "NCHL Championship Final" : "NCHL Playoff Semifinal";
      const poMatchup = nextPo ? playoffMatchupLabel(s, nextPo) : "";
      nextBox.innerHTML = nextPo && rink
        ? `<h4>NCHL Top-4 Playoffs — ${roundLabel}</h4>
           <p style="margin:0 0 10px;" class="playoff-matchup-label"><strong>${poMatchup}</strong>${rink ? ` <span class="muted">@ ${rink.name}</span>` : ""}</p>
           <button id="btn-play-season-next" class="btn btn-primary btn-lg">Play ${roundLabel}</button>`
        : "";
      const btn = $("btn-play-season-next");
      if (btn && nextPo) {
        btn.onclick = () => {
          openPregameLineup({
            mode: "season",
            rinkId: nextPo.rinkId,
            seasonGameIndex: nextPo.id,
            kicker: `NCHL PLAYOFFS · ${roundLabel.toUpperCase()}`,
            sub: `${playoffMatchupLabel(s, nextPo)} @ ${rink.name}`,
            btnLabel: "Drop Puck →",
            backScreen: "season",
          });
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

// HD-27: Lineup lives inside Quick Game, Season and Skills (no top-level main-menu Lineup button).
// editOnly = opened from the Season / Skills hub just to check or change starters (no Drop Puck).
function openEditLineup(backScreen, kicker) {
  openPregameLineup({ mode: "edit", editOnly: true, backScreen, kicker });
}

function openPregameLineup(opts) {
  state.pendingLaunch = opts || null;
  state.swapPick = null;
  state.poppedIds.clear();
  showScreen("lineup");
}

// HD-31: pre-game Hogs jersey picker on the Lineup screen (persisted in prefs).
function renderJerseyPicker() {
  const row = $("lineup-jersey-row");
  if (!row) return;
  const current = getHogsJersey(state.prefs.hogsJersey);
  if (state.prefs.hogsJersey !== current.id) { state.prefs.hogsJersey = current.id; savePrefs(state.prefs); }
  row.innerHTML = "";
  for (const j of HOGS_JERSEYS) {
    const kit = resolveMatchKits(j.id, RINKS[0].opponent).hogsKit;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pill jersey-pill" + (current.id === j.id ? " active" : "");
    b.dataset.jersey = j.id;
    b.setAttribute("aria-pressed", current.id === j.id ? "true" : "false");
    b.innerHTML =
      '<span class="jersey-swatch" style="--js-body:' + kit.jersey + ';--js-yoke:' + kit.shoulder + ';--js-trim:' + kit.trim + '" aria-hidden="true"></span>' +
      '<span class="jersey-pill-text"><span class="jersey-pill-label">' + j.label + '</span><span class="jersey-pill-sub">' + j.sub + '</span></span>';
    b.onclick = () => {
      state.prefs.hogsJersey = j.id;
      savePrefs(state.prefs);
      renderJerseyPicker();
    };
    row.appendChild(b);
  }
  const note = $("lineup-jersey-opp");
  if (note) {
    const pl = state.pendingLaunch;
    const oppLabel = current.isLight ? "HOME DARK" : "AWAY WHITE";
    if (pl && !pl.editOnly && pl.rinkId) {
      const rink = RINK_BY_ID[pl.rinkId] || RINKS[0];
      note.innerHTML = "OPP <b>" + rink.opponent.shortName + "</b>: " + oppLabel;
    } else {
      note.innerHTML = "OPPONENTS WEAR: <b>" + oppLabel + "</b>";
    }
  }
}

function renderLineup() {
  renderDifficultyPills("lineup-diff-row");
  renderStrategyPills(); // HD-46
  renderJerseyPicker();
  const ie = state.intermissionEdit;
  const lineupScreen = $("screen-lineup");
  if (lineupScreen) lineupScreen.classList.toggle("lineup-intermission", !!ie);
  const interBar = $("lineup-intermission-bar");
  if (interBar) interBar.classList.toggle("hidden", !ie);
  const pl = ie ? null : state.pendingLaunch;
  const backBtn = $("btn-lineup-back");
  if (backBtn) {
    if (pl?.backScreen === "quick") { backBtn.textContent = "← Rinks"; backBtn.setAttribute("data-back", "quick"); }
    else if (pl?.backScreen === "season") { backBtn.textContent = "← Season"; backBtn.setAttribute("data-back", "season"); }
    else if (pl?.backScreen === "skills") { backBtn.textContent = "← Skills"; backBtn.setAttribute("data-back", "skills"); }
    else { backBtn.textContent = "← Menu"; backBtn.setAttribute("data-back", "menu"); }
  }
  const titleEl = $("lineup-title");
  if (titleEl) titleEl.textContent = pl ? "Lineup" : "Lineup / Locker";
  const kickerEl = $("lineup-matchup-kicker");
  const subEl = $("lineup-matchup-sub");
  const dropBtn = $("btn-lineup-drop-puck");
  const preBar = $("lineup-pregame-bar");
  if (preBar) preBar.classList.toggle("edit-only", !!pl?.editOnly || !!ie);
  if (dropBtn) dropBtn.classList.toggle("hidden", !!pl?.editOnly || !!ie);
  if (ie) {
    const sim = state.sim;
    const next = sim ? sim.nextPeriodNumber() : 2;
    if (backBtn) { backBtn.textContent = "✕ Cancel"; backBtn.setAttribute("data-back", "game"); }
    if (titleEl) titleEl.textContent = "Lineup";
    if (kickerEl) kickerEl.textContent = next === 4 ? "INTERMISSION — OVERTIME LINEUP" : `INTERMISSION — PERIOD ${next} LINEUP`;
    if (subEl) {
      subEl.textContent = sim
        ? `HOGS ${sim.score.hogs} - ${sim.score.opp} ${sim.rink.opponent.shortName} · Swap any kids, then APPLY LINEUP`
        : "Swap any kids, then APPLY LINEUP";
    }
  } else if (pl?.editOnly) {
    if (kickerEl) kickerEl.textContent = pl.kicker || "TEAM LINEUP";
    if (subEl) subEl.textContent = "Saved starters ready · Changes carry into Quick Game & Season";
  } else if (pl) {
    const rink = RINK_BY_ID[pl.rinkId] || RINKS[0];
    if (kickerEl) kickerEl.textContent = pl.kicker || "QUICK GAME · PRE-GAME LINEUP";
    if (subEl) subEl.textContent = pl.sub || `${rink.name} vs ${rink.opponent.name}`;
    if (dropBtn) dropBtn.textContent = pl.btnLabel || `Drop Puck · ${rink.name} →`;
  } else {
    const rink = RINK_BY_ID[state.prefs.rinkId] || RINKS[0];
    if (kickerEl) kickerEl.textContent = "HOGS LOCKER ROOM";
    if (subEl) subEl.textContent = `Saved starters ready · Next Quick Game: ${rink.name}`;
    if (dropBtn) dropBtn.textContent = "Drop Puck →";
  }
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
    if (state.poppedIds.has(playerId)) div.classList.add("card-pop");

    // Roster cards stay clean: number + name only (no helmet/pants color swatches or gear labels).
    div.innerHTML = `
      <div class="player-num">#${p.number}</div>
      <div class="player-name">${p.name}</div>
    `;

    // Tap-to-swap (mobile friendly) with HD-23 roster selection haptics (10ms select, 18ms swap) + click SFX
      div.onclick = () => {
        sound.unlock();
        if (!state.swapPick) {
          state.swapPick = { playerId, loc };
          state.poppedIds = new Set([playerId]);
          sound.uiClick(false);
          haptic("select");
          renderLineup();
        } else if (state.swapPick.playerId === playerId) {
          state.swapPick = null;
          state.poppedIds.clear();
          sound.uiClick(false);
          haptic("select");
          renderLineup();
        } else {
          const prevId = state.swapPick.playerId;
          swapLineupPlayers(state.swapPick, { playerId, loc });
          state.swapPick = null;
          state.poppedIds = new Set([prevId, playerId]);
          sound.uiClick(true);
          haptic("swap");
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
            sound.unlock();
            swapLineupPlayers(src, { playerId, loc });
            state.swapPick = null;
            state.poppedIds = new Set([src.playerId, playerId]);
            sound.uiClick(true);
            haptic("swap");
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
  if (state.intermissionEdit) return; // HD-39: between-period edits stay a draft until APPLY LINEUP
  saveLineup(state.lineup);
}


// =========================================================================
// HD-46: 3x3 OFFENSE / DEFENSE STRATEGY PILLS
// =========================================================================
const STRATEGY_OPTIONS = ["conservative", "balanced", "aggressive"];
const STRATEGY_HINTS = {
  offense: {
    conservative: "Patient puck movement, safe high-slot support, point shots from the blue line.",
    balanced: "Classic Hogs attack: passing triangles and net-front support.",
    aggressive: "Crash the net! Two-man forecheck, quick shots, fast rushes.",
  },
  defense: {
    conservative: "Protect the house: clog the slot, sit back in a trap, wait for counters.",
    balanced: "Solid box coverage with smart gap control.",
    aggressive: "High pressure: tight on their points, step up at the blue line, poke and hit more.",
  },
};

function ensureLineupStrategy() {
  if (!state.lineup || typeof state.lineup !== "object") return { offense: "balanced", defense: "balanced" };
  state.lineup.strategy = normalizeStrategy(state.lineup.strategy);
  return state.lineup.strategy;
}

function renderStrategyPills() {
  const strat = ensureLineupStrategy();
  for (const side of ["offense", "defense"]) {
    const row = $("strategy-" + side + "-row");
    const hint = $("strategy-" + side + "-hint");
    if (!row) continue;
    row.innerHTML = "";
    for (const tier of STRATEGY_OPTIONS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pill diff-btn strategy-btn" + (strat[side] === tier ? " active" : "");
      b.dataset.strategySide = side;
      b.dataset.strategyTier = tier;
      b.setAttribute("aria-pressed", strat[side] === tier ? "true" : "false");
      b.textContent = tier.toUpperCase();
      b.onclick = () => {
        sound.uiClick(false);
        const cur = ensureLineupStrategy();
        cur[side] = tier;
        // Between periods the change stays a draft until APPLY LINEUP; otherwise save right away.
        if (!state.intermissionEdit) saveLineup(state.lineup);
        renderStrategyPills();
      };
      row.appendChild(b);
    }
    if (hint) hint.textContent = STRATEGY_HINTS[side][strat[side]] || "";
  }
}

// =========================================================================
// HD-46: STARS OF THE SEASON + PAST CHAMPIONSHIP TEAM PHOTOS
// =========================================================================
function escapeHtml(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function starsForSeason(seasonNum, seasonObj = null) {
  const slot = loadActiveSlot();
  const banners = (slot && slot.championshipBanners) || state.banners || [];
  const b = banners.find((x) => Number(x.season) === Number(seasonNum));
  if (b && Array.isArray(b.stars) && b.stars.length) return b.stars;
  // Fallback: the completed season still on the slot (older banner saved before stars existed)
  const sObj = seasonObj || (slot && slot.season);
  if (sObj && Number(sObj.seasonNumber) === Number(seasonNum)) return computeSeasonStars(sObj);
  return [];
}

// Split "85G · 8A · 93PTS" / "11W · 120SV · .918 SV%" into two intentional lines
// (points or save % on their own line) so phones never wrap after a dangling separator.
function renderStarStatLineHtml(statLine) {
  const parts = String(statLine || "").split(/\s*·\s*/).map((x) => x.trim()).filter(Boolean);
  if (parts.length <= 1) return '<span class="star-stat-top">' + escapeHtml(parts[0] || "") + '</span>';
  const top = parts.slice(0, -1).join(" · ");
  const bottom = parts[parts.length - 1];
  return '<span class="star-stat-top">' + escapeHtml(top) + '</span><span class="star-stat-pts">' + escapeHtml(bottom) + '</span>';
}

function renderSeasonStarsHtml(stars) {
  const labels = ["1ST STAR", "2ND STAR", "3RD STAR"];
  if (!Array.isArray(stars) || !stars.length) {
    return '<div class="season-stars season-stars-empty"><div class="season-stars-title">⭐ STARS OF THE SEASON</div><p class="muted">Season stars were not recorded for this championship.</p></div>';
  }
  const cards = stars.slice(0, 3).map((st, i) => '<div class="season-star season-star-' + (i + 1) + '">' +
    '<div class="season-star-rank">' + labels[i] + '</div>' +
    '<div class="season-star-num">#' + escapeHtml(st.number) + '</div>' +
    '<div class="season-star-name">' + escapeHtml(st.name) + '</div>' +
    '<div class="season-star-line">' + renderStarStatLineHtml(st.statLine) + '</div>' +
    '</div>').join("");
  return '<div class="season-stars"><div class="season-stars-title">⭐ STARS OF THE SEASON</div><div class="season-stars-row">' + cards + '</div></div>';
}

function openChampPhotoModal(seasonNum) {
  const ov = $("overlay-champ-photo");
  if (!ov) return;
  const slot = loadActiveSlot();
  const banners = (slot && slot.championshipBanners) || state.banners || [];
  const b = banners.find((x) => Number(x.season) === Number(seasonNum)) || { season: seasonNum, record: "" };
  $("champ-photo-title").textContent = "S" + b.season + " NCHL CHAMPIONS";
  $("champ-photo-record").textContent = [b.record ? "Regular season " + b.record : "", b.opponent ? "Beat " + b.opponent + " in the Final" : ""].filter(Boolean).join(" • ");
  $("champ-photo-img").src = state.teamPhoto || "assets/nchl-championship-screen.png";
  $("champ-photo-stars").innerHTML = renderSeasonStarsHtml(starsForSeason(seasonNum));
  ov.classList.remove("hidden");
  sound.uiClick(false);
}

function closeChampPhotoModal() {
  const ov = $("overlay-champ-photo");
  if (ov) ov.classList.add("hidden");
}

function playoffMatchupLabel(season, m) {
  const nm = (id) => {
    if (id === "hogs") return "Hogs";
    const st = season && season.standings ? season.standings[id] : null;
    return (st && (st.name || st.shortName)) || id || "TBD";
  };
  if (!m) return "";
  return nm(m.teamA) + " vs " + nm(m.teamB);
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
  clearSpriteCache();
  clearArenaCaches();
  sound.unlock();
  state.banners = loadBanners();
  $("overlay-pause").classList.add("hidden");
  $("overlay-summary").classList.add("hidden");

  const sim = new HogsSim({
    mode: opts.mode,
    rinkId: opts.rinkId || state.prefs.rinkId,
    difficulty: state.prefs.difficulty,
    lineup: state.lineup,
    strategy: normalizeStrategy(state.lineup && state.lineup.strategy), // HD-46
    hogsJersey: getHogsJersey(state.prefs.hogsJersey).id,
    selectedSkaterId: state.selectedSkillsSkaterId,
    conesCourseNum: state.selectedConesCourse,
    banners: state.banners,
    teamPhotoUrl: state.teamPhoto,
    restoreSnapshot: opts.restoreSnapshot || null,
    onFinish: (result) => handleGameFinish(result),
  });
  state.lastAutoSaveAt = performance.now();
  state.intermissionApplied = false;
  state.intermissionEdit = null;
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
  applyArcModeVisibility(isCones, isSO);
}

// HD-22: 2-button arc — Cones hides both action buttons; Shootout keeps only SHOOT.
function applyArcModeVisibility(isCones, isSO) {
  const zone = $("arc-zone");
  zone.classList.toggle("no-actions", isCones);
  $("arc-primary").classList.toggle("hidden", isCones);
  zone.classList.toggle("only-shoot", isSO);
  if (stickPointerId === null && !stickIdleTimer) resetStickVisual();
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
      drainFxEvents(state.sim);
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
  updateIntermissionBoard(); // HD-39
  $("btn-game-mute").textContent = state.prefs.muted ? "🔇" : "🔊";

  // Dynamically hide PASS / HIT / SWITCH during post-OT match shootouts (just like Skills Shootout)
  if (sim.mode !== "skills_zamboni") {
    const isSO = sim.phase === "shootout" || sim.mode === "skills_shootout";
    const isCones = sim.mode === "skills_cones";
    $("btn-shoot").classList.toggle("hidden", isCones);
    $("btn-pass").classList.toggle("hidden", isCones || isSO);
    $("btn-hit").classList.toggle("hidden", isCones || isSO);
    $("btn-switch").classList.toggle("hidden", isCones || isSO);
    applyArcModeVisibility(isCones, isSO);
    updateArcContext();
  }

  const hudBar = $("game-hud");
  if (hudBar) hudBar.classList.toggle("led-goal-flash", sim.phase === "goal");

  if (sim.mode === "skills_zamboni") {
    const z = sim.zamboni;
    $("hud-left").innerHTML = `<span class="led-team">ZAMBONI</span> <span class="led-score led-amber">#${z.jerseyNumber}</span>`;
    $("hud-center").innerHTML = `<span class="led-clock">${z.pctCleared.toFixed(1)}%</span> <span class="led-sep">•</span> <span class="led-per">${formatMs(z.timeMs)}</span>`;
  } else if (sim.mode === "skills_cones") {
    $("hud-left").innerHTML = `<span class="led-team">COURSE</span> <span class="led-score led-amber">${sim.conesCourseNum}</span>`;
    $("hud-center").innerHTML = `<span class="led-per">CONES ${sim.conesNextIdx}/${sim.cones.length}</span> <span class="led-sep">•</span> <span class="led-clock">${formatMs(sim.conesTimeMs)}</span>`;
  } else if (sim.phase === "shootout") {
    const so = sim.shootout;
    $("hud-left").innerHTML = `<span class="led-team">HOGS</span> <span class="led-score led-red">${so.hogsGoals}</span><span class="tape-spacer"></span><span class="led-score">${so.oppGoals}</span> <span class="led-team">${sim.rink.opponent.shortName}</span>`;
    $("hud-center").innerHTML = `<span class="led-per">SO R${so.round}</span> <span class="led-sep">·</span> <span class="led-clock">${so.turn === "hogs" ? "YOU" : "CPU"}</span>`;
  } else {
    const perLabel = sim.period <= 3 ? `P${sim.period}` : sim.period === 4 ? "OT" : "SO";
    const ctrl = sim.skaters.find((s) => s.id === sim.controlledId);
    $("hud-left").innerHTML = `<span class="led-team">HOGS</span> <span class="led-score led-red">${sim.score.hogs}</span><span class="tape-spacer"></span><span class="led-score">${sim.score.opp}</span> <span class="led-team">${sim.rink.opponent.shortName}</span>`;
    $("hud-center").innerHTML = `<span class="led-per">${perLabel}</span> <span class="led-clock">${formatClock(sim.clock)}</span>${ctrl ? ` <span class="led-sep">•</span> <span class="led-num">#${ctrl.number}</span>${sim.idleAutoplay ? ` <span class="led-auto">AUTO</span>` : ""}` : ""}`;
  }

  // Charge rings around SHOOT (and PASS on the 2-button arc)
  updateChargeRings(sim);

  // Center Banner
  const bEl = $("game-banner");
  // HD-39: the intermission board already shows the period result; keep the canvas banner from overlapping it.
  if (sim.bannerTimer > 0 && sim.bannerText && !(sim.phase === "intermission" && (sim.mode === "quick" || sim.mode === "season"))) {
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
    state.lastMatchResult = res; // HD-45
    if (res.mode === "season" && state.activeSeasonGameIndex !== null) {
      state.season = recordSeasonGameResult(state.season, state.activeSeasonGameIndex, res.hogsScore, res.oppScore, res.wentOT, res.wentSO, state.activeSlotId, res);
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

  if (res.mode === "quick" || res.mode === "season") {
    {
      const btnSheet = document.createElement("button");
      btnSheet.id = "btn-view-scoresheet";
      btnSheet.className = "btn btn-ghost";
      btnSheet.textContent = "📋 View Scoresheet";
      btnSheet.onclick = () => { sound.uiClick(true); openScoresheet(buildPostGameScoresheet(res)); };
      actions.appendChild(btnSheet);
    }
  }
  modal.classList.remove("hidden");
}

// =========================================================================
// =========================================================================
// INPUT: FLOATING STICK + 2-BUTTON CONTEXT ARC (4-BUTTON CLASSIC FALLBACK) + ZAMBONI WHEEL + KEYBOARD
// HD-22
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

// ---- HD-22 control preferences (persisted in localStorage through prefs) ----
const HAPTICS_SUPPORTED = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
const ctl = {
  layout: state.prefs.controlsLayout === "classic" ? "classic" : state.prefs.controlsLayout === "arc" ? "arc" : "arc3",
  lefty: !!state.prefs.leftHanded,
  offSwitch: !!state.prefs.offenseSwitch,
  haptics: state.prefs.haptics !== false, // Hybrid ON by default (Android)
  edge: !!state.prefs.edgeTicks, // Button-edge ticks OFF by default
};

function applyControlPrefs() {
  const layer = $("controls-hockey");
  layer.classList.toggle("layout-arc3", ctl.layout === "arc3");
  layer.classList.toggle("layout-arc", ctl.layout === "arc");
  layer.classList.toggle("layout-classic", ctl.layout === "classic");
  layer.classList.toggle("left-handed", ctl.lefty);
  document.body.classList.toggle("left-handed", ctl.lefty);
  document.body.classList.toggle("layout-classic", ctl.layout === "classic");
  resetStickVisual();
  refreshArcExtra();
  syncControlsSettingsUi();
}

function persistControlPrefs() {
  state.prefs = savePrefs({
    controlsLayout: ctl.layout,
    leftHanded: ctl.lefty,
    offenseSwitch: ctl.offSwitch,
    haptics: ctl.haptics,
    edgeTicks: ctl.edge,
  });
}

// ---- HD-22 Android Hybrid haptics (max 1 pulse / 90 ms; iOS Safari has no navigator.vibrate) ----
const hapticLog = [];
let lastHapticAt = -1e9;
function haptic(kind) {
  if (!HAPTICS_SUPPORTED || !ctl.haptics) return;
  if (kind === "edge" && !ctl.edge) return;
  const now = performance.now();
  const minGap = (kind === "select" || kind === "swap") ? 20 : 90;
  if (now - lastHapticAt < minGap) return;
  lastHapticAt = now;
  const pattern = kind === "select" ? 10 : kind === "swap" ? 18 : kind === "pokeHit" ? 18 : kind === "press" ? 10 : kind === "impact" ? 30 : kind === "goal" ? [40, 50, 60] : kind === "goalAgainst" ? [25, 40, 25] : kind === "edge" ? 8 : 10;
  try { navigator.vibrate(pattern); hapticLog.push({ kind, pattern, t: Math.round(now) }); } catch {}
  if (hapticLog.length > 50) hapticLog.shift();
}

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
  if (e.code === "KeyL") state.sim.input.hitPressed = true;
  if (e.code === "KeyE" || e.code === "KeyV") {
    if (currentArcContext() === "offense") state.sim.input.dekePressed = true;
    else state.sim.input.pokePressed = true;
  }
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

// ---- Floating left-thumb virtual stick (HD-22) ----
// Origin spawns wherever the thumb lands inside the bottom-left 45% x 40% zone (mirrored when left-handed).
const STICK_MAX_TRAVEL = 50;
const STICK_DEADZONE = 5.5;
const STICK_RING_R = 56;
let stickOrigin = { x: 0, y: 0 };
let stickIdleTimer = null;

function stickRestCenter() {
  const layer = $("controls-hockey");
  const W = layer.clientWidth || window.innerWidth;
  const H = layer.clientHeight || window.innerHeight;
  const cs = getComputedStyle(layer);
  const sb = parseFloat(cs.getPropertyValue("--sab")) || 0;
  const y = H - sb - 110;
  return ctl.lefty ? { x: W - 72, y } : { x: 72, y };
}

function placeStickVisual(x, y) {
  const f = $("stick-float");
  if (!f) return;
  f.style.left = `${x}px`;
  f.style.top = `${y}px`;
}

function resetStickVisual() {
  const f = $("stick-float");
  const knob = $("stick-knob");
  if (!f) return;
  const c = stickRestCenter();
  placeStickVisual(c.x, c.y);
  f.classList.remove("active");
  if (knob) knob.style.transform = "translate(-50%, -50%)";
  armStickIdleFade();
}

function armStickIdleFade() {
  const f = $("stick-float");
  if (!f) return;
  f.classList.remove("idle-dim");
  if (stickIdleTimer) clearTimeout(stickIdleTimer);
  stickIdleTimer = setTimeout(() => { if (stickPointerId === null) f.classList.add("idle-dim"); }, 3000);
}

function setupAnalogStick() {
  const zone = $("stick-zone");
  const knob = $("stick-knob");
  const layer = $("controls-hockey");

  const clampStickOrigin = () => {
    const lr = layer.getBoundingClientRect();
    const zr = zone.getBoundingClientRect();
    const m = STICK_RING_R * 0.55;
    stickOrigin.x = Math.max(zr.left - lr.left + m, Math.min(zr.right - lr.left - m, stickOrigin.x));
    stickOrigin.y = Math.max(zr.top - lr.top + m, Math.min(lr.height - STICK_RING_R * 0.6, stickOrigin.y));
    stickOrigin.x = Math.max(12 + STICK_RING_R * 0.5, Math.min(lr.width - 12 - STICK_RING_R * 0.5, stickOrigin.x));
  };

  const updateStick = (clientX, clientY) => {
    let dx = clientX - (stickOrigin.x + layer.getBoundingClientRect().left);
    let dy = clientY - (stickOrigin.y + layer.getBoundingClientRect().top);
    let dist = Math.hypot(dx, dy);
    // Optional re-centre when the thumb pulls well past max travel
    if (dist > STICK_MAX_TRAVEL * 1.5) {
      const pull = dist - STICK_MAX_TRAVEL;
      stickOrigin.x += (dx / dist) * pull;
      stickOrigin.y += (dy / dist) * pull;
      clampStickOrigin();
      const lr = layer.getBoundingClientRect();
      dx = clientX - (stickOrigin.x + lr.left);
      dy = clientY - (stickOrigin.y + lr.top);
      dist = Math.hypot(dx, dy);
      placeStickVisual(stickOrigin.x, stickOrigin.y);
    }
    let kx = dx, ky = dy;
    if (dist > STICK_MAX_TRAVEL) { kx = (dx / dist) * STICK_MAX_TRAVEL; ky = (dy / dist) * STICK_MAX_TRAVEL; }
    knob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
    if (dist <= STICK_DEADZONE) {
      stickVec.x = 0; stickVec.y = 0;
    } else {
      const mag = Math.min(1, (Math.min(dist, STICK_MAX_TRAVEL) - STICK_DEADZONE) / (STICK_MAX_TRAVEL - STICK_DEADZONE));
      stickVec.x = (dx / dist) * mag;
      stickVec.y = (dy / dist) * mag;
    }
    markManualInput();
  };

  zone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    if (stickPointerId !== null) return; // ignore extra touches while a stick pointer is active
    stickPointerId = e.pointerId;
    try { zone.setPointerCapture(e.pointerId); } catch {}
    const lr = layer.getBoundingClientRect();
    stickOrigin = { x: e.clientX - lr.left, y: e.clientY - lr.top };
    clampStickOrigin();
    placeStickVisual(stickOrigin.x, stickOrigin.y);
    const f = $("stick-float");
    f.classList.add("active");
    f.classList.remove("idle-dim");
    if (stickIdleTimer) clearTimeout(stickIdleTimer);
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
    if (state.sim) { state.sim.input.moveX = 0; state.sim.input.moveY = 0; }
    resetStickVisual();
  };
  zone.addEventListener("pointerup", endStick);
  zone.addEventListener("pointercancel", endStick);
  zone.addEventListener("lostpointercapture", endStick);
  window.addEventListener("resize", () => { if (stickPointerId === null) resetStickVisual(); });
  resetStickVisual();
}

// ---- Action buttons ----
// Press feedback shared by every action button: glow + 0.96 detent for 80 ms + light haptic tick.
function pressFeedback(el) {
  el.classList.add("pressed");
  el.classList.add("detent");
  setTimeout(() => el.classList.remove("detent"), 80);
  haptic("press");
}

// Hold buttons (SHOOT / PASS): fire on pointerup; pointercancel aborts without firing.
function bindHold(el, field) {
  let heldPointerId = null;
  const cancelField = field === "shootHeld" ? "shootCancel" : "passCancel";
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    if (heldPointerId !== null) return;
    heldPointerId = e.pointerId;
    try { el.setPointerCapture(e.pointerId); } catch {}
    pressFeedback(el);
    if (state.sim) { state.sim.input[field] = true; markManualInput(); }
  });
  const finish = (e, cancelled) => {
    if (heldPointerId === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== heldPointerId) return;
    heldPointerId = null;
    el.classList.remove("pressed");
    if (state.sim) {
      if (cancelled) state.sim.input[cancelField] = true;
      state.sim.input[field] = false;
    }
  };
  el.addEventListener("pointerup", (e) => finish(e, false));
  el.addEventListener("pointercancel", (e) => finish(e, true));
  el.addEventListener("lostpointercapture", (e) => finish(e, false));
}

// Tap buttons (CHECK / SWITCH): fire on pointerdown.
function bindTap(el, field) {
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    try { el.setPointerCapture(e.pointerId); } catch {}
    pressFeedback(el);
    if (state.sim) { state.sim.input[field] = true; markManualInput(); }
  });
  const up = () => el.classList.remove("pressed");
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
}

// ---- 2-button context arc ----
// Each arc button locks its role at pointerdown. If possession flips mid-hold the held action keeps
// its original role until release, so a held SHOOT is never reinterpreted as CHECK.
const arcLocks = { primary: null, secondary: null, extra: null };
let arcShownCtx = "offense";
let prevTertiaryCooldown = 0;

function currentArcContext() {
  const sim = state.sim;
  if (!sim || typeof sim.getControlContext !== "function") return "offense";
  if (sim.mode === "skills_shootout" || sim.phase === "shootout" || sim.mode === "skills_cones") return "offense";
  return sim.getControlContext();
}

function roleFor(which, ctx) {
  if (which === "extra") {
    if (ctl.layout === "arc3") return ctx === "offense" ? "deke" : "poke";
    return "switch";
  }
  if (ctx === "offense") return which === "primary" ? "shoot" : "pass";
  return which === "primary" ? "check" : "switch";
}

function refreshArcExtra() {
  const extra = $("arc-extra");
  const zone = $("arc-zone");
  if (!extra || !zone) return;
  if (ctl.layout === "arc3") {
    const show = !zone.classList.contains("no-actions");
    extra.classList.toggle("hidden", !show);
    return;
  }
  const show = ctl.layout === "arc" && ctl.offSwitch && arcShownCtx === "offense" && !zone.classList.contains("only-shoot") && !zone.classList.contains("no-actions");
  extra.classList.toggle("hidden", !show);
}

function updateArcContext() {
  const zone = $("arc-zone");
  if (!zone) return;
  const ctx = currentArcContext();
  if (zone.dataset.ctx !== ctx) {
    zone.dataset.ctx = ctx;
    $("arc-pip").textContent = ctx === "offense" ? "OFF" : "DEF";
  }
  arcShownCtx = ctx;
  refreshArcExtra();
}

function bindArcButton(id, which) {
  const el = $(id);
  let pid = null;
  let role = null;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    if (pid !== null) return;
    pid = e.pointerId;
    try { el.setPointerCapture(e.pointerId); } catch {}
    role = roleFor(which, currentArcContext());
    arcLocks[which] = role;
    pressFeedback(el);
    markManualInput();
    if (!state.sim) return;
    if (role === "shoot") state.sim.input.shootHeld = true;
    else if (role === "pass") state.sim.input.passHeld = true;
    else if (role === "check") state.sim.input.hitPressed = true;
    else if (role === "switch") state.sim.input.switchPressed = true;
    else if (role === "deke") state.sim.input.dekePressed = true;
    else if (role === "poke") state.sim.input.pokePressed = true;
  });
  const finish = (e, cancelled) => {
    if (pid === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== pid) return;
    pid = null;
    el.classList.remove("pressed");
    if (state.sim) {
      if (role === "shoot") { if (cancelled) state.sim.input.shootCancel = true; state.sim.input.shootHeld = false; }
      else if (role === "pass") { if (cancelled) state.sim.input.passCancel = true; state.sim.input.passHeld = false; }
    }
    arcLocks[which] = null;
    role = null;
  };
  el.addEventListener("pointerup", (e) => finish(e, false));
  el.addEventListener("pointercancel", (e) => finish(e, true));
  el.addEventListener("lostpointercapture", (e) => finish(e, false));

  // Optional Button-edge tick (Android, off by default): tick when a sliding thumb enters the button.
  el.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "touch" && e.buttons) haptic("edge");
  });
}

function setupActionButtons() {
  // 4-button classic fallback keeps its fixed mapping
  bindHold($("btn-shoot"), "shootHeld");
  bindHold($("btn-pass"), "passHeld");
  bindTap($("btn-hit"), "hitPressed");
  bindTap($("btn-switch"), "switchPressed");
  // 2-button context arc
  bindArcButton("arc-primary", "primary");
  bindArcButton("arc-secondary", "secondary");
  bindArcButton("arc-extra", "extra");
  // Build the 12 cream halo ticks for full-charge rings
  document.querySelectorAll(".arc-charge").forEach((svg) => {
    const g = svg.querySelector(".arc-charge-ticks");
    const c = Number(svg.getAttribute("viewBox").split(" ")[2]) / 2;
    const r0 = c - 12, r1 = c - 5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
      ln.setAttribute("x1", (c + Math.cos(a) * r0).toFixed(1));
      ln.setAttribute("y1", (c + Math.sin(a) * r0).toFixed(1));
      ln.setAttribute("x2", (c + Math.cos(a) * r1).toFixed(1));
      ln.setAttribute("y2", (c + Math.sin(a) * r1).toFixed(1));
      g.appendChild(ln);
    }
    const fg = svg.querySelector(".arc-charge-fg");
    const rr = Number(fg.getAttribute("r"));
    const circ = 2 * Math.PI * rr;
    fg.style.strokeDasharray = String(circ);
    fg.style.strokeDashoffset = String(circ);
  });
  // HD-23: Build 8 radial violet DEKE burst ticks & cooldown sweep circle on tertiary button
  const cdSvg = document.querySelector("#arc-extra .arc-cooldown");
  if (cdSvg) {
    const tg = cdSvg.querySelector(".arc-deke-ticks");
    const c = 44;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
      ln.setAttribute("x1", (c + Math.cos(a) * 36).toFixed(1));
      ln.setAttribute("y1", (c + Math.sin(a) * 36).toFixed(1));
      ln.setAttribute("x2", (c + Math.cos(a) * 44).toFixed(1));
      ln.setAttribute("y2", (c + Math.sin(a) * 44).toFixed(1));
      tg.appendChild(ln);
    }
    const cdFg = cdSvg.querySelector(".arc-cd-fg");
    const rr = Number(cdFg.getAttribute("r"));
    const circ = 2 * Math.PI * rr;
    cdFg.style.strokeDasharray = String(circ);
    cdFg.style.strokeDashoffset = String(circ);
  }
}

// Charge rings: SHOOT uses shot charge, PASS uses pass charge.
function updateChargeRings(sim) {
  const ctrl = sim.skaters?.find((s) => s.id === sim.controlledId);
  const shotCharge = ctrl ? ctrl.charge || 0 : 0;
  const passCharge = ctrl ? ctrl.passCharge || 0 : 0;
  // HD-38c: hidden Easter egg - the SHOOT ring only turns blue DURING the active blue-line wind-up
  // aura (after the human pressed Shoot), never before as a pre-shot hint.
  const spark = !!(ctrl && sim.isBlueShotCharging && sim.isBlueShotCharging(ctrl));
  const ring = $("charge-ring");
  if (ring) {
    const circ = 276.46;
    ring.style.strokeDashoffset = String(circ * (1 - shotCharge));
    ring.classList.toggle("blue-spark", spark);
  }
  const setArc = (btnId, lockedRole, liveRole) => {
    const btn = $(btnId);
    if (!btn) return;
    const svg = btn.querySelector(".arc-charge");
    const fg = svg.querySelector(".arc-charge-fg");
    const role = lockedRole || liveRole;
    const charge = role === "shoot" ? shotCharge : role === "pass" ? passCharge : 0;
    const rr = Number(fg.getAttribute("r"));
    const circ = 2 * Math.PI * rr;
    fg.style.strokeDashoffset = String(circ * (1 - charge));
    svg.classList.toggle("charging", charge > 0.01);
    const full = charge >= 0.999;
    svg.classList.toggle("full", full);
    btn.classList.toggle("full-charge", full);
    svg.classList.toggle("blue-spark", spark && role === "shoot");
  };
  setArc("arc-primary", arcLocks.primary, roleFor("primary", arcShownCtx));
  setArc("arc-secondary", arcLocks.secondary, roleFor("secondary", arcShownCtx));

  // HD-23: Tertiary DEKE (0.55s) / POKE (0.40s) clockwise draining cooldown ring
  const extra = $("arc-extra");
  if (extra && ctl.layout === "arc3") {
    const isOff = arcShownCtx === "offense";
    const cdLeft = ctrl ? (isOff ? (ctrl.dekeCooldown || 0) : (ctrl.pokeCooldown || 0)) : 0;
    const cdMax = isOff ? 0.79 : 0.40;
    const frac = Math.max(0, Math.min(1, cdLeft / cdMax));
    const onCd = frac > 0.01;
    extra.classList.toggle("on-cooldown", onCd);
    extra.classList.toggle("cd-poke", !isOff);
    const cdFg = extra.querySelector(".arc-cd-fg");
    if (cdFg) {
      const rr = Number(cdFg.getAttribute("r"));
      const circ = 2 * Math.PI * rr;
      cdFg.style.strokeDashoffset = String(circ * (1 - frac));
    }
    if (prevTertiaryCooldown > 0.01 && !onCd) {
      extra.classList.remove("cd-ready");
      void extra.offsetWidth;
      extra.classList.add("cd-ready");
      setTimeout(() => extra.classList.remove("cd-ready"), 105);
    }
    prevTertiaryCooldown = frac;
  } else if (extra) {
    extra.classList.remove("on-cooldown", "cd-poke", "cd-ready");
    prevTertiaryCooldown = 0;
  }
}

function triggerTertiaryAnim(cls, ms) {
  const extra = $("arc-extra");
  if (!extra) return;
  extra.classList.remove(cls);
  void extra.offsetWidth;
  extra.classList.add(cls);
  setTimeout(() => extra.classList.remove(cls), ms);
}

// Drain sim feedback events -> Android haptics & button micro-animations
function drainFxEvents(sim) {
  if (!sim.fxEvents || sim.fxEvents.length === 0) return;
  const evs = sim.fxEvents.splice(0, sim.fxEvents.length);
  for (const ev of evs) {
    if (ev.type === "check" || ev.type === "post") haptic("impact");
    else if (ev.type === "save" && ev.speed >= 380) haptic("impact");
    else if (ev.type === "goal") haptic(ev.team === "hogs" ? "goal" : "goalAgainst");
    else if (ev.type === "deke") { haptic("press"); triggerTertiaryAnim("deke-burst", 125); }
    else if (ev.type === "poke") { triggerTertiaryAnim("poke-pulse", 255); }
    else if (ev.type === "pokeHit") { haptic("pokeHit"); triggerTertiaryAnim("poke-pulse", 255); }
    else if (ev.type === "dekeCooldown" || ev.type === "pokeCooldown") { triggerTertiaryAnim("cd-shake", 90); }
  }
}

// ---- Controls settings modal ----
function syncControlsSettingsUi() {
  document.querySelectorAll("#opt-layout .opt-btn").forEach((b) => b.classList.toggle("active", b.dataset.layout === ctl.layout));
  const setT = (id, on) => { const b = $(id); b.setAttribute("aria-pressed", on ? "true" : "false"); b.textContent = on ? "ON" : "OFF"; };
  setT("opt-lefty", ctl.lefty);
  setT("opt-offswitch", ctl.offSwitch);
  setT("opt-haptics", ctl.haptics);
  setT("opt-edge", ctl.edge);
  const offRow = $("opt-offswitch-row");
  if (offRow) offRow.classList.toggle("hidden", ctl.layout !== "arc");
  $("opt-haptics-row").classList.toggle("hidden", !HAPTICS_SUPPORTED);
  $("opt-edge-row").classList.toggle("hidden", !HAPTICS_SUPPORTED);
}

function openControlsSettings() {
  syncControlsSettingsUi();
  $("overlay-controls").classList.remove("hidden");
}
function closeControlsSettings() {
  $("overlay-controls").classList.add("hidden");
}
function setupControlsSettings() {
  $("btn-menu-controls").onclick = () => { sound.unlock(); openControlsSettings(); };
  $("btn-pause-controls").onclick = () => { sound.unlock(); openControlsSettings(); };
  $("btn-controls-close").onclick = closeControlsSettings;
  $("overlay-controls").addEventListener("pointerdown", (e) => { if (e.target === $("overlay-controls")) closeControlsSettings(); });
  document.querySelectorAll("#opt-layout .opt-btn").forEach((b) => {
    b.onclick = () => {
      const val = b.dataset.layout;
      ctl.layout = val === "classic" ? "classic" : val === "arc" ? "arc" : "arc3";
      persistControlPrefs();
      applyControlPrefs();
    };
  });
  $("opt-lefty").onclick = () => { ctl.lefty = !ctl.lefty; persistControlPrefs(); applyControlPrefs(); };
  $("opt-offswitch").onclick = () => { ctl.offSwitch = !ctl.offSwitch; persistControlPrefs(); applyControlPrefs(); };
  $("opt-haptics").onclick = () => { ctl.haptics = !ctl.haptics; persistControlPrefs(); syncControlsSettingsUi(); if (ctl.haptics) haptic("press"); };
  $("opt-edge").onclick = () => { ctl.edge = !ctl.edge; persistControlPrefs(); syncControlsSettingsUi(); };
  applyControlPrefs();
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
$("nav-skills").onclick = () => showScreen("skills");

document.querySelectorAll("[data-back]").forEach((btn) => {
  btn.onclick = () => {
    const dest = btn.getAttribute("data-back");
    if (btn.id === "btn-lineup-back" && state.intermissionEdit) {
      cancelIntermissionLineup(true);
      return;
    }
    if (btn.id === "btn-lineup-back") state.pendingLaunch = null;
    showScreen(dest);
  };
});

$("btn-season-lineup").onclick = () => openEditLineup("season", "NCHL SEASON · TEAM LINEUP");
$("btn-skills-lineup").onclick = () => openEditLineup("skills", "SKILLS CHALLENGE · TEAM LINEUP");

$("btn-play-quick").onclick = () => {
  const rink = RINK_BY_ID[state.prefs.rinkId] || RINKS[0];
  openPregameLineup({
    mode: "quick",
    rinkId: rink.id,
    kicker: "QUICK GAME · PRE-GAME LINEUP",
    sub: `${rink.name} vs ${rink.opponent.name}`,
    btnLabel: "Drop Puck →",
    backScreen: "quick",
  });
};

$("btn-lineup-drop-puck").onclick = () => {
  sound.unlock();
  const pl = state.pendingLaunch;
  state.pendingLaunch = null;
  if (pl && pl.mode === "season") {
    state.activeSeasonGameIndex = pl.seasonGameIndex;
    launchGame({ mode: "season", rinkId: pl.rinkId });
  } else if (pl && pl.mode === "quick") {
    launchGame({ mode: "quick", rinkId: pl.rinkId || state.prefs.rinkId });
  }
  // HD-27: no standalone locker-room launch — Lineup only starts games from Quick Game / Season.
};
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
setupControlsSettings();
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
  controls: ctl,
  openIntermissionLineup,
  applyIntermissionLineup,
  cancelIntermissionLineup,
  startNextPeriodFromIntermission,
  hapticLog, // HD-22 verification: recorded vibration requests
  arcLocks,
};

// =========================================================================
// HD-39: BETWEEN-PERIOD INTERMISSION BOARD + LINEUP SWITCHING
// =========================================================================
function cloneLineupObj(l) {
  // HD-46: carry the optional strategy along (defaults Balanced / Balanced)
  return { offense: [...l.offense], defense: [...l.defense], goalie: l.goalie, strategy: normalizeStrategy(l && l.strategy) };
}

function intermissionActive() {
  const sim = state.sim;
  return !!sim && !sim.finished && (sim.mode === "quick" || sim.mode === "season") && sim.phase === "intermission";
}

function shortNameOf(id) {
  const p = HOGS_BY_ID[id];
  if (!p) return "";
  return `#${p.number} ${p.shortName || p.name}`;
}

function nameChip(id) {
  return '<span class="il-name">' + shortNameOf(id) + "</span>";
}

function updateIntermissionBoard() {
  const ov = $("overlay-intermission");
  if (!ov) return;
  const show = state.screen === "game" && intermissionActive() && !state.sim.paused;
  ov.classList.toggle("hidden", !show);
  const controls = $("controls-hockey");
  if (controls && (state.sim?.mode === "quick" || state.sim?.mode === "season")) {
    controls.classList.toggle("intermission-hidden", intermissionActive());
  }
  if (!show) return;
  const sim = state.sim;
  const next = sim.nextPeriodNumber();
  $("intermission-kicker").textContent = sim.mode === "season" ? "NCHL SEASON · INTERMISSION" : "QUICK GAME · INTERMISSION";
  $("intermission-title").textContent =
    sim.period === 3 ? "TIED AFTER REGULATION" : `END OF PERIOD ${sim.period}`;
  $("intermission-score").textContent = `HOGS ${sim.score.hogs} - ${sim.score.opp} ${sim.rink.opponent.shortName}`;
  $("btn-intermission-start").textContent = next === 4 ? "START OVERTIME →" : `START PERIOD ${next} →`;
  const lu = sim.getMatchLineup();
  const lines = $("intermission-lines");
  const html =
    `<div class="intermission-line"><b>OFF</b><span>${lu.offense.map(nameChip).join("")}</span></div>` +
    `<div class="intermission-line"><b>DEF</b><span>${lu.defense.map(nameChip).join("")}</span></div>` +
    `<div class="intermission-line"><b>G</b><span>${nameChip(lu.goalie)}</span></div>`;
  if (lines.innerHTML !== html) lines.innerHTML = html;
  $("intermission-note").classList.toggle("hidden", !state.intermissionApplied);
  $("intermission-foot").textContent = next === 4 ? "Fresh ice for overtime once you start" : "Fresh ice for the next period once you start";
}

function openIntermissionLineup() {
  if (!intermissionActive()) return;
  sound.unlock();
  sound.uiClick(false);
  const sim = state.sim;
  state.intermissionEdit = {
    backupLocker: cloneLineupObj(state.lineup),
    pendingLaunch: state.pendingLaunch,
  };
  state.lineup = cloneLineupObj(sim.getMatchLineup());
  state.lineup.strategy = normalizeStrategy(sim.strategy); // HD-46 draft strategy
  state.swapPick = null;
  state.poppedIds.clear();
  showScreen("lineup"); // stops the game loop; the intermission stays frozen
}

function returnToIntermission() {
  showScreen("game");
  resizeCanvas();
  startLoop();
  updateIntermissionBoard();
}

function applyIntermissionLineup() {
  const ie = state.intermissionEdit;
  if (!ie) return;
  sound.unlock();
  const sim = state.sim;
  const draft = cloneLineupObj(state.lineup);
  const draftStrategy = normalizeStrategy(state.lineup && state.lineup.strategy);
  let changed = false;
  if (sim && intermissionActive()) {
    const before = sim.getMatchLineup();
    changed = JSON.stringify(before) !== JSON.stringify(draft);
    if (changed) sim.applyLineup(draft);
    // HD-46: strategy changes made during intermission apply to the live match immediately
    const beforeStrat = normalizeStrategy(sim.strategy);
    if (beforeStrat.offense !== draftStrategy.offense || beforeStrat.defense !== draftStrategy.defense) {
      sim.setStrategy(draftStrategy);
      changed = true;
      if (ie.backupLocker) {
        ie.backupLocker.strategy = { ...draftStrategy };
        saveLineup(ie.backupLocker);
      }
    }
  }
  state.intermissionEdit = null;
  state.lineup = ie.backupLocker; // saved locker-room lineup is untouched by between-period changes
  state.pendingLaunch = ie.pendingLaunch;
  state.swapPick = null;
  if (changed) state.intermissionApplied = true;
  sound.uiClick(true);
  haptic("swap");
  persistActiveGameNow(); // Resume keeps the switched lineup
  returnToIntermission();
}

function cancelIntermissionLineup(navigate) {
  const ie = state.intermissionEdit;
  if (!ie) return;
  state.intermissionEdit = null;
  state.lineup = ie.backupLocker;
  state.pendingLaunch = ie.pendingLaunch;
  state.swapPick = null;
  if (navigate) {
    sound.uiClick(false);
    returnToIntermission();
  }
}

function startNextPeriodFromIntermission() {
  if (!intermissionActive()) return;
  sound.unlock();
  if (state.sim.startNextPeriod()) {
    state.intermissionApplied = false;
    sound.uiClick(true);
    persistActiveGameNow();
    updateIntermissionBoard();
  }
}

$("btn-intermission-lineup").onclick = openIntermissionLineup;
$("btn-intermission-start").onclick = startNextPeriodFromIntermission;
$("btn-intermission-apply").onclick = applyIntermissionLineup;
$("btn-intermission-cancel").onclick = () => cancelIntermissionLineup(true);

// Auto-save active 5v5 game state when pausing, switching apps, or closing tab
function persistActiveGameNow() {
  if ((state.screen === "game" || state.intermissionEdit) && state.sim && !state.sim.finished && (state.sim.mode === "quick" || state.sim.mode === "season")) {
    const snap = state.sim.serializeState({ activeSeasonGameIndex: state.activeSeasonGameIndex, slotId: state.activeSlotId, seasonNumber: state.season?.seasonNumber ?? 1 });
    if (snap) saveActiveGame(snap);
  }
}
window.addEventListener("pagehide", persistActiveGameNow);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") persistActiveGameNow();
});

// ---------------------------------------------------------------------------
// HD-43: Installable offline PWA - service worker + main-menu "INSTALL APP"
// ---------------------------------------------------------------------------
let deferredInstallPrompt = null;

function isStandaloneApp() {
  try {
    return (window.matchMedia && (window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches)) || window.navigator.standalone === true;
  } catch (_) { return false; }
}

function isAppleTouchDevice() {
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function refreshInstallButton() {
  const btn = $("btn-install-app");
  if (!btn) return;
  btn.classList.toggle("hidden", isStandaloneApp());
}

function openInstallGuide() {
  const overlay = $("overlay-install");
  if (!overlay) return;
  const apple = isAppleTouchDevice();
  $("install-steps-ios")?.classList.toggle("is-primary", apple);
  $("install-steps-other")?.classList.toggle("is-primary", !apple);
  overlay.classList.remove("hidden");
}

function closeInstallGuide() {
  $("overlay-install")?.classList.add("hidden");
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  refreshInstallButton();
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  $("btn-install-app")?.classList.add("hidden");
  closeInstallGuide();
});

if ($("btn-install-app")) {
  $("btn-install-app").onclick = async () => {
    sound.unlock();
    sound.uiClick(true);
    if (deferredInstallPrompt) {
      const promptEvent = deferredInstallPrompt;
      deferredInstallPrompt = null; // a prompt event can only be used once
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === "accepted") $("btn-install-app")?.classList.add("hidden");
      } catch (_) {
        openInstallGuide();
      }
      return;
    }
    openInstallGuide();
  };
}
if ($("btn-install-close")) $("btn-install-close").onclick = () => { sound.uiClick(false); closeInstallGuide(); };
$("overlay-install")?.addEventListener("pointerdown", (e) => { if (e.target === $("overlay-install")) closeInstallGuide(); });

// HD-45: Credits & Special Thanks card
function openCredits() {
  $("overlay-credits")?.classList.remove("hidden");
}
function closeCredits() {
  $("overlay-credits")?.classList.add("hidden");
}
if ($("btn-menu-credits")) $("btn-menu-credits").onclick = () => { sound.unlock(); sound.uiClick(true); openCredits(); };
if ($("btn-credits-close")) $("btn-credits-close").onclick = () => { sound.uiClick(false); closeCredits(); };
$("overlay-credits")?.addEventListener("pointerdown", (e) => { if (e.target === $("overlay-credits")) closeCredits(); });
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("overlay-credits") && !$("overlay-credits").classList.contains("hidden")) closeCredits();
});
refreshInstallButton();

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.protocol === "http:")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => { /* offline install unsupported - game still plays normally */ });
  });
}

// =========================================================================
// HD-45: OFFICIAL RULED-PAPER SCORESHEET (post-game) + NCHL SEASON STAT SHEET
// =========================================================================
function ssEsc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function ssPct(saves, shots) {
  if (!shots) return "&mdash;";
  const v = Math.max(0, Math.min(1, saves / shots));
  return v.toFixed(3).replace(/^0/, "");
}
function ssLast(name) {
  const parts = String(name || "").trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(" ") : parts[0] || "";
}
function ssPeriodLabel(p) {
  return p === 4 ? "OT" : p === 5 ? "SO" : String(p ?? "");
}
function ssScoringTable(title, goals, rows) {
  let body = "";
  for (let i = 0; i < rows; i++) {
    const g = goals[i];
    body += g
      ? `<tr><td>${i + 1}</td><td>${ssEsc(ssPeriodLabel(g.period))}</td><td>${ssEsc(g.timeStr || "")}</td><td>${ssEsc(g.number)}</td><td>${g.assistNumber != null ? ssEsc(g.assistNumber) : ""}</td></tr>`
      : `<tr><td class="ss-empty">${i + 1}</td><td></td><td></td><td></td><td></td></tr>`;
  }
  return `<table class="ss-table ss-scoring"><colgroup><col style="width:14%"><col style="width:16%"><col style="width:26%"><col style="width:22%"><col style="width:22%"></colgroup>
    <tr class="ss-band"><th colspan="5">${ssEsc(title)}</th></tr>
    <tr><th>#</th><th>P</th><th>TIME</th><th>G</th><th>A</th></tr>${body}</table>`;
}
function ssGoalieTable(title, rows) {
  const body = rows.length
    ? rows.map((g) => `<tr><td class="ss-name">${g.number != null ? "#" + ssEsc(g.number) + " " : ""}${ssEsc(g.name)}</td><td>${g.shots}</td><td>${g.saves}</td><td>${ssPct(g.saves, g.shots)}</td></tr>`).join("")
    : `<tr><td class="ss-empty ss-name">&mdash;</td><td></td><td></td><td></td></tr>`;
  return `<table class="ss-table ss-goalie"><colgroup><col style="width:40%"><col style="width:21%"><col style="width:21%"><col style="width:18%"></colgroup>
    <tr class="ss-band"><th colspan="4">${ssEsc(title)}</th></tr>
    <tr><th class="ss-name">NAME</th><th>SHOTS</th><th>SAVES</th><th>SV%</th></tr>${body}</table>`;
}

function buildPostGameScoresheet(res) {
  const rink = RINK_BY_ID[res.rinkId] || {};
  const oppName = res.oppName || rink.opponent?.name || "Opponent";
  const oppShort = rink.opponent?.shortName || oppName;
  const hogsAway = res.hogsJerseyId === "white";
  const ps = res.periodScores || { hogs: [0, 0, 0], opp: [0, 0, 0] };
  const cols = Math.max(ps.hogs?.length || 3, ps.opp?.length || 3);
  const hasOT = cols >= 4;
  const hasSO = cols >= 5;
  const colHeads = ["P1", "P2", "P3"].concat(hasOT ? ["OT"] : []).concat(hasSO ? ["SO"] : []);
  const sum = (a) => (a || []).reduce((x, y) => x + (Number(y) || 0), 0);
  const lineRow = (label, arr, total) => `<tr><td class="ss-lbl">${ssEsc(label)}</td>${colHeads.map((_, i) => `<td>${i === 4 ? (arr[i] ? 1 : 0) : (arr[i] ?? 0)}</td>`).join("")}<td class="ss-total">${total}</td></tr>`;
  const log = Array.isArray(res.goalLog) ? res.goalLog : [];
  const hg = log.filter((g) => g.team === "hogs");
  const og = log.filter((g) => g.team === "opp");
  const rows = Math.max(6, hg.length, og.length);
  const players = Array.isArray(res.playerStats) ? res.playerStats : [];
  const box = players.map((p) => `<tr><td>${ssEsc(p.number)}</td><td class="ss-name">${ssEsc(p.name)}${p.isGoalie ? " (G)" : ""}</td><td>${p.goals}</td><td>${p.assists}</td><td>${p.points}</td><td>${p.sog}</td><td>${p.hits}</td></tr>`).join("");
  const tot = (k) => players.reduce((x, p) => x + (Number(p[k]) || 0), 0);
  const hogsGoalies = players.filter((p) => p.isGoalie).map((p) => ({ number: p.number, name: p.name, shots: p.goalieShots || 0, saves: p.goalieSaves || 0 }));
  const og2 = res.oppGoalieStats || { name: "Goalie", shots: res.shots?.hogs || 0, saves: Math.max(0, (res.shots?.hogs || 0) - (res.hogsScore || 0)) };
  const stars = Array.isArray(res.threeStars) ? res.threeStars : [];
  const starCells = [0, 1, 2].map((i) => {
    const s = stars[i];
    if (!s) return `<td class="ss-empty">&mdash;</td>`;
    const team = s.team === "hogs" ? "HOGS" : oppShort;
    const line = s.isGoalie && !s.goals ? `${s.saves} SV` : `${s.goals}G ${s.assists}A`;
    return `<td>#${ssEsc(s.number)} ${ssEsc(s.name)}<br><span style="font-size:9px;color:#475569">${ssEsc(team)} &middot; ${ssEsc(line)}</span></td>`;
  }).join("");
  const finalTag = res.wentSO ? " (SO)" : res.wentOT ? " (OT)" : "";
  const homeName = hogsAway ? oppName : "14U HOGS BLACK";
  const awayName = hogsAway ? "14U HOGS BLACK" : oppName;
  return `
    <h3 class="ss-title" id="scoresheet-title">OFFICIAL GAME SCORESHEET</h3>
    <p class="ss-subtitle">NORTH CAROLINA HOCKEY LEAGUE &middot; FINAL${finalTag}</p>
    <table class="ss-table">
      <colgroup><col style="width:22%"><col style="width:78%"></colgroup>
      <tr><td class="ss-lbl">LEAGUE:</td><td class="ss-name ss-ink-black">NCHL</td></tr>
      <tr><td class="ss-lbl">LOCATION:</td><td class="ss-name ss-ink-black">${ssEsc(res.rinkName || rink.name || "")}</td></tr>
      <tr><td class="ss-lbl">HOME:</td><td class="ss-name ss-ink-black">${ssEsc(homeName)}</td></tr>
      <tr><td class="ss-lbl">AWAY:</td><td class="ss-name ss-ink-black">${ssEsc(awayName)}</td></tr>
    </table>
    <table class="ss-table">
      <tr class="ss-band"><th colspan="${colHeads.length + 2}">PERIOD LINE SCORE</th></tr>
      <tr><th class="ss-name">TEAM</th>${colHeads.map((c) => `<th>${c}</th>`).join("")}<th>T</th></tr>
      ${lineRow("HOGS", ps.hogs || [], res.hogsScore)}
      ${lineRow(String(oppShort).toUpperCase(), ps.opp || [], res.oppScore)}
    </table>
    <div class="ss-pair">
      ${ssScoringTable("HOGS SCORING", hg, rows)}
      ${ssScoringTable("OPP SCORING", og, rows)}
    </div>
    <table class="ss-table">
      <colgroup><col style="width:10%"><col style="width:40%"><col style="width:10%"><col style="width:10%"><col style="width:10%"><col style="width:10%"><col style="width:10%"></colgroup>
      <tr class="ss-band"><th colspan="7">HOGS PLAYER BOX SCORE</th></tr>
      <tr><th>#</th><th class="ss-name">PLAYER</th><th>G</th><th>A</th><th>PTS</th><th>SOG</th><th>HIT</th></tr>
      ${box || `<tr><td colspan="7" class="ss-empty">&mdash;</td></tr>`}
      <tr><td class="ss-lbl" colspan="2">TOTALS</td><td class="ss-total">${tot("goals")}</td><td class="ss-total">${tot("assists")}</td><td class="ss-total">${tot("points")}</td><td class="ss-total">${tot("sog")}</td><td class="ss-total">${tot("hits")}</td></tr>
    </table>
    <div class="ss-pair ss-pair-goalie">
      ${ssGoalieTable("HOGS GOALIE STATS", hogsGoalies)}
      ${ssGoalieTable("OPP GOALIE STATS", [{ number: og2.number, name: og2.name, shots: og2.shots || 0, saves: og2.saves || 0 }])}
    </div>
    <table class="ss-table ss-stars">
      <tr class="ss-band"><th>1ST STAR</th><th>2ND STAR</th><th>3RD STAR</th></tr>
      <tr>${starCells}</tr>
    </table>
    <div class="ss-pair">
      <table class="ss-table"><tr class="ss-band"><th>HOGS COACH SIGNOFF</th></tr><tr><td class="ss-sign">Ben Boytor</td></tr></table>
      <table class="ss-table"><tr class="ss-band"><th>OPP COACH SIGNOFF</th></tr><tr><td class="ss-sign">${ssEsc(rink?.opponent?.coach || "")}</td></tr></table>
    </div>
    <p class="ss-foot">HILLSBOROUGH HOGS &middot; HOGS FIVE OFFICIAL SCOREKEEPER</p>`;
}

function buildSeasonStatSheet(season) {
  const s = season || {};
  const h = s.standings?.hogs || { w: 0, l: 0, otl: 0 };
  const ps = s.playerStats && typeof s.playerStats === "object" ? Object.values(s.playerStats).filter((e) => e && e.id) : [];
  const played = (s.schedule || []).filter((g) => g.played).length;
  const head = `
    <h3 class="ss-title" id="scoresheet-title">OFFICIAL NCHL<br>SEASON STAT SHEET</h3>
    <p class="ss-subtitle">NCHL SEASON ${ssEsc(s.seasonNumber || 1)} &middot; 14U HOGS BLACK &middot; ${h.w || 0}-${h.l || 0}-${h.otl || 0}</p>`;
  if (!ps.length) {
    return head + `<p class="ss-note">${played ? "No official player stats recorded for this season yet. Stats are recorded from your next completed season game." : "Play your first season game to start recording official stats!"}</p>
      <table class="ss-table"><tr class="ss-band"><th colspan="8">SKATERS</th></tr><tr><th>#</th><th class="ss-name">PLAYER</th><th>GP</th><th>G</th><th>A</th><th>PTS</th><th>SOG</th><th>HIT</th></tr>
      ${[0, 1, 2, 3, 4, 5].map(() => "<tr><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>").join("")}</table>`;
  }
  const skaters = ps.slice().sort((a, b) => (b.points || 0) - (a.points || 0) || (b.goals || 0) - (a.goals || 0) || ssLast(a.name).localeCompare(ssLast(b.name)));
  const rows = skaters.map((p) => `<tr><td>${ssEsc(p.number)}</td><td class="ss-name">${ssEsc(p.name)}</td><td>${p.gp || 0}</td><td>${p.goals || 0}</td><td>${p.assists || 0}</td><td>${p.points || 0}</td><td>${p.sog || 0}</td><td>${p.hits || 0}</td></tr>`).join("");
  const goalies = ps.filter((p) => (p.goalieGames || 0) > 0).sort((a, b) => (b.goalieGames || 0) - (a.goalieGames || 0) || a.number - b.number);
  const grows = goalies.length
    ? goalies.map((p) => {
        const sa = p.goalieShots || 0, sv = p.goalieSaves || 0;
        const ga = Math.max(0, sa - sv);
        const gaa = p.goalieGames ? (ga / p.goalieGames).toFixed(2) : "&mdash;";
        return `<tr><td>${ssEsc(p.number)}</td><td class="ss-name">${ssEsc(p.name)}</td><td>${p.goalieGames || 0}</td><td>${p.goalieWins || 0}</td><td>${sa}</td><td>${sv}</td><td>${ssPct(sv, sa)}</td></tr>`;
      }).join("")
    : `<tr><td colspan="7" class="ss-empty">&mdash;</td></tr>`;
  return head + `
    <table class="ss-table">
      <colgroup><col style="width:9%"><col style="width:35%"><col style="width:9%"><col style="width:9%"><col style="width:9%"><col style="width:10%"><col style="width:10%"><col style="width:9%"></colgroup>
      <tr class="ss-band"><th colspan="8">SKATERS &middot; CUMULATIVE</th></tr>
      <tr><th>#</th><th class="ss-name">PLAYER</th><th>GP</th><th>G</th><th>A</th><th>PTS</th><th>SOG</th><th>HIT</th></tr>
      ${rows}
    </table>
    <table class="ss-table">
      <colgroup><col style="width:9%"><col style="width:35%"><col style="width:10%"><col style="width:9%"><col style="width:11%"><col style="width:11%"><col style="width:15%"></colgroup>
      <tr class="ss-band"><th colspan="7">GOALIES &middot; CUMULATIVE</th></tr>
      <tr><th>#</th><th class="ss-name">GOALIE</th><th>GP</th><th>W</th><th>SA</th><th>SV</th><th>SV%</th></tr>
      ${grows}
    </table>
    <div class="ss-pair">
      <table class="ss-table"><tr class="ss-band"><th>HOGS COACH SIGNOFF</th></tr><tr><td class="ss-sign">Ben Boytor</td></tr></table>
      <table class="ss-table"><tr class="ss-band"><th>LEAGUE SIGNOFF</th></tr><tr><td class="ss-sign"></td></tr></table>
    </div>
    <p class="ss-foot">GP GAMES PLAYED &middot; SA SHOTS AGAINST &middot; SV SAVES</p>`;
}

function openScoresheet(html) {
  const ov = $("overlay-scoresheet");
  if (!ov) return;
  $("scoresheet-paper").innerHTML = html;
  $("scoresheet-paper").scrollTop = 0;
  ov.classList.remove("hidden");
}
function closeScoresheet() {
  $("overlay-scoresheet")?.classList.add("hidden");
}
if ($("btn-scoresheet-close")) $("btn-scoresheet-close").onclick = () => { sound.uiClick(false); closeScoresheet(); };
$("overlay-scoresheet")?.addEventListener("pointerdown", (e) => { if (e.target === $("overlay-scoresheet")) closeScoresheet(); });
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("overlay-scoresheet") && !$("overlay-scoresheet").classList.contains("hidden")) closeScoresheet();
});
if ($("btn-season-stats")) $("btn-season-stats").onclick = () => {
  sound.unlock(); sound.uiClick(true);
  openScoresheet(buildSeasonStatSheet(loadActiveSlot().season));
};

// HD-46: championship photo modal close
if ($("btn-champ-photo-close")) $("btn-champ-photo-close").onclick = () => { sound.uiClick(false); closeChampPhotoModal(); };
if ($("overlay-champ-photo")) $("overlay-champ-photo").addEventListener("click", (e) => { if (e.target === $("overlay-champ-photo")) closeChampPhotoModal(); });
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("overlay-champ-photo") && !$("overlay-champ-photo").classList.contains("hidden")) closeChampPhotoModal();
});
