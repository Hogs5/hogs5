// Hogs Five — 16-bit / GBA Pixel-Art Sprite Engine (#8 Reference Styled)
// Loads 4 crisp 64x64-per-frame 16-bit GBA pixel-art sprite sheets styled directly after
// John's #8 bench player reference, with fast cached pixel-level palette swapping for every
// NCHL team kit, per-kid helmet color, #26 Hawkins red pants, clear fishbowl visors,
// 7-shade HAIR_PALETTE hair & ponytails, and #75 Logan's custom Hillsborough Hogs goalie mask.

import { HAIR_PALETTE } from "./data.js";

// =========================================================================
// SPRITE SHEET LOADING (64x64 NATIVE GBA PIXELS PER FRAME, FACING LEFT)
// =========================================================================
const FRAME_SIZE = 64;

const SHEET_URLS = {
  skating: "assets/pixel-skater-skating.png", // 256x64 (4 frames)
  actions: "assets/pixel-skater-actions.png", // 256x64 (4 frames: windup, follow, poke/check, celly)
  goalie:  "assets/pixel-goalie-sheet.png",   // 256x64 (4 frames: ready, butterfly, glove/pad, skate)
  bench:   "assets/pixel-bench-player.png",   // 128x64 (2 frames: seated upright, seated cheering)
};

const rawSheets = {
  skating: null,
  actions: null,
  goalie:  null,
  bench:   null,
};

const rawImageData = {
  skating: null,
  actions: null,
  goalie:  null,
  bench:   null,
};

let loadPromise = null;
let loadedCount = 0;

function extractRawFrames(key, img) {
  const count = Math.max(1, Math.floor(img.naturalWidth / FRAME_SIZE));
  const frames = [];
  for (let i = 0; i < count; i++) {
    const c = document.createElement("canvas");
    c.width = FRAME_SIZE;
    c.height = FRAME_SIZE;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, i * FRAME_SIZE, 0, FRAME_SIZE, FRAME_SIZE, 0, 0, FRAME_SIZE, FRAME_SIZE);
    frames.push(ctx.getImageData(0, 0, FRAME_SIZE, FRAME_SIZE));
  }
  rawImageData[key] = frames;
}

export function preloadSprites() {
  if (loadPromise) return loadPromise;
  if (typeof Image === "undefined") return Promise.resolve();

  const keys = Object.keys(SHEET_URLS);
  loadPromise = Promise.all(
    keys.map(
      (key) =>
        new Promise((resolve) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = () => {
            rawSheets[key] = img;
            extractRawFrames(key, img);
            loadedCount++;
            resolve(img);
          };
          img.onerror = () => resolve(null);
          img.src = SHEET_URLS[key];
        })
    )
  );
  return loadPromise;
}

export function areSpritesReady() {
  return loadedCount >= 4;
}

// Kick off eager preload immediately at module import time
preloadSprites();

// =========================================================================
// 16-BIT COLOR SHADING & PIXEL-LEVEL PALETTE SWAPPING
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

// Returns { hi, base, sh } as [r, g, b] tuples for fast ImageData pixel swapping
function makeToneRgb(hex) {
  const [r, g, b] = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  if (lum < 0.15) {
    // Near-black (e.g. Hogs black jerseys, helmets, pants) -> crisp cool-slate highlights
    return {
      hi:   [clamp(r + 54), clamp(g + 58), clamp(b + 70)],
      base: [clamp(r + 16), clamp(g + 18), clamp(b + 24)],
      sh:   [clamp(Math.max(10, r - 4)), clamp(Math.max(12, g - 4)), clamp(Math.max(16, b))],
    };
  }
  if (lum > 0.85) {
    // Near-white (away jerseys, white helmets, goalie masks) -> crisp cool-gray shading like #8
    return {
      hi:   [255, 255, 255],
      base: [clamp(Math.min(248, r)), clamp(Math.min(248, g)), clamp(Math.min(252, b))],
      sh:   [clamp(r - 64), clamp(g - 56), clamp(b - 42)],
    };
  }
  return {
    hi:   [clamp(r + 52), clamp(g + 52), clamp(b + 52)],
    base: [clamp(r), clamp(g), clamp(b)],
    sh:   [clamp(r * 0.58), clamp(g * 0.58), clamp(b * 0.62)],
  };
}

function makeTone(hex) {
  const t = makeToneRgb(hex);
  return {
    hi: rgbToHex(...t.hi),
    base: rgbToHex(...t.base),
    sh: rgbToHex(...t.sh),
  };
}

function pickTone(tone, t) {
  if (t > 0.68) return tone.hi;
  if (t > 0.34) return tone.base;
  return tone.sh;
}

function isNearBlack(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.16;
}

function getHairColors(hairKey) {
  return HAIR_PALETTE[hairKey] || HAIR_PALETTE.brown;
}

// Recolors one 64x64 template ImageData into a crisp offscreen canvas
function recolorFrame(srcImageData, mode, frameIdx, opts) {
  const c = document.createElement("canvas");
  c.width = FRAME_SIZE;
  c.height = FRAME_SIZE;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const dst = ctx.createImageData(FRAME_SIZE, FRAME_SIZE);
  const srcD = srcImageData.data;
  const dstD = dst.data;

  const jerseyTone   = makeToneRgb(opts.jersey || "#14161b");
  const shoulderTone = makeToneRgb(opts.shoulder || opts.trim || "#d42027");
  const trimTone     = makeToneRgb(opts.trim || "#d42027");
  // HD-33: goalie masks stay classic white unless a team opts into a colored mask (Triad Storm red).
  const helmetHex    = mode === "goalie" ? (opts.goalieHelmet || "#f1f5f9") : (opts.helmet || "#181a20");
  const helmetTone   = makeToneRgb(helmetHex);
  const pantsHex     = opts.pants || "#14161b";
  // HD-33: optional richer kit striping — team-colored socks + sock bands, chest / waist stripes.
  const socksHex     = opts.socks || null;
  const recolorSocks = !!socksHex;
  const socksTone    = recolorSocks ? makeToneRgb(socksHex) : null;
  const sockBandTone = opts.sockBand ? makeToneRgb(opts.sockBand) : null;
  const chestTone    = opts.chestStripe ? makeToneRgb(opts.chestStripe) : null;
  const waistTone    = opts.waistStripe ? makeToneRgb(opts.waistStripe) : null;
  const recolorPants = !isNearBlack(pantsHex);
  const pantsTone    = recolorPants ? makeToneRgb(pantsHex) : null;
  const loganMask    = mode === "goalie" && opts.customMask === "hogs_logan";
  const loganRed     = loganMask ? makeToneRgb("#d42027") : null;
  const loganBlack   = loganMask ? makeToneRgb("#181a20") : null;

  // Optional subtle skin variation for bench players
  const benchSkinTone = mode === "bench" && opts.skin ? makeToneRgb(opts.skin) : null;

  // Vertical bounds for jersey / shoulder / pants zones (64x64 frame anchored at footY=61)
  const isCelly = mode === "actions" && frameIdx === 3;
  const jerseyYMin = mode === "goalie" ? 21 : isCelly ? 17 : 18;
  const jerseyYMax = mode === "goalie" ? 37 : mode === "bench" ? 42 : 40;
  const shoulderYMax = mode === "goalie" ? 30 : 28;
  const pantsYMin = mode === "goalie" ? 37 : 36;
  const pantsYMax = mode === "goalie" ? 47 : 51;

  // Track head bounding box for precise per-kid hair / ponytail / fishbowl placement
  let helmMinX = 64, helmMaxX = 0, helmMinY = 64, helmMaxY = 0;

  // HD-33: pre-classify template pixels so socks (dark lower-leg pixels hugging the red sock
  // stripes) can be told apart from pants, gloves & stick.
  const N = FRAME_SIZE * FRAME_SIZE;
  const cls = new Uint8Array(N); // 0 transparent, 1 helmet, 2 red trim, 3 white, 4 dark cloth, 5 other
  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      const i = y * FRAME_SIZE + x;
      const idx = i * 4;
      if (srcD[idx + 3] < 128) { cls[i] = 0; continue; }
      const r = srcD[idx], g = srcD[idx + 1], b = srcD[idx + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (b - Math.max(r, g) > 26 && b > 75 && y < 34) cls[i] = 1;
      else if (r - g > 58 && r - b > 58 && g < 115 && r > 90) cls[i] = 2;
      else if (sat < 30 && lum > 0.50) cls[i] = 3;
      else if (sat < 24 && lum >= 0.11 && lum <= 0.36) cls[i] = 4;
      else cls[i] = 5;
    }
  }
  const sockStripe = new Uint8Array(N);
  const sockBody = new Uint8Array(N);
  if ((recolorSocks || sockBandTone) && mode !== "goalie") {
    const sockTop = mode === "bench" ? 45 : 43;
    // Sock stripes = template red pixels low on the legs
    for (let y = sockTop; y < 58; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        if (cls[y * FRAME_SIZE + x] === 2) sockStripe[y * FRAME_SIZE + x] = 1;
      }
    }
    // Sock body = dark cloth pixels below the stripe line, within 5px of a sock stripe,
    // reached by stepping through dark cloth / outline pixels (never across the background).
    const dist = new Int16Array(N).fill(-1);
    const queue = [];
    for (let i = 0; i < N; i++) if (sockStripe[i]) { dist[i] = 0; queue.push(i); }
    for (let qi = 0; qi < queue.length; qi++) {
      const i = queue[qi];
      if (dist[i] >= 5) continue;
      const x = i % FRAME_SIZE, y = (i / FRAME_SIZE) | 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < sockTop || nx >= FRAME_SIZE || ny >= 58) continue;
          const j = ny * FRAME_SIZE + nx;
          if (dist[j] >= 0) continue;
          const cj = cls[j];
          if (cj !== 4 && cj !== 5 && cj !== 2) continue;
          const r = srcD[j * 4], g = srcD[j * 4 + 1], b = srcD[j * 4 + 2];
          if (cj === 5 && Math.max(r, g, b) >= 20) continue; // skip warm stick / skin tones
          dist[j] = dist[i] + 1;
          queue.push(j);
          if (cj === 4) sockBody[j] = 1;
        }
      }
    }
  }

  for (let y = 0; y < FRAME_SIZE; y++) {
    for (let x = 0; x < FRAME_SIZE; x++) {
      const idx = (y * FRAME_SIZE + x) * 4;
      const a = srcD[idx + 3];
      if (a < 128) {
        dstD[idx + 3] = 0;
        continue;
      }

      const r = srcD[idx];
      const g = srcD[idx + 1];
      const b = srcD[idx + 2];
      let nr = r, ng = g, nb = b;
      const pix = y * FRAME_SIZE + x;

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      // 1. Bright Cobalt Blue Helmet / Goalie Mask
      if (b - Math.max(r, g) > 26 && b > 75 && y < 34) {
        if (x < helmMinX) helmMinX = x;
        if (x > helmMaxX) helmMaxX = x;
        if (y < helmMinY) helmMinY = y;
        if (y > helmMaxY) helmMaxY = y;
        const t = Math.max(0, Math.min(1, (b - 75) / 155));
        if (loganMask) {
          // #75 Logan custom Hillsborough Hogs crimson/black goalie mask paint job!
          const topCrown = y < 17;
          const stripe = Math.abs(x - 31) <= 1 && y < 22;
          const col = stripe
            ? [248, 250, 252]
            : topCrown
              ? pickTone(loganRed, t)
              : pickTone(loganBlack, t);
          nr = col[0]; ng = col[1]; nb = col[2];
        } else {
          const col = pickTone(helmetTone, t);
          nr = col[0]; ng = col[1]; nb = col[2];
        }
      }
      // 2. Crimson Red Shoulder Yoke, Sleeve/Hem Trim, Sock Stripes & Goalie Pad Stripes
      // Require low green (g < 115) & strong red dominance so warm skin & wooden sticks are NEVER recolored!
      else if (r - g > 58 && r - b > 58 && g < 115 && r > 90) {
        const t = Math.max(0, Math.min(1, (r - 90) / 145));
        const tone = sockStripe[pix] && sockBandTone ? sockBandTone : (y <= shoulderYMax ? shoulderTone : trimTone);
        const col = pickTone(tone, t);
        nr = col[0]; ng = col[1]; nb = col[2];
      }
      // 3. Crisp White Jersey Body (with cool-gray 3-tone shading)
      else if (sat < 30 && lum > 0.50 && y >= jerseyYMin && y <= jerseyYMax) {
        // Avoid recoloring goalie cage/face in celly or goalie
        const inCellyFace = isCelly && y < 23 && x >= 26 && x <= 38;
        if (!inCellyFace) {
          const t = Math.max(0, Math.min(1, (lum - 0.52) / 0.45));
          let stripeTone = null;
          if (mode !== "goalie") {
            const yc = isCelly ? y + 1 : y; // celly arms-up frame sits ~1px higher
            if (chestTone && yc >= 23 && yc <= 24) stripeTone = chestTone;
            else if (waistTone && yc >= 29 && yc <= 30) stripeTone = waistTone;
          }
          const col = pickTone(stripeTone || jerseyTone, t);
          nr = col[0]; ng = col[1]; nb = col[2];
        }
      }
      // 4. Dark Charcoal Hockey Pants (recolored for #26 Hawkins red pants & colored team pants)
      else if (sat < 24 && lum >= 0.11 && lum <= 0.36 && y >= pantsYMin && y <= pantsYMax) {
        const t = Math.max(0, Math.min(1, (lum - 0.11) / 0.24));
        if (sockBody[pix] && socksTone) {
          const col = pickTone(socksTone, t);
          nr = col[0]; ng = col[1]; nb = col[2];
        } else if (recolorPants && !(sockBody[pix] && recolorSocks)) {
          const col = pickTone(pantsTone, t);
          nr = col[0]; ng = col[1]; nb = col[2];
        }
      }
      // HD-33: lower socks / skate socks below the pants band
      else if (sockBody[pix] && socksTone && y > pantsYMax) {
        const t = Math.max(0, Math.min(1, (lum - 0.11) / 0.24));
        const col = pickTone(socksTone, t);
        nr = col[0]; ng = col[1]; nb = col[2];
      }
      // 5. Optional skin tone variation on bench players
      else if (benchSkinTone && r > 170 && g > 110 && g < 215 && b > 65 && b < 175 && r > g + 15 && g > b + 15 && y < 26) {
        const t = Math.max(0, Math.min(1, (r - 175) / 75));
        const col = pickTone(benchSkinTone, t);
        nr = col[0]; ng = col[1]; nb = col[2];
      }

      dstD[idx] = nr;
      dstD[idx + 1] = ng;
      dstD[idx + 2] = nb;
      dstD[idx + 3] = 255;
    }
  }

  ctx.putImageData(dst, 0, 0);

  // =========================================================================
  // PER-KID 16-BIT PIXEL OVERLAYS (PONYTAILS, HAIR TUFTS, CLEAR FISHBOWLS)
  // =========================================================================
  if (mode !== "goalie" && helmMaxX > helmMinX && !isCelly) {
    // 1. Hair / Ponytail flowing out the back of the helmet (right side, since sprite faces LEFT)
    if (opts.ponytail === "long" || opts.ponytail === "short") {
      const hc = getHairColors(opts.hair);
      const px = Math.min(FRAME_SIZE - 8, helmMaxX);
      const py = helmMaxY - 3;
      const len = opts.ponytail === "long" ? 9 : 5;
      // Crisp 1px dark outline behind ponytail
      ctx.fillStyle = OUTLINE;
      for (let i = 0; i < len; i++) {
        const ox = px + Math.min(4, Math.floor(i * 0.55));
        const oy = py + i;
        ctx.fillRect(ox - 1, oy - 1, 5, 3);
      }
      // 3-tone pixel hair flow
      for (let i = 0; i < len; i++) {
        const ox = px + Math.min(4, Math.floor(i * 0.55));
        const oy = py + i;
        ctx.fillStyle = hc.shadow;
        ctx.fillRect(ox, oy, 3, 2);
        ctx.fillStyle = hc.base;
        ctx.fillRect(ox, oy, 2, 1);
        if (i % 2 === 0) {
          ctx.fillStyle = hc.highlight;
          ctx.fillRect(ox + 1, oy, 1, 1);
        }
      }
    } else if (opts.hair) {
      // Subtle authentic hair tuft peeking at the nape under helmet
      const hc = getHairColors(opts.hair);
      const nx = Math.min(FRAME_SIZE - 4, helmMaxX - 1);
      const ny = helmMaxY - 2;
      ctx.fillStyle = hc.shadow;
      ctx.fillRect(nx, ny, 2, 3);
      ctx.fillStyle = hc.base;
      ctx.fillRect(nx, ny, 2, 2);
      ctx.fillStyle = hc.highlight;
      ctx.fillRect(nx, ny, 1, 1);
    }

    // 2. Clear Fishbowl Full Shield (#7 Brody, #13 Pierce, #14 Landon, #28 Thomas, #42 Carter)
    if (opts.shield === "fishbowl") {
      const fx = Math.max(1, helmMinX - 1);
      const fy = helmMaxY - 4;
      ctx.fillStyle = "rgba(186, 230, 253, 0.56)";
      ctx.fillRect(fx, fy, 5, 6);
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(fx, fy, 2, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(fx, fy, 1, 1);
      ctx.fillStyle = "rgba(14, 17, 24, 0.72)";
      ctx.fillRect(fx, fy + 5, 5, 1);
    }
  }

  return c;
}


// =========================================================================
// HD-40c: NCHL MINI 6x5 CHEST CRESTS (Artsy spec) + stick blades checked forward
// Crests are baked into the cached per-kit skater frames (zero per-frame cost).
// Anchor = top-left crest pixel on the unflipped (left-facing) 64x64 raw frame.
// =========================================================================
const CREST_ANCHORS = {
  skating: [[25, 22], [32, 23], [34, 23], [30, 22]],
  actions: [[30, 24], [32, 24], [31, 28], [30, 31]],
};
const CRESTS = {
  hogs:    { m: [".MM.MM", "MMMMMM", "AMMMMM", "AMMKMM", ".MMMM."], home: { M: "#D42027", A: "#F4A3AD", K: "#14161B" }, away: { M: "#D42027", A: "#F4A3AD", K: "#14161B" } },
  jrcanes: { m: [".MMMM.", "MM..MM", "M.KK.M", "MM..MM", ".MMMM."], home: { M: "#FFFFFF", K: "#14161B" }, away: { M: "#CC0000", K: "#14161B" } },
  bears:   { m: ["MM..MM", "MMMMMM", "MKMMKM", "MMAAMM", ".MMMM."], home: { M: "#F1C531", A: "#FFF4C2", K: "#133F26" }, away: { M: "#1C5C39", A: "#F1C531", K: "#F1C531" } },
  thunder: { m: ["...MMM", "..MMM.", ".MMMM.", "..MMM.", "..MM.."], home: { M: "#00AED9" }, away: { M: "#24337A" } },
  raptors: { m: ["M...M.", ".M...M", ".M..M.", "M..M..", "M..M.."], home: { M: "#7ABDEA" }, away: { M: "#003667" } },
  comets:  { m: ["AM....", ".AM...", "..AMM.", "...MMK", "...MMM"], home: { M: "#F8C72D", A: "#FBFBFC", K: "#1C4EA8" }, away: { M: "#E85D12", A: "#1C4EA8", K: "#F8C72D" } },
  rabbits: { m: ["M..M..", "M..M..", "MMMMM.", "MKMMKM", ".MMMM."], home: { M: "#A5ACAF", K: "#002244" }, away: { M: "#002244", K: "#69BE28" } },
  storm:   { m: [".MMM..", "MMMMMM", ".MAA..", "..AA..", ".AA..."], home: { M: "#231F20", A: "#FFC940" }, away: { M: "#231F20", A: "#E31836" } },
  pirates: { m: [".MMMM.", "MMMMMM", "MKMMKM", ".MMMM.", ".MKKM."], home: { M: "#FFFFFF", K: "#14161B" }, away: { M: "#724C9F", K: "#14161B" } },
  royals:  { m: ["M.MM.M", "MMMMMM", "MKMMKM", "MMMMMM", ".AAAA."], home: { M: "#E5B73B", K: "#D42027", A: "#FFFFFF" }, away: { M: "#14161B", K: "#E5B73B", A: "#E5B73B" } },
};

// Stamps the crest onto an unflipped frame canvas. The later ctx.scale(-1, 1) for
// right-facing skaters mirrors the crest together with the sprite, so asymmetric
// motifs (hog snout, comet tail) always point the way the skater faces.
function stampChestCrest(canvas, srcKey, rawIdx, opts) {
  const crest = opts && opts.crest ? CRESTS[opts.crest] : null;
  const anchors = CREST_ANCHORS[srcKey];
  if (!crest || !anchors || !anchors[rawIdx]) return canvas;
  const pal = opts.crestKit === "away" ? crest.away : crest.home;
  const [ax, ay] = anchors[rawIdx];
  const ctx = canvas.getContext("2d");
  for (let ry = 0; ry < 5; ry++) {
    const row = crest.m[ry];
    for (let rx = 0; rx < 6; rx++) {
      const col = pal[row[rx]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(ax + rx, ay + ry, 1, 1);
    }
  }
  return canvas;
}

// =========================================================================
// CACHED PUBLIC SPRITE API (DROP-IN COMPATIBLE WITH draw.js)
// =========================================================================
const sheetCache = new Map();
const MAX_SHEET_CACHE = 72;

function releaseCanvasEntry(val) {
  if (!val) return;
  if (Array.isArray(val)) {
    for (const c of val) {
      if (c && typeof c.width === "number") { c.width = 0; c.height = 0; }
    }
  } else if (typeof val.width === "number") {
    val.width = 0; val.height = 0;
  }
}

function setSheetCache(key, val) {
  if (sheetCache.size >= MAX_SHEET_CACHE) {
    const oldestKey = sheetCache.keys().next().value;
    releaseCanvasEntry(sheetCache.get(oldestKey));
    sheetCache.delete(oldestKey);
  }
  sheetCache.set(key, val);
}

export function clearSpriteCache() {
  for (const val of sheetCache.values()) releaseCanvasEntry(val);
  sheetCache.clear();
  if (typeof spectatorCache !== "undefined" && spectatorCache) {
    for (const c of spectatorCache.values()) releaseCanvasEntry(c);
    spectatorCache.clear();
  }
}

function makeSkaterKey(prefix, opts) {
  return [
    prefix,
    opts.jersey || "",
    opts.shoulder || "",
    opts.trim || "",
    opts.pants || "",
    opts.helmet || "",
    opts.hair || "",
    opts.ponytail || "",
    opts.shield || "",
    opts.customMask || "",
    opts.socks || "",
    opts.sockBand || "",
    opts.chestStripe || "",
    opts.waistStripe || "",
    opts.goalieHelmet || "",
    opts.crest || "",
    opts.crestKit || "",
  ].join("|");
}

export function getSkaterSheet(sheetName, opts) {
  // Map draw.js sheet names ("skating", "slapshot", "actions") onto our 2 crisp skater sheets
  const srcKey = sheetName === "skating" ? "skating" : "actions";
  const rawFrames = rawImageData[srcKey];
  if (!rawFrames) return null;

  const key = makeSkaterKey(sheetName, opts);
  if (sheetCache.has(key)) return sheetCache.get(key);

  let frames;
  if (sheetName === "skating") {
    frames = rawFrames.map((fd, i) => stampChestCrest(recolorFrame(fd, "skating", i, opts), "skating", i, opts));
  } else if (sheetName === "slapshot") {
    // 0,1 = wind-up; 2,3 = follow-through
    const windup = stampChestCrest(recolorFrame(rawFrames[0], "actions", 0, opts), "actions", 0, opts);
    const follow = stampChestCrest(recolorFrame(rawFrames[1], "actions", 1, opts), "actions", 1, opts);
    frames = [windup, windup, follow, follow];
  } else {
    // "actions": 0=poke, 1=check, 2=recoil, 3=celly
    const windup = stampChestCrest(recolorFrame(rawFrames[0], "actions", 0, opts), "actions", 0, opts);
    const lunge  = stampChestCrest(recolorFrame(rawFrames[2], "actions", 2, opts), "actions", 2, opts);
    const celly  = stampChestCrest(recolorFrame(rawFrames[3], "actions", 3, opts), "actions", 3, opts);
    frames = [lunge, lunge, windup, celly];
  }

  setSheetCache(key, frames);
  return frames;
}

export function getGoalieFrames(opts) {
  const rawFrames = rawImageData.goalie;
  if (!rawFrames) return null;

  const key = makeSkaterKey("goalie", opts);
  if (sheetCache.has(key)) return sheetCache.get(key);

  const frames = rawFrames.map((fd, i) => recolorFrame(fd, "goalie", i, opts));
  setSheetCache(key, frames);
  return frames;
}

export function getBenchPlayerSprite(opts) {
  const rawFrames = rawImageData.bench;
  if (!rawFrames) return null;

  const fIdx = (opts.frameIdx || 0) % rawFrames.length;
  const key = [
    "bench",
    fIdx,
    opts.jersey || "",
    opts.shoulder || "",
    opts.trim || "",
    opts.pants || "",
    opts.helmet || "",
    opts.skin || "",
    opts.socks || "",
    opts.sockBand || "",
    opts.chestStripe || "",
    opts.waistStripe || "",
  ].join("|");
  if (sheetCache.has(key)) return sheetCache.get(key);

  const canvas = recolorFrame(rawFrames[fIdx], "bench", fIdx, opts);
  setSheetCache(key, canvas);
  return canvas;
}

// =========================================================================
// 16-BIT GBA SEATED BLEACHER SPECTATORS (20x24, VARIED JACKETS/HATS/CHEER)
// =========================================================================
class PixelCanvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.grid = new Array(w * h).fill(null);
  }
  px(x, y, col) {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    this.grid[iy * this.w + ix] = col;
  }
  get(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return null;
    return this.grid[y * this.w + x];
  }
  rect(x, y, w, h, col) {
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++) this.px(x + dx, y + dy, col);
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
    const sx = ix0 < ix1 ? 1 : -1, sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      this.px(ix0, iy0, col);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx) { err += dx; iy0 += sy; }
    }
  }
  addOutline(outlineCol = OUTLINE) {
    const toMark = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== null) continue;
        if (
          this.get(x - 1, y) !== null ||
          this.get(x + 1, y) !== null ||
          this.get(x, y - 1) !== null ||
          this.get(x, y + 1) !== null
        ) {
          toMark.push([x, y]);
        }
      }
    }
    for (const [x, y] of toMark) this.px(x, y, outlineCol);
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

  g.rect(6, 16, 8, 3, jeans.base);
  g.hline(6, 16, 8, jeans.hi);
  g.rect(5, 19, 3, 2, jeans.sh);
  g.rect(4, 21, 4, 2, "#1e2430");

  g.rect(6, 9, 8, 7, jacket.base);
  g.vline(6, 10, 6, jacket.hi);
  g.vline(13, 10, 6, jacket.sh);
  g.hline(7, 9, 6, jacket.hi);
  g.hline(7, 10, 5, "#e2e8f0");

  if (opts.cheering) {
    g.line(6, 11, 3, 5, jacket.hi);
    g.rect(2, 3, 2, 2, skin.base);
    g.line(13, 11, 16, 5, jacket.sh);
    g.rect(16, 3, 2, 2, skin.base);
  } else {
    g.rect(6, 12, 3, 3, jacket.hi);
    g.px(5, 14, skin.base);
    if (opts.hasCoffee) {
      g.rect(3, 12, 2, 3, "#f8fafc");
      g.hline(3, 12, 2, "#92400e");
    }
  }

  g.rect(7, 5, 5, 4, skin.base);
  g.px(7, 5, skin.hi);
  g.px(8, 6, "#0e1118");

  if (opts.hasBeanie) {
    g.hline(8, 2, 4, hat.hi);
    g.hline(7, 3, 6, hat.base);
    g.hline(7, 4, 6, hat.sh);
    g.rect(9, 1, 2, 1, "#f8fafc");
  } else if (opts.hasCap) {
    g.hline(7, 3, 5, hat.hi);
    g.hline(5, 4, 7, hat.base);
    g.px(11, 4, hat.sh);
  } else {
    g.hline(8, 3, 4, hat.hi);
    g.hline(7, 4, 6, hat.base);
    g.rect(11, 5, 2, 3, hat.sh);
  }

  g.addOutline(OUTLINE);
  const canvas = g.toCanvas();
  if (spectatorCache.size >= 80) {
    const oldest = spectatorCache.keys().next().value;
    releaseCanvasEntry(spectatorCache.get(oldest));
    spectatorCache.delete(oldest);
  }
  spectatorCache.set(key, canvas);
  return canvas;
}
