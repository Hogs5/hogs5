import { HAIR_PALETTE } from "./data.js";

// Hogs Five — HD Cel-Shaded Sprite Engine
// Loads the 4 approved HD cel-shaded sprite sheets (skating, slapshot, actions/celly, goalie)
// and dynamically applies per-player team kits, helmet colors, Bauer fishbowl visor,
// ponytails (long & short), and #26 Hawkins red pants — cached on 192x192 offscreen canvases.

const FRAME_SIZE = 192;

const SHEET_URLS = {
  skating:  "assets/skater-skating.png",
  slapshot: "assets/skater-slapshot.png",
  actions:  "assets/skater-actions.png",
  goalie:   "assets/goalie-sheet.png",
};

// Measured helmet centers (hx, hy) & vertical bounds (yMin..yMax) in each 192x192 base frame
// (All skater base frames face LEFT; draw.js mirrors horizontally when skating RIGHT)
const HEAD_ANCHORS = {
  skating: [
    { hx: 85, hy: 34, yMin: 15, yMax: 52 },
    { hx: 74, hy: 32, yMin: 13, yMax: 50 },
    { hx: 92, hy: 35, yMin: 18, yMax: 51 },
    { hx: 83, hy: 32, yMin: 15, yMax: 48 },
  ],
  slapshot: [
    { hx: 85, hy: 47, yMin: 34, yMax: 60 },
    { hx: 85, hy: 44, yMin: 26, yMax: 61 },
    { hx: 83, hy: 48, yMin: 36, yMax: 59 },
    { hx: 54, hy: 47, yMin: 32, yMax: 61 },
  ],
  actions: [
    { hx: 85, hy: 51, yMin: 38, yMax: 63 },
    { hx: 71, hy: 56, yMin: 45, yMax: 67 },
    { hx: 86, hy: 42, yMin: 25, yMax: 59 },
    { hx: 103, hy: 37, yMin: 25, yMax: 48 },
  ],
};

// Raw loaded ImageData per sheet (4 frames each)
const rawFrames = {
  skating: null,
  slapshot: null,
  actions: null,
  goalie: null,
};

let preloadPromise = null;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(new Error(`Failed to load sprite sheet: ${url}`));
    img.src = url;
  });
}

function extractRawFrames(img) {
  const frames = [];
  for (let i = 0; i < 4; i++) {
    const c = document.createElement("canvas");
    c.width = FRAME_SIZE;
    c.height = FRAME_SIZE;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, i * FRAME_SIZE, 0, FRAME_SIZE, FRAME_SIZE, 0, 0, FRAME_SIZE, FRAME_SIZE);
    frames.push(ctx.getImageData(0, 0, FRAME_SIZE, FRAME_SIZE));
  }
  return frames;
}

export function preloadSprites() {
  if (preloadPromise) return preloadPromise;
  preloadPromise = Promise.all(
    Object.entries(SHEET_URLS).map(async ([key, url]) => {
      const img = await loadImage(url);
      rawFrames[key] = extractRawFrames(img);
    })
  ).catch((err) => {
    console.error("[sprites] preload error:", err);
  });
  return preloadPromise;
}

// Kick off preload immediately on module import
preloadSprites();

export function areSpritesReady() {
  return !!(rawFrames.skating && rawFrames.slapshot && rawFrames.actions && rawFrames.goalie);
}

// =========================================================================
// COLOR HELPERS
// =========================================================================
function hexToRgb(hex) {
  const h = (hex || "#14161b").replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function isNearWhiteHex(hex) {
  const [r, g, b] = hexToRgb(hex);
  return r > 225 && g > 225 && b > 225;
}

function isNearBlackHex(hex) {
  const [r, g, b] = hexToRgb(hex);
  return r < 42 && g < 42 && b < 45;
}

// Recolor a cel-shaded pixel preserving its relative luminance / shading folds
function tintFromWhite(lum, targetRgb) {
  // Base white jersey pixels have lum roughly 175..252
  const shade = Math.max(0.42, Math.min(1.12, (lum - 30) / 205));
  const [tr, tg, tb] = targetRgb;
  const maxC = Math.max(tr, tg, tb);
  if (maxC < 45) {
    // Rich dark/black jersey: lift highlights subtly so folds stay crisp & cel-shaded
    const lift = Math.max(0, (lum - 210) * 0.42);
    return [
      clamp255(tr * shade + lift + 8),
      clamp255(tg * shade + lift + 9),
      clamp255(tb * shade + lift + 12),
    ];
  }
  return [
    clamp255(tr * shade),
    clamp255(tg * shade),
    clamp255(tb * shade),
  ];
}

function tintFromRed(r, g, b, targetRgb) {
  // Base red shoulder pixels have r ~155..230
  const shade = Math.max(0.45, Math.min(1.18, r / 196));
  const [tr, tg, tb] = targetRgb;
  const maxC = Math.max(tr, tg, tb);
  if (maxC < 45) {
    const lift = Math.max(0, (r - 190) * 0.35);
    return [
      clamp255(tr * shade + lift + 10),
      clamp255(tg * shade + lift + 11),
      clamp255(tb * shade + lift + 14),
    ];
  }
  return [
    clamp255(tr * shade),
    clamp255(tg * shade),
    clamp255(tb * shade),
  ];
}

function tintFromDarkGear(lum, targetRgb) {
  // Base black helmet/pants pixels have lum ~32..118 (ink outlines are < 28)
  // Map lum 32..115 -> shade 0.42..1.18
  const t = Math.max(0, Math.min(1, (lum - 28) / 84));
  const shade = 0.42 + t * 0.78;
  const [tr, tg, tb] = targetRgb;
  return [
    clamp255(tr * shade),
    clamp255(tg * shade),
    clamp255(tb * shade),
  ];
}

// =========================================================================
// SKATER RECOLORING + HELMET / FISHBOWL / PONYTAIL / RED PANTS OVERLAYS
// =========================================================================
const skaterCache = new Map();

function getHairColors(hairKey) {
  return HAIR_PALETTE[hairKey] || HAIR_PALETTE["brown"];
}

function drawHairUnderHelmet(ctx, anchor, hairKey) {
  if (!hairKey) return;
  const hc = getHairColors(hairKey);
  const bx = anchor.hx + 10;
  const by = anchor.hy + 5;

  ctx.save();
  // Subtle cel-shaded hair fringe / nape tuft peeking out beneath the back rim of the helmet
  ctx.beginPath();
  ctx.moveTo(bx - 4, by - 2);
  ctx.quadraticCurveTo(bx + 7, by - 1, bx + 8, by + 6);
  ctx.quadraticCurveTo(bx + 4, by + 9, bx - 4, by + 6);
  ctx.closePath();
  ctx.fillStyle = hc.base;
  ctx.fill();
  ctx.strokeStyle = hc.shadow;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Cel highlight streak
  ctx.beginPath();
  ctx.moveTo(bx - 1, by + 1);
  ctx.quadraticCurveTo(bx + 4, by + 1, bx + 5, by + 4);
  ctx.strokeStyle = hc.highlight;
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

function drawPonytail(ctx, anchor, style, hairKey) {
  const hc = getHairColors(hairKey || (style === "short" ? "black" : "brown"));
  // Skater base sprites face LEFT -> back of helmet is to the RIGHT of hx
  const bx = anchor.hx + 14;
  const by = anchor.hy + 3;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (style === "long") {
    // Flowing cel-shaded ponytail extending back & curving down
    ctx.beginPath();
    ctx.moveTo(bx, by - 2);
    ctx.bezierCurveTo(bx + 18, by - 5, bx + 28, by + 6, bx + 24, by + 23);
    ctx.bezierCurveTo(bx + 20, by + 29, bx + 13, by + 24, bx + 14, by + 16);
    ctx.bezierCurveTo(bx + 14, by + 9, bx + 9, by + 4, bx - 1, by + 4);
    ctx.closePath();
    ctx.fillStyle = hc.base;
    ctx.fill();
    ctx.strokeStyle = hc.shadow;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Cel highlight strand
    ctx.beginPath();
    ctx.moveTo(bx + 5, by);
    ctx.quadraticCurveTo(bx + 18, by + 1, bx + 20, by + 14);
    ctx.strokeStyle = hc.highlight;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  } else {
    // Shorter sporty ponytail
    ctx.beginPath();
    ctx.moveTo(bx, by - 2);
    ctx.bezierCurveTo(bx + 12, by - 4, bx + 17, by + 3, bx + 14, by + 11);
    ctx.bezierCurveTo(bx + 11, by + 14, bx + 6, by + 10, bx - 1, by + 4);
    ctx.closePath();
    ctx.fillStyle = hc.base;
    ctx.fill();
    ctx.strokeStyle = hc.shadow;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Subtle glossy highlight
    ctx.beginPath();
    ctx.moveTo(bx + 4, by);
    ctx.quadraticCurveTo(bx + 11, by + 1, bx + 11, by + 6);
    ctx.strokeStyle = hc.highlight;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Red hair tie scrunchy at helmet exit
  ctx.fillStyle = "#d42027";
  ctx.strokeStyle = "#121318";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(bx + 1, by + 1, 3.2, 4.4, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawFishbowl(ctx, anchor) {
  // Clear polycarbonate Bauer fishbowl visor over the face/cage area
  const fx = anchor.hx - 5;
  const fy = anchor.hy + 7;

  ctx.save();
  // Translucent polycarbonate bubble shield
  const grad = ctx.createLinearGradient(fx - 13, fy - 9, fx + 12, fy + 11);
  grad.addColorStop(0, "rgba(224, 242, 254, 0.62)");
  grad.addColorStop(0.45, "rgba(125, 211, 252, 0.34)");
  grad.addColorStop(1, "rgba(186, 230, 253, 0.54)");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(fx, fy, 13.5, 11, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Crisp polycarbonate rim & chin cup
  ctx.strokeStyle = "rgba(240, 249, 255, 0.92)";
  ctx.lineWidth = 1.9;
  ctx.stroke();

  // Outer dark bevel
  ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(fx, fy, 14.3, 11.8, -0.1, 0, Math.PI * 2);
  ctx.stroke();

  // Bright diagonal specular shine streak
  ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(fx - 7, fy - 5);
  ctx.quadraticCurveTo(fx - 1, fy - 7, fx + 5, fy - 2);
  ctx.stroke();

  ctx.restore();
}

function buildSkaterFrame(rawImgData, anchor, opts) {
  const c = document.createElement("canvas");
  c.width = FRAME_SIZE;
  c.height = FRAME_SIZE;
  const ctx = c.getContext("2d");

  // Draw ponytail behind helmet first if present? Actually ponytail extends right behind helmet,
  // drawing after sprite with helmet edge tucked cleanly works great and keeps it crisp!
  const out = ctx.createImageData(FRAME_SIZE, FRAME_SIZE);
  const src = rawImgData.data;
  const dst = out.data;

  const jerseyRgb = hexToRgb(opts.jersey || "#14161b");
  const shoulderRgb = hexToRgb(opts.shoulder || "#8d95a0");
  const helmetRgb = hexToRgb(opts.helmet || "#181a20");
  const pantsRgb = hexToRgb(opts.pants || "#14161b");

  const recolorJersey = !isNearWhiteHex(opts.jersey || "#f5f7fa");
  const recolorShoulder = (opts.shoulder || "").toLowerCase() !== "#d42027";
  const recolorHelmet = !isNearBlackHex(opts.helmet || "#181a20");
  const recolorPants = !isNearBlackHex(opts.pants || "#14161b");

  const hx = anchor.hx;
  const hy = anchor.hy;
  const jerseyTopY = Math.max(24, anchor.yMax - 6);
  const jerseyBotY = 136;
  const pantsTopY = anchor.yMax + 46;
  const pantsBotY = 136;

  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      const i = (y * FRAME_SIZE + x) * 4;
      const a = src[i + 3];
      if (a === 0) continue;

      let r = src[i];
      let g = src[i + 1];
      let b = src[i + 2];

      const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const sat = maxC - minC;
      const lum = (r * 77 + g * 150 + b * 29) >> 8;

      // 1. Helmet shell recolor (non-black helmets: red, white, royal blue, opponent team colors)
      if (recolorHelmet && y >= anchor.yMin - 3 && y <= hy + 5) {
        const dx = (x - (hx + 1)) / 25;
        const dy = (y - (hy - 3)) / 21;
        if (dx * dx + dy * dy <= 1.0 && sat < 24 && lum >= 26 && lum <= 135) {
          const [nr, ng, nb] = tintFromDarkGear(lum, helmetRgb);
          r = nr; g = ng; b = nb;
        }
      }

      // 2. Red shoulder yoke recolor (upper body)
      if (recolorShoulder && y >= anchor.yMin && y <= 118 && r > 125 && (r - g) > 55 && (r - b) > 55) {
        const [nr, ng, nb] = tintFromRed(r, g, b, shoulderRgb);
        r = nr; g = ng; b = nb;
      }
      // 3. White jersey torso recolor (avoid skate laces at y > 136 and skin tones)
      else if (recolorJersey && y >= jerseyTopY && y <= jerseyBotY && minC > 142 && sat < 42) {
        const [nr, ng, nb] = tintFromWhite(lum, jerseyRgb);
        r = nr; g = ng; b = nb;
      }
      // 4. Pants recolor (#26 Hawkins red pants + colored opponent pants — hip/thigh hockey shorts only!)
      else if (recolorPants && y >= pantsTopY && y <= pantsBotY && sat < 24 && lum >= 28 && lum <= 118) {
        if (x >= 68 && x <= 146) {
          const [nr, ng, nb] = tintFromDarkGear(lum, pantsRgb);
          r = nr; g = ng; b = nb;
        }
      }

      dst[i] = r;
      dst[i + 1] = g;
      dst[i + 2] = b;
      dst[i + 3] = a;
    }
  }

  ctx.putImageData(out, 0, 0);

  // Overlays: hair under helmet, ponytail (back of helmet) & Bauer fishbowl visor (front of helmet)
  if (opts.hair) {
    drawHairUnderHelmet(ctx, anchor, opts.hair);
  }
  if (opts.ponytail) {
    drawPonytail(ctx, anchor, opts.ponytail, opts.hair);
  }
  if (opts.shield === "fishbowl") {
    drawFishbowl(ctx, anchor);
  }

  return c;
}

export function getSkaterSheet(sheetName, opts) {
  const name = rawFrames[sheetName] ? sheetName : "skating";
  const raw = rawFrames[name];
  if (!raw) return null;

  const key = [
    name,
    opts.jersey || "",
    opts.shoulder || "",
    opts.pants || "",
    opts.helmet || "",
    opts.hair || "",
    opts.ponytail || "",
    opts.shield || "cage",
  ].join("|");

  const cached = skaterCache.get(key);
  if (cached) return cached;

  const anchors = HEAD_ANCHORS[name] || HEAD_ANCHORS.skating;
  const frames = raw.map((imgData, idx) => buildSkaterFrame(imgData, anchors[idx], opts));
  skaterCache.set(key, frames);
  return frames;
}

// Backwards-compatible alias
export function getSkaterFrames(opts) {
  return getSkaterSheet("skating", opts);
}

// =========================================================================
// GOALIE RECOLORING (PRESERVES #75 LOGAN'S WHITE CONTOURED GOALIE MASK)
// =========================================================================
const goalieCache = new Map();

// #75 Logan Emrich custom Hillsborough Hogs goalie mask paint job (crimson/black/white hog-claw & crown stripe on white mask)
function drawLoganCustomMask(ctx) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Center crown crimson racing stripe
  ctx.fillStyle = "#d42027";
  ctx.beginPath();
  ctx.moveTo(89, 23);
  ctx.lineTo(95, 23);
  ctx.lineTo(94, 34);
  ctx.lineTo(90, 34);
  ctx.closePath();
  ctx.fill();

  // Twin black/crimson hog-claw temple slashes (left & right)
  const drawClaws = (dir) => {
    const cx = 92 + dir * 10;
    ctx.strokeStyle = "#14161b";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, 28);
    ctx.quadraticCurveTo(cx + dir * 6, 33, cx + dir * 8, 41);
    ctx.stroke();

    ctx.strokeStyle = "#d42027";
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(cx - dir * 3, 30);
    ctx.quadraticCurveTo(cx + dir * 3, 35, cx + dir * 5, 43);
    ctx.stroke();

    // Tusk-accent jaw stripe
    ctx.strokeStyle = "#d42027";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(92 + dir * 4, 52);
    ctx.lineTo(92 + dir * 12, 47);
    ctx.stroke();
  };
  drawClaws(-1);
  drawClaws(1);

  // Crisp crimson chin accent badge
  ctx.fillStyle = "#d42027";
  ctx.strokeStyle = "#14161b";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(88, 52);
  ctx.lineTo(96, 52);
  ctx.lineTo(92, 57);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glossy white top highlight on mask shell
  ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(83, 27);
  ctx.quadraticCurveTo(92, 24, 101, 27);
  ctx.stroke();

  ctx.restore();
}

function buildGoalieFrame(rawImgData, opts) {
  const c = document.createElement("canvas");
  c.width = FRAME_SIZE;
  c.height = FRAME_SIZE;
  const ctx = c.getContext("2d");

  const out = ctx.createImageData(FRAME_SIZE, FRAME_SIZE);
  const src = rawImgData.data;
  const dst = out.data;

  const jerseyRgb = hexToRgb(opts.jersey || "#14161b");
  const shoulderRgb = hexToRgb(opts.shoulder || "#8d95a0");
  const trimRgb = hexToRgb(opts.trim || "#d42027");

  const recolorJersey = !isNearWhiteHex(opts.jersey || "#f5f7fa");
  const recolorShoulder = (opts.shoulder || "").toLowerCase() !== "#d42027";
  const recolorTrim = (opts.trim || "").toLowerCase() !== "#d42027";

  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      const i = (y * FRAME_SIZE + x) * 4;
      const a = src[i + 3];
      if (a === 0) continue;

      let r = src[i];
      let g = src[i + 1];
      let b = src[i + 2];

      const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const sat = maxC - minC;
      const lum = (r * 77 + g * 150 + b * 29) >> 8;

      // Keep white contoured goalie mask untouched while letting shoulder yokes & sleeves recolor cleanly!
      const mdx = (x - 92) / 24;
      const mdy = (y - 41) / 21;
      const inMaskZone = (mdx * mdx + mdy * mdy) <= 1.0;

      if (!inMaskZone) {
        // Red shoulder yokes (upper torso y < 105)
        if (recolorShoulder && y < 105 && r > 125 && (r - g) > 55 && (r - b) > 55) {
          const [nr, ng, nb] = tintFromRed(r, g, b, shoulderRgb);
          r = nr; g = ng; b = nb;
        }
        // Red pad/blocker accent stripes (y >= 95)
        else if (recolorTrim && y >= 95 && r > 125 && (r - g) > 55 && (r - b) > 55) {
          const [nr, ng, nb] = tintFromRed(r, g, b, trimRgb);
          r = nr; g = ng; b = nb;
        }
        // Goalie jersey torso (white area in torso band y 62..126, centered x 48..148; keep white leg pads below y 126 & glove/blocker crisp)
        else if (recolorJersey && y >= 62 && y <= 122 && x >= 50 && x <= 146 && minC > 152 && sat < 36) {
          const [nr, ng, nb] = tintFromWhite(lum, jerseyRgb);
          r = nr; g = ng; b = nb;
        }
      }

      dst[i] = r;
      dst[i + 1] = g;
      dst[i + 2] = b;
      dst[i + 3] = a;
    }
  }

  ctx.putImageData(out, 0, 0);
  if (opts.customMask === "hogs_logan") {
    drawLoganCustomMask(ctx);
  }
  return c;
}

export function getGoalieFrames(opts) {
  const raw = rawFrames.goalie;
  if (!raw) return null;

  const key = ["G", opts.jersey || "", opts.shoulder || "", opts.trim || "", opts.customMask || ""].join("|");
  const cached = goalieCache.get(key);
  if (cached) return cached;

  const frames = raw.map((imgData) => buildGoalieFrame(imgData, opts));
  goalieCache.set(key, frames);
  return frames;
}
