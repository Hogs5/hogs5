// Hogs Five — 16-bit / GBA Pixel-Art Sprite Engine
// 100% programmatic low-res offscreen pixel-art sprites rendered with nearest-neighbor scaling
// (imageSmoothingEnabled = false). Zero AI cel-shaded sprite sheets!
// Preserves all per-player customizations: size tiers, helmets, fishbowls, 7-shade HAIR_PALETTE,
// ponytails, #26 Hawkins red pants, #75 Logan custom Hogs goalie mask, plus seated bench players
// and bleacher spectators in matching 16-bit GBA pixel art.

import { HAIR_PALETTE } from "./data.js";

// =========================================================================
// INSTANT READY API (no external PNG sprite sheets to load)
// =========================================================================
export function preloadSprites() {
  return Promise.resolve();
}

export function areSpritesReady() {
  return true;
}

// =========================================================================
// 16-BIT COLOR SHADING & PIXEL GRID HELPERS
// =========================================================================
const OUTLINE = "#0e1118";

function hexToRgb(hex) {
  const h = (hex || "#14161b").replace("#", "");
  const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [20, 22, 27];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

// Returns { hi, base, sh } 3-tone 16-bit pixel palette for any hex color
function makeTone(hex) {
  const [r, g, b] = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum < 0.14) {
    // Near-black (e.g., Hogs black sweaters/helmets/pants) — crisp cool slate highlights
    return {
      hi: rgbToHex(r + 44, g + 48, b + 58),
      base: rgbToHex(r + 12, g + 14, b + 18),
      sh: rgbToHex(Math.max(8, r - 6), Math.max(10, g - 6), Math.max(14, b - 4)),
    };
  }
  if (lum > 0.86) {
    // Near-white (e.g., away jerseys, white helmets, goalie pads) — crisp ice-blue shadow
    return {
      hi: "#ffffff",
      base: rgbToHex(Math.min(252, r), Math.min(252, g), Math.min(255, b)),
      sh: rgbToHex(r - 56, g - 48, b - 34),
    };
  }
  return {
    hi: rgbToHex(r + 46, g + 46, b + 46),
    base: rgbToHex(r, g, b),
    sh: rgbToHex(r * 0.62, g * 0.62, b * 0.66),
  };
}

function getHairColors(hairKey) {
  return HAIR_PALETTE[hairKey] || HAIR_PALETTE.brown;
}

class PixelCanvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.grid = new Array(w * h).fill(null);
  }

  px(x, y, col) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    this.grid[iy * this.w + ix] = col;
  }

  get(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return null;
    return this.grid[y * this.w + x];
  }

  rect(x, y, w, h, col) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.px(x + dx, y + dy, col);
      }
    }
  }

  hline(x, y, len, col) {
    for (let dx = 0; dx < len; dx++) this.px(x + dx, y, col);
  }

  vline(x, y, len, col) {
    for (let dy = 0; dy < len; dy++) this.px(x, y + dy, col);
  }

  line(x0, y0, x1, y1, col) {
    let ix0 = Math.round(x0), iy0 = Math.round(y0);
    const ix1 = Math.round(x1), iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0), dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      this.px(ix0, iy0, col);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx) { err += dx; iy0 += sy; }
    }
  }

  // Adds crisp 1px dark GBA outline around all filled pixels
  addOutline(outlineColor = OUTLINE) {
    const copy = this.grid.slice();
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (copy[y * this.w + x] !== null) continue;
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < this.w && ny >= 0 && ny < this.h && copy[ny * this.w + nx] !== null) {
            this.grid[y * this.w + x] = outlineColor;
            break;
          }
        }
      }
    }
  }

  toCanvas() {
    const c = document.createElement("canvas");
    c.width = this.w;
    c.height = this.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const col = this.grid[y * this.w + x];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return c;
  }
}

// =========================================================================
// 16-BIT GBA ON-ICE SKATER SPRITES (32x32, FACING LEFT BY DEFAULT)
// =========================================================================
const skaterCache = new Map();

function drawSkaterHead(g, hx, hy, opts, bounce = 0) {
  const helm = makeTone(opts.helmet || "#181a20");
  const hair = getHairColors(opts.hair);
  const skinHi = "#fbd3b0";
  const skinBase = "#eab286";
  const skinSh = "#c5865d";

  // Ponytail flowing behind helmet (to the right since skater faces left)
  if (opts.ponytail === "long") {
    const py = hy + 3 + bounce;
    g.px(hx + 7, py, "#e2e8f0"); // hair tie
    g.rect(hx + 8, py, 3, 2, hair.base);
    g.px(hx + 9, py, hair.highlight);
    g.rect(hx + 10, py + 2, 2, 3, hair.base);
    g.px(hx + 11, py + 2, hair.highlight);
    g.rect(hx + 10, py + 5, 2, 2, hair.shadow);
    g.px(hx + 11, py + 6, hair.base);
  } else if (opts.ponytail === "short") {
    const py = hy + 3 + bounce;
    g.px(hx + 7, py, "#e2e8f0");
    g.rect(hx + 8, py, 2, 2, hair.base);
    g.px(hx + 9, py, hair.highlight);
    g.px(hx + 9, py + 2, hair.shadow);
  }

  // Hair peeking under back & side of helmet
  g.rect(hx + 5, hy + 4, 2, 3, hair.base);
  g.px(hx + 6, hy + 4, hair.highlight);
  g.px(hx + 5, hy + 6, hair.shadow);
  g.px(hx + 4, hy + 4, hair.shadow);

  // Face (3/4 left profile)
  g.rect(hx + 1, hy + 4, 4, 4, skinBase);
  g.vline(hx + 1, hy + 4, 3, skinHi);
  g.px(hx + 4, hy + 7, skinSh);
  g.px(hx + 2, hy + 5, "#0e1118"); // crisp expressive pixel eye

  // Helmet dome (3-tone shaded GBA profile)
  g.hline(hx + 2, hy, 4, helm.hi);
  g.hline(hx + 1, hy + 1, 6, helm.base);
  g.hline(hx + 2, hy + 1, 2, helm.hi); // specular shine
  g.hline(hx + 1, hy + 2, 6, helm.base);
  g.px(hx + 6, hy + 2, helm.sh);
  g.hline(hx + 1, hy + 3, 6, helm.sh);
  g.px(hx + 1, hy + 3, helm.base); // front visor rim
  // Ear guard
  g.rect(hx + 5, hy + 3, 2, 2, helm.sh);

  // Shield: polycarbonate fishbowl vs steel wire cage
  if (opts.shield === "fishbowl") {
    // Translucent ice-blue bubble shield + crisp white specular glint
    g.vline(hx, hy + 4, 4, "#38bdf8");
    g.px(hx + 1, hy + 4, "#e0f2fe"); // bright glint
    g.px(hx + 1, hy + 5, "#bae6fd");
    g.px(hx + 2, hy + 4, "#bae6fd");
    g.hline(hx + 1, hy + 7, 3, "#7dd3fc");
    g.px(hx + 3, hy + 6, "#bae6fd");
  } else {
    // Wire cage bars across lower face
    g.px(hx, hy + 5, "#94a3b8");
    g.px(hx, hy + 6, "#64748b");
    g.px(hx + 1, hy + 6, "#94a3b8");
    g.px(hx + 2, hy + 6, "#64748b");
    g.px(hx + 1, hy + 7, "#475569");
    g.px(hx + 2, hy + 7, "#94a3b8");
  }
}

function drawSkateBoot(g, sx, sy, sockTone, trimTone) {
  // Hockey sock with team trim stripe
  g.rect(sx, sy - 4, 3, 4, sockTone.base);
  g.vline(sx, sy - 4, 4, sockTone.hi);
  g.hline(sx, sy - 2, 3, trimTone.base);
  // Crisp skate boot with white laces & silver steel blade holder
  g.rect(sx - 1, sy, 4, 2, "#1e2430");
  g.px(sx, sy, "#f8fafc"); // white lace pixel
  g.px(sx - 1, sy + 1, "#334155"); // toe cap
  g.hline(sx - 1, sy + 2, 4, "#e2e8f0"); // silver steel blade
  g.px(sx + 2, sy + 2, "#94a3b8");
}

function drawHockeyStick(g, x0, y0, x1, y1, bladeDirX = -1, tapedWhite = true) {
  // Wooden / composite shaft with subtle highlight
  g.line(x0, y0, x1, y1, "#a67546");
  g.line(x0, y0 - 1, x1, y1 - 1, "#7c5128");
  // Taped blade on ice
  const tapeCol = tapedWhite ? "#f1f5f9" : "#1e293b";
  g.hline(bladeDirX < 0 ? x1 - 4 : x1, y1, 5, "#1e293b");
  g.hline(bladeDirX < 0 ? x1 - 3 : x1 + 1, y1, 3, tapeCol);
  g.px(bladeDirX < 0 ? x1 - 4 : x1 + 4, y1 - 1, "#334155");
}

function buildSkaterPose(sheetName, frameIdx, opts) {
  const g = new PixelCanvas(32, 32);
  const jersey = makeTone(opts.jersey || "#14161b");
  const shoulder = makeTone(opts.shoulder || opts.jersey || "#14161b");
  const trim = makeTone(opts.trim || "#d42027");
  const pants = makeTone(opts.pants || "#14161b");
  const glove = makeTone(opts.pants === "#d42027" ? "#181a20" : (opts.jersey || "#14161b"));

  // Pose parameters
  let bodyY = 11;
  let headX = 12;
  let headY = 3;
  let lean = 0;
  let legL = { x: 12, y: 27 };
  let legR = { x: 18, y: 27 };
  let stick = { x0: 19, y0: 16, x1: 6, y1: 28, bladeDir: -1 };
  let handF = { x: 11, y: 17 };
  let handB = { x: 18, y: 16 };
  let ponytailBounce = 0;

  if (sheetName === "skating") {
    if (frameIdx === 0) {
      // Left stride push
      bodyY = 11; headX = 11; headY = 3; lean = -1;
      legL = { x: 10, y: 27 }; legR = { x: 20, y: 26 };
      stick = { x0: 19, y0: 16, x1: 5, y1: 28, bladeDir: -1 };
      handF = { x: 10, y: 17 }; handB = { x: 18, y: 16 };
      ponytailBounce = 0;
    } else if (frameIdx === 1) {
      // Glide
      bodyY = 10; headX = 12; headY = 2; lean = 0;
      legL = { x: 13, y: 27 }; legR = { x: 18, y: 27 };
      stick = { x0: 19, y0: 15, x1: 6, y1: 27, bladeDir: -1 };
      handF = { x: 11, y: 16 }; handB = { x: 18, y: 15 };
      ponytailBounce = -1;
    } else if (frameIdx === 2) {
      // Right stride push
      bodyY = 11; headX = 11; headY = 3; lean = -1;
      legL = { x: 11, y: 26 }; legR = { x: 21, y: 27 };
      stick = { x0: 18, y0: 16, x1: 4, y1: 28, bladeDir: -1 };
      handF = { x: 10, y: 17 }; handB = { x: 17, y: 16 };
      ponytailBounce = 1;
    } else {
      // Crossover
      bodyY = 11; headX = 12; headY = 3; lean = 0;
      legL = { x: 13, y: 27 }; legR = { x: 16, y: 27 };
      stick = { x0: 19, y0: 16, x1: 7, y1: 28, bladeDir: -1 };
      handF = { x: 12, y: 17 }; handB = { x: 18, y: 16 };
      ponytailBounce = 0;
    }
  } else if (sheetName === "slapshot") {
    if (frameIdx === 0) {
      // Backswing start
      bodyY = 11; headX = 12; headY = 3;
      legL = { x: 11, y: 27 }; legR = { x: 19, y: 27 };
      stick = { x0: 13, y0: 17, x1: 25, y1: 14, bladeDir: 1 };
      handF = { x: 13, y: 17 }; handB = { x: 19, y: 16 };
    } else if (frameIdx === 1) {
      // Full high wind-up!
      bodyY = 11; headX = 12; headY = 3;
      legL = { x: 10, y: 27 }; legR = { x: 20, y: 27 };
      stick = { x0: 16, y0: 15, x1: 26, y1: 4, bladeDir: 1 };
      handF = { x: 15, y: 15 }; handB = { x: 20, y: 13 };
      ponytailBounce = -1;
    } else if (frameIdx === 2) {
      // Slapshot impact!
      bodyY = 12; headX = 10; headY = 4; lean = -1;
      legL = { x: 10, y: 27 }; legR = { x: 20, y: 27 };
      stick = { x0: 17, y0: 17, x1: 5, y1: 29, bladeDir: -1 };
      handF = { x: 10, y: 19 }; handB = { x: 16, y: 17 };
    } else {
      // Follow-through whip high out front!
      bodyY = 11; headX = 11; headY = 3; lean = -1;
      legL = { x: 11, y: 27 }; legR = { x: 21, y: 25 };
      stick = { x0: 15, y0: 16, x1: 4, y1: 8, bladeDir: -1 };
      handF = { x: 10, y: 14 }; handB = { x: 15, y: 16 };
    }
  } else {
    // "actions": 0=poke, 1=check, 2=recoil, 3=celly
    if (frameIdx === 0) {
      // Poke check — extended reach!
      bodyY = 12; headX = 10; headY = 4; lean = -1;
      legL = { x: 10, y: 27 }; legR = { x: 21, y: 27 };
      stick = { x0: 14, y0: 17, x1: 2, y1: 26, bladeDir: -1 };
      handF = { x: 8, y: 18 }; handB = { x: 17, y: 17 };
    } else if (frameIdx === 1) {
      // Body check — shoulder dropped forward!
      bodyY = 12; headX = 10; headY = 4; lean = -1;
      legL = { x: 10, y: 27 }; legR = { x: 20, y: 27 };
      stick = { x0: 18, y0: 18, x1: 8, y1: 27, bladeDir: -1 };
      handF = { x: 9, y: 17 }; handB = { x: 18, y: 18 };
    } else if (frameIdx === 2) {
      // Recoil / stunned
      bodyY = 11; headX = 14; headY = 3; lean = 1;
      legL = { x: 10, y: 27 }; legR = { x: 19, y: 27 };
      stick = { x0: 14, y0: 16, x1: 4, y1: 12, bladeDir: -1 };
      handF = { x: 10, y: 15 }; handB = { x: 20, y: 15 };
      ponytailBounce = 1;
    } else {
      // Goal celebration (celly!) — jumping + stick raised overhead!
      bodyY = 9; headX = 12; headY = 2;
      legL = { x: 12, y: 25 }; legR = { x: 18, y: 25 };
      stick = { x0: 10, y0: 9, x1: 24, y1: 4, bladeDir: 1 };
      handF = { x: 10, y: 9 }; handB = { x: 19, y: 8 };
      ponytailBounce = -1;
    }
  }

  // 1. Back leg (socks + skate)
  drawSkateBoot(g, legR.x, legR.y, jersey, trim);

  // 2. Hockey pants (3-tone shaded — #26 Hawkins red pants pop!)
  const px0 = 11 + lean;
  const py0 = bodyY + 8;
  g.rect(px0, py0, 9, 4, pants.base);
  g.vline(px0, py0, 4, pants.hi);
  g.vline(px0 + 8, py0, 4, pants.sh);
  g.hline(px0, py0 + 3, 9, pants.sh);
  // Subtle pants leg split
  g.px(px0 + 4, py0 + 3, OUTLINE);

  // 3. Front leg (socks + skate)
  drawSkateBoot(g, legL.x, legL.y, jersey, trim);

  // 4. Torso / Jersey (3-tone shaded with shoulder yoke, sleeves & hem stripe)
  const tx = 11 + lean;
  // Back sleeve
  g.rect(tx + 7, bodyY + 2, 3, 4, jersey.sh);
  // Jersey body
  g.rect(tx, bodyY, 9, 8, jersey.base);
  g.vline(tx, bodyY + 2, 5, jersey.hi);
  g.vline(tx + 8, bodyY + 2, 5, jersey.sh);
  // Shoulder yoke (distinct shoulder color!)
  g.hline(tx + 1, bodyY, 7, shoulder.hi);
  g.hline(tx, bodyY + 1, 9, shoulder.base);
  g.hline(tx, bodyY + 2, 9, shoulder.sh);
  // Chest crest pixel emblem
  g.rect(tx + 2, bodyY + 3, 3, 2, trim.hi);
  g.px(tx + 3, bodyY + 4, "#ffffff");
  // Waist hem stripes (authentic 16-bit hockey jersey stripes)
  g.hline(tx, bodyY + 6, 9, trim.base);
  g.hline(tx, bodyY + 7, 9, "#f8fafc");
  g.px(tx + 8, bodyY + 7, "#cbd5e1");

  // Front sleeve toward front hand
  g.line(tx + 1, bodyY + 3, handF.x, handF.y, jersey.hi);
  g.line(tx + 1, bodyY + 4, handF.x, handF.y + 1, jersey.base);

  // 5. Hockey stick (drawn before gloves so gloves grip the shaft!)
  drawHockeyStick(g, stick.x0, stick.y0, stick.x1, stick.y1, stick.bladeDir, true);

  // 6. Hockey gloves (3x3 pixel mitts)
  g.rect(handB.x - 1, handB.y - 1, 3, 3, glove.sh);
  g.px(handB.x - 1, handB.y - 1, glove.hi);
  g.rect(handF.x - 1, handF.y - 1, 3, 3, glove.base);
  g.px(handF.x - 1, handF.y - 1, glove.hi);
  g.px(handF.x + 1, handF.y + 1, trim.base); // cuff accent

  // 7. Head, helmet, hair, ponytail & fishbowl/cage
  drawSkaterHead(g, headX, headY, opts, ponytailBounce);

  // 8. Crisp 1px GBA dark outline around entire sprite!
  g.addOutline(OUTLINE);

  // 9. Extra slapshot impact motion glint (un-outlined crisp pixel flash)
  if (sheetName === "slapshot" && frameIdx === 2) {
    g.px(3, 25, "#fef08a");
    g.px(2, 27, "#ffffff");
    g.px(4, 24, "#38bdf8");
  }

  return g.toCanvas();
}

export function getSkaterSheet(sheetName, opts) {
  const name = (sheetName === "slapshot" || sheetName === "actions") ? sheetName : "skating";
  const key = [
    name,
    opts.jersey || "",
    opts.shoulder || "",
    opts.trim || "",
    opts.pants || "",
    opts.helmet || "",
    opts.hair || "",
    opts.ponytail || "",
    opts.shield || "",
  ].join("|");
  if (skaterCache.has(key)) return skaterCache.get(key);
  const frames = [0, 1, 2, 3].map((idx) => buildSkaterPose(name, idx, opts));
  skaterCache.set(key, frames);
  return frames;
}

export function getSkaterFrames(opts) {
  return getSkaterSheet("skating", opts);
}

// =========================================================================
// 16-BIT GBA GOALIE SPRITES (32x32, 4 POSES + #75 LOGAN CUSTOM HOGS MASK)
// =========================================================================
const goalieCache = new Map();

function drawGoalieMask(g, mx, my, trim, customMask) {
  // White contoured goalie mask
  g.hline(mx + 1, my, 5, "#ffffff");
  g.rect(mx, my + 1, 7, 5, "#f1f5f9");
  g.vline(mx + 6, my + 1, 5, "#cbd5e1");
  g.hline(mx + 1, my + 6, 5, "#cbd5e1");

  // Eye-port / cage
  g.rect(mx + 1, my + 3, 5, 2, "#1e293b");
  g.px(mx + 2, my + 3, "#64748b");
  g.px(mx + 4, my + 3, "#64748b");
  g.px(mx + 3, my + 4, "#94a3b8");

  if (customMask === "hogs_logan") {
    // #75 Logan Emrich custom Hillsborough Hogs crimson/black/white pixel mask paint!
    g.vline(mx + 3, my, 3, "#d42027"); // crimson crown racing stripe
    g.px(mx + 1, my + 1, "#14161b");   // left black hog-claw slash
    g.px(mx + 2, my + 2, "#d42027");   // left crimson claw
    g.px(mx + 5, my + 1, "#14161b");   // right black hog-claw slash
    g.px(mx + 4, my + 2, "#d42027");   // right crimson claw
    g.hline(mx + 2, my + 6, 3, "#d42027"); // crimson chin badge
    g.px(mx + 3, my + 5, "#d42027");
  } else {
    // Standard team trim crown stripe
    g.vline(mx + 3, my, 2, trim.base);
    g.px(mx + 3, my + 6, trim.base);
  }
}

function buildGoaliePose(frameIdx, opts) {
  const g = new PixelCanvas(32, 32);
  const jersey = makeTone(opts.jersey || "#14161b");
  const shoulder = makeTone(opts.shoulder || opts.jersey || "#14161b");
  const trim = makeTone(opts.trim || "#d42027");
  const pants = makeTone(opts.pants || "#14161b");

  // 0: ready crouch, 1: butterfly drop, 2: glove save, 3: pad kick/split
  const bodyY = frameIdx === 1 ? 13 : frameIdx === 3 ? 13 : 10;
  const maskY = bodyY - 7;

  // 1. Wide Goalie Leg Pads
  if (frameIdx === 1) {
    // Butterfly: pads flared wide horizontally on ice
    g.rect(5, 24, 10, 5, "#f8fafc");
    g.hline(5, 25, 10, trim.base);
    g.hline(5, 27, 10, jersey.base);
    g.hline(5, 28, 10, "#cbd5e1");

    g.rect(17, 24, 10, 5, "#f8fafc");
    g.hline(17, 25, 10, trim.base);
    g.hline(17, 27, 10, jersey.base);
    g.hline(17, 28, 10, "#cbd5e1");
  } else if (frameIdx === 3) {
    // Pad kick / split lunge
    g.rect(8, 22, 6, 7, "#f8fafc");
    g.vline(10, 22, 7, trim.base);
    g.vline(12, 22, 7, jersey.base);

    g.rect(16, 25, 13, 4, "#f8fafc");
    g.hline(16, 26, 13, trim.base);
    g.hline(16, 28, 13, "#cbd5e1");
  } else {
    // Ready crouch / glove save: tall vertical goalie pads with stripes
    g.rect(9, 20, 6, 9, "#f8fafc");
    g.vline(11, 20, 9, trim.base);
    g.vline(13, 20, 9, jersey.base);
    g.vline(14, 20, 9, "#cbd5e1");
    g.hline(9, 29, 6, "#cbd5e1"); // skate blade

    g.rect(17, 20, 6, 9, "#f8fafc");
    g.vline(18, 20, 9, jersey.base);
    g.vline(20, 20, 9, trim.base);
    g.vline(22, 20, 9, "#cbd5e1");
    g.hline(17, 29, 6, "#cbd5e1");
  }

  // 2. Goalie Pants
  g.rect(10, bodyY + 8, 12, 4, pants.base);
  g.vline(10, bodyY + 8, 4, pants.hi);
  g.hline(10, bodyY + 11, 12, pants.sh);

  // 3. Bulky Goalie Chest Protector & Jersey
  g.rect(8, bodyY, 16, 9, jersey.base);
  g.vline(8, bodyY + 2, 6, jersey.hi);
  g.vline(23, bodyY + 2, 6, jersey.sh);
  // Shoulder yoke
  g.hline(9, bodyY, 14, shoulder.hi);
  g.hline(8, bodyY + 1, 16, shoulder.base);
  g.hline(8, bodyY + 2, 16, shoulder.sh);
  // Crest + hem stripes
  g.rect(14, bodyY + 3, 4, 3, trim.hi);
  g.px(15, bodyY + 4, "#ffffff");
  g.hline(8, bodyY + 7, 16, trim.base);
  g.hline(8, bodyY + 8, 16, "#f8fafc");

  // 4. Wide Goalie Paddle Stick (held in right/blocker hand)
  if (frameIdx === 1) {
    // Flat across five-hole
    g.line(23, 19, 18, 27, "#c6925c");
    g.rect(11, 27, 9, 3, "#d4a373");
    g.hline(11, 28, 8, "#f8fafc");
  } else {
    g.line(24, bodyY + 5, 21, 28, "#c6925c");
    g.line(25, bodyY + 5, 22, 28, "#8b5a2b");
    g.rect(14, 27, 9, 3, "#d4a373");
    g.hline(14, 28, 7, "#f8fafc");
  }

  // 5. Blocker (right side) & Trapper Catching Glove (left side)
  // Blocker pad
  g.rect(22, bodyY + 4, 5, 5, "#f8fafc");
  g.vline(24, bodyY + 4, 5, trim.base);
  g.vline(26, bodyY + 4, 5, "#cbd5e1");

  // Trapper glove
  if (frameIdx === 2) {
    // High glove save snag!
    g.line(9, bodyY + 2, 5, bodyY - 2, jersey.hi);
    g.rect(2, bodyY - 4, 5, 5, "#f8fafc");
    g.rect(3, bodyY - 3, 3, 3, trim.base);
    g.px(4, bodyY - 2, "#1e293b"); // glove pocket
  } else {
    g.rect(4, bodyY + 4, 5, 5, "#f8fafc");
    g.rect(5, bodyY + 5, 3, 3, trim.base);
    g.px(6, bodyY + 6, "#1e293b");
  }

  // 6. Contoured Goalie Mask (#75 Logan custom Hogs paint or team trim)
  drawGoalieMask(g, 12, maskY, trim, opts.customMask);

  // 7. Crisp 1px GBA dark outline
  g.addOutline(OUTLINE);

  return g.toCanvas();
}

export function getGoalieFrames(opts) {
  const key = [
    "goalie",
    opts.jersey || "",
    opts.shoulder || "",
    opts.trim || "",
    opts.pants || "",
    opts.customMask || "",
  ].join("|");
  if (goalieCache.has(key)) return goalieCache.get(key);
  const frames = [0, 1, 2, 3].map((idx) => buildGoaliePose(idx, opts));
  goalieCache.set(key, frames);
  return frames;
}

// =========================================================================
// 16-BIT GBA SEATED BENCH PLAYERS (24x28, 3/4 PROFILE FACING ICE)
// =========================================================================
const benchCache = new Map();

export function getBenchPlayerSprite(opts) {
  const key = [
    "bench",
    opts.jersey || "",
    opts.shoulder || "",
    opts.trim || "",
    opts.pants || "",
    opts.helmet || "",
    opts.skin || "#eab286",
    opts.hasStick !== false ? "1" : "0",
  ].join("|");
  if (benchCache.has(key)) return benchCache.get(key);

  const g = new PixelCanvas(24, 28);
  const jersey = makeTone(opts.jersey || "#14161b");
  const shoulder = makeTone(opts.shoulder || opts.jersey || "#14161b");
  const trim = makeTone(opts.trim || "#d42027");
  const pants = makeTone(opts.pants || "#14161b");
  const helm = makeTone(opts.helmet || "#181a20");
  const skin = makeTone(opts.skin || "#eab286");

  // Facing LEFT by default (caller flips horizontally when sitting on left bench facing right)
  // 1. Seated legs & skates (bent knees sitting on bench plank)
  g.rect(7, 18, 9, 4, pants.base);
  g.hline(7, 18, 9, pants.hi);
  g.hline(7, 21, 9, pants.sh);
  // Lower legs / socks going down from knee
  g.rect(6, 21, 4, 3, jersey.base);
  g.hline(6, 22, 4, trim.base);
  // Skate boots with white laces & steel blades
  g.rect(5, 24, 5, 2, "#1e2430");
  g.px(6, 24, "#f8fafc");
  g.hline(5, 26, 5, "#e2e8f0");

  // 2. Seated Jersey Torso (leaning slightly forward watching the play)
  g.rect(8, 10, 8, 8, jersey.base);
  g.vline(8, 11, 6, jersey.hi);
  g.vline(15, 11, 6, jersey.sh);
  // Shoulder yoke
  g.hline(9, 10, 6, shoulder.hi);
  g.hline(8, 11, 8, shoulder.base);
  // Sleeve & glove resting on knee / gripping upright stick
  g.rect(9, 13, 4, 4, jersey.hi);
  g.rect(6, 15, 3, 3, "#1e2430");
  g.px(6, 15, trim.base);
  // Waist stripes
  g.hline(8, 16, 8, trim.base);
  g.hline(8, 17, 8, "#f8fafc");

  // 3. Upright Hockey Stick held between knees
  if (opts.hasStick !== false) {
    g.vline(5, 5, 19, "#a67546");
    g.vline(6, 5, 10, "#7c5128");
    // Taped blade resting on floor
    g.hline(2, 24, 4, "#1e293b");
    g.hline(3, 24, 2, "#f8fafc");
  }

  // 4. Expressive 16-bit Pixel Head & Helmet Profile
  g.rect(9, 6, 4, 4, skin.base);
  g.px(9, 6, skin.hi);
  g.px(10, 7, "#0e1118"); // eye watching the ice
  // Helmet dome
  g.hline(10, 2, 4, helm.hi);
  g.hline(9, 3, 6, helm.base);
  g.px(10, 3, helm.hi);
  g.hline(9, 4, 6, helm.base);
  g.hline(9, 5, 6, helm.sh);
  g.rect(13, 5, 2, 3, helm.sh); // back/ear guard
  // Wire cage bars
  g.px(8, 7, "#94a3b8");
  g.px(8, 8, "#64748b");
  g.px(9, 8, "#94a3b8");

  g.addOutline(OUTLINE);
  const canvas = g.toCanvas();
  benchCache.set(key, canvas);
  return canvas;
}

// =========================================================================
// 16-BIT GBA SEATED BLEACHER SPECTATORS (20x24, VARIED JACKETS/HATS/CHEER)
// =========================================================================
const spectatorCache = new Map();

export function getSpectatorSprite(opts) {
  const key = [
    "spec",
    opts.jacket || "#1d4ed8",
    opts.skin || "#eab286",
    opts.hat || "#1e293b",
    opts.hasBeanie ? "B" : opts.hasCap ? "C" : "H",
    opts.hasCoffee ? "1" : "0",
    opts.cheering ? "Y" : "N",
  ].join("|");
  if (spectatorCache.has(key)) return spectatorCache.get(key);

  const g = new PixelCanvas(20, 24);
  const jacket = makeTone(opts.jacket || "#1d4ed8");
  const skin = makeTone(opts.skin || "#eab286");
  const hat = makeTone(opts.hat || "#1e293b");
  const jeans = makeTone("#334155");

  // Facing LEFT by default (caller flips horizontally for left-side bleachers facing right)
  // 1. Seated legs/jeans & shoes
  g.rect(6, 16, 8, 3, jeans.base);
  g.hline(6, 16, 8, jeans.hi);
  g.rect(5, 19, 3, 2, jeans.sh);
  g.rect(4, 21, 4, 2, "#1e2430"); // winter boot

  // 2. Winter Jacket / Hoodie Torso (3-tone shaded)
  g.rect(6, 9, 8, 7, jacket.base);
  g.vline(6, 10, 6, jacket.hi);
  g.vline(13, 10, 6, jacket.sh);
  g.hline(7, 9, 6, jacket.hi);
  // Hoodie collar / scarf accent
  g.hline(7, 10, 5, "#e2e8f0");

  // Arms: cheering raised high OR resting / holding hot rink coffee!
  if (opts.cheering) {
    g.line(6, 11, 3, 5, jacket.hi);
    g.rect(2, 3, 2, 2, skin.base);
    g.line(13, 11, 16, 5, jacket.sh);
    g.rect(16, 3, 2, 2, skin.base);
  } else {
    g.rect(6, 12, 3, 3, jacket.hi);
    g.px(5, 14, skin.base);
    if (opts.hasCoffee) {
      // Hot rink coffee cup with white lid
      g.rect(3, 12, 2, 3, "#f8fafc");
      g.hline(3, 12, 2, "#92400e");
    }
  }

  // 3. Head & Face (expressive pixel profile)
  g.rect(7, 5, 5, 4, skin.base);
  g.px(7, 5, skin.hi);
  g.px(8, 6, "#0e1118"); // eye

  // 4. Winter Beanie (with pom-pom!), Baseball Cap, or Hair
  if (opts.hasBeanie) {
    g.hline(8, 2, 4, hat.hi);
    g.hline(7, 3, 6, hat.base);
    g.hline(7, 4, 6, hat.sh);
    g.rect(9, 1, 2, 1, "#f8fafc"); // pom-pom!
  } else if (opts.hasCap) {
    g.hline(7, 3, 5, hat.hi);
    g.hline(5, 4, 7, hat.base); // cap brim extending left
    g.px(11, 4, hat.sh);
  } else {
    g.hline(8, 3, 4, hat.hi);
    g.hline(7, 4, 6, hat.base);
    g.rect(11, 5, 2, 3, hat.sh);
  }

  g.addOutline(OUTLINE);
  const canvas = g.toCanvas();
  spectatorCache.set(key, canvas);
  return canvas;
}
