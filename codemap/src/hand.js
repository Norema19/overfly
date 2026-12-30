/* ---- Changing a drawing by hand: where its boxes stand, and its words. It is a mode of its own, so that nobody moves a box while looking around.
   In it a drag on a box moves that box, a click on a box, on the words of a step or on the name of an area changes the words, and nothing opens.
   What a drawing says about the code cannot be changed here: who a step goes from and to, its answer and its line stay as the code proves them. In a
   sequence the order of the messages comes from the code as well, so there only who stands where can be changed. The command writes it to the file of
   the drawing (hand.js there); in a page that is a file the change lasts as long as the page is open. A sketch claims nothing about code, so there
   everything can change: parts and steps come and go. That is pen.js, which has its own places here for the mouse, the keys and the toolbar. ---- */
let hand = null;                                    /* {L, sel, over, drag, lines, form, note}: L is the level that is being changed */
const handPast = new Map(), handSaves = () => !!M && !!M.live && !M.live.demo && location.protocol.startsWith('http'), round2 = v => Math.round(v * 100) / 100;

/* ---- Where the boxes stand. The file has the middle of each part, across in widths of a part and down in heights of one, so a drawing looks the same
   on a large screen, on a phone and in a picture. ---- */
const APART = [.16, .2], ROUND1 = [.32, .4];
const handBox = (p, [x, y]) => { const [w, h] = partSize(p); return {x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2}; };
/* The place nearest to `want` where a part lies on no other. */
function handFree(d, at, p, want) {
  const own = d.parts.filter(o => o !== p && at.has(o.id)).map(o => handBox(o, at.get(o.id))), free = v => { const q = handBox(p, v); return !own.some(o => q.x0 < o.x1 + APART[0] && q.x1 > o.x0 - APART[0] && q.y0 < o.y1 + APART[1] && q.y1 > o.y0 - APART[1]); };
  if (free(want)) return want; for (let r = .1; r < 60; r += .1) for (let i = 0; i < 32; i++) { const v = [round2(want[0] + r * Math.cos(i * Math.PI / 16)), round2(want[1] + r * Math.sin(i * Math.PI / 16) * 1.2)]; if (free(v)) return v; } return want;
}
/* A place for every part. One that came into the drawing later stands beside a part that it has a step with. */
function handSpots(d) {
  const at = new Map(); if (!d.layout || isSeq(d)) return null; for (const p of d.parts) if (d.layout[p.id]) at.set(p.id, d.layout[p.id]); if (!at.size) return null;
  for (const p of d.parts) if (!at.has(p.id)) { const kin = d.steps.flatMap(s => s.from === p.id ? [s.to] : s.to === p.id ? [s.from] : []).find(id => at.has(id)), [x, y] = at.get(kin) || [...at.values()].pop(); at.set(p.id, handFree(d, at, p, [round2(x + 1.6), y])); } return at;
}
function handSpan(d, at) { const all = d.parts.map(p => handBox(p, at.get(p.id))), m = (key, f) => f(...all.map(q => q[key])); return {x0: m('x0', Math.min) - ROUND1[0], x1: m('x1', Math.max) + ROUND1[0], y0: m('y0', Math.min) - ROUND1[1], y1: m('y1', Math.max) + ROUND1[1]}; }
/* In flowPlace, for a drawing with places of its own. Everything is made as large as fits, in the same measure. */
function handPlace(n, at, fw, fh, most = .3) {
  const d = n.inflow, s = handSpan(d, at), tall = d.parts.some(p => p.area) ? n.w * .034 : 0, w = Math.min(fw / (s.x1 - s.x0), (fh - tall) * ASPECT / (s.y1 - s.y0), fw * most), h = w / ASPECT, ox = (fw - (s.x1 - s.x0) * w) / 2 - s.x0 * w, oy = tall + (fh - tall - (s.y1 - s.y0) * h) / 2 - s.y0 * h;
  for (const c of n.kids) if (c.part) { const [x, y] = at.get(c.part.id), [zw, zh] = partSize(c.part); Object.assign(c, {w: w * zw, h: h * zh, slot: w * 1.5, rx: ox + x * w - w * zw / 2, ry: oy + y * h - h * zh / 2}); }
  n.own = {ox, oy, w, h}; n.spots = at; handZones(n); return [Math.max(1, Math.round(s.x1 - s.x0)), Math.max(1, Math.round(s.y1 - s.y0))];
}
/* The areas go around their parts. As long as they stand side by side their names are on one height. */
function handZones(n) { const off = n === root ? n.w * .018 : 0; n.zones = handAreas(n).map(a => ({name: a.name, count: '', x: a.x0 + off, y: a.y0, w: a.x1 - a.x0, h: a.y1 - a.y0, note: ''})); }
/* Their edges, in the same measure as `rx` and `ry` of the parts. `but`: as they would be without this part. */
function handAreas(n, but) {
  const {w, h} = n.own, tall = n.w * .034, by = new Map(); for (const c of n.kids) if (c.part && c.part.area && c.part.id !== but) { if (!by.has(c.part.area)) by.set(c.part.area, []); by.get(c.part.area).push(c); }
  const all = [...by].map(([name, list]) => ({name, x0: Math.min(...list.map(c => c.rx)) - w * .12, x1: Math.max(...list.map(c => c.rx + c.w)) + w * .12, y0: Math.min(...list.map(c => c.ry)) - tall - h * .14, y1: Math.max(...list.map(c => c.ry + c.h)) + h * .2}));
  if (all.every((a, i) => all.every((b, j) => i === j || a.x1 <= b.x0 || b.x1 <= a.x0))) { const y0 = Math.min(...all.map(a => a.y0)), y1 = Math.max(...all.map(a => a.y1)); for (const a of all) Object.assign(a, {y0, y1}); }
  return all;
}
/* Where the parts stand now, in the measure of the file: with this the first move begins. */
function handTake(L) { if (L.spots) return Object.fromEntries(L.spots); const kids = L.kids.filter(c => c.part), w = Math.max(...kids.map(c => c.w / partSize(c.part)[0])), h = w / ASPECT, mx = c => (c.x + c.w / 2) / w, my = c => (c.y + c.h / 2) / h, x0 = Math.min(...kids.map(mx)), y0 = Math.min(...kids.map(my)); return Object.fromEntries(kids.map(c => [c.part.id, [round2(mx(c) - x0), round2(my(c) - y0)]])); }
/* For flowTracks: with places of its own a column is what stands above each other, up to a gap that goes from top to bottom. Two parts have a track of
   their own only where nothing stands in it. `gaps` are the edges of the room behind each column. */
function handRoom(n) {
  const kids = n.kids.filter(c => c.part).sort((a, b) => a.x - b.x), of = new Map(), gaps = [], least = Math.max(...kids.map(c => c.w)) * .14; let right1 = -Infinity, i = -1; for (const c of kids) { if (c.x > right1 + least) { if (i >= 0) gaps[i] = [right1, c.x]; i++; } of.set(c, i); right1 = Math.max(right1, c.x + c.w); }
  const none = (x0, x1, y0, y1, but) => !kids.some(c => !but.includes(c) && c.x < x1 && c.x + c.w > x0 && c.y < y1 && c.y + c.h > y0), out = (c, to) => none(to > 0 ? c.x + c.w : -Infinity, to > 0 ? gaps[of.get(c)][0] : c.x, c.y, c.y + c.h, [c, ...kids.filter(o => of.get(o) !== of.get(c))]);
  return {col: c => of.get(c), gaps, by: (a, b) => { const d = of.get(b) - of.get(a), lap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x); return Math.abs(d) === 1 ? out(a, d) && out(b, -d) ? 'side' : null : !d && lap > Math.min(a.w, b.w) * .5 && none(Math.min(a.x, b.x), Math.max(a.x + a.w, b.x + b.w), Math.min(a.y + a.h, b.y + b.h), Math.max(a.y, b.y), [a, b]) ? 'down' : null; }};
}
/* When no way round the parts is found, the step is still drawn, straight across. */
function handWay({a, b}) { const right1 = a.x + a.w / 2 < b.x + b.w / 2, p = [right1 ? a.x + a.w : a.x, a.y + a.h / 2], q = [right1 ? b.x : b.x + b.w, b.y + b.h / 2], x = (p[0] + q[0]) / 2; return [p, [x, p[1]], [x, q[1]], q]; }

/* Everything in its new place. The part with the name `keep` stays where it is on the screen, and as large as it is. */
function handLay(L, keep) {
  land(); const c = keep && L.lvl.parts.get(keep), was = c && {...rectOf(c), k}; place(root, 0, 0); keepBase(); spread(); for (const n of nodes) { n.nets = null; if (n.lvl) n.lvl.tracks = n.lvl.said = null; } whole2();
  if (c) { k = was.w / c.w; if (L !== root) k = Math.max(k, fitAll(L).k * .95); cx = c.x + c.w / 2 - (was.x + was.w / 2 - W / 2) / k; cy = c.y + c.h / 2 - (was.y + was.h / 2 - H / 2) / k; } dirty();
}
function handShift(c, dx, dy) { c.x += dx; c.y += dy; for (const o of c.kids) handShift(o, dx, dy); }

/* ---- What is changed. A change is {what, …}, the same as the command takes; handBack gives the one that puts it back. ---- */
const handOrder = d => d.parts.map(p => p.id), handWas = (o, fields, q) => { const w = {...o.was}; for (const f of fields) if (typeof q[f] === 'string' && q[f] !== (o[f] || '')) { if (typeof w[f] !== 'string') w[f] = o[f] || ''; else if (w[f] === q[f]) delete w[f]; } if (Object.keys(w).length) o.was = w; else delete o.was; };
/* The places before a change. In a sketch without places of its own they are those on the screen, so that taking a move back moves nothing else. */
const handHad = d => d.layout ? {...d.layout} : isSketch(d) && hand && hand.L.inflow === d && hand.L.lvl && hand.L.lvl.parts.size ? handTake(hand.L) : null;
const handFreeWhen = d => isStates(d) || isSketch(d);
function handBack(d, q) {
  if (q.what === 'whole') return {what: 'whole', now: penForm(d)}; if (q.what === 'layout') return {what: 'layout', layout: handHad(d)}; if (q.what === 'order') return {what: 'order', order: handOrder(d)}; if (q.what === 'title') return {what: 'title', title: d.title, about: d.about || ''}; if (q.what === 'area') return {what: 'area', area: q.name, name: q.area};
  if (q.what === 'part') { const p = partOf1(d, q.id); return {what: 'part', id: q.id, name: p.name, say: p.say || ''}; } const s = d.steps[q.i]; return {what: 'step', i: q.i, say: s.say || '', ...(handFreeWhen(d) ? {when: s.when || ''} : {})};
}
/* The change with what the page shows now, so that the command can see whether the file still says so. */
function handAsk(d, q) {
  const {i, ...ask} = q, now1 = handBack(d, q), out = {...ask, key: d.key, sketch: isSketch(d)}; if (q.what === 'title') out.seen = {title: d.title, about: d.about || ''}; if (q.what === 'part') out.seen = {name: now1.name, say: now1.say};
  if (q.what === 'step') { const s = d.steps[i], same = d.steps.filter(o => o.from === s.from && o.to === s.to && o.say === s.say); Object.assign(out, {from: s.from, to: s.to, nth: same.indexOf(s), of: same.length, seen: now1}); } return out;
}
function handApply(d, q) {
  if (q.what === 'whole') return penPut(d, q.now); if (q.what === 'layout') { if (q.layout) d.layout = q.layout; else delete d.layout; } else if (q.what === 'order') { const by = new Map(d.parts.map(p => [p.id, p])); d.parts.splice(0, d.parts.length, ...q.order.map(id => by.get(id))); seqRows1.delete(d); }
  else if (q.what === 'title') { d.title = q.title; d.about = q.about; } else if (q.what === 'area') { d.areas = (d.areas || []).map(a => a === q.area ? q.name : a); for (const p of d.parts) if (p.area === q.area) p.area = q.name; }
  else { const o = q.what === 'part' ? partOf1(d, q.id) : d.steps[q.i], fields = q.what === 'part' ? ['name', 'say'] : ['say', 'when']; if (!isSketch(d)) handWas(o, fields, q); for (const f of fields) if (typeof q[f] === 'string') o[f] = q[f]; }
}
let handLine = Promise.resolve();
function handSend(ask) { if (!handSaves()) return Promise.resolve({}); return handLine = handLine.then(() => editAsk(ask, '/drawing')).then(r => r.off ? {off: true, error: 'Overfly is no longer running in your terminal, so this was not written.' + (M.live.again ? ' Start it again with: ' + M.live.again : '')} : r); }
const handList = d => { const id = (isSketch(d) ? 's ' : 'f ') + d.key; if (!handPast.has(id)) handPast.set(id, []); return handPast.get(id); };
/* Places are seen at once and written after that. Words are written first, so that nothing typed is lost when that fails. */
async function handDo(q, {back, done, undo} = {}) {
  if (q.what === 'whole') return penDo(() => q.now, undo); const d = hand.L.inflow; if (isSketch(d)) return penAs(q); const moves = /^(layout|order)$/.test(q.what), list = handList(d), ask = handAsk(d, q); back ||= handBack(d, q); if (moves && !done) { handApply(d, q); handLay(hand.L); moveTo(fitAll(hand.L)); } if (moves) { undo ? list.pop() : list.push(back); handBar(); }
  const r = await handSend(ask); if (r.error) { if (moves) { if (undo) list.push(q); else if (list[list.length - 1] === back) list.pop(); handApply(d, back); if (hand && hand.L.inflow === d) { handLay(hand.L); handBar(); } else if (onMask()) handLay(root); toast(r.error, true); } return r; }
  if (q.what === 'order' && hand && hand.L.inflow === d && $('panel').classList.contains('mask') && !$('panel').hidden) maskPanel(hand.L);
  if (!moves) { undo ? list.pop() : list.push(back); handApply(d, q); handAgain(); } handSay(handSaves() ? 'Saved in ' + d.file + '.' : 'Changed in this page only: it is a file, so nothing is written.'); return r;
}
async function handUndo() { if (!hand) return; if (isSketch(hand.L.inflow)) return penUndo(); if (hand.busy) return; handShut(); const me = hand; const l = handList(hand.L.inflow), q = l[l.length - 1]; if (!q) return handSay('There is nothing more to undo here.'); me.busy = true; const r = await handDo(q, {undo: true}); me.busy = false; if (hand) hand.busy = false; if (r.error && !/^(layout|order)$/.test(q.what)) toast(r.error, true); }
/* What is where on the screen, and after the map was made again: the camera goes to where nothing seems to have moved. It goes by a part that has the same
   place next to most others as before: the chosen one or that in the middle, never one that was just moved. */
const handSeen = L => new Map([...L.lvl.parts].map(([id, c]) => [id, rectOf(c)]));
function handHold(L, was) {
  const all = [...L.lvl.parts].filter(([id]) => was.has(id)).map(([id, c]) => ({c, q: was.get(id)})); if (!all.length) { const old = hand && hand.gone; if (old && old !== was && [...L.lvl.parts.keys()].some(id => old.has(id))) return handHold(L, old); return handFirst(L); }
  const at = (a, b) => [(b.q.x - a.q.x) / a.q.w - (b.c.x - a.c.x) / a.c.w, (b.q.y - a.q.y) / a.q.h - (b.c.y - a.c.y) / a.c.h], stays = a => all.filter(b => at(a, b).every(v => Math.abs(v) < .03)).length, far = a => Math.hypot(a.q.x + a.q.w / 2 - W / 2, a.q.y + a.q.h / 2 - H / 2);
  const {c, q} = all.map(a => ({...a, n: stays(a), d: far(a)})).sort((a, b) => b.n - a.n || a.d - b.d)[0]; k = q.w / c.w; cx = c.x + c.w / 2 - (q.x + q.w / 2 - W / 2) / k; cy = c.y + c.h / 2 - (q.y + q.h / 2 - H / 2) / k; dirty();
}
/* The first part on an empty page: where it was asked for, and no larger than a part is among others. */
function handFirst(L) { const c = L.kids.find(c => c.part), m = room(), [x, y] = hand && hand.put || [(m.l + W - m.r) / 2, (m.t + H - m.b) / 2]; if (!c) return; k = Math.min(200, (W - m.l - m.r) * .5) / c.w; cx = c.x + c.w / 2 - (x - W / 2) / k; cy = c.y + c.h / 2 - (y - H / 2) / k; dirty(); }
function handStay(L) { const was = handSeen(L); handLay(L); handHold(L, was); }
/* The map made again with the new words, at the same place, with the same way back. */
function handAgain() {
  if (!mask) return; const seen1 = isSketch(mask.d) && hand ? handSeen(hand.L) : null, held = [cx, cy, k], mode = hand, roads = [past, ahead].map(l => l.map(v => ({...v, sel: v.sel && v.sel.id, at: v.at && v.at.id}))), shown1 = !$('panel').hidden, box = $('panel').querySelector('.body'), top = box ? box.scrollTop : 0, id = hand && hand.L.id;
  /* The bar of this mode takes no part in the size of the map. */
  land(); hand = null; maskAgain({key: mask.d.key, sketch: isSketch(mask.d), lv: mask.lv.id, step: mask.step, view: heldView()}); hand = mode; [cx, cy, k] = held; mask.laps = 9; [past, ahead].forEach((l, i) => { l.length = 0; l.push(...roads[i].map(v => ({...v, sel: v.sel ? N.get(v.sel) || null : v.sel, at: v.at ? N.get(v.at) || null : v.at}))); }); backs();
  if (!shown1) { $('panel').hidden = true; document.body.classList.remove('open'); } else { const b = $('panel').querySelector('.body'); if (b) b.scrollTop = top; } if (hand) { hand.L = N.get(id) || root; hand.over = null; if (seen1) { handHold(hand.L, seen1); if (seen1.size) hand.gone = seen1; } handBar(); } $('hint').style.opacity = 0; dirty();
}

/* ---- The mode ---- */
const handBarBox = el('div', {id: 'handbar', hidden: true}); handBarBox.setAttribute('role', 'toolbar'); handBarBox.setAttribute('aria-label', 'Edit this drawing by hand'); document.body.append(handBarBox);
const handHint = d => isSeq(d) ? 'Drag who takes part to the left or right, or click words to change them. The order of the messages comes from the code.' : 'Drag a box to move it. Click a box or the words of a ' + stepWord(d) + ' to change them.';
function handOn() {
  if (!onMask() || hand || act) return; const L = mask.lv || root; if (!L.lvl) return; if (isTime(L.inflow)) return void toast('A timeline cannot be changed by hand: its events stand where their moments put them. Ask your AI for other words.'); taleRest(); if (route) routeOff(); if (veil) veil = null; hand = {L, sel: null, over: null, drag: null, lines: [], form: null, note: ''}; dives = []; if (lens) lens.grow = 0; lens = hot = peeked = null; mouse = null; byKey = false; overWire = overSide = overRow = null; $('tip').hidden = true;
  Object.assign(mask, {on: false, step: -1, near: null, born: 0, laps: 9}); maskMark(); coachEnd(); untoast(); $('hint').style.opacity = 0; document.body.classList.add('handed'); handBar(); if (!isSketch(L.inflow) || current() !== L || k > fitAll(L).k * 4) moveTo(fitAll(L)); cv.focus({preventScroll: true});
}
function handOff(still) { if (!hand) return; if (hand.drag) handDrop(true); hand.form && hand.form.keep ? handLeave() : handShut(); const L = hand.L; hand = null; handBarBox.hidden = true; handBarBox.classList.remove('pen'); document.body.classList.remove('handed'); cv.style.cursor = ''; if (mask) mask.near = null; if (!still && onMask() && !isSketch(L.inflow)) moveTo(fitAll(L)); sketchBar(); dirty(); }
function handBar() {
  if (!hand) return; if (isSketch(hand.L.inflow)) return penBar(); const d = hand.L.inflow, b = (text, title1, go, main) => el('button', {type: 'button', textContent: text, title: title1, className: main ? 'go' : '', onclick: go}), at = document.activeElement && handBarBox.contains(document.activeElement) ? document.activeElement.textContent : '', say = el('span', {id: 'handsay', textContent: hand.note || handHint(d)}); say.setAttribute('role', 'status');
  handBarBox.replaceChildren(say, b('Title and text', 'Change the title of this drawing and the line below it', () => handForm({what: 'title'})), ...(d.layout ? [b('Arrange again', 'Let Overfly place the boxes', () => handDo({what: 'layout', layout: null}))] : []), ...(handList(d).length ? [b('Undo', APPLE ? 'Command and Z' : 'Ctrl and Z', handUndo)] : []), b('Done', 'Stop editing (Escape)', () => handOff(), true)); handBarBox.hidden = false; if (at) { const same = [...handBarBox.querySelectorAll('button')].find(b => b.textContent === at); (same || cv).focus({preventScroll: true}); }
}
function handSay(text) { if (!hand) return; hand.note = text; handBar(); const me = hand; clearTimeout(me.timer); me.timer = setTimeout(() => { if (hand === me && me.note === text) { me.note = ''; handBar(); } }, 7000); }

/* ---- With the mouse or a finger ---- */
const handAt = (x, y) => { const c = hand.L.kids.findLast(c => c.part && hits2(rectOf(c), x, y)); return c ? {what: 'part', id: c.part.id} : null; };
const handZoneBox = z => { const n = hand.L, fx = n === root ? 0 : n.w * .018, h = n.w * k * .034; return {x: sx(n.x + fx + z.x) - 3, y: sy(n.y + n.head + z.y), w: Math.min(z.w * k, textW(z.name, BOLD) * clamp(n.w * k * .024, 9, 24) + 14), h}; };
function handUnder(x, y) { const part1 = handAt(x, y); if (part1) return part1; const z = (hand.L.zones || []).find(z => z.name && hits2(handZoneBox(z), x, y)); if (z) return {what: 'area', area: z.name}; const st = stepUnder(x, y); return st && st.L === hand.L ? {what: 'step', i: st.i} : null; }
const handSame = (a, b) => a === b || !!a && !!b && a.what === b.what && a.id === b.id && a.i === b.i && a.area === b.area;
function handHover(x, y) { const t = handUnder(x, y); if (!handSame(t, hand.over)) { hand.over = t; const st = t && t.what === 'step' ? t : isSketch(hand.L.inflow) && hand.sel && hand.sel.what === 'step' ? hand.sel : null; maskNear(st ? {L: hand.L, i: st.i} : null); dirty(); } cv.style.cursor = !t ? '' : t.what === 'part' ? 'move' : 'text'; }
const handWorld = (x, y) => [(x - W / 2) / k + cx, (y - H / 2) / k + cy];
function handGrab(id, x, y) { const c = hand.L.lvl.parts.get(id); hand.drag = {id, c, x, y, moved: false, back: null}; }
function handStart() {
  const D = hand.drag, L = hand.L, d = L.inflow; D.moved = true; D.file = d.layout || null; hand.sel = {what: 'part', id: D.id}; handShut(); D.back = isSeq(d) ? {what: 'order', order: handOrder(d)} : {what: 'layout', layout: handHad(d)};
  if (!isSeq(d)) { const at = handSpots(d); d.layout = at ? Object.fromEntries(at) : handTake(L); handLay(L, D.id); } const [wx, wy] = handWorld(D.x, D.y); D.dx = D.c.x + D.c.w / 2 - wx; D.dy = D.c.y + D.c.h / 2 - wy;
}
function handMove(x, y) {
  const D = hand.drag, L = hand.L, d = L.inflow, c = D.c; if (!D.moved) { if (Math.hypot(x - D.x, y - D.y) < 4) return; handStart(); } let [X, Y] = handWorld(x, y); X += D.dx; Y += D.dy; hand.lines = [];
  if (isSeq(d)) { const now1 = handOrder(d), i = now1.indexOf(D.id), to = clamp(Math.round((X - seqX(L, 0)) / L.sq.cw), 0, now1.length - 1); if (to !== i) { now1.splice(i, 1); now1.splice(to, 0, D.id); handApply(d, {what: 'order', order: now1}); handLay(L); } c.x = clamp(X, seqX(L, -.5), seqX(L, now1.length - .5)) - c.w / 2; return dirty(); }
  /* Near the line of another part it takes that line, and shows it. */
  const near = 7 / k, others = L.kids.filter(o => o.part && o !== c), line = (v, at) => others.map(at).reduce((b, o) => Math.abs(o - v) < Math.min(near, Math.abs(b - v)) ? o : b, Infinity), lx = line(X, o => o.x + o.w / 2), ly = line(Y, o => o.y + o.h / 2); if (lx < Infinity) { X = lx; hand.lines.push(['x', lx]); } if (ly < Infinity) { Y = ly; hand.lines.push(['y', ly]); }
  handPut(L, c, X, Y);
}
function handPut(L, c, X, Y) { const dx = X - c.x - c.w / 2, dy = Y - c.y - c.h / 2; handShift(c, dx, dy); c.rx += dx; c.ry += dy; handZones(L); L.nets = null; L.lvl.tracks = L.lvl.said = null; dirty(); }
/* Let go: a part never comes to lie on another one, it takes the nearest free place. */
function handDrop(cancel) {
  const D = hand.drag, L = hand.L, d = L.inflow; hand.drag = null; hand.lines = []; if (!D.moved) return; if (cancel) { handApply(d, D.back); if (isSketch(d)) return handStay(L); handLay(L); return moveTo(fitAll(L)); }
  if (isSeq(d)) { handLay(L); const now1 = handOrder(d); if (now1.join('\0') !== D.back.order.join('\0')) handDo({what: 'order', order: now1}, {back: D.back, done: true}); return; }
  const c = D.c, {ox, oy, w, h} = L.own; handSet(D.id, [round2((c.rx + c.w / 2 - ox) / w), round2((c.ry + c.h / 2 - oy) / h)], D.back, D.file);
}
/* `file` is what the file had: a sketch goes back to that, and changes as a whole. */
function handSet(id, want, back, file) { const L = hand.L, d = L.inflow, at = handSpots(d), v = handFree(d, at, partOf1(d, id), want), old = back.layout && back.layout[id]; if (isSketch(d)) { if (file) d.layout = file; else delete d.layout; return old && old[0] === v[0] && old[1] === v[1] ? handStay(L) : void penPlace(id, v, at, want); } if (old && old[0] === v[0] && old[1] === v[1]) { handApply(d, back); return handLay(L, id); } d.layout = {...Object.fromEntries(at), [id]: v}; handLay(L, id); handDo({what: 'layout', layout: d.layout}, {back, done: true}); }
cv.addEventListener('pointerdown', e => {
  if (!hand || e.button) return; if (isSketch(hand.L.inflow) && !touches.size && penDown(e)) return void e.stopImmediatePropagation(); if (touches.size) { if (hand.drag) { touches.set(-1, [hand.drag.x, hand.drag.y]); handDrop(true); touches.delete(-1); } return; } mouse = null; if (hand.form) handLeave(); const t = handAt(e.clientX, e.clientY); if (!t || !hand) return; e.stopImmediatePropagation(); try { cv.setPointerCapture(e.pointerId); } catch {} land(); pend = 0; handGrab(t.id, e.clientX, e.clientY);
}, true);
cv.addEventListener('pointermove', e => { if (!hand) return; if (isSketch(hand.L.inflow) && penMove(e)) return void e.stopImmediatePropagation(); if (touches.size) return; e.stopImmediatePropagation(); if (hand.drag && e.pointerType === 'mouse' && !e.buttons) handDrop(); if (hand.drag) handMove(e.clientX, e.clientY); else if (e.pointerType !== 'touch') handHover(e.clientX, e.clientY); }, true);
for (const type of ['pointerup', 'pointercancel']) cv.addEventListener(type, e => {
  if (!hand) return; if (isSketch(hand.L.inflow) && penUp(e)) return void e.stopImmediatePropagation(); if (hand.drag) { e.stopImmediatePropagation(); const D = hand.drag; if (D.moved) return handDrop(type === 'pointercancel'); hand.drag = null; if (type === 'pointerup') { hand.sel = {what: 'part', id: D.id}; handForm(hand.sel); } return dirty(); }
  /* A click beside the boxes: on words it changes these, and elsewhere nothing is chosen. The map itself hears only that the drag has ended. */
  if (down && !down.moved) { down.moved = true; if (type === 'pointerup' && touches.size < 2) { const t = handUnder(e.clientX, e.clientY); hand.sel = t; if (t) handForm(t); dirty(); } }
}, true);

/* ---- With the keys ---- */
function handKeyMove(dx, dy) {
  const L = hand.L, d = L.inflow, t = hand.sel; if (!t || t.what !== 'part') return handSay('Choose a part with the arrows first.');
  if (isSeq(d)) { const now1 = handOrder(d), i = now1.indexOf(t.id), to = i + dx; if (!dx || to < 0 || to >= now1.length) return; const back = {what: 'order', order: [...now1]}; now1.splice(i, 1); now1.splice(to, 0, t.id); handApply(d, {what: 'order', order: now1}); handLay(L); return void handDo({what: 'order', order: now1}, {back, done: true}); }
  const file = d.layout || null, back = {what: 'layout', layout: handHad(d)}, at = handSpots(d); d.layout = at ? Object.fromEntries(at) : handTake(L); const all = handSpots(d), p = partOf1(d, t.id), from = all.get(t.id); for (let i = 1; i < 200; i++) { const v = [round2(from[0] + dx * .25 * i), round2(from[1] + dy * .25 * i)]; if (handFree(d, all, p, v) !== v) continue; if (!L.own) handLay(L, t.id); handSet(t.id, v, back, file); if (isSketch(d)) return; const q = rectOf(L.lvl.parts.get(t.id)); return bringIn(q); } if (isSketch(d) && !file) delete d.layout; else handApply(d, back);
}
function handPick(dx, dy) {
  const all = hand.L.kids.filter(c => c.part).map(c => ({n: c, q: rectOf(c)})), on = hand.sel && hand.sel.what === 'part' && all.find(b => b.n.part.id === hand.sel.id), to = on ? nextTo(on.q, all.filter(b => b !== on), dx, dy) : firstOf(all); if (!to) return; hand.sel = {what: 'part', id: to.n.part.id}; $('said').textContent = to.n.part.name + '. Enter changes the words, Shift and an arrow moves it.'; bringIn(to.q); dirty();
}
/* What E would change in the code: then it is not for the drawing. */
const handCode = () => { const n = live() ? live().n : byKey && hot && !hot.link ? hot : lens && hot === lens ? lens : current().code ? current() : sel; return !!n && canEdit(n); };
addEventListener('keydown', e => {
  if (!M || !onMask() || $('dlg').open || $('picbox').open || $('aibox').open || edBox.open || sceneOn()) return; const key = e.key, held1 = e.metaKey || e.ctrlKey || e.altKey, typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName), stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (!hand) { if (/^e$/i.test(key) && !held1 && !typing && !act && !route && !picking && !handCode()) { stop(); handOn(); } return; }
  if (key === 'Escape') { stop(); if (hand.drag) handDrop(true); else if (isSketch(hand.L.inflow) && penStop()) return; else if (hand.form) { handShut(); cv.focus({preventScroll: true}); } else handOff(); return; }
  if (typing) return; if (isSketch(hand.L.inflow)) { const used = penKey(e); if (used) return used === 'type' ? e.stopImmediatePropagation() : stop(); } if (/^z$/i.test(key) && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) { stop(); if (!hand.drag) handUndo(); return; } if (held1 || hand.drag) return hand.drag ? stop() : undefined;
  const way = ARROWS[key], free = e.target === cv || e.target === document.body; if (way && free) { stop(); land(); return e.shiftKey ? handKeyMove(...way) : handPick(...way); } if (key === 'Enter' && free) { stop(); return hand.sel ? handForm(hand.sel) : handPick(0, 1); } if (key === '0' || key === ' ' && free) { stop(); if (key === '0') moveTo(fitAll(hand.L)); return; }
  if (/^e$/i.test(key)) { stop(); return handOff(); } if (key === '/' || key === 'Backspace' || /^[a-z]$/i.test(key)) handOff(true);
}, true);

/* ---- The words, in a small form beside what they belong to ---- */
/* What stands behind the words in the code, and what the words do not change. */
function handProof(d, t) {
  if (isSketch(d)) return ['', 'This is a sketch: no code stands behind it.']; if (t.what === 'part') { const p = partOf1(d, t.id); return p.logic ? [logicText(p.logic) + ', line ' + p.logic.line, 'This is what the code asks or does here. Your words do not change it.'] : [p.state || p.ids.slice(0, 3).map(id => /^table /.test(id) ? 'table ' + (p.tables.find(x => x.id === id) || {}).name : id.replace('#', ', ')).join('; ') || p.system || '', p.ids.length || p.state ? 'It stands for this in the code. Your words do not change that.' : '']; }
  const s = d.steps[t.i], [how] = stepProof(s, d); return [(s.when && !handFreeWhen(d) ? upper(s.when) + ': ' : '') + how + (s.line ? ', line ' + s.line : '') + (s.text ? '\n' + s.text : ''), `The code proves this ${stepWord(d)}, not your words for it. Keep them true to this line.`];
}
function handForm(t) {
  if (!hand) return; if (isSketch(hand.L.inflow) && /^(part|step)$/.test(t.what)) return penSheet(t, {type: true}); const d = hand.L.inflow, own = t.what === 'part' ? partOf1(d, t.id) : t.what === 'step' ? d.steps[t.i] : null; if (t.what === 'part' && /^(start|any)$/.test(own.kind)) return handSay('Overfly draws this one itself, so it has no words to change. You can move it.'); hand.form && hand.form.keep ? handLeave() : handShut(); hand.sel = t.what === 'title' ? null : t;
  const field = (name, label, value, most, many) => { const i = el(many ? 'textarea' : 'input', {name, value: value || '', maxLength: most, ...(many ? {rows: many} : {type: 'text'}), autocomplete: 'off'}); return el('label', {}, label, i); }, was = own && own.was;
  const fields = t.what === 'title' ? [field('title', 'Title', d.title, 120), field('about', 'What it shows', d.about, 400, 4)] : t.what === 'area' ? [field('name', 'Name of this area', t.area, 40)] : t.what === 'part' ? [field('name', 'Name', own.name, 60), field('say', 'What it does', own.say, 200, 3)] : [field('say', 'Words', own.say, 200, 3), ...(handFreeWhen(d) ? [field('when', isStates(d) ? 'Only when' : 'Answer or condition', own.when, 40)] : [])];
  const say = el('p', {className: 'bad', hidden: true}), box = el('form', {id: 'handform', noValidate: true}), [code, note] = own ? handProof(d, t) : ['', '']; say.setAttribute('role', 'alert'); box.setAttribute('role', 'dialog'); const name = t.what === 'title' ? 'Title and text' : t.what === 'area' ? 'Area' : t.what === 'part' ? own.name : upper(stepWord(d)) + ' ' + (t.i + 1) + ': ' + partOf1(d, own.from).name + (own.from === own.to ? '' : ' → ' + partOf1(d, own.to).name); box.setAttribute('aria-label', name);
  const before = was && Object.entries(was).map(([f, v]) => v || 'nothing').join(', '), save = el('button', {type: 'submit', className: 'go', textContent: 'Save'});
  box.append(el('h3', {textContent: name}), ...fields, ...(code ? [el('pre', {textContent: code})] : []), ...(note ? [el('p', {textContent: note})] : []), ...(before ? [el('p', {}, 'Before it was changed by hand: ' + before + ' ', el('button', {type: 'button', className: 'undo', textContent: 'Take that back', onclick: () => { for (const f in was) if (box.elements[f]) box.elements[f].value = was[f]; }}))] : []), say, el('div', {className: 'end'}, save, el('button', {type: 'button', textContent: 'Cancel', onclick: () => { handShut(); cv.focus({preventScroll: true}); }})));
  const F = hand.form = {box, t, was: Object.fromEntries([...box.elements].filter(i => i.name).map(i => [i.name, i.value])), say(text) { say.textContent = text; say.hidden = !text; save.disabled = false; }, save, busy: false};
  box.addEventListener('submit', e => { e.preventDefault(); handKeep(); }); box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'TEXTAREA' && !e.isComposing) { e.preventDefault(); handKeep(); } e.stopPropagation(); });
  document.body.append(box); handStand(); const first = box.querySelector('input,textarea'); first.focus({preventScroll: true}); first.select(); dirty();
}
/* Beside the part or the words, where there is room. */
function handStand() {
  const F = hand.form, m = room(), t = F.t, w = F.box.offsetWidth, h = F.box.offsetHeight, said = hand.L.lvl.said, e = t.what === 'step' && said && said.list.find(e => e.l.i === t.i), z = t.what === 'area' && hand.L.zones.find(z => z.name === t.area), line = t.what === 'step' && !e && (hand.L.lvl.lines || []).find(l => l.i === t.i), [lx, ly] = line ? along(line.way, .5) : [0, 0], off = F.keep && t.what === 'part' ? 36 : 14, q = t.what === 'part' ? rectOf(hand.L.lvl.parts.get(t.id)) : e ? e.q : line ? {x: lx - 6, y: ly - 6, w: 12, h: 12} : z ? handZoneBox(z) : {x: m.l, y: m.t - 10, w: 0, h: 0};
  /* On a phone it stands at the bottom, so that what you change stays in sight. */
  if (F.keep && W < 620) { F.box.style.left = (W - w) / 2 + 'px'; F.box.style.top = Math.max(m.t, H - h - 8) + 'px'; return; }
  /* Beside a sketch that is being drawn it goes where it hides the least of it, and does not change its mind for a little. */
  if (F.keep) {
    /* Room for the words that are still to be typed, so that it need not move while you type. */
    const wide1 = Math.max(q.w + 12, 200), X = v => clamp(v, 8, Math.max(8, W - m.r - w)), Y = v => clamp(v, m.t, Math.max(m.t, H - 12 - h)), own = t.what === 'part' ? [t.id] : [], ends = t.what === 'step' && hand.L.inflow.steps[t.i], part1 = [...hand.L.lvl.parts].map(([id, c]) => [rectOf(c), own.includes(id) ? 6 : ends && (ends.from === id || ends.to === id) ? 1.6 : 1]).concat(t.what === 'step' ? [[{x: q.x + q.w / 2 - wide1 / 2, y: q.y - 12, w: wide1, h: q.h + 24}, 6]] : []), over = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const at = [[q.x + q.w + off, q.y - 6], [q.x - w - off, q.y - 6], [q.x, q.y + q.h + off], [q.x, q.y - h - off], [q.x + q.w + off, q.y + q.h + off], [q.x - w - off, q.y + q.h + off], [q.x + q.w + off, q.y - h - off], [q.x - w - off, q.y - h - off], [q.x + q.w / 2 - w / 2, H], [q.x + q.w / 2 - w / 2, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => [X(x), Y(y)]), far = ([x, y]) => Math.hypot(Math.max(0, x - q.x - q.w, q.x - x - w), Math.max(0, y - q.y - q.h, q.y - y - h)) / 700, cost = at.map((p, i) => part1.reduce((c, [r, much]) => c + much * over({x: p[0], y: p[1], w, h}, r) / Math.max(1, r.w * r.h), far(p) + i * .01 - (i === F.side ? .35 : 0)));
    F.side = cost.indexOf(Math.min(...cost)); [F.box.style.left, F.box.style.top] = at[F.side].map(v => v + 'px'); return;
  }
  const right1 = q.x + q.w + off, left1 = q.x - w - off, low = q.y + q.h + off + h < H - m.b, x = right1 + w < W - m.r ? right1 : !low && left1 > m.l ? left1 : clamp(q.x, m.l, Math.max(m.l, W - m.r - w)), beside = x === right1 || x === left1, y = beside ? q.y - 6 : low ? q.y + q.h + off - 2 : q.y - h - off + 2; F.box.style.left = clamp(x, 8, Math.max(8, W - w - 8)) + 'px'; F.box.style.top = clamp(y, m.t, Math.max(m.t, H - m.b - h)) + 'px';
}
function handShut() { const F = hand && hand.form; if (F) { hand.form = null; if (F.back) F.back(); F.box.remove(); dirty(); } }
/* A click elsewhere keeps what was typed, as in other drawing tools. Undo takes it back. */
function handLeave() { const F = hand.form; if (F && F.keep) return F.keep(); if (F && !F.busy) [...F.box.elements].some(i => i.name && i.value !== F.was[i.name]) ? handKeep() : handShut(); }
async function handKeep() {
  const F = hand.form, d = hand.L.inflow; if (F.busy) return; const v = {}; for (const i of F.box.elements) if (i.name) v[i.name] = i.value.replace(/\s+/g, ' ').trim(); if (Object.keys(v).every(f => v[f] === F.was[f])) { handShut(); return cv.focus({preventScroll: true}); }
  if (v.name === '') return F.say('It needs a name.'); if (v.title === '') return F.say('It needs a title.'); if (F.t.what === 'step' && !v.say && !(handFreeWhen(d) ? v.when : d.steps[F.t.i].when)) return F.say(`A ${stepWord(d)} needs words.`); if (F.t.what === 'area' && d.parts.some(p => p.area === v.name)) return F.say('There is an area with that name already.');
  F.busy = true; F.save.disabled = true; const r = await handDo({...F.t, ...v}); F.busy = false; if (r.error) return F.box.isConnected ? F.say(r.error) : toast(r.error, true); if (hand && hand.form === F) { handShut(); cv.focus({preventScroll: true}); }
}

/* ---- On the map: what is chosen, what you point at, and the lines that a part snaps to ---- */
function handTop() {
  if (!hand) return; if (!onMask() || act || listing || route || !fly && mask.lv !== hand.L) return void setTimeout(() => handOff(true)); const n = hand.L; g.setLineDash([]);
  g.globalAlpha = .9; g.strokeStyle = P.turn; g.lineWidth = 1; for (const [at, v] of hand.lines) { const kids = n.kids.filter(c => c.part && Math.abs((at === 'x' ? c.x + c.w / 2 : c.y + c.h / 2) - v) < 1e-6), a = Math.min(...kids.map(c => at === 'x' ? sy(c.y) : sx(c.x))) - 14, b = Math.max(...kids.map(c => at === 'x' ? sy(c.y + c.h) : sx(c.x + c.w))) + 14; g.beginPath(); if (at === 'x') { g.moveTo(sx(v), a); g.lineTo(sx(v), b); } else { g.moveTo(a, sy(v)); g.lineTo(b, sy(v)); } g.stroke(); }
  for (const [t, wide1, o] of [[hand.over, 1, 4], [hand.sel, 2, 5]]) { if (!t) continue; let q = null; if (t.what === 'part') { const c = n.lvl.parts.get(t.id); q = c && rectOf(c); } else if (t.what === 'area') { const z = (n.zones || []).find(z => z.name === t.area); q = z && handZoneBox(z); } else { const e = n.lvl.said && n.lvl.said.list.find(e => e.l.i === t.i); q = e && e.q; } if (!q) continue; g.globalAlpha = wide1 === 2 ? 1 : .6; g.strokeStyle = P.ink; g.lineWidth = wide1; g.strokeRect(q.x - o, q.y - o, q.w + 2 * o, q.h + 2 * o); } g.globalAlpha = 1; if (isSketch(n.inflow)) penTop(n);
}
/* Zoom while editing: nothing opens, however near you come. */
function handZoom(step1, x, y) { const L = hand.L, all = fitAll(L).k, unit = Math.max(0, ...L.kids.map(c => c.w)), z = clamp(k * Math.exp(step1), all * (L === root ? .5 : .95), Math.max(all, 285 / (unit || 285 / all))), [wx, wy] = handWorld(x, y); k = z; cx = wx - (x - W / 2) / k; cy = wy - (y - H / 2) / k; hold(); if (hand.form) handStand(); }

/* ---- In the sidebar and on the card: words that a person changed. The line proves the step, not these words, so that is said. ---- */
const handTold = o => o.was ? 'Words changed by hand. Before: ' + ((typeof o.was.say === 'string' ? o.was.say : o.was.name) || 'nothing') : '';
const handCount = d => [...d.steps, ...d.parts].filter(o => o.was).length;
