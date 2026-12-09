#!/usr/bin/env node
// Builds the pixel-art profile dashboard SVGs into assets/.
//   GITHUB_TOKEN=... node scripts/build.mjs            fetch live data and build
//   node scripts/build.mjs --data data.json            build from a saved snapshot
//   node scripts/build.mjs --save-data data.json       fetch, save the snapshot, build
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { P, KEY, Layer, text, sprite, notched, windowFrame, dots, bar, svgDoc, rng, fmt, CSS } from './pixel.mjs';
import { measure, wrap } from './font.mjs';
import { WANDERER_A, WANDERER_B, ICONS, POTION, TILES, FIRE_A, FIRE_B, ARROW, BOAT } from './sprites.mjs';
import { fetchData } from './github.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets');
const cfg = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
const W = 420; // every full-width panel shares this grid, so pixels line up between sections
const REDUCED = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';

// Uppercase for the pixel font, but keep the hex-style "0x".
const up = (s) => String(s).toUpperCase().replace(/0X/g, '0x');
const fit = (s, maxW) => {
  if (measure(s) <= maxW) return s;
  while (s.length && measure(s + '…') > maxW) s = s.slice(0, -1);
  return s.trimEnd() + '…';
};

// ---------------------------------------------------------------- data helpers

function derive(d) {
  const xp = d.years.reduce((a, y) => a + y.total, 0);
  const commits = d.years.reduce((a, y) => a + y.commits, 0);
  const lv = Math.floor(Math.sqrt(xp / 10)) + 1;
  const lvBase = 10 * (lv - 1) ** 2;
  const lvNext = 10 * lv ** 2;
  const stars = d.repos.reduce((a, r) => a + r.stars, 0);

  // Streaks over every day GitHub reports, up to today.
  const today = d.calendar.weeks.flat().at(-1)?.date;
  const days = d.allDays.filter((x) => !today || x.date <= today);
  let best = 0;
  let run = 0;
  for (const x of days) {
    run = x.count > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) current++;
    else if (i === days.length - 1) continue; // today not started yet: count from yesterday
    else break;
  }

  // Language bytes across own repos, minus this profile repo.
  const bytes = new Map();
  for (const r of d.repos) {
    if (r.name.toLowerCase() === d.login.toLowerCase()) continue;
    for (const l of r.languages) {
      if ((cfg.ignoreLanguages || []).includes(l.name)) continue;
      bytes.set(l.name, (bytes.get(l.name) || 0) + l.size);
    }
  }
  const totalBytes = [...bytes.values()].reduce((a, b) => a + b, 0) || 1;
  const langs = [...bytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, size]) => ({ name, pct: (100 * size) / totalBytes }));

  const since = new Date(d.createdAt).getUTCFullYear();
  const repoCount = d.repos.filter((r) => r.name.toLowerCase() !== d.login.toLowerCase()).length;
  return { xp, commits, lv, lvBase, lvNext, stars, best, current, langs, since, repoCount, today };
}

// Language -> potion colors [liquid, shade].
const LANG_COLORS = {
  TypeScript: [P.sky, P.blue],
  JavaScript: [P.yellow, P.orange],
  Python: [P.cyan, P.sky],
  Rust: [P.orange, P.red],
  Shell: [P.lime, P.green],
  Vue: [P.green, P.teal],
  Solidity: [P.silver, P.slate],
  Go: [P.cyan, P.teal],
  HTML: [P.red, P.plum],
  CSS: [P.white, P.silver],
  Move: [P.lime, P.teal],
};
const langColor = (name) => LANG_COLORS[name] || [P.white, P.silver];

const TAG_COLORS = { GAME: P.red, AGENT: P.teal, BOT: P.blue, TOOL: P.plum, SOLVER: P.green };

function header(L, title, right, rightColor = P.silver) {
  text(L, '▶ ' + title, 10, 8, P.yellow, { shadow: P.ink });
  if (right) text(L, right, W - 10, 8, rightColor, { align: 'right', shadow: P.ink });
  dots(L, 10, 19, W - 20, P.slate);
}

// ---------------------------------------------------------------- hero banner

function hero(d, x) {
  const H = 172;
  const GROUND = 118;
  const R = rng(7);
  const sky = new Layer();
  const bands = [
    [0, P.ink],
    [44, P.navy],
    [66, P.plum],
    [82, P.red],
    [94, P.orange],
  ];
  bands.forEach(([y0, c], i) => sky.rect(0, y0, W, (bands[i + 1]?.[0] ?? GROUND) - y0, c));
  for (let i = 1; i < bands.length; i++) {
    const [y, next] = bands[i];
    const prev = bands[i - 1][1];
    sky.dash(0, y - 2, W, next, 4, 0);
    sky.dash(0, y - 1, W, next, 2, 0);
    sky.dash(0, y, W, prev, 2, 1);
    sky.dash(0, y + 1, W, prev, 4, 2);
  }

  // Sun with cut-out stripes, half sunk behind the hills.
  const sun = new Layer();
  const cx = 338, cy = 86, r = 23;
  for (let dy = -r; dy <= r; dy++) {
    const y = cy + dy;
    const stripe = dy > 2 && [4, 9, 13, 16, 19].some((s) => dy >= s && dy < s + Math.ceil((dy - 2) / 7));
    if (stripe) continue;
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    sun.rect(cx - half, y, half * 2, 1, dy < -6 ? P.yellow : dy < 4 ? P.yellow : P.orange);
  }
  sun.rect(cx - 9, cy - 19, 4, 2, P.white);
  sun.rect(cx - 13, cy - 16, 2, 3, P.white);

  // Stars (kept off the title block).
  const stars = [new Layer(), new Layer(), new Layer()];
  for (let i = 0; i < 46; i++) {
    const sx = Math.floor(R() * W);
    const sy = Math.floor(R() * 58);
    if (sx > 14 && sx < 230 && sy > 12 && sy < 78) continue;
    if (Math.hypot(sx - cx, sy - cy) < r + 6) continue;
    const L = stars[i % 3];
    if (R() < 0.18) {
      L.px(sx, sy, P.white).px(sx - 1, sy, P.silver).px(sx + 1, sy, P.silver).px(sx, sy - 1, P.silver).px(sx, sy + 1, P.silver);
    } else L.px(sx, sy, R() < 0.5 ? P.white : P.silver);
  }

  // Periodic ridges so the scroll loops seamlessly.
  const ridge = (base, amps, seed) => {
    const r2 = rng(seed);
    const phases = amps.map(() => r2() * Math.PI * 2);
    return Array.from({ length: W }, (_, i) =>
      Math.round(base - amps.reduce((a, [k, amp], j) => a + amp * Math.sin((2 * Math.PI * k * i) / W + phases[j]), 0)),
    );
  };
  const far = ridge(92, [[2, 7], [5, 5], [11, 3], [23, 1.5]], 3);
  const mid = ridge(106, [[3, 4], [7, 3], [17, 1.5]], 11);
  const farL = new Layer();
  const midL = new Layer();
  for (const ox of [0, W]) {
    farL.ridge(ox, far, GROUND, P.red);
    farL.ridge(ox, far.map((h) => h + 1), GROUND, P.plum);
    midL.ridge(ox, mid, GROUND, P.navy);
    midL.ridge(ox, mid.map((h) => h + 2), GROUND, P.night);
    // pines along the mid ridge
    for (let i = 6; i < W; i += 13 + ((i * 7) % 9)) {
      const top = mid[i] - 7;
      for (let k = 0; k < 8; k++) {
        const half = Math.floor(k / 2);
        midL.rect(ox + i - half, top + k, half * 2 + 1, 1, P.night);
      }
    }
  }

  // Ground strip (period 14) that scrolls under the walker.
  const PER = 14;
  const ground = new Layer();
  for (let gx = 0; gx < W + PER; gx += PER) {
    ground.px(gx + 3, GROUND - 1, P.lime).px(gx + 10, GROUND - 1, P.lime).px(gx + 11, GROUND - 2, P.lime);
  }
  ground.rect(0, GROUND, W + PER, 1, P.lime);
  ground.rect(0, GROUND + 1, W + PER, 3, P.green);
  ground.rect(0, GROUND + 4, W + PER, 1, P.teal);
  ground.rect(0, GROUND + 5, W + PER, H - GROUND - 5, P.plum);
  for (let gx = 0; gx < W + PER; gx += PER) {
    ground.rect(gx + 2, GROUND + 8, 2, 1, P.red).rect(gx + 9, GROUND + 12, 3, 1, P.red).px(gx + 6, GROUND + 6, P.teal);
  }

  // Title: two-tone arcade lettering with an extruded shadow.
  const title = new Layer();
  const name = cfg.displayName || d.login;
  const ts = 4;
  text(title, name, 22, 22, P.ink, { scale: ts });
  text(title, name, 21, 21, P.plum, { scale: ts });
  text(title, name, 20, 20, (row) => (row < 4 ? P.yellow : P.orange), { scale: ts });
  text(title, up(cfg.tagline), 20, 57, P.white, { shadow: P.ink });
  text(title, `LV ${x.lv} ${up(cfg.class)} · EST. ${x.since}`, 20, 68, P.silver, { shadow: P.ink });

  // The walker.
  const walkA = new Layer();
  const walkB = new Layer();
  const wx = 44, wy = GROUND - 24;
  sprite(walkA, WANDERER_A, wx, wy);
  sprite(walkB, WANDERER_B, wx, wy);
  const shadow = new Layer().rect(wx + 2, GROUND + 1, 13, 1, P.teal);

  // Dialog box with a typewriter reveal. The static state is fully revealed.
  const dlg = new Layer();
  const box = windowFrame(dlg, 6, 132, W - 12, H - 134);
  dlg.rect(box.x, box.y, box.w, 1, P.navy); // flat fill so the cover blends in
  const tab = new Layer();
  const tabText = up(cfg.displayName || d.login);
  const tabW = measure(tabText) + 12;
  notched(tab, 14, 125, tabW, 12, P.ink, 1);
  notched(tab, 15, 126, tabW - 2, 10, P.yellow, 1);
  tab.rect(16, 127, tabW - 4, 8, P.ink);
  text(tab, tabText, 20, 128, P.yellow);

  const lines = wrap(up(cfg.intro), box.w - 20).slice(0, 2);
  const words = new Layer();
  let typeCss = '';
  let covers = '';
  const T = 14;
  lines.forEach((ln, i) => {
    const ly = 141 + i * 11;
    text(words, ln, 16, ly, P.white);
    const lw = measure(ln) + 1;
    const steps = Math.ceil(lw / 6);
    const s = i * 18;
    const e = s + 18;
    typeCss += `.ty${i}{animation:ty${i} ${T}s infinite}@keyframes ty${i}{0%${s ? `,${s}%` : ''}{transform:translateX(-${lw}px);animation-timing-function:steps(${steps},end)}${e}%,100%{transform:translateX(0)}}`;
    covers += `<rect class="ty${i}" x="${16 + lw}" y="${ly - 1}" width="${lw + 1}" height="9" fill="${P.navy}"/>`;
  });
  const more = new Layer();
  sprite(more, ['yyyyy', '.yyy.', '..y..'], W - 22, H - 12);

  const css =
    CSS.blink +
    CSS.frames +
    CSS.twinkle +
    '.far{animation:sx 120s steps(420) infinite}.mid{animation:sx 60s steps(420) infinite}' +
    `.gnd{animation:sg 1.4s steps(${PER}) infinite}` +
    `@keyframes sx{to{transform:translateX(-${W}px)}}@keyframes sg{to{transform:translateX(-${PER}px)}}` +
    typeCss +
    REDUCED;

  const body = [
    sky.svg(),
    stars.map((L, i) => L.svg(`class="t${i + 1}"`)).join(''),
    sun.svg(),
    farL.svg('class="far"'),
    midL.svg('class="mid"'),
    ground.svg('class="gnd"'),
    shadow.svg(),
    walkA.svg('class="fA"'),
    walkB.svg('class="fB" opacity="0"'),
    title.svg(),
    dlg.svg(),
    tab.svg(),
    words.svg(),
    `<g clip-path="url(#dlgclip)">${covers}</g>`,
    more.svg('class="blink"'),
  ].join('\n');
  return svgDoc({
    w: W,
    h: H,
    title: `${d.login}: ${cfg.intro}`,
    css,
    extraDefs: `<clipPath id="dlgclip"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/></clipPath>`,
    body,
  });
}

// ---------------------------------------------------------------- player stats

function stats(d, x) {
  const H = 122;
  const L = new Layer();
  windowFrame(L, 0, 0, W, H);
  header(L, 'PLAYER STATS', 'ALL-TIME');

  // Portrait.
  const px = 10, py = 25, pw = 64, ph = 89;
  notched(L, px, py, pw, ph, P.ink, 1);
  L.rect(px + 1, py + 1, pw - 2, ph - 2, P.night);
  for (let i = 0; i < 6; i++) L.dash(px + 1, py + 1 + i * 2, pw - 2, P.navy, 2, i % 2);
  L.rect(px + 1, py + 13, pw - 2, ph - 14, P.navy);
  L.rect(px + 1, py + ph - 13, pw - 2, 1, P.lime);
  L.rect(px + 1, py + ph - 12, pw - 2, 11, P.green);
  L.dash(px + 1, py + ph - 12, pw - 2, P.lime, 3, 1);
  const sx = px + 5, sy = py + ph - 13 - 72;
  sprite(L, WANDERER_B, sx, sy, { scale: 3 });
  const lids = new Layer();
  // eyes sit at sprite cols 8 and 11, row 6
  lids.rect(sx + 8 * 3, sy + 6 * 3, 3, 3, P.ink).rect(sx + 11 * 3, sy + 6 * 3, 3, 3, P.ink);

  // Name, level, class.
  const rx = 84;
  text(L, cfg.displayName || d.login, rx, 25, P.white, { scale: 2, shadow: P.ink });
  text(L, `LV ${x.lv}`, W - 10, 25, P.yellow, { scale: 2, align: 'right', shadow: P.ink });
  text(L, `CLASS: ${up(cfg.class)}`, rx, 44, P.silver);
  text(L, `SINCE ${x.since}`, W - 10, 44, P.silver, { align: 'right' });

  // XP bar to the next level.
  text(L, 'XP', rx, 55, P.yellow);
  const frac = (x.xp - x.lvBase) / (x.lvNext - x.lvBase);
  const xpLabel = `${fmt(x.xp)}/${fmt(x.lvNext)}`;
  const barEnd = W - 14 - measure(xpLabel);
  bar(L, rx + 14, 55, barEnd - (rx + 14), 7, frac, { fg: P.lime, fgDark: P.green });
  text(L, xpLabel, W - 10, 55, P.white, { align: 'right' });
  dots(L, rx, 66, W - 10 - rx, P.slate);

  const rows = [
    ['sword', 'COMMITS', fmt(x.commits)],
    ['star', 'STARS', fmt(x.stars)],
    ['scroll', 'PULL REQS', fmt(d.prs)],
    ['chest', 'REPOS', fmt(x.repoCount)],
    ['bug', 'ISSUES', fmt(d.issues)],
    ['heart', 'FOLLOWERS', fmt(d.followers)],
    ['flame', 'STREAK', `${x.current} ${x.current === 1 ? 'DAY' : 'DAYS'}`],
    ['trophy', 'BEST STREAK', `${x.best} DAYS`],
  ];
  const colW = 154;
  rows.forEach(([icon, label, value], i) => {
    const cx = i % 2 === 0 ? rx : rx + colW + 14;
    const cy = 71 + Math.floor(i / 2) * 11;
    sprite(L, ICONS[icon], cx, cy);
    const lw = text(L, label, cx + 11, cy, P.white);
    const vw = text(L, value, cx + colW, cy, P.yellow, { align: 'right' });
    dots(L, cx + 11 + lw + 3, cy + 6, colW - 11 - lw - vw - 6, P.slate);
  });

  const css = '.lid{animation:lid 5s steps(1) infinite}@keyframes lid{0%{opacity:0}92%{opacity:1}96%{opacity:0}}' + REDUCED;
  return svgDoc({
    w: W,
    h: H,
    title: `Player stats: level ${x.lv}, ${fmt(x.xp)} contributions, ${fmt(x.commits)} commits, ${d.prs} pull requests, ${x.stars} stars, ${x.repoCount} repos, ${d.followers} followers, best streak ${x.best} days`,
    css,
    body: L.svg() + lids.svg('class="lid" opacity="0"'),
  });
}

// ---------------------------------------------------------------- contribution world map

function worldMap(d, x) {
  const H = 104;
  const L = new Layer();
  windowFrame(L, 0, 0, W, H);
  header(L, 'WORLD MAP', null);
  const total = `${fmt(d.calendar.total)} CONTRIBUTIONS · LAST YEAR`;
  text(L, total, W - 10, 8, P.white, { align: 'right', shadow: P.ink });

  const weeks = d.calendar.weeks;
  const T = 7;
  const cols = weeks.length;
  const gx = Math.floor((W - cols * T) / 2);
  const gy = 34;
  const grid = Array.from({ length: cols }, () => Array(7).fill(null));
  weeks.forEach((w, i) => w.forEach((day) => (grid[i][day.weekday] = day)));
  const lvl = (i, j) => (grid[i]?.[j] ? grid[i][j].level : -1);

  // Month labels.
  let lastLabelX = -99;
  let lastMonth = null;
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  weeks.forEach((w, i) => {
    const m = Number(w[0].date.slice(5, 7)) - 1;
    if (m !== lastMonth) {
      const lx = gx + i * T;
      if (lx - lastLabelX >= 22 && lx + 17 <= gx + cols * T) {
        text(L, MONTHS[m], lx, 24, P.silver);
        lastLabelX = lx;
      }
      lastMonth = m;
    }
  });

  notched(L, gx - 2, gy - 2, cols * T + 4, 7 * T + 4, P.ink, 1);
  L.rect(gx, gy, cols * T, 7 * T, P.navy);
  const R = rng(42);
  const waveA = new Layer();
  const waveB = new Layer();
  const tiles = new Layer();
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < 7; j++) {
      const day = grid[i][j];
      const tx = gx + i * T, ty = gy + j * T;
      const r1 = R(), r2 = R(), r3 = R();
      if (!day) {
        tiles.rect(tx, ty, T, T, P.ink);
        continue;
      }
      if (day.level === 0) {
        const shore = [lvl(i - 1, j), lvl(i + 1, j), lvl(i, j - 1), lvl(i, j + 1)].some((v) => v > 0);
        tiles.rect(tx, ty, T, T, shore ? P.blue : P.navy);
        const wc = shore ? P.sky : P.blue;
        const wx = Math.floor(r1 * 4), wy = 1 + Math.floor(r2 * 5);
        waveA.rect(tx + wx, ty + wy, 2, 1, wc);
        waveB.rect(tx + wx + 1, ty + wy, 2, 1, wc);
      } else if (day.level === 1) {
        tiles.rect(tx, ty, T, T, P.yellow);
        tiles.px(tx + 1 + Math.floor(r1 * 5), ty + 1 + Math.floor(r2 * 2), P.orange);
        tiles.px(tx + 1 + Math.floor(r3 * 5), ty + 4 + Math.floor(r1 * 2), P.orange);
      } else if (day.level === 2) {
        tiles.rect(tx, ty, T, T, P.lime);
        const ax = tx + Math.floor(r1 * 4), ay = ty + 1 + Math.floor(r2 * 4);
        tiles.px(ax, ay, P.green).px(ax + 2, ay, P.green).px(ax + 1, ay + 1, P.green);
      } else if (day.level === 3) {
        sprite(tiles, TILES.forest, tx, ty);
      } else {
        sprite(tiles, TILES.peak, tx, ty);
      }
    }
  }

  // You are here: today's tile.
  const todayCol = weeks.length - 1;
  const todayRow = weeks.at(-1).at(-1).weekday;
  const tx = gx + todayCol * T, ty = gy + todayRow * T;
  const here = new Layer();
  here.rect(tx - 1, ty - 1, T + 2, 1, P.white).rect(tx - 1, ty + T, T + 2, 1, P.white);
  here.rect(tx - 1, ty, 1, T, P.white).rect(tx + T, ty, 1, T, P.white);
  const arrow = new Layer();
  sprite(arrow, ARROW, tx + 1, ty - 6);

  // A little boat on the widest stretch of open water.
  const water = [];
  const land = [];
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < 7; j++) (grid[i][j]?.level === 0 ? water : land).push([i, j]);
  let boatAt = null;
  let bestScore = -1;
  for (const [i, j] of water) {
    if (j < 2 || j > 5 || i < 2 || i > cols - 3) continue;
    const dist = land.length ? Math.min(...land.map(([a, b]) => Math.abs(a - i) + Math.abs(b - j))) : 99;
    const score = Math.min(dist, 12) * 100 - Math.abs(i - Math.floor(cols * 0.32)) - Math.abs(j - 3) * 5;
    if (dist >= 4 && score > bestScore) {
      bestScore = score;
      boatAt = [i, j];
    }
  }
  const boat = new Layer();
  if (boatAt) {
    const bx = gx + boatAt[0] * T - 1, by = gy + boatAt[1] * T - 3;
    sprite(boat, BOAT, bx, by);
    boat.rect(bx - 3, by + 7, 2, 1, P.sky).rect(bx + 10, by + 7, 2, 1, P.sky);
  }

  // Legend.
  const ly = 89;
  text(L, 'EVERY DAY OF CODE RAISES THE LAND.', 10, ly, P.silver);
  const legend = new Layer();
  let lx = W - 10 - (measure('MORE') + 2 + 5 * 8 + 2 + measure('LESS'));
  lx += text(legend, 'LESS', lx, ly, P.silver) + 3;
  notched(legend, lx - 1, ly - 1, 5 * 8 + 1, 9, P.ink, 1);
  const swatch = [P.navy, P.yellow, P.lime, null, null];
  swatch.forEach((c, k) => {
    if (c) legend.rect(lx, ly, 7, 7, c);
    else sprite(legend, k === 3 ? TILES.forest : TILES.peak, lx, ly);
    lx += 8;
  });
  text(legend, 'MORE', lx + 2, ly, P.silver);

  const css =
    '.wA{animation:wA 1.6s steps(1) infinite}.wB{animation:wB 1.6s steps(1) infinite}' +
    '@keyframes wA{0%{opacity:1}50%{opacity:0}}@keyframes wB{0%{opacity:0}50%{opacity:1}}' +
    '.bob{animation:bob 1s steps(1) infinite}@keyframes bob{50%{transform:translateY(-1px)}}' +
    '.rock{animation:bob 2.2s steps(1) infinite}' +
    CSS.blink +
    REDUCED;
  return svgDoc({
    w: W,
    h: H,
    title: `Contribution map: ${fmt(d.calendar.total)} contributions in the last year`,
    css,
    body: [L.svg(), tiles.svg(), waveA.svg('class="wA"'), waveB.svg('class="wB" opacity="0"'), here.svg('class="blink"'), arrow.svg('class="bob"'), boat.svg('class="rock"'), legend.svg()].join('\n'),
  });
}

// ---------------------------------------------------------------- languages inventory

function inventory(d, x) {
  const rowsN = Math.max(1, Math.ceil(x.langs.length / 2));
  const H = 32 + rowsN * 17;
  const L = new Layer();
  windowFrame(L, 0, 0, W, H);
  header(L, 'INVENTORY', `LANGUAGES ACROSS ${x.repoCount} REPOS`);
  const colW = 192;
  x.langs.forEach((lang, i) => {
    const cx = i % 2 === 0 ? 10 : 10 + colW + 16;
    const cy = 25 + Math.floor(i / 2) * 17;
    const [liq, shade] = langColor(lang.name);
    sprite(L, POTION, cx, cy, { keys: { ...KEY, L: liq, D: shade } });
    text(L, up(lang.name), cx + 14, cy, P.white);
    text(L, `${lang.pct.toFixed(1)}%`, cx + colW, cy, P.yellow, { align: 'right' });
    bar(L, cx + 14, cy + 9, colW - 14, 4, lang.pct / x.langs[0].pct, { fg: liq, fgDark: shade, seg: 0 });
  });
  return svgDoc({
    w: W,
    h: H,
    title: 'Languages: ' + x.langs.map((l) => `${l.name} ${l.pct.toFixed(1)}%`).join(', '),
    css: '',
    body: L.svg(),
  });
}

// ---------------------------------------------------------------- quest cards

function questCard(d, q, repo) {
  const CW = 206, H = 74;
  const L = new Layer();
  windowFrame(L, 0, 0, CW, H);
  const tag = up(q.tag || 'QUEST');
  const bw = measure(tag) + 8;
  notched(L, 8, 7, bw, 11, TAG_COLORS[tag] || P.plum, 1);
  text(L, tag, 12, 9, P.white);
  const title = fit(up(q.title || repo.name), CW - 18 - bw - 6);
  text(L, title, 8 + bw + 6, 9, P.yellow, { shadow: P.ink });
  const lines = wrap(up(q.blurb || repo.description || ''), CW - 18);
  lines.slice(0, 3).forEach((ln, i) => {
    const last = i === 2 && lines.length > 3;
    text(L, last ? fit(ln + ' …', CW - 18) : ln, 9, 24 + i * 10, P.white);
  });
  dots(L, 8, 55, CW - 16, P.slate);
  let fx = 9;
  if (repo.language) {
    const [liq, shade] = langColor(repo.language);
    notched(L, fx, 60, 7, 7, P.ink, 1);
    L.rect(fx + 1, 61, 5, 5, liq).rect(fx + 3, 63, 3, 3, shade);
    fx += 10 + text(L, up(repo.language), fx + 10, 60, P.silver) + 8;
  }
  sprite(L, ICONS.star, fx, 60);
  text(L, fmt(repo.stars), fx + 10, 60, P.silver);
  text(L, 'OPEN ▶', CW - 9, 60, P.cyan, { align: 'right' });
  return svgDoc({ w: CW, h: H, title: `${repo.name}: ${q.blurb || repo.description}`, css: '', body: L.svg() });
}

// ---------------------------------------------------------------- section strip

function strip(title, right) {
  const H = 22;
  const L = new Layer();
  windowFrame(L, 0, 0, W, H);
  text(L, '▶ ' + title, 10, 8, P.yellow, { shadow: P.ink });
  if (right) text(L, right, W - 10, 8, P.silver, { align: 'right', shadow: P.ink });
  return svgDoc({ w: W, h: H, title, css: '', body: L.svg() });
}

// ---------------------------------------------------------------- campfire footer

function footer(d, x) {
  const H = 64;
  const GROUND = 54;
  const R = rng(99);
  const L = new Layer();
  L.rect(0, 0, W, GROUND, P.ink);
  const stars = [new Layer(), new Layer(), new Layer()];
  for (let i = 0; i < 40; i++) {
    const sx = Math.floor(R() * W), sy = Math.floor(R() * (GROUND - 8));
    if (sy < 30 && sx > 70 && sx < 350) continue;
    stars[i % 3].px(sx, sy, R() < 0.5 ? P.white : P.slate);
  }
  // Firelight glow on the ground.
  const fx = 214, fy = GROUND - 9;
  L.rect(0, GROUND, W, 1, P.teal);
  L.rect(0, GROUND + 1, W, H - GROUND - 1, P.night);
  L.rect(fx - 30, GROUND, 69, 1, P.green);
  L.rect(fx - 14, GROUND, 37, 1, P.lime);
  L.dash(fx - 40, GROUND + 1, 89, P.plum, 2, 0);
  L.rect(fx - 18, GROUND + 1, 45, 2, P.plum);
  L.dash(fx - 26, GROUND + 3, 61, P.plum, 2, 1);

  const t = new Layer();
  text(t, 'THANKS FOR STOPPING BY, TRAVELER.', W / 2, 9, P.white, { align: 'center' });
  text(t, `PROGRESS SAVED ${x.today || ''} · REFRESHES DAILY`, W / 2, 20, P.silver, { align: 'center' });
  const coin = new Layer();
  const cw = measure('INSERT COIN');
  sprite(coin, ICONS.coin, W - 14 - cw - 10, GROUND - 14);
  text(coin, 'INSERT COIN', W - 14, GROUND - 14, P.yellow, { align: 'right' });

  const guy = new Layer();
  sprite(guy, WANDERER_B, fx - 30, GROUND - 24);
  const fA = new Layer(), fB = new Layer();
  sprite(fA, FIRE_A, fx, fy);
  sprite(fB, FIRE_B, fx, fy);
  const sparks = new Layer().px(fx + 3, fy - 3, P.yellow).px(fx + 6, fy - 6, P.orange).px(fx + 2, fy - 9, P.red);

  const css =
    CSS.blink +
    CSS.twinkle +
    '.fA{animation:fA .5s steps(1) infinite}.fB{animation:fB .5s steps(1) infinite}' +
    '@keyframes fA{0%{opacity:1}50%{opacity:0}}@keyframes fB{0%{opacity:0}50%{opacity:1}}' +
    '.spk{animation:spk 2s steps(8) infinite}@keyframes spk{from{transform:translateY(0);opacity:1}to{transform:translateY(-10px);opacity:0}}' +
    REDUCED;
  return svgDoc({
    w: W,
    h: H,
    title: 'Thanks for stopping by, traveler.',
    css,
    body: [L.svg(), stars.map((s, i) => s.svg(`class="t${i + 1}"`)).join(''), t.svg(), coin.svg('class="blink"'), guy.svg(), fA.svg('class="fA"'), fB.svg('class="fB" opacity="0"'), sparks.svg('class="spk"')].join('\n'),
  });
}

// ---------------------------------------------------------------- main

async function main() {
  const args = process.argv.slice(2);
  const opt = (name) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : null;
  };
  let data;
  if (opt('--data')) data = JSON.parse(readFileSync(opt('--data'), 'utf8'));
  else {
    data = await fetchData(cfg.login, process.env.GITHUB_TOKEN || process.env.GH_TOKEN);
    if (opt('--save-data')) writeFileSync(opt('--save-data'), JSON.stringify(data, null, 1));
  }
  const x = derive(data);

  mkdirSync(OUT, { recursive: true });
  for (const f of readdirSync(OUT)) if (f.endsWith('.svg')) unlinkSync(join(OUT, f));
  const files = {
    'hero.svg': hero(data, x),
    'stats.svg': stats(data, x),
    'map.svg': worldMap(data, x),
    'inventory.svg': inventory(data, x),
    'footer.svg': footer(data, x),
    'quest-log.svg': strip('QUEST LOG', 'PICK A QUEST TO OPEN IT'),
  };
  const quests = [];
  for (const q of cfg.quests || []) {
    const repo = data.repos.find((r) => r.name.toLowerCase() === q.repo.toLowerCase());
    if (!repo) {
      console.warn(`skip quest ${q.repo}: not a public repo of ${cfg.login}`);
      continue;
    }
    files[`quest-${repo.name}.svg`] = questCard(data, q, repo);
    quests.push({ ...q, repo: repo.name, url: repo.url });
  }
  for (const [f, svg] of Object.entries(files)) writeFileSync(join(OUT, f), svg);
  writeFileSync(join(ROOT, 'README.md'), readme(quests, x));
  console.log(`built ${Object.keys(files).length} SVGs · LV ${x.lv} · XP ${x.xp} · streak ${x.current}/${x.best}`);
}

function readme(quests, x) {
  const cards = [];
  for (let i = 0; i < quests.length; i += 2) {
    const pair = quests.slice(i, i + 2).map(
      (q) => `  <a href="${q.url}"><img src="assets/quest-${q.repo}.svg" width="49%" alt="${q.repo}: ${q.blurb.replace(/"/g, '&quot;')}"></a>`,
    );
    cards.push(`<p align="center">\n${pair.join('\n')}\n</p>`);
  }
  return `<!-- Generated by scripts/build.mjs from config.json. Edit those, not this file. -->
<p align="center">
  <img src="assets/hero.svg" width="100%" alt="${cfg.displayName}: ${cfg.intro.replace(/"/g, '&quot;')}">
</p>

<p align="center">
  <img src="assets/stats.svg" width="100%" alt="Player stats: level ${x.lv}, ${x.xp} contributions all-time">
</p>

<p align="center">
  <img src="assets/map.svg" width="100%" alt="Contribution graph drawn as an overworld map">
</p>

<p align="center">
  <img src="assets/inventory.svg" width="100%" alt="Top languages">
</p>

<p align="center">
  <img src="assets/quest-log.svg" width="100%" alt="Quest log">
</p>

${cards.join('\n\n')}

<p align="center">
  <img src="assets/footer.svg" width="100%" alt="Thanks for stopping by, traveler.">
</p>
`;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
