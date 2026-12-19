import { getSkaterFrames, getGoalieFrames } from "./sprites.js";

// Hogs Five — Top-Down Canvas 2D Renderer
// Same rink & player scale in 5v5 and Skills modes.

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

export function drawGame(ctx, canvas, sim) {
  const cw = canvas.width;
  const ch = canvas.height;
  ctx.save();
  ctx.fillStyle = "#10141c";
  ctx.fillRect(0, 0, cw, ch);

  // Dynamic camera zoom: consistent scale across 5v5 and Skills, responsive to portrait/landscape
  const dpr = window.devicePixelRatio || 1;
  const viewW = cw / dpr;
  const viewH = ch / dpr;
  // Slightly tighter on portrait phones so players are large & readable, wider on desktop
  const zoom = viewW < 640 ? Math.max(0.72, viewW / 560) : Math.min(1.08, Math.max(0.84, viewW / 1080));

  ctx.scale(dpr, dpr);
  ctx.translate(viewW * 0.5, viewH * 0.5);
  ctx.scale(zoom, zoom);
  ctx.translate(-sim.cam.x, -sim.cam.y);

  // 1. Arena architecture & exterior details (unique per rink)
  drawArenaExterior(ctx, sim);

  // 2. Ice sheet, faded curling lanes (Wake Forest), Zamboni snow grid, lines, center logo
  drawIceSheet(ctx, sim);

  // 3. Championship banners (hanging at Hogs home rink / top rafters)
  if (sim.banners && sim.banners.length > 0 && sim.rink.isHogsHome) {
    drawChampionshipBanners(ctx, sim);
  }

  // 4. Mode-specific ice objects
  if (sim.mode === "skills_cones") {
    drawCones(ctx, sim);
  }
  if (sim.mode === "skills_zamboni") {
    drawZamboniTunnelAndMachine(ctx, sim);
  }

  // 5. Nets (only in hockey / shootout / cones)
  if (sim.mode !== "skills_zamboni") {
    drawNet(ctx, sim.leftGoalX, sim.centerY, sim.netHalfH, sim.netDepth, "left");
    drawNet(ctx, sim.rightGoalX, sim.centerY, sim.netHalfH, sim.netDepth, "right");
  }

  // 6. Skaters & Puck
  if (sim.puck) {
    drawPuckTrail(ctx, sim.puck);
  }
  const visibleSkaters = sim.skaters
    .filter(s => !(sim.phase === "shootout" && !s.activeInShootout))
    .sort((a, b) => a.y - b.y);
  for (const s of visibleSkaters) {
    drawSkater(ctx, sim, s);
  }
  if (sim.puck) {
    drawPuck(ctx, sim.puck);
  }

  // 7. Sparks (blue line energy, hits, goals, cones)
  for (const sp of sim.sparks) {
    ctx.globalAlpha = Math.max(0, Math.min(1, sp.ttl * 2.2));
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 8. Quiet bench yells & crowd speech bubbles
  drawBubbles(ctx, sim);

  ctx.restore();
}

// =========================================================================
// 6 TRIANGLE RINKS — DISTINCT ARCHITECTURAL DETAILS
// =========================================================================
function drawArenaExterior(ctx, sim) {
  const r = sim.rink;
  const pad = 160;
  const x0 = sim.rinkLeft - pad;
  const y0 = sim.rinkTop - pad;
  const w0 = sim.iceW + pad * 2;
  const h0 = sim.iceH + pad * 2;

  // Arena floor / wall base
  ctx.fillStyle = r.wallColor || "#e8edf3";
  ctx.fillRect(x0, y0, w0, h0);

  // Wood paneling for Cary & Garner
  if (r.id === "cary" || r.id === "garner") {
    ctx.fillStyle = "#b58552";
    ctx.fillRect(x0, y0, w0, 34);
    ctx.fillRect(x0, y0 + h0 - 34, w0, 34);
    ctx.fillRect(x0, y0, 34, h0);
    ctx.fillRect(x0 + w0 - 34, y0, 34, h0);
    ctx.strokeStyle = "#8a5f34";
    ctx.lineWidth = 2;
    for (let px = x0; px < x0 + w0; px += 28) {
      ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y0 + 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px, y0 + h0 - 34); ctx.lineTo(px, y0 + h0); ctx.stroke();
    }
  }

  // --- 1. ORANGE COUNTY SPORTSPLEX (HOME) ---
  if (r.id === "sportsplex") {
    // Metal bleachers on left
    ctx.fillStyle = "#9aa4b2";
    ctx.fillRect(sim.rinkLeft - 115, sim.rinkTop + 40, 76, sim.iceH - 80);
    ctx.strokeStyle = "#647080";
    ctx.lineWidth = 2;
    for (let bx = sim.rinkLeft - 108; bx < sim.rinkLeft - 42; bx += 14) {
      ctx.beginPath(); ctx.moveTo(bx, sim.rinkTop + 40); ctx.lineTo(bx, sim.rinkBottom - 40); ctx.stroke();
    }
    // Benches / penalty / scorer on right
    ctx.fillStyle = "#2b3648";
    ctx.fillRect(sim.rinkRight + 16, sim.rinkTop + 80, 52, 160); // Home bench
    ctx.fillRect(sim.rinkRight + 16, sim.rinkBottom - 240, 52, 160); // Away bench
    ctx.fillStyle = "#3c4b64";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 52, 56, 104); // Scorer + penalty
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SCORER", sim.rinkRight + 44, sim.centerY + 4);

    // 3 wooden benches at bottom with parents
    for (let i = 0; i < 3; i++) {
      const bx = sim.rinkLeft + 150 + i * 280;
      const by = sim.rinkBottom + 34;
      ctx.fillStyle = "#a6713f";
      ctx.fillRect(bx, by, 140, 22);
      ctx.strokeStyle = "#6e4621";
      ctx.strokeRect(bx, by, 140, 22);
      // Parents sitting
      const colors = ["#d42027", "#1e293b", "#334155", "#64748b", "#b91c1c"];
      for (let p = 0; p < 5; p++) {
        ctx.fillStyle = colors[(i * 3 + p) % colors.length];
        ctx.beginPath();
        ctx.arc(bx + 18 + p * 26, by + 11, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Gym overlooking ice (top glass gallery)
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(sim.centerX - 240, sim.rinkTop - 110, 480, 62);
    ctx.fillStyle = "rgba(147, 197, 253, 0.28)";
    ctx.fillRect(sim.centerX - 230, sim.rinkTop - 58, 460, 12);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("OVERLOOKING GYM", sim.centerX, sim.rinkTop - 76);
  }

  // --- 2. CARY ICE HOUSE ---
  if (r.id === "cary") {
    // Hexagonal scorer booth on left with 3 windowed sides
    const hx = sim.rinkLeft - 62;
    const hy = sim.centerY;
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = hx + Math.cos(a) * 38;
      const py = hy + Math.sin(a) * 38;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    // 3 windowed sides facing the ice
    ctx.strokeStyle = "#93c5fd";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = -1; i <= 2; i++) {
      const a = (i * Math.PI) / 3;
      const px = hx + Math.cos(a) * 38;
      const py = hy + Math.sin(a) * 38;
      if (i === -1) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Door to snack bar in bottom third of left wall
    const doorY = sim.rinkTop + sim.iceH * 0.72;
    ctx.fillStyle = "#7c2d12";
    ctx.fillRect(sim.rinkLeft - 120, doorY, 30, 62);
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SNACK", sim.rinkLeft - 105, doorY + 28);
    ctx.fillText("BAR", sim.rinkLeft - 105, doorY + 40);

    // Standing room + tall black chairs along top
    for (let cx = sim.rinkLeft + 90; cx < sim.rinkRight - 90; cx += 52) {
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(cx, sim.rinkTop - 36, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#4b5563";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // --- 3. GARNER ICE HOUSE ---
  if (r.id === "garner") {
    // Bleachers north side only
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(sim.rinkLeft + 60, sim.rinkTop - 104, sim.iceW - 120, 64);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    for (let by = sim.rinkTop - 96; by < sim.rinkTop - 42; by += 14) {
      ctx.beginPath(); ctx.moveTo(sim.rinkLeft + 60, by); ctx.lineTo(sim.rinkRight - 60, by); ctx.stroke();
    }
    // Standing room left
    ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
    ctx.fillRect(sim.rinkLeft - 95, sim.rinkTop + 60, 58, sim.iceH - 120);
    ctx.fillStyle = "#475569";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("STANDING", sim.rinkLeft - 66, sim.centerY);
  }

  // --- 4. RALEIGH ICE PLEX (OLYMPIC SIZE) ---
  if (r.id === "raleigh") {
    // Wooden bleachers on left
    ctx.fillStyle = "#b07d4b";
    ctx.fillRect(sim.rinkLeft - 115, sim.rinkTop + 30, 82, sim.iceH - 60);
    ctx.strokeStyle = "#6e4621";
    ctx.lineWidth = 2;
    for (let bx = sim.rinkLeft - 108; bx < sim.rinkLeft - 36; bx += 16) {
      ctx.beginPath(); ctx.moveTo(bx, sim.rinkTop + 30); ctx.lineTo(bx, sim.rinkBottom - 30); ctx.stroke();
    }
  }

  // --- 6. INVISALIGN ARENA ---
  if (r.id === "invisalign") {
    // Large red bleachers left
    ctx.fillStyle = "#b91c1c";
    ctx.fillRect(sim.rinkLeft - 132, sim.rinkTop + 90, 96, sim.iceH - 120);
    ctx.strokeStyle = "#7f1d1d";
    ctx.lineWidth = 2;
    for (let bx = sim.rinkLeft - 124; bx < sim.rinkLeft - 38; bx += 16) {
      ctx.beginPath(); ctx.moveTo(bx, sim.rinkTop + 90); ctx.lineTo(bx, sim.rinkBottom - 30); ctx.stroke();
    }

    // Isometric organ at top-left with smaller keys
    const ox = sim.rinkLeft - 108;
    const oy = sim.rinkTop - 52;
    ctx.save();
    ctx.translate(ox, oy);
    // Isometric wood console
    ctx.fillStyle = "#5c3419";
    ctx.beginPath();
    ctx.moveTo(0, 18); ctx.lineTo(36, 0); ctx.lineTo(86, 16); ctx.lineTo(50, 34); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#3e2210";
    ctx.beginPath();
    ctx.moveTo(0, 18); ctx.lineTo(50, 34); ctx.lineTo(50, 56); ctx.lineTo(0, 40); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#784421";
    ctx.beginPath();
    ctx.moveTo(50, 34); ctx.lineTo(86, 16); ctx.lineTo(86, 38); ctx.lineTo(50, 56); ctx.closePath();
    ctx.fill();
    // Smaller organ keys (two manuals)
    ctx.fillStyle = "#f8fafc";
    for (let k = 0; k < 10; k++) {
      ctx.fillRect(14 + k * 4.2, 22 + k * 1.1, 3.2, 6);
      if (k % 2 === 0) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(16 + k * 4.2, 21 + k * 1.1, 2.0, 3.5);
        ctx.fillStyle = "#f8fafc";
      }
    }
    ctx.restore();
  }
}

function drawIceSheet(ctx, sim) {
  const r = sim.rink;
  // Outer board rim
  roundRectPath(ctx, sim.rinkLeft - 10, sim.rinkTop - 10, sim.iceW + 20, sim.iceH + 20, r.cornerRadius + 8);
  ctx.fillStyle = r.rimColor || "#1b5eb8";
  ctx.fill();

  // Ice surface clipped
  ctx.save();
  roundRectPath(ctx, sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH, r.cornerRadius);
  ctx.fillStyle = r.iceTint || "#eaf5ff";
  ctx.fill();
  ctx.clip();

  // Wake Forest Ice House: faded curling lanes under the hockey ice!
  if (r.hasCurlingLanes) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    const laneYs = [sim.rinkTop + sim.iceH * 0.24, sim.centerY, sim.rinkBottom - sim.iceH * 0.24];
    for (const ly of laneYs) {
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sim.rinkLeft, ly); ctx.lineTo(sim.rinkRight, ly); ctx.stroke();
      for (const hx of [sim.rinkLeft + 175, sim.rinkRight - 175]) {
        // Curling house rings (blue outer, white, red inner, white button)
        ctx.fillStyle = "#2563eb";
        ctx.beginPath(); ctx.arc(hx, ly, 42, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(hx, ly, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.arc(hx, ly, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(hx, ly, 6, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // Zamboni snow/scuff overlay (in Zamboni mode)
  if (sim.mode === "skills_zamboni" && sim.zamGrid) {
    const cellW = sim.iceW / sim.zamCols;
    const cellH = sim.iceH / sim.zamRows;
    for (let row = 0; row < sim.zamRows; row++) {
      for (let col = 0; col < sim.zamCols; col++) {
        const state = sim.zamGrid[row * sim.zamCols + col];
        const cx = sim.rinkLeft + col * cellW;
        const cy = sim.rinkTop + row * cellH;
        if (state === 1) {
          ctx.fillStyle = "rgba(218, 232, 245, 0.72)";
          ctx.fillRect(cx, cy, cellW + 1, cellH + 1);
          ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx + 4, cy + 5);
          ctx.lineTo(cx + cellW - 5, cy + cellH - 6);
          ctx.stroke();
        } else if (state === 2) {
          ctx.fillStyle = "rgba(186, 230, 253, 0.25)";
          ctx.fillRect(cx, cy, cellW + 1, cellH + 1);
        }
      }
    }
  }

  // Goal lines (red)
  ctx.strokeStyle = "rgba(212, 32, 39, 0.72)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sim.leftGoalX, sim.rinkTop); ctx.lineTo(sim.leftGoalX, sim.rinkBottom);
  ctx.moveTo(sim.rightGoalX, sim.rinkTop); ctx.lineTo(sim.rightGoalX, sim.rinkBottom);
  ctx.stroke();

  // Blue lines
  ctx.strokeStyle = "rgba(27, 94, 184, 0.78)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(sim.blueLeftX, sim.rinkTop); ctx.lineTo(sim.blueLeftX, sim.rinkBottom);
  ctx.moveTo(sim.blueRightX, sim.rinkTop); ctx.lineTo(sim.blueRightX, sim.rinkBottom);
  ctx.stroke();

  // Center red line
  ctx.strokeStyle = "rgba(212, 32, 39, 0.80)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(sim.centerX, sim.rinkTop); ctx.lineTo(sim.centerX, sim.rinkBottom);
  ctx.stroke();

  // Center ice circle + Hillsborough Hogs emblem
  ctx.fillStyle = "rgba(20, 22, 27, 0.08)";
  ctx.beginPath();
  ctx.arc(sim.centerX, sim.centerY, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(27, 94, 184, 0.65)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "rgba(20, 22, 27, 0.34)";
  ctx.font = "900 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(sim.rink.isHogsHome ? "HOGS" : sim.rink.opponent.shortName, sim.centerX, sim.centerY + 6);

  // Faceoff circles
  const dots = [
    [sim.leftGoalX + 125, sim.centerY - 140],
    [sim.leftGoalX + 125, sim.centerY + 140],
    [sim.rightGoalX - 125, sim.centerY - 140],
    [sim.rightGoalX - 125, sim.centerY + 140],
  ];
  for (const [dx, dy] of dots) {
    ctx.strokeStyle = "rgba(212, 32, 39, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(dx, dy, 54, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(212, 32, 39, 0.72)";
    ctx.beginPath(); ctx.arc(dx, dy, 5, 0, Math.PI * 2); ctx.fill();
  }

  // Goal creases
  ctx.fillStyle = "rgba(56, 189, 248, 0.30)";
  ctx.strokeStyle = "rgba(212, 32, 39, 0.72)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sim.leftGoalX, sim.centerY, 44, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.beginPath();
  ctx.arc(sim.rightGoalX, sim.centerY, 44, Math.PI * 0.5, Math.PI * 1.5);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.restore();

  // Crisp inner white board outline
  roundRectPath(ctx, sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH, r.cornerRadius);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.stroke();
}

function drawChampionshipBanners(ctx, sim) {
  const startX = sim.rinkLeft + 120;
  const y = sim.rinkTop - 98;
  sim.banners.slice(-4).forEach((b, i) => {
    const bx = startX + i * 86;
    ctx.fillStyle = "#14161b";
    ctx.fillRect(bx, y, 70, 44);
    ctx.strokeStyle = "#d42027";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, y, 70, 44);
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CHAMPS", bx + 35, y + 17);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 8px sans-serif";
    ctx.fillText(`S${b.seasonNumber} ${b.year || ""}`, bx + 35, y + 32);
  });
}

function drawNet(ctx, goalX, cy, halfH, depth, side) {
  const x0 = side === "left" ? goalX - depth : goalX;
  const w = depth;
  const y0 = cy - halfH;
  const h = halfH * 2;

  // Mesh fill
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.fillRect(x0, y0, w, h);

  // Mesh grid
  ctx.strokeStyle = "rgba(100, 116, 139, 0.45)";
  ctx.lineWidth = 1;
  for (let gx = x0 + 6; gx < x0 + w; gx += 7) {
    ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx, y0 + h); ctx.stroke();
  }
  for (let gy = y0 + 6; gy < y0 + h; gy += 7) {
    ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x0 + w, gy); ctx.stroke();
  }

  // Red steel frame (back + sides)
  ctx.strokeStyle = "#d42027";
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (side === "left") {
    ctx.moveTo(goalX, y0);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0, y0 + h);
    ctx.lineTo(goalX, y0 + h);
  } else {
    ctx.moveTo(goalX, y0);
    ctx.lineTo(x0 + w, y0);
    ctx.lineTo(x0 + w, y0 + h);
    ctx.lineTo(goalX, y0 + h);
  }
  ctx.stroke();

  // Goal posts
  ctx.fillStyle = "#b91c1c";
  ctx.beginPath(); ctx.arc(goalX, y0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(goalX, y0 + h, 4.5, 0, Math.PI * 2); ctx.fill();
}

// =========================================================================
// SKATERS — FULL VISUAL IDENTITY (SIZE TIERS, HELMETS, PONYTAILS, RED PANTS)
// =========================================================================
export function drawSkater(ctx, sim, s) {
  const isHogs = s.team === "hogs";
  const kit = isHogs ? sim.hogsKit : sim.oppKit;
  const r = s.radius;
  const isControlled = s.id === sim.controlledId;
  const build = s.build || 1.0;

  // Base sprite draw size: 58px * build gives crisp ~50-67px upright 16-bit skaters on the rink
  const drawSize = Math.round(58 * build);
  const footY = 10 * build; // anchor skates just below (s.x, s.y)

  // Stable horizontal facing (avoid flickering when skating purely vertically)
  if (Math.abs(s.dirX) > 0.08) {
    s._facing = s.dirX < 0 ? -1 : 1;
  }
  const facing = s._facing ?? (isHogs ? 1 : -1);

  ctx.save();
  ctx.translate(s.x, s.y);

  // Controlled skater ground ring (perspective ellipse under skates) + stamina bar
  if (isControlled && sim.mode !== "skills_zamboni") {
    ctx.strokeStyle = s.blueSparkActive ? "#38bdf8" : "#facc15";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, footY - 2, r + 5, (r + 5) * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Stamina bar under skates
    const bw = 32;
    const bh = 4;
    const barY = footY + (r + 5) * 0.46 + 4;
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(-bw * 0.5, barY, bw, bh);
    ctx.fillStyle = s.stamina < 0.25 ? "#ef4444" : s.stamina < 0.55 ? "#f59e0b" : "#22c55e";
    ctx.fillRect(-bw * 0.5, barY, bw * Math.max(0, Math.min(1, s.stamina)), bh);
  }

  // #47 Benjamin blue-line spark aura (ONLY on the blue line!)
  if (s.blueSparkActive) {
    const pulse = Math.sin(sim.elapsed * 22) * 2.5;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.88)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, footY - 2, r + 9 + pulse, (r + 9 + pulse) * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // On-fire streak aura (2+ consecutive goals)
  if (s.onFire) {
    const pulse = Math.cos(sim.elapsed * 18) * 2.2;
    ctx.strokeStyle = "rgba(249, 115, 22, 0.90)";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, footY - 2, r + 8 + pulse, (r + 8 + pulse) * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hit / bump stun ring flash
  if (s.stunTimer > 0) {
    ctx.strokeStyle = "rgba(254, 240, 138, 0.90)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, footY - 2, r + 4, (r + 4) * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle ice ground shadow beneath skates
  ctx.fillStyle = "rgba(15, 23, 42, 0.24)";
  ctx.beginPath();
  ctx.ellipse(0, footY - 1, r * 0.98, r * 0.40, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pick cached 16-bit pixel-art sprite frame
  const pantsColor = isHogs ? (s.pants === "red" ? "#d42027" : "#14161b") : kit.pants;
  const helmetColor = isHogs ? (s.helmet || "#181a20") : kit.helmet;
  const spriteOpts = {
    jersey: kit.jersey,
    shoulder: kit.shoulder,
    trim: kit.trim,
    pants: pantsColor,
    helmet: helmetColor,
    socks: kit.socks,
    sockBand: kit.sockBand,
    ponytail: isHogs ? (s.ponytail || null) : null,
    shield: isHogs ? (s.shield || "cage") : "cage",
  };

  let frameCanvas;
  const safeElapsed = Number.isFinite(sim.elapsed) && sim.elapsed > 0 ? sim.elapsed : 0;
  if (s.role === "goalie") {
    const frames = getGoalieFrames(spriteOpts);
    const gIdx = Math.floor(safeElapsed * 2.5) % frames.length;
    frameCanvas = frames[gIdx] || frames[0];
  } else {
    const frames = getSkaterFrames(spriteOpts);
    const speed = Math.hypot(s.vx || 0, s.vy || 0);
    const safePhase = Number.isFinite(s.stridePhase) ? s.stridePhase : 0;
    const fIdx = speed > 18 ? (Math.floor(safePhase * 1.45) & 3) : 0;
    frameCanvas = frames[fIdx] || frames[0];
  }

  // Draw crisp 16-bit pixel-art sprite with imageSmoothingEnabled = false
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (facing < 0) ctx.scale(-1, 1);
  if (s.stunTimer > 0 && Math.floor((sim.elapsed || 0) * 24) % 2 === 0) {
    ctx.globalAlpha = 0.72;
  }
  // Align sprite center X (~28/64) and skate bottom (~60/64) to (0, footY)
  const dx = -drawSize * (28 / 64);
  const dy = footY - drawSize * (60 / 64);
  ctx.drawImage(frameCanvas, dx, dy, drawSize, drawSize);
  ctx.restore();

  ctx.restore();

  // Readable jersey number above helmet (with round lineJoin to prevent miter spikes!)
  ctx.save();
  ctx.font = `900 ${Math.round(10.5 * Math.max(0.88, build))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.lineWidth = 3;
  const isLightJersey = kit.jersey === "#f5f7fa" || kit.jersey === "#f7faff" || kit.jersey === "#fbfbfc" || kit.jersey === "#f8f6ec" || kit.jersey === "#fdf7fb" || kit.jersey === "#fafbfc";
  ctx.strokeStyle = isLightJersey ? "rgba(15, 23, 42, 0.85)" : "rgba(0, 0, 0, 0.88)";
  const numY = s.y + footY - drawSize * 0.94;
  ctx.strokeText(String(s.number), s.x, numY);
  ctx.fillStyle = isLightJersey ? "#ffffff" : (kit.numberColor || "#ffffff");
  ctx.fillText(String(s.number), s.x, numY);
  ctx.restore();
}

function drawPuckTrail(ctx, puck) {
  for (const t of puck.trail) {
    const alpha = Math.max(0, t.ttl / 0.24);
    if (t.hadouken) {
      // Street Fighter 2 hadouken-style blue energy wave!
      ctx.fillStyle = `rgba(56, 189, 248, ${alpha * 0.72})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 11 * alpha + 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(15, 23, 42, ${alpha * 0.28})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 4 * alpha + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPuck(ctx, puck) {
  if (puck.hadouken) {
    ctx.save();
    ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
    ctx.beginPath();
    ctx.arc(puck.x, puck.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = "#090b10";
  ctx.beginPath();
  ctx.arc(puck.x, puck.y, puck.r, 0, Math.PI * 2);
  ctx.fill();
}

// =========================================================================
// CONES & ZAMBONI RENDERING
// =========================================================================
function drawCones(ctx, sim) {
  sim.cones.forEach((c, idx) => {
    const isNext = idx === sim.conesNextIdx;
    if (isNext) {
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r + 7 + Math.sin(sim.elapsed * 8) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = c.cleared ? "rgba(34, 197, 94, 0.45)" : "#f97316";
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(c.id), c.x, c.y);
  });
}

function drawZamboniTunnelAndMachine(ctx, sim) {
  const z = sim.zamboni;
  const doorCenterX = sim.rinkLeft + 150;
  const doorY = sim.rinkBottom;
  const doorW = 68;

  // Tunnel floor behind bottom boards
  ctx.fillStyle = "#334155";
  ctx.fillRect(doorCenterX - doorW * 0.6, doorY + 2, doorW * 1.2, 68);

  // Double rink doors (close smoothly once Zamboni drives onto the ice)
  const swing = z.doorOpen * (Math.PI * 0.48);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 6;
  // Left leaf
  ctx.beginPath();
  ctx.moveTo(doorCenterX - doorW * 0.5, doorY);
  ctx.lineTo(
    doorCenterX - doorW * 0.5 + Math.cos(swing) * (doorW * 0.5),
    doorY + Math.sin(swing) * (doorW * 0.5)
  );
  ctx.stroke();
  // Right leaf
  ctx.beginPath();
  ctx.moveTo(doorCenterX + doorW * 0.5, doorY);
  ctx.lineTo(
    doorCenterX + doorW * 0.5 - Math.cos(swing) * (doorW * 0.5),
    doorY + Math.sin(swing) * (doorW * 0.5)
  );
  ctx.stroke();

  // Zamboni machine body
  ctx.save();
  ctx.translate(z.x, z.y);
  ctx.rotate(z.angle);

  // Shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.fillRect(-z.length * 0.5 + 3, -z.width * 0.5 + 4, z.length, z.width);

  // Rear conditioner blade
  ctx.fillStyle = "#475569";
  ctx.fillRect(-z.length * 0.5 - 6, -z.width * 0.56, 10, z.width * 1.12);

  // Main Hogs-themed white/black/red chassis
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-z.length * 0.5, -z.width * 0.5, z.length, z.width);
  ctx.strokeStyle = "#14161b";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-z.length * 0.5, -z.width * 0.5, z.length, z.width);

  // Red side racing stripes
  ctx.fillStyle = "#d42027";
  ctx.fillRect(-z.length * 0.45, -z.width * 0.46, z.length * 0.9, 5);
  ctx.fillRect(-z.length * 0.45, z.width * 0.46 - 5, z.length * 0.9, 5);

  // Driver cab at rear
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-z.length * 0.42, -z.width * 0.28, 16, z.width * 0.56);

  // Selected player's jersey number painted prominently on the hood!
  ctx.save();
  ctx.translate(8, 0);
  ctx.rotate(Math.PI * 0.5);
  ctx.fillStyle = "#14161b";
  ctx.font = "900 18px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`#${z.jerseyNumber}`, 0, 0);
  ctx.restore();

  ctx.restore();
}

function drawBubbles(ctx, sim) {
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const b of sim.crowdBubbles) {
    const alpha = Math.min(1, b.ttl * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    const w = ctx.measureText(b.text).width + 18;
    roundRectPath(ctx, b.x - w * 0.5, b.y - 12, w, 24, 10);
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.fillText(b.text, b.x, b.y);
    ctx.restore();
  }

  ctx.font = "italic bold 11px sans-serif";
  for (const y of sim.benchYells) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.82, y.ttl);
    ctx.fillStyle = "#facc15";
    ctx.fillText(y.text, y.x, y.y);
    ctx.restore();
  }
}
