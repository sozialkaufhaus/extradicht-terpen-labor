/**
 * Procedural pixel-art generator for "ExtraDicht – Das Terpen-Labor".
 * Renders crisp low-res sprites onto offscreen canvases and scales them up
 * with imageSmoothingEnabled = false.
 */

// ---------------------------------------------------------------------------
// Deterministic Hashing & PRNG
// ---------------------------------------------------------------------------

function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (seed >>> 0) || 0x9e3779b9;
  }
  const str = String(seed ?? 'extradicht');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 0x9e3779b9;
}

function createRng(seed) {
  let state = hashSeed(seed);
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function createScaledCanvas(srcW, srcH, dstW, dstH, drawFn) {
  const src = document.createElement('canvas');
  src.width = srcW;
  src.height = srcH;
  const sctx = src.getContext('2d');
  sctx.imageSmoothingEnabled = false;

  drawFn(sctx, srcW, srcH);

  const dst = document.createElement('canvas');
  dst.width = dstW;
  dst.height = dstH;
  const dctx = dst.getContext('2d');
  dctx.imageSmoothingEnabled = false;
  dctx.drawImage(src, 0, 0, dstW, dstH);

  return dst.toDataURL('image/png');
}

function px(ctx, x, y, color, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
}

// ---------------------------------------------------------------------------
// Visitor Portrait Generator (32x32 -> 128x128)
// ---------------------------------------------------------------------------

const SKIN_PALETTES = [
  { base: '#f5cfa0', shadow: '#d6a374', highlight: '#ffe4c2' },
  { base: '#e4b082', shadow: '#bf8558', highlight: '#f5caa2' },
  { base: '#c68b59', shadow: '#9c663b', highlight: '#dba474' },
  { base: '#8d5524', shadow: '#663a14', highlight: '#a86b36' },
  { base: '#61391c', shadow: '#42240f', highlight: '#7a4b2a' },
  { base: '#f0c4b8', shadow: '#cc9588', highlight: '#ffded5' },
];

const HAIR_COLORS = [
  { base: '#1e1b18', shadow: '#0e0c0a', highlight: '#38332e' },
  { base: '#4a2e1b', shadow: '#2e1a0d', highlight: '#69442b' },
  { base: '#8c5228', shadow: '#633717', highlight: '#ad6d3e' },
  { base: '#d4a64a', shadow: '#a87d2a', highlight: '#ebbf67' },
  { base: '#9e3b24', shadow: '#702413', highlight: '#bf5239' },
  { base: '#8f969c', shadow: '#636a70', highlight: '#b8bfc4' },
  { base: '#3d5a47', shadow: '#263b2d', highlight: '#567a62' },
  { base: '#4d3a5c', shadow: '#31233d', highlight: '#6b537d' },
];

const COAT_PALETTES = [
  { base: '#3d4f3f', shadow: '#28362a', lapel: '#526955', shirt: '#d4d0c5' }, // Olive bureaucrat
  { base: '#2c3e50', shadow: '#1a252f', lapel: '#3d566e', shirt: '#c9d1d9' }, // Slate jacket
  { base: '#5e493a', shadow: '#3e2f24', lapel: '#785f4d', shirt: '#e0d6c8' }, // Brown trench
  { base: '#c8cdd0', shadow: '#9aa1a6', lapel: '#e1e5e8', shirt: '#3a506b' }, // Lab coat
  { base: '#4a3545', shadow: '#30202c', lapel: '#664a5f', shirt: '#d6cbd3' }, // Plum coat
  { base: '#3b3b3b', shadow: '#222222', lapel: '#545454', shirt: '#8fa382' }, // Charcoal hoodie/jacket
];

const HAT_COLORS = [
  { base: '#783328', shadow: '#4f1f17', accent: '#a14b3d' },
  { base: '#2e473b', shadow: '#1c2e25', accent: '#486b5a' },
  { base: '#3b4252', shadow: '#242933', accent: '#5e687d' },
  { base: '#8a6b32', shadow: '#5e471e', accent: '#b08b46' },
  { base: '#4c3b54', shadow: '#312536', accent: '#6d5778' },
];

const BG_PALETTES = [
  { bg: '#161f1b', grid: '#1d2924', frame: '#2a3831' },
  { bg: '#1a1d24', grid: '#232730', frame: '#323845' },
  { bg: '#1f1c16', grid: '#2b261e', frame: '#3b3429' },
];

const EYE_COLORS = ['#1d2b36', '#2b4736', '#3d2817', '#1c1c1c', '#3c4f6e'];

/**
 * Generates a 32x32 pixel-art visitor portrait scaled to 128x128 PNG data URL.
 * @param {string|number} seed
 * @param {'neutral'|'happy'|'annoyed'} mood
 * @returns {string} PNG data URL
 */
export function generateVisitorPortrait(seed, mood = 'neutral') {
  const rng = createRng(seed);
  const skin = pick(rng, SKIN_PALETTES);
  const hair = pick(rng, HAIR_COLORS);
  const coat = pick(rng, COAT_PALETTES);
  const hatColor = pick(rng, HAT_COLORS);
  const bg = pick(rng, BG_PALETTES);
  const eyeColor = pick(rng, EYE_COLORS);

  const hairStyle = Math.floor(rng() * 6); // 0..5
  const hatType = rng() < 0.42 ? Math.floor(rng() * 4) : -1; // -1 none, 0 beanie, 1 cap, 2 fedora, 3 beret
  const glassesType = rng() < 0.38 ? Math.floor(rng() * 3) : -1; // -1 none, 0 square, 1 round, 2 shades
  const hasBeard = rng() < 0.28;
  const hasMustache = !hasBeard && rng() < 0.22;
  const noseType = Math.floor(rng() * 3);
  const headWidth = rng() < 0.5 ? 12 : 10;
  const headX = Math.floor((32 - headWidth) / 2);

  return createScaledCanvas(32, 32, 128, 128, (ctx) => {
    // 1. Background & subtle booth grid
    px(ctx, 0, 0, bg.bg, 32, 32);
    for (let y = 2; y < 30; y += 4) {
      px(ctx, 2, y, bg.grid, 28, 1);
    }
    for (let x = 2; x < 30; x += 6) {
      px(ctx, x, 2, bg.grid, 1, 28);
    }
    // Booth window frame border
    px(ctx, 0, 0, bg.frame, 32, 1);
    px(ctx, 0, 31, bg.frame, 32, 1);
    px(ctx, 0, 0, bg.frame, 1, 32);
    px(ctx, 31, 0, bg.frame, 1, 32);

    // 2. Torso / Coat / Shoulders
    px(ctx, 6, 24, coat.base, 20, 8);
    px(ctx, 5, 26, coat.shadow, 2, 6);
    px(ctx, 25, 26, coat.shadow, 2, 6);
    px(ctx, 7, 23, coat.base, 18, 2);
    // Shirt V-neck
    px(ctx, 13, 23, coat.shirt, 6, 9);
    px(ctx, 14, 24, coat.shirt, 4, 8);
    // Lapels
    px(ctx, 11, 24, coat.lapel, 2, 6);
    px(ctx, 19, 24, coat.lapel, 2, 6);
    px(ctx, 12, 26, coat.lapel, 1, 5);
    px(ctx, 19, 26, coat.lapel, 1, 5);
    // ID badge or pocket detail
    if (rng() < 0.55) {
      px(ctx, 21, 27, '#d9d2b6', 3, 3);
      px(ctx, 22, 28, '#5c856b', 1, 1);
    }

    // 3. Neck
    px(ctx, 13, 20, skin.shadow, 6, 4);
    px(ctx, 14, 20, skin.base, 4, 3);

    // 4. Back hair (for longer styles if no hat)
    if (hatType === -1 && (hairStyle === 3 || hairStyle === 4)) {
      px(ctx, headX - 2, 10, hair.shadow, headWidth + 4, 11);
      px(ctx, headX - 1, 11, hair.base, headWidth + 2, 9);
    }

    // 5. Ears
    px(ctx, headX - 1, 13, skin.shadow, 1, 3);
    px(ctx, headX + headWidth, 13, skin.shadow, 1, 3);

    // 6. Head shape
    px(ctx, headX, 8, skin.base, headWidth, 13);
    px(ctx, headX + 1, 7, skin.base, headWidth - 2, 1);
    px(ctx, headX + 1, 21, skin.shadow, headWidth - 2, 1);
    // Cheek & chin shading
    px(ctx, headX, 18, skin.shadow, 1, 3);
    px(ctx, headX + headWidth - 1, 18, skin.shadow, 1, 3);
    px(ctx, headX + 2, 8, skin.highlight, headWidth - 4, 2);

    // 7. Facial Hair
    if (hasBeard) {
      px(ctx, headX, 16, hair.shadow, headWidth, 5);
      px(ctx, headX + 1, 17, hair.base, headWidth - 2, 4);
      px(ctx, headX + 2, 21, hair.shadow, headWidth - 4, 1);
      // Clear mouth area
      px(ctx, 13, 17, skin.base, 6, 2);
    } else if (hasMustache) {
      px(ctx, 13, 16, hair.base, 6, 1);
      px(ctx, 12, 17, hair.shadow, 2, 1);
      px(ctx, 18, 17, hair.shadow, 2, 1);
    }

    // 8. Eyes & Mood Expression
    const eyeY = 13;
    const leftEyeX = 13;
    const rightEyeX = 18;

    if (mood === 'happy') {
      // Bright eyes + slight blush + raised brows
      px(ctx, leftEyeX, eyeY, '#ffffff', 2, 2);
      px(ctx, rightEyeX, eyeY, '#ffffff', 2, 2);
      px(ctx, leftEyeX + 1, eyeY, eyeColor, 1, 2);
      px(ctx, rightEyeX, eyeY, eyeColor, 1, 2);
      // Raised brows
      px(ctx, leftEyeX - 1, eyeY - 2, hair.shadow, 3, 1);
      px(ctx, rightEyeX, eyeY - 2, hair.shadow, 3, 1);
      // Warm cheek pixels
      px(ctx, leftEyeX - 1, eyeY + 2, '#e08b79', 1, 1);
      px(ctx, rightEyeX + 2, eyeY + 2, '#e08b79', 1, 1);
    } else if (mood === 'annoyed') {
      // Narrowed eyes + furrowed V-brows
      px(ctx, leftEyeX, eyeY + 1, '#ffffff', 2, 1);
      px(ctx, rightEyeX, eyeY + 1, '#ffffff', 2, 1);
      px(ctx, leftEyeX + 1, eyeY + 1, eyeColor, 1, 1);
      px(ctx, rightEyeX, eyeY + 1, eyeColor, 1, 1);
      // Furrowed V-brows
      px(ctx, leftEyeX - 1, eyeY - 1, hair.shadow, 2, 1);
      px(ctx, leftEyeX + 1, eyeY, hair.shadow, 1, 1);
      px(ctx, rightEyeX + 1, eyeY - 1, hair.shadow, 2, 1);
      px(ctx, rightEyeX, eyeY, hair.shadow, 1, 1);
    } else {
      // Neutral
      px(ctx, leftEyeX, eyeY, '#ffffff', 2, 2);
      px(ctx, rightEyeX, eyeY, '#ffffff', 2, 2);
      px(ctx, leftEyeX + 1, eyeY + 1, eyeColor, 1, 1);
      px(ctx, rightEyeX, eyeY + 1, eyeColor, 1, 1);
      // Level brows
      px(ctx, leftEyeX, eyeY - 1, hair.shadow, 2, 1);
      px(ctx, rightEyeX, eyeY - 1, hair.shadow, 2, 1);
    }

    // 9. Nose
    if (noseType === 0) {
      px(ctx, 15, 14, skin.shadow, 2, 2);
    } else if (noseType === 1) {
      px(ctx, 16, 14, skin.shadow, 1, 2);
      px(ctx, 15, 15, skin.shadow, 1, 1);
    } else {
      px(ctx, 15, 15, skin.shadow, 2, 1);
    }

    // 10. Mouth
    if (mood === 'happy') {
      px(ctx, 14, 18, '#7a332a', 4, 1);
      px(ctx, 13, 17, '#7a332a', 1, 1);
      px(ctx, 18, 17, '#7a332a', 1, 1);
      px(ctx, 15, 18, '#f0ebe1', 2, 1);
    } else if (mood === 'annoyed') {
      px(ctx, 14, 18, '#6e3028', 4, 1);
      px(ctx, 13, 19, '#6e3028', 1, 1);
      px(ctx, 18, 19, '#6e3028', 1, 1);
    } else {
      px(ctx, 14, 18, '#7d443b', 4, 1);
    }

    // 11. Glasses
    if (glassesType === 0) {
      // Square horn-rimmed
      const frame = '#1a1a1a';
      px(ctx, leftEyeX - 1, eyeY - 1, frame, 4, 1);
      px(ctx, leftEyeX - 1, eyeY + 2, frame, 4, 1);
      px(ctx, leftEyeX - 1, eyeY, frame, 1, 2);
      px(ctx, leftEyeX + 2, eyeY, frame, 1, 2);
      px(ctx, leftEyeX + 3, eyeY, frame, 2, 1); // bridge
      px(ctx, rightEyeX - 1, eyeY - 1, frame, 4, 1);
      px(ctx, rightEyeX - 1, eyeY + 2, frame, 4, 1);
      px(ctx, rightEyeX - 1, eyeY, frame, 1, 2);
      px(ctx, rightEyeX + 2, eyeY, frame, 1, 2);
    } else if (glassesType === 1) {
      // Thin wire round
      const frame = '#b59d5c';
      px(ctx, leftEyeX, eyeY - 1, frame, 2, 1);
      px(ctx, leftEyeX, eyeY + 2, frame, 2, 1);
      px(ctx, leftEyeX - 1, eyeY, frame, 1, 2);
      px(ctx, leftEyeX + 2, eyeY, frame, 1, 2);
      px(ctx, leftEyeX + 3, eyeY, frame, 2, 1);
      px(ctx, rightEyeX, eyeY - 1, frame, 2, 1);
      px(ctx, rightEyeX, eyeY + 2, frame, 2, 1);
      px(ctx, rightEyeX - 1, eyeY, frame, 1, 2);
      px(ctx, rightEyeX + 2, eyeY, frame, 1, 2);
    } else if (glassesType === 2) {
      // Dark tinted shades
      px(ctx, leftEyeX - 1, eyeY, '#14191f', 4, 2);
      px(ctx, leftEyeX, eyeY, '#3a4a5e', 1, 1); // glint
      px(ctx, leftEyeX + 3, eyeY, '#14191f', 2, 1);
      px(ctx, rightEyeX - 1, eyeY, '#14191f', 4, 2);
      px(ctx, rightEyeX, eyeY, '#3a4a5e', 1, 1);
    }

    // 12. Hair (top & sides)
    if (hairStyle === 0) {
      // Neat parted
      px(ctx, headX, 6, hair.base, headWidth, 3);
      px(ctx, headX + 1, 5, hair.highlight, headWidth - 3, 1);
      px(ctx, headX, 9, hair.shadow, 2, 3);
      px(ctx, headX + headWidth - 2, 9, hair.shadow, 2, 3);
    } else if (hairStyle === 1) {
      // Spiky
      px(ctx, headX, 6, hair.base, headWidth, 3);
      px(ctx, headX + 1, 4, hair.highlight, 2, 2);
      px(ctx, headX + 4, 3, hair.highlight, 2, 3);
      px(ctx, headX + 7, 4, hair.base, 2, 2);
      px(ctx, headX + headWidth - 2, 5, hair.shadow, 2, 2);
    } else if (hairStyle === 2) {
      // Short buzz / receding
      px(ctx, headX + 1, 6, hair.shadow, headWidth - 2, 2);
      px(ctx, headX + 2, 7, hair.base, headWidth - 4, 1);
    } else if (hairStyle === 3) {
      // Bob / bangs
      px(ctx, headX - 1, 6, hair.base, headWidth + 2, 4);
      px(ctx, headX + 1, 5, hair.highlight, headWidth - 2, 1);
      px(ctx, headX, 10, hair.shadow, 2, 2);
      px(ctx, headX + headWidth - 2, 10, hair.shadow, 2, 2);
    } else if (hairStyle === 4) {
      // Curly / afro volume
      px(ctx, headX - 2, 4, hair.base, headWidth + 4, 5);
      px(ctx, headX - 1, 3, hair.highlight, headWidth + 2, 2);
      px(ctx, headX - 2, 9, hair.shadow, 2, 4);
      px(ctx, headX + headWidth, 9, hair.shadow, 2, 4);
    } else {
      // Mohawk
      px(ctx, 14, 3, hair.base, 4, 6);
      px(ctx, 15, 2, hair.highlight, 2, 2);
    }

    // 13. Hat (drawn over hair top)
    if (hatType === 0) {
      // Beanie
      px(ctx, headX - 1, 5, hatColor.base, headWidth + 2, 4);
      px(ctx, headX, 4, hatColor.accent, headWidth, 1);
      px(ctx, headX - 1, 8, hatColor.shadow, headWidth + 2, 2);
      px(ctx, 14, 2, hatColor.accent, 4, 2);
    } else if (hatType === 1) {
      // Lab / Work Cap
      px(ctx, headX - 1, 5, hatColor.base, headWidth + 2, 4);
      px(ctx, headX, 4, hatColor.accent, headWidth, 1);
      px(ctx, headX - 2, 8, hatColor.shadow, headWidth + 5, 2); // visor
    } else if (hatType === 2) {
      // Fedora
      px(ctx, headX, 4, hatColor.base, headWidth, 4);
      px(ctx, headX + 1, 7, hatColor.accent, headWidth - 2, 1); // band
      px(ctx, headX - 3, 8, hatColor.shadow, headWidth + 6, 1); // brim
    } else if (hatType === 3) {
      // Beret
      px(ctx, headX - 2, 5, hatColor.base, headWidth + 3, 3);
      px(ctx, headX, 4, hatColor.accent, headWidth, 1);
      px(ctx, headX - 1, 8, hatColor.shadow, headWidth + 1, 1);
    }
  });
}

// ---------------------------------------------------------------------------
// Macro Cannabis Flower Generator (64x64 -> 256x256)
// ---------------------------------------------------------------------------

const TYPE_PALETTES = {
  indica: {
    deep: '#1a2b1d',
    mid: '#2d4f34',
    light: '#47784d',
    tip: '#699968',
    accentDeep: '#331e42',
    accentMid: '#543269',
    accentLight: '#7b4f96',
    leafDeep: '#162419',
    leafMid: '#26402b',
    leafEdge: '#436948',
  },
  sativa: {
    deep: '#1f4222',
    mid: '#3b7a37',
    light: '#64ab48',
    tip: '#94d15a',
    accentDeep: '#2e5926',
    accentMid: '#56943d',
    accentLight: '#85c454',
    leafDeep: '#1a381d',
    leafMid: '#316330',
    leafEdge: '#5b9e4b',
  },
  hybrid: {
    deep: '#1c3621',
    mid: '#336339',
    light: '#52914d',
    tip: '#7bbd66',
    accentDeep: '#362d47',
    accentMid: '#4c5e42',
    accentLight: '#89a85d',
    leafDeep: '#172b1b',
    leafMid: '#2b5231',
    leafEdge: '#4d824b',
  },
};

const PISTIL_PALETTES = [
  { dark: '#9e3e0e', mid: '#d9631c', bright: '#ff9638' }, // Classic tangerine
  { dark: '#8c2a0d', mid: '#c94718', bright: '#f27835' }, // Fiery copper
  { dark: '#8f4d14', mid: '#c77a22', bright: '#f5b042' }, // Golden amber
];

function getStrainTypeKey(typeStr) {
  const t = String(typeStr ?? '').toLowerCase();
  if (t.includes('indica')) return 'indica';
  if (t.includes('sativa')) return 'sativa';
  return 'hybrid';
}

function getTerpeneMods(terpenes) {
  const list = Array.isArray(terpenes) ? terpenes.map((t) => String(t).toLowerCase()) : [];
  const has = (kw) => list.some((t) => t.includes(kw));
  return {
    purpleBoost: has('linalool') || has('anthocyan'),
    citrusTip: has('limonen') || has('terpinolen'),
    copperPistil: has('caryophyllen') || has('myrcen'),
    amberTrichomes: has('myrcen') || has('humulen'),
    mintAccent: has('pinen') || has('ocimen') || has('terpinolen'),
  };
}

/**
 * Generates a 64x64 pixel-art macro cannabis flower scaled to 256x256 PNG data URL.
 * @param {object} strain
 * @returns {string} PNG data URL
 */
export function generateMacroBudImage(strain = {}) {
  const idSeed = strain?.id || strain?.name || 'extradicht-bud';
  const rng = createRng(idSeed);
  const typeKey = getStrainTypeKey(strain?.type);
  const pal = TYPE_PALETTES[typeKey];
  const mods = getTerpeneMods(strain?.terpenes);
  const pistilPal = mods.copperPistil
    ? PISTIL_PALETTES[1]
    : mods.citrusTip
      ? PISTIL_PALETTES[2]
      : pick(rng, PISTIL_PALETTES);

  return createScaledCanvas(64, 64, 256, 256, (ctx) => {
    // 1. Dark microscope background with subtle radial depth
    px(ctx, 0, 0, '#0a0f0c', 64, 64);
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const dx = x - 32;
        const dy = y - 32;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 24) {
          px(ctx, x, y, dist < 14 ? '#152119' : '#101813');
        }
      }
    }

    // Subtle lab reticle ticks at edges
    const tick = '#273b2e';
    px(ctx, 31, 2, tick, 2, 3);
    px(ctx, 31, 59, tick, 2, 3);
    px(ctx, 2, 31, tick, 3, 2);
    px(ctx, 59, 31, tick, 3, 2);

    // 2. Stem at bottom
    px(ctx, 29, 50, '#3a4a2b', 6, 11);
    px(ctx, 30, 50, '#52663c', 3, 11);
    px(ctx, 31, 51, '#6c8550', 1, 9);

    // 3. Sugar leaves (outer serrated silhouettes)
    const leafCount = typeKey === 'sativa' ? 7 : 6;
    for (let i = 0; i < leafCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const baseY = 46 - Math.floor(i / 2) * 9 + Math.floor(rng() * 3);
      const leafLen = 10 + Math.floor(rng() * 7);
      const slope = -0.45 - rng() * 0.35;
      for (let s = 0; s < leafLen; s++) {
        const lx = Math.round(32 + side * (5 + s));
        const ly = Math.round(baseY + s * slope);
        const thickness = Math.max(1, Math.round((1 - s / leafLen) * 3.5));
        px(ctx, lx, ly - thickness + 1, pal.leafDeep, 1, thickness + 1);
        px(ctx, lx, ly - Math.floor(thickness / 2), pal.leafMid, 1, Math.max(1, thickness - 1));
        if (s % 3 === 1) {
          px(ctx, lx, ly - thickness, pal.leafEdge, 1, 1);
        }
      }
    }

    // 4. Calyx / Bract Clusters
    const calyxCoords = [];
    const totalRows = typeKey === 'sativa' ? 11 : 9;
    const startY = typeKey === 'sativa' ? 11 : 13;
    const endY = 50;

    for (let row = 0; row < totalRows; row++) {
      const t = row / (totalRows - 1);
      const cy = Math.round(startY + t * (endY - startY));
      // Bud silhouette width: narrow at top, widest around t = 0.65, tapers at stem
      let halfWidth;
      if (typeKey === 'indica') {
        halfWidth = Math.round(5 + Math.sin(t * Math.PI * 0.92) * 14);
      } else if (typeKey === 'sativa') {
        halfWidth = Math.round(3 + Math.sin(t * Math.PI * 0.88) * 10);
      } else {
        halfWidth = Math.round(4 + Math.sin(t * Math.PI * 0.9) * 12);
      }

      const countInRow = Math.max(2, Math.round(halfWidth / 2.6));
      for (let c = 0; c < countInRow; c++) {
        const offset = (c / Math.max(1, countInRow - 1) - 0.5) * 2 * halfWidth;
        const cx = Math.round(32 + offset + (rng() - 0.5) * 2.5);
        const yJitter = Math.round((rng() - 0.5) * 3);
        calyxCoords.push({
          x: cx,
          y: cy + yJitter,
          rx: typeKey === 'indica' ? 3 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 2),
          ry: typeKey === 'sativa' ? 3 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 2),
          useAccent: mods.purpleBoost ? rng() < 0.48 : rng() < 0.25,
        });
      }
    }

    // Draw each calyx with 3-4 levels of pixel shading
    for (const cal of calyxCoords) {
      const cDeep = cal.useAccent ? pal.accentDeep : pal.deep;
      const cMid = cal.useAccent ? pal.accentMid : pal.mid;
      const cLight = cal.useAccent ? pal.accentLight : pal.light;
      const cTip = mods.citrusTip && !cal.useAccent
        ? '#b4e364'
        : mods.mintAccent && cal.useAccent
          ? '#6dd4a6'
          : pal.tip;

      for (let dy = -cal.ry; dy <= cal.ry; dy++) {
        for (let dx = -cal.rx; dx <= cal.rx; dx++) {
          const norm = (dx * dx) / (cal.rx * cal.rx + 0.5) + (dy * dy) / (cal.ry * cal.ry + 0.5);
          if (norm <= 1.0) {
            let color = cMid;
            if (dy > 0 || norm > 0.72) {
              color = cDeep;
            } else if (dy < 0 && dx <= 0) {
              color = norm < 0.28 ? cTip : cLight;
            }
            px(ctx, cal.x + dx, cal.y + dy, color);
          }
        }
      }
    }

    // 5. Orange / Amber Pistils weaving out from calyxes
    const pistilCount = 16 + Math.floor(rng() * 8);
    for (let i = 0; i < pistilCount; i++) {
      const origin = pick(rng, calyxCoords);
      let pxPos = origin.x;
      let pyPos = origin.y;
      const dirX = origin.x < 32 ? -1 : 1;
      const len = 4 + Math.floor(rng() * 5);
      for (let step = 0; step < len; step++) {
        const color =
          step === 0
            ? pistilPal.dark
            : step < len - 1
              ? pistilPal.mid
              : pistilPal.bright;
        px(ctx, pxPos, pyPos, color);
        pxPos += dirX * (rng() < 0.72 ? 1 : 0);
        pyPos += rng() < 0.6 ? -1 : 1;
      }
    }

    // 6. Sparkling Trichome Layer (for 2.5x macro zoom loupe detail)
    const trichomeCount = 95 + Math.floor(rng() * 40);
    for (let i = 0; i < trichomeCount; i++) {
      const origin = pick(rng, calyxCoords);
      const tx = origin.x + Math.round((rng() - 0.5) * 4);
      const ty = origin.y + Math.round((rng() - 0.5) * 4);

      const roll = rng();
      if (roll < (mods.amberTrichomes ? 0.26 : 0.14)) {
        // Amber mature resin head
        px(ctx, tx, ty, '#e89d2e');
        if (rng() < 0.5) px(ctx, tx, ty + 1, '#b87216');
      } else if (roll < 0.72) {
        // Cloudy milky trichome stalk + head
        px(ctx, tx, ty, '#f2f7f4');
        if (rng() < 0.45) px(ctx, tx, ty + 1, '#c5d6cc');
      } else {
        // Crisp crystal-white glint
        px(ctx, tx, ty, '#ffffff');
      }
    }

    // A few 1px star-glints on brightest upper trichomes
    for (let g = 0; g < 5; g++) {
      const origin = pick(rng, calyxCoords.slice(0, Math.max(4, Math.floor(calyxCoords.length / 2))));
      const gx = origin.x + Math.round((rng() - 0.5) * 3);
      const gy = origin.y + Math.round((rng() - 0.5) * 3);
      px(ctx, gx, gy, '#ffffff');
      px(ctx, gx - 1, gy, '#bfe8d2');
      px(ctx, gx + 1, gy, '#bfe8d2');
      px(ctx, gx, gy - 1, '#bfe8d2');
      px(ctx, gx, gy + 1, '#bfe8d2');
    }
  });
}
