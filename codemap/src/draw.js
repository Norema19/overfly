
/* ---- Text ---- */
const widths = new Map();
function textW(s, face) { const key = face + s; let w = widths.get(key); if (w === undefined) { if (widths.size > 60000) widths.clear(); g.font = face.replace('$', '100px'); widths.set(key, w = g.measureText(s).width / 100); } return w; }
const BOLD = '500 $ ' + SANS, TEXT = '400 $ ' + SANS, CODE = '400 $ ' + MONO, CODEB = '600 $ ' + MONO;
/* Text that is still arriving shows some letters and some marks; which ones depends only on how far in you are. */
const MARKS = '·:+-/·.';
function arriving(s, p) { let o = ''; for (let i = 0; i < s.length; i++) { const h = ((i * 7919 + s.length * 104729) % 101) / 101; o += s[i] === ' ' || h < p ? s[i] : h < p + .22 ? MARKS[(i + s.length) % 7] : ' '; } return o; }
function clip(s, face, px, max) { if (textW(s, face) * px <= max) return s; let n = Math.floor(s.length * max / (textW(s, face) * px)); while (n > 1 && textW(s.slice(0, n).trimEnd() + '…', face) * px > max) n--; return n < 2 ? '' : s.slice(0, n).trimEnd() + '…'; }
/* A long name keeps its beginning and its end, because names in one place often begin alike. */
function clipMid(s, face, px, max) { if (textW(s, face) * px <= max) return s; const end = Math.floor(s.length * .45); for (let n = s.length - 1; n > 5; n--) { const b = Math.min(end, Math.floor(n * .45)), t = s.slice(0, n - b).trimEnd() + '…' + s.slice(s.length - b); if (textW(t, face) * px <= max) return t; } return clip(s, face, px, max); }
function put(s, x, y, px, face, max, p = 1) {
  if (max !== undefined) s = clip(s, face, px, max); if (!s) return 0; const w = textW(s, face) * px;
  g.font = face.replace('$', px.toFixed(2) + 'px'); g.fillText(p < 1 ? arriving(s, p) : s, x, y); return w;
}
const right = (s, x, y, px, face, max, p) => { if (max !== undefined) s = clip(s, face, px, max); const w = textW(s, face) * px; put(s, x - w, y, px, face, undefined, p); return w; };
/* Lines are broken once for each width, so text does not reflow while zooming. */
function wrapped(n, chars) {
  const key = 'wrap' + chars; if (n[key]) return n[key];
  const out = []; let line = ''; for (const w of (n.about || '').split(' ')) { const t = line ? line + ' ' + w : w; if (textW(t, TEXT) > chars && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line); return n[key] = out;
}

/* ---- Drawing. Every part picks its own form from the space it has: tile, card, or open. ---- */
let drawn = 0, now = 0, spots = [], laid = [];
const sx = x => (x - cx) * k + W / 2, sy = y => (y - cy) * k + H / 2;
const openAt = () => clamp((W - (wide() && !$('panel').hidden ? sideW : 0)) * .56, 330, 660);
/* Crossing a threshold starts a short change that always finishes, so you never rest between two forms. */
let turn = 1, step = 0, changing = false;
function settle(n, key, want, ms) {
  const at = key + 'At', v = n[key];
  if (v === undefined || n[at] < turn - 2 || calm.matches) n[key] = want; else if (n[at] !== turn && v !== want) { n[key] = want > v ? Math.min(1, v + step / ms) : Math.max(0, v - step / ms); if (n[key] !== want) changing = true; }
  n[at] = turn; return n[key];
}
let layerAjar = null;   /* the layer whose inside shows below its words, before it is open */
const opened = n => { if (n === layerAjar) return 1; const e = dives.find(e => e.n === n && !e.done); return !e ? openness(n) : held(e) ? settle(n, 'open', e.wide || e.t > (n.inflow ? .3 : .7) ? 1 : 0, 260) : 0; };
/* Behind a dive, the card it came from is still closed. */
const held = e => Math.abs(k - diveRect(e).w / e.n.w) < 1e-9 * k + 1e-12;
const openness = n => n === root ? 1 : n.kids.length || n.code ? settle(n, 'open', n.w * k > (n.deed && !isSys(n) ? Math.max(openAt() * .92, W * .52) : openAt() * (n.inflow ? .66 : .92)) && (n.kind !== 'system' || nearest(n)) ? 1 : 0, 340) : 0;
/* The places of two databases can lie over each other, so only the one you are closest to is open. The parts beside it are out of sight then. */
const nearest = n => !n.parent.sys.some(t => t !== n && t.kids.length && Math.abs(t.x + t.w / 2 - cx) + Math.abs(t.y + t.h / 2 - cy) < Math.abs(n.x + n.w / 2 - cx) + Math.abs(n.y + n.h / 2 - cy));
const doors = n => n.sys && n.sys.some(t => t.kids.length) ? n.kids.concat(n.sys.filter(t => t.kids.length)) : n.kids, within1 = n => n.sys && n.sys.find(t => t.kids.length && opened(t) > .5) || null;
const tint = n => n.kind === 'system' ? hueOf(n.type) : n.deed ? hueOf(n.deed.type) : n.hub ? P.red : P.hue;
const tall = (n, s) => CHIP > 130 && (!n.twin || n.short) && /^(function|type)$/.test(group(n)) && n.h * k > 46 * s;
/* Where a part is drawn right now. Tiles keep one size until there is room for a card. */
function rest(n) {
  if (n.card) return restLayer(n);
  if (n.kind === 'system') return restSys(n); if (n.msg !== undefined) return restMsg(n); if (n.part) return restPart(n); if (n.ent || n.deed || shelf(n)) return restEnt(n); if (n.fld || n.def) return restFld(n);
  const rw = n.w * k, rh = n.h * k, s = Math.min(1, n.slot * k * .9 / CHIP), t = ease(CHIP, CHIP * 1.65, rw), chip = Math.max(CHIP * s, Math.min(n.slot * k * .84, (textW(withTakes(n), BOLD) * 13.5 + 68) * s)), w = lerp(chip, Math.max(rw, CHIP * s), t), h = lerp((hasLine(n) && rh > 46 * s ? 57 : tall(n, s) ? 54 : 36) * s, rh, t), x = sx(n.x + n.w / 2), y = sy(n.y + n.h / 2);
  return {x: x - w / 2, y: y - h / 2, w, h, s, t};
}
/* How high a card may be. A window that is being resized, or a pane that is closing, can for a moment have no room at all; a card never gets less than nothing. */
const highest = m => Math.max(48, H - m.t - m.b);
/* A card grows to the side where it covers least of the parts it is linked to, and stays over its own tile. */
function lean(n, x, y) {
  const key = k + ' ' + W + ' ' + H + ' ' + peek + (n.off ? n.off.map(Math.round) : ''); if (n.leanAt === key) return n.lean; n.leanAt = key; n.lean = [.5, .5]; const p = n.parent; if (!p || W < 700) return n.lean;
  const kin = n.kin ||= new Set(p.pairs.filter(l => l.a === n || l.b === n).map(l => l.a === n ? l.b : l.a).concat(p.sys.filter(t => t.links.has(n)), n.links ? [...n.links.keys()] : [])), m = room(), lw = Math.min(FULL, W - 24), lh = Math.min(highest(m), wants(n, FULL, 330));
  const near = p.all.filter(c => c !== n).map(c => [rest(c), kin.has(c) ? 1 : .1]).filter(([q]) => q.x < x + lw && q.x + q.w > x - lw && q.y < y + lh && q.y + q.h > y - lh); let best = Infinity;
  for (const fx of [.5, .2, .8]) for (const fy of [.5, .16, .84]) {
    const nx = clamp(x - lw * fx, m.l, Math.max(m.l, W - m.r - lw)), ny = clamp(y - lh * fy, m.t, Math.max(m.t, H - m.b - lh)); let v = (Math.abs(fx - .5) + Math.abs(fy - .5)) * .08;
    /* Where the parts make room, the best side is the one where the fewest have to move, and all of them can. */
    if (makesRoom()) { const sw = Math.min(MINI, W - 24), sh = Math.min(highest(m), wants(n, MINI, 0)), at = (w, h) => ({x: clamp(x - w * fx, m.l, Math.max(m.l, W - m.r - w)), y: clamp(y - h * fy, m.t, Math.max(m.t, H - m.b - h)), w, h}); v += (pushesFor(n, at(sw, sh), true).cost + pushesFor(n, at(lw, lh), true).cost * .4) / 300; }
    else for (const [q, w] of near) v += w * Math.max(0, Math.min(nx + lw, q.x + q.w) - Math.max(nx, q.x)) * Math.max(0, Math.min(ny + lh, q.y + q.h) - Math.max(ny, q.y)) / (q.w * q.h || 1);
    if (v < best - 1e-9) { best = v; n.lean = [fx, fy]; }
  }
  return n.lean;
}
function spot(n) {
  let q = standsAt(n); const {x, y, w, h, s, t} = {...q, x: q.x + q.w / 2, y: q.y + q.h / 2};
  const g = n.card ? 0 : n.grow || 0; if (g > 0) { const m = room(), e = ease(0, 1, g), s2 = ease(0, 1, n.stay || 0), cw = Math.min(lerp(MINI, FULL, s2), W - 24), lw = Math.max(w, cw), lh = Math.min(highest(m), Math.max(w > MINI ? h : 0, lerp(wants(n, MINI, 0), wants(n, FULL, 330), s2))), [fx, fy] = lean(n, x, y), nx = clamp(x - lw * fx, m.l, Math.max(m.l, W - m.r - lw)), ny = clamp(y - lh * fy, m.t, Math.max(m.t, H - m.b - lh)); to = lw > w + 1 || lh > h + 1 ? {x: nx, y: ny, w: lw, h: lh} : kept(q);
    /* A card that is large already keeps its size, and only moves as far as it takes to see all of it. */
    if (to.w > w + 1 || to.h > h + 1 || Math.abs(to.x - q.x) + Math.abs(to.y - q.y) + h - to.h > 1) q = {x: lerp(q.x, to.x, e), y: lerp(q.y, to.y, e), w: lerp(w, to.w, e), h: lerp(h, to.h, e), s, t: Math.max(t, e), lens: e}; }
  return q;
}

function icon(n, x, y, r, colour) {
  g.strokeStyle = g.fillStyle = colour; g.lineWidth = Math.max(1, r * .22); g.beginPath();
  if (ofTime(n.part)) return mark3(timeSign(n.part), x, y, r * 2.6, colour); if (n.nativeKind === 'logic') return mark3(partSign(n.part), x, y, r * 2.6, colour); if (n.msg !== undefined || isSeq(n.inflow) && n.part) return mark3('sequence', x, y, r * 2.6, colour); if (n.inflow && n.part) return mark3('flow', x, y, r * 2.8, colour); if (n.fld) return fieldMark(n.fld, x, y, r * 1.1, colour); if (n.kind === 'system') return mark3(n.type, x, y, r * 2.6, colour); if (n.ent) return tableMark(x, y, r * 1.1); if (n.deed) return mark3(n.deed.type, x, y, r * 2.6, colour);
  const K = group(n); if (n.svc) return mark3(n.svc.kind === 'app' ? 'screen' : 'service', x, y, r * 2.4, colour, Math.max(1, r * .22)); if (n.step && DRAWN[n.step.type]) return mark3(n.step.type, x, y, r * 2.5, colour, Math.max(1, r * .24));
  if (K === 'folder' || K === 'project') { g.moveTo(x - r * .45, y - r); g.lineTo(x - r, y - r); g.lineTo(x - r, y + r); g.lineTo(x - r * .45, y + r); g.moveTo(x + r * .45, y - r); g.lineTo(x + r, y - r); g.lineTo(x + r, y + r); g.lineTo(x + r * .45, y + r); g.moveTo(x - r * .3, y); g.lineTo(x + r * .3, y); g.stroke(); }
  else if (K === 'file') { g.arc(x, y, r, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, r * .36, 0, 7); g.fill(); }
  else if (K === 'type') { const airy = n.kind === 'interface' || n.unfinished; if (airy) g.setLineDash([r * .5, r * .36]); g.moveTo(x, y - r * 1.15); g.lineTo(x + r * 1.15, y); g.lineTo(x, y + r * 1.15); g.lineTo(x - r * 1.15, y); g.closePath(); g.stroke(); g.setLineDash([]); if (!airy) g.fillRect(x - r * .2, y - r * .2, r * .4, r * .4); }
  else if (K === 'variable') { g.strokeRect(x - r * .8, y - r * .8, r * 1.6, r * 1.6); }
  else if (K === 'docs') { for (const [i, l] of [[-.8, 1], [0, 1], [.8, .3]]) { g.moveTo(x - r, y + i * r); g.lineTo(x + r * l, y + i * r); } g.stroke(); }
  else if (K === 'function') { g.moveTo(x, y - r); g.lineTo(x + r * 1.1, y + r * .85); g.lineTo(x - r * 1.1, y + r * .85); g.closePath(); if (n.promise) g.setLineDash([r * .56, r * .4]); else if (n.keepsOf && n.keepsOf.length) g.fill(); g.stroke(); g.setLineDash([]); if (isHelper(n)) { g.beginPath(); g.arc(x, y + r * .22, Math.max(1, r * .26), 0, 7); g.fill(); } }
  else { g.arc(x - r * .7, y, r * .45, 0, 7); g.moveTo(x + r * 1.15, y); g.arc(x + r * .7, y, r * .45, 0, 7); g.moveTo(x - r * .25, y); g.lineTo(x + r * .25, y); g.stroke(); }
}
function corners(x, y, w, h, c) { const d = 5, l = 9; g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); for (const [px, py, ux, uy] of [[x - d, y - d, 1, 1], [x + w + d, y - d, -1, 1], [x - d, y + h + d, 1, -1], [x + w + d, y + h + d, -1, -1]]) { g.moveTo(px + ux * l, py); g.lineTo(px, py); g.lineTo(px, py + uy * l); } g.stroke(); }
/* ---- Wires. They run in the free space between the parts and never behind one: see wireWays(). The ways through one
   open container are found once for each picture of it, and kept in world measure so they move with the map. ---- */
const SEG = 40; let pretend = false;
const formOf = c => opened(c) > .5 ? {x: sx(c.x), y: sy(c.y), w: c.w * k, h: c.h * k} : rest(c), formNow = c => opened(c) > .5 ? formOf(c) : standsAt(c);
function ways(n, key, make, card, thin) {
  const moving = fly || pend || pretend, sig = air + ' ' + k + ' ' + textW('m', BOLD) + ' ' + peek + ' ' + n.kids.map(c => opened(c) > .5 ? 1 : 0).join('');
  let c = n.nets; if (!c || c.sig !== sig && !moving) c = n.nets = {sig, map: new Map()};
  let v = c.map.get(key); if (v) return v;
  let links = make(), list; const at = new Map(n.all.map((c, i) => [c, i])), wx = x => (x - W / 2) / k + cx, wy = y => (y - H / 2) / k + cy;
  /* Where the parts make room for a card, the wires go round them as they stand then. */
  const push = card && card.n.parent === n && makesRoom() ? pushesFor(card.n, card.q, true) : null;
  const boxes = n.all.map(c => { let q = card && card.n === c ? card.q : formOf(c); const o = push && push.get(c); if (o) q = {x: q.x + o[0], y: q.y + o[1], w: q.w, h: q.h}; return {x0: q.x, y0: q.y, x1: q.x + q.w, y1: q.y + q.h}; });
  const area = {x0: sx(n.x), x1: sx(n.x + n.w), y0: sy(n.y + n.head), y1: sy(n.y + n.h)}, fx = n === root ? 0 : n.w * .018, th = n.w * k * .034;
  const soft = (n.zones || []).map(z => { const x = sx(n.x + fx + z.x), y = sy(n.y + n.head + z.y); return {x0: x, x1: x + z.w * k, y0: y - 2, y1: y + th}; });
  const lay = () => { list = links.map(l => ({a: at.get(l.a), b: l.b ? at.get(l.b) : undefined, exit: l.exit && [l.exit[0], /[lr]/.test(l.exit[0]) ? sy(l.exit[1]) : sx(l.exit[1])], net: l.net, first: l.first})); wireWays(boxes, area, list, soft, 7 * Math.min(airOf(n), 1.8)); };
  lay(); const few = thin && thin(links, list); if (few) { links = few; lay(); }
  /* In a place too full for it, a wire can still be pressed behind a part. A faint one is then left out. */
  const behind = (r, l) => r.pts.some((p, i) => { if (!i) return false; const q = r.pts[i - 1], x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]); return boxes.some((b, j) => j !== l.a && j !== l.b && x1 > b.x0 + 1.5 && x0 < b.x1 - 1.5 && y1 > b.y0 + 1.5 && y0 < b.y1 - 1.5); });
  list.forEach((l, i) => { if (l.res && links[i].weak && behind(l.res, l)) l.res = null; });
  v = links.map((l, i) => { const r = list[i].res; if (!r) return {link: l}; const pts = r.pts.map(([x, y]) => [wx(x), wy(y)]); if (l.exit && l.exit[0] === 't') pts.push([pts[pts.length - 1][0], n.y]); return {link: l, pts, side: r.side, end: r.end}; }); v.few = !!few;
  c.map.set(key, v); return v;
}
/* Too many wires that cross say nothing. Where they do, a wire stays only if it can be followed: strong and short ones first,
   each crossing few of those that are there already. A faint wire tangles little, so it counts for little. What is left finds its way again, now with more room.
   With more space between the parts there is room for more, so the spacing slider brings the others back. Gives nothing where all may stay. */
const KNOTS = 10;
function untangle(n, links, list) {
  const near = Math.max(1, k / fitAll(n).k), most = KNOTS * near * near, each = Math.floor(2 * near), wide = n.kids.length ? n.kids[0].w * k : 1, kept = [];
  const legs = list.map(l => l.res ? l.res.pts.slice(1).map((p, i) => { const q = l.res.pts[i]; return {net: l.net, dim: !l.first, up: Math.abs(p[0] - q[0]) < .01, x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), y0: Math.min(p[1], q[1]), y1: Math.max(p[1], q[1])}; }) : []);
  const cross = (a, b) => a.net !== b.net && a.up !== b.up && a.x1 > b.x0 && a.x0 < b.x1 && a.y1 > b.y0 && a.y0 < b.y1, same = (a, b) => a.net === b.net && a.up === b.up && Math.abs(a.x0 - b.x0) + Math.abs(a.x1 - b.x1) + Math.abs(a.y0 - b.y0) + Math.abs(a.y1 - b.y1) < .01;
  const add = own => { const fresh = own.filter(a => !kept.some(b => same(a, b))); let v = 0; for (const a of fresh) for (const b of kept) if (cross(a, b)) v += a.dim || b.dim ? .2 : 1; return [v, fresh]; };
  let all = 0; for (const own of legs) { const [v, fresh] = add(own); all += v; kept.push(...fresh); } if (all <= most * 1.6) return null;
  const long = legs.map(own => own.reduce((s, a) => s + a.x1 - a.x0 + a.y1 - a.y0, 0) / wide), worth = i => Math.log2(1 + links[i].p.count) / (1 + long[i]) + (links[i].p.type ? 50 : 0) + (links[i].p.main ? 100 : 0);
  kept.length = 0; let sum = 0; const stay = new Set(); for (const i of links.map((l, i) => i).sort((a, b) => worth(b) - worth(a))) { const [v, fresh] = add(legs[i]); if (v > each || sum + v > most) continue; sum += v; kept.push(...fresh); stay.add(i); }
  return links.filter((l, i) => stay.has(i));
}
/* The links drawn while nothing is pointed at. Where many parts use one, their wires join on the way to it;
   otherwise what one part uses leaves it as one wire that branches. */
function resting(n) {
  if (n.inflow) return [];
  if (n.chart) return chartWays(n);
  return ways(n, 'rest', () => {
    /* The fuller a place is, the fewer faint links it shows: a crowded class keeps only its main ones. */
    const list = [], most = clamp(160 - 3 * n.kids.length, 0, 140); let faint = 0; n.pairs.forEach((p, i) => { if (!pairHue(p) && (p.quiet || !p.main && (i > 260 || ++faint > most))) return; const [a, b] = p.ab >= p.ba ? [p.a, p.b] : [p.b, p.a]; list.push({a, b, p}); });
    /* In a data model the lines come together at the table that they point to. */
    if (stored(n)) return list.map(l => ({a: l.b, b: l.a, p: l.p, flip: true, net: 'i' + l.b.seq, first: l.p.main, weak: !l.p.main}));
    const tied = n.wired.map(l => ({a: l.tile, b: l.part, p: l, net: 's' + l.tile.seq, first: l.main, weak: !l.main, flip: l.tile.side === 'out'}));
    const out = new Map(), into = new Map(); for (const l of list) { out.set(l.a, (out.get(l.a) || 0) + 1); into.set(l.b, (into.get(l.b) || 0) + 1); }
    return list.map(l => into.get(l.b) > out.get(l.a) ? {a: l.b, b: l.a, p: l.p, flip: true, net: 'i' + l.b.seq, first: l.p.main, weak: !l.p.main} : {...l, net: 'o' + l.a.seq, first: l.p.main, weak: !l.p.main}).concat(tied);
  }, null, (links, list) => untangle(n, links, list));
}
/* From one part to others anywhere on the map: out by the side of every open container on the way, and in again. */
function wiresTo(from, targets, tag, card) {
  const up = (n, G) => { while (n.parent !== G) n = n.parent; return n; }, depth = n => { let d = 0; for (; n.parent; n = n.parent) d++; return d; };
  const lca = (a, b) => { const s = new Set(); for (let p = a.parent; p; p = p.parent) s.add(p); let q = b.parent; while (q && !s.has(q)) q = q.parent; return q; };
  const jobs = new Map(), parts = new Map(), add = (G, j) => { if (!jobs.has(G)) jobs.set(G, []); jobs.get(G).push(j); }, on = (p, s) => /[lr]/.test(s) ? p[1] : p[0];
  for (const t of targets) { const G = lca(from, t); if (!G || t === from) continue; parts.set(t, {out: [], mid: null, into: []}); add(G, {a: up(from, G), b: up(t, G), t}); }
  while (jobs.size) {
    let G = null; for (const c of jobs.keys()) if (!G || depth(c) < depth(G)) G = c; const list = jobs.get(G); jobs.delete(G);
    const key = tag + ' ' + list.map(j => j.a.seq + (j.b ? '>' + j.b.seq : j.exit[0] + j.exit[1].toFixed(4))).join(' ');
    const got = ways(G, key, () => list.map(j => ({a: j.a, b: j.b, exit: j.exit, net: j.a.seq + (j.exit ? j.exit[0] : '')})), card);
    list.forEach((j, i) => {
      const r = got[i], P = parts.get(j.t); if (!r.pts) { P.dead = true; return; }
      if (j.b) { P.mid = r.pts; if (j.a !== from) add(j.a, {a: up(from, j.a), exit: [r.side, on(r.pts[0], r.side)], t: j.t, out: true}); if (j.b !== j.t) add(j.b, {a: up(j.t, j.b), exit: [r.end, on(r.pts[r.pts.length - 1], r.end)], t: j.t, out: false}); }
      else { (j.out ? P.out : P.into).push(r.pts); const leaf = j.out ? from : j.t; if (j.a !== leaf) add(j.a, {a: up(leaf, j.a), exit: [r.side, on(r.pts[0], r.side)], t: j.t, out: j.out}); }
    });
  }
  const all = new Map(); for (const [t, P] of parts) if (!P.dead && P.mid) all.set(t, [...P.out.reverse().flat(), ...P.mid, ...P.into.flatMap(p => [...p].reverse())]); return all;
}
/* Corners in world measure become pieces of one line on the screen, each a curve given by four points.
   The two ends meet the parts as they are drawn right now, also while a part is changing its form. */
function curves(pts, qa, qb) {
  const p = []; for (const [x, y] of pts) { const v = [sx(x), sy(y)], l = p[p.length - 1]; if (!l || Math.hypot(v[0] - l[0], v[1] - l[1]) > .05) p.push(v); }
  const snap = (e, m, q) => { if (!q || !m) return; if (Math.abs(e[1] - m[1]) < .05) { const y = clamp(e[1], q.y + .5, q.y + q.h - .5); e[0] = m[0] > q.x + q.w / 2 ? q.x + q.w : q.x; e[1] = m[1] = y; } else { const x = clamp(e[0], q.x + .5, q.x + q.w - .5); e[1] = m[1] > q.y + q.h / 2 ? q.y + q.h : q.y; e[0] = m[0] = x; } };
  snap(p[0], p[1], qa); snap(p[p.length - 1], p[p.length - 2], qb);
  const s = [], line = (x0, y0, x1, y1) => { if (Math.hypot(x1 - x0, y1 - y0) > .05) s.push([x0, y0, x0 + (x1 - x0) / 3, y0 + (y1 - y0) / 3, x1 - (x1 - x0) / 3, y1 - (y1 - y0) / 3, x1, y1]); }; let [x, y] = p[0];
  for (let i = 1; i < p.length; i++) {
    const [bx, by] = p[i]; if (i === p.length - 1) { line(x, y, bx, by); break; }
    const [nx, ny] = p[i + 1], l1 = Math.hypot(bx - x, by - y), l2 = Math.hypot(nx - bx, ny - by), r = Math.min(9, l1 / 2, l2 / 2); if (r < .5) { line(x, y, bx, by); x = bx; y = by; continue; }
    const px = bx - (bx - x) / l1 * r, py = by - (by - y) / l1 * r, qx = bx + (nx - bx) / l2 * r, qy = by + (ny - by) / l2 * r; line(x, y, px, py); s.push([px, py, px + (bx - px) * .55, py + (by - py) * .55, qx + (bx - qx) * .55, qy + (by - qy) * .55, qx, qy]); x = qx; y = qy;
  }
  if (!s.length) s.push([x, y, x, y, x + .1, y, x + .1, y]); return s;
}
const back = s => s.map(p => [6, 7, 4, 5, 2, 3, 0, 1].map(i => p[i])).reverse();
const trace = s => { g.moveTo(s[0][0], s[0][1]); for (const p of s) g.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); };
const bez = (p, t) => { const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t; return [a * p[0] + b * p[2] + c * p[4] + d * p[6], a * p[1] + b * p[3] + c * p[5] + d * p[7]]; };
/* A point some way along the whole line. */
function along(s, t) { const l = s.size ||= s.map(p => Math.hypot(p[6] - p[0], p[7] - p[1]) + 1); let left = clamp(t, 0, 1) * l.reduce((a, b) => a + b, 0), i = 0; while (i < l.length - 1 && left > l[i]) left -= l[i++]; return bez(s[i], Math.min(1, left / l[i])); }
function tip(s, r = 4) { const p = s[s.length - 1], t = Math.atan2(p[7] - p[5], p[6] - p[4]), x = p[6], y = p[7], c = Math.cos(t), q = Math.sin(t); g.beginPath(); g.moveTo(x, y); g.lineTo(x - c * r * 1.7 - q * r * .8, y - q * r * 1.7 + c * r * .8); g.lineTo(x - c * r * 1.7 + q * r * .8, y - q * r * 1.7 - c * r * .8); g.fill(); }
const arc = (ax, ay, bx, by, bend) => [(ax + bx) / 2 - (by - ay) * bend, (ay + by) / 2 + (bx - ax) * bend];

/* First everything that is open, with the thin lines between its parts; closed parts are kept for later, on top. */
/* The panel of one area on the screen. The tiles at the edges are as wide as their area, so their panel is a little wider. Elsewhere the parts leave room by themselves, and it is a little narrower, so that a wire in the gap does not run along its border. */
function zoneBox(n, z, x, y) { const u = n.w * k, out = u * (z.edge ? .007 : -.004); return {x: x - out, y, w: z.w * k + out * 2, h: z.h * k - u * .005}; }
function open(n, a, closed) {
  const x = sx(n.x), y = sy(n.y), w = n.w * k, h = n.h * k; if (x > W || y > H || x + w < 0 || y + h < 0) return;
  if (n !== root) {
    g.globalAlpha = a; g.fillStyle = P.field; g.fillRect(x, y, w, h);
    g.lineWidth = 1; g.strokeStyle = n.hub ? P.red + '88' : P.line; g.strokeRect(x, y, w, h);
    g.fillStyle = n === sel || n.hub ? tint(n) : P.line; g.fillRect(x, y - 1, w, 2); if (n === sel) corners(x, y, w, h, tint(n)); changeTag(n, {x, y, w, h}, a);
  }
  if (n.code) return closed.push([n, a, 1]);
  const o = opened(n), near = ease(.45, 1, o) * a;
  if (n !== root) closed.push([n, a, 1]);
  if (near <= 0) return;
  const fx = n === root ? 0 : n.w * .018, fw = (n.w - 2 * fx) * k, fh = (n.h - n.head - fx) * k, x0 = sx(n.x + fx), y0 = sy(n.y + n.head), dx = fw / n.cols / 2, dy = fh / n.rows / 2;
  if (dx > 22 && dy > 16 && !n.bands && !(n.inflow && isSketch(n.inflow))) { g.globalAlpha = near * .55; g.strokeStyle = P.faint; g.lineWidth = 1; g.beginPath(); for (let i = Math.max(0, Math.ceil(-x0 / dx)); i <= n.cols * 2 && x0 + i * dx < W; i++) for (let j = Math.max(0, Math.ceil(-y0 / dy)); j <= n.rows * 2 && y0 + j * dy < H; j++) { const px = Math.round(x0 + i * dx) + .5, py = Math.round(y0 + j * dy) + .5; g.moveTo(px - 2.5, py); g.lineTo(px + 2.5, py); g.moveTo(px, py - 2.5); g.lineTo(px, py + 2.5); } g.stroke(); }
  /* The areas of an open place are panels: a ground and a border in a color of their own, under the wires. An area within an area has only a line above it. Their names come after the wires, on that same ground, so that no wire runs through them.
     A drawn flow keeps a line above each of its areas, because the parts are the drawing there. */
  const names = [], ground = n === root ? P.bg : P.field, near2 = Math.max(1, k / fitAll(n).k), panels = !n.inflow; if (n.zones) for (const z of n.zones) {
    const zx = x0 + z.x * k, zy = y0 + z.y * k, zw = z.w * k, u = w / 700 / near2, px = clamp(12.5 * u, 9.5, 30), tone = z.hue ? P[z.hue] : z.minor ? P.dim : P.hue, B = panels && !z.within && zoneBox(n, z, zx, zy); if ((B ? B.x : zx) > W || zy > H || (B ? B.x + B.w : zx + zw) < 0 || zy + z.h * k < 0) continue;
    const on1 = z.within ? P.hue : tone, tint = z.hue ? .1 : .05, r = clamp(n.w * k * .006, 2, 12), pad = panels && !z.edge ? n.w * k * (z.within ? .009 : .013) : 0, from = B ? B.x + 1.5 : z.within ? zx : -1e9, to = B ? B.x + B.w - 1.5 : z.within ? zx + zw : 1e9, tx = zx + pad, tw0 = zw - pad * 2;
    if (B) { pill(B.x, B.y, B.w, B.h, r); g.fillStyle = tone; g.globalAlpha = near * tint; g.fill(); g.strokeStyle = tone; g.globalAlpha = near * (z.minor ? .5 : .6); g.lineWidth = clamp(n.w * k * .001, 1, 2); g.stroke(); }
    else { g.globalAlpha = near; g.fillStyle = P.line; g.fillRect(zx, zy + 1.5, zw, 1); g.fillStyle = tone; g.fillRect(zx, zy + 1, Math.min(zw, 26 * u), 2); }
    if (n.w * k * .034 > 11) names.push(() => {
      g.globalAlpha = near; const hy = zy + n.w * k * .019, clear = (x, w) => { const a = Math.max(x - 4, from), b = Math.min(x + w + 4, to); g.fillStyle = ground; g.fillRect(a, hy - px * .62, b - a, px * 1.24); if (panels) { g.globalAlpha = near * tint; g.fillStyle = on1; g.fillRect(a, hy - px * .62, b - a, px * 1.24); g.globalAlpha = near; } };   /* the border of the panel stays whole */
      const f = clamp(tw0 * .76 / textW(z.name, BOLD), px * .62, px), wide1 = Math.min(textW(z.name, BOLD) * f, tw0 * .8), many = String(z.count), end = tx + tw0, free = tw0 - wide1 - px * 5; clear(tx, wide1 + px * .6 + textW(many, CODE) * px * .9);
      g.fillStyle = panels ? P.ink : P.soft; const l = put(z.name, tx, hy, f, BOLD, tw0 * .8); g.fillStyle = B ? P.soft : P.dim; put(many, tx + l + px * .6, hy, px * .9, CODE);
      const aside = s => { const tw = textW(s, CODE) * px * .8; clear(end - tw, tw); g.fillStyle = P.dim; right(s, end, hy, px * .8, CODE); };
      if (z.plain && zw > 260 * u && textW(z.plain + ' →', CODE) * px * .8 < free) aside(z.plain + ' →');
      if (z.note && zw > 260 * u) { const ways = resting(n), some = ways.few && z === n.zones.find(z => z.note) ? ways.filter(r => r.pts).length + ' of ' + (n.pairs.length + n.wired.length) + ' links, ' : '', long = some + z.note + ' →'; aside(textW(long, CODE) * px * .8 < free ? long : z.note + ' →'); }
    });
  }
  const dim = act && !hot ? .4 : routeWay() && !hot ? .2 : lit() && !inside(n, lit()) ? .5 : 1; g.strokeStyle = P.soft; g.lineWidth = 1;
  /* At rest only the main links are bright; pointing at a part brings up all of its own. Wires that share a way are drawn as one. */
  const groups = new Map(), busy = (lit() && lit().parent === n ? .55 : 1) * (asideIn === n ? clamp(1 - shove / 16, 0, 1) : 1);
  if (n.inflow && onMask()) drawFlow(n, near); else if (n.bands) bandArrows(n, near); else if (n.chart) drawChart(n, near * dim * busy, ground); else for (const r of resting(n)) { if (!r.pts) continue; const p = r.link.p, key = r.link.net + (p.main ? 'm' : 'f') + (p.back ? 'b' : '') + (p.gone ? 'g' : p.isNew ? 'n' : '') + (p.unsure ? 'u' : '') + (p.over || ''); let q = groups.get(key); if (!q) groups.set(key, q = {list: [], p, count: 0}); q.count = Math.max(q.count, p.count); const way = curves(r.pts, formNow(r.link.a), formNow(r.link.b)); restSeen(n, r.link, way); if (p.feet) { way.feet = [p.feet[r.link.a.seq], p.feet[r.link.b.seq]]; way.wide = Math.min(r.link.a.w, r.link.b.w) * k; } q.list.push(way); if (r.link.flip) q.flip = true; }
  for (const main of [false, true]) for (const q of groups.values()) {
    const T = q.p.type, pick = only && T === only, ch = !T && pairHue(q.p); if (!(q.p.main || ch) !== !main) continue; g.strokeStyle = g.fillStyle = T ? hueOf(T) : ch || (q.p.back ? P.turn : P.soft); g.setLineDash(q.p.gone ? [2, 4] : q.p.unsure ? [4, 5] : []); g.globalAlpha = near * dim * busy * (pick ? 1 : only ? .3 : 1) * (T ? pick ? .9 : main ? q.p.via ? .5 : .8 : .3 : main ? clamp(.42 + Math.log2(q.count) * .06, .42, .75) : q.p.flow ? .15 : .22); g.lineWidth = main ? clamp(.9 + Math.log2(q.count) * .16, .9, 1.9) : 1; if (ch) { g.globalAlpha = near * (routeWay() && !hot ? .25 : 1) * (lit() && lit().parent === n ? .6 : .95); g.lineWidth = 1.5; } g.beginPath(); q.list.forEach(trace); g.stroke(); g.setLineDash([]);
    if (main || pick) for (const c of q.list) if (c.feet) feet(c, ground); else tip(q.flip ? back(c) : c);
  }
  names.forEach(f => f());
  for (const c of n.kids) { const p = opened(c); if (p > .5) open(c, near, closed); else closed.push([c, near, 0]); }
  const door = within1(n); if (door) open(door, near, closed); else for (const t of n.sys) closed.push([t, near, 0]);
}
const lit = () => hot && !hot.link ? hot : sel;

function render() {
  const d = cv.width / W; g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; g.fillStyle = P.bg; g.fillRect(0, 0, W, H); drawn = 0; spots = []; resters = []; laid = []; now = performance.now(); stepAside(); sketchGround(); drawVeil();
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.textRendering = 'optimizeSpeed'; g.fontVariantLigatures = 'none';
  const closed = []; open(root, 1, closed);
  const steps = act && !hot && !dives.length, joined = steps ? drawSteps() : drawLinks(closed); if (act && route) routeOff(); if (routeLit()) drawRoute();
  cableGlow(); paint(closed, joined); if (!steps) drawRiders(closed); if (routeLit()) drawRouteTop(); if (mask) drawFlowTop(); handTop(); dives.forEach(drawDive); if (onSketch()) stillTop(); drawAhead(); drawCable(); if (steps) drawRider(); else if (!grown) drawKey(); sketchMark();
  g.globalAlpha = 1; chrome(); runFrame();
}

function paint(closed, joined) {
  let top = null;
  for (const [n, a, isOpen] of closed) {
    if (isOpen) { opened(n) < 1 && (isSys(n) ? sysOpen : card)(n, a, {x: sx(n.x), y: sy(n.y), w: n.w * k, h: n.h * k}, 1 - ease(.5, .8, opened(n))); inner(n, a); }
    else if (n.grow > 0) top = [n, a]; else shut(n, a, joined);
  }
  if (top) shut(...top, joined);
}
function shut(n, a, joined) {
  if (dives.length && dives.some(e => e.n === n && !e.done)) return;      /* it has left its place and is growing above */
  if (n.card) return layerCard(n, spot(n), a); if (n.kind === 'system') return shutSys(n, a, joined); if (seqBare(n)) return; const whole = a;
  const q = spot(n); if (q.x > W || q.y > H || q.x + q.w < 0 || q.y + q.h < 0) return; drawn++; if (act) laid.push(q);
  /* The filter dims what is on a tile, never its ground, and a card that is open not at all. */
  if (!shows(n)) a *= lerp(.3, 1, q.lens || 0); if (offRoute(n)) a *= lerp(.34, 1, q.lens || 0); if (act && act.real && !act.real.touched.has(n)) a *= lerp(.42, 1, q.lens || 0);   /* it did not run */
  const on = n === sel || n === hot || overRow === n, tied = joined && joined.has(n), quiet = joined && !tied && !on && !q.lens && !inside(n, lit());
  g.globalAlpha = a; if (q.w < 14) { g.fillStyle = n.delta && n.delta.n ? changeHue(n) : n.hub ? P.red : P.soft; g.globalAlpha = a * .7; g.fillRect(q.x, q.y, Math.max(1.5, q.w), Math.max(1.5, q.h)); return; }
  if (q.lens) { g.shadowColor = P.shade; g.shadowBlur = 30 * q.lens; }
  const own = !!n.part && ownShape(n.part) && Math.max(q.lens || 0, q.t) < .5; g.globalAlpha = whole; g.fillStyle = q.t > .5 ? P.card : P.tile; if (own) partGround(n, q, on || tied); else g.fillRect(q.x, q.y, q.w, q.h); g.shadowBlur = 0; if (!own) {
  g.globalAlpha = a * (quiet ? .6 : 1); g.lineWidth = 1; g.strokeStyle = on || tied ? tint(n) : n.hub ? P.red + '99' : P.line; if (isGone(n)) { g.setLineDash([5, 4]); if (!on && !tied) g.strokeStyle = CHANGE.removed + 'aa'; } g.strokeRect(q.x, q.y, q.w, q.h); g.setLineDash([]);
  if (n.hub || on || q.t > .5) { g.fillStyle = tint(n); g.fillRect(q.x - .5, q.y - 1, q.w + 1, q.t > .5 || on ? 2 : 1.5); }
  if (tied) { g.fillStyle = tint(n); g.fillRect(q.x - 1, q.y, 2.5, q.h); } }
  if (on && q.t > .5) corners(q.x, q.y, q.w, q.h, tint(n)); if (act && act.real && act.real.pair) pairTag(n, q); if (act && act.real) ownTag(n, q); if (picking) pickTag(n, q); if (routeLit()) routeTag(n, q); if (mask) maskTag(n, q);
  g.globalAlpha = a * (quiet ? .72 : 1);
  const c = settle(n, 'full', q.t > .62 ? 1 : 0, 260);
  if (c < .5) tile(n, q, a * (quiet ? .72 : 1) * (1 - c * 2));
  if (c > .2) card(n, a, q, ease(.2, 1, c) * (1 - ease(0, .5, opened(n))));
  changeTag(n, q, whole);
}
/* A function's inputs, by name only. */
function inputs(n) {
  if (n.short !== undefined) return n.short; const s = takes(n); let depth = 0, part = ''; const out = [];
  for (const c of s.slice(1)) { if (/[([{<]/.test(c)) depth++; else if (/[)\]}>]/.test(c)) { if (!depth) break; depth--; } if (c === ',' && !depth) { out.push(part); part = ''; } else part += c; } if (part.trim()) out.push(part);
  const names = out.filter(x => !/^\s*this\s+\w/.test(x)).map(x => { x = x.replace(/@\w+(\([^()]*\))?\s*/g, '').replace(/=[^]*/, '').trim(); const i = x.search(/\??:/); if (i > 0) x = x.slice(0, i); const w = x.replace(/<[^>]*>/g, '').split(/\s+/).filter(Boolean); return /^(go|ruby|python|rust|swift|kotlin|javascript|typescript|tsx)$/.test(n.language) ? w[0] : w[w.length - 1]; }).filter(Boolean);
  return n.short = names.length ? '(' + names.join(', ') + ')' : words(n.loc, 'line');
}
/* In a crowded place a tile has room for one thing, and that is its name. A folder ends in a slash, as in a path. */
function nameOnly(n, q) {
  const px = clamp(q.h * .52, 7.5, 9.5), room = q.w - 7, name = n.kind === 'docs' && n.about ? n.about.slice(0, 40) : n.kind === 'file' ? n.name.replace(/(.)\.\w+$/, '$1') : n.kind === 'folder' && !n.store && !n.svc ? n.name + '/' : n.name;
  const s = clipMid(name, BOLD, px, room); g.fillStyle = /block|docs/.test(n.kind) ? P.soft : P.ink; put(s, q.x + (q.w - textW(s, BOLD) * px) / 2, q.y + q.h / 2 + .5, px, BOLD);
}
function tile(n, q, a) {
  if (n.part) return partTile(n, q, a);
  if (n.deed) return deedTile(n, q, a); if (n.ent || shelf(n)) return entTile(n, q, a); if (n.fld || n.def) return fldTile(n, q, a);
  const s = q.s, y = q.y + 18 * s, px = 13.5 * s; g.globalAlpha = a;
  if (px < 7.4 && q.w > 34 && q.h > 9) return nameOnly(n, q);
  if (px < 6.2) { if (q.w > 16) icon(n, q.x + q.w / 2, q.y + q.h / 2, Math.min(4.5, q.h * .24), n.hub ? P.red : P.soft); return; }
  icon(n, q.x + 15 * s, y, 5.2 * s, n.hub ? P.red : n.kind === 'block' ? P.dim : P.soft);
  const flat = hasLine(n) && q.h <= 50 * s, held = n.access && NARROW[n.access.to] ? 14 * s : 0, bars = !flat && CHIP > 130 && !/variable|docs|block|function|method/.test(n.kind), opens = group(n) === 'function', icons = flat ? marksInline(n, q, y, s, !opens) : 0; g.fillStyle = /block|docs/.test(n.kind) ? P.soft : P.ink; { const room = q.w - (bars ? 62 : opens ? 48 : 34) * s - (opens ? 0 : icons) - held; if (n.kind === 'docs') put(n.about && n.name !== 'License' ? n.about.slice(0, 60).replace(/\s+/g, ' ') : n.name, q.x + 28 * s, y + .5, px, TEXT, room); else put(clipMid(n.kind === 'file' && textW(n.name, BOLD) * px > room ? n.name.replace(/(.)\.\w+$/, '$1') : withTakes(n), BOLD, px, room), q.x + 28 * s, y + .5, px, BOLD); }
  if (held) lockMark(n, q.x + q.w - (bars ? 41 : opens ? 27 : 13) * s - (opens ? 0 : icons), y, 4.3 * s, P.soft);
  if (opens) { expand(q.x + q.w - 13 * s, y, 4 * s, n === hot ? tint(n) : P.dim); if (hasLine(n) && q.h > 50 * s) badges(n, q, y + 23 * s, s); else if (q.h > 50 * s) { g.fillStyle = P.dim; put(inputs(n), q.x + 28 * s, y + 18.5 * s, 10.5 * s, CODE, q.w - 38 * s); } }
  /* With more room, a folder, file or type says a little more even before it is a card. */
  const line = !opens && hasLine(n) && q.h > 50 * s; if (line) badges(n, q, y + 23 * s, s);
  if (!opens && !line && !/variable|docs/.test(n.kind) && q.h > 50 * s) { g.fillStyle = P.dim; const b = typeBadge(n, q.x + 10 * s, y + 21 * s, 16 * s), x = b ? 10 * s + b : 28 * s; g.fillStyle = P.dim; put(sizeOf(n) + (n.kids.length && !n.store ? ', ' + words(n.kids.length, 'part') : ''), q.x + x, y + (b ? 21.5 : 18.5) * s, 10.5 * s, CODE, q.w - x - 10 * s); if (q.h > 70 * s && n.kids.length) { g.fillStyle = P.soft; const all = insides(n), m = Math.min(all.length, Math.floor((q.h / s - 44) / 16)); for (let i = 0; i < m; i++) put(i === m - 1 && all.length > m ? 'and ' + (all.length - m + 1) + ' more' : all[i].name, q.x + 28 * s, y + (36 + i * 16) * s, 11.5 * s, TEXT, q.w - 38 * s); } }
  if (bars) for (let i = 0; i < 4; i++) { const h = Math.max(1, n.level[i] * 13) * s; g.fillStyle = i === n.peak ? tint(n) : P.faint; g.fillRect(q.x + q.w - (27 - i * 5) * s, y + 7 * s - h, 2.6 * s, h); }
}

/* The mark on everything that opens when you zoom into it. */
function expand(x, y, r, colour) { g.strokeStyle = colour; g.lineWidth = Math.max(1, r * .3); g.beginPath(); g.moveTo(x + r * .1, y - r); g.lineTo(x + r, y - r); g.lineTo(x + r, y - r * .1); g.moveTo(x + r, y - r); g.lineTo(x + r * .15, y - r * .15); g.moveTo(x - r * .1, y + r); g.lineTo(x - r, y + r); g.lineTo(x - r, y + r * .1); g.moveTo(x - r, y + r); g.lineTo(x - r * .15, y + r * .15); g.stroke(); }
/* Functions first inside a type, then types and variables; overloads are listed once. */
function insides(n) {
  if (n.inner) return n.inner; const seen = new Set(), t = group(n) === 'type', rank = c => group(c) === 'function' ? (t ? 0 : 1) : group(c) === 'type' ? (t ? 1 : 0) : c.kind === 'variable' ? 2 : 0;
  if (n.inflow) return n.inner = n.kids; if (n.chart) { const C = n.chart; return n.inner = [...C.line, ...C.lost, ...n.kids.filter(c => !c.step)]; }
  return n.inner = biggest(n).sort((a, b) => touched(b) - touched(a) || rank(a) - rank(b) || b.loc - a.loc).filter(c => { const s = group(c) + c.name; return !seen.has(s) && seen.add(s); });
}

/* The card. Text keeps its size, so a bigger card says more: a glance first, then what is inside,
   how it compares, what it is linked to, and for a function its first lines. */
const MINI = 272, FULL = 372, WRAPS = [18, 21, 24, 28, 33, 39, 46, 54];
const cardUnit = w => w < MINI ? w / MINI : lerp(1, 1.14, ease(520, 900, w));
/* What the card can say, most useful first. Each step takes some height; "glance" steps make up the smallest card. */
function steps(n, w) {
  if (n.ent) return entSteps(n, w);
  const out = [], fn = group(n) === 'function', small = n.kind === 'variable', docs = n.kind === 'docs', fit = WRAPS.findLast(c => c <= (w - 32) / 12.5) || WRAPS[0];
  const text = wrapped(n, fit), says = docs ? 24 : n.kids.length && !n.summary ? 0 : 4, lines = n.about ? Math.min(says, text.length) : 0, seen = !small && !docs && !isXml(n) && !n.store, told = n.says ? sayRows(n, WRAPS.findLast(c => c <= (w - 32 - 96) / 12) || 12) : [];
  const add = (part, i, h, glance) => out.push({part, i, h, glance});
  const sig = small ? (n.signature !== n.name ? n.signature : '') : fn ? takes(n) : ''; if (sig) add('sig', 0, 18, true); accessSteps(n, add); if (fn && !n.twin && usedBy(n).kind) add('used', 0, 17.5, true); if (n.delta && n.delta.n) add('change', 0, 19, true);
  const types = sysLines(n); types.forEach((t, i) => add('type', i, 23, i < 3));
  for (let i = 0; i < Math.min(lines, docs ? 3 : 1); i++) add('about', i, 16.5, true);
  for (let i = 0; i < Math.min(12, told.length); i++) add('say', i, 17, i < (small ? 3 : 5));
  const ai = aiLines(n, fit * 12.5 / 11.5 - 2); for (let i = 0; i < Math.min(ai.length, 3); i++) add('ai', i, 15, i < 2);
  if (seen && !madeUp(n)) add('bars', 0, 49, true);
  const all = n.kids.length && !n.deed ? insides(n) : [], rows = Math.ceil(all.length / 2), links = docs || n.inflow ? [] : strongest(n), from = n.deed && codeOfDeed(n.deed), code = from ? from.count : n.code && !docs && !small && !isXml(n) ? n.range.endLine - n.range.startLine + 1 : 0;
  let r = 0, l = 0, c = 0; const inside = to => { if (!r && rows && to) add('insidehead', 0, 24, true); for (; r < Math.min(to, rows); r++) add('inside', r, 28, !r); }, link = to => { if (!l && links.length && to) add('linkhead', 0, 24, small); for (; l < Math.min(to, links.length); l++) add('link', l, 17.5, small && l < 2); }, body = to => { if (!c && code && to) add('codehead', 0, 26); for (; c < Math.min(to, code); c++) add('code', c, 15); };
  inside(3); for (let i = docs ? 3 : 1; i < lines; i++) add('about', i, 16.5);
  for (let i = 12; i < told.length; i++) add('say', i, 17);
  link(3); body(5); if (seen && !code) add('radar', 0, 88); inside(6); link(6); body(16); inside(10); link(10); inside(99); body(60); link(24);
  return {out, text, ai, lines, sig, all, links, fit, types, told, from};
}
const CAP = 62, FOOT = 10;
/* How high a card wants to be: the glance, or as much as fits in a comfortable size. */
function wants(n, w, most) { if (n.kind === 'system') return sysWants(n, most); const key = 'want' + most; if (n[key]) return n[key]; let h = CAP + FOOT; for (const s of steps(n, w).out) { if (most ? h + s.h > most : !s.glance) { if (most) break; continue; } h += s.h; } return n[key] = h; }
function card(n, a, q, p) {
  if (p <= .01) return; const u = cardUnit(q.w), W0 = q.w / u, pad = 16 * u, x = q.x + pad, w = q.w - 2 * pad, r = x + w, plan = steps(n, W0), own = dives.find(e => e.n === n && !e.done);
  let left = q.h / u - CAP - FOOT + .5, y = q.y + 20 * u; const A = a * Math.min(1, p * 1.6);
  /* Height is handed out in order. A row that fits makes room for itself and writes itself in; the first that does not fit ends the card. */
  const has = {}, end = q.y + q.h - 5 * u; let full = false, chart = 88;            /* the chart starts small and grows with the card */
  for (const s of plan.out) { const narrow = s.part === 'radar' && W0 < 420, need = s.part === 'radar' ? 46 : s.h, fits = !full && !narrow && left >= need, v = settle(n, 'c' + s.part + s.i, fits ? 1 : 0, 190); if (fits) { const h = s.part === 'radar' ? chart = Math.min(88, left) : s.h; left -= h; } else if (!narrow) full = true; if (v > 0) (has[s.part] ||= [])[s.i] = v; }
  const row = (part, h, draw) => { (has[part] || []).forEach((v, i) => { if (y < end) { g.globalAlpha = A * Math.min(1, v * 1.5); draw(i, y, Math.min(p, v)); } y += h * u * v; }); };
  g.globalAlpha = A; icon(n, x + 5 * u, y, 5 * u, tint(n)); g.fillStyle = tint(n); put(kindOf(n).toUpperCase(), x + 18 * u, y + .5, 10 * u, CODEB, w * (n.ent ? .36 : .5), p);
  g.fillStyle = P.soft; const badge = n.size !== undefined ? n.size : n.kind === 'variable' ? 'used by ' + n.raw[3] : words(n.loc, 'line'), bw = !badge ? -12 * u : right(badge, r - 6 * u, y + .5, 10 * u, CODE, undefined, p); g.strokeStyle = P.line; g.lineWidth = 1; if (badge) g.strokeRect(r - bw - 12 * u, y - 9 * u, bw + 12 * u, 18 * u); if (p > .6) sideKey(n, r - bw - 18 * u, y, u, own);
  y += 25 * u; g.fillStyle = P.ink; put(n.kind === 'docs' ? 'Documentation' : n.fld ? n.name : title(n), x, y, 17 * u, BOLD, w, Math.max(p, .75)); y += 21 * u;
  row('sig', 18, (i, y, p) => { g.fillStyle = n.kind === 'variable' ? P.p : P.l; put(plan.sig, x, y, 11 * u, CODE, w, p); });
  row('access', 18, (i, y, p) => accessRow(n, x, y, w, u, p)); row('share', 18, (i, y, p) => shareRow(n, x, y, w, u, p)); row('used', 17.5, (i, y, p) => usedRow(n, x, y, w, u, p)); row('pact', 17.5, (i, y, p) => pactRow(n, i, x, y, w, u, p, own));
  row('change', 19, (i, y, p) => changeNote(n, x, y + u, 11 * u, p, w));
  row('type', 23, (i, y) => sysRow(plan.types[i], n, x, y + 3 * u, w, u));
  row('about', 16.5, (i, y, p) => { g.fillStyle = P.soft; const more = !(has.about[i + 1] > 0) && plan.text.length > i + 1; put(plan.text[i] + (more ? '…' : ''), x, y, 12.5 * u, TEXT, w, p); });
  row('say', 17, (i, y, p) => { const [name, text] = plan.told[i]; if (name) { g.fillStyle = tint(n); put(name, x, y + 2 * u, 10.5 * u, CODE, 88 * u, p); } g.fillStyle = P.ink; put(text + (!(has.say[i + 1] > 0) && plan.told[i + 1] && !plan.told[i + 1][0] ? '…' : ''), x + 96 * u, y + 2 * u, 12 * u, TEXT, w - 96 * u, p); });
  row('ai', 15, (i, y, p) => { const m = aiMark.width * u; if (!i) aiMark(x, y, u); g.fillStyle = P.soft; put(plan.ai[i] + (i === 2 && plan.ai.length > 3 || !(has.ai[i + 1] > 0) && plan.ai.length > i + 1 ? '…' : ''), x + m, y, 11.5 * u, TEXT, w - m, p); });
  if (has.bars) {
    const v = has.bars[0], rv = has.radar ? has.radar[0] : 0, y0 = y + 3 * u, seg = w / 5; g.globalAlpha = A * v; g.fillStyle = P.line; if (v > 0) g.fillRect(x, y0 - 5 * u, w, 1);
    if (v > 0 && rv < .5) { g.globalAlpha = A * v * (1 - rv * 2); for (let i = 0; i < 5; i++) { const X = x + i * seg; g.fillStyle = P.line; g.fillRect(X, y0 + 4 * u, seg - 8 * u, 2 * u); g.fillStyle = i === n.peak ? tint(n) : P.dim; g.fillRect(X, y0 + 4 * u, (seg - 8 * u) * n.level[i] * p, 2 * u); g.fillStyle = P.dim; put(['size', 'parts', 'uses', 'used by', 'folders'][i], X, y0 + 14 * u, 9.5 * u, CODE, seg - 6 * u, p); g.fillStyle = i === n.peak ? P.ink : P.soft; put(short(n.raw[i]), X, y0 + 27 * u, 10.5 * u, CODE, seg - 8 * u, p); } }
    if (rv > .5) {
      const s = rv * 2 - 1, z = (49 + chart) / 137, R = 46 * u * z, ox = x + R + 6 * u, oy = y0 + 64 * u * z, at = (i, l) => { const t = -Math.PI / 2 + i * Math.PI * .4; return [ox + R * l * Math.cos(t), oy + R * l * Math.sin(t)]; }, ring = f => { g.beginPath(); for (let i = 0; i < 5; i++) g[i ? 'lineTo' : 'moveTo'](...at(i, f(i))); g.closePath(); };
      g.globalAlpha = A * s; g.lineWidth = 1; g.strokeStyle = P.line; ring(() => 1); g.stroke(); ring(() => .5); g.stroke(); g.fillStyle = g.strokeStyle = tint(n); ring(i => Math.max(.04, n.level[i]) * s); g.globalAlpha = A * s * .25; g.fill(); g.globalAlpha = A * s; g.stroke();
      const mx = x + 126 * u, vw = 42 * u, bx = Math.max(mx + 106 * u, r - vw - 190 * u), bw = r - vw - bx;
      for (let i = 0; i < 5; i++) { const Y = y0 + (24 + i * 20) * u * z, top = i === n.peak; g.fillStyle = top ? P.ink : P.soft; put(AXES[i], mx, Y, 12 * u, TEXT, bx - mx - 8 * u, s); g.fillStyle = P.line; g.fillRect(bx, Y - 1, bw, 2.5 * u); g.fillStyle = top ? tint(n) : P.dim; g.fillRect(bx, Y - 1, bw * n.level[i] * s, 2.5 * u); g.fillStyle = top ? P.ink : P.soft; right(short(n.raw[i]), r, Y, 11 * u, CODE, undefined, s); }
    }
    y += (49 * v + chart * rv) * u;
  }
  /* Whether the tiles below are all there is, so that nobody takes a part of the list for the whole. */
  row('insidehead', 24, (i, y, p) => { const all = plan.all, whole = (has.inside || []).filter(v => v > 0).length * 2, seen = all.length > whole ? Math.max(0, whole - 1) : all.length, one = all.every(c => c.kind === 'file') ? 'file' : all.every(c => group(c) === 'function') ? 'function' : all.every(c => c.ent) ? unitOf(n) : 'part'; g.fillStyle = P.line; g.fillRect(x, y - 6 * u, w, 1); g.fillStyle = P.dim; put('inside', x, y + 6 * u, 10.5 * u, CODE, w * .3, p); g.fillStyle = seen < all.length ? P.soft : P.dim; right(!seen ? words(all.length, one) + ', zoom in to see ' + (all.length === 1 ? 'it' : 'them') : seen < all.length ? seen + ' of ' + words(all.length, one) + ', zoom in to see all' : all.length === 1 ? 'the only ' + one : 'all ' + words(all.length, one), r, y + 6 * u, 10.5 * u, CODE, w * .8, p); });
  if (has.inside) {                              /* what is inside, as small tiles you can go into */
    const gap = 7 * u, th = 22 * u, tw = (w - gap) / 2, whole = has.inside.length * 2, all = plan.all;
    row('inside', 28, (j, y, p) => { for (const i of [j * 2, j * 2 + 1]) {
      const c = all[i], tx = x + (i % 2) * (tw + gap), ty = y - 8 * u; if (!c) continue;
      if (i === whole - 1 && all.length > whole) { g.fillStyle = P.dim; put('and ' + (all.length - whole + 1) + ' more', tx + 8 * u, ty + th / 2, 11.5 * u, TEXT, tw, p); continue; }
      const on = overRow === c; g.fillStyle = on ? P.line : P.tile; g.fillRect(tx, ty, tw, th); const pk = picking && picking.near.has(c); g.strokeStyle = on ? tint(c) : pk ? P.hue : P.faint; g.lineWidth = pk ? 1.6 : 1; g.strokeRect(tx, ty, tw, th); g.lineWidth = 1;
      icon(c, tx + 12 * u, ty + th / 2, 4 * u, on || c.hub ? tint(c) : P.soft); g.fillStyle = P.ink; const nw = put(c.part ? c.part.name : c.name, tx + 22 * u, ty + th / 2 + .5, 11.5 * u, BOLD, tw - ((touched(c) ? 64 : 42) + (c.access && NARROW[c.access.to] ? 13 : 0)) * u, p), rest = tw - nw - 58 * u; expand(tx + tw - 11 * u, ty + th / 2, 3.6 * u, on ? tint(c) : P.dim);
      const lock = lockMark(c, tx + tw - 25 * u, ty + th / 2, 3.7 * u, P.soft) ? 13 * u : 0, chip = lock + (touched(c) ? changeChip(c, tx + tw - 22 * u - lock, ty + th / 2, u) : 0), note = group(c) === 'function' ? inputs(c) : c.kind === 'variable' ? (c.raw[3] ? 'used by ' + c.raw[3] : '') : sizeOf(c), k0 = ease(190, 230, tw / u); if (k0 > 0 && rest - chip > 40 * u && note) { const o = g.globalAlpha; g.globalAlpha = o * k0; g.fillStyle = P.dim; right(note, tx + tw - 22 * u - chip, ty + th / 2 + .5, 10 * u, CODE, rest - chip, p); g.globalAlpha = o; }
      if (p > .8) spots.push({x: tx, y: ty, w: tw, h: th, n: c, of: n, dive: own});
    } });
  }
  const caption = (name, note) => (i, y, p) => { g.fillStyle = P.line; g.fillRect(x, y - 6 * u, w, 1); g.fillStyle = P.dim; put(name, x, y + 6 * u, 10.5 * u, CODE, w * .7, p); right(note, r, y + 6 * u, 10.5 * u, CODE, undefined, p); };
  if (n.ent) { row('fieldhead', 24, caption('fields', plan.fields.length > (has.field || []).length ? (has.field || []).length + ' of ' + plan.fields.length + ', zoom in to see all' : 'all ' + plan.fields.length)); row('field', 18, (i, y, p) => fieldRow(plan.fields[i], n, x, y, w, u, p, own)); }
  if (n.ent) { row('usehead', 24, caption('used by', usedSay(n.ent))); row('use', 17.5, (i, y, p) => { const v = plan.use[i], hit = overRow === v.n, writes = v.side === 'w'; g.fillStyle = writes ? P.sKeep : v.side === 'r' ? P.back : P.dim; const vw = put(v.op || 'uses', x, y, 10.5 * u, CODE, w * .44, p); g.fillStyle = hit ? tint(n) : P.ink; const nw = put(exactName(v.n), x + vw + 8 * u, y, 12 * u, TEXT, w - vw - 8 * u, p), rest = w - vw - nw - 28 * u; if (rest > 60 * u && W0 > 420) { g.fillStyle = P.dim; right(where(v.n), r, y, 10 * u, CODE, rest, p); } if (p > .8) spots.push({x, y: y - 8 * u, w, h: 16 * u, n: v.n, of: n, link: true, dive: own}); }); }
  row('linkhead', 24, caption(n.ent ? 'what points to it' : 'linked to', String(plan.links.length)));
  row('link', 17.5, (i, y, p) => {
    const v = plan.links[i], hit = overRow === v.n; g.fillStyle = tint(n); const vw = put((v.dir ? '← ' : '→ ') + v.verb, x, y, 10.5 * u, CODE, w * .4, p); g.fillStyle = hit ? tint(n) : P.ink; const nw = put(exactName(v.n), x + vw + 8 * u, y, 12 * u, TEXT, w - vw - 8 * u, p), rest = w - vw - nw - 28 * u, k0 = ease(420, 470, W0);
    if (k0 > 0 && rest > 60 * u) { const o = g.globalAlpha; g.globalAlpha = o * k0; g.fillStyle = P.dim; right(where(v.n), r, y, 10 * u, CODE, rest, p); g.globalAlpha = o; }
    if (p > .8) spots.push({x, y: y - 8 * u, w, h: 16 * u, n: v.n, of: n, link: true, dive: own});
  });
  row('codehead', 26, caption('code', plan.from ? plan.from.n.path.split('/').pop() + ', line ' + plan.from.line : 'line ' + (n.range ? n.range.startLine : '')));
  if (has.code) { const e = 11 * u, cw = textW('0', CODE) * e; g.save(); g.beginPath(); g.rect(x, q.y, w, q.h); g.clip(); row('code', 15, (i, y, p) => { for (const [col, s, colour] of plan.from ? lineRuns(plan.from.n, plan.from.line + i) : lineRuns(n, n.range.startLine + i)) { if (col * cw > w) break; g.fillStyle = P[colour]; put(s, x + (col - (plan.from ? plan.from.ind : 0)) * cw, y + 2 * u, e, CODE, undefined, p); } }); g.restore(); }
}
/* The open form: a heading across the top, then the parts or the code. */
function inner(n, a) {
  const o = ease(.55, 1, opened(n)), x = sx(n.x), y = sy(n.y), w = n.w * k, hh = n.head * k; if (o <= 0) return;
  if (y + hh > 0 && y < H) {
    const u = hh / 126 / (n.kids.length ? Math.max(1, k / fitAll(n).k) : 1), pad = 20 * u, m = room(), r = Math.max(x + Math.min(w, 700 * u), Math.min(x + w, W - m.r + 14)) - pad; g.globalAlpha = a * Math.min(1, o * 1.5);
    const wideHead = w / u > 760 && !madeUp(n) && !isSys(n) && !stored(n) && !/variable|docs/.test(n.kind) && !isXml(n), width = r - x - pad, facts = n.deed && w / u > 640 ? Math.min(560 * u, width * .5) : 0, space = width - (wideHead ? 330 * u : facts ? facts + 20 * u : 0); let ty = y + 23 * u; const s = Math.max(u, .72);
    icon(n, x + pad + 5 * s, ty, 5 * s, tint(n)); g.fillStyle = tint(n); const kw = put(kindOf(n).toUpperCase(), x + pad + 19 * s, ty, 11 * s, CODEB, space, o); g.fillStyle = P.dim; /* The buttons behind a long path keep their room: the path is cut in its middle, so the file and the line stay. */ const keys = (canEdit(n) ? textW('Edit', CODE) * 10 + 42 : 0) + (canExplain(n) && !act ? textW('Explaining…', CODE) * 10 + 28 : 0), pw = put(clipMid(plainPath(n.path) + (n.code ? ' : ' + n.range.startLine : ''), CODE, 11 * s, space - kw - (34 + keys) * s), x + pad + 19 * s + kw + 10 * s, ty, 11 * s, CODE, space - kw - 30 * s, o); const ew = canEdit(n) && o > .5 ? editKey(n, x + pad + 19 * s + kw + pw + 24 * s, ty, s) : 0, xw = canExplain(n) && !act && o > .5 ? explainKey(n, x + pad + 19 * s + kw + pw + ew + 24 * s, ty, s) : 0; if (space - kw - pw - ew - xw - 60 * s > 150 * s) changeNote(n, x + pad + 19 * s + kw + pw + ew + xw + 28 * s, ty, 11 * s, o, space - kw - pw - ew - xw - 60 * s);
    ty += 28 * u; g.fillStyle = P.ink; const tw = put(n.fld ? n.name : title(n), x + pad, ty, 24 * u, BOLD, space, Math.max(o, .7)); if (sysLines(n).length && space - tw > 150 * u && 11 * u > 6) { const t = group(n) === 'function' ? sysLines(n)[0] : null; sysRow(t, n, x + pad + tw + 16 * u, ty, space - tw - 16 * u, Math.max(u, .8)); } ty += 26 * u; g.fillStyle = P.soft;
    const byAi = !n.summary && aiOf(n), lines = byAi ? aiLines(n, 41) : wrapped(n, 44), rows = 14 * u > 9 ? 2 : 0; for (let i = 0; i < Math.min(rows, lines.length); i++) { put(i === 1 && lines.length > 2 ? lines[i] + '…' : lines[i], x + pad + (byAi ? aiMark.width * u : 0), ty, (byAi ? 13 : 14) * u, TEXT, space, o); if (byAi && !i) { aiMark(x + pad, ty, u); g.fillStyle = P.soft; } ty += 19 * u; }
    if (facts) deedFacts(n, r - facts, y + 23 * u, facts, u, o);
    if (wideHead) for (let i = 0; i < 5; i++) { const ly = y + (22 + i * 20) * u, bx = r - 130 * u; g.fillStyle = i === n.peak ? P.ink : P.soft; put(AXES[i], r - 280 * u, ly, 12.5 * u, TEXT, 140 * u, o); g.fillStyle = P.line; g.fillRect(bx, ly - 1, 80 * u, Math.max(1, 2.5 * u)); g.fillStyle = i === n.peak ? tint(n) : P.dim; g.fillRect(bx, ly - 1, 80 * u * n.level[i] * o, Math.max(1, 2.5 * u)); g.fillStyle = P.soft; right(short(n.raw[i]), r, ly, 11.5 * u, CODE, undefined, o); }
    g.globalAlpha = a * o; g.fillStyle = P.line; g.fillRect(x + pad, y + hh - 3 * u, w - 2 * pad, 1);
  }
  if (n.code) code(n, a * o); if (n.code && n.sayw) drawSays(n, a * o);
}
function code(n, a) {
  const e = n.em * k, x0 = sx(n.x + n.fx) + GUT * e, y0 = sy(n.y + n.head) + e, lh = LH * e, cw = CW * e, near = ease(4.4, 6.2, e), step = n.colw * e;
  if (marked && marked.n === n) { const i = rowOf(n, marked.line); g.globalAlpha = a * .2; g.fillStyle = P.hue; g.fillRect(x0 + Math.floor(i / n.per) * step - GUT * e * .9, y0 + (i % n.per) * lh, step - e, lh); }
  /* Shown inside an element of the outside: the very lines that use it. */
  if (n.uses1) for (const line of n.uses1) { const i = rowOf(n, line); if (i < 0) continue; g.globalAlpha = a * .16; g.fillStyle = hueOf(n.store.type); g.fillRect(x0 + Math.floor(i / n.per) * step - GUT * e * .9, y0 + (i % n.per) * lh, step - e, lh); }
  for (let c = 0; c < n.fold; c++) {
    const bx = x0 + c * step; if (bx > W || bx + step < 0) continue;
    const i0 = Math.max(0, Math.floor(-y0 / lh)), i1 = Math.min(n.per, Math.ceil((H - y0) / lh)), rows = []; for (let i = i0; i < i1; i++) { const r = rowAt(n, c * n.per + i); if (!r) break; rows.push(r); }
    /* Lines that came or went stand on their colour, at every distance. */
    if (n.change && lh > .5) rows.forEach(([, kind], j) => { if (kind) { g.globalAlpha = a * (near < 1 ? .3 : .17); g.fillStyle = P[ROWHUE[kind]]; g.fillRect(bx - GUT * e * .9, y0 + (i0 + j) * lh, step - e, lh + .5); } });
    if (near < 1 && lh > .5) {                       /* far: the shape of the code */
      g.globalAlpha = a * (1 - near) * .6;
      rows.forEach(([no, kind, of], j) => { const t = lineSet(of.path)[no - 1] || '', s = t.trimStart(); if (s) { g.fillStyle = kind ? P[ROWHUE[kind]] : P.dim; g.fillRect(bx + Math.max(0, t.length - s.length - n.ind) * cw, y0 + (i0 + j) * lh + lh * .25, Math.min(s.length, MAXCOL) * cw, Math.max(.5, lh * .4)); } });
    }
    if (near <= 0) { if (mask) maskCode(n, rows, bx, y0, i0, lh, e, cw, a, near); continue; }
    if (n.change && n.change.rows) { const spans = rowSpans(n); rows.forEach(([, kind], j) => { const s = spans.get(c * n.per + i0 + j); if (s && s[1] > s[0]) { g.globalAlpha = a * near * .3; g.fillStyle = P[ROWHUE[kind]]; g.fillRect(bx + Math.max(0, s[0] - n.ind) * cw, y0 + (i0 + j) * lh + lh * .08, Math.min(MAXCOL, s[1] - s[0]) * cw, lh * .84); } }); }
    const px = e * CW / textW('0', CODE), plain = CODE.replace('$', px.toFixed(2) + 'px'), bold = CODEB.replace('$', px.toFixed(2) + 'px'); g.globalAlpha = a * near; g.font = plain;
    if (e > 6.5) { g.textAlign = 'right'; rows.forEach(([no, kind], j) => { g.fillStyle = kind ? P[ROWHUE[kind]] : P.faint; g.fillText(kind === 2 ? '−' : no, bx - 1.1 * e, y0 + (i0 + j + .5) * lh); }); g.textAlign = 'left'; }
    rows.forEach(([no, kind, of], j) => {
      const ly = y0 + (i0 + j + .5) * lh; if (kind === 2) g.globalAlpha = a * near * .78;
      for (const [col, s, colour, link, strong] of lineRuns(of, no)) {
        const tx = bx + col * cw; if (tx > W || tx + s.length * cw < 0) continue;
        g.fillStyle = P[colour]; if (strong) g.font = bold; g.fillText(s, tx, ly); if (strong) g.font = plain;
        if (link) { const on = hot && hot.link === link, y = ly + lh * .36, t = on ? Math.max(2, .14 * e) : Math.max(.7, .06 * e), l = s.length * cw; if (link.sure) g.fillRect(tx, y, l, t); else for (let d = 0; d < l; d += .5 * e) g.fillRect(tx + d, y, Math.min(.27 * e, l - d), Math.max(t, .08 * e)); }
      }
      if (kind === 2) g.globalAlpha = a * near;
    });
    if (mask) maskCode(n, rows, bx, y0, i0, lh, e, cw, a, near);
  }
}

/* ---- Links of the part you point at or picked, joined to whatever stands for the other end right now. ---- */
const inside = (n, top) => { for (; n; n = n.parent) if (n === top) return true; return false; };
function ends(n) {
  if (n.ends) return n.ends; if (n.kind === 'system') return n.ends = {out: new Map(), into: new Map()}; const out = new Map(), into = new Map();
  const add = (set, m, e) => { const v = set.get(m) || {n: m, count: 0, kinds: new Map(), sure: false, edges: []}; v.edges.push(e); v.count += e.count; v.sure = v.sure || e.sure; v.kinds.set(e.kind, (v.kinds.get(e.kind) || 0) + e.count); set.set(m, v); };
  (function walk(m) { for (const e of m.outs) if (!inside(e.b, n)) add(out, e.b, e); for (const e of m.ins) if (!inside(e.a, n)) add(into, e.a, e); m.kids.forEach(walk); })(n);
  return n.ends = {out, into};
}
const VERB = {calls: ['calls', 'called by'], imports: ['imports', 'imported by'], extends: ['extends', 'extended by'], references: ['mentions', 'mentioned by'], keeps: ['implements', 'implemented by'], swaps: ['overrides', 'overridden in'], fits: ['fits', 'fitted by'], next: ['goes on to', 'comes after'], fires: ['sets off', 'set off by'], asks: ['asks', 'asked by'], sends: ['sends messages to', 'gets messages from'], readies: ['first runs', 'runs before'], points: ['points to', 'pointed at by'], holds: ['holds', 'held by']}, ORDER = ['extends', 'holds', 'points', 'asks', 'sends', 'readies', 'next', 'calls', 'fires', 'imports', 'references'];
const verb = (kinds, dir) => VERB[ORDER.find(x => kinds.has(x)) || 'references'][dir];
function strongest(n) { if (n.strong) return n.strong; const {out, into} = ends(n); return n.strong = [...[...out.values()].map(v => ({...v, dir: 0})), ...[...into.values()].map(v => ({...v, dir: 1}))].filter(v => v.n.kind !== 'block').map(v => ({...v, verb: verbTo(n, v.n, v.kinds, v.dir)})).sort((a, b) => b.count + 40 * b.kinds.has('extends') + 3 * b.kinds.has('calls') - a.count - 40 * a.kinds.has('extends') - 3 * a.kinds.has('calls')); }
function shown(n) { let best = n; for (let p = n; p; p = p.parent) if (p !== root && p.parent && opened(p.parent) <= .5) best = p.parent; return best; }
let moving = false;
function drawLinks(closed) {
  moving = false; travelling = null; wires = []; budget = performance.now() + 5; const it = lit(); if (!it || (it.part || it.msg !== undefined) && onMask()) return null;
  if (shown(it).card) return null; const from = shown(it), isOpen = opened(from) > .5; if (from.code && from.em * k > 8) return null;
  const {out, into} = ends(it), many = new Map();
  for (const [set, dir] of [[into, 1], [out, 0]]) for (const v of set.values()) {
    const t = shown(v.n); if (t === from || inside(from, t) || inside(t, from)) continue;
    let m = many.get(t); if (!m) many.set(t, m = {t, count: 0, sure: false, by: [0, 0], kinds: [new Map(), new Map()], edges: [[], []]}); m.edges[dir].push(...v.edges); m.count += v.count; m.by[dir] += v.count; m.sure = m.sure || v.sure; for (const [a, b] of v.kinds) m.kinds[dir].set(a, (m.kinds[dir].get(a) || 0) + b);
  }
  sysTies(it, from, many); lostTies(it, from, many); pactTies(it, from, many);
  const list = [...many.values()].sort((a, b) => !!b.sys - !!a.sys || b.count - a.count).slice(0, 22), rect = n => opened(n) > .5 ? {x: sx(n.x), y: sy(n.y), w: n.w * k, h: n.h * k} : spot(n), A = rect(from), C = tint(it), labels = [], lines = new Map();
  const ox = A.x + A.w / 2, oy = A.y + A.h / 2, edge = (q, dx, dy) => { const s = Math.min(q.w / 2 / (Math.abs(dx) || 1e-6), q.h / 2 / (Math.abs(dy) || 1e-6), .5); return [q.x + q.w / 2 + dx * s, q.y + q.h / 2 + dy * s]; };
  /* A card that has grown stands in the way like any part: its wires leave from its sides and go round it. */
  const stage = (from.stay || 0) > .5 ? 1 : 0, card = !isOpen && lens === from && from.grow > 0 ? {n: from, q: (() => { const s = from.stay; from.stay = stage; const q = lensRect(from); from.stay = s; return q; })()} : null;
  const routed = wiresTo(from, list.map(l => l.t), 'h' + it.seq + (card ? 'c' + stage + (from.off ? from.off.map(Math.round) : '') : ''), card);
  const joined = new Set(), free2 = room();
  list.forEach((l, i) => {
    const B = rect(l.t), dx = B.x + B.w / 2 - ox, dy = B.y + B.h / 2 - oy, dir = l.by[1] > l.by[0] ? 1 : 0, isNew = !l.gone && !l.sys && l.edges[0].length + l.edges[1].length > 0 && l.edges[0].every(e => e.fresh) && l.edges[1].every(e => e.fresh), C2 = isNew ? CHANGE.added : l.hue || C; joined.add(l.t); let way;
    const found = routed.get(l.t); if (found) way = curves(found, A, B); else { const [ax, ay] = edge(A, dx, dy), [bx, by] = edge(B, -dx, -dy), [mx, my] = arc(ax, ay, bx, by, .07); way = [[ax, ay, ax + (mx - ax) * 2 / 3, ay + (my - ay) * 2 / 3, bx + (mx - bx) * 2 / 3, by + (my - by) * 2 / 3, bx, by]]; }
    const [ax, ay] = way[0], [bx, by] = way[way.length - 1].slice(6);
    const flow = l.sys ? sysFlow(l.sys, from) : trips(it, l.t, l), lead = settle(flow, 'lead', turns && turns.it === it && turns.riding.some(r => r.flow === flow) ? 1 : 0, 240);
    /* The wires whose turn it is stand out a little from the others. */
    g.globalAlpha = lerp(l.sure ? .72 : .55, 1, lead); g.strokeStyle = g.fillStyle = C2; g.lineWidth = clamp(1.1 + Math.log2(l.count) * .22, 1.1, 2.6) + lead * .9; g.setLineDash(l.gone ? [2, 4] : l.sure ? [] : [4, 5]); g.beginPath(); trace(way); g.stroke(); g.setLineDash([]);
    const at = t => along(way, t);
    const len = way.reduce((s, p) => s + Math.hypot(p[6] - p[0], p[7] - p[1]), 0); if (len < 26) return;
    const [px, py] = at(dir ? .3 : .7), f = dir ? .3 : .7, [ex, ey] = at(f + .02), ang = Math.atan2(ey - py, ex - px) + (dir ? Math.PI : 0); g.save(); g.translate(px, py); g.rotate(ang); g.beginPath(); g.moveTo(5, 0); g.lineTo(-4, -3.6); g.lineTo(-4, 3.6); g.fill(); g.restore();
    const pts = []; for (let j = 0; j <= SEG; j++) pts.push(at(j / SEG)); const wire = {from: it, to: l.t, flow, pts, C: C2}; wires.push(wire);
    const on = overWire && overWire.to === l.t && overWire.from === it; if (on) { g.globalAlpha = 1; g.lineWidth = 3.2; g.beginPath(); trace(way); g.stroke(); }
    let seen = SEG; for (let j = 1; j <= SEG; j++) if (pts[j][0] < 0 || pts[j][0] > W - free2.r || pts[j][1] < TOPH || pts[j][1] > H - foot()) { seen = Math.max(SEG / 5, j); break; }
    const [rx, ry] = at(STOPS * seen / SEG); if (flow.todo) moving = true; lines.set(flow, {flow, on: !!on, hue: C2, at: t => at(t * seen / SEG), rx, ry, seen: rx > 0 && rx < W - free2.r + 12 && ry > free2.t - 14 && ry < H - foot() + 4});
    if (!flow.trips.length && len > 90 && !flow.todo) labels.push([at(.5), (([kind, count]) => it.store && kind !== 'extends' ? (dir ? '← ' : '→ ') + viaFields(l.edges[dir]) : (l.gone ? '✕ no longer ' : dir ? '← ' : '→ ') + (kind === 'extends' ? verbTo(it, l.t, l.kinds[dir], dir) : VERB[kind][dir]) + (l.gone ? '' : ' ' + count))([...l.kinds[dir]].sort((p, q) => q[1] - p[1])[0]), C2]);
  });
  const taken = [A, ...list.map(l => rect(l.t))];
  for (const [[x, y], s, C] of labels) { const w = textW(s, CODE) * 11 + 14, q = {x: x - w / 2, y: y - 10, w, h: 20}; if (taken.some(t => t.x < q.x + q.w && t.x + t.w > q.x && t.y < q.y + q.h && t.y + t.h > q.y)) continue; taken.push(q); g.globalAlpha = 1; g.fillStyle = P.bg; g.fillRect(q.x, q.y, w, 20); g.strokeStyle = C; g.lineWidth = 1; g.strokeRect(q.x, q.y, w, 20); g.fillStyle = C; put(s, q.x + 7, y + .5, 11, CODE); }
  /* Each dot is one real place in the code: a call goes once, and says what goes in and what comes out. */
  const riders = takeTurns(it, [...lines.values()]).map(r => { const w = lines.get(r.flow), {leg, t, fade} = ride(r), [x, y] = w.at(t); return {r, hue: w.hue, leg, x, y, rx: w.rx, ry: w.ry, on: w.on, fade}; }); if ([...lines.keys()].some(f => f.trips.length)) moving = true;
  travelling = {riders, A, main: isOpen ? null : from};
  return joined;
}

/* The dots and their labels travel above the parts. Two labels never cover each other: the later one waits.
   The card you are reading stays free of them. */
let travelling = null;
function drawRiders(closed) {
  if (!travelling) return; const {riders, A, main: reads} = travelling, main = reads && spot(reads), cards = [main || A], others = [], m = room();
  for (const [n, , isOpen] of closed) if (!isOpen) { const q = spot(n); if (q.w > 14 && q.x < W && q.y < H && q.x + q.w > 0 && q.y + q.h > 0) cards.push(q); }
  for (const r of riders) { g.globalAlpha = r.fade * (cards.some(q => r.x > q.x + 1 && r.x < q.x + q.w - 1 && r.y > q.y + 1 && r.y < q.y + q.h - 1) ? .55 : 1); g.fillStyle = r.leg.back ? P.back : P.ink; g.beginPath(); g.arc(r.x, r.y, 2.8, 0, 7); g.fill(); }
  /* Labels that are already there keep their place. */
  for (const r of [...riders].sort((a, b) => b.on - a.on || !!b.r.shown - !!a.r.shown)) {
    r.r.waits = false; if (r.x > W - m.r + 12 || r.x < 0 || r.y > H - foot() + 4 || r.y < m.t - 14) continue;
    const L = labelOf(r.leg.ends, r.leg.text, r.on ? 460 : 340, r.leg.rows), {q, free, fits, veil} = placeLabel(r.r, L, r.x, r.y, r.rx, r.ry, cards, others, main), v = settle(r.r, 'chip', free ? 1 : 0, 170) * r.fade;
    r.r.waits = !free && fits; r.r.shown = free; if (free) others.push(q); if (v > .02) drawLabel(L, q, v, veil, {edge: r.leg.back ? P.back : r.hue, ink: r.leg.back ? P.back : P.ink, sure: r.leg.sure});
  }
}

/* ---- Camera ---- */
const wide = () => innerWidth > 820, foot = () => FOOTH;
/* The heights of the two bars, as they are on this screen, and the width of the sidebar, which you can drag. */
let TOPH = 40, FOOTH = 32, sideW = 340; const SIDE0 = Math.round(clamp(innerWidth * .23, 340, 440));
function bars() { trailPlace(); const m = $('moves'), at = document.querySelector(document.body.classList.contains('simple') && wide() ? 'header' : 'footer'); if (m.parentNode !== at) at.tagName === 'HEADER' ? at.prepend(m) : $('depth').before(m); TOPH = document.querySelector('header').offsetHeight; FOOTH = document.querySelector('footer').offsetHeight; const s = document.documentElement.style; s.setProperty('--head', TOPH + 'px'); s.setProperty('--foot', FOOTH + 'px'); }
function setSide(w) { sideW = Math.round(clamp(w, 260, Math.max(260, Math.min(640, innerWidth * .5)))); document.documentElement.style.setProperty('--side', sideW + 'px'); }
const atWhole = () => !act && !fly && trailKey === root && Math.abs(k / whole.k - 1) < .02;
/* The sidebar came, went or changed its width: a view of the whole project takes the room there is now. */
function sideMoved(was) { if (!root) return; whole.k = fitAll(root).k; if (was) moveTo(fitAll(root)); dirty(); }
function room() {                                 /* the part of the screen that nothing covers */
  if (shot) return shot; if (act && act.real) return runRoom();
  const open = !$('panel').hidden, t = TOPH + 12 + (hand || onSketch() && !handBarBox.hidden ? handBarBox.offsetHeight + 6 : 0);
  return wide() ? {l: 16, r: open ? sideW + 16 : 16, t, b: foot() + 16} : {l: 8, r: 8, t, b: open ? innerHeight * (act ? .54 : .4) + foot() + 10 : foot() + 10};
}
const mid = n => [n.x + n.w / 2, n.y + n.h / 2], fitAll = n => fit(n, 0, null, true);
function fit(n, line, at, all) {
  const m = room();
  const rw = W - m.l - m.r, rh = H - m.t - m.b; let z = Math.min(rw / n.w, rh / n.h), x = n.x + n.w / 2, y = n.y + n.h / 2;
  if (n !== root) z = Math.max(z, openAt() * 1.06 / n.w); if (all) return {x: x + (m.r - m.l) / 2 / z, y: y + (m.b - m.t) / 2 / z, k: z};
  /* With more space a place can be larger than the screen: then it opens at its top left, where reading starts, or around the given point. */
  const f = nearer(n, z); if (f > 1) { z *= f; const hw = rw / 2 / z, hh = rh / 2 / z; if (n.w > 2 * hw) x = clamp(at ? at[0] : n.x, n.x + hw, n.x + n.w - hw); if (n.h > 2 * hh) y = clamp(at ? at[1] : n.y, n.y + hh, n.y + n.h - hh); }
  if (n.code) {
    /* All columns at once when they stay readable, else as large as one column reads well. */
    const all = rw * n.em / n.w, want = (all >= 7.4 ? Math.min(all, 10.5) : clamp(rw / n.colw, 6.5, 10.5)) / n.em; if (z < want) { z = want; if (n.w * z > rw) x = n.x + rw / 2 / z; if (n.h * z > rh) y = n.y + rh / 2 / z; }
    if (line) { const i = rowOf(n, line); x = n.x + n.fx + (Math.floor(i / n.per) + .5) * n.colw * n.em; y = n.y + n.head + ((i % n.per) * LH + 1) * n.em; }
  }
  return {x: x + (m.r - m.l) / 2 / z, y: y + (m.b - m.t) / 2 / z, k: z};
}
let near = 26, fly = null, pend = 0, ax = 0, ay = 0, frame = 0, before = 0;
const past = [], ahead = [];
const here = () => ({x: cx, y: cy, k, sel, act: act && {...act, on: false}});
/* Van Wijk and Nuij: zoom out, travel, zoom in, as one even motion. */
function flight(a, b) {
  const rho = 1.35, r2 = rho * rho, w0 = W / a.k, w1 = W / b.k, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, d1 = Math.sqrt(d2);
  if (d1 < 1e-3 * w0) { const S = Math.log(w1 / w0) / rho; return {S: Math.abs(S), at: s => { const t = S ? s / Math.abs(S) : 1; return {x: a.x + t * dx, y: a.y + t * dy, k: W / (w0 * Math.exp(rho * t * S))}; }}; }
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * d2) / (2 * w0 * r2 * d1), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * d2) / (2 * w1 * r2 * d1);
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), S = (r1 - r0) / rho;
  return {S, at: s => { const u = w0 / (r2 * d1) * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0)); return {x: a.x + u * dx, y: a.y + u * dy, k: W * Math.cosh(rho * s + r0) / (w0 * Math.cosh(r0))}; }};
}
function moveTo(v) {
  stillShut();
  pend = 0; dives = []; cable = null; quiet();
  if (calm.matches) { [cx, cy, k] = [v.x, v.y, v.k]; fly = null; return dirty(); }
  const f = flight(here(), v); fly = {f, v, t0: performance.now(), ms: clamp(f.S * 330, 320, 1800)}; dirty();
}
/* The way back starts at the view you leave. Going somewhere new ends the way forward. */
function remember(v = standing()) { past.push(v); if (past.length > 60) past.shift(); ahead.length = 0; backs(); }
let marked = null;
function go(n, line, from) { if (stillGo(n)) return; remember(); hot = null; if (isSys(n)) furnish(n); if (n.twin && n.kind === 'file') n = n.twin; marked = line ? {n, line} : null; choose(n); moveTo(fit(n, line, from && mid(from))); }
/* How far in it makes sense to go: until code is large, or until the parts inside fill the screen. */
function deepest(x, y) { let n = root; for (;;) { const c = opened(n) > .5 && doors(n).find(c => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h); if (!c) break; n = c; } return n.code ? Math.max(22 / n.em, W * .8 / n.w) : n.kids.length ? W * 1.2 / n.least : W * 1.2 / n.w; }
/* ---- Going into a card. The card under the pointer grows until it fills the view; everything behind it stays where it is.
   A dive is one card on its way in (t from 0 to 1). When it arrives, the camera moves to where the card already is. ---- */
let dives = [], mouse = null, rested = null, waited = 0, calmUntil = 0, lastWheel = 0;
const DEPTH = 1.4, live = () => { const d = dives[dives.length - 1]; return d && !d.done ? d : null; };
const rectOf = (n, v = {x: cx, y: cy, k}) => ({x: (n.x - v.x) * v.k + W / 2, y: (n.y - v.y) * v.k + H / 2, w: n.w * v.k, h: n.h * v.k});
function diveRect(d) {
  if (d.done) return rectOf(d.n); const q = headed(d); if (d.wide) return q;
  /* While it is a card it stays in the free part of the screen: it moves up or aside before any of it is cut off. As it opens
     it goes to its own place, which can be larger than the screen. */
  const p = kept(q), e = ease(.7, 1, d.t), way = key => lerp(p[key], q[key], e); return {x: way('x'), y: way('y'), w: way('w'), h: way('h')};
}
function kept(q) { const m = room(), w = Math.min(q.w, W - m.l - m.r), h = Math.min(q.h, H - m.t - m.b); return {x: clamp(q.x + (q.w - w) / 2, m.l, W - m.r - w), y: clamp(q.y + (q.h - h) / 2, m.t, H - m.b - h), w, h}; }
function headed(d) {
  const a = d.from, b = d.to, w = a.w * (b.w / a.w) ** d.t, s = Math.abs(b.w - a.w) < 40 ? d.t : (w - a.w) / (b.w - a.w), h = w * lerp(a.h / a.w, d.n.h / d.n.w, ease(0, .7, d.t));
  return {x: lerp(a.x + a.w / 2, b.x + b.w / 2, s) - w / 2, y: lerp(a.y + a.h / 2, b.y + b.h / 2, s) - h / 2, w, h};
}
/* Run something as if the camera showed this card in its present place. */
function within(d, f) { const q = diveRect(d), old = [cx, cy, k, pretend]; k = q.w / d.n.w; cx = d.n.x + (W / 2 - q.x) / k; cy = d.n.y + (H / 2 - q.y) / k; pretend = true; try { return f(q); } finally { [cx, cy, k, pretend] = old; } }
function lensRect(n) { const g = n.grow; n.grow = 1; const q = spot(n); n.grow = g; const w = Math.max(q.w, 40), h = Math.max(q.h, 16); return {x: q.x + (q.w - w) / 2, y: q.y + (q.h - h) / 2, w, h}; }
function dive(n, from, x, y) { const v = fit(n); dives.push({n, t: 0, from, to: rectOf(n, v), view: v, at: [x, y]}); return live(); }
function arrive(d) {
  /* A card that was let go too early to close is back where it was: that is no new place. */
  if (!d.out) remember();
  [cx, cy, k] = [d.view.x, d.view.y, d.view.k]; if (lens) lens.grow = 0; lens = hot = null; overRow = null; dives = [d]; d.done = true; d.left = 1; settled(); stillInto(d.n, d); if (!$('panel').hidden && wide()) choose(d.n); if (byKey) enterFirst(d.n);
}
/* A long swipe stops at each card, so you do not fall through several at once. */
function settled() { pend = 0; calmUntil = performance.now() + 520; }
function current() { const m = room(), x = ((m.l + W - m.r) / 2 - W / 2) / k + cx, y = ((m.t + H - m.b) / 2 - H / 2) / k + cy; const big = c => c.w * k > (W - m.l - m.r) * .85 || c.h * k > (H - m.t - m.b) * .85; let n = root; for (;;) { const c = doors(n).find(c => opened(c) > .5 && x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h && big(c)); if (!c) return n; n = c; } }
/* A part shown inside an element of the outside, but with no code of its own to show, such as a drawn flow: going in leads to its own place. */
const realPlace = n => n.twin && !n.code && !n.kids.length && (n.twin.kids.length || n.twin.code) ? n.twin : n;
/* What zooming in at this point leads to. */
function target(x, y, near) {
  const u = under(x, y); if (u.behind) return null;
  /* A database that lies open is a place like any other: its empty part leads to the nearest table, not into the database once more. */
  if (u.n.kind === 'system' && !(u.open && u.n.kids.length && opened(u.n) > .5)) { furnish(u.n); return {n: u.n}; } if (u.link && u.n === current()) return null; if (u.row && !u.box.link) return {n: u.row, from: u.box};
  /* A card that lies open inside this one grows first, unless you point at something readable in it. */
  if (!u.dive) { const c = current(); let s = u.n; while (s && s.parent !== c) s = s.parent; if (s && s !== root && openness(s) > .5 && (u.open || u.n.slot * k < 70)) return {n: s, from: rectOf(s)}; } if (u.n !== root && !u.open) { const real = realPlace(u.n); return real === u.n ? {n: u.n} : {n: real, from: spot(u.n)}; }
  let best = null, bd = near && u.n.kids.length && u.n.kids[0].slot * k > 70 ? 1e9 : near; for (const c of u.n.kids) { const q = u.dive ? within(u.dive, () => spot(c)) : spot(c), dd = Math.hypot(Math.max(q.x - x, 0, x - q.x - q.w), Math.max(q.y - y, 0, y - q.y - q.h)); if (dd < bd) { bd = dd; best = c; } } return best && {n: best};
}
function boxOf(b) { return {x: b.x, y: b.y, w: b.w, h: b.h}; }
/* The pointer has left this card, further than a hand trembles. */
const strayed = (d, x, y) => { const q = diveRect(d); return Math.hypot(x - d.at[0], y - d.at[1]) > 10 && !(x > q.x - 24 && x < q.x + q.w + 24 && y > q.y - 24 && y < q.y + q.h + 24); };
function zoomStep(step, x, y, near) {
  if (onSketch() && stillStep(step, x, y, near)) return; if (hand && !onSketch()) return handZoom(step, x, y); if (cableStep(step, x, y, near)) return;
  let d = live(); dives.forEach(e => e.cancel = e.auto = false);
  if (step > 0) {
    /* Zooming in beside the card is not meant for it: it goes back first. */
    if (d && near < 1e9 && strayed(d, x, y)) { d.cancel = true; return; } if (d) d.back = false;
    /* A place seen from further off than its tiles need comes near first; then the cards grow. */
    if (!d) { const n = current(), v = fit(n); if (k < v.k * .98) { const f = Math.min(Math.exp(step), v.k / k); zoomAt(f, x, y); if (k > v.k * .98) settled(); return; } }
    /* Where pointing shows only the links, the first zoom opens the card, and stops there. */
    if (!d && linksFirst() && near < 1e9 && hot && !hot.card && !hot.link && hot !== root && peeked !== hot && !(lens === hot && lens.grow > 0)) { peeked = hot; settled(); return; }
    if (d && Math.hypot(x - d.at[0], y - d.at[1]) > 10) { const t = target(x, y, 0); if (t && t.n !== d.n && inside(t.n, d.n)) d = dive(t.n, t.from ? boxOf(t.from, t.n) : within(live(), () => lensRect(t.n)), x, y); else if (!t || t.n === d.n) d.at = [x, y]; }
    else if (!d) { const t = target(x, y, near); /* A part of a sketch has nothing inside but its words. It opens to be read, once: there is nowhere further in. */
      if (t && !t.n.kids.length && !t.n.code && !(t.n.part && t.n.part.idea && k < fit(t.n).k * .9)) return; if (t) { dives = []; d = dive(t.n, t.from ? boxOf(t.from, t.n) : lensRect(t.n), x, y); d.wide = openness(t.n) > .5; } }
    if (!d) return zoomAt(Math.exp(step), x, y);
    d.t += step / DEPTH; if (d.t >= 1) arrive(d); return;
  }
  if (!d) {
    if (linksFirst() && peeked && lens === peeked) { peeked = null; settled(); return; }      /* and zooming out closes it again */
    const n = current(), v = fitAll(n); if (k > v.k * 1.02) { const f = Math.max(Math.exp(step), v.k / k), e = n.code ? 0 : clamp(1 - f, 0, 1); zoomAt(f, x, y); cx += (v.x - cx) * e; cy += (v.y - cy) * e; return; }
    if (n === root) { cx += (v.x - cx) * .3; cy += (v.y - cy) * .3; k = v.k; pend = 0; return; }
    n.stay = 1; const to = rectOf(n), view = {x: cx, y: cy, k}, w = stillBack(n) || fit(n.parent, 0, mid(n)); [cx, cy, k] = [w.x, w.y, w.k]; if (lens) lens.grow = 0; lens = hot = null; dives = [{n, t: 1, from: lensRect(n), to, view, at: [x, y], out: true, back: true, top: 1}]; d = live(); d.wide = !n.card && d.from.w > openAt() * .92; if (onSketch()) { d.from = rectOf(n); stillInto(n.parent); }
  }
  if (!d.back) { d.back = true; d.top = d.t; } d.t += step / DEPTH; if (d.t <= 0) surface(d);
}
/* Back out: the card is a card again, on top of what holds it. */
function surface(d) {
  dives.pop(); const e = live(); if (e && e.out) { e.back = true; e.top = 1; } d.n.grow = dives.length ? 0 : 1; d.n.stay = 1; rested = mouse; if (!dives.length) { if (lens && lens !== d.n) lens.grow = 0; lens = peeked = d.n; if (onSketch()) { d.n.grow = 0; lens = peeked = null; } }
  if (d.out) { remember({...here(), x: d.view.x, y: d.view.y, k: d.view.k}); settled(); if (wide() && !$('panel').hidden) d.n.parent === root ? overview() : choose(d.n.parent); } if (byKey && !dives.length) pointTo(d.n);
}
function drawDive(d) {
  const t = d.done ? d.left : ease(0, 1, d.t); g.globalAlpha = .8 * t; g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
  within(d, q => {
    const n = d.n, o = opened(n); g.globalAlpha = 1; g.shadowColor = P.shade; g.shadowBlur = 40; g.fillStyle = o > .5 ? P.field : P.card; g.fillRect(q.x, q.y, q.w, q.h); g.shadowBlur = 0;
    if (o <= .5 && onSketch()) return stillTile(n, q, true); if (o <= .5) { g.lineWidth = 1; g.strokeStyle = tint(n); g.strokeRect(q.x, q.y, q.w, q.h); g.fillStyle = tint(n); g.fillRect(q.x - .5, q.y - 1, q.w + 1, 2); corners(q.x, q.y, q.w, q.h, tint(n)); n.card ? layerGrown(d, n, q, 1 - ease(0, .5, o)) : isSys(n) ? sysOpen(n, 1, q, 1 - ease(0, .5, o)) : card(n, 1, q, 1 - ease(0, .5, o)); changeTag(n, q, 1); return; }
    const closed = []; open(n, 1, closed); paint(closed, null); if (n.inflow && onMask()) flowTop(n); g.globalAlpha = 1; g.lineWidth = 1; g.strokeStyle = tint(n); g.strokeRect(q.x, q.y, q.w, q.h);
  });
}

function zoomAt(f, x, y) {
  const wx = (x - W / 2) / k + cx, wy = (y - H / 2) / k + cy, lo = Math.min(W / root.w, H / root.h) * .6, z = f > 1 ? Math.max(k, Math.min(k * f, deepest(wx, wy))) : Math.max(k * f, lo); k = z; cx = wx - (x - W / 2) / k; cy = wy - (y - H / 2) / k; if (f > 1) drift(wx, wy, 1 - 1 / f); hold(); }
/* Going in between two parts leads to the nearest one, so you never end up in an empty place. */
function drift(x, y, step) {
  let n = root; for (;;) { const c = doors(n).find(c => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h && (c.kind !== 'system' || opened(c) > .5)); if (!c) break; n = c; if (opened(n) <= .5) return; }
  /* On the tile of something outside: that is where you are going, not to the nearest part of the code. */
  if ((n.all || []).some(c => isSys(c) && opened(c) <= .5 && hits2(spot(c), sx(x), sy(y)))) return;
  const parts = n.code ? [{x: n.x + n.fx, y: n.y + n.head, w: n.fold * n.colw * n.em, h: n.per * LH * n.em}] : n.kids; if (!parts.length) return;
  let best = null, bd = 9e99; for (const c of parts) { const px = clamp(x, c.x + c.w * .3, c.x + c.w * .7), py = clamp(y, c.y + c.h * .3, c.y + c.h * .7), d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; best = [px - x, py - y]; } }
  const e = Math.min(.5, step * 2.2); cx += best[0] * e; cy += best[1] * e;
}
function hold() { const b = hand ? hand.L : root; cx = clamp(cx, b.x, b.x + b.w); cy = clamp(cy, b.y, b.y + b.h); }
/* After a stop the rest of the same swipe is ignored, but a new swipe counts from its first moment. A pause that was only a slow picture is no new swipe. */
function nudge(amount, x = W / 2, y = H / 2) { fly = null; const now = performance.now(), gap = now - lastWheel - worked; lastWheel = now; if (now < calmUntil) { if (gap < 140) return; calmUntil = 0; } if (pend * amount < 0) pend = 0; near = arguments.length < 2 ? 1e9 : 26; pend += amount; ax = x; ay = y; quiet(); if (calm.matches) { zoomStep(pend, ax, ay, near); pend = 0; } dirty(); }

function dirty() { if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); } }
let slow = 0, worked = 0;
const SHUT = .1, LETGO = 90;      /* how far a card must have shrunk to go on closing, and how long after the last scroll it does so */
function tick(at) {
  frame = 0; const began = performance.now(), dt = clamp(at - before, 1, 50); before = at; let busy = false; turn++; step = dt; changing = false;
  if (fly) { const t = clamp((at - fly.t0) / fly.ms, 0, 1), e = fly.even ? evenly(t) : t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t), v = t === 1 ? fly.v : fly.f.at(e * fly.f.S); [cx, cy, k] = [v.x, v.y, v.k]; if (t === 1) { /* A move in several legs: stand still for a moment, then fly the next leg. */ const q = fly.next; fly = null; if (q && q.length) { const to = q.shift(); if (to.hold) fly = {f: {S: 0, at: () => v}, v, t0: at, ms: to.hold, into: to.into, next: q}; else { const f = flight(here(), to); fly = {f, v: to, t0: at, even: to.even, ms: to.ms || Math.max(clamp(f.S * 330, 320, 1800) * (to.slow || 1), to.least || 0), next: q}; } dirty(); } } }
  if (pend) { const step = Math.abs(pend) < .002 ? pend : pend * (1 - Math.exp(-dt / 65)); pend -= step; zoomStep(step, ax, ay, near); if (mouse) hover(mouse[0], mouse[1]); }
  const pinching = touches.size > 1, idle = Math.abs(pend) < .03 && !pinching && performance.now() - lastWheel > LETGO;
  for (const e of [...dives]) {
    if (e.done) { e.left -= dt / 260; busy = true; if (e.left <= 0) dives = dives.filter(x => x !== e); }
    else if (e.auto) { e.t = Math.min(1, e.t + dt / 300); busy = true; if (e.t === 1) arrive(e); }
    else if (e.cancel) { e.t -= dt / 260; busy = true; if (e.t <= 0) { surface(e); if (mouse) hover(mouse[0], mouse[1]); } }
    /* Zooming out always ends somewhere: the card closes, or opens again if it had hardly shrunk. It never stays half-way.
       A card that is growing may rest at any size, because a larger one says more. */
    else if (e === live() && (e.back || e.out)) { if (!idle) busy = busy || !pinching; else { pend = 0; busy = true; if (!e.back) e.auto = true; else if (e.top - e.t > SHUT) e.cancel = true; else if (e.out) e.auto = true; else e.back = false; } }
    else if (!pend && !e.out && e.t > .72) { e.auto = true; busy = true; }
  }
  if (stillTick(dt, idle)) busy = true;
  /* The part you point at grows into its card. In a sketch only zooming opens one. */
  if (peeked && peeked !== hot && !live()) peeked = null;
  const want = !onSketch() && !fly && hot && !hot.link && hot !== root && (!linksFirst() || peeked === hot || hot.card) ? hot : null; if (want && lens !== want) { if (lens) lens.grow = 0; lens = want; lens.stay = 0; waited = 0; rested = mouse; }
  if (lens) { const to = want === lens ? 1 : 0, v = lens.grow || 0; lens.grow = calm.matches || to === v ? to : to > v ? Math.min(1, v + dt / 170) : Math.max(0, v - dt / 120); if (lens.grow !== to) busy = true; else if (!to) lens = null;
    /* Stay on it and the card grows by itself, saying more. Where the card waits for a zoom, it also grows only by zooming. */
    else if (!live() && (lens.stay || 0) < 1 && !linksFirst()) { waited += dt; if (calm.matches && waited > 380) lens.stay = 1; else if (waited > 380) lens.stay = Math.min(1, (lens.stay || 0) + dt / 620); rested = mouse; busy = true; } }
  render(); clearTimeout(slow); worked = performance.now() - began;
  /* One next picture, never two: dirty() may have asked for it already. Asked twice, every picture would ask twice again, and the page would drown in them. */
  if (fly || pend || busy || changing) { if (!frame) frame = requestAnimationFrame(tick); before = at; } else if (moving && !document.hidden) slow = setTimeout(dirty, 30);
  if (!fly && !pend && !busy) linkSoon();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) dirty(); });
function resize() { bars(); W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 2.5); cv.width = W * d; cv.height = H * d; if (root) { whole.k = fitAll(root).k; dirty(); } }

/* ---- Finding what is under a point ---- */
const hits2 = (q, x, y) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h;
/* ---- The sidebar: opened from the button at the top, the button on a card, or the D key ---- */
let overSide = null, glance = null;
const listed = n => !$('panel').hidden && !listing && !routing && !act && sel === n;
/* The button on a card that shows it in the sidebar. x is its right end. */
function sideKey(n, x, y, u, dive) {
  const on = listed(n), lit = overSide === n, w = textW('Details', CODE) * 10 * u + 28 * u, h = 18 * u, X = x - w, Y = y - 9 * u, i = X + 7 * u, j = y - 4 * u;
  g.lineWidth = 1; if (on || lit) { g.fillStyle = on ? tint(n) : P.line; g.fillRect(X, Y, w, h); } g.strokeStyle = tint(n); g.strokeRect(X, Y, w, h);
  g.strokeStyle = g.fillStyle = on ? P.card : tint(n); g.strokeRect(i, j, 10 * u, 8 * u); g.fillRect(i + 6 * u, j, 4 * u, 8 * u); put('Details', X + 22 * u, y + .5, 10 * u, CODE);
  spots.push({x: X - 4, y: Y - 4, w: w + 8, h: h + 8, n, of: n, side: true, dive});
}
/* A card on its way in heads for the room that is left. */
function aside() { for (const d of dives) if (!d.done) { d.view = fit(d.n); d.to = rectOf(d.n, d.view); } dirty(); }
function shutSide() { act = null; listing = routing = false; choose(null); aside(); }
function showIn(n) {
  if (listed(n)) return shutSide(); if (act) remember();
  listing = routing = false; if (n === root) overview(); else choose(n); aside();
}
/* The button at the top: the card you were just on, or else the place you are in. */
function side() { if (act && act.real) return runCard(); if (!$('panel').hidden && !listing && !routing) return shutSide(); const g = glance; showIn(g && performance.now() - g.t < 4000 ? g.n : listing && sel || trailKey || root); }
/* A name that slid under a resting pointer is not yet something you point at. */
const chosen = (x, y) => !rested || Math.hypot(x - rested[0], y - rested[1]) > 7 ? (rested = null, true) : false;
function under(px, py) {
  const still = onSketch() && stillUnder(px, py); if (still) return still;
  const e = live();
  if (e) { const q = diveRect(e); if (hits2(q, px, py)) { const s = spots.findLast(s => s.of === e.n && s.dive === e && hits2(s, px, py)); if (s && Math.hypot(px - e.at[0], py - e.at[1]) > 10) return s.side ? {n: e.n, side: s, dive: e} : {n: e.n, row: s.n, box: s, dive: e}; return within(e, () => opened(e.n) > .5 ? {...dig(e.n, px, py), dive: e} : {n: e.n, dive: e}); }
    /* As long as a card is on its way, what lies behind it cannot be reached. */
    return {n: e.n.parent || root, open: true, behind: e}; }
  /* A card that moved up from the edge is still the one you point at from its own tile. Once it has grown, nothing behind it can be reached. */
  const over = lens && lens.grow > .3 && (hits2(spot(lens), px, py) || hits2(standsAt(lens), px, py));
  if (over && lens.grow < 1) { const v = lens.grow; lens.grow = 0; const own = hits2(spot(lens), px, py), u = own ? null : dig(root, px, py); lens.grow = v; if (u && !u.open && u.n !== lens) return u; }
  const s = spots.findLast(s => !s.dive && hits2(s, px, py)); if (s && s.side) { if (!over || s.of === lens) return {n: s.of, side: s}; } else if (s && (over ? s.of === lens && chosen(px, py) : true)) return {n: s.of, row: s.n, box: s};
  if (over) return {n: lens};
  const u = dig(root, px, py), arrow = u.n === root && root.bands ? arrowAt(px, py) : null; if (arrow) return {n: root, open: true, arrow}; if ((u.open || u.n === root) && !u.link) { const wire = wireAt(px, py) || restAt(px, py); if (wire) return {n: u.n, open: true, wire}; } return u;
}
function dig(n, px, py) {
  const x = (px - W / 2) / k + cx, y = (py - H / 2) / k + cy;
  for (;;) { const door = within1(n), c = door && x >= door.x && x <= door.x + door.w && y >= door.y && y <= door.y + door.h ? door : (door ? n.kids : n.all).find(c => opened(c) > .5 ? x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h : hits2(spot(c), px, py)); if (!c) break; n = c; if (opened(n) <= .5) return {n}; }
  if (n.code) {
    const e = n.em, lx = (x - n.x - n.fx) / e, ly = (y - n.y - n.head) / e - 1, c = Math.floor(lx / n.colw), i = Math.floor(ly / LH), col = (lx - c * n.colw - GUT) / CW, at = c >= 0 && i >= 0 && i < n.per ? rowAt(n, c * n.per + i) : null;
    if (e * k > 4.6 && at && at[2] === n) { const r = lineRuns(n, at[0]).find(r => r[3] && col >= r[0] - .4 && col <= r[0] + r[1].length + .4); if (r) return {n, open: true, link: r[3]}; }
  }
  return {n, open: true};
}

/* ---- Where you are ---- */
let trailKey = null, taught = false, shownIn = false, teaching = false, hintOver = null;
const quiet = () => { if (!teaching) $('hint').style.opacity = 0; };
/* The first time a type is open, say how to go on. */
function teach(n) {
  if (group(n) === 'function') taught = true; if (n.ents && !shownIn) { shownIn = teaching = true; $('hint').textContent = 'Point at ' + anA(unitOf(n)) + ' for its links, zoom for its fields and the code that uses it'; $('hint').style.opacity = 1; const over = () => { if (hintOver !== over) return; hintOver = null; teaching = false; quiet(); }; hintOver = over; setTimeout(over, 6000); return; } if (hintOver) hintOver(); const t = !taught && !n.store && group(n) === 'type' && n.kids.some(c => group(c) === 'function'); if (t === teaching) return; teaching = t;
  if (t) $('hint').textContent = 'Point at a method and zoom in to open it'; $('hint').style.opacity = t ? 1 : 0;
}
const LEVELS = ['Project', 'Folder', 'File', 'Type', 'Code'];
function chrome() {
  let n = current();
  const e = live(); if (hintOver && e && e.n.store) hintOver(); if (e && e.t > .7) n = e.n; else if (e && e.out) n = e.n.parent;
  atPlace(n, !!fly); knob();
  if (n !== trailKey) {
    trailKey = n; teach(n); bar(n); const db = n.store || isSys(n) && n; for (const e of document.querySelectorAll('#key .dm')) e.hidden = !db || !db.ents; for (const e of document.querySelectorAll('#key .cm')) e.hidden = !!db && !!db.ents; trailDraw(n);
    const at = n === root ? 0 : isSys(n) ? 1 : n.twin ? db.ents ? 4 : db.grid ? 3 : 2 : n.store ? n.kind === 'folder' ? 1 : n.ent || n.deed ? 2 : 3 : n.code ? 4 : n.kind === 'folder' ? 1 : n.kind === 'file' ? 2 : 3;
    $('depth').textContent = ''; (db && db.ents ? ['Project', 'Database', upper(unitOf(n)), 'Field', 'Code'] : db ? ['Project', SYS[db.type].one, ...(db.grid && upper(db.unit) !== SYS[db.type].one ? [upper(db.unit)] : db.grid ? ['One ' + db.unit] : []), 'Code'] : LEVELS).forEach((l, i) => $('depth').append(el('span', {textContent: l, className: i === at ? 'on' : ''})));
  }
  /* Told from the place you are in: 100% is all of it on the screen. Told from the whole project, a deep one would read millions of percent. */
  /* A sketch grows while you draw, so there it is told from its parts: 100% is a part at its normal size, and a new part changes nothing. */
  const unit = isSketch(n.inflow || {}) && n.lvl && n.lvl.tracks && n.lvl.tracks.unit; $('pct').textContent = Math.round(100 * (unit ? unit * k / 172 : k / fitAll(n).k)) + '%'; $('pct').title = unit ? 'How large the parts are shown. At 100% they have their normal size' : 'How large this place is shown. At 100% all of it fits the screen';
}
function whole(from) { remember(); hot = null; if (wide() && !$('panel').hidden) overview(); else choose(null); moveTo(from ? fit(root, 0, mid(from)) : fitAll(root)); }

/* ---- Details ---- */
const KIND = {folder: 'Folder', file: 'File', class: 'Class', interface: 'Interface', enum: 'Enum', module: 'Module', type: 'Type', function: 'Function', method: 'Method', block: 'Code', variable: 'Variable', docs: 'Docs', project: 'Project'};
const kindName = n => n.kind === 'system' ? SYS[n.type].one : kindOf(n);
const kindOf = n => n.layer ? 'Layer' : ofTime(n.part) ? timeKind(n.part) + (n.part.idea ? ', not proven' : '') : n.part && n.part.idea ? ideaKind(n.part) + ', no code yet' : n.inflow && isStates(n.inflow) && n.part ? 'States' : n.msg !== undefined ? 'Message ' + (n.msg + 1) : n.nativeKind === 'logic' ? LOGIC[n.part.kind][0] : n.part && n.part.ids.length === 1 && n.kind !== 'folder' ? (n.nativeKind === 'table' ? 'Table' : KIND[n.kind] || 'Item') + ' · ' + n.name : n.svc ? n.svc.kind === 'app' ? 'App' : 'Service' : n.nativeKind && n.nativeKind !== 'declaration' ? n.nativeKind[0].toUpperCase() + n.nativeKind.slice(1) : n.unfinished && n.kind === 'class' ? 'Abstract class' : KIND[n.kind] || 'Item';
/* Of several methods with one name, which: area(int). */
const withTakes = n => n.takes === undefined ? n.name : n.name + '(' + n.takes + ')', exactName = n => n.takes === undefined ? title(n) : title(n) + '(' + n.takes + ')';
const title = n => n.mono ? n.name + ' ' + n.sub : n.part ? n.part.name : n.parent && n.parent.part && /^(part|state|event)$/.test(n.parent.nativeKind) && n.kind === 'method' ? nameIn(realId(n)) : n.twin ? title(n.twin) : n.lib ? n.name : n.step ? n.step.type === 'start' ? n.parent.name : n.name : (n.kind === 'method' || n.kind === 'variable') && n.parent && !/file|folder|module/.test(n.parent.kind) ? n.parent.name.replace(/^(impl|extension) (.* for )?/, '') + '.' + n.name : n.name;
const where = n => n.kind === 'folder' || n.kind === 'file' ? plainPath(n.path) : plainPath(n.path) + (n.range ? ', line ' + n.range.startLine : '');
const closer = () => { const b = el('button', {className: 'x', ariaLabel: 'Close details', title: 'Close (D)', onclick: () => { shutSide(); cv.focus({preventScroll: true}); }}); b.append($('shut').firstElementChild.cloneNode(true)); return b; };
const TESTS = /(^|[\/_.-])(tests?|specs?|__tests__|testing|examples?|benchmarks?|docs?|samples?)([\/_.-]|$)|Tests?(\/|\.\w+$)/;
/* A folder called spec can also hold the written specification: then no file in it is called a spec. Rust keeps tests in the file they test. */
let specsOf = null, specsAre = true;
const isTest = n => {
  if (specsOf !== root) { specsOf = root; specsAre = nodes.some(f => f.kind === 'file' && /(^|\/)specs?\/(.*\/)?[^\/]*([._-]spec|Spec)\.\w+$/.test(f.path)); }
  if (n.testy === undefined) { let m = n; while (m && !(m.kind === 'module' && /^tests?$/.test(m.name))) m = m.parent; n.testy = !!m || TESTS.test(specsAre ? n.path : n.path.replace(/(^|\/)specs?(?=\/|$)/g, '$1')); }
  return n.testy;
};
/* Made to stand in for the real thing, or to try it out: fine to read, but not where a program starts. */
const standsIn = n => /^(Fake|Mock|Stub|Dummy|InMemory|fake|mock|stub)(?![a-z])/.test(title(n)) || /(^|\/)(checks?|fixtures?|testdata|mocks?|fakes?|once)\//.test(n.path) || /(^|\/)(fake|mock|stub|in_memory|in-memory)[^\/]*$/.test(n.path);
/* Red marks what is used the most here. Only when that is a lot, or a good part of a small project, does a change reach far. */
const reachesFar = n => n.fanin >= 10 || n.fanin >= 5 && n.fanin * 4 >= nodes.filter(m => m.ent ? n.ent : m.kind === 'file' && !n.ent).length;
const head = (n, name, about, note) => { act = null; listing = routing = false; const p = $('panel'); p.hidden = false; p.setAttribute('aria-label', 'Details'); sideState(); p.textContent = ''; p.className = n.hub ? 'hub' : ''; p.style.removeProperty('--mark'); document.body.classList.add('open'); const top = el('div', {className: 'top'}, el('div', {className: 'kind'}, el('b', {textContent: kindName(n)}), ' ' + note), el('h2', {textContent: name})), body = el('div', {className: 'body'}); if (about) top.append(el('p', {textContent: about})); p.append(top, closer(), body); return {top, body}; };
const part = (body, name, note, ...kids) => { const s = el('section', {}, el('h3', {className: 'cap'}, name, el('span', {textContent: note || ''})), ...kids); body.append(s); return s; };
const meter = (name, share, value, cls = '') => { const m = el('div', {className: 'meter ' + cls}, el('span', {textContent: name, title: name}), el('i'), el('span', {textContent: value})); m.style.setProperty('--v', clamp(share, 0, 1) * 100 + '%'); return m; };
const fileOf = n => { while (n && n.kind !== 'file') n = n.parent; return n; };
let begin = null;
function starts() {
  if (begin && begin.of === root) return begin.list; const files = nodes.filter(n => n.kind === 'file' && !isTest(n) && !standsIn(n)), score = new Map();
  for (const f of files) { const {out, into} = ends(f), o = new Set([...out.values()].map(v => fileOf(v.n))), i = new Set([...into.values()].map(v => fileOf(v.n)).filter(x => x && !isTest(x))); score.set(f, o.size - 3 * i.size + (/^(__main__|main|index|app|cli|server|program|application|core)\.\w+$/i.test(f.name) ? 4 : 0) - (o.size ? 0 : 99)); }
  begin = {of: root, list: files.filter(f => score.get(f) > 0).sort((a, b) => score.get(b) - score.get(a)).slice(0, 4)}; return begin.list;
}
const row = (n, name, note, lead) => { const b = el('button', {className: 'row' + (n.hub ? ' hub' : ''), onclick: () => go(n)}, el('b', {}, ...(lead ? [el('i', {textContent: lead})] : []), name), el('span', {textContent: note})); return b; };
function waysIn(body, most) { const ways = entries().slice(0, most); if (ways.length) part(body, 'Play a scenario', '', el('div', {className: 'rows'}, ...ways.map(n => { const b = row(n, title(n), (outside(n) ? 'Runs for ' + outside(n) + '. ' : '') + 'Can set off ' + (reaches(n) >= 399 ? 'over 400 parts' : words(reaches(n), 'part')) + ', ' + n.path); b.classList.add('go'); b.onclick = () => follow(n); return b; }))); }
/* The button at the top: where to begin, whatever the size of the window. */
function showWays() { sel = hot = null; const {top, body} = head(root, 'Follow an action', 'Pick a start and the steps it sets off play on the map, one after another.', ''); top.querySelector('.kind').remove(); waysIn(body, 5); body.querySelector('h3').textContent = 'Good places to start'; body.append(el('section', {}, el('p', {className: 'note', textContent: 'Or find any other function, open it and choose "Follow it".'}))); body.querySelector('.row').focus({preventScroll: true}); dirty(); }
/* For someone who has never seen this code: what it is, where to begin, what everything leans on. */
function overview() {
  if (mask && !listing) return maskPanel(root);
  for (const e of document.querySelectorAll('#key .sf')) e.hidden = !nodes.some(n => n.flow); for (const e of document.querySelectorAll('#key .sv')) e.hidden = !nodes.some(n => n.svc);
  if (listing) { sel = null; listMark(); return dirty(); } if (routing) { sel = null; return dirty(); }
  sel = null; const langs = Object.entries(languagesNow()), sum = langs.reduce((s, l) => s + l[1], 0) || 1, {body} = head(root, root.name, root.summary ? root.about : '', root.stats + (hiddenParts.length ? ', without tests' : ''));
  explainPart(body, root); if (storiesHere().length) taleRows(body, 'Let a story show you round', storiesHere()); if (answersHere().length) taleRows(body, 'Questions with an answer', answersHere()); waysIn(body, 4); savesPart(body); reportPart(body);
  const first = starts(); if (first.length) part(body, 'Try starting here', '', el('div', {className: 'rows'}, ...first.map(f => row(f, f.name, f.path + ', ' + words(f.loc, 'line')))));
  const used = nodes.filter(n => !['project', 'folder', 'file', 'block', 'docs', 'variable'].includes(n.kind) && !isTest(n) && n.fanin > 1).sort((a, b) => b.fanin - a.fanin).slice(0, 6);
  if (used.length) part(body, 'Used the most', 'files', ...used.map(n => { const m = meter(exactName(n), n.fanin / used[0].fanin, n.fanin, 'hot'), b = el('button', {className: m.className, onclick: () => go(n)}, ...m.childNodes); b.style.cssText = m.style.cssText + ';width:100%;min-height:27px'; if (n.hub) b.style.setProperty('--mark', 'var(--red)'); return b; }));
  if (langs.length) part(body, 'Written in', 'share of lines', ...langs.slice(0, 5).map(([n, c], i) => meter(n, c / sum, (c / sum < .01 ? '<1' : Math.round(100 * c / sum)) + '%', i ? '' : 'max')));
  dirty();
}
function radar(n) {
  const at = (i, r) => { const t = -Math.PI / 2 + i * Math.PI * .4; return [56 + 46 * r * Math.cos(t), 57 + 46 * r * Math.sin(t)]; }, poly = f => AXES.map((_, i) => at(i, f(i)).map(v => v.toFixed(1)).join(',')).join(' '), v = i => Math.max(.04, n.level[i]);
  const box = el('div'); box.innerHTML = `<svg viewBox="0 0 112 112" aria-hidden="true"><polygon points="${poly(() => 1)}"/><polygon points="${poly(() => .5)}"/><polygon class="v" points="${poly(v)}"/>${AXES.map((_, i) => { const p = at(i, v(i)); return `<circle cx="${p[0]}" cy="${p[1]}" r="1.8"/>`; }).join('')}</svg>`;
  return el('div', {className: 'radar'}, box.firstElementChild, el('div', {}, ...AXES.map((a, i) => meter(a, n.level[i], short(n.raw[i]), i === n.peak ? 'max' : ''))));
}
/* The outcome that leads from one step of a Salesforce flow to another. */
const branch = (n, t, dir) => (dir ? n.ins : n.outs).filter(e => e.kind === 'next' && (dir ? e.a : e.b) === t).flatMap(e => e.sites.map(s => s.label)).filter(Boolean).join(', ') || t.nativeKind;
function choose(n) {
  if (n === root) n = null; if (n && n.card && !act && !listing) return layerPage(n); sel = n; act = null; dirty(); if (routing) { sel = null; return; } if (listing && !(n && n.kind === 'system')) return listMark(); if (!n) { $('panel').hidden = true; document.body.classList.remove('open'); return; }
  if (n.inflow && mask) return maskPanel(n); if (n.kind === 'system') return chooseSys(n); if (n.twin) { const keep = n; if (!N.has(n.twin.id)) return; n = n.twin; sel = keep; } else if (n.store) return chooseModel(n);
  const {top, body} = head(n, title(n), n.about, n.kind === 'folder' ? n.path : where(n)), acts = el('div', {className: 'acts'}, el('button', {textContent: 'Go to it', onclick: () => go(n)})); if (!isGone(n) && follows(n)) acts.prepend(el('button', {textContent: 'Read its steps', title: 'Play the steps this sets off, one after another, read from the code: nothing runs', onclick: () => follow(n)})); if (!isGone(n) && runnable(n) && runLive()) acts.append(el('button', {textContent: 'Build a scenario', title: 'A scenario for this function alone: fill in its values in a form, run it for real, and replay what it did', onclick: () => ownFor(n)})); if (canEdit(n)) acts.append(el('button', {textContent: 'Edit', title: 'Change this code in its card (E). You see the change before it is saved', onclick: () => editOpen(n)})); if (!isGone(n)) acts.append(routeButton(n)); if (mask) acts.append(el('button', {textContent: 'On the whole map', title: 'Close the flow and go to this code among all the rest', onclick: () => maskClose(n)}), el('button', {textContent: 'Back to the flow', onclick: () => { maskPanel(); toFlow(); }}));
  if (n.flow && n.kids.some(c => c.step) && !isGone(n)) acts.prepend(el('button', {textContent: 'Read its steps', title: 'Play the steps of this flow, one after another: nothing runs', onclick: () => follow(chartOf(n).start)}));
  if (n.range) { const b = el('button', {textContent: 'Copy code'}); b.onclick = () => navigator.clipboard.writeText(rawSet(n.path).slice(n.range.startLine - 1, n.range.endLine).join('\n')).then(() => b.textContent = 'Copied', () => b.textContent = 'Copying was blocked'); acts.append(b); }
  top.append(acts);
  if (n.part && n.part.idea) { top.querySelector('.acts').remove(); return sketchPart(n, body, top); }
  if (n.hub) top.append(el('p', {textContent: words(n.fanin, 'file depends', 'files depend') + ' on this.' + (reachesFar(n) ? ' Changes here reach far.' : '')}));
  explainPart(body, n); changePart(body, n); if (n.says && n.says.length) part(body, n.flow ? 'About this flow' : n.svc ? 'About this ' + kindOf(n).toLowerCase() : n.step ? 'What it does' : 'What it says', '', el('dl', {className: 'doc1'}, ...n.says.flatMap(([a, b]) => [el('dt', {textContent: a}), el('dd', {textContent: b})]))); savedBy(body, n); modelPart(body, n); sysParts(body, n);
  accessPart(body, n); usedPart(body, n);
  if (!/block|docs|variable/.test(n.kind) && !isXml(n) && !madeUp(n)) part(body, 'Compared with other ' + ({folder: 'folders', file: 'files', type: 'types', function: 'functions'}[group(n)] || 'parts'), '', radar(n));
  if (n.signature && n.kind !== 'folder') part(body, n.kind === 'variable' ? 'Defined as' : 'Signature', '', el('pre', {textContent: n.signature}));
  const big = biggest(n).slice(0, 5); if (big.length && !n.flow) part(body, 'Biggest parts', 'share of lines', ...big.map((c, i) => meter(withTakes(c), c.loc / (n.loc || 1), Math.round(100 * c.loc / (n.loc || 1)) + '%', 'hot')));
  if (madeUp(n)) return;
  const {out, into} = ends(n), whole = n.kind === 'file' || n.kind === 'folder';
  for (const [name, set, dir] of [['Uses', out, 0], ['Used by', into, 1]]) {
    const by = new Map();
    for (const v of set.values()) {
      let t = v.n; if (whole) while (t.parent && t.kind !== 'file') t = t.parent; else if (t.kind === 'block' && /^(Imports|Definition)$/.test(t.name)) t = t.parent;
      const r = by.get(t) || {t, count: 0, sure: false, kinds: new Map(), fresh: true}; r.fresh = r.fresh && v.edges.every(e => e.fresh); r.count += v.count; r.sure = r.sure || v.sure; for (const [a, b] of v.kinds) r.kinds.set(a, (r.kinds.get(a) || 0) + b); by.set(t, r);
    }
    const rows = [...by.values()].sort((a, b) => ORDER.findIndex(x => a.kinds.has(x)) - ORDER.findIndex(x => b.kinds.has(x)) || b.count - a.count); if (!rows.length) continue;
    const add = r => row(r.t, r.t.step && r.t.parent === n.parent ? r.t.name : exactName(r.t), (whole ? r.t.path + ', ' + words(r.count, 'link') : r.t.step && r.t.parent === n.parent ? branch(n, r.t, dir) : where(r.t)) + (r.sure ? '' : ', best guess') + (r.fresh && M.changes ? ', new link' : ''), (dir ? '← ' : '→ ') + verbTo(n, r.t, r.kinds, dir)), slot = el('div', {className: 'rows'}); slot.append(...rows.slice(0, 6).map(add));
    const s = part(body, name, rows.length + '', slot); if (rows.length > 6) s.append(el('button', {className: 'more', textContent: 'Show ' + (rows.length - 6) + ' more', onclick: e => { slot.append(...rows.slice(6).map(add)); e.target.remove(); }}));
  }
  lostPart(body, n);
  if (!out.size && !into.size && n.kind !== 'docs') body.append(el('section', {}, el('p', {className: 'note', textContent: 'No links to other parts were found.'})));
}

