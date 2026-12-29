/* ---- A drawn flow: one process as a mask over the code. Only the parts that take part in it are on the map, placed in the order in which
   they come in, and each of them is still the real code: zoom in and it opens like anywhere else, with what belongs to the flow bright and
   the rest dimmed. The drawing itself is a file in the project, looked up in the code before the page is made: see diagrams.js.
   A part can hold a flow of its own. Then that flow is what you see when you zoom into it, and so on down to the code. Every place on the map
   that shows a flow is a level: n.inflow is its flow, and n.lvl keeps its parts (id to node), tracks, lines and words. The whole flow is the level
   `root`; mask.d is the flow at the top, mask.lv the level you are in, which is the one that plays. ---- */
let mask = null;                                   /* {d, lv, whole, was, old, step, on, clock, laps, born, seen, lit, core, nos, marks} */
let veil = null;                                   /* the picture of before, on its way out: {shot, t0} */
const RISE = 950, GOES = 900, stands = s => clamp(700 + 42 * stepSays(s).length, 1500, 3400), flowsHere = () => M && M.diagrams || [], onMask = () => !!mask && !!root && root === mask.root;
/* The logic of a process: where it splits, repeats, waits and ends. Each has a shape and a sign of its own, so that it is known before it is read. */
const LOGIC = {decision: ['Decision', 'M8 1.5 14.5 8 8 14.5 1.5 8Z'], loop: ['Loop', 'M13 8A5 5 0 1 1 11.2 4.2M11.4 1.6V4.6H8.4'], parallel: ['At the same time', 'M2 8H5M5 2.5V13.5M5 4H13.5M5 8H13.5M5 12H13.5'], wait: ['Wait', 'M4 2H12M4 14H12M5 2C5 6 11 10 11 14M11 2C11 6 5 10 5 14'], end: ['End', 'M4.5 4.5H11.5V11.5H4.5Z'], stop: ['End', 'M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5']};
for (const t in LOGIC) DRAWN['logic ' + t] = LOGIC[t][1];
const levelOf = n => { while (n && !n.inflow) n = n.parent; return n || root; }, levelOver = n => levelOf(n.parent), realId = n => n.real || n.id;
const partHue = p => p.logic ? p.kind === 'end' ? p.logic.how === 'fails' ? P.red : P.back : P.turn : SYS[p.kind] ? hueOf(p.kind) : P.hue, stepSays = s => s.say || (s.when ? upper(s.when) : '');
const partSign = p => p.logic ? 'logic ' + (p.kind === 'end' && p.logic.how === 'fails' ? 'stop' : p.kind) : p.kind;
/* The condition as the code has it, or the line of the loop, the wait or the end. */
const logicText = l => l.how === 'try' ? 'try … ' + l.text : (l.opposite ? 'not ' : '') + (l.text || (l.how === 'cases' ? 'the first that fits' : 'line ' + l.line));
/* How large a part is next to the others: what is only a turn in the road is smaller than a place where work is done. */
const partSize = p => p.kind === 'end' ? [.74, .44] : /^(loop|wait|parallel)$/.test(p.kind) ? [.86, .66] : [1, 1];

/* The map of one flow, in the form of any other map, so that all the rest works on it as it is. */
function maskData(all, d) {
  const kids = new Map(), at = new Map(); for (const n of all.nodes) { at.set(n.id, n); if (n.parent !== null) { if (!kids.has(n.parent)) kids.set(n.parent, []); kids.get(n.parent).push(n); } }
  const home = all.nodes.find(n => n.parent === null), nodes = [{...home, name: d.title, summary: d.about ? {text: d.about} : null, loc: 0, language: null, inflow: d}], keep = new Set(), used = new Set([home.id]);
  /* The same code can be in flows on several levels. Each place has a name of its own, and the links stay with the first. */
  const free = id => { let s = id; for (let i = 2; used.has(s); i++) s = id + ' (' + i + ')'; used.add(s); return s; };
  const take = (n, parent, more) => { const id = free(n.id); if (id === n.id) keep.add(id); nodes.push({...n, id, real: n.id, parent, ...more}); for (const c of kids.get(n.id) || []) take(c, id); };
  const table = (t, parent, more) => { nodes.push({id: free(t.id), real: t.id, kind: 'block', nativeKind: 'table', name: t.name, parent, path: t.line ? t.path : '', language: /\.sql$/i.test(t.path) ? 'sql' : /\.prisma$/i.test(t.path) ? 'prisma' : (at.get(t.path) || {}).language, range: t.line ? {startLine: t.line, endLine: t.end} : undefined, loc: t.line ? t.end - t.line + 1 : t.fields, size: words(t.fields, 'field'), summary: null, ...more}); };
  const flows = new Map((all.diagrams || []).map(o => [o.key, o])), levels = [{d, at: home.id, way: [d.key]}];
  for (const {d, at: here, way} of levels) for (const p of d.parts) {
    const sub = p.flow && !way.includes(p.flow) && way.length < 8 ? flows.get(p.flow) : null;
    if (sub && sub.parts.length) { const id = free('part ' + p.id); nodes.push({id, kind: 'folder', nativeKind: 'subflow', name: p.name, parent: here, path: '', language: null, loc: 0, size: words(sub.steps.length, 'step'), part: p, inflow: sub, says: partSays(d, p, []).concat([['Inside', sub.title]]), summary: {text: p.say || sub.about || sub.title}}); levels.push({d: sub, at: id, way: [...way, p.flow]}); continue; }
    const own = p.ids.map(id => at.get(id) || p.tables.find(t => t.id === id)).filter(Boolean), put = (x, parent, more) => at.has(x.id) ? take(x, parent, more) : table(x, parent, more), says = partSays(d, p, own), summary = p.say ? {text: p.say} : null;
    if (p.logic) { const l = p.logic; nodes.push({id: free('part ' + p.id), kind: 'block', nativeKind: 'logic', name: p.name, parent: here, path: l.path, language: (at.get(l.at) || {}).language, range: {startLine: l.line, endLine: Math.max(l.line, l.last)}, loc: l.last - l.line + 1, size: LOGIC[p.kind][0], part: p, says: partSays(d, p, []), summary: p.say ? {text: p.say} : null}); continue; }
    if (own.length === 1) put(own[0], here, {part: p, says, summary}); else { const id = free('part ' + p.id); nodes.push({id, kind: own.length ? 'folder' : 'block', nativeKind: own.length ? 'part' : p.kind || 'part', name: p.name, parent: here, path: '', language: null, loc: own.reduce((s, n) => s + (n.loc || n.end - n.line + 1 || 0), 0), size: own.length ? words(own.length, own.every(x => !at.has(x.id)) ? 'table' : 'piece') + (own.length > 1 ? '' : ' of code') : '', part: p, says, summary}); for (const x of own) put(x, id); }
  }
  return {...all, mask: true, nodes, edges: all.edges.filter(e => keep.has(e.from) && keep.has(e.to) && e.change !== 'removed'), systems: [], touches: [], reaches: [], outside: [], services: undefined, changes: undefined, model: all.model && {...all.model, stored: [], notes: []}};
}
/* A part put together for the flow, or a table: it has no links of its own to count and nothing to be compared with. */
const madeUp = n => !!mask && (/^(part|table|logic|subflow)$/.test(n.nativeKind) || !!n.part && !n.part.ids.length);
const bare = id => id.split('#').pop().split('/').pop();
function partSays(d, p, own) {
  const out = d.steps.map((s, i) => [s, i]).filter(([s]) => s.from === p.id || s.to === p.id).map(([s, i]) => ['Step ' + (i + 1), (s.when && s.say ? upper(s.when) + ': ' : '') + stepSays(s) + (s.from === s.to ? '' : s.from === p.id ? ' → ' + partOf1(d, s.to).name : ' ← ' + partOf1(d, s.from).name)]);
  if (p.logic) out.unshift([p.kind === 'decision' ? 'Asks' : 'Code', logicText(p.logic)], ['In', bare(p.logic.at) + ', line ' + p.logic.line]); else if (own.length) out.push(['Code', own.slice(0, 4).map(n => n.name || bare(n.id)).join(', ') + (own.length > 4 ? ' and more' : '')]); else if (p.system) out.push([p.kind === 'endpoint' ? 'Note' : 'Which', p.kind === 'endpoint' ? 'Comes from outside this project' : p.system]); for (const g of p.gone) out.push(['Gone', g + ' is no longer in the code']); return out;
}
const partOf1 = (d, id) => d.parts.find(p => p.id === id) || {name: id};
const partHolding = n => { while (n && !n.part) n = n.parent; return n; };

/* ---- Going in and out ---- */
/* Where the parts stand on the map right now, so that they can leave from there. */
function risesFrom(d) { const out = new Map(); for (const p of d.parts) for (const id of p.ids) { const n = N.get(id); if (!n) continue; const q = rest(shown(n)); out.set(p.id, {x: q.x, y: q.y, w: q.w, h: q.h}); break; } return out; }
function keepShot() { if (calm.matches || !cv.width) return; const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); veil = {shot: c, t0: performance.now()}; }
/* Under everything: what was there before fades away. */
function drawVeil() { if (!veil) return; const a = 1 - ease(0, 1, (now - veil.t0) / 700); if (a <= 0) return void (veil = null); g.globalAlpha = a; g.drawImage(veil.shot, 0, 0, W, H); g.globalAlpha = 1; changing = true; }
function maskOpen(d, still) {
  if (!d || !d.parts.length) return; if (act) stopFollow(); if (route) routeOff(); toolsShow(null); const from = !mask && !still ? risesFrom(d) : null, inn = mask, whole = inn ? inn.whole : M;
  const old = inn ? inn.old : new Map(nodes.map(n => [n.id, {raw: n.raw, level: n.level, peak: n.peak, hub: n.hub, fanin: n.fanin}])), was = inn ? inn.was : heldView(); if (!still) keepShot();
  mask = {d, lv: null, whole, was, old, from, seen: [], step: -1, on: false, clock: 0, laps: 0, born: still || calm.matches ? 0 : performance.now()}; listing = false; load(maskData(whole, d)); mask.root = root; maskFind();
  if (wide()) maskPanel(root); const v = fitAll(root); [cx, cy, k] = [v.x, v.y, v.k]; whole2(); mask.on = !still && !calm.matches && d.steps.length > 0; if (mask.on) maskMark(); quiet(); dirty();
}
const whole2 = () => { whole.k = fitAll(root).k; }, heldView = () => { const a = anchor({x: cx, y: cy, k}); return {...a, n: null, id: a.n.id}; };
/* Back to the whole map, where it was, or at `n`, a part of the flow. */
function maskClose(n, line) {
  if (!mask) return; const {whole: data, was} = mask, ids = n ? n.part && n.part.ids.length ? n.part.ids : [realId(n)] : []; keepShot(); mask = null; listing = false; for (const r of data.runs || []) delete r.calls; load(data);
  const a = {...was, n: N.get(was.id) || root}; regain(a); [cx, cy, k] = [a.v.x, a.v.y, a.v.k]; hold(); quiet(); const to = ids.map(id => N.get(id)).find(Boolean); if (to) go(to, line); showOns(); dirty(); return to || null;
}
/* Tools that need all of the code leave the flow first. */
const maskLeave = n => { if (!mask) return n; const to = n && n !== root ? n : null; return maskClose(to) || (n ? root : n); };
/* The same flow after the map was made anew. */
function maskAgain(was) { const d = flowsHere().find(d => d.key === was.key); if (!d || !d.parts.length) return; maskOpen(d, true); const a = {...was.view, n: N.get(was.view.id) || root}; regain(a); [cx, cy, k] = [a.v.x, a.v.y, a.v.k]; hold(); const L = N.get(was.lv); if (L && L.inflow) { maskLevel(L); if (wide()) maskPanel(L); } mask.step = Math.min(was.step, mask.lv.inflow.steps.length - 1); maskMark(); dirty(); }
/* Which nodes stand for the parts, which code belongs to the steps, and at which lines. */
function maskFind() {
  mask.lv ||= root; mask.core = new Set(); mask.lit = new Set(); mask.nos = new Map(); mask.marks = new Map();
  for (const L of nodes) if (L.inflow) {
    const all = [...L.kids], by = new Map(); for (let i = 0; i < all.length; i++) { const id = realId(all[i]); if (!by.has(id)) by.set(id, []); by.get(id).push(all[i]); all.push(...all[i].kids); }
    L.lvl = {parts: new Map(L.kids.map(n => [n.part.id, n])), at: []}; const find = (id, part) => { const l = by.get(id) || [], top = L.lvl.parts.get(part); return l.find(n => inside(n, top)) || l[0] || null; };
    /* The numbers of steps stand on code only at the level it is seen from: further out the same code has other numbers. */
    const on = (n, no) => { if (!n) return; mask.core.add(n); for (let p = n; p && p !== L; p = p.parent) { mask.lit.add(p); if (no && !p.part && levelOf(p) === L) { if (!mask.nos.has(p)) mask.nos.set(p, []); if (!mask.nos.get(p).includes(no)) mask.nos.get(p).push(no); } } };
    const mark = (n, line, i, into) => { if (!n || !line) return; if (!mask.marks.has(n.path)) mask.marks.set(n.path, new Map()); const by = mask.marks.get(n.path); if (!by.has(line)) by.set(line, []); by.get(line).push({L, i, into}); };
    for (const p of L.inflow.parts) if (p.logic) { const n = L.lvl.parts.get(p.id); if (n) { mask.core.add(n); for (let q = n; q; q = q.parent) mask.lit.add(q); } }
    L.inflow.steps.forEach((s, i) => { if (!s.at) return; const enter = s.how === 'enter', a = find(s.at, enter ? s.to : s.from), b = find(s.goal, s.to); L.lvl.at[i] = a; on(a, i + 1); on(b, i + 1); for (const v of s.via) on(find(v), 0); if (enter) return mark(b, s.line, i, true); if (/^(holds|reach|on|answer)$/.test(s.how)) return mark(a, s.line, i, false); mark(a, s.line, i, false); if (b && b.code && b.range) mark(b, b.range.startLine, i, true); });
  }
}
/* Another level is the one you are in: its steps play from the start. */
function maskLevel(L) { if (mask.lv === L) return false; mask.lv = L; mask.step = -1; mask.on = false; mask.clock = mask.laps = 0; return true; }
/* Into the flow of a part, at one of its steps. */
function maskInto(L, i = -1) { if (!L || !L.inflow) return; maskLevel(L); mask.on = false; mask.step = i; mask.clock = 0; hot = null; remember(); moveTo(fitAll(L)); if (wide()) maskPanel(L); else maskMark(); dirty(); }
/* How a part compares is said about the whole code, not about these few parts. */
function maskMeasure() { for (const n of nodes) Object.assign(n, mask.old.get(realId(n))); for (const n of nodes) if (n.part) n.hub = false; }
const maskDims = n => onMask() && !n.part && !act && (() => { const p = partHolding(n); if (!p || !mask.lit.has(p)) return false; if (mask.lit.has(n)) return false; for (let q = n.parent; q && q !== p; q = q.parent) if (mask.core.has(q)) return false; return !mask.core.has(p) || p.kind === 'folder'; })();

/* ---- Where the parts stand: a column for each area, from left to right, and in it those that come in first at the left and at the top. ---- */
function flowPlace(n, fw, fh) {
  const d = n.inflow, of = new Map(n.kids.map(c => [c.part.id, c])), first = new Map(), deep = new Map(), P0 = d.parts, area = p => p.area || '', by = new Map(P0.map(p => [p.id, p]));
  d.steps.forEach((s, i) => { for (const [id, from] of [[s.from, null], [s.to, s.from]]) if (!deep.has(id)) { first.set(id, i); deep.set(id, from && area(by.get(from)) === area(by.get(id)) ? deep.get(from) + 1 : 0); } }); for (const p of P0) if (!deep.has(p.id)) { deep.set(p.id, 0); first.set(p.id, 1e3); }
  const names = [...new Set([...d.areas, ''])].filter(a => P0.some(p => area(p) === a)), upright = fh > fw * 1.1, most = upright ? 7 : 5, sets = names.map(a => { const cols = []; for (const p of P0) if (area(p) === a) (cols[deep.get(p.id)] ||= []).push(p); return {a, cols: cols.filter(Boolean)}; });
  const withLogic = P0.some(p => p.logic);
  /* A long row of parts goes on in the next line, like text. */
  if (!withLogic) for (;;) { const all = sets.reduce((s, x) => s + x.cols.length, 0), big = sets.reduce((a, b) => b.cols.length > a.cols.length ? b : a); if (all <= most || big.cols.length < 3) break; big.fold = (big.fold || big.cols.length) - 1; const cols = [], flat = big.cols.flat().sort((a, b) => deep.get(a.id) - deep.get(b.id) || first.get(a.id) - first.get(b.id)); flat.forEach((p, i) => (cols[i % big.fold] ||= []).push(p)); big.cols = cols; }
  const cols = withLogic ? flowLanes(d, P0, names, area) : sets.flatMap(s => s.cols.map(list => ({s, list: s.fold ? list : list.sort((a, b) => first.get(a.id) - first.get(b.id))}))), C = cols.length, R = withLogic ? cols.high : Math.max(...cols.map(c => c.list.length)), tall = names.length > 1 || names[0] ? n.w * (upright ? .07 : .034) : 0;
  const cw = upright ? fw / R : fw / C, ch = upright ? (fh - tall * names.length) / C : (fh - tall) / R, w = Math.min(cw * (upright ? .78 : withLogic ? .62 : .56), ch * (upright ? .56 : withLogic ? .8 : .7) * ASPECT, fw * .3), h = w / ASPECT; let zone = 0, y0 = 0; n.zones = [];
  const starts1 = new Map(); cols.forEach(({s, list}, c) => {
    if (!starts1.has(s)) { starts1.set(s, c); if (upright) y0 += tall; if (tall && s.a) n.zones.push(upright ? {name: s.a, count: '', x: 0, y: y0 - tall + ch * c, w: fw, h: tall + (s.wide || s.cols.length) * ch, note: ''} : {name: s.a, count: '', x: c * cw + (c ? cw * .04 : 0), y: 0, w: (s.wide || s.cols.length) * cw - (c ? cw * .04 : 0), h: fh, note: ''}); zone++; }
    list.forEach((p, i) => { const q = of.get(p.id), v = cols.rows ? cols.rows.get(p.id) + .5 : (i + .5) + (R - list.length) / 2, [zw, zh] = partSize(p), W1 = w * zw, H1 = h * zh; q.w = W1; q.h = H1; q.slot = Math.min(cw, ch * 3.9); q.rx = (upright ? cw * v : cw * (c + .5)) - W1 / 2; q.ry = (upright ? y0 + ch * (c + .5) : tall + ch * v) - H1 / 2; });
  }); return upright ? [R, C] : [C, R];
}

/* A flow with decisions reads like a road: each part stands to the right of where it is reached from, the main way stays on one line, and what
   ends there or turns away goes to a line below or above. Areas stay in their order. Gives the columns, as the other layout does. */
function flowLanes(d, P0, names, area) {
  const by = new Map(P0.map(p => [p.id, p])), deep = new Map(), from = new Map(), away = new Map(), key = p => names.indexOf(area(p)); for (const s of d.steps) if (s.from !== s.to && by.has(s.from) && by.has(s.to)) { if (!deep.has(s.from)) deep.set(s.from, 0); if (!deep.has(s.to)) { deep.set(s.to, key(by.get(s.to)) === key(by.get(s.from)) ? deep.get(s.from) + 1 : 0); from.set(s.to, s.from); if (!away.has(s.from)) away.set(s.from, []); away.get(s.from).push(s.to); } } for (const p of P0) if (!deep.has(p.id)) deep.set(p.id, 0);
  const sets = names.map(a => { const cols = []; for (const p of P0) if (area(p) === a) (cols[deep.get(p.id)] ||= []).push(p); return {a, cols: cols.filter(Boolean)}; }), cols = sets.flatMap(s => s.cols.map(list => ({s, list}))), col = new Map(cols.flatMap((c, i) => c.list.map(p => [p.id, i]))), at = new Map(), taken = new Set(), free = (c, r) => !taken.has(c + ' ' + r);
  /* How much follows a part says which way is the main one. */
  const follows = (id, seen = new Set()) => { if (seen.has(id)) return 0; seen.add(id); return 1 + (away.get(id) || []).reduce((s, x) => s + follows(x, seen), 0); }, put = (id, want, first) => {
    if (at.has(id)) return; const c = col.get(id), tries = first ? [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5] : [1, -1, 2, -2, 3, -3, 4, -4, 5, -5]; let r = want; for (const t of tries) if (free(c, want + t)) { r = want + t; break; } while (!free(c, r)) r++; at.set(id, r); taken.add(c + ' ' + r);
    const next = [...away.get(id) || []].sort((a, b) => follows(b) - follows(a)); next.forEach((x, i) => put(x, r, i === 0 && by.get(x).kind !== 'end' || next.length === 1)); };
  for (const s of d.steps) if (!from.has(s.from)) put(s.from, 0, true); for (const p of P0) put(p.id, 0, true); const low = Math.min(...at.values()); for (const [id, r] of at) at.set(id, r - low); cols.rows = at; cols.high = Math.max(...at.values()) + 1; for (const c of cols) c.list.sort((a, b) => at.get(a.id) - at.get(b.id)); return cols;
}

/* ---- Drawing ---- */
const risen = () => !mask.born || calm.matches ? 1 : clamp((performance.now() - mask.born) / RISE, 0, 1);
function restPart(n) {
  const w = n.w * k, h = n.h * k, q = {x: sx(n.x), y: sy(n.y), w, h, s: 1, t: ease(300, 430, w)}, e = onMask() && n.parent === root ? ease(0, 1, risen()) : 1; if (e >= 1) return q; changing = true;
  const a = mask.from && mask.from.get(n.part.id) || {x: q.x + w * .4, y: q.y + h * .4, w: w * .2, h: h * .2}; return {...q, x: lerp(a.x, q.x, e), y: lerp(a.y, q.y, e), w: lerp(a.w, w, e), h: lerp(a.h, h, e)};
}
/* What comes in: the address, the command or the times, as the code has it. */
const ENTER1 = {endpoint: 1, command: 1, schedule: 1, event: 1, screen: 1, record: 1}, entered = (p, L) => { const all = [...new Set(L.inflow.steps.filter(s => s.how === 'enter' && s.from === p.id && s.detail).map(s => s.detail))]; return all.length > 1 ? words(all.length, p.kind) : all[0]; };
/* The outline of a part. `m` is 1 for its own shape and goes to 0 as it grows into a card, which is a plain box. */
function partShape(p, {x, y, w, h}, m) {
  const t = p.kind; g.beginPath(); if (m < .02) return g.rect(x, y, w, h); const round = r => g.roundRect ? g.roundRect(x, y, w, h, Math.min(r * m, w / 2, h / 2)) : g.rect(x, y, w, h);
  if (t === 'decision') { const a = w / 2 * m, b = h / 2 * m; g.moveTo(x + a, y); g.lineTo(x + w - a, y); g.lineTo(x + w, y + b); g.lineTo(x + w, y + h - b); g.lineTo(x + w - a, y + h); g.lineTo(x + a, y + h); g.lineTo(x, y + h - b); g.lineTo(x, y + b); return g.closePath(); }
  if (t === 'end') return round(h / 2); if (t === 'loop' || t === 'wait') return round(h * .28); if (ENTER1[t]) return round(h * .2); if (t === 'cache' || t === 'request' || t === 'email') return round(h * .1);
  if (t === 'database') { const e = h * .075 * m; g.moveTo(x, y + e); g.ellipse(x + w / 2, y + e, w / 2, e, 0, Math.PI, 0); g.lineTo(x + w, y + h - e); g.ellipse(x + w / 2, y + h - e, w / 2, e, 0, 0, Math.PI); return g.closePath(); }
  if (t === 'queue') { const e = w * .045 * m; g.moveTo(x + e, y); g.lineTo(x + w - e, y); g.ellipse(x + w - e, y + h / 2, e, h / 2, 0, -Math.PI / 2, Math.PI / 2); g.lineTo(x + e, y + h); g.ellipse(x + e, y + h / 2, e, h / 2, 0, Math.PI / 2, Math.PI * 1.5); return g.closePath(); }
  if (t === 'files') { const e = h * .2 * m; g.moveTo(x, y); g.lineTo(x + w - e, y); g.lineTo(x + w, y + e); g.lineTo(x + w, y + h); g.lineTo(x, y + h); return g.closePath(); } g.rect(x, y, w, h);
}
const ownShape = p => !!p.logic || /^(database|queue|files|cache|request|email)$/.test(p.kind) || !!ENTER1[p.kind];
/* The ground of a part in its own shape, and the few lines that belong to it. */
function partGround(n, q, on) {
  const p = n.part, m = 1 - ease(0, .5, Math.max(q.lens || 0, q.t || 0)), hue = partHue(p), {x, y, w, h} = q; partShape(p, q, m); g.fill(); g.shadowBlur = 0; g.strokeStyle = on || p.logic ? hue : hue + '88'; g.lineWidth = on ? 1.8 : 1.2; g.stroke(); if (m < .5) return; g.lineWidth = 1.2; g.strokeStyle = hue + '88'; g.beginPath();
  if (p.kind === 'database') g.ellipse(x + w / 2, y + h * .075, w / 2, h * .075, 0, 0, Math.PI); else if (p.kind === 'queue') g.ellipse(x + w - w * .045, y + h / 2, w * .045, h / 2, 0, Math.PI / 2, Math.PI * 1.5); else if (p.kind === 'files') { g.moveTo(x + w - h * .2, y); g.lineTo(x + w - h * .2, y + h * .2); g.lineTo(x + w, y + h * .2); } else if (p.kind === 'parallel') { const e = Math.min(5, w * .035); g.moveTo(x + e, y); g.lineTo(x + e, y + h); g.moveTo(x + w - e, y); g.lineTo(x + w - e, y + h); } g.stroke();
}
/* A wire ends at the shape and not at the box around it. `v` is where it comes in, `side` whether that is at the left or right. */
function meets(n, q, [x, y], side) {
  const p = n.part; if (!p || opened(n) > .5) return q; const mx = q.x + q.w / 2, my = q.y + q.h / 2, dx = Math.min(1, Math.abs(x - mx) / (q.w / 2)), dy = Math.min(1, Math.abs(y - my) / (q.h / 2)); let a = 1;
  if (p.kind === 'decision') a = 1 - (side ? dy : dx); else if (p.kind === 'end') { const r = q.h / 2, u = side ? dy * r : Math.max(0, Math.abs(x - mx) - (q.w / 2 - r)), c = r - Math.sqrt(Math.max(0, r * r - u * u)); a = 1 - c / (side ? q.w / 2 : r); }
  return side ? {x: mx - q.w / 2 * a, y: q.y, w: q.w * a, h: q.h} : {x: q.x, y: my - q.h / 2 * a, w: q.w, h: q.h * a};
}
function flowWay(l, pts) { const end = (n, e, m) => { const q = formNow(n); return meets(n, q, [sx(e[0]), sy(e[1])], Math.abs(e[1] - m[1]) < 1e-6 * n.h + 1e-9 || Math.abs(sy(e[1]) - sy(m[1])) < .05); }; return curves(pts, end(l.a, pts[0], pts[1]), end(l.b, pts[pts.length - 1], pts[pts.length - 2])); }
/* What stands in a decision, a loop, a wait or an end: its question or name in the middle, and under it how the code says it. */
function logicTile(n, q, a) {
  const p = n.part, hue = partHue(p), z = clamp(Math.min(q.w / (172 * partSize(p)[0]), q.h / (112 * partSize(p)[1])), .3, 1.5), D = p.kind === 'decision', mid = q.x + q.w / 2, px = (D ? 12.5 : 12.5) * z, sign = partSign(p); g.globalAlpha = a;
  if (q.w < 40) return mark3(sign, mid, q.y + q.h / 2, Math.min(q.w, q.h) * .5, hue); if (px < 6.2) return mark3(sign, mid, q.y + q.h / 2, 15 * z + 3, hue);
  const side = D ? 0 : 24 * z, wide1 = q.w * (D ? .62 : 1) - (D ? 0 : side + 18 * z), code = q.h > 40 && 9 * z >= 6.5 ? logicText(p.logic) : '', cp = 9 * z, name = onLines(p.name, BOLD, px, wide1, D ? 3 : p.kind === 'end' ? 2 : 2), deep = name.length * px * 1.18 + (code ? cp * 1.7 : 0); let y = q.y + q.h / 2 - deep / 2 + px * .6;
  if (D) mark3(sign, mid, q.y + q.h * .17, 10 * z, hue, Math.max(.8, 1.2 * z)); else mark3(sign, q.x + (p.kind === 'end' ? 15 : 17) * z, q.y + q.h / 2, 14 * z, hue, Math.max(.9, 1.4 * z));
  const at = D ? 0 : q.x + side + 7 * z, line = (s, face, size, room) => put(s, D ? mid - Math.min(room, textW(s, face) * size) / 2 : at, y, size, face, room); g.fillStyle = P.ink; for (const s of name) { line(s, BOLD, px, wide1); y += px * 1.18; }
  if (code) { y += cp * .35; const room = D ? Math.max(20, q.w * (1 - 2 * Math.abs(y - q.y - q.h / 2) / q.h) - 10 * z) : wide1; g.fillStyle = p.gone.length ? P.red : P.dim; line(clipMid(code, CODE, cp, room), CODE, cp, room); }
}
/* A text on a few lines, the last one cut when there is more. */
function onLines(s, face, size, wide, max) { const out = []; let l = ''; for (const t of s.split(' ')) { const v = l ? l + ' ' + t : t; if (l && textW(v, face) * size > wide) { out.push(l); l = t; } else l = v; } if (l) out.push(l); if (out.length > max) { out.length = max; out[max - 1] = clip(out[max - 1] + ' …', face, size, wide); } return out; }
/* A part of the flow: its name for people, what it does here, and which code that is. */
function partTile(n, q, a) {
  if (n.part.logic) return logicTile(n, q, a);
  const p = n.part, L = levelOver(n), hue = p.gone.length && !p.ids.length ? P.red : partHue(p), z = clamp(Math.min(q.w / 172, q.h / 112), .3, 1.5), pad = 11 * z, x = q.x + pad, w = q.w - 2 * pad; g.globalAlpha = a;
  /* A part with a flow in it looks like the first of a few sheets. */
  if (n.inflow) { g.strokeStyle = n === hot ? P.hue : P.dim; g.lineWidth = 1; for (const i of [1, 2]) { const o = 4.5 * z * i; g.globalAlpha = a * (i === 1 ? .9 : .5); g.beginPath(); g.moveTo(q.x + o, q.y - o); g.lineTo(q.x + q.w + o, q.y - o); g.lineTo(q.x + q.w + o, q.y + q.h - o); g.stroke(); } g.globalAlpha = a; }
  if (!ownShape(p)) { g.fillStyle = hue; g.fillRect(q.x, q.y, Math.max(1.5, 3 * z), q.h); }
  if (q.w < 46) return; const px = 14.5 * z; let y = q.y + pad + px * .55 + (p.kind === 'database' ? q.h * .1 : 0); const small = px < 7.5, sign = p.kind ? 17 * z : 0; if (sign) mark3(p.kind, q.x + q.w - pad - sign * .5, y, sign, hue, Math.max(.9, 1.3 * z)); else if (n.kids.length || n.code) expand(q.x + q.w - pad - 4 * z, y, 4 * z, n === hot ? P.hue : P.dim);
  g.fillStyle = P.ink; const name = small ? [clip(p.name, BOLD, 7.5, q.w - 10)] : onLines(p.name, BOLD, px, w - 20 * z, 2); for (const s of name) { put(s, x, y, small ? 7.5 : px, BOLD, w); y += px * 1.2; } if (small) return;
  const code = n.inflow ? 'flow, ' + words(n.inflow.steps.length, 'step') : p.gone.length ? 'no longer in the code' : p.tables.length === p.ids.length && p.ids.length ? words(p.ids.length, 'table') : p.ids.length > 1 ? words(p.ids.length, 'piece') + ' of code' : p.ids.length ? bare(p.ids[0]) + (n.kind === 'file' || n.kind === 'folder' ? '' : ' in ' + n.path.split('/').slice(-2).join('/')) : ENTER1[p.kind] ? (entered(p, L) || p.system) : p.system, cp = 10 * z, sp = 11.8 * z, end = q.y + q.h - pad - (code ? cp * 1.5 : 0); y += 3 * z;
  g.fillStyle = P.soft; for (const s of !p.say ? [] : onLines(p.say, TEXT, sp, w, Math.max(0, Math.floor((end - y + sp * .75) / (sp * 1.3))))) { put(s, x, y, sp, TEXT, w); y += sp * 1.3; }
  if (code) { g.fillStyle = p.gone.length ? P.red : P.dim; put(clipMid(code, CODE, cp, w), x, q.y + q.h - pad - cp * .35 - (p.kind === 'database' ? q.h * .04 : 0), cp, CODE); }
}
/* The ways of the steps, in world measure. Between two columns that stand next to each other each step has its own place at both ends and its own
   track, in an order in which none has to cross another. The few that go further find their way round the parts like all other wires. */
function flowTracks(n) {
  const L = n.inflow.steps.map((s, i) => ({s, i, a: n.lvl.parts.get(s.from), b: n.lvl.parts.get(s.to)})).filter(l => l.a && l.b), key = [n.x, n.w, n.kids[0].w, n.kids[0].x].join(); if (n.lvl.tracks && n.lvl.tracks.key === key) return n.lvl.tracks;
  const mx = c => c.x + c.w / 2, near = n.w / 500, xs = []; for (const x of n.kids.map(mx).sort((a, b) => a - b)) if (!xs.length || x - xs[xs.length - 1] > near) xs.push(x); const col = c => xs.findIndex(x => Math.abs(x - mx(c)) <= near), broad = xs.map(x => Math.max(...n.kids.filter(c => Math.abs(mx(c) - x) <= near).map(c => c.w))), my = c => c.y + c.h / 2, ends = new Map(), upright = n.h > n.w * 1.1, put = (c, side, l, far) => { const id = c.seq + side; if (!ends.has(id)) ends.set(id, {c, list: []}); ends.get(id).list.push({l, far, first: l.a === c}); };
  const between = l => n.kids.some(c => c !== l.a && c !== l.b && col(c) === col(l.a) && my(c) > Math.min(my(l.a), my(l.b)) && my(c) < Math.max(my(l.a), my(l.b)));
  for (const l of L) if (l.a === l.b) l.by = 'own'; else { const d = col(l.b) - col(l.a); l.by = upright ? null : Math.abs(d) === 1 ? 'side' : d === 0 ? between(l) ? 'loop' : 'down' : null; if (l.by === 'side') { put(l.a, d > 0 ? 'r' : 'l', l, my(l.b)); put(l.b, d > 0 ? 'l' : 'r', l, my(l.a)); } else if (l.by === 'loop') { put(l.a, 'r', l, my(l.b)); put(l.b, 'r', l, my(l.a)); } else if (l.by === 'down') { const low = my(l.b) > my(l.a); put(l.a, low ? 'b' : 't', l, l.i); put(l.b, low ? 't' : 'b', l, l.i); } }
  for (const [id, {c, list}] of ends) { const flat = /[bt]$/.test(id); list.sort((a, b) => a.far - b.far || a.l.i - b.l.i); list.forEach((e, j) => { const f = (j + 1) / (list.length + 1); e.l[e.first ? 'p' : 'q'] = flat ? [c.x + c.w * f, /b$/.test(id) ? c.y + c.h : c.y] : [/r$/.test(id) ? c.x + c.w : c.x, c.y + c.h * f]; e.l[e.first ? 'pn' : 'qn'] = list.length; }); }
  /* A step that can go straight does. */
  for (const l of L) if (l.by === 'side') { const fits = (c, y) => { const e = c.part && c.part.kind === 'decision' ? .42 : .14; return y > c.y + c.h * e && y < c.y + c.h * (1 - e); }; if (l.qn === 1 && fits(l.b, l.p[1])) l.q[1] = l.p[1]; else if (l.pn === 1 && fits(l.a, l.q[1])) l.p[1] = l.q[1]; }
  const lanes = new Map(); for (const l of L) if (l.by === 'side' && Math.abs(l.p[1] - l.q[1]) > .01) { const right1 = l.p[0] < l.q[0], [A, B] = right1 ? [l.p, l.q] : [l.q, l.p], up1 = B[1] < A[1], id = Math.min(col(l.a), col(l.b)) + (up1 ? 'u' : 'd'); if (!lanes.has(id)) lanes.set(id, []); { const c0 = Math.min(col(l.a), col(l.b)); lanes.get(id).push({l, y: up1 ? A[1] : -A[1], x0: xs[c0] + broad[c0] / 2, x1: xs[c0 + 1] - broad[c0 + 1] / 2}); } }
  for (const list of lanes.values()) { list.sort((a, b) => a.y - b.y); list.forEach((e, j) => e.l.x = lerp(e.x0, e.x1, list.length === 1 ? .5 : .34 + .32 * j / (list.length - 1))); }
  const unit = Math.max(...broad), gap = xs.length > 1 ? xs[1] - xs[0] - unit : unit * .5; for (const l of L) l.pts = l.by === 'side' ? l.x === undefined ? [l.p, l.q] : [l.p, [l.x, l.p[1]], [l.x, l.q[1]], l.q] : l.by === 'loop' ? [l.p, [l.p[0] + gap * .3, l.p[1]], [l.p[0] + gap * .3, l.q[1]], l.q] : l.by === 'down' ? Math.abs(l.p[0] - l.q[0]) < .01 ? [l.p, l.q] : [l.p, [l.p[0], (l.p[1] + l.q[1]) / 2], [l.q[0], (l.p[1] + l.q[1]) / 2], l.q] : null;
  /* A step inside one part is a small loop on top of it. */
  for (const c of n.kids) { const own = L.filter(l => l.by === 'own' && l.a === c), wide1 = Math.min(c.w * .2, c.w * .8 / (own.length || 1) * .6), up1 = Math.min(c.h * .2, gap * .3); own.forEach((l, j) => { const x = c.x + c.w * (.9 - .8 * (own.length - j - .5) / Math.max(own.length, 3)); l.pts = [[x - wide1 / 2, c.y], [x - wide1 / 2, c.y - up1], [x + wide1 / 2, c.y - up1], [x + wide1 / 2, c.y]]; }); }
  L.key = key; L.gap = gap; L.unit = unit; return n.lvl.tracks = L;
}
/* Which steps are bright: the one that plays, those of the part you point at, or all. */
function stepOn(s, i, L) { if (mask.near) return mask.near.L === L && mask.near.i === i; let h = lit() && partHolding(lit()); while (h && levelOver(h) !== L) h = partHolding(h.parent); return h ? s.from === h.part.id || s.to === h.part.id : mask.lv !== L || mask.step < 0 || mask.step === i; }
function drawFlow(n, a) {
  n.lvl.lines = []; if (!mask.seen.includes(n)) mask.seen.push(n); if (n === root && risen() < 1) return; a *= n === root && mask.born ? ease(RISE, RISE + 450, performance.now() - mask.born) : 1; if (a < 1 && n === root) changing = true;
  const all = flowTracks(n), far = all.filter(l => !l.pts), found = far.length ? ways(n, 'flow', () => far.map(l => ({...l, net: 'f' + l.i, first: true}))) : [];
  for (const l of all) { const pts = l.pts || (found.find(r => r.link.i === l.i) || {}).pts; if (pts) n.lvl.lines.push({s: l.s, i: l.i, on: stepOn(l.s, l.i, n), way: flowWay(l, pts)}); }
  for (const l of [...n.lvl.lines].sort((x, y) => x.on - y.on)) { const now1 = mask.lv === n && mask.step === l.i || !!mask.near && l.on; g.globalAlpha = a * (l.on ? 1 : .22); g.strokeStyle = g.fillStyle = l.s.how === 'answer' ? P.back : P.hue; g.lineWidth = now1 ? 3 : 1.7; g.beginPath(); trace(l.way); g.stroke(); tip(l.way, now1 ? 5.5 : 4.5); }
}
/* A number, as it stands on a wire, in the list and in the code. */
function stepNo(i, x, y, r, hue) { g.fillStyle = hue; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#0a0806'; const s = String(i + 1), px = r * 1.15; put(s, x - textW(s, CODEB) * px / 2, y + .5, px, CODEB); }
/* Where the words of each step stand. The number is on its own wire, and the words are beside it: above a wire that lies, next to one that stands. They are
   there to be read after the parts, so they are smaller than what a part says, on two lines at most and without a box. All of it shows for the step that
   plays and the one you point at. Parts too small to say something have no words around them either: then the numbers are enough. */
function flowWords(n, lines, px, R, hit, used) {
  const free = n.lvl.tracks.gap * k, points = new Map(lines.map(l => [l, Array.from({length: 41}, (_, j) => along(l.way, j / 40))])), out = [], tiny = n.lvl.tracks.unit * k < 88, high = px * 1.2;
  const crowd = (l, q) => { let c = 0; for (const [o, ps] of points) if (o !== l) c += Math.min(4, ps.filter(p => hits2(q, ...p)).length) * 2; return c; };
  for (const l of [...lines].sort((x, y) => x.i - y.i)) {
    const all = l.s.say && !tiny ? textW(l.s.say, TEXT) * px : 0, set = new Map(), wrap = w => { w = Math.round(w); if (!set.has(w)) { const rows = onLines(l.s.say, TEXT, px, w, 99), cut = rows.length > 2, two = cut ? onLines(l.s.say, TEXT, px, w, 2) : rows; set.set(w, {rows: two, cut, w: Math.max(...two.map(t => textW(t, TEXT) * px)) + 4, h: two.length * high + 2}); } return set.get(w); }; let best = null;
    for (const t of [.5, .42, .58, .34, .66, .26, .74, .18, .82]) {
      const [x, y] = along(l.way, t), [x0, y0] = along(l.way, Math.max(0, t - .03)), [x1, y1] = along(l.way, Math.min(1, t + .03)), lies = Math.abs(x1 - x0) >= Math.abs(y1 - y0), no = {x: x - R, y: y - R, w: 2 * R, h: 2 * R}, far = Math.abs(t - .5) * 6; if (hit(no) || best && best.c <= far) continue; const own = crowd(l, no);
      const offer = (words, q, c) => { c += far + own; if (best && best.c <= c || q && hit(q)) return; if (q) c += crowd(l, q); if (!best || c < best.c) best = {c, x, y, q, ...words && {rows: words.rows, cut: words.cut}}; };
      offer(null, null, all ? 14 : 0); if (!all) continue;
      for (const wide1 of lies ? [190, free * .94, free * .7] : [150, free * .46, 60]) { if (wide1 < 34) continue; const v = wrap(wide1), c = (v.rows.length - 1) * .8 + (v.cut ? 5 : 0); if (lies) { offer(v, {x: x - v.w / 2, y: y - R - 1 - v.h, w: v.w, h: v.h}, c); offer(v, {x: x - v.w / 2, y: y + R + 1, w: v.w, h: v.h}, c + .7); } else { offer(v, {x: x + R + 2, y: y - v.h / 2, w: v.w, h: v.h}, c); offer(v, {x: x - R - 2 - v.w, y: y - v.h / 2, w: v.w, h: v.h}, c + .4); } }
    }
    if (!best) continue; used.push({x: best.x - R, y: best.y - R, w: 2 * R, h: 2 * R}); if (best.q) used.push(best.q); out.push({l, ...best});
  }
  return out;
}
/* The step under the mouse: its number, its words or its wire. */
function stepUnder(x, y) {
  if (!onMask() || dives.length) return null; for (const L of [...mask.drawn || []].reverse()) { const said = L.lvl.said; if (!said) continue; let near = null; for (const l of L.lvl.lines) for (let j = 0; j <= 60; j++) { const [a, b] = along(l.way, j / 60), d = Math.hypot(a - x, b - y); if (d < 9 && (!near || d < near.d)) near = {d, i: l.i}; } const e = said.list.find(e => Math.hypot(e.x - x, e.y - y) < 11 || e.q && hits2(e.q, x, y)); if (e || near) return {L, i: e ? e.l.i : near.i}; } return null;
}
function maskNear(st) { if (!mask) return false; const old = mask.near; if (!(st && old ? st.L === old.L && st.i === old.i : st === (old || null))) { mask.near = st; dirty(); } return !!st; }
function maskPick(st) { if (maskLevel(st.L) || !$('panel').classList.contains('mask')) { if (wide()) maskPanel(st.L); } mask.on = false; mask.step = st.i; mask.clock = 0; hot = null; maskMark(); dirty(); }
/* The answers of a decision or a loop stand where their wire leaves it, so that they are read before the step itself. */
function flowTags(lines, px, hit, used) {
  const out = []; for (const l of lines) if (l.s.when) { const s = clip(l.s.when, CODEB, px, 90), w = textW(s, CODEB) * px + 8, h = px + 6, long = l.way.length ? along(l.way, 1) : [0, 0], [x0, y0] = along(l.way, 0); for (const t of [.04, .08, .12, .17, .23, .3, .4]) { const [x, y] = along(l.way, t), right1 = Math.abs(y - y0) < 2 ? Math.sign(long[0] - x0) || 1 : 0, q = {x: x - (right1 ? w / 2 - right1 * w / 2 : w / 2), y: y - h / 2, w, h}; if (hit(q)) continue; used.push(q); out.push({l, q, s}); break; } } return out;
}
/* Above the parts: the number and the words of each step, and the dot. From the level at the top to the one you are in. */
function drawFlowTop() {
  if (!onMask()) return; const all = mask.drawn = mask.seen; mask.seen = []; if (dives.length) return;
  if (!fly) { const L = levelOf(current()); if (maskLevel(L) && $('panel').classList.contains('mask') && !$('panel').hidden) maskPanel(L); } for (const n of all) flowTop(n);
}
function flowTop(n) {
  if (n === root && risen() < 1) return; const d = n.inflow, {lines} = n.lvl, seen = !n.kids.some(c => opened(c) > .5), a = n !== root ? ease(.45, 1, opened(n)) : mask.born ? ease(RISE, RISE + 450, performance.now() - mask.born) : 1, mine = mask.lv === n; if (!lines.length) return;
  const m = room(), box = {x0: Math.max(m.l - 10, sx(n.x)), x1: Math.min(W - m.r + 12, sx(n.x + n.w)), y0: Math.max(m.t - 8, sy(n.y + n.head)), y1: Math.min(H - m.b + 10, sy(n.y + n.h))}, used = n.kids.map(c => opened(c) > .5 ? {x: sx(c.x), y: sy(c.y), w: c.w * k, h: c.h * k} : spot(c)), hit = q => q.x < box.x0 || q.x + q.w > box.x1 || q.y < box.y0 || q.y + q.h > box.y1 || used.some(u => u.x < q.x + q.w && u.x + u.w > q.x && u.y < q.y + q.h && u.y + u.h > q.y);
  const px = clamp(n.lvl.tracks.unit * k / 172 * 9.8, 7, 11), R = clamp(px * .72, 5.5, 7.5), key = [k, cx, cy, W, H, m.r, lines.length, ...used.flatMap(u => [u.x, u.y, u.w].map(Math.round))].join(); if (!n.lvl.said || n.lvl.said.key !== key) { const tags = n.lvl.tracks.unit * k < 88 ? [] : flowTags(lines, px, hit, used); n.lvl.said = {key, tags, list: flowWords(n, lines, px, R, hit, used)}; } const said = n.lvl.said;
  /* The dot: along the step that plays, then it stands at the part it reached while the words are read. It goes under the words, so it never covers what is being read. */
  const dot = (l, t, glow) => { const [x, y] = along(l.way, t); if (lens && lens.grow > .3 && hits2(spot(lens), x, y)) return; g.globalAlpha = .22 * glow; g.fillStyle = P.ink; g.beginPath(); g.arc(x, y, 6 + 5 * glow, 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, 4.8, 0, 7); g.fill(); };
  const at = performance.now(), past = mine ? Math.min(at - (mask.at || at), 250) : 0; if (mine) mask.at = at; if (!mine || calm.matches || fly || live() || !seen) {} else if (mask.clock += past, mask.step >= 0) {
    moving = true; const s = d.steps[mask.step], l = lines.find(l => l.i === mask.step), all = GOES + stands(s); if (l) { const t = clamp(mask.clock / GOES, 0, 1); dot(l, ease(0, 1, t), t < 1 ? 1 : .5 + .5 * Math.cos((mask.clock - GOES) / 260)); }
    if (mask.clock > all) { mask.clock = 0; if (mask.on) { mask.step++; if (mask.step >= d.steps.length) { mask.step = -1; mask.on = false; } maskMark(); } }
  } else if (mask.on) { mask.clock = 0; mask.step = 0; moving = true; maskMark(); }
  else if (mask.laps < 3 && !lit()) { moving = true; const t = mask.clock / GOES, i = Math.floor(t); if (i > lines.length) { mask.clock = 0; mask.laps++; } else { const l = lines.find(l => l.i === i); if (l) dot(l, ease(0, 1, t - i), 0); } }
  const hue = l => l.s.how === 'answer' ? P.back : P.hue, full = [];
  for (const e of said.list) {
    const {l, q, rows, x, y} = e, on = lines.find(o => o.i === l.i).on, near1 = !!mask.near && mask.near.L === n && mask.near.i === l.i, A = a * (on ? 1 : .3), now1 = near1 || mine && mask.step === l.i && !mask.near; if (now1 && l.s.say && (!q || e.cut)) { full.push(e); continue; }
    if (q) { g.globalAlpha = a * .8; g.fillStyle = P.bg; g.fillRect(q.x, q.y, q.w, q.h); g.globalAlpha = A; g.fillStyle = now1 ? P.ink : P.soft; rows.forEach((t, j) => put(t, q.x + 2, q.y + 1 + (j + .5) * px * 1.2, px, TEXT)); } g.globalAlpha = A; stepNo(l.i, x, y, now1 ? R * 1.2 : R, hue(l));
  }
  for (const {l, q, s} of said.tags) { const on = lines.find(o => o.i === l.i).on; g.globalAlpha = a * (on ? 1 : .35); g.fillStyle = P.bg; g.fillRect(q.x, q.y, q.w, q.h); g.fillStyle = P.turn; put(s, q.x + 4, q.y + q.h / 2 + .5, px, CODEB); }
  /* Words that did not fit, for as long as they are asked for. */
  for (const {l, x, y} of full) { const p1 = Math.max(px, 10), rows = onLines(l.s.say, TEXT, p1, 190, 6), w = Math.max(...rows.map(t => textW(t, TEXT) * p1)) + 14, h = rows.length * p1 * 1.25 + 8, q = {x: clamp(x - w / 2, 6, Math.max(6, W - m.r - w - 6)), y: y - R * 1.2 - 4 - h < m.t ? y + R * 1.2 + 4 : y - R * 1.2 - 4 - h, w, h}; g.globalAlpha = a * .96; g.fillStyle = P.bg; pill(q.x, q.y, w, h, 4); g.fill(); g.globalAlpha = a; g.fillStyle = P.ink; rows.forEach((t, j) => put(t, q.x + 7, q.y + 4 + (j + .5) * p1 * 1.25, p1, TEXT)); stepNo(l.i, x, y, R * 1.2, hue(l)); }
}
/* On a piece of code inside an open part: the steps it does. */
function maskTag(n, q) { const nos = onMask() && !n.part && mask.nos.get(n); if (nos) numberTag(nos, q); }
/* In the code: the line that does a step is marked, and says where the step goes. A click goes there. */
function maskCode(n, rows, bx, y0, i0, lh, e, cw, a, near) {
  const by = onMask() && mask.marks.get(n.path); if (!by) return; const L = levelOf(n), wide1 = (n.colw - GUT) * e; rows.forEach(([no, kind, of], j) => {
    const all = of === n && by.get(no), here = all ? all.filter(v => inside(n, v.L)) : [], near1 = here.filter(v => v.L === L), list = near1.length ? near1 : here; if (!list.length) return; const y = y0 + (i0 + j) * lh, now1 = list.some(v => v.L === mask.lv && v.i === mask.step); g.globalAlpha = a * (now1 ? .26 : .15); g.fillStyle = P.hue; g.fillRect(bx - GUT * e * .9, y, wide1 + GUT * e * .8, Math.max(1.5, lh)); g.globalAlpha = a; g.fillRect(bx - GUT * e * .9, y, Math.max(1.5, e * .22), Math.max(1.5, lh)); if (near < 1 || lh < 9) return;
    const px = Math.min(e * .95, 13), text = list.map(({L, i, into}) => { const s = L.inflow.steps[i]; return [i, into ? 'from ' + partOf1(L.inflow, s.from).name + ': ' + stepSays(s) : (s.when && s.say ? upper(s.when) + ': ' : '') + stepSays(s) + ' → ' + partOf1(L.inflow, s.to).name, L.lvl.parts.get(into ? s.from : s.to), s]; }), src = (lineSet(n.path)[no - 1] || '').length - n.ind; let x = bx + (src + 2.5) * cw;
    for (const [i, t, to] of text) { const r = px * .72, w = textW(t, TEXT) * px + r * 2 + 16, X = Math.max(bx, Math.min(x, bx + wide1 - w, W - room().r - w)); g.globalAlpha = a; g.fillStyle = P.bg; g.fillRect(X, y - 1, w, lh + 2); g.strokeStyle = P.hue; g.lineWidth = overRow === to ? 2 : 1; g.strokeRect(X, y - 1, w, lh + 2); stepNo(i, X + r + 4, y + lh / 2, r, P.hue); g.fillStyle = overRow === to ? P.ink : P.l; put(t, X + r * 2 + 9, y + lh / 2 + .5, px, TEXT); if (!live()) spots.push({x: X, y: y - 1, w, h: lh + 2, n: to, of: n, link: true}); x = X + w + 6; }
  });
}

/* ---- The sidebar ---- */
const PLAIN = {calls: 'calls', builds: 'makes a', asks: 'asks', sends: 'sends to', fires: 'sets off', next: 'goes on to', uses: 'uses'};
function stepProof(s, d) {
  const more = s.changed ? 'Look again: this code has changed since the flow was saved.' : ''; if (s.how === 'answer') return ['the answer to step ' + (s.of + 1), more]; if (s.how === 'holds') return ['comes to it in ' + bare(s.at), more]; if (s.how === 'reach') return ['runs then', more]; if (s.how === 'on') return ['goes on there', more]; if (s.how === 'enter') return ['answers to ' + (s.detail || 'the ' + s.does), more];
  const goal = /^table /.test(s.goal) ? 'table ' + ((d.parts.flatMap(p => p.tables).find(t => t.id === s.goal) || {}).name || '') : /^kind /.test(s.goal) ? s.goal.split(' ').slice(2).join(' ') + (s.detail ? ' ' + s.detail : '') : bare(s.goal), does = PLAIN[s.does] || s.does;
  return [does + ' ' + goal + (s.via.length ? ', through ' + s.via.map(bare).join(' and ') : ''), more];
}
const stepsNo = l => (l.length > 1 ? 'steps ' : 'step ') + l.map(i => i + 1).join(', ').replace(/, (\d+)$/, ' and $1');
function maskPanel(L = mask.lv || root) {
  if (!root.lvl) maskFind(); maskLevel(L); const d = L.inflow, {parts} = L.lvl, {top, body} = head(root, d.title, d.about, words(d.steps.length, 'step') + ', ' + words(d.parts.length, 'part')); routing = true; sideState(); sel = null; $('panel').classList.add('route', 'mask'); $('panel').setAttribute('aria-label', 'Flow'); top.querySelector('b').textContent = L === root ? 'Flow' : 'Subflow';
  if (L !== root) { const O = levelOver(L); top.prepend(el('button', {className: 'outer', textContent: '← ' + O.inflow.title, title: 'Back out to the flow that this one is a part of', onclick: () => maskInto(O)})); }
  const b = (id, d1, title, go2) => { const e = el('button', {id, title, ariaLabel: title, onclick: go2}); e.append(glyph(d1)); return e; }, play1 = el('button', {id: 'play', onclick: maskPlay});
  $('panel').insertBefore(el('div', {className: 'deck'}, b('', GLYPH.prev, 'The step before', () => maskStep(mask.step < 0 ? d.steps.length - 1 : mask.step - 1)), play1, b('', GLYPH.next, 'The next step', () => maskStep(mask.step + 1)), el('span', {id: 'stepno'})), body);
  const refused = d.refused || []; if (refused.length) part(body, 'Not drawn', 'no proof in the code', ...refused.map(s => el('p', {className: 'note warn1', textContent: stepSays(s) + ' (' + partOf1(d, s.from).name + (s.from === s.to ? '' : ' → ' + partOf1(d, s.to).name) + '): ' + s.why + '.'})));
  if (d.problems.length > refused.length) part(body, 'To repair', d.file, ...d.problems.filter(t => !/^step \d+, ".*", is not proven/.test(t)).map(t => el('p', {className: 'note warn1', textContent: upper(t) + (/\?$/.test(t) ? '' : '.')})));
  const ol = el('ol', {className: 'way'}); d.steps.forEach((s, i) => {
    const [how, more] = stepProof(s, d), to = L.lvl.at[i], li = el('li', {}, el('button', {className: 'stop', title: 'Show this step', onclick: () => maskStep(i)}, el('i', {textContent: i + 1}), el('b', {}, ...(s.when ? [el('u', {textContent: s.when})] : []), s.say || partOf1(d, s.to).name), el('span', {textContent: partOf1(d, s.from).name + (s.from === s.to ? '' : ' → ' + partOf1(d, s.to).name)}))), by = el('div', {className: 'by', title: s.text || ''}, el('em', {textContent: how})); li.dataset.step = i;
    if (to && s.line) by.append(el('button', {textContent: 'line ' + s.line, title: 'Go into the code of ' + title(to) + ', to the line that does this', onclick: () => { mask.on = false; mask.step = i; maskMark(); go(to, s.line); }})); else if (s.at && s.line) by.append(el('button', {textContent: 'line ' + s.line, title: 'Close the flow and go to the line that does this', onclick: () => { maskClose(); const n = N.get(s.at); if (n) go(n, s.line); }}));
    for (const [side, id] of [['from', s.from], ['to', s.to]]) { const n = parts.get(id), nos = s.inside && s.inside[side]; if (n && n.inflow && nos && nos.length) by.append(el('button', {className: 'deeper', textContent: 'inside ' + n.part.name + ': ' + stepsNo(nos), title: 'Go into this part, to the same step as it is seen there', onclick: () => maskInto(n, nos[0])})); }
    if (more) by.append(el('span', {textContent: more})); li.append(by); ol.append(li);
  }); part(body, 'Steps', '', ol); const slot = el('div', {className: 'rows'}); for (const p of d.parts) { const n = parts.get(p.id); if (n) slot.append(row(n, p.name, n.inflow ? 'Opens into a flow: ' + n.inflow.title : p.logic ? logicText(p.logic) + ', line ' + p.logic.line : p.ids.length ? p.ids.map(id => /^table /.test(id) ? 'table ' + p.tables.find(t => t.id === id).name : id.replace('#', ', ')).slice(0, 3).join('; ') : p.gone.length ? 'No longer in the code' : entered(p, L) || p.system || 'Not found in the code')); } part(body, 'Parts', 'click to go in', slot);
  const others = L === root ? flowsHere().filter(o => o.key !== d.key) : []; if (others.length) flowRows(body, 'Other flows', others);
  body.append(el('section', {className: 'fine'}, el('p', {className: 'note', textContent: (d.steps.length ? 'Every step you see is proven by the line of code beside it. The words are those of whoever wrote the flow. ' : '') + 'This flow is written in ' + d.file + '.'}), el('div', {className: 'acts inset'}, el('button', {textContent: 'Back to the whole map', title: 'Close the flow (Escape)', onclick: () => { maskClose(); cv.focus({preventScroll: true}); }})))); maskMark(); dirty();
}
function maskMark() {
  const p = $('panel'); if (!p.classList.contains('mask')) return; for (const li of p.querySelectorAll('.way li')) { const on = +li.dataset.step === mask.step; if (on && !li.classList.contains('now')) { const box = p.querySelector('.body'), t = li.offsetTop - box.offsetTop; if (t < box.scrollTop || t + li.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTo({top: Math.max(0, t - 60), behavior: calm.matches ? 'auto' : 'smooth'}); } li.classList.toggle('now', on); }
  const b = $('play'); if (b) b.replaceChildren(glyph(mask.on ? GLYPH.pause : GLYPH.play), mask.on ? 'Pause' : 'Play'); $('stepno').textContent = mask.step < 0 ? words(mask.lv.inflow.steps.length, 'step') : mask.step + 1 + ' of ' + mask.lv.inflow.steps.length;
}
const toFlow = () => { hot = null; if (current() !== mask.lv || live()) { remember(); moveTo(fitAll(mask.lv)); } };
function maskPlay() { mask.on = !mask.on; if (mask.on) { if (mask.step < 0) { mask.step = 0; mask.clock = 0; } toFlow(); } maskMark(); dirty(); }
function maskStep(i) { const m = mask.lv.inflow.steps.length; if (!m) return; mask.on = false; mask.step = (i + m) % m; mask.clock = 0; toFlow(); maskMark(); dirty(); }
/* All drawn flows of the project: those that hold others first. */
const overFlows = d => flowsHere().filter(o => o !== d && o.parts.some(p => p.flow === d.key)), topFlow = d => !overFlows(d).length;
function flowRows(body, name, list) { list = [...list.filter(topFlow), ...list.filter(d => !topFlow(d))]; const slot = el('div', {className: 'rows'}); for (const d of list) { const bad = d.problems.length; slot.append(el('button', {className: 'row', disabled: !d.parts.length, onclick: () => { maskOpen(d); cv.focus({preventScroll: true}); }}, el('b', {textContent: d.title}), el('span', {textContent: !d.parts.length ? upper(d.problems[0]) : (d.about || words(d.steps.length, 'step') + '.') + (overFlows(d).length ? ' Is inside: ' + overFlows(d).map(o => o.title).join(', ') + '.' : '') + (bad ? ' ' + upper(words(bad, 'thing')) + ' to repair.' : d.steps.some(s => s.changed) ? ' Code has changed, look again.' : '')}))); } part(body, name, String(list.length), slot); }
function flowsShow() {
  if (mask) return $('panel').classList.contains('mask') && !$('panel').hidden ? shutSide() : maskPanel(); const all = flowsHere(), tops = all.filter(topFlow); if (tops.length === 1 && tops[0].parts.length) return maskOpen(tops[0]);
  const {top, body} = head(root, 'Flows', 'One process at a time, as a few parts and the steps between them. Each part opens into its real code.', ''); top.querySelector('.kind').remove(); routing = true; sideState(); flowRows(body, 'Drawn for this project', all); dirty();
}
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !onMask() || act || route || picking || sceneOn() || $('dlg').open || edBox.open || e.target === $('q') || live() || current() !== root || lens && lens.grow > 0) return; e.preventDefault(); e.stopImmediatePropagation(); if (listing) { listing = false; maskPanel(); } else maskClose(); cv.focus({preventScroll: true});
}, true);
