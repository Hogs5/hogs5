// Hogs Five — HD-35 start screen art (Artsy Concept 3 "Sportsplex Jumbotron & Crease")
// Decorative background canvas only: arena rafters, spotlighted ice, rink lines,
// red goal net + blue crease, crossed taped sticks, flying puck, and Coach's
// Playbook dry-erase diagrams. All interactive UI stays in real DOM elements.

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

function drawHandX(ctx, cx, cy, size, color, width, rng, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  const h = size / 2;
  const j = () => (rng() - 0.5) * size * 0.16;
  ctx.beginPath();
  ctx.moveTo(cx - h + j(), cy - h + j());
  ctx.quadraticCurveTo(cx + j(), cy + j(), cx + h + j(), cy + h + j());
  ctx.moveTo(cx + h + j(), cy - h + j());
  ctx.quadraticCurveTo(cx + j(), cy + j(), cx - h + j(), cy + h + j());
  ctx.stroke();
  ctx.restore();
}

function drawHandO(ctx, cx, cy, r, color, width, rng, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  const steps = 26;
  for (let i = 0; i <= steps + 3; i++) {
    const a = -0.4 + (i / steps) * Math.PI * 2.12;
    const rr = r * (1 + (rng() - 0.5) * 0.08);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * 0.94;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawArrowHead(ctx, x, y, angle, size, color, width, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-size, -size * 0.62);
  ctx.lineTo(0, 0);
  ctx.lineTo(-size, size * 0.62);
  ctx.stroke();
  ctx.restore();
}

function drawBreakoutArrow(ctx, pts, color, width, dashed, rng, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (dashed) ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  const prev = pts[pts.length - 2];
  const ang = Math.atan2(last[1] - prev[1], last[0] - prev[0]);
  drawArrowHead(ctx, last[0], last[1], ang, 8.5, color, width, alpha);
  ctx.restore();
}

function drawSkateSquiggle(ctx, x1, y1, x2, y2, color, width, amp, waves, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  ctx.beginPath();
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const off = Math.sin(t * Math.PI * 2 * waves) * amp * (0.6 + 0.4 * t);
    const px = x1 + dx * t + nx * off;
    const py = y1 + dy * t + ny * off;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCrossedSticks(ctx, cx, cy, scale) {
  const darkOutline = "#14161B";
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  function drawOneStick(flip) {
    ctx.save();
    ctx.scale(flip, 1);
    ctx.rotate(-0.62);

    ctx.save();
    ctx.translate(2, 4);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.roundRect(-5, -108, 10, 178, 3);
    ctx.fill();
    ctx.restore();

    const shaftGrad = ctx.createLinearGradient(-5, 0, 5, 0);
    shaftGrad.addColorStop(0, "#B87A3D");
    shaftGrad.addColorStop(0.45, "#E2B279");
    shaftGrad.addColorStop(1, "#9B622B");
    ctx.fillStyle = shaftGrad;
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-5.5, -108, 11, 175, 2.5);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(110, 62, 22, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, -92); ctx.lineTo(-2, 58);
    ctx.moveTo(2.2, -88); ctx.lineTo(2.2, 60);
    ctx.stroke();

    ctx.fillStyle = "#CF072C";
    ctx.fillRect(-4.3, -46, 8.6, 16);
    ctx.fillStyle = "#F7F9F8";
    ctx.fillRect(-4.3, -30, 8.6, 4);
    ctx.fillStyle = "#14161B";
    ctx.fillRect(-4.3, -26, 8.6, 4);

    ctx.fillStyle = "#F4EFE4";
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-7, -112, 14, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-6, -105, 12, 26, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(20,22,27,0.22)";
    ctx.lineWidth = 1;
    for (let ty = -101; ty <= -82; ty += 5) {
      ctx.beginPath(); ctx.moveTo(-5, ty); ctx.lineTo(5, ty + 2); ctx.stroke();
    }

    ctx.fillStyle = "#1E222B";
    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-5.5, 62);
    ctx.lineTo(5.5, 62);
    ctx.quadraticCurveTo(8, 74, 24, 76);
    ctx.lineTo(50, 74);
    ctx.quadraticCurveTo(58, 74, 58, 82);
    ctx.quadraticCurveTo(58, 90, 48, 91);
    ctx.lineTo(14, 92);
    ctx.quadraticCurveTo(-4, 92, -6, 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#F4EFE4";
    ctx.fillRect(10, 71, 39, 23);
    ctx.strokeStyle = "rgba(20,22,27,0.28)";
    ctx.lineWidth = 1.6;
    for (let tx = 13; tx <= 47; tx += 6) {
      ctx.beginPath(); ctx.moveTo(tx, 71); ctx.lineTo(tx - 3, 94); ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = darkOutline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-5.5, 62);
    ctx.lineTo(5.5, 62);
    ctx.quadraticCurveTo(8, 74, 24, 76);
    ctx.lineTo(50, 74);
    ctx.quadraticCurveTo(58, 74, 58, 82);
    ctx.quadraticCurveTo(58, 90, 48, 91);
    ctx.lineTo(14, 92);
    ctx.quadraticCurveTo(-4, 92, -6, 76);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  drawOneStick(1);
  drawOneStick(-1);
  ctx.restore();
}

function drawFlyingPuck(ctx, x, y, scale, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const g1 = ctx.createLinearGradient(-72, 0, -6, 0);
  g1.addColorStop(0, "rgba(207,7,44,0)");
  g1.addColorStop(1, "#CF072C");
  ctx.fillStyle = g1;
  ctx.beginPath();
  ctx.moveTo(-74, -5); ctx.lineTo(-4, -9); ctx.lineTo(-4, 9); ctx.lineTo(-74, 4);
  ctx.closePath();
  ctx.fill();

  const g2 = ctx.createLinearGradient(-56, 0, -4, 0);
  g2.addColorStop(0, "rgba(255,212,0,0)");
  g2.addColorStop(1, "#FFD400");
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.moveTo(-58, -2); ctx.lineTo(-4, -4.5); ctx.lineTo(-4, 4.5); ctx.lineTo(-58, 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  const dots = [[-36, -12, 2.3], [-48, 9, 1.8], [-22, 13, 2.6], [-56, -8, 1.5], [-16, -13, 2.0]];
  for (const d of dots) {
    ctx.beginPath(); ctx.arc(d[0], d[1], d[2], 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = "#0B0D12";
  ctx.strokeStyle = "#F7F9F8";
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(0, 4, 15, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#181C24";
  ctx.fillRect(-15, -3, 30, 7);
  ctx.fillStyle = "#2A303D";
  ctx.strokeStyle = "#0B0D12";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(0, -3, 15, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(-2, -4.5, 9, 3.2, 0, Math.PI * 1.05, Math.PI * 1.85); ctx.stroke();
  ctx.restore();
}

// Goal mouth at (cx, cy); net hangs upward (toward the rafters), crease below.
function drawGoalNet(ctx, cx, cy, w, h) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = "rgba(59, 130, 246, 0.24)";
  ctx.strokeStyle = "#D7263D";
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, w * 0.68, 0, Math.PI, false); ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, 0);
  ctx.lineTo(-w * 0.42, -h);
  ctx.quadraticCurveTo(0, -h * 1.15, w * 0.42, -h);
  ctx.lineTo(w * 0.5, 0);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
  ctx.lineWidth = 1.25;
  for (let x = -w; x <= w; x += 8) {
    ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x + h * 0.9, -h * 1.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x - h * 0.9, -h * 1.3); ctx.stroke();
  }
  ctx.restore();

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const frame = () => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, 1); ctx.lineTo(-w * 0.42, -h); ctx.quadraticCurveTo(0, -h * 1.15, w * 0.42, -h); ctx.lineTo(w * 0.5, 1);
    ctx.stroke();
  };
  ctx.strokeStyle = "#14161B"; ctx.lineWidth = 6.5; frame();
  ctx.strokeStyle = "#CF072C"; ctx.lineWidth = 3.8; frame();

  ctx.fillStyle = "#CF072C";
  ctx.strokeStyle = "#14161B";
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(-w * 0.5, 1, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(w * 0.5, 1, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function rectOf(el, base) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, cx: r.left - base.left + r.width / 2, cy: r.top - base.top + r.height / 2, bottom: r.bottom - base.top, right: r.right - base.left };
}

export function drawStartScreen() {
  // HD-36: the splash cover (#screen-splash) shares the Concept 3 art with #screen-menu.
  drawCoverScreen("screen-menu", "start-bg-canvas", "start-jumbo", "start-crest");
  drawCoverScreen("screen-splash", "splash-bg-canvas", "splash-jumbo", "splash-crest");
}

function drawCoverScreen(screenId, canvasId, jumboId, crestId) {
  const screen = document.getElementById(screenId);
  const canvas = document.getElementById(canvasId);
  if (!screen || !canvas || !screen.classList.contains("screen-active")) return;
  const base = screen.getBoundingClientRect();
  const W = Math.round(base.width), H = Math.round(base.height);
  if (!W || !H) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const desktop = window.matchMedia("(min-width: 900px)").matches;
  const jumbo = rectOf(document.getElementById(jumboId), base);
  const crestEl = document.getElementById(crestId);
  const crest = rectOf(crestEl, base);
  const menu = rectOf(screen.querySelector(".start-menu"), base);
  const rng = mulberry32(30303);

  // Where the dark rafters end and the ice begins.
  let splitY;
  if (desktop) splitY = Math.round(H * 0.37);
  else splitY = Math.round((jumbo ? jumbo.bottom : H * 0.3) + 14);

  // Arena rafters
  const topBg = ctx.createLinearGradient(0, 0, 0, splitY);
  topBg.addColorStop(0, "#090C12"); topBg.addColorStop(1, "#141B29");
  ctx.fillStyle = topBg; ctx.fillRect(0, 0, W, splitY + 1);
  ctx.strokeStyle = "rgba(148, 163, 184, 0.16)"; ctx.lineWidth = 2;
  const trussH = Math.min(42, splitY * 0.3);
  for (let tx = -20; tx < W + 40; tx += 44) {
    ctx.beginPath(); ctx.moveTo(tx, 0); ctx.lineTo(tx + 22, trussH); ctx.lineTo(tx + 44, 0); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, trussH); ctx.lineTo(W, trussH); ctx.stroke();

  // Spotlighted ice
  const iceGrad = ctx.createRadialGradient(W * 0.5, splitY + 90, 20, W * 0.5, H * 0.72, Math.max(W, H) * 0.7);
  iceGrad.addColorStop(0, "#FFFFFF"); iceGrad.addColorStop(0.55, "#EEF5FA"); iceGrad.addColorStop(1, "#D6E6F2");
  ctx.fillStyle = iceGrad; ctx.fillRect(0, splitY, W, H - splitY);
  const spots = desktop ? [W * 0.14, W * 0.42] : [W * 0.25, W * 0.75];
  for (const sx of spots) {
    const cone = ctx.createRadialGradient(sx, splitY + 60, 8, sx, splitY + 110, desktop ? 260 : 140);
    cone.addColorStop(0, "rgba(255, 248, 220, 0.26)"); cone.addColorStop(1, "rgba(255, 248, 220, 0)");
    ctx.fillStyle = cone; ctx.fillRect(0, splitY, W, H - splitY);
  }
  // Boards stripe: blue / gold / black
  ctx.fillStyle = "#1F5FBF"; ctx.fillRect(0, splitY - 5, W, 6);
  ctx.fillStyle = "#FFD400"; ctx.fillRect(0, splitY + 1, W, 4);
  ctx.fillStyle = "#14161B"; ctx.fillRect(0, splitY + 5, W, 2);

  // Scuffs
  ctx.strokeStyle = "rgba(100, 116, 139, 0.18)"; ctx.lineWidth = 1;
  for (let i = 0; i < (desktop ? 60 : 34); i++) {
    const sx = rng() * W, sy = splitY + 18 + rng() * (H - splitY - 24), len = 16 + rng() * 38;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + len, sy + (rng() - 0.5) * 14); ctx.stroke();
  }

  // Rink lines: red goal line across the net mouth, blue line lower down
  const cs = crest ? crest.w / 96 : 1; // scale relative to Artsy's 96px crest
  const crestCx = crest ? crest.cx : W * 0.5;
  const crestTop = crest ? crest.y : splitY + 60;
  const crestCy = crest ? crest.cy : crestTop + 48;
  const goalY = crestTop + 7 * cs;
  ctx.fillStyle = "rgba(215, 38, 61, 0.42)";
  ctx.fillRect(0, goalY - 1.75, desktop ? W * 0.56 : W, 3.5);

  let blueY;
  if (desktop) blueY = Math.round(H * 0.9);
  else if (screenId === "screen-splash") blueY = menu ? Math.round(menu.bottom + 14) : Math.round(H * 0.8); // HD-36: below the caption
  else blueY = menu ? Math.round(menu.y + (menu.h > 0 ? 76 : 70)) : Math.round(H * 0.66);
  ctx.fillStyle = "rgba(31, 95, 191, 0.25)";
  ctx.fillRect(0, blueY, desktop ? W * 0.56 : W, 6);

  // Goal net + crease behind the crest
  drawGoalNet(ctx, crestCx, goalY, 92 * cs, 34 * cs);

  // Coach's Playbook diagrams
  const RED = "#D7263D", BLUE = "#1F5FBF", BLACK = "#14161B";
  const splash = screenId === "screen-splash";
  if (!desktop && splash) {
    // HD-36: splash has a single START GAME tape + caption, so keep the side
    // diagrams in the open ice below the caption instead of beside the tape.
    const left = 26, right = W - 26;
    const menuTop = menu ? menu.y : H * 0.55;
    const menuBot = menu ? menu.bottom : H - 20;
    drawHandX(ctx, left + 24, goalY + 33 * cs, 18, RED, 3.0, rng, 0.84);
    drawHandX(ctx, right - 24, goalY + 39 * cs, 18, RED, 3.0, rng, 0.84);
    drawHandO(ctx, left + 38, goalY + 97 * cs, 10, BLUE, 2.8, rng, 0.82);
    drawHandO(ctx, right - 36, goalY + 99 * cs, 10, BLUE, 2.8, rng, 0.82);
    drawBreakoutArrow(ctx, [[left + 2, menuTop - 8], [left - 2, menuTop - 40], [left + 18, goalY + 53 * cs]], RED, 2.8, false, rng, 0.78);
    drawBreakoutArrow(ctx, [[left + 50, goalY + 95 * cs], [W * 0.48, goalY + 79 * cs], [right - 52, goalY + 45 * cs]], BLUE, 2.5, true, rng, 0.74);
    drawSkateSquiggle(ctx, right - 6, menuTop - 8, right - 20, goalY + 117 * cs, BLACK, 2.5, 6, 2.5, 0.72);
    const lowTop = menuBot + 22, lowBot = H - 22;
    if (lowBot - lowTop > 50) {
      const ly = (lowTop + lowBot) / 2;
      drawHandX(ctx, W * 0.14, ly - 14, 15, BLACK, 2.5, rng, 0.66);
      drawHandO(ctx, W * 0.86, ly + 12, 9, BLUE, 2.5, rng, 0.66);
      drawBreakoutArrow(ctx, [[W * 0.2, lowBot - 4], [W * 0.36, ly + 10], [W * 0.5, ly - 12]], BLUE, 2.4, true, rng, 0.62);
      drawSkateSquiggle(ctx, W * 0.66, lowBot - 2, W * 0.72, lowTop + 4, RED, 2.4, 5.5, 3, 0.62);
    }
  } else if (!desktop) {
    const left = 26, right = W - 26;
    const menuTop = menu ? menu.y : H * 0.55;
    const menuBot = menu ? menu.bottom : H - 20;
    drawHandX(ctx, left + 24, goalY + 33 * cs, 18, RED, 3.0, rng, 0.84);
    drawHandX(ctx, right - 24, goalY + 39 * cs, 18, RED, 3.0, rng, 0.84);
    drawHandO(ctx, left + 38, goalY + 97 * cs, 10, BLUE, 2.8, rng, 0.82);
    drawHandO(ctx, right - 36, goalY + 99 * cs, 10, BLUE, 2.8, rng, 0.82);
    drawBreakoutArrow(ctx, [[left + 2, menuTop + 68], [left - 2, menuTop - 6], [left + 18, goalY + 53 * cs]], RED, 2.8, false, rng, 0.78);
    drawBreakoutArrow(ctx, [[left + 50, goalY + 95 * cs], [W * 0.48, goalY + 79 * cs], [right - 52, goalY + 45 * cs]], BLUE, 2.5, true, rng, 0.74);
    drawSkateSquiggle(ctx, right - 6, menuTop + 68, right - 20, goalY + 117 * cs, BLACK, 2.5, 6, 2.5, 0.72);
    // Side margins beside the tape stack
    const midY = (menuTop + menuBot) / 2;
    drawHandX(ctx, 15, midY - 26, 13, BLACK, 2.5, rng, 0.7);
    drawHandO(ctx, W - 15, midY - 20, 8, BLUE, 2.5, rng, 0.7);
    drawBreakoutArrow(ctx, [[17, Math.min(H - 12, menuBot + 40)], [9, menuBot - 26], [14, midY - 6]], BLUE, 2.4, true, rng, 0.66);
    drawSkateSquiggle(ctx, W - 15, Math.min(H - 12, menuBot + 40), W - 15, midY, RED, 2.4, 5.5, 3, 0.66);
  } else {
    const L = W * 0.56;
    drawHandX(ctx, L * 0.14, goalY + 26 * cs, 18, RED, 2.8, rng, 0.84);
    drawHandO(ctx, L * 0.17, goalY + 124 * cs, 10, BLUE, 2.8, rng, 0.82);
    drawHandX(ctx, L * 0.85, goalY + 36 * cs, 18, BLACK, 2.6, rng, 0.78);
    drawHandO(ctx, L * 0.84, goalY + 128 * cs, 10, BLUE, 2.8, rng, 0.82);
    drawBreakoutArrow(ctx, [[L * 0.17, goalY + 108 * cs], [L * 0.09, goalY + 68 * cs], [L * 0.13, goalY + 42 * cs]], RED, 2.6, false, rng, 0.78);
    drawBreakoutArrow(ctx, [[L * 0.21, goalY + 124 * cs], [L * 0.51, goalY + 146 * cs], [L * 0.8, goalY + 130 * cs]], BLUE, 2.5, true, rng, 0.76);
    drawSkateSquiggle(ctx, L * 0.84, goalY + 112 * cs, L * 0.85, goalY + 56 * cs, BLACK, 2.5, 6, 2.5, 0.74);
    // Right column margins around the menu stack
    if (menu) {
      drawHandO(ctx, W - 26, menu.y + 20, 9, BLUE, 2.5, rng, 0.6);
      drawSkateSquiggle(ctx, W - 30, menu.bottom + 10, W - 24, menu.y + menu.h * 0.55, RED, 2.3, 5, 2.5, 0.55);
      drawHandX(ctx, L + 18, menu.bottom - 10, 12, BLACK, 2.4, rng, 0.55);
    }
  }

  // Crossed taped sticks (behind crest), flying puck
  drawCrossedSticks(ctx, crestCx, crestCy + 2 * cs, 0.68 * cs);
  if (!desktop) drawFlyingPuck(ctx, crestCx + 101 * cs, crestCy + 40 * cs, 0.88 * cs, -0.26);
  else drawFlyingPuck(ctx, crestCx + 100 * cs, crestCy + 36 * cs, 0.84 * cs, -0.24);
}

export function initStartScreen() {
  let raf = 0;
  const schedule = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => drawStartScreen());
  };
  window.addEventListener("resize", schedule);
  window.addEventListener("orientationchange", schedule);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  for (const cid of ["start-crest", "splash-crest"]) {
    const crest = document.getElementById(cid);
    if (crest && !crest.complete) crest.addEventListener("load", schedule);
  }
  return schedule;
}
