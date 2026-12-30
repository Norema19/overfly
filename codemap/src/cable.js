/* ---- Inside a wire. A wire is a place you can zoom into, like a part. It is a bundle: zoomed in on, it spreads into a few
   wires, and each of those is a bundle again, along the way the code is built: folder, file, type, method. At every level the card
   shows one band and only that: the wires of the bundle you are in, over its whole height. A wire that is not a
   bundle any more is one place in the code, and opens into what passes there: the line that sends it, each value on a strand of
   its own, and the code that takes it. A run that was recorded puts its real values on the strands.
   Nothing is guessed here that the wire itself does not say: it is all read by reading() in flow.js. ---- */
let cable = null, resters = [];
const CABLE = {head: 54, row: 46, wide: 760, most: 8};
const unwired = () => !lit() && !act && !mask && !hand && !tale && !routeWay() && !picking;

onTone.push(() => { cable = null; });      /* it keeps the colors it opened with */

/* ---- Which wire: also the quiet ones that are always there, when no part is lit ---- */
/* Called for every quiet wire as it is drawn. */
function restSeen(n, link, way) { if (!pretend && !(link.p && link.p.gone)) resters.push({n, link, way}); }
function nearWay(way, x, y) {
  let d = 1e9; for (const p of way) { const dx = p[6] - p[0], dy = p[7] - p[1], t = clamp(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = p[0] + dx * t, py = p[1] + dy * t, e = Math.hypot(px - x, py - y); if (e < d) { d = e; nearWay.at = [px, py]; } } return d;
}
/* Wires that share their way at this point are one wire here, and open together. */
function restAt(x, y) {
  if (!unwired()) return null; let best = null, bd = 6, at = null; for (const r of resters) { const d = nearWay(r.way, x, y); if (d < bd) { bd = d; best = r; at = nearWay.at; } }
  if (!best) return null; const all = resters.filter(r => r.n === best.n && r.link.net === best.link.net && nearWay(r.way, ...at) < 1.5).sort((a, b) => (b.link.p.count || 0) - (a.link.p.count || 0)), key = all.map(r => r.link.a.seq + '-' + r.link.b.seq).join(); if (restAt.key === key && restAt.of === nodes) { restAt.wire.ways = all.map(r => r.way); return restAt.wire; }
  const list = all.map(r => r.link.p.tile ? sysWire(r.link.p) : pairWire(r.link.a, r.link.b, r.link.p)).filter(Boolean); if (!list.length) return null;
  restAt.key = key; restAt.of = nodes; return restAt.wire = {...list[0], all: list, rest: true, ways: all.map(r => r.way)};
}
const sysWire = l => ({from: l.part, to: l.tile, flow: sysFlow(l, l.part), C: hueOf(l.type)});
function pairWire(a, b, p) {
  if (p.wire) return p.wire; const edges = [[], []]; (function walk(m) { for (const e of m.outs) if (inside(e.b, b)) edges[0].push(e); for (const e of m.ins) if (inside(e.a, b)) edges[1].push(e); m.kids.forEach(walk); })(a);
  return p.wire = edges[0].length + edges[1].length ? {from: a, to: b, flow: trips({}, b, {edges})} : null;
}

/* ---- What it is made of ---- */
/* The calls of a recorded run that went through this place in the code. */
function ranThrough(r) {
  if (r.t || r.r.kind !== 'calls') return []; const to = maker(r.b) || r.b, out = [];
  for (const run of M.runs || []) {
    if (run.read || !run.events || !run.events.length || !run.calls && run.events.length > 150000) continue; if (!run.calls) { const was = R; try { readRun(run); } catch { run.calls = []; } R = was; }
    for (const c of run.calls) { if (c.n !== to && c.n !== r.b || !c.up || c.mod || c.again) continue; let i = c.m0 - 1; while (i >= 0 && run.moments[i].c !== c.up) i--; if (i >= 0 && (c.up.n === r.a || inside(c.up.n, r.a)) && run.moments[i].line === r.line) out.push(c); if (out.length > 200) return out; }
  } return out;
}
const runSaid = (run, f) => { const was = R; R = run; try { return f(); } finally { R = was; } };
/* The tree of bundles. What is used leads: its folder, file and type, then the thing itself. When many use one thing, that wire
   splits along the code that uses it. No bundle has more than a few wires, so there is never a long list to scroll through. */
function cableTree(ws) {
  const left = ws.left, up = (n, stop) => { const out = []; for (; n && n.parent && !stop.has(n); n = n.parent) out.unshift(n); return out; }, places = [], ends = new Set(ws.flatMap(v => [v.from, v.to])), hold = new Set(); for (const n of ends) for (let p = n; p; p = p.parent) hold.add(p); if (ends.size < 3) for (const n of ends) hold.delete(n);
  /* `way` is where a place hangs in the tree: [key, name, part]. */
  const add = (p, name, hue, way) => places.push(Object.assign(p, {kind: 'place', kids: [], hue, name, way})), along2 = (n, stop) => up(n, stop).map(m => ['n' + m.seq, title(m), m]);
  for (const w of ws) {
    if (w.flow.sys) {
      const tile = w.flow.sys.tile, into = tile.side === 'in'; for (const t of w.flow.sys.items) {
        const name = (doing(t) + ' ' + about2(t)).trim(), a = into ? tile : t.n, b = into ? t.n : tile, e = t.ent && tableOf.get(t.ent), plain = about2(t).replace(/[?#].*/, ''), code = {t, a, b, code: t.n, line: t.lines && t.lines[0] || t.n.range && t.n.range.startLine || 0, sure: !t.guess, flip: left(a, b)};
        add(code, name, hueOf(tile.type), into ? [...along2(t.n, hold), ['r' + name, name, tile]] : [...(ws.length > 1 && new Set(ws.map(v => v.to)).size > 1 ? [['t' + tile.seq, tile.name, tile]] : []), e || plain ? ['e' + (e ? e.name : plain), e ? e.name : plain, tile] : null, ['r' + name, name, tile]].filter(Boolean));
      } continue;
    }
    const list = allRead(w.flow).list, real = list.filter(r => r.kind !== 'imports');
    for (const r of real.length ? real : list) { const [a, b] = r.dir ? [w.to, w.from] : [w.from, w.to]; add({r, a: r.e.a, b: r.e.b, line: r.line, sure: r.sure, flip: left(a, b)}, title(r.e.b), r.kind === 'calls' ? P.hue : r.kind === 'extends' ? P.soft : P.back, [...along2(r.e.b, hold), [(r.kind === 'calls' ? 'c' : r.kind === 'extends' ? 'x' : 'v') + r.e.b.seq, title(r.e.b), r.e.b]]); }
  }
  const seen = new Set(), few = (list, most) => { const m = new Map(); for (const p of list) { const key = most(p); if (!m.has(key)) m.set(key, []); m.get(key).push(p); } return m; }, node = (name, kids, extra) => ({kind: 'group', name, kids, hue: kids[0].hue, b: kids[0].b, flip: kids[0].flip, sure: kids.some(k => k.sure), ...extra});
  const own = places.filter(p => { const key = [p.a.seq, p.b.seq, p.line, p.name, p.r ? p.r.site.startCol : ''].join(' '); return !seen.has(key) && seen.add(key); });
  const count = n => n.kids.length ? n.kids.reduce((s, k) => s + count(k), 0) : 1, big = (a, b) => rankOf(a) - rankOf(b) || count(b) - count(a);
  /* Bundles of one are that one. */
  const split = (list, at, name, extra) => { const kids = [...few(list, p => p.way[at] ? p.way[at][0] : '')].map(([, ps]) => ps[0].way.length > at + 1 ? split(ps, at + 1, ps[0].way[at][1]) : uses(ps)); return kids.length === 1 ? kids[0] : node(name, limit(kids.sort(big)), extra); };
  /* One thing, used in several places. */
  const uses = ps => { ps.sort((a, b) => (a.a.path || '') < (b.a.path || '') ? -1 : (a.a.path || '') > (b.a.path || '') ? 1 : a.line - b.line); if (ps.length === 1) return ps[0]; if (ps.length <= CABLE.most) return node(ps[0].name, ps, {kind: 'lane'}); const code = p => p.t ? p.t.n : p.a, ways = new Map(ps.map(p => [p, along2(code(p), hold)]));
    const go = (list, at) => { const by = few(list, p => ways.get(p)[at] ? ways.get(p)[at][0] : ''); if (by.size === 1 && ways.get(list[0])[at]) return go(list, at + 1); if (by.size === 1) return limit(list); return limit([...by.values()].map(l => { if (l.length === 1) return l[0]; const kids = ways.get(l[0])[at] ? go(l, at + 1) : limit(l); let n = null; for (let i = at; ways.get(l[0])[i] && l.every(p => ways.get(p)[i] && ways.get(p)[i][0] === ways.get(l[0])[i][0]); i++) n = ways.get(l[0])[i]; return node(ps[0].name, kids, {kind: 'lane', from: n ? n[1] : null}); }).sort(big)); }; return node(ps[0].name, go(ps, 0), {kind: 'lane'}); };
  /* The most used stand by themselves, the others go together: first as one, and that one in stretches of the alphabet. */
  const limit = kids => { if (kids.length <= CABLE.most) return kids; const some = kids.slice(0, CABLE.most - 1), rest = kids.slice(CABLE.most - 1); return [...some, node(rest.length + ' more', chunks(rest), {rest: true})]; };
  const nameOf = n => n.kind === 'group' || n.kids.length && !n.from ? n.name : n.from || senderOf(n), chunks = list => { if (list.length <= CABLE.most) return list; const l = [...list].sort((a, b) => nameOf(a).localeCompare(nameOf(b))), size = Math.max(3, Math.ceil(l.length / (CABLE.most - 1))), out = []; for (let i = 0; i < l.length; i += size) { const g = l.slice(i, i + size); out.push(g.length === 1 ? g[0] : node(nameOf(g[0]) + ' … ' + nameOf(g[g.length - 1]), chunks(g), {rest: true})); } return out; };
  const sides = [...few(own, p => p.flip).values()].map(l => split(l, 0, '')), kids = sides.length === 1 ? sides[0].kids.length ? sides[0].kids : [sides[0]] : sides.flatMap(n => sides.length < 2 || !n.kids.length || n.kind === 'lane' ? [n] : n.kids.length + 1 <= CABLE.most / 2 ? n.kids : [Object.assign(n, {name: n.name || 'uses ' + (n.flip ? ws[0].from : ws[0].to).name})]);
  /* A thicker bundle gets more room, but never so much that the thin ones cannot be read. */
  const all = {kind: 'all', w: 1, kids: limit(kids)}; (function weigh(n) { n.kids.forEach(weigh); n.w = 1 + Math.log2(count(n)) * .25; })(all); return all;
}
const rankOf = l => { const p = placesIn(l)[0], r = p.r; if (l.kids.length > 0 && l.kind === 'group') return 0; return !r || r.kind === 'calls' || group(l.b) === 'function' ? 0 : r.kind === 'extends' ? 1 : 2; };
const placesIn = n => n.kids.length ? n.kids.flatMap(placesIn) : [n], nameAt = n => isSys(n) ? n.name : title(n);

/* ---- Opening, zooming, closing ---- */
/* `flow` may still be reading: a wire with hundreds of places is read to its end here, once. */
function cableOpen(w, x, y) {
  const ws = (w.all || [w]).filter(v => v.flow.sys ? v.flow.sys.items.length : allRead(v.flow).list.length); if (!ws.length) return false; const mid = n => { const q = boxNow(n); return q.x + q.w / 2; };
  /* The one that stands left on the map stands left in here too. */
  ws.left = (a, b) => { const up = n => ws.flatMap(v => [v.from, v.to]).find(p => n === p || inside(n, p)) || n; return mid(up(a)) > mid(up(b)) + 1; };
  const tree = cableTree(ws), places = placesIn(tree), one = ws[0], flip = places[0].flip, ends = n => [...new Set(ws.map(n))], A = ends(v => v.from), B = ends(v => v.to), name = l => l.length === 1 ? nameAt(l[0]) : words(l.length, 'part'), swap = mid(A[0]) > mid(B[0]) + 1;
  cable = {w: one, tree, places, C: one.C || P.hue, L: name(swap ? B : A), Rt: name(swap ? A : B), flip, both: places.some(p => p.flip !== flip), at: [x, y], t: 0, to: 1, level: tree, k: null, z: 0, dir: 1, aim: null, moved: 0, since: 0, hold: 0, back: 0, past: 0, nodes, wires: w.ways || null, pts: w.pts, spots: [], mouse: null, total: ws.reduce((s, v) => s + v.flow.total, 0)};
  const calls = places.filter(p => p.r && p.r.kind === 'calls').length, more = ws.some(v => !v.flow.sys && v.flow.total > v.flow.list.length), ran = places.reduce((s, p) => s + (p.runs = ranThrough(p)).length, 0);
  const list = ws.flatMap(v => v.flow.sys ? [] : v.flow.list), names = places.some(p => p.r && p.r.kind !== 'imports') ? list.filter(r => r.kind === 'imports').length : 0;
  cable.say = [calls ? words(calls, 'call') : '', places.length - calls ? words(places.length - calls, places.some(p => p.t) ? 'use' : 'other use') : '', names ? words(names, 'import') : '', more ? 'the first of ' + words(cable.total, 'place') : '', ran ? words(ran, 'time') + ' in the recorded run' : ''].filter(Boolean).join(', ');
  if (tree.kids.length === 1) cable.lone = tree.kids[0];
  $('tip').hidden = true; $('said').textContent = 'Inside the line between ' + cable.L + ' and ' + cable.Rt + ': ' + cable.say; hot = null; overWire = null; peeked = null; settled(); if (typeof stepAt === 'function') stepAt(2); dirty(); return true;
}
function cableShut() { if (!cable) return; cable.to = 0; settled(); dirty(); }
/* The size a level has: the first one just enough for its lines, a bundle the whole free part of the screen, and a place in the code
   what its code and values need, around the point where you went in. */
function cableRect(c, n) {
  const m = room(), W1 = W - m.l - m.r, H1 = H - m.t - m.b, full = c.full = Math.max(60, H1 - CABLE.head), some = c.tree.kids.length, p = c.lone && n === c.tree ? c.lone : n.kids.length ? null : n, need = p && placeFit(c, p, W1, full), first = n === c.tree;
  const w = need ? need.w : first ? Math.min(W1, CABLE.wide) : W1, h = CABLE.head + (need ? need.h : first ? Math.min(full, Math.max(150, some * CABLE.row)) : full), at = first || !c.eye ? c.at : c.eye; return {x: clamp(at[0] - w / 2, m.l, W - m.r - w), y: clamp(at[1] - h / 2, m.t, H - m.b - h), w, h};
}
/* Its place now: between two levels, somewhere between the two. */
function cableBox(c = cable) {
  const a = cableRect(c, c.level); if (!c.k) return a; const b = cableRect(c, c.k), z = c.z; return {x: lerp(a.x, b.x, z), y: lerp(a.y, b.y, z), w: lerp(a.w, b.w, z), h: lerp(a.h, b.h, z)};
}
/* The bands of the level you are in: [wire, place on the screen, how much it is seen]. Together they fill the card, so there is never
   anything to scroll to. On the way into one of them (c.k, c.z from 0 to 1) that one grows to the whole height, and the others
   leave above and below, gone before they could be taken for a part of it. */
function cableRows(c, q) {
  const y0 = q.y + CABLE.head, h0 = q.h - CABLE.head, kids = c.level.kids; if (!kids.length) return [{n: c.level, y: y0, h: h0, seen: 1, open: 1}]; const sum = kids.reduce((s, k) => s + k.w, 0); let at = y0; const out = kids.map(n => { const h = h0 * n.w / sum, r = {n, y: at, h, seen: 1, open: 0}; at += h; return r; });
  const mine = c.k && out.find(r => r.n === c.k); if (!mine) return out; const {y, h} = mine, tall = h * (h0 / h) ** c.z, u = h0 - h < 1 ? c.z : (tall - h) / (h0 - h), top = lerp(y, y0, u);
  for (const r of out) if (r === mine) { r.y = top; r.h = tall; r.open = c.z; } else { r.y += r.y < y ? top - y : top + tall - y - h; r.seen = 1 - ease(.04, .45, c.z); } return out.filter(r => r.seen > 0);
}
const chainTo = (tree, n) => { const go = (m, path) => m === n ? [...path, m] : m.kids.reduce((r, k) => r || go(k, [...path, m]), null); return go(tree, []) || [n]; };
/* Where each wire of a bundle is drawn: [wire, its height on the screen in the middle, at its ends, the room it has]. They lie close
   together, and spread on the way into the bundle, to where each has its own band once you are inside. The bundles you are not going
   into stay closed, however much room they have, so all bands of a level show the same kind of thing. */
function strandsAt(r) {
  const {n, y, h} = r, mid = y + h / 2, sum = n.kids.reduce((s, k) => s + k.w, 0), grown = r.open, apart2 = ease(.12, 1, grown), ends2 = ease(.6, 1, grown); let at = y;
  return n.kids.map((k, i) => { const kh = h * k.w / sum, d = at + kh / 2 - mid, near2 = clamp((i - (n.kids.length - 1) / 2) * 2.2, -h * .3, h * .3); at += kh; return [k, mid + lerp(near2, d, apart2), mid + lerp(near2 * .35, d, ends2), kh]; });
}
const bandAt = (rows, y) => rows.find(r => y >= r.y && y < r.y + r.h) || rows.reduce((a, b) => Math.abs(b.y + b.h / 2 - y) < Math.abs(a.y + a.h / 2 - y) ? b : a);
const cableLevel = (c, n, k, z) => { c.level = n; c.k = k; c.z = z; if (!k) c.since = now; c.aim = null; };
/* `step` further in (or out, below 0), into the band at y. False when this is the end of the wire on that side. */
function cableZoom(c, step, y) {
  c.aim = null; if (!step) return true; c.dir = Math.sign(step); if (!c.k) {
    if (step > 0) { if (!c.level.kids.length) return false; c.k = bandAt(cableRows(c, cableBox(c)), y).n; c.z = 0; }
    else { const way = chainTo(c.tree, c.level); if (way.length < 2) return false; cableLevel(c, way[way.length - 2], c.level, 1); }
  }
  /* A band that has to grow more takes more zoom, but none is passed by accident. */
  const sum = c.level.kids.reduce((s, k) => s + k.w, 0); c.z += step / Math.max(1.1, Math.log(sum / c.k.w)); if (c.z >= 1) { cableLevel(c, c.k, null, 0); c.hold = now + 170; } else if (c.z <= 0) cableLevel(c, c.level, null, 0); return true;
}
/* It never stays half-way between two levels: when the zoom stops, it goes on to where it was going. */
function cableGlide(c, ms) {
  if (!c.k) return; if (c.aim === null) { if (now - c.moved < 130) return; c.aim = c.dir > 0 ? +(c.z > .08) : +(c.z > .92); }
  c.z = calm.matches ? c.aim : c.z + (c.aim - c.z) * (1 - Math.exp(-ms / 75)); if (Math.abs(c.z - c.aim) < .015) c.aim ? cableLevel(c, c.k, null, 0) : cableLevel(c, c.level, null, 0);
}
/* One step of the wheel. True when it was for the wire. */
function cableStep(step, x, y, near) {
  const c = cable; if (!c) { if (step <= 0 || near >= 1e9 || live() || act || mask || hand || k < fit(current()).k * .8) return false; const u = under(x, y); return !!u.wire && cableOpen(u.wire, x, y); }
  if (!c.to) return true; const q = cableBox(c); if (near >= 1e9) { x = q.x + q.w / 2; y = q.y + q.h / 2; } c.moved = now; if (c.level.kids.length) c.eye = [x, y]; dirty();
  if (step > 0) {
    /* A short stop at each level, so that you see it, also when the hand is still going. At a
       single place the zoom has to stop once before it goes on into the code. */
    c.back = 0; if (c.t < 1) return true; if (now < c.hold) { if (!c.level.kids.length) c.hold = now + 170; return true; } if (cableZoom(c, step * 1.3, y)) { c.past = 0; return true; }
    /* All the way in, the wire leads on into the code at the end you point at. */
    c.past += step; if (c.past > .35) cableOn(c, x, y); return true;
  }
  c.past = 0; if (cableZoom(c, step * 1.3, y)) { c.back = 0; return true; } c.back -= step; if (c.back > .06) cableShut(); return true;
}
function cableOn(c, x, y) { const q = cableBox(c), p = c.level; if (p.kids.length) return; const right2 = x > q.x + q.w / 2; cableGo(p, right2 === p.flip); }
/* To the code at one end: `sends` is the end that uses the other. */
function cableGo(p, sends) { cable = null; settled(); if (p.t) return p.t.n && (sends ? p.b !== p.t.n : p.a !== p.t.n) && isSys(sends ? p.a : p.b) ? go(p.t.n, p.line) : go(p.code, p.line); sends ? go(p.a, p.line) : go(p.b); }

/* ---- The pointer. In an open wire everything belongs to it. ---- */
function cableHover(x, y) { cable.mouse = [x, y]; const s = cable.spots.findLast(s => hits2(s, x, y)); cv.classList.toggle('wired', !!s && !s.zoom); cv.classList.toggle('hit', !!s && !!s.zoom); $('tip').hidden = true; if (hot) hot = null; dirty(); }
function cableClick(x, y) { const c = cable, s = c.spots.findLast(s => hits2(s, x, y)); if (s) return s.go(); if (!hits2(cableBox(c), x, y)) cableShut(); }
/* A click on a band goes into it, a click on a name at the top back to it. */
function cableTo(n) { const c = cable; if (c.k || !c.level.kids.includes(n)) return; if (c.mouse) c.eye = [...c.mouse]; c.k = n; c.z = calm.matches ? 1 : .001; c.dir = 1; c.aim = 1; dirty(); }
function cableUp(n) { const c = cable, way = chainTo(c.tree, c.k || c.level), k = way[way.indexOf(n) + 1]; if (!k) return; cableLevel(c, n, k, 1); c.dir = -1; c.aim = 0; dirty(); }
/* The band beside this one, on the same level. */
function cableNext(by) { const c = cable, way = chainTo(c.tree, c.level), l = way.length > 1 ? way[way.length - 2].kids : []; if (c.k || !l[l.indexOf(c.level) + by]) return; cableLevel(c, l[l.indexOf(c.level) + by], null, 0); dirty(); }
addEventListener('keydown', e => {
  if (!cable || $('dlg').open || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; let hit = true;
  if (e.key === 'Escape') cableShut(); else if (e.key === 'ArrowDown') cableNext(1); else if (e.key === 'ArrowUp') cableNext(-1); else hit = /^Arrow/.test(e.key); if (hit) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

/* ---- Drawing ---- */
function cableGlow() {
  const w = overWire; if (cable || !w || !w.ways || !w.rest) return; g.globalAlpha = .95; g.strokeStyle = w.C || P.hue; g.lineWidth = 2.6; g.beginPath(); w.ways.forEach(trace); g.stroke(); g.globalAlpha = 1;
}
function drawCable() {
  const c = cable; if (!c) return; if (c.nodes !== nodes || act || mask || hand || fly) { cable = null; return; }
  c.t = calm.matches ? c.to : clamp(c.t + (c.to ? step / 240 : -step / 180), 0, 1); if (c.t !== c.to) changing = true; if (!c.t && !c.to) { cable = null; if (mouse) setTimeout(() => { if (mouse && !cable) hover(...mouse); }); return; } if (c.t === 1) cableGlide(c, step); if (c.k) changing = true;
  const full = cableBox(c), e = ease(0, 1, c.t), [x0, y0] = c.at, q = {x: lerp(x0 - 34, full.x, e), y: lerp(y0 - 5, full.y, e), w: lerp(68, full.w, e), h: lerp(10, full.h, e)};
  g.globalAlpha = .78 * e; g.fillStyle = P.bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.strokeStyle = c.C; g.lineWidth = lerp(2.6, 5, e); g.beginPath(); if (c.wires) c.wires.forEach(trace); else if (c.pts) c.pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
  g.shadowColor = P.shade; g.shadowBlur = 36; g.fillStyle = P.card; g.fillRect(q.x, q.y, q.w, q.h); g.shadowBlur = 0; g.lineWidth = 1; g.strokeStyle = c.C; g.strokeRect(q.x, q.y, q.w, q.h); g.fillStyle = c.C; g.fillRect(q.x - .5, q.y - 1, q.w + 1, 2); corners(q.x, q.y, q.w, q.h, c.C);
  c.spots = []; const a = ease(.55, 1, c.t); if (a <= 0) return; g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); cableHead(c, full, a);
  g.beginPath(); g.rect(full.x, full.y + CABLE.head, full.w, full.h - CABLE.head); g.clip(); for (const r of cableRows(c, full)) if (r.y < full.y + full.h && r.y + r.h > full.y + CABLE.head) cableRowDraw(c, r, full, a * r.seen); g.restore();
  g.globalAlpha = 1; if (!calm.matches) moving = true;
}
function cableHead(c, q, a) {
  g.globalAlpha = a; const y = q.y + 19, x = q.x + 14, end = q.x + q.w - 12, button = (word, right, go) => { const w = textW(word, CODE) * 10.5 + 14, b = {x: right - w, y: y - 10, w, h: 20, go}, on = c.mouse && hits2(b, ...c.mouse); g.lineWidth = 1; g.strokeStyle = on ? P.hue : P.line; g.strokeRect(b.x, b.y, w, 20); g.fillStyle = on ? P.hue : P.soft; put(word, b.x + 7, y + .5, 10.5, CODE); c.spots.push(b); return b.x - 6; };
  let to = button('Close', end, cableShut); to = button('List', to, () => { const w = c.w; cable = null; showFlow(w); }); const free = to - x - 10, half = (free - 40) / 2;
  g.fillStyle = P.ink; const l = put(clipMid(c.L, BOLD, 15, half), x, y, 15, BOLD), ax = x + l + 10; g.strokeStyle = g.fillStyle = c.C; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ax, y); g.lineTo(ax + 22, y); g.stroke(); const head = (x, s) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6 * s, y - 3.6); g.lineTo(x - 6 * s, y + 3.6); g.fill(); }; if (c.both || !c.flip) head(ax + 24, 1); if (c.both || c.flip) head(ax - 2, -1);
  g.fillStyle = P.ink; put(clipMid(c.Rt, BOLD, 15, half), ax + 34, y, 15, BOLD); cableWay(c, x, y + 20, q.w - 28, a); g.fillStyle = P.line; g.fillRect(q.x, q.y + CABLE.head - 1, q.w, 1);
}
/* Below the two ends: the way to the band you are in, each step of it a way back, and what the band holds. */
function cableWay(c, x, y, w, a) {
  const way = chainTo(c.tree, c.k || c.level).slice(1); if (!way.length || c.lone) { g.fillStyle = P.soft; return put(c.say, x, y, 12, TEXT, w); } const last = way[way.length - 1], many = placesIn(last).length, tell = last.kids.length ? words(last.kids.length, 'wire') + (many > last.kids.length ? ', ' + words(many, 'place') : '') : 'one place', px = 12, room2 = w - textW(tell, TEXT) * px - 24;
  const steps = [['All', c.tree], ...way.map((n, i) => [wireName(i ? way[i - 1] : c.tree, n), n])], wide = l => l.reduce((s, [t]) => s + Math.min(textW(t, CODEB) * px, room2 * .6) + 22, 0); let show = steps; while (show.length > 2 && wide(show) > room2) show = [['…', steps[steps.length - (show.length - (show[0][0] === '…' ? 1 : 0))][1]], ...show.slice(show[0][0] === '…' ? 2 : 1)];
  let at = x; show.forEach(([name, n], i) => { const end = i === show.length - 1, b = {x: at - 4, y: y - 9, w: 0, h: 18, go: () => cableUp(n)}, seen = end && c.k ? ease(.05, .5, c.z) : 1, face = end ? CODEB : CODE, l = Math.min(textW(name, face) * px, room2 * .6); b.w = l + 8; const on = !end && c.mouse && hits2(b, ...c.mouse); if (!end) c.spots.push(b); g.globalAlpha = a * seen; if (i) { g.fillStyle = P.dim; put('›', at - 13, y, px, CODE); } g.fillStyle = on ? P.hue : end ? P.ink : P.soft; put(name, at, y, px, face, l + 1); at += l + 22; });
  g.globalAlpha = a * (c.k ? ease(.05, .5, c.z) : 1); g.fillStyle = P.dim; put(tell, at - 6, y, px, TEXT); g.globalAlpha = a;
}
/* What a place says in one line: what goes in, and what comes out. */
function cableText(p) {
  if (p.t) return [doing(p.t), through(p.t)]; const r = p.r; if (r.kind === 'calls') return [r.sends ? r.sends.length ? r.sends.join(', ') : 'nothing' : '…', returned(r)]; if (r.sets !== undefined) return [r.name + ' ' + r.op + ' ' + r.sets, '']; return ['', r.back];
}
const senderOf = n => { if (n.from) return n.from; const a = new Set(placesIn(n).map(p => p.a)), l = [...new Set([...a].map(nameAt))]; return l.length < 3 ? l.join(', ') : l[0] + ' + ' + (l.length - 1); };
const takenAs = n => { if (n.t) return about2(n.t); const r = n.kind !== 'group' && placesIn(n)[0].r; return n.name + (r && r.kind === 'calls' ? '()' : ''); };
/* What one wire of a bundle is called. Two of the same name also say where they are. */
const wireName = (n, k) => { if (n.kind !== 'lane') return k.t ? k.name : takenAs(k); const a = senderOf(k), p = placesIn(k)[0], at = (p.code || p.a).path; return !k.kids.length && at && n.kids.some(o => o !== k && senderOf(o) === a) ? a + '  ' + at.split('/').slice(-2).join('/') + (p.line ? ':' + p.line : '') : a; };
const lineIn = (y, x0, x1, hue, sure, weight) => { g.strokeStyle = hue; g.lineWidth = weight; g.setLineDash(sure ? [] : [4, 5]); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.setLineDash([]); }, headAt = (x, y, s, hue, r = 4) => { g.fillStyle = hue; g.beginPath(); g.moveTo(x, y); g.lineTo(x - s * r * 1.7, y - r); g.lineTo(x - s * r * 1.7, y + r); g.fill(); };
/* Text on a wire stands on ground of its own. */
const onWire = (s, mid, y, px, max, ink, seen = 1) => { s = clip(s, CODE, px, max); const w = textW(s, CODE) * px, a = g.globalAlpha; g.globalAlpha = a * Math.min(1, seen * 3); g.fillStyle = P.card; g.fillRect(mid - w / 2 - 5, y - px * .7, w + 10, px * 1.4); g.globalAlpha = a * seen; g.fillStyle = ink; put(s, mid - w / 2, y + .5, px, CODE); g.globalAlpha = a; };
function cableRowDraw(c, r, q, a) {
  const {n, y, h} = r, x = q.x + 14, end = q.x + q.w - 14, w = end - x, over = !!c.mouse && (!c.k || c.k === n) && c.mouse[1] >= Math.max(y, q.y + CABLE.head) && c.mouse[1] < y + h && c.mouse[0] > q.x && c.mouse[0] < q.x + q.w, place = !n.kids.length && (c.lone === n ? 1 : r.open === 1 ? 1 : ease(.3, .6, r.open)) * (h > 118);
  g.globalAlpha = a; if (place === 1) return cablePlace(c, r, q, x, w, a, over); if (place > 0) cablePlace(c, r, q, x, w, a * place, over); a *= 1 - place;
  if (over && !c.k) { g.globalAlpha = a * .7; g.fillStyle = P.lift; g.fillRect(q.x + 1, y, q.w - 2, h); } if (!c.k) c.spots.push({x: q.x, y, w: q.w, h, zoom: true, go: () => cableTo(n)});
  /* The words of a new level come in, its wires are there already. */
  const fresh = calm.matches || c.k ? a : a * ease(-40, 140, now - c.since), mid = y + h / 2, px = clamp(h * .42, 9, 12.5), col = w * .25, L = x + col, Rr = end - col, s = n.flip ? -1 : 1; if (fresh < a) changing = true;
  let A = senderOf(n), B = takenAs(n); if (A.includes(', ') && textW(A, CODE) * px > col - 10) A = A.split(', ')[0] + ' + 1'; const [lt, rt] = n.flip ? [B, A] : [A, B]; g.globalAlpha = fresh * (n.kids.length ? 1 - ease(.75, .97, r.open) : 1); g.fillStyle = n.flip ? P.ink : P.soft; right(lt, L - 10, mid + .5, px, CODE, col - 10); g.fillStyle = n.flip ? P.soft : P.ink; put(rt, Rr + 10, mid + .5, px, CODE, col - 12); g.globalAlpha = a;
  if (n.kids.length) return cableFan(c, r, L, Rr, a, px);
  const [into, out] = cableText(n), reads = !into && !!out, dirn = reads ? -s : s, room2 = Rr - L - 34; lineIn(mid, L, Rr, n.hue, n.sure, 1.2); headAt(dirn > 0 ? Rr : L, mid, dirn, n.hue);
  dotsOn(c, n, L, Rr, mid, dirn, 1); g.globalAlpha = fresh; if (h > 44 && into && out && n.r) { onWire(into, (L + Rr) / 2, mid - 10, px, room2, P.ink); onWire(out, (L + Rr) / 2, mid + 10, px, room2, P.back); return; }
  onWire(into && out && !n.t ? clip(into, CODE, px, room2 * .58) + '  ⇢  ' + out : into || out || n.name, (L + Rr) / 2, mid, px, room2, reads ? P.back : P.ink);
}
/* A bundle: its wires lie close together, and the more room it gets the further they spread, to where each of them will be when
   the bundle opens. So a wire never turns into a list, it comes apart. */
function cableFan(c, r, L, Rr, a, px) {
  const {n, y, h} = r, mid = y + h / 2, grown = r.open, ends2 = ease(.6, 1, grown), many = placesIn(n).length, bend = Math.min(90, (Rr - L) * .22), list = strandsAt(r);
  list.forEach(([k, ym, ye, kh], i) => {
    const s = k.flip ? -1 : 1; g.globalAlpha = a; g.strokeStyle = k.hue; g.lineWidth = k.kids.length ? clamp(.9 + Math.log2(placesIn(k).length) * .35, .9, 3) : 1.2; g.setLineDash(k.sure ? [] : [4, 5]); g.beginPath(); g.moveTo(L, ye); g.bezierCurveTo(L + bend * .6, ye, L + bend * .4, ym, L + bend, ym); g.lineTo(Rr - bend, ym); g.bezierCurveTo(Rr - bend * .4, ym, Rr - bend * .6, ye, Rr, ye); g.stroke(); g.setLineDash([]);
    if (ends2 > .3 || i === n.kids.length >> 1) headAt(s > 0 ? Rr : L, ye, s, k.hue); dotsOn(c, k, L + bend, Rr - bend, ym, s, 1);
    /* As they come apart each gets its name. */
    const said = ease(.3, .45, grown); if (said > 0 && kh > 13) { g.globalAlpha = a; onWire(k.said ??= wireName(n, k), (L + Rr) / 2, ym, clamp(kh * .4, 8.5, 11.5), Rr - L - 2 * bend, P.soft, said); }
  });
  const word = 1 - ease(.16, .3, grown); if (word > 0) { g.globalAlpha = a; onWire(words(n.kids.length, 'wire') + (many > n.kids.length ? ', ' + words(many, 'place') : ''), (L + Rr) / 2, mid, px * .92, Rr - L - 34, P.soft, word); } g.globalAlpha = a;
}
/* Dots keep going the way the wire goes. Each wire has a beat of its own. */
function dotsOn(c, n, x0, x1, y, s, many, hue = P.ink) { if (calm.matches) return; n.beat ??= Math.random(); for (let i = 0; i < many; i++) { const t = (now / 2600 + n.beat + i / many) % 1, x = s > 0 ? lerp(x0, x1, t) : lerp(x1, x0, t), a = g.globalAlpha; g.globalAlpha = a * ease(0, .1, t) * (1 - ease(.9, 1, t)); g.fillStyle = hue; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); g.globalAlpha = a; } }

/* ---- One place, with room to see what passes: the code that sends, the strands, the code that takes ---- */
/* Lines of code for one side: the one that matters, and as many around it as fit. */
function cableLines(n, line, rows, ends) {
  const all = lineSet(n.path), from = n.range ? n.range.startLine : 1, to = Math.min(all.length, n.range ? n.range.endLine : all.length), out = []; if (to - from + 1 <= rows) { for (let i = from; i <= to; i++) out.push(i); return out; }
  if (!ends) { const a = clamp(line - Math.floor(rows / 2), from, Math.max(from, to - rows + 1)); for (let i = a; i < a + rows && i <= to; i++) out.push(i); return out; }
  /* What a function takes stands at its start, what it gives back mostly at its end. */
  let last = to; for (let i = to; i > from + 1; i--) if (/\breturn\b/.test(all[i - 1])) { last = i; break; } const tail = rows > 5 ? Math.floor(rows * .4) : rows > 3 ? 1 : 0, a = Math.max(from + rows - tail, last - tail + 1); for (let i = from; i < from + rows - tail - (tail ? 1 : 0); i++) out.push(i); if (tail) { out.push(0); for (let i = a; i < a + tail && i <= to; i++) out.push(i); } return out;
}
/* What one side of a place needs. A piece of code stands inside what it belongs to: a frame for its type, around that one for its file,
   each with the parts before and after it by name. Of a long function you see the part that matters here. When there is little room, first those neighbors go, then lines of code. */
function sideFit(n, line, ends, high) {
  const px = 12, lh = px * 1.55, cw = textW('m', CODE) * px, total = n.range && n.path ? Math.max(1, Math.min(lineSet(n.path).length, n.range.endLine) - n.range.startLine + 1) : n.path ? lineSet(n.path).length : 0, around = []; for (let k = n, p = n.parent; p && p.path && p.kind !== 'folder' && p.kind !== 'project'; k = p, p = p.parent) { const all = p.kids.filter(m => m === k || m.range && !/^(block|docs)$/.test(m.kind)).sort((a, b) => (a.range ? a.range.startLine : 0) - (b.range ? b.range.startLine : 0)), i = all.indexOf(k); around.push({p, before: all.slice(0, i), after: all.slice(i + 1)}); }
  const near2 = (l, most, last) => l.length <= most ? l : most < 1 ? [] : last ? [{more: l.length - most + 1}, ...l.slice(l.length - most + 1)] : [...l.slice(0, most - 1), {more: l.length - most + 1}]; let frames, extra, rows;
  for (let most = 3; most >= 0; most--) { frames = around.map(({p, before, after}) => ({p, before: near2(before, most, true), after: near2(after, most, false)})); extra = frames.reduce((s, f) => s + FRAME.head + FRAME.foot + (f.before.length + f.after.length) * FRAME.row, 0); rows = Math.floor((high - extra - 50) / lh); if (rows >= Math.min(total, 9)) break; } rows = Math.min(rows, 18);
  if (rows < 3) { frames = []; extra = 0; rows = Math.max(1, Math.floor((high - 50) / lh)); } const list = n.path ? cableLines(n, line, Math.min(rows, total), ends) : [], all = n.path ? lineSet(n.path) : [], ind = Math.min(...list.filter(i => i && (all[i - 1] || '').trim()).map(i => all[i - 1].search(/\S/)), 60);
  const own = frames.length ? n.name : nameAt(n), head = Math.max(textW(own, CODEB) * 12.5, textW('Click, or zoom on, to go to this code', CODE) * 10.5) + 22, wide = Math.max(head, ...list.map(i => i ? ((all[i - 1] || '').trimEnd().length - ind) * cw + 24 : 0)) + frames.length * FRAME.side * 2, inner = 44 + Math.max(1, list.length) * lh + 6; return {n, line, frames, list, px, ind, own, w: wide, code: inner, h: inner + extra};
}
const FRAME = {head: 24, foot: 8, row: 16, side: 9};
/* What the whole place needs, kept as long as the screen is the same. */
function placeFit(c, p, W1, full) {
  const key = W1 + ' ' + full; if (p.fit && p.fit.key === key) return p.fit; const high = full - 20, side = n => isSys(n) ? tileFit(n, p, high) : sideFit(n, p.t || n === p.a ? p.line : 0, !p.t && n !== p.a, high), A = side(p.flip ? p.b : p.a), B = side(p.flip ? p.a : p.b), runs = p.runs || [], lists = runs.length ? runs.slice(0, 6).map(r => [r, strandsOf(p, r, 90)]) : [[null, strandsOf(p, null, 90)]];
  /* A strand needs its words, and a recorded value a line for each thing in it. */
  let mid = 0, wide = 0; for (const [run, l] of lists) { let each = 34; for (const v of l) { const rows = v.real && v.v !== undefined && !v.bad ? runSaid(run.run, () => rfull(v.v)).split('\n') : []; each = Math.max(each, v.real ? rows.length > 1 ? Math.min(230, 40 + rows.length * 15) : 50 : 34); wide = Math.max(wide, ...[(v.word ? v.word + ': ' : '') + v.says + (v.use ? ', ' + v.use : ''), v.real || '', ...rows].map(s => textW(s, CODE) * 12.5)); } mid = Math.max(mid, each * l.length); }
  const gap = clamp(wide + 80, 150, Math.max(150, W1 * .32)), free = Math.max(120, W1 - 28 - gap), low = free * .5; let a = A.w, b = B.w; if (a + b > free) { if (a <= low) b = free - a; else if (b <= low) a = free - b; else a = b = low; }
  return p.fit = {key, A, B, a, b, w: Math.min(W1, Math.max(Math.min(W1, 540), a + b + gap + 28)), h: Math.min(full, Math.max(A.h, B.h, mid + (runs.length ? 22 : 6) + (p.sure ? 0 : 18)) + 20)};
}
/* The frames around a piece of code, from the outside in, and the code itself. */
function cableSide(c, f, x, y, w, go2) {
  const small = (m, y, x, w) => { if (m.more) { g.fillStyle = P.dim; return put(m.more + ' more', x + 10, y, 10.5, CODE, w - 20); } const b = {x, y: y - FRAME.row / 2, w, h: FRAME.row, go: () => { cable = null; settled(); go(m); }}, on = c.mouse && hits2(b, ...c.mouse); c.spots.push(b); g.fillStyle = on ? P.hue : P.dim; put(m.name, x + 10, y, 10.5, CODE, w - 20); };
  const a = g.globalAlpha, ends = []; for (const {p, before, after} of [...f.frames].reverse()) {
    const inner = f.h - ends.reduce((s, e) => s + e.used, 0), tall = inner, top = {x, y, w, h: FRAME.head, go: () => { cable = null; settled(); go(p); }}, on = c.mouse && hits2(top, ...c.mouse), file = p.kind === 'file'; c.spots.push(top); g.lineWidth = 1; g.strokeStyle = on ? P.hue : P.line; g.strokeRect(x, y, w, tall);
    const kind = file ? (p.path || '').split('/').slice(0, -1).join('/') : (KIND[p.kind] || p.kind).toLowerCase(); g.fillStyle = on ? P.hue : P.soft; const l = put(p.name, x + 9, y + 13, 11.5, CODEB, w - 18); g.fillStyle = P.dim; if (kind && w - l > 70) put(kind, x + 19 + l, y + 13.5, 10.5, CODE, w - l - 28);
    before.forEach((m, i) => small(m, y + FRAME.head + FRAME.row * (i + .5) - 2, x, w)); after.forEach((m, i) => small(m, y + tall - FRAME.foot - FRAME.row * (after.length - i - .5) + 3, x, w));
    ends.push({used: FRAME.head + FRAME.foot + (before.length + after.length) * FRAME.row}); y += FRAME.head + before.length * FRAME.row; x += FRAME.side; w -= FRAME.side * 2;
  } g.globalAlpha = a; cableCode(c, f, x, y, w, go2);
}
function cableCode(c, f, x, y, w, go) {
  const {n, line, list, px, ind, code: h} = f, box = {x, y, w, h, go}, on = c.mouse && hits2(box, ...c.mouse), a = g.globalAlpha, lh = px * 1.55; c.spots.push(box); g.fillStyle = P.field; g.fillRect(x, y, w, h); g.lineWidth = 1; g.strokeStyle = on ? P.hue : P.line; g.strokeRect(x, y, w, h); g.fillStyle = on ? P.hue : P.ink; put(f.own, x + 9, y + 13, 12.5, CODEB, w - 18);
  g.fillStyle = P.dim; put(on ? 'Click, or zoom on, to go to this code' : f.frames.length ? (KIND[n.kind] || n.kind).toLowerCase() + ', line ' + (line || n.range && n.range.startLine || 1) : (n.path || '').split('/').slice(-2).join('/') + (line ? ':' + line : ''), x + 9, y + 28, 10.5, CODE, w - 18); if (!n.path) return;
  const all = lineSet(n.path), toks = lex(n.path), most = Math.floor((w - 18) / (textW('m', CODE) * px)); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  list.forEach((no, i) => {
    const ly = y + 44 + lh * i + lh * .3; if (!no) { g.fillStyle = P.dim; return put('…', x + 10, ly, px, CODE); } const mine = no === line; if (mine) { g.globalAlpha = a * .9; g.fillStyle = P.lift; g.fillRect(x + 1, ly - lh / 2, w - 2, lh); g.fillStyle = P.hue; g.fillRect(x, ly - lh / 2, 2.5, lh); } g.globalAlpha = a * (mine || !line ? 1 : .72);
    const s = all[no - 1] || '', cuts = [...new Set([ind, s.length, ...(toks[no - 1] || []).flatMap(t => [t[0], t[1]])])].filter(v => v >= ind && v <= s.length).sort((p, q) => p - q); for (let j = 0; j < cuts.length - 1 && cuts[j] - ind < most; j++) { const t = (toks[no - 1] || []).find(t => t[0] <= cuts[j] && t[1] >= cuts[j + 1]), text = s.slice(cuts[j], cuts[j + 1]).slice(0, most - cuts[j] + ind); if (text.trim()) { g.fillStyle = P[t ? t[2] : 'p'] || P.p; put(text, x + 10 + (cuts[j] - ind) * textW('m', CODE) * px, ly, px, CODE); } }
  }); g.restore();
}
/* The fields of a table that the call itself names, between its brackets. */
function fieldsAt(p) {
  if (p.fields) return p.fields; const e = p.t.ent && tableOf.get(p.t.ent), n = p.code; if (!e || !e.fields || !n.path || !p.line) return p.fields = []; const {text, mask} = sourceFrom(n.path, p.line, 0, 60), i = mask.indexOf('('), got = i >= 0 && i < mask.indexOf('\n') && between(text, mask, i); if (!got) return p.fields = [];
  const said = new Set(text.slice(i, got.end).match(/[\w$]+/g) || []); return p.fields = e.fields.map(f => f.name).filter(f => said.has(f));
}
/* What passes, each thing on its own strand: [name, what the code says, 1 when it goes to the part used, -1 when it comes back, its value in the run] */
function strandsOf(p, call, most) {
  if (p.t) { const t = p.t, out = [{word: doing(t), says: about2(t), way: 1}]; const f = fieldsAt(p); if (through(t)) out.push({word: '', says: through(t), way: 1, dim: true}); if (f.length) out.push({word: 'names', says: f.join(', '), way: 1}); if (t.type === 'database' && /^reads?$/.test(doing(t))) out.push({word: '', says: 'what it finds', way: -1}); return out; }
  const r = p.r, val = v => runSaid(call.run, () => rtext(v, most)); if (r.kind !== 'calls') return r.sets !== undefined ? [{word: r.op === '=' ? 'set to' : r.op, says: r.sets, way: 1}] : [{word: r.kind === 'extends' ? 'gets' : r.kind === 'imports' ? 'the name' : 'read', says: r.back, way: -1}];
  const args = call ? Object.entries(call.args).filter(([k]) => !/^(self|cls|this)$/.test(k)) : [], used = new Set(), out = (r.sends || []).map((s, i) => { const m = s.match(/^([\w$]+): ([^]*)$/), name = m ? m[1] : '', a = args.find(([k]) => k === name || !m && s.split('.').pop() === k) || args.length === r.sends.length && args[i]; if (a) used.add(a[0]); return {word: name || a && a[0] || '', says: m ? m[2] : s, way: 1, real: a ? val(a[1]) : '', v: a && a[1]}; });
  for (const [k, v] of args) if (!used.has(k)) out.push({word: k, says: r.sends ? 'left out, so its usual value' : '', dim: true, way: 1, real: val(v), v}); if (!r.sends) out.unshift({word: '', says: '…', way: 1}); else if (!out.length) out.push({word: '', says: 'nothing goes in', way: 1, dim: true});
  const got = returned(r), m = got.match(/^([\w$., ]+): ([^]*)$/), failed2 = call && call.how === 'x'; if (got || call) out.push({word: m && r.into ? m[1] : '', says: got ? m && r.into ? m[2] : got : 'given back', way: -1, use: r.use && r.use !== got ? r.use : '', real: call && call.how ? (failed2 ? 'fails: ' : '') + val(call.ret) : '', v: call && call.ret, bad: failed2}); return out;
}
/* Without room for a strand each, the last things that go in share one. What comes back keeps its own. */
function fewer(list, most) {
  if (list.length <= most) return list; const back2 = most > 1 ? list.filter(v => v.way < 0) : [], ins = list.filter(v => v.way > 0), n = Math.max(1, most - back2.length); if (ins.length <= n) return [...ins, ...back2];
  return [...ins.slice(0, n - 1), {word: '', way: 1, says: ins.slice(n - 1).filter(v => !v.dim || v.real).map(v => (v.word ? v.word + (v.real ? ' = ' : ': ') : '') + (v.real || v.says)).join(', ') || ins[n - 1].says}, ...back2];
}
function cablePlace(c, r, q, x, w, a, over) {
  const p = r.n, fit = placeFit(c, p, W - room().l - room().r, c.full), y = r.y + 10, h = Math.max(fit.h, r.h) - 20, L = x + fit.a, Rr = x + w - fit.b, runs = p.runs, s = p.flip ? -1 : 1; g.globalAlpha = a; if (r.y > q.y + CABLE.head + 1) { g.fillStyle = P.line; g.fillRect(q.x + 1, r.y, q.w - 2, 1); }
  g.save(); g.beginPath(); g.rect(q.x, r.y, q.w, r.h); g.clip();
  /* With a recorded run each trip has the values of one call. Pointing between the two codes holds it. */
  const held2 = over && c.mouse[0] > L && c.mouse[0] < Rr; if (!p.clock) p.clock = 0; if (!held2 && !calm.matches) p.clock += Math.min(step, 60); const TRIP = 5200, i = runs.length ? Math.floor(p.clock / TRIP) % runs.length : 0, call = runs[i], list = strandsOf(p, call, clamp(Math.floor((Rr - L - 50) / 7.5), 16, 400)), t = calm.matches ? .6 : p.clock % TRIP / TRIP;
  const draw = (f, x, side) => { const n = f.n; if (f.tile) return cableTile(c, n, p, x, y + (h - f.h) / 2, side, f.h); cableSide(c, f, x, y + (h - f.h) / 2, side, () => cableGo(p, !!p.t || n === p.a)); };
  /* Both stand halfway up, so that the strands meet them. */
  draw(fit.A, x, fit.a); draw(fit.B, Rr, fit.b); g.globalAlpha = a;
  /* First what goes in, then what comes back. */
  const top = y + (runs.length ? 22 : 6), foot2 = p.sure ? 0 : 18, free = h - (runs.length ? 22 : 6) - foot2, real = list.some(v => v.real), need = real ? 46 : 32, most = Math.max(1, Math.floor(free / Math.min(need, 32))), shown2 = fewer(list, most), each = Math.min(free / shown2.length, real ? 230 : 74), y1 = top + (free - each * shown2.length) / 2, mid = (L + Rr) / 2, maxw = Rr - L - 44, px = clamp(maxw / 22, 10.5, 12.5), ins = shown2.filter(v => v.way > 0).length, two = ins && ins < shown2.length;
  if (runs.length) { g.fillStyle = P.dim; const say = 'recorded' + (runs.length > 1 ? ', ' + (i + 1) + ' of ' + runs.length : '') + (held2 && runs.length > 1 ? ', held' : ''), sw = Math.min(textW(say, CODE) * 10.5, Rr - L - 10); put(say, mid - sw / 2, y + 9, 10.5, CODE, Rr - L - 10); }
  shown2.forEach((v, j) => {
    const d = v.way * s, hue = v.bad ? P.red : v.way < 0 ? P.back : p.hue, label = (v.word ? v.word + (/^[\w$., ]+$/.test(v.word) && v.says && !p.t && p.r.kind === 'calls' ? ': ' : ' ') : '') + v.says + (v.use ? ', ' + v.use : ''), big = v.real && each > 34;
    /* With more room a recorded value is written out, a line for each thing in it. */
    const rows = big && each > 84 && v.v !== undefined && !v.bad ? runSaid(call.run, () => rfull(v.v)).split('\n') : [], fits = Math.floor((each - 34) / 15), wy = y1 + each * (j + .5) - (rows.length > 1 ? Math.min(rows.length, fits) * 7.5 : 0), ty = wy - 8;
    g.globalAlpha = a * (v.dim ? .6 : 1); lineIn(wy, L + 4, Rr - 4, hue, p.sure, 1.4); headAt(d > 0 ? Rr - 3 : L + 3, wy, d, hue);
    const from = v.way > 0 ? 0 : two ? .5 : 0, len = two ? .5 : 1, u = clamp((t - from) / len, 0, 1); if (!calm.matches && u > 0 && u < 1) { g.globalAlpha = a * ease(0, .08, u) * (1 - ease(.92, 1, u)); g.fillStyle = v.way < 0 ? P.back : P.ink; g.beginPath(); g.arc(d > 0 ? lerp(L + 6, Rr - 6, u) : lerp(Rr - 6, L + 6, u), wy, 3.4, 0, 7); g.fill(); } g.globalAlpha = a * (v.dim ? .8 : 1);
    if (big) { onWire(label, mid, ty, px * .92, maxw, P.soft); if (rows.length > 1) { const some = rows.length > fits ? [...rows.slice(0, fits - 1), '… ' + (rows.length - fits + 1) + ' more lines'] : rows, wide1 = Math.min(maxw, Math.max(...some.map(s => textW(s, CODE) * px))), cw = textW('m', CODE) * px; g.fillStyle = v.way < 0 ? P.back : P.ink; some.forEach((s, i) => { const ind = s.search(/\S/); put(s.trim(), mid - wide1 / 2 + ind * cw, wy + 14 + i * 15, px, CODE, wide1 - ind * cw + 1); }); } else onWire(v.real, mid, wy + 9, px, maxw, v.bad ? P.red : v.way < 0 ? P.back : P.ink); } else onWire(v.real ? (v.word ? v.word + ' = ' : '') + v.real : label, mid, wy, px, maxw, v.dim ? P.soft : v.way < 0 ? P.back : P.ink);
  });
  if (!p.sure) { g.fillStyle = P.dim; put('a best guess, from the name', L + 10, y + h - 7, 10.5, TEXT, Rr - L - 20); } g.restore(); g.globalAlpha = 1;
}
/* The end that is outside the code: a database, a queue, an address. Of a table its fields are known. */
function tileFit(n, p, high) { const e = p.t.ent && tableOf.get(p.t.ent), l = e ? e.fields.map(f => textW(f.name, CODE) * 11.5 + (f.type ? textW(String(f.type), CODE) * 10.5 + 34 : 0)) : [textW(about2(p.t), CODE) * 11.5]; return {tile: true, n, h: Math.min(high, 44 + Math.max(1, e ? e.fields.length : 1) * 17 + 6), w: clamp(Math.max(...l, textW(e ? e.name : n.name, CODEB) * 12.5, textW((e ? n.name + ', 00 fields' : SYS[n.type].one), CODE) * 10.5) + 28, 150, 420)}; }
function cableTile(c, n, p, x, y, w, h) {
  const t = p.t, e = t.ent && tableOf.get(t.ent), hue = hueOf(n.type), box = {x, y, w, h, go: () => cableGo(p, isSys(p.a))}; g.fillStyle = P.field; g.fillRect(x, y, w, h); g.lineWidth = 1; g.strokeStyle = hue; g.strokeRect(x, y, w, h); g.fillStyle = hue; put(e ? e.name : n.name, x + 9, y + 13, 12.5, CODEB, w - 18); g.fillStyle = P.dim; put(e ? n.name + ', ' + words(e.fields.length, 'field') : SYS[n.type].one, x + 9, y + 28, 10.5, CODE, w - 18);
  const said = e ? fieldsAt(p) : [], rows = Math.floor((h - 44) / 17), list = e ? [...e.fields].sort((a, b) => said.includes(b.name) - said.includes(a.name)).map(f => [f.name, f.type || '']) : [[about2(t), '']], some = list.length > rows ? list.slice(0, Math.max(0, rows - 1)) : list; some.forEach(([name, type], i) => { const ly = y + 49 + i * 17, l = (g.fillStyle = !e || said.includes(name) ? P.ink : P.soft, said.includes(name) && (g.fillRect(x, ly - 7, 2.5, 14), 0), put(name, x + 10, ly, 11.5, CODE, w - 20)); g.fillStyle = P.dim; if (type && w - l > 60) right(String(type), x + w - 9, ly, 10.5, CODE, w - l - 30); }); if (some.length < list.length && rows > 0) { g.fillStyle = P.dim; put('+ ' + (list.length - some.length) + ' more', x + 10, y + 49 + some.length * 17, 11, CODE); }
}
