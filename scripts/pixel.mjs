// Tiny pixel-art canvas that writes SVG paths. Everything is drawn on an integer grid
// and rendered with crispEdges, so it stays sharp at any zoom.
import { glyph, measure } from './font.mjs';

// Sweetie 16 palette by GrafxKid.
export const P = {
  ink: '#1a1c2c',
  plum: '#5d275d',
  red: '#b13e53',
  orange: '#ef7d57',
  yellow: '#ffcd75',
  lime: '#a7f070',
  green: '#38b764',
  teal: '#257179',
  navy: '#29366f',
  blue: '#3b5dc9',
  sky: '#41a6f6',
  cyan: '#73eff7',
  white: '#f4f4f4',
  silver: '#94b0c2',
  slate: '#566c86',
  night: '#333c57',
};

// One-letter keys used in sprite strings.
export const KEY = {
  k: P.ink, p: P.plum, r: P.red, o: P.orange, y: P.yellow, l: P.lime, g: P.green, t: P.teal,
  d: P.navy, b: P.blue, c: P.sky, a: P.cyan, w: P.white, s: P.silver, m: P.slate, n: P.night,
};

/** A list of filled paths that keeps painter's order; consecutive same-color rects merge. */
export class Layer {
  constructor() {
    this.ops = [];
  }
  rect(x, y, w, h, color) {
    if (w <= 0 || h <= 0 || !color) return this;
    const seg = `M${x} ${y}h${w}v${h}h${-w}z`;
    const last = this.ops[this.ops.length - 1];
    if (last && last.c === color) last.d += seg;
    else this.ops.push({ c: color, d: seg });
    return this;
  }
  px(x, y, color) {
    return this.rect(x, y, 1, 1, color);
  }
  /** Horizontal line of pixels where pattern(i) decides on/off. */
  hline(x, y, w, color, pattern = () => true) {
    let start = -1;
    for (let i = 0; i <= w; i++) {
      const on = i < w && pattern(i);
      if (on && start < 0) start = i;
      if (!on && start >= 0) {
        this.rect(x + start, y, i - start, 1, color);
        start = -1;
      }
    }
    return this;
  }
  /** Raw SVG markup, kept in painter's order. */
  raw(markup) {
    this.ops.push({ raw: markup });
    return this;
  }
  /** A row of evenly spaced single pixels, drawn as one dashed stroke (for dithering). */
  dash(x, y, w, color, period = 2, offset = 0) {
    return this.raw(
      `<path d="M${x + offset} ${y + 0.5}h${w - offset}" stroke="${color}" stroke-dasharray="1 ${period - 1}"/>`,
    );
  }
  /** Stepped silhouette: heights[i] is the top y of column x+i, filled down to bottom. */
  ridge(x, heights, bottom, color) {
    let d = `M${x} ${bottom}`;
    let prev = null;
    heights.forEach((h, i) => {
      if (h !== prev) {
        d += (prev === null ? '' : `H${x + i}`) + `V${h}`;
        prev = h;
      }
    });
    d += `H${x + heights.length}V${bottom}Z`;
    return this.raw(`<path fill="${color}" d="${d}"/>`);
  }
  svg(attrs = '') {
    const body = this.ops.map((o) => (o.raw ? o.raw : `<path fill="${o.c}" d="${o.d}"/>`)).join('');
    return attrs ? `<g ${attrs}>${body}</g>` : body;
  }
}

/**
 * Draw text. color may be a function (row) => color for two-tone arcade lettering.
 * Returns the width drawn in canvas pixels.
 */
export function text(layer, str, x, y, color, { scale = 1, align = 'left', shadow = null, shadowOffset = [1, 1] } = {}) {
  const w = measure(str) * scale;
  let cx = align === 'center' ? x - Math.floor(w / 2) : align === 'right' ? x - w : x;
  if (shadow) text(layer, str, cx + shadowOffset[0], y + shadowOffset[1], shadow, { scale });
  const colorAt = typeof color === 'function' ? color : () => color;
  for (const ch of str) {
    const g = glyph(ch);
    g.forEach((row, ry) => {
      let start = -1;
      for (let i = 0; i <= row.length; i++) {
        const on = i < row.length && row[i] === '#';
        if (on && start < 0) start = i;
        if (!on && start >= 0) {
          layer.rect(cx + start * scale, y + ry * scale, (i - start) * scale, scale, colorAt(ry));
          start = -1;
        }
      }
    });
    cx += (g[0].length + 1) * scale;
  }
  return w;
}

/** Draw a sprite given as strings of KEY letters ('.' = transparent). */
export function sprite(layer, rows, x, y, { scale = 1, flip = false, keys = KEY } = {}) {
  rows.forEach((row0, ry) => {
    const row = flip ? [...row0].reverse().join('') : row0;
    let start = 0;
    for (let i = 1; i <= row.length; i++) {
      if (i === row.length || row[i] !== row[start]) {
        const ch = row[start];
        if (ch !== '.' && ch !== ' ') {
          layer.rect(x + start * scale, y + ry * scale, (i - start) * scale, scale, keys[ch] || ch);
        }
        start = i;
      }
    }
  });
}

/** Rectangle with 1px stepped corners. */
export function notched(layer, x, y, w, h, color, step = 1) {
  if (step >= 2) {
    layer.rect(x + 2, y, w - 4, 1, color);
    layer.rect(x + 1, y + 1, w - 2, 1, color);
    layer.rect(x, y + 2, w, h - 4, color);
    layer.rect(x + 1, y + h - 2, w - 2, 1, color);
    layer.rect(x + 2, y + h - 1, w - 4, 1, color);
  } else {
    layer.rect(x + 1, y, w - 2, 1, color);
    layer.rect(x, y + 1, w, h - 2, color);
    layer.rect(x + 1, y + h - 1, w - 2, 1, color);
  }
}

/** A JRPG-style menu window: ink outline, white rim, slate inner rim, navy fill with a lighter top band. */
export function windowFrame(layer, x, y, w, h, { fill = P.navy, rim = P.white, inner = P.slate } = {}) {
  notched(layer, x, y, w, h, P.ink, 2);
  notched(layer, x + 1, y + 1, w - 2, h - 2, rim, 2);
  notched(layer, x + 2, y + 2, w - 4, h - 4, inner, 1);
  layer.rect(x + 3, y + 3, w - 6, h - 6, fill);
  // a dithered shine band under the top rim
  layer.hline(x + 3, y + 3, w - 6, P.blue, (i) => i % 2 === 0);
  return { x: x + 3, y: y + 3, w: w - 6, h: h - 6 };
}

/** Dotted divider. */
export function dots(layer, x, y, w, color = P.slate, gap = 2) {
  if (w > 0) layer.dash(x, y, w, color, gap, 0);
}

/** Segmented progress bar. */
export function bar(layer, x, y, w, h, frac, { fg = P.lime, fgDark = P.green, bg = P.ink, seg = 3 } = {}) {
  layer.rect(x, y, w, h, P.ink);
  layer.rect(x + 1, y + 1, w - 2, h - 2, bg === P.ink ? P.night : bg);
  const filled = Math.round(Math.max(0, Math.min(1, frac)) * (w - 2));
  layer.rect(x + 1, y + 1, filled, h - 2, fgDark);
  layer.rect(x + 1, y + 1, filled, Math.max(1, h - 3), fg);
  if (seg) for (let i = seg - 1; i < filled; i += seg) layer.rect(x + 1 + i, y + 1, 1, h - 2, P.night);
}

export function svgDoc({ w, h, title, body, css = '', extraDefs = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}" shape-rendering="crispEdges" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${css}</style>${extraDefs ? `<defs>${extraDefs}</defs>` : ''}
${body}
</svg>
`;
}

export function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

/** Deterministic PRNG so the art does not shuffle on every rebuild. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function fmt(n) {
  return Number(n).toLocaleString('en-US');
}

// Shared animation CSS.
export const CSS = {
  blink: '.blink{animation:blink 1.2s steps(1) infinite}@keyframes blink{50%{opacity:0}}',
  frames:
    '.fA{animation:fA .6s steps(1) infinite}.fB{animation:fB .6s steps(1) infinite}' +
    '@keyframes fA{0%{opacity:1}50%{opacity:0}}@keyframes fB{0%{opacity:0}50%{opacity:1}}',
  twinkle:
    '.t1{animation:tw 2.4s steps(1) infinite}.t2{animation:tw 3.1s steps(1) .8s infinite}.t3{animation:tw 4.3s steps(1) 1.9s infinite}' +
    '@keyframes tw{0%{opacity:1}40%{opacity:.25}60%{opacity:1}}',
};
