'use strict';
/* Nonobestia – interface et logique de jeu */
(function () {
const { rng, solveLine, clueSets, buildSprite, palette, drawSprite, evolveSprite, TYPES, POWERS, powerCost, ZONES, MONSTERS, STAGES } = NB;
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

/* ---------- icônes ---------- */
const svg = (d, extra = '') => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${d}</svg>`;
const st = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const I = {
  gem: svg('<path d="M6 3h12l4 6-10 12L2 9z" fill="currentColor"/><path d="M2 9h20M9 3L7 9l5 12 5-12-2-6" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/>'),
  lock: svg('<path d="M7 10V7a5 5 0 0110 0v3h1a1 1 0 011 1v9a1 1 0 01-1 1H6a1 1 0 01-1-1v-9a1 1 0 011-1zm2 0h6V7a3 3 0 00-6 0z" fill="currentColor"/>'),
  back: svg(`<path d="M15 5l-7 7 7 7" ${st}/>`),
  gear: svg('<path fill-rule="evenodd" fill="currentColor" d="M19.4 13a7.8 7.8 0 000-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 00-1.7-1L15 3.5h-4l-.3 2.5a7.6 7.6 0 00-1.7 1l-2.4-1-2 3.4L6.6 11a7.8 7.8 0 000 2l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 001.7 1l.3 2.5h4l.3-2.5a7.6 7.6 0 001.7-1l2.4 1 2-3.4zM12 15.5a3.5 3.5 0 110-7 3.5 3.5 0 010 7z"/>'),
  map: svg(`<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14" ${st}/>`),
  team: svg(`<circle cx="9" cy="8" r="3.2" ${st}/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5.2a3.2 3.2 0 010 5.6M18 14.3c2 .7 3.2 2.7 3.2 5.2" ${st}/>`),
  book: svg(`<path d="M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10" ${st}/>`),
  fill: svg('<rect x="4" y="4" width="16" height="16" rx="2" fill="currentColor"/>'),
  cross: svg(`<path d="M6 6l12 12M18 6L6 18" ${st}/>`),
  undo: svg(`<path d="M9 7L4 12l5 5M4 12h10a6 6 0 010 12" transform="translate(0 -3)" ${st}/>`),
  zoom: svg(`<circle cx="11" cy="11" r="6.5" ${st}/><path d="M16 16l5 5M11 8v6M8 11h6" ${st}/>`),
  zoomOut: svg(`<circle cx="11" cy="11" r="6.5" ${st}/><path d="M16 16l5 5M8 11h6" ${st}/>`),
  hand: svg(`<path d="M8 12V6a1.5 1.5 0 013 0v5m0-1V4.5a1.5 1.5 0 013 0V11m0-4a1.5 1.5 0 013 0v7a6 6 0 01-6 6h-1a6 6 0 01-5-3l-2.5-4a1.4 1.4 0 012.3-1.5L8 14" ${st}/>`),
  redo: svg(`<path d="M20 12a8 8 0 11-2.4-5.7M20 4v5h-5" ${st}/>`),
  sparkle: svg('<path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z" fill="currentColor"/>'),
  check: svg(`<path d="M5 12.5l4.5 4.5L19 7.5" ${st}/>`),
  x: svg(`<path d="M6 6l12 12M18 6L6 18" ${st}/>`),
  star: on => `<svg class="star ${on ? 'on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>`
};

/* ---------- sauvegarde ---------- */
const KEY = 'nonobestia.v3';
const defaults = () => ({ crystals: 0, zones: [true, false, false, false, false, false, false, false, false, false], stages: {}, caught: {}, levels: {}, team: [], claimed: [], settings: { sound: true, music: true, autoX: true }, seenHelp: false, session: null, relics: {}, rest: {}, daily: null, rare: null, legCd: {}, wild: null, wildCd: 4 });
function load() {
  try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1) return norm(j.d); } catch (e) { /* ignoré */ }
  return defaults();
}
function norm(d) { const s = Object.assign(defaults(), d); s.relics = s.relics || {}; s.rest = s.rest || {}; s.legCd = s.legCd || {}; if (s.wildCd == null) s.wildCd = 4; s.settings = Object.assign({ sound: true, music: true, autoX: true }, s.settings); return s; }
let S = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, d: S })); } catch (e) { /* ignoré */ } }

/* ---------- utilitaires de jeu ---------- */
const DAILY_ID = 9000;
const LEG_ID = 9100;
const MM = id => id >= LEG_ID ? legendMon(id - LEG_ID) : id >= DAILY_ID ? dailyMon(id - DAILY_ID) : MONSTERS[id];
const caughtCount = () => Object.keys(S.caught).filter(k => +k < DAILY_ID).length;
const shinyCount = () => Object.entries(S.caught).filter(([k, c]) => +k < DAILY_ID && c.shiny).length;
const slotCount = () => { const c = caughtCount(); return 2 + (c >= 10 ? 1 : 0) + (c >= 30 ? 1 : 0) + (c >= 60 ? 1 : 0); };
const SLOT_REQ = [0, 0, 10, 30, 60];
const lvl = id => S.levels[id] || 1;
const COOLDOWN = 1;
const GAUGE0 = 60; /* budget de glyphes fixe par grille : aucune recharge */
const resting = id => (S.rest[id] || 0) > 0;
const fmt = t => { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const par = n => Math.round(n * n * 3.5 / 5) * 5;
const baseReward = n => Math.max(12, Math.round(n * n * .6));
const upCost = (id, to) => (to === 2 ? 40 + 25 * MM(id).zone : 120 + 50 * MM(id).zone);
const isOpen = s => s.idx === 0 || (S.stages[ZONES[s.zone].stages[s.idx - 1].id] || {}).clears > 0;
const zoneObj = z => z.stages.reduce((a, s) => a + (((S.stages[s.id] || {}).done || []).length), 0);
const has = (rec, k) => !!(rec && (rec.done || []).includes(k));
/* objectifs : chrono + 2 défis + « tout en même temps » (le chrono ne limite jamais la partie) */
const objTime = n => Math.max(20, Math.round(par(n) * .45 / 5) * 5);
const mname = id => MM(id).name;
const CONS = {
  nopower:     { label: () => 'Sans pouvoir', desc: () => 'N’utiliser aucun pouvoir', ok: p => p.stats.powers === 0 },
  onepower:    { label: () => 'Économe', desc: () => 'Utiliser au plus un pouvoir', ok: p => p.stats.powers <= 1 },
  threepowers: { label: () => 'Virtuose', desc: () => 'Utiliser au moins trois pouvoirs', ok: p => p.stats.powers >= 3 },
  nocross:     { label: () => 'Sans croix', desc: () => 'Ne poser aucune croix', ok: p => p.stats.crosses === 0 },
  noerase:     { label: () => 'Sans gomme', desc: () => 'Ne jamais effacer une case remplie', ok: p => p.stats.erase === 0 },
  noundo:      { label: () => 'Sans retour', desc: () => 'Ne jamais utiliser Annuler', ok: p => p.stats.undo === 0 },
  nomonster:   { label: () => 'Sans monstre', desc: () => 'Jouer sans aucun monstre dans l’équipe', ok: p => p.fieldedN === 0 },
  usemon:      { label: id => 'Avec ' + mname(id - 1), desc: id => `Utiliser le pouvoir de ${mname(id - 1)}`, ok: (p, n, id) => p.used.has(id - 1) },
  usereveal:   { label: () => 'Révélateur', desc: () => 'Utiliser un pouvoir de révélation (Rayon, Pilier, Éruption ou Croisée)', ok: p => ['ray_h', 'ray_v', 'zone', 'cross'].some(x => p.usedPow.has(x)) },
  usefreeze:   { label: () => 'Maître du temps', desc: () => 'Utiliser le Sablier', ok: p => p.usedPow.has('freeze') },
  solo:        { label: () => 'Solo', desc: () => 'Jouer avec un seul monstre dans l’équipe', ok: p => p.fielded.length === 1 },
  fullteam:    { label: () => 'Équipe au complet', desc: () => 'Aligner tous tes emplacements : équipe pleine et aucun monstre au repos', ok: p => p.fielded.length >= slotCount() },
  monotype:    { label: () => 'Mono-type', desc: () => 'Au moins deux monstres, tous du même type', ok: p => p.fielded.length >= 2 && new Set(p.fielded.map(i => MM(i).type)).size === 1 },
  variety:     { label: () => 'Équipe variée', desc: () => 'Au moins trois monstres de types tous différents', ok: p => p.fielded.length >= 3 && new Set(p.fielded.map(i => MM(i).type)).size === p.fielded.length },
  usetype:     { label: id => 'Type ' + TYPES[typeOf(id)].name, desc: id => `Utiliser le pouvoir d’un monstre de type ${TYPES[typeOf(id)].name}`, ok: (p, n, id) => [...p.used].some(m => MM(m).type === typeOf(id)) },
  useall:      { label: () => 'Tous mobilisés', desc: () => 'Utiliser le pouvoir de chaque monstre actif de l’équipe (au moins deux)', ok: p => p.act.length >= 2 && p.act.every(a => p.used.has(a.id)) },
  novice:      { label: () => 'Novices', desc: () => 'Jouer uniquement avec des monstres de niveau 1', ok: p => p.fielded.length > 0 && p.fielded.every(i => lvl(i) === 1) },
  veteran:     { label: () => 'Vétéran', desc: () => 'Avoir au moins un monstre de niveau 3 dans l’équipe', ok: p => p.fielded.some(i => lvl(i) === 3) },
  useguide:    { label: () => 'Déductif', desc: () => 'Utiliser Intuition ou Loupe', ok: p => p.usedPow.has('guide') || p.usedPow.has('shield') }
};
const typeOf = id => Object.keys(TYPES)[id % Object.keys(TYPES).length];
const TEAMC = ['solo', 'fullteam', 'monotype', 'variety', 'usetype', 'useall', 'novice', 'veteran'];
const NEG = ['nopower', 'onepower', 'nocross', 'noerase', 'nomonster'];
const POSS = ['usemon', 'usereveal', 'usefreeze', 'useguide', 'threepowers'];
function consFor(id) {
  const a = NEG[(id * 7 + 3) % NEG.length]; let pool;
  if (a === 'nopower' || a === 'nomonster') pool = ['nocross', 'noerase'];
  else if (a === 'onepower') pool = ['nocross', 'noerase', 'usemon', 'usereveal', 'usefreeze', 'useguide'];
  else pool = POSS.concat(['nocross', 'noerase']);
  if (id >= 12) pool = pool.concat(TEAMC, TEAMC);
  pool = pool.filter(x => x !== a && !(x === 'usemon' && MM(id).idx === 0) && !(id < 8 && POSS.includes(x)) && !(a === 'nomonster' && TEAMC.includes(x)) && !(a === 'nopower' && ['useall', 'usetype'].includes(x)) && !(a === 'onepower' && x === 'useall'));
  return [a, pool[(id * 5 + 1) % pool.length]];
}
/* liste des 4 objectifs d'un stage */
function objList(id) {
  const n = MM(id).n, base = baseReward(n), [c1, c2] = consFor(id);
  const list = [{ key: 'time', label: 'Chrono', desc: `Finir en moins de ${fmt(objTime(n))}`, bonus: Math.round(base * .5), ok: p => p.t <= objTime(n) }];
  for (const k of [c1, c2]) list.push({ key: k, label: CONS[k].label(id), desc: CONS[k].desc(id), bonus: Math.round(base * .35), ok: p => CONS[k].ok(p, n, id) });
  list.push({ key: 'all', label: 'Tous les objectifs', desc: 'Accomplir les trois objectifs dans la même grille', bonus: Math.round(base * .8), ok: p => list.slice(0, 3).every(o => o.ok(p)) });
  return list;
}
const MILES = [['c', 10, 40], ['c', 25, 80], ['c', 50, 150], ['c', 75, 250], ['c', 100, 350], ['c', 125, 500], ['c', 150, 1000], ['s', 10, 150], ['s', 25, 300], ['s', 50, 600], ['s', 100, 1200]];

/* ---------- reliques : objets uniques gagnés par des exploits ---------- */
const TIERS = [null, { n: 'Bronze', c: '#cd8a4a', d: '#7a4a1c', r: 30 }, { n: 'Argent', c: '#d5dee9', d: '#6c7d92', r: 80 }, { n: 'Or', c: '#ffc83d', d: '#a8741a', r: 200 }, { n: 'Mythique', c: '#c58bff', d: '#5a2d9c', r: 500 }];
const ZSHORT = ['la Prairie', 'la Forêt', 'les Cavernes', 'le Marais', 'les Dunes', 'le Volcan', 'la Banquise', 'le Sommet', 'la Cité', 'le Nid'];
const nStageAll = () => Object.values(S.stages).filter(r => (r.done || []).includes('all')).length;
const nTime = () => Object.values(S.stages).filter(r => (r.done || []).includes('time')).length;
const RELICS = [];
const addR = (id, name, desc, tier, test) => RELICS.push({ id, name, desc, tier, test });
addR('r1', 'Premier éclat', 'Accomplir les quatre objectifs d’une grille.', 1, c => c.all);
addR('r2', 'Réflexe de chat', 'Finir une grille jusqu’à 7×7 en moins de 20 % du temps.', 2, c => c.n <= 7 && c.ratio <= .2);
addR('r3', 'Sablier d’argent', 'Finir une grille de 8×8 ou plus en moins de 35 % du temps.', 2, c => c.n >= 8 && c.ratio <= .35);
addR('r4', 'Éclair d’or', 'Finir une grille de 10×10 ou plus en moins de 25 % du temps.', 3, c => c.n >= 10 && c.ratio <= .25);
addR('r5', 'Foudre pure', 'Finir une grille de 12×12 ou plus en moins de 18 % du temps.', 4, c => c.n >= 12 && c.ratio <= .18);
addR('r6', 'Pierre de score', 'Atteindre 600 points sur une grille.', 1, c => c.score >= 600);
addR('r7', 'Rubis de score', 'Atteindre 1 500 points sur une grille.', 2, c => c.score >= 1500);
addR('r8', 'Couronne de score', 'Atteindre 3 500 points sur une grille.', 3, c => c.score >= 3500);
addR('r9', 'Étoile de score', 'Atteindre 6 000 points sur une grille.', 4, c => c.score >= 6000);
addR('r10', 'Esprit pur', 'Réussir l’objectif de temps d’une grille de 12×12 ou plus sans aucun pouvoir.', 3, c => c.n >= 12 && c.timeOk && c.powers === 0);
addR('r11', 'Main sûre', 'Réussir l’objectif de temps d’une grille de 12×12 ou plus sans croix ni gomme.', 2, c => c.n >= 12 && c.timeOk && c.crosses === 0 && c.erase === 0);
addR('r12', 'Montre de poche', 'Réussir l’objectif de temps de 10 stages.', 1, () => nTime() >= 10);
addR('r13', 'Horloger', 'Réussir l’objectif de temps de 40 stages.', 2, () => nTime() >= 40);
addR('r14', 'Maître du temps', 'Réussir l’objectif de temps de 100 stages.', 3, () => nTime() >= 100);
addR('r15', 'Constellation', 'Accomplir tous les objectifs de 10 stages.', 1, () => nStageAll() >= 10);
addR('r16', 'Voie lactée', 'Accomplir tous les objectifs de 40 stages.', 2, () => nStageAll() >= 40);
addR('r17', 'Galaxie', 'Accomplir tous les objectifs de 100 stages.', 3, () => nStageAll() >= 100);
addR('r18', 'Univers', 'Accomplir tous les objectifs des 150 stages.', 4, () => nStageAll() >= 150);
addR('r19', 'Éclat chromatique', 'Obtenir un premier monstre chromatique.', 1, () => shinyCount() >= 1);
addR('r20', 'Prisme', 'Obtenir 10 monstres chromatiques.', 2, () => shinyCount() >= 10);
addR('r21', 'Arc-en-ciel', 'Obtenir 50 monstres chromatiques.', 3, () => shinyCount() >= 50);
addR('r22', 'Aurore éternelle', 'Obtenir les 150 monstres chromatiques.', 4, () => shinyCount() >= 150);
ZONES.forEach((z, zi) => {
  const t = zi < 3 ? 1 : zi < 6 ? 2 : zi < 9 ? 3 : 4;
  addR('z' + zi, 'Sceau de ' + ZSHORT[zi], `Capturer les 15 monstres de ${z.name}.`, t, () => z.stages.every(x => (S.stages[x.id] || {}).clears > 0));
  addR('y' + zi, 'Sceau d’excellence : ' + ZSHORT[zi].replace(/^(la|le|les) /, ''), `Accomplir tous les objectifs des 15 stages de ${z.name}.`, Math.min(4, t + 1), () => z.stages.every(x => has(S.stages[x.id], 'all')));
});
function relicCanvas(r, size, locked) {
  const g = rng([...r.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)), N = 9, cells = [];
  for (let y = 0; y < N; y++) { const row = []; for (let x = 0; x < 5; x++) { const d = Math.hypot(x - 4, y - 4); row.push(d < 4.4 && (g() < .62 || x >= 3)); } cells.push(row); }
  const c = document.createElement('canvas'), px = 6; c.width = c.height = N * px; c.className = 'spr'; c.style.width = c.style.height = size + 'px';
  const ctx = c.getContext('2d'), T = TIERS[r.tier];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!cells[y][x < 5 ? x : N - 1 - x]) continue;
    ctx.fillStyle = locked ? '#1c2f47' : (x + y) % 3 === 0 ? T.d : T.c; ctx.fillRect(x * px, y * px, px, px);
  }
  return c;
}
function checkRelics(ctx) {
  const got = [];
  for (const r of RELICS) {
    if (S.relics[r.id] || !r.test(ctx)) continue;
    S.relics[r.id] = { at: ctx.id }; S.crystals += TIERS[r.tier].r; got.push(r);
  }
  return got;
}

const spriteCache = {};
function spriteOf(id) {
  if (!spriteCache[id]) { const m = MM(id); spriteCache[id] = buildSprite(m.n, m.seed, m.cx, undefined, m.art, m.type, m.arch); }
  return spriteCache[id];
}
const pal = (id, shiny) => { const m = MM(id), T = TYPES[m.type]; const L = S.levels[id] || 1; return palette((T.hue + m.hue + 360) % 360, T.sat, shiny, m.acc + (L >= 2 ? 70 : 0) + (L >= 3 ? 60 : 0)); };
function monCanvas(id, size, o = {}) {
  const L = o.lv || (S.caught[id] ? lvl(id) : 1), evo = L >= 2 && o.evo !== false && !o.sil;
  const sp = evo ? evolveSprite(spriteOf(id), L) : spriteOf(id), px = Math.max(2, Math.ceil(size / sp.n));
  const c = document.createElement('canvas'); c.width = c.height = sp.n * px; c.className = 'spr';
  c.style.width = c.style.height = size + 'px';
  if (evo) c.classList.add('evo' + L);
  const P0 = pal(id, o.shiny);
  if (o.lv) { const m = MM(id), T = TYPES[m.type]; Object.assign(P0, palette((T.hue + m.hue + 360) % 360, T.sat, o.shiny, m.acc + (L >= 2 ? 70 : 0) + (L >= 3 ? 60 : 0))); }
  drawSprite(c.getContext('2d'), sp, px, P0, o.sil ? { sil: o.sil } : {});
  return c;
}
const SIL = '#07111f';
const unk = size => el('div', 'unk', '?');
const typeChip = t => `<span class="chip" style="--h:${TYPES[t].hue};--s:${TYPES[t].sat}">${TYPES[t].name}</span>`;
const pips = l => `<span class="pips" aria-label="Niveau ${l} sur 3">${[1, 2, 3].map(i => `<i class="${i <= l ? 'on' : ''}"></i>`).join('')}</span>`;
const num = id => String(id + 1).padStart(2, '0');

/* ---------- sons ---------- */
let AC = null;
function tone(f, d = .08, type = 'square', v = .035, f2) {
  if (!S.settings.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + .02);
  } catch (e) { /* ignoré */ }
}
/* musique : petite boucle chiptune générée, un thème par zone */
const music = (() => {
  const SC = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 3, 7, 8], [0, 2, 5, 7, 9], [0, 1, 5, 7, 8], [0, 3, 5, 6, 10], [0, 2, 4, 6, 9], [0, 2, 4, 5, 7], [0, 3, 5, 7, 8], [0, 2, 3, 5, 7], [0, 2, 4, 7, 9]];
  const ROOT = [48, 50, 45, 47, 43, 41, 52, 55, 46, 40, 48], BPM = [96, 104, 84, 78, 90, 112, 72, 120, 82, 100, 70];
  const WAVE = ['triangle', 'square', 'sine', 'triangle', 'sawtooth', 'square', 'sine', 'square', 'triangle', 'sawtooth', 'sine'];
  let th = -1, timer = null, step = 0, next = 0, master = null;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const note = (t, f, d, type, v) => {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .03);
  };
  const prng = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const schedule = () => {
    if (!AC || th < 0 || !S.settings.music) return;
    const spb = 60 / BPM[th] / 2;
    while (next < AC.currentTime + .5) {
      const bar = (step >> 4) % 8, st = step & 15, sc = SC[th], r = prng(th * 977 + bar * 31 + st * 7 + 5)();
      const deg = k => ROOT[th] + sc[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5);
      const bassK = [0, 0, 3, 2, 0, 0, 4, 2][bar];
      if (st % 4 === 0) note(next, hz(deg(bassK) - 12), spb * 3.2, 'triangle', .05);
      if (st % 2 === 0) note(next, hz(deg(bassK + (st % 8 === 0 ? 0 : 2) + 5)), spb * 1.6, WAVE[th], .016);
      if (r < .42 && st % 2 === 1 || (st === 6 && bar % 2 === 0)) note(next, hz(deg(Math.floor(r * 17) % 8 + 5)), spb * 1.4, 'square', .014);
      next += spb; step++;
    }
  };
  const start = () => {
    if (timer || !S.settings.music) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      if (!master) { master = AC.createGain(); master.gain.value = .55; master.connect(AC.destination); }
      next = AC.currentTime + .1; timer = setInterval(schedule, 120);
    } catch (e) { /* ignoré */ }
  };
  return {
    set(t) { if (t === th) { start(); return; } th = t; step = 0; start(); },
    stop() { clearInterval(timer); timer = null; },
    refresh() { if (S.settings.music) { start(); if (AC && AC.state === 'suspended') AC.resume(); } else this.stop(); }
  };
})();
window.addEventListener('pointerdown', () => music.refresh(), { once: true });
const sfx = {
  fill: () => tone(420 + Math.floor(Math.random() * 8) * 45, .06),
  x: () => tone(250, .04, 'triangle'),
  err: () => tone(170, .3, 'sawtooth', .05, 70),
  line: () => { tone(660, .1, 'triangle', .05); setTimeout(() => tone(990, .14, 'triangle', .05), 90); },
  power: () => tone(300, .32, 'sine', .06, 900),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, k) => setTimeout(() => tone(f, .2, 'square', .045), k * 110)),
  pw: p => {
    if (p === 'ray_h' || p === 'ray_v') tone(180, .45, 'sawtooth', .05, 1400);
    else if (p === 'zone') { tone(140, .5, 'square', .07, 35); setTimeout(() => tone(90, .4, 'sawtooth', .06, 30), 90); }
    else if (p === 'cross') { tone(300, .3, 'sawtooth', .05, 1000); setTimeout(() => tone(1000, .3, 'sawtooth', .05, 300), 160); }
    else if (p === 'freeze') { tone(1500, .6, 'sine', .05, 250); setTimeout(() => tone(900, .4, 'triangle', .04, 200), 120); }
    else if (p === 'guide') [660, 880, 1320].forEach((f, k) => setTimeout(() => tone(f, .16, 'triangle', .05), k * 90));
    else tone(500, .25, 'sine', .06, 800);
  },
  ui: () => tone(520, .05, 'triangle', .03),
  buy: () => { tone(740, .08, 'triangle', .05); setTimeout(() => tone(1100, .16, 'triangle', .05), 80); }
};

/* ---------- modales et toasts ---------- */
let modalEl = null, modalClose = null, modalLock = false;
function openModal(html, opts = {}) {
  closeModal(true);
  const o = el('div', 'overlay');
  o.innerHTML = `<div class="modal ${opts.cls || ''}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(o);
  modalEl = o; modalClose = opts.onclose || null; modalLock = !!opts.lock;
  if (!opts.lock) o.addEventListener('pointerdown', e => { if (e.target === o) closeModal(); });
  requestAnimationFrame(() => o.classList.add('in'));
  const f = o.querySelector('[data-autofocus]') || o.querySelector('button');
  if (f) f.focus({ preventScroll: true });
  return o.firstElementChild;
}
function closeModal(silent) {
  if (!modalEl) return;
  modalEl.remove(); modalEl = null; modalLock = false;
  const f = modalClose; modalClose = null;
  if (!silent && f) f();
}
function toast(msg) {
  const t = el('div', 'toast'); t.textContent = msg;
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), 2700);
}
function confirmBox(title, msg, yes, cb) {
  const m = openModal(`<h2>${title}</h2><p class="muted">${msg}</p><div class="row"><button class="btn alt" data-no>Annuler</button><button class="btn" data-yes>${yes}</button></div>`);
  m.querySelector('[data-no]').onclick = () => closeModal();
  m.querySelector('[data-yes]').onclick = () => { closeModal(); cb(); };
}

/* ---------- navigation ---------- */
let view = 'map';
const TABS = [['map', 'Carte', I.map], ['team', 'Équipe', I.team], ['dex', 'Bestiaire', I.book], ['daily', 'Défis', I.sparkle], ['relics', 'Reliques', I.gem]];
function buildTabs() {
  for (const host of [$('#tabs-top'), $('#tabbar')]) {
    host.innerHTML = '';
    for (const [v, label, ic] of TABS) {
      const b = el('button', 'tab', `${ic}<span>${label}</span>`);
      b.dataset.v = v; b.onclick = () => { sfx.ui(); go(v); };
      host.appendChild(b);
    }
  }
}
function go(v) {
  if (view === 'play' && v !== 'play') stopPlay();
  closeModal(true);
  view = v; document.body.dataset.view = v;
  music.set(v === 'play' && P ? Math.min(9, MM(P.id).zone || 0) : 10);
  for (const s of document.querySelectorAll('.view')) s.hidden = s.id !== 'v-' + v;
  for (const b of document.querySelectorAll('.tab')) { if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  ({ map: renderMap, team: renderTeam, dex: renderDex, relics: renderRelics, daily: renderDaily, play: () => {} })[v]();
  updateTop(); window.scrollTo(0, 0);
}
function updateTop() {
  $('#s-gem').innerHTML = `${I.gem}<span>${S.crystals}</span>`;
  $('#s-caught').innerHTML = `${I.book}<span>${caughtCount()}/${MONSTERS.length}</span>`;
}

/* ---------- bannières pixel art ---------- */
function drawBanner(c, kind) {
  const W = 96, H = 24; c.width = W; c.height = H;
  const g = c.getContext('2d'), r = rng(kind.length * 977 + kind.charCodeAt(0));
  const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const sky = { prairie: [200, 70, 74, 205, 65, 90], foret: [165, 30, 22, 150, 28, 40], cristaux: [255, 45, 14, 235, 50, 30], volcan: [6, 65, 14, 24, 80, 36], sommet: [215, 22, 26, 205, 30, 58], nid: [250, 55, 8, 272, 50, 24], marais: [170, 30, 18, 140, 35, 34], dunes: [28, 80, 70, 40, 85, 86], banquise: [200, 40, 70, 195, 50, 92], cite: [205, 70, 14, 190, 60, 40] }[kind];
  for (let y = 0; y < H; y++) { const t = y / H; rect(0, y, W, 1, `hsl(${sky[0] + (sky[3] - sky[0]) * t} ${sky[1] + (sky[4] - sky[1]) * t}% ${sky[2] + (sky[5] - sky[2]) * t}%)`); }
  const tri = (cx, top, h, hw, col) => { for (let k = 0; k < h; k++) { const w = Math.round(hw * (k + 1) / h); rect(cx - w, top + k, w * 2 + 1, 1, col); } };
  if (kind === 'prairie') {
    rect(76, 4, 8, 8, '#ffe27a'); rect(75, 5, 10, 6, '#ffe27a'); rect(77, 3, 6, 10, '#ffe27a');
    for (const [off, col, base] of [[0, '#6cc76a', 14], [3, '#3fa55a', 17]]) for (let x = 0; x < W; x++) { const y = base + Math.round(2 * Math.sin(x / 8 + off) + 1.4 * Math.sin(x / 3.5 + off * 2)); rect(x, y, 1, H - y, col); }
    for (let i = 0; i < 16; i++) rect(r() * W, 17 + r() * 6, 1, 1, r() < .5 ? '#ff8fb1' : '#fff6c9');
  } else if (kind === 'foret') {
    for (let l = 0; l < 3; l++) for (let i = 0; i < 12; i++) { const x = r() * W, h = 8 + l * 3 + r() * 5; tri(Math.round(x), 22 - h - l * 2, Math.round(h), 3 + l, `hsl(${150 - l * 6} ${34 + l * 6}% ${16 + l * 8}%)`); }
    for (let y = 12; y < 19; y++) rect(0, y, W, 1, 'rgba(210,240,230,.07)');
    for (let i = 0; i < 10; i++) rect(r() * W, 6 + r() * 14, 1, 1, '#d7ffa8');
  } else if (kind === 'cristaux') {
    rect(0, 21, W, 3, '#0d0a1e');
    for (let i = 0; i < 14; i++) { const x = 4 + r() * 88, h = 6 + r() * 10, hue = [190, 300, 255][i % 3]; tri(Math.round(x), 22 - Math.round(h), Math.round(h), 2, `hsl(${hue} 70% 55%)`); rect(x - 1, 22 - h + 2, 1, Math.round(h / 2), `hsl(${hue} 80% 80%)`); }
    for (let i = 0; i < 12; i++) rect(r() * W, r() * 14, 1, 1, '#cfe9ff');
  } else if (kind === 'volcan') {
    tri(48, 7, 17, 26, '#2c1d1d'); rect(44, 7, 9, 2, '#ff7a30'); rect(46, 9, 5, 4, '#ff7a30'); rect(47, 13, 2, 6, '#ff9a30');
    tri(14, 15, 9, 12, '#3a2523'); tri(84, 14, 10, 13, '#3a2523');
    for (let i = 0; i < 12; i++) rect(44 + r() * 10 - 3, r() * 6, 2, 1, `rgba(190,170,160,${.2 + r() * .3})`);
    for (let i = 0; i < 14; i++) rect(r() * W, r() * 20, 1, 1, '#ffb347');
  } else if (kind === 'sommet') {
    for (const [col, base, hs] of [['#8fa6bd', 20, 11], ['#5d7791', 22, 9]]) for (let x = 0; x < W; x += 1) { const y = base - Math.round(hs * Math.abs(Math.sin(x / 11 + base))); rect(x, y, 1, H - y, col); }
    for (let i = 0; i < 6; i++) { const x = r() * 88, y = 2 + r() * 8; rect(x, y, 10, 3, 'rgba(235,242,250,.75)'); rect(x + 2, y - 1, 6, 1, 'rgba(235,242,250,.75)'); }
    rect(72, 4, 2, 4, '#ffe14d'); rect(70, 8, 3, 2, '#ffe14d'); rect(72, 10, 2, 5, '#ffe14d'); rect(70, 15, 2, 2, '#ffe14d');
  } else if (kind === 'marais') {
    rect(0, 16, W, 8, '#1e4a3c'); for (let y = 16; y < 24; y += 2) rect(0, y, W, 1, '#2c6a55');
    for (let i = 0; i < 22; i++) { const x = r() * W, h = 4 + r() * 8; rect(x, 16 - h, 1, h, '#3d7a3a'); rect(x - 1, 16 - h - 1, 3, 2, '#7a5230'); }
    for (let i = 0; i < 16; i++) rect(r() * W, 4 + r() * 16, 1, 1, '#caff7a');
  } else if (kind === 'dunes') {
    rect(70, 3, 9, 9, '#fff1b0');
    for (const [col, base, a] of [['#e8a24a', 14, 3], ['#c9782f', 18, 2.4], ['#a85f1d', 21, 1.6]]) for (let x = 0; x < W; x++) { const y = base + Math.round(a * Math.sin(x / 9 + base)); rect(x, y, 1, H - y, col); }
  } else if (kind === 'banquise') {
    for (let x = 0; x < W; x++) { const y = 19 + Math.round(Math.sin(x / 7) * 1.4); rect(x, y, 1, H - y, '#eaf6fb'); }
    for (let i = 0; i < 12; i++) { const x = 4 + r() * 88, h = 4 + r() * 9; tri(Math.round(x), 20 - Math.round(h), Math.round(h), 2, '#9bd8ef'); }
    for (let x = 0; x < W; x++) { const y = 3 + Math.round(2 * Math.sin(x / 10)); rect(x, y, 1, 4, `hsla(${150 + x} 80% 65% / .35)`); }
  } else if (kind === 'cite') {
    for (let i = 0; i < 18; i++) rect(r() * W, r() * 20, 1, 1, 'rgba(200,240,255,.5)');
    for (let i = 0; i < 7; i++) { const x = 6 + i * 13 + r() * 4, h = 6 + r() * 8; rect(x, 22 - h, 3, h, '#6a8a8f'); rect(x - 1, 22 - h, 5, 1, '#8fb0b0'); }
    rect(0, 22, W, 2, '#c9b27a');
  } else {
    for (let i = 0; i < 40; i++) rect(r() * W, r() * 16, 1, 1, i % 5 ? '#c6c8ff' : '#fff');
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if ((x - 5.5) ** 2 + (y - 5.5) ** 2 < 31) rect(66 + x, 2 + y, 1, 1, '#f1eed8');
    for (let x = 0; x < W; x++) { const y = 19 + Math.round(1.5 * Math.sin(x / 5)); rect(x, y, 1, H - y, '#0c0a1c'); }
    for (let x = 36; x < 60; x++) { const y = 17 + Math.round(5 * ((x - 48) / 12) ** 2); rect(x, y, 1, 2, '#2a1f33'); }
  }
}

/* ---------- carte ---------- */
function objective() {
  for (let zi = 0; zi < ZONES.length; zi++) {
    const z = ZONES[zi];
    if (!S.zones[zi]) {
      const need = z.req - caughtCount();
      if (need > 0) return `Capture encore ${need} monstre${need > 1 ? 's' : ''} pour pouvoir débloquer ${z.name}.`;
      if (S.crystals < z.cost) return `Il te manque ${z.cost - S.crystals} cristaux pour débloquer ${z.name}.`;
      return `${z.name} est prête : débloque-la sur la carte.`;
    }
    const next = z.stages.find(s => !((S.stages[s.id] || {}).clears > 0));
    if (next) return `Prochaine capture : stage ${next.label}, grille de ${MM(next.mon).n}×${MM(next.mon).n}.`;
  }
  return 'Tous les monstres sont capturés. Accomplis tous les objectifs d’une grille pour obtenir les chromatiques.';
}
let selZone = null, zoneView = null;
function currentZone() {
  for (let zi = 0; zi < ZONES.length; zi++) {
    if (!S.zones[zi]) return zi;
    if (ZONES[zi].stages.some(x => !((S.stages[x.id] || {}).clears > 0))) return zi;
  }
  return ZONES.length - 1;
}
const MAPPOS = [[180, 700], [500, 700], [820, 700], [820, 500], [500, 500], [180, 500], [180, 300], [500, 300], [820, 300], [500, 100]];
const MAPCOL = { prairie: ['#6cc76a', '#2f8a43', '#7b4f2a'], foret: ['#2f7a55', '#58b36a', '#5a3b22'], cristaux: ['#5a4a9a', '#6fe3ff', '#ff9be8'], marais: ['#4a7a6a', '#b6f06f', '#2d4a3c'], dunes: ['#e0b25a', '#c9812f', '#8a4e16'], volcan: ['#7a3a2c', '#ff8a30', '#2c1d1d'], banquise: ['#d4ebf5', '#8fd3f0', '#ffffff'], sommet: ['#7d94ad', '#f4f8fb', '#ffe14d'], cite: ['#2f6f9a', '#8fd6c9', '#d9c27c'], nid: ['#3a2e66', '#f1eed8', '#ffc83d'] };
const MAPICON = {
  prairie: ['...o...', '..ooo..', '.ooooo.', 'ooooooo', '...#...', '...#...', '...#...'],
  foret: ['...o...', '..ooo..', '...o...', '..ooo..', '.ooooo.', '...#...'],
  cristaux: ['...o...', '..ooo..', '..o#o..', '.ooooo.', '.oo#oo.', '..ooo..'],
  marais: ['.o...o.', '.o.o.o.', '.o.o.o.', '#o.o.o#', '.#ooo#.', '..###..'],
  dunes: ['...o...', '..ooo..', '.ooooo.', 'o#ooo#o', '#######'],
  volcan: ['..#.#..', '.#o#o#.', '..ooo..', '.#####.', '#######'],
  banquise: ['...o...', '..ooo..', '.ooooo.', '...o...', '..ooo..', '.#ooo#.'],
  sommet: ['..ooo...', '.ooooo..', 'ooooooo.', '...#....', '..#.....', '...#....'],
  cite: ['o.o.o.o', 'o.o.o.o', 'o.o.o.o', 'o.o.o.o', '#######'],
  nid: ['..ooo..', '.oo..#.', 'oo.....', 'oo.....', '.oo..#.', '..ooo..']
};
function blobPath(cx, cy, r, seed) {
  const rg = rng(seed), N = 12, pts = [];
  for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, rr = r * (.82 + rg() * .3); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .86]); }
  let d = '';
  for (let k = 0; k < N; k++) {
    const p0 = pts[(k + N - 1) % N], p1 = pts[k], p2 = pts[(k + 1) % N], p3 = pts[(k + 2) % N];
    if (k === 0) d += `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`;
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}
function mapSVG() {
  const cur = currentZone(), rs = rng(77);
  let o = `<svg class="wmap" viewBox="0 0 1000 830" role="group" aria-label="Carte du monde"><defs><pattern id="wv" width="40" height="24" patternUnits="userSpaceOnUse"><path d="M4 12h8M24 4h8" stroke="rgba(255,255,255,.07)" stroke-width="3"/></pattern></defs><rect width="1000" height="830" fill="url(#wv)"/>`;
  for (let i = 0; i < ZONES.length - 1; i++) {
    const [x1, y1] = MAPPOS[i], [x2, y2] = MAPPOS[i + 1], open = S.zones[i + 1];
    o += `<path class="road ${open ? 'open' : ''}" d="M${x1} ${y1}Q${(x1 + x2) / 2 + (i % 2 ? 40 : -40)} ${(y1 + y2) / 2 + (i % 2 ? -30 : 30)} ${x2} ${y2}"/>`;
  }
  ZONES.forEach((z, zi) => {
    const [cx, cy] = MAPPOS[zi], open = S.zones[zi], col = MAPCOL[z.kind], cleared = z.stages.filter(x => (S.stages[x.id] || {}).clears > 0).length;
    o += `<g class="zg ${open ? '' : 'locked'} ${zi === selZone ? 'sel' : ''} ${zi === cur ? 'cur' : ''}" data-z="${zi}" tabindex="0" role="button" aria-label="${z.name}, ${cleared} sur ${z.stages.length}${open ? '' : ', verrouillée'}">`;
    if (zi === cur) o += `<circle class="pulse" cx="${cx}" cy="${cy}" r="92"/>`;
    o += `<path class="blob" d="${blobPath(cx, cy, 74, 900 + zi * 31)}" fill="${col[0]}"/>`;
    for (let k = 0; k < 16; k++) { const a = rs() * 6.28, d = rs() * 54; o += `<rect x="${(cx + Math.cos(a) * d - 3).toFixed(0)}" y="${(cy + Math.sin(a) * d * .8 - 3).toFixed(0)}" width="6" height="6" fill="${col[1]}" opacity=".35"/>`; }
    const ic = MAPICON[z.kind], px = 8, w = ic[0].length * px, h = ic.length * px;
    ic.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') o += `<rect x="${cx - w / 2 + x * px}" y="${cy - h / 2 + y * px - 4}" width="${px}" height="${px}" fill="${c === 'o' ? col[1] : col[2]}"/>`; }));
    o += `<circle class="num" cx="${cx - 58}" cy="${cy - 48}" r="17"/><text class="numt" x="${cx - 58}" y="${cy - 41}">${zi + 1}</text>`;
    o += `<text class="zname" x="${cx}" y="${cy + 100}">${z.name}</text>`;
    o += `<text class="zprog" x="${cx}" y="${cy + 126}">${open ? cleared + ' / ' + z.stages.length : z.cost + ' ◆'}</text>`;
    if (!open) o += `<g transform="translate(${cx - 14} ${cy - 20}) scale(1.2)" class="lk"><path d="M7 10V7a5 5 0 0110 0v3h1a1 1 0 011 1v9a1 1 0 01-1 1H6a1 1 0 01-1-1v-9a1 1 0 011-1zm2 0h6V7a3 3 0 00-6 0z" /></g>`;
    else if (cleared === z.stages.length) o += `<circle class="done" cx="${cx + 58}" cy="${cy - 48}" r="16"/><path d="M${cx + 50} ${cy - 48}l5 6 10-12" class="donep"/>`;
    o += `</g>`;
  });
  return o + '</svg>';
}
function renderMap() {
  const root = $('#v-map'); root.innerHTML = '';
  if (selZone === null) selZone = currentZone();
  if (zoneView !== null && !S.zones[zoneView]) zoneView = null;
  if (zoneView !== null) {
    const hd = el('div', 'view-head', `<button class="btn alt back" data-back>‹ Carte du monde</button><span class="muted">${caughtCount()} / ${MONSTERS.length} monstres</span>`);
    hd.querySelector('[data-back]').onclick = () => { sfx.ui(); selZone = zoneView; zoneView = null; renderMap(); window.scrollTo(0, 0); };
    root.append(hd, zoneCard(ZONES[zoneView], zoneView));
    return;
  }
  root.append(el('div', 'view-head', `<h1>Carte des glyphes</h1><span class="goalline">${I.sparkle} ${objective()}</span>`));
  const mapBox = el('div', 'mapbox', mapSVG());
  mapBox.addEventListener('click', e => { const g = e.target.closest('[data-z]'); if (g) { selZone = +g.dataset.z; sfx.ui(); if (S.zones[selZone]) { zoneView = selZone; renderMap(); window.scrollTo(0, 0); return; } lockedModal(selZone); } });
  mapBox.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const g = e.target.closest('[data-z]'); if (g) { e.preventDefault(); selZone = +g.dataset.z; if (S.zones[selZone]) { zoneView = selZone; renderMap(); } else lockedModal(selZone); } } });
  root.append(mapBox);
}
function lockedModal(zi) {
  const z = ZONES[zi], okReq = caughtCount() >= z.req, okGem = S.crystals >= z.cost;
  const o = openModal(`<h2>${z.name}</h2><p class="muted">${z.sub}</p><div class="reqs" style="margin:12px 0">
    <div class="req ${okReq ? 'ok' : ''}"><span class="dot">${okReq ? I.check : ''}</span>${z.req} monstres capturés (${Math.min(caughtCount(), z.req)}/${z.req})</div>
    <div class="req ${okGem ? 'ok' : ''}"><span class="dot">${okGem ? I.check : ''}</span>${z.cost} cristaux (${Math.min(S.crystals, z.cost)}/${z.cost})</div></div>
    <div class="row"><button class="btn alt" data-no>Fermer</button><button class="btn gold" data-buy ${okReq && okGem ? '' : 'disabled'}>${I.gem} Débloquer · ${z.cost}</button></div>`);
  o.querySelector('[data-no]').onclick = () => closeModal();
  o.querySelector('[data-buy]').onclick = () => { S.crystals -= z.cost; S.zones[zi] = true; selZone = zi; save(); sfx.buy(); closeModal(); toast(`${z.name} est ouverte.`); renderMap(); updateTop(); };
}
function zoneCard(z, zi) {
  const open = S.zones[zi];
  const card = el('article', 'zone' + (open ? '' : ' locked'));
  const cleared = z.stages.filter(s => (S.stages[s.id] || {}).clears > 0).length;
  const top = el('div', 'zone-top');
  const cv = el('canvas'); drawBanner(cv, z.kind); top.append(cv);
  top.append(el('h2', '', z.name));
  top.append(el('div', 'prog', open ? `<span>${cleared}/${z.stages.length}</span><span>${I.sparkle} ${zoneObj(z)}/${z.stages.length * 4}</span>` : `<span>${I.lock} Verrouillée</span>`));
  card.append(top, el('p', 'zone-sub', z.sub));
  if (open) {
    card.append(zoneMap(z));
  } else {
    const okReq = caughtCount() >= z.req, okGem = S.crystals >= z.cost;
    const box = el('div', 'lockbox');
    box.innerHTML = `<div class="reqs">
      <div class="req ${okReq ? 'ok' : ''}"><span class="dot">${okReq ? I.check : ''}</span>${z.req} monstres capturés (${Math.min(caughtCount(), z.req)}/${z.req})</div>
      <div class="req ${okGem ? 'ok' : ''}"><span class="dot">${okGem ? I.check : ''}</span>${z.cost} cristaux (${Math.min(S.crystals, z.cost)}/${z.cost})</div></div>`;
    const b = el('button', 'btn gold', `${I.gem} Débloquer · ${z.cost}`);
    b.disabled = !(okReq && okGem);
    b.onclick = () => { S.crystals -= z.cost; S.zones[zi] = true; selZone = zi; save(); sfx.buy(); toast(`${z.name} est ouverte.`); renderMap(); updateTop(); };
    box.append(b); card.append(box);
  }
  return card;
}
function zoneMap(z) {
  const col = MAPCOL[z.kind], cols = innerWidth >= 900 ? 8 : innerWidth >= 600 ? 5 : 4, N = z.stages.length, rows = Math.ceil(N / cols);
  const pts = z.stages.map((s, i) => {
    const r = Math.floor(i / cols); let c = i % cols; if (r % 2) c = cols - 1 - c;
    return [(c + .5) / cols * 100, (r + .5) / rows * 100 + (i % 2 ? 3 : -3) * (rows > 3 ? .6 : 1)];
  });
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < N; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; d += `Q${(x0 + x1) / 2 + (y1 === y0 ? 0 : (x1 > 50 ? 12 : -12))} ${(y0 + y1) / 2} ${x1} ${y1}`; }
  const box = el('div', 'zmap');
  box.style.cssText = `--cols:${cols};--rows:${rows};background-color:${col[0]}`;
  box.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="zroad" d="${d}"/></svg>`;
  const nextId = (z.stages.find(s => !((S.stages[s.id] || {}).clears > 0)) || {}).id;
  z.stages.forEach((s, i) => {
    const t = stageTile(s, s.id === nextId); t.classList.add('snode'); if (i === N - 1) t.classList.add('boss');
    t.style.left = pts[i][0] + '%'; t.style.top = pts[i][1] + '%';
    box.append(t);
  });
  return box;
}
function stageTile(s, current) {
  const m = MM(s.mon), rec = S.stages[s.id], got = S.caught[s.mon], open = isOpen(s);
  const b = el('button', 'stage' + (open ? '' : ' off') + (current && open ? ' cur' : ''));
  const art = el('div', 'art' + (got ? '' : ' sil'));
  art.append(got ? monCanvas(s.mon, 60, { shiny: got.shiny }) : unk());
  b.append(art);
  b.append(el('div', 'lbl', `${s.label} · ${m.n}×${m.n}`));
  b.append(el('div', 'cd', objList(s.id).map(o => `<i class="${has(rec, o.key) ? 'on' : ''} ${o.key === 'all' ? 'gold' : ''}"></i>`).join('')));
  if (!open) b.append(el('span', 'lock', I.lock));
  if (S.wild && S.wild.stage === s.id) { b.classList.add('wild'); b.append(el('span', 'wildtag', I.sparkle)); }
  b.setAttribute('aria-label', `Stage ${s.label}, grille ${m.n} sur ${m.n}${open ? '' : ', verrouillé'}`);
  b.onclick = () => { if (!open) { toast('Capture le monstre du stage précédent d’abord.'); return; } sfx.ui(); stageModal(s); };
  return b;
}
function stageModal(s) {
  const m = MM(s.mon), rec = S.stages[s.id], got = S.caught[s.mon];
  const wild = S.wild && S.wild.stage === s.id ? S.wild : null, wz = wild ? wild.leg : 0;
  const resumeLeg = wild && S.session && S.session.stage === s.id && S.session.leg;
  const resume = S.session && S.session.stage === s.id && !S.session.leg;
  const team = S.team.map(id => `${MM(id).name} (${POWERS[MM(id).power].name} ${lvl(id)})${resting(id) ? ' – repos' : ''}`).join(', ') || 'aucun monstre';
  const o = openModal(`<div class="stage-pre"><div class="art" id="sp-art"></div>
    <h2>${got ? m.name : 'Monstre inconnu'}</h2>
    <span class="muted">${got ? typeChip(m.type) : 'Résous la grille pour le capturer'}</span>${m.boss ? '<span class="tag gold" style="margin-top:4px">BOSS DE ZONE · récompense ×2</span>' : ''}</div>
    <div class="stage-meta"><span>${s.label} · ${ZONES[s.zone].name}</span><span>${m.n}×${m.n}</span><span>${rec ? `<span class="pix">${fmt(rec.best)} · ${rec.score || 0} pts</span>` : 'Aucun record'}</span></div>
    ${S.team.some(resting) ? `<div class="muted" style="font-size:12px;text-align:center">Au repos : ${S.team.filter(resting).map(id => MM(id).name).join(', ')}</div>` : ''}
    <div class="muted" style="margin:4px 0;font-size:12px">Objectifs facultatifs : chacun rapporte des cristaux la première fois.</div><div class="rewards" style="margin:0 0 6px">${objList(s.id).map(o => `<div class="rw"><span>${has(rec, o.key) ? I.check : I.sparkle} <b style="color:var(--text)">${o.label}</b> <span class="muted">${o.desc}</span></span><b>+${o.bonus}</b></div>`).join('')}</div>
    ${wild ? `<div class="wildbox"><b>${I.sparkle} ${LEG_NAMES[wz]}, un monstre légendaire, rôde ici</b><div class="muted">Un seul essai sur cette grille, avec des conditions bien plus dures. Au moindre écart, il s’enfuit et réapparaîtra ailleurs plus tard.</div>${legRows(wz, m.n).map(r => `<div class="rw"><span>${I.lock} ${r[0]}</span></div>`).join('')}<button class="btn gold" data-leg>${resumeLeg ? 'Reprendre le légendaire' : 'Affronter ' + LEG_NAMES[wz]}</button></div>` : ''}
    <div class="row"><button class="btn alt" data-team>Équipe</button><button class="btn" data-play data-autofocus>${resume ? 'Reprendre' : 'Jouer'}</button></div>`);
  const lb = o.querySelector('[data-leg]'); if (lb) lb.onclick = () => startStage(s.id, { leg: LEG_ID + wz });
  $('#sp-art', o).append(got ? monCanvas(s.mon, innerWidth < 760 ? 72 : 96, { shiny: got.shiny }) : unk());
  o.querySelector('[data-team]').onclick = () => go('team');
  o.querySelector('[data-play]').onclick = () => startStage(s.id);
}

/* ---------- défis quotidiens et rencontres rares ---------- */
const stageById = id => ZONES[MM(id).zone].stages[MM(id).idx];
const dayKey = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const DAILY_CD = 6 * 3600e3;
const cdLeft = i => Math.max(0, ((dailyInfo().cd || {})[i] || 0) - Date.now());
const fmtCd = ms => { const m = Math.ceil(ms / 60000); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
const TIERN = ['Facile', 'Moyen', 'Difficile'];
const hasPow = ps => Object.keys(S.caught).some(x => ps.includes(MM(x).power));
function canKey(k) {
  if (k === 'usereveal') return hasPow(['ray_h', 'ray_v', 'zone', 'cross']);
  if (k === 'usefreeze') return hasPow(['freeze']);
  if (k === 'useguide') return hasPow(['guide', 'shield']);
  if (k === 'threepowers') return hasPow(['ray_h', 'ray_v', 'zone', 'cross', 'freeze', 'shield', 'guide']);
  return true;
}
const DNAMES = ['Zorbi', 'Glimpa', 'Tobik', 'Mirel', 'Quasso', 'Nubli', 'Fronk', 'Piluk', 'Vexa', 'Doru', 'Lumo', 'Skarn'];
function dailyMon(t) {
  const c = dailyInfo().list[t];
  return { id: DAILY_ID + t, zone: 0, idx: 0, name: c.name, type: c.type, power: 'aura', n: c.n, cx: c.cx, seed: c.seed, art: null, arch: undefined, hue: c.hue, acc: c.acc, daily: true };
}
function dailyInfo() {
  const k = dayKey();
  if (S.daily && S.daily.day === k && S.daily.list) return S.daily;
  const prev = S.daily || {};
  let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = rng(h), types = Object.keys(TYPES);
  const base = Math.min(10, 5 + Math.floor(caughtCount() / 15)), ns = [base, Math.min(15, base + 2), Math.min(15, base + 4)];
  const NEGP = ['nopower', 'onepower', 'nocross', 'noerase', 'nomonster'], ALLP = NEGP.concat(['threepowers', 'usereveal', 'usefreeze', 'useguide', 'solo', 'monotype', 'useall', 'veteran']);
  const list = [0, 1, 2].map(tier => {
    const pool = ALLP.filter(canKey), key = pool[Math.floor(r() * pool.length)];
    const k2 = ['nocross', 'noerase'].filter(x => x !== key), key2 = tier === 2 ? k2[Math.floor(r() * k2.length)] : null;
    const n = ns[tier];
    delete spriteCache[DAILY_ID + tier];
    return { tier, n, key, key2, time: tier >= 1, reward: Math.round(baseReward(n) * [1.2, 2, 3.2][tier] / 5) * 5,
      type: types[Math.floor(r() * types.length)], seed: 100000 + Math.floor(r() * 90000), cx: [.15, .35, .6][tier], hue: Math.floor(r() * 60) - 30, acc: 30 + Math.floor(r() * 200),
      name: DNAMES[Math.floor(r() * DNAMES.length)] + ' ' + ['mini', 'plus', 'géant'][tier] };
  });
  S.daily = { day: k, list, done: [], bonus: false, streak: prev.streak || 0, lastWin: prev.lastWin || null };
  save();
  return S.daily;
}
function challengeText(c) {
  const parts = [CONS[c.key].desc(0)];
  if (c.key2) parts.push(CONS[c.key2].desc(0));
  if (c.time) parts.push(`finir en moins de ${fmt(objTime(c.n))}`);
  return parts.join(' · ');
}
function challengeOk(c, p) {
  return CONS[c.key].ok(p, c.n, 0) && (!c.key2 || CONS[c.key2].ok(p, c.n, 0)) && (!c.time || p.t <= objTime(c.n));
}
function winDaily() {
  P.over = true; clearInterval(P.timer); cancelTarget(); hideHover();
  const t = P.id - DAILY_ID, d = dailyInfo(), c = d.list[t], ok = challengeOk(c, P), fresh = ok && !d.done.includes(t), extra = [];
  if (fresh) {
    d.done.push(t); S.crystals += c.reward;
    if (d.lastWin !== d.day) { d.streak = d.lastWin === dayKey(-1) ? d.streak + 1 : 1; d.lastWin = d.day; }
    if (d.done.length === d.list.length && !d.bonus) { d.bonus = true; const b = 100 + Math.min(d.streak, 7) * 20; S.crystals += b; extra.push({ label: 'Les trois défis réussis', reward: b }); }
  }
  const total = P.t; applyRest(); S.session = null; save(); updateTop(); sfx.win();
  try { navigator.vibrate && navigator.vibrate([30, 40, 80]); } catch (e) { /* ignoré */ }
  const cs = P.cs, n = P.n, ov = el('canvas', 'reveal'); ov.width = ov.height = n * cs;
  drawSprite(ov.getContext('2d'), P.sp, cs, pal(P.id, false));
  P.grid.append(ov); P.board.classList.add('won'); P.grid.classList.add('flash');
  setTimeout(() => {
    if (view !== 'play') return;
    const o = openModal(`<div class="cap"><div class="stagefx" id="dw-art"></div><h2>${ok ? 'Défi réussi' : 'Grille terminée'}</h2>
      <div class="muted pix" style="margin-top:8px">${fmt(total)} · ${c.name}</div>
      <div class="rewards" style="margin:10px 0">
        <div class="rw" style="${ok ? '' : 'opacity:.6'}"><span>${ok ? I.check : I.x} ${challengeText(c)}</span><b>${fresh ? '+' + c.reward : ok ? 'déjà fait' : '—'}</b></div>
        ${extra.map(e => `<div class="rw"><span>${e.label}</span><b>+${e.reward}</b></div>`).join('')}</div>
      ${ok ? '' : '<p class="muted">Une condition n’est pas remplie : tu pourras retenter ce défi dans 6 h.</p>'}
      <div class="row"><button class="btn" data-ok data-autofocus>Retour aux défis</button></div></div>`, { lock: true });
    $('#dw-art', o).append(monCanvas(P.id, 140));
    o.querySelector('[data-ok]').onclick = () => go('daily');
  }, 1600);
}
function renderDaily() {
  const root = $('#v-daily'); root.innerHTML = '';
  const d = dailyInfo(), streak = d.lastWin === d.day || d.lastWin === dayKey(-1) ? d.streak : 0;
  root.append(el('div', 'view-head', `<h1>Défis du jour</h1><span class="muted">Grilles à part, nouvelles chaque jour à minuit</span>`));
  root.append(el('div', 'card goal', `<div class="badge">${I.sparkle}</div><div><small>Série</small>${streak ? `${streak} jour${streak > 1 ? 's' : ''} de suite. ` : 'Réussis un défi pour lancer ta série. '}Ces grilles sont indépendantes de la carte. Réussir les trois rapporte en plus ${100 + Math.min(streak, 7) * 20} cristaux.</div>`));
  const grid = el('div', 'dgrid');
  d.list.forEach((c, i) => {
    const done = d.done.includes(i);
    const card = el('button', 'dycard' + (done ? ' done' : '')); card.type = 'button';
    const art = el('div', 'art'); art.append(monCanvas(DAILY_ID + i, 64)); card.append(art);
    card.append(el('div', 'dbody', `<div class="dtier t${c.tier}">${TIERN[c.tier]}</div><b>${c.name}</b><small class="muted" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px"><span>Grille ${c.n}×${c.n}</span>${typeChip(c.type)}</small><p>${challengeText(c)}</p>`));
    const wait = cdLeft(i), resume = S.session && S.session.stage === DAILY_ID + i, locked = !done && wait > 0 && !resume;
    if (locked) card.classList.add('wait');
    card.append(el('div', 'drw', done ? `${I.check} Réussi` : locked ? `${I.lock} ${fmtCd(wait)}` : resume ? 'Reprendre' : `${I.gem} +${c.reward}`));
    card.onclick = () => {
      sfx.ui();
      if (done) { toast('Défi déjà réussi aujourd’hui.'); return; }
      if (locked) { toast(`Tu pourras retenter ce défi dans ${fmtCd(wait)}.`); return; }
      startStage(DAILY_ID + i, { brief: true });
    };
    grid.append(card);
  });
  root.append(grid);
  if (S.rare) {
    const id = S.rare.mon, m = MM(id), got = S.caught[id];
    const card = el('button', 'dycard rare'); card.type = 'button';
    const art = el('div', 'art'); art.append(monCanvas(id, 64, { shiny: true })); card.append(art);
    card.append(el('div', 'dbody', `<div class="dtier t3">Rencontre rare</div><b>${m.name} chromatique</b><small class="muted">Grille ${m.n}×${m.n} · ${ZONES[m.zone].name}</small><p>Résous sa grille : il devient chromatique et la récompense est triplée.</p>`));
    card.append(el('div', 'drw', `${I.gem} ×3`));
    card.onclick = () => { sfx.ui(); startStage(id, { rare: true, brief: true }); };
    root.append(el('h2', 'dh', 'Visiteur du jour'), card);
  } else root.append(el('p', 'muted dh2', 'Un monstre rare peut apparaître après une capture. Reviens après tes prochaines grilles.'));
}

/* ---------- légendaires : un seul essai ---------- */
const LEG_NAMES = ['Aurorak', 'Sylvandor', 'Cristallion', 'Marécagor', 'Solarion', 'Pyrodrax', 'Glacyr', 'Zéphyrion', 'Mécanox', 'Omégon'];
const LEG_POW = ['zone', 'cross', 'guide', 'freeze', 'ray_h', 'ray_v', 'shield', 'aura', 'armor', 'reserve'];
const LEG_N = [10, 11, 12, 12, 13, 13, 14, 14, 15, 15];
const legLimit = n => Math.max(20, Math.round(par(n) * .32 / 5) * 5);
const LEG_KEYS = [['nopower', 'noerase'], ['noerase', 'nocross'], ['nopower', 'nocross'], ['nopower', 'noerase', 'nocross']];
const legKeys = z => LEG_KEYS[z < 6 ? z % 3 : 3];
function legendMon(z) {
  const types = Object.keys(TYPES);
  return { id: LEG_ID + z, zone: z, idx: 14, name: LEG_NAMES[z], type: types[(z * 3 + 1) % types.length], power: LEG_POW[z], n: LEG_N[z], cx: .85, seed: 777000 + z * 313, art: null, arch: undefined, hue: (z * 29) % 50 - 20, acc: 60 + z * 37, legendary: true };
}
const zoneCleared = z => ZONES[z].stages.every(s => (S.stages[s.id] || {}).clears > 0);
/* légendaire errant : il apparaît sur un stage déjà terminé, un seul essai, puis disparaît et réapparaît ailleurs plus tard */
const rnd = n => Math.floor(Math.random() * n);
function legOk(z, p) { return legKeys(z).every(k => CONS[k].ok(p, p.n, 0)); }
function legRows(z, n, p) { return [['Chrono ≤ ' + fmt(legLimit(n)), p ? p.t <= legLimit(n) : true], ...legKeys(z).map(k => [CONS[k].label(0) + ' : ' + CONS[k].desc(0).toLowerCase(), p ? CONS[k].ok(p, n, 0) : true])]; }
function spawnWild() {
  if (S.wild) return;
  const cleared = Object.keys(S.stages).map(Number).filter(i => i < DAILY_ID && (S.stages[i] || {}).clears > 0);
  if (cleared.length < 12) return;
  const maxZ = Math.max(...S.zones.map((o, i) => o ? i : 0));
  const left = LEG_NAMES.map((_, z) => z).filter(z => !S.caught[LEG_ID + z] && z <= maxZ);
  if (!left.length) return;
  const z = left[rnd(left.length)];
  const pool = cleared.filter(i => MONSTERS[i].zone >= Math.max(0, z - 2));
  const list = (pool.length ? pool : cleared).filter(i => !S.lastWild || i !== S.lastWild);
  const stage = (list.length ? list : cleared)[rnd((list.length ? list : cleared).length)];
  S.wild = { leg: z, stage }; S.lastWild = stage;
  const m = MONSTERS[stage];
  setTimeout(() => toast(`Un monstre légendaire rôde sur le stage ${m.zone + 1}-${m.idx + 1} !`), 1200);
}
function wildGone(caught) { S.wild = null; S.wildCd = (caught ? 5 : 6) + rnd(5); S.session = null; save(); }
function tickWild() { if (S.wild) return; S.wildCd = (S.wildCd == null ? 4 : S.wildCd) - 1; if (S.wildCd <= 0) spawnWild(); }
function loseLegend(why) {
  if (!P || P.over) return;
  const z = P.legId - LEG_ID, m = legendMon(z);
  P.over = true; clearInterval(P.timer); cancelTarget(); wildGone(false); sfx.err();
  const o = openModal(`<h2>${m.name} s’est enfui</h2><p class="muted">${why || 'Une condition n’a pas été respectée.'} Il disparaît, mais il réapparaîtra plus tard sur un autre stage.</p><div class="row"><button class="btn" data-ok data-autofocus>Retour à la carte</button></div>`, { lock: true });
  o.querySelector('[data-ok]').onclick = () => go('map');
}
function winLegend() {
  const z = P.legId - LEG_ID, id = P.legId, m = legendMon(z), reward = 150 * (z + 1);
  P.over = true; clearInterval(P.timer); cancelTarget(); hideHover();
  S.caught[id] = { shiny: false }; S.levels[id] = 3; S.crystals += reward;
  if (S.team.length < slotCount()) S.team.push(id);
  wildGone(true); updateTop(); sfx.win();
  try { navigator.vibrate && navigator.vibrate([60, 40, 60, 40, 140]); } catch (e) { /* ignoré */ }
  const cs = P.cs, n = P.n, ov = el('canvas', 'reveal'); ov.width = ov.height = n * cs;
  drawSprite(ov.getContext('2d'), P.sp, cs, pal(P.id, false));
  P.grid.append(ov); P.board.classList.add('won'); P.grid.classList.add('flash');
  setTimeout(() => {
    if (view !== 'play') return;
    const o = openModal(`<div class="cap"><div class="stagefx" id="lw-art"></div><h2>${m.name} capturé !</h2><div class="muted pix" style="margin-top:8px">LÉGENDAIRE · ${fmt(P.t)}</div>
      <div class="rewards" style="margin:10px 0"><div class="rw"><span>Pouvoir : ${POWERS[m.power].name} niveau 3</span><b></b></div><div class="rw"><span>Cristaux</span><b>+${reward}</b></div></div>
      <div class="row"><button class="btn" data-ok data-autofocus>Continuer</button></div></div>`, { lock: true });
    $('#lw-art', o).append(monCanvas(id, 140));
    o.querySelector('[data-ok]').onclick = () => go('map');
  }, 1600);
}
function leaveLegend() {
  const o = openModal(`<h2>Quitter la grille ?</h2><p class="muted">Le légendaire s’enfuira : tu n’as qu’un seul essai.</p><div class="row"><button class="btn alt" data-no>Continuer</button><button class="btn" data-yes>Abandonner</button></div>`);
  o.querySelector('[data-no]').onclick = () => closeModal();
  o.querySelector('[data-yes]').onclick = () => { const z = P.legId - LEG_ID; P.over = true; wildGone(false); go('map'); };
}

/* ---------- filtres (bestiaire et équipe) ---------- */
const makeFilter = () => ({ q: '', types: new Set(), status: 'all', power: 'all', zone: 'all' });
const FD = makeFilter(), FT = makeFilter();
const norm1 = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const filterActive = F => !!(F.q || F.types.size || F.status !== 'all' || F.power !== 'all' || F.zone !== 'all');
/* Les infos d'un monstre non capturé (nom, type, pouvoir) restent cachées : seuls le statut et la zone s'appliquent à lui. */
function matchMon(F, id) {
  const got = S.caught[id], m = MM(id);
  if (F.status === 'got' && !got) return false;
  if (F.status === 'new' && got) return false;
  if (F.status === 'shiny' && !(got && got.shiny)) return false;
  if (F.zone !== 'all' && m.zone !== +F.zone) return false;
  if (F.q || F.types.size || F.power !== 'all') {
    if (!got) return false;
    if (F.q && !norm1(m.name).includes(norm1(F.q))) return false;
    if (F.types.size && !F.types.has(m.type)) return false;
    if (F.power !== 'all' && m.power !== F.power) return false;
  }
  return true;
}
function filterBar(F, onChange, simple) {
  const bar = el('div', 'filters');
  const opt = (v, t, cur) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${t}</option>`;
  bar.innerHTML = `<input type="search" class="fq" placeholder="Rechercher un nom" aria-label="Rechercher un monstre par nom" value="${F.q.replace(/"/g, '&quot;')}">
    ${simple ? '' : `<select class="fs" aria-label="Statut">${opt('all', 'Tous', F.status)}${opt('got', 'Capturés', F.status)}${opt('new', 'Non capturés', F.status)}${opt('shiny', 'Chromatiques', F.status)}</select>
    <select class="fz" aria-label="Zone">${opt('all', 'Toutes les zones', F.zone)}${ZONES.map((z, i) => opt(i, z.name, F.zone)).join('')}</select>`}
    <select class="fp" aria-label="Pouvoir">${opt('all', 'Tous les pouvoirs', F.power)}${Object.keys(POWERS).map(k => opt(k, POWERS[k].name, F.power)).join('')}</select>
    <button class="btn ghost small fr" type="button">Réinitialiser</button><span class="fcount muted"></span>
    <div class="fchips">${Object.keys(TYPES).map(t => `<button type="button" class="chip fchip" data-t="${t}" style="--h:${TYPES[t].hue};--s:${TYPES[t].sat}" aria-pressed="${F.types.has(t)}">${TYPES[t].name}</button>`).join('')}</div>`;
  const upd = () => { bar.querySelector('.fr').hidden = !filterActive(F); onChange(); };
  bar.querySelector('.fq').oninput = e => { F.q = e.target.value; upd(); };
  const bind = (sel, key) => { const n = bar.querySelector(sel); if (n) n.onchange = e => { F[key] = e.target.value; upd(); }; };
  bind('.fs', 'status'); bind('.fz', 'zone'); bind('.fp', 'power');
  bar.querySelectorAll('.fchip').forEach(b => b.onclick = () => { const t = b.dataset.t; if (F.types.has(t)) F.types.delete(t); else F.types.add(t); b.setAttribute('aria-pressed', F.types.has(t)); sfx.ui(); upd(); });
  bar.querySelector('.fr').onclick = () => { Object.assign(F, makeFilter()); bar.replaceWith(filterBar(F, onChange, simple)); onChange(); };
  bar.querySelector('.fr').hidden = !filterActive(F);
  return bar;
}

/* ---------- équipe ---------- */
function evoModal(id, from, to) {
  const m = MM(id), sh = S.caught[id] && S.caught[id].shiny;
  const o = openModal(`<div class="cap"><span class="tag gold">${to >= 3 ? 'Forme finale' : 'Évolution'}</span><h2>${m.name} évolue !</h2>
    <div class="evo-row"><div id="ev-a"></div><span class="evo-arrow">➜</span><div id="ev-b" class="evo-new"></div></div>
    <p class="muted">${powerLine(id, to)}</p>
    <div class="row"><button class="btn" data-ok data-autofocus>Super !</button></div></div>`);
  const sz = innerWidth < 760 ? 92 : 120;
  $('#ev-a', o).append(monCanvas(id, sz, { lv: from, shiny: sh })); $('#ev-b', o).append(monCanvas(id, sz, { lv: to, shiny: sh }));
  o.querySelector('[data-ok]').onclick = () => closeModal();
  sfx.win();
}
function powerLine(id, l) { const p = POWERS[MM(id).power]; return `<b>${p.name}</b> · ${p.desc(l)}${p.cost ? ` <span class="pix">${powerCost(MM(id).power, l)}</span>` : ''}`; }
function placeAt(id, i) {
  const j = S.team.indexOf(id);
  if (i >= S.team.length) { if (j >= 0) S.team.splice(j, 1); if (S.team.length < slotCount()) S.team.push(id); }
  else if (j >= 0) { [S.team[i], S.team[j]] = [S.team[j], S.team[i]]; }
  else S.team[i] = id;
  save();
}
function dragStart(node, id) {
  node.classList.add('dragsrc');
  node.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target.closest('button')) return;
    const sx = e.clientX, sy = e.clientY; let ghost = null, last = [sx, sy], timer = null;
    const target = ev => { const t = document.elementFromPoint(ev.clientX, ev.clientY); return t ? t.closest('.slot[data-i], .roster, .team-zone') : null; };
    const mark = ev => { document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); const t = target(ev); if (t && t.dataset.i !== undefined && +t.dataset.i < slotCount()) t.classList.add('over'); };
    const move = ev => {
      last = [ev.clientX, ev.clientY];
      if (!ghost) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
        ghost = el('div', 'dragghost'); ghost.append(monCanvas(id, 64, { shiny: S.caught[id].shiny })); document.body.append(ghost); document.body.classList.add('dragging');
        timer = setInterval(() => { if (last[1] < 90) window.scrollBy(0, -14); else if (last[1] > window.innerHeight - 90) window.scrollBy(0, 14); }, 30);
      }
      ghost.style.transform = `translate(${ev.clientX - 32}px,${ev.clientY - 40}px)`; mark(ev);
    };
    const end = ev => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
      if (!ghost) return;
      clearInterval(timer); const t = ev.type === 'pointerup' ? target(ev) : null;
      ghost.remove(); document.body.classList.remove('dragging'); document.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
      if (t && t.dataset.i !== undefined) { if (+t.dataset.i < slotCount()) { placeAt(id, +t.dataset.i); sfx.ui(); } else toast('Cet emplacement n’est pas encore débloqué.'); }
      else if (t && S.team.includes(id)) { S.team = S.team.filter(x => x !== id); save(); sfx.ui(); }
      renderTeam();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  });
}
function renderTeam() {
  const root = $('#v-team'); root.style.minHeight = root.offsetHeight + 'px'; root.innerHTML = '';
  requestAnimationFrame(() => { root.style.minHeight = ''; });
  S.team = S.team.filter(id => S.caught[id]).slice(0, slotCount());
  root.append(el('div', 'view-head', `<h1>Équipe</h1><span class="muted">Glisse un monstre sur un emplacement. Un monstre qui a servi se repose pendant la grille suivante.</span>`));
  const slots = el('div', 'slots team-zone'); const n = slotCount();
  for (let i = 0; i < 5; i++) {
    const id = S.team[i];
    if (i >= n) { const d = el('div', 'slot lockd', `${I.lock}<span>Emplacement ${i + 1}</span><small class="muted">À ${SLOT_REQ[i]} captures</small>`); d.dataset.i = i; slots.append(d); continue; }
    if (id === undefined) { const d = el('div', 'slot', `<span class="muted">Emplacement ${i + 1}</span><small class="muted">Dépose un monstre ici</small>`); d.dataset.i = i; slots.append(d); continue; }
    const d = el('div', 'slot full' + (resting(id) ? ' rest' : '')); d.dataset.i = i;
    d.append(monCanvas(id, 56, { shiny: S.caught[id].shiny }));
    d.append(el('b', '', MM(id).name), el('small', 'muted', `${POWERS[MM(id).power].name} ${pips(lvl(id))}`));
    if (resting(id)) d.append(el('span', 'restbadge', `Repos · ${S.rest[id]} grille`));
    const rm = el('button', 'x-btn', I.x); rm.setAttribute('aria-label', 'Retirer ' + MM(id).name);
    rm.onclick = () => { S.team = S.team.filter(x => x !== id); save(); renderTeam(); };
    d.append(rm); dragStart(d, id); slots.append(d);
  }
  root.append(slots);
  const ids = Object.keys(S.caught).map(Number).sort((a, b) => a - b);
  if (!ids.length) { root.append(el('div', 'card', 'Tu n’as encore capturé aucun monstre. Termine la première grille de la Prairie pour en obtenir un.')); return; }
  const list = el('div', 'roster');
  const drawRoster = () => {
  list.innerHTML = ''; let shown = 0;
  for (const id of ids) {
    if (!matchMon(FT, id)) continue; shown++;
    const m = MM(id), l = lvl(id), inTeam = S.team.includes(id);
    const row = el('div', 'card mrow' + (inTeam ? ' in' : ''));
    const art = el('div', 'art'); art.append(monCanvas(id, 56, { shiny: S.caught[id].shiny })); row.append(art); dragStart(art, id);
    row.append(el('div', '', `<div class="nm"><b>${m.name}</b>${typeChip(m.type)}${pips(l)}${resting(id) ? `<span class="restbadge">Repos · ${S.rest[id]} grille</span>` : ''}</div><div class="pw-d">${powerLine(id, l)}</div>${l < 3 ? `<div class="pw-d">Niveau ${l + 1} : ${POWERS[m.power].desc(l + 1)}</div>` : ''}`));
    const acts = el('div', 'acts');
    const eq = el('button', 'btn small' + (inTeam ? ' alt' : ''), inTeam ? 'Retirer' : 'Équiper');
    eq.onclick = () => {
      if (inTeam) S.team = S.team.filter(x => x !== id);
      else { if (S.team.length >= slotCount()) { toast('Équipe complète : retire d’abord un monstre.'); return; } S.team.push(id); }
      save(); sfx.ui(); renderTeam();
    };
    acts.append(eq);
    if (l < 3) {
      const c = upCost(id, l + 1), up = el('button', 'btn small gold', `${I.gem} ${c} · Niveau ${l + 1}`);
      up.disabled = S.crystals < c;
      up.onclick = () => { S.crystals -= c; S.levels[id] = l + 1; save(); sfx.buy(); renderTeam(); updateTop(); evoModal(id, l, l + 1); };
      acts.append(up);
    } else acts.append(el('span', 'muted', 'Niveau max'));
    row.append(acts); list.append(row);
  }
  if (!shown) list.append(el('div', 'card muted', 'Aucun monstre ne correspond à ces filtres.'));
  };
  root.append(filterBar(FT, drawRoster, true), list); drawRoster();
}

/* ---------- bestiaire ---------- */
function renderDex() {
  const root = $('#v-dex'); root.innerHTML = '';
  const cc = caughtCount(), sc = shinyCount();
  root.append(el('div', 'view-head', `<h1>Bestiaire</h1><span class="muted">Capture un monstre en résolvant sa grille. Les quatre objectifs accomplis d’un coup donnent un chromatique.</span>`));
  const top = el('div', 'dex-top');
  const mk = (title, val, kind) => {
    const d = el('div', 'card'); const pct = Math.round(val / MONSTERS.length * 100);
    d.innerHTML = `<b>${title}</b> <span class="pix">${val}/${MONSTERS.length}</span><div class="meter"><i style="width:${pct}%"></i></div><div class="miles"></div>`;
    for (const [k, n, r] of MILES) if (k === kind) d.querySelector('.miles').append(el('span', 'mile' + (S.claimed.includes(k + n) ? ' ok' : ''), `${n} → +${r}`));
    return d;
  };
  top.append(mk('Capturés', cc, 'c'), mk('Chromatiques', sc, 's'));
  root.append(top);
  const list = el('div', 'dex-list');
  const draw = () => {
    list.innerHTML = ''; let shown = 0;
    { const ids = LEG_NAMES.map((_, z) => LEG_ID + z).filter(id => matchMon(FD, id));
      if (ids.length) { shown += ids.length; const sec = el('section', 'dex-sec leg-sec'); sec.append(el('h3', '', `Légendaires ${LEG_NAMES.filter((_, z) => S.caught[LEG_ID + z]).length}/${LEG_NAMES.length}`)); const g = el('div', 'dex-grid');
        ids.forEach(id => { const z = id - LEG_ID, got = S.caught[id], c = el('div', 'dcard' + (got ? ' got' : ''));
          const art = el('div', 'art'); art.append(got ? monCanvas(id, 60) : unk()); c.append(art, el('span', 'no', `L${z + 1}`), el('b', '', got ? LEG_NAMES[z] : '???')); g.append(c); });
        sec.append(g); list.append(sec); } }
    ZONES.forEach(z => {
      const stages = z.stages.filter(s => matchMon(FD, s.mon)); if (!stages.length) return; shown += stages.length;
      const sec = el('section', 'dex-sec'); sec.append(el('h3', '', z.name));
      const g = el('div', 'dex-grid');
      stages.forEach(s => {
        const id = s.mon, m = MM(id), got = S.caught[id];
        const c = el(got ? 'button' : 'div', 'dcard' + (got ? ' got' : '') + (MM(id).boss ? ' boss' : ''));
        const art = el('div', 'art'); art.append(got ? monCanvas(id, 60, { shiny: got.shiny }) : unk()); c.append(art);
        c.append(el('span', 'no', `N°${num(id)}`), el('b', '', got ? m.name : '???'));
        if (got) { c.insertAdjacentHTML('beforeend', typeChip(m.type)); if (got.shiny) c.append(el('span', 'sp', I.sparkle)); c.onclick = () => dexModal(id); }
        g.append(c);
      });
      sec.append(g); list.append(sec);
    });
    const lg = list.querySelector('.leg-sec'); if (lg) list.append(lg);
    if (!shown) list.append(el('div', 'card muted', 'Aucun monstre ne correspond à ces filtres.'));
    const fc = root.querySelector('.fcount'); if (fc) fc.textContent = filterActive(FD) ? `${shown} résultat${shown > 1 ? 's' : ''}` : '';
  };
  root.append(filterBar(FD, draw), list); draw();
}
function dexModal(id) {
  const m = MM(id), got = S.caught[id], z = ZONES[m.zone], T = TYPES[m.type];
  let shiny = false;
  const o = openModal(`<div class="stage-pre"><div class="art" id="dx-art"></div><h2>${m.name}</h2><span>${typeChip(m.type)} <span class="pix muted">N°${num(id)}</span></span></div>
    <p class="muted" style="text-align:center">${T.lore} Habitat : ${z.name}.</p>
    <dl class="kv"><dt>Pouvoir</dt><dd>${POWERS[m.power].name} ${pips(lvl(id))}</dd><dt>Effet</dt><dd>${POWERS[m.power].desc(lvl(id))}</dd><dt>Grille</dt><dd>${m.n}×${m.n}</dd></dl>
    <div class="row">${got.shiny ? '<button class="btn alt" data-shiny>Voir le chromatique</button>' : ''}<button class="btn" data-autofocus data-ok>Fermer</button></div>`);
  const draw = () => { const a = $('#dx-art', o); a.innerHTML = ''; a.append(monCanvas(id, 110, { shiny })); };
  draw();
  o.querySelector('[data-ok]').onclick = () => closeModal();
  const sb = o.querySelector('[data-shiny]');
  if (sb) sb.onclick = () => { shiny = !shiny; sb.textContent = shiny ? 'Voir la forme normale' : 'Voir le chromatique'; draw(); };
}

/* ---------- reliques ---------- */
function renderRelics() {
  const root = $('#v-relics'); root.innerHTML = '';
  const have = RELICS.filter(r => S.relics[r.id]).length;
  root.append(el('div', 'view-head', `<h1>Reliques</h1><span class="muted">Des objets uniques pour récompenser les exploits : temps records, gros scores, séries parfaites.</span>`));
  const top = el('div', 'card'); top.innerHTML = `<b>Collection</b> <span class="pix">${have}/${RELICS.length}</span><div class="meter"><i style="width:${Math.round(have / RELICS.length * 100)}%"></i></div><div class="miles">${[1, 2, 3, 4].map(t => `<span class="mile" style="border-color:${TIERS[t].c};color:${TIERS[t].c}">${TIERS[t].n} ${RELICS.filter(r => r.tier === t && S.relics[r.id]).length}/${RELICS.filter(r => r.tier === t).length} · +${TIERS[t].r}</span>`).join('')}</div>`;
  root.append(top);
  const grid = el('div', 'relic-grid'); grid.style.marginTop = '16px';
  [...RELICS].sort((a, b) => a.tier - b.tier).forEach(r => {
    const got = S.relics[r.id], T = TIERS[r.tier];
    const c = el('div', 'relic' + (got ? ' got t' + r.tier : ''));
    const art = el('div', 'art'); art.append(relicCanvas(r, 52, !got)); c.append(art);
    c.append(el('div', 'rt', `<b>${r.name}</b><small>${r.desc}</small><span class="chip" style="background:${got ? T.d : '#243a55'}">${T.n}${got ? '' : ' · verrouillée'}</span>`));
    grid.append(c);
  });
  root.append(grid);
}

/* ---------- réglages ---------- */
function settingsModal() {
  const o = openModal(`<h2>Réglages</h2>
    <label class="toggle"><span>Sons</span><input type="checkbox" id="o-sound" ${S.settings.sound ? 'checked' : ''}></label>
    <label class="toggle"><span>Musique</span><input type="checkbox" id="o-music" ${S.settings.music ? 'checked' : ''}></label>
    <div class="row"><button class="btn alt" data-help>Comment jouer</button></div>
    <h3 style="margin-top:18px;font-size:18px">Sauvegarde</h3>
    <p class="muted" style="font-size:13px;margin:4px 0 8px">La progression reste dans ce navigateur. Copie ce code pour la garder ou la transférer ailleurs.</p>
    <textarea id="o-code" aria-label="Code de sauvegarde" spellcheck="false"></textarea>
    <div class="row"><button class="btn alt small" data-copy>Copier</button><button class="btn alt small" data-load>Charger ce code</button></div>
    <div class="danger-zone"><small class="muted">Zone dangereuse</small><button class="btn ghost small danger" data-reset>Effacer toute la progression</button></div>
    <div class="row"><button class="btn" data-close>Fermer</button></div>`);
  o.querySelector('[data-close]').onclick = () => closeModal();
  const ta = $('#o-code', o);
  ta.value = btoa(JSON.stringify(S));
  $('#o-sound', o).onchange = e => { S.settings.sound = e.target.checked; save(); };
  $('#o-music', o).onchange = e => { S.settings.music = e.target.checked; save(); music.refresh(); };
  o.querySelector('[data-help]').onclick = () => helpModal();
  o.querySelector('[data-copy]').onclick = async () => { try { await navigator.clipboard.writeText(ta.value); toast('Code copié.'); } catch (e) { ta.select(); toast('Sélectionné : copie-le avec Ctrl+C.'); } };
  o.querySelector('[data-load]').onclick = () => {
    try { const d = JSON.parse(atob(ta.value.trim())); if (!d || typeof d.caught !== 'object') throw 0; S = norm(d); save(); closeModal(); toast('Sauvegarde chargée.'); go('map'); }
    catch (e) { toast('Ce code n’est pas valide.'); }
  };
  o.querySelector('[data-reset]').onclick = () => confirmBox('Tout effacer ?', 'Monstres, cristaux et zones seront perdus. Cette action est définitive.', 'Effacer', () => { S = defaults(); save(); toast('Progression effacée.'); go('map'); });
}
function helpModal(after) {
  const o = openModal(`<h2>Comment jouer</h2><ol>
    <li>Les nombres au bord indiquent les blocs de cases pleines d’une ligne ou d’une colonne. « 3 1 » veut dire un bloc de 3, puis un bloc de 1, séparés par au moins une case vide.</li>
    <li>Touche une case pour la remplir, touche-la encore pour l’effacer. Passe en mode Croix (ou touche X, ou clic droit) pour noter une case vide. Fais glisser pour peindre une ligne.</li>
    <li>Rien n’est vérifié pendant la partie : le jeu ne te dit pas si tu te trompes. La grille est réussie quand elle est exacte. Il n’y a pas de limite de temps : le chrono sert seulement à un objectif. Chaque grille propose quatre objectifs : finir assez vite, deux défis de style (par exemple sans gomme, ou avec un monstre précis), et tout accomplir dans la même partie. Ils rapportent des cristaux. Les croix sont de simples notes : elles ne sont jamais vérifiées et ne coûtent rien.</li>
        <li>Un monstre qui a servi (pouvoir utilisé, ou effet passif) se repose pendant la grille suivante. Change d’équipe en glissant les monstres sur les emplacements de l’onglet Équipe.</li>
    <li>Chaque grille te donne un budget de glyphes fixe, sans recharge. Dépense-le avec les pouvoirs de ton équipe pour révéler des cases : choisis bien.</li>
    <li>Quand le dessin est complet, le monstre est capturé. Les cristaux gagnés débloquent de nouvelles zones et améliorent tes pouvoirs.</li></ol>
    <div class="row"><button class="btn" data-autofocus data-ok>C’est parti</button></div>`, { onclose: after || null });
  o.querySelector('[data-ok]').onclick = () => closeModal();
  S.seenHelp = true; save();
}

/* ---------- partie ---------- */
let P = null;
function stopPlay() {
  if (!P) return;
  clearInterval(P.timer); if (!P.over) persist();
  try { if (P.wake) P.wake.release(); } catch (e) { /* ignoré */ }
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('resize', layoutBoard);
  P = null;
}
function startStage(id, opts) {
  closeModal(true); stopPlay();
  const m = MM(id), sp = spriteOf(id), n = sp.n;
  const sol = sp.mask.flat(), { rows, cols } = clueSets(sp.mask);
  const ss0 = S.session, resume0 = ss0 && ss0.stage === id && (ss0.leg || 0) === ((opts && opts.leg) || 0) && ss0.st && ss0.st.length === n * n && ss0.team;
  const teamIds = resume0 ? ss0.team.filter(t => S.caught[t]) : S.team.slice();
  const bench = resume0 ? (ss0.bench || []) : teamIds.filter(resting);
  const team = teamIds.filter(t => !bench.includes(t)).map(t => ({ id: t, power: MM(t).power, lvl: lvl(t) }));
  const pass = p => Math.max(0, ...team.filter(t => t.power === p).map(t => t.lvl));
  P = {
    id, n, sp, sol, rows, cols, total: sol.reduce((a, b) => a + b, 0), st: new Array(n * n).fill(0), filled: 0,
    t: 0, pen: 0, mist: 0, gauge: 0, shield: 0, freeze: 0, over: false, mode: 'fill', target: null, drag: null,
        aura: [1, 1.5, 2, 3][pass('aura')], slow: [0, .15, .25, .35][pass('armor')],
    act: team.filter(t => POWERS[t.power].kind !== 'passive').map(t => ({ ...t, cost: powerCost(t.power, t.lvl) })),
    pas: team.filter(t => POWERS[t.power].kind === 'passive'), teamIds, bench, used: new Set(), usedPow: new Set(), fielded: team.map(t => t.id), fieldedN: team.length, mega: 0, megaOn: false, daily: id >= DAILY_ID, legend: !!(opts && opts.leg), legId: (opts && opts.leg) || 0, rare: !!(opts && opts.rare), last: performance.now(), cs: 24, hist: [], stroke: null, zoom: 0, stats: { powers: 0, crosses: 0, erase: 0, undo: 0 }
  };
  P.gauge = Math.min(100, Math.round(GAUGE0 * P.aura) + [0, 25, 40, 60][pass('reserve')]);
  const ss = S.session;
  let resumed = false;
  if (ss && ss.stage === id && (ss.leg || 0) === P.legId && ss.st && ss.st.length === n * n) {
    resumed = true;
    P.st = Array.from(ss.st, Number).map(v => v === 3 && false ? 0 : v); P.t = ss.t || 0;
    P.gauge = ss.gauge ?? P.gauge; P.freeze = ss.freeze || 0; if (ss.stats) P.stats = Object.assign(P.stats, ss.stats); (ss.used || []).forEach(x => P.used.add(x)); (ss.usedPow || []).forEach(x => P.usedPow.add(x)); P.rare = !!ss.rare;
  }
  go('play'); document.body.dataset.view = 'play';
  buildPlay(m, resumed);
  P.timer = setInterval(tick, 250);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', layoutBoard);
  try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { P.wake = l; }).catch(() => {}); } catch (e) { /* ignoré */ }
  if (P.daily && !resumed) { const d = dailyInfo(); (d.cd = d.cd || {})[id - DAILY_ID] = Date.now() + DAILY_CD; save(); }
  /* une seule fenêtre au démarrage : l'aide la toute première fois, sinon les conditions seulement si aucune fenêtre ne les a déjà présentées */
  const brief = !resumed && opts && opts.brief;
  if (!resumed && (!S.seenHelp || brief)) { const tb = $('.tablet'); if (tb) tb.classList.add('hide-board'); }
  if (!resumed && !S.seenHelp) helpModal(() => { const tb = $('.tablet'); if (tb) tb.classList.remove('hide-board'); if (P) P.last = performance.now(); });
  else if (brief) briefing();
}
/* présentation du stage : le chrono ne démarre qu'après « Commencer » (il est en pause tant qu'une fenêtre est ouverte) */
function briefing() {
  if (!P) return;
  const m = MM(P.id), row = (ic, t, d, b) => `<div class="rw"><span>${ic} <b style="color:var(--text)">${t}</b>${d ? ` <span class="muted">${d}</span>` : ''}</span>${b ? `<b>${b}</b>` : ''}</div>`;
  let title, rows;
  if (P.legend) {
    const lz = P.legId - LEG_ID; title = `Légendaire : ${LEG_NAMES[lz]}`;
    rows = legRows(lz, P.n).map(r => row(I.lock, r[0])).join('') + row(I.gem, 'Récompense', 'le monstre au niveau maximal', '+' + 150 * (lz + 1));
  } else if (P.daily) {
    const c = dailyInfo().list[P.id - DAILY_ID]; title = `Défi du jour · ${TIERN[c.tier]}`;
    rows = row(I.sparkle, 'Conditions', challengeText(c)) + row(I.gem, 'Récompense', 'si toutes les conditions sont remplies', '+' + c.reward) + row(I.lock, 'Une tentative', 'en cas d’échec, il faudra attendre 6 h pour retenter');
  } else {
    title = `Stage ${m.zone + 1}-${m.idx + 1}`;
    rows = objList(P.id).map(o => row(I.sparkle, o.label, o.desc, '+' + o.bonus)).join('') + (P.rare ? row(I.gem, 'Rencontre rare', 'chromatique garanti', '×3') : '');
  }
  const o = openModal(`<div class="stage-pre"><h2>${title}</h2><span class="muted">Grille ${P.n}×${P.n}</span></div>
    <div class="muted" style="margin:6px 0">${P.legend || P.daily ? 'Lis bien les conditions.' : 'Objectifs facultatifs : chacun rapporte des cristaux la première fois.'} Le chrono ne démarre qu’en appuyant sur Commencer.</div>
    <div class="rewards" style="margin:0 0 10px">${rows}</div>
    <div class="row"><button class="btn alt" data-back>${I.back} Retour</button><button class="btn" data-go data-autofocus>Commencer</button></div>`, { lock: true });
  o.querySelector('[data-back]').onclick = () => { go(P.rare || P.daily ? 'daily' : 'map'); };
  o.querySelector('[data-go]').onclick = () => { const tb = $('.tablet'); if (tb) tb.classList.remove('hide-board'); closeModal(); if (P) P.last = performance.now(); };
}
function buildPlay(m, resumed) {
  const root = $('#v-play'), z = ZONES[m.zone];
  root.innerHTML = `<div class="play">
    <aside class="hud card">
      <div class="hud-row"><button class="btn ghost small" id="p-back">${I.back} Carte</button>
        <div class="ptitle"><b>${P.daily ? 'Défi du jour' : P.legend ? 'Stage ' + (m.zone + 1) + '-' + (m.idx + 1) : z.name}</b><span>${P.legend ? 'Légendaire : ' + LEG_NAMES[P.legId - LEG_ID] : P.daily ? TIERN[P.id - DAILY_ID] : 'Stage ' + (m.zone + 1) + '-' + (m.idx + 1)} · ${P.n}×${P.n}</span></div>
        <button class="icon-btn" id="p-menu" aria-label="Menu de la partie">${I.gear}</button></div>
      <div class="hud-actions">${P.legend || P.daily ? '' : `<button class="btn alt small" id="p-retry">${I.redo} Réessayer</button>`}<button class="btn ghost small danger" id="p-abandon">${I.x} Abandonner</button></div>
      <div class="hud-stats"><div><label>Temps</label><b class="pix" id="p-time">0:00</b></div><div><label>Cases</label><b class="pix" id="p-mist">0</b></div><div><label>${P.legend ? 'Limite' : 'Objectif chrono'}</label><b class="pix">${fmt(P.legend ? legLimit(P.n) : objTime(P.n))}</b></div></div>
      <div class="cons" id="p-cons"></div>
      <div class="gauge-wrap"><label>Glyphes restants</label><div class="gauge"><i id="p-gauge"></i></div><span class="pix" id="p-gnum">0</span></div>
      <div class="team-pw" id="p-powers"></div>
      <div class="status" id="p-status"></div>
      <div class="preview"><canvas id="p-prev" width="${P.n}" height="${P.n}"></canvas><span>Aperçu de ton dessin</span></div>
    </aside>
    <section class="tablet">
      <div class="tip" id="p-tip" hidden><span id="p-tiptxt"></span><button id="p-tipx">Annuler</button></div>
      <div class="board-scroll"><div id="board"></div></div>
      <div class="modebar" id="modebar"><button id="m-mode" class="m-toggle" data-mode="fill" aria-label="Changer de mode (touche X)"><span class="mi">${I.fill}</span><span class="ml">Remplir</span><em>↔ Croix</em></button><span class="hint">Touche X pour changer</span></div>
    </section></div>`;
  $('#p-back').onclick = () => { if (P.legend && !P.over) leaveLegend(); else go(P.rare || P.daily ? 'daily' : 'map'); };
  const retry = () => { const id = P.id, rare = P.rare; P.over = true; S.session = null; save(); startStage(id, { rare }); };
  const rt = $('#p-retry'); if (rt) rt.onclick = () => {
    const o = openModal(`<h2>Réessayer ce stage ?</h2><p class="muted">La grille repart de zéro et le chrono aussi.</p><div class="row"><button class="btn alt" data-no>Annuler</button><button class="btn" data-yes data-autofocus>Réessayer</button></div>`);
    o.querySelector('[data-no]').onclick = () => closeModal(); o.querySelector('[data-yes]').onclick = retry;
  };
  $('#p-abandon').onclick = () => {
    if (P.legend) { leaveLegend(); return; }
    const o = openModal(`<h2>Abandonner la grille ?</h2><p class="muted">Ta progression sur cette grille est perdue. Tu pourras la relancer depuis la carte.</p><div class="row"><button class="btn alt" data-no>Continuer</button><button class="btn" data-yes>Abandonner</button></div>`);
    o.querySelector('[data-no]').onclick = () => closeModal();
    o.querySelector('[data-yes]').onclick = () => { const back = P.rare || P.daily ? 'daily' : 'map'; P.over = true; S.session = null; save(); go(back); };
  };
  $('#p-menu').onclick = () => {
    const o = openModal(`<h2>Partie</h2><div class="row"><button class="btn alt" data-help>Comment jouer</button>${P.legend || P.daily ? '' : '<button class="btn alt" data-restart>Réessayer</button>'}</div><div class="row"><button class="btn alt danger" data-abandon>Abandonner</button></div>`);
    o.querySelector('[data-abandon]').onclick = () => { closeModal(); $('#p-abandon').click(); };
    o.querySelector('[data-help]').onclick = () => helpModal();
    const rb = o.querySelector('[data-restart]'); if (rb) rb.onclick = retry;
  };
  $('#m-mode').onclick = () => setMode(P.mode === 'x' ? 'fill' : 'x');
  $('#p-tipx').onclick = cancelTarget;
  buildPowers(); buildBoard();
  for (let i = 0; i < P.n * P.n; i++) if (P.st[i]) paint(i);
  layoutBoard(); hud(); tick(true);
  if (resumed) toast('Partie reprise.');
  checkWin();
}
function buildPowers() {
  const box = $('#p-powers'); box.innerHTML = '';
  if (!P.act.length && !P.pas.length && !P.bench.length) { box.append(el('div', 'muted', 'Capture ton premier monstre pour gagner un pouvoir.')); return; }
  P.act.forEach((a, k) => {
    const b = el('button', 'pw'); b.type = 'button';
    const art = el('div', 'art'); art.append(monCanvas(a.id, 38, { shiny: S.caught[a.id].shiny })); b.append(art);
    b.append(el('div', 'nm', `<b>${POWERS[a.power].name}</b><small>${MM(a.id).name} · niv. ${a.lvl}</small>`), el('span', 'cost', a.cost));
    b.title = POWERS[a.power].desc(a.lvl) + ` (touche ${k + 1})`;
    b.onclick = () => usePower(k); a.btn = b; box.append(b);
  });
  P.bench.forEach(id => {
    const b = el('div', 'pw rest'); const art = el('div', 'art'); art.append(monCanvas(id, 38, { shiny: S.caught[id].shiny })); b.append(art);
    b.append(el('div', 'nm', `<b>${MM(id).name}</b><small>Au repos pour cette grille</small>`), el('span', 'cost', 'Repos'));
    box.append(b);
  });
  if (P.act.length) {
    const mb = el('button', 'pw mega'); mb.type = 'button'; mb.id = 'p-mega';
    mb.innerHTML = '<div class="art mg">★</div><div class="nm"><b>Méga-évolution</b><small>Le prochain pouvoir monte d’un niveau et ne coûte rien</small></div><span class="cost" id="p-megan"></span>';
    mb.onclick = () => { if (P.mega >= 3 && !P.megaOn) { P.megaOn = true; sfx.power(); toast('Méga-évolution : ton prochain pouvoir est amplifié.'); updateMega(); hud(); } };
    box.append(mb); updateMega();
  }
  P.pas.forEach(a => {
    const b = el('div', 'pw passive'); const art = el('div', 'art'); art.append(monCanvas(a.id, 38, { shiny: S.caught[a.id].shiny })); b.append(art);
    b.append(el('div', 'nm', `<b>${POWERS[a.power].name}</b><small>${POWERS[a.power].desc(a.lvl)}</small>`), el('span', 'cost', 'Passif'));
    box.append(b);
  });
}
function updateMega() {
  const b = $('#p-mega'); if (!b) return;
  b.classList.toggle('ready', P.mega >= 3 && !P.megaOn); b.classList.toggle('on', !!P.megaOn);
  $('#p-megan').textContent = P.megaOn ? 'PRÊTE' : Math.min(3, P.mega) + '/3';
}
function buildBoard() {
  const n = P.n, host = $('#board'); host.innerHTML = '';
  const board = el('div', 'board'); board.style.setProperty('--n', n);
  { const b = pal(P.id, false).body; board.style.setProperty('--fill', `hsl(${b[0]} ${b[1]}% 36%)`); }
  const colc = el('div', 'colclues'), rowc = el('div', 'rowclues'), grid = el('div', 'grid');
  P.colEls = P.cols.map(c => { const d = el('div', 'cc', c.map(v => `<span>${v}</span>`).join('')); colc.append(d); return d; });
  P.rowEls = P.rows.map(c => { const d = el('div', 'rc', c.map(v => `<span>${v}</span>`).join('')); rowc.append(d); return d; });
  P.cells = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const c = el('div', 'c' + (x % 5 === 4 && x < n - 1 ? ' rb' : '') + (y % 5 === 4 && y < n - 1 ? ' bb' : ''));
    grid.append(c); P.cells.push(c);
  }
  P.hr = el('div', 'hr'); P.hc = el('div', 'hc'); grid.append(P.hr, P.hc);
  board.append(el('div', 'corner'), colc, rowc, grid); host.append(board);
  P.board = board; P.grid = grid;
  grid.addEventListener('pointerdown', onDown); grid.addEventListener('pointermove', onMove);
  grid.addEventListener('pointerup', onUp); grid.addEventListener('pointercancel', onUp);
  grid.addEventListener('pointerleave', () => { if (!P.drag) hideHover(); });
  grid.addEventListener('contextmenu', e => e.preventDefault());
}
function layoutBoard() {
  if (!P || !P.board) return;
  const n = P.n, wrap = $('#board').parentElement;
  const w = Math.max(200, wrap.clientWidth - 4);
  const digits = c => c.reduce((a, v) => a + String(v).length * .36 + .34, 0);
  const rowW = Math.max(...P.rows.map(digits)) + .35, colH = Math.max(...P.cols.map(c => c.length)) * .72 + .3;
  let cs = Math.floor(Math.min(innerWidth >= 900 ? 60 : innerWidth < 760 && innerHeight >= innerWidth ? 72 : 48, w / (n + rowW)));
  const phone = window.innerWidth < 900 && window.innerHeight >= window.innerWidth;
  const land = window.innerWidth > window.innerHeight && window.innerHeight < 620;
  if (phone) { const hh = wrap.clientHeight - 10; if (hh > 120) cs = Math.min(cs, Math.floor(hh / (n + colH))); }
  else if (window.innerWidth >= 900 || land) cs = Math.min(cs, Math.floor((window.innerHeight - (land ? 120 : 175)) / (n + colH)));
  cs = Math.max(phone ? 9 : 13, cs);
  P.cs = cs;
  P.board.style.setProperty('--cs', P.cs + 'px');
}
/* Indices grisés : uniquement d'après les marques du joueur (blocs fermés par des croix ou le bord), jamais d'après la solution. */
function greyLine(cells, clue, els) {
  const L = cells.length, runs = {};
  for (let i = 0; i < L;) {
    if (cells[i] !== 1 && cells[i] !== 4) { i++; continue; }
    let j = i; while (j < L && (cells[j] === 1 || cells[j] === 4)) j++;
    const closedL = i === 0 || cells[i - 1] === 2 || cells[i - 1] === 3, closedR = j === L || cells[j] === 2 || cells[j] === 3;
    if (closedL && closedR) runs[j - i] = (runs[j - i] || 0) + 1;
    i = j;
  }
  const left = Object.assign({}, runs);
  [...els.children].forEach((sp, k) => { const v = clue[k]; const g = (left[v] || 0) > 0; if (g) left[v]--; sp.classList.toggle('g', g); });
}
function updateClues(i) {
  const n = P.n, x = i % n, y = (i / n) | 0;
  greyLine(P.st.slice(y * n, y * n + n), P.rows[y], P.rowEls[y]);
  greyLine(Array.from({ length: n }, (_, r) => P.st[r * n + x]), P.cols[x], P.colEls[x]);
}
const paint = i => { const c = P.cells[i], s = P.st[i]; c.classList.toggle('f', s === 1 || s === 4); c.classList.toggle('lk', s >= 3); c.classList.toggle('x', s === 2 || s === 3); c.classList.toggle('v', s === 3); updateClues(i); };
function setMode(m) {
  P.mode = m; const b = $('#m-mode'); b.dataset.mode = m;
  b.querySelector('.mi').innerHTML = m === 'x' ? I.cross : I.fill; b.querySelector('.ml').textContent = m === 'x' ? 'Croix' : 'Remplir'; b.querySelector('em').textContent = m === 'x' ? '↔ Remplir' : '↔ Croix';
  $('#board').classList.toggle('pan', m === 'pan');
}
function undo() {
  if (!P || P.over || !P.hist.length) return;
  const stroke = P.hist.pop(); P.stats.undo++;
  for (let k = stroke.length - 1; k >= 0; k--) { const [j, prev] = stroke[k]; if (P.st[j] < 3) { P.st[j] = prev; paint(j); } }
  sfx.x(); hud(); persist();
}
function onKey(e) {
  if (!P || modalEl || e.target.tagName === 'TEXTAREA') return;
  if (e.key === 'x' || e.key === 'X') setMode(P.mode === 'fill' ? 'x' : 'fill');
  else if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undo(); }
  else if (e.key === 'Escape') cancelTarget();
  else if (/^[1-4]$/.test(e.key) && P.act[+e.key - 1]) usePower(+e.key - 1);
}

/* saisie */
function cellAt(e) {
  const r = P.grid.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / P.cs), y = Math.floor((e.clientY - r.top) / P.cs);
  return x < 0 || y < 0 || x >= P.n || y >= P.n ? -1 : y * P.n + x;
}
function onDown(e) {
  if (P.over || (e.button > 0 && e.button !== 2)) return;
  const i = cellAt(e); if (i < 0) return;
  e.preventDefault();
  try { P.grid.setPointerCapture(e.pointerId); } catch (err) { /* ignoré */ }
  if (P.target) { applyTarget(i); return; }
  if (P.mode === 'pan') return;
  const mode = e.button === 2 || P.mode === 'x' ? 'x' : 'fill';
  P.stroke = [];
  P.drag = { mode, x0: i % P.n, y0: (i / P.n) | 0, axis: null, last: -1, erase: mode === 'x' ? P.st[i] === 2 : P.st[i] === 1 };
  dragApply(i); hover(i);
}
function onMove(e) {
  if (!P || P.over) return;
  const i = cellAt(e); if (i < 0) return;
  hover(i);
  if (P.target) { previewTarget(i); return; }
  const d = P.drag; if (!d) return;
  let x = i % P.n, y = (i / P.n) | 0;
  if (!d.axis) { if (x === d.x0 && y === d.y0) return; d.axis = Math.abs(x - d.x0) >= Math.abs(y - d.y0) ? 'h' : 'v'; }
  if (d.axis === 'h') y = d.y0; else x = d.x0;
  const j = y * P.n + x; if (j !== d.last) dragApply(j);
}
function onUp(e) {
  if (!P) return;
  if (P.stroke && P.stroke.length) { P.hist.push(P.stroke); if (P.hist.length > 200) P.hist.shift(); }
  P.stroke = null;
  if (P.drag) { P.drag = null; persist(); }
}
function dragApply(j) {
  const d = P.drag; d.last = j; const s = P.st[j];
  if (s >= 3) return;
  if (d.mode === 'x') { if (d.erase) { if (s === 2) setCell(j, 0); } else if (s === 0) { setCell(j, 2); P.stats.crosses++; } sfx.x(); }
  else { if (d.erase) { if (s === 1) { setCell(j, 0); P.stats.erase++; } } else if (s === 0 || s === 2) setCell(j, 1); sfx.fill(); }
  hud(); checkWin();
}
function setCell(j, v) { if (P.stroke) P.stroke.push([j, P.st[j]]); P.st[j] = v; paint(j); }
function hover(i) {
  const x = i % P.n, y = (i / P.n) | 0;
  P.hr.style.display = P.hc.style.display = 'block';
  P.hr.style.top = y * P.cs + 'px'; P.hc.style.left = x * P.cs + 'px';
  P.rowEls.forEach((e, k) => e.classList.toggle('hl', k === y)); P.colEls.forEach((e, k) => e.classList.toggle('hl', k === x));
}
function hideHover() {
  P.hr.style.display = P.hc.style.display = 'none';
  P.rowEls.forEach(e => e.classList.remove('hl')); P.colEls.forEach(e => e.classList.remove('hl'));
  clearPreview();
}

/* règles : aucune aide, la grille n'est jamais vérifiée avant la fin */
function checkWin() {
  if (!P || P.over) return;
  for (let i = 0; i < P.sol.length; i++) { const f = P.st[i] === 1 || P.st[i] === 4; if (f !== !!P.sol[i]) return; }
  win();
}
function powerFx(power, list) {
  const n = P.n, cs = P.cs, xs = list.map(i => i % n), ys = list.map(i => (i / n) | 0);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const d = el('div', 'fx fx-' + power);
  d.style.cssText = `left:${x0 * cs}px;top:${y0 * cs}px;width:${(x1 - x0 + 1) * cs}px;height:${(y1 - y0 + 1) * cs}px`;
  P.grid.append(d); setTimeout(() => d.remove(), 900);
  if (power === 'zone' || power === 'cross') { P.board.classList.add('shake'); setTimeout(() => P.board && P.board.classList.remove('shake'), 450); }
}
function reveal(list, power, origin) {
  let k = 0;
  if (power && list.length) powerFx(power, list);
  const ox = origin == null ? 0 : origin % P.n, oy = origin == null ? 0 : (origin / P.n) | 0;
  for (const i of list) {
    if (P.st[i] >= 3) continue;
    P.st[i] = P.sol[i] ? 4 : 3; paint(i); const c = P.cells[i]; c.style.animationDelay = (origin == null ? k * 28 : Math.round(Math.hypot(i % P.n - ox, ((i / P.n) | 0) - oy) * 40)) + 'ms'; k++;
    c.classList.remove('rev'); void c.offsetWidth; c.classList.add('rev');
  }
  hud(); persist(); setTimeout(checkWin, k * 28 + 400);
}

/* pouvoirs */
const clampStart = (v, size, n) => Math.max(0, Math.min(n - size, v));
function targetCells(a, i) {
  const n = P.n, x = i % n, y = (i / n) | 0, out = new Set();
  const rows = (c, from) => { for (let k = 0; k < c; k++) for (let xx = 0; xx < n; xx++) out.add((from + k) * n + xx); };
  const cols = (c, from) => { for (let k = 0; k < c; k++) for (let yy = 0; yy < n; yy++) out.add(yy * n + from + k); };
  if (a.power === 'ray_h') { const c = a.lvl; rows(c, clampStart(c === 3 ? y - 1 : y, c, n)); }
  else if (a.power === 'ray_v') { const c = a.lvl; cols(c, clampStart(c === 3 ? x - 1 : x, c, n)); }
  else if (a.power === 'zone') {
    const s = 2 + a.lvl, x0 = clampStart(x - Math.floor((s - 1) / 2), s, n), y0 = clampStart(y - Math.floor((s - 1) / 2), s, n);
    for (let yy = y0; yy < y0 + s; yy++) for (let xx = x0; xx < x0 + s; xx++) out.add(yy * n + xx);
  } else if (a.power === 'cross') {
    const c = a.lvl === 1 ? 1 : a.lvl === 2 ? 2 : 3;
    rows(c, clampStart(c === 3 ? y - 1 : y, c, n)); cols(c, clampStart(c === 3 ? x - 1 : x, c, n));
  }
  return [...out];
}
function usePower(k) {
  if (P.over) return;
  const a0 = P.act[k]; if (!a0) return;
  const a = P.megaOn ? { ...a0, lvl: Math.min(3, a0.lvl + 1), cost: 0, mega: true } : a0;
  if (P.gauge < a.cost) { toast('Jauge insuffisante pour ' + POWERS[a.power].name + '.'); return; }
  if (POWERS[a.power].kind === 'target') {
    if (P.target && P.target.k === k) { cancelTarget(); return; }
    P.target = { k, a }; $('#p-tip').hidden = false;
    $('#p-tiptxt').textContent = `${POWERS[a.power].name} : touche une case. ${POWERS[a.power].desc(a.lvl)}`;
    sfx.ui(); hud(); return;
  }
  if (a.power === 'freeze') { P.freeze += [30, 60, 90][a.lvl - 1]; spend(a); powerFx('freeze', Array.from({ length: P.n * P.n }, (_, i) => i)); toast(`Chrono arrêté ${[30, 60, 90][a.lvl - 1]} s.`); }
  else if (a.power === 'shield') {
    const bad = P.st.map((v, i) => v === 1 && !P.sol[i] ? i : -1).filter(i => i >= 0).slice(0, a.lvl);
    if (!bad.length) { toast('Aucune case remplie à tort.'); return; }
    spend(a); for (const i of bad) { P.st[i] = 3; paint(i); const c = P.cells[i]; c.classList.remove('err'); void c.offsetWidth; c.classList.add('err'); }
    hud(); persist(); toast(`${bad.length} case${bad.length > 1 ? 's' : ''} fausse${bad.length > 1 ? 's' : ''} retirée${bad.length > 1 ? 's' : ''}.`);
  }
  else if (a.power === 'guide') {
    const n = P.n, g = [];
    for (let y = 0; y < n; y++) g.push(Array.from({ length: n }, (_, x) => { const s = P.st[y * n + x]; return s === 4 ? 1 : s === 3 ? 0 : -1; }));
    const cand = new Set();
    for (let y = 0; y < n; y++) { const r = solveLine(g[y], P.rows[y]); if (r) for (let x = 0; x < n; x++) if (g[y][x] === -1 && r[x] !== -1 && P.st[y * n + x] < 3) cand.add(y * n + x); }
    for (let x = 0; x < n; x++) { const r = solveLine(g.map(row => row[x]), P.cols[x]); if (r) for (let y = 0; y < n; y++) if (g[y][x] === -1 && r[y] !== -1) cand.add(y * n + x); }
    let pool = [...cand];
    if (!pool.length) pool = P.st.map((s, i) => s < 3 ? i : -1).filter(i => i >= 0);
    if (!pool.length) return;
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    spend(a); reveal(pool.slice(0, [3, 5, 8][a.lvl - 1]), 'guide');
  }
  hud();
}
function spend(a) {
  P.used.add(a.id); P.usedPow.add(a.power); P.gauge = Math.max(0, P.gauge - a.cost); P.stats.powers++; sfx.pw(a.power);
  if (a.mega) { P.megaOn = false; P.mega = 0; } else P.mega = Math.min(3, P.mega + 1);
  updateMega();
}
function previewTarget(i) {
  clearPreview();
  for (const j of targetCells(P.target.a, i)) { P.cells[j].classList.add('tp'); (P.prevCells = P.prevCells || []).push(j); }
}
function clearPreview() { if (P.prevCells) { for (const j of P.prevCells) P.cells[j].classList.remove('tp'); P.prevCells = null; } }
function cancelTarget() { if (!P || !P.target) return; P.target = null; $('#p-tip').hidden = true; clearPreview(); hud(); }
function applyTarget(i) {
  const a = P.target.a, open = targetCells(a, i).filter(j => P.st[j] < 3);
  if (!open.length) { toast('Rien à révéler ici.'); return; }
  clearPreview(); spend(a); P.target = null; $('#p-tip').hidden = true; reveal(open, a.power, i);
}

/* interface de partie */
function tick(force) {
  if (!P) return;
  const now = performance.now(), dt = Math.min(1, (now - P.last) / 1000); P.last = now;
  if (!P.over && !document.hidden && !modalEl && !force) {
    if (P.freeze > 0) P.freeze = Math.max(0, P.freeze - dt); else P.t += dt * (1 - P.slow);
  }
  const tEl = $('#p-time');
  if (tEl) { if (P.legend) { tEl.textContent = fmt(Math.ceil(legLimit(P.n) - P.t)); tEl.classList.toggle('over', legLimit(P.n) - P.t < 60); } else { tEl.textContent = fmt(P.t); tEl.classList.toggle('over', P.t > objTime(P.n)); } }
  if (P.legend && !P.over) {
    if (P.t >= legLimit(P.n)) { loseLegend('Le temps est écoulé.'); return; }
    const bad = legKeys(P.legId - LEG_ID).find(k => !CONS[k].ok(P, P.n, 0));
    if (bad) { loseLegend(`« ${CONS[bad].label(0)} » n’a pas été respecté.`); return; }
  }
  const gEl = $('#p-gauge'); if (gEl) { gEl.style.width = P.gauge + '%'; $('#p-gnum').textContent = Math.floor(P.gauge); P.act.forEach((a, k) => a.btn.classList.toggle('ready', P.megaOn || P.gauge >= a.cost)); }
  if (!force) consHud();
  const stt = $('#p-status');
  if (stt) stt.innerHTML = (P.freeze > 0 ? `<span>Chrono figé ${Math.ceil(P.freeze)} s</span>` : '');
  if (!force && Math.floor(now / 5000) !== Math.floor((now - 250) / 5000)) persist();
}
function hud() {
  if (!P) return;
  $('#p-gauge').style.width = P.gauge + '%'; $('#p-gnum').textContent = Math.floor(P.gauge);
  consHud();
  $('#p-mist').textContent = P.st.filter(v => v === 1 || v === 4).length + '/' + P.total;
  P.act.forEach((a, k) => { a.btn.classList.toggle('ready', P.megaOn || P.gauge >= a.cost); a.btn.classList.toggle('on', !!(P.target && P.target.k === k)); });
  const cv = $('#p-prev'), g = cv.getContext('2d'), n = P.n;
  g.clearRect(0, 0, n, n); { const b = pal(P.id, false).body; g.fillStyle = `hsl(${b[0]} ${b[1]}% 50%)`; }
  for (let i = 0; i < n * n; i++) if (P.st[i] === 1) g.fillRect(i % n, (i / n) | 0, 1, 1);
}
function consHud() {
  const box = $('#p-cons'); if (!box) return;
  if (P.legend) { box.innerHTML = '<small class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.06em">Un seul essai</small>' + legRows(P.legId - LEG_ID, P.n, P).map(([l, ok]) => `<span class="con ${ok ? 'ok' : 'ko'}">${ok ? I.check : I.x}<b>${l.split(' : ')[0]}</b></span>`).join(''); return; }
  if (P.daily) {
    const c = dailyInfo().list[P.id - DAILY_ID], rows = [];
    if (c.time) rows.push(['Chrono', P.t <= objTime(P.n)]);
    rows.push([CONS[c.key].label(0), CONS[c.key].ok(P, P.n, 0)]);
    if (c.key2) rows.push([CONS[c.key2].label(0), CONS[c.key2].ok(P, P.n, 0)]);
    box.innerHTML = '<small class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.06em">Conditions du défi</small>' + rows.map(([l, ok]) => `<span class="con ${ok ? 'ok' : 'ko'}">${ok ? I.check : I.x}<b>${l}</b></span>`).join('') + `<span class="con ok">${I.gem}<b>Récompense</b><i>+${c.reward}</i></span>`;
    return;
  }
  box.innerHTML = '<small class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.06em">Objectifs</small>' + objList(P.id).map(o => {
    const bad = !o.ok(P);
    return `<span class="con ${bad ? 'ko' : 'ok'}" title="${o.desc}">${bad ? I.x : I.check}<b>${o.label}</b><i>+${o.bonus}</i></span>`;
  }).join('') + (P.rare ? `<span class="con ok">${I.sparkle}<b>Rencontre rare</b><i>chromatique ×3</i></span>` : '');
}
function persist() {
  if (!P || P.over) return;
  S.session = { stage: P.id, leg: P.legId || 0, st: P.st.join(''), t: P.t, gauge: P.gauge, freeze: P.freeze, stats: P.stats, team: P.teamIds, bench: P.bench, used: [...P.used], usedPow: [...P.usedPow], rare: !!P.rare };
  save();
}

/* repos : un monstre qui a servi saute la grille suivante */
function applyRest() {
  for (const k of Object.keys(S.rest)) { S.rest[k]--; if (S.rest[k] <= 0) delete S.rest[k]; }
  for (const id of P.teamIds) {
    if (P.bench.includes(id)) continue;
    if (POWERS[MM(id).power].kind === 'passive' || P.used.has(id)) S.rest[id] = COOLDOWN;
  }
}
/* victoire et capture */
function win() {
  if (!P || P.over) return;
  if (P.daily) { winDaily(); return; }
  if (P.legend) { if (legOk(P.legId - LEG_ID, P) && P.t <= legLimit(P.n)) winLegend(); else loseLegend('Les conditions n’étaient pas toutes remplies.'); return; }
  P.over = true; clearInterval(P.timer); cancelTarget(); hideHover();
  const id = P.id, m = MM(id), total = P.t;
  const objs = objList(id).map(o => ({ ...o, got: o.ok(P) }));
  const timeOk = objs[0].got, allRun = objs[3].got;
  const rec = S.stages[id] || { best: null, clears: 0, done: [] };
  rec.done = rec.done || [];
  const first = !S.caught[id]; let shinyNew = false;
  const newPower = first && !Object.keys(S.caught).some(k => +k !== id && MM(+k).power === m.power);
  if (first) S.caught[id] = { shiny: false };
  if ((allRun || P.rare) && !S.caught[id].shiny) { S.caught[id].shiny = true; shinyNew = true; }
  const base = baseReward(P.n);
  const gain = Math.round(base * (rec.clears ? .4 : 1)) * (P.rare ? 3 : 1) * (m.boss ? 2 : 1);
  const bonus = shinyNew ? Math.round(base * .5) : 0;
  tickWild();
  const wasDone = ZONES[m.zone].stages.every(s => (S.stages[s.id] || {}).clears > 0);
  const ratio = total / par(P.n), nMet = objs.slice(1, 3).filter(o => o.got).length;
  const score = Math.round(P.n * P.n * 10 * (2 - Math.min(1.6, ratio)) * (1 + .25 * nMet));
  const newBest = score > (rec.score || 0); if (newBest) rec.score = score;
  let objGain = 0;
  for (const o of objs) { o.fresh = o.got && !rec.done.includes(o.key); if (o.fresh) { rec.done.push(o.key); objGain += o.bonus; } }
  S.crystals += objGain;
  rec.best = rec.best == null ? total : Math.min(rec.best, total); rec.clears++;
  S.stages[id] = rec; S.crystals += gain + bonus;
  if (first && S.team.length < slotCount()) S.team.push(id);
  const extra = [];
  if (!wasDone && ZONES[m.zone].stages.every(s => (S.stages[s.id] || {}).clears > 0) && !S.claimed.includes('z' + m.zone)) {
    const r = 40 * (m.zone + 1); S.claimed.push('z' + m.zone); S.crystals += r; extra.push({ label: `Zone terminée : ${ZONES[m.zone].name}`, reward: r });
  }
  for (const [k, n, r] of MILES) {
    const key = k + n; if (S.claimed.includes(key)) continue;
    if ((k === 'c' ? caughtCount() : shinyCount()) >= n) { S.claimed.push(key); S.crystals += r; extra.push({ label: k === 'c' ? `${n} monstres capturés` : `${n} chromatiques`, reward: r }); }
  }
  let rareNew = false;
  if (P.rare) S.rare = null;
  else if (!S.rare && caughtCount() >= 5 && Math.random() < .3) {
    const pool = Object.keys(S.caught).map(Number).filter(x => x < DAILY_ID && S.zones[MM(x).zone] && x !== id);
    if (pool.length) { S.rare = { mon: pool[Math.floor(Math.random() * pool.length)] }; rareNew = true; }
  }
  const relics = checkRelics({ id, n: P.n, t: total, ratio, timeOk, all: allRun, score, powers: P.stats.powers, crosses: P.stats.crosses, erase: P.stats.erase });
  applyRest(); S.session = null; save(); updateTop(); sfx.win();
  try { navigator.vibrate && navigator.vibrate([30, 40, 80]); } catch (e) { /* ignoré */ }
  const cs = P.cs, n = P.n, ov = el('canvas', 'reveal'); ov.width = ov.height = n * cs;
  drawSprite(ov.getContext('2d'), P.sp, cs, pal(id, S.caught[id].shiny));
  P.grid.append(ov); P.board.classList.add('won'); P.grid.classList.add('flash');
  const unlockHint = first ? ZONES.findIndex((z, zi) => !S.zones[zi] && caughtCount() === z.req) : -1;
  const mist = 0;
  setTimeout(() => { if (view === 'play') captureModal({ id, first, newPower, boss: !!m.boss, shinyNew, gain, bonus, extra, total, unlockHint, score, newBest, relics, objs, rareNew }); }, 1600);
}
function captureModal(r) {
  const m = MM(r.id), n = spriteOf(r.id).n, many = r.relics.length + r.extra.length, size = innerWidth < 760 ? Math.max(64, Math.min(130, Math.floor(innerHeight * (many > 1 ? .11 : .17)))) : Math.min(230, Math.floor(window.innerWidth * .6));
  const nxt = ZONES[m.zone].stages[m.idx + 1];
  const o = openModal(`<div class="cap"><div class="stagefx" id="cp-fx"><div class="ring"></div></div>
    <span class="tag ${r.shinyNew || r.boss ? 'gold' : ''}">${r.boss ? 'Boss de zone · ' : ''}${r.first ? 'Nouveau monstre' : r.shinyNew ? 'Chromatique' : 'Déjà capturé'}${r.first && r.shinyNew ? ' · chromatique' : ''}</span>
    <h2>${m.name}</h2><div>${typeChip(m.type)} <span class="pix muted">N°${num(r.id)}</span></div>
    <div class="muted pix" style="margin-top:8px">${fmt(r.total)} · ${r.score} pts${r.newBest ? ' · record' : ''}</div>
    ${r.newPower ? `<div class="newpow">${I.sparkle} <b>Nouveau pouvoir !</b><br>${powerLine(r.id, 1)}</div>` : r.first ? `<p class="muted" style="margin-top:10px">${powerLine(r.id, 1)}</p>` : ''}
    <div class="rewards"><div class="rw"><span>Cristaux gagnés${r.bonus ? ' <small class="muted">dont bonus chromatique</small>' : ''}</span><b>+${r.gain + (r.bonus || 0)}</b></div>
    ${r.objs.map(o => `<div class="rw obj" style="${o.got ? '' : 'opacity:.55'}"><span>${o.got ? I.check : I.x} ${o.label}${o.got && !o.fresh ? ' <small class="muted">déjà obtenu</small>' : ''}${o.got ? '' : ' <small class="muted">manqué</small>'}</span><b>${o.fresh ? '+' + o.bonus : '—'}</b></div>`).join('')}
    ${r.relics.map(x => `<div class="rw relic-rw"><span><b style="color:${TIERS[x.tier].c}">Relique : ${x.name}</b><br><small class="muted">${x.desc}</small></span><b>+${TIERS[x.tier].r}</b></div>`).join('')}
    ${r.extra.map(e => `<div class="rw"><span>${e.label}</span><b>+${e.reward}</b></div>`).join('')}</div>
    <div class="row"><button class="btn alt" data-map>Carte</button>${nxt && isOpen(nxt) ? '<button class="btn" data-next data-autofocus>Stage suivant</button>' : '<button class="btn" data-map data-autofocus>Continuer</button>'}</div></div>`, { lock: true });
  const fx = $('#cp-fx', o), px = Math.max(2, Math.floor(size / n)), shiny = S.caught[r.id].shiny;
  const mk = (cls, opt) => { const c = monCanvas(r.id, px * n, opt); c.classList.add(cls); fx.append(c); };
  mk('sil', { sil: SIL }); mk('col', { shiny, evo: false });
  o.querySelectorAll('[data-map]').forEach(b => b.onclick = () => go('map'));
  const nb = o.querySelector('[data-next]'); if (nb) nb.onclick = () => stageModal(nxt);
  if (r.rareNew) setTimeout(() => toast('Un monstre rare est apparu ! Rendez-vous dans Défis.'), 900);
  if (r.unlockHint >= 0) toast(`${ZONES[r.unlockHint].name} peut être débloquée.`);
}

/* ---------- démarrage ---------- */
buildTabs();
$('#b-set').innerHTML = I.gear;
$('#b-set').onclick = () => settingsModal();
window.addEventListener('keydown', e => { if (e.key === 'Escape' && modalEl && !modalLock) closeModal(); });
go('map');
})();
