import { getSkaterSheet, getGoalieFrames } from "./sprites.js";

// Hogs Five — Vertical (North-South) NHL '95 Zoomed Canvas 2D Renderer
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

export function drawGame(ctx, canvas, sim) {
  const cw = canvas.width;
  const ch = canvas.height;
  ctx.save();
  ctx.fillStyle = "#10141c";
  ctx.fillRect(0, 0, cw, ch);

  const dpr = window.devicePixelRatio || 1;
  const viewW = cw / dpr;
  const viewH = ch / dpr;

  // Vertical NHL '95 Zoomed Camera:
  // Portrait mobile fits the full rink width + side boards comfortably while scrolling up/down the ice!
  // Desktop shows a crisp zoomed-in vertical NHL '95 action view scrolling north-south!
  let zoom;
  if (viewW < 640) {
    zoom = Math.max(0.56, Math.min(0.86, viewW / (sim.iceW + 105)));
  } else {
    zoom = Math.max(1.04, Math.min(1.28, viewH / 680));
  }

  if (sim.phase === "shootout" || sim.mode === "skills_shootout") {
    zoom *= 0.92;
  } else if (sim.mode === "skills_zamboni") {
    zoom *= 0.90;
  }

  const cam = sim.getClampedCamera ? sim.getClampedCamera(viewW, viewH, zoom) : sim.cam;

  ctx.scale(dpr, dpr);
  ctx.translate(viewW * 0.5, viewH * 0.5);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);

  // 1. Arena architecture & exterior details (unique per venue, vertical orientation)
  drawArenaExterior(ctx, sim);

  // 2. Ice sheet, faded vertical curling lanes (Wake Forest), Zamboni snow grid, lines, center logo
  drawIceSheet(ctx, sim);

  // 3. Championship banners (hanging at Hogs home rink / north rafters)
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

  // 5. Vertical Nets (top net faces DOWN, bottom net faces UP)
  if (sim.mode !== "skills_zamboni") {
    drawNet(ctx, sim.centerX, sim.topGoalY, sim.netHalfW, sim.netDepth, "top");
    drawNet(ctx, sim.centerX, sim.botGoalY, sim.netHalfW, sim.netDepth, "bottom");
  }

  // 6. Skaters & Puck (Y-sorted for isometric depth)
  if (sim.puck) {
    drawPuckTrail(ctx, sim.puck);
  }
  const visibleSkaters = sim.skaters
    .filter((s) => !(sim.phase === "shootout" && !s.activeInShootout))
    .sort((a, b) => a.y - b.y);
  for (const s of visibleSkaters) {
    drawSkater(ctx, sim, s);
  }
  if (sim.puck) {
    drawPuck(ctx, sim.puck);
  }

  // 7. Sparks (blue line energy, hits, goals, cones, snow spray)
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
// WOOD PANELING HELPER (CARY & GARNER ICE HOUSES)
// =========================================================================
function drawWoodPanelingWalls(ctx, x0, y0, w0, h0, thickness, fullFill = false) {
  if (fullFill) {
    const grad = ctx.createLinearGradient(x0, y0, x0 + w0, y0);
    grad.addColorStop(0, "#b8844c");
    grad.addColorStop(0.5, "#a9743f");
    grad.addColorStop(1, "#9a6635");
    ctx.fillStyle = grad;
    ctx.fillRect(x0, y0, w0, h0);

    ctx.strokeStyle = "rgba(92, 56, 24, 0.42)";
    ctx.lineWidth = 1.6;
    for (let px = x0; px < x0 + w0; px += 22) {
      ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y0 + h0); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(74, 44, 18, 0.55)";
    ctx.lineWidth = 3;
    ctx.strokeRect(x0 + 18, y0 + 18, w0 - 36, h0 - 36);
    return;
  }

  ctx.fillStyle = "#b5824d";
  ctx.fillRect(x0, y0, w0, thickness);
  ctx.fillRect(x0, y0 + h0 - thickness, w0, thickness);
  ctx.fillRect(x0, y0, thickness, h0);
  ctx.fillRect(x0 + w0 - thickness, y0, thickness, h0);

  ctx.strokeStyle = "#7c5025";
  ctx.lineWidth = 1.8;
  for (let px = x0; px < x0 + w0; px += 22) {
    ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y0 + thickness); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px, y0 + h0 - thickness); ctx.lineTo(px, y0 + h0); ctx.stroke();
  }
  for (let py = y0; py < y0 + h0; py += 22) {
    ctx.beginPath(); ctx.moveTo(x0, py); ctx.lineTo(x0 + thickness, py); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0 + w0 - thickness, py); ctx.lineTo(x0 + w0, py); ctx.stroke();
  }
}

// =========================================================================
// ALL 9 VENUES (10 TEAMS) — VERTICAL NORTH-SOUTH ARCHITECTURE
// =========================================================================
function drawArenaExterior(ctx, sim) {
  const r = sim.rink;
  const pad = 175;
  const x0 = sim.rinkLeft - pad;
  const y0 = sim.rinkTop - pad;
  const w0 = sim.iceW + pad * 2;
  const h0 = sim.iceH + pad * 2;

  ctx.fillStyle = r.wallColor || "#e8edf3";
  ctx.fillRect(x0, y0, w0, h0);

  if (r.id === "garner" || r.woodPanelingEverywhere) {
    drawWoodPanelingWalls(ctx, x0, y0, w0, h0, 48, true);
  } else if (r.id === "cary" || r.woodPaneling) {
    drawWoodPanelingWalls(ctx, x0, y0, w0, h0, 46, false);
  }

  // --- 1. ORANGE COUNTY SPORTSPLEX (HOGS HOME) ---
  if (r.id === "sportsplex") {
    // Metal bleachers along left (west) side
    ctx.fillStyle = "#9aa4b2";
    ctx.fillRect(sim.rinkLeft - 118, sim.rinkTop + 80, 78, sim.iceH - 160);
    ctx.strokeStyle = "#647080";
    ctx.lineWidth = 2;
    for (let bx = sim.rinkLeft - 110; bx < sim.rinkLeft - 42; bx += 14) {
      ctx.beginPath(); ctx.moveTo(bx, sim.rinkTop + 80); ctx.lineTo(bx, sim.rinkBottom - 80); ctx.stroke();
    }
    // Team benches + scorer along right (east) side
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 245, 52, 165); // Away bench (top half)
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 80, 52, 165);  // Hogs bench (bottom half)
    ctx.fillStyle = "#334155";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 58, 56, 116);  // Scorer box
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("AWAY", sim.rinkRight + 42, sim.centerY - 158);
    ctx.fillText("SCORER", sim.rinkRight + 44, sim.centerY + 3);
    ctx.fillText("HOGS", sim.rinkRight + 42, sim.centerY + 166);

    // 3 wooden parent benches at south (bottom) end
    for (let i = 0; i < 3; i++) {
      const bx = sim.rinkLeft + 34 + i * 165;
      const by = sim.rinkBottom + 36;
      ctx.fillStyle = "#a6713f";
      ctx.fillRect(bx, by, 132, 24);
      ctx.strokeStyle = "#6e4621";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, 132, 24);
      const colors = ["#d42027", "#1e293b", "#334155", "#64748b", "#b91c1c"];
      for (let p = 0; p < 5; p++) {
        ctx.fillStyle = colors[(i * 3 + p) % colors.length];
        ctx.beginPath();
        ctx.arc(bx + 18 + p * 24, by + 12, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Overlooking glass gym gallery at north (top) end
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(sim.centerX - 220, sim.rinkTop - 116, 440, 62);
    ctx.fillStyle = "rgba(147, 197, 253, 0.32)";
    ctx.fillRect(sim.centerX - 210, sim.rinkTop - 62, 420, 12);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 11px sans-serif";
    ctx.fillText("SPORTSPLEX — OVERLOOKING GYM", sim.centerX, sim.rinkTop - 80);
  }

  // --- 2. CARY ICE HOUSE (SHORTER 187x81 + WOOD PANELING + HEX BOOTH + SNACK BAR) ---
  if (r.id === "cary") {
    // Hexagonal 3-window scorer booth on left side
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
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 8px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SCORER", hx, hy + 3);

    // Snack bar door in bottom third of left wall
    const doorY = sim.rinkTop + sim.iceH * 0.72;
    ctx.fillStyle = "#7c2d12";
    ctx.fillRect(sim.rinkLeft - 118, doorY, 34, 66);
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 2;
    ctx.strokeRect(sim.rinkLeft - 118, doorY, 34, 66);
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 9px sans-serif";
    ctx.fillText("SNACK", sim.rinkLeft - 101, doorY + 29);
    ctx.fillText("BAR", sim.rinkLeft - 101, doorY + 42);

    // Tall black chairs along north wall
    for (let cx = sim.rinkLeft + 65; cx < sim.rinkRight - 65; cx += 48) {
      ctx.fillStyle = "#111827";
      ctx.beginPath(); ctx.arc(cx, sim.rinkTop - 34, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#4b5563"; ctx.lineWidth = 2; ctx.stroke();
    }
    // Team benches along right side
    ctx.fillStyle = "#292524";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 210, 44, 160);
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 50, 44, 160);
  }

  // --- 3. GARNER ICE HOUSE (WOOD PANELING EVERYWHERE + NORTH BLEACHERS) ---
  if (r.id === "garner") {
    ctx.fillStyle = "#64748b";
    ctx.fillRect(sim.rinkLeft + 44, sim.rinkTop - 104, sim.iceW - 88, 64);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    for (let by = sim.rinkTop - 94; by < sim.rinkTop - 42; by += 14) {
      ctx.beginPath(); ctx.moveTo(sim.rinkLeft + 44, by); ctx.lineTo(sim.rinkRight - 44, by); ctx.stroke();
    }
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("GARNER ICE HOUSE — NORTH BLEACHERS", sim.centerX, sim.rinkTop - 112);

    // Left standing room
    ctx.fillStyle = "rgba(41, 24, 12, 0.36)";
    ctx.fillRect(sim.rinkLeft - 94, sim.rinkTop + 110, 58, sim.iceH - 220);
    ctx.strokeStyle = "#5c3818"; ctx.lineWidth = 2;
    ctx.strokeRect(sim.rinkLeft - 94, sim.rinkTop + 110, 58, sim.iceH - 220);
    ctx.fillStyle = "#fef3c7";
    ctx.fillText("STAND", sim.rinkLeft - 65, sim.centerY);

    // Wood-trimmed benches on right side
    ctx.fillStyle = "#451a03";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 220, 46, 170);
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 50, 46, 170);
  }

  // --- 4. POLAR ICE RALEIGH (OLYMPIC 200x100 WIDE SHEET) ---
  if (r.id === "raleigh") {
    ctx.fillStyle = "#b07d4b";
    ctx.fillRect(sim.rinkLeft - 116, sim.rinkTop + 80, 82, sim.iceH - 160);
    ctx.strokeStyle = "#6e4621";
    ctx.lineWidth = 2;
    for (let bx = sim.rinkLeft - 108; bx < sim.rinkLeft - 36; bx += 16) {
      ctx.beginPath(); ctx.moveTo(bx, sim.rinkTop + 80); ctx.lineTo(bx, sim.rinkBottom - 80); ctx.stroke();
    }
    ctx.fillStyle = "#3b1754";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 230, 48, 175);
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 55, 48, 175);
    ctx.fillStyle = "#3b1754";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("POLAR ICE RALEIGH — OLYMPIC 200×100", sim.centerX, sim.rinkTop - 44);
  }

  // --- 5. POLAR ICE WAKE FOREST (CURLING LANES) ---
  if (r.id === "wakeforest") {
    ctx.fillStyle = "#334155";
    ctx.fillRect(sim.rinkLeft + 60, sim.rinkTop - 84, sim.iceW - 120, 44);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("POLAR ICE WAKE FOREST", sim.centerX, sim.rinkTop - 58);
    ctx.fillStyle = "#003667";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 215, 46, 165);
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 50, 46, 165);
  }

  // --- 6. LANE ARENA (RED RINK + RED BENCHES + RAISED ORGAN + SOUTH RESTAURANT VIEWING!) ---
  if (r.id === "invisalign") {
    ctx.fillStyle = "#52181f";
    ctx.fillRect(sim.rinkLeft - 148, sim.rinkTop - 148, sim.iceW + 296, sim.iceH + 296);

    // Large RED bleachers along left (west) side
    ctx.fillStyle = "#b91c1c";
    ctx.fillRect(sim.rinkLeft - 128, sim.rinkTop + 130, 90, sim.iceH - 220);
    ctx.strokeStyle = "#7f1d1d";
    ctx.lineWidth = 2;
    for (let bx = sim.rinkLeft - 118; bx < sim.rinkLeft - 40; bx += 16) {
      ctx.beginPath(); ctx.moveTo(bx, sim.rinkTop + 130); ctx.lineTo(bx, sim.rinkBottom - 90); ctx.stroke();
    }

    // RED team bench seating along right (east) side
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 235, 50, 185);
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 50, 50, 185);
    ctx.strokeStyle = "#7f1d1d"; ctx.lineWidth = 2.5;
    ctx.strokeRect(sim.rinkRight + 16, sim.centerY - 235, 50, 185);
    ctx.strokeRect(sim.rinkRight + 16, sim.centerY + 50, 50, 185);
    ctx.fillStyle = "#fca5a5";
    ctx.fillRect(sim.rinkRight + 24, sim.centerY - 228, 7, 171);
    ctx.fillRect(sim.rinkRight + 24, sim.centerY + 57, 7, 171);

    // RAISED ORGAN AREA at north-left corner
    const ox = sim.rinkLeft - 114;
    const oy = sim.rinkTop - 94;
    ctx.save();
    ctx.fillStyle = "#7f1d1d";
    ctx.fillRect(ox - 10, oy - 8, 118, 88);
    ctx.strokeStyle = "#fca5a5"; ctx.lineWidth = 2.5;
    ctx.strokeRect(ox - 10, oy - 8, 118, 88);
    for (let p = 0; p < 7; p++) {
      ctx.fillStyle = p % 2 === 0 ? "#fcd34d" : "#f59e0b";
      ctx.fillRect(ox + 10 + p * 12, oy - 2, 7, 20 - Math.abs(p - 3) * 3);
    }
    ctx.translate(ox + 8, oy + 16);
    ctx.fillStyle = "#5c3419";
    ctx.beginPath();
    ctx.moveTo(0, 18); ctx.lineTo(36, 0); ctx.lineTo(84, 16); ctx.lineTo(48, 34); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#3e2210";
    ctx.beginPath();
    ctx.moveTo(0, 18); ctx.lineTo(48, 34); ctx.lineTo(48, 52); ctx.lineTo(0, 36); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#784421";
    ctx.beginPath();
    ctx.moveTo(48, 34); ctx.lineTo(84, 16); ctx.lineTo(84, 34); ctx.lineTo(48, 52); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    for (let k = 0; k < 10; k++) {
      ctx.fillRect(14 + k * 4.0, 21 + k * 1.1, 3.0, 5.5);
    }
    ctx.restore();
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("RAISED ORGAN", ox + 49, oy + 92);

    // RESTAURANT VIEWING AREA TO THE SOUTH (bottom glass behind Hogs end!)
    const restX = sim.rinkLeft + 20;
    const restY = sim.rinkBottom + 24;
    const restW = sim.iceW - 40;
    const restH = 98;
    const rGrad = ctx.createLinearGradient(restX, restY, restX, restY + restH);
    rGrad.addColorStop(0, "#451a03");
    rGrad.addColorStop(1, "#291006");
    ctx.fillStyle = rGrad;
    ctx.fillRect(restX, restY, restW, restH);
    ctx.fillStyle = "rgba(186, 230, 253, 0.36)";
    ctx.fillRect(restX + 8, restY + 3, restW - 16, 12);
    ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2;
    ctx.strokeRect(restX, restY, restW, restH);
    ctx.fillStyle = "#92400e";
    ctx.fillRect(restX + 16, restY + 18, restW - 32, 12);
    for (let t = 0; t < 4; t++) {
      const tx = restX + 68 + t * ((restW - 136) / 3);
      const ty = restY + 62;
      ctx.fillStyle = "#d97706";
      ctx.beginPath(); ctx.arc(tx, ty, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fef3c7"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = "#dc2626";
      for (const [cx, cy] of [[tx - 19, ty], [tx + 19, ty], [tx, ty - 17]]) {
        ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 10.5px sans-serif";
    ctx.fillText("SOUTH RESTAURANT VIEWING GALLERY", sim.centerX, restY + 91);
  }

  // --- 7. GREENSBORO ICE HOUSE (TRIAD STORM — VIEWING MEZZANINE) ---
  if (r.id === "greensboro") {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(sim.rinkLeft + 36, sim.rinkTop - 114, sim.iceW - 72, 68);
    ctx.fillStyle = "rgba(255, 201, 64, 0.25)";
    ctx.fillRect(sim.rinkLeft + 44, sim.rinkTop - 56, sim.iceW - 88, 10);
    ctx.strokeStyle = "#e31836"; ctx.lineWidth = 2.5;
    ctx.strokeRect(sim.rinkLeft + 36, sim.rinkTop - 114, sim.iceW - 72, 68);
    ctx.fillStyle = "#fef08a";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("GREENSBORO — VIEWING MEZZANINE", sim.centerX, sim.rinkTop - 75);

    ctx.fillStyle = "#231f20";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 220, 48, 170);
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 50, 48, 170);
    ctx.fillStyle = "#ffc940";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 220, 5, 170);
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 50, 5, 170);
  }

  // --- 8. CAROLINA ICEZONE (JR. PIRATES — COMPACT 170x75 SHEET) ---
  if (r.id === "greenville") {
    ctx.fillStyle = "#312442";
    ctx.fillRect(sim.rinkLeft - 106, sim.rinkTop + 100, 70, sim.iceH - 200);
    ctx.strokeStyle = "#f5b73e"; ctx.lineWidth = 2;
    ctx.strokeRect(sim.rinkLeft - 106, sim.rinkTop + 100, 70, sim.iceH - 200);
    ctx.fillStyle = "#f5b73e";
    ctx.font = "bold 10.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CAROLINA ICEZONE — 170×75 COMPACT", sim.centerX, sim.rinkTop - 44);

    ctx.fillStyle = "#18141f";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 195, 44, 150);
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 45, 44, 150);
    ctx.strokeStyle = "#724c9f"; ctx.lineWidth = 2;
    ctx.strokeRect(sim.rinkRight + 16, sim.centerY - 195, 44, 150);
    ctx.strokeRect(sim.rinkRight + 16, sim.centerY + 45, 44, 150);
  }

  // --- 9. EXTREME ICE CENTER (QUEEN CITY ROYALS — BLACK & GOLD + PUDDLE VIEW) ---
  if (r.id === "charlotte") {
    ctx.fillStyle = "#14161b";
    ctx.fillRect(sim.rinkLeft + 34, sim.rinkTop - 108, sim.iceW - 68, 62);
    ctx.strokeStyle = "#e5b73b"; ctx.lineWidth = 2.5;
    ctx.strokeRect(sim.rinkLeft + 34, sim.rinkTop - 108, sim.iceW - 68, 62);
    ctx.fillStyle = "#f8e396";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXTREME ICE CENTER — QUEEN CITY ROYALS", sim.centerX, sim.rinkTop - 72);

    // "THE PUDDLE" mini-rink glass view at south-left
    ctx.fillStyle = "#dbeafe";
    ctx.fillRect(sim.rinkLeft + 20, sim.rinkBottom + 26, 200, 72);
    ctx.strokeStyle = "#e5b73b"; ctx.lineWidth = 2.5;
    ctx.strokeRect(sim.rinkLeft + 20, sim.rinkBottom + 26, 200, 72);
    ctx.fillStyle = "#1e3a8a";
    ctx.font = "bold 10px sans-serif";
    ctx.fillText("THE PUDDLE MINI-RINK", sim.rinkLeft + 120, sim.rinkBottom + 66);

    ctx.fillStyle = "#14161b";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 220, 48, 170);
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 50, 48, 170);
    ctx.fillStyle = "#e5b73b";
    ctx.fillRect(sim.rinkRight + 16, sim.centerY - 220, 5, 170);
    ctx.fillRect(sim.rinkRight + 16, sim.centerY + 50, 5, 170);
  }
}

function drawIceSheet(ctx, sim) {
  const r = sim.rink;
  // Outer board rim
  roundRectPath(ctx, sim.rinkLeft - 11, sim.rinkTop - 11, sim.iceW + 22, sim.iceH + 22, r.cornerRadius + 9);
  ctx.fillStyle = r.rimColor || "#1b5eb8";
  ctx.fill();

  ctx.save();
  roundRectPath(ctx, sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH, r.cornerRadius);
  ctx.fillStyle = r.iceTint || "#eaf5ff";
  ctx.fill();
  ctx.clip();

  // Subtle rink ice sheen gradient
  const iceGrad = ctx.createLinearGradient(sim.rinkLeft, sim.rinkTop, sim.rinkRight, sim.rinkTop);
  iceGrad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  iceGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.0)");
  iceGrad.addColorStop(1, "rgba(186, 230, 253, 0.14)");
  ctx.fillStyle = iceGrad;
  ctx.fillRect(sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH);

  // Wake Forest Ice House: faded VERTICAL curling lanes & houses painted subtly beneath the hockey ice!
  if (r.hasCurlingLanes) {
    ctx.save();
    ctx.globalAlpha = 0.21;
    const laneXs = [
      sim.rinkLeft + sim.iceW * 0.20,
      sim.rinkLeft + sim.iceW * 0.40,
      sim.rinkLeft + sim.iceW * 0.60,
      sim.rinkLeft + sim.iceW * 0.80,
    ];
    for (const lx of laneXs) {
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(lx, sim.rinkTop); ctx.lineTo(lx, sim.rinkBottom); ctx.stroke();

      // Hog lines
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      for (const hogY of [sim.rinkTop + 300, sim.rinkBottom - 300]) {
        ctx.beginPath(); ctx.moveTo(lx - 44, hogY); ctx.lineTo(lx + 44, hogY); ctx.stroke();
      }

      // Curling houses at north & south ends of each vertical lane
      for (const hy of [sim.rinkTop + 175, sim.rinkBottom - 175]) {
        ctx.fillStyle = "#2563eb";
        ctx.beginPath(); ctx.arc(lx, hy, 36, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(lx, hy, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.arc(lx, hy, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(lx, hy, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // Zamboni snowy/scuffed vs freshly resurfaced glossy pixel-textured ice!
  if (sim.mode === "skills_zamboni" && sim.zamGrid) {
    const cellW = sim.iceW / sim.zamCols;
    const cellH = sim.iceH / sim.zamRows;
    for (let row = 0; row < sim.zamRows; row++) {
      for (let col = 0; col < sim.zamCols; col++) {
        const state = sim.zamGrid[row * sim.zamCols + col];
        const cx = sim.rinkLeft + col * cellW;
        const cy = sim.rinkTop + row * cellH;
        if (state === 1) {
          const checker = (row + col) & 1;
          ctx.fillStyle = checker ? "rgba(241, 245, 249, 0.86)" : "rgba(226, 232, 240, 0.84)";
          ctx.fillRect(cx, cy, cellW + 0.8, cellH + 0.8);
          ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
          ctx.fillRect(cx + ((col * 7) % 9) + 2, cy + ((row * 5) % 8) + 2, 4, 3);
          ctx.fillRect(cx + cellW - 9, cy + cellH - 8, 3, 3);
          ctx.strokeStyle = "rgba(100, 116, 139, 0.34)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx + 3, cy + 4);
          ctx.lineTo(cx + cellW - 4, cy + cellH - 5);
          ctx.stroke();
        } else if (state === 2) {
          ctx.fillStyle = "rgba(125, 211, 252, 0.24)";
          ctx.fillRect(cx, cy, cellW + 0.8, cellH + 0.8);
          if (((row + col) & 3) === 0) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
            ctx.fillRect(cx + 3, cy + 3, cellW * 0.45, 2.5);
          }
        }
      }
    }
  }

  // Horizontal Goal Lines (red, north & south ends)
  ctx.strokeStyle = "rgba(212, 32, 39, 0.74)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sim.rinkLeft, sim.topGoalY); ctx.lineTo(sim.rinkRight, sim.topGoalY);
  ctx.moveTo(sim.rinkLeft, sim.botGoalY); ctx.lineTo(sim.rinkRight, sim.botGoalY);
  ctx.stroke();

  // Horizontal Blue Lines
  ctx.strokeStyle = "rgba(27, 94, 184, 0.80)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(sim.rinkLeft, sim.blueTopY); ctx.lineTo(sim.rinkRight, sim.blueTopY);
  ctx.moveTo(sim.rinkLeft, sim.blueBotY); ctx.lineTo(sim.rinkRight, sim.blueBotY);
  ctx.stroke();

  // Horizontal Center Red Line
  ctx.strokeStyle = "rgba(212, 32, 39, 0.82)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(sim.rinkLeft, sim.centerY); ctx.lineTo(sim.rinkRight, sim.centerY);
  ctx.stroke();

  // Center ice circle + venue club emblem
  ctx.fillStyle = r.isRedRink ? "rgba(200, 29, 37, 0.12)" : "rgba(20, 22, 27, 0.08)";
  ctx.beginPath();
  ctx.arc(sim.centerX, sim.centerY, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = r.isRedRink ? "rgba(200, 29, 37, 0.72)" : "rgba(27, 94, 184, 0.68)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = r.isRedRink ? "rgba(185, 28, 28, 0.42)" : "rgba(20, 22, 27, 0.36)";
  ctx.font = "900 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(sim.rink.isHogsHome ? "HOGS" : sim.rink.opponent.shortName, sim.centerX, sim.centerY + 6);

  if (r.isOlympic) {
    ctx.fillStyle = "rgba(109, 42, 142, 0.28)";
    ctx.font = "bold 11px sans-serif";
    ctx.fillText("OLYMPIC 200×100 SHEET", sim.centerX, sim.rinkTop + 26);
  } else if (r.isCompactSheet) {
    ctx.fillStyle = "rgba(114, 76, 159, 0.34)";
    ctx.font = "bold 11px sans-serif";
    ctx.fillText("COMPACT 170×75 SHEET", sim.centerX, sim.rinkTop + 26);
  }

  // 4 Zone Faceoff Circles (symmetrical left/right of centerX at north & south zones)
  const dotOffX = Math.round(sim.iceW * 0.26);
  const dots = [
    [sim.centerX - dotOffX, sim.topGoalY + 125],
    [sim.centerX + dotOffX, sim.topGoalY + 125],
    [sim.centerX - dotOffX, sim.botGoalY - 125],
    [sim.centerX + dotOffX, sim.botGoalY - 125],
  ];
  for (const [dx, dy] of dots) {
    ctx.strokeStyle = "rgba(212, 32, 39, 0.46)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(dx, dy, 54, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(212, 32, 39, 0.74)";
    ctx.beginPath(); ctx.arc(dx, dy, 5, 0, Math.PI * 2); ctx.fill();
  }

  // Vertical Goal Creases (top crease opens DOWN, bottom crease opens UP)
  ctx.fillStyle = "rgba(56, 189, 248, 0.32)";
  ctx.strokeStyle = "rgba(212, 32, 39, 0.74)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sim.centerX, sim.topGoalY, 44, 0, Math.PI);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.beginPath();
  ctx.arc(sim.centerX, sim.botGoalY, 44, Math.PI, Math.PI * 2);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.restore();

  // Crisp inner white board outline
  roundRectPath(ctx, sim.rinkLeft, sim.rinkTop, sim.iceW, sim.iceH, r.cornerRadius);
  ctx.strokeStyle = r.isRedRink ? "#fef2f2" : "#ffffff";
  ctx.lineWidth = 4.5;
  ctx.stroke();
}

function drawChampionshipBanners(ctx, sim) {
  const startX = sim.rinkLeft + 36;
  const y = sim.rinkTop - 98;
  sim.banners.slice(-4).forEach((b, i) => {
    const bx = startX + i * 82;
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

// Vertical hockey nets: "top" opens DOWN toward center ice; "bottom" opens UP toward center ice
function drawNet(ctx, cx, goalY, halfW, depth, side) {
  const x0 = cx - halfW;
  const w = halfW * 2;
  const y0 = side === "top" ? goalY - depth : goalY;
  const h = depth;

  ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
  ctx.fillRect(x0, y0, w, h);

  ctx.strokeStyle = "rgba(100, 116, 139, 0.45)";
  ctx.lineWidth = 1;
  for (let gx = x0 + 6; gx < x0 + w; gx += 7) {
    ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx, y0 + h); ctx.stroke();
  }
  for (let gy = y0 + 6; gy < y0 + h; gy += 7) {
    ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x0 + w, gy); ctx.stroke();
  }

  ctx.strokeStyle = "#d42027";
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (side === "top") {
    ctx.moveTo(x0, goalY);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0 + w, y0);
    ctx.lineTo(x0 + w, goalY);
  } else {
    ctx.moveTo(x0, goalY);
    ctx.lineTo(x0, y0 + h);
    ctx.lineTo(x0 + w, y0 + h);
    ctx.lineTo(x0 + w, goalY);
  }
  ctx.stroke();

  // Goal posts on the goal line
  ctx.fillStyle = "#b91c1c";
  ctx.beginPath(); ctx.arc(x0, goalY, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x0 + w, goalY, 4.5, 0, Math.PI * 2); ctx.fill();
}

// =========================================================================
// SKATERS & GOALIES — HD CEL-SHADED SPRITES + FULL PER-PLAYER CUSTOMIZATION
// =========================================================================
export function drawSkater(ctx, sim, s) {
  const isHogs = s.team === "hogs";
  const kit = isHogs ? sim.hogsKit : sim.oppKit;
  const r = s.radius;
  const isControlled = s.id === sim.controlledId;
  const build = s.build || 1.0;

  const drawSize = Math.round((s.role === "goalie" ? 78 : 74) * build);
  const footY = 12 * build;

  if (Math.abs(s.dirX) > 0.12) {
    s._facing = s.dirX < 0 ? -1 : 1;
  }
  const facing = s._facing ?? (isHogs ? 1 : -1);

  ctx.save();
  ctx.translate(s.x, s.y);

  if (isControlled && sim.mode !== "skills_zamboni") {
    ctx.strokeStyle = s.blueSparkActive ? "#38bdf8" : "#facc15";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, footY - 2, r + 6, (r + 6) * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();

    const bw = 34;
    const bh = 4;
    const barY = footY + (r + 6) * 0.45 + 4;
    ctx.fillStyle = "rgba(15, 23, 42, 0.80)";
    ctx.fillRect(-bw * 0.5, barY, bw, bh);
    ctx.fillStyle = s.stamina < 0.25 ? "#ef4444" : s.stamina < 0.55 ? "#f59e0b" : "#22c55e";
    ctx.fillRect(-bw * 0.5, barY, bw * Math.max(0, Math.min(1, s.stamina)), bh);
  }

  if (s.blueSparkActive) {
    const pulse = Math.sin(sim.elapsed * 22) * 2.5;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.90)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, footY - 2, r + 10 + pulse, (r + 10 + pulse) * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (s.onFire) {
    const pulse = Math.cos(sim.elapsed * 18) * 2.2;
    ctx.strokeStyle = "rgba(249, 115, 22, 0.90)";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, footY - 2, r + 9 + pulse, (r + 9 + pulse) * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (s.stunTimer > 0) {
    ctx.strokeStyle = "rgba(254, 240, 138, 0.90)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, footY - 2, r + 4, (r + 4) * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(15, 23, 42, 0.24)";
  ctx.beginPath();
  ctx.ellipse(0, footY - 1, r * 1.04, r * 0.40, 0, 0, Math.PI * 2);
  ctx.fill();

  const pantsColor = isHogs ? (s.pants === "red" ? "#d42027" : "#14161b") : kit.pants;
  const helmetColor = isHogs ? (s.helmet || "#181a20") : kit.helmet;
  const spriteOpts = {
    jersey: kit.jersey,
    shoulder: kit.shoulder,
    trim: kit.trim,
    pants: pantsColor,
    helmet: helmetColor,
    ponytail: isHogs ? (s.ponytail || null) : null,
    shield: isHogs ? (s.shield || "cage") : "cage",
  };

  let frameCanvas = null;
  let flipX = false;

  if (s.role === "goalie") {
    const frames = getGoalieFrames(spriteOpts);
    if (frames) {
      let gIdx = 0;
      if (s.goalieAnimTimer > 0) {
        if (s.goalieAnim === "butterfly") gIdx = 1;
        else if (s.goalieAnim === "glove") gIdx = 2;
        else if (s.goalieAnim === "padkick") gIdx = 3;
      } else if (sim.puck && Math.abs(sim.puck.y - s.y) < 150 && Math.hypot(sim.puck.vx, sim.puck.vy) > 280) {
        gIdx = 1;
      }
      frameCanvas = frames[gIdx] || frames[0];
    }
    flipX = sim.puck ? sim.puck.x < s.x : false;
  } else {
    let sheetName = "skating";
    let fIdx = 0;

    if (s.animAction === "celly" && s.animTimer > 0) {
      sheetName = "actions";
      fIdx = 3;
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
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (flipX) ctx.scale(-1, 1);
    if (s.stunTimer > 0 && Math.floor((sim.elapsed || 0) * 24) % 2 === 0) {
      ctx.globalAlpha = 0.72;
    }
    const dx = -drawSize * 0.5;
    const dy = footY - drawSize * (184 / 192);
    ctx.drawImage(frameCanvas, dx, dy, drawSize, drawSize);
    ctx.restore();
  } else {
    ctx.fillStyle = kit.jersey;
    ctx.beginPath();
    ctx.arc(0, -8, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  ctx.save();
  const numFontSize = Math.round(11 * Math.max(0.88, build));
  ctx.font = `900 ${numFontSize}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.lineWidth = 3.2;
  const numY = s.y + footY - drawSize * 0.96;
  ctx.strokeStyle = "rgba(10, 14, 22, 0.92)";
  ctx.strokeText(String(s.number), s.x, numY);
  ctx.fillStyle = isHogs ? "#ffffff" : "#fef08a";
  ctx.fillText(String(s.number), s.x, numY);
  ctx.restore();
}

function drawPuckTrail(ctx, puck) {
  for (const t of puck.trail) {
    const alpha = Math.max(0, t.ttl / 0.24);
    if (t.hadouken) {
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
  const doorY = sim.rinkBottom;
  const doorW = 68;

  ctx.fillStyle = "#334155";
  ctx.fillRect(doorCenterX - doorW * 0.6, doorY + 2, doorW * 1.2, 68);

  const swing = z.doorOpen * (Math.PI * 0.48);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(doorCenterX - doorW * 0.5, doorY);
  ctx.lineTo(
    doorCenterX - doorW * 0.5 + Math.cos(swing) * (doorW * 0.5),
    doorY + Math.sin(swing) * (doorW * 0.5)
  );
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(doorCenterX + doorW * 0.5, doorY);
  ctx.lineTo(
    doorCenterX + doorW * 0.5 - Math.cos(swing) * (doorW * 0.5),
    doorY + Math.sin(swing) * (doorW * 0.5)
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
  ctx.fillRect(-hl - 15, -hw - 5, 10, z.width + 10);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-hl - 15, -hw - 5, 10, z.width + 10);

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

function drawBubbles(ctx, sim) {
  ctx.font = "bold 11.5px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const b of sim.crowdBubbles) {
    const alpha = Math.min(1, b.ttl * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    const w = ctx.measureText(b.text).width + 20;
    roundRectPath(ctx, b.x - w * 0.5, b.y - 12, w, 24, 11);
    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.fillText(b.text, b.x, b.y);
    ctx.restore();
  }

  ctx.font = "italic bold 11.5px sans-serif";
  for (const y of sim.benchYells) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.92, y.ttl);
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeText(y.text, y.x, y.y);
    ctx.fillStyle = "#facc15";
    ctx.fillText(y.text, y.x, y.y);
    ctx.restore();
  }
}
