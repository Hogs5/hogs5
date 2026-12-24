import { getSkaterSheet, getGoalieFrames, getBenchPlayerSprite, getSpectatorSprite } from "./sprites.js";

// Offscreen low-res GBA internal pixel buffer for authentic NHL 2002 (GBA) crisp nearest-neighbor rendering
let gbaBufCanvas = null;
let gbaBufCtx = null;

function getGbaBuffer(w, h) {
  if (!gbaBufCanvas) {
    gbaBufCanvas = document.createElement("canvas");
    gbaBufCtx = gbaBufCanvas.getContext("2d");
  }
  if (gbaBufCanvas.width !== w || gbaBufCanvas.height !== h) {
    gbaBufCanvas.width = w;
    gbaBufCanvas.height = h;
  }
  gbaBufCtx.imageSmoothingEnabled = false;
  return { canvas: gbaBufCanvas, ctx: gbaBufCtx };
}

// Classic NHL 2002 (GBA) Blue 5-Point Pixel Star under the user-controlled skater
function drawGbaStar(ctx, cx, cy, outerR, innerR, fillCol, strokeCol) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
    const px = Math.round(cx + Math.cos(a) * r);
    const py = Math.round(cy + Math.sin(a) * r * 0.52);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fillCol;
  ctx.fill();
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// Classic NHL 2002 (GBA) Picture-in-Picture Faceoff Square (top-left inset during faceoffs!)
function drawFaceoffSquare(ctx, bufW, bufH, sim) {
  if (sim.phase !== "faceoff" || (sim.mode && sim.mode.startsWith("skills"))) return;

  const isCompact = bufW < 340;
  const boxSize = isCompact ? 76 : 104;
  const x0 = isCompact ? 6 : 10;
  // HD-24: offset cleanly below the centered PERIOD 1 banner on narrow portrait phones
  const y0 = isCompact ? 108 : 44;

  // Find the two actual centers taking the faceoff
  const hogsCenter = sim.skaters.find((s) => s.team === "hogs" && s.role !== "goalie" && s.slot === "C")
    || sim.skaters.find((s) => s.team === "hogs" && s.role !== "goalie");
  const oppCenter = sim.skaters.find((s) => s.team === "opp" && s.role !== "goalie" && s.slot === "C")
    || sim.skaters.find((s) => s.team === "opp" && s.role !== "goalie");

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Drop shadow
  ctx.fillStyle = "rgba(8, 12, 22, 0.75)";
  ctx.fillRect(x0 + 3, y0 + 3, boxSize, boxSize);

  // Outer black border + crisp white GBA inner frame
  ctx.fillStyle = "#0e1118";
  ctx.fillRect(x0, y0, boxSize, boxSize);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x0 + 2, y0 + 2, boxSize - 4, boxSize - 4);
  ctx.fillStyle = "#0e1118";
  ctx.fillRect(x0 + 4, y0 + 4, boxSize - 8, boxSize - 8);

  const ix = x0 + 5;
  const iy = y0 + 5;
  const iw = boxSize - 10;
  const ih = boxSize - 10;

  // Clip inside inset square
  ctx.beginPath();
  ctx.rect(ix, iy, iw, ih);
  ctx.clip();

  // Ice background
  ctx.fillStyle = "#e6f3fc";
  ctx.fillRect(ix, iy, iw, ih);

  // Top dark header strip ("FACEOFF")
  const hdrH = isCompact ? 11 : 13;
  ctx.fillStyle = "#111827";
  ctx.fillRect(ix, iy, iw, hdrH);
  ctx.fillStyle = "#facc15";
  ctx.font = `bold ${isCompact ? 7 : 8}px "Press Start 2P", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("FACEOFF", ix + iw * 0.5, iy + hdrH * 0.5 + 1);

  // Ice center line & faceoff dot
  const dotX = Math.round(ix + iw * 0.5);
  const dotY = Math.round(iy + hdrH + (ih - hdrH) * 0.64);
  ctx.fillStyle = "rgba(212, 32, 39, 0.28)";
  ctx.fillRect(ix, dotY - 2, iw, 4);
  ctx.strokeStyle = "#2563eb";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(dotX, dotY, iw * 0.34, iw * 0.16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#d42027";
  ctx.fillRect(dotX - 3, dotY - 2, 6, 4);

  // HD-23: Longer ~1.9s faceoff beat (0..0.38 square-up, 0.38..0.64 ref wind-up, 0.64..0.94 puck drop, 0.94..1.00 drop clash)
  const maxT = sim.faceoffDuration || 1.9;
  const rawProg = Math.max(0, Math.min(1, 1 - (sim.phaseTimer || 0) / maxT));
  const dropProg = rawProg < 0.62 ? 0 : Math.min(1, (rawProg - 0.62) / 0.32);

  // Zoomed-in 16-bit Pixel Referee (top-center, black & white stripes!)
  const refX = dotX;
  const refY = Math.round(iy + hdrH + (ih - hdrH) * 0.34);
  const sc = isCompact ? 1.5 : 2;
  // Ref pants
  ctx.fillStyle = "#0e1118";
  ctx.fillRect(refX - 4 * sc, refY + 2 * sc, 8 * sc, 5 * sc);
  // Ref black & white striped jersey
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(refX - 5 * sc, refY - 5 * sc, 10 * sc, 7 * sc);
  ctx.fillStyle = "#0e1118";
  for (let sx = -4; sx <= 4; sx += 2) {
    ctx.fillRect(refX + sx * sc, refY - 5 * sc, sc, 7 * sc);
  }
  // Orange ref armband
  ctx.fillStyle = "#f97316";
  ctx.fillRect(refX - 6 * sc, refY - 3 * sc, 2 * sc, 2 * sc);
  ctx.fillRect(refX + 4 * sc, refY - 3 * sc, 2 * sc, 2 * sc);
  // Ref helmet & face
  ctx.fillStyle = "#eab286";
  ctx.fillRect(refX - 3 * sc, refY - 8 * sc, 6 * sc, 3 * sc);
  ctx.fillStyle = "#0e1118";
  ctx.fillRect(refX - 3 * sc, refY - 10 * sc, 6 * sc, 3 * sc);
  // Ref wind-up & dropping arm + puck!
  const windLift = rawProg < 0.38 ? 0 : rawProg < 0.62 ? -Math.round(Math.sin(((rawProg - 0.38) / 0.24) * Math.PI) * 3 * sc) : 0;
  const puckDropY = Math.round(refY + windLift + (dotY - (refY + windLift)) * Math.pow(dropProg, 1.7));
  ctx.fillStyle = "#0e1118";
  ctx.fillRect(refX - 1 * sc, refY - 1 * sc + Math.min(0, windLift), 2 * sc, Math.max(2, Math.round((puckDropY - refY) * 0.45)));
  // Dropping black puck with crisp white glint
  ctx.fillStyle = "#090b10";
  ctx.fillRect(dotX - 3, puckDropY - 2, 6, 4);
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(dotX - 2, puckDropY - 2, 2, 1);
  // Crisp impact ring right when puck hits the dot
  if (rawProg >= 0.92) {
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(dotX, dotY, 7 + (rawProg - 0.92) * 65, 3 + (rawProg - 0.92) * 28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw the two actual opposing centers crouched left & right!
  const drawMiniCenter = (sk, kit, cx, flipRight) => {
    if (!sk) return;
    const isHogs = sk.team === "hogs";
    const opts = {
      jersey: kit.jersey,
      shoulder: kit.shoulder,
      trim: kit.trim,
      pants: isHogs ? (sk.pants === "red" ? "#d42027" : "#14161b") : (sk.pants === "red" ? "#d42027" : (sk.pants || kit.pants)),
      helmet: isHogs ? (sk.helmet || "#181a20") : (sk.helmet || kit.helmet),
      socks: isHogs ? null : (kit.socks || null),
      sockBand: isHogs ? null : (kit.sockBand || null),
      chestStripe: isHogs ? null : (kit.chestStripe || null),
      waistStripe: isHogs ? null : (kit.waistStripe || null),
      hair: sk.hair || "brown",
      ponytail: sk.ponytail || null,
      shield: sk.shield || "cage",
      crest: isHogs ? "hogs" : ((sim.rink && sim.rink.opponent && sim.rink.opponent.id) || null),
      crestKit: kit.isLight ? "away" : "home",
    };
    const frames = getSkaterSheet("skating", opts);
    if (!frames || !frames[0]) return;
    const sz = isCompact ? 40 : 54;
    ctx.save();
    ctx.translate(cx, dotY + 7);
    if (flipRight) ctx.scale(-1, 1);
    ctx.drawImage(frames[0], Math.round(-sz * 0.5), Math.round(-sz * 0.95), sz, sz);
    ctx.restore();
  };

  // Centers skate in subtly during the opening square-up beat
  const approach = Math.min(1, rawProg / 0.36);
  const slidePx = Math.round((1 - approach) * (isCompact ? 6 : 8));
  drawMiniCenter(hogsCenter, sim.hogsKit, Math.round(ix + iw * 0.27) - slidePx, true);
  drawMiniCenter(oppCenter, sim.oppKit, Math.round(ix + iw * 0.73) + slidePx, false);

  ctx.restore();
}

// Optional transparent center-ice crests (assets/logos/<teamId>.png)
// Loaded via assets/logos/manifest.json so missing crests never trigger 404 network errors.
const LOGO_FILE_ALIAS = { bears: "goldenbears" };
const centerLogoCache = new Map();
let centerLogoManifestLoaded = false;

export function registerCenterLogo(teamId, url) {
  const key = LOGO_FILE_ALIAS[teamId] || teamId;
  const img = new Image();
  img.onload = () => centerLogoCache.set(key, img);
  img.src = url;
}

function preloadCenterLogos() {
  if (centerLogoManifestLoaded || typeof fetch !== "function") return;
  centerLogoManifestLoaded = true;
  fetch("assets/logos/manifest.json")
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data || !Array.isArray(data.available)) return;
      for (const teamId of data.available) {
        if (typeof teamId !== "string" || !teamId) continue;
        const key = LOGO_FILE_ALIAS[teamId] || teamId;
        registerCenterLogo(key, `assets/logos/${key}.png`);
      }
    })
    .catch(() => {
      // Fallback stylized center-ice emblem stays active
    });
}
preloadCenterLogos();


// Hogs Five — Vertical (North-South) Zoomed Canvas 2D Renderer
// Hogs defend the BOTTOM (south) net and attack UP toward the TOP (north) net!

function roundRectPath(ctx, x, y, w, h, r) {
  const cr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + cr, y);
  ctx.arcTo(x + w, y, x + w, y + h, cr);
  ctx.arcTo(x + w, y + h, x, y + h, cr);
  ctx.arcTo(x, y + h, x, y, cr);
  ctx.arcTo(x, y, x + w, y, cr);
  ctx.closePath();
}

// Deterministic fast PRNG for spectators, rubber flecks, and wood grain (zero flicker)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Offscreen static arena backdrop cache (keeps 60fps locked on mobile!)
const arenaBackdropCache = new Map();
const ARENA_PAD = 196;

function getArenaBackdrop(sim) {
  const r = sim.rink;
  const bannerCount = sim.banners ? sim.banners.length : 0;
  const bannerKey = sim.banners ? sim.banners.map((b) => b.season ?? b.seasonNumber ?? "").join(",") : "";
  const key = [
    r.id,
    sim.iceW,
    sim.iceH,
    sim.hogsKit.jersey,
    sim.oppKit.jersey,
    bannerCount,
    bannerKey,
  ].join("|");

  if (arenaBackdropCache.has(key)) {
    return arenaBackdropCache.get(key);
  }

  const w = Math.ceil(sim.iceW + ARENA_PAD * 2);
  const h = Math.ceil(sim.iceH + ARENA_PAD * 2);
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");

  // Translate so drawing uses exact world coordinates relative to rinkLeft/rinkTop
  octx.save();
  octx.translate(ARENA_PAD - sim.rinkLeft, ARENA_PAD - sim.rinkTop);
  renderStaticArenaExterior(octx, sim);
  octx.restore();

  // Cap cache size to 4 venues to keep memory super light
  if (arenaBackdropCache.size >= 2) {
    const firstKey = arenaBackdropCache.keys().next().value;
    const old = arenaBackdropCache.get(firstKey);
    const oc = old && (old.canvas || old);
    if (oc && typeof oc.width === "number") { oc.width = 0; oc.height = 0; }
    arenaBackdropCache.delete(firstKey);
  }
  const entry = { canvas: off, offsetX: sim.rinkLeft - ARENA_PAD, offsetY: sim.rinkTop - ARENA_PAD };
  arenaBackdropCache.set(key, entry);
  return entry;
}

export function drawGame(ctx, canvas, sim) {
  const cw = canvas.width;
  const ch = canvas.height;
  const dpr = window.devicePixelRatio || 1;
  const viewW = cw / dpr;
  const viewH = ch / dpr;

  // HD-14 clarity pass: render the world at the display's NATIVE device resolution.
  // The old 1/2 (desktop) / 1/1.5 (mobile) GBA downsample crushed the 64x64 #8-styled sprites
  // and made jersey numbers + bench/overlook labels muddy. Now the pixel-art sprites, crowd,
  // nets and rink still draw with imageSmoothingEnabled = false (crisp 16-bit pixel edges)
  // while every number and label stays razor-sharp.
  const bufW = Math.max(200, Math.round(cw));
  const bufH = Math.max(200, Math.round(ch));
  // Faceoff square layout units = the old buffer units, scaled up crisply below.
  const layoutScale = viewW < 640 ? 1.5 : 2.0;
  const layoutW = Math.max(200, Math.round(viewW / layoutScale));
  const layoutH = Math.max(200, Math.round(viewH / layoutScale));
  const { canvas: gbaCanvas, ctx: g } = getGbaBuffer(bufW, bufH);

  g.save();
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#10141c";
  g.fillRect(0, 0, bufW, bufH);

  // Vertical Zoomed Camera:
  let zoom;
  if (viewW < 640) {
    zoom = Math.max(0.54, Math.min(0.84, viewW / (sim.iceW + 136)));
  } else {
    zoom = Math.max(1.04, Math.min(1.26, viewH / 680));
  }

  if (sim.phase === "shootout" || sim.mode === "skills_shootout") {
    zoom *= 0.92;
  } else if (sim.mode === "skills_zamboni") {
    zoom *= 0.90;
  }

  const cam = sim.getClampedCamera ? sim.getClampedCamera(viewW, viewH, zoom) : sim.cam;
  const bufZoom = zoom * (cw / Math.max(1, viewW));

  g.translate(Math.round(bufW * 0.5), Math.round(bufH * 0.5));
  // HD-22: camera nudge / shake (checks 3 px stepped, goals 4 px)
  const shakeOff = microShakeOffset(sim);
  if (shakeOff.x || shakeOff.y) g.translate(Math.round(shakeOff.x * (cw / Math.max(1, viewW))), Math.round(shakeOff.y * (cw / Math.max(1, viewW))));
  g.scale(bufZoom, bufZoom);
  g.translate(-Math.round(cam.x), -Math.round(cam.y));

  // 1. Cached 16-bit arena exterior (concourse, rubber matting, bleachers, GBA pixel crowd, GBA bench players, landmarks)
  const backdrop = getArenaBackdrop(sim);
  g.imageSmoothingEnabled = false;
  g.drawImage(backdrop.canvas, backdrop.offsetX, backdrop.offsetY);

  // 1b. Dynamic goal-cheer GBA crowd animation overlay
  if (sim.phase === "goal") {
    drawGoalCheerOverlay(g, sim);
  }
  // HD-40: hat-trick crowd (about half the fans bare-headed, arms up after tossing hats)
  if (sim.hatTrick && sim.hatTrick.active) drawHatTrickCrowdOverlay(g, sim);
  // HD-40: Lane Arena dads' beers (Lane only) + Queen City Royals bottom-left mezzanine restaurant
  drawLaneDadBeers(g, sim);
  drawRoyalsMezzanine(g, sim);

  // 1c. Lane Arena (Red Rink @ WCC) heater-kid Easter egg + landmark overlays (dynamic, per frame)
  if (sim.rink && (sim.rink.isRedRink || sim.rink.id === "invisalign")) {
    drawLaneArenaLandmarks(g, sim);
  }

  // 2. Ice sheet, kickplate, dasher boards, glass stanchions, netting, Zamboni doors, lines & center logo
  drawIceSheet(g, sim);

  // 2b. HD-40: hat-trick Zamboni doors swinging open for the ice crew
  drawHatTrickDoors(g, sim);
  // HD-40: heater kid drawn above the boards/glass so his full-concourse sprint is never hidden
  if (sim.rink && (sim.rink.isRedRink || sim.rink.id === "invisalign")) drawLaneHeaterEasterEgg(g, sim);

  // 3. Championship banners (hanging at Hogs home rink / north rafters)
  if (sim.banners && sim.banners.length > 0 && sim.rink.isHogsHome) {
    drawChampionshipBanners(g, sim);
  }

  // 4. Mode-specific ice objects
  if (sim.mode === "skills_cones") {
    drawCones(g, sim);
  }
  if (sim.mode === "skills_zamboni") {
    drawZamboniTunnelAndMachine(g, sim);
  }

  // 5. Vertical GBA Checkered-Mesh Nets + Red Goal Lamps
  if (sim.mode !== "skills_zamboni") {
    const topLit = sim.phase === "goal" && sim.lastGoalTeam === "hogs";
    const botLit = sim.phase === "goal" && sim.lastGoalTeam === "opp";
    drawNet(g, sim.centerX, sim.topGoalY, sim.netHalfW, sim.netDepth, "top", topLit);
    drawNet(g, sim.centerX, sim.botGoalY, sim.netHalfW, sim.netDepth, "bottom", botLit);
  }

  // 6. Skaters & Puck (Y-sorted for isometric depth)
  // HD-29 Coach's Board marker FX (under skaters)
  updateCoachFx(sim);

  if (sim.puck) {
    drawPuckTrail(g, sim.puck);
  }
  const visibleSkaters = sim.skaters
    .filter((s) => !(sim.phase === "shootout" && !s.activeInShootout))
    .sort((a, b) => a.y - b.y);
  for (const s of visibleSkaters) {
    drawSkater(g, sim, s);
    drawPokeReachAndSpark(g, s);
  }
  drawCrumbPuffs(g);
  if (sim.puck) {
    drawPuckHalo(g, sim.puck);
    drawPuck(g, sim.puck);
  }
  // HD-38: #47 blue-line charge energy around his stick blade + puck, above the yellow puck halo
  if (sim.puck && sim.puck.ownerId && sim.isBlueShotCharging) {
    const bs = sim.skaters.find((k) => k.id === sim.puck.ownerId);
    if (bs && sim.isBlueShotCharging(bs)) drawBlueChargePuckCluster(g, sim, bs);
  }

  // 6b. HD-40: hat-trick hats on the ice + ice-crew helpers
  drawHatTrickOnIce(g, sim);

  // 7. Crisp 16-bit Pixel Sparks (blue line energy, hits, goals, cones, snow spray)
  for (const sp of sim.sparks) {
    g.globalAlpha = Math.max(0, Math.min(1, sp.ttl * 2.2));
    g.fillStyle = sp.color;
    g.fillRect(Math.round(sp.x - 2.5), Math.round(sp.y - 2.5), 5, 5);
  }
  g.globalAlpha = 1;

  // 7b. HD-22 pixel shockwaves at check impacts & post clangs (world space)
  drawMicroShockwaves(g, sim);

  g.restore();

  // 8. Quiet bench yells & crowd speech bubbles (screen-space, big & readable on phones)
  const bubbleView = { bufZoom, camX: cam.x, camY: cam.y, bufW, bufH, dpr };
  drawBubbles(g, sim, bubbleView);

  // 8b. Lane Arena heater-kid crowd cheer bubble (screen-space)
  drawLaneHeaterBubble(g, sim, bubbleView);

  // 8c. HD-40: Queen City Royals mezzanine hockey-dad yells (screen-space)
  drawRoyalsDadBubbles(g, sim, bubbleView);

  // 9. Classic NHL 2002 (GBA) Picture-in-Picture Faceoff Square (top-left inset during faceoffs!)
  // Scale the faceoff layout so its sprites/text rasterize at native resolution (crisp, not muddy)
  g.save();
  g.scale(bufW / layoutW, bufH / layoutH);
  drawFaceoffSquare(g, layoutW, layoutH, sim);
  g.restore();

  // Blit the GBA pixel buffer up to the display canvas with crisp nearest-neighbor scaling!
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(gbaCanvas, 0, 0, bufW, bufH, 0, 0, cw, ch);
  ctx.restore();

  // HD-22: screen-space rink-edge flashes (checks / posts) + goal-light edge pulse + goal net burst
  drawMicroScreenFx(ctx, sim, { cw, ch, dpr, bufZoom, camX: cam.x, camY: cam.y, bufW, bufH });
}

// =========================================================================
// HD-22 — iOS-friendly visual micro-feedback (Artsy panels A–C)
// =========================================================================
const REDUCED_MOTION = typeof window !== "undefined" && window.matchMedia
  ? window.matchMedia("(prefers-reduced-motion: reduce)")
  : { matches: false };

function microShakeOffset(sim) {
  const sh = sim.fx && sim.fx.shake;
  if (!sh || REDUCED_MOTION.matches) return { x: 0, y: 0 };
  const t = sim.fx.clock - sh.t0;
  if (t < 0 || t >= sh.dur) return { x: 0, y: 0 };
  const k = 1 - t / sh.dur;
  if (sh.stepped) {
    // 8-frame stepped nudge
    const frame = Math.floor((t / sh.dur) * 8);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [-1, 1], [1, -1], [1, 1], [-1, -1]];
    const d = dirs[frame % dirs.length];
    return { x: d[0] * sh.amp * k, y: d[1] * sh.amp * k };
  }
  return { x: Math.sin(t * 90) * sh.amp * k, y: Math.cos(t * 70) * sh.amp * k };
}

// Stepped pixel ring: square pixels laid around a circle (16-bit, no blur)
function pixelRing(g, cx, cy, radius, px, color, alpha, count) {
  g.globalAlpha = alpha;
  g.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const x = Math.round((cx + Math.cos(a) * radius) / px) * px;
    const y = Math.round((cy + Math.sin(a) * radius) / px) * px;
    g.fillRect(x - px / 2, y - px / 2, px, px);
  }
  g.globalAlpha = 1;
}

// HD-23: DEKE 3 violet skater afterimages (30% / 45% / 62% alpha, fading over 220 ms)
function drawDekeAfterimages(ctx, s) {
  if (!s.dekeAfterimages || s.dekeAfterimages.length === 0) return;
  const alphas = [0.30, 0.45, 0.62];
  ctx.save();
  for (let i = 0; i < s.dekeAfterimages.length; i++) {
    const img = s.dekeAfterimages[i];
    const baseA = alphas[Math.min(alphas.length - 1, i)];
    const fade = Math.max(0, Math.min(1, img.ttl / (img.maxTtl || 0.22)));
    const a = baseA * fade;
    if (a <= 0.02) continue;
    const x = Math.round(img.x);
    const y = Math.round(img.y);
    const r = Math.round((s.radius || 15) * 0.92);
    ctx.globalAlpha = a;
    ctx.fillStyle = "#4C1D95";
    ctx.fillRect(x - r + 2, y - r - 8, (r - 2) * 2, r * 2 + 4);
    ctx.fillStyle = "#A78BFA";
    ctx.fillRect(x - r + 4, y - r - 6, (r - 4) * 2, r * 2);
    ctx.fillStyle = "#E9D5FF";
    ctx.fillRect(x - 5, y - r - 11, 10, 7);
  }
  ctx.restore();
}

// HD-23: POKE CHECK 3.5 px teal stick-reach line (6 px ink backing) + 8-arm contact spark on hit
function drawPokeReachAndSpark(ctx, s) {
  if (s.pokeTimer > 0) {
    const dur = s.pokeDuration || 0.25;
    const elapsed = dur - s.pokeTimer;
    let ext = 1;
    if (elapsed < 0.06) ext = elapsed / 0.06;
    else if (elapsed > 0.15) ext = Math.max(0, 1 - (elapsed - 0.15) / 0.10);
    const reach = 48 * ext;
    if (reach > 6) {
      const startX = s.x + s.pokeDirX * 10;
      const startY = s.y + s.pokeDirY * 10;
      const tipX = s.x + s.pokeDirX * reach;
      const tipY = s.y + s.pokeDirY * reach;
      const perpX = -s.pokeDirY;
      const perpY = s.pokeDirX;
      ctx.save();
      ctx.lineCap = "square";
      ctx.strokeStyle = "#070A12";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(Math.round(startX), Math.round(startY));
      ctx.lineTo(Math.round(tipX), Math.round(tipY));
      ctx.lineTo(Math.round(tipX + perpX * 8), Math.round(tipY + perpY * 8));
      ctx.stroke();
      ctx.strokeStyle = "#2DD4BF";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(Math.round(startX), Math.round(startY));
      ctx.lineTo(Math.round(tipX), Math.round(tipY));
      ctx.lineTo(Math.round(tipX + perpX * 8), Math.round(tipY + perpY * 8));
      ctx.stroke();
      ctx.restore();
    }
  }
  if (s.pokeSparkTimer > 0) {
    const t = Math.max(0, Math.min(1, s.pokeSparkTimer / 0.12));
    const cx = Math.round(s.pokeSparkX);
    const cy = Math.round(s.pokeSparkY);
    const armLen = Math.round(4 + (1 - t) * 9);
    ctx.save();
    ctx.globalAlpha = t;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      ctx.fillStyle = "#2DD4BF";
      for (let step = 3; step <= armLen; step += 3) {
        ctx.fillRect(Math.round(cx + dx * step) - 1, Math.round(cy + dy * step) - 1, 2, 2);
      }
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.restore();
  }
}

function drawMicroShockwaves(g, sim) {
  const fx = sim.fx;
  if (!fx) return;
  for (const w of fx.shockwaves) {
    const t = fx.clock - w.t0;
    const dur = w.kind === "post" ? 0.18 : 0.24;
    if (t < 0 || t > dur) continue;
    if (w.kind === "post") {
      // Amber 4-spark burst on the post
      const k = t / dur;
      g.fillStyle = "#FBBF24";
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        const r = 4 + k * 16;
        g.globalAlpha = 1 - k * 0.7;
        g.fillRect(Math.round(w.x + Math.cos(a) * r) - 2, Math.round(w.y + Math.sin(a) * r) - 2, 4, 4);
      }
      pixelRing(g, w.x, w.y, 5 + k * 14, 3, "#FDE68A", (1 - k) * 0.9, 10);
      g.globalAlpha = 1;
    } else {
      // 3-step white/cream pixel shockwave, scale 0.8 -> 1.9
      const step = Math.min(2, Math.floor((t / dur) * 3));
      const scale = [0.8, 1.35, 1.9][step];
      const alpha = [0.95, 0.75, 0.45][step];
      const base = w.big ? 16 : 12;
      pixelRing(g, w.x, w.y, base * scale, 3, step === 0 ? "#FFFFFF" : "#F7EFDC", alpha, 12 + step * 4);
      if (step === 0) {
        g.fillStyle = "#FFFFFF";
        g.fillRect(Math.round(w.x) - 3, Math.round(w.y) - 3, 6, 6);
      }
    }
  }
}

function drawMicroScreenFx(ctx, sim, v) {
  const fx = sim.fx;
  if (!fx) return;
  const W = v.cw / v.dpr;
  const H = v.ch / v.dpr;
  ctx.save();
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);

  // Rink-edge frame flash: white 90 ms on checks, amber 180 ms on post clangs
  if (fx.edge) {
    const t = fx.clock - fx.edge.t0;
    if (t >= 0 && t < fx.edge.dur) {
      const a = 1 - t / fx.edge.dur;
      ctx.globalAlpha = 0.35 + 0.6 * a;
      ctx.strokeStyle = fx.edge.color;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
      ctx.globalAlpha = 0.25 + 0.35 * a;
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 10, W - 20, H - 20);
      ctx.globalAlpha = 1;
    }
  }

  // Goal: 3-pulse 900 ms screen-edge goal-light pulse + pixel burst from the net
  if (fx.goal) {
    const t = fx.clock - fx.goal.t0;
    if (t >= 0 && t < 0.9) {
      const hogs = fx.goal.team === "hogs";
      const on = Math.floor(t / 0.15) % 2 === 0; // stepped on/off 150 ms
      if (on) {
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = hogs ? "#CF072C" : "#94A3B8";
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, W - 8, H - 8);
        if (hogs) {
          ctx.strokeStyle = "#FACC15";
          ctx.lineWidth = 3;
          ctx.strokeRect(11, 11, W - 22, H - 22);
        }
        ctx.globalAlpha = 1;
      }
    }
    if (t >= 0 && t < 0.7) {
      const hogs = fx.goal.team === "hogs";
      const cols = hogs ? ["#CF072C", "#FACC15", "#F7EFDC", "#F03A41"] : ["#94A3B8", "#CBD5E1", "#64748B"];
      // world -> screen
      const sx = W * 0.5 + (fx.goal.x - v.camX) * (v.bufZoom / v.dpr);
      const sy = H * 0.5 + (fx.goal.y - v.camY) * (v.bufZoom / v.dpr);
      const k = t / 0.7;
      const N = 26;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 + (i % 3) * 0.21;
        const spd = 70 + ((i * 37) % 90);
        const x = sx + Math.cos(a) * spd * k;
        const y = sy + Math.sin(a) * spd * k + 60 * k * k; // slight pixel gravity
        const sz = i % 2 === 0 ? 6 : 4;
        ctx.globalAlpha = 1 - k * 0.8;
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

// =========================================================================
// REUSABLE ARENA ARCHITECTURE & CEL-SHADED PROP HELPERS
// =========================================================================

// Textured concrete concourse floor with expansion joints & subtle perimeter shading
function drawConcourseFloor(ctx, x0, y0, w0, h0, theme) {
  const palettes = {
    cool: { base: "#cbd5e1", joint: "rgba(71, 85, 105, 0.16)", wall: "#e2e8f0", trim: "#64748b" },
    red: { base: "#3b1c22", joint: "rgba(255, 220, 220, 0.10)", wall: "#4c1d24", trim: "#cc0000" },
    wood: { base: "#a3835c", joint: "rgba(69, 39, 16, 0.18)", wall: "#8b5e34", trim: "#5c3a1a" },
    slate: { base: "#1e293b", joint: "rgba(148, 163, 184, 0.12)", wall: "#0f172a", trim: "#d4a62a" },
    purple: { base: "#2e2340", joint: "rgba(196, 181, 253, 0.12)", wall: "#3b2c54", trim: "#f59e0b" },
  };
  const pal = palettes[theme] || palettes.cool;

  ctx.fillStyle = pal.base;
  ctx.fillRect(x0, y0, w0, h0);

  // Subtle concrete tile / expansion joint grid
  ctx.strokeStyle = pal.joint;
  ctx.lineWidth = 1;
  const tile = 44;
  ctx.beginPath();
  for (let gx = Math.floor(x0 / tile) * tile; gx < x0 + w0; gx += tile) {
    ctx.moveTo(gx, y0);
    ctx.lineTo(gx, y0 + h0);
  }
  for (let gy = Math.floor(y0 / tile) * tile; gy < y0 + h0; gy += tile) {
    ctx.moveTo(x0, gy);
    ctx.lineTo(x0 + w0, gy);
  }
  ctx.stroke();

  // Outer arena structural wall border
  ctx.strokeStyle = pal.wall;
  ctx.lineWidth = 18;
  ctx.strokeRect(x0 + 9, y0 + 9, w0 - 18, h0 - 18);
  ctx.strokeStyle = pal.trim;
  ctx.lineWidth = 3;
  ctx.strokeRect(x0 + 18, y0 + 18, w0 - 36, h0 - 36);
}

// HD-25: Orange County Sportsplex — speckled black rubber mat floor encompassing the whole rink.
// Same base (#1f242d) and fleck palette as the south-end / bench rubber mats, with a continuous
// 4x4 ft interlocking mat grid. Drawn once into the cached backdrop with a seeded PRNG (zero flicker).
function drawSportsplexRubberFloor(ctx, x0, y0, w0, h0, seed = 77) {
  ctx.save();
  ctx.fillStyle = "#1f242d";
  ctx.fillRect(x0, y0, w0, h0);

  // Interlocking rubber mat seams (world-aligned grid so seams line up everywhere)
  const tile = 32;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = Math.floor(x0 / tile) * tile; gx < x0 + w0; gx += tile) {
    ctx.moveTo(gx + 0.5, y0);
    ctx.lineTo(gx + 0.5, y0 + h0);
  }
  for (let gy = Math.floor(y0 / tile) * tile; gy < y0 + h0; gy += tile) {
    ctx.moveTo(x0, gy + 0.5);
    ctx.lineTo(x0 + w0, gy + 0.5);
  }
  ctx.stroke();
  // Slightly darker seam shadow on alternating tile edges gives the mats a little thickness
  ctx.fillStyle = "rgba(8, 10, 14, 0.35)";
  for (let gy = Math.floor(y0 / tile) * tile; gy < y0 + h0; gy += tile) {
    ctx.fillRect(x0, gy + 1, w0, 1);
  }

  // Classic arena rubber speckles (light grey, white, blue-grey flecks), density matched to the bench mats
  const rng = mulberry32(seed);
  const count = Math.floor((w0 * h0) / 150);
  for (let i = 0; i < count; i++) {
    const fx = Math.round(x0 + rng() * w0);
    const fy = Math.round(y0 + rng() * h0);
    const pick = rng();
    ctx.fillStyle =
      pick < 0.55 ? "rgba(148, 163, 184, 0.34)" : pick < 0.82 ? "rgba(241, 245, 249, 0.28)" : "rgba(56, 189, 248, 0.24)";
    ctx.fillRect(fx, fy, 2, 2);
  }

  // Outer arena wall border (dark rubber edge trim, replaces the light concrete frame)
  ctx.strokeStyle = "#14171d";
  ctx.lineWidth = 18;
  ctx.strokeRect(x0 + 9, y0 + 9, w0 - 18, h0 - 18);
  ctx.strokeStyle = "#3a4150";
  ctx.lineWidth = 3;
  ctx.strokeRect(x0 + 18, y0 + 18, w0 - 36, h0 - 36);
  ctx.restore();
}

// HD-25: stored youth-rink gear in the Sportsplex back right-hand (north-east) corner, on the rubber mat.
// Everything stays outside the boards (boards extend 11 px past the rink rect) and inside the
// portrait-mobile view (world x <= ~670 is visible on 390 px wide phones at face-off).
function drawSportsplexStoredGear(ctx, sim) {
  const R = sim.rinkRight;
  const T = sim.rinkTop;
  ctx.save();
  const shadow = (x, y, w, h, r = 3) => {
    ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
    roundRectPath(ctx, x + 2, y + 3, w, h, r);
    ctx.fill();
  };

  // --- 1. Spare rubber mats: flat stack of speckled mats (bottom layer of the pile) ---
  {
    const x = R + 22, y = T + 182, w = 46, h = 30;
    shadow(x, y, w, h);
    for (let i = 2; i >= 0; i--) {
      const ox = i * 2, oy = -i * 3;
      ctx.fillStyle = i === 0 ? "#3a4150" : "#313845";
      roundRectPath(ctx, x + ox, y + oy, w, h, 2);
      ctx.fill();
      ctx.strokeStyle = "#6b7280";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(203, 213, 225, 0.5)";
    const mr = mulberry32(2525);
    for (let i = 0; i < 16; i++) ctx.fillRect(Math.round(x + 3 + mr() * (w - 6)), Math.round(y + 3 + mr() * (h - 6)), 2, 2);
    // yellow caution tape band across the stack
    ctx.fillStyle = "#eab308";
    ctx.fillRect(x + 18, y, 5, h);
  }

  // --- 2. Turned / stacked practice goal net: red frame + white mesh, lying on its side ---
  {
    const x = R + 4, y = T + 22, w = 40, h = 62;
    shadow(x, y, w, h, 4);
    // back net (second stacked net peeking out)
    ctx.fillStyle = "#7f1d1d";
    roundRectPath(ctx, x + 5, y - 5, w, h, 4);
    ctx.fill();
    // mesh
    ctx.fillStyle = "#e5e7eb";
    roundRectPath(ctx, x, y, w, h, 4);
    ctx.fill();
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 4);
    ctx.clip();
    ctx.strokeStyle = "rgba(71, 85, 105, 0.75)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let mx = x + 4; mx < x + w; mx += 5) { ctx.moveTo(mx, y); ctx.lineTo(mx, y + h); }
    for (let my = y + 4; my < y + h; my += 5) { ctx.moveTo(x, my); ctx.lineTo(x + w, my); }
    ctx.stroke();
    // darker mesh depth toward the back of the net
    ctx.fillStyle = "rgba(30, 41, 59, 0.22)";
    ctx.fillRect(x, y, w, 12);
    ctx.restore();
    // red steel frame
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 3.2;
    roundRectPath(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 3);
    ctx.stroke();
    ctx.strokeStyle = "#f87171";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 3, y + h - 3);
    ctx.lineTo(x + 3, y + 3);
    ctx.lineTo(x + w - 3, y + 3);
    ctx.stroke();
    // crossbar brace
    ctx.strokeStyle = "#b91c1c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 3, y + h * 0.5);
    ctx.lineTo(x + w - 3, y + h * 0.5);
    ctx.stroke();
  }

  // --- 3. Stacked orange practice cones ---
  {
    const cx = R + 54, base = T + 84;
    ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
    ctx.beginPath();
    ctx.ellipse(cx + 2, base + 3, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const by = base - i * 6;
      const halfW = 12 - i * 0.6;
      // cone base rim
      ctx.fillStyle = "#c2410c";
      ctx.fillRect(Math.round(cx - halfW - 1), Math.round(by - 2), Math.round(halfW * 2 + 2), 3);
      // cone body (trapezoid)
      ctx.fillStyle = i % 2 ? "#fb923c" : "#f97316";
      ctx.beginPath();
      ctx.moveTo(cx - halfW, by - 2);
      ctx.lineTo(cx - halfW * 0.45, by - 8);
      ctx.lineTo(cx + halfW * 0.45, by - 8);
      ctx.lineTo(cx + halfW, by - 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(67, 20, 7, 0.6)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // white reflective band
      ctx.fillStyle = "#fff7ed";
      ctx.fillRect(Math.round(cx - halfW * 0.7), Math.round(by - 5), Math.round(halfW * 1.4), 1.6);
    }
  }

  // --- 4. Blue / black foam cross-ice divider pads (stacked) ---
  {
    const x = R + 8, y = T + 112;
    for (let i = 2; i >= 0; i--) {
      const px = x + i * 3, py = y - i * 7;
      shadow(px, py, 48, 9, 2);
      ctx.fillStyle = "#1d4ed8";
      roundRectPath(ctx, px, py, 48, 9, 2);
      ctx.fill();
      ctx.strokeStyle = "#0b1220";
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // black end caps + velcro strap
      ctx.fillStyle = "#111827";
      ctx.fillRect(px + 1, py + 1, 5, 7);
      ctx.fillRect(px + 42, py + 1, 5, 7);
      ctx.fillStyle = "#60a5fa";
      ctx.fillRect(px + 8, py + 2, 32, 1.5);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(px + 22, py, 3, 9);
    }
  }

  // --- 5. Plastic storage totes + puck crate ---
  {
    // big blue tote with grey lid
    const x = R + 6, y = T + 140, w = 30, h = 26;
    shadow(x, y, w, h);
    ctx.fillStyle = "#1e40af";
    roundRectPath(ctx, x, y + 4, w, h - 4, 2);
    ctx.fill();
    ctx.fillStyle = "#9ca3af";
    roundRectPath(ctx, x - 1, y, w + 2, 6, 2);
    ctx.fill();
    ctx.strokeStyle = "#0b1220";
    ctx.lineWidth = 1.1;
    ctx.strokeRect(x - 1, y, w + 2, 6);
    ctx.strokeStyle = "rgba(147, 197, 253, 0.5)";
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 10);
    ctx.lineTo(x + 4, y + h - 3);
    ctx.stroke();
    // label sticker
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x + 10, y + 12, 11, 7);
    ctx.fillStyle = "#d42027";
    ctx.fillRect(x + 12, y + 14, 7, 3);

    // black gear tote stacked on top-right of it
    const x2 = R + 38, y2 = T + 134, w2 = 26, h2 = 22;
    shadow(x2, y2, w2, h2);
    ctx.fillStyle = "#1f2937";
    roundRectPath(ctx, x2, y2 + 4, w2, h2 - 4, 2);
    ctx.fill();
    ctx.strokeStyle = "#0b0e13";
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = "#facc15";
    roundRectPath(ctx, x2 - 1, y2, w2 + 2, 6, 2);
    ctx.fill();
    ctx.strokeStyle = "#0b0e13";
    ctx.strokeRect(x2 - 1, y2, w2 + 2, 6);
    // handles
    ctx.fillStyle = "#6b7280";
    ctx.fillRect(x2 + 2, y2 + 11, 3, 5);
    ctx.fillRect(x2 + w2 - 5, y2 + 11, 3, 5);

    // wooden puck crate with black pucks
    const x3 = R + 40, y3 = T + 160, w3 = 26, h3 = 18;
    shadow(x3, y3, w3, h3, 2);
    ctx.fillStyle = "#a3713f";
    ctx.fillRect(x3, y3, w3, h3);
    ctx.strokeStyle = "#5c3a1a";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x3, y3, w3, h3);
    ctx.fillStyle = "#3b2712";
    ctx.fillRect(x3 + 2, y3 + 2, w3 - 4, h3 - 4);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        const px = x3 + 6 + i * 7, py = y3 + 6 + j * 6;
        ctx.fillStyle = "#0b0e13";
        ctx.beginPath();
        ctx.ellipse(px, py, 3, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#374151";
        ctx.fillRect(px - 1.5, py - 1.6, 3, 1);
      }
    }
  }
  ctx.restore();
}

// Dark speckled rubber skate matting walkways (to benches, penalty boxes, Zamboni tunnel)
function drawRubberMatting(ctx, x, y, w, h, seed = 101) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 4);
  ctx.fillStyle = "#1f242d";
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Interlocking rubber mat seams
  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 1;
  const step = 28;
  ctx.beginPath();
  if (w > h) {
    for (let sx = x + step; sx < x + w - 4; sx += step) {
      ctx.moveTo(sx, y + 1);
      ctx.lineTo(sx, y + h - 1);
    }
  } else {
    for (let sy = y + step; sy < y + h - 4; sy += step) {
      ctx.moveTo(x + 1, sy);
      ctx.lineTo(x + w - 1, sy);
    }
  }
  ctx.stroke();

  // Classic arena rubber speckles (light grey, blue-grey, white flecks)
  const rng = mulberry32(seed);
  const count = Math.min(260, Math.floor((w * h) / 75));
  for (let i = 0; i < count; i++) {
    const fx = x + 3 + rng() * Math.max(1, w - 6);
    const fy = y + 3 + rng() * Math.max(1, h - 6);
    const pick = rng();
    ctx.fillStyle =
      pick < 0.55 ? "rgba(148, 163, 184, 0.34)" : pick < 0.82 ? "rgba(241, 245, 249, 0.28)" : "rgba(56, 189, 248, 0.24)";
    ctx.fillRect(fx, fy, 2, 2);
  }
  ctx.restore();
}

// Rich warm tongue-and-groove wood paneling (Cary & Garner Ice Houses)
function drawWoodPanelingWalls(ctx, x0, y0, w0, h0, thickness, fullFill = false) {
  const drawStrip = (sx, sy, sw, sh, vertical) => {
    ctx.fillStyle = "#8a5a30";
    ctx.fillRect(sx, sy, sw, sh);
    const step = 11;
    if (vertical) {
      for (let x = sx; x < sx + sw; x += step) {
        const idx = Math.floor((x - sx) / step);
        ctx.fillStyle = idx % 3 === 0 ? "#9c683a" : idx % 3 === 1 ? "#86572d" : "#784c25";
        ctx.fillRect(x, sy, Math.min(step - 1, sx + sw - x), sh);
        ctx.fillStyle = "rgba(42, 22, 8, 0.36)";
        ctx.fillRect(x + step - 1, sy, 1, sh);
      }
    } else {
      for (let y = sy; y < sy + sh; y += step) {
        const idx = Math.floor((y - sy) / step);
        ctx.fillStyle = idx % 3 === 0 ? "#9c683a" : idx % 3 === 1 ? "#86572d" : "#784c25";
        ctx.fillRect(sx, y, sw, Math.min(step - 1, sy + sh - y));
        ctx.fillStyle = "rgba(42, 22, 8, 0.36)";
        ctx.fillRect(sx, y + step - 1, sw, 1);
      }
    }
    ctx.strokeStyle = "#4a2c12";
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, sy, sw, sh);
  };

  if (fullFill) {
    drawStrip(x0, y0, w0, h0, true);
    ctx.strokeStyle = "#3f230d";
    ctx.lineWidth = 4;
    ctx.strokeRect(x0 + 18, y0 + 18, w0 - 36, h0 - 36);
  } else {
    drawStrip(x0, y0, w0, thickness, false);
    drawStrip(x0, y0 + h0 - thickness, w0, thickness, false);
    drawStrip(x0, y0, thickness, h0, true);
    drawStrip(x0 + w0 - thickness, y0, thickness, h0, true);
  }
}

// Single 16-bit GBA seated pixel-art spectator (winter jacket/hoodie, beanie/cap/hair, coffee cup, facing ice!)
function drawSpectator(ctx, x, y, facing, rng, opts = {}) {
  const hogBias = opts.hogBias || 0.35;
  const jacketColors = opts.palette || [
    "#14161b",
    "#d42027",
    "#1d4ed8",
    "#334155",
    "#0f766e",
    "#b45309",
    "#475569",
    "#7c2d12",
    "#f8fafc",
    "#166534",
  ];
  const skinColors = ["#fde6c4", "#f5cfa0", "#e2b285", "#c58c5f", "#8d5524"];
  const hairOrHat = ["#1e293b", "#78350f", "#d42027", "#0f172a", "#facc15", "#e2e8f0", "#1d4ed8", "#92400e"];

  const jacket = rng() < hogBias ? (rng() < 0.6 ? "#14161b" : "#d42027") : jacketColors[Math.floor(rng() * jacketColors.length)];
  const skin = skinColors[Math.floor(rng() * skinColors.length)];
  const hat = hairOrHat[Math.floor(rng() * hairOrHat.length)];
  const hatRoll = rng();
  const hasBeanie = hatRoll < 0.42;
  const hasCap = !hasBeanie && hatRoll < 0.72;
  const hasCoffee = rng() < 0.22;

  const spr = getSpectatorSprite({
    jacket,
    skin,
    hat,
    hasBeanie,
    hasCap,
    hasCoffee,
    cheering: !!opts.cheering,
  });

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.imageSmoothingEnabled = false;

  // Crisp pixel seat shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.34)";
  ctx.fillRect(-7, 5, 14, 4);

  // Sprite faces LEFT by default; flip horizontally when seated on left bleachers facing RIGHT
  const flipX = facing === "right" || (facing === "down" && rng() < 0.5);
  if (flipX) ctx.scale(-1, 1);

  const w = 22;
  const h = 26;
  ctx.drawImage(spr, -Math.round(w * 0.5), -Math.round(h * 0.62), w, h);
  ctx.restore();
}

// Multi-tier detailed bleachers (metal slats, warm wood timber, red stadium seats, or club seats) + crowd
function drawDetailedBleachers(ctx, x, y, w, h, orientation, style, seed, crowdOpts = {}) {
  const rng = mulberry32(seed);
  const styles = {
    metal: { bg: "#475569", slat: "#cbd5e1", edge: "#64748b", riser: "#334155", rail: "#94a3b8" },
    wood: { bg: "#5c3a1a", slat: "#c6945b", edge: "#784c25", riser: "#4a2c12", rail: "#d6a972" },
    red: { bg: "#5b0f14", slat: "#dc2626", edge: "#991b1b", riser: "#450a0a", rail: "#f87171" },
    club: { bg: "#1e293b", slat: "#334155", edge: "#0f172a", riser: "#0f172a", rail: "#eab308" },
    blue: { bg: "#172554", slat: "#2563eb", edge: "#1d4ed8", riser: "#0f172a", rail: "#60a5fa" },
  };
  const st = styles[style] || styles.metal;

  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.34)";
  roundRectPath(ctx, x + 3, y + 4, w, h, 5);
  ctx.fill();

  roundRectPath(ctx, x, y, w, h, 5);
  ctx.fillStyle = st.bg;
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.stroke();

  if (orientation === "vertical") {
    const tiers = Math.max(3, Math.floor(w / 22));
    const tierW = w / tiers;
    const facing = crowdOpts.facing || "right";

    for (let t = 0; t < tiers; t++) {
      const tx = x + t * tierW;
      ctx.fillStyle = st.riser;
      ctx.fillRect(tx + 1, y + 2, tierW - 2, h - 4);
      if (style === "red" || style === "club" || style === "blue") {
        const seatStep = 22;
        for (let sy = y + 8; sy < y + h - 18; sy += seatStep) {
          if (Math.abs(sy - (y + h * 0.5)) < 16) continue;
          ctx.fillStyle = st.slat;
          roundRectPath(ctx, tx + 3, sy, tierW - 7, 16, 3);
          ctx.fill();
          ctx.strokeStyle = st.edge;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = st.slat;
        ctx.fillRect(tx + 3, y + 4, tierW - 8, h - 8);
        ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
        ctx.fillRect(tx + 3, y + 4, 2.5, h - 8);
        ctx.strokeStyle = st.edge;
        ctx.lineWidth = 1;
        ctx.strokeRect(tx + 3, y + 4, tierW - 8, h - 8);
      }

      const density = crowdOpts.density ?? 0.68;
      for (let sy = y + 18; sy < y + h - 18; sy += 24) {
        if (Math.abs(sy - (y + h * 0.5)) < 18) continue;
        if (rng() < density) {
          drawSpectator(
            ctx,
            tx + tierW * 0.52 + (rng() - 0.5) * 2.5,
            sy + (rng() - 0.5) * 5,
            facing,
            rng,
            crowdOpts
          );
        }
      }
    }

    // Center aisle steps
    ctx.fillStyle = "rgba(15, 23, 42, 0.42)";
    ctx.fillRect(x + 2, y + h * 0.5 - 12, w - 4, 24);
    ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 3, y + h * 0.5 - 12);
    ctx.lineTo(x + w - 3, y + h * 0.5 - 12);
    ctx.moveTo(x + 3, y + h * 0.5 + 12);
    ctx.lineTo(x + w - 3, y + h * 0.5 + 12);
    ctx.stroke();

    const railX = facing === "right" ? x + w - 2 : x + 2;
    ctx.strokeStyle = st.rail;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(railX, y + 2);
    ctx.lineTo(railX, y + h - 2);
    ctx.stroke();
  } else {
    const tiers = Math.max(3, Math.floor(h / 20));
    const tierH = h / tiers;
    const facing = crowdOpts.facing || "down";

    for (let t = 0; t < tiers; t++) {
      const ty = y + t * tierH;
      ctx.fillStyle = st.riser;
      ctx.fillRect(x + 2, ty + 1, w - 4, tierH - 2);

      if (style === "red" || style === "club" || style === "blue") {
        for (let sx = x + 10; sx < x + w - 22; sx += 22) {
          if (Math.abs(sx - (x + w * 0.5)) < 16) continue;
          ctx.fillStyle = st.slat;
          roundRectPath(ctx, sx, ty + 3, 16, tierH - 7, 3);
          ctx.fill();
          ctx.strokeStyle = st.edge;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = st.slat;
        ctx.fillRect(x + 4, ty + 3, w - 8, tierH - 7);
        ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
        ctx.fillRect(x + 4, ty + 3, w - 8, 2.2);
        ctx.strokeStyle = st.edge;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 4, ty + 3, w - 8, tierH - 7);
      }

      const density = crowdOpts.density ?? 0.66;
      for (let sx = x + 18; sx < x + w - 18; sx += 24) {
        if (Math.abs(sx - (x + w * 0.5)) < 18) continue;
        if (rng() < density) {
          drawSpectator(
            ctx,
            sx + (rng() - 0.5) * 5,
            ty + tierH * 0.52 + (rng() - 0.5) * 2.5,
            facing,
            rng,
            crowdOpts
          );
        }
      }
    }

    const railY = facing === "down" ? y + h - 2 : y + 2;
    ctx.strokeStyle = st.rail;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 2, railY);
    ctx.lineTo(x + w - 2, railY);
    ctx.stroke();
  }
  ctx.restore();
}

// Seated 16-bit GBA pixel-art backup hockey kid on a bench (NO coaches — keeps focus on the kids!)
function drawBenchKid(ctx, x, y, kit, side = "right", seed = 1) {
  const rng = mulberry32(seed);
  const skinColors = ["#fde6c4", "#f5cfa0", "#e2b285", "#c58c5f"];
  const skin = skinColors[Math.floor(rng() * skinColors.length)];
  // For Hogs bench, show authentic mix of Hogs helmets (mostly black, occasional white/red/royal)
  let helmet = kit.helmet || "#181a20";
  if (kit.isHogs || (kit.jersey || "").toLowerCase() === "#14161b") {
    const hRoll = rng();
    if (hRoll < 0.18) helmet = "#f3f5f8";
    else if (hRoll < 0.28) helmet = "#d42027";
    else if (hRoll < 0.35) helmet = "#163a8a";
  }

  const spr = getBenchPlayerSprite({
    jersey: kit.jersey || "#14161b",
    shoulder: kit.shoulder || kit.jersey || "#14161b",
    trim: kit.trim || "#d42027",
    pants: kit.pants || "#14161b",
    helmet,
    socks: (kit.isHogs || (kit.jersey || "").toLowerCase() === "#14161b") ? null : (kit.socks || null),
    sockBand: (kit.isHogs || (kit.jersey || "").toLowerCase() === "#14161b") ? null : (kit.sockBand || null),
    chestStripe: (kit.isHogs || (kit.jersey || "").toLowerCase() === "#14161b") ? null : (kit.chestStripe || null),
    waistStripe: (kit.isHogs || (kit.jersey || "").toLowerCase() === "#14161b") ? null : (kit.waistStripe || null),
    skin,
    frameIdx: Math.floor(rng() * 2),
    hasStick: true,
  });

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.imageSmoothingEnabled = false;

  // Bench floor shadow
  ctx.fillStyle = "rgba(10, 14, 22, 0.38)";
  ctx.fillRect(-15, 13, 30, 5);

  // Sprite faces LEFT by default (toward ice when sitting on right bench); flip on left bench to face RIGHT!
  if (side === "left") ctx.scale(-1, 1);

  if (spr) {
    // HD-20: seated bench kids ~40% bigger so helmets, jerseys & sticks read clearly
    const w = 56;
    const h = 56;
    ctx.drawImage(spr, -Math.round(w * 0.5), -Math.round(h * 0.66), w, h);
  }
  ctx.restore();
}

// Detailed open-top Team Benches (with bigger seated backup kids, padded seating, sticks, water
// bottles, gate handles, stick rack), separate Penalty Boxes, and Scorer's Booth with clock & mic!
// HD-20: bench box widened & lengthened so the ~40% larger bench kids and extra detail fit cleanly.
function drawTeamBenchesAndScorer(ctx, sim, opts = {}) {
  const bw = 74;
  const leftSide = opts.side === "left";
  // Right side (default): ice edge of bench at rinkRight + 13. Left side: mirrored.
  const bx = leftSide ? sim.rinkLeft - 13 - bw : sim.rinkRight + 13;
  // lx(off, w): x of a feature whose right-side offset from bx is off (width w), mirrored on left side
  const lx = (off, w = 0) => (leftSide ? bx + bw - off - w : bx + off);
  const benchH = 196;
  const awayTop = sim.centerY - 290;
  const hogsTop = sim.centerY + 94;
  const penH = 44;
  const scorerH = 82;
  const redTheme = !!opts.redTheme;
  const woodTheme = !!opts.woodTheme;
  const redChannel = !!opts.redChannel;
  const hoodCanopy = !!opts.hoodCanopy;

  // Rubber skate walkway behind the entire bench & scorer run
  drawRubberMatting(
    ctx,
    leftSide ? bx - 34 : bx - 2,
    sim.centerY - 296,
    bw + 36,
    592,
    hashString(sim.rink.id + "_benchmat")
  );

  const drawBenchBox = (by, bh, label, kit, seedBase) => {
    // Drop shadow
    ctx.fillStyle = "rgba(10, 14, 22, 0.35)";
    roundRectPath(ctx, bx + 3, by + 4, bw, bh, 5);
    ctx.fill();

    // Bench box wall (Lane Arena uses a recessed open-top channel trimmed in red on both edges)
    ctx.fillStyle = redChannel ? "#14090b" : redTheme ? "#3b0a0e" : woodTheme ? "#4a2c12" : "#1e293b";
    roundRectPath(ctx, bx, by, bw, bh, redChannel ? 3 : 5);
    ctx.fill();
    ctx.strokeStyle = redChannel ? "#dc2626" : redTheme ? "#dc2626" : woodTheme ? "#c6945b" : "#64748b";
    ctx.lineWidth = redChannel ? 3 : 2.4;
    ctx.stroke();
    if (redChannel) {
      // Recessed channel: red top rail on BOTH ice-side and back-side edges + small white step-down partition wall
      ctx.fillStyle = "#cc0000";
      ctx.fillRect(lx(0, 4), by + 2, 4, bh - 4);
      ctx.fillRect(lx(bw - 4, 4), by + 2, 4, bh - 4);
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(bx + 4, by - 4, bw - 8, 5);
      ctx.fillRect(bx + 4, by + bh - 1, bw - 8, 5);
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 4, by - 4, bw - 8, 5);
      ctx.strokeRect(bx + 4, by + bh - 1, bw - 8, 5);
    }

    // Rubber floor inside the bench
    ctx.fillStyle = "#171c24";
    ctx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);
    ctx.fillStyle = "rgba(148, 163, 184, 0.10)";
    for (let fy = by + 8; fy < by + bh - 8; fy += 7) {
      for (let fx = bx + 7 + ((fy >> 1) & 3); fx < bx + bw - 8; fx += 9) ctx.fillRect(fx, fy, 2, 2);
    }

    // Padded bench seating along the back wall: cushion + wooden base + seams between seats
    const seatX = lx(bw - 27, 21);
    ctx.fillStyle = "#6b4423";
    ctx.fillRect(lx(bw - 29, 25), by + 7, 25, bh - 14);
    ctx.fillStyle = redTheme ? "#b91c1c" : "#c2410c";
    roundRectPath(ctx, seatX, by + 9, 21, bh - 18, 3);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(seatX, by + 9, 21, bh - 18);
    // Cushion highlight strip
    ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
    ctx.fillRect(lx(bw - 25, 4), by + 11, 4, bh - 22);
    // Seat divider seams
    ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
    ctx.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) {
      const syy = by + 9 + (i * (bh - 18)) / 4;
      ctx.beginPath();
      ctx.moveTo(seatX + 1, syy);
      ctx.lineTo(seatX + 20, syy);
      ctx.stroke();
    }

    // Ice-side dasher ledge (top of the boards) with two bench gate doors + handles
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(lx(0, 7), by + 4, 7, bh - 8);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(lx(6, 1.5), by + 4, 1.5, bh - 8);
    for (const dyOff of [22, bh - 52]) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(lx(-2, 9), by + dyOff, 9, 30);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(lx(-2, 9), by + dyOff, 9, 30);
      // Gate handle
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(lx(3, 2.5), by + dyOff + 11, 2.5, 8);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(lx(2.5, 3.5), by + dyOff + 13, 3.5, 4);
    }

    // Water bottle rack on the dasher ledge (colored bottles with white caps)
    const bottleColors = ["#22c55e", "#38bdf8", "#facc15", "#f8fafc", "#ef4444"];
    const bcx = lx(3.5, 0);
    ctx.fillStyle = "#475569";
    ctx.fillRect(lx(0.5, 6), by + bh * 0.5 - 40, 6, 80);
    for (let i = 0; i < 5; i++) {
      const byy = by + bh * 0.5 - 32 + i * 16;
      ctx.fillStyle = bottleColors[i % bottleColors.length];
      roundRectPath(ctx, bcx - 2.6, byy - 5, 5.2, 10, 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(15, 23, 42, 0.7)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(bcx - 1.4, byy - 6.5, 2.8, 2);
    }

    // Stick rack at the top end of the bench: row of taped sticks leaning on the back wall
    const rackX = lx(9, bw - 38);
    ctx.fillStyle = "#334155";
    ctx.fillRect(rackX, by + 2, bw - 38, 4);
    for (let i = 0; i < 6; i++) {
      const sx = rackX + 3 + i * ((bw - 44) / 5);
      ctx.strokeStyle = i % 2 ? "#e2e8f0" : "#cbd5e1";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, by + 3);
      ctx.lineTo(sx + 2, by + 16);
      ctx.stroke();
      ctx.fillStyle = "#14161b";
      ctx.fillRect(sx + 0.5, by + 14, 5, 3);
    }

    // Towel draped over the back wall near the bottom end
    ctx.fillStyle = kit.trim || "#d42027";
    ctx.fillRect(lx(bw - 24, 14), by + bh - 8, 14, 6);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillRect(lx(bw - 22, 2), by + bh - 8, 2, 6);

    // 4 seated backup kids in team jerseys & helmets (NO bench coaches!)
    for (let i = 0; i < 4; i++) {
      const ky = by + 36 + i * 44;
      drawBenchKid(ctx, leftSide ? bx + 30 : bx + bw - 30, ky, kit, leftSide ? "left" : "right", seedBase + i * 17);
    }

    // Polar Ice Raleigh signature: black hooded bench canopy with yellow-black trim along the back edge
    if (hoodCanopy) {
      const cw = 26;
      const cxH = lx(bw - cw + 2, cw);
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.fillRect(cxH - 3, by + 2, cw + 4, bh - 4);
      ctx.fillStyle = "#111318";
      ctx.fillRect(cxH, by - 2, cw, bh + 4);
      ctx.fillStyle = "#262a33";
      ctx.fillRect(cxH + (leftSide ? 2 : cw - 6), by, 4, bh);
      // Yellow-black hazard/accent trim strip along the front lip of the hood
      const lipX = leftSide ? cxH + cw - 5 : cxH;
      for (let sy = by; sy < by + bh; sy += 10) {
        ctx.fillStyle = ((sy / 10) | 0) % 2 === 0 ? "#facc15" : "#111318";
        ctx.fillRect(lipX, sy, 5, Math.min(10, by + bh - sy));
      }
      ctx.strokeStyle = "#090a0d";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cxH, by - 2, cw, bh + 4);
    }

    // Crisp bench sign plate behind the bench
    ctx.save();
    ctx.translate(leftSide ? bx - 13 : bx + bw + 13, by + bh * 0.5);
    ctx.rotate(Math.PI * 0.5);
    ctx.font = "900 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const tw = ctx.measureText(label).width + 16;
    ctx.fillStyle = "#0b0f17";
    roundRectPath(ctx, -tw * 0.5, -9, tw, 18, 4);
    ctx.fill();
    ctx.strokeStyle = kit.trim || "#d42027";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(label, 0, 0.5);
    ctx.restore();
  };

  const awayLabel = sim.rink.opponent.shortName + " BENCH";
  drawBenchBox(awayTop, benchH, awayLabel, sim.oppKit, 301);
  drawBenchBox(hogsTop, benchH, "HOGS BENCH", sim.hogsKit, 601);

  if (!opts.skipScorer) {
    const drawPenalty = (py) => {
      ctx.fillStyle = "#1e293b";
      roundRectPath(ctx, lx(0, bw - 8), py, bw - 8, penH, 3);
      ctx.fill();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Penalty bench seat
      ctx.fillStyle = "#b47b44";
      ctx.fillRect(lx(bw - 26, 12), py + 6, 12, penH - 12);
      ctx.strokeStyle = "#5c3a1a";
      ctx.lineWidth = 1;
      ctx.strokeRect(lx(bw - 26, 12), py + 6, 12, penH - 12);
      // Gate door + handle
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(lx(-2, 8), py + 12, 8, 20);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(lx(-2, 8), py + 12, 8, 20);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(lx(1.5, 3), py + 20, 3, 4);
      ctx.save();
      ctx.translate(lx(24, 0), py + penH * 0.5);
      ctx.rotate(Math.PI * 0.5);
      ctx.fillStyle = "#fde047";
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PENALTY", 0, 3);
      ctx.restore();
    };
    drawPenalty(sim.centerY - 88);
    drawPenalty(sim.centerY + 44);

    // Center Scorer's Booth with glass window, glowing clock console, mic & timekeeper!
    const sy = sim.centerY - 38;
    const sh = scorerH - 6;
    ctx.fillStyle = redTheme ? "#450a0a" : "#0f172a";
    roundRectPath(ctx, lx(-2, bw + 8), sy, bw + 8, sh, 4);
    ctx.fill();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Scorer's table
    ctx.fillStyle = "#64748b";
    ctx.fillRect(lx(6, 22), sy + 8, 22, sh - 16);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(lx(6, 22), sy + 8, 22, 3);
    // Game clock display (red minutes : yellow seconds) + horn button
    ctx.fillStyle = "#020617";
    ctx.fillRect(lx(9, 16), sy + 14, 16, sh - 28);
    ctx.fillStyle = "#ef4444";
    ctx.font = "900 7px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.save();
    ctx.translate(lx(17, 0), sy + 24);
    ctx.rotate(Math.PI * 0.5);
    ctx.fillText("12:0", 0, 0);
    ctx.restore();
    ctx.fillStyle = "#facc15";
    ctx.fillRect(lx(12, 4), sy + sh - 24, 4, 4);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(lx(18, 4), sy + sh - 24, 4, 4);
    // Microphone on a stand
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(lx(24, 0), sy + sh * 0.5 + 2);
    ctx.lineTo(lx(30, 0), sy + sh * 0.5 - 6);
    ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(lx(30, 0), sy + sh * 0.5 - 7, 2.6, 0, Math.PI * 2);
    ctx.fill();

    const tkRng = mulberry32(888);
    drawSpectator(ctx, lx(46, 0), sy + sh * 0.5, leftSide ? "right" : "left", tkRng, { hogBias: 0, palette: ["#334155"] });

    // Glass window on the ice side
    ctx.strokeStyle = "rgba(186, 230, 253, 0.78)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(lx(0, 0), sy + 4);
    ctx.lineTo(lx(0, 0), sy + sh - 4);
    ctx.stroke();

    ctx.save();
    ctx.translate(leftSide ? bx - 15 : bx + bw + 15, sy + sh * 0.5);
    ctx.rotate(Math.PI * 0.5);
    ctx.fillStyle = "#bae6fd";
    ctx.font = "900 9.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SCORER", 0, 3);
    ctx.restore();
  }
}


// =========================================================================
// HD-34: 16-BIT NCHL LIVED-IN ARENA ARCHITECTURAL HELPERS
// =========================================================================
function drawCanesSwirl16(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#cc0000";
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.15, r * 0.72, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#111318";
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.72, r * 0.44, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.42, r * 0.25, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#cc0000";
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.5, r * 0.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRedSteelColumn16(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(10, 14, 22, 0.42)";
  ctx.fillRect(x + 2, y + 2, w, h);
  ctx.fillStyle = "#991b1b";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(x + 2, y, Math.max(2, Math.floor(w * 0.35)), h);
  ctx.fillStyle = "#f87171";
  ctx.fillRect(x + 3, y, 2, h);
  ctx.strokeStyle = "#450a0a";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawFlag16(ctx, x, y, w, h, kind) {
  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  if (kind === "us") {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#cc0000";
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(x, y + Math.round((i * 2 * h) / 13), w, Math.max(1, Math.round(h / 13)));
    }
    ctx.fillStyle = "#1d3a8a";
    ctx.fillRect(x, y, Math.round(w * 0.44), Math.round(h * 0.54));
    ctx.fillStyle = "#f8fafc";
    for (let sy = 2; sy < h * 0.48; sy += 4) {
      for (let sx = 2; sx < w * 0.40; sx += 4) {
        ctx.fillRect(x + sx, y + sy, 1.5, 1.5);
      }
    }
  } else if (kind === "ca") {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#cc0000";
    const sw = Math.round(w * 0.25);
    ctx.fillRect(x, y, sw, h);
    ctx.fillRect(x + w - sw, y, sw, h);
    const mx = x + w * 0.5;
    const my = y + h * 0.5;
    ctx.fillRect(mx - 4, my - 2, 8, 5);
    ctx.fillRect(mx - 2, my - 5, 4, 9);
    ctx.fillRect(mx - 1, my + 3, 2, 3);
  } else if (kind === "nc") {
    // North Carolina state flag: navy hoist w/ white star + gold N/C scrolls, red upper fly, white lower fly
    const hoist = Math.round(w * 0.34);
    ctx.fillStyle = "#1e3a8a";
    ctx.fillRect(x, y, hoist, h);
    ctx.fillStyle = "#cc0000";
    ctx.fillRect(x + hoist, y, w - hoist, Math.round(h * 0.5));
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x + hoist, y + Math.round(h * 0.5), w - hoist, h - Math.round(h * 0.5));
    ctx.fillStyle = "#facc15";
    ctx.fillRect(x + 2, y + 3, hoist - 4, 2);
    ctx.fillRect(x + 2, y + h - 5, hoist - 4, 2);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x + Math.round(hoist * 0.5) - 2, y + Math.round(h * 0.5) - 2, 4, 4);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(x + 2, y + Math.round(h * 0.5) - 1, 2, 2);
    ctx.fillRect(x + hoist - 4, y + Math.round(h * 0.5) - 1, 2, 2);
  }
  ctx.restore();
}

function drawCanesWallBanner16(ctx, x, y, w, h, topText, subText, opts = {}) {
  const vertical = !!opts.vertical;
  const twoPlayers = !!opts.twoPlayers;
  const rot = opts.rot ?? (vertical ? Math.PI * 0.5 : 0);
  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
  ctx.fillRect(x + 2, y + 2, w, h);
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = "#cc0000";
  if (vertical) {
    ctx.fillRect(x + 2, y + 3, w - 4, 4);
    ctx.fillRect(x + 2, y + h - 7, w - 4, 4);
  } else {
    ctx.fillRect(x + 3, y + 2, 5, h - 4);
    ctx.fillRect(x + w - 8, y + 2, 5, h - 4);
  }

  const drawMiniPlayer = (px, py, jerseyCol) => {
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(px - 6, py - 8, 12, 16);
    ctx.fillStyle = "#cc0000";
    ctx.fillRect(px - 3, py - 6, 6, 3);
    ctx.fillStyle = "#f1c27d";
    ctx.fillRect(px - 2, py - 3, 4, 2);
    ctx.fillStyle = jerseyCol;
    ctx.fillRect(px - 5, py - 1, 10, 6);
    ctx.fillStyle = "#cc0000";
    ctx.fillRect(px - 5, py + 4, 10, 2);
  };

  if (!vertical) {
    if (twoPlayers) {
      drawMiniPlayer(x + 20, y + h * 0.5, "#f8fafc");
      drawMiniPlayer(x + w - 20, y + h * 0.5, "#f8fafc");
    } else if (opts.showPlayer !== false && w >= 72) {
      drawMiniPlayer(x + 18, y + h * 0.5, subText === "AWAY" ? "#f8fafc" : "#cc0000");
    }
    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 8.5px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(topText, x + w * 0.5, y + h * 0.36);
    if (subText) {
      ctx.fillStyle = "#f87171";
      ctx.font = "900 7px sans-serif";
      ctx.fillText(subText, x + w * 0.5, y + h * 0.72);
    }
  } else {
    if (opts.showPlayer !== false && h >= 90) {
      drawMiniPlayer(x + w * 0.5, y + 18, subText === "AWAY" ? "#f8fafc" : "#cc0000");
    }
    ctx.translate(x + w * 0.5, y + h * 0.5 + (opts.showPlayer !== false && h >= 90 ? 6 : 0));
    ctx.rotate(rot);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 8.5px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(subText ? (topText + " " + subText) : topText, 0, 0);
  }
  ctx.restore();
}

function drawScoreboard16(ctx, cx, y, w, h, opts = {}) {
  const x = Math.round(cx - w * 0.5);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(x + 2, y + 3, w, h);
  ctx.fillStyle = opts.bg || "#0b0f17";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = opts.border || "#cc0000";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  if (opts.pepsi) {
    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(x + 2, y + 2, w - 4, 10);
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(x + 12, y + 7, 4, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x + 8, y + 6.5, 8, 1.5);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 7px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PEPSI  SCOREBOARD", cx + 4, y + 9.5);
  } else {
    ctx.fillStyle = opts.headerColor || "#fca5a5";
    ctx.font = "900 6.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(opts.header || "HOME    GUEST", cx, y + 10);
  }
  ctx.fillStyle = "#111827";
  ctx.fillRect(x + 8, y + 14, w - 16, h - 18);
  ctx.fillStyle = "#facc15";
  ctx.font = "900 10px monospace";
  ctx.textAlign = "center";
  ctx.fillText(opts.clock || "00:00", cx, y + h - 9);
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(x + 12, y + 18, 12, 10);
  ctx.fillRect(x + w - 24, y + 18, 12, 10);
  ctx.fillStyle = "#fef2f2";
  ctx.font = "900 8px monospace";
  ctx.fillText("0", x + 18, y + 26);
  ctx.fillText("0", x + w - 18, y + 26);
  ctx.restore();
}

function drawPennantStrip16(ctx, x, y, count, vertical, colors, gap = 16) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const col = colors[i % colors.length];
    if (vertical) {
      const py = y + i * gap;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + 16, py + 5);
      ctx.lineTo(x, py + 11);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      const px = x + i * gap;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px + 11, y);
      ctx.lineTo(px + 5.5, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawEndNettingStrip16(ctx, x, y, w, h) {
  ctx.save();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.24)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let nx = x; nx <= x + w; nx += 8) {
    ctx.moveTo(nx, y);
    ctx.lineTo(nx, y + h);
  }
  for (let ny = y; ny <= y + h; ny += 8) {
    ctx.moveTo(x, ny);
    ctx.lineTo(x + w, ny);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(248, 250, 252, 0.48)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.restore();
}

function drawViewingWindows16(ctx, x, y, w, h, opts = {}) {
  const panes = opts.panes || 4;
  const vertical = !!opts.vertical;
  const frameCol = opts.frame || "#5c3a1a";
  const glassCol = opts.glass || "rgba(253, 224, 71, 0.28)";
  ctx.save();
  ctx.fillStyle = frameCol;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  const pad = 4;
  if (!vertical) {
    const pw = (w - pad * (panes + 1)) / panes;
    for (let i = 0; i < panes; i++) {
      const px = x + pad + i * (pw + pad);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(px, y + pad, pw, h - pad * 2);
      ctx.fillStyle = glassCol;
      ctx.fillRect(px + 1, y + pad + 1, pw - 2, h - pad * 2 - 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.fillRect(px + 2, y + pad + 2, pw - 4, 3);
    }
  } else {
    const ph = (h - pad * (panes + 1)) / panes;
    for (let i = 0; i < panes; i++) {
      const py = y + pad + i * (ph + pad);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x + pad, py, w - pad * 2, ph);
      ctx.fillStyle = glassCol;
      ctx.fillRect(x + pad + 1, py + 1, w - pad * 2 - 2, ph - 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.fillRect(x + pad + 2, py + 2, 3, ph - 4);
    }
  }
  ctx.restore();
}

function drawPerimeterWallBands(ctx, x0, y0, w0, h0, opts = {}) {
  const t = opts.thickness || 44;
  const wall = opts.wall || "#94a3b8";
  const stripe = opts.stripe || null;
  const lower = opts.lower || null;
  ctx.save();
  ctx.fillStyle = wall;
  ctx.fillRect(x0, y0, w0, t);
  ctx.fillRect(x0, y0 + h0 - t, w0, t);
  ctx.fillRect(x0, y0, t, h0);
  ctx.fillRect(x0 + w0 - t, y0, t, h0);

  if (opts.ribbed) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
    for (let gx = x0; gx < x0 + w0; gx += 8) {
      ctx.fillRect(gx, y0, 2, t);
      ctx.fillRect(gx, y0 + h0 - t, 2, t);
    }
    for (let gy = y0; gy < y0 + h0; gy += 8) {
      ctx.fillRect(x0, gy, t, 2);
      ctx.fillRect(x0 + w0 - t, gy, t, 2);
    }
  }
  if (lower) {
    const lt = Math.round(t * 0.34);
    ctx.fillStyle = lower;
    ctx.fillRect(x0 + t - lt, y0 + t - lt, w0 - (t - lt) * 2, lt);
    ctx.fillRect(x0 + t - lt, y0 + h0 - t, w0 - (t - lt) * 2, lt);
    ctx.fillRect(x0 + t - lt, y0 + t - lt, lt, h0 - (t - lt) * 2);
    ctx.fillRect(x0 + w0 - t, y0 + t - lt, lt, h0 - (t - lt) * 2);
  }
  if (stripe) {
    const st = opts.stripeW || 7;
    ctx.fillStyle = stripe;
    ctx.fillRect(x0 + t - st - 4, y0 + t - st - 4, w0 - (t - st - 4) * 2, st);
    ctx.fillRect(x0 + t - st - 4, y0 + h0 - t + 4, w0 - (t - st - 4) * 2, st);
    ctx.fillRect(x0 + t - st - 4, y0 + t - st - 4, st, h0 - (t - st - 4) * 2);
    ctx.fillRect(x0 + w0 - t + 4, y0 + t - st - 4, st, h0 - (t - st - 4) * 2);
  }

  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x0 + t, y0 + t, w0 - t * 2, h0 - t * 2);

  if (opts.redColumns) {
    const step = opts.colStep || 210;
    for (let cy = y0 + t + 60; cy < y0 + h0 - t - 40; cy += step) {
      drawRedSteelColumn16(ctx, x0 + t - 14, cy - 16, 14, 32);
      drawRedSteelColumn16(ctx, x0 + w0 - t, cy - 16, 14, 32);
    }
    for (let cx = x0 + t + 80; cx < x0 + w0 - t - 60; cx += step) {
      drawRedSteelColumn16(ctx, cx - 14, y0 + t - 14, 28, 14);
      drawRedSteelColumn16(ctx, cx - 14, y0 + h0 - t, 28, 14);
    }
  }
  ctx.restore();
}

// =========================================================================
// PER-VENUE STATIC ARENA ARCHITECTURAL RENDERER (ALL 10 TEAMS / 9 VENUES)
// =========================================================================

// Twin-barn left-wing architecture shared by Cary Ice House & Carolina IceZone (Greenville):
// - Standing parent walkway along left glass
// - Bottom-left wood-paneled Snack Bar w/ glass viewing windows running down to bottom-left corner (+ Hex Booth off top-right corner on Cary)
// - Middle Entryway between the top-left area and the Snack Bar room
// - Top-left:
//     * Cary: enclosed wood-paneled room with 4 long vertical red benches + Skate Rental Shop in top-left corner
//     * Greenville: open, unenclosed area with round circle-top tables (no wood enclosure, no red benches)
function drawTwinBarnLeftWing(ctx, sim, x0, y0, h0, seedBase, mode) {
  const isCary = mode === "cary";
  drawRubberMatting(ctx, sim.rinkLeft - 34, sim.rinkTop + 12, 30, sim.iceH - 24, seedBase + 35);
  const standRng = mulberry32(seedBase + 36);
  const palette = isCary
    ? ["#f97316", "#1e3a8a", "#14161b", "#475569", "#f8fafc"]
    : ["#724c9f", "#facc15", "#14161b", "#475569", "#f8fafc"];
  for (let sy = sim.rinkTop + 54; sy < sim.rinkBottom - 44; sy += 42) {
    if (standRng() < 0.68) {
      drawSpectator(ctx, sim.rinkLeft - 14, sy, "right", standRng, { hogBias: 0.3, palette });
    }
  }

  const paintWoodRect = (rx, ry, rw, rh) => {
    ctx.fillStyle = "#8b5e34";
    ctx.fillRect(rx, ry, rw, rh);
    for (let px = rx; px < rx + rw; px += 10) {
      ctx.fillStyle = ((px / 10) | 0) % 2 === 0 ? "rgba(198, 148, 91, 0.24)" : "rgba(69, 39, 16, 0.20)";
      ctx.fillRect(px, ry, 9, rh);
      ctx.fillStyle = "rgba(58, 32, 12, 0.45)";
      ctx.fillRect(px + 9, ry, 1, rh);
    }
    ctx.strokeStyle = "#4a2c12";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.strokeStyle = "#c6945b";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(rx + rw - 2, ry + 2);
    ctx.lineTo(rx + rw - 2, ry + rh - 2);
    ctx.stroke();
  };

  const hx = sim.rinkLeft - 72;
  const hy = sim.centerY;
  const wingRight = sim.rinkLeft - 34;
  const wingLeft = x0;
  const wingW = Math.max(70, wingRight - wingLeft);

  // --- A. TOP-LEFT ZONE ---
  const topRoomTop = y0;
  const topRoomBottom = hy - 74;
  const topRoomH = Math.max(160, topRoomBottom - topRoomTop);
  ctx.save();

  if (isCary) {
    // CARY: Enclosed wood-paneled room with 4 long vertical red benches + Skate Shop in top-left corner
    paintWoodRect(wingLeft, topRoomTop, wingW, topRoomH);

    const cornerH = Math.min(145, Math.max(95, topRoomH * 0.34));
    const cornerTop = Math.max(topRoomTop + 8, sim.rinkTop - 36);
    const cornerBottom = Math.min(topRoomBottom - 96, cornerTop + cornerH);
    const cZoneH = Math.max(82, cornerBottom - cornerTop);
    const cZoneX = Math.max(wingLeft + 6, wingRight - 86);
    const cZoneW = wingRight - cZoneX - 6;

    // Skate Rental Shop in top-left corner
    ctx.fillStyle = "#3f230d";
    ctx.fillRect(cZoneX, cornerTop, cZoneW, cZoneH);
    ctx.strokeStyle = "#d6a972";
    ctx.lineWidth = 2;
    ctx.strokeRect(cZoneX, cornerTop, cZoneW, cZoneH);
    ctx.fillStyle = "#c6945b";
    ctx.fillRect(cZoneX + cZoneW - 14, cornerTop + 8, 10, cZoneH - 16);
    for (let ry = cornerTop + 12; ry < cornerTop + cZoneH - 14; ry += 14) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(cZoneX + 6, ry, Math.max(14, cZoneW - 26), 9);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(cZoneX + 8, ry + 2, 4, 4);
      ctx.fillRect(cZoneX + 15, ry + 2, 4, 4);
    }
    ctx.fillStyle = "#0f172a";
    roundRectPath(ctx, cZoneX + 4, cornerTop + cZoneH * 0.5 - 12, Math.max(44, cZoneW - 12), 24, 3);
    ctx.fill();
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = "#fef08a";
    ctx.font = "900 7.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SKATE", cZoneX + cZoneW * 0.5 - 2, cornerTop + cZoneH * 0.5 - 1);
    ctx.fillText("SHOP", cZoneX + cZoneW * 0.5 - 2, cornerTop + cZoneH * 0.5 + 8);

    // Four long vertical red benches running up the room
    const benchStartY = cornerBottom + 14;
    const benchEndY = topRoomBottom - 14;
    const benchH = Math.max(70, benchEndY - benchStartY);
    const benchAreaRight = wingRight - 10;
    const benchSpacing = 17;
    for (let bi = 0; bi < 4; bi++) {
      const bx = benchAreaRight - 9 - bi * benchSpacing;
      if (bx < wingLeft + 4) break;
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(bx + 2, benchStartY + 2, 9, benchH);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(bx, benchStartY, 9, benchH);
      ctx.fillStyle = "#f87171";
      ctx.fillRect(bx + 2, benchStartY + 2, 2, benchH - 4);
      ctx.strokeStyle = "#7f1d1d";
      ctx.lineWidth = 1.3;
      ctx.strokeRect(bx, benchStartY, 9, benchH);
    }
  } else {
    // GREENVILLE: Open, UNENCLOSED concourse area with round circle-top tables (no wood enclosure, no red benches!)
    drawRubberMatting(ctx, wingLeft, topRoomTop, wingW, topRoomH, seedBase + 41);
    const tStartY = Math.max(topRoomTop + 34, sim.rinkTop + 18);
    const tEndY = topRoomBottom - 26;
    const tCol1 = wingRight - 22;
    const tCol2 = Math.max(wingLeft + 20, wingRight - 58);
    const rows = Math.max(4, Math.floor((tEndY - tStartY) / 56));
    const stepY = (tEndY - tStartY) / Math.max(1, rows - 1);
    for (let ri = 0; ri < rows; ri++) {
      const ty = tStartY + ri * stepY;
      for (const tx of [tCol1, tCol2]) {
        if (tx < wingLeft + 14) continue;
        ctx.fillStyle = "#1e293b";
        for (const [dx, dy] of [[-12, 0], [12, 0], [0, -12], [0, 12]]) {
          ctx.beginPath();
          ctx.arc(tx + dx, ty + dy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#e2d5c3";
        ctx.beginPath();
        ctx.arc(tx, ty, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath();
        ctx.arc(tx - 2.5, ty - 2.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // --- B. ENTRYWAY between the top-left area and the Snack Bar room ---
  const entryTop = topRoomBottom + 2;
  const entryBottom = hy + 16;
  const entryH = Math.max(40, entryBottom - entryTop);
  ctx.save();
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(wingLeft, entryTop, wingW, entryH);
  ctx.fillStyle = "#334155";
  ctx.fillRect(wingRight - 56, entryTop + 10, 50, entryH - 20);
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(wingRight - 56, entryTop + 10, 50, entryH - 20);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "900 7.5px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ENTRY", wingRight - 31, entryTop + entryH * 0.5 + 3);
  ctx.restore();

  // --- C. BOTTOM-LEFT WOOD-PANELED SNACK BAR running down to bottom-left corner with glass viewing windows ---
  const sbTop = hy + 18;
  const sbBottom = y0 + h0;
  const sbH = Math.max(120, sbBottom - sbTop);
  ctx.save();
  paintWoodRect(wingLeft, sbTop, wingW, sbH);

  const winX = wingRight - 22;
  const winW = 16;
  const winStartY = sbTop + (isCary ? 54 : 24);
  const winSpan = Math.max(80, Math.min(sbBottom - 26, sim.rinkBottom + 60) - winStartY);
  const winCount = Math.max(3, Math.floor(winSpan / 62));
  const winStep = winSpan / winCount;
  for (let wi = 0; wi < winCount; wi++) {
    const wy = winStartY + wi * winStep + 6;
    const wh = Math.max(28, winStep - 16);
    const gSpill = ctx.createRadialGradient(winX + winW, wy + wh * 0.5, 4, winX + winW + 10, wy + wh * 0.5, 44);
    gSpill.addColorStop(0, "rgba(251, 191, 36, 0.26)");
    gSpill.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = gSpill;
    ctx.fillRect(winX, wy - 12, 64, wh + 24);
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(winX, wy, winW, wh);
    ctx.fillStyle = "rgba(125, 211, 252, 0.34)";
    ctx.fillRect(winX + 2, wy + 2, winW - 4, wh - 4);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(winX + 4, wy + wh - 6);
    ctx.lineTo(winX + winW - 4, wy + 6);
    ctx.stroke();
    ctx.strokeStyle = "#4a2c12";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(winX, wy, winW, wh);
    ctx.beginPath();
    ctx.moveTo(winX, wy + wh * 0.5);
    ctx.lineTo(winX + winW, wy + wh * 0.5);
    ctx.stroke();
  }
  const signX = Math.max(wingLeft + 6, wingRight - 64);
  const signY = sbTop + 68;
  ctx.fillStyle = "#4a2c12";
  roundRectPath(ctx, signX, signY, 56, 30, 4);
  ctx.fill();
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = "#fef08a";
  ctx.font = "900 8.5px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SNACK", signX + 28, signY + 13);
  ctx.fillText("BAR", signX + 28, signY + 24);
  ctx.restore();

  // --- D. HEX BOOTH attached off the top-right corner of the Snack Bar (Cary Ice House) ---
  if (isCary) {
    ctx.save();
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - 34, hy - 44);
    ctx.lineTo(hx + 22, hy - 62);
    ctx.lineTo(hx + 46, hy - 30);
    ctx.lineTo(hx + 46, hy + 30);
    ctx.lineTo(hx + 22, hy + 62);
    ctx.lineTo(hx - 34, hy + 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(hx + 22, hy - 58);
    ctx.lineTo(hx + 44, hy - 28);
    ctx.lineTo(hx + 44, hy + 28);
    ctx.lineTo(hx + 22, hy + 58);
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(hx + 16, hy - 18, 16, 36);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(hx + 19, hy - 12, 4, 10);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(hx + 25, hy - 12, 4, 10);
    drawSpectator(ctx, hx - 4, hy, "right", mulberry32(707), { hogBias: 0, palette: ["#334155"] });
    ctx.fillStyle = "#fed7aa";
    ctx.font = "900 8px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("HEX BOOTH", hx - 4, hy + 34);
    ctx.restore();
  }
}

function renderStaticArenaExterior(ctx, sim) {
  const r = sim.rink;
  const x0 = sim.rinkLeft - ARENA_PAD;
  const y0 = sim.rinkTop - ARENA_PAD;
  const w0 = sim.iceW + ARENA_PAD * 2;
  const h0 = sim.iceH + ARENA_PAD * 2;
  const seedBase = hashString(r.id);

  // HD-34: Unified dark matte charcoal rubber flooring across ALL 9 NCHL rinks (per John)
  drawSportsplexRubberFloor(ctx, x0, y0, w0, h0, seedBase + 7);

  // Zamboni tunnel rubber skate walkway behind the center Zamboni doors
  // (Sportsplex: doors at the TOP / north end; other venues: south / bottom end)
  if (r.id === "sportsplex") {
    drawRubberMatting(ctx, sim.centerX - 46, sim.rinkTop - 72, 92, 62, seedBase + 99);
  } else {
    drawRubberMatting(ctx, sim.centerX - 46, sim.rinkBottom + 10, 92, 62, seedBase + 99);
  }

  if (r.id === "sportsplex") {
    // ORANGE COUNTY SPORTSPLEX (Hillsborough Hogs home)
    // HD-20 orientation (per John): spectator bleachers + long CAROLINA HURRICANES wall banner +
    // elevated Gym Overlook windows on the LEFT (west) side; team benches, penalty boxes, scorer's
    // booth, tall red structural columns, CAROLINA (AWAY) / HURRICANES (HOME) banners and the
    // championship banner row on the RIGHT (east) side. Zamboni doors at the TOP (north) end.

    // --- LEFT side: metal bleachers facing the ice (right) ---
    drawRubberMatting(ctx, sim.rinkLeft - 90, sim.rinkTop + 10, 78, sim.iceH - 20, seedBase + 11);
    drawDetailedBleachers(
      ctx,
      sim.rinkLeft - 86,
      sim.rinkTop + 36,
      70,
      sim.iceH - 72,
      "vertical",
      "metal",
      seedBase + 22,
      { facing: "right", hogBias: 0.55, density: 0.72 }
    );

    // --- LEFT side, behind the bleachers: gray arena wall carrying the long CAROLINA HURRICANES banner ---
    const wallX = sim.rinkLeft - 104;
    ctx.fillStyle = "#6b7280";
    ctx.fillRect(wallX, sim.rinkTop + 8, 14, sim.iceH - 16);
    ctx.fillStyle = "#9ca3af";
    ctx.fillRect(wallX + 1, sim.rinkTop + 8, 3, sim.iceH - 16);
    ctx.strokeStyle = "rgba(31, 41, 55, 0.55)";
    ctx.lineWidth = 1.2;
    for (let wy = sim.rinkTop + 40; wy < sim.rinkBottom - 10; wy += 36) {
      ctx.beginPath();
      ctx.moveTo(wallX, wy);
      ctx.lineTo(wallX + 14, wy);
      ctx.stroke();
    }
    {
      const banY = sim.rinkTop + 110;
      const banH = sim.iceH - 220;
      const banX = wallX - 1;
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      ctx.fillRect(banX + 2, banY + 3, 16, banH);
      ctx.fillStyle = "#111827";
      ctx.fillRect(banX, banY, 16, banH);
      ctx.strokeStyle = "#d42027";
      ctx.lineWidth = 2;
      ctx.strokeRect(banX, banY, 16, banH);
      ctx.fillStyle = "#d42027";
      ctx.fillRect(banX + 2, banY + 3, 12, 4);
      ctx.fillRect(banX + 2, banY + banH - 7, 12, 4);
      ctx.save();
      ctx.translate(banX + 8, banY + banH * 0.5);
      ctx.rotate(-Math.PI * 0.5);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "900 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("CAROLINA HURRICANES", 0, 0.5);
      ctx.restore();
    }

    // --- LEFT side, behind/above the stands: upper glass Gym Overlook deck (vertical run) ---
    drawSportsplexGymOverlook(ctx, sim, sim.rinkLeft - 164, sim.rinkTop + 8, 58, sim.iceH - 16, "left");

    // --- RIGHT side (east): Hogs & opponent benches, penalty boxes, scorer's booth ---
    drawTeamBenchesAndScorer(ctx, sim);

    // Tall red structural columns behind the bench run
    for (const cyCol of [sim.rinkTop + 40, sim.centerY - 150, sim.centerY + 150, sim.rinkBottom - 40]) {
      const colX = sim.rinkRight + 124;
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      ctx.fillRect(colX + 3, cyCol - 26 + 3, 18, 56);
      ctx.fillStyle = "#991b1b";
      ctx.fillRect(colX, cyCol - 26, 18, 56);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(colX + 2, cyCol - 26, 6, 56);
      ctx.fillStyle = "#f87171";
      ctx.fillRect(colX + 3, cyCol - 26, 2, 56);
      ctx.strokeStyle = "#450a0a";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(colX, cyCol - 26, 18, 56);
      ctx.fillStyle = "#7f1d1d";
      ctx.fillRect(colX - 2, cyCol - 29, 22, 4);
      ctx.fillRect(colX - 2, cyCol + 27, 22, 4);
    }

    // CAROLINA (AWAY bench) and HURRICANES (HOME bench) banners on the wall above the benches
    const drawWallBanner = (byTop, bh, text) => {
      const bxw = sim.rinkRight + 148;
      ctx.fillStyle = "#0b0f17";
      ctx.fillRect(bxw, byTop, 18, bh);
      ctx.strokeStyle = "#e5e7eb";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bxw, byTop, 18, bh);
      ctx.fillStyle = "#d42027";
      ctx.fillRect(bxw + 2, byTop + 3, 14, 4);
      ctx.fillRect(bxw + 2, byTop + bh - 7, 14, 4);
      ctx.save();
      ctx.translate(bxw + 9, byTop + bh * 0.5);
      ctx.rotate(Math.PI * 0.5);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "900 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 0, 0.5);
      ctx.restore();
    };
    drawWallBanner(sim.centerY - 280, 176, "CAROLINA");
    drawWallBanner(sim.centerY + 104, 176, "HURRICANES");
    // HD-34: Subtle Sportsplex enrichments — AWAY/HOME Canes player-photo banners & mixed red/blue pennants
    drawCanesWallBanner16(ctx, sim.rinkRight + 148, sim.centerY - 280, 18, 176, "CAROLINA", "AWAY", { vertical: true });
    drawCanesWallBanner16(ctx, sim.rinkRight + 148, sim.centerY + 104, 18, 176, "HURRICANES", "HOME", { vertical: true });
    drawPennantStrip16(ctx, sim.rinkRight + 102, sim.rinkTop + 92, 8, true, ["#cc0000", "#1d4ed8", "#f8fafc"], 18);
    drawPennantStrip16(ctx, sim.rinkRight + 102, sim.rinkBottom - 236, 8, true, ["#1d4ed8", "#cc0000", "#f8fafc"], 18);

    // Row of red championship banners high along the bench-side wall (outer right edge)
    {
      const chX = sim.rinkRight + 172;
      const labels = ["NCHL", "STATE", "CHAMPS", "HOGS", "PLAYOFF", "TITLE"];
      const bhC = 58;
      const gapC = 14;
      const total = labels.length * bhC + (labels.length - 1) * gapC;
      let cyy = sim.centerY - total * 0.5;
      // hanging rail
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(chX + 11, cyy - 10);
      ctx.lineTo(chX + 11, cyy + total + 10);
      ctx.stroke();
      labels.forEach((lb, i) => {
        ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
        ctx.fillRect(chX + 2, cyy + 2, 22, bhC);
        ctx.fillStyle = i % 2 ? "#b91c1c" : "#991b1b";
        ctx.fillRect(chX, cyy, 22, bhC - 7);
        ctx.beginPath();
        ctx.moveTo(chX, cyy + bhC - 7);
        ctx.lineTo(chX + 11, cyy + bhC);
        ctx.lineTo(chX + 22, cyy + bhC - 7);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(chX + 2.5, cyy + 2.5, 17, bhC - 12);
        ctx.save();
        ctx.translate(chX + 11, cyy + (bhC - 7) * 0.5);
        ctx.rotate(Math.PI * 0.5);
        ctx.fillStyle = "#fef2f2";
        ctx.font = "900 7.5px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(lb, 0, 0.5);
        ctx.restore();
        cyy += bhC + gapC;
      });
    }

    // 3 detailed wooden parent benches at SOUTH (bottom) end with seated parents watching!
    drawRubberMatting(ctx, sim.rinkLeft + 24, sim.rinkBottom + 14, sim.iceW - 48, 84, seedBase + 33);
    const parentBenchXs = [sim.rinkLeft + 46, sim.centerX - 58, sim.rinkRight - 162];
    const pRng = mulberry32(seedBase + 44);
    parentBenchXs.forEach((bx, bi) => {
      const by = bi === 1 ? sim.rinkBottom + 66 : sim.rinkBottom + 36;
      ctx.fillStyle = "rgba(15, 23, 42, 0.30)";
      roundRectPath(ctx, bx + 2, by + 3, 116, 22, 4);
      ctx.fill();
      ctx.fillStyle = "#b57c43";
      roundRectPath(ctx, bx, by, 116, 22, 4);
      ctx.fill();
      ctx.strokeStyle = "#5c3a1a";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = "rgba(69, 39, 16, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + 4, by + 11);
      ctx.lineTo(bx + 112, by + 11);
      ctx.stroke();
      for (let p = 0; p < 3; p++) {
        drawSpectator(ctx, bx + 22 + p * 36, by + 10, "up", pRng, { hogBias: 0.65 });
      }
    });

    // --- NORTH end: clean arena wall + exposed steel rafters / trusses (banners hang here) ---
    drawSportsplexNorthRafters(ctx, sim);

    // HD-25: stored practice gear in the back right-hand (north-east) corner
    drawSportsplexStoredGear(ctx, sim);
  } else if (r.id === "invisalign") {
    // LANE ARENA (Carolina Junior Hurricanes — Red Rink!)
    // HD-34: Light-gray ribbed metal outer wall panels + red structural columns + end netting
    drawPerimeterWallBands(ctx, x0, y0, w0, h0, {
      thickness: 34,
      wall: "#9ca3af",
      ribbed: true,
      stripe: "#cc0000",
      stripeW: 5,
      redColumns: true,
      colStep: 240,
    });
    drawEndNettingStrip16(ctx, sim.rinkLeft + 18, sim.rinkTop - 28, sim.iceW - 36, 16);
    drawDetailedBleachers(
      ctx,
      sim.rinkLeft - 122,
      sim.rinkTop + 142,
      100,
      sim.iceH - 184,
      "vertical",
      "red",
      seedBase + 15,
      { facing: "right", hogBias: 0.2, density: 0.78, palette: ["#dc2626", "#14161b", "#f8fafc", "#991b1b", "#334155"] }
    );

    // Raised isometric ORGAN AREA top-left (stepped wooden platform, brass pipes, isometric console w/ smaller keys!)
    const ox = sim.rinkLeft - 124;
    const oy = sim.rinkTop + 10;
    const ow = 104;
    const oh = 114;
    ctx.fillStyle = "#7c3f18";
    roundRectPath(ctx, ox, oy, ow, oh, 6);
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#9a5424";
    ctx.fillRect(ox + 6, oy + 6, ow - 12, oh - 12);
    for (let i = 0; i < 8; i++) {
      const px = ox + 14 + i * 10;
      const ph = 18 + Math.sin(i * 0.75) * 6;
      ctx.fillStyle = i % 2 === 0 ? "#facc15" : "#d97706";
      ctx.fillRect(px, oy + 12 + (24 - ph), 7, ph);
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 1;
      ctx.strokeRect(px, oy + 12 + (24 - ph), 7, ph);
    }
    ctx.fillStyle = "#451a03";
    roundRectPath(ctx, ox + 16, oy + 42, 72, 42, 4);
    ctx.fill();
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (let manual = 0; manual < 2; manual++) {
      const ky = oy + 50 + manual * 14;
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(ox + 22, ky, 60, 10);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 0.7;
      for (let k = 0; k < 15; k++) {
        ctx.beginPath();
        ctx.moveTo(ox + 22 + k * 4, ky);
        ctx.lineTo(ox + 22 + k * 4, ky + 10);
        ctx.stroke();
      }
      ctx.fillStyle = "#0f172a";
      for (let k = 0; k < 14; k++) {
        if (k % 7 === 2 || k % 7 === 6) continue;
        ctx.fillRect(ox + 24.8 + k * 4, ky, 2.2, 5.5);
      }
    }
    ctx.fillStyle = "#78350f";
    ctx.fillRect(ox + 32, oy + 88, 40, 10);
    ctx.fillStyle = "#fef08a";
    ctx.font = "900 8.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LIVE ORGAN", ox + ow * 0.5, oy + 109);

    drawTeamBenchesAndScorer(ctx, sim, { redTheme: true, redChannel: true });

    // South panoramic RESTAURANT VIEWING GALLERY along the bottom end!
    const rx = sim.rinkLeft - 10;
    const ry = sim.rinkBottom + 18;
    const rw = sim.iceW + 20;
    const rh = 104;
    ctx.fillStyle = "#2b1612";
    roundRectPath(ctx, rx, ry, rw, rh, 6);
    ctx.fill();
    ctx.strokeStyle = "#cc0000";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#9a5424";
    ctx.fillRect(rx + 12, ry + 8, rw - 24, 16);
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx + 12, ry + 8, rw - 24, 16);

    const restRng = mulberry32(seedBase + 77);
    const tableXs = [rx + 68, rx + 168, rx + rw - 168, rx + rw - 68];
    for (const tx of tableXs) {
      ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
      ctx.beginPath();
      ctx.arc(tx, ry + 58, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b45309";
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ry + 58, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSpectator(ctx, tx - 20, ry + 58, "up", restRng, { hogBias: 0.25 });
      drawSpectator(ctx, tx + 20, ry + 58, "up", restRng, { hogBias: 0.25 });
    }
    for (let sx = rx + 42; sx < rx + rw - 42; sx += 44) {
      if (Math.abs(sx - sim.centerX) < 55) continue;
      drawSpectator(ctx, sx, ry + 32, "up", restRng, { hogBias: 0.2 });
    }
    ctx.fillStyle = "#fef2f2";
    ctx.font = "900 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LANE ARENA — SOUTH RESTAURANT VIEWING GALLERY", sim.centerX, ry + rh - 10);
  } else if (r.id === "cary") {
    // POLAR ICE CARY / CARY ICE HOUSE (Cary Comets — beige walls w/ dark navy lower band, low foil ceiling, two-player CAROLINA AWAY banner!)
    drawPerimeterWallBands(ctx, x0, y0, w0, h0, {
      thickness: 46,
      wall: "#d6c7ae",
      lower: "#1e293b",
      redColumns: true,
      colStep: 220,
    });
    // Low silver/white insulated foil-draped ceiling edge with rectangular light fixtures
    for (const fy of [y0 + 2, y0 + h0 - 20]) {
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(sim.rinkLeft - 60, fy, sim.iceW + 120, 18);
      ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
      for (let fx = sim.rinkLeft - 50; fx < sim.rinkRight + 50; fx += 24) {
        ctx.fillRect(fx, fy + 2, 10, 14);
      }
      for (let lx = sim.rinkLeft + 40; lx < sim.rinkRight - 40; lx += 130) {
        ctx.fillStyle = "#fef9c3";
        ctx.fillRect(lx, fy + 5, 42, 8);
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1;
        ctx.strokeRect(lx, fy + 5, 42, 8);
      }
    }

    const cRng = mulberry32(seedBase + 31);
    ctx.fillStyle = "#6e4724";
    roundRectPath(ctx, sim.rinkLeft + 10, sim.rinkTop - 78, sim.iceW - 20, 56, 6);
    ctx.fill();
    ctx.strokeStyle = "#3f230d";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sim.rinkLeft + 20, sim.rinkTop - 26);
    ctx.lineTo(sim.rinkRight - 20, sim.rinkTop - 26);
    ctx.stroke();
    for (let cx = sim.rinkLeft + 44; cx < sim.rinkRight - 36; cx += 48) {
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(cx, sim.rinkTop - 46, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.stroke();
      if (cRng() < 0.72) {
        drawSpectator(ctx, cx, sim.rinkTop - 46, "down", cRng, { hogBias: 0.25, palette: ["#f97316", "#1e3a8a", "#14161b", "#f8fafc"] });
      }
    }

    // Two-player CAROLINA AWAY banner framed by bright red steel pillars at the south end!
    const cabW = 190;
    const cabX = sim.centerX - cabW * 0.5;
    const cabY = sim.rinkBottom + 64;
    drawRedSteelColumn16(ctx, cabX - 18, cabY - 4, 14, 52);
    drawRedSteelColumn16(ctx, cabX + cabW + 4, cabY - 4, 14, 52);
    drawCanesWallBanner16(ctx, cabX, cabY, cabW, 44, "CAROLINA", "AWAY", { twoPlayers: true });
    drawFlag16(ctx, cabX - 68, cabY + 8, 36, 24, "us");
    drawCanesSwirl16(ctx, cabX + cabW + 48, cabY + 22, 16);

    // Youth championship banner row (blue, red, gold) along the right outer wall
    const cBanColors = ["#1d4ed8", "#cc0000", "#d97706", "#1d4ed8", "#cc0000", "#d97706"];
    for (let i = 0; i < cBanColors.length; i++) {
      const by = sim.rinkTop + 120 + i * 165;
      ctx.fillStyle = cBanColors[i];
      ctx.fillRect(sim.rinkRight + 114, by, 24, 56);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sim.rinkRight + 114, by, 24, 56);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(sim.rinkRight + 121, by + 10, 10, 10);
    }

    drawTwinBarnLeftWing(ctx, sim, x0, y0, h0, seedBase, "cary");

    drawTeamBenchesAndScorer(ctx, sim, { woodTheme: true, skipScorer: true });
  } else if (r.id === "garner") {
    // POLAR ICE GARNER / GARNER ICE HOUSE (NC Golden Bears — warm vertical wood-paneled walls surrounding the entire rink!)
    const paintGarnerWood = (wx, wy, ww, wh, horizontal) => {
      if (ww <= 0 || wh <= 0) return;
      ctx.save();
      ctx.fillStyle = "#8b5e34";
      ctx.fillRect(wx, wy, ww, wh);
      if (horizontal) {
        for (let px = wx; px < wx + ww; px += 11) {
          ctx.fillStyle = ((px / 11) | 0) % 2 === 0 ? "rgba(214, 169, 114, 0.24)" : "rgba(74, 44, 18, 0.22)";
          ctx.fillRect(px, wy, 10, wh);
          ctx.fillStyle = "rgba(58, 32, 12, 0.45)";
          ctx.fillRect(px + 10, wy, 1, wh);
        }
      } else {
        for (let py = wy; py < wy + wh; py += 11) {
          ctx.fillStyle = ((py / 11) | 0) % 2 === 0 ? "rgba(214, 169, 114, 0.24)" : "rgba(74, 44, 18, 0.22)";
          ctx.fillRect(wx, py, ww, 10);
          ctx.fillStyle = "rgba(58, 32, 12, 0.45)";
          ctx.fillRect(wx, py + 10, ww, 1);
        }
      }
      ctx.strokeStyle = "#4a2c12";
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.restore();
    };
    // Surrounding wood-paneled arena walls on all four sides (clearly visible on mobile & desktop!)
    paintGarnerWood(x0, y0, w0, Math.max(64, sim.rinkTop - 88 - y0), true); // North wood wall
    paintGarnerWood(x0, sim.rinkBottom + 46, w0, Math.max(60, (y0 + h0) - (sim.rinkBottom + 46)), true); // South wood wall
    paintGarnerWood(x0, y0, Math.max(54, sim.rinkLeft - 38 - x0), h0, false); // West wood wall
    paintGarnerWood(sim.rinkRight + 48, y0, Math.max(54, (x0 + w0) - (sim.rinkRight + 48)), h0, false); // East wood wall
    // Warm wood trim rail framing the rink concourse
    ctx.strokeStyle = "#c6945b";
    ctx.lineWidth = 3;
    ctx.strokeRect(sim.rinkLeft - 38, sim.rinkTop - 88, (sim.rinkRight + 48) - (sim.rinkLeft - 38), (sim.rinkBottom + 46) - (sim.rinkTop - 88));
    drawWoodPanelingWalls(ctx, x0, y0, w0, h0, 46, false);
    for (let cy = sim.rinkTop + 60; cy < sim.rinkBottom - 40; cy += 210) {
      drawRedSteelColumn16(ctx, x0 + 34, cy - 16, 14, 32);
      drawRedSteelColumn16(ctx, x0 + w0 - 48, cy - 16, 14, 32);
    }
    for (let cx = sim.rinkLeft + 70; cx < sim.rinkRight - 50; cx += 210) {
      drawRedSteelColumn16(ctx, cx - 14, y0 + 34, 28, 14);
      drawRedSteelColumn16(ctx, cx - 14, y0 + h0 - 48, 28, 14);
    }

    drawDetailedBleachers(
      ctx,
      sim.rinkLeft + 24,
      sim.rinkTop - 106,
      sim.iceW - 48,
      86,
      "horizontal",
      "wood",
      seedBase + 19,
      { facing: "down", hogBias: 0.3, density: 0.70, palette: ["#166534", "#facc15", "#14161b", "#475569", "#f8fafc"] }
    );

    drawRubberMatting(ctx, sim.rinkLeft - 68, sim.rinkTop + 20, 54, sim.iceH - 40, seedBase + 25);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sim.rinkLeft - 24, sim.rinkTop + 24);
    ctx.lineTo(sim.rinkLeft - 24, sim.rinkBottom - 24);
    ctx.stroke();
    const gRng = mulberry32(seedBase + 28);
    for (let sy = sim.rinkTop + 56; sy < sim.rinkBottom - 50; sy += 34) {
      if (gRng() < 0.65) {
        drawSpectator(ctx, sim.rinkLeft - 20, sy, "right", gRng, { hogBias: 0.3 });
      }
    }
    const bxG = sim.rinkLeft - 148;
    const byG = sim.centerY - 56;
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(bxG, byG, 52, 112);
    ctx.strokeStyle = "#cc0000";
    ctx.lineWidth = 3;
    ctx.strokeRect(bxG, byG, 52, 112);
    ctx.fillStyle = "rgba(186, 230, 253, 0.35)";
    ctx.fillRect(bxG + 36, byG + 10, 12, 92);
    ctx.fillStyle = "#fef2f2";
    ctx.font = "900 7px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BOOTH", bxG + 20, sim.centerY + 3);

    // Distinctive red "REFEREES" door set into the wood wall behind the right-side glass!
    const rdx = sim.rinkRight + 136;
    const rdy = sim.centerY - 38;
    ctx.fillStyle = "#991b1b";
    ctx.fillRect(rdx, rdy, 32, 76);
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(rdx + 3, rdy + 3, 26, 70);
    ctx.strokeStyle = "#450a0a";
    ctx.lineWidth = 2;
    ctx.strokeRect(rdx, rdy, 32, 76);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(rdx + 6, rdy + 36, 4, 6);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(rdx + 2, rdy + 12, 28, 12);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 6px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("REFEREES", rdx + 16, rdy + 20);

    // Repeating vertical red/white Canes-swirl banner strip along the right wood wall
    for (const sy of [sim.rinkTop + 120, sim.rinkTop + 260, sim.rinkBottom - 260, sim.rinkBottom - 120]) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(sim.rinkRight + 138, sy - 24, 24, 48);
      ctx.strokeStyle = "#cc0000";
      ctx.lineWidth = 2;
      ctx.strokeRect(sim.rinkRight + 138, sy - 24, 24, 48);
      drawCanesSwirl16(ctx, sim.rinkRight + 150, sy, 9);
    }

    // South lobby viewing windows with warm Canes-mural glow + US flag + scoreboard
    drawViewingWindows16(ctx, sim.rinkLeft + 18, sim.rinkBottom + 66, 210, 44, {
      panes: 4,
      frame: "#784c25",
      glass: "rgba(251, 146, 60, 0.34)",
    });
    drawViewingWindows16(ctx, sim.rinkRight - 228, sim.rinkBottom + 66, 210, 44, {
      panes: 4,
      frame: "#784c25",
      glass: "rgba(251, 146, 60, 0.34)",
    });
    ctx.fillStyle = "#fef3c7";
    ctx.font = "900 7.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LOBBY VIEWING", sim.rinkLeft + 123, sim.rinkBottom + 124);
    drawFlag16(ctx, sim.rinkRight - 140, sim.rinkBottom + 116, 32, 20, "us");
    drawScoreboard16(ctx, sim.centerX, sim.rinkBottom + 72, 118, 40, { border: "#dc2626", header: "GARNER  ICE" });

    drawTeamBenchesAndScorer(ctx, sim, { woodTheme: true });
  } else if (r.id === "raleigh") {
    // POLAR ICE RALEIGH (Raleigh Rabbits — gray walls w/ maroon stripe & red columns, black hooded bench canopies w/ yellow-black trim, NC+US+CA flags!)
    drawPerimeterWallBands(ctx, x0, y0, w0, h0, {
      thickness: 44,
      wall: "#6b7280",
      stripe: "#7f1d1d",
      stripeW: 8,
      redColumns: true,
      colStep: 220,
    });

    const nfY = sim.rinkTop - 108;
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sim.rinkLeft + 60, nfY - 4);
    ctx.lineTo(sim.rinkRight - 60, nfY - 4);
    ctx.stroke();
    drawFlag16(ctx, sim.centerX - 138, nfY, 48, 30, "us");
    drawFlag16(ctx, sim.centerX - 24, nfY, 48, 30, "nc");
    drawFlag16(ctx, sim.centerX + 90, nfY, 48, 30, "ca");
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "900 7px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("NC", sim.centerX, nfY + 41);

    ctx.strokeStyle = "#69BE28";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(sim.rinkLeft + 24, sim.rinkTop - 26);
    ctx.lineTo(sim.rinkRight - 24, sim.rinkTop - 26);
    ctx.stroke();

    drawDetailedBleachers(
      ctx,
      sim.rinkLeft - 110,
      sim.rinkTop + 42,
      88,
      sim.iceH - 84,
      "vertical",
      "wood",
      seedBase + 21,
      { facing: "right", hogBias: 0.3, density: 0.70, palette: ["#002244", "#69BE28", "#A5ACAF", "#14161b", "#f8fafc"] }
    );

    drawViewingWindows16(ctx, sim.rinkRight + 106, sim.centerY - 260, 26, 170, {
      vertical: true,
      panes: 4,
      frame: "#374151",
      glass: "rgba(148, 163, 184, 0.38)",
    });
    drawViewingWindows16(ctx, sim.rinkRight + 106, sim.centerY + 90, 26, 170, {
      vertical: true,
      panes: 4,
      frame: "#374151",
      glass: "rgba(148, 163, 184, 0.38)",
    });
    drawCanesWallBanner16(ctx, sim.rinkRight + 140, sim.centerY - 260, 22, 168, "CAROLINA", "AWAY", { vertical: true });
    drawCanesWallBanner16(ctx, sim.rinkRight + 140, sim.centerY + 92, 22, 168, "HURRICANES", "HOME", { vertical: true });

    drawScoreboard16(ctx, sim.centerX, sim.rinkBottom + 72, 114, 42, { border: "#7f1d1d", header: "POLAR ICE RALEIGH" });
    drawFlag16(ctx, sim.centerX - 116, sim.rinkBottom + 80, 38, 24, "us");
    drawFlag16(ctx, sim.centerX + 78, sim.rinkBottom + 80, 38, 24, "us");

    drawTeamBenchesAndScorer(ctx, sim, { hoodCanopy: true });
  } else if (r.id === "wakeforest") {
    // POLAR ICE WAKE FOREST (Raptors — white walls w/ red stripe & red columns, blue "VISITOR" end-wall sign, end netting, hanging championship banners!)
    drawPerimeterWallBands(ctx, x0, y0, w0, h0, {
      thickness: 44,
      wall: "#e5e7eb",
      lower: "#64748b",
      stripe: "#cc0000",
      stripeW: 7,
      redColumns: true,
      colStep: 220,
    });

    drawEndNettingStrip16(ctx, sim.rinkLeft + 16, sim.rinkTop - 32, sim.iceW - 32, 18);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(sim.rinkLeft + 34, sim.rinkTop - 98, 72, 42);
    ctx.strokeStyle = "#cc0000";
    ctx.lineWidth = 2;
    ctx.strokeRect(sim.rinkLeft + 34, sim.rinkTop - 98, 72, 42);
    drawCanesSwirl16(ctx, sim.rinkLeft + 70, sim.rinkTop - 77, 14);

    const vx = sim.rinkRight - 134;
    const vy = sim.rinkTop - 94;
    ctx.fillStyle = "#1d4ed8";
    roundRectPath(ctx, vx, vy, 102, 34, 4);
    ctx.fill();
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("VISITOR", vx + 51, vy + 22);

    drawFlag16(ctx, sim.centerX - 24, sim.rinkTop - 96, 48, 30, "ca");

    drawDetailedBleachers(
      ctx,
      sim.rinkLeft - 110,
      sim.rinkTop + 40,
      88,
      sim.iceH - 80,
      "vertical",
      "metal",
      seedBase + 20,
      { facing: "right", hogBias: 0.3, density: 0.68, palette: ["#003667", "#38bdf8", "#14161b", "#f8fafc", "#475569"] }
    );

    const wfColors = ["#15803d", "#1d4ed8", "#15803d", "#0369a1", "#15803d", "#1d4ed8"];
    for (let i = 0; i < wfColors.length; i++) {
      const by = sim.rinkTop + 96 + i * 180;
      ctx.fillStyle = wfColors[i];
      ctx.fillRect(sim.rinkRight + 118, by, 26, 62);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(sim.rinkRight + 118, by, 26, 62);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(sim.rinkRight + 122, by + 12, 18, 4);
      ctx.fillRect(sim.rinkRight + 125, by + 24, 12, 12);
    }

    drawEndNettingStrip16(ctx, sim.rinkLeft + 16, sim.rinkBottom + 14, sim.iceW - 32, 18);
    drawScoreboard16(ctx, sim.centerX, sim.rinkBottom + 72, 114, 40, { border: "#003667", header: "WAKE FOREST" });
    for (const dx of [sim.rinkLeft + 60, sim.rinkRight - 94]) {
      ctx.fillStyle = "#b91c1c";
      ctx.fillRect(dx, sim.rinkBottom + 76, 34, 44);
      ctx.strokeStyle = "#450a0a";
      ctx.lineWidth = 2;
      ctx.strokeRect(dx, sim.rinkBottom + 76, 34, 44);
    }

    drawTeamBenchesAndScorer(ctx, sim);
  } else if (r.id === "greensboro") {
    // GREENSBORO ICE HOUSE (Triad Storm — wood-tone bench wall w/ red diamonds, black hockey-player silhouette murals, Pepsi scoreboard + CA flag, north mezzanine!)
    drawPerimeterWallBands(ctx, x0, y0, w0, h0, {
      thickness: 40,
      wall: "#334155",
      stripe: "#1d4ed8",
      stripeW: 5,
      redColumns: true,
      colStep: 230,
    });

    const mx = sim.rinkLeft - 8;
    const my = sim.rinkTop - 112;
    const mw = sim.iceW + 16;
    const mh = 86;
    ctx.fillStyle = "#1e293b";
    roundRectPath(ctx, mx, my, mw, mh, 6);
    ctx.fill();
    ctx.strokeStyle = "#e31836";
    ctx.lineWidth = 3;
    ctx.stroke();
    for (let lx = mx + 70; lx < mx + mw - 50; lx += 110) {
      ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
      ctx.beginPath();
      ctx.arc(lx, my + 38, 38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(mx + 10, my + mh - 6);
    ctx.lineTo(mx + mw - 10, my + mh - 6);
    ctx.stroke();
    const mRng = mulberry32(seedBase + 61);
    for (let sx = mx + 36; sx < mx + mw - 36; sx += 34) {
      if (mRng() < 0.72) {
        drawSpectator(ctx, sx, my + mh - 18, "down", mRng, { hogBias: 0.3, palette: ["#e31836", "#facc15", "#14161b", "#f8fafc"] });
      }
    }
    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("GREENSBORO — NORTH VIEWING MEZZANINE", sim.centerX, my + 20);

    drawDetailedBleachers(ctx, sim.rinkLeft - 106, sim.rinkTop + 44, 84, sim.iceH - 88, "vertical", "metal", seedBase + 14, { facing: "right", hogBias: 0.3 });

    // Black hockey-player silhouette murals + blue shield banner on the right outer wall!
    for (const myS of [sim.rinkTop + 140, sim.rinkBottom - 140]) {
      const sx = sim.rinkRight + 132;
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(sx, myS - 44, 34, 88);
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx, myS - 44, 34, 88);
      ctx.fillStyle = "#090a0d";
      ctx.fillRect(sx + 13, myS - 28, 8, 8);
      ctx.fillRect(sx + 10, myS - 19, 14, 18);
      ctx.fillRect(sx + 8, myS - 1, 7, 16);
      ctx.fillRect(sx + 19, myS - 1, 7, 14);
      ctx.strokeStyle = "#090a0d";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx + 24, myS - 12);
      ctx.lineTo(sx + 6, myS + 26);
      ctx.lineTo(sx + 16, myS + 28);
      ctx.stroke();
    }
    const shX = sim.rinkRight + 136;
    const shY = sim.centerY - 26;
    ctx.fillStyle = "#1d4ed8";
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.lineTo(shX + 28, shY);
    ctx.lineTo(shX + 28, shY + 34);
    ctx.lineTo(shX + 14, shY + 50);
    ctx.lineTo(shX, shY + 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    drawScoreboard16(ctx, sim.centerX, sim.rinkBottom + 66, 134, 46, { pepsi: true, border: "#1d4ed8" });
    drawFlag16(ctx, sim.centerX - 134, sim.rinkBottom + 76, 44, 28, "ca");
    drawPennantStrip16(ctx, sim.centerX + 86, sim.rinkBottom + 74, 5, false, ["#1d4ed8", "#cc0000", "#facc15"], 16);

    drawTeamBenchesAndScorer(ctx, sim);

    // Signature WOOD-TONE BENCH WALL PATTERNED WITH RED DIAMONDS behind the right-side benches!
    const dwX = sim.rinkRight + 94;
    const dwY = sim.centerY - 300;
    const dwW = 30;
    const dwH = 600;
    ctx.fillStyle = "#9c683a";
    ctx.fillRect(dwX, dwY, dwW, dwH);
    ctx.strokeStyle = "#4a2c12";
    ctx.lineWidth = 2;
    ctx.strokeRect(dwX, dwY, dwW, dwH);
    for (let dy = dwY + 18; dy < dwY + dwH - 12; dy += 28) {
      ctx.fillStyle = "#cc0000";
      ctx.beginPath();
      ctx.moveTo(dwX + dwW * 0.5, dy - 9);
      ctx.lineTo(dwX + dwW - 5, dy);
      ctx.lineTo(dwX + dwW * 0.5, dy + 9);
      ctx.lineTo(dwX + 5, dy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#7f1d1d";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (r.id === "greenville") {
    // CAROLINA ICEZONE, GREENVILLE (Carolina Jr. Pirates — wood lobby walls w/ viewing windows & "SNACK BAR" sign, framed Canes player photos, US flag, HOME scoreboard!)
    drawPerimeterWallBands(ctx, x0, y0, w0, h0, {
      thickness: 44,
      wall: "#64748b",
      stripe: "#1d4ed8",
      stripeW: 5,
      redColumns: true,
      colStep: 230,
    });

    const lxG = sim.rinkLeft + 18;
    const lyG = sim.rinkTop - 118;
    const lwG = sim.iceW - 36;
    ctx.fillStyle = "#8a5a30";
    ctx.fillRect(lxG, lyG, lwG, 52);
    ctx.strokeStyle = "#4a2c12";
    ctx.lineWidth = 2;
    ctx.strokeRect(lxG, lyG, lwG, 52);
    drawViewingWindows16(ctx, lxG + 14, lyG + 16, lwG - 28, 30, {
      panes: 6,
      frame: "#5c3a1a",
      glass: "rgba(253, 224, 71, 0.30)",
    });
    ctx.fillStyle = "#0f172a";
    roundRectPath(ctx, sim.centerX - 66, lyG - 8, 132, 22, 4);
    ctx.fill();
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fef08a";
    ctx.font = "900 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SNACK BAR", sim.centerX, lyG + 7);

    for (let i = 0; i < 4; i++) {
      const bx = sim.rinkLeft + 34 + i * 114;
      const by = sim.rinkTop - 60;
      ctx.fillStyle = "#581c87";
      ctx.fillRect(bx, by, 72, 34);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, 72, 34);
      ctx.fillStyle = "#facc15";
      ctx.font = "900 8px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PIRATES", bx + 36, by + 15);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 7px sans-serif";
      ctx.fillText("ICEZONE", bx + 36, by + 27);
    }

    drawTwinBarnLeftWing(ctx, sim, x0, y0, h0, seedBase, "greenville");

    for (const fy of [sim.centerY - 220, sim.centerY - 120, sim.centerY + 120, sim.centerY + 220]) {
      const fx = sim.rinkRight + 114;
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(fx, fy - 22, 26, 36);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(fx, fy - 22, 26, 36);
      ctx.fillStyle = "#334155";
      ctx.fillRect(fx + 3, fy - 19, 20, 30);
      ctx.fillStyle = "#cc0000";
      ctx.fillRect(fx + 9, fy - 15, 8, 5);
      ctx.fillStyle = "#f1c27d";
      ctx.fillRect(fx + 10, fy - 10, 6, 4);
      ctx.fillStyle = "#cc0000";
      ctx.fillRect(fx + 6, fy - 6, 14, 12);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(fx + 6, fy + 2, 14, 2);
    }
    drawFlag16(ctx, sim.rinkRight + 106, sim.centerY - 14, 42, 28, "us");

    drawScoreboard16(ctx, sim.centerX, sim.rinkBottom + 66, 126, 44, {
      bg: "#0f172a",
      border: "#1d4ed8",
      header: "HOME  ICEZONE",
      headerColor: "#fef08a",
    });

    drawTeamBenchesAndScorer(ctx, sim);
  } else if (r.id === "charlotte") {
    // EXTREME ICE CENTER, CHARLOTTE (Queen City Royals — blue bleachers, Center Ice Tavern viewing windows w/ wood tables, pro shop corner; bottom-left mezzanine restaurant)
    drawPerimeterWallBands(ctx, x0, y0, w0, h0, {
      thickness: 40,
      wall: "#334155",
      stripe: "#1d4ed8",
      stripeW: 6,
      redColumns: false,
    });

    drawDetailedBleachers(
      ctx,
      sim.rinkLeft + 24,
      sim.rinkTop - 104,
      sim.iceW - 48,
      82,
      "horizontal",
      "blue",
      seedBase + 41,
      { facing: "down", hogBias: 0.28, density: 0.72, palette: ["#14161b", "#eab308", "#f8fafc", "#2563eb"] }
    );
    drawDetailedBleachers(
      ctx,
      sim.rinkLeft - 112,
      sim.rinkTop + 36,
      88,
      sim.iceH * 0.48,
      "vertical",
      "blue",
      seedBase + 45,
      { facing: "right", hogBias: 0.28, density: 0.65, palette: ["#14161b", "#eab308", "#f8fafc", "#2563eb"] }
    );

    drawPennantStrip16(ctx, sim.rinkRight + 114, sim.rinkTop + 64, 10, true, ["#1d4ed8", "#eab308", "#cc0000", "#f8fafc"], 18);
    drawCanesWallBanner16(ctx, sim.rinkRight + 114, sim.rinkBottom - 260, 24, 130, "CAROLINA", "CANES", { vertical: true });

    const tx = sim.rinkLeft + 10;
    const ty = sim.rinkBottom + 64;
    const tw = sim.iceW - 140;
    const th = 78;
    ctx.fillStyle = "#2b1b12";
    roundRectPath(ctx, tx, ty, tw, th, 6);
    ctx.fill();
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    drawViewingWindows16(ctx, tx + 10, ty + 6, tw - 20, 18, {
      panes: 5,
      frame: "#78350f",
      glass: "rgba(251, 191, 36, 0.34)",
    });
    for (let tbx = tx + 44; tbx < tx + tw - 36; tbx += 76) {
      ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
      ctx.beginPath();
      ctx.arc(tbx, ty + 46, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#92400e";
      ctx.fillRect(tbx - 14, ty + 38, 28, 14);
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tbx - 14, ty + 38, 28, 14);
    }
    ctx.fillStyle = "#fef3c7";
    ctx.font = "900 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CENTER ICE TAVERN  •  ROYALS", tx + tw * 0.5, ty + th - 8);

    const psx = sim.rinkRight - 118;
    const psy = sim.rinkBottom + 64;
    ctx.fillStyle = "#0f172a";
    roundRectPath(ctx, psx, psy, 118, 78, 5);
    ctx.fill();
    ctx.strokeStyle = "#0d9488";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#14b8a6";
    ctx.fillRect(psx + 8, psy + 10, 102, 16);
    ctx.fillStyle = "#0f172a";
    ctx.font = "900 8px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PRO SHOP", psx + 59, psy + 21);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 7px sans-serif";
    ctx.fillText("REINHARD'S", psx + 59, psy + 44);
    ctx.fillText("CORNER", psx + 59, psy + 56);
    ctx.fillStyle = "#64748b";
    ctx.fillRect(psx + 26, psy + 62, 66, 8);

    // HD-40b: THE PUDDLE mini-rink removed (John: the mezzanine restaurant replaces the pond)

    drawTeamBenchesAndScorer(ctx, sim);
  } else {
    drawDetailedBleachers(ctx, sim.rinkLeft - 108, sim.rinkTop + 40, 86, sim.iceH - 80, "vertical", "metal", seedBase + 10, { facing: "right" });
    drawTeamBenchesAndScorer(ctx, sim);
  }
}

// Lively 16-bit GBA goal-cheer animation (pixel confetti bursts!) over the bleachers!
function drawGoalCheerOverlay(ctx, sim) {
  const t = performance.now() * 0.014;
  const colors = ["#facc15", "#ef4444", "#38bdf8", "#f8fafc"];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < 12; i++) {
    const cy = sim.rinkTop + 90 + i * ((sim.iceH - 180) / 11);
    const bounce = Math.round(Math.abs(Math.sin(t + i * 0.85)) * 6);
    const cheerX = sim.rinkLeft - 46 - (i % 3) * 22;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(Math.round(cheerX - 3), Math.round(cy - 14 - bounce), 5, 5);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(Math.round(cheerX + 4), Math.round(cy - 10 - bounce * 0.7), 3, 3);
  }
  ctx.restore();
}

// =========================================================================
// HD-37 ZAMBONI RESURFACING: DIRTY OPAQUE FROST -> CRYSTAL-CLEAR SPARKLING ICE
// frost  = dirty snow / scuff layer painted over the rink paint (erased by the blade)
// clear  = opaque alpha mask of every area the conditioner has resurfaced
// sheen  = per-frame subtle white wet-ice sheen + twinkling sparkles, clipped to `clear`
// No blue tint is ever painted over cleared ice: the rink paint underneath shows at 100%.
// =========================================================================
const zamMaskCache = new WeakMap();
// HD-46 P3: strong refs so clearArenaCaches() can explicitly release Zamboni frost canvases (iOS Safari GC headroom)
const zamMaskLive = new Set();
const ZAM_SHEEN_SCALE = 0.5;

function makeZamCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function buildZamMasks(sim) {
  const w = sim.iceW;
  const h = sim.iceH;
  const frost = makeZamCanvas(w, h);
  const f = frost.getContext("2d");
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Chalky, cloudy frosted base that muffles the red/blue paint and center logo
  f.fillStyle = "rgba(228, 233, 238, 0.84)";
  f.fillRect(0, 0, w, h);

  // 2. Dull cloudy frost patches (soft gray-white blotches)
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const rad = 30 + rnd() * 80;
    const grad = f.createRadialGradient(x, y, 0, x, y, rad);
    const gray = rnd() < 0.45;
    grad.addColorStop(0, gray ? "rgba(186, 196, 208, 0.30)" : "rgba(255, 255, 255, 0.34)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    f.fillStyle = grad;
    f.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // 3. Snow drifts piled up along the boards
  const drift = 34;
  const edges = [
    [f.createLinearGradient(0, 0, 0, drift), 0, 0, w, drift],
    [f.createLinearGradient(0, h, 0, h - drift), 0, h - drift, w, drift],
    [f.createLinearGradient(0, 0, drift, 0), 0, 0, drift, h],
    [f.createLinearGradient(w, 0, w - drift, 0), w - drift, 0, drift, h],
  ];
  for (const [gr, x, y, ew, eh] of edges) {
    gr.addColorStop(0, "rgba(255, 255, 255, 0.55)");
    gr.addColorStop(1, "rgba(255, 255, 255, 0)");
    f.fillStyle = gr;
    f.fillRect(x, y, ew, eh);
  }
  for (let i = 0; i < 260; i++) {
    const side = Math.floor(rnd() * 4);
    const d = rnd() * drift;
    const x = side === 2 ? d : side === 3 ? w - d : rnd() * w;
    const y = side === 0 ? d : side === 1 ? h - d : rnd() * h;
    f.fillStyle = "rgba(255, 255, 255, " + (0.35 + rnd() * 0.4).toFixed(2) + ")";
    f.fillRect(x, y, 2 + rnd() * 4, 2 + rnd() * 3);
  }

  // 4. Chewed-up skate snow: dense white / silver shavings
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const t = rnd();
    f.fillStyle = t < 0.55 ? "rgba(255, 255, 255, 0.62)" : t < 0.82 ? "rgba(203, 211, 220, 0.45)" : "rgba(148, 160, 175, 0.30)";
    f.fillRect(x, y, 1.5 + rnd() * 3, 1.5 + rnd() * 2);
  }

  // 5. Skate gouges & snow spray arcs
  f.lineCap = "round";
  for (let i = 0; i < 420; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const a = rnd() * Math.PI * 2;
    const len = 14 + rnd() * 46;
    const t = rnd();
    f.strokeStyle = t < 0.55 ? "rgba(255, 255, 255, 0.55)" : t < 0.8 ? "rgba(190, 199, 210, 0.42)" : "rgba(120, 132, 148, 0.22)";
    f.lineWidth = 1 + rnd() * 2.2;
    f.beginPath();
    f.moveTo(x, y);
    f.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + 6, y + Math.sin(a) * len * 0.5 - 4, x + Math.cos(a) * len, y + Math.sin(a) * len);
    f.stroke();
  }
  // Deep stop-and-turn scrapes (short bright curls)
  for (let i = 0; i < 120; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const a = rnd() * Math.PI * 2;
    f.strokeStyle = "rgba(255, 255, 255, 0.7)";
    f.lineWidth = 2 + rnd() * 1.5;
    f.beginPath();
    f.arc(x, y, 5 + rnd() * 9, a, a + 1.2 + rnd() * 1.4);
    f.stroke();
  }

  const clear = makeZamCanvas(w, h);
  // Half-resolution sheen/sparkle layer (soft sparkles + light wash scale up cleanly, ~4x cheaper on mobile)
  const sheen = makeZamCanvas(w * ZAM_SHEEN_SCALE, h * ZAM_SHEEN_SCALE);

  // Fixed sparkle sites on the ice (twinkle phase/size vary per site)
  const sparkles = [];
  for (let i = 0; i < 520; i++) {
    sparkles.push({ x: rnd() * w, y: rnd() * h, ph: rnd() * Math.PI * 2, sp: 2.2 + rnd() * 3.2, sz: 2 + Math.floor(rnd() * 3) });
  }
  return { frost, clear, sheen, sparkles, grid: sim.zamGrid, lastSeq: 0, finished: false };
}

function zamStrokePath(c, sim, st) {
  c.beginPath();
  c.moveTo(st.x0 - sim.rinkLeft, st.y0 - sim.rinkTop);
  c.lineTo(st.x1 - sim.rinkLeft, st.y1 - sim.rinkTop);
  c.stroke();
}

function drawZamboniFrostMask(ctx, sim) {
  let m = zamMaskCache.get(sim);
  if (!m || m.grid !== sim.zamGrid) {
    m = buildZamMasks(sim);
    zamMaskCache.set(sim, m);
    zamMaskLive.add(m);
  }
  const strokes = sim.zamStrokes || [];
  const f = m.frost.getContext("2d");
  const cl = m.clear.getContext("2d");

  if (sim.zamFinishedClear && !m.finished) {
    // Level complete: the whole sheet is freshly resurfaced and gleams
    f.clearRect(0, 0, m.frost.width, m.frost.height);
    cl.globalCompositeOperation = "source-over";
    cl.fillStyle = "#ffffff";
    cl.fillRect(0, 0, m.clear.width, m.clear.height);
    m.finished = true;
  }

  if (!m.finished && strokes.length) {
    // If old strokes were trimmed from the queue, replay is unnecessary; just continue from last seq.
    f.save();
    f.lineCap = "round";
    f.lineJoin = "round";
    cl.save();
    cl.lineCap = "round";
    cl.lineJoin = "round";
    cl.setTransform(1, 0, 0, 1, 0, 0);
    cl.globalCompositeOperation = "source-over";
    cl.strokeStyle = "#ffffff";
    for (const st of strokes) {
      if (st.seq <= m.lastSeq) continue;
      // Record the resurfaced swath (opaque mask; repainting never accumulates tint)
      cl.lineWidth = st.w;
      zamStrokePath(cl, sim, st);
      cl.stroke();

      // Erase frost: soft feathered edge first, then the clean full-width blade sweep
      f.globalCompositeOperation = "destination-out";
      f.strokeStyle = "rgba(0, 0, 0, 0.45)";
      f.lineWidth = st.w + 7;
      zamStrokePath(f, sim, st);
      f.stroke();
      f.strokeStyle = "rgba(0, 0, 0, 1)";
      f.lineWidth = st.w;
      zamStrokePath(f, sim, st);
      f.stroke();
      m.lastSeq = st.seq;
    }
    f.restore();
    cl.restore();
  }

  // Subtle sparkling wet-ice finish, only where the frost has been cleared.
  // Static sheen (wash + reflection bands) is cached; the animated layer is refreshed at ~30 Hz.
  const W = m.sheen.width;
  const H = m.sheen.height;
  if (!m.sheenBase) {
    m.sheenBase = makeZamCanvas(W, H); // same half-res size as the sheen layer
    const sb = m.sheenBase.getContext("2d");
    sb.fillStyle = "rgba(255, 255, 255, 0.10)";
    sb.fillRect(0, 0, W, H);
    sb.fillStyle = "rgba(255, 255, 255, 0.08)";
    for (let k = -H; k < W + H; k += 150) {
      sb.beginPath();
      sb.moveTo(k, 0);
      sb.lineTo(k + 26, 0);
      sb.lineTo(k + 26 - H * 0.35, H);
      sb.lineTo(k - H * 0.35, H);
      sb.closePath();
      sb.fill();
    }
  }
  const sh = m.sheen.getContext("2d");
  const nowMs = (typeof performance !== "undefined" ? performance.now() : Date.now());
  const dirtySheen = m.sheenAt == null || nowMs - m.sheenAt >= 33;
  if (dirtySheen) {
  m.sheenSeq = m.lastSeq;
  m.sheenFinished = m.finished;
  m.sheenAt = nowMs;
  sh.setTransform(1, 0, 0, 1, 0, 0);
  sh.globalCompositeOperation = "source-over";
  sh.clearRect(0, 0, W, H);
  sh.drawImage(m.sheenBase, 0, 0);
  sh.setTransform(ZAM_SHEEN_SCALE, 0, 0, ZAM_SHEEN_SCALE, 0, 0);
  const t = sim.elapsed || 0;
  for (const s of m.sparkles) {
    const tw = Math.sin(t * s.sp + s.ph);
    if (tw < 0.55) continue;
    const a = (tw - 0.55) / 0.45;
    const r = s.sz + 1 + (a > 0.6 ? 1 : 0);
    // soft silver halo so each twinkle reads on the white ice without tinting the paint
    sh.fillStyle = "rgba(148, 163, 184, " + (0.22 * a).toFixed(2) + ")";
    sh.fillRect(s.x - r - 1, s.y - r - 1, r * 2 + 3, r * 2 + 3);
    sh.fillStyle = "rgba(255, 255, 255, " + (0.75 + 0.25 * a).toFixed(2) + ")";
    sh.fillRect(s.x - r, s.y - 0.5, r * 2 + 1, 1.5);
    sh.fillRect(s.x - 0.5, s.y - r, 1.5, r * 2 + 1);
    if (a > 0.75) {
      sh.fillStyle = "rgba(186, 230, 253, 0.55)";
      sh.fillRect(s.x - 0.5, s.y - 0.5, 1.5, 1.5);
    }
  }
  sh.setTransform(1, 0, 0, 1, 0, 0);
  sh.globalCompositeOperation = "destination-in";
  sh.imageSmoothingEnabled = true;
  sh.drawImage(m.clear, 0, 0, W, H);
  sh.globalCompositeOperation = "source-over";
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(m.sheen, sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH);
  ctx.drawImage(m.frost, sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH);

  // Faint crisp wet towel edge right behind the rear conditioner (freshly flooded sheet)
  const z = sim.zamboni;
  if (z && !sim.zamFinishedClear && z.enteredIce) {
    const back = z.length * 0.5 + 15;
    const bx = z.x - Math.cos(z.angle) * back;
    const by = z.y - Math.sin(z.angle) * back;
    const bw = (sim.zamCondW || z.width + 10) * 0.5 - 3;
    const nx = -Math.sin(z.angle);
    const ny = Math.cos(z.angle);
    const ox = -Math.cos(z.angle) * 3;
    const oy = -Math.sin(z.angle) * 3;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(bx + ox + nx * bw, by + oy + ny * bw);
    ctx.lineTo(bx + ox - nx * bw, by + oy - ny * bw);
    ctx.stroke();
  }
  ctx.imageSmoothingEnabled = false;
  ctx.restore();
}

// =========================================================================
// ICE SHEET, YELLOW KICKPLATE, DASHER BOARDS, GLASS STANCHIONS & NETTING
// =========================================================================

// =========================================================================
// HD-24 — Direction B ("6 AM Ice Time"): Cached Per-Rink Lighting & Ice Wear
// =========================================================================
const rinkLightCache = new Map();
let iceWearState = { key: null, canvas: null, ctx: null, scale: 0.5, count: 0 };

function getRinkLightMap(sim) {
  const r = sim.rink || {};
  const id = r.id || "sportsplex";
  const heatersOn = (id === "invisalign" || r.isRedRink)
    ? !(sim.laneHeater && sim.laneHeater.heatersOn === false)
    : true;
  const key = `${id}:${sim.iceW}x${sim.iceH}:${heatersOn ? 1 : 0}`;
  const cached = rinkLightCache.get(key);
  if (cached) return cached;

  const scale = 0.5;
  const w = Math.max(64, Math.ceil(sim.iceW * scale));
  const h = Math.max(64, Math.ceil(sim.iceH * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");

  const warmBarns = id === "garner" || id === "cary" || id === "greenville";
  const coolTruss = id === "greensboro" || id === "wakeforest";
  const isLane = id === "invisalign" || r.isRedRink;
  const isSportsplex = id === "sportsplex";

  // Subtle ambient vignette around boards (keeps center ice bright & puck readable)
  const edgeTint = warmBarns
    ? "rgba(110, 74, 40, 0.14)"
    : isLane
      ? "rgba(15, 23, 42, 0.14)"
      : coolTruss
        ? "rgba(15, 30, 56, 0.13)"
        : "rgba(15, 23, 42, 0.10)";
  const vig = g.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.66);
  vig.addColorStop(0, "rgba(255, 255, 255, 0)");
  vig.addColorStop(1, edgeTint);
  g.fillStyle = vig;
  g.fillRect(0, 0, w, h);

  // Overhead arena light fixture pools (3 cols x 5 rows)
  const poolColor = warmBarns
    ? "rgba(255, 217, 160, 0.24)"
    : isLane
      ? "rgba(234, 244, 255, 0.28)"
      : coolTruss
        ? "rgba(219, 234, 254, 0.25)"
        : isSportsplex
          ? "rgba(244, 250, 255, 0.26)"
          : "rgba(240, 249, 255, 0.26)";
  const cols = isSportsplex || id === "raleigh" || id === "charlotte" ? 3 : 2;
  const rows = 5;
  for (let row = 0; row < rows; row++) {
    const py = h * ((row + 0.5) / rows);
    for (let col = 0; col < cols; col++) {
      const px = w * ((col + 0.5) / cols);
      const rad = Math.min(w, h) * (cols === 3 ? 0.28 : 0.36);
      const lg = g.createRadialGradient(px, py, 2, px, py, rad);
      lg.addColorStop(0, poolColor);
      lg.addColorStop(0.55, poolColor.replace(/0\.\d+\)$/, "0.08)"));
      lg.addColorStop(1, "rgba(255, 255, 255, 0)");
      g.fillStyle = lg;
      g.beginPath();
      g.arc(px, py, rad, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Venue-specific architectural light accents
  if (isSportsplex) {
    // Subtle cool gym-overlook glass gallery reflection along the left boards
    const glassGrad = g.createLinearGradient(0, 0, w * 0.22, 0);
    glassGrad.addColorStop(0, "rgba(224, 242, 254, 0.28)");
    glassGrad.addColorStop(0.6, "rgba(186, 230, 253, 0.08)");
    glassGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = glassGrad;
    g.fillRect(0, h * 0.08, w * 0.22, h * 0.84);
  } else if (isLane) {
    // Warm radiant ceiling-heater glow washing across red-bleacher side when heaters are ON
    const heatAlpha = heatersOn ? 0.24 : 0.05;
    const heatGrad = g.createLinearGradient(0, 0, w * 0.30, 0);
    heatGrad.addColorStop(0, `rgba(255, 217, 160, ${heatAlpha})`);
    heatGrad.addColorStop(0.55, `rgba(251, 146, 60, ${(heatAlpha * 0.38).toFixed(3)})`);
    heatGrad.addColorStop(1, "rgba(255, 217, 160, 0)");
    g.fillStyle = heatGrad;
    g.fillRect(0, h * 0.10, w * 0.30, h * 0.80);
  } else if (warmBarns) {
    // Honey wood-barn wall warmth on both long board edges
    const leftWarm = g.createLinearGradient(0, 0, w * 0.16, 0);
    leftWarm.addColorStop(0, "rgba(255, 217, 160, 0.18)");
    leftWarm.addColorStop(1, "rgba(255, 217, 160, 0)");
    g.fillStyle = leftWarm;
    g.fillRect(0, 0, w * 0.16, h);
    const rightWarm = g.createLinearGradient(w, 0, w * 0.84, 0);
    rightWarm.addColorStop(0, "rgba(255, 217, 160, 0.18)");
    rightWarm.addColorStop(1, "rgba(255, 217, 160, 0)");
    g.fillStyle = rightWarm;
    g.fillRect(w * 0.84, 0, w * 0.16, h);
  }

  // Subtle plexiglass top-edge overhead glint (north & south board reflection, never over center ice)
  const northGlint = g.createLinearGradient(0, 0, 0, h * 0.05);
  northGlint.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  northGlint.addColorStop(1, "rgba(255, 255, 255, 0)");
  g.fillStyle = northGlint;
  g.fillRect(w * 0.14, 0, w * 0.72, h * 0.05);

  rinkLightCache.set(key, c);
  return c;
}

function drawPersistentIceWear(ctx, sim) {
  if (sim.mode === "skills_zamboni") return;
  const r = sim.rink || {};
  const ver = sim.iceWearVersion || 1;
  const key = `${r.id || "sportsplex"}:${ver}:${sim.iceW}x${sim.iceH}`;
  if (iceWearState.key !== key) {
    const scale = 0.5;
    const w = Math.max(64, Math.ceil(sim.iceW * scale));
    const h = Math.max(64, Math.ceil(sim.iceH * scale));
    if (!iceWearState.canvas) {
      iceWearState.canvas = document.createElement("canvas");
      iceWearState.ctx = iceWearState.canvas.getContext("2d");
    }
    if (iceWearState.canvas.width !== w || iceWearState.canvas.height !== h) {
      iceWearState.canvas.width = w;
      iceWearState.canvas.height = h;
    } else {
      iceWearState.ctx.clearRect(0, 0, w, h);
    }
    iceWearState.key = key;
    iceWearState.scale = scale;
    iceWearState.count = 0;
    sim._iceWearCount = 0;
  }

  const scuffs = sim.iceScuffs;
  if (scuffs && scuffs.length > 0 && iceWearState.ctx) {
    const g = iceWearState.ctx;
    const sc = iceWearState.scale;
    g.save();
    g.lineCap = "round";
    for (let i = 0; i < scuffs.length; i++) {
      const m = scuffs[i];
      const lx = (m.x - sim.rinkLeft) * sc;
      const ly = (m.y - sim.rinkTop) * sc;
      const spd = Math.hypot(m.vx, m.vy) || 1;
      const dx = (m.vx / spd) * (4.5 + (m.strength || 0.5) * 4.5);
      const dy = (m.vy / spd) * (4.5 + (m.strength || 0.5) * 4.5);
      const px = -dy * 0.25;
      const py = dx * 0.25;
      g.strokeStyle = "rgba(255, 255, 255, 0.42)";
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(lx - dx * 0.5, ly - dy * 0.5);
      g.quadraticCurveTo(lx + px, ly + py, lx + dx * 0.5, ly + dy * 0.5);
      g.stroke();
      g.strokeStyle = "rgba(186, 230, 253, 0.30)";
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(lx - dx * 0.4 + 1.2, ly - dy * 0.4 + 1.2);
      g.lineTo(lx + dx * 0.4 + 1.2, ly + dy * 0.4 + 1.2);
      g.stroke();
      iceWearState.count++;
    }
    g.restore();
    scuffs.length = 0;
    sim._iceWearCount = iceWearState.count;
  }

  if (iceWearState.canvas && iceWearState.count > 0) {
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.drawImage(iceWearState.canvas, sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH);
    ctx.restore();
  }
}

// =========================================================================
// HD-29 — Direction C "Coach's Board": cached static dry-erase whiteboard rink (HD-30: pass arrows, skate trails and deke zigzags removed from live ice)
// (bright dry-erase ice, hand-marker lines, brushed-aluminum + comic-inked frame).
// Baked once per venue/size/logo state into an offscreen canvas -> one drawImage per frame.
// =========================================================================
const coachBoardCache = new Map();
const COACH_PAD = 24;
const CB = {
  ice: "#F4F7F5",
  blue: "#1F5FBF",
  red: "#D7263D",
  ink: "#1B1A17",
  alu: "#B8BEC6",
  aluHi: "#DDE1E5",
  aluLo: "#969DA6",
  dasher: "#FBFBF9",
  yellow: "#FFD400",
  green: "#2E8B57",
  tape: "#F2F2EE",
};

// Slightly wobbly hand-marker stroke: short segments with tiny perpendicular jitter
function markerLine(ctx, x0, y0, x1, y1, color, width, seed = 1) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(2, Math.round(len / 26));
  const nx = -(y1 - y0) / (len || 1);
  const ny = (x1 - x0) / (len || 1);
  const rng = mulberry32(seed);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const j = (rng() - 0.5) * 0.9;
    ctx.lineTo(x0 + (x1 - x0) * t + nx * j, y0 + (y1 - y0) * t + ny * j);
  }
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function markerCircle(ctx, cx, cy, r, color, width, seed = 3, a0 = 0, a1 = Math.PI * 2) {
  const rng = mulberry32(seed);
  const span = a1 - a0;
  const n = Math.max(8, Math.round((Math.abs(span) * r) / 9));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = a0 + span * (i / n);
    const rr = r + (i === 0 || i === n ? 0 : (rng() - 0.5) * 0.8);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function paintStaticCoachBoard(ctx, sim) {
  const r = sim.rink;
  const cr = r.cornerRadius;

  // 1. Whiteboard frame: dark comic-inked outer rim -> brushed aluminum -> inked dasher outline
  roundRectPath(ctx, sim.rinkLeft - 15, sim.rinkTop - 15, sim.iceW + 30, sim.iceH + 30, cr + 13);
  ctx.fillStyle = CB.ink;
  ctx.fill();

  roundRectPath(ctx, sim.rinkLeft - 12.5, sim.rinkTop - 12.5, sim.iceW + 25, sim.iceH + 25, cr + 10.5);
  ctx.fillStyle = CB.alu;
  ctx.fill();
  ctx.save();
  roundRectPath(ctx, sim.rinkLeft - 12.5, sim.rinkTop - 12.5, sim.iceW + 25, sim.iceH + 25, cr + 10.5);
  ctx.clip();
  ctx.fillStyle = CB.aluHi;
  ctx.fillRect(sim.rinkLeft - 13, sim.rinkTop - 13, sim.iceW + 26, 3);
  ctx.fillRect(sim.rinkLeft - 13, sim.rinkTop - 13, 3, sim.iceH + 26);
  ctx.fillStyle = CB.aluLo;
  ctx.fillRect(sim.rinkLeft - 13, sim.rinkBottom + 10, sim.iceW + 26, 3);
  ctx.fillRect(sim.rinkRight + 10, sim.rinkTop - 13, 3, sim.iceH + 26);
  ctx.strokeStyle = "rgba(27, 26, 23, 0.10)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let py = sim.rinkTop + cr; py < sim.rinkBottom - cr; py += 9) {
    ctx.moveTo(sim.rinkLeft - 12, py); ctx.lineTo(sim.rinkLeft - 7, py);
    ctx.moveTo(sim.rinkRight + 7, py); ctx.lineTo(sim.rinkRight + 12, py);
  }
  ctx.stroke();
  ctx.restore();

  // HD-34: Per-rink signature board top cap color (red at Lane, blue at Greensboro/IceZone/Extreme/Sportsplex)
  const capColor =
    r.id === "invisalign" ? "#cc0000" :
    (r.id === "greensboro" || r.id === "greenville" || r.id === "charlotte") ? "#1d4ed8" :
    r.id === "sportsplex" ? "#1b5eb8" :
    r.id === "raleigh" ? "#1e3a8a" :
    null;
  if (capColor) {
    roundRectPath(ctx, sim.rinkLeft - 10, sim.rinkTop - 10, sim.iceW + 20, sim.iceH + 20, cr + 8);
    ctx.fillStyle = capColor;
    ctx.fill();
  }

  // Polar Ice Raleigh: blue glass-post padding ticks spaced around the board rim
  if (r.id === "raleigh") {
    ctx.fillStyle = "#2563eb";
    for (let py = sim.rinkTop + cr; py < sim.rinkBottom - cr; py += 68) {
      ctx.fillRect(sim.rinkLeft - 12.5, py - 3, 5, 6);
      ctx.fillRect(sim.rinkRight + 7.5, py - 3, 5, 6);
    }
    for (let px = sim.rinkLeft + cr; px < sim.rinkRight - cr; px += 68) {
      ctx.fillRect(px - 3, sim.rinkTop - 12.5, 6, 5);
      ctx.fillRect(px - 3, sim.rinkBottom + 7.5, 6, 5);
    }
  }

  // Clean white dasher boards with inked outline
  roundRectPath(ctx, sim.rinkLeft - 7, sim.rinkTop - 7, sim.iceW + 14, sim.iceH + 14, cr + 5);
  ctx.fillStyle = CB.ink;
  ctx.fill();
  roundRectPath(ctx, sim.rinkLeft - 5.5, sim.rinkTop - 5.5, sim.iceW + 11, sim.iceH + 11, cr + 4);
  ctx.fillStyle = CB.dasher;
  ctx.fill();

  // 2. Bright dry-erase white ice, clipped to the rink
  ctx.save();
  roundRectPath(ctx, sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH, cr);
  ctx.fillStyle = CB.ice;
  ctx.fill();
  ctx.clip();

  // Very faint dry-erase wipe streaks (static, barely visible, keeps puck contrast max)
  ctx.save();
  const wr = mulberry32(hashString(r.id || "sportsplex") + 5);
  ctx.strokeStyle = "rgba(184, 190, 198, 0.10)";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const y = sim.rinkTop + wr() * sim.iceH;
    const x = sim.rinkLeft + wr() * sim.iceW * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sim.iceW * 0.18, y - 6, x + sim.iceW * 0.36, y + 2);
    ctx.stroke();
  }
  ctx.restore();

  // Wake Forest Ice House: faded VERTICAL curling lanes & bullseye houses beneath the hockey ice!
  if (r.hasCurlingLanes) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    const laneXs = [
      sim.rinkLeft + sim.iceW * 0.20,
      sim.rinkLeft + sim.iceW * 0.40,
      sim.rinkLeft + sim.iceW * 0.60,
      sim.rinkLeft + sim.iceW * 0.80,
    ];
    for (const lx of laneXs) {
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx, sim.rinkTop);
      ctx.lineTo(lx, sim.rinkBottom);
      ctx.stroke();

      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      for (const hogY of [sim.rinkTop + 300, sim.rinkBottom - 300]) {
        ctx.beginPath();
        ctx.moveTo(lx - 44, hogY);
        ctx.lineTo(lx + 44, hogY);
        ctx.stroke();
      }

      for (const hy of [sim.rinkTop + 175, sim.rinkBottom - 175]) {
        ctx.fillStyle = "#2563eb";
        ctx.beginPath();
        ctx.arc(lx, hy, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(lx, hy, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#dc2626";
        ctx.beginPath();
        ctx.arc(lx, hy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(lx, hy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Horizontal Goal Lines (marker red)
  markerLine(ctx, sim.rinkLeft, sim.topGoalY, sim.rinkRight, sim.topGoalY, CB.red, 3, 11);
  markerLine(ctx, sim.rinkLeft, sim.botGoalY, sim.rinkRight, sim.botGoalY, CB.red, 3, 12);

  // Horizontal Blue Lines (marker blue)
  markerLine(ctx, sim.rinkLeft, sim.blueTopY, sim.rinkRight, sim.blueTopY, CB.blue, 8, 13);
  markerLine(ctx, sim.rinkLeft, sim.blueBotY, sim.rinkRight, sim.blueBotY, CB.blue, 8, 14);

  // Horizontal Center Red Line (marker red, dashed like Artsy's mockup)
  ctx.save();
  ctx.setLineDash([16, 9]);
  markerLine(ctx, sim.rinkLeft, sim.centerY, sim.rinkRight, sim.centerY, CB.red, 6, 15);
  ctx.restore();

  // Center ice circle (marker blue) + venue club emblem
  ctx.fillStyle = "rgba(31, 95, 191, 0.05)";
  ctx.beginPath();
  ctx.arc(sim.centerX, sim.centerY, 68, 0, Math.PI * 2);
  ctx.fill();
  markerCircle(ctx, sim.centerX, sim.centerY, 68, CB.blue, 3.2, 21);

  const centerTeamId = sim.rink.isHogsHome ? "hogs" : sim.rink.opponent.id;
  const centerLogoKey = LOGO_FILE_ALIAS[centerTeamId] || centerTeamId;
  const centerLogoImg = centerLogoCache.get(centerLogoKey);
  if (centerLogoImg && centerLogoImg.complete && centerLogoImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(sim.centerX, sim.centerY, 63, 0, Math.PI * 2);
    ctx.clip();
    const maxDim = 108;
    const aspect = centerLogoImg.naturalWidth / centerLogoImg.naturalHeight;
    const dw = aspect >= 1 ? maxDim : maxDim * aspect;
    const dh = aspect >= 1 ? maxDim / aspect : maxDim;
    ctx.globalAlpha = 0.42;
    ctx.drawImage(centerLogoImg, sim.centerX - dw * 0.5, sim.centerY - dh * 0.5, dw, dh);
    ctx.restore();
  } else {
    ctx.fillStyle = "rgba(27, 26, 23, 0.38)";
    ctx.font = "900 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(sim.rink.isHogsHome ? "HOGS" : sim.rink.opponent.shortName, sim.centerX, sim.centerY + 6);
  }

  if (r.isOlympic) {
    ctx.fillStyle = "rgba(91, 63, 217, 0.36)";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("OLYMPIC 200×100 SHEET", sim.centerX, sim.rinkTop + 26);
  } else if (r.isCompactSheet) {
    ctx.fillStyle = "rgba(91, 63, 217, 0.40)";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("COMPACT 170×75 SHEET", sim.centerX, sim.rinkTop + 26);
  }

  // 4 Zone Faceoff Circles (marker red) + dots
  const dotOffX = Math.round(sim.iceW * 0.26);
  const dots = [
    [sim.centerX - dotOffX, sim.topGoalY + 125],
    [sim.centerX + dotOffX, sim.topGoalY + 125],
    [sim.centerX - dotOffX, sim.botGoalY - 125],
    [sim.centerX + dotOffX, sim.botGoalY - 125],
  ];
  dots.forEach(([dx, dy], i) => {
    markerCircle(ctx, dx, dy, 54, CB.red, 2.6, 31 + i);
    ctx.fillStyle = CB.red;
    ctx.beginPath();
    ctx.arc(dx, dy, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Goal Creases: light marker-blue wash + marker-blue outline
  ctx.fillStyle = "rgba(31, 95, 191, 0.16)";
  ctx.beginPath();
  ctx.arc(sim.centerX, sim.topGoalY, 44, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  markerCircle(ctx, sim.centerX, sim.topGoalY, 44, CB.blue, 2.4, 41, 0, Math.PI);

  ctx.beginPath();
  ctx.arc(sim.centerX, sim.botGoalY, 44, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  markerCircle(ctx, sim.centerX, sim.botGoalY, 44, CB.blue, 2.4, 42, Math.PI, Math.PI * 2);

  ctx.restore();

  // 3. Crisp comic-inked edge where ice meets the dashers
  roundRectPath(ctx, sim.rinkLeft + 0.5, sim.rinkTop + 0.5, sim.iceW - 1, sim.iceH - 1, Math.max(10, cr - 0.5));
  ctx.strokeStyle = CB.ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 4. Dasher board panel seams (comic-inked)
  ctx.save();
  ctx.strokeStyle = "rgba(27, 26, 23, 0.55)";
  ctx.lineWidth = 1.3;
  for (let py = sim.rinkTop + cr + 16; py < sim.rinkBottom - cr - 12; py += 68) {
    ctx.beginPath();
    ctx.moveTo(sim.rinkLeft - 5.5, py);
    ctx.lineTo(sim.rinkLeft - 1, py);
    ctx.moveTo(sim.rinkRight + 1, py);
    ctx.lineTo(sim.rinkRight + 5.5, py);
    ctx.stroke();
  }
  for (let px = sim.rinkLeft + cr + 16; px < sim.rinkRight - cr - 12; px += 68) {
    ctx.beginPath();
    ctx.moveTo(px, sim.rinkTop - 5.5);
    ctx.lineTo(px, sim.rinkTop - 1);
    ctx.moveTo(px, sim.rinkBottom + 1);
    ctx.lineTo(px, sim.rinkBottom + 5.5);
    ctx.stroke();
  }

  // HD-34: Subtle crisp dasher ad plaques on the outer board rail (never on the ice surface!)
  const drawSideDasherAd = (x, y, h, bg, fg, label, rot) => {
    ctx.save();
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, 7, h);
    ctx.strokeStyle = CB.ink;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, 7, h);
    ctx.translate(x + 3.5, y + h * 0.5);
    ctx.rotate(rot);
    ctx.fillStyle = fg;
    ctx.font = "900 5.5px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 0);
    ctx.restore();
  };
  if (r.id === "raleigh") {
    drawSideDasherAd(sim.rinkLeft - 11.5, sim.centerY - 190, 88, "#cc0000", "#ffffff", "HURRICANES", -Math.PI / 2);
    drawSideDasherAd(sim.rinkLeft - 11.5, sim.centerY + 102, 88, "#111827", "#f87171", "CANES FDN", -Math.PI / 2);
  } else if (r.id === "garner") {
    drawSideDasherAd(sim.rinkLeft - 11.5, sim.centerY - 190, 108, "#4c1d95", "#fef08a", "CHECK YOUR CORNS", -Math.PI / 2);
    drawSideDasherAd(sim.rinkLeft - 11.5, sim.centerY + 102, 84, "#cc0000", "#ffffff", "HURRICANES", -Math.PI / 2);
  } else if (r.id === "charlotte") {
    drawSideDasherAd(sim.rinkLeft - 11.5, sim.centerY - 190, 96, "#0d9488", "#ffffff", "ATRIUM HEALTH", -Math.PI / 2);
    drawSideDasherAd(sim.rinkLeft - 11.5, sim.centerY + 102, 98, "#1e293b", "#facc15", "QUEEN CITY ROYALS", -Math.PI / 2);
  }

  // Closed Zamboni double doors: TOP (north) center boards at Sportsplex, south center elsewhere.
  if (sim.mode !== "skills_zamboni") {
    const north = !!(sim.rink && sim.rink.id === "sportsplex");
    const dx = sim.centerX - 34;
    const dy = north ? sim.rinkTop - 10 : sim.rinkBottom - 2;
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(dx, dy, 68, 12);
    ctx.strokeStyle = CB.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(dx, dy, 68, 12);
    ctx.beginPath();
    ctx.moveTo(sim.centerX, dy);
    ctx.lineTo(sim.centerX, dy + 12);
    ctx.stroke();
    ctx.fillStyle = "#64748b";
    ctx.fillRect(dx + 2, dy + 3, 5, 6);
    ctx.fillRect(dx + 61, dy + 3, 5, 6);
    ctx.fillStyle = CB.yellow;
    ctx.fillRect(dx + 1, north ? dy + 9.5 : dy, 66, 2.5);
    if (north) {
      ctx.save();
      ctx.fillStyle = CB.ink;
      roundRectPath(ctx, sim.centerX - 44, dy - 17, 88, 14, 3);
      ctx.fill();
      ctx.fillStyle = CB.yellow;
      ctx.font = "900 8.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ZAMBONI DOORS", sim.centerX, dy - 10);
      ctx.restore();
    }
  }
  ctx.restore();
}

function getCoachBoardLayer(sim) {
  const r = sim.rink;
  const centerTeamId = r.isHogsHome ? "hogs" : r.opponent.id;
  const logoImg = centerLogoCache.get(LOGO_FILE_ALIAS[centerTeamId] || centerTeamId);
  const logoReady = !!(logoImg && logoImg.complete && logoImg.naturalWidth > 0);
  const key = [r.id, sim.iceW, sim.iceH, sim.mode === "skills_zamboni" ? 1 : 0, logoReady ? 1 : 0,
    sim.rinkLeft, sim.rinkTop].join("|");
  const hit = coachBoardCache.get(key);
  if (hit) return hit;
  const w = Math.ceil(sim.iceW + COACH_PAD * 2);
  const h = Math.ceil(sim.iceH + COACH_PAD * 2);
  const c = document.createElement("canvas");
  const S = 2; // bake at 2x so frame & marker lines stay crisp on high-DPR phones
  c.width = w * S;
  c.height = h * S;
  const g = c.getContext("2d");
  g.scale(S, S);
  g.translate(COACH_PAD - sim.rinkLeft, COACH_PAD - sim.rinkTop);
  paintStaticCoachBoard(g, sim);
  if (coachBoardCache.size >= 2) {
    const fk = coachBoardCache.keys().next().value;
    const ov = coachBoardCache.get(fk);
    const oc = ov && (ov.canvas || ov);
    if (oc && typeof oc.width === "number") { oc.width = 0; oc.height = 0; }
    coachBoardCache.delete(fk);
  }
  const entry = { canvas: c, x: sim.rinkLeft - COACH_PAD, y: sim.rinkTop - COACH_PAD, w, h };
  coachBoardCache.set(key, entry);
  return entry;
}

function drawIceSheet(ctx, sim) {
  const r = sim.rink;
  const cr = r.cornerRadius;
  const layer = getCoachBoardLayer(sim);
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(layer.canvas, layer.x, layer.y, layer.w, layer.h);
  ctx.imageSmoothingEnabled = prevSmooth;

  const isLane = r.id === "invisalign" || r.isRedRink;
  const zam = sim.mode === "skills_zamboni" && sim.zamGrid;
  const pulse = sim.goalLightPulse > 0;
  if (zam || pulse || isLane) {
    ctx.save();
    roundRectPath(ctx, sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH, cr);
    ctx.clip();
    if (zam) drawZamboniFrostMask(ctx, sim);
    if (isLane) {
      // Lane Arena Red: keep the warm ceiling-heater glow indicator on the red-bleacher side
      const heatersOn = !(sim.laneHeater && sim.laneHeater.heatersOn === false);
      const heatAlpha = heatersOn ? 0.16 : 0.03;
      const heatGrad = ctx.createLinearGradient(sim.rinkLeft, 0, sim.rinkLeft + sim.iceW * 0.26, 0);
      heatGrad.addColorStop(0, "rgba(255, 217, 160, " + heatAlpha + ")");
      heatGrad.addColorStop(1, "rgba(255, 217, 160, 0)");
      ctx.fillStyle = heatGrad;
      ctx.fillRect(sim.rinkLeft, sim.rinkTop, sim.iceW * 0.26, sim.iceH);
    }
    if (pulse) {
      ctx.fillStyle = "rgba(255, 250, 240, " + (Math.min(1, sim.goalLightPulse / 0.22) * 0.14).toFixed(3) + ")";
      ctx.fillRect(sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH);
    }
    ctx.restore();
  }
}


// =========================================================================
// HD-29 — Direction C "Coach's Board" on-ice dry-erase marker FX (HD-30: pass arrows, skate trails and deke zigzags removed from live ice)
// yellow puck halo, eraser-crumb puffs. All pooled / capped, no blur.
// =========================================================================
const coachFx = {
  sim: null,
  lastClock: -1,
  crumbs: [],            // pooled eraser-crumb particles
  crumbIdx: 0,
  prevSparkLen: 0,
  prevShockLen: -1,
  prevPoke: new Map(),
  prevSpeed: new Map(),
};
const CRUMB_POOL = 48;
for (let i = 0; i < CRUMB_POOL; i++) coachFx.crumbs.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, s: 2, c: "#B8BEC6" });

function spawnCrumbPuff(x, y, count = 6, spread = 1) {
  for (let i = 0; i < count; i++) {
    const c = coachFx.crumbs[coachFx.crumbIdx];
    coachFx.crumbIdx = (coachFx.crumbIdx + 1) % CRUMB_POOL;
    const a = Math.random() * Math.PI * 2;
    const spd = (18 + Math.random() * 46) * spread;
    c.x = x + (Math.random() - 0.5) * 6;
    c.y = y + (Math.random() - 0.5) * 4;
    c.vx = Math.cos(a) * spd;
    c.vy = Math.sin(a) * spd * 0.7 - 8;
    c.max = 0.34 + Math.random() * 0.22;
    c.life = c.max;
    c.s = Math.random() < 0.5 ? 2 : 3;
    c.c = i % 3 === 0 ? "#9AA3AD" : i % 3 === 1 ? "#C9CFD6" : "#AEB6BF";
  }
}

function updateCoachFx(sim) {
  const clock = sim.fx ? sim.fx.clock : (sim.elapsed || 0);
  if (coachFx.sim !== sim) {
    coachFx.sim = sim;
    coachFx.prevPoke.clear();
    coachFx.prevSpeed.clear();
    coachFx.prevSparkLen = 0;
    coachFx.prevShockLen = 0;
    for (const c of coachFx.crumbs) c.life = 0;
    coachFx.lastClock = clock;
  }
  let dt = clock - coachFx.lastClock;
  coachFx.lastClock = clock;
  if (!(dt > 0)) dt = 0;
  if (dt > 0.1) dt = 0.1;

  for (const s of sim.skaters || []) {
    if (s.role === "goalie" || s.slot === "G") continue;
    const spd = Math.hypot(s.vx || 0, s.vy || 0);
    // Hard stop: big speed drop -> eraser-crumb puff at the skates
    const prev = coachFx.prevSpeed.get(s.id) || 0;
    if (prev > 170 && spd < prev * 0.45 && dt > 0) spawnCrumbPuff(s.x, s.y + (s.radius || 14) * 0.6, 5, 0.8);
    coachFx.prevSpeed.set(s.id, spd);
    // Poke check spark -> crumb puff
    const pk = s.pokeSparkTimer || 0;
    const ppk = coachFx.prevPoke.get(s.id) || 0;
    if (pk > ppk + 0.001) spawnCrumbPuff(s.pokeSparkX ?? s.x, s.pokeSparkY ?? s.y, 6, 1);
    coachFx.prevPoke.set(s.id, pk);
  }

  // Checks: new shockwaves -> crumb puff at impact
  const sw = sim.fx && sim.fx.shockwaves;
  if (sw) {
    for (const w of sw) {
      if (w && w.t0 > coachFx.prevShockLen && Number.isFinite(w.x)) spawnCrumbPuff(w.x, w.y, w.kind === "post" ? 4 : 8, 1.2);
    }
    if (sw.length) coachFx.prevShockLen = Math.max(coachFx.prevShockLen, ...sw.map((w) => w.t0));
  }

  // Crumbs physics
  for (const c of coachFx.crumbs) {
    if (c.life <= 0) continue;
    c.life -= dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= 0.92;
    c.vy *= 0.92;
  }
}

function drawCrumbPuffs(ctx) {
  ctx.save();
  for (const c of coachFx.crumbs) {
    if (c.life <= 0) continue;
    const k = c.life / c.max;
    ctx.globalAlpha = Math.min(1, k * 1.3) * 0.9;
    ctx.fillStyle = c.c;
    ctx.fillRect(Math.round(c.x), Math.round(c.y), c.s, c.s);
  }
  ctx.restore();
}

function drawPuckHalo(ctx, puck) {
  const px = puck.x, py = puck.y;
  const r = Math.max(4.5, puck.r || 6);
  ctx.save();
  // Highlighter-yellow halo ring (crisp, no blur) + soft flat yellow wash
  ctx.fillStyle = "rgba(255, 212, 0, 0.30)";
  ctx.beginPath();
  ctx.ellipse(px, py, r + 7.5, (r + 7.5) * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = CB.yellow;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(px, py, r + 5.2, (r + 5.2) * 0.82, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawChampionshipBanners(ctx, sim) {
  const banners = sim.banners || [];
  if (banners.length === 0) return;

  // Split banners into a LEFT group and a RIGHT group flanking center, leaving a clear gap
  // under the top-center HUD pill (P1 1:30 · #47) so every banner stays fully readable.
  const gap = banners.length > 12 ? 6 : 10;
  const centerGapHalf = 168; // HD-46: keep the center north wall (Sportsplex sign + Zamboni doors) clear of banners
  const sideAvail = sim.iceW * 0.5 - centerGapHalf - 14;
  const leftCount = Math.ceil(banners.length / 2);
  const rightCount = banners.length - leftCount;
  const maxSide = Math.max(1, leftCount);
  const rowsPerSide = maxSide <= 4 ? 1 : 2;
  const perRow = Math.ceil(maxSide / rowsPerSide);
  const bw = Math.max(34, Math.min(60, Math.floor((sideAvail - gap * (perRow - 1)) / perRow)));
  const bh = banners.length > 12 ? 32 : 34; // HD-46: compact pennants fit the north wall band above the boards
  const pointH = 6;

  const sideRows = (list) => {
    const out = [];
    for (let i = 0; i < list.length; i += perRow) out.push(list.slice(i, i + perRow));
    return out;
  };
  const groups = [
    { side: "left", rows: sideRows(banners.slice(0, leftCount)) },
    { side: "right", rows: sideRows(banners.slice(leftCount)) },
  ];

  // HD-46 P1: the stick-tape scoreboard HUD now spans the full width of the top of the screen.
  // When the camera is pushed fully north the viewport top sits at rinkTop - 148, so the old
  // rinkTop - 136 row landed underneath the HUD. Hang the pennants on the north concourse wall
  // just above the boards instead, below the HUD clearance on 360x640 / 390x844 / 1280x800.
  const baseTopY = sim.rinkTop - 44;
  ctx.save();
  for (const g of groups) {
  g.rows.forEach((row, rIdx) => {
    const rowW = row.length * bw + (row.length - 1) * gap;
    const startX = g.side === "left"
      ? sim.centerX - centerGapHalf - rowW
      : sim.centerX + centerGapHalf;
    const ry = baseTopY + rIdx * (bh + pointH + 8);

    // Steel rafters cable / mounting beam
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(startX - 10, ry - 3);
    ctx.lineTo(startX + rowW + 10, ry - 3);
    ctx.stroke();

    row.forEach((b, cIdx) => {
      const bx = startX + cIdx * (bw + gap);
      const seasonNum = b.season ?? b.seasonNumber ?? (rIdx * perRow + cIdx + 1);

      // Hanging grommets
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(bx + 5, ry - 4, 3, 5);
      ctx.fillRect(bx + bw - 8, ry - 4, 3, 5);

      // Pointed Hogs championship pennant (navy body + red top header + white/gold border)
      ctx.beginPath();
      ctx.moveTo(bx, ry);
      ctx.lineTo(bx + bw, ry);
      ctx.lineTo(bx + bw, ry + bh);
      ctx.lineTo(bx + bw * 0.5, ry + bh + pointH);
      ctx.lineTo(bx, ry + bh);
      ctx.closePath();
      ctx.fillStyle = "#0f172a";
      ctx.fill();

      // Crimson top band
      ctx.fillStyle = "#d42027";
      ctx.fillRect(bx + 1.5, ry + 1.5, bw - 3, 14);

      // Crisp white outer pennant trim
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Inner red/gold accent stripe
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + 3, ry + 16);
      ctx.lineTo(bx + bw - 3, ry + 16);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const sFont = bw < 48 ? 8.5 : 10;
      const nFont = bw < 48 ? 8 : 9.5;
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 ${sFont}px sans-serif`;
      ctx.fillText(`S${seasonNum}`, bx + bw * 0.5, ry + 8.5);

      ctx.fillStyle = "#facc15";
      ctx.font = `900 ${nFont}px sans-serif`;
      ctx.fillText("NCHL", bx + bw * 0.5, ry + 21);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = `bold ${bw < 48 ? 6.5 : 7.5}px sans-serif`;
      ctx.fillText("CHAMPS", bx + bw * 0.5, ry + 29.5);
    });
  });
  }
  ctx.restore();
}


// Orange County Sportsplex: upper glass Gym Overlook deck running vertically behind the right-side stands
function drawSportsplexGymOverlook(ctx, sim, gx, gy, gw, gh, side = "right") {
  const outerLeft = side === "left";
  ctx.save();
  // Deck shadow on the concourse
  ctx.fillStyle = "rgba(15, 23, 42, 0.30)";
  roundRectPath(ctx, gx + 4, gy + 4, gw, gh, 6);
  ctx.fill();

  // Glass wall (blue-tinted, backlit from the gym)
  const gymGrad = ctx.createLinearGradient(gx, gy, gx + gw, gy);
  gymGrad.addColorStop(0, "#bae6fd");
  gymGrad.addColorStop(0.45, "#3b82f6");
  gymGrad.addColorStop(1, "#1e3a5f");
  ctx.fillStyle = gymGrad;
  roundRectPath(ctx, gx, gy, gw, gh, 6);
  ctx.fill();
  ctx.strokeStyle = "#1b5eb8";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Inner deck floor strip along the outer edge
  ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
  ctx.fillRect(outerLeft ? gx + 4 : gx + gw - 12, gy + 4, 8, gh - 8);

  // Gym equipment silhouettes seen through the glass: treadmills, weight racks, dumbbells, bikes
  ctx.save();
  roundRectPath(ctx, gx, gy, gw, gh, 6);
  ctx.clip();
  const midX = gx + 27;
  let k = 0;
  for (let ty = gy + 40; ty < gy + gh - 40; ty += 74, k++) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.46)";
    const kind = k % 4;
    if (kind === 0) {
      // Treadmill: deck + upright console + runner silhouette
      ctx.fillRect(midX - 11, ty, 22, 40);
      ctx.fillRect(midX - 13, ty - 6, 26, 5);
      ctx.beginPath(); ctx.arc(midX, ty + 10, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(midX - 3.5, ty + 14, 7, 16);
    } else if (kind === 1) {
      // Squat / weight rack with barbell plates
      ctx.fillRect(midX - 15, ty, 4, 40);
      ctx.fillRect(midX + 11, ty, 4, 40);
      ctx.fillRect(midX - 18, ty + 9, 36, 3);
      ctx.fillRect(midX - 18, ty + 5, 4, 11);
      ctx.fillRect(midX + 14, ty + 5, 4, 11);
    } else if (kind === 2) {
      // Dumbbell rack (rows of dumbbells)
      ctx.fillRect(midX - 14, ty, 28, 38);
      ctx.fillStyle = "rgba(186, 230, 253, 0.55)";
      for (let d = 0; d < 4; d++) ctx.fillRect(midX - 11, ty + 4 + d * 9, 22, 4);
    } else {
      // Stationary bike + rider
      ctx.beginPath(); ctx.arc(midX - 7, ty + 30, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(midX + 8, ty + 30, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(midX - 2, ty + 10, 4, 18);
      ctx.beginPath(); ctx.arc(midX + 1, ty + 6, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Glass reflections
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  for (let ry = gy + 20; ry < gy + gh - 60; ry += 180) {
    ctx.beginPath();
    ctx.moveTo(gx + 3, ry + 50);
    ctx.lineTo(gx + gw - 16, ry);
    ctx.lineTo(gx + gw - 16, ry + 22);
    ctx.lineTo(gx + 3, ry + 72);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Window mullions across the glass
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 3;
  for (let my = gy + 76; my < gy + gh - 20; my += 76) {
    ctx.beginPath();
    ctx.moveTo(gx + 2, my);
    ctx.lineTo(gx + gw - 2, my);
    ctx.stroke();
  }

  // Glass railing line on the stands side (overlook edge facing the ice)
  ctx.strokeStyle = "rgba(224, 242, 254, 0.9)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(outerLeft ? gx + gw - 4 : gx + 4, gy + 6);
  ctx.lineTo(outerLeft ? gx + gw - 4 : gx + 4, gy + gh - 6);
  ctx.stroke();

  // Clear vertical label
  ctx.save();
  ctx.translate(gx + gw * 0.5, gy + 250);
  ctx.rotate(-Math.PI * 0.5);
  ctx.font = "900 9px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = "ORANGE COUNTY SPORTSPLEX — GYM OVERLOOK";
  const lw = ctx.measureText(label).width + 18;
  ctx.fillStyle = "#0f172a";
  roundRectPath(ctx, -lw * 0.5, -8, lw, 16, 4);
  ctx.fill();
  ctx.strokeStyle = "#1b5eb8";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(label, 0, 0.5);
  ctx.restore();
  ctx.restore();
}

// Orange County Sportsplex north end: arena wall with exposed steel rafters / truss framing
function drawSportsplexNorthRafters(ctx, sim) {
  const x0 = sim.rinkLeft - ARENA_PAD;
  const x1 = sim.rinkRight + ARENA_PAD;
  const wallTop = sim.rinkTop - ARENA_PAD;
  const wallBot = sim.rinkTop - 14;
  ctx.save();

  // North arena wall (cool grey-blue paneling)
  const wallGrad = ctx.createLinearGradient(0, wallTop, 0, wallBot);
  wallGrad.addColorStop(0, "#1f2937");
  wallGrad.addColorStop(1, "#475569");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(x0, wallTop, x1 - x0, wallBot - wallTop);

  // Wall panel seams
  ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
  ctx.lineWidth = 1.5;
  for (let px = x0 + 48; px < x1; px += 48) {
    ctx.beginPath();
    ctx.moveTo(px, wallTop);
    ctx.lineTo(px, wallBot);
    ctx.stroke();
  }

  // Steel rafter trusses: top & bottom chords with diagonal webbing
  const chordTop = sim.rinkTop - 172;
  const chordBot = sim.rinkTop - 150;
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, chordTop); ctx.lineTo(x1, chordTop);
  ctx.moveTo(x0, chordBot); ctx.lineTo(x1, chordBot);
  ctx.stroke();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  let up = true;
  for (let tx = x0; tx < x1; tx += 26) {
    ctx.moveTo(tx, up ? chordBot : chordTop);
    ctx.lineTo(tx + 26, up ? chordTop : chordBot);
    up = !up;
  }
  ctx.stroke();

  // Lower rafter beam where the championship banners are mounted
  const beamY = sim.rinkTop - 144;
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x0, beamY);
  ctx.lineTo(x1, beamY);
  ctx.stroke();

  // Wall base / dasher shadow line
  ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
  ctx.fillRect(x0, wallBot - 6, x1 - x0, 6);

  // Small venue name plate on the north wall; HD-20 moved it left of the north Zamboni doors/tunnel
  const plateCX = sim.centerX - 160;
  ctx.fillStyle = "#0f172a";
  roundRectPath(ctx, plateCX - 92, sim.rinkTop - 62, 184, 20, 4);
  ctx.fill();
  ctx.strokeStyle = "#1b5eb8";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "900 10px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ORANGE COUNTY SPORTSPLEX", plateCX, sim.rinkTop - 52);
  ctx.restore();
}

// Classic NHL 2002 (GBA) Checkered Pixel-Mesh Hockey Nets + Red Goal Lamp!
function drawNet(ctx, cx, goalY, halfW, depth, side, goalLit = false) {
  const x0 = Math.round(cx - halfW);
  const w = Math.round(halfW * 2);
  const y0 = Math.round(side === "top" ? goalY - depth : goalY);
  const h = Math.round(depth);

  const cr = Math.min(16, Math.round(h * 0.56), Math.round(w * 0.24));
  const traceRoundedNet = () => {
    ctx.beginPath();
    if (side === "top") {
      ctx.moveTo(x0, goalY);
      ctx.lineTo(x0, y0 + cr);
      ctx.quadraticCurveTo(x0, y0, x0 + cr, y0);
      ctx.lineTo(x0 + w - cr, y0);
      ctx.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + cr);
      ctx.lineTo(x0 + w, goalY);
    } else {
      ctx.moveTo(x0, goalY);
      ctx.lineTo(x0, y0 + h - cr);
      ctx.quadraticCurveTo(x0, y0 + h, x0 + cr, y0 + h);
      ctx.lineTo(x0 + w - cr, y0 + h);
      ctx.quadraticCurveTo(x0 + w, y0 + h, x0 + w, y0 + h - cr);
      ctx.lineTo(x0 + w, goalY);
    }
  };

  // Clip shadow & netting inside the rounded hockey goal silhouette
  ctx.save();
  traceRoundedNet();
  ctx.closePath();
  ctx.clip();

  // Subtle ice shadow inside net
  ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
  ctx.fillRect(x0 + 1, y0 + 1, w - 2, h - 2);

  // Crisp checkered white/silver pixel netting (NHL 2002 GBA diamond-mesh look!)
  const cell = 5;
  for (let py = y0; py < y0 + h; py += cell) {
    for (let px = x0; px < x0 + w; px += cell) {
      const parity = ((Math.floor((px - x0) / cell) + Math.floor((py - y0) / cell)) & 1) === 0;
      ctx.fillStyle = parity ? "rgba(255, 255, 255, 0.82)" : "rgba(148, 163, 184, 0.42)";
      ctx.fillRect(px, py, Math.min(cell, x0 + w - px), Math.min(cell, y0 + h - py));
    }
  }
  ctx.restore();

  // Dark outer frame outline + chunky red iron pipes with smooth rounded back corners
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  traceRoundedNet();
  ctx.strokeStyle = "#0e1118";
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.strokeStyle = "#d42027";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Specular highlight along back pipe
  ctx.fillStyle = "#fca5a5";
  ctx.fillRect(x0 + cr, side === "top" ? y0 - 1 : y0 + h - 1, Math.max(4, w - cr * 2), 1.5);
  ctx.restore();

  // Chunky pixel goal posts on goal line
  ctx.fillStyle = "#0e1118";
  ctx.fillRect(x0 - 5, goalY - 5, 10, 10);
  ctx.fillRect(x0 + w - 5, goalY - 5, 10, 10);
  ctx.fillStyle = "#d42027";
  ctx.fillRect(x0 - 3, goalY - 3, 6, 6);
  ctx.fillRect(x0 + w - 3, goalY - 3, 6, 6);
  ctx.fillStyle = "#fca5a5";
  ctx.fillRect(x0 - 2, goalY - 2, 2, 2);
  ctx.fillRect(x0 + w - 2, goalY - 2, 2, 2);

  // Classic Red Goal Lamp mounted behind the net!
  const lampY = side === "top" ? y0 - 10 : y0 + h + 4;
  ctx.fillStyle = "#0e1118";
  ctx.fillRect(Math.round(cx - 5), lampY, 10, 6);
  if (goalLit && Math.floor(performance.now() * 0.016) % 2 === 0) {
    ctx.fillStyle = "rgba(239, 68, 68, 0.45)";
    ctx.fillRect(Math.round(cx - 12), lampY - 5, 24, 16);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(Math.round(cx - 4), lampY + 1, 8, 4);
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(Math.round(cx - 2), lampY + 2, 4, 2);
  } else {
    ctx.fillStyle = "#7f1d1d";
    ctx.fillRect(Math.round(cx - 3), lampY + 1, 6, 4);
  }
}

// =========================================================================
// SKATERS & GOALIES — 16-BIT GBA PIXEL-ART SPRITES + FULL CUSTOMIZATION
// =========================================================================
export function drawSkater(ctx, sim, s) {
  const isHogs = s.team === "hogs";
  const kit = isHogs ? sim.hogsKit : sim.oppKit;
  const r = s.radius;
  const isControlled = s.id === sim.controlledId;
  const build = s.build || 1.0;

  // Sprite identity follows the player's roster identity, not the lineup slot:
  // #75 Logan always wears his goalie gear + Hogs mask; skaters always keep their own look.
  const goalieSprite = s.useGoalieSprite ?? (s.role === "goalie");
  // HD-20: kids scaled up ~19% so they read bigger against the ice (88 skater / 92 goalie base).
  // Relative build tiers (1.00..0.98) and the 1.244x celebration scaling are unchanged.
  let drawSize = (goalieSprite ? 92 : 88) * build;
  const spriteScale = 88 / 74;
  const footY = Math.round(14 * build);

  if (Math.abs(s.dirX) > 0.12) {
    s._facing = s.dirX < 0 ? -1 : 1;
  }
  const facing = s._facing ?? (isHogs ? 1 : -1);

  ctx.save();
  ctx.translate(Math.round(s.x), Math.round(s.y));
  ctx.imageSmoothingEnabled = false;

  // Classic NHL 2002 (GBA) Blue 5-Point Pixel Star under user-controlled skater!
  if (isControlled && sim.mode !== "skills_zamboni") {
    const starCol = "#1d4ed8"; // HD-38c: no pre-shot hint for the hidden blue-line shot
    const sr = r * spriteScale;
    drawGbaStar(ctx, 0, footY - 1, sr + 11, (sr + 11) * 0.46, "#0b1220", "#0b1220");
    drawGbaStar(ctx, 0, footY - 1, sr + 9, (sr + 9) * 0.46, starCol, "#1e3a8a");
    // White center highlight like NHL 2002 GBA's star
    drawGbaStar(ctx, 0, footY - 1, sr + 3.5, (sr + 3.5) * 0.46, "#ffffff", "#bfdbfe");

  }

  // #47 Benjamin Brenner Blue-Line Hadouken aura (HD-38): glowing electric-blue body aura,
  // drawn UNDER the sprite while he charges / winds up a shot on the offensive blue line.
  const sr0 = r * spriteScale;
  const blueCharging = !!(s.traits && s.traits.blueLineHadouken && sim.isBlueShotCharging && sim.isBlueShotCharging(s));
  if (blueCharging) {
    drawBlueChargeAuraBack(ctx, sim, s, sr0, footY);
  }
  // HD-38c: hidden Easter egg - no idle glints while #47 merely stands/skates on the blue line.

  if (s.onFire) {
    // Animated fiery ring around the skater's skates (replaces old orange rectangle)
    const ft = sim.elapsed;
    const pulse = Math.sin(ft * 16) * 1.6;
    const rx = sr0 + 10 + pulse;
    const ry = 8.5 + pulse * 0.45;
    const cy = footY - 1;
    ctx.save();
    // Soft warm glow under the ring
    const glow = ctx.createRadialGradient(0, cy, rx * 0.2, 0, cy, rx * 1.35);
    glow.addColorStop(0, "rgba(251, 146, 60, 0.22)");
    glow.addColorStop(0.65, "rgba(239, 68, 68, 0.28)");
    glow.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, cy, rx * 1.35, ry * 1.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Outer deep red-orange ring
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Mid blaze-orange ring
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, cy, rx - 0.6, ry - 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Inner bright gold core ring
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, cy, rx - 1.6, ry - 1.0, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Dancing flame tongues around the ring perimeter
    for (let fi = 0; fi < 8; fi++) {
      const ang = (fi / 8) * Math.PI * 2 + ft * 3.2;
      const fx = Math.cos(ang) * (rx - 0.5);
      const fy = cy + Math.sin(ang) * (ry - 0.5);
      const fh = 5 + Math.abs(Math.sin(ft * 20 + fi * 1.7)) * 5.5;
      ctx.fillStyle = fi % 2 === 0 ? "#f97316" : "#ef4444";
      ctx.beginPath();
      ctx.moveTo(fx - 2.6, fy);
      ctx.quadraticCurveTo(fx - 1.2, fy - fh * 0.6, fx, fy - fh);
      ctx.quadraticCurveTo(fx + 1.2, fy - fh * 0.6, fx + 2.6, fy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(fx, fy - fh * 0.35, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (s.stunTimer > 0) {
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2;
    ctx.strokeRect(-(sr0 + 4), footY - 7, (sr0 + 4) * 2, 12);
  }

  // Subtle GBA blue-gray pixel oval shadow under skates
  ctx.fillStyle = "rgba(30, 58, 138, 0.24)";
  ctx.fillRect(Math.round(-sr0 * 0.85), footY - 3, Math.round(sr0 * 1.7), 7);
  ctx.fillRect(Math.round(-sr0 * 0.6), footY - 6, Math.round(sr0 * 1.2), 12);

  const pantsColor = isHogs
    ? (s.pants === "red" ? "#d42027" : "#14161b")
    : (s.pants === "red" ? "#d42027" : (s.pants || kit.pants));
  const helmetColor = isHogs ? (s.helmet || "#181a20") : (s.helmet || kit.helmet);
  const spriteOpts = {
    jersey: kit.jersey,
    shoulder: kit.shoulder,
    trim: kit.trim,
    pants: pantsColor,
    helmet: helmetColor,
    hair: s.hair || "brown",
    ponytail: s.ponytail || null,
    shield: s.shield || "cage",
    customMask: s.customMask || null,
    // HD-40c: NCHL mini chest crest (skaters only; goalie frames never get stamped)
    crest: isHogs ? "hogs" : ((sim.rink && sim.rink.opponent && sim.rink.opponent.id) || null),
    crestKit: kit.isLight ? "away" : "home",
    // HD-33: richer opponent kit striping (team socks, sock bands, chest / waist stripes)
    socks: isHogs ? null : (kit.socks || null),
    sockBand: isHogs ? null : (kit.sockBand || null),
    chestStripe: isHogs ? null : (kit.chestStripe || null),
    waistStripe: isHogs ? null : (kit.waistStripe || null),
    goalieHelmet: isHogs ? null : (kit.goalieHelmet || null),
  };

  let frameCanvas = null;
  let flipX = false;

  const incomingFast = !!(sim.puck && Math.abs(sim.puck.y - s.y) < 150 && Math.hypot(sim.puck.vx, sim.puck.vy) > 280);
  if (goalieSprite) {
    const frames = getGoalieFrames(spriteOpts);
    if (s.role === "goalie") {
      // Goalie in net: face the puck, save poses on saves / incoming shots.
      if (frames) {
        let gIdx = 0;
        if (s.goalieAnimTimer > 0) {
          if (s.goalieAnim === "butterfly") gIdx = 1;
          else if (s.goalieAnim === "glove") gIdx = 2;
          else if (s.goalieAnim === "padkick") gIdx = 3;
        } else if (incomingFast) {
          gIdx = 1;
        }
        frameCanvas = frames[gIdx] || frames[0];
      }
      flipX = sim.puck ? sim.puck.x < s.x : false;
    } else {
      // #75 Logan skating out in full goalie gear: face his skating direction.
      if (frames) {
        let gIdx = 0; // ready stance
        const speed = Math.hypot(s.vx || 0, s.vy || 0);
        const safePhase = Number.isFinite(s.stridePhase) ? s.stridePhase : 0;
        if (s.animAction === "celly" && s.animTimer > 0) {
          gIdx = 2; // glove raised in celebration
        } else if ((s.animAction === "slapshot" && s.animTimer > 0) || s.charge > 0.08) {
          gIdx = 3; // stick loaded / follow-through
        } else if ((s.animAction === "check" && s.animTimer > 0) || (s.animAction === "poke" && s.animTimer > 0)) {
          gIdx = 3;
        } else if ((s.animAction === "recoil" && s.animTimer > 0) || s.stunTimer > 0) {
          gIdx = 1;
        } else if (speed > 16) {
          gIdx = (Math.floor(safePhase * 1.45) & 1) ? 3 : 0; // stride: ready <-> skate push
        }
        frameCanvas = frames[gIdx] || frames[0];
      }
      // Goalie art faces LEFT by default; mirror when skating right.
      flipX = facing > 0;
    }
  } else if (s.role === "goalie") {
    // Unpadded skater playing goalie: their own skater sprite, facing the puck,
    // actively lunging / dropping / kicking at shots with the goalie save timing.
    const savePose = s.goalieAnimTimer > 0 ? s.goalieAnim : (incomingFast ? "butterfly" : null);
    let sheetName = "skating";
    let fIdx = 0;
    let crouchY = 0;
    let tilt = 0;
    let squash = 1;
    const puckSide = sim.puck && sim.puck.x < s.x ? -1 : 1;
    if (savePose === "butterfly") {
      sheetName = "actions"; fIdx = 0; crouchY = 7; squash = 0.84; // low lunge: drops down into a butterfly-style crouch
    } else if (savePose === "glove") {
      sheetName = "actions"; fIdx = 0; crouchY = 2; tilt = puckSide * 0.22; // reaches out
    } else if (savePose === "padkick") {
      sheetName = "actions"; fIdx = 1; crouchY = 3; tilt = puckSide * 0.30; // lunges / kicks out
    }
    const frames = getSkaterSheet(sheetName, spriteOpts);
    if (frames) frameCanvas = frames[fIdx] || frames[0];
    // Skater art faces LEFT by default; mirror to face the puck on the right.
    flipX = sim.puck ? sim.puck.x > s.x : false;
    s._unpaddedDraw = { crouchY, tilt, squash };
  } else {
    let sheetName = "skating";
    let fIdx = 0;

    if (s.animAction === "celly" && s.animTimer > 0) {
      sheetName = "actions";
      fIdx = 3;
      // Match skater's body/helmet height to their skating size (arms & stick extend above)
      drawSize *= 1.244;
    } else if (s.animAction === "slapshot" && s.animTimer > 0) {
      sheetName = "slapshot";
      const progress = 1 - s.animTimer / (s.animDuration || 0.42);
      fIdx = progress < 0.42 ? 2 : 3;
    } else if (s.charge > 0.08) {
      sheetName = "slapshot";
      fIdx = s.charge > 0.35 ? 1 : 0;
    } else if (s.animAction === "check" && s.animTimer > 0) {
      sheetName = "actions";
      fIdx = 1;
    } else if (s.animAction === "poke" && s.animTimer > 0) {
      sheetName = "actions";
      fIdx = 0;
    } else if ((s.animAction === "recoil" && s.animTimer > 0) || s.stunTimer > 0) {
      sheetName = "actions";
      fIdx = 2;
    } else {
      sheetName = "skating";
      const speed = Math.hypot(s.vx || 0, s.vy || 0);
      const safePhase = Number.isFinite(s.stridePhase) ? s.stridePhase : 0;
      fIdx = speed > 16 ? (Math.floor(safePhase * 1.45) & 3) : 0;
    }

    const frames = getSkaterSheet(sheetName, spriteOpts);
    if (frames) frameCanvas = frames[fIdx] || frames[0];
    flipX = facing > 0;
  }

  if (frameCanvas) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (flipX) ctx.scale(-1, 1);
    const ud = (!goalieSprite && s.role === "goalie") ? s._unpaddedDraw : null;
    if (ud && (ud.crouchY || ud.tilt)) {
      ctx.translate(0, ud.crouchY * build);
      if (ud.tilt) ctx.rotate(flipX ? -ud.tilt : ud.tilt);
      if (ud.squash && ud.squash !== 1) ctx.scale(1, ud.squash);
    }
    if (s.stunTimer > 0 && Math.floor((sim.elapsed || 0) * 24) % 2 === 0) {
      ctx.globalAlpha = 0.72;
    }
    const dx = -drawSize * 0.5;
    const dy = footY - drawSize * (61 / 64);
    ctx.drawImage(frameCanvas, dx, dy, drawSize, drawSize);
    ctx.restore();
  } else {
    ctx.fillStyle = kit.jersey;
    ctx.fillRect(-10, -18, 20, 20);
  }

  // HD-38: crackling sparkles + stick/puck energy cluster drawn OVER the sprite while charging
  if (blueCharging) drawBlueChargeAuraFront(ctx, sim, s, sr0, footY);

  ctx.restore();

  // Crisp 16-bit GBA jersey number tag above player (high-contrast pixel outline)
  ctx.save();
  const numFontSize = Math.round(15 * Math.max(0.92, build));
  ctx.font = `bold ${numFontSize}px "Silkscreen", "Courier New", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const numX = Math.round(s.x);
  const numY = Math.round(s.y + footY - drawSize * 0.99) - 3;
  const numStr = String(s.number);
  // Clean dark 2px outline
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#070a12";
  ctx.strokeText(numStr, numX, numY);
  // HD-33: opponents show bold team-colored number tags (dark outline keeps them crisp on white ice)
  ctx.fillStyle = isHogs ? "#ffffff" : (kit.numberColor || "#fde047");
  ctx.fillText(numStr, numX, numY);
  ctx.restore();
}


// =========================================================================
// HD-38: #47 BENJAMIN BLUE-LINE SHOT — sparkly charge aura + blue fireball
// =========================================================================
function hd38Hash(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawPixelGlint(ctx, x, y, size, col) {
  const s = Math.max(1, Math.round(size));
  x = Math.round(x); y = Math.round(y);
  ctx.fillStyle = col;
  ctx.fillRect(x - s * 2, y, s * 4 + 1, 1 + (s > 2 ? 1 : 0));
  ctx.fillRect(x, y - s * 2, 1 + (s > 2 ? 1 : 0), s * 4 + 1);
  if (s >= 2) {
    ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, 1, 1);
  }
}

function blueChargeLevel(sim, s) {
  const w = s.blueWindup;
  if (w) return Math.max(0.3, Math.min(1, w.t / 0.36));
  return Math.max(0.3, Math.min(1, s.blueChargeGlow || s.charge || 0.3));
}

function drawBlueChargeAuraBack(ctx, sim, s, sr0, footY) {
  const t = sim.elapsed || 0;
  const lvl = blueChargeLevel(sim, s);
  const cy = footY - sr0 * 0.95;
  const pulse = Math.sin(t * 22) * 1.5;
  const R = sr0 + 14 + lvl * 9 + pulse;
  ctx.save();
  // deep cobalt outer halo so the aura reads on bright white ice
  const g = ctx.createRadialGradient(0, cy, sr0 * 0.45, 0, cy, R + 6);
  g.addColorStop(0, "rgba(56, 189, 248, " + (0.30 + 0.15 * lvl).toFixed(3) + ")");
  g.addColorStop(0.5, "rgba(37, 99, 235, " + (0.34 + 0.16 * lvl).toFixed(3) + ")");
  g.addColorStop(0.8, "rgba(29, 78, 216, " + (0.30 + 0.14 * lvl).toFixed(3) + ")");
  g.addColorStop(1, "rgba(29, 78, 216, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, cy, R + 6, (R + 6) * 1.06, 0, 0, Math.PI * 2);
  ctx.fill();
  // pulsing electric-blue pixel rings
  for (let ring = 0; ring < 2; ring++) {
    const rr = R - ring * 6;
    ctx.strokeStyle = ring === 0 ? "rgba(29, 78, 216, 0.85)" : "rgba(56, 189, 248, 0.95)";
    ctx.lineWidth = ring === 0 ? 3 : 2;
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = (ring ? -1 : 1) * t * 40;
    ctx.beginPath();
    ctx.ellipse(0, cy, rr, rr * 1.05, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawBlueChargeAuraFront(ctx, sim, s, sr0, footY) {
  const t = sim.elapsed || 0;
  const lvl = blueChargeLevel(sim, s);
  const cy = footY - sr0 * 0.95;
  const puck = sim.puck;
  const px = puck ? puck.x - s.x : s.dirX * (sr0 + 7);
  const py = puck ? puck.y - s.y : s.dirY * (sr0 + 7);
  ctx.save();

  // orbiting 4-point sparkles around the body, spiralling inward as the charge builds
  const orbit = 12;
  for (let i = 0; i < orbit; i++) {
    const dir = i % 2 ? -1 : 1;
    const a = t * (3.0 + lvl * 2.5) * dir + (i / orbit) * Math.PI * 2;
    const tw = hd38Hash(i * 13 + Math.floor(t * 12));
    const rr = (sr0 + 18 - lvl * 5) * (0.86 + tw * 0.22);
    const x = Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * 1.0;
    const size = 2 + Math.round(tw * 1.5 + lvl * 0.8);
    // dark-blue backing pixel keeps each glint crisp on white ice
    ctx.fillStyle = "rgba(30, 58, 138, 0.75)";
    ctx.fillRect(Math.round(x) - size - 1, Math.round(y) - 1, size * 2 + 3, 3);
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - size - 1, 3, size * 2 + 3);
    drawPixelGlint(ctx, x, y, size, tw > 0.6 ? "#ffffff" : tw > 0.3 ? "#bae6fd" : "#0ea5e9");
  }

  // crackling energy arcs from body to stick/puck
  ctx.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    const seed = Math.floor(t * 20) + k * 5;
    if (hd38Hash(seed) < 0.25) continue;
    ctx.strokeStyle = k === 1 ? "#ffffff" : "#0284c7";
    ctx.beginPath();
    const sx = (hd38Hash(seed + 1) - 0.5) * sr0 * 1.2;
    const sy = cy + (hd38Hash(seed + 2) - 0.5) * sr0;
    ctx.moveTo(sx, sy);
    for (let j = 1; j <= 3; j++) {
      const f = j / 3;
      const jx = (hd38Hash(seed + j * 3) - 0.5) * 9 * (j < 3 ? 1 : 0);
      const jy = (hd38Hash(seed + j * 3 + 1) - 0.5) * 9 * (j < 3 ? 1 : 0);
      ctx.lineTo(sx + (px - sx) * f + jx, sy + (py - sy) * f + jy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawBlueChargePuckCluster(ctx, sim, s) {
  const t = sim.elapsed || 0;
  const lvl = blueChargeLevel(sim, s);
  const px = sim.puck.x, py = sim.puck.y;
  ctx.save();
  // cobalt halo behind the cluster (normal blend so it stays saturated on white ice)
  const cr = 17 + lvl * 10 + Math.sin(t * 26) * 1.5;
  const cg = ctx.createRadialGradient(px, py, 2, px, py, cr);
  cg.addColorStop(0, "rgba(224, 242, 254, 0.85)");
  cg.addColorStop(0.3, "rgba(56, 189, 248, " + (0.62 + 0.2 * lvl).toFixed(3) + ")");
  cg.addColorStop(0.65, "rgba(37, 99, 235, " + (0.42 + 0.2 * lvl).toFixed(3) + ")");
  cg.addColorStop(1, "rgba(29, 78, 216, 0)");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(px, py, cr, 0, Math.PI * 2);
  ctx.fill();

  // swirling pixel energy arms converging onto the blade & puck
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < 6; j++) {
      const f = j / 6;
      const a = t * 7.5 + (k / 4) * Math.PI * 2 + f * 1.8;
      const rr = (20 + lvl * 7) * (1 - f * 0.82) + 3;
      const sz = j > 3 ? 4 : 3;
      const x = Math.round(px + Math.cos(a) * rr - sz / 2), y = Math.round(py + Math.sin(a) * rr * 0.82 - sz / 2);
      ctx.fillStyle = "#1e3a8a";
      ctx.fillRect(x - 1, y - 1, sz + 2, sz + 2);
      ctx.fillStyle = k % 2 === 0 ? "#ffffff" : "#7dd3fc";
      ctx.fillRect(x, y, sz, sz);
    }
  }
  // sparks pulled in from around the stick toward the puck
  for (let i = 0; i < 8; i++) {
    const cyc = (t * 2.0 + i / 8) % 1;
    const a = i * 0.8 + Math.floor(t * 2.0 + i / 8) * 0.7;
    const rr = 36 * (1 - cyc) + 5;
    const x = Math.round(px + Math.cos(a) * rr), y = Math.round(py + Math.sin(a) * rr * 0.85);
    ctx.fillStyle = "#1e40af";
    ctx.fillRect(x - 1, y - 1, 5, 5);
    ctx.fillStyle = i % 2 ? "#f0f9ff" : "#38bdf8";
    ctx.fillRect(x, y, 3, 3);
  }
  for (let i = 0; i < 5; i++) {
    const tw = hd38Hash(i * 31 + Math.floor(t * 14));
    if (tw < 0.25) continue;
    const a = (i / 5) * Math.PI * 2 - t * 2;
    const rr = 10 + tw * 7;
    drawPixelGlint(ctx, px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.85, 2 + Math.round(tw * 1.5), tw > 0.6 ? "#ffffff" : "#e0f2fe");
  }
  // bright core flash on the puck itself
  const fl = 0.6 + 0.4 * Math.sin(t * 28);
  ctx.fillStyle = "rgba(255, 255, 255, " + (0.55 * fl + 0.25).toFixed(3) + ")";
  ctx.beginPath();
  ctx.arc(px, py, 3.5 + lvl * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function hd38FlameTongue(ctx, len, wid, col, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(wid * 0.2, -wid);
  ctx.quadraticCurveTo(-len * 0.45, -wid * 1.15, -len, 0);
  ctx.quadraticCurveTo(-len * 0.45, wid * 1.15, wid * 0.2, wid);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBlueFireTrailFlames(ctx, puck, path, prog) {
  const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
  const n = path.length;
  ctx.save();
  for (let i = 1; i < n; i += 2) {
    const q = path[i];
    const nx = path[Math.min(n - 1, i + 1)];
    const pr = path[i - 1];
    const ang = Math.atan2(nx.y - pr.y, nx.x - pr.x);
    const f = prog[i];
    const flick = hd38Hash(i * 3 + Math.floor(t * 24));
    const side = (i % 4 === 0 ? 1 : -1);
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(ang + side * (0.45 + flick * 0.45));
    const len = (12 + 20 * f) * (0.7 + flick * 0.5);
    hd38FlameTongue(ctx, len, 4 + 5 * f, i % 4 === 0 ? "#0ea5e9" : "#1d4ed8", 0.7 * (0.3 + 0.7 * f) * Math.min(1, q.a + 0.3));
    ctx.restore();
  }
  ctx.restore();
}

function drawBlueFireball(ctx, puck) {
  const px = puck.x, py = puck.y;
  const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
  const vx = puck.vx || 0, vy = puck.vy || 0;
  const ang = Math.hypot(vx, vy) > 1 ? Math.atan2(vy, vx) : -Math.PI / 2;
  const fr = Math.floor(t * 30);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);

  // outer cobalt glow (normal blend keeps it rich blue on white ice)
  const glow = ctx.createRadialGradient(-6, 0, 3, -8, 0, 38);
  glow.addColorStop(0, "rgba(186, 230, 253, 0.9)");
  glow.addColorStop(0.35, "rgba(56, 189, 248, 0.7)");
  glow.addColorStop(0.7, "rgba(37, 99, 235, 0.42)");
  glow.addColorStop(1, "rgba(29, 78, 216, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(-8, 0, 38, 0, Math.PI * 2);
  ctx.fill();

  // trailing flame tongues (behind = -x): deep cobalt outer, cyan mid, icy core
  const tongues = [
    { off: 0, col: "#1e3a8a", w: 17, l: 60 },
    { off: 0, col: "#1d4ed8", w: 14.5, l: 54 },
    { off: -0.40, col: "#1d4ed8", w: 8.5, l: 42 },
    { off: 0.40, col: "#1d4ed8", w: 8.5, l: 42 },
    { off: 0, col: "#0284c7", w: 11, l: 44 },
    { off: -0.20, col: "#0ea5e9", w: 6.5, l: 34 },
    { off: 0.20, col: "#0ea5e9", w: 6.5, l: 34 },
    { off: 0, col: "#38bdf8", w: 7.5, l: 32 },
    { off: 0, col: "#e0f2fe", w: 4, l: 22 },
  ];
  tongues.forEach((tg, i) => {
    const flick = hd38Hash(i * 11 + fr);
    ctx.save();
    ctx.rotate(tg.off + (flick - 0.5) * 0.26);
    hd38FlameTongue(ctx, tg.l * (0.8 + flick * 0.38), tg.w * (0.86 + flick * 0.24), tg.col, 0.95);
    ctx.restore();
  });

  // fireball head: layered circles, white-hot core
  const headFlick = hd38Hash(fr + 3);
  ctx.fillStyle = "#172554";
  ctx.beginPath(); ctx.arc(0, 0, 19.5 + headFlick * 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath(); ctx.arc(0, 0, 17.5 + headFlick, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2563eb";
  ctx.beginPath(); ctx.arc(1, 0, 14.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#0ea5e9";
  ctx.beginPath(); ctx.arc(2, 0, 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7dd3fc";
  ctx.beginPath(); ctx.arc(3, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(3.5, 0, 5, 0, Math.PI * 2); ctx.fill();
  // pixel flame licks licking backward around the head
  for (let i = 0; i < 8; i++) {
    const flick = hd38Hash(i * 17 + fr);
    if (flick < 0.25) continue;
    const a = Math.PI * 0.5 + (i / 7) * Math.PI;
    const rr = 16 + flick * 7;
    ctx.fillStyle = "#1e3a8a";
    const sz = flick > 0.6 ? 5 : 4;
    ctx.fillRect(Math.round(Math.cos(a) * rr - sz / 2) - 1, Math.round(Math.sin(a) * rr - sz / 2) - 1, sz + 2, sz + 2);
    ctx.fillStyle = flick > 0.7 ? "#e0f2fe" : "#38bdf8";
    ctx.fillRect(Math.round(Math.cos(a) * rr - sz / 2), Math.round(Math.sin(a) * rr - sz / 2), sz, sz);
  }
  // flying sparks streaming behind
  for (let i = 0; i < 7; i++) {
    const flick = hd38Hash(i * 23 + fr * 2);
    const bx = -26 - flick * 34 - i * 4;
    const by = (hd38Hash(i * 5 + fr) - 0.5) * 34;
    const sz = flick > 0.5 ? 4 : 3;
    ctx.fillStyle = "#1e3a8a";
    ctx.fillRect(Math.round(bx) - 1, Math.round(by) - 1, sz + 2, sz + 2);
    ctx.fillStyle = i % 2 ? "#ffffff" : "#7dd3fc";
    ctx.fillRect(Math.round(bx), Math.round(by), sz, sz);
  }
  ctx.restore();
}

function drawPuckTrail(ctx, puck) {
  if (puck.ownerId) return; // carried puck: no laser
  const trail = puck.trail || [];
  if (trail.length === 0) return;

  // Build the path tail -> puck, breaking on teleports (faceoffs / resets)
  const pts = [];
  for (const t of trail) {
    if (!Number.isFinite(t.x) || !Number.isFinite(t.y)) continue;
    pts.push({ x: t.x, y: t.y, a: Math.max(0, Math.min(1, t.ttl / 0.3)), h: !!t.hadouken });
  }
  pts.push({ x: puck.x, y: puck.y, a: 1, h: !!puck.hadouken });
  // keep only the latest contiguous segment
  let start = 0;
  for (let i = 1; i < pts.length; i++) {
    if (Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) > 140) start = i;
  }
  const path = pts.slice(start);
  if (path.length < 2) return;

  const spd = Math.hypot(puck.vx || 0, puck.vy || 0);
  const hadouken = !!puck.hadouken || path.some((q) => q.h);
  const hard = !hadouken && (spd > 640 || !!puck.isOneTimer);

  const style = hadouken
    ? { glow: [29, 78, 216], mid: [56, 189, 248], core: [255, 255, 255], w: 24 }
    : hard
      ? { glow: [37, 99, 235], mid: [56, 189, 248], core: [255, 255, 255], w: 16 }
      : { glow: [37, 99, 235], mid: [96, 165, 250], core: [224, 242, 254], w: 11 };

  const n = path.length;
  // cumulative progress 0..1 along the path
  const prog = path.map((_, i) => i / (n - 1));

  const ribbon = (widthMul, rgb, alphaMul) => {
    for (let i = 1; i < n; i++) {
      const p0 = path[i - 1];
      const p1 = path[i];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.01) continue;
      const nx = -dy / len;
      const ny = dx / len;
      const f0 = prog[i - 1];
      const f1 = prog[i];
      const w0 = style.w * widthMul * (0.12 + 0.88 * f0) * 0.5;
      const w1 = style.w * widthMul * (0.12 + 0.88 * f1) * 0.5;
      const alpha = alphaMul * (0.15 + 0.85 * f1) * Math.min(p0.a + 0.25, 1) ;
      ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.min(1, alpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(p0.x + nx * w0, p0.y + ny * w0);
      ctx.lineTo(p1.x + nx * w1, p1.y + ny * w1);
      ctx.lineTo(p1.x - nx * w1, p1.y - ny * w1);
      ctx.lineTo(p0.x - nx * w0, p0.y - ny * w0);
      ctx.closePath();
      ctx.fill();
    }
  };

  ctx.save();
  ribbon(1.0, style.glow, hadouken ? 0.52 : hard ? 0.55 : 0.44);
  ribbon(0.58, style.mid, hadouken ? 0.85 : hard ? 0.82 : 0.72);
  ribbon(hadouken ? 0.34 : hard ? 0.30 : 0.24, style.core, 0.96);

  if (hadouken) {
    drawBlueFireTrailFlames(ctx, puck, path, prog);
    // Crisp pixel spark flashes along the beam
    for (let i = 0; i < n; i += 2) {
      const q = path[i];
      const side = i % 4 === 0 ? 1 : -1;
      const off = 8 + (i % 3) * 3;
      ctx.fillStyle = i % 4 === 0 ? "#e0f2fe" : "#38bdf8";
      const sz = 3 + Math.round(3 * prog[i]);
      ctx.fillRect(Math.round(q.x + side * off - sz * 0.5), Math.round(q.y - side * off * 0.6 - sz * 0.5), sz, sz);
    }
  }
  ctx.restore();
}

function drawPuck(ctx, puck) {
  const px = puck.x;
  const py = puck.y;
  ctx.save();
  if (puck.hadouken && !puck.ownerId) {
    // HD-38: the puck becomes a blazing blue fireball (SF2 hadouken vibe)
    drawBlueFireball(ctx, puck);
    ctx.restore();
    return;
  }
  // Round vulcanized hockey puck (flat disk perspective + sidewall + sheen)
  const r = Math.max(4.5, puck.r);
  const ry = r * 0.78;
  // Soft ice shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.30)";
  ctx.beginPath();
  ctx.ellipse(px + 1, py + 2.4, r + 0.6, ry + 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rubber sidewall (gives 3D hockey puck thickness)
  ctx.fillStyle = "#090b10";
  ctx.beginPath();
  ctx.ellipse(px, py + 1.2, r, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Top face of the puck
  ctx.fillStyle = "#141821";
  ctx.beginPath();
  ctx.ellipse(px, py - 0.3, r, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Subtle crisp rim outline + Direction B cool-white keyline rim (#F0FAFF) for 6 AM ice readability
  ctx.strokeStyle = "rgba(240, 250, 255, 0.72)";
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
  ctx.beginPath();
  ctx.ellipse(px - r * 0.28, py - ry * 0.32, r * 0.36, ry * 0.22, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// =========================================================================
// CONES & ZAMBONI RENDERING (VERTICAL ORIENTATION)
// =========================================================================
function drawCones(ctx, sim) {
  if (sim.cones.length > 1) {
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = "rgba(249, 115, 22, 0.36)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let started = false;
    for (let i = Math.max(0, sim.conesNextIdx - 1); i < sim.cones.length; i++) {
      const c = sim.cones[i];
      if (!started) { ctx.moveTo(c.x, c.y); started = true; }
      else ctx.lineTo(c.x, c.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  sim.cones.forEach((c, idx) => {
    const isNext = idx === sim.conesNextIdx;
    if (isNext) {
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r + 8 + Math.sin(sim.elapsed * 9) * 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = c.cleared ? "rgba(22, 163, 74, 0.45)" : "#c2410c";
    roundRectPath(ctx, c.x - 13, c.y - 13, 26, 26, 5);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = c.cleared ? "#22c55e" : "#f97316";
    ctx.beginPath();
    ctx.arc(c.x, c.y - 1, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 10.5px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(c.id), c.x, c.y - 1);
  });
}

function drawZamboniTunnelAndMachine(ctx, sim) {
  const z = sim.zamboni;
  const doorCenterX = sim.centerX;
  // HD-20: Sportsplex Zamboni doors are at the TOP (north) end; other venues keep the south doors.
  const north = !!(sim.rink && sim.rink.id === "sportsplex");
  const doorY = north ? sim.rinkTop : sim.rinkBottom;
  const outDir = north ? -1 : 1; // direction from the boards out into the tunnel
  const doorW = 68;

  // Dark tunnel opening behind the doors
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(doorCenterX - doorW * 0.6, north ? doorY - 70 : doorY + 2, doorW * 1.2, 68);
  ctx.fillStyle = "#334155";
  ctx.fillRect(doorCenterX - doorW * 0.5, north ? doorY - 64 : doorY + 6, doorW, 58);
  // Tunnel side walls
  ctx.fillStyle = "#64748b";
  ctx.fillRect(doorCenterX - doorW * 0.6 - 4, north ? doorY - 70 : doorY + 2, 4, 68);
  ctx.fillRect(doorCenterX + doorW * 0.6, north ? doorY - 70 : doorY + 2, 4, 68);

  const swing = z.doorOpen * (Math.PI * 0.48);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(doorCenterX - doorW * 0.5, doorY);
  ctx.lineTo(
    doorCenterX - doorW * 0.5 + Math.cos(swing) * (doorW * 0.5),
    doorY + outDir * Math.sin(swing) * (doorW * 0.5)
  );
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(doorCenterX + doorW * 0.5, doorY);
  ctx.lineTo(
    doorCenterX + doorW * 0.5 - Math.cos(swing) * (doorW * 0.5),
    doorY + outDir * Math.sin(swing) * (doorW * 0.5)
  );
  ctx.stroke();

  // Upgraded Cel-Shaded Arcade Zamboni Model
  ctx.save();
  ctx.translate(z.x, z.y);
  ctx.rotate(z.angle);

  const hl = z.length * 0.5;
  const hw = z.width * 0.5;

  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  roundRectPath(ctx, -hl - 10, -hw + 4, z.length + 14, z.width, 8);
  ctx.fill();

  ctx.fillStyle = "#cbd5e1";
  // HD-21: rear conditioner blade drawn at the swept width so the machine matches its trail
  const bladeW = sim.zamCondW || z.width + 10;
  ctx.fillRect(-hl - 15, -bladeW / 2, 10, bladeW);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-hl - 15, -bladeW / 2, 10, bladeW);

  ctx.fillStyle = "#334155";
  roundRectPath(ctx, -hl - 8, -hw - 6, 12, z.width + 12, 3);
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(-hl + 6, -hw - 3, 14, 5);
  ctx.fillRect(-hl + 6, hw - 2, 14, 5);
  ctx.fillRect(hl - 18, -hw - 3, 14, 5);
  ctx.fillRect(hl - 18, hw - 2, 14, 5);

  ctx.fillStyle = "#f8fafc";
  roundRectPath(ctx, -hl, -hw, z.length, z.width, 7);
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = "#e2e8f0";
  roundRectPath(ctx, -2, -hw + 4, hl - 2, z.width - 8, 5);
  ctx.fill();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = "#d42027";
  ctx.fillRect(-hl + 3, -hw + 2, z.length - 6, 5);
  ctx.fillRect(-hl + 3, hw - 7, z.length - 6, 5);
  ctx.fillStyle = "#14161b";
  ctx.fillRect(-hl + 3, -hw + 7, z.length - 6, 2);
  ctx.fillRect(-hl + 3, hw - 9, z.length - 6, 2);

  ctx.fillStyle = "#1e293b";
  roundRectPath(ctx, -hl + 4, -hw + 8, 20, z.width - 16, 4);
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-hl + 18, 0, 5, 0, Math.PI * 2);
  ctx.stroke();

  const pulse = 0.55 + 0.45 * Math.sin(sim.elapsed * 14);
  ctx.fillStyle = `rgba(251, 191, 36, ${0.28 * pulse})`;
  ctx.beginPath();
  ctx.arc(-hl + 10, -hw + 11, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.arc(-hl + 10, -hw + 11, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = "#fef08a";
  ctx.fillRect(hl - 3, -hw + 6, 3, 6);
  ctx.fillRect(hl - 3, hw - 12, 3, 6);

  ctx.save();
  ctx.translate(12, 0);
  ctx.rotate(Math.PI * 0.5);
  ctx.fillStyle = "#14161b";
  ctx.font = "900 16px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`#${z.jerseyNumber}`, 0, 0);
  ctx.restore();

  ctx.restore();
}

// HD-18: big, crisp, readable speech bubbles. Drawn in SCREEN (device-pixel) space so the
// camera zoom on a phone never shrinks them. view = { bufZoom, camX, camY, bufW, bufH, dpr }.
function worldToScreen(view, x, y) {
  return {
    x: view.bufW * 0.5 + (Math.round(x) - Math.round(view.camX)) * view.bufZoom,
    y: view.bufH * 0.5 + (Math.round(y) - Math.round(view.camY)) * view.bufZoom,
  };
}

function bubbleRoundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// White/cream rounded-retro bubble centered on (cx, cy) with a pointer tail, clamped to the canvas.
// Sizes are CSS px, scaled by dpr.
function drawSpeechBubble(ctx, view, text, cx, cy, opts = {}) {
  const dpr = view.dpr || 1;
  const W = view.bufW;
  const H = view.bufH;
  const margin = 4 * dpr;
  // HD-30: compact bubbles — cap width so a long callout never spans the rink
  const maxBoxW = Math.min(W - margin * 2, W * 0.64);
  let fontPx = (opts.fontPx || 10) * dpr;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
  const setFont = () => { ctx.font = 'bold ' + Math.round(fontPx) + 'px "Silkscreen", "Courier New", monospace'; };
  setFont();
  const padX = 6 * dpr;
  let tw = ctx.measureText(text).width;
  while (tw + padX * 2 > maxBoxW && fontPx > 8 * dpr) {
    fontPx -= dpr;
    setFont();
    tw = ctx.measureText(text).width;
  }
  const lines = [text];
  const words = text.split(" ");
  if (tw + padX * 2 > maxBoxW && words.length > 1) {
    let best = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = ctx.measureText(words.slice(0, i).join(" ")).width;
      const b = ctx.measureText(words.slice(i).join(" ")).width;
      if (Math.abs(a - b) < bestDiff) { bestDiff = Math.abs(a - b); best = i; }
    }
    lines.length = 0;
    lines.push(words.slice(0, best).join(" "), words.slice(best).join(" "));
    tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
  }
  const lineH = fontPx * 1.25;
  const padY = 4 * dpr;
  const bw = Math.min(maxBoxW, Math.round(tw + padX * 2));
  const bh = Math.round(lineH * lines.length + padY * 2);
  const tailH = 5 * dpr;
  const tailW = 7 * dpr;
  let left = Math.round(cx - bw / 2);
  left = Math.max(margin, Math.min(W - margin - bw, left));
  const topSafe = (opts.topSafe || 0) * dpr;
  let top = Math.round(cy - tailH - bh);
  let tailDown = true;
  if (top < margin + topSafe) {
    top = Math.round(cy + tailH);
    tailDown = false;
  }
  top = Math.max(margin, Math.min(H - margin - bh, top));
  // HD-30 QA (P3b): on phones, keep speech bubbles above the bottom touch-control zone (DEKE reaches ~255 CSS px up, so reserve 275)
  // so low-ice bubbles never slide behind PASS / SHOOT / DEKE.
  if (W / dpr <= 500) {
    const ctrlTop = H - 275 * dpr;
    const extent = bh + (tailDown ? tailH : 0);
    if (top + extent > ctrlTop) top = Math.max(margin + topSafe, Math.round(ctrlTop - extent));
  }
  const r = Math.min(6 * dpr, bh / 2);

  ctx.fillStyle = "rgba(5, 7, 12, 0.55)";
  bubbleRoundRectPath(ctx, left + 2 * dpr, top + 3 * dpr, bw, bh, r);
  ctx.fill();

  bubbleRoundRectPath(ctx, left, top, bw, bh, r);
  ctx.fillStyle = "#fffdf5";
  ctx.fill();
  ctx.lineWidth = 1.5 * dpr;
  ctx.strokeStyle = "#0e1118";
  ctx.lineJoin = "round";
  ctx.stroke();

  const tailX = Math.max(left + r + tailW / 2, Math.min(left + bw - r - tailW / 2, cx));
  ctx.beginPath();
  if (tailDown) {
    ctx.moveTo(tailX - tailW / 2, top + bh - dpr);
    ctx.lineTo(tailX + tailW / 2, top + bh - dpr);
    ctx.lineTo(tailX, top + bh + tailH);
  } else {
    ctx.moveTo(tailX - tailW / 2, top + dpr);
    ctx.lineTo(tailX + tailW / 2, top + dpr);
    ctx.lineTo(tailX, top - tailH);
  }
  ctx.closePath();
  ctx.fillStyle = "#fffdf5";
  ctx.fill();
  ctx.strokeStyle = "#0e1118";
  ctx.lineWidth = 1.5 * dpr;
  ctx.stroke();
  ctx.fillStyle = "#fffdf5";
  if (tailDown) ctx.fillRect(tailX - tailW / 2 + 1.5 * dpr, top + bh - 2.5 * dpr, tailW - 3 * dpr, 3 * dpr);
  else ctx.fillRect(tailX - tailW / 2 + 1.5 * dpr, top - 0.5 * dpr, tailW - 3 * dpr, 3 * dpr);

  ctx.fillStyle = opts.color || "#0e1118";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => {
    const ly = top + padY + lineH * (i + 0.5);
    ctx.fillText(l, Math.round(left + bw / 2), Math.round(ly));
  });
  ctx.restore();
}

function drawBubbles(ctx, sim, view) {
  for (const b of sim.crowdBubbles) {
    const p = worldToScreen(view, b.x, b.y);
    drawSpeechBubble(ctx, view, b.text, p.x, p.y, { alpha: Math.min(1, b.ttl * 1.4), fontPx: 10, topSafe: 62 });
  }
  for (const y of sim.benchYells) {
    const p = worldToScreen(view, y.x, y.y);
    drawSpeechBubble(ctx, view, y.text, p.x, p.y, { alpha: Math.min(1, y.ttl * 1.3), fontPx: 10, color: "#7f1d1d", topSafe: 62 });
  }
}


// =========================================================================
// LANE ARENA (RED RINK @ WCC) — LANDMARKS + 30s CEILING-HEATER KID EASTER EGG
// Spectator red stands on the LEFT (west), benches on the RIGHT (east).
// Organ platform at the north (scoreboard) end of the stands; heater button
// on the wall directly beneath it.
// =========================================================================
const LANE_SPRITES = {
  kid_run1: [2, 2, 102, 101],
  kid_run2: [106, 2, 102, 100],
  kid_run3: [210, 2, 98, 98],
  kid_run4: [310, 2, 93, 102],
  kid_press: [405, 2, 84, 125],
  kid_cheer: [491, 2, 108, 154],
  heater_off: [2, 158, 316, 98],
  heater_on: [320, 158, 319, 100],
  button_off: [2, 260, 90, 78],
  button_on: [94, 260, 151, 94],
  crowd_cold: [247, 260, 309, 156],
  crowd_cheer: [558, 260, 480, 165],
};
let laneSpriteImg = null;
let laneSpriteReady = false;
function getLaneSprites() {
  if (!laneSpriteImg && typeof Image !== "undefined") {
    laneSpriteImg = new Image();
    laneSpriteImg.onload = () => { laneSpriteReady = true; };
    laneSpriteImg.src = "assets/lane-arena-heater-sprites.png";
  }
  return laneSpriteReady ? laneSpriteImg : null;
}
if (typeof window !== "undefined") getLaneSprites();

// Draw an atlas sprite with its BOTTOM-CENTER anchored at (cx, by). h = drawn height.
function drawLaneSprite(ctx, name, cx, by, h, opts = {}) {
  const img = getLaneSprites();
  const r = LANE_SPRITES[name];
  if (!img || !r) return false;
  const w = (r[2] / r[3]) * h;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(cx), Math.round(by));
  if (opts.flipX) ctx.scale(-1, 1);
  if (opts.rot) ctx.rotate(opts.rot);
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  ctx.drawImage(img, r[0], r[1], r[2], r[3], Math.round(-w / 2), Math.round(-h), Math.round(w), Math.round(h));
  ctx.restore();
  return true;
}

function laneText(ctx, text, x, y, size, color, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.font = `900 ${size}px "Press Start 2P", monospace, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1a0507";
  ctx.fillText(text, 1, 1);
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawLaneFlag(ctx, x, y, w, h, kind) {
  ctx.save();
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(x - 2, y - 3, 2, h + 6);
  if (kind === "us") {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#b22234" : "#f8fafc";
      ctx.fillRect(x, y + (i * h) / 7, w, h / 7 + 0.5);
    }
    ctx.fillStyle = "#3c3b6e";
    ctx.fillRect(x, y, w * 0.42, (h * 4) / 7);
  } else {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#d52b1e";
    ctx.fillRect(x, y, w * 0.26, h);
    ctx.fillRect(x + w * 0.74, y, w * 0.26, h);
    ctx.fillRect(x + w * 0.42, y + h * 0.3, w * 0.16, h * 0.4);
  }
  ctx.strokeStyle = "#0b0f17";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function drawLaneArenaLandmarks(ctx, sim) {
  const L = sim.rinkLeft;
  const T = sim.rinkTop;
  const B = sim.rinkBottom;
  const R = sim.rinkRight;
  const cx = sim.centerX;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // --- Left concourse wall band behind the red stands: light-gray ribbed metal panels reading "HOME OF THE CAROLINA HURRICANES" + Canes swirl ---
  const wx = L - 190;
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(wx, T - 10, 24, sim.iceH + 20);
  ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
  for (let ry = T - 8; ry < B + 10; ry += 8) ctx.fillRect(wx, ry, 24, 2);
  ctx.fillStyle = "#cc0000";
  ctx.fillRect(wx + 20, T - 10, 4, sim.iceH + 20);
  laneText(ctx, "HOME OF THE CAROLINA HURRICANES", wx + 10, sim.centerY + 30, 8.5, "#111827", -Math.PI / 2);
  drawCanesSwirl16(ctx, wx + 10, sim.centerY - 195, 8);
  drawCanesSwirl16(ctx, wx + 10, sim.centerY + 255, 8);

  // --- Right bench-side wall: red stripe reading "LANE ARENA" ---
  const rx = R + 112;
  ctx.fillStyle = "#b30000";
  ctx.fillRect(rx, T - 10, 16, sim.iceH + 20);
  ctx.fillStyle = "#6b0000";
  ctx.fillRect(rx, T - 10, 2, sim.iceH + 20);
  ctx.fillRect(rx + 14, T - 10, 2, sim.iceH + 20);
  laneText(ctx, "LANE ARENA", rx + 8, sim.centerY - 300, 8, "#ffffff", Math.PI / 2);
  laneText(ctx, "LANE ARENA", rx + 8, sim.centerY + 300, 8, "#ffffff", Math.PI / 2);

  // --- Bench side: central elevated camera balcony between the AWAY & HOME benches ---
  const cbx = R + 80;
  const cby = sim.centerY - 26;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(cbx + 3, cby + 3, 26, 52);
  ctx.fillStyle = "#2b2f38";
  ctx.fillRect(cbx, cby, 26, 52);
  ctx.strokeStyle = "#9ca3af";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cbx + 0.5, cby + 0.5, 25, 51);
  ctx.fillStyle = "#111827";
  ctx.fillRect(cbx + 4, cby + 8, 18, 12);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(cbx + 12, cby + 11, 8, 6);
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(cbx + 8, cby + 20, 3, 8);
  laneText(ctx, "CAM", cbx + 13, cby + 40, 6, "#f8fafc");

  // --- North (organ / scoreboard) end: US + Canadian flags and dark scoreboard ---
  const ny = T - 78; // visible strip above the north boards (camera shows down to T-148)
  ctx.fillStyle = "#1b1f27";
  ctx.fillRect(L - 20, ny, sim.iceW + 40, 54);
  ctx.fillStyle = "#0b0d12";
  ctx.fillRect(cx - 62, ny + 6, 124, 42);
  ctx.strokeStyle = "#cc0000";
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 62, ny + 6, 124, 42);
  laneText(ctx, "HOME   GUEST", cx, ny + 15, 6, "#fca5a5");
  laneText(ctx, "0   0", cx, ny + 33, 12, "#f87171");
  drawLaneFlag(ctx, cx - 118, ny + 12, 36, 24, "us");
  drawLaneFlag(ctx, cx + 84, ny + 12, 36, 24, "ca");
  laneText(ctx, "LANE ARENA", cx + 200, ny + 28, 9, "#f8fafc");

  // --- South (opposite) end: JR. CANES banners + TAKE WARNING accent ---
  const sy = B + 128;
  for (const bx of [cx - 250, cx + 200]) {
    ctx.fillStyle = "#cc0000";
    ctx.beginPath();
    ctx.moveTo(bx, sy);
    ctx.lineTo(bx + 50, sy);
    ctx.lineTo(bx + 50, sy + 50);
    ctx.lineTo(bx + 25, sy + 40);
    ctx.lineTo(bx, sy + 50);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    laneText(ctx, "JR.", bx + 25, sy + 14, 7, "#ffffff");
    laneText(ctx, "CANES", bx + 25, sy + 27, 6, "#ffffff");
  }
  laneText(ctx, "TAKE WARNING", cx - 10, sy + 26, 10, "#f8fafc");
  ctx.restore();
}

function drawLaneHeaterEasterEgg(ctx, sim) {
  const h = sim.laneHeater;
  if (!h || !h.active) return;
  const L = sim.rinkLeft;
  const T = sim.rinkTop;
  const t = sim.elapsed || 0;
  const phase = h.phase;
  const heatersOn = !!h.heatersOn;
  const cold = !heatersOn;
  const cheering = phase === "cheer";
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Layout anchors (world coords)
  const standX = L - 72; // center of the red stands block (x: L-122 .. L-22)
  const btnX = L - 72;
  const btnY = T + 134; // wall directly beneath the organ platform (platform ends T+124)
  const kidBtnX = L - 44;
  const kidBtnY = T + 172; // in the top row of the red stands, just below the organ platform & button
  const kidTopY = T + 214; // top of the red stands

  // --- 3-bar radiant ceiling heaters mounted along the stands (vertical run) ---
  const heaterXs = L - 146;
  const heaterYs = [T + 330, T + 640, T + 950];
  for (const hy of heaterYs) {
    const ok = drawLaneSprite(ctx, heatersOn ? "heater_on" : "heater_off", heaterXs, hy + 22, 44, { rot: Math.PI / 2 });
    if (!ok) {
      // fallback
      ctx.save();
      ctx.translate(heaterXs, hy);
      ctx.fillStyle = "#4b5563";
      ctx.fillRect(-9, -44, 18, 88);
      ctx.fillStyle = heatersOn ? "#fb923c" : "#1f2937";
      for (let i = 0; i < 3; i++) ctx.fillRect(-6, -36 + i * 26, 12, 20);
      ctx.restore();
    }
    if (heatersOn) {
      // warm glow pool
      ctx.fillStyle = "rgba(251, 146, 60, 0.13)";
      ctx.beginPath();
      ctx.ellipse(heaterXs + 8, hy, 34, 78, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- Organ wall heater button (under the elevated organ platform) ---
  const lit = !!h.buttonLit;
  const pressed = phase === "press" && h.t >= 0.3;
  if (!drawLaneSprite(ctx, lit ? "button_on" : "button_off", btnX + (lit ? 2 : 0), btnY + 9, lit ? 19 : 16)) {
    ctx.fillStyle = "#4b5563";
    ctx.fillRect(btnX - 8, btnY - 7, 16, 14);
    ctx.fillStyle = lit ? "#ff3b1f" : "#7f1d1d";
    ctx.beginPath();
    ctx.arc(btnX - 2, btnY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (pressed && h.t < 0.75) {
    // golden pixel sparkle burst
    const k = (h.t - 0.3) / 0.45;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rr = 10 + k * 12;
      ctx.fillStyle = i % 2 ? "#fde047" : "#fbbf24";
      ctx.fillRect(Math.round(btnX + Math.cos(a) * rr), Math.round(btnY + Math.sin(a) * rr), 2, 2);
    }
  }

  // --- Crowd accents in the red stands ---
  const crowdSpots = [T + 470, T + 800, T + 1060];
  if (cold || cheering) {
    const name = cheering ? "crowd_cheer" : "crowd_cold";
    // Fit the crowd accent across the ~100px-wide red stands block
    const r = LANE_SPRITES[name];
    const cw = cheering ? 98 : 92;
    const ch = (r[3] / r[2]) * cw;
    for (const cy of crowdSpots) {
      drawLaneSprite(ctx, name, standX, cy + ch * 0.5, ch);
    }
  }
  if (cold) {
    // blue pixel snowflakes drifting over the shivering crowd
    for (let i = 0; i < 26; i++) {
      const base = T + 250 + ((i * 37) % 880);
      const drift = ((t * 22 + i * 53) % 60) - 30;
      const sx = standX - 40 + ((i * 29) % 84) + Math.sin(t * 2 + i) * 3;
      const syy = base + drift;
      ctx.fillStyle = i % 3 === 0 ? "#e0f2fe" : "#7dd3fc";
      ctx.fillRect(Math.round(sx), Math.round(syy), 2, 2);
      if (i % 3 === 0) {
        ctx.fillRect(Math.round(sx) - 2, Math.round(syy), 1, 1);
        ctx.fillRect(Math.round(sx) + 3, Math.round(syy), 1, 1);
        ctx.fillRect(Math.round(sx), Math.round(syy) - 2, 1, 1);
        ctx.fillRect(Math.round(sx), Math.round(syy) + 3, 1, 1);
      }
    }
  }

  // --- Heater Kid (HD-40: full-concourse sprint) ---
  // Route: bottom-end bleachers / south end of the left concourse -> all the way UP the
  // concourse strip beside the red stands -> across to the wall button below the corner organ
  // -> press -> hustle back down the full concourse to the bottom-end bleachers.
  // Phone view keeps the red stands' outer aisle on screen (the strip further left is off-screen on 390px phones),
  // so the kid sprints up the outer aisle of the bottom-end bleachers / stands where players can see him.
  const kidLaneX = L - 31; // HD-40: inner aisle beside the boards — fully on screen on 390px phones for the whole run
  const kidStartY = sim.rinkBottom + 6; // bottom-end bleachers / south concourse
  let kidVisible = false;
  let kidX = kidBtnX;
  let kidY = kidBtnY;
  let frame = "kid_run1";
  let flip = false;
  let faceNorth = true;
  const RUN_UP = 5.0;
  const runFrame = () => "kid_run" + (1 + (Math.floor(t * 14) % 4));
  const ease = (k) => k;
  if (phase === "run") {
    kidVisible = true;
    const k = Math.min(1, h.t / RUN_UP);
    if (k < 0.84) {
      // sprint up the concourse
      const kk = ease(k / 0.84);
      kidX = kidLaneX;
      kidY = kidStartY + (kidBtnY + 26 - kidStartY) * kk;
    } else {
      // cut across into the top of the red stands to the button
      const kk = (k - 0.84) / 0.16;
      kidX = kidLaneX + (kidBtnX - kidLaneX) * kk;
      kidY = kidBtnY + 26 - 26 * kk;
    }
    frame = runFrame();
    faceNorth = true;
  } else if (phase === "press") {
    kidVisible = true;
    frame = "kid_press";
  } else if (phase === "cheer") {
    kidVisible = true;
    frame = h.t < 0.25 ? "kid_press" : "kid_cheer";
    kidX = kidBtnX;
  } else if (phase === "return") {
    const RET = 4.2;
    const k = Math.min(1, h.t / RET);
    kidVisible = true;
    if (k < 0.14) {
      const kk = k / 0.14;
      kidX = kidBtnX + (kidLaneX - kidBtnX) * kk;
      kidY = kidBtnY + 26 * kk;
    } else {
      const kk = (k - 0.14) / 0.86;
      kidX = kidLaneX;
      kidY = kidBtnY + 26 + (kidStartY - kidBtnY - 26) * kk;
    }
    frame = runFrame();
    faceNorth = false;
  }
  // Run sprites are side views facing right: rotate them to run vertically along the concourse.
  flip = !faceNorth;
  if (kidVisible) {
    // Keep the heater kid strictly on the left concourse in world coordinates (never pulled onto the ice when the camera pans!)
    if (kidX > L - 22) kidX = L - 22;
    const bob = frame.startsWith("kid_run") ? -Math.abs(Math.sin(t * 14)) * 3 : 0;
    // tiny drop shadow
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(kidX, kidY + 1, 11, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // speed streaks behind a sprinting kid
    if (frame.startsWith("kid_run")) {
      ctx.fillStyle = "rgba(248,250,252,0.55)";
      const dir = faceNorth ? 1 : -1;
      for (let i = 0; i < 3; i++) {
        const sy = kidY + dir * (8 + i * 5) + ((Math.floor(t * 30) + i) % 3);
        ctx.fillRect(Math.round(kidX - 9 + i * 7), Math.round(sy), 4, 2);
      }
    }
    const kh = frame === "kid_cheer" ? 58 : frame === "kid_press" ? 56 : 58;
    const running = frame.startsWith("kid_run");
    const ok = drawLaneSprite(ctx, frame, kidX, kidY + bob, kh, {
      // Keep the side-view run sprites upright (rotating them swings the sprite off the left screen edge on phones)
      flipX: running ? !faceNorth : false,
    });
    if (!ok) {
      ctx.fillStyle = "#b91c1c";
      ctx.fillRect(kidX - 6, kidY - 26, 12, 18);
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(kidX - 5, kidY - 9, 10, 9);
      ctx.fillStyle = "#7f1d1d";
      ctx.fillRect(kidX - 5, kidY - 32, 10, 6);
    }
  }

  ctx.restore();
}

// HD-18: Lane Arena crowd cheer bubble ("WAY TO GO KID!" / "HEAT'S ON!") drawn big in screen space.
function drawLaneHeaterBubble(ctx, sim, view) {
  if (!sim.rink || !(sim.rink.isRedRink || sim.rink.id === "invisalign")) return;
  const h = sim.laneHeater;
  if (!h || !h.active || h.phase !== "cheer" || !(h.t > 0.2)) return;
  const text = h.cycle % 2 === 0 ? "WAY TO GO KID!" : "HEAT'S ON!";
  const p = worldToScreen(view, sim.rinkLeft - 72 + 4, sim.rinkTop + 236);
  drawSpeechBubble(ctx, view, text, p.x, p.y, { fontPx: 10.5, color: "#9f1239", topSafe: 62 });
}

// =========================================================================
// HD-40: HAT-TRICK CELEBRATION DRAWING (crowd hat toss, hats on ice, ice crew)
// =========================================================================
function drawHatPixel(ctx, hat, x, y, scale = 1) {
  const c = hat.color;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  const rot = hat.rot || 0;
  if (rot) ctx.rotate(rot);
  ctx.scale(1.15 * scale, 1.15 * scale);
  const R = (x0, y0, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x0, y0, w, h); };
  const O = "#0b0f17";
  if (hat.kind === "cap") {
    // baseball cap seen from above/side: domed crown + stiff brim
    const dir = hat.backwards ? -1 : 1;
    R(-8, -8, 16, 12, O);
    R(-10, 1, 20, 5, O);
    R(dir > 0 ? 6 : -15, 0, 9, 5, O);
    R(-7, -7, 14, 10, c);
    R(-5, -9, 10, 2, O);
    R(-4, -8, 8, 2, c);
    R(-9, 2, 18, 3, c);
    R(dir > 0 ? 7 : -14, 1, 7, 3, c);
    R(dir > 0 ? 7 : -14, 3, 7, 1, "rgba(0,0,0,0.35)");
    R(-5, -6, 3, 3, "rgba(255,255,255,0.55)"); // highlight
    R(-1, -9, 2, 2, O); // crown button
    R(-7, 1, 14, 1, "rgba(0,0,0,0.3)"); // brim seam
  } else if (hat.kind === "beanie") {
    // knit toque with folded cuff + pom-pom
    R(-3, -13, 6, 5, O);
    R(-2, -12, 4, 3, "#ffffff");
    R(-8, -9, 16, 15, O);
    R(-7, -8, 14, 9, c);
    R(-7, 1, 14, 4, "#f1f5f9"); // folded cuff
    for (let i = -6; i < 7; i += 3) R(i, 1, 1, 4, "#cbd5e1");
    R(-5, -7, 2, 6, "rgba(255,255,255,0.4)");
  } else {
    // bucket hat: soft crown + wide drooping brim all around
    R(-7, -9, 14, 8, O);
    R(-12, -2, 24, 8, O);
    R(-6, -8, 12, 6, c);
    R(-11, -1, 22, 5, c);
    R(-11, 2, 22, 2, "rgba(0,0,0,0.3)");
    R(-6, -3, 12, 1, "rgba(0,0,0,0.35)");
    R(-4, -7, 3, 2, "rgba(255,255,255,0.45)");
  }
  ctx.restore();
}

function drawHatTrickCrowdOverlay(ctx, sim) {
  const h = sim.hatTrick;
  if (!h || !h.active || h.t < 0.45) return;
  const k = Math.min(1, (h.t - 0.45) / 0.25);
  const id = sim.rink ? sim.rink.id : "";
  const L = sim.rinkLeft, R = sim.rinkRight, T = sim.rinkTop, B = sim.rinkBottom;
  // Spectator edges per rink: [x, yTop, yBottom] vertical strips, plus horizontal end strips
  const strips = [];
  if (id === "invisalign") strips.push([L - 72, T + 150, B - 50]);
  else if (id === "charlotte") { strips.push([L - 68, T + 44, T + 36 + sim.iceH * 0.48]); }
  else strips.push([L - 64, T + 60, B - 60]);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const skins = ["#fde6c4", "#f5cfa0", "#e2b285", "#c58c5f"];
  const jackets = ["#14161b", "#d42027", "#1e3a8a", "#334155", "#f8fafc", "#166534"];
  let idx = 0;
  const fan = (x, y, up) => {
    idx++;
    if (idx % 2 === 0) return; // ~half the crowd
    const bob = Math.round(Math.abs(Math.sin(sim.elapsed * 9 + idx)) * 2 * k);
    // jacket
    ctx.fillStyle = jackets[idx % jackets.length];
    ctx.fillRect(Math.round(x - 5), Math.round(y - 2 - bob), 10, 9);
    // raised arms
    const armUp = Math.round(7 * k);
    ctx.fillStyle = jackets[idx % jackets.length];
    ctx.fillRect(Math.round(x - 7), Math.round(y - 2 - armUp - bob), 2, armUp + 3);
    ctx.fillRect(Math.round(x + 5), Math.round(y - 2 - armUp - bob), 2, armUp + 3);
    ctx.fillStyle = skins[idx % skins.length];
    ctx.fillRect(Math.round(x - 7), Math.round(y - 4 - armUp - bob), 2, 2);
    ctx.fillRect(Math.round(x + 5), Math.round(y - 4 - armUp - bob), 2, 2);
    // bare head (hat tossed!) with hair
    ctx.fillStyle = skins[idx % skins.length];
    ctx.fillRect(Math.round(x - 3), Math.round(y - 9 - bob), 6, 6);
    ctx.fillStyle = idx % 3 === 0 ? "#78350f" : "#1f2937";
    ctx.fillRect(Math.round(x - 3), Math.round(y - 10 - bob), 6, 2);
  };
  for (const [sx, y0, y1] of strips) {
    for (let y = y0; y < y1; y += 26) {
      for (const ox of [-22, 0, 22]) fan(sx + ox, y, true);
    }
  }
  if (id === "charlotte") {
    for (let x = L + 40; x < R - 40; x += 24) fan(x, T - 62 + ((x / 24) % 2) * 20, true);
  }
  ctx.restore();
}

function drawHatTrickDoors(ctx, sim) {
  const h = sim.hatTrick;
  if (!h || !h.active || h.doorOpen <= 0.01) return;
  const north = h.north;
  const doorY = north ? sim.rinkTop : sim.rinkBottom;
  const outDir = north ? -1 : 1;
  const doorW = 68;
  const cx = sim.centerX;
  ctx.save();
  // dark tunnel opening
  ctx.fillStyle = "#111827";
  ctx.fillRect(cx - doorW * 0.5, north ? doorY - 12 : doorY, doorW, 12);
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(cx - doorW * 0.6, north ? doorY - 40 : doorY + 2, doorW * 1.2, 38);
  const swing = h.doorOpen * (Math.PI * 0.48);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - doorW * 0.5, doorY);
  ctx.lineTo(cx - doorW * 0.5 + Math.cos(swing) * (doorW * 0.5), doorY + outDir * Math.sin(swing) * (doorW * 0.5));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + doorW * 0.5, doorY);
  ctx.lineTo(cx + doorW * 0.5 - Math.cos(swing) * (doorW * 0.5), doorY + outDir * Math.sin(swing) * (doorW * 0.5));
  ctx.stroke();
  ctx.restore();
}

function drawHatCrewMember(ctx, sim, c) {
  const h = sim.hatTrick;
  const stride = c.moving ? Math.sin(sim.elapsed * 22 + c.band) : 0;
  const x = Math.round(c.x), y = Math.round(c.y);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  ctx.scale(1.5, 1.5);
  ctx.translate(-x, -y);
  ctx.fillStyle = "rgba(15,23,42,0.28)";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // skates
  ctx.fillStyle = "#e5e7eb";
  ctx.fillRect(x - 6, y - 2 + Math.round(stride * 1.5), 5, 2);
  ctx.fillRect(x + 1, y - 2 - Math.round(stride * 1.5), 5, 2);
  ctx.fillStyle = "#111827";
  ctx.fillRect(x - 5, y - 6, 4, 4);
  ctx.fillRect(x + 1, y - 6, 4, 4);
  // Hogs warm-up: red jacket with black shoulders / white stripe
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(x - 8, y - 20, 16, 14);
  ctx.fillStyle = "#d42027";
  ctx.fillRect(x - 7, y - 18, 14, 11);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(x - 7, y - 13, 14, 2);
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(x - 8, y - 20, 3, 5);
  ctx.fillRect(x + 5, y - 20, 3, 5);
  // arms
  const scoop = c.scoopT > 0 ? 3 : 0;
  ctx.fillStyle = "#d42027";
  ctx.fillRect(x - 10, y - 17 + scoop, 3, 7);
  ctx.fillRect(x + 7, y - 17 + scoop, 3, 7);
  // head + helmet/beanie
  ctx.fillStyle = "#f5cfa0";
  ctx.fillRect(x - 4, y - 27, 8, 7);
  ctx.fillStyle = "#14161b";
  ctx.fillRect(x - 5, y - 30, 10, 4);
  ctx.fillStyle = "#d42027";
  ctx.fillRect(x - 5, y - 28, 10, 1);

  // tool in front (toward movement direction)
  const fy = c.face >= 0 ? 1 : -1;
  if (c.tool === "shovel") {
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 14);
    ctx.lineTo(x + 13, y + fy * 8);
    ctx.stroke();
    ctx.fillStyle = "#0b0f17";
    ctx.fillRect(x + 8, y + fy * 8 - 4, 11, 8);
    ctx.fillStyle = "#f97316";
    ctx.fillRect(x + 9, y + fy * 8 - 3, 9, 6);
  } else {
    // 5-gallon bucket
    ctx.fillStyle = "#0b0f17";
    ctx.fillRect(x + 7, y - 2, 12, 12);
    ctx.fillStyle = "#ea580c";
    ctx.fillRect(x + 8, y - 1, 10, 10);
    ctx.fillStyle = "#fdba74";
    ctx.fillRect(x + 8, y - 1, 10, 2);
    // hats stacked in the bucket
    const n = Math.min(4, c.carried);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 2 ? "#14161b" : "#d42027";
      ctx.fillRect(x + 9, y - 3 - i * 2, 8, 2);
    }
  }
  if (c.tool === "shovel" && c.carried > 0) {
    const n = Math.min(3, c.carried);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 2 ? "#1e3a8a" : "#f8fafc";
      ctx.fillRect(x + 10, y + fy * 8 - 5 - i * 2, 7, 2);
    }
  }
  ctx.restore();
}

function drawHatTrickOnIce(ctx, sim) {
  const h = sim.hatTrick;
  if (!h || !h.active || sim.phase !== "goal") return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // shadows
  for (const hat of h.hats) {
    if (!hat.launched || hat.collected) continue;
    const a = Math.max(0.08, 0.32 - hat.z * 0.0025);
    ctx.fillStyle = `rgba(15,23,42,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(hat.x, hat.y + 2, Math.max(2.5, 5 - hat.z * 0.02), Math.max(1.2, 2.2 - hat.z * 0.008), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const hat of h.hats) {
    if (!hat.launched || hat.collected) continue;
    const sc = 1 + Math.min(0.6, hat.z * 0.006);
    hat.rot = hat.landed ? 0 : Math.sin(hat.spin || 0) * 0.6;
    drawHatPixel(ctx, hat, hat.x, hat.y - hat.z, sc);
  }
  // pickup pops (hat shrinking into the scoop)
  for (const hat of h.hats) {
    if (hat.collected && hat.collectT >= 0 && hat.collectT < 0.2) {
      drawHatPixel(ctx, hat, hat.x, hat.y - hat.collectT * 30, 1 - hat.collectT * 4);
    }
  }
  if (h.t >= HAT_TRICK_CREW_IN_DRAW) {
    const crew = [...h.crew].filter((c) => !c.exited).sort((a, b) => a.y - b.y);
    for (const c of crew) drawHatCrewMember(ctx, sim, c);
  }
  ctx.restore();
}
const HAT_TRICK_CREW_IN_DRAW = 1.8;

// =========================================================================
// HD-40: LANE ARENA — beers in some dads' hands in the red stands (Lane only)
// =========================================================================
function drawBeerCup16(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(s, s);
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(-3, -5, 6, 9);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(-2, -2, 4, 5);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-2, -2, 1, 5);
  ctx.fillStyle = "#fffbeb";
  ctx.fillRect(-2, -4, 4, 2); // foam head
  ctx.restore();
}

function drawLaneDadBeers(ctx, sim) {
  if (!sim.rink || !(sim.rink.id === "invisalign" || sim.rink.isRedRink)) return;
  const L = sim.rinkLeft, T = sim.rinkTop;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // HD-40c (John: "the number of beers in the stands is too many... make it interspersed"):
  // 8 dads total, scattered across the visible stand columns and different rows so no two line up
  // in a straight vertical column. [column x, row index]
  const colX = [L - 84, L - 60, L - 38];
  const seats = [[1, 0], [0, 2], [2, 3], [1, 5], [0, 6], [2, 8], [0, 10], [1, 11]];
  const y0 = T + 160;
  const y1 = sim.rinkBottom - 50;
  const rowStep = 24;
  const rows = Math.max(1, Math.floor((y1 - y0) / rowStep));
  seats.forEach(([c, r], k) => {
    if (r >= rows) return;
    const y = y0 + r * rowStep;
    if (Math.abs(y - sim.centerY) < 20) return; // center aisle
    const raise = Math.sin(sim.elapsed * 2.2 + k * 2.3) > 0.93 ? -2 : 0;
    drawBeerCup16(ctx, colX[c] + 7, y + 5 + raise, 1.7);
  });
  ctx.restore();
}

// =========================================================================
// HD-40: QUEEN CITY ROYALS (charlotte) — bottom-left mezzanine restaurant
// HD-40b: sits in the old THE PUDDLE mini-rink spot on the left side, lower half
// HD-40c: (John: "The mezzanine needs to be longer and just extend to the bottom of
// the screen... this mezzanine is the balcony that is off of that restaurant.")
// The balcony now runs from the old pond spot all the way down past the south end
// and off the bottom of the screen; the restaurant facade (warm windows + doorway)
// sits along the outer-left wall. No stairs / entry are shown.
// =========================================================================
const ROYALS_DAD_YELLS = ["SKATE!", "SHOOT IT!", "PASS!", "GET BACK ON D!", "KEEP MOVING!"];
function royalsMezzRect(sim) {
  const y = sim.rinkTop + sim.iceH * 0.58;
  const bottom = sim.rinkBottom + 520; // well past the lowest on-screen edge on phones & desktop
  return { x: sim.rinkLeft - 140, y, w: 120, h: bottom - y };
}
function royalsMezzDadYs(m) {
  return [m.y + 52, m.y + 128, m.y + 204, m.y + 280, m.y + 356];
}

function drawRoyalsMezzanine(ctx, sim) {
  if (!sim.rink || sim.rink.id !== "charlotte") return;
  const m = royalsMezzRect(sim);
  const t = sim.elapsed || 0;
  const bot = m.y + m.h;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // gold balcony rim: rounded top corners, square bottom (runs off-screen)
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.moveTo(m.x - 6, bot + 6);
  ctx.lineTo(m.x - 6, m.y - 6 + 16);
  ctx.quadraticCurveTo(m.x - 6, m.y - 6, m.x + 10, m.y - 6);
  ctx.lineTo(m.x + m.w + 6 - 16, m.y - 6);
  ctx.quadraticCurveTo(m.x + m.w + 6, m.y - 6, m.x + m.w + 6, m.y + 10);
  ctx.lineTo(m.x + m.w + 6, bot + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#d4a62a";
  ctx.fillRect(m.x - 4, m.y - 4, m.w + 8, bot - m.y + 4);

  // ---- restaurant facade along the outer-left wall (warm lit windows + doorway) ----
  const fx = m.x, fw = 24;
  ctx.fillStyle = "#5b2d17";
  ctx.fillRect(fx, m.y, fw, m.h);
  ctx.fillStyle = "#7a3f20";
  for (let y = m.y + 4; y < bot; y += 9) ctx.fillRect(fx + 1, y, fw - 2, 1); // brick courses
  for (let y = m.y + 34; y < bot - 20; y += 64) {
    // glowing restaurant window
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(fx + 5, y, fw - 10, 22);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(fx + 6, y + 1, fw - 12, 20);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(fx + 6, y + 1, fw - 12, 8);
    ctx.fillStyle = "#78350f";
    ctx.fillRect(fx + Math.round(fw / 2) - 1, y, 2, 22);
    ctx.fillRect(fx + 5, y + 11, fw - 10, 2);
    ctx.fillStyle = "#451a03";
    ctx.fillRect(fx + 3, y + 22, fw - 6, 2); // sill
    // doorway between windows (a plain restaurant door, no stairs)
    if (y + 34 < bot - 30 && ((y - (m.y + 34)) / 64) % 3 === 1) {
      ctx.fillStyle = "#3b1d0d";
      ctx.fillRect(fx + 7, y + 32, fw - 14, 26);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(fx + 9, y + 34, fw - 18, 16);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(fx + fw - 12, y + 45, 2, 2);
    }
  }
  // small lit "RESTAURANT" plaque near the top of the facade
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(fx + 2, m.y + 18, fw - 4, 10);
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(fx + 4, m.y + 22, fw - 8, 2);

  // ---- wooden balcony deck ----
  const dx0 = fx + fw;
  ctx.fillStyle = "#8a5526";
  ctx.fillRect(dx0, m.y + 16, m.w - fw, m.h - 16);
  for (let y = m.y + 16; y < bot; y += 7) {
    ctx.fillStyle = "#6b3f1a";
    ctx.fillRect(dx0, y, m.w - fw, 1);
    ctx.fillStyle = "#9c6530";
    ctx.fillRect(dx0, y + 1, m.w - fw, 1);
  }
  // warm restaurant light spilling onto the deck
  const glow = ctx.createLinearGradient(dx0, 0, dx0 + 40, 0);
  glow.addColorStop(0, "rgba(251,191,36,0.30)");
  glow.addColorStop(1, "rgba(251,191,36,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(dx0, m.y + 16, 40, m.h - 16);

  // striped awning / sign across the top (over the balcony, from the restaurant)
  for (let i = 0; i < Math.ceil(m.w / 12); i++) {
    ctx.fillStyle = i % 2 ? "#f8fafc" : "#1d4ed8";
    ctx.fillRect(m.x + i * 12, m.y, Math.min(12, m.w - i * 12), 13);
  }
  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(m.x + 8, m.y + 1, m.w - 16, 11);
  ctx.fillStyle = "#facc15";
  ctx.font = '900 8px "Press Start 2P", monospace, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("MEZZANINE", m.x + m.w * 0.5, m.y + 6.5);

  // high-top tables with beers on the deck, between the facade and the dads
  for (let ty = m.y + 90; ty < bot - 20; ty += 76) {
    const tx = dx0 + 16;
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath(); ctx.ellipse(tx + 2, ty + 3, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#a1622a";
    ctx.beginPath(); ctx.arc(tx, ty, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawBeerCup16(ctx, tx - 3, ty - 1, 0.9);
    drawBeerCup16(ctx, tx + 4, ty + 2, 0.9);
  }

  // 5 dads standing at the railing on the ice side (right edge), holding beers, yelling toward the ice
  const dadYs = royalsMezzDadYs(m);
  const shirts = ["#1d4ed8", "#374151", "#eab308", "#0f766e", "#b91c1c"];
  dadYs.forEach((dy0, i) => {
    const ph = t * 3.1 + i * 1.7;
    const lean = Math.sin(ph) * 2; // leaning over the railing toward the ice
    const wave = Math.sin(ph * 1.6) > 0.2 ? 4 : 0;
    const dx = m.x + 76 + lean;
    const dy = dy0;
    ctx.fillStyle = "#0b0f17";
    ctx.fillRect(dx - 9, dy - 10, 18, 20);
    ctx.fillStyle = shirts[i];
    ctx.fillRect(dx - 8, dy - 9, 16, 18);
    ctx.fillStyle = "#0b0f17";
    ctx.fillRect(dx + 5, dy - 7, 11, 13);
    ctx.fillStyle = ["#f5cfa0", "#e2b285", "#fde6c4", "#c58c5f", "#f0c39a"][i];
    ctx.fillRect(dx + 6, dy - 6, 9, 11);
    ctx.fillRect(dx + 15, dy - 1, 2, 3); // nose toward the ice
    ctx.fillStyle = i % 2 ? "#78350f" : "#1f2937";
    ctx.fillRect(dx + 5, dy - 7, 8, 4); // hair / cap
    if (Math.sin(ph * 2) > -0.2) {
      ctx.fillStyle = "#7f1d1d";
      ctx.fillRect(dx + 12, dy + 2, 3, 2);
    }
    ctx.fillStyle = shirts[i];
    ctx.fillRect(dx + 8, dy - 13, 8 + wave, 4);
    ctx.fillStyle = "#f5cfa0";
    ctx.fillRect(dx + 16 + wave, dy - 13, 3, 4);
    ctx.fillStyle = shirts[i];
    ctx.fillRect(dx + 2, dy + 9, 8, 4);
    drawBeerCup16(ctx, dx + 13, dy + 12, 1.6);
  });

  // crisp railing along the ice-side edge (right edge), in front of the dads
  const rx = m.x + m.w - 16;
  ctx.fillStyle = "#e5e7eb";
  ctx.fillRect(rx, m.y + 16, 3, m.h - 16);
  ctx.fillStyle = "#6b7280";
  for (let ry = m.y + 20; ry < bot; ry += 14) ctx.fillRect(rx + 3, ry, 8, 2);
  ctx.fillStyle = "#9ca3af";
  ctx.fillRect(rx + 10, m.y + 16, 2, m.h - 16);
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(m.x + 1, bot);
  ctx.lineTo(m.x + 1, m.y + 1);
  ctx.lineTo(m.x + m.w - 1, m.y + 1);
  ctx.lineTo(m.x + m.w - 1, bot);
  ctx.stroke();
  ctx.restore();
}

function drawRoyalsDadBubbles(ctx, sim, view) {
  if (!sim.rink || sim.rink.id !== "charlotte") return;
  if (sim.mode !== "quick" && sim.mode !== "season") return;
  const m = royalsMezzRect(sim);
  const t = sim.elapsed || 0;
  const period = 2.6;
  const slot = Math.floor(t / period);
  const local = t - slot * period;
  if (local > 1.9) return;
  const dadYs = royalsMezzDadYs(m);
  const di = slot % dadYs.length;
  const text = ROYALS_DAD_YELLS[(slot * 3 + di) % ROYALS_DAD_YELLS.length];
  // HD-40b: bubble sits just right of the yelling dad, toward the ice; on phones the left-side
  // mezzanine can slide partly off-screen, so keep the bubble inside the left screen edge.
  const p = worldToScreen(view, m.x + m.w + 6, dadYs[di] - 8);
  ctx.save();
  ctx.font = '900 9.5px "Press Start 2P", monospace, sans-serif';
  let halfW = text.length * 5 + 8;
  try { halfW = ctx.measureText(text).width * 0.5 + 8; } catch (e) {}
  ctx.restore();
  const sx = p.x / view.dpr;
  const shift = Math.max(0, halfW + 4 - sx);
  const alpha = Math.min(1, local * 5, (1.9 - local) * 4);
  drawSpeechBubble(ctx, view, text, p.x + shift * view.dpr, p.y, { alpha, fontPx: 9.5, color: "#1e3a8a", topSafe: 62 });
}


// Release large offscreen arena & coach-board canvases between games so mobile browsers never hit GPU canvas memory limits
export function clearArenaCaches() {
  const freeMap = (m) => {
    if (!m) return;
    for (const v of m.values()) {
      const c = v && (v.canvas || v);
      if (c && typeof c.width === "number") { c.width = 0; c.height = 0; }
    }
    m.clear();
  };
  try { if (typeof arenaBackdropCache !== "undefined") freeMap(arenaBackdropCache); } catch {}
  try { if (typeof coachBoardCache !== "undefined") freeMap(coachBoardCache); } catch {}
  try { if (typeof rinkLightCache !== "undefined") freeMap(rinkLightCache); } catch {}
  try {
    if (typeof iceWearState !== "undefined" && iceWearState && iceWearState.canvas) {
      iceWearState.canvas.width = 0;
      iceWearState.canvas.height = 0;
      iceWearState.canvas = null;
      iceWearState.ctx = null;
      iceWearState.sim = null;
    }
  } catch {}
  // HD-46 P3: release Zamboni frost / clear / sheen mask canvases
  try {
    for (const m of zamMaskLive) {
      if (!m) continue;
      for (const k of Object.keys(m)) {
        const c = m[k];
        if (c && typeof c === "object" && typeof c.getContext === "function" && typeof c.width === "number") {
          c.width = 0;
          c.height = 0;
        }
      }
    }
    zamMaskLive.clear();
  } catch {}
}
