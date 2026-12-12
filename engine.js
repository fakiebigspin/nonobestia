'use strict';
/* Nonobestia – moteur : rng, indices, solveur de lignes, générateur de monstres, rendu pixel art, données. */
(function (root) {

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function cluesOf(line) {
  const out = []; let c = 0;
  for (const v of line) { if (v) c++; else if (c) { out.push(c); c = 0; } }
  if (c) out.push(c);
  return out.length ? out : [0];
}

/* line: -1 inconnu, 0 vide, 1 plein. Renvoie la ligne déduite ou null si contradiction. */
function solveLine(line, clue) {
  const n = line.length;
  if (clue.length === 1 && clue[0] === 0) clue = [];
  const m = clue.length;
  const okBlock = (s, L) => {
    if (s + L > n) return false;
    for (let c = s; c < s + L; c++) if (line[c] === 0) return false;
    return true;
  };
  const A = [], Z = [];
  for (let i = 0; i <= n + 1; i++) { A.push(new Array(m + 1).fill(false)); Z.push(new Array(m + 1).fill(false)); }
  A[0][0] = true;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    if (!A[i][j]) continue;
    if (i < n && line[i] !== 1) A[i + 1][j] = true;
    if (j < m && okBlock(i, clue[j])) {
      const e = i + clue[j];
      if (e === n) A[n + 1][j + 1] = true; else if (line[e] !== 1) A[e + 1][j + 1] = true;
    }
  }
  if (!(A[n][m] || A[n + 1][m])) return null;
  Z[n][m] = true; Z[n + 1][m] = true;
  for (let i = n - 1; i >= 0; i--) for (let j = 0; j <= m; j++) {
    let ok = line[i] !== 1 && Z[i + 1][j];
    if (!ok && j < m && okBlock(i, clue[j])) {
      const e = i + clue[j];
      ok = e === n ? Z[n + 1][j + 1] : (line[e] !== 1 && Z[e + 1][j + 1]);
    }
    Z[i][j] = ok;
  }
  const canE = new Array(n).fill(false), canF = new Array(n).fill(false);
  for (let c = 0; c < n; c++) {
    if (line[c] === 1) continue;
    for (let j = 0; j <= m; j++) if (A[c][j] && Z[c + 1][j]) { canE[c] = true; break; }
  }
  for (let j = 0; j < m; j++) {
    const L = clue[j];
    for (let s = 0; s + L <= n; s++) {
      if (!A[s][j] || !okBlock(s, L)) continue;
      const e = s + L;
      const ok = e === n ? Z[n + 1][j + 1] : (line[e] !== 1 && Z[e + 1][j + 1]);
      if (ok) { for (let c = s; c < e; c++) canF[c] = true; if (e < n) canE[e] = true; }
    }
  }
  const out = line.slice();
  for (let c = 0; c < n; c++) {
    if (!canF[c] && !canE[c]) return null;
    if (canF[c] && !canE[c]) out[c] = 1;
    else if (canE[c] && !canF[c]) out[c] = 0;
  }
  return out;
}

/* grid: tableau n×n de -1/0/1 (modifié en place). Renvoie true si résolu. */
function propagate(grid, rowC, colC, stat) {
  const n = grid.length;
  let changed = true;
  while (changed) {
    changed = false;
    if (stat) stat.rounds++;
    for (let y = 0; y < n; y++) {
      const r = solveLine(grid[y], rowC[y]);
      if (!r) return false;
      for (let x = 0; x < n; x++) if (r[x] !== grid[y][x]) { grid[y][x] = r[x]; changed = true; }
    }
    for (let x = 0; x < n; x++) {
      const col = grid.map(row => row[x]);
      const r = solveLine(col, colC[x]);
      if (!r) return false;
      for (let y = 0; y < n; y++) if (r[y] !== grid[y][x]) { grid[y][x] = r[y]; changed = true; }
    }
  }
  return grid.every(row => row.every(v => v !== -1));
}

function clueSets(mask) {
  const n = mask.length;
  const rows = mask.map(r => cluesOf(r));
  const cols = [];
  for (let x = 0; x < n; x++) cols.push(cluesOf(mask.map(r => r[x])));
  return { rows, cols };
}

function isSolvable(mask, stat) {
  const { rows, cols } = clueSets(mask);
  const g = mask.map(r => r.map(() => -1));
  return propagate(g, rows, cols, stat);
}

/* ---------- Générateur de monstres ---------- */
const POOLS = {
  sylve: ['plant', 'mushroom', 'bug', 'quad', 'classic', 'turtle'], flamme: ['quad', 'bird', 'classic', 'serpent', 'ghost', 'bat'],
  onde: ['fish', 'jelly', 'crab', 'turtle', 'serpent', 'classic'], foudre: ['bug', 'bird', 'quad', 'star', 'classic', 'bat'],
  roche: ['golem', 'turtle', 'crab', 'classic', 'golem', 'quad'], givre: ['golem', 'bird', 'jelly', 'star', 'quad', 'fish'],
  ombre: ['ghost', 'bat', 'spider', 'serpent', 'jelly', 'classic'], astral: ['orb', 'star', 'jelly', 'bird', 'ghost', 'fish']
};

function genSprite(n, seed, cx, type, forceArch) {
  const r = rng(seed);
  const R = (a, b) => a + (b - a) * r();
  const RI = (a, b) => Math.floor(a + (b - a + 1) * r());
  const chance = p => r() < p;
  const pick = a => a[Math.floor(r() * a.length)];
  const L = Array.from({ length: n }, () => new Array(n).fill(0));
  const eyes = [];
  const inb = (x, y) => x >= 0 && x < n && y >= 0 && y < n;
  const put = (x, y, v, sym = true) => {
    if (inb(x, y)) L[y][x] = v;
    if (sym && inb(n - 1 - x, y)) L[y][n - 1 - x] = v;
  };
  const ell = (cx_, cy, rx, ry, v, only) => {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (x + .5 - cx_) / rx, dy = (y + .5 - cy) / ry;
      if (dx * dx + dy * dy <= 1 && (only === undefined || L[y][x] === only)) L[y][x] = v;
    }
  };
  const small = n <= 6, mid = n >= 7, big = n >= 10;
  const edgeL = y => { for (let x = 0; x < n; x++) if (L[y] && L[y][x]) return x; return -1; };
  const topOf = x => { for (let y = 0; y < n; y++) if (L[y][x]) return y; return -1; };
  const botOf = x => { for (let y = n - 1; y >= 0; y--) if (L[y][x]) return y; return -1; };

  const pool = POOLS[type] || ['classic'];
  const pick0 = Math.floor(r() * pool.length);
  const arch = forceArch || pool[pick0];
  let flipIt = false;
  const rect = (x0, y0, x1, y1, v, sym = true) => { for (let y = Math.round(y0); y <= Math.round(y1); y++) for (let x = Math.round(x0); x <= Math.round(x1); x++) put(x, y, v, sym); };
  const addEye = (x, y, w, h, mirror) => {
    x = Math.round(x); y = Math.round(y);
    const ok = (x0) => { for (let yy = y; yy < y + h; yy++) for (let xx = x0; xx < x0 + w; xx++) { if (!inb(xx, yy) || !(L[yy][xx] > 0 && L[yy][xx] !== 4 && L[yy][xx] !== 5)) return false; } return true; };
    const mark = (x0) => { for (let yy = y; yy < y + h; yy++) for (let xx = x0; xx < x0 + w; xx++) L[yy][xx] = 4; eyes.push({ x: x0, y, w, h, loose: true }); };
    if (!ok(x)) return false;
    mark(x);
    if (mirror) { const mx = n - x - w; if (mx !== x && ok(mx)) mark(mx); }
    return true;
  };
  const ew = big ? RI(1, 2) : 1;
  const drawArch = () => {
    const cx0 = n / 2;
    if (arch === 'quad') {
      const by = n * R(.5, .58), brx = n * R(.27, .33), bry = n * R(.17, .22);
      ell(n * .52, by, brx, bry, 1);
      const hx = n * R(.2, .26), hr = n * R(.13, .17), hy = by - bry * R(.7, 1.1);
      ell(hx, hy, hr, hr, 1); put(Math.round(hx - hr), Math.round(hy + hr * .35), 1, false);
      put(Math.round(hx + hr * .3), Math.round(hy - hr) - 1, 3, false); if (mid) put(Math.round(hx + hr * .3), Math.round(hy - hr) - 2, 3, false);
      const ly = Math.round(by + bry * .5);
      for (const lx of [n * .3, n * .4, n * .62, n * .71]) for (let y = ly; y < n; y++) put(Math.round(lx), y, y === n - 1 ? 3 : 1, false);
      const tx = Math.round(n * .52 + brx), tl = RI(2, Math.max(2, Math.round(n * .22)));
      for (let k = 0; k < tl; k++) put(tx + k, Math.round(by - bry * .3) - Math.floor(k * .7), k === tl - 1 ? 3 : 1, false);
      if (mid) addEye(hx - hr * .25, hy - hr * .25, 1, 1, false);
      flipIt = true;
    } else if (arch === 'bird') {
      const bry = n * R(.2, .27), brx = n * R(.23, .3), by = n * .62;
      ell(cx0, by, brx, bry, 1); ell(cx0, n * .28, n * R(.15, .2), n * R(.14, .17), 1);
      put(Math.floor((n - 1) / 2), Math.round(n * .3), 3); put(Math.floor((n - 1) / 2), Math.round(n * .3) + 1, 3);
      const wd = brx * .95; ell(cx0 - wd, by, n * .1, bry * .85, 2); ell(cx0 + wd, by, n * .1, bry * .85, 2);
      for (const dx of [n * .14, n * .26]) for (let y = Math.round(by + bry * .6); y < n; y++) put(Math.round(cx0 - dx), y, y === n - 1 ? 3 : 1);
      for (let i = -2; i <= 2; i++) put(Math.round(cx0 + i - .5), Math.min(n - 1, Math.round(by + bry)), 3);
      if (mid) addEye(cx0 - n * .08, n * .25, ew > 1 ? 1 : 1, 1, true);
    } else if (arch === 'fish') {
      const cy = n * R(.46, .54), brx = n * R(.3, .36), bry = n * R(.2, .26), cx = n * .44;
      ell(cx, cy, brx, bry, 1);
      const tx = Math.round(cx + brx) - 1, tl = RI(2, Math.max(3, Math.round(n * .22)));
      for (let k = 0; k <= tl; k++) for (let y = Math.round(cy - k - 1); y <= Math.round(cy + k + 1); y++) put(tx + k, y, k === tl ? 3 : 1, false);
      const h = RI(1, Math.max(2, Math.round(n * .2)));
      for (let i = -h; i <= h; i++) { const hh = h - Math.abs(i), x = Math.round(cx + i), t = topOf(x); if (t > 0) for (let k = 1; k <= hh; k++) put(x, t - k, 3, false); }
      const fx = Math.round(cx - brx * .1), fb = botOf(fx); if (fb >= 0 && mid) { put(fx, fb + 1, 3, false); put(fx + 1, fb + 1, 3, false); }
      if (mid) addEye(cx - brx * .55, cy - bry * .25, 1, 1, false);
      ell(cx, cy + bry * .45, brx * .6, bry * .4, 2, 1);
      flipIt = true;
    } else if (arch === 'jelly') {
      const cy = n * R(.34, .4), rx = n * R(.34, .42), ry = n * R(.26, .32);
      ell(cx0, cy, rx, ry, 1);
      const base = Math.round(cy + .4);
      for (let y = base + 1; y < n; y++) for (let x = 0; x < n; x++) L[y][x] = 0;
      const x0 = Math.round(cx0 - rx * .85);
      for (let x = x0; x < cx0 + 1; x += 2) { const len = RI(2, Math.max(2, Math.round(n * .42))); for (let k = 1; k <= len; k++) put(x + (k % 3 === 0 ? 1 : 0), base + k - 1, k === len ? 3 : 1); }
      put(Math.floor((n - 1) / 2), base, 1);
      if (mid) addEye(cx0 - rx * .5, cy - ry * .15, ew, ew, true);
      ell(cx0, cy - ry * .4, rx * .45, ry * .25, 2, 1);
    } else if (arch === 'serpent') {
      const ph = R(0, 6.28), th = Math.max(1.3, n * R(.1, .14)), N = 26;
      let hx = 0, hy = 0;
      for (let s = 0; s <= N; s++) {
        const t = s / N, x = n * (.14 + .72 * t), y = Math.max(th + .5, Math.min(n - th - .5, n * .55 + n * .22 * Math.sin(t * 5.4 + ph))), rr = th * (.4 + .6 * t);
        ell(x, y, rr, rr, 1); if (s % 3 === 0 && rr > 1.3) ell(x, y, rr * .5, rr * .5, 2, 1); hx = x; hy = y;
      }
      ell(hx, hy, th * 1.2, th * 1.05, 1);
      put(Math.round(hx + th * 1.2), Math.round(hy), 3, false); put(Math.round(hx + th * 1.2) + 1, Math.round(hy), 3, false);
      if (mid) addEye(hx - th * .1, hy - th * .45, 1, 1, false);
    } else if (arch === 'bug') {
      ell(cx0, n * .2, n * .15, n * .13, 1); ell(cx0, n * .42, n * .17, n * .13, 1); ell(cx0, n * .69, n * .2, n * R(.17, .23), 1);
      ell(cx0 - n * .23, n * .34, n * .09, n * .18, 2); ell(cx0 + n * .23, n * .34, n * .09, n * .18, 2);
      for (let k = 0; k < 3; k++) {
        const y = Math.round(n * (.38 + k * .1)), x0 = edgeL(y), len = RI(2, Math.max(2, Math.round(n * .22)));
        for (let i = 1; i <= len; i++) put(x0 - i, y + Math.floor(i * .6 * (k === 0 ? -1 : 1)), i === len ? 3 : 1);
      }
      const al = RI(1, 2); for (let i = 1; i <= al; i++) put(Math.round(cx0 - n * .1 - i * .6), Math.round(n * .2 - n * .13) - i, 3);
      if (mid) addEye(cx0 - n * .08, n * .19, 1, 1, true);
    } else if (arch === 'ghost') {
      const rx = n * R(.32, .4), top = n * R(.36, .42);
      ell(cx0, top, rx, n * .3, 1);
      for (let y = Math.round(top); y < n; y++) for (let x = 0; x < n; x++) if (Math.abs(x + .5 - cx0) <= rx) L[y][x] = 1;
      const per = n > 10 ? 2 : 1;
      for (let x = 0; x < n; x++) { const by2 = n - 1 - ((Math.floor(x / per) % 2) ? 1 : 0); for (let y = by2 + 1; y < n; y++) L[y][x] = 0; }
      put(Math.round(cx0 - rx) - 1, Math.round(n * .62), 1); put(Math.round(cx0 - rx) - 1, Math.round(n * .62) + 1, 3);
      if (mid) { addEye(cx0 - rx * .5, top - 1, ew, ew + (big ? 1 : 0), true); }
      ell(cx0, n * .78, rx * .55, n * .12, 2, 1);
    } else if (arch === 'crab') {
      ell(cx0, n * .58, n * .3, n * .2, 1);
      ell(cx0 - n * .36, n * .34, n * .12, n * .13, 1); ell(cx0 + n * .36, n * .34, n * .12, n * .13, 1);
      ell(cx0 - n * .29, n * .48, n * .07, n * .1, 1); ell(cx0 + n * .29, n * .48, n * .07, n * .1, 1);
      put(Math.round(cx0 - n * .36), Math.round(n * .27), 0); put(Math.round(cx0 - n * .36), Math.round(n * .28), 0);
      for (let k = 0; k < 3; k++) { const x = Math.round(cx0 - n * .24 + k * n * .1); for (let y = Math.round(n * .72); y <= Math.min(n - 1, Math.round(n * .72) + RI(1, 3)); y++) put(x, y, 3); }
      const sx = Math.round(cx0 - n * .12);
      for (let y = Math.round(n * .22); y < Math.round(n * .4); y++) put(sx, y, 1);
      if (mid) { addEye(sx, n * .22, 1, 1, true); } else put(sx, Math.round(n * .22), 3);
    } else if (arch === 'golem') {
      const tw = Math.max(3, Math.round(n * R(.36, .46))), tt = Math.round(n * .32), tb = Math.round(n * .7), hw = Math.max(2, Math.round(n * .26));
      const l0 = Math.floor(cx0 - tw / 2);
      rect(l0, tt, l0 + tw - 1, tb, 1, false);
      put(l0, tt, 0); put(l0 + tw - 1, tt, 0); put(l0, tb, 0); put(l0 + tw - 1, tb, 0);
      const h0 = Math.floor(cx0 - hw / 2); rect(h0, Math.round(n * .1), h0 + hw - 1, tt - 1, 1, false);
      const aw = Math.max(1, Math.round(n * .13));
      rect(l0 - aw, tt + 1, l0 - 1, Math.round(n * .84), 1, false); rect(l0 + tw, tt + 1, l0 + tw + aw - 1, Math.round(n * .84), 1, false);
      rect(l0 - aw, Math.round(n * .8), l0 - 1, Math.round(n * .84), 3, false); rect(l0 + tw, Math.round(n * .8), l0 + tw + aw - 1, Math.round(n * .84), 3, false);
      const lw = Math.max(1, Math.round(n * .15));
      rect(l0 + 1, tb + 1, l0 + lw, n - 1, 1, false); rect(l0 + tw - lw, tb + 1, l0 + tw - 1, n - 1, 1, false);
      for (let y = Math.round(n * .45); y < tb - 1; y += 3) put(Math.round(cx0 - .5), y, 5);
      if (mid) addEye(h0 + (hw > 3 ? 1 : 0), Math.round(n * .1) + 1, 1, 1, true);
    } else if (arch === 'turtle') {
      ell(cx0, n * .5, n * .38, n * .3, 1);
      const cut = Math.round(n * .68); for (let y = cut; y < n; y++) for (let x = 0; x < n; x++) L[y][x] = 0;
      ell(cx0, n * .44, n * .2, n * .14, 3, 1);
      for (let k = 0; k < 3; k++) put(Math.round(cx0 - n * .24 + k * n * .12), Math.round(n * .5), 5, true);
      ell(n * .12, n * .58, n * .11, n * .1, 1); put(Math.round(n * .04), Math.round(n * .62), 1, false);
      for (const x of [n * .3, n * .66]) for (let y = cut; y < n - 0; y++) { put(Math.round(x), y, y === n - 1 ? 3 : 1, false); put(Math.round(x) + 1, y, y === n - 1 ? 3 : 1, false); }
      put(Math.round(n * .9), Math.round(n * .6), 1, false); put(Math.round(n * .94), Math.round(n * .58), 3, false);
      if (mid) addEye(n * .1, n * .55, 1, 1, false);
      flipIt = true;
    } else if (arch === 'plant') {
      const w = n >= 10 ? 2 : 1, x0 = Math.floor((n - w) / 2);
      rect(x0, Math.round(n * .32), x0 + w - 1, n - 1, 1, false);
      for (const yy of [.62, .8]) { const y = Math.round(n * yy), len = RI(2, Math.max(2, Math.round(n * .26))); for (let i = 1; i <= len; i++) { put(x0 - i, y - Math.floor(i * .7), i === len ? 3 : 1); put(x0 - i, y - Math.floor(i * .7) + 1, 1); } }
      const fy = n * .22, pr = n * .1;
      for (let a = 0; a < 6; a++) { const an = a * Math.PI / 3 + .5; ell(cx0 + Math.cos(an) * n * .19, fy + Math.sin(an) * n * .17, pr, pr, 3); }
      ell(cx0, fy, n * .14, n * .14, 2);
      if (mid) addEye(cx0 - n * .07, fy - .5, 1, 1, true);
    } else if (arch === 'mushroom') {
      ell(cx0, n * .36, n * R(.4, .47), n * .3, 1);
      for (let y = Math.round(n * .47); y < n; y++) for (let x = 0; x < n; x++) L[y][x] = 0;
      const sw = Math.max(2, Math.round(n * R(.24, .32))), s0 = Math.floor(cx0 - sw / 2);
      rect(s0, Math.round(n * .46), s0 + sw - 1, n - 2, 2, false); rect(s0 - 1, n - 1, s0 + sw, n - 1, 3, false);
      for (let k = 0; k < RI(2, 4); k++) { const x = RI(1, n - 2), y = RI(Math.round(n * .15), Math.round(n * .4)); if (L[y][x] === 1) put(x, y, 3); }
      if (mid) addEye(s0, n * .6, 1, 1, false) && addEye(s0 + sw - 1, n * .6, 1, 1, false);
    } else if (arch === 'orb') {
      const cy = n * .5, d = n * R(.25, .3);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dx = (x + .5 - cx0) / (n * .47), dy = (y + .5 - cy) / (n * .12), q = dx * dx + dy * dy;
        if (q <= 1 && q >= .45 && (y + .5 > cy || Math.hypot(x + .5 - cx0, y + .5 - cy) > d)) L[y][x] = 3;
      }
      ell(cx0, cy, d, d, 1); ell(cx0, cy - d * .2, d * .5, d * .4, 2, 1);
      if (mid) addEye(cx0 - n * .1, cy - n * .06, 1, 1, true);
    } else if (arch === 'star') {
      const rr = n * .48;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = Math.abs(x + .5 - cx0) / rr, dy = Math.abs(y + .5 - n / 2) / rr; if (Math.pow(dx, .6) + Math.pow(dy, .6) <= 1) L[y][x] = 1; }
      ell(cx0, n / 2, n * .2, n * .2, 2, 1);
      if (mid) addEye(cx0 - n * .08, n / 2 - n * .06, 1, 1, true);
    } else if (arch === 'bat') {
      ell(cx0, n * .55, n * .14, n * .2, 1); ell(cx0, n * .3, n * .14, n * .12, 1);
      put(Math.round(cx0 - n * .1), Math.round(n * .3 - n * .12) - 1, 3); put(Math.round(cx0 - n * .1), Math.round(n * .3 - n * .12) - 2, 3);
      const edge = Math.round(cx0 - n * .13);
      for (let d = 1; d <= edge; d++) { const top = Math.round(n * .32 + d * .12), bot = Math.round(n * .6 + (d % 3 === 2 ? 2 : 0) - d * .03); for (let y = top; y <= bot; y++) put(edge - d, y, y === top ? 3 : 1); }
      if (mid) addEye(cx0 - n * .07, n * .3, 1, 1, true);
    } else if (arch === 'spider') {
      ell(cx0, n * .5, n * .17, n * .2, 1); ell(cx0, n * .3, n * .11, n * .1, 1);
      for (let k = 0; k < 4; k++) {
        const y0 = Math.round(n * (.4 + k * .08)), x0 = edgeL(y0), a = RI(2, Math.max(2, Math.round(n * .16))), b = RI(2, Math.max(2, Math.round(n * .2)));
        for (let i = 1; i <= a; i++) put(x0 - i, y0 - (k < 2 && i > 1 ? 1 : 0), 1);
        for (let j = 1; j <= b; j++) put(x0 - a, y0 + j - (k < 2 ? 1 : 0), j === b ? 3 : 1);
      }
      if (mid) { addEye(cx0 - n * .08, n * .3, 1, 1, true); addEye(cx0 - n * .08, n * .47, ew, ew, true); }
    }
  };
  if (arch !== 'classic') drawArch();
  const classic = () => {
  /* choix des extras (avant la forme, pour réserver la place) */
  const topKind = small ? pick(['ears', 'ears', 'horns', 'none']) : pick(['ears', 'ears', 'horns', 'crest', 'none']);
  const earStyle = small ? 'pointy' : pick(['pointy', 'pointy', 'long', 'round']);
  let topRoom = 0, earH = 0, hornH = 0, crestH = 0;
  if (topKind === 'ears') {
    earH = earStyle === 'long' ? RI(Math.max(2, Math.round(n * .25)), Math.max(3, Math.round(n * .36)))
      : earStyle === 'round' ? 2 : (small ? 1 : RI(2, Math.max(2, Math.round(n * .2))));
    topRoom = earH;
  } else if (topKind === 'horns') { hornH = small ? 1 : RI(2, Math.max(2, Math.round(n * .22))); topRoom = hornH; }
  else if (topKind === 'crest') { crestH = RI(1, 2); topRoom = crestH; }
  const foot = mid ? RI(0, 2) : (chance(.4) ? 1 : 0);
  const wingsOn = mid && chance(.28), armsOn = !small && chance(.45), tailOn = !small && chance(.5);
  const wl = wingsOn ? RI(2, Math.max(2, Math.round(n * .2))) : 0;
  const sideRoom = Math.max(wl, armsOn ? 1 : 0, tailOn ? 1 : 0);
  const maxRx = Math.max(1.6, n / 2 - sideRoom - .3);
  const hh = n - topRoom;               // hauteur disponible pour la forme

  const plan = small ? pick(['blob', 'blob', 'tall']) : pick(['blob', 'duo', 'duo', 'tall']);
  let headTop, headCy, headRx, bodyCy, bodyRy, bodyRx;
  const bottomY = n - foot - R(0, .3);
  if (plan === 'blob') {
    bodyRy = Math.min(hh * R(.4, .5) - foot / 2, hh / 2 - .3); bodyRx = Math.min(n * R(.44, .52), maxRx);
    bodyCy = bottomY - bodyRy; ell(n / 2, bodyCy, bodyRx, bodyRy, 1);
    headTop = bodyCy - bodyRy; headCy = bodyCy - bodyRy * .12; headRx = bodyRx;
  } else if (plan === 'tall') {
    bodyRy = Math.min(hh * R(.44, .5) - foot / 2, hh / 2); bodyRx = Math.min(n * R(.32, .42), maxRx);
    bodyCy = bottomY - bodyRy; ell(n / 2, bodyCy, bodyRx, bodyRy, 1);
    headTop = bodyCy - bodyRy; headCy = bodyCy - bodyRy * .42; headRx = bodyRx;
  } else {
    bodyRy = hh * R(.2, .26); bodyRx = Math.min(n * R(.32, .42), maxRx);
    bodyCy = bottomY - bodyRy; ell(n / 2, bodyCy, bodyRx, bodyRy, 1);
    let hry = hh * R(.22, .3); headRx = Math.min(n * R(.38, .48), maxRx);
    let hcy = bodyCy - bodyRy - hry + R(1.2, 2.2);
    if (hcy - hry < topRoom) hcy = topRoom + hry;
    ell(n / 2, hcy, headRx, hry, 1);
    headTop = hcy - hry; headCy = hcy;
  }

  /* dessus : oreilles / cornes / crête */
  const xHead = Math.round(n / 2 - headRx * .62);
  if (topKind === 'ears') {
    const xe = Math.max(0, Math.min(Math.floor(n / 2) - 1, xHead));
    let y0 = topOf(xe);
    if (y0 < 0) { y0 = Math.round(headTop) + 2; }
    if (earStyle === 'round') {
      const rr = Math.max(1.1, n * .09);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dx = x + .5 - (xe + .5), dy = y + .5 - (y0 - .2);
        if (dx * dx + dy * dy <= rr * rr) put(x, y, 1);
      }
      if (big) put(xe, y0 - 1, 3);
    } else {
      const wide = big && chance(.5);
      for (let k = 1; k <= earH; k++) {
        const v = k === earH ? 3 : 1;
        put(xe, y0 - k, v); if (wide) put(xe + 1, y0 - k, v);
      }
    }
  } else if (topKind === 'horns') {
    const twin = mid && chance(.5);
    const xh = twin ? Math.max(0, Math.round(n / 2 - headRx * .35)) : Math.floor((n - 1) / 2);
    let y0 = topOf(xh); if (y0 < 0) y0 = Math.round(headTop) + 1;
    for (let k = 1; k <= hornH; k++) put(xh, y0 - k, k === hornH ? 3 : 1);
  } else if (topKind === 'crest') {
    const x0 = Math.max(0, Math.round(n / 2 - headRx * .55));
    for (let x = x0; x < n / 2; x += 2) {
      const y0 = topOf(x); if (y0 < 0) continue;
      const h = RI(1, crestH);
      for (let k = 1; k <= h; k++) put(x, y0 - k, k === h ? 3 : 1);
    }
  }

  /* ailes, bras, queue, pieds */
  if (wingsOn) {
    const yw = Math.round(bodyCy - bodyRy * .25), xl = edgeL(yw);
    if (xl > 0) for (let k = 1; k <= Math.min(wl, xl); k++) for (let y = yw - k; y <= yw; y++) put(xl - k, y, k === wl ? 3 : 1);
  }
  if (armsOn) {
    const ya = Math.round(bodyCy + bodyRy * .05), xl = edgeL(ya);
    if (xl > 0) { put(xl - 1, ya, 1); if (chance(.6)) put(xl - 1, ya + 1, 3); }
  }
  if (tailOn) {
    const yt = Math.min(n - 1, Math.round(bodyCy + bodyRy * .55));
    let xr = -1; for (let x = n - 1; x >= 0; x--) if (L[yt][x]) { xr = x; break; }
    const maxT = Math.min(RI(2, Math.max(2, Math.round(n * .22))), n - 1 - xr);
    for (let k = 1; k <= maxT && xr >= 0; k++) {
      const y = yt - (k > 1 ? Math.floor((k - 1) * .7) : 0);
      put(xr + k, y, k === maxT ? 3 : 1, false);
      if (k > 1) put(xr + k, y + 1, 1, false);
    }
  }
  if (foot > 0) {
    const fw = big ? 2 : 1, xf = Math.max(0, Math.round(n / 2 - bodyRx * .55));
    for (let x = xf; x < xf + fw && x < n / 2; x++) {
      const b = botOf(x); if (b < 0) continue;
      for (let y = b + 1; y <= Math.min(n - 1, b + foot); y++) put(x, y, 3);
    }
  }

  /* ventre, taches, yeux */
  if (mid && chance(.75)) ell(n / 2, bodyCy + bodyRy * .3, bodyRx * .55, bodyRy * .55, 2, 1);
  if (big) {
    const sp = RI(2, 4);
    for (let i = 0; i < sp; i++) {
      const x = RI(0, n - 1), y = RI(0, n - 1);
      if (L[y][x] === 1 && L[y][n - 1 - x] === 1) put(x, y, 3);
    }
  }
  if (mid) {
    const ew = big ? RI(1, 2) : 1, eh = big ? RI(1, 2) : 1;
    let ex = Math.round(n / 2 - headRx * .45), ey = Math.round(headCy - eh / 2);
    ex = Math.min(ex, Math.floor(n / 2) - ew - 0);
    const fits = (x, y) => {
      for (let yy = y - 1; yy <= y + eh; yy++) for (let xx = x - 1; xx <= x + ew; xx++) {
        const inside = xx >= x && xx < x + ew && yy >= y && yy < y + eh;
        if (!inb(xx, yy)) return false;
        const v = L[yy][xx];
        if (inside ? (v !== 1 && v !== 2) : v === 0) return false;
      }
      return true;
    };
    let placed = false;
    for (const [dx, dy] of [[0, 0], [0, 1], [1, 0], [0, -1], [1, 1], [-1, 0]]) {
      const x = ex + dx, y = ey + dy;
      if (x >= 1 && x + ew <= Math.floor(n / 2) && fits(x, y)) {
        for (let yy = y; yy < y + eh; yy++) for (let xx = x; xx < x + ew; xx++) put(xx, yy, 4);
        eyes.push({ x, y, w: ew, h: eh }); eyes.push({ x: n - x - ew, y, w: ew, h: eh });
        placed = true; break;
      }
    }
  }

  };
  if (arch === 'classic') classic();

  /* complexité : cavités et encoches asymétriques */
  const interior = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => inb(x + a, y + b) && L[y + b][x + a] > 0);
  const nCav = Math.round(cx * n * .55);
  for (let i = 0; i < nCav; i++) {
    const x = RI(1, n - 2), y = RI(1, n - 2);
    if ((L[y][x] === 1 || L[y][x] === 2) && interior(x, y)) put(x, y, 5, chance(.4));
  }
  const nNotch = Math.round(cx * n * .8);
  for (let i = 0; i < nNotch; i++) {
    const x = RI(0, n - 1), y = RI(0, n - 1);
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => inb(x + a, y + b) && L[y + b][x + a] === 0);
    if (!nb.length) continue;
    if (L[y][x] === 1 || L[y][x] === 3) {
      if (chance(.5)) L[y][x] = 0;
      else { const [a, b] = pick(nb); L[y + b][x + a] = 1; }
    }
  }
  /* yeux : retirer ceux qui ne sont plus entourés */
  for (let i = eyes.length - 1; i >= 0; i--) {
    const e = eyes[i];
    let bad = false, empt = 0;
    for (let yy = e.y - 1; yy <= e.y + e.h; yy++) for (let xx = e.x - 1; xx <= e.x + e.w; xx++) {
      if (!inb(xx, yy) || L[yy][xx] === 0) { bad = true; empt++; }
    }
    if (e.loose) bad = empt > 3;
    if (bad) { for (let yy = e.y; yy < e.y + e.h; yy++) for (let xx = e.x; xx < e.x + e.w; xx++) if (L[yy][xx] === 4) L[yy][xx] = 1; eyes.splice(i, 1); }
  }

  if (flipIt && chance(.5)) {
    for (let y = 0; y < n; y++) L[y].reverse();
    for (const e of eyes) e.x = n - e.x - e.w;
  }
  /* brise la symétrie en douceur : petites bosses ou pointes retirées d'un seul côté, loin des yeux, sans casser la résolution */
  {
    const nb = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => (inb(x + a, y + b) ? L[y + b][x + a] : 0));
    const maskNow = () => L.map(row => row.map(v => (v === 1 || v === 2 || v === 3) ? 1 : 0));
    const asymN = () => { let d = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n >> 1; x++) if ((L[y][x] > 0) !== (L[y][n - 1 - x] > 0)) d++; return d; };
    const near = (x, y) => eyes.some(e => x >= e.x - 2 && x <= e.x + e.w + 1 && y >= e.y - 2 && y <= e.y + e.h + 1);
    const target = Math.max(3, Math.round(n * .5));
    const snap = L.map(row => row.slice());
    for (let attempt = 0; attempt < 6; attempt++) {
      let guard = 500;
      while (asymN() < target && guard-- > 0) {
        const x = Math.floor(r() * n), y = Math.floor(r() * n), v = L[y][x], ns = nb(x, y), bn = ns.filter(q => q > 0).length;
        if (near(x, y)) continue;
        if (v === 0 && (bn === 1 || bn === 2) && ns.some(q => q === 1 || q === 2) && chance(.7)) L[y][x] = 1;
        else if (v === 1 && bn <= 1) L[y][x] = 0;
      }
      if (isSolvable(maskNow())) break;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) L[y][x] = snap[y][x];
    }
    /* un visage pour tous : deux yeux dans la moitié haute si le dessin n'en a pas */
    if (!eyes.length && n >= 6) {
      const inner = (x, y) => L[y][x] === 1 && nb(x, y).filter(q => q > 0).length >= (n <= 7 ? 2 : 3);
      let best = null;
      for (let y = 0; y < Math.ceil(n * .7) && !best; y++) for (let x = 0; x < (n >> 1); x++) {
        const mx = n - 1 - x; if (mx - x < 2 || mx - x > Math.ceil(n * .55)) continue;
        if (inner(x, y) && inner(mx, y)) { best = [x, mx, y]; break; }
      }
      if (best) {
        const save = [L[best[2]][best[0]], L[best[2]][best[1]]];
        L[best[2]][best[0]] = 4; L[best[2]][best[1]] = 4;
        if (isSolvable(maskNow())) { eyes.push({ x: best[0], y: best[2], w: 1, h: 1, loose: true }, { x: best[1], y: best[2], w: 1, h: 1, loose: true }); }
        else { L[best[2]][best[0]] = save[0]; L[best[2]][best[1]] = save[1]; }
      }
    }
  }
  /* recentrage */
  let minY = n, maxY = -1, minX = n, maxX = -1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (L[y][x]) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  if (maxY < 0) return null;
  const dy = Math.floor(((n - 1 - maxY) - minY) / 2);
  let dx = Math.floor(((n - 1 - maxX) - minX) / 2);
  if (Math.abs(dx) < 1) dx = 0;
  let G = L;
  if (dy || dx) {
    G = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (L[y][x] && inb(x + dx, y + dy)) G[y + dy][x + dx] = L[y][x];
    for (const e of eyes) { e.x += dx; e.y += dy; }
  }
  const w = maxX - minX + 1, h = maxY - minY + 1;
  const mask = G.map(row => row.map(v => (v === 1 || v === 2 || v === 3) ? 1 : 0));
  const filled = mask.reduce((s, row) => s + row.reduce((a, b) => a + b, 0), 0);
  const dens = filled / (n * n);
  return { n, L: G, mask, eyes, dens, w, h, filled, arch };
}

function fragOf(mask) {
  const { rows, cols } = clueSets(mask);
  let b = 0; for (const c of rows.concat(cols)) b += c[0] === 0 ? 0 : c.length;
  return b / (2 * mask.length);
}
function validSprite(sp, n, cx) {
  if (!sp) return false;
  sp.frag = fragOf(sp.mask);
  if (n >= 8 && sp.frag < 1.1 + (cx || 0) * 1.0) return false;
  const lo = n <= 6 ? .38 : .34, hi = n <= 6 ? .8 : .7;
  if (sp.dens < lo || sp.dens > hi) return false;
  if (sp.w < Math.ceil(n * .58) || sp.h < Math.ceil(n * .66)) return false;
  return isSolvable(sp.mask);
}

function fromArt(art) {
  const rows = art.rows, n = rows.length;
  const L = rows.map(r => Array.from(r).map(c => c === '.' ? 0 : +c));
  const mask = L.map(r => r.map(v => v ? 1 : 0));
  const filled = mask.reduce((s, r) => s + r.reduce((a, b) => a + b, 0), 0);
  return { n, L, mask, eyes: art.eyes.map(([x, y]) => ({ x, y, w: 1, h: 1 })), dens: filled / (n * n), filled, hand: true, k: 0 };
}

/* Trouve la première variante valide (ou utilise k si fourni). */
function buildSprite(n, seed, cx, k, art, type, arch) {
  if (art) return fromArt(art);
  const step = 7919;
  if (k !== undefined && k !== null) {
    const sp = genSprite(n, seed + k * step, cx, type, arch);
    if (sp) { sp.k = k; return sp; }
  }
  for (const fa of arch ? [arch, undefined] : [undefined]) for (const relax of [1, .7, .4, 0]) for (let i = 0; i < (fa ? 400 : 600); i++) {
    const sp = genSprite(n, seed + i * step, cx * relax, type, fa);
    if (validSprite(sp, n, cx * relax)) { sp.k = i; const st = { rounds: 0 }; isSolvable(sp.mask, st); sp.rounds = st.rounds; return sp; }
  }
  return null;
}

/* ---------- Rendu pixel art ---------- */
function palette(hue, sat, shiny, off) {
  const h = shiny ? (hue + 150) % 360 : hue;
  const s = sat;
  return {
    body: [h, s, 56], belly: [h, Math.max(20, s - 8), 83], accent: shiny ? [46, 92, 56] : [(h + (off === undefined ? 38 : off)) % 360, Math.min(80, s + 8), 46],
    cav: [h, s, 42], out: [h, Math.max(25, s - 6), 20]
  };
}
const hsl = (c, dl = 0) => `hsl(${c[0]} ${c[1]}% ${Math.max(0, Math.min(100, c[2] + dl))}%)`;

function drawSprite(ctx, sp, px, pal, opt) {
  opt = opt || {};
  const n = sp.n, L = sp.L;
  if (opt.clear !== false) ctx.clearRect(0, 0, n * px, n * px);
  const isBody = v => v > 0 && v !== 0;
  const t = Math.max(1, Math.round(px * .14));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = L[y][x];
    if (!v) continue;
    if (opt.sil) { if (v === 1 || v === 2 || v === 3) { ctx.fillStyle = opt.sil; ctx.fillRect(x * px, y * px, px, px); } continue; }
    if (opt.only && !opt.only(x, y)) continue;
    const sh = (1 - y / n) * 7 - 3;
    let c = v === 2 ? pal.belly : v === 3 ? pal.accent : v === 5 ? pal.cav : pal.body;
    if (v === 4) c = pal.body;
    ctx.fillStyle = hsl(c, sh);
    ctx.fillRect(x * px, y * px, px, px);
  }
  if (opt.sil) return;
  ctx.fillStyle = hsl(pal.out);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!L[y][x]) continue;
    if (opt.only && !opt.only(x, y)) continue;
    if (!(y > 0 && L[y - 1][x])) ctx.fillRect(x * px, y * px, px, t);
    if (!(y < n - 1 && L[y + 1][x])) ctx.fillRect(x * px, (y + 1) * px - t, px, t);
    if (!(x > 0 && L[y][x - 1])) ctx.fillRect(x * px, y * px, t, px);
    if (!(x < n - 1 && L[y][x + 1])) ctx.fillRect((x + 1) * px - t, y * px, t, px);
  }
  for (const e of sp.eyes) {
    if (opt.only && !opt.only(e.x, e.y)) continue;
    const ex = e.x * px, ey = e.y * px, ew = e.w * px, eh = e.h * px;
    ctx.fillStyle = '#fff'; ctx.fillRect(ex, ey, ew, eh);
    const pw = Math.max(1, Math.round(ew * (e.w > 1 ? .5 : .62))), ph = Math.max(1, Math.round(eh * (e.h > 1 ? .62 : .66)));
    const inner = e.x < n / 2 ? 1 : 0;
    ctx.fillStyle = sp.glow ? '#ff4fb8' : '#1a1530';
    ctx.fillRect(ex + (inner ? ew - pw - Math.round(px * .06) : Math.round(px * .06)), ey + eh - ph - Math.round(px * .04), pw, ph);
  }
}

/* formes évoluées : le sprite gagne une crête, des nageoires puis des ailes (affichage seulement, la grille reste la même) */
function evolveSprite(sp, lv) {
  if (!sp || lv < 2) return sp;
  const n = sp.n, m = lv >= 3 ? 2 : 1, N = n + 2 * m;
  const L = Array.from({ length: N }, () => new Array(N).fill(0));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) L[y + m][x + m] = sp.L[y][x];
  const body = (x, y) => x >= 0 && y >= 0 && x < N && y < N && L[y][x] > 0;
  const tops = [];
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if (body(x, y)) { tops.push([x, y]); break; }
  if (tops.length > 2) (lv >= 3 ? [.2, .5, .8] : [.3, .7]).forEach((f, i) => {
    const [x, y] = tops[Math.floor(f * (tops.length - 1))], h = lv >= 3 ? (i === 1 ? 3 : 2) : 1;
    for (let k = 1; k <= h; k++) if (y - k >= 0) L[y - k][x] = 3;
  });
  let y0 = N, y1 = -1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (L[y][x]) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const yc = Math.round((y0 + y1) / 2) + 1;
  for (const dy of lv >= 3 ? [-1, 0, 1] : [0]) {
    const y = yc + dy; if (y < 0 || y >= N) continue;
    let lx = -1, rx = -1; for (let x = 0; x < N; x++) if (L[y][x] > 0) { if (lx < 0) lx = x; rx = x; }
    if (lx < 0) continue;
    const wing = lv >= 3 ? (dy === 0 ? 2 : 1) : 1;
    for (let k = 1; k <= wing; k++) { if (lx - k >= 0 && !L[y][lx - k]) L[y][lx - k] = 3; if (rx + k < N && !L[y][rx + k]) L[y][rx + k] = 3; }
  }
  return { n: N, L, eyes: sp.eyes.map(e => ({ ...e, x: e.x + m, y: e.y + m })), glow: lv >= 3, evo: lv };
}

/* ---------- Données ---------- */
const TYPES = {
  sylve:  { name: 'Sylve',  hue: 128, sat: 52, lore: 'Se nourrit de lumière et de rosée.' },
  flamme: { name: 'Flamme', hue: 14,  sat: 78, lore: 'Sa peau garde la chaleur des braises.' },
  onde:   { name: 'Onde',   hue: 205, sat: 70, lore: 'Ne reste jamais sec très longtemps.' },
  foudre: { name: 'Foudre', hue: 46,  sat: 88, lore: 'Ses poils crépitent avant l’orage.' },
  roche:  { name: 'Roche',  hue: 28,  sat: 26, lore: 'Dort des siècles sans bouger.' },
  givre:  { name: 'Givre',  hue: 187, sat: 60, lore: 'Laisse des cristaux de glace sur son passage.' },
  ombre:  { name: 'Ombre',  hue: 268, sat: 42, lore: 'Se glisse entre deux lueurs.' },
  astral: { name: 'Astral', hue: 322, sat: 62, lore: 'Né d’un éclat tombé du ciel.' }
};

const POWERS = {
  ray_h:  { name: 'Rayon',      kind: 'target', cost: 30, desc: l => ['Révèle la ligne choisie.', 'Révèle la ligne choisie et celle du dessous.', 'Révèle trois lignes consécutives.'][l - 1] },
  ray_v:  { name: 'Pilier',     kind: 'target', cost: 30, desc: l => ['Révèle la colonne choisie.', 'Révèle la colonne choisie et sa voisine.', 'Révèle trois colonnes consécutives.'][l - 1] },
  zone:   { name: 'Éruption',   kind: 'target', cost: 35, desc: l => ['Révèle un carré de 3×3 cases.', 'Révèle un carré de 4×4 cases.', 'Révèle un carré de 5×5 cases.'][l - 1] },
  cross:  { name: 'Croisée',    kind: 'target', cost: 65, desc: l => ['Révèle la ligne et la colonne choisies.', 'Révèle la ligne et la colonne, plus leurs voisines du dessous et de droite.', 'Révèle trois lignes et trois colonnes autour de la case.'][l - 1] },
  freeze: { name: 'Sablier',    kind: 'instant', cost: 20, desc: l => `Arrête le chrono pendant ${[30, 60, 90][l - 1]} secondes.` },
  shield: { name: 'Loupe',      kind: 'instant', cost: 25, desc: l => l === 1 ? 'Retire une case remplie à tort.' : `Retire jusqu’à ${l} cases remplies à tort.` },
  guide:  { name: 'Intuition',  kind: 'instant', cost: 35, desc: l => `Révèle ${[3, 5, 8][l - 1]} cases que la logique permet de déduire.` },
  aura:   { name: 'Aura',       kind: 'passive', desc: l => `La jauge de départ est ${['50 % plus grande', 'deux fois plus grande', 'trois fois plus grande'][l - 1]}.` },
  armor:  { name: 'Égide',      kind: 'passive', desc: l => `Le chrono avance ${[15, 25, 35][l - 1]} % moins vite.` },
  reserve:{ name: 'Réserve',    kind: 'passive', desc: l => `Ajoute ${[25, 40, 60][l - 1]} points à la jauge de départ.` }
};
const powerCost = (id, lvl) => POWERS[id].cost ? POWERS[id].cost - (lvl - 1) * 5 : 0;

/* 10 zones de 15 monstres : [nom, type] */
const ZDEF = [
 ['prairie','Prairie des Murmures','Les premiers glyphes affleurent dans l’herbe haute.',0,0,[['Pomfle','sylve'],['Braisillon','flamme'],['Goutelin','onde'],['Mousselet','sylve'],['Fulgurin','foudre'],['Galetou','roche'],['Trèflon','sylve'],['Pissenlou','sylve'],['Bourdillon','foudre'],['Rosette','astral'],['Coquelin','flamme'],['Ruisselet','onde'],['Taupinet','roche'],['Papillume','astral'],['Hérissol','sylve']]],
 ['foret','Forêt des Brumes','La brume cache autant de monstres que de racines.',100,12,[['Hululu','ombre'],['Fougelle','sylve'],['Brumette','onde'],['Cèpidou','sylve'],['Lucioline','foudre'],['Ronceron','sylve'],['Chênillon','sylve'],['Mousquet','sylve'],['Écorcin','roche'],['Sylvestre','sylve'],['Bruyard','ombre'],['Glandouille','sylve'],['Renardelle','flamme'],['Pivoine','astral'],['Ronflon','ombre']]],
 ['cristaux','Cavernes de Cristal','Chaque paroi renvoie un glyphe différent.',150,24,[['Gravelot','roche'],['Stalagmo','roche'],['Givrelin','givre'],['Opaline','astral'],['Quartzou','givre'],['Géodon','roche'],['Cristalix','givre'],['Éboulis','roche'],['Lueurette','astral'],['Chauvelin','ombre'],['Stalactin','givre'],['Améthyx','astral'],['Scintilla','foudre'],['Pyritou','roche'],['Grottin','ombre']]],
 ['marais','Marais Luminescent','Des lueurs flottent au-dessus de l’eau stagnante.',250,36,[['Nénuphar','sylve'],['Luciole','foudre'],['Vasouille','onde'],['Grenouillot','onde'],['Fangor','ombre'],['Rouillon','roche'],['Brumelin','ombre'],['Roselin','sylve'],['Têtard','onde'],['Marécagor','onde'],['Follet','flamme'],['Libellume','astral'],['Lamentin','onde'],['Joncor','sylve'],['Crapoussin','ombre']]],
 ['dunes','Dunes d’Ambre','Le vent efface les traces, jamais les glyphes.',400,48,[['Scarabel','roche'],['Sablonnet','roche'],['Mirage','astral'],['Fenouil','flamme'],['Dunor','roche'],['Cactusse','sylve'],['Ambrelin','flamme'],['Sirocco','foudre'],['Chamelot','roche'],['Oasine','onde'],['Momifix','ombre'],['Sphinxel','astral'],['Scorpilon','ombre'],['Vipérule','sylve'],['Tornadune','foudre']]],
 ['volcan','Volcan Cendré','La chaleur fait trembler les lignes de la grille.',550,60,[['Cendrillard','flamme'],['Magmouche','flamme'],['Soufflard','flamme'],['Obsidor','ombre'],['Fumerolle','ombre'],['Volcanor','flamme'],['Braisette','flamme'],['Lavandou','flamme'],['Basaltin','roche'],['Cratérix','flamme'],['Étincelon','foudre'],['Scoriax','roche'],['Fournillon','flamme'],['Pyrolune','astral'],['Tisonnet','flamme']]],
 ['banquise','Banquise Muette','Le silence est si total qu’on entend les glyphes geler.',750,72,[['Flocon','givre'],['Frimousse','givre'],['Blizzor','givre'],['Pingouillet','onde'],['Névé','givre'],['Stalagel','givre'],['Congèle','givre'],['Neigeot','givre'],['Morsure','ombre'],['Phoquin','onde'],['Aurélune','astral'],['Verglas','givre'],['Cristaline','givre'],['Tourmentin','foudre'],['Banquor','roche']]],
 ['sommet','Sommet des Tempêtes','Les nuages chargent les monstres d’électricité.',1000,84,[['Nimbulle','foudre'],['Tonnelet','foudre'],['Aquarelle','onde'],['Tempestor','foudre'],['Aurorine','astral'],['Zénithor','astral'],['Cumulo','foudre'],['Éclairon','foudre'],['Vertigo','astral'],['Grêlon','givre'],['Aigluron','foudre'],['Bourrasque','onde'],['Cirrus','astral'],['Foudroyon','foudre'],['Altiplan','roche']]],
 ['cite','Cité Engloutie','Sous les vagues, les ruines murmurent encore des grilles.',1300,96,[['Corallin','onde'],['Perlon','onde'],['Abyssal','ombre'],['Méduline','onde'],['Hippoglyphe','astral'],['Épavor','roche'],['Bulloche','onde'],['Anémonyx','sylve'],['Sirénule','astral'],['Calamix','ombre'],['Triton','onde'],['Ancrelin','roche'],['Naufrageur','ombre'],['Marinelle','onde'],['Léviator','ombre']]],
 ['nid','Nid des Légendes','Quinze monstres anciens gardent le dernier glyphe.',1700,108,[['Ombrelune','ombre'],['Soléiade','astral'],['Glaciora','givre'],['Glyphon','astral'],['Pyrophage','flamme'],['Tempétia','foudre'],['Titanor','roche'],['Sylvandre','sylve'],['Océanis','onde'],['Chronix','astral'],['Néantis','ombre'],['Aurorion','astral'],['Cendraxe','flamme'],['Voltaris','foudre'],['Primordia','astral']]]
];
const BOSS_N = [9, 10, 12, 13, 14, 15, 16, 18, 19, 20];
const ZNEW = [['ray_h', 'ray_v'], ['zone', 'freeze'], ['aura'], ['shield'], ['guide'], ['reserve'], ['armor'], ['cross'], [], []];
const ART = {
  0: { rows: ['.33.3', '.1111', '11111', '11111', '.1.11'], eyes: [[1, 2], [3, 2]] },
  1: { rows: ['...3.', '.333.', '11111', '11211', '.1..1'], eyes: [[1, 2], [3, 2]] },
  2: { rows: ['...11.', '..111.', '.1111.', '111111', '112211', '.1221.'], eyes: [[1, 3], [4, 3]] },
  3: { rows: ['.3333.', '33333.', '.1221.', '.1111.', '.1111.', '.1.11.'], eyes: [[1, 3], [4, 3]] }
};
const MONSTERS = [], STAGES = [], ZONES = [], archUse = {};
ZDEF.forEach((zd, zi) => {
  const z = { id: zd[0], name: zd[1], sub: zd[2], kind: zd[0], cost: zd[3], req: zd[4], stages: [] };
  zd[5].forEach(([name, type], si) => {
    const g = MONSTERS.length, art = ART[g] || null;
    const nw = ZNEW[zi], avail = ZNEW.slice(0, zi + 1).flat();
    const power = zi > 0 && si === 1 && nw[0] ? nw[0] : zi > 0 && si === 5 && nw[1] ? nw[1] : avail[(g + (g >> 1) + zi) % avail.length];
    const boss = si === 14, n0 = art ? art.rows.length : Math.max(6, Math.round(5.5 + 9.5 * Math.pow(g / 149, .85))), n = boss && !art ? BOSS_N[zi] : n0;
    const cx = Math.max(0, Math.min(1, (g - 10) / 130));
    let ar = null;
    if (!art) { const pl = POOLS[type], u = pl.map(a => archUse[type + a] || 0), m0 = Math.min(...u), c = pl.filter((a, k) => u[k] === m0); ar = c[(g * 7) % c.length]; archUse[type + ar] = (archUse[type + ar] || 0) + 1; }
    MONSTERS.push({ id: g, zone: zi, idx: si, name, type, power, n, cx, seed: 4000 + g * 131, art, arch: ar, hue: ((g * 47) % 60) - 30, acc: 30 + (g * 37) % 200, legendary: zi === 9, boss });
    const st = { id: g, zone: zi, idx: si, mon: g, label: `${zi + 1}-${si + 1}` };
    STAGES.push(st); z.stages.push(st);
  });
  ZONES.push(z);
});

root.NB = { rng, cluesOf, solveLine, propagate, clueSets, isSolvable, genSprite, buildSprite, validSprite, palette, hsl, drawSprite, evolveSprite, TYPES, POWERS, powerCost, ZONES, MONSTERS, STAGES };
})(typeof window !== 'undefined' ? window : globalThis);
