// Hogs Five — 16-bit GBA Pixel-Art Sprite Engine
// 4-frame skating cycle extracted & segmented from the 16-bit sprite sheet,
// plus dynamic per-player recoloring, ponytails, Bauer fishbowl vs wire cage,
// and matching 16-bit pixel-art Goalie sprites — cached on 64x64 offscreen canvases.

const SPRITE_SIZE = 64;
const ALPHA = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ALPHA_MAP = Object.create(null);
for (let i = 0; i < ALPHA.length; i++) ALPHA_MAP[ALPHA[i]] = i;

// 4 aligned 64x64 semantic-indexed skating frames (0=glide, 1=push-off, 2=recovery, 3=opposite stride)
const SKATER_RLE = [
"0:471,1,3,2:5,3,1,0:55,3,1:3,2:4,3:2,1,0:52,2,1:5,2:6,1,0:50,1,2:7,1:6,0:50,1:2,2,1,3:3,2:2,1:3,2,3,1,0:49,1,2:8,1:3,2:2,1,0:49,1,2:3,1,2:3,1:7,0:49,1,2:2,1,2:2,1,2,1,Q,1,Q,1,2,0:51,1,2,1:2,S,1,2,1,R,Q,1:3,0:51,1,2,1,R,Q,1:2,S:3,R,1,0:53,1:3,S,1:2,S,R,S:3,1,0:51,1:2,2,1:4,R,S:3,Q,0:53,1:2,Q,1:3,R:2,1:3,0:52,1:4,Q,1:2,R,S:3,0:51,1,8:4,C,1,C,1:5,0:50,1,9,8:2,9,8:2,B,1:2,0:54,8:3,9,8:4,C,B,0:53,1,8,1,9,8:5,9:2,0:53,6,5,1,5:8,0:52,1,6,1:2,5:4,1,5:2,1,0:52,6,5,1:2,5:4,1,5:2,1,0:51,1,5:2,1,5:5,1,5:2,1,0:51,1,5:2,1,5:5,1,5,1:2,0:50,1,5:3,1,5,6:2,C:2,1:3,0:51,5:4,1,C:3,B,5,1:3,0:51,5:4,1,5:5,1:4,0:49,1,5:4,1:2,5,6,5:3,1:3,0:49,B,C,6,5,6,1:3,5,6,5:3,1:2,0:49,5,B,C:3,5,1:3,6,5,6,C,1:3,0:47,1,5:3,6:2,B:3,1,B,C,5,1:2,H,1,0:48,1:3,5:4,1:2,B,1,6:3,G,1:2,0:48,1:9,6:3,1,G:2,1,0:48,1,D:5,1:5,D:2,G,1:2,0:48,1,D:6,1:3,D:3,G,1:2,0:48,1,D:6,1:3,D:2,1:4,0:48,1,D:4,E,D,1:5,D,1:2,C,0:48,1,D,1,D:4,1:8,E,C,0:47,1:3,D:3,1:6,D:2,0:2,C,W,0:46,1:6,0:2,1:2,D:4,0:3,W,X,0:45,I:5,1,0:2,1:2,I:4,0:3,1,W:2,0:43,1,I:5,1,0:2,1,I:4,1,0:4,1,W,1,0:42,K:4,J,1,0:3,1,K:4,1,0:5,1,W,0:41,1,I:3,K:2,1,0:3,1,I:4,1,0:6,V,W,0:40,1,I:4,1,0:3,1:2,I:3,1,0:8,V,X,0:38,J,1,I:4,1,0:3,J,1,I:3,1,0:9,V,X,0:37,1:4,L:2,0:4,L,1:3,L:2,0:9,1,W:2,0:36,1:4,L,1,0:4,1:2,M,1,L,1,0:10,V,W,V,0:35,1,L:2,1,P,1,0:4,1,L:3,N,1,0:11,V,W,1,0:6,1:3,0:24,1:2,L:4,M,1,0:2,1:2,L:3,1:2,M,1,0:10,V,W,1:4,W,Y,Z,1:3,0:23,1,L,1,L:3,1,L:2,1:4,L:3,1:2,M,1,0:10,V,W,X,W,V,W,X,Z,1:3,0:23,1:5,L:4,1,0,1:7,L,1,0:10,1,W,X,W,V,W,X,Y,1:2,0:24,L,O:2,L,0,1,P:3,0,L,O:2,M,0:2,M,P:2,1,0:14,1:3,0:27,M,O,P,M:3,P,O:2,L:2,O:8,L,0:45,L:7,1,0:236",
  "0:472,1,3:5,1:2,0:55,3,2:7,3,2,0:53,1:6,2:4,3,2,0:52,3,1,2:5,1:6,0:50,1,2:2,1,3:3,2:2,1:3,2,1:2,0:49,1,2:9,1:2,2,4,1,0:49,1,2:3,1,2:3,1:2,2,1,2,1:2,0:49,1,2:2,1:4,2,1,Q,1,Q,1,3,0:51,1,2,1:4,2,1,R,1:4,0:51,1,2,1:2,Q,1,2,R:2,S,1:2,0:52,1:4,R:2,1,S,R,S:3,1,0:51,1,2:2,1:2,Q,1,S:2,R,S,Q,1,0:53,1,T,1:3,S:3,1:2,0:52,1:4,Q,1:2,S,R:2,S,0:52,8:3,9,B,9,C,1:2,A,C,1,0:51,9:2,8:4,B,1:2,0:54,1,9,1,8:5,C,B,0:54,9,8:6,1,8,B,0:53,1,6,1,5:5,1,5:2,0:53,6:2,1,5:5,1,5:2,0:52,1,5,1:2,5:4,1,5:2,1,0:52,5:2,1,5:5,1,5:2,1,0:51,1,5:2,1:2,5:4,1,5:2,1,0:51,5:3,1:2,5:2,C:2,1:4,0:50,1,5:3,1,B,C:3,B,6,1:2,0:51,1,5:3,1,B,6:3,5,6,1:3,0:49,1,5:4,1:3,5:3,6,1:3,0:49,1,C,6,5:3,1:2,5:3,6,5,1:3,0:48,5,C:4,1:4,6,5,1,B,C,1:2,0:48,1,6,5:2,6,C:2,B,1:2,C:2,5,1,H,1:2,0:47,1:2,5:4,1:3,B,1:2,5:2,H,1,G,0:47,1:11,6:3,1,G,1,0:47,D:2,1,D:3,1:7,D,G,1,G,0:46,1,D:7,1:4,D:3,G,1,G,0:46,1,D,1,D:4,1:6,D:2,1:3,0:46,D:7,1:7,D,G,1,C,1,0:45,1,D:6,1:11,C,0:45,1:3,D:3,1,0:2,1:8,0,F,X,0:43,1,D:2,1:5,0:3,1:3,D:3,1,0:2,V,W,0:40,1,K,I:5,1:2,0:5,1,I:4,1,0:2,1,V,W,0:39,I,K:2,I:4,1,0:6,1,I:4,1,0:3,1,W,1,0:36,1:2,I:2,K:2,I:2,1:2,0:5,1,K:5,1,0:4,1,W,1,0:34,1:2,I:4,K:2,1,0:7,1:2,I:3,1,0:6,1,W,1,0:32,1:2,J,1,I:3,1:2,0:8,1,I:4,1,0:7,V,W,0:31,1,I:3,J,1:3,0:9,1:3,I:2,1,0:9,W,X,0:29,1,L:4,1:2,L,0:10,1:3,L,1,L,1,0:9,W,X,0:27,1,M,1,L:2,1:3,0:11,1:2,M,L,1,L,0:10,1,W,V,0:26,O:2,1:2,L:2,1:2,0:11,1:2,L:2,1:2,0:11,1,W,1,0:7,1:2,0:16,1,O,1:2,L:2,1:2,0:11,1:2,L:2,1:4,0:10,V,W,1:5,W,Z:2,1:2,0:16,L,O,0,1,L:2,1,0:11,1,L,1,L:3,1,M:2,1,0:9,V,W,X:2,W,V,W,Z:2,1:2,0:17,M,O,M,1,L:2,1,0:10,1:7,L:2,1,0:10,V,W,X,W,V,W,Y:2,1:2,0:18,M,O,P,1:2,0:11,M,O,P,0:2,1,M,P:2,0:12,1:6,0:22,M,O,1,0:12,O:2,P:4,O:3,1,0:55,L:8,0:225",
  "0:472,1,3:5,1,0:56,2:8,3,1,0:53,1,2,1:4,2:4,3,2,0:52,3,1,2:5,1:4,2,1,0:50,1,2:2,1:4,2:7,1,0:49,1:2,2:8,1:2,2,4,1,0:49,1,2:2,1:2,2:4,1,2:2,1:3,0:49,1,2:2,1:4,2,1,Q,1,Q,1,2,0:51,1,2,1:4,2,1,R,1:4,0:51,1,2,1:2,Q,1,2,S:3,R,1,0:52,1:4,R:2,1,S:5,0:52,1,2:2,1:2,R,1,R,S:3,R,1,0:53,1,U,1:3,R:2,S,R,1,0:52,1:2,T,1,Q,1:2,S:4,0:52,1,8:2,9,C,1,C,1:2,A,C,1,0:51,9,8:5,B,1:2,0:54,1,8,1,8:3,9:2,C,B,0:54,9,1,9:5,1,8,B,0:53,1,5,1,6,5:4,1,5:2,0:53,6,5,1,6,5:3,6,1,5:2,0:52,1,6,1:2,5:2,6,5:5,0:52,6:2,1:2,5:2,6,5,1,5:2,1,0:51,1,5:3,1,5:2,6:2,1,6:2,1,0:51,5:3,1:2,6:2,C:2,B,1:3,0:50,1,6,5:2,1,B,C:2,B,6,1:4,0:50,1,5:3,1:2,5:4,6,1:3,0:50,6,5:3,1:3,5:3,6,5,1:2,0:50,C:2,5:3,1:2,5:3,6,1:4,0:48,1,6,C:3,B,1:6,C,5,1:2,0:48,1,5:2,6:3,B,1:2,B,C,5,1:2,H,1:2,0:48,1:2,6,5:3,1:2,B,1:2,6:2,H,1,G,0:48,1:10,6:2,1,G:2,1,0:48,1,D,1,D:4,1:4,D:2,G,1,G,0:48,1,D,1,D:4,1:3,D,E,D,G,1:2,0:48,1,D,1,D:4,1:8,C,0:48,1,D,1,D:4,1:8,C:2,0:47,1,D,1,D:4,1:9,F,V,0:46,1:13,E,1,0,1,W,1,0:45,1:2,D,1:4,0,1:3,D:3,1,0:2,V,W,0:45,I:6,1,0:2,1:2,I:3,1,0:3,V,W,0:43,1,J,I:4,1,0:2,1:2,I:4,0:5,W,X,0:42,1,K:4,1:2,0:2,1,K:5,0:6,W:2,0:41,1,I:2,J,K:2,0:3,1,I:4,1,0:6,1,W,V,0:40,1,I:4,1,0:3,1,I:4,1,0:7,1,W,0:39,1:2,I:3,1,0:3,1:3,I,1:2,0:9,V,W,1,0:37,1:4,M,1,0:3,1:4,L:2,1,0:9,V,W,0:37,1,L,1:3,0:4,1:2,L,1:3,0:11,W:2,0:35,1:2,L:2,1,M,0:4,1:2,L:3,N,0:11,1,W:2,0:6,1,Z,1:2,0:24,1:2,L:2,1,O,1:2,0:2,1:2,L:3,N,1:3,0:9,1,W:2,1:3,W:2,Z:2,1:2,0:24,1,L:5,1,M,L,0,1,L,1,L:3,1,M:2,0:10,V,W:2,X,W:3,Z:2,1:2,0:24,1:6,L:2,1,0,1:6,L:3,0:11,V,W:5,Y:2,1,0:25,P,O,M,0,1:2,P:2,1,0,P,O,P,0:3,P:3,0:45,O:2,P:3,M,O:2,P,0,P,O:8,0:45,L:8,0:236",
  "0:472,1,3:5,1,0:56,2:8,3,1,0:53,1,2,1:4,2:4,3,2,0:52,3,1:2,2:4,1:6,0:50,1,2,1:5,2:7,1,0:49,1,2:2,1,2:6,1:2,2,4,1,0:49,1,2:3,1,2:3,1:2,2:2,1:3,0:49,1,2:2,1:4,2,1,Q,1,Q,1,2,0:51,1,2,1:4,2,1,R,1:4,0:51,1,2,1:2,Q,1,2,S,R,S,R,1,0:52,1:4,R:2,1,R:2,S,R,S,1,0:51,1,2:2,1:2,R,1,R,S:2,R,Q,1,0:53,1:5,S:3,1:2,0:52,1:4,Q,1:2,S:4,0:52,8:2,9,8,B,1,C,1:2,C,A,9,0:51,9,8:2,9,8:2,B,1:2,0:54,1,8,1,8,9:2,8:2,C,B,0:54,8,1,9,8:6,B,1,0:52,1,5,1,5:5,1,5:2,0:53,6,5,1,5:5,1,5:2,0:52,1,6,1:2,5:4,1,5:3,0:52,6,5,1:2,5:4,1,5:2,1,0:51,1,5:2,1:2,5:4,1,5:2,1,0:51,6,5:2,1:2,6:2,C:2,B,1:3,0:50,1,6:2,5,1,B,C:2,6,5,1:4,0:50,5:4,1:2,6,5:4,1:3,0:50,5,6:2,5,1:3,5:5,1:3,0:48,1,C:2,5,6:2,1:3,5:3,1:4,0:48,1,5,C:4,1:6,C,5,1,G,1,0:47,1,5:3,6:2,1:3,B,C,5,1:2,H,1:2,0:47,1:4,5:3,1:2,B,1,6:3,1:3,0:47,1,5,1:9,6,5,1,G,1:2,0:47,D:2,1,D:4,1:5,D:2,G,1,G,0:47,D:7,1:5,D:2,G,1:2,0:46,1,D,1,D:4,1:10,C,0:46,1,D,1,D:4,1:10,H,C,0:45,1:2,D:5,1,0,1:8,0,C,W,0:44,1:8,0:2,1:4,D:2,1,0,1,W:2,0:42,1,D:3,1:3,0:5,1:2,D:3,1,0:2,1,W,1,0:40,K,J,I:5,1,0:5,1:2,I:3,1,0:3,1,W,0:39,1,I,K,I:4,1:2,0:4,1,K:2,I:3,1,0:4,V,W,0:37,1,I:3,K,I:2,1:2,0:5,1:2,J,K:3,1,0:5,W,X,0:35,1:2,I:4,K:2,0:7,1:2,I:4,0:7,W:2,0:34,1:2,I:3,1:2,0:8,1:2,I:3,1,0:7,1,W,V,0:32,1,I:2,1:4,0:9,1:2,I,1:3,0:8,1,W,V,0:30,1,L:3,1,L:2,0:10,1:4,L,1,0:9,V,W,1,0:29,1:2,L,1:3,0:11,1,L:2,1:2,0:11,V,W,0:27,1,P,1,L:2,1,L,1,0:10,1:2,L:3,N,1,0:11,V,W,0:6,1:4,0:16,L,O,P,1,L:2,1:2,0:10,1:2,L:3,1,N,1:2,0:9,1,W:2,1:4,W,Z:2,1:2,0:17,M,P,0,1,L,1:2,0:10,1:4,L:4,M,1,0:9,1,W:2,X,W,V,W,Z:2,1:2,0:18,M,P,M,1,L:2,1,0:10,1:9,0:10,1,W:3,V,W,Y:2,1:2,0:19,M,O,P,1:3,0:9,P,O:2,0:3,M,P,O,1,0:40,M,O,P,0:11,M,O:8,1,0:41,1,0:246",
];

function decodeRLE(str) {
  const out = new Uint8Array(SPRITE_SIZE * SPRITE_SIZE);
  let pos = 0;
  const parts = str.split(",");
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const colon = p.indexOf(":");
    if (colon === -1) {
      out[pos++] = ALPHA_MAP[p];
    } else {
      const val = ALPHA_MAP[p.slice(0, colon)];
      const cnt = parseInt(p.slice(colon + 1), 10);
      out.fill(val, pos, pos + cnt);
      pos += cnt;
    }
  }
  return out;
}

const DECODED_SKATER_FRAMES = SKATER_RLE.map(decodeRLE);

function parseHex(hex) {
  const h = (hex || "#222630").replace("#", "");
  if (h.length === 3) {
    return [
      parseInt(h[0] + h[0], 16),
      parseInt(h[1] + h[1], 16),
      parseInt(h[2] + h[2], 16),
    ];
  }
  return [
    parseInt(h.slice(0, 2), 16) || 0,
    parseInt(h.slice(2, 4), 16) || 0,
    parseInt(h.slice(4, 6), 16) || 0,
  ];
}

// Smart 16-bit GBA shading: keeps white crisp snow-white, black rich charcoal, and team colors vivid
function shadeRGB(hex, role) {
  const [r, g, b] = parseHex(hex);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;

  // Very light colors (white jerseys, white helmets)
  if (luma > 200) {
    if (role === "dark") return [Math.round(r * 0.80), Math.round(g * 0.83), Math.round(b * 0.88)];
    if (role === "hi") return [255, 255, 255];
    return [Math.min(255, Math.round(r * 0.98)), Math.min(255, Math.round(g * 0.99)), Math.min(255, Math.round(b * 1.0))];
  }

  // Very dark colors (black jerseys, helmets, pants, socks)
  if (luma < 45) {
    if (role === "dark") return [Math.max(18, Math.round(r * 0.85)), Math.max(20, Math.round(g * 0.85)), Math.max(26, Math.round(b * 0.90))];
    if (role === "hi") return [Math.min(255, r + 52), Math.min(255, g + 55), Math.min(255, b + 62)];
    return [Math.min(255, r + 18), Math.min(255, g + 20), Math.min(255, b + 24)];
  }

  // Mid/saturated team colors (red, orange, royal blue, green, purple, gold, grey)
  if (role === "dark") return [Math.round(r * 0.68), Math.round(g * 0.68), Math.round(b * 0.72)];
  if (role === "hi") {
    return [
      Math.min(255, Math.round(r + (255 - r) * 0.34)),
      Math.min(255, Math.round(g + (255 - g) * 0.34)),
      Math.min(255, Math.round(b + (255 - b) * 0.34)),
    ];
  }
  return [r, g, b];
}

function buildPalette(opts) {
  const helmet = opts.helmet || "#181a20";
  const jersey = opts.jersey || "#16181f";
  const shoulder = opts.shoulder || "#9aa3b2";
  const trim = opts.trim || "#d42027";
  const pants = opts.pants || "#14161b";
  const socks = opts.socks || "#14161b";
  const sockBand = opts.sockBand || "#d42027";

  return [
    [0, 0, 0, 0],                                // 0: transparent
    [13, 15, 21, 255],                           // 1: crisp 1px black pixel-art outline
    [...shadeRGB(helmet, "dark"), 255],          // 2: helmet_dark
    [...shadeRGB(helmet, "mid"), 255],           // 3: helmet_mid
    [...shadeRGB(helmet, "hi"), 255],            // 4: helmet_hi
    [...shadeRGB(jersey, "dark"), 255],          // 5: jersey_dark
    [...shadeRGB(jersey, "mid"), 255],           // 6: jersey_mid
    [...shadeRGB(jersey, "hi"), 255],            // 7: jersey_hi
    [...shadeRGB(shoulder, "dark"), 255],        // 8: shoulder_dark
    [...shadeRGB(shoulder, "mid"), 255],         // 9: shoulder_mid
    [...shadeRGB(shoulder, "hi"), 255],          // 10: shoulder_hi
    [...shadeRGB(trim, "dark"), 255],            // 11: trim_dark
    [...shadeRGB(trim, "mid"), 255],             // 12: trim_mid
    [...shadeRGB(pants, "dark"), 255],           // 13: pants_dark
    [...shadeRGB(pants, "mid"), 255],            // 14: pants_mid
    [...shadeRGB(pants, "hi"), 255],             // 15: pants_hi
    [22, 25, 32, 255],                           // 16: gloves_dark (always black)
    [52, 58, 70, 255],                           // 17: gloves_mid
    [...shadeRGB(socks, "dark"), 255],           // 18: socks_dark
    [...shadeRGB(socks, "mid"), 255],            // 19: socks_mid
    [...shadeRGB(sockBand, "mid"), 255],         // 20: sockBand
    [18, 21, 28, 255],                           // 21: skate_dark
    [50, 56, 68, 255],                           // 22: skate_mid
    [244, 247, 252, 255],                        // 23: laces_white
    [240, 246, 255, 255],                        // 24: blade_hi
    [168, 182, 200, 255],                        // 25: blade_mid
    [200, 138, 98, 255],                         // 26: skin_dark
    [240, 186, 144, 255],                        // 27: skin_mid
    [253, 219, 188, 255],                        // 28: skin_hi
    [76, 42, 22, 255],                           // 29: hair_dark
    [122, 72, 38, 255],                          // 30: hair_mid
    [106, 60, 26, 255],                          // 31: stick_dark
    [156, 98, 46, 255],                          // 32: stick_mid
    [202, 142, 82, 255],                         // 33: stick_hi
    [206, 214, 224, 255],                        // 34: tape_mid
    [248, 251, 255, 255],                        // 35: tape_hi
  ];
}

function px(ctx, x, y, color, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// Crisp 16-bit pixel-art ponytail out the back of the helmet (#74 shorter; #28, #24, #38 longer)
function drawPonytailOverlay(ctx, type, frameIdx) {
  const dy = (frameIdx === 1 || frameIdx === 3) ? 1 : 0;
  const out = "#0d0f15";
  const dark = "#4f2c16";
  const mid = "#7a4724";
  const hi = "#a8683a";

  if (type === "short") {
    const rows = [
      [18, 14 + dy, 3, out],
      [16, 15 + dy, 5, out],
      [15, 16 + dy, 6, out],
      [15, 17 + dy, 5, out],
      [16, 18 + dy, 3, out],
    ];
    for (const [x, y, w, c] of rows) px(ctx, x, y, c, w, 1);
    px(ctx, 18, 15 + dy, hi, 2, 1);
    px(ctx, 17, 16 + dy, mid, 3, 1);
    px(ctx, 16, 16 + dy, hi, 1, 1);
    px(ctx, 16, 17 + dy, dark, 3, 1);
    px(ctx, 20, 15 + dy, "#d42027", 1, 2);
  } else {
    const rows = [
      [17, 14 + dy, 4, out],
      [15, 15 + dy, 6, out],
      [14, 16 + dy, 6, out],
      [13, 17 + dy, 6, out],
      [12, 18 + dy, 6, out],
      [12, 19 + dy, 5, out],
      [13, 20 + dy, 4, out],
      [14, 21 + dy, 3, out],
    ];
    for (const [x, y, w, c] of rows) px(ctx, x, y, c, w, 1);
    px(ctx, 17, 15 + dy, hi, 3, 1);
    px(ctx, 15, 16 + dy, hi, 2, 1);
    px(ctx, 17, 16 + dy, mid, 2, 1);
    px(ctx, 14, 17 + dy, mid, 4, 1);
    px(ctx, 13, 18 + dy, mid, 3, 1);
    px(ctx, 16, 18 + dy, dark, 1, 1);
    px(ctx, 13, 19 + dy, dark, 3, 1);
    px(ctx, 14, 20 + dy, dark, 2, 1);
    px(ctx, 20, 15 + dy, "#d42027", 1, 2);
  }
}

// Clear Bauer Concept 3 polycarbonate "fishbowl" shield vs subtle pixel wire cage
function drawFaceProtectionOverlay(ctx, shield) {
  if (shield === "fishbowl") {
    // Translucent icy-blue polycarbonate curved bubble shield from helmet brow to chin
    ctx.fillStyle = "rgba(180, 230, 255, 0.46)";
    ctx.fillRect(30, 13, 5, 1);
    ctx.fillRect(30, 14, 6, 5);
    ctx.fillRect(30, 19, 5, 1);
    ctx.fillRect(31, 20, 3, 1);

    // Crisp icy rim outline on curved front & chin
    px(ctx, 35, 13, "rgba(224, 246, 255, 0.94)", 1, 1);
    px(ctx, 36, 14, "rgba(224, 246, 255, 0.96)", 1, 5);
    px(ctx, 35, 19, "rgba(205, 236, 255, 0.94)", 1, 1);
    px(ctx, 31, 20, "rgba(185, 224, 248, 0.92)", 4, 1);

    // Bright white pixel specular glare streak (signature glossy fishbowl reflection!)
    px(ctx, 34, 14, "#ffffff", 1, 2);
    px(ctx, 35, 15, "#ffffff", 1, 2);
    px(ctx, 33, 14, "rgba(255,255,255,0.78)", 1, 1);

    // Tiny dark chin-vent slots at bottom of Bauer Concept 3 shield
    px(ctx, 32, 19, "#1e293b", 1, 1);
    px(ctx, 34, 19, "#1e293b", 1, 1);
  } else {
    // Standard wire hockey cage — crisp dark-slate & silver pixel bars over lower face
    const wire = "rgba(71, 85, 105, 0.88)";
    const wireHi = "rgba(148, 163, 184, 0.85)";
    px(ctx, 30, 15, wire, 5, 1);
    px(ctx, 30, 17, wire, 5, 1);
    px(ctx, 30, 19, wire, 4, 1);
    px(ctx, 32, 14, wireHi, 1, 6);
    px(ctx, 35, 14, wire, 1, 5);
  }
}

// Build 4 cached 64x64 canvases for a skater's exact visual config
const skaterCache = new Map();

export function getSkaterFrames(opts) {
  const key = [
    opts.jersey, opts.shoulder, opts.trim, opts.pants,
    opts.helmet, opts.socks, opts.sockBand,
    opts.ponytail || "", opts.shield || "cage",
  ].join("|");

  const cached = skaterCache.get(key);
  if (cached) return cached;

  const palette = buildPalette(opts);
  const frames = DECODED_SKATER_FRAMES.map((grid, fIdx) => {
    const c = document.createElement("canvas");
    c.width = SPRITE_SIZE;
    c.height = SPRITE_SIZE;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    if (opts.ponytail) {
      drawPonytailOverlay(ctx, opts.ponytail, fIdx);
    }

    const img = ctx.getImageData(0, 0, SPRITE_SIZE, SPRITE_SIZE);
    const data = img.data;
    for (let i = 0; i < grid.length; i++) {
      const idx = grid[i];
      if (idx === 0) continue;
      const col = palette[idx];
      const off = i * 4;
      data[off] = col[0];
      data[off + 1] = col[1];
      data[off + 2] = col[2];
      data[off + 3] = col[3];
    }
    ctx.putImageData(img, 0, 0);

    drawFaceProtectionOverlay(ctx, opts.shield);

    return c;
  });

  skaterCache.set(key, frames);
  return frames;
}

// =========================================================================
// MATCHING 16-BIT PIXEL-ART GOALIE SPRITE (2 READY/BUTTERFLY FRAMES)
// Wide leg pads, blocker, catching glove, goalie stick, & simple white goalie mask!
// =========================================================================
const goalieCache = new Map();

function rgbStr(arr) {
  return "rgb(" + arr[0] + "," + arr[1] + "," + arr[2] + ")";
}

function drawGoalieFrame(opts, bobY) {
  const c = document.createElement("canvas");
  c.width = SPRITE_SIZE;
  c.height = SPRITE_SIZE;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const out = "#0d0f15";
  const jDark = rgbStr(shadeRGB(opts.jersey, "dark"));
  const jMid  = rgbStr(shadeRGB(opts.jersey, "mid"));
  const jHi   = rgbStr(shadeRGB(opts.jersey, "hi"));
  const sDark = rgbStr(shadeRGB(opts.shoulder, "dark"));
  const sMid  = rgbStr(shadeRGB(opts.shoulder, "mid"));
  const sHi   = rgbStr(shadeRGB(opts.shoulder, "hi"));
  const tMid  = rgbStr(shadeRGB(opts.trim, "mid"));
  const pDark = rgbStr(shadeRGB(opts.pants, "dark"));
  const pMid  = rgbStr(shadeRGB(opts.pants, "mid"));
  const hDark = rgbStr(shadeRGB(opts.helmet || "#181a20", "dark"));
  const hMid  = rgbStr(shadeRGB(opts.helmet || "#181a20", "mid"));
  const hHi   = rgbStr(shadeRGB(opts.helmet || "#181a20", "hi"));

  const padHi = "#ffffff";
  const padMid = "#e2eaf4";
  const padDark = "#a8b8cc";
  const woodDark = "#6e3e1b";
  const woodMid = "#a0642f";
  const woodHi = "#cf9255";

  const y0 = bobY;

  // --- 1. GOALIE STICK (angled forward to right, resting on ice) ---
  for (let i = 0; i < 15; i++) {
    const sx = 36 + Math.round(i * 0.68);
    const sy = 35 + y0 + i;
    px(ctx, sx - 1, sy, out, 4, 2);
    px(ctx, sx, sy, i < 7 ? woodMid : woodHi, 2, 1);
  }
  // Wide goalie paddle
  px(ctx, 44, 47 + y0, out, 5, 10);
  px(ctx, 45, 48 + y0, woodMid, 3, 8);
  px(ctx, 46, 48 + y0, woodHi, 1, 7);
  px(ctx, 45, 53 + y0, woodDark, 3, 2);
  // Taped goalie blade along ice
  px(ctx, 44, 56, out, 14, 4);
  px(ctx, 57, 57, out, 1, 2);
  px(ctx, 45, 57, "#e2e8f0", 12, 2);
  px(ctx, 47, 57, "#ffffff", 8, 1);

  // --- 2. CURVED GOALIE LEG PADS (butterfly-ready crouch, knee rolls) ---
  // Back/left leg pad
  px(ctx, 15, 42, out, 9, 1);
  px(ctx, 14, 43, out, 11, 15);
  px(ctx, 15, 43, padMid, 9, 14);
  px(ctx, 16, 43, padHi, 4, 13);
  px(ctx, 22, 44, padDark, 2, 13);
  px(ctx, 15, 46, tMid, 9, 2);
  px(ctx, 15, 50, padDark, 9, 1); // knee roll crease
  px(ctx, 15, 53, sMid, 9, 2);
  // Left skate
  px(ctx, 13, 57, out, 12, 3);
  px(ctx, 14, 58, "#1e293b", 10, 1);
  px(ctx, 14, 59, "#e2e8f0", 10, 1);

  // Front/right leg pad
  px(ctx, 27, 42, out, 9, 1);
  px(ctx, 26, 43, out, 11, 15);
  px(ctx, 27, 43, padMid, 9, 14);
  px(ctx, 28, 43, padHi, 4, 13);
  px(ctx, 34, 44, padDark, 2, 13);
  px(ctx, 27, 46, tMid, 9, 2);
  px(ctx, 27, 50, padDark, 9, 1); // knee roll crease
  px(ctx, 27, 53, sMid, 9, 2);
  // Right skate
  px(ctx, 26, 57, out, 12, 3);
  px(ctx, 27, 58, "#1e293b", 10, 1);
  px(ctx, 27, 59, "#e2e8f0", 10, 1);

  // --- 3. GOALIE PANTS ---
  px(ctx, 16, 36 + y0, out, 19, 7);
  px(ctx, 17, 37 + y0, pMid, 17, 5);
  px(ctx, 17, 40 + y0, pDark, 17, 2);

  // --- 4. ROUNDED GOALIE JERSEY TORSO & SHOULDERS ---
  px(ctx, 18, 20 + y0, out, 15, 1);
  px(ctx, 15, 21 + y0, out, 21, 2);
  px(ctx, 14, 23 + y0, out, 23, 14);
  // Shoulder yoke (curved)
  px(ctx, 18, 21 + y0, sHi, 15, 1);
  px(ctx, 16, 22 + y0, sMid, 19, 3);
  px(ctx, 31, 22 + y0, sDark, 4, 3);
  // Jersey body
  px(ctx, 15, 25 + y0, jMid, 21, 11);
  px(ctx, 16, 25 + y0, jHi, 6, 9);
  px(ctx, 31, 25 + y0, jDark, 5, 11);
  // Trim lines (collar/yoke + hem)
  px(ctx, 15, 25 + y0, tMid, 21, 1);
  px(ctx, 15, 33 + y0, tMid, 21, 2);

  // --- 5. CURVED CATCHING GLOVE (TRAPPER) raised on left ---
  px(ctx, 10, 23 + y0, out, 6, 1);
  px(ctx, 9, 24 + y0, out, 8, 9);
  px(ctx, 10, 33 + y0, out, 6, 1);
  px(ctx, 10, 24 + y0, padHi, 6, 8);
  px(ctx, 11, 25 + y0, tMid, 4, 4); // trapper pocket
  px(ctx, 10, 30 + y0, padDark, 6, 2);

  // --- 6. BLOCKER on stick hand ---
  px(ctx, 35, 29 + y0, out, 7, 1);
  px(ctx, 34, 30 + y0, out, 8, 9);
  px(ctx, 35, 39 + y0, out, 6, 1);
  px(ctx, 35, 30 + y0, padHi, 6, 8);
  px(ctx, 36, 32 + y0, tMid, 4, 2);
  px(ctx, 39, 30 + y0, padDark, 2, 8);

  // --- 7. ROUNDED GOALIE HELMET + SIMPLE WHITE CONTOURED MASK (NO WIRE CAGE!) ---
  // Rounded dome top
  px(ctx, 21, 7 + y0, out, 10, 1);
  px(ctx, 19, 8 + y0, out, 14, 2);
  px(ctx, 18, 10 + y0, out, 16, 9);
  px(ctx, 20, 19 + y0, out, 13, 2);
  // Helmet back shell
  px(ctx, 21, 8 + y0, hHi, 9, 2);
  px(ctx, 19, 10 + y0, hMid, 12, 8);
  px(ctx, 19, 16 + y0, hDark, 7, 3);

  // Smooth contoured white goalie mask front shell
  px(ctx, 25, 9 + y0, out, 9, 1);
  px(ctx, 24, 10 + y0, out, 11, 9);
  px(ctx, 25, 19 + y0, out, 9, 2);
  px(ctx, 25, 10 + y0, "#ffffff", 9, 8);
  px(ctx, 26, 18 + y0, "#dce5f0", 7, 2);
  // Team accent forehead stripe
  px(ctx, 28, 10 + y0, tMid, 3, 2);
  // Clean dark contoured eye slit (simple goalie mask, NO wire bars!)
  px(ctx, 27, 13 + y0, "#141821", 7, 2);
  px(ctx, 28, 13 + y0, "#334155", 2, 1);
  // Subtle chin vent dots
  px(ctx, 29, 18 + y0, "#64748b", 1, 1);
  px(ctx, 31, 18 + y0, "#64748b", 1, 1);

  return c;
}

export function getGoalieFrames(opts) {
  const key = [
    "G", opts.jersey, opts.shoulder, opts.trim, opts.pants, opts.helmet || "#181a20",
  ].join("|");

  const cached = goalieCache.get(key);
  if (cached) return cached;

  const frames = [drawGoalieFrame(opts, 0), drawGoalieFrame(opts, 1)];
  goalieCache.set(key, frames);
  return frames;
}
