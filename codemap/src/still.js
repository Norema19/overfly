/* ---- Still zoom, for sketches. What is under the mouse grows into a card above a drawing that dims and never moves, until its words can be read, and
   there it stops. A line opens too: both its parts at one size with all the words between them. A part that holds a sketch of its own goes on growing
   until you are inside it. Beside all that, zooming moves the drawing as usual and opens nothing. Zooming out closes a card the way it came.
   The wheel, the pinch and the zoom buttons belong to this file, also while a sketch is edited; clicks and drags belong to pen.js then. ---- */
let grown = null;                                   /* {what: 'part' or 'step', n, i, L, t, start, cam, back, top, auto, cancel, lay}. t goes from 0, where it stands in the drawing, to 1 */
let pressed = null, held1 = false;                  /* where the mouse or a finger went down on an open card, and whether a mouse button is down at all */
const STILLW = 400, WIREW = 660, stillLevel = () => hand ? hand.L : levelOf(current());
const stillPart = (L, x, y) => L.kids.findLast(c => c.part && hits2(rectOf(c), x, y));
/* What a point leads to: a part, or else a line or its words. Nothing nearby counts. In a timeline a moment stands for its event. */
function stillAt(L, x, y) {
  const n = stillPart(L, x, y); if (n) return {what: 'part', n}; const st = stepUnder(x, y); if (!st || st.L !== L) return null; if (isTime(L.inflow)) return {what: 'part', n: L.lvl.parts.get(L.inflow.steps[st.i].from)};
  const said = L.lvl.said.list.find(e => e.l.i === st.i), q = said && said.rows.length && hits2(said.q, x, y) ? said.q : {x: x - 22, y: y - 9, w: 44, h: 18}; return {what: 'step', n: L, i: st.i, start: {...q}};
}
function stillOpen(t, L) { if (lens) lens.grow = 0; lens = peeked = null; grown = {...t, L, t: 0, cam: [cx, cy, k], back: false, auto: false, cancel: false}; $('tip').hidden = true; const p = t.what === 'part' ? t.n.part : null, s = p ? null : L.inflow.steps[t.i]; $('said').textContent = p ? p.name + '. ' + (p.say || '') : 'Step ' + (t.i + 1) + ', from ' + partOf1(L.inflow, s.from).name + ' to ' + partOf1(L.inflow, s.to).name + (stepSays(s) ? ': ' + stepSays(s) : ''); return grown; }
/* A part with a sketch in it: the same way in as in a flow, but from its own tile and not from a card. */
function stillDive(n, x, y) { dives = []; if (lens) lens.grow = 0; lens = peeked = null; const d = dive(n, rectOf(n), x, y); d.cam = [cx, cy, k]; return d; }

/* The size of the card once its words can be read, and where it is on the way there. */
function stillGoal(G) {
  const m = room(), bar1 = handBarBox.hidden ? 0 : handBarBox.getBoundingClientRect().bottom + 8, top = Math.max(m.t, bar1), w = W - m.l - m.r, h = Math.max(60, H - top - m.b - 38), q = stillStart(G), key = [w, h, G.what === 'part' && q.w].map(Math.round).join(); if (!G.lay || G.lay.key !== key) { G.lay = G.what === 'part' ? partLay(G, Math.min(w, Math.max(STILLW, q.w)), h) : wireLay(G, Math.min(w, WIREW), h); G.lay.key = key; }
  const f = Math.min(1, h / G.lay.h), W1 = G.lay.w * f, H1 = Math.min(h, Math.max(G.lay.h * f, G.what === 'part' ? q.h : 0)); return {x: clamp(q.x + q.w / 2 - W1 / 2, m.l, W - m.r - W1), y: clamp(q.y + q.h / 2 - H1 / 2, top, top + h - H1), w: W1, h: H1};
}
const stillStart = G => G.what === 'part' ? rectOf(G.n) : G.start;
function stillRect(G) { const a = stillStart(G), b = stillGoal(G), w = a.w * (b.w / a.w) ** G.t, s = Math.abs(b.w - a.w) < 8 ? G.t : (w - a.w) / (b.w - a.w), h = lerp(a.h, b.h, s); return {x: lerp(a.x + a.w / 2, b.x + b.w / 2, s) - w / 2, y: lerp(a.y + a.h / 2, b.y + b.h / 2, s) - h / 2, w, h}; }
/* As much zoom as the card grows, so that it feels like coming nearer. */
const stillDeep = G => clamp(Math.log(stillGoal(G).w / stillStart(G).w), .5, DEPTH);
const stillOff = (G, x, y) => { const q = stillRect(G), a = stillStart(G); return !hits2({x: q.x - 24, y: q.y - 24, w: q.w + 48, h: q.h + 48}, x, y) && !hits2(a, x, y); };

/* A turn of the wheel, a pinch or the buttons: `step` above 0 goes in, at the point x, y. True when it was used here. */
function stillStep(step, x, y, near) {
  const G = grown; if (G) {
    [cx, cy, k] = G.cam; G.auto = G.cancel = false; if (step > 0) { if (near < 1e9 && stillOff(G, x, y)) { G.cancel = true; return true; } G.back = false; G.t = Math.min(1, G.t + step / stillDeep(G)); return true; }
    if (!G.back) { G.back = true; G.top = G.t; } G.t += step / stillDeep(G); if (G.t <= 0) { stillEnd(); settled(); } return true;
  }
  const d = live(); if (d) { dives.forEach(e => e.cancel = e.auto = false); if (step > 0) { if (near < 1e9 && strayed(d, x, y)) { d.cancel = true; return true; } d.back = false; d.t += step / DEPTH; if (d.t >= 1) arrive(d); return true; } if (!d.back) { d.back = true; d.top = d.t; } d.t += step / DEPTH; if (d.t <= 0) surface(d); return true; }
  const L = stillLevel(), busy = hand && (hand.drag || held1); if (step < 0) { const all = fitAll(L).k;
    /* All of it is in sight already: then it stays where it is, also when it stands a little smaller than it could. */
    if (!hand) return L === root && k <= all * 1.02 && k > all * .9 && L.kids.every(c => { const q = rectOf(c), m = room(); return q.x >= m.l - 8 && q.y >= m.t - 8 && q.x + q.w <= W - m.r + 8 && q.y + q.h <= H - m.b + 8; }); if (L === root || busy) { handZoom(step, x, y); return true; } if (k <= fitAll(L).k * 1.02) return false; handZoom(step, x, y); if (k <= fitAll(L).k * 1.02) settled(); return true; }
  const t = busy ? null : near >= 1e9 && byKey && hot && hot.part && hot.parent === L ? {what: 'part', n: hot} : stillAt(L, x, y); if (!t) { hand ? handZoom(step, x, y) : stillCloser(L, step, x, y); return true; }
  /* Words that are being typed are kept first. */
  if (hand && hand.form) { handLeave(); return true; }
  if (t.n.inflow && t.what === 'part') { const e = stillDive(t.n, x, y); e.wide = openness(t.n) > .5; e.t = Math.min(.99, step / DEPTH); return true; }
  stillOpen(t, L); grown.t = Math.min(1, step / stillDeep(grown)); return true;
}
/* Nearer to the drawing itself: the point under the mouse stays under the mouse. It ends where its parts are large enough to read, and before one opens by itself. */
function stillCloser(L, step, x, y) {
  const all = fitAll(L).k, unit = Math.max(1e-9, ...L.kids.map(c => c.w)), most = Math.max(all, Math.min(285, L.kids.some(c => c.inflow) ? openAt() * .6 : 285) / unit), z = Math.max(k, Math.min(k * Math.exp(step), most)), wx = (x - W / 2) / k + cx, wy = (y - H / 2) / k + cy; k = z; cx = wx - (x - W / 2) / k; cy = wy - (y - H / 2) / k; hold();
}
/* On the way out of a sketch inside a sketch the outer one is back where it was, as long as nothing around it has changed since. */
const stillCams = new WeakMap(), camKey = n => [W, H, n.x, n.y, n.w, n.parent.w, n.parent.h, root.w].join();
const stillBack = n => { const v = onSketch() && stillCams.get(n); return v && v.key === camKey(n) ? {x: v.cam[0], y: v.cam[1], k: v.cam[2]} : null; };
/* Another sketch is the one you are in. Who was editing goes on editing there. */
function stillInto(n, d) { if (d && d.cam) stillCams.set(n, {cam: d.cam, key: camKey(n)}); if (!hand || hand.L === n) return; handShut(); Object.assign(hand, {L: n, sel: null, over: null, note: ''}); maskLevel(n); handBar(); }

/* From a click, a row in the sidebar or a key: open it here and now. False for what is no part of the sketch. */
function stillGo(n, again) {
  if (!onSketch() || !onMask() || !n || !n.part || !n.parent || !n.parent.inflow) return false; if (grown && grown.n === n && !grown.cancel) { grown[again ? 'cancel' : 'auto'] = true; dirty(); return true; }
  const L = n.parent, m = room(), far = () => { const q = rectOf(n); return q.x < m.l - 40 || q.y < m.t - 40 || q.x + q.w > W - m.r + 40 || q.y + q.h > H - m.b + 40; }; stillShut(); dives = []; land(); pend = 0; if (!$('panel').hidden && !n.inflow) choose(n);
  if (stillLevel() !== L || far()) { remember(); moveTo(fitAll(L)); land(); } if (n.inflow) stillDive(n, ...stillMid(n)).auto = true; else stillOpen({what: 'part', n}, L).auto = true; dirty(); return true;
}
const stillMid = n => { const q = rectOf(n); return [q.x + q.w / 2, q.y + q.h / 2]; };

/* What lies under a point when a card is open: the same form as under() gives, or null to look at the drawing itself. Nothing behind it can be reached. */
function stillUnder(x, y) { const G = grown; return !G ? null : hits2(stillRect(G), x, y) ? {n: G.n, open: true, dive: G} : {n: G.L, open: true, behind: G}; }
/* The camera is about to go elsewhere: close what is open, at once. */
function stillShut() { if (grown) stillEnd(); }
/* A finger or a mouse that is still down begins its drag here, so that the drawing does not jump after it. */
function stillEnd() { if (grown.what === 'part') glance = {n: grown.n, t: performance.now()}; grown = null; if (down && touches.size === 1) { [down.x, down.y] = touches.values().next().value; down.cx = cx; down.cy = cy; } dirty(); }
/* One picture further. True as long as something still goes on by itself. */
function stillTick(dt, idle) {
  const G = grown; if (!G) return false; if (!onSketch() || !onMask() || N.get(G.n.id) !== G.n || act || listing || route) { grown = null; return false; } [cx, cy, k] = G.cam;
  if (G.auto) { G.back = false; G.t = calm.matches ? 1 : Math.min(1, G.t + dt / 300); if (G.t === 1) G.auto = false; return true; }
  if (G.cancel) { G.t = calm.matches ? 0 : G.t - dt / 260; if (G.t <= 0) { stillEnd(); if (mouse && !hand) hover(...mouse); } return true; }
  /* As everywhere: what was closing never rests half-way, and what was opening goes on once it is well on its way. */
  if (!idle) return G.back && touches.size < 2; if (G.back) { G.top - G.t > SHUT ? G.cancel = true : G.back = false; return true; } if (G.t < 1 && (G.t > .3 || G.t < .1)) { G[G.t > .3 ? 'auto' : 'cancel'] = true; return true; } return false;
}

/* ---- What a card says. Its lines are broken once, for its full size, and grow with it. ---- */
function partLay(G, w, most) {
  const n = G.n, p = n.part, d = G.L.inflow, x = 20, inn = w - 2 * x, out = []; let y = 24; const text = (s, face, px, hue, gap = 0, lh = 1.32) => { for (const t of wrapText(s, px, inn)) { out.push({t, face, px, hue, x, y}); y += px * lh; } y += gap; };
  out.push({sign: true, x: x + 8, y}, {t: clip(kindOf(n).toUpperCase(), CODEB, 11, inn - 26), face: CODEB, px: 11, hue: 'own', x: x + 26, y}); y += 27; for (const t of onLines(p.name, BOLD, 21, inn, 9)) { out.push({t, face: BOLD, px: 21, hue: 'ink', x, y}); y += 26; } y += 2;
  if (ofTime(p)) text(n.says[0][1], TEXT, 14, 'soft', 3); if (p.area) text('In ' + p.area, TEXT, 13, 'dim', 4); if (p.say) { y += 2; text(p.say, TEXT, 15.5, 'ink', 4, 1.42); } else if (!ofTime(p)) text('Nothing more is said about it yet.', TEXT, 14, 'dim', 4);
  const list = ofTime(p) ? [] : d.steps.map((s, i) => ({s, i})).filter(({s}) => s.from === p.id || s.to === p.id); if (list.length) {
    y += 3; out.push({line: true, y: y - 6, x, w: inn}); y += 12; let left = list.length; for (const {s, i} of list) {
      const other = s.from === s.to ? '' : s.from === p.id ? ' → ' + partOf1(d, s.to).name : ' ← ' + partOf1(d, s.from).name, rows = wrapText((stepTag(s) && stepTag(s) !== stepSays(s).toLowerCase() ? upper(stepTag(s)) + ': ' : '') + stepSays(s) + other, 13.5, inn - 26); if (y + rows.length * 18 + (left > 1 ? 20 : 0) > most - 6 && left < list.length + 1 && y > 90) { out.push({t: `and ${words(left, 'more step')}, under "Steps"`, face: TEXT, px: 13, hue: 'dim', x, y}); y += 20; break; }
      out.push({t: String(i + 1), face: CODEB, px: 12.5, hue: s.refused ? 'red' : 'hue', x, y}); for (const t of rows) { out.push({t, face: TEXT, px: 13.5, hue: 'soft', x: x + 26, y}); y += 18; } y += 5; left--;
    } }
  return {w, h: y + 6, out};
}
/* A line: a part at each end, of one size, on the side where it stands in the drawing. On a narrow window one stands above the other. */
function wireLay(G, w, most) {
  const L = G.L, d = L.inflow, s = d.steps[G.i], a = L.lvl.parts.get(s.from), b = L.lvl.parts.get(s.to), self = a === b, pad = 22, flat = w >= 520, tw = flat ? 172 : Math.min(230, w - 2 * pad), th = flat ? 108 : 92, out = [], tiles = [];
  const turn1 = !self && (flat ? a.x + a.w / 2 > b.x + b.w / 2 + 1e-9 : a.y + a.h / 2 > b.y + b.h / 2 + 1e-9), [one, two] = turn1 ? [b, a] : [a, b], tag = [s.later ? 'later' : '', s.when || ''].filter(Boolean).join(', '), hue = s.refused ? 'red' : 'hue', X = flat ? pad + tw + 20 : self ? pad + 14 : (w - tw) / 2 + 34, inn = flat ? w - 2 * pad - 2 * tw - 40 : w - pad - X, wide1 = self && flat ? w - pad - X : inn, rows = [];
  const say = (t, face, px, hue, lh) => { for (const r of wrapText(t, px, wide1)) rows.push({t: r, face, px, hue, lh}); }; rows.push({t: `STEP ${G.i + 1} OF ${d.steps.length}`, face: CODEB, px: 11, hue, lh: 20}); if (tag) say(upper(tag), BOLD, 15, 'turn', 21); if (s.say) say(s.say, TEXT, 15.5, 'ink', 22); const under1 = []; if (s.refused) { const n0 = rows.length; say('Refused as a flow: ' + s.refused + '.', TEXT, 13, 'red', 18); under1.push(...rows.splice(n0)); }
  const high = l => l.reduce((v, r) => v + r.lh, 0), set = (l, x, y) => { for (const r of l) { out.push({...r, x, y: y + r.lh / 2}); y += r.lh; } }; let h, way;
  if (flat) {
    const mid = pad + Math.max(th / 2, high(rows) + 12 + (self ? 16 : 0)), low = Math.max(th / 2, high(under1) + (under1.length ? 14 : 0) + (self ? 16 : 0)); h = mid + low + pad; tiles.push([one, pad, mid - th / 2]); const x0 = pad + tw, x1 = w - pad - tw; set(rows, X, mid - (self ? 16 : 0) - 10 - high(rows)); set(under1, X, mid + (self ? 16 : 0) + 12);
    if (self) way = [[x0, mid - 16], [w - pad - 40, mid - 16], [w - pad - 40, mid + 16], [x0, mid + 16]]; else { tiles.push([two, x1, mid - th / 2]); way = [[x0, mid], [x1, mid]]; }
  } else {
    const all = rows.concat(under1), tall = high(all) + 28, x = (w - tw) / 2, y1 = pad + th; tiles.push([one, x, pad]); if (self) { way = [[x + 24, y1], [x + 24, y1 + 22], [x + 64, y1 + 22], [x + 64, y1]]; set(all, X, y1 + 36); h = y1 + 36 + high(all) + pad; } else { set(all, X, y1 + 14); tiles.push([two, x, y1 + tall]); way = [[x + 16, y1], [x + 16, y1 + tall]]; h = y1 + tall + th + pad; }
  }
  return {w, h, out, tiles, way: turn1 ? way.reverse() : way, tw, th, hue};
}
/* The tile of a part, at any place and size. */
function stillTile(n, q, on) { const o = {...q, s: 1, t: 0}; partGround(n, o, on); partTile(n, o, g.globalAlpha); }
function stillWords(G, q, a) {
  const {out, w, tiles, way, tw, th, hue} = G.lay, u = q.w / w, own = G.what === 'part' ? partHue(G.n.part) : P.hue, X = v => q.x + v * u, Y = v => q.y + v * u; g.globalAlpha = a;
  for (const r of out) if (r.sign) SYS[G.n.part.kind] ? mark3(G.n.part.kind, X(r.x), Y(r.y), 16 * u, own) : icon(G.n, X(r.x), Y(r.y), 5.5 * u, own); else if (r.line) { g.fillStyle = P.line; g.fillRect(X(r.x), Y(r.y), r.w * u, 1); } else { g.fillStyle = r.hue === 'own' ? own : P[r.hue]; put(r.t, X(r.x), Y(r.y) + .5, r.px * u, r.face); }
  if (!tiles) return; for (const [n, x, y] of tiles) { g.globalAlpha = a; stillTile(n, {x: X(x), y: Y(y), w: tw * u, h: th * u}); }
  const s = way.slice(1).map((p, i) => { const [x0, y0] = [X(way[i][0]), Y(way[i][1])], [x1, y1] = [X(p[0]), Y(p[1])]; return [x0, y0, lerp(x0, x1, 1 / 3), lerp(y0, y1, 1 / 3), lerp(x0, x1, 2 / 3), lerp(y0, y1, 2 / 3), x1, y1]; }); g.globalAlpha = a; g.strokeStyle = g.fillStyle = P[hue]; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); trace(s); g.stroke(); g.setLineDash([]); tip(s, 6 * u);
}
/* Drawn above the whole sketch, below the words "not proven". The drawing stays in sight, dimmed. */
function stillTop() {
  const G = grown; if (!G || shot) return; const q = stillRect(G), part1 = G.what === 'part'; g.setLineDash([]); g.globalAlpha = .74 * ease(0, .8, G.t); g.fillStyle = P.bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.save(); g.shadowColor = P.shade; g.shadowBlur = 36 * G.t;
  if (part1) partGround(G.n, {...q, s: 1, t: G.t}, false); else { g.fillStyle = P.card; g.fillRect(q.x, q.y, q.w, q.h); g.shadowBlur = 0; g.strokeStyle = stepHue(G.L.inflow.steps[G.i]); g.lineWidth = 1.4; g.setLineDash([5, 4]); g.strokeRect(q.x, q.y, q.w, q.h); g.setLineDash([]); } g.shadowBlur = 0;
  /* The words of the tile make place for those of the card in a moment of their own, so that they never lie over each other, wherever it rests. */
  const v = settle(G, 'full', G.t > (part1 ? .34 : .2) ? 1 : 0, 240); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); if (part1 && v < .5) partTile(G.n, {...q, s: 1, t: 0}, 1 - v * 2); if (v > .5) stillWords(G, q, v * 2 - 1); g.restore(); g.globalAlpha = 1;
}

/* ---- The mouse, a finger and the keys on an open card. These listen before all others, because nothing behind a card may hear them. ---- */
const stillOn = () => onSketch() && onMask() && (grown || live());
const fingers = new Map();
/* While editing, the first finger may have taken hold of a part. A second one says that this is a pinch: what the first began is let go. */
function stillPinch(e) {
  if (e.pointerType !== 'touch' || e.target !== cv) return false; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size !== 2 || !hand || !isSketch(hand.L.inflow)) return false; const [first] = fingers.keys();
  if (hand.drag) handDrop(true); penUp(new PointerEvent('pointercancel', {pointerId: first, pointerType: 'touch', clientX: fingers.get(first)[0], clientY: fingers.get(first)[1]})); for (const [id, at] of fingers) touches.set(id, at); down = pinch = pressed = null; fly = null; pend = 0; try { cv.setPointerCapture(e.pointerId); } catch {} e.stopImmediatePropagation(); return true;
}
function stillPress(e) {
  if (e.pointerType === 'mouse') held1 = true; if (stillPinch(e)) return; if (e.target !== cv || e.button || !stillOn()) return void (pressed = null); pressed = touches.size ? null : {id: e.pointerId, x: e.clientX, y: e.clientY}; if (!hand) return;
  /* While a sketch is edited a press belongs to the tools, and they would take the part behind the card. Two fingers still pinch. */
  e.stopImmediatePropagation(); try { cv.setPointerCapture(e.pointerId); } catch {} touches.set(e.pointerId, [e.clientX, e.clientY]); down = pinch = null;
}
function stillMove(e) {
  if (e.pointerType === 'mouse' && !e.buttons) held1 = false; if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]); if (e.target !== cv || !stillOn()) return; if (touches.size > 1) return void (pressed = null); if (pressed && pressed.id === e.pointerId && grown && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 24) { pressed = null; grown.auto = false; grown.cancel = true; dirty(); }
  if (hand) { e.stopImmediatePropagation(); if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]); cv.style.cursor = ''; }
}
/* While editing: a click on the card changes its words, and one beside it closes it. */
function stillLift(e) {
  if (e.pointerType === 'mouse') held1 = false; fingers.delete(e.pointerId); const p = pressed; pressed = null; if (!hand || !p || p.id !== e.pointerId || e.type !== 'pointerup' || !stillOn() || touches.size > 1) return; const G = grown || live(), on = hits2(grown ? stillRect(G) : diveRect(G), e.clientX, e.clientY); if (!on) { G.auto = false; G.cancel = true; return dirty(); }
  const t = G.what === 'step' ? {what: 'step', i: G.i} : {what: 'part', id: G.n.part.id}; if (G.out) { G.auto = true; return dirty(); } stillShut(); dives = []; handForm(t);
}
function stillKey(e) {
  if (!grown || !onSketch() || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || $('dlg').open || $('picbox').open || /^(Shift|Alt|Control|Meta|CapsLock)$/.test(e.key)) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); grown.auto = false; grown.cancel = true; return dirty(); }
  if (/^[+=-]$/.test(e.key) || !hand && /^(Enter| )$/.test(e.key) || e.key === 'Tab') return; stillShut();
}
