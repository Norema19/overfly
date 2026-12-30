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
const LOGIC = {decision: ['Decision', 'M8 1.5 14.5 8 8 14.5 1.5 8Z'], loop: ['Loop', 'M13 8A5 5 0 1 1 11.2 4.2M11.4 1.6V4.6H8.4'], parallel: ['At the same time', 'M2 8H5M5 2.5V13.5M5 4H13.5M5 8H13.5M5 12H13.5'], wait: ['Wait', 'M4 2H12M4 14H12M5 2C5 6 11 10 11 14M11 2C11 6 5 10 5 14'], end: ['End', 'M4.5 4.5H11.5V11.5H4.5Z'], outcome: ['Outcome', 'M3.5 14.5V2H13L10.4 5.4 13 8.8H3.5'], stop: ['End', 'M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5']};
for (const t in LOGIC) DRAWN['logic ' + t] = LOGIC[t][1]; DRAWN.flow = 'M1.5 3H6V7H1.5ZM10 9H14.5V13H10ZM6 5H8.5V11H10';
const levelOf = n => { while (n && !n.inflow) n = n.parent; return n || root; }, levelOver = n => levelOf(n.parent), realId = n => n.real || n.id;
/* An empty sketch can be opened too: it is a page to draw on. */
const opens1 = d => !!d && (d.parts.length > 0 || isSketch(d) && d.form !== 'timeline' && !d.problems.length);
const atEnd = p => p.kind === 'end' || p.kind === 'outcome', partHue = p => ofTime(p) ? timeHue(p) : p.logic ? atEnd(p) ? p.logic.how === 'fails' ? P.red : P.back : P.turn : p.kind === 'any' ? P.soft : SYS[p.kind] ? hueOf(p.kind) : P.hue, stepSays = s => s.say || (s.when ? upper(s.when) : '');
const partSign = p => p.logic ? 'logic ' + (p.kind === 'end' && p.logic.how === 'fails' ? 'stop' : p.kind) : p.kind;
/* The condition as the code has it, or the line of the loop, the wait or the end. */
const logicText = l => { if (l.idea) return ''; const t = (l.text || '').replace(/[\s([{,;:…]+$/, ''); return l.how === 'try' ? 'try … ' + t : (l.opposite ? 'not ' : '') + (t || (l.how === 'cases' ? 'the first that fits' : 'line ' + l.line)); };
/* How large a part is next to the others: what is only a turn in the road is smaller than a place where work is done. */
const partSize = p => ofStates(p) ? stateSize(p) : /^(end|outcome)$/.test(p.kind) ? [.82, .4] : /^(loop|wait|parallel)$/.test(p.kind) ? [1, .54] : p.kind === 'decision' ? [1, .66] : [1, .8];

/* The map of one flow, in the form of any other map, so that all the rest works on it as it is. */
function maskData(all, d) {
  const kids = new Map(), at = new Map(); for (const n of all.nodes) { at.set(n.id, n); if (n.parent !== null) { if (!kids.has(n.parent)) kids.set(n.parent, []); kids.get(n.parent).push(n); } }
  const home = all.nodes.find(n => n.parent === null), nodes = [{...home, name: d.title, summary: d.about ? {text: d.about} : null, loc: 0, language: null, inflow: d}], keep = new Set(), used = new Set([home.id]);
  /* The same code can be in flows on several levels. Each place has a name of its own, and the links stay with the first. */
  const free = id => { let s = id; for (let i = 2; used.has(s); i++) s = id + ' (' + i + ')'; used.add(s); return s; };
  const take = (n, parent, more) => { const id = free(n.id); if (id === n.id) keep.add(id); nodes.push({...n, id, real: n.id, parent, ...more}); for (const c of kids.get(n.id) || []) take(c, id); };
  const table = (t, parent, more) => { nodes.push({id: free(t.id), real: t.id, kind: 'block', nativeKind: 'table', name: t.name, parent, path: t.line ? t.path : '', language: /\.sql$/i.test(t.path) ? 'sql' : /\.prisma$/i.test(t.path) ? 'prisma' : (at.get(t.path) || {}).language, range: t.line ? {startLine: t.line, endLine: t.end} : undefined, loc: t.line ? t.end - t.line + 1 : t.fields, size: words(t.fields, 'field'), summary: null, ...more}); };
  const flows = new Map(((isSketch(d) ? all.sketches : all.diagrams) || []).map(o => [o.key, o])), levels = [{d, at: home.id, way: [d.key]}];
  for (const {d, at: here, way} of levels) { if (isSeq(d)) nodes.push(...seqNodes(d, at, here, free)); for (const p of d.parts) {
    const sub = p.flow && !way.includes(p.flow) && way.length < 8 ? flows.get(p.flow) : null;
    if (opens1(sub)) { const id = free('part ' + p.id); nodes.push({id, kind: 'folder', nativeKind: 'subflow', name: p.name, parent: here, path: '', language: null, loc: 0, size: words(sub.steps.length, stepWord(sub)), part: p, inflow: sub, says: partSays(d, p, []).concat([['Inside', sub.title]]), summary: {text: p.say || sub.about || sub.title}}); levels.push({d: sub, at: id, way: [...way, p.flow]}); continue; }
    const own = p.ids.map(id => at.get(id) || p.tables.find(t => t.id === id)).filter(Boolean); if (ofTime(p)) { const id = free('part ' + p.id); nodes.push(timeNode(d, p, here, id, own)); for (const x of own) take(x, id); continue; } if (p.idea) { nodes.push({id: free('part ' + p.id), kind: 'block', nativeKind: p.logic ? 'logic' : p.kind || 'part', name: p.name, parent: here, path: '', language: null, loc: 0, size: '', part: p, says: partSays(d, p, []), summary: p.say ? {text: p.say} : null}); continue; } const put = (x, parent, more) => at.has(x.id) ? take(x, parent, more) : table(x, parent, more), says = partSays(d, p, own), summary = p.say ? {text: p.say} : null;
    if (p.logic) { const l = p.logic; nodes.push({id: free('part ' + p.id), kind: 'block', nativeKind: 'logic', name: p.name, parent: here, path: l.path, language: (at.get(l.at) || {}).language, range: {startLine: l.line, endLine: Math.max(l.line, l.last)}, loc: l.last - l.line + 1, size: 'line ' + l.line, part: p, says: partSays(d, p, []), summary: p.say ? {text: p.say} : null}); continue; }
    if (own.length === 1 && !ofStates(p)) put(own[0], here, {part: p, says, summary}); else { const id = free('part ' + p.id); nodes.push({id, kind: own.length ? 'folder' : 'block', nativeKind: p.kind === 'state' ? 'state' : own.length ? 'part' : p.kind || 'part', name: p.name, parent: here, path: '', language: null, loc: own.reduce((s, n) => s + (n.loc || n.end - n.line + 1 || 0), 0), size: own.length ? words(own.length, own.every(x => !at.has(x.id)) ? 'table' : 'piece') + (own.length > 1 ? '' : ' of code') : '', part: p, says, summary}); for (const x of own) put(x, id); }
  } }
  return {...all, mask: true, nodes, edges: all.edges.filter(e => keep.has(e.from) && keep.has(e.to) && e.change !== 'removed'), systems: [], touches: [], reaches: [], outside: [], services: undefined, changes: undefined, model: all.model && {...all.model, stored: [], notes: []}};
}
/* A part put together for the flow, or a table: it has no links of its own to count and nothing to be compared with. */
const madeUp = n => !!mask && (/^(part|state|event|table|logic|subflow|message)$/.test(n.nativeKind) || !!n.part && !n.part.ids.length);
const nameIn = id => id.slice(id.indexOf('#') + 1).replace(/~\d+$/, '');
const bare = id => id.split('#').pop().split('/').pop();
function partSays(d, p, own) {
  if (ofTime(p)) return timeSays(d, p);
  if (p.idea) return sketchSays(d, p);
  const out = d.steps.map((s, i) => [s, i]).filter(([s]) => s.from === p.id || s.to === p.id).map(([s, i]) => [upper(stepWord(d)) + ' ' + (i + 1), (s.when && s.say ? upper(s.when) + ': ' : '') + stepSays(s) + (s.from === s.to ? '' : s.from === p.id ? ' → ' + partOf1(d, s.to).name : ' ← ' + partOf1(d, s.from).name)]);
  if (p.was) out.push(['Words', 'Changed by hand' + (p.was.name ? ', before: ' + p.was.name : '')]); if (p.state) out.unshift(['Value', p.state]); if (p.logic) out.unshift([p.kind === 'decision' ? 'Asks' : 'Code', logicText(p.logic)], ['In', bare(p.logic.at) + ', line ' + p.logic.line]); else if (own.length) out.push(['Code', own.slice(0, 4).map(n => n.name || bare(n.id)).join(', ') + (own.length > 4 ? ' and more' : '')]); else if (p.system) out.push([p.kind === 'endpoint' ? 'Note' : 'Which', p.kind === 'endpoint' ? 'Comes from outside this project' : p.system]); for (const g of p.gone) out.push(['Gone', g + ' is no longer in the code']); return out;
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
  if (!opens1(d)) return; handOff(true); if (act) stopFollow(); if (route) routeOff(); toolsShow(null); if (!still) land(); const from = !mask && !still ? risesFrom(d) : null, inn = mask, whole = inn ? inn.whole : M;
  const old = inn ? inn.old : new Map(nodes.map(n => [n.id, {raw: n.raw, level: n.level, peak: n.peak, hub: n.hub, fanin: n.fanin}])), was = inn ? inn.was : heldView(); if (!still) keepShot();
  mask = {d, lv: null, whole, was, old, from, seen: [], step: -1, on: false, clock: 0, laps: 0, born: still || calm.matches ? 0 : performance.now()}; listing = false; load(maskData(whole, d)); sketchTone(isSketch(d)); mask.root = root; maskFind();
  /* A sketch begins calm: all of it on the screen, and nothing that moves or plays before you ask for it. */
  const quiet1 = isSketch(d); if (quiet1) { mask.laps = 9; if (!still && !$('panel').hidden) shutSide(); sketchBar(); } else if (wide()) maskPanel(root); const v = fitAll(root); [cx, cy, k] = [v.x, v.y, v.k]; whole2(); mask.on = !quiet1 && !still && !calm.matches && d.steps.length > 0; if (mask.on) maskMark(); quiet(); dirty();
  /* An empty page is there to draw on. */
  if (quiet1 && !still && !d.parts.length) handOn();
}
const whole2 = () => { whole.k = fitAll(root).k; }, heldView = () => { const a = anchor({x: cx, y: cy, k}); return {...a, n: null, id: a.n.id}; };
/* Back to the whole map, where it was, or at `n`, a part of the flow. */
function maskClose(n, line) {
  if (!mask) return; handOff(true); if (alone()) return void moveTo(fitAll(root)); const {whole: data, was} = mask, ids = n ? n.part && n.part.ids.length ? n.part.ids : [realId(n)] : []; keepShot(); mask = null; sketchTone(false); listing = false; for (const r of data.runs || []) delete r.calls; load(data); if (ids.length && !ids.some(id => N.has(id)) && ids.some(isHidden)) bringTests();
  const a = {...was, n: N.get(was.id) || root}; regain(a); [cx, cy, k] = [a.v.x, a.v.y, a.v.k]; hold(); quiet(); const to = ids.map(id => N.get(id)).find(Boolean); if (to) go(to, line); showOns(); dirty(); return to || null;
}
/* Tools that need all of the code leave the flow first. */
const maskLeave = n => { if (!mask) return n; const to = n && n !== root ? n : null; return maskClose(to) || (n ? root : n); };
/* The same flow after the map was made anew. */
function maskAgain(was) { const d = (was.sketch ? sketchesHere() : flowsHere()).find(d => d.key === was.key); if (!opens1(d)) return; maskOpen(d, true); const a = {...was.view, n: N.get(was.view.id) || root}; regain(a); [cx, cy, k] = [a.v.x, a.v.y, a.v.k]; hold(); const L = N.get(was.lv); if (L && L.inflow) { maskLevel(L); if (maskSide(L)) maskPanel(L); } mask.step = Math.min(was.step, mask.lv.inflow.steps.length - 1); maskMark(); dirty(); }
/* Which nodes stand for the parts, which code belongs to the steps, and at which lines. */
function maskFind() {
  mask.lv ||= root; mask.core = new Set(); mask.lit = new Set(); mask.nos = new Map(); mask.marks = new Map();
  for (const L of nodes) if (L.inflow) {
    const all = [...L.kids], by = new Map(); for (let i = 0; i < all.length; i++) { const id = realId(all[i]); if (!by.has(id)) by.set(id, []); by.get(id).push(all[i]); all.push(...all[i].kids); }
    L.lvl = {parts: new Map(L.kids.filter(n => n.part).map(n => [n.part.id, n])), at: []}; const find = (id, part) => { const l = by.get(id) || [], top = L.lvl.parts.get(part); return l.find(n => inside(n, top)) || l[0] || null; };
    /* The numbers of steps stand on code only at the level it is seen from: further out the same code has other numbers. */
    const on = (n, no) => { if (!n) return; mask.core.add(n); for (let p = n; p && p !== L; p = p.parent) { mask.lit.add(p); if (no && !p.part && levelOf(p) === L) { if (!mask.nos.has(p)) mask.nos.set(p, []); if (!mask.nos.get(p).includes(no)) mask.nos.get(p).push(no); } } };
    const mark = (n, line, i, into) => { if (!n || !line) return; if (!mask.marks.has(n.path)) mask.marks.set(n.path, new Map()); const by = mask.marks.get(n.path); if (!by.has(line)) by.set(line, []); by.get(line).push({L, i, into}); };
    for (const p of L.inflow.parts) if (p.logic) { const n = L.lvl.parts.get(p.id); if (n) { mask.core.add(n); for (let q = n; q; q = q.parent) mask.lit.add(q); } }
    L.inflow.steps.forEach((s, i) => { if (!s.at) return; if (s.how === 'event') { for (const id of [s.at, ...L.inflow.parts[i].ids]) on(find(id, s.from), 0); return; } if (s.how === 'change') return stateLines(s, i, L, find, on, mark); const enter = /^(enter|picks)$/.test(s.how), a = find(s.at, enter ? s.to : s.from), b = find(s.goal, s.to); L.lvl.at[i] = a; on(a, i + 1); on(b, i + 1); for (const v of s.via) on(find(v), 0); if (enter) return mark(a, s.line, i, true); if (/^(holds|reach|on|answer|round|asks)$/.test(s.how)) return mark(a, s.line, i, false); mark(a, s.line, i, false); if (b && b.code && b.range) mark(b, b.range.startLine, i, true); });
  }
}
/* Another level is the one you are in: its steps play from the start. */
function maskLevel(L) { if (mask.lv === L) return false; mask.lv = L; mask.step = -1; mask.on = false; mask.clock = 0; mask.laps = isSketch(mask.d) ? 9 : 0; return true; }
/* The sidebar comes along by itself, but for a sketch only when it is open already. */
const maskSide = L => wide() && (!isSketch(L.inflow) || !$('panel').hidden);
/* Into the flow of a part, at one of its steps. */
function maskInto(L, i = -1) { if (!L || !L.inflow) return; cable = null; maskLevel(L); mask.on = false; mask.step = i; mask.clock = 0; hot = null; remember(); moveTo(fitAll(L)); if (maskSide(L)) maskPanel(L); else maskMark(); dirty(); }
/* How a part compares is said about the whole code, not about these few parts. */
function maskMeasure() { for (const n of nodes) Object.assign(n, mask.old.get(realId(n))); for (const n of nodes) if (n.part) n.hub = false; }
const maskDims = n => onMask() && !n.part && !act && (() => { const p = partHolding(n); if (!p || !mask.lit.has(p)) return false; if (mask.lit.has(n)) return false; for (let q = n.parent; q && q !== p; q = q.parent) if (mask.core.has(q)) return false; return !mask.core.has(p) || p.kind === 'folder'; })();

/* ---- Where the parts stand: a column for each area, from left to right, and in it those that come in first at the left and at the top. ---- */
function flowPlace(n, fw, fh) {
  if (isSeq(n.inflow)) return seqPlace(n, fw, fh); if (isTime(n.inflow)) return timePlace(n, fw, fh);
  if (!n.inflow.parts.length) { n.own = null; n.zones = []; return [1, 1]; } const own = handSpots(n.inflow); if (own) return handPlace(n, own, fw, fh); n.own = null;
  const d = n.inflow, of = new Map(n.kids.map(c => [c.part.id, c])), first = new Map(), deep = new Map(), P0 = d.parts, area = p => p.area || '', by = new Map(P0.map(p => [p.id, p]));
  d.steps.forEach((s, i) => { for (const [id, from] of [[s.from, null], [s.to, s.from]]) if (!deep.has(id)) { first.set(id, i); deep.set(id, from && area(by.get(from)) === area(by.get(id)) ? deep.get(from) + 1 : 0); } }); for (const p of P0) if (!deep.has(p.id)) { deep.set(p.id, 0); first.set(p.id, 1e3); }
  const names = [...new Set([...d.areas, ''])].filter(a => P0.some(p => area(p) === a)), upright = fh > fw * 1.1, most = upright ? 7 : 5, sets = names.map(a => { const cols = []; for (const p of P0) if (area(p) === a) (cols[deep.get(p.id)] ||= []).push(p); return {a, cols: cols.filter(Boolean)}; });
  const states = isStates(d), withLogic = states || P0.some(p => p.logic);
  /* A long row of parts goes on in the next line, like text. */
  if (!withLogic) for (;;) { const all = sets.reduce((s, x) => s + x.cols.length, 0), big = sets.reduce((a, b) => b.cols.length > a.cols.length ? b : a); if (all <= most || big.cols.length < 3) break; big.fold = (big.fold || big.cols.length) - 1; const cols = [], flat = big.cols.flat().sort((a, b) => deep.get(a.id) - deep.get(b.id) || first.get(a.id) - first.get(b.id)); flat.forEach((p, i) => (cols[i % big.fold] ||= []).push(p)); big.cols = cols; }
  const tall = names.length > 1 || names[0] ? n.w * (upright ? .07 : .034) : 0, size = (C, R) => { const cw = upright ? fw / R : fw / C, ch = upright ? (fh - tall * names.length) / C : (fh - tall) / R; return Math.min(cw * (upright ? .78 : withLogic ? .66 : .56), ch * (upright ? withLogic ? .72 : .56 : withLogic ? .86 : .7) * ASPECT, fw * .3); };
  const cols = states ? stateGrid(d, size) : withLogic ? flowLanes(d, P0, names, area, size) : sets.flatMap(s => s.cols.map(list => ({s, list: s.fold ? list : list.sort((a, b) => first.get(a.id) - first.get(b.id))}))), C = cols.length, R = withLogic ? cols.high : Math.max(...cols.map(c => c.list.length));
  const cw = upright ? fw / R : fw / C, ch = upright ? (fh - tall * names.length) / C : (fh - tall) / R, w = size(C, R), h = w / ASPECT; let zone = 0, y0 = 0; n.zones = [];
  const starts1 = new Map(); cols.forEach(({s, list}, c) => {
    if (!starts1.has(s)) { starts1.set(s, c); if (upright) y0 += tall; if (tall && s.a) n.zones.push(upright ? {name: s.a, count: '', x: 0, y: y0 - tall + ch * c, w: fw, h: tall + (s.wide || s.cols.length) * ch, note: ''} : {name: s.a, count: '', x: c * cw + (c ? cw * .04 : 0), y: 0, w: (s.wide || s.cols.length) * cw - (c ? cw * .04 : 0), h: fh, note: ''}); zone++; }
    list.forEach((p, i) => { const q = of.get(p.id), v = cols.rows ? cols.rows.get(p.id) + .5 : (i + .5) + (R - list.length) / 2, [zw, zh] = partSize(p), W1 = w * zw, H1 = h * zh; q.w = W1; q.h = H1; q.slot = Math.min(cw, ch * 3.9); q.rx = (upright ? cw * v : cw * (c + .5)) - W1 / 2; q.ry = (upright ? y0 + ch * (c + .5) : tall + ch * v) - H1 / 2; });
  });
  /* A sketch stands where it would stand after a change by hand, so that the first change moves nothing but what is changed. */
  if (isSketch(d) && P0.length && !n.page) { const w1 = Math.max(...n.kids.map(c => c.w / partSize(c.part)[0])), h1 = w1 / ASPECT; return handPlace(n, new Map(n.kids.map(c => [c.part.id, [round2((c.rx + c.w / 2) / w1), round2((c.ry + c.h / 2) / h1)]])), fw, fh); }
  return upright ? [R, C] : [C, R];
}

/* A flow with decisions reads like a road. It goes from left to right, or down when that leaves more room for each part. The main way stays on one line,
   and what ends there or turns away stands beside it. Areas stay in their order. Gives the columns, as the other layout does. */
function flowLanes(d, P0, names, area, size) {
  const by = new Map(P0.map(p => [p.id, p])), key = p => names.indexOf(area(p)), from = new Map(), away = new Map(), deep = new Map(); for (const s of d.steps) if (s.from !== s.to && by.has(s.from) && by.has(s.to)) { if (!deep.has(s.from)) deep.set(s.from, 0); if (!deep.has(s.to)) { deep.set(s.to, key(by.get(s.to)) === key(by.get(s.from)) ? deep.get(s.from) + 1 : 0); from.set(s.to, s.from); if (!away.has(s.from)) away.set(s.from, []); away.get(s.from).push(s.to); } } for (const p of P0) if (!deep.has(p.id)) deep.set(p.id, 0);
  /* How much follows a part says which way is the main one. */
  const follows = (id, seen = new Set()) => { if (seen.has(id)) return 0; seen.add(id); return 1 + (away.get(id) || []).reduce((s, x) => s + follows(x, seen), 0); };
  const lay = down => {
    const at = new Map(), taken = new Set(), spot1 = (a, c, r) => a + ' ' + c + ' ' + r; const put = (id, c, want, main) => {
      if (at.has(id)) return; const a = key(by.get(id)), col = down ? c : deep.get(id); let r = want; const tries = down ? [0, 1, 2, 3, 4, 5, 6] : main ? [0, 1, -1, 2, -2, 3, -3, 4, -4] : [1, -1, 2, -2, 3, -3, 4, -4]; for (const t of tries) if (!taken.has(spot1(a, col, want + t))) { r = want + t; break; } while (taken.has(spot1(a, col, r))) r++; at.set(id, [a, col, r]); taken.add(spot1(a, col, r));
      const next = [...away.get(id) || []], on = x => key(by.get(x)) === a, main1 = next.filter(on).sort((x, y) => (by.get(x).kind === 'end') - (by.get(y).kind === 'end') || follows(y) - follows(x))[0], rest = next.filter(x => x !== main1);
      if (!down) { if (main1) put(main1, 0, r, by.get(main1).kind !== 'end' || next.length === 1); for (const x of rest) put(x, 0, r, !on(x)); } else { for (const x of rest) put(x, on(x) ? col + 1 : 0, r, true); if (main1) put(main1, col, r + 1, true); }
    };
    for (const s of d.steps) if (!from.has(s.from)) put(s.from, 0, 0, true); for (const p of P0) put(p.id, 0, 0, true); const low = Math.min(...[...at.values()].map(v => v[2])), cols = [], sets = names.map(a => ({a, cols: []}));
    for (const p of P0) { const [a, c] = at.get(p.id); (sets[a].cols[c] ||= []).push(p); } cols.rows = new Map([...at].map(([id, v]) => [id, v[2] - low])); for (const s of sets) { s.cols = s.cols.filter(Boolean); for (const list of s.cols) cols.push({s, list: list.sort((x, y) => cols.rows.get(x.id) - cols.rows.get(y.id))}); } cols.high = Math.max(...cols.rows.values()) + 1; return cols;
  };
  /* A long road goes on at the top of the next column, like text. */
  const fold = (cols, most) => {
    const row = p => cols.rows.get(p.id), s = cols[0].s, next = [], rows = new Map(); for (const {list} of cols) for (const p of list) { const f = Math.floor(row(p) / most), c = f * cols.length + cols.findIndex(x => x.list.includes(p)); (next[c] ||= []).push(p); rows.set(p.id, row(p) % most); }
    s.cols = next.filter(Boolean); const out = s.cols.map(list => ({s, list: list.sort((x, y) => rows.get(x.id) - rows.get(y.id))})); out.rows = rows; out.high = Math.max(...rows.values()) + 1; return out; };
  const all = [() => lay(false), () => lay(true)]; if (names.length === 1) for (const most of [4, 5, 6, 7, 8, 9]) all.push(() => { const c = lay(true); return c.high > most ? fold(c, most) : c; });
  let best = null; for (const make of all) { const c = make(), v = size(c.length, c.high); if (!best || v > best.v * 1.08) best = {c, v}; } return best.c;
}

/* ---- Drawing ---- */
const risen = () => !mask.born || calm.matches ? 1 : clamp((performance.now() - mask.born) / RISE, 0, 1);
function restPart(n) {
  const w = n.w * k, h = n.h * k, q = {x: sx(n.x), y: sy(n.y), w, h, s: 1, t: ease(300, 430, w)}, e = onMask() && n.parent === root ? ease(0, 1, risen()) : 1; if (e >= 1) return q; changing = true;
  const a = mask.from && mask.from.get(n.part.id) || {x: q.x + w * .4, y: q.y + h * .4, w: w * .2, h: h * .2}; return {...q, x: lerp(a.x, q.x, e), y: lerp(a.y, q.y, e), w: lerp(a.w, w, e), h: lerp(a.h, h, e)};
}
/* What comes in: the address, the command or the times, as the code has it. */
const ENTER1 = {person: 1, endpoint: 1, command: 1, schedule: 1, event: 1, screen: 1, record: 1}, entered = (p, L) => { const all = [...new Set(L.inflow.steps.filter(s => (s.how === 'enter' && s.from === p.id || s.how === 'asks' && s.to === p.id) && s.detail).map(s => s.detail))]; return all.length > 1 ? words(all.length, p.kind === 'person' ? 'action' : p.kind) : all[0]; };
/* The outline of a part. `m` is 1 for its own shape and goes to 0 as it grows into a card, which is a plain box. What is outside looks as it does on
   the map of the code. Code is a box there and here; a decision, which is one line of it, has points at its sides, and an end is round. */
const POINT = .3;
function partShape(p, {x, y, w, h, s}, m) {
  if (p.kind === 'decision' && m > .02) { const e = h * POINT * m; g.beginPath(); g.moveTo(x + e, y); g.lineTo(x + w - e, y); g.lineTo(x + w, y + h / 2); g.lineTo(x + w - e, y + h); g.lineTo(x + e, y + h); g.lineTo(x, y + h / 2); return g.closePath(); }
  pill(x, y, w, h, (atEnd(p) ? h / 2 : ofStates(p) ? stateRound(p, h) : SYS[p.kind] ? Math.min(7, h * .16) : 0) * m);
}
const ownShape = p => ofTime(p) || !!p.logic || !!p.idea || ofStates(p) || !!SYS[p.kind];
/* The ground of a part in its own shape. */
function partGround(n, q, on) {
  const p = n.part, m = 1 - ease(0, .5, Math.max(q.lens || 0, q.t || 0)), hue = partHue(p), a = g.globalAlpha; if (p.kind === 'start') return startDot(q, hue); partShape(p, q, m); g.fillStyle = p.logic ? P.tile : P.bg; g.fill(); g.shadowBlur = 0; g.globalAlpha = a * (on ? .16 : p.logic ? .05 : .09); g.fillStyle = hue; g.fill(); g.globalAlpha = a; g.strokeStyle = p.logic && !on ? hue + 'aa' : hue; g.lineWidth = on ? 2 : clamp(q.w / 172 * 1.4, .7, p.logic ? 1.1 : 1.4); if (p.idea) g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); if (p.last && m > .05 && q.w > 40) lastLine(p, q, m, hue);
}
/* A wire ends at the shape and not at the box around it. `v` is where it comes in, `side` whether that is at the left or right. */
function meets(n, q, [x, y], side) {
  const p = n.part; if (!p || opened(n) > .5) return q; const mx = q.x + q.w / 2, my = q.y + q.h / 2, dx = Math.min(1, Math.abs(x - mx) / (q.w / 2)), dy = Math.min(1, Math.abs(y - my) / (q.h / 2)); let a = 1;
  if (p.kind === 'decision') a = side ? 1 - dy * q.h * POINT / (q.w / 2) : Math.min(1, (1 - dx) * q.w / 2 / (q.h * POINT)); else if (atEnd(p)) { const r = q.h / 2, u = side ? dy * r : Math.max(0, Math.abs(x - mx) - (q.w / 2 - r)), c = r - Math.sqrt(Math.max(0, r * r - u * u)); a = 1 - c / (side ? q.w / 2 : r); }
  return side ? {x: mx - q.w / 2 * a, y: q.y, w: q.w * a, h: q.h} : {x: q.x, y: my - q.h / 2 * a, w: q.w, h: q.h * a};
}
function flowWay(l, pts) { const end = (n, e, m) => { const q = formNow(n); return meets(n, q, [sx(e[0]), sy(e[1])], Math.abs(e[1] - m[1]) < 1e-6 * n.h + 1e-9 || Math.abs(sy(e[1]) - sy(m[1])) < .05); }; return curves(pts, end(l.a, pts[0], pts[1]), end(l.b, pts[pts.length - 1], pts[pts.length - 2])); }
/* What stands in a decision, a loop, a wait or an end: its sign and its question or name, and under it how the code says it. Set as on any tile. */
function logicTile(n, q, a) {
  const p = n.part, hue = partHue(p), s = clamp(q.w / (172 * partSize(p)[0]), .3, 1.5), sign = partSign(p), D = p.kind === 'decision', E = atEnd(p), in1 = D ? q.h * POINT * .62 : E ? 5 * s : 0, mid = q.y + q.h / 2; g.globalAlpha = a;
  if (13 * s < 7.4) return smallName(p.name, q, s1 => mark3(sign, q.x + q.w / 2, mid, clamp(q.h * .55, 5, s1), hue)); const x = q.x + in1 + 28 * s, w = q.w - 2 * in1 - 28 * s - (D ? 4 : 9) * s, long = p.idea && !E && onLines(p.name, BOLD, 13 * s, w, 3).length > 2, px = (long ? 11.4 : 13) * s, name = onLines(p.name, BOLD, px, w, long ? 4 : 2), cp = 10 * s, code = cp >= 6.4 && p.logic.line && !(E && name.length > 1) ? logicText(p.logic) : '', high = name.length * px * 1.2 + (code ? cp * 1.5 : 0); let y = mid - high / 2 + px * .6;
  mark3(sign, q.x + in1 + 15 * s, y, 13 * s, hue, Math.max(.9, 1.3 * s)); g.fillStyle = P.ink; for (const t of name) { put(t, x, y + .5, px, BOLD, w); y += px * 1.2; } if (code) { g.fillStyle = p.gone.length ? P.red : P.dim; put(clip(code, CODE, cp, w), x, y + cp * .2, cp, CODE); }
}
/* In a small part only its name, and only its sign when that does not fit either. */
function smallName(name, q, sign) { const px = 7.5, rows = onLines(name, BOLD, px, q.w * .84, 3); if (q.w < 42 || rows.length * px * 1.15 > q.h - 3 || rows.some(t => textW(t, BOLD) * px > q.w * .92)) return sign(16); g.fillStyle = P.ink; rows.forEach((t, i) => put(t, q.x + (q.w - textW(t, BOLD) * px) / 2, q.y + q.h / 2 + (i - (rows.length - 1) / 2) * px * 1.15 + .5, px, BOLD)); }
/* A text on a few lines, the last one cut when there is more. */
function onLines(s, face, size, wide, max) { const out = []; let l = ''; for (const t of s.split(' ')) { const v = l ? l + ' ' + t : t; if (l && textW(v, face) * size > wide) { out.push(l); l = t; } else l = v; } if (l) out.push(l); if (out.length > max) { out.length = max; out[max - 1] = clip(out[max - 1] + ' …', face, size, wide); } return out; }
/* A part of the flow, as the tile it is on the map of the code, with its name for people, which code that is, and what it does here. */
function partTile(n, q, a) {
  if (n.part.logic) return logicTile(n, q, a); if (ofStates(n.part)) return stateTile(n, q, a); if (ofTime(n.part)) return timeTile(n, q, a);
  const p = n.part, L = levelOver(n), sys = !!SYS[p.kind], hue = p.gone.length && !p.ids.length ? P.red : partHue(p), s = clamp(Math.min(q.w / 172, q.h / 88), .3, 1.5), px = 13.5 * s; g.globalAlpha = a;
  /* A part with a flow in it looks like the first of a few sheets. */
  if (n.inflow) { g.strokeStyle = n === hot ? P.hue : P.dim; g.lineWidth = 1; for (const i of [1, 2]) { const o = 4.5 * s * i; g.globalAlpha = a * (i === 1 ? .9 : .5); g.beginPath(); g.moveTo(q.x + o, q.y - o); g.lineTo(q.x + q.w + o, q.y - o); g.lineTo(q.x + q.w + o, q.y + q.h - o); g.stroke(); } g.globalAlpha = a; }
  const sign = (x, y, r) => sys ? mark3(p.kind, x, y, r * 3.3, hue, Math.max(.9, 1.4 * s)) : n.inflow ? mark3(isSeq(n.inflow) ? 'sequence' : 'flow', x, y, r * 2.8, P.soft, Math.max(.9, 1.3 * s)) : icon(n, x, y, r, P.soft);
  if (px < 7.4) return smallName(p.name, q, () => q.w > 16 && sign(q.x + q.w / 2, q.y + q.h / 2, Math.min(5, q.h * .22)));
  const open1 = n.kids.length || n.code, x = q.x + (sys ? 45 : 28) * s, end = q.x + q.w - 9 * s, top = q.y + (sys ? 15 : 18) * s, w = end - x - (open1 ? 13 * s : 0); if (sys) { const z = 30 * s; g.globalAlpha = a * .24; pill(q.x + 7 * s, q.y + 7 * s, z, z, 4 * s); g.fillStyle = hue; g.fill(); g.globalAlpha = a; sign(q.x + 22 * s, q.y + 22 * s, 5.2 * s); } else sign(q.x + 15 * s, top, 5.2 * s);
  if (open1) expand(q.x + q.w - 13 * s, top, 4 * s, n === hot ? sys ? hue : P.hue : P.dim);
  const code = n.inflow ? isStates(n.inflow) ? words(stateCount(n.inflow), 'state') + ', ' + words(n.inflow.steps.length, 'change') : isTime(n.inflow) ? 'timeline, ' + words(n.inflow.steps.length, 'event') : isSeq(n.inflow) ? 'sequence, ' + words(n.inflow.steps.length, 'message') : (isSketch(n.inflow) ? 'sketch, ' : 'flow, ') + words(n.inflow.steps.length, 'step') : p.gone.length ? 'no longer in the code' : p.tables.length === p.ids.length && p.ids.length ? words(p.ids.length, 'table') : p.ids.length > 1 ? words(p.ids.length, 'piece') + ' of code' : p.ids.length ? bare(p.ids[0]) + (n.kind === 'file' || n.kind === 'folder' ? '' : ' in ' + n.path.split('/').slice(-2).join('/')) : ENTER1[p.kind] ? (entered(p, L) || p.system) : p.system, cp = 10.5 * s, sp = 11.5 * s; let y = top;
  g.fillStyle = P.ink; for (const t of onLines(p.name, BOLD, px, w, p.idea && !p.say && !sys ? 3 : 2)) { put(t, x, y + .5, px, BOLD, w); y += px * 1.25; } y += (sys ? 1 : .5) * s; if (code) { g.fillStyle = p.gone.length ? P.red : P.dim; put((/ in |^\/|^[A-Z]+ \//.test(code) ? clipMid : clip)(code, CODE, cp, end - x), x, y, cp, CODE); y += cp * 1.1; }
  const X = sys ? q.x + 10 * s : x, W1 = end - X; y = Math.max(y + 7 * s, sys ? q.y + 48 * s : 0); if (sp < 7) return; g.fillStyle = P.soft; for (const t of !p.say ? [] : onLines(p.say, TEXT, sp, W1, Math.max(0, Math.floor((q.y + q.h - 5 * s - y + sp * .6) / (sp * 1.28))))) { put(t, X, y, sp, TEXT, W1); y += sp * 1.28; }
}
/* The ways of the steps, in world measure. Between two columns that stand next to each other each step has its own place at both ends and its own
   track, in an order in which none has to cross another. The few that go further find their way round the parts like all other wires. */
function flowTracks(n) {
  if (!n.kids.length) return Object.assign([], {gap: 0, unit: 1}); const L = n.inflow.steps.map((s, i) => ({s, i, a: n.lvl.parts.get(s.from), b: n.lvl.parts.get(s.to)})).filter(l => l.a && l.b), key = [n.x, n.w, n.kids[0].w, n.kids[0].x].join(); if (n.lvl.tracks && n.lvl.tracks.key === key) return n.lvl.tracks;
  const mx = c => c.x + c.w / 2, near = n.w / 500, xs = []; for (const x of n.kids.map(mx).sort((a, b) => a - b)) if (!xs.length || x - xs[xs.length - 1] > near) xs.push(x); const own1 = n.own && handRoom(n), col = own1 ? own1.col : c => xs.findIndex(x => Math.abs(x - mx(c)) <= near), broad = xs.map(x => Math.max(...n.kids.filter(c => Math.abs(mx(c) - x) <= near).map(c => c.w))), my = c => c.y + c.h / 2, ends = new Map(), upright = !own1 && (n.upright ?? n.h > n.w * 1.1), put = (c, side, l, far) => { const id = c.seq + side; if (!ends.has(id)) ends.set(id, {c, list: []}); ends.get(id).list.push({l, far, first: l.a === c}); };
  const between = l => n.kids.some(c => c !== l.a && c !== l.b && col(c) === col(l.a) && my(c) > Math.min(my(l.a), my(l.b)) && my(c) < Math.max(my(l.a), my(l.b)));
  for (const l of L) if (l.a === l.b) l.by = 'own'; else { const d = col(l.b) - col(l.a); l.by = upright ? null : Math.abs(d) === 1 ? 'side' : d === 0 ? between(l) ? 'loop' : 'down' : null; if (own1) l.by = own1.by(l.a, l.b); if (l.by === 'side') { put(l.a, d > 0 ? 'r' : 'l', l, my(l.b)); put(l.b, d > 0 ? 'l' : 'r', l, my(l.a)); } else if (l.by === 'loop') { put(l.a, 'r', l, my(l.b)); put(l.b, 'r', l, my(l.a)); } else if (l.by === 'down') { const low = my(l.b) > my(l.a); put(l.a, low ? 'b' : 't', l, l.i); put(l.b, low ? 't' : 'b', l, l.i); } }
  for (const [id, {c, list}] of ends) { const flat = /[bt]$/.test(id); list.sort((a, b) => a.far - b.far || a.l.i - b.l.i); list.forEach((e, j) => { const f = (j + 1) / (list.length + 1); e.l[e.first ? 'p' : 'q'] = flat ? [c.x + c.w * f, /b$/.test(id) ? c.y + c.h : c.y] : [/r$/.test(id) ? c.x + c.w : c.x, c.y + c.h * f]; e.l[e.first ? 'pn' : 'qn'] = list.length; }); }
  /* A step that can go straight does. */
  for (const l of L) if (l.by === 'side') { const fits = (c, y) => { const e = c.part && c.part.kind === 'decision' ? .42 : .14; return y > c.y + c.h * e && y < c.y + c.h * (1 - e); }; if (l.qn === 1 && fits(l.b, l.p[1])) l.q[1] = l.p[1]; else if (l.pn === 1 && fits(l.a, l.q[1])) l.p[1] = l.q[1]; }
  /* Two steps that cross between two columns never share a height there: they would read as one wire. */
  const bent = L.filter(l => l.by === 'side' && Math.abs(l.p[1] - l.q[1]) > .01); for (const l of bent) for (const o of bent) if (l !== o && Math.min(col(l.a), col(l.b)) === Math.min(col(o.a), col(o.b))) { const [A, B] = l.p[0] < l.q[0] ? [l.a, l.p] : [l.b, l.q], [C, E] = o.p[0] < o.q[0] ? [o.b, o.q] : [o.a, o.p]; if (A !== C && Math.abs(B[1] - E[1]) < C.h * .04) E[1] += C.h * .13; }
  const lanes = new Map(); for (const l of L) if (l.by === 'side' && Math.abs(l.p[1] - l.q[1]) > .01) { const right1 = l.p[0] < l.q[0], [A, B] = right1 ? [l.p, l.q] : [l.q, l.p], up1 = B[1] < A[1], id = Math.min(col(l.a), col(l.b)) + (up1 ? 'u' : 'd'); if (!lanes.has(id)) lanes.set(id, []); { const c0 = Math.min(col(l.a), col(l.b)); lanes.get(id).push({l, y: up1 ? A[1] : -A[1], x0: own1 ? own1.gaps[c0][0] : xs[c0] + broad[c0] / 2, x1: own1 ? own1.gaps[c0][1] : xs[c0 + 1] - broad[c0 + 1] / 2}); } }
  /* Steps up and steps down between the same columns each have their own half, so that two never lie on one line. */
  for (const [id, list] of lanes) { list.sort((a, b) => a.y - b.y); const other = lanes.has(id.slice(0, -1) + (/u$/.test(id) ? 'd' : 'u')), [f, t] = !other ? [.34, .66] : /u$/.test(id) ? [.3, .46] : [.54, .7]; list.forEach((e, j) => e.l.x = lerp(e.x0, e.x1, list.length === 1 ? (f + t) / 2 : f + (t - f) * j / (list.length - 1))); }
  const unit = Math.max(...broad), gap = own1 ? clamp(Math.max(0, ...own1.gaps.map(([a, b]) => b - a)), unit * .3, unit * .9) : xs.length > 1 ? xs[1] - xs[0] - unit : unit * .5; { const by = new Map(); for (const l of L) if (l.by === 'loop') { if (!by.has(col(l.a))) by.set(col(l.a), []); by.get(col(l.a)).push(l); } for (const list of by.values()) list.sort((a, b) => Math.abs(a.p[1] - a.q[1]) - Math.abs(b.p[1] - b.q[1]) || a.i - b.i).forEach((l, j) => l.out = gap * (list.length === 1 ? .2 : .1 + .18 * j / (list.length - 1))); } for (const l of L) l.pts = l.by === 'side' ? l.x === undefined ? [l.p, l.q] : [l.p, [l.x, l.p[1]], [l.x, l.q[1]], l.q] : l.by === 'loop' ? (x => [l.p, [x, l.p[1]], [x, l.q[1]], l.q])(Math.max(l.p[0], l.q[0]) + l.out) : l.by === 'down' ? Math.abs(l.p[0] - l.q[0]) < .01 ? [l.p, l.q] : [l.p, [l.p[0], (l.p[1] + l.q[1]) / 2], [l.q[0], (l.p[1] + l.q[1]) / 2], l.q] : null;
  /* A step inside one part is a small loop on top of it. */
  for (const c of n.kids) { const own = L.filter(l => l.by === 'own' && l.a === c), wide1 = Math.min(c.w * .2, c.w * .8 / (own.length || 1) * .6), up1 = Math.min(c.h * .2, gap * .3); own.forEach((l, j) => { const x = c.x + c.w * (.9 - .8 * (own.length - j - .5) / Math.max(own.length, 3)); l.pts = [[x - wide1 / 2, c.y], [x - wide1 / 2, c.y - up1], [x + wide1 / 2, c.y - up1], [x + wide1 / 2, c.y]]; }); }
  if (own1) flowKept(n, L); L.key = key; L.gap = gap; L.unit = unit; return n.lvl.tracks = L;
}
/* When one part is moved or a step comes in, the other steps keep their way. A way is kept with its drawing, seen from the part it leaves and in the size
   of the parts, and used again as long as both its parts stand the same to each other and no other part has come to lie on it. */
const waysKept = new WeakMap(), wayName = (d, s) => [s.from, s.to, d.steps.filter(o => o.from === s.from && o.to === s.to).indexOf(s)].join('\0');
function flowKept(n, L) {
  const old = waysKept.get(n.inflow); if (!old) return; const {w, h} = n.own;
  const clear = (l, pts) => pts.slice(1).every((q, i) => { const p = pts[i], x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]); return n.kids.every(c => c === l.a || c === l.b || x1 <= c.x - w * .04 || x0 >= c.x + c.w + w * .04 || y1 <= c.y - h * .04 || y0 >= c.y + c.h + h * .04); });
  /* The first way that is free again wins, so that a line goes back when what stood in its way is gone. */
  for (const l of L) { const pts = (old.get(wayName(n.inflow, l.s)) || []).filter(e => Math.abs((l.b.x - l.a.x) / w - e.dx) < .02 && Math.abs((l.b.y - l.a.y) / h - e.dy) < .02).map(e => e.pts.map(([x, y]) => [l.a.x + x * w, l.a.y + y * h])).find(pts => clear(l, pts)); if (pts) l.pts = pts; else l.fresh = old.size > 0; }
}
/* While a part is being dragged the ways from before are kept, so that they come back when it has passed. The last few places are remembered too, for undo. */
function flowKeep(n, all) {
  if (!n.own || hand && hand.drag) return; const {w, h} = n.own, old = waysKept.get(n.inflow) || new Map(); waysKept.set(n.inflow, old); for (const l of all) { const pts = all.aside.get(l.i) || l.pts, name = wayName(n.inflow, l.s), dx = (l.b.x - l.a.x) / w, dy = (l.b.y - l.a.y) / h; if (!pts) continue; const way = pts.map(([x, y]) => [(x - l.a.x) / w, (y - l.a.y) / h]), had = old.get(name) || []; if (!had.some(e => Math.abs(e.dx - dx) < .02 && Math.abs(e.dy - dy) < .02 && e.pts.length === way.length && e.pts.every(([x, y], i) => Math.abs(x - way[i][0]) < .05 && Math.abs(y - way[i][1]) < .05))) old.set(name, [...had, {dx, dy, pts: way}].slice(-8)); }
}
/* Two steps on one line read as one. A way that was found round the parts moves aside where it would lie on another, as long as it stays clear of the parts. One that runs along the edge of a part moves off it too. */
function flowApart(all, kids, tol) {
  const segs = pts => pts.slice(1).map((q, i) => { const p = pts[i], v = Math.abs(p[0] - q[0]) < Math.abs(p[1] - q[1]) ? 0 : 1; return {i, v, at: (p[v] + q[v]) / 2, a: Math.min(p[1 - v], q[1 - v]), b: Math.max(p[1 - v], q[1 - v])}; }), on = (s, t) => s.v === t.v && Math.abs(s.at - t.at) < tol * .8 && Math.min(s.b, t.b) - Math.max(s.a, t.a) > tol * .5;
  const clear = (l, pts) => segs(pts).every((s, i, list) => kids.every(c => { const own = c === l.a && i === 0 || c === l.b && i === list.length - 1, x = s.v ? [s.a, s.b] : [s.at, s.at], y = s.v ? [s.at, s.at] : [s.a, s.b]; return own || x[1] <= c.x || x[0] >= c.x + c.w || y[1] <= c.y || y[0] >= c.y + c.h; })), close = (c, s) => { const m = tol, x = s.v ? [s.a, s.b] : [s.at, s.at], y = s.v ? [s.at, s.at] : [s.a, s.b]; return x[1] > c.x - m && x[0] < c.x + c.w + m && y[1] > c.y - m && y[0] < c.y + c.h + m; }, hugs = (l, x, i, end) => kids.filter(b => !(b === l.a && !i || b === l.b && i === end) && close(b, x)).length, fits = (c, s) => { const lo = s.v ? c.y : c.x, len = s.v ? c.h : c.w; return s.at > lo + len * .05 && s.at < lo + len * .95; };
  const laid = all.filter(l => !l.far).flatMap(l => segs(l.pts)), out = new Map(); for (const l of all) if (l.far) {
    let pts = l.pts.map(p => [...p]); for (let turn = 0; turn < 6; turn++) {
      /* An end that is not moved may stay where it was found, also close to a corner. */
      const was1 = segs(pts), from1 = [was1[0].at, was1[was1.length - 1].at], hits = was1.filter((s, i, list) => laid.some(t => on(s, t)) || hugs(l, s, i, list.length - 1)); if (!hits.length) break; const end = pts.length - 2, clash = next => segs(next).reduce((c, x, i, list) => c + 10 * laid.filter(t => on(x, t)).length + hugs(l, x, i, list.length - 1), 0), ok = next => clear(l, next) && segs(next).every((x, i, list) => (i || fits(l.a, x) || x.at === from1[0]) && (i < list.length - 1 || fits(l.b, x) || x.at === from1[1])); let moved = null, least = clash(pts);
      for (const s of hits) {
        const shift = (o1, o2) => { const next = pts.map(p => [...p]); next[s.i][s.v] += o1 * tol; next[s.i + 1][s.v] += o2 * tol; return next; }, offer = next => { const c = next && ok(next) ? clash(next) : Infinity; if (c < least) { least = c; moved = next; } }, STEPS = [1, -1, 2, -2, 3, -3, 4, -4], first = s.i === 0; for (const o of STEPS) offer(shift(o, o));
        /* Or together with the one after or before it, when that would then lie on another. */
        if (least) for (const j of [s.i + 1, s.i - 1]) if (j >= 0 && j <= end) for (const o of STEPS) for (const o1 of STEPS) { const next = shift(o, o); next[j][1 - s.v] += o1 * tol; next[j + 1][1 - s.v] += o1 * tol; offer(next); }
        /* Next to a part it can also leave at one height and go on at another. */
        if (least && first !== (s.i === end)) for (const o of [0, ...STEPS]) for (const o1 of [0, ...STEPS]) if (o1 !== o) {
          const next = first ? shift(o1, o) : shift(o, o1), [p, q] = first ? [next[s.i], next[s.i + 1]] : [next[s.i + 1], next[s.i]], w = 1 - s.v; if (Math.abs(q[w] - p[w]) < tol * 6) continue; const a = [0, 0], b = [0, 0]; a[w] = b[w] = p[w] + Math.sign(q[w] - p[w]) * tol * 2; a[s.v] = p[s.v]; b[s.v] = q[s.v]; next.splice(s.i + 1, 0, ...(first ? [a, b] : [b, a])); offer(next); }
        if (!least) break;
      } if (!moved) break; pts = moved; }
    out.set(l.i, pts); laid.push(...segs(pts)); } return out;
}
/* Which steps are bright: the one that plays, those of the part you point at, or all. */
function stepOn(s, i, L) { if (mask.near) return mask.near.L === L && mask.near.i === i; let h = lit() && partHolding(lit()); while (h && levelOver(h) !== L) h = partHolding(h.parent); return h ? s.from === h.part.id || s.to === h.part.id : mask.lv !== L || mask.step < 0 || mask.step === i; }
/* An answer goes back, and a loop goes round: neither looks like a step on. */
const stepHue = s => s.refused ? P.red : s.how === 'answer' ? P.back : s.how === 'round' ? P.turn : P.hue, stepTag = s => [s.refused ? 'refused' : '', s.later ? 'later' : '', s.when || ''].filter(Boolean).join(', ');
function drawFlow(n, a) {
  if (isSeq(n.inflow)) return drawSeq(n, a); if (isTime(n.inflow)) return drawTime(n, a);
  n.lvl.lines = []; if (!mask.seen.includes(n)) mask.seen.push(n); if (n === root && risen() < 1) return; a *= n === root && mask.born ? ease(RISE, RISE + 450, performance.now() - mask.born) : 1; if (a < 1 && n === root) changing = true;
  /* The ways are looked for in pixels, so nearer by they could come out another way. A sketch keeps the ones it has: its lines stay where they are while you zoom. */
  const all = flowTracks(n), far = all.filter(l => !l.pts), found = all.still ? all.found : far.length ? ways(n, 'flow', () => far.map(l => ({...l, net: 'f' + l.i, first: true}))) : [];
  if (isSketch(n.inflow) && !fly && !pend) all.still = true;
  if (all.found !== found) { all.found = found; all.aside = flowApart(all.map(l => l.pts ? l.fresh ? {...l, far: true} : l : {...l, far: true, pts: (found.find(r => r.link.i === l.i) || {}).pts}).filter(l => l.pts), n.kids, all.unit * .055); flowKeep(n, all); }
  for (const l of all) { const pts = all.aside.get(l.i) || l.pts || n.own && handWay(l); if (pts) n.lvl.lines.push({s: l.s, i: l.i, on: stepOn(l.s, l.i, n), way: flowWay(l, pts)}); }
  for (const l of [...n.lvl.lines].sort((x, y) => x.on - y.on)) { const now1 = mask.lv === n && mask.step === l.i || !!mask.near && l.on; g.globalAlpha = a * (l.on ? 1 : isSketch(n.inflow) ? .5 : .22); g.strokeStyle = g.fillStyle = stepHue(l.s); g.lineWidth = now1 ? 3 : 1.7; g.setLineDash(isSketch(n.inflow) ? [4, 4] : l.s.later ? [7, 5] : []); g.beginPath(); trace(l.way); g.stroke(); g.setLineDash([]); tip(l.way, now1 ? 5.5 : 4.5); }
}
/* A number, as it stands on a wire, in the list and in the code. */
function stepNo(i, x, y, r, hue) { g.fillStyle = hue; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = P.on; const s = String(i + 1), px = r * 1.15; put(s, x - textW(s, CODEB) * px / 2, y + .5, px, CODEB); }
/* The words of each step stand on its wire: the number and then the words, with nothing around them but a gap in the wire. Where the wire is too short to
   hold them they stand next to it. They are read after the parts, so they are smaller than what a part says and on two lines at most; all of them show for
   the step that plays and the one you point at. Where parts are too small to say something, the numbers are enough. */
function flowWords(n, lines, px, hit, used) {
  const free = n.lvl.tracks.gap * k, points = new Map(lines.map(l => [l, Array.from({length: 41}, (_, j) => along(l.way, j / 40))])), out = [], tiny = n.lvl.tracks.unit * k < 88, high = px * 1.22, tight = isSketch(n.inflow) && !tiny, lim = tight ? 3 : 2;   /* in a sketch words keep away from the parts where they can */
  const crowd = (l, q) => { let c = 0; for (const [o, ps] of points) if (o !== l) c += Math.min(4, ps.filter(p => hits2(q, ...p)).length) * 2; return c; };
  for (const l of [...lines].sort((x, y) => x.i - y.i)) {
    const say = tiny ? '' : l.s.say, no = textW(String(l.i + 1), CODEB) * px, set = new Map(), wrap = w => { w = Math.round(w); if (!set.has(w)) { const all = say ? onLines(say, TEXT, px, w, 99) : [], rows = all.length > lim ? onLines(say, TEXT, px, w, lim) : all; set.set(w, {rows, cut: all.length > lim || !say && !!l.s.say, w: (rows.length ? Math.max(...rows.map(t => textW(t, TEXT) * px)) + px * .5 : 0) + no, h: Math.max(1, rows.length) * high}); } return set.get(w); };
    const pieces = l.way.filter(p => Math.abs(p[0] - p[6]) < .05 || Math.abs(p[1] - p[7]) < .05).map(p => ({p, lies: Math.abs(p[1] - p[7]) < .05, long: Math.abs(p[0] - p[6]) + Math.abs(p[1] - p[7])})), most = Math.max(...pieces.map(p => p.long)); let best = null;
    const offer = (v, x, y, on, c) => { const m = on ? 4 : 0, q = {x: x - v.w / 2 - m, y: y - v.h / 2 - (on ? 1 : 0), w: v.w + 2 * m, h: v.h + (on ? 2 : 0)}; c += (v.rows.length > 1 ? .8 : 0) + (v.cut && say ? 5 : 0) + (say && !v.rows.length ? 14 : 0); if (best && best.c <= c || hit(q)) return; if (tight && used.some(u => hits3(u, {x: q.x - 9, y: q.y - 9, w: q.w + 18, h: q.h + 18}))) c += 2.6; c += crowd(l, q); if (!best || c < best.c) best = {c, q, on, rows: v.rows, cut: v.cut}; };
    const bare1 = {rows: [], cut: !!l.s.say, w: no, h: high}; for (const {p, lies, long} of pieces) for (const t of [.5, .38, .62, .25, .75]) {
      const x = lerp(p[0], p[6], t), y = lerp(p[1], p[7], t), end = Math.min(t, 1 - t) * 2 * long, far = Math.abs(t - .5) * 5 + (1 - long / most) * 1.5; if (end > (lies ? no : high) + 12) offer(bare1, x, y, true, far); if (!say) continue;
      for (const wide1 of lies ? [190, free * .94, free * .72] : [150, free * .9, free * .6]) { if (wide1 < 34) continue; const v = wrap(wide1); if (end > (lies ? v.w : v.h) + 30) offer(v, x, y, true, far); if (lies) { offer(v, x, y - v.h / 2 - 3, false, far + 2); offer(v, x, y + v.h / 2 + 3, false, far + 2.6); } else { offer(v, x + v.w / 2 + 6, y, false, far + 2); offer(v, x - v.w / 2 - 6, y, false, far + 2.3); } }
    }
    if (!best) continue; used.push(best.q); out.push({l, x: best.q.x + best.q.w / 2, y: best.q.y + best.q.h / 2, no, ...best});
  }
  return out;
}
/* The step under the mouse: its number, its words or its wire. */
function stepUnder(x, y) {
  if (!onMask() || dives.length) return null; for (const L of [...mask.drawn || []].reverse()) { const said = L.lvl.said; if (!said) continue; let near = null; for (const l of L.lvl.lines) for (let j = 0; j <= 60; j++) { const [a, b] = along(l.way, j / 60), d = Math.hypot(a - x, b - y); if (d < 9 && (!near || d < near.d)) near = {d, i: l.i}; } const e = said.list.find(e => Math.hypot(e.x - x, e.y - y) < 9 || hits2(e.q, x, y)); if (e || near) return {L, i: e ? e.l.i : near.i}; } return null;
}
function maskNear(st) { if (!mask) return false; const old = mask.near; if (!(st && old ? st.L === old.L && st.i === old.i : st === (old || null))) { mask.near = st; dirty(); } return !!st; }
function maskPick(st) { if (maskLevel(st.L) || !$('panel').classList.contains('mask')) { if (maskSide(st.L)) maskPanel(st.L); } mask.on = false; mask.step = st.i; mask.clock = 0; hot = null; maskMark(); dirty(); }
/* The answers of a decision or a loop stand where their wire leaves it, so that they are read before the step itself. */
function flowTags(lines, px, hit, used) {
  const out = []; for (const l of lines) if (stepTag(l.s)) { const s = clip(stepTag(l.s), CODEB, px, 90), w = textW(s, CODEB) * px + 8, h = px + 6, long = l.way.length ? along(l.way, 1) : [0, 0], [x0, y0] = along(l.way, 0); for (const t of [.04, .08, .12, .17, .23, .3, .4]) { const [x, y] = along(l.way, t), right1 = Math.abs(y - y0) < 2 ? Math.sign(long[0] - x0) || 1 : 0, q = {x: x - (right1 ? w / 2 - right1 * w / 2 : w / 2), y: y - h / 2, w, h}; if (hit({x: q.x - 2, y: q.y - 2, w: w + 4, h: h + 4})) continue; used.push(q); out.push({l, q, s}); break; } } return out;
}
/* Above the parts: the number and the words of each step, and the dot. From the level at the top to the one you are in. */
function drawFlowTop() {
  if (!onMask()) return; const all = mask.drawn = mask.seen; mask.seen = []; if (dives.length) return;
  if (!fly) { const L = levelOf(current()); if (maskLevel(L) && $('panel').classList.contains('mask') && !$('panel').hidden) maskPanel(L); } for (const n of all) flowTop(n);
}
const hits3 = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function flowTop(n) {
  if (isSeq(n.inflow)) return seqTop(n); if (isTime(n.inflow)) return timeTop(n);
  if (n === root && risen() < 1) return; const d = n.inflow, {lines} = n.lvl, seen = !n.kids.some(c => opened(c) > .5), a = n !== root ? ease(.45, 1, opened(n)) : mask.born ? ease(RISE, RISE + 450, performance.now() - mask.born) : 1, mine = mask.lv === n; if (!lines.length) return;
  const m = room(), box = {x0: Math.max(m.l - 10, sx(n.x)), x1: Math.min(W - m.r + 12, sx(n.x + n.w)), y0: Math.max(m.t - 8, sy(n.y + n.head)), y1: Math.min(H - m.b + 10, sy(n.y + n.h))}, used = n.kids.map(c => opened(c) > .5 ? {x: sx(c.x), y: sy(c.y), w: c.w * k, h: c.h * k} : spot(c)).concat((n.zones || []).map(z => ({x: sx(n.x + z.x) - 4, y: sy(n.y + n.head + z.y), w: Math.min(z.w * k * .8, textW(z.name, BOLD) * clamp(n.w * k * .024, 9, 24)) + 8, h: n.w * k * .036}))), hit = q => q.x < box.x0 || q.x + q.w > box.x1 || q.y < box.y0 || q.y + q.h > box.y1 || used.some(u => u.x < q.x + q.w && u.x + u.w > q.x && u.y < q.y + q.h && u.y + u.h > q.y);
  const px = clamp(n.lvl.tracks.unit * k / 172 * 9.8, 7, 11), ground = n === root ? P.bg : P.field, key = [k, cx, cy, W, H, m.r, lines.length, ...used.flatMap(u => [u.x, u.y, u.w].map(Math.round))].join(); if (!n.lvl.said || n.lvl.said.key !== key) { const tags = n.lvl.tracks.unit * k < 88 ? [] : flowTags(lines, px, hit, used); n.lvl.said = {key, tags, list: flowWords(n, lines, px, hit, used)}; } const said = n.lvl.said;
  flowPlays(n, lines, a);
  const hue = l => stepHue(l.s), full = [], say1 = (l, rows, x, y, px, no, ink) => { g.fillStyle = hue(l); put(String(l.i + 1), x, y + px * .61, px, CODEB); g.fillStyle = ink; rows.forEach((t, j) => put(t, x + no + px * .5, y + (j + .5) * px * 1.22, px, TEXT)); };
  for (const e of said.list) {
    const {l, q, on: gap, rows, no} = e, on = lines.find(o => o.i === l.i).on, now1 = mask.near ? mask.near.L === n && mask.near.i === l.i : mine && mask.step === l.i; if (now1 && l.s.say && e.cut) { full.push(e); continue; }
    if (gap) { g.globalAlpha = a; g.fillStyle = ground; g.fillRect(q.x, q.y, q.w, q.h); } g.globalAlpha = a * (on ? 1 : .35); if (shot) g.halo = gap ? '' : ground; say1(l, rows, q.x + (gap ? 4 : 0), q.y + (gap ? 1 : 0), px, no, now1 ? P.ink : P.soft); if (shot) g.halo = '';
  }
  for (const {l, q, s} of said.tags) { const on = lines.find(o => o.i === l.i).on; g.globalAlpha = a * (on ? 1 : .35); g.fillStyle = ground; g.fillRect(q.x, q.y, q.w, q.h); g.fillStyle = P.turn; put(s, q.x + 4, q.y + q.h / 2 + .5, px, CODEB); }
  /* Words that did not fit, for as long as they are asked for. They go below a tag such as "refused" or "later", not over it. */
  for (const {l, x, y} of full) { const p1 = Math.max(px, 10), no = textW(String(l.i + 1), CODEB) * p1, rows = onLines(l.s.say, TEXT, p1, 180, 6), w = Math.max(...rows.map(t => textW(t, TEXT) * p1)) + no + p1 * .5, h = rows.length * p1 * 1.22, X = clamp(x - w / 2, 8, Math.max(8, W - m.r - w - 8)), tag = said.tags.find(t => hits3(t.q, {x: X - 5, y: y - h / 2 - 3, w: w + 10, h: h + 6})), Y = clamp(tag ? tag.q.y + tag.q.h + 5 : y - h / 2, m.t, H - m.b - h); g.globalAlpha = a; g.fillStyle = ground; g.fillRect(X - 5, Y - 3, w + 10, h + 6); say1(l, rows, X, Y, p1, no, P.ink); }
}
/* The dot: along the step that plays, then it stands at the part it reached while the words are read. It goes under the words, so it never covers what is being read. */
function flowPlays(n, lines, a) {
  const d = n.inflow, seen = !n.kids.some(c => opened(c) > .5), mine = mask.lv === n;
  const dot = (l, t, glow) => { const [x, y] = along(l.way, t); if (lens && lens.grow > .3 && hits2(spot(lens), x, y)) return; g.globalAlpha = .22 * glow; g.fillStyle = P.ink; g.beginPath(); g.arc(x, y, 6 + 5 * glow, 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, 4.8, 0, 7); g.fill(); };
  const at = performance.now(), past = mine ? Math.min(at - (mask.at || at), 250) : 0; if (mine) mask.at = at; if (!mine || calm.matches || fly || live() || !seen) {} else if (mask.clock += past, mask.step >= 0) {
    moving = true; const s = d.steps[mask.step], l = lines.find(l => l.i === mask.step), all = GOES + stands(s); if (l) { const t = clamp(mask.clock / GOES, 0, 1); dot(l, ease(0, 1, t), t < 1 ? 1 : .5 + .5 * Math.cos((mask.clock - GOES) / 260)); }
    if (mask.clock > all) { mask.clock = 0; if (mask.on) { mask.step++; if (mask.step >= d.steps.length) { mask.step = -1; mask.on = false; } maskMark(); } }
  } else if (mask.on) { mask.clock = 0; mask.step = 0; moving = true; maskMark(); }
  else if (mask.laps < 3 && !lit()) { moving = true; const t = mask.clock / GOES, i = Math.floor(t); if (i > lines.length) { mask.clock = 0; mask.laps++; } else { const l = lines.find(l => l.i === i); if (l) dot(l, ease(0, 1, t - i), 0); } }
}
/* On a piece of code inside an open part: the steps it does. */
function maskTag(n, q) { const nos = onMask() && !n.part && mask.nos.get(n); if (nos) numberTag(nos, q); }
/* In the code: the line that does a step is marked, and says where the step goes. A click goes there. */
function maskCode(n, rows, bx, y0, i0, lh, e, cw, a, near) {
  if (onMask() && isTime(levelOf(n).inflow)) return timeCode(n, levelOf(n), rows, bx, y0, i0, lh, e, cw, a, near); const by = onMask() && mask.marks.get(n.path); if (!by) return; const L = levelOf(n), wide1 = (n.colw - GUT) * e, told = []; rows.forEach(([no, kind, of], j) => {
    const all = of === n && by.get(no), here = all ? all.filter(v => inside(n, v.L)) : [], near1 = here.filter(v => v.L === L), list = stateMarks(n, near1.length ? near1 : here); if (!list.length) return; const y = y0 + (i0 + j) * lh, now1 = list.some(v => v.L === mask.lv && v.i === mask.step); g.globalAlpha = a * (now1 ? .26 : .15); g.fillStyle = P.hue; g.fillRect(bx - GUT * e * .9, y, wide1 + GUT * e * .8, Math.max(1.5, lh)); g.globalAlpha = a; g.fillRect(bx - GUT * e * .9, y, Math.max(1.5, e * .22), Math.max(1.5, lh)); if (near < 1 || lh < 9) return;
    const px = Math.min(e * .95, 13), text = list.map(({L, i, into}) => { const s = L.inflow.steps[i]; return [i, into === 'was' ? 'Looks at what it was' : into ? stepSays(s) + ' ← ' + partOf1(L.inflow, s.from).name : (s.when && s.say ? upper(s.when) + ': ' : '') + stepSays(s) + ' → ' + partOf1(L.inflow, s.to).name, L.lvl.parts.get(into ? s.from : s.to), s]; }), src = (lineSet(n.path)[no - 1] || '').length - n.ind; let x = bx + (src + 2.5) * cw;
    /* The words stand after the code and never on it. When too little room is left there, the number stands before the line, and pointing at it gives the words. */
    const end = Math.min(n.fold === 1 ? Math.max(bx + wide1, sx(n.x + n.w)) : bx + wide1, W - room().r) - 6, mid = y + lh / 2, spare = [], point = (q, to, words) => { if (live()) return; spots.push({...q, n: to, of: n, link: true}); if (words && mouse && hits2(q, ...mouse)) told.push([q, words]); };
    for (const [i, t, to] of text) { const no1 = textW(String(i + 1), CODEB) * px + px * .5, room1 = end - x - no1, all = textW(t, TEXT) * px; if (spare.length || room1 < Math.min(all, 90)) { spare.push([i, t, to]); continue; } const s1 = clip(t, TEXT, px, room1), w = no1 + textW(s1, TEXT) * px; g.globalAlpha = a; g.fillStyle = P.hue; put(String(i + 1), x, mid + .5, px, CODEB); g.fillStyle = overRow === to ? P.ink : P.l; put(s1, x + no1, mid + .5, px, TEXT); if (overRow === to) g.fillRect(x + no1, mid + px * .62, w - no1, 1); point({x, y, w, h: lh}, to, s1 !== t && [[i, t]]); x += w + px * 1.6; }
    if (spare.length) { const x0 = bx - GUT * e * .9 + e * .3, x1 = bx - 1.3 * e - String(no).length * cw, r = clamp((x1 - x0) / 2, 4, 9); g.globalAlpha = a; stepNo(spare[0][0], x0 + r, mid, r, P.hue); point({x: x0 - e * .3, y, w: bx - x0, h: lh}, spare[0][2], spare); }
  });
  for (const [q, list] of told) { const px = Math.min(e * .95, 13), rows1 = list.map(([i, t]) => (i + 1) + '  ' + t), w = Math.max(...rows1.map(t => textW(t, TEXT) * px)) + 16, h = rows1.length * px * 1.4 + 8, X = clamp(q.x, 6, Math.max(6, W - room().r - w - 6)), Y = q.y - h - 4 < room().t ? q.y + q.h + 4 : q.y - h - 4; g.globalAlpha = a; pill(X, Y, w, h, 3); g.fillStyle = P.bg; g.fill(); g.strokeStyle = P.line; g.lineWidth = 1; g.stroke(); g.fillStyle = P.ink; rows1.forEach((t, j) => put(t, X + 8, Y + 4 + (j + .5) * px * 1.4, px, TEXT)); }
}

/* ---- The sidebar ---- */
const PLAIN = {calls: 'calls', builds: 'makes a', runs: 'runs', asks: 'asks', sends: 'sends to', fires: 'sets off', next: 'goes on to', readies: 'first runs', 'first runs': 'first runs', 'runs before': 'runs before', uses: 'uses'};
function stepProof(s, d) {
  if (s.how === 'idea') return ['', ''];
  const more = s.changed ? 'Look again: this code has changed since the flow was saved.' : ''; if (s.how === 'change') return [stateProof(s), more]; if (s.how === 'answer') return ['the answer to ' + stepWord(d) + ' ' + (s.of + 1), more]; if (s.how === 'holds') return ['comes to it in ' + bare(s.at), more]; if (s.how === 'reach') return ['runs then', more]; if (s.how === 'on') return ['goes on there', more]; if (s.how === 'round') return ['the loop starts again', more]; if (s.how === 'picks') return ['reads what was kept there', more]; if (s.how === 'wakes') return ['ends the wait', more]; if (s.how === 'asks') return ['asks for ' + s.detail, more]; if (s.how === 'enter' && s.does === 'person') return ['takes in ' + s.detail, more]; if (s.how === 'enter') return ['answers to ' + (s.detail || 'the ' + s.does), more];
  const goal = /^table /.test(s.goal) ? 'table ' + ((d.parts.flatMap(p => p.tables).find(t => t.id === s.goal) || {}).name || '') : /^kind /.test(s.goal) ? s.goal.split(' ').slice(2).join(' ') + (s.detail ? ' ' + s.detail : '') : bare(s.goal), does = PLAIN[s.does] || s.does;
  return [does + ' ' + goal + (s.via.length ? ', through ' + s.via.map(bare).join(' and ') : ''), more];
}
const stepsNo = l => (l.length > 1 ? 'steps ' : 'step ') + l.map(i => i + 1).join(', ').replace(/, (\d+)$/, ' and $1');
function maskPanel(L = mask.lv || root) {
  if (!root.lvl) maskFind(); maskLevel(L); const d = L.inflow, {parts} = L.lvl, {top, body} = head(root, d.title, d.about, isTime(d) ? words(d.steps.length, 'event') + ', ' + spanText(d) : isStates(d) ? words(stateCount(d), 'state') + ', ' + words(d.steps.length, 'change') : words(d.steps.length, stepWord(d)) + ', ' + words(d.parts.length, partWord(d))); routing = true; sideState(); sel = null; $('panel').classList.add('route', 'mask'); $('panel').setAttribute('aria-label', isTime(d) ? isSketch(d) ? 'Timeline, a sketch, not proven' : 'Timeline' : isStates(d) ? 'States' : isSeq(d) ? 'Sequence' : isSketch(d) ? 'Sketch, not proven' : 'Flow'); top.querySelector('b').textContent = isTime(d) && !isSketch(d) ? 'Timeline' : isStates(d) ? 'States' : isSeq(d) ? 'Sequence' : isSketch(d) ? 'Sketch' : L === root ? 'Flow' : 'Subflow'; if (isSketch(d)) top.querySelector('.kind').after(sketchWarn('This is an idea, drawn from a description. No line of code stands behind it.'));
  if (L !== root) { const O = levelOver(L); top.prepend(el('button', {className: 'outer', textContent: '← ' + O.inflow.title, title: 'Back out to the flow that this one is a part of', onclick: () => maskInto(O)})); }
  const b = (id, d1, title, go2) => { const e = el('button', {id, title, ariaLabel: title, onclick: go2}); e.append(glyph(d1)); return e; }, play1 = el('button', {id: 'play', onclick: maskPlay});
  $('panel').insertBefore(el('div', {className: 'deck'}, b('', GLYPH.prev, `The ${stepWord(d)} before`, () => maskStep(mask.step < 0 ? d.steps.length - 1 : mask.step - 1)), play1, b('', GLYPH.next, `The next ${stepWord(d)}`, () => maskStep(mask.step + 1)), el('span', {id: 'stepno'})), body);
  const refused = d.refused || []; if (refused.length) part(body, 'Not drawn', isTime(d) ? 'no proof in git' : 'no proof in the code', ...refused.map(s => el('p', {className: 'note warn1', textContent: isTime(d) ? s.say + ': ' + s.why + '.' : stepSays(s) + ' (' + partOf1(d, s.from).name + (s.from === s.to ? '' : ' → ' + partOf1(d, s.to).name) + '): ' + s.why + '.'})));
  if (d.problems.length > refused.length) part(body, 'To repair', d.file, ...d.problems.filter(t => !/^(step|change|message|event) \d+, ".*", is not proven/.test(t)).map(t => el('p', {className: 'note warn1', textContent: upper(t) + (/\?$/.test(t) ? '' : '.')})));
  const ol = isTime(d) ? timeList(L, d) : el('ol', {className: 'way'}); if (!isTime(d)) d.steps.forEach((s, i) => {
    const [how, more] = stepProof(s, d), to = L.lvl.at[i], li = el('li', {}, el('button', {className: 'stop', title: `Show this ${stepWord(d)}`, onclick: () => maskStep(i)}, el('i', {textContent: i + 1}), el('b', {}, ...(stepTag(s) ? [el('u', {textContent: stepTag(s), title: s.refused ? 'Refused as a flow: the code does not prove it' : s.later ? 'At another time than the steps before it' : ''})] : []), s.say || partOf1(d, s.to).name), el('span', {textContent: partOf1(d, s.from).name + (s.from === s.to ? '' : ' → ' + partOf1(d, s.to).name)}))), by = el('div', {className: 'by', title: s.text || ''}, el('em', {textContent: how})); li.dataset.step = i; if (isSketch(d)) { li.append(sketchStep(s)); ol.append(li); return; }
    if (to && s.line) by.append(el('button', {textContent: 'line ' + s.line, title: 'Go into the code of ' + title(to) + ', to the line that does this', onclick: () => { mask.on = false; mask.step = i; maskMark(); go(to, s.line); }})); else if (s.at && s.line) by.append(el('button', {textContent: 'line ' + s.line, title: 'Close the flow and go to the line that does this', onclick: () => { maskClose(); const n = N.get(s.at); if (n) go(n, s.line); }}));
    for (const x of L.lvl.sets && L.lvl.sets[i] || []) by.append(el('button', {textContent: 'set at line ' + x.line, title: 'Go into the code of ' + title(x.n) + ', to the line that sets it', onclick: () => { mask.on = false; mask.step = i; maskMark(); go(x.n, x.line); }}));
    for (const [side, id] of [['from', s.from], ['to', s.to]]) { const n = parts.get(id), nos = s.inside && s.inside[side]; if (n && n.inflow && nos && nos.length) by.append(el('button', {className: 'deeper', textContent: 'inside ' + n.part.name + ': ' + (isStates(n.inflow) ? stepsNo(nos).replace('step', 'change') : stepsNo(nos)), title: 'Go into this part, to the same step as it is seen there', onclick: () => maskInto(n, nos[0])})); }
    if (isSeq(d)) for (const [a, b] of seqNotes(s, d)) by.append(el('span', {className: 'seqsay', textContent: a + ' ' + b}));
    if (more) by.append(el('span', {textContent: more})); if (s.was) by.append(el('span', {className: 'byhand', textContent: handTold(s)})); li.append(by); ol.append(li);
  }); part(body, isTime(d) ? 'Events' : isStates(d) ? 'Changes' : isSeq(d) ? 'Messages' : 'Steps', '', ol); const slot = el('div', {className: 'rows'}); if (!isTime(d)) for (const p of d.parts) { const n = parts.get(p.id); if (n) slot.append(row(n, p.name, isSketch(d) ? (n.inflow ? 'Opens into a sketch: ' + n.inflow.title : p.say || (p.kind ? ideaKind(p) : 'No code yet')) : n.inflow ? (isStates(n.inflow) ? 'Opens into states: ' : 'Opens into a flow: ') + n.inflow.title : ofStates(p) ? p.gone.length ? 'No longer in the code' : p.say || (p.ids.length ? words(p.ids.length, 'piece') + ' of code' : p.kind === 'start' ? 'Where a new one begins' : 'Whatever it was') : p.logic ? logicText(p.logic) + ', line ' + p.logic.line : p.ids.length ? p.ids.map(id => /^table /.test(id) ? 'table ' + p.tables.find(t => t.id === id).name : id.replace('#', ', ')).slice(0, 3).join('; ') : p.gone.length ? 'No longer in the code' : entered(p, L) || p.system || 'Not found in the code')); } if (!isTime(d)) part(body, isStates(d) ? 'States' : isSeq(d) ? 'Who takes part' : 'Parts', 'click to go in', slot); statesLeft(body, d);
  /* What a drawing of states leaves out has other fields, and statesLeft has said it. */
  const left = isStates(d) ? [] : d.left || []; if (left.length) part(body, 'Not shown', 'the code does this too', ...left.map(x => el('div', {className: 'by left1', title: upper(x.says) + '.'}, el('em', {textContent: upper(x.does) + (x.name && !x.does.includes(x.name) ? ', through ' + x.name : '')}), ...(N.get(x.at) || mask.whole.nodes.some(n => n.id === x.at) ? [el('button', {textContent: 'line ' + x.line, title: 'Close the flow and go to the line that does this', onclick: () => { maskClose(); const n = N.get(x.at); if (n) go(n, x.line); }})] : []), ...(x.when ? [el('span', {textContent: x.when})] : []), el('p', {className: 'note' + (x.why ? '' : ' warn1'), textContent: x.why || 'Nobody has said yet why it is left out.'}))));
  const others = L === root ? sameKind(d).filter(o => o.key !== d.key) : []; if (others.length) flowRows(body, isSketch(d) ? 'Other sketches' : 'Other flows', others);
  body.append(el('section', {className: 'fine'}, el('p', {className: 'note', textContent: isTime(d) ? timeFine(d) : isSketch(d) ? 'This sketch is written in ' + d.file + '. Once there is code for it, let your AI draw it as a flow: then every step is held against the code.' : (d.steps.length ? `Every ${stepWord(d)} you see is proven by the line of code beside it. The words are those of whoever wrote the ${isStates(d) ? 'drawing' : stepWord(d) === 'message' ? 'sequence. Their order and the frames come from the code' : 'flow'}. ` : '') + (isStates(d) ? 'These states are' : isSeq(d) ? 'This sequence is' : 'This flow is') + ' written in ' + d.file + '.' + (handCount(d) ? ' Some words were changed by hand since: they are marked, and no line proves them.' : '')}), el('div', {className: 'acts inset'}, ...(isTime(d) ? [] : [el('button', {textContent: 'Edit by hand', title: 'Move the boxes and change the words (E)', onclick: handOn})]), el('button', {textContent: 'Save as a picture', title: 'A PNG or SVG of what you see here, without any code in it', onclick: pictureOpen}), alone() ? '' : el('button', {textContent: 'Back to the whole map', title: `Close the ${isSketch(d) ? 'sketch' : isTime(d) ? 'timeline' : 'flow'} (Escape)`, onclick: () => { maskClose(); cv.focus({preventScroll: true}); }})))); maskMark(); dirty();
}
function maskMark() {
  const p = $('panel'); if (!p.classList.contains('mask')) return; for (const li of p.querySelectorAll('.way li')) { const on = +li.dataset.step === mask.step; if (on && !li.classList.contains('now')) { const box = p.querySelector('.body'), t = li.offsetTop - box.offsetTop; if (t < box.scrollTop || t + li.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTo({top: Math.max(0, t - 60), behavior: calm.matches ? 'auto' : 'smooth'}); } li.classList.toggle('now', on); }
  const b = $('play'); if (b) b.replaceChildren(glyph(mask.on ? GLYPH.pause : GLYPH.play), mask.on ? 'Pause' : 'Play'); $('stepno').textContent = mask.step < 0 ? words(mask.lv.inflow.steps.length, stepWord(mask.lv.inflow)) : mask.step + 1 + ' of ' + mask.lv.inflow.steps.length;
}
const toFlow = () => { hot = null; if (current() !== mask.lv || live()) { remember(); moveTo(fitAll(mask.lv)); } };
function maskPlay() { cable = null; handOff(true); mask.on = !mask.on; if (mask.on) { if (mask.step < 0) { mask.step = 0; mask.clock = 0; } toFlow(); } maskMark(); dirty(); }
function maskStep(i) { const m = mask.lv.inflow.steps.length; if (!m) return; cable = null; if (hand) return handForm({what: 'step', i: (i + m) % m}); mask.on = false; mask.step = (i + m) % m; mask.clock = 0; toFlow(); maskMark(); dirty(); }
/* All drawn flows of the project: those that hold others first. */
const overFlows = d => sameKind(d).filter(o => o !== d && o.parts.some(p => p.flow === d.key)), topFlow = d => !overFlows(d).length;
function flowRows(body, name, list) { list = [...list.filter(topFlow), ...list.filter(d => !topFlow(d))]; const slot = el('div', {className: 'rows'}); for (const d of list) { const bad = d.problems.length; slot.append(el('button', {className: 'row', disabled: !opens1(d), onclick: () => { maskOpen(d); cv.focus({preventScroll: true}); }}, el('b', {textContent: d.title}), el('span', {textContent: !opens1(d) ? upper(d.problems[0] || 'Nothing in it') : !d.parts.length ? 'Empty, to draw on' : (isStates(d) ? words(stateCount(d), 'state') + ', ' + words(d.steps.length, 'change') + '. ' + d.about : isTime(d) ? 'Timeline, ' + words(d.steps.length, 'event') + '. ' + d.about : (isSeq(d) ? 'Sequence, ' + words(d.steps.length, 'message') + '. ' + d.about : d.about || words(d.steps.length, 'step') + '.')) + (overFlows(d).length ? ' Is inside: ' + overFlows(d).map(o => o.title).join(', ') + '.' : '') + (bad ? ' ' + upper(words(bad, 'thing')) + ' to repair.' : d.steps.some(s => s.changed) ? ' Code has changed, look again.' : '')}))); } part(body, name, String(list.length), slot); }
function flowsShow() {
  if (onSketch()) maskClose(); if (mask) return $('panel').classList.contains('mask') && !$('panel').hidden ? shutSide() : maskPanel(); const all = flowsHere(), tops = all.filter(topFlow); if (tops.length === 1 && tops[0].parts.length) return maskOpen(tops[0]);
  const {top, body} = head(root, 'Flows', 'One process at a time, as a few parts and the steps between them. Each part opens into its real code.', ''); top.querySelector('.kind').remove(); routing = true; sideState(); flowRows(body, 'Drawn for this project', all); dirty();
}
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !onMask() || act || route || picking || sceneOn() || $('dlg').open || $('picbox').open || edBox.open || e.target === $('q') || live() || current() !== root || lens && lens.grow > 0) return; e.preventDefault(); e.stopImmediatePropagation(); if (listing) { listing = false; maskPanel(); } else maskClose(); cv.focus({preventScroll: true});
}, true);
