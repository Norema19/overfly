/* ---- A flow as a picture, to put in a document or a pull request. It is not taken from the screen: the flow is copied word by word into a small
   drawing of its own, with nothing in it but what its writer wrote for people (names, what a part or a step does, areas, answers). So the code,
   the names of files and functions, the lines and the conditions are not left out of the picture, they never come into it. That drawing is laid
   out and painted by the same functions as on the map. What they paint is written down in a list first, and the list becomes a PNG or an SVG. ---- */
let shot = null;                                       /* while a picture is made: the room it has. room() asks for it */
/* Paper is white, so all colours are darker there. They have the names of TONES. */
const PAPER = {bg: '#ffffff', field: '#ffffff', tile: '#ffffff', card: '#ffffff', line: '#d8d0c6', ink: '#1d1712', soft: '#5a5047', dim: '#71675d', faint: '#cfc7bd', hue: '#a05c00', red: '#c02638', k: '#7a4a12', s: '#4f5a24', c: '#6b6157', n: '#94452a', d: '#000000', p: '#3a332c', l: '#7a4600', back: '#3d6b4a', turn: '#ad3568', sIn: '#0f66b3', sKeep: '#6a3fc4', sQueue: '#5c6b00', sOut: '#00766a'};
/* The answers of a decision in a flow. Overfly gives some of them itself, such as "yes" or "each". The names of cases are always taken from the code,
   also when they read like a word, such as `Allow`, and only get a number. The conditions of other drawings are words of the writer, and there only
   what looks like a piece of code gets one. */
const OWNWHEN = {if: /^(yes|no)$/i, cases: /^else$/, try: /^(works|fails)$/, loop: /^(each|done)$/, call: /^done$/};
const plainWord = s => /^["'`]?[\p{L}\p{N}][\p{L}\p{N} ,?!%+-]*["'`]?$/u.test(s);
/* The frames of a sequence without what stands in the code: which ones belong together is kept as numbers, and of a condition only that there is one,
   or the words that the writer gave it. */
function framesOnly(steps) {
  const nos = new Map(), no = v => { if (v === undefined || v === null || v === '') return ''; if (!nos.has(v)) nos.set(v, '#' + nos.size); return nos.get(v); }, kinds = /^(if|case|fails|loop|together|later|maybe)$/;
  return steps.map(s => ({under: Number.isInteger(s.under) ? s.under : undefined, async: !!s.async, open: Array.isArray(s.open) ? s.open.filter(Number.isInteger) : null, round: Array.isArray(s.round) ? s.round.filter(Number.isInteger) : null, gated: !!(s.past || []).length, frames: (s.frames || []).map(f => ({kind: kinds.test(f.kind) ? f.kind : 'maybe', key: no(f.key), arm: no(f.arm), when: /^(yes|no)$/.test(f.when) ? f.when : no(f.when), text: no(f.text), before: (f.before || []).map(no), words: f.words || '', stops: !!f.stops}))}));
}
/* The flow with only the words of its writer. Each field is named here, so what is added to a flow later stays out until someone puts it in. */
function wordsOnly(d) {
  const cases = new Map(), told = /^(states|sequence|sketch)$/.test(d.type), hows = new Map(d.parts.map(p => [p.id, p.logic && p.logic.how])), own = s => told ? plainWord(s.when) : Object.hasOwn(OWNWHEN, hows.get(s.from)) && OWNWHEN[hows.get(s.from)].test(s.when);
  /* The same case has the same number on every step that leaves for it. */
  const when = s => { if (!s.when) return ''; if (own(s)) return s.when.replace(/["'`]/g, ''); if (!cases.has(s.from)) cases.set(s.from, []); const l = cases.get(s.from); if (!l.includes(s.when)) l.push(s.when); return 'case ' + (l.indexOf(s.when) + 1); }, all = new Map((d.type === 'sketch' ? M.sketches || [] : flowsHere()).map(o => [o.key, o]));
  const parts = d.parts.map(p => { const sub = p.flow && all.get(p.flow); return {id: p.id, name: p.name, say: p.say || '', area: p.area || '', kind: p.kind || '', last: !!p.last, idea: !!p.idea, ...(ofTime(p) ? {when: p.when, by: p.by || 'time'} : {}), ids: [], tables: [], gone: p.gone.length ? [''] : [], ...(p.logic ? {logic: {how: p.logic.how === 'fails' ? 'fails' : ''}} : {}), ...(sub && sub.parts.length ? {sub: {type: sub.type, parts: sub.parts.map(q => ({kind: q.kind})), steps: sub.steps.map(() => 0)}} : {})}; });
  /* Where a person put the parts: two numbers for each. */
  const layout = d.layout && Object.fromEntries(parts.filter(p => d.layout[p.id]).map(p => [p.id, d.layout[p.id].map(Number)]));
  const seq = isSeq(d) ? framesOnly(d.steps) : null; if (seq) d.parts.forEach((p, i) => { parts[i].busy = !!p.ids.length && !p.ids.every(id => /^table /.test(id)); });
  return {type: d.type, ...(isTime(d) ? {form: 'timeline', zone: d.zone || ''} : {}), title: d.title, about: d.about || '', areas: [...d.areas || []], parts, ...(layout ? {layout} : {}), ...(seq ? {bare: true} : {}), steps: d.steps.map((s, i) => ({...(seq ? seq[i] : {}), from: s.from, to: s.to, say: s.say || '', when: when(s), later: !!s.later, refused: !!s.refused, how: /^(answer|round|enter)$/.test(s.how) ? s.how : ''}))};
}

/* ---- Writing down what is painted, by everything that paints on the map ---- */
class Inked {
  constructor(real) { Object.assign(this, {real, list: [], way: '', at: [1, 0, 0], kept: [], dash: [], fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, font: '', lineCap: 'butt', lineJoin: 'miter'}); }
  save() { const {at, dash, fillStyle, strokeStyle, lineWidth, globalAlpha, font, lineCap, lineJoin} = this; this.kept.push({at, dash, fillStyle, strokeStyle, lineWidth, globalAlpha, font, lineCap, lineJoin}); }
  restore() { Object.assign(this, this.kept.pop()); }
  translate(x, y) { const [z, a, b] = this.at; this.at = [z, a + x * z, b + y * z]; } scale(v) { const [z, a, b] = this.at; this.at = [z * v, a, b]; }
  put(...v) { this.way += v.map(x => typeof x === 'number' ? +x.toFixed(2) : x).join(' ') + ' '; }
  beginPath() { this.way = ''; } moveTo(x, y) { this.put('M', x, y); } lineTo(x, y) { this.put('L', x, y); } bezierCurveTo(...v) { this.put('C', ...v); } closePath() { this.put('Z'); }
  arc(x, y, r) { this.put('M', x - r, y, 'A', r, r, 0, 1, 1, x + r, y, 'A', r, r, 0, 1, 1, x - r, y, 'Z'); }   /* only whole circles are drawn here */
  rect(x, y, w, h) { this.put('M', x, y, 'H', x + w, 'V', y + h, 'H', x, 'Z'); }
  roundRect(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); if (r < .05) return this.rect(x, y, w, h); const a = ['A', r, r, 0, 0, 1]; this.put('M', x + r, y, 'H', x + w - r, ...a, x + w, y + r, 'V', y + h - r, ...a, x + w - r, y + h, 'H', x + r, ...a, x, y + h - r, 'V', y + r, ...a, x + r, y, 'Z'); }
  fill() { this.list.push({way: this.way, at: this.at, fill: this.fillStyle, alpha: this.globalAlpha}); }
  stroke(sign) { let way = this.way; if (sign) { way = DRAWN[Object.keys(glyphs).find(t => glyphs[t] === sign)]; } this.list.push({way, at: this.at, stroke: this.strokeStyle, wide: this.lineWidth, dash: this.dash, cap: this.lineCap, join: this.lineJoin, alpha: this.globalAlpha}); }
  fillRect(x, y, w, h) { const way = this.way; this.beginPath(); this.rect(x, y, w, h); this.fill(); this.way = way; } strokeRect(x, y, w, h) { const way = this.way; this.beginPath(); this.rect(x, y, w, h); this.stroke(); this.way = way; }
  setLineDash(l) { this.dash = l; } fillText(s, x, y) { this.list.push({text: s, x, y, font: this.font, wide: this.measureText(s).width, fill: this.fillStyle, alpha: this.globalAlpha, halo: this.halo}); }
  measureText(s) { this.real.font = this.font; return this.real.measureText(s); }
}

/* ---- Laying it out ---- */
/* A flow in a frame of `w` by `h`: a place on the map like any other, but with none of the code under it. */
function flowFrame(d, w, h) {
  /* Places that a person gave stay as they are, on a page of that shape. */
  const own = handSpots(d), span = own && handSpan(d, own); if (own) { w = (span.x1 - span.x0) * 200; h = (span.y1 - span.y0) * 200 / ASPECT + (d.parts.some(p => p.area) ? w * .034 : 0); }
  const L = {id: '', x: 0, y: 0, w, h, head: 0, kind: 'project', page: true, inflow: d, upright: h > w * 1.1, sys: [], pairs: [], zones: [], lvl: {parts: new Map(), at: []}};
  L.kids = d.parts.map((p, seq) => ({id: p.id, seq, part: p, parent: L, kids: [], sys: [], kind: 'file', nativeKind: p.logic ? 'logic' : '', inflow: p.sub, name: p.name})); L.all = L.kids; for (const n of L.kids) L.lvl.parts.set(n.part.id, n);
  [L.cols, L.rows] = own ? handPlace(L, own, w, h, 1) : flowPlace(L, w, h); for (const n of L.kids) { n.x = n.rx; n.y = n.ry; } return own ? L : evenOut(L);
}
/* A sequence on a page: columns and rows of one size, so that it is as long as it has messages. */
function seqFrame(d) {
  const page = {cw: 218, hh: 96, rh: 46}, w = page.cw * d.parts.length, h = page.hh * 1.12 + page.rh * seqRows(d).high, L = {id: '', x: 0, y: 0, w, h, head: 0, kind: 'project', inflow: d, sys: [], pairs: [], zones: [], lvl: {parts: new Map(), at: [], short: []}};
  L.all = L.kids = d.parts.map((p, seq) => ({id: p.id, seq, part: p, parent: L, kids: [], sys: [], kind: 'file', nativeKind: '', inflow: p.sub, name: p.name})); for (const n of L.kids) L.lvl.parts.set(n.part.id, n);
  seqPlace(L, w, h, page); for (const n of L.kids) { n.x = n.rx; n.y = n.ry; } return L;
}
/* What the drawing of a sequence cannot show and nobody should miss: an order that the code leaves open, and an end before a message. */
function seqTold(d) {
  const no = l => stepsNo(l).replace('step', 'message'), gated = d.steps.flatMap((s, i) => s.gated ? [i] : []), out = [];
  const rows = gated.filter(i => !gated.includes(i - 1)).map(a => { let b = a; while (gated.includes(b + 1)) b++; return a === b ? a + 1 : b === a + 1 ? `${a + 1}, ${b + 1}` : `${a + 1} to ${b + 1}`; });
  d.steps.forEach((s, i) => { if (s.open) out.push([String(i + 1), 'The code does not say whether this comes before or after ' + (s.open.length ? no(s.open) : 'the others') + '.', P.turn]); else if (s.round) out.push([String(i + 1), 'In one round of the loop this comes after ' + no(s.round) + '. A round can leave that out, so this can also run first.', P.turn]); });
  if (gated.length) out.push(['', 'Message' + (gated.length > 1 ? 's ' : ' ') + rows.join(', ').replace(/, ([^,]+)$/, ' and $1') + ' only ' + (gated.length > 1 ? 'come' : 'comes') + ' when nothing has ended it before.', P.soft]); return out;
}
/* On a screen the parts spread over the window. On a page they stand as far apart as the words between them need, and no further. */
function evenOut(L) {
  const unit = Math.max(...L.kids.map(n => n.w / partSize(n.part)[0])), tall = L.zones.length ? L.w * .034 : 0;
  for (const [at, size, least, most] of [['x', 'w', .56, .8], ['y', 'h', .32, .42]]) {
    const other = at === 'x' ? ['y', 'h'] : ['x', 'w'], needs = [], mid1 = n => n[at] + n[size] / 2, beside = (a, b) => a[other[0]] < b[other[0]] + b[other[1]] && b[other[0]] < a[other[0]] + a[other[1]];
    for (const a of L.kids) { for (const b of L.kids) { const d = mid1(b) - mid1(a), half = (a[size] + b[size]) / 2; if (d > half * (beside(a, b) ? .5 : .9)) needs.push(gap => (half + gap * unit + (at === 'y' && a.part.area !== b.part.area ? tall : 0)) / d); } if (at === 'y') for (const z of L.zones) if (a.y > z.y && a.y < z.y + z.h) needs.push(() => (tall * 1.4 + a.h / 2) / (mid1(a) - z.y)); }
    if (!needs.length) continue; const f = Math.max(Math.max(...needs.map(f => f(least))), Math.min(1, Math.max(...needs.map(f => f(most))))); for (const n of L.kids) n[at] = mid1(n) * f - n[size] / 2; for (const z of L.zones) { z[at] *= f; z[size] *= f; } L[size] *= f;
  } return L;
}
/* The edges of what is painted, in a flow without areas. With areas their whole width counts. */
function inkEdges(L, extra) { const xs = [], ys = []; for (const q of extra) { xs.push(q.x, q.x + q.w); ys.push(q.y, q.y + q.h); } if (L.zones.length) { xs.push(sx(0), sx(L.w)); ys.push(...L.zones.map(z => sy(z.y))); } return {x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys)}; }
const PICW = 196, PICPAD = 28;                         /* how wide a part is in the picture, and the room around everything */
/* Everything painted for a flow, as a list. Nothing of the map changes: what the drawing functions look at is put back. */
function inked(d, {light, titled}) {
  const was = {g, W, H, k, cx, cy, P, ASPECT, root, mask, hot, sel, lens, mouse, dives, fly, overRow, moving, changing}, clean = wordsOnly(d), pen = new Inked(g), G = g;
  try {
    g = pen; if (light) P = {...TONES.print, ...PAPER}; else if (LIGHTS.has(P)) P = TONES.warm; ASPECT = 1.36; hot = sel = lens = mouse = fly = overRow = null; dives = []; cx = cy = 0; let best = null;
    /* The shape in which the parts are largest for the width of a page. */
    if (isTime(clean)) best = {L: timeFrame(clean), unit: PICW}; else if (isSeq(clean)) best = {L: seqFrame(clean), unit: PICW}; else for (const form of [2.6, 2.1, 1.7, 1.4, 1.15, .95, .88, .75]) { const L = flowFrame(clean, 1000, 1000 / form), unit = Math.max(...L.kids.map(n => n.w / partSize(n.part)[0])), xs = L.kids.flatMap(n => [n.x, n.x + n.w]), ys = L.kids.flatMap(n => [n.y, n.y + n.h]), w = L.zones.length ? L.w : Math.max(...xs) - Math.min(...xs) + unit * .3, h = Math.max(...ys) - Math.min(...ys), v = unit / Math.max(w, h * .95); if (!best || v > best.v * 1.04) best = {L, unit, v}; }
    const {L, unit} = best; k = PICW / unit; W = L.w * k; H = L.h * k; cx = L.w / 2; cy = L.h / 2; shot = {l: -40, r: -40, t: -40, b: -40}; root = L; mask = {d: clean, lv: L, root: L, step: -1, on: false, clock: 0, laps: 9, born: 0, seen: [], near: null, lit: new Set(), core: new Set(), nos: new Map(), marks: new Map()};
    const short1 = new Map(), told = [];
    /* As on the map: areas, wires, parts, words. A part that has more to say than fits is remembered. */
    const names = L.zones.map(z => () => { const x = sx(z.x), y = sy(z.y), w = z.w * k, px = clamp(L.w * k * .012, 11, 15); g.globalAlpha = 1; g.fillStyle = P.line; g.fillRect(x, y + 1.5, w, 1); g.fillStyle = P.hue; g.fillRect(x, y + 1, Math.min(w, 26), 2); const s = clip(z.name, BOLD, px, w * .8), hy = y + L.w * k * .019; g.fillStyle = P.bg; g.fillRect(x - 4, hy - px * .62, textW(s, BOLD) * px + 8, px * 1.24); g.fillStyle = P.soft; put(s, x, hy, px, BOLD); });
    drawFlow(L, 1); for (const f of names) f();
    for (const n of L.kids) { const q = rest(n), from = pen.list.length; g.globalAlpha = 1; if (ownShape(n.part)) partGround(n, q, false); else { g.fillStyle = P.tile; g.fillRect(q.x, q.y, q.w, q.h); g.strokeStyle = light ? P.dim : P.line; g.lineWidth = 1; g.strokeRect(q.x, q.y, q.w, q.h); g.fillStyle = P.hue; } g.globalAlpha = 1; partTile(n, q, 1); if (pen.list.slice(from).some(o => /…$/.test(o.text || ''))) short1.set(n, true); }
    flowTop(L); const said = L.lvl.said || {list: [], tags: []}, shown1 = new Map(said.list.map(e => [e.l.i, e]));
    if (!isTime(clean)) clean.steps.forEach((s, i) => { const e = shown1.get(i), says = [s.when && s.say ? upper(s.when) + ': ' : '', stepSays(s)].join(''); if (says && (!e || e.cut)) told.push([String(i + 1), says, stepHue(s)]); }); if (isSeq(clean)) { told.push(...seqTold(clean)); for (const [word, says] of L.lvl.short) told.push(['', upper(word) + ': ' + says, P.turn]); } for (const n of short1.keys()) told.push(['', n.part.name + (n.part.say ? ': ' + n.part.say : ''), P.soft]);
    const ends = L.lvl.lines.flatMap(l => Array.from({length: 21}, (_, j) => { const [x, y] = along(l.way, j / 20); return {x: x - 3, y: y - 3, w: 6, h: 6}; })), E = inkEdges(L, [...L.kids.map(rest).map(q => ({x: q.x, y: q.y - 9, w: q.w + 9, h: q.h + 9})), ...(isSeq(clean) ? seqRows(clean).boxes.filter(b => b.at).map(({at: [a, b, c, e]}) => ({x: a, y: b, w: c - a, h: e - b})) : []), ...ends, ...(isTime(clean) ? [timeEdge(L)] : []), ...said.list.map(e => e.q), ...said.tags.map(e => e.q)]);
    /* Around it: the title above, and below it the words that had no room at their place. */
    const wide1 = Math.max(E.x1 - E.x0, 460), x0 = (E.x0 + E.x1 - wide1) / 2, line = (rows, x, y, px, face, high) => { for (const t of rows) { put(t, x, y + high / 2, px, face); y += high; } return y; }; let top = E.y0, low = E.y1; g.globalAlpha = 1;
    /* A drawing of an idea says so in the picture itself, whatever is chosen: once it is in a document, nothing else tells it from a proven one. */
    if (d.type === 'sketch') { const s = 'SKETCH, NOT PROVEN'; top -= 38; g.fillStyle = P.turn; g.fillRect(x0, top, textW(s, CODEB) * 12 + 22, 24); g.fillStyle = P.bg; put(s, x0 + 11, top + 12.5, 12, CODEB); }
    if (titled) { const name = onLines(clean.title, BOLD, 22, wide1, 3), about = clean.about ? onLines(clean.about, TEXT, 13.5, Math.min(wide1, 760), 9) : []; top -= 22 + name.length * 28 + about.length * 19; g.fillStyle = P.ink; const y = line(name, x0, top, 22, BOLD, 28); g.fillStyle = P.soft; line(about, x0, y + 2, 13.5, TEXT, 19); }
    if (told.length) { const cols = told.length > 3 && wide1 > 820 ? 2 : 1, cw = (wide1 - (cols - 1) * 30) / cols, each = Math.ceil(told.length / cols); let deep = low; for (let c = 0; c < cols; c++) { let y = low + 24; const x = x0 + c * (cw + 30); for (const [no, says, hue] of told.slice(c * each, (c + 1) * each)) { g.fillStyle = hue; if (no) put(no, x, y + 8.5, 12, CODEB); g.fillStyle = no ? P.ink : P.soft; y = line(onLines(says, TEXT, 12.5, cw - 24, 12), x + 24, y, 12.5, TEXT, 17) + 5; } deep = Math.max(deep, y); } low = deep - 5; }
    return {list: pen.list, x: x0 - PICPAD, y: top - PICPAD, w: Math.ceil(wide1 + 2 * PICPAD), h: Math.ceil(low - top + 2 * PICPAD), bg: P.bg, title: clean.title, words: pen.list.filter(o => o.text).map(o => o.text)};
  } finally { shot = null; ({W, H, k, cx, cy, P, ASPECT, root, mask, hot, sel, lens, mouse, dives, fly, overRow, moving, changing} = was); g = G; }
}

/* ---- From the list to a picture ---- */
function paintInk(pic, c, size) {
  c.width = Math.round(pic.w * size); c.height = Math.round(pic.h * size); const t = c.getContext('2d'); t.fillStyle = pic.bg; t.fillRect(0, 0, c.width, c.height); t.textBaseline = 'middle'; t.fontVariantLigatures = 'none';
  for (const o of pic.list) {
    t.setTransform(size, 0, 0, size, -pic.x * size, -pic.y * size); t.globalAlpha = o.alpha; if (o.text !== undefined) { t.fillStyle = o.fill; t.font = o.font; if (o.halo) { t.strokeStyle = o.halo; t.lineWidth = 5; t.lineJoin = 'round'; t.setLineDash([]); t.strokeText(o.text, o.x, o.y); } t.fillText(o.text, o.x, o.y); continue; }
    const [z, a, b] = o.at; t.transform(z, 0, 0, z, a, b); const way = new Path2D(o.way); if (o.fill) { t.fillStyle = o.fill; t.fill(way); } else { t.strokeStyle = o.stroke; t.lineWidth = o.wide; t.lineCap = o.cap; t.lineJoin = o.join; t.setLineDash(o.dash); t.stroke(way); }
  } return c;
}
/* Shapes and text only: no comments, no notes of the maker, nothing out of sight. A reader without our fonts takes its own, held to the same width. */
function svgInk(pic) {
  const esc1 = s => s.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';'), r = v => +v.toFixed(2), paint = (what, c, alpha) => { const m = /^#(\w{6})(\w\w)$/.exec(c); if (m) { c = '#' + m[1]; alpha *= parseInt(m[2], 16) / 255; } return ` ${what}="${c}"` + (alpha < .995 ? ` ${what}-opacity="${r(alpha)}"` : ''); };
  const out = pic.list.map(o => {
    if (o.text !== undefined) { const [, weight, px, face] = /^(\d+) ([\d.]+)px (.*)$/.exec(o.font); return `<text x="${r(o.x)}" y="${r(o.y + px * .34)}" font-family="${esc1(face.replace(/"/g, "'"))}" font-size="${+px}" font-weight="${weight}" textLength="${r(o.wide)}" lengthAdjust="spacingAndGlyphs"${paint('fill', o.fill, o.alpha)}${o.halo ? ` stroke="${o.halo}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"` : ''}>${esc1(o.text)}</text>`; }
    const [z, a, b] = o.at, at = z === 1 && !a && !b ? '' : ` transform="translate(${r(a)} ${r(b)}) scale(${+z.toFixed(4)})"`; return `<path d="${o.way.trim()}"${at}` + (o.fill ? paint('fill', o.fill, o.alpha) : ` fill="none"${paint('stroke', o.stroke, o.alpha)} stroke-width="${r(o.wide)}"` + (o.dash.length ? ` stroke-dasharray="${o.dash.map(r).join(' ')}"` : '') + (o.cap !== 'butt' ? ` stroke-linecap="${o.cap}" stroke-linejoin="${o.join}"` : '')) + '/>';
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r(pic.x)} ${r(pic.y)} ${pic.w} ${pic.h}" width="${pic.w}" height="${pic.h}" role="img"><title>${esc1(pic.title)}</title>\n<rect x="${r(pic.x)}" y="${r(pic.y)}" width="${pic.w}" height="${pic.h}" fill="${pic.bg}"/>\n${out.join('\n')}\n</svg>\n`;
}

/* ---- The box in which you look at it before you take it ---- */
const picSet = {light: true, titled: true};
function pictureOpen() {
  if (!mask) return; const d = mask.lv.inflow, box = $('picbox'), view = el('canvas', {}), say = el('p', {role: 'status'}); say.setAttribute('role', 'status'); let pic = null; const what = isTime(d) ? 'timeline' : isStates(d) ? 'drawing' : d.type || 'flow', left = (d.refused || []).length;
  const draw = () => { pic = inked(d, picSet); const size = Math.min(3, Math.max(1, 760 / pic.w) * (devicePixelRatio || 1)); paintInk(pic, view, size); view.style.aspectRatio = pic.w + ' / ' + pic.h; view.setAttribute('role', 'img'); view.setAttribute('aria-label', 'The picture: ' + pic.title); say.textContent = ''; };
  const name = ext => (d.title.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'flow') + ext, png = () => new Promise((yes, no) => paintInk(pic, document.createElement('canvas'), 2).toBlob(b => b ? yes(b) : no(new Error('too large')), 'image/png'));
  const save = (blob, file) => { const a = el('a', {href: URL.createObjectURL(blob), download: file}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); say.textContent = 'Saved as ' + file + '.'; };
  const b = (text, title1, go, main) => el('button', {type: 'button', textContent: text, title: title1, className: main ? 'go' : '', onclick: () => Promise.resolve().then(go).catch(() => { say.textContent = 'That did not work in this browser. Try another of the three.'; })});
  const tones = el('select', {ariaLabel: 'Background', onchange: () => { picSet.light = tones.value === 'light'; draw(); }}, ...[['light', 'Light'], ['dark', 'Dark']].map(([value, textContent]) => el('option', {value, textContent, selected: (value === 'light') === picSet.light}))), titled = el('input', {type: 'checkbox', checked: picSet.titled, onchange: () => { picSet.titled = titled.checked; draw(); }});
  box.replaceChildren(el('button', {className: 'x', ariaLabel: 'Close', title: 'Close (Escape)', textContent: '×', onclick: () => box.close()}), el('h2', {id: 'pich', textContent: 'Save as a picture'}),
    el('p', {textContent: `No code is in it, and no names of files or functions. All words in it are those of whoever wrote the ${what}, so read them before you share it.` + (isSeq(d) ? ' A condition that nobody gave words is only shown as a condition.' : wordsOnly(d).steps.some(s => /^case \d+$/.test(s.when)) ? ' Answers that are taken from the code only have a number, such as "case 1".' : '') + (left ? ` ${upper(words(left, stepWord(d)))} without proof in the code ${left > 1 ? 'are' : 'is'} not drawn.` : '')}),
    el('div', {className: 'view'}, view), el('div', {className: 'set'}, el('label', {}, 'Background', tones), el('label', {}, titled, 'With title')), say,
    el('div', {className: 'end'}, b('Save PNG', 'For documents, slides and pull requests', async () => save(await png(), name('.png')), true), b('Save SVG', 'Stays sharp at any size', () => save(new Blob([svgInk(pic)], {type: 'image/svg+xml'}), name('.svg'))), b('Copy', 'Copy the PNG, to paste it somewhere', async () => { await navigator.clipboard.write([new ClipboardItem({'image/png': png()})]); say.textContent = 'Copied.'; })));
  box.showModal(); draw(); box.querySelector('.go').focus(); if (document.fonts) document.fonts.ready.then(() => { if (box.open) draw(); });
}
$('picbox').addEventListener('close', () => { $('picbox').replaceChildren(); cv.focus({preventScroll: true}); }); $('picbox').addEventListener('keydown', e => e.stopPropagation());
