/* ---- Inside a wire. A wire is a place you can zoom into, like a part. It is a bundle: zoomed in on, it spreads into a few
   wires, and each of those is a bundle again, along the way the code is built: folder, file, type, method. At every level the card
   shows one band and only that: the wires of the bundle you are in, over its whole height. A wire that is not a
   bundle any more is one place in the code: the element that sends, each value on a strand of its own, and the element that
   takes it. Each of the two elements opens in place into its code. A run that was recorded puts its real values on the strands.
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
  const total = ws.reduce((s, v) => s + v.flow.total, 0);
  const calls = places.filter(p => p.r && p.r.kind === 'calls').length, more = ws.some(v => !v.flow.sys && v.flow.total > v.flow.list.length), ran = places.reduce((s, p) => s + (p.runs = ranThrough(p)).length, 0);
  const list = ws.flatMap(v => v.flow.sys ? [] : v.flow.list), names = places.some(p => p.r && p.r.kind !== 'imports') ? list.filter(r => r.kind === 'imports').length : 0;
  const say = [calls ? words(calls, 'call') : '', places.length - calls ? words(places.length - calls, places.some(p => p.t) ? 'use' : 'other use') : '', names ? words(names, 'import') : '', more ? 'the first of ' + words(total, 'place') : '', ran ? words(ran, 'time') + ' in the recorded run' : ''].filter(Boolean).join(', ');
  return cableBegin({w: one, tree, places, C: one.C || P.hue, L: name(swap ? B : A), Rt: name(swap ? A : B), flip, both: places.some(p => p.flip !== flip), at: [x, y], wires: w.ways || null, pts: w.pts, total, say});
}
/* `o` is what this wire is: its tree of bundles, its two names, its color and where it lies on the map. */
function cableBegin(o) {
  cable = {t: 0, to: 1, level: o.tree, k: null, z: 0, dir: 1, aim: null, moved: 0, since: 0, hold: 0, back: 0, nodes, spots: [], mouse: null, ...o}; if (o.tree.kids.length === 1) cable.lone = o.tree.kids[0];
  $('tip').hidden = true; $('said').textContent = 'Inside the line between ' + cable.L + ' and ' + cable.Rt + ': ' + cable.say; hot = null; overWire = null; peeked = null; settled(); if (typeof stepAt === 'function') stepAt(2); dirty(); return true;
}
function cableShut() { if (!cable) return; cable.to = 0; settled(); dirty(); }
/* The size a level has: the first one just enough for its lines, a bundle the whole free part of the screen, and a place in the code
   what its code and values need, around the point where you went in. */
function cableRect(c, n) {
  const m = room(), W1 = W - m.l - m.r, H1 = H - m.t - m.b, full = c.full = Math.max(60, H1 - CABLE.head), some = c.tree.kids.length, p = c.lone && n === c.tree ? c.lone : n.kids.length ? null : n, need = p && (p.kind === 'end' ? endFit(p, W1, full) : placeFit(c, p, W1, full)), first = n === c.tree;
  const w = need ? need.w : first ? Math.min(W1, CABLE.wide) : W1, h = CABLE.head + (need ? need.h : first ? Math.min(full, Math.max(150, some * CABLE.row)) : full), at = first || !c.eye ? c.at : c.eye;
  /* An element grows above the card, which stays as it is. */
  if (p && p.kind === 'end') { const at = placeOf(p); return cableRect(c, at === c.lone ? c.tree : at); } return {x: clamp(at[0] - w / 2, m.l, W - m.r - w), y: clamp(at[1] - h / 2, m.t, H - m.b - h), w, h};
}
const placeOf = e => { while (e.kind === 'end') e = e.of; return e; };
/* Its place now: between two levels, somewhere between the two. */
/* Where an element stands when it is grown: over its tile, and wholly on the free part of the screen. */
function endBox(e, w, h) { const m = room(), A = e.at || {x: W / 2, y: H / 2, w: 0, h: 0}; w = Math.min(w, W - m.l - m.r); h = Math.min(h, H - m.t - m.b); return {x: clamp(A.x + A.w / 2 - w / 2, m.l, W - m.r - w), y: clamp(A.y + A.h / 2 - h / 2, m.t, H - m.b - h), w, h}; }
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
const chainTo = (tree, n) => { if (n.of) return [...chainTo(tree, n.of), n]; const go = (m, path) => m === n ? [...path, m] : m.kids.reduce((r, k) => r || go(k, [...path, m]), null); return go(tree, []) || [n]; };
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
function cableZoom(c, step, y, x) {
  c.aim = null; if (!step) return true; c.dir = Math.sign(step); if (!c.k) {
    if (step > 0) {
      const l = c.level === c.tree && c.lone ? c.lone : c.level; if (l.kind === 'end') { const sub = x === undefined ? null : endSub(l, x, y, true); if (!sub) return false; c.k = sub; c.z = 0; }
      /* In a place: into the element at the side you point at. */
      else if (!l.kids.length) { const q = cableBox(c); const hit = c.mouse && (c.spots || []).filter(s => s.end && hits2(s, ...c.mouse)).pop(); c.k = hit ? hit.end : placeEnds(l)[x === undefined || x < q.x + q.w / 2 ? 0 : 1]; } else c.k = bandAt(cableRows(c, cableBox(c)), y).n; if (l.kind !== 'end') c.z = 0;
    } else { const way = chainTo(c.tree, c.level); if (way.length < 2) return false; const up = way[way.length - 2]; cableLevel(c, up === c.lone ? c.tree : up, c.level, 1); }
  }
  /* A band that has to grow more takes more zoom, but none is passed by accident. */
  const sum = c.level.kids.reduce((s, k) => s + k.w, 0); c.z += step / (c.k.kind === 'end' ? c.k.note ? 1.5 : onMap(c.k) ? 2 : 1.1 : Math.max(1.1, Math.log(sum / c.k.w))); if (c.z >= 1) { cableLevel(c, c.k, null, 0); c.hold = now + 170; } else if (c.z <= 0) cableLevel(c, c.level, null, 0); return true;
}
/* It never stays half-way between two levels: when the zoom stops, it goes on to where it was going. */
function cableGlide(c, ms) {
  if (!c.k) return; if (c.aim === null) { if (now - c.moved < 130 || c.k.kind === 'end' && c.dir > 0 && (c.k.note || onMap(c.k))) return; c.aim = c.dir > 0 ? +(c.z > .08) : +(c.z > .92); }
  c.z = calm.matches ? c.aim : c.z + (c.aim - c.z) * (1 - Math.exp(-ms / 75)); if (Math.abs(c.z - c.aim) < .015) c.aim ? cableLevel(c, c.k, null, 0) : cableLevel(c, c.level, null, 0);
}
/* One step of the wheel. True when it was for the wire. */
function cableStep(step, x, y, near) {
  const c = cable; if (!c) { if (step <= 0 || near >= 1e9 || live() || act || hand || k < fit(current()).k * .8) return false; const u = under(x, y); if (mask) { const st = stepOf(u, x, y); return !!st && stepCable(st, x, y); } return u.arrow ? arrowCable(u.arrow, x, y) : !!u.wire && cableOpen(u.wire, x, y); }
  if (!c.to) return true; const q = cableBox(c); if (near >= 1e9) { x = q.x + q.w / 2; y = q.y + q.h / 2; } c.moved = now; if (c.level.kids.length) c.eye = [x, y]; dirty();
  if (step > 0) {
    /* A short stop at each level, so that you see it, also when the hand is still going. */
    c.back = 0; if (c.t < 1 || now < c.hold) return true; cableZoom(c, step * 1.3, y, x); return true;
  }
  if (cableZoom(c, step * 1.3, y, x)) { c.back = 0; return true; } c.back -= step; if (c.back > .06) cableShut(); return true;
}
/* Out of the wire, to a part on the map. */
function cableGo(n, line) { cable = null; settled(); go(n, line || undefined); }

/* ---- The pointer. In an open wire everything belongs to it. ---- */
function cableHover(x, y) { cable.mouse = [x, y]; const s = cable.spots.findLast(s => hits2(s, x, y)), u = !cable.k && endUnder(cable.level, x, y); cable.over = u ? u.of : null; cv.classList.toggle('wired', !!s && !s.zoom && !u); cv.classList.toggle('hit', !!u || !!s && !!s.zoom); $('tip').hidden = true; if (hot) hot = null; dirty(); }
function cableClick(x, y) { const c = cable, sub = !c.k && endSub(c.level, x, y); if (sub) return cableInto(sub); const s = c.spots.findLast(s => hits2(s, x, y)); if (s) return s.go(); if (c.top && c.top[0].R && hits2(c.top[0].R, x, y)) return; if (!hits2(cableBox(c), x, y)) cableShut(); }
/* A click on a band goes into it, a click on a name at the top back to it. */
function cableTo(n) { const c = cable; if (c.k || !c.level.kids.includes(n)) return; if (c.mouse) c.eye = [...c.mouse]; c.k = n; c.z = calm.matches ? 1 : .001; c.dir = 1; c.aim = 1; dirty(); }
function cableInto(e) { const c = cable; if (c.k) return; c.k = e; c.z = calm.matches ? 1 : .001; c.dir = 1; c.aim = 1; dirty(); }
/* Code that does not fit is moved by dragging, and by the arrow keys. */
function cableSlide(dy, dx = 0) { const c = cable, e = c.level; if (c.k || e.kind !== 'end') return; if (e.far) { e.px += dx; e.py += dy; return dirty(); } if (!e.rows) return; e.scroll = clamp((e.scroll || 0) + dy / e.lh, 0, Math.max(0, e.total - e.rows)); dirty(); }
function cableUp(n) { const c = cable, way = chainTo(c.tree, c.k || c.level), i = way.indexOf(n); let k = way[i + 1]; if (k === c.lone && way[i + 2]) k = way[i + 2]; if (!k) return; cableLevel(c, n, k, 1); c.dir = -1; c.aim = 0; dirty(); }
/* The band beside this one, on the same level. */
function cableNext(by) { const c = cable, way = chainTo(c.tree, c.level), l = way.length > 1 ? way[way.length - 2].kids : []; if (c.k || !l[l.indexOf(c.level) + by]) return; cableLevel(c, l[l.indexOf(c.level) + by], null, 0); dirty(); }
addEventListener('keydown', e => {
  if (!cable || $('dlg').open || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; let hit = true;
  if (e.key === 'Escape') cableShut(); else if (/^(ArrowDown|ArrowUp|PageDown|PageUp)$/.test(e.key)) { const by = /Down/.test(e.key) ? 1 : -1, l = cable.level; l.kind === 'end' ? cableSlide(by * (/Page/.test(e.key) ? l.far ? 300 : (l.rows - 1) * l.lh : l.far ? 54 : 3 * l.lh)) : /Arrow/.test(e.key) && cableNext(by); } else hit = /^Arrow/.test(e.key); if (hit) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

/* ---- Drawing ---- */
function cableGlow() {
  const w = overWire; if (cable || !w || !w.ways || !w.rest) return; g.globalAlpha = .95; g.strokeStyle = w.C || P.hue; g.lineWidth = 2.6; g.beginPath(); w.ways.forEach(trace); g.stroke(); g.globalAlpha = 1;
}
function drawCable() {
  const c = cable; if (!c) return; if (c.nodes !== nodes || act || (mask ? !c.st || mask.on : c.st) || hand || fly) { cable = null; return; }
  c.t = calm.matches ? c.to : clamp(c.t + (c.to ? step / 240 : -step / 180), 0, 1); if (c.t !== c.to) changing = true; if (!c.t && !c.to) { cable = null; if (mouse) setTimeout(() => { if (mouse && !cable) hover(...mouse); }); return; } if (c.t === 1) cableGlide(c, step); if (c.k) changing = true;
  const full = cableBox(c), e = ease(0, 1, c.t), [x0, y0] = c.at, q = {x: lerp(x0 - 34, full.x, e), y: lerp(y0 - 5, full.y, e), w: lerp(68, full.w, e), h: lerp(10, full.h, e)};
  g.globalAlpha = .78 * e; g.fillStyle = P.bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.strokeStyle = c.C; g.lineWidth = lerp(2.6, 5, e); g.beginPath(); if (c.wires) c.wires.forEach(trace); else if (c.pts) c.pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
  g.shadowColor = P.shade; g.shadowBlur = 36; g.fillStyle = P.card; g.fillRect(q.x, q.y, q.w, q.h); g.shadowBlur = 0; g.lineWidth = 1; g.strokeStyle = c.C; g.strokeRect(q.x, q.y, q.w, q.h); g.fillStyle = c.C; g.fillRect(q.x - .5, q.y - 1, q.w + 1, 2); corners(q.x, q.y, q.w, q.h, c.C);
  c.spots = []; const a = ease(.55, 1, c.t); if (a <= 0) return; g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); cableHead(c, full, a);
  g.beginPath(); g.rect(full.x, full.y + CABLE.head, full.w, full.h - CABLE.head); g.clip(); c.top = null; for (const r of cableRows(c, full)) if (r.y < full.y + full.h && r.y + r.h > full.y + CABLE.head) cableRowDraw(c, r, full, a * r.seen); g.restore();
  if (c.top) { const [E, z, a2] = c.top, below = chainTo(c.tree, E).filter(e => e.kind === 'end' && e !== E); for (const e of below) cableEndMap(c, e, 1, a2); E.note ? cableNote(c, E, z, a2) : onMap(E) ? cableEndMap(c, E, z, a2) : cableEndDraw(c, E, z, a2); }
  g.globalAlpha = 1; if (!calm.matches) moving = true;
}
function cableButton(c, word, right, y, go) { const w = textW(word, CODE) * 10.5 + 14, b = {x: right - w, y: y - 10, w, h: 20, go}, on = c.mouse && hits2(b, ...c.mouse); g.lineWidth = 1; g.strokeStyle = on ? P.hue : P.line; g.strokeRect(b.x, b.y, w, 20); g.fillStyle = on ? P.hue : P.soft; put(word, b.x + 7, y + .5, 10.5, CODE); c.spots.push(b); return b.x - 6; }
function cableHead(c, q, a) {
  g.globalAlpha = a; const y = q.y + 19, x = q.x + 14, end = q.x + q.w - 12, button = (word, right, go) => cableButton(c, word, right, y, go);
  let to = button('Close', end, cableShut); if (!c.k && c.level.kind === 'end' && onMap(c.level)) to = button('On the map', to, () => cableGo(c.level.n, c.level.line)); to = button('List', to, () => { const w = c.w; cable = null; w.list ? w.list() : showFlow(w); }); const free = to - x - 10, half = (free - 40) / 2;
  g.fillStyle = P.ink; const l = put(clipMid(c.L, BOLD, 15, half), x, y, 15, BOLD), ax = x + l + 10; g.strokeStyle = g.fillStyle = c.C; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ax, y); g.lineTo(ax + 22, y); g.stroke(); const head = (x, s) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6 * s, y - 3.6); g.lineTo(x - 6 * s, y + 3.6); g.fill(); }; if (c.both || !c.flip) head(ax + 24, 1); if (c.both || c.flip) head(ax - 2, -1);
  g.fillStyle = P.ink; put(clipMid(c.Rt, BOLD, 15, half), ax + 34, y, 15, BOLD); cableWay(c, x, y + 20, q.w - 28, a); g.fillStyle = P.line; g.fillRect(q.x, q.y + CABLE.head - 1, q.w, 1);
}
/* Below the two ends: the way to the band you are in, each step of it a way back, and what the band holds. */
function cableWay(c, x, y, w, a) {
  const way = chainTo(c.tree, c.k || c.level).slice(1).filter(n => n !== c.lone); if (!way.length) { g.fillStyle = P.soft; return put(c.say, x, y, 12, TEXT, w); } const last = way[way.length - 1], many = placesIn(last).length, tell = last.kind === 'end' ? endSays(last) : last.kids.length ? words(last.kids.length, 'wire') + (many > last.kids.length ? ', ' + words(many, 'place') : '') : 'one place', px = 12, room2 = w - textW(tell, TEXT) * px - 24;
  const steps = [['All', c.tree], ...way.map((n, i) => [n.kind === 'end' ? n.name : wireName(i ? way[i - 1] : c.tree, n), n])], wide = l => l.reduce((s, [t]) => s + Math.min(textW(t, CODEB) * px, room2 * .6) + 22, 0); let show = steps; while (show.length > 2 && wide(show) > room2) show = [['…', steps[steps.length - (show.length - (show[0][0] === '…' ? 1 : 0))][1]], ...show.slice(show[0][0] === '…' ? 2 : 1)];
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
/* Text in as many lines as it needs, broken where a reader would break it. The last line is cut when there are no more. */
function wireWrap(s, px, max, most) {
  const cw = textW('m', CODE) * px, n = Math.max(4, Math.floor(max / cw)), out = []; s = String(s); while (s.length > n && out.length < most - 1) { let at = -1; for (let i = n; i > n * .45; i--) if (/[\s,;(\[{|=]/.test(s[i - 1])) { at = i; break; } if (at < 0) at = n; out.push(s.slice(0, at).trimEnd()); s = s.slice(at).trimStart(); } out.push(clip(s, CODE, px, max)); return out;
}
function wireLines(lines, mid, y, px, ink, seen = 1) {
  const lh = px * 1.3, w = Math.max(...lines.map(s => textW(s, CODE) * px)), a = g.globalAlpha, y0 = y - (lines.length - 1) * lh / 2; g.globalAlpha = a * Math.min(1, seen * 3); g.fillStyle = P.card; g.fillRect(mid - w / 2 - 5, y0 - px * .7, w + 10, (lines.length - 1) * lh + px * 1.4); g.globalAlpha = a * seen; g.fillStyle = ink; lines.forEach((s, i) => put(s, mid - textW(s, CODE) * px / 2, y0 + i * lh + .5, px, CODE)); g.globalAlpha = a;
}
function cableRowDraw(c, r, q, a) {
  const {n, y, h} = r, x = q.x + 14, end = q.x + q.w - 14, w = end - x, over = !!c.mouse && (!c.k || c.k === n) && c.mouse[1] >= Math.max(y, q.y + CABLE.head) && c.mouse[1] < y + h && c.mouse[0] > q.x && c.mouse[0] < q.x + q.w, place = !n.kids.length && (c.lone === n || r.open === 1 ? 1 : ease(.3, .6, r.open) * (h > 100));
  const E = c.k && c.k.kind === 'end' && c.k.of === n ? c.k : n.kind === 'end' ? n : null; if (E) { cablePlace(c, {...r, n: placeOf(E)}, q, x, w, a, false); c.top = [E, E === n ? 1 : c.z, a]; return; }
  g.globalAlpha = a; if (place === 1) return cablePlace(c, r, q, x, w, a, over); if (place > 0) cablePlace(c, r, q, x, w, a * place, over); a *= 1 - place;
  if (over && !c.k) { g.globalAlpha = a * .7; g.fillStyle = P.lift; g.fillRect(q.x + 1, y, q.w - 2, h); } if (!c.k) c.spots.push({x: q.x, y, w: q.w, h, zoom: true, go: () => cableTo(n)});
  /* The words of a new level come in, its wires are there already. */
  const fresh = calm.matches || c.k ? a : a * ease(-40, 140, now - c.since), mid = y + h / 2, px = clamp(h * .42, 9, 12.5), col = w * .25, L = x + col, Rr = end - col, s = n.flip ? -1 : 1; if (fresh < a) changing = true;
  let A = senderOf(n), B = takenAs(n); if (A.includes(', ') && textW(A, CODE) * px > col - 10) A = A.split(', ')[0] + ' + 1'; const [lt, rt] = n.flip ? [B, A] : [A, B]; g.globalAlpha = fresh * (n.kids.length ? 1 - ease(.75, .97, r.open) : 1); g.fillStyle = n.flip ? P.ink : P.soft; right(lt, L - 10, mid + .5, px, CODE, col - 10); g.fillStyle = n.flip ? P.soft : P.ink; put(rt, Rr + 10, mid + .5, px, CODE, col - 12); g.globalAlpha = a;
  if (n.kids.length) return cableFan(c, r, L, Rr, a, px);
  const [into, out] = cableText(n), reads = !into && !!out, dirn = reads ? -s : s, room2 = Rr - L - 34; lineIn(mid, L, Rr, n.hue, n.sure, 1.2); headAt(dirn > 0 ? Rr : L, mid, dirn, n.hue);
  dotsOn(c, n, L, Rr, mid, dirn, 1); g.globalAlpha = fresh; if (h > 44 && into && out && n.r) { onWire(into, (L + Rr) / 2, mid - 10, px, room2, P.ink); onWire(out, (L + Rr) / 2, mid + 10, px, room2, P.back); return; }
  /* Words that do not fit on the wire go on more lines, so that what is passed can be read. */
  const text = into && out && !n.t ? into + '  ⇢  ' + out : into || out || n.name; wireLines(wireWrap(text, px, room2, clamp(Math.floor((h - 8) / (px * 1.3)), 1, 3)), (L + Rr) / 2, mid, px, reads ? P.back : P.ink);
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

/* ---- One place: the element that sends, the strands, the element that takes. An element opens in place into its code. ---- */
/* The two ends of a place, the left one first. */
function placeEnds(p) {
  if (p.ends) return p.ends; const one = n => { const part = isSys(n) && p.t.ent && tableIn(n, p.t.ent) || n; return endOf(part, p, p.st ? n === p.on ? p.line : 0 : isSys(n) || !(p.t || n === p.a) ? 0 : p.line); }; return p.ends = p.flip ? [one(p.b), one(p.a)] : [one(p.a), one(p.b)];
}
/* An element that can be opened: the part of the map it stands for, `of` the place or the opened element it stands in. */
function endOf(n, of, line) { const from = n.range ? n.range.startLine : 1, lines = n.path && !isSys(n) ? Math.min(lineSet(n.path).length, n.range ? n.range.endLine : 1e9) - from + 1 : 0; return {kind: 'end', kids: [], of, n, sys: isSys(n), name: n.part ? n.part.name : n.name, line, from, total: Math.max(0, lines), w: 1}; }
/* A database is filled when you go in. The wire is about one of its tables, so that is the element, inside its database. */
function tableIn(t, id) { furnish(t); return (function find(n) { for (const c of n.kids) { if (c.ent && c.ent.id === id) return c; const d = find(c); if (d) return d; } return null; })(t); }
const kindSays = n => n.kind || 'part', endSays = e => e.note ? 'what passes here' : e.sys ? SYS[e.n.type].one : e.n.ent ? words(e.n.ent.fields.length, 'field') : e.n.deed ? e.n.nativeKind : kindSays(e.n) + (e.total > 1 ? ', ' + words(e.total, 'line') : '');
/* Where an element comes from, as the arrows of the path: its folders, its file, its type. Each kind has the color it has there.
   What does not fit folds into one arrow at the start, then the names get shorter. */
const ORIGIN = {h: 18, tip: 6, px: 10.5}, originKey = n => n.kind === 'folder' || n.layer || n.svc ? 'wDir' : n.ent ? 'wType' : ({file: 'wFile', type: 'wType', function: 'wCode'})[n.kind] || ({file: 'wFile', type: 'wType', function: 'wCode'})[group(n)] || 'wPart';
function originLay(n, max) {
  const all = []; for (let p = n.parent; p && p.parent; p = p.parent) all.unshift(p); if (!all.length) return []; const wide = l => l.reduce((s, a, i) => s + a.w - (i ? ORIGIN.tip - 2 : 0), 0), last = all.length - 1;
  for (const most of [40, 18, 10]) for (let fold = 0; fold <= last; fold++) {
    const shown = all.slice(fold).map(m => ({n: m, label: m.name.length > most ? m.name.slice(0, most - 1) + '…' : m.name})); if (fold) shown.unshift({n: all[fold - 1], label: '…', says: all.slice(0, fold).map(m => m.name).join(' / ')});
    shown.forEach((a, i) => a.w = textW(a.label, CODE) * ORIGIN.px + (i ? ORIGIN.tip + 6 : 7) + ORIGIN.tip + 4); if (wide(shown) <= max || most === 10 && fold === last) return shown;
  }
}
const originWide = l => l.reduce((s, a, i) => s + a.w - (i ? ORIGIN.tip - 2 : 0), 0);
function originDraw(c, lay, x, y) {
  const {h, tip, px} = ORIGIN, a = g.globalAlpha; lay.forEach((o, i) => {
    const b = {x, y, w: o.w, h, go: () => cableGo(o.n)}, on = c.mouse && hits2(b, ...c.mouse); c.spots.push(b); g.fillStyle = P[originKey(o.n)] || P.soft; g.globalAlpha = a * (on ? 1 : .88); g.beginPath(); g.moveTo(x, y); g.lineTo(x + o.w - tip, y); g.lineTo(x + o.w, y + h / 2); g.lineTo(x + o.w - tip, y + h); g.lineTo(x, y + h); if (i) g.lineTo(x + tip, y + h / 2); g.fill();
    g.fillStyle = P.on; put(o.label, x + (i ? tip + 6 : 7), y + h / 2 + .5, px, CODE); x += o.w - tip + 2;
  }); g.globalAlpha = a;
}
/* One line of code in its colors. */
function codeLine(path, no, x, y, px, most, ind) {
  const s = lineSet(path)[no - 1] || '', toks = lex(path)[no - 1] || [], cw = textW('m', CODE) * px, cuts = [...new Set([ind, s.length, ...toks.flatMap(t => [t[0], t[1]])])].filter(v => v >= ind && v <= s.length).sort((p, q) => p - q);
  for (let j = 0; j < cuts.length - 1 && cuts[j] - ind < most; j++) { const t = toks.find(t => t[0] <= cuts[j] && t[1] >= cuts[j + 1]), text = s.slice(cuts[j], cuts[j + 1]).slice(0, most - cuts[j] + ind); if (text.trim()) { g.fillStyle = P[t ? t[2] : 'p'] || P.p; put(text, x + (cuts[j] - ind) * cw, y, px, CODE); } }
}
/* An element as it stands beside the strands: where it comes from, its name, what it is, and the one line that matters here. */
function tileFit(e, max) {
  const n = e.n, lay = e.sys ? [] : originLay(n, max - 16), map = onMap(e), sub = map ? '' : endSays(e), top = lay.length ? ORIGIN.h + 7 : 0;
  if (map && n.part) return {map, lay, sub, top, h0: 76, w: Math.max(originWide(lay), Math.min(max - 16, 150)) + 16, h: top + 76 + 16};      /* a part of a flow says more than a name */
  const w0 = map && e.sys ? clamp(Math.max(textW(n.name, BOLD) * 14, textW(n.sub || '', CODE) * 10.5) + 60, 130, max - 16) : map ? clamp(textW(withTakes(n), BOLD) * 13.5 + 68, 110, max - 16) : clamp(Math.max(textW(e.name, CODEB) * 13.5 + 18, textW(sub, CODE) * 10.5) + 22, 114, max - 16), h0 = map && (e.sys || n.ent) ? 54 : map ? hasLine(n) ? 57 : group(n) === 'function' ? 54 : 36 : 48;
  return {map, lay, sub, top, h0, w: Math.max(originWide(lay), w0) + 16, h: top + h0 + 16};
}
/* The two elements of a place have one size, so that neither looks like more than the other. */
function sameSize(A, B) { const top = Math.max(A.top, B.top), h0 = Math.max(A.h0, B.h0), w = Math.max(A.w, B.w); for (const f of [A, B]) Object.assign(f, {top, h0, w, h: top + h0 + 16}); }
/* The ground of something outside, in its color, as on the map. */
function endGround(n, q, a, on, ground) { const c = hueOf(n.type); pill(q.x, q.y, q.w, q.h, Math.min(7, q.h * .16)); g.globalAlpha = a; g.fillStyle = ground; g.fill(); g.shadowBlur = 0; g.globalAlpha = a * (on ? .16 : .08); g.fillStyle = c; g.fill(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = on ? 2 : 1.4; if (n.unknown) g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); }
/* A tile in a box for what holds it. The box is as high as all the wires together, so that each of them ends at it. */
function cableTile(c, e, f, x, y, w, h, live2) {
  const n = e.n, a = g.globalAlpha, y0 = y + (h - f.h) / 2 + 8, q = e.at = {x: x + 8, y: y0 + f.top, w: w - 16, h: f.h0, s: 1, t: 0}, b = {...q, zoom: true, end: e, go: () => cableInto(e)}, on = live2 && c.mouse && hits2(b, ...c.mouse), hue = f.map ? tint(n) : P[originKey(n)];
  g.fillStyle = P.field; g.fillRect(x, y, w, h); g.lineWidth = 1; g.strokeStyle = P.line; g.strokeRect(x, y, w, h);
  if (f.lay.length) { const spots = c.spots; if (!live2) c.spots = []; originDraw(c, f.lay, x + 8, y0 + f.top - ORIGIN.h - 7); c.spots = spots; } if (live2) c.spots.push(b);
  g.globalAlpha = a; if (f.map && e.sys) { endGround(n, q, a, on, P.bg); sysFace(n, q, q.y + q.h / 2, a); g.globalAlpha = a; return; }
  g.fillStyle = P.tile; g.fillRect(q.x, q.y, q.w, q.h); g.strokeStyle = on ? hue : P.line; g.strokeRect(q.x, q.y, q.w, q.h); if (on) { g.fillStyle = hue; g.fillRect(q.x - .5, q.y - 1, q.w + 1, 2); }
  if (f.map) { const h0 = hot; if (on) hot = n; try { tile(n, q, a); } finally { hot = h0; } g.globalAlpha = a; return; }
  const at = q.y + (q.h - 34) / 2; g.fillStyle = hue; g.fillRect(q.x, q.y, 2.5, q.h); g.fillStyle = P.ink; put(e.name, q.x + 11, at + 8, 13.5, CODEB, q.w - 36); g.fillStyle = on ? P.hue : P.dim; right('⤢', q.x + q.w - 8, at + 8, 12, CODE); g.fillStyle = P.dim; put(f.sub, q.x + 11, at + 25, 10.5, CODE, q.w - 20);
}
/* The whole value of the recorded run, on as many lines as it has parts, and if the wire has only its start. */
const wholeValue = (v, call) => v.v === undefined || !call ? v.real : (v.bad ? 'fails: ' : '') + runSaid(call.run, () => rfull(v.v)), cutValue = v => !!v.real && /…/.test(v.real);
/* What one strand says. Short words stand on the wire. What does not fit becomes an element on it, which opens into all of it, and
   so does every value of the recorded run, with its name above. `same`: another strand here is an element, so this one is too.
   `cap` is the height it may have when there is not room for all. */
function strandFit(p, v, call, max, px, cap, same) {
  const label = (v.word ? v.word + (/^[\w$., ]+$/.test(v.word) && v.says && !p.t && p.r && p.r.kind === 'calls' ? ': ' : ' ') : '') + v.says + (v.use ? ', ' + v.use : ''), wide = s => textW(s, CODE) * px;
  const cut = v.all || wide(label) > max, code = v.all ? v.all.split('\n') : [label], title2 = v.all && v.word || (v.way < 0 ? 'what comes back' : 'what goes in');
  if (!v.real) return !cut && (!same || v.dim || /^(…|nothing|given back)$/.test(v.says)) ? {lines: [label], h: cap || 30} : {lines: [], chip: clip(label, CODE, px, max - 76), full: {title: title2, lines: code}, h: cap || 38};
  const rows = wholeValue(v, call).split('\n'), low = cap && cap < 46;      /* no room for the name above it: then the name is in it */
  return {lines: low ? [] : [clip(label, CODE, px * .92, max)], chip: clip((low ? label + ' = ' : '') + String(v.real).replace(/\s+/g, ' '), CODE, px, max - 76), full: cut ? {title: title2, lines: [...code, '', 'in this run:', ...rows]} : {title: label, lines: rows}, h: cap || 58};
}
const chipWide = (f, px) => f.chip ? textW(f.chip, CODE) * px + 38 : 0;
/* That element: small on the wire, with the start of the words. */
function noteChip(c, p, j, f, mid, y, w, px, ink, hue, live2) {
  const e = (p.notes ||= [])[j] ||= {kind: 'end', kids: [], of: p, note: true, w: 1}, text = f.full.lines.join('\n'); if (e.text !== text) { e.text = text; e.fit = null; e.scroll = 0; } e.name = f.full.title || 'what passes'; e.hue = hue; e.ink = ink;
  const b = e.at = {x: mid - w / 2, y: y - 12, w, h: 24, zoom: true, end: e, go: () => cableInto(e)}, on = live2 && c.mouse && hits2(b, ...c.mouse); if (live2) c.spots.push(b);
  g.fillStyle = on ? P.lift : P.tile; g.fillRect(b.x, b.y, w, 24); g.lineWidth = 1; g.strokeStyle = on ? P.hue : P.line; g.strokeRect(b.x, b.y, w, 24); g.fillStyle = hue; g.fillRect(b.x, b.y, 2.5, 24); g.fillStyle = ink; put(f.chip, b.x + 11, y + .5, px, CODE); g.fillStyle = on ? P.hue : P.dim; right('⤢', b.x + w - 7, y + .5, 11, CODE);
}
/* Open, it is a card with all of the words, each on as many lines as it needs. */
function noteFit(e, W1, full) {
  const key = W1 + ' ' + full + ' ' + e.text; if (e.fit && e.fit.key === key) return e.fit; const px = 12.5, max = Math.max(160, Math.min(W1 - 64, 680)), most = Math.max(2, Math.floor((full - 78) / 17)); const lines = e.text.split('\n').flatMap(s => { const ind = s.search(/\S/), l = wireWrap(s, px, max, 1e4); return l.map((t, i) => i ? ' '.repeat(Math.max(0, ind) + 2) + t : t); }); e.lh = 17; e.total = lines.length; e.rows = Math.min(most, lines.length);
  return e.fit = {key, px, lines, w: clamp(Math.max(...lines.map(s => textW(s, CODE) * px), textW(e.name, CODE) * 11) + 36, 260, W1 - 28) + 28, h: 40 + e.rows * 17 + 18 + 20};
}
function cableNote(c, e, z, a) {
  const f = noteFit(e, W - room().l - room().r, c.full), B = endBox(e, f.w - 28, f.h - 20), A = e.at || B, t = ease(0, 1, z), R = e.R = {x: lerp(A.x, B.x, t), y: lerp(A.y, B.y, t), w: lerp(A.w, B.w, t), h: lerp(A.h, B.h, t)}; if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.shadowColor = P.shade; g.shadowBlur = 24 * Math.min(1, z * 4); g.fillStyle = z < .1 ? P.tile : P.card; g.fillRect(R.x, R.y, R.w, R.h); g.shadowBlur = 0; g.lineWidth = 1; g.strokeStyle = e.hue; g.strokeRect(R.x, R.y, R.w, R.h); g.fillStyle = e.hue; g.fillRect(R.x, R.y, 2.5, R.h); if (z > .1) corners(R.x, R.y, R.w, R.h, e.hue); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip();
  const first = 1 - ease(.1, .4, z), all = ease(.35, .85, z); if (first > 0) { g.globalAlpha = a * first; g.fillStyle = e.ink; put(clip(f.lines[0], CODE, 12, R.w - 30), R.x + 11, R.y + 12.5, 12, CODE); }
  if (all > 0) { g.globalAlpha = a * all; g.fillStyle = P.dim; put(e.name, R.x + 16, R.y + 18, 11, CODE, R.w - 32); g.fillStyle = P.line; g.fillRect(R.x + 16, R.y + 31, R.w - 32, 1); g.fillStyle = e.ink; const cw = textW('m', CODE) * f.px, from = Math.round(e.scroll = clamp(e.scroll || 0, 0, e.total - e.rows));
    f.lines.slice(from, from + e.rows).forEach((s, i) => put(s.trim(), R.x + 16 + Math.max(0, s.search(/\S/)) * cw, R.y + 49 + i * 17, f.px, CODE));
    /* More than the screen holds: the rest is reached by dragging and with the arrow keys, as with code. */
    if (e.total > e.rows) { const h0 = R.h - 40, b = Math.max(22, h0 * e.rows / e.total); g.fillStyle = P.faint; g.fillRect(R.x + R.w - 6, R.y + 36 + (h0 - b) * from / (e.total - e.rows), 2.5, b); } }
  g.restore(); g.globalAlpha = 1;
}
/* What the whole place needs, kept as long as the screen is the same: the two elements, and between them room for the words. */
function placeFit(c, p, W1, full) {
  const key = W1 + ' ' + full; if (p.fit && p.fit.key === key) return p.fit; const [ea, eb] = placeEnds(p), side = Math.max(96, Math.min(330, (W1 - 28 - 150) / 2)), A = tileFit(ea, side), B = tileFit(eb, side), runs = p.runs || [], lists = runs.length ? runs.slice(0, 6).map(r => [r, strandsOf(p, r, 90)]) : [[null, strandsOf(p, null, 90)]], px = 12; sameSize(A, B);
  const all = (max, same) => lists.map(([run, l]) => l.map(v => strandFit(p, v, run, max, px, 0, same))), wide = Math.max(0, ...all(1e4).flat().map(f => Math.max(...f.lines.map(s => textW(s, CODE) * px), Math.min(chipWide(f, px), 280))));
  const gap = clamp(wide + 120, 150, Math.max(150, Math.min(400, W1 - 28 - 2 * A.w))), same = all(gap - 44).flat().some(f => f.chip), fits = all(gap - 44, same), mid = Math.max(...fits.map(l => l.reduce((s, f) => s + f.h, 0)));
  /* The same room is kept above and below the wires, so that they stand in the middle of the elements. */
  const pad = runs.length ? 22 : p.sure ? 6 : 18; return p.fit = {key, A, B, side: A.w, pad, same, chip: Math.max(0, ...fits.flat().map(f => chipWide(f, px))), w: Math.min(W1, Math.max(Math.min(W1, 440), 2 * A.w + gap + 28)), h: Math.min(full, Math.max(A.h, mid + 2 * pad) + 20)};
}
/* ---- An element that the map has is shown as the map shows it: a tile, that grows into its card, that opens into its code. ---- */
const onMap = e => !e.note && e.n.w > 0 && typeof tile === 'function';
/* How large it is when it is open: its code at a size that reads well, and no larger than the room. */
function endView(e, bw, bh) {
  const n = e.n; if (e.sys) furnish(n); if (!n.code && !n.kids.length || n.inflow) { const w = Math.min(FULL, bw); return {kk: 0, w, h: Math.min(wants(n, FULL, 330), bh)}; }
  let kk = Math.min(bw / n.w, bh / n.h); if (n.code) { const all = bw * n.em / n.w; kk = (all >= 7.4 ? Math.min(all, 10.5) : clamp(bw / n.colw, 6.5, 10.5)) / n.em; } /* No higher than its lines: on the map it has the height of its place. */ const high = n.code && n.per ? Math.min(n.h, n.head + (Math.min(n.per, e.total || n.per) * LH + 3) * n.em) : n.h; return {kk, high: high * kk, w: Math.min(n.w * kk, bw), h: Math.min(high * kk, bh)};
}
/* What moves by itself on a part (how open it is, which rows its card has) is kept apart for the copy in the wire. */
function asOwn(e, f) {
  const n = e.n, keys = () => Object.keys(n).filter(key => key.endsWith('At') && typeof n[key] === 'number' && key.slice(0, -2) in n).flatMap(key => [key, key.slice(0, -2)]), old = {}; for (const key of keys()) { old[key] = n[key]; delete n[key]; } Object.assign(n, e.mem);
  try { f(); } finally { e.mem = {}; for (const key of keys()) { e.mem[key] = n[key]; delete n[key]; } Object.assign(n, old); }
}
/* Run something as if the camera showed this opened element, in the place it has now. */
function inEnd(e, f) {
  const n = e.n, R = e.R, V = e.fit.V, old = [cx, cy, k, pretend], kz = R.w * V.kk / e.B.w, by = kz / V.kk; k = kz; cx = n.x + (W / 2 - R.x + e.px * by) / k; cy = n.y + (H / 2 - R.y + e.py * by) / k; pretend = true;
  try { return f(); } finally { [cx, cy, k, pretend] = old; }
}
/* What an opened element has under this point, and where it stands. Beside its parts it is the nearest one, as on the map. A part that
   is as large there as it can be does not open once more. */
function endUnder(e, x, y, near) {
  if (e.kind !== 'end' || !onMap(e) || !e.n.kids.length || !e.far || !e.R || !hits2(e.R, x, y)) return null;
  return inEnd(e, () => {
    const u = dig(e.n, x, y), all = within1(e.n) || e.n, away = q => Math.hypot(Math.max(q.x - x, 0, x - q.x - q.w), Math.max(q.y - y, 0, y - q.y - q.h)), box = c => opened(c) > .5 ? {x: sx(c.x), y: sy(c.y), w: c.w * k, h: c.h * k} : spot(c); let c = u.n; if (c === e.n && near) c = all.kids.reduce((a, b) => !a || away(box(b)) < away(box(a)) ? b : a, null); if (!c || c === e.n) return null;
    const n = realPlace(c), b = box(c), at = {x: b.x, y: b.y, w: b.w, h: b.h}; if (!n.kids.length && !n.code || !(n.w > 0)) return null; const m = room(), V = endView({n, total: 0}, W - m.l - m.r - 28, cable.full - 20); return at.w * 1.1 > V.w && at.h * 1.1 > V.h ? null : {n, of: c, at};
  });
}
function endSub(e, x, y, near) { const u = endUnder(e, x, y, near); if (!u) return null; const subs = e.subs ||= new Map(); let s = subs.get(u.n); if (!s) subs.set(u.n, s = endOf(u.n, e, (u.of.uses1 || [])[0] || 0)); s.at = u.at; return s; }
function cableEndMap(c, e, z, a) {
  const n = e.n, V = endFit(e, W - room().l - room().r, c.full).V, B = endBox(e, V.w, V.h), A = e.at || B; if (a <= 0) return;
  /* From the tile to the open part, as a card does on the map. */
  const w = A.w * (B.w / A.w) ** z, s = Math.abs(B.w - A.w) < 40 ? z : (w - A.w) / (B.w - A.w), h = lerp(A.h, B.h, Math.abs(B.h - A.h) < 20 ? z : clamp(s * lerp(.6, 1, z), 0, 1)), R = {x: lerp(A.x + A.w / 2, B.x + B.w / 2, s) - w / 2, y: lerp(A.y + A.h / 2, B.y + B.h / 2, s) - h / 2, w, h, s: 1, t: 1}, o = V.kk ? ease(.62, .8, z) : 0; e.R = R;
  g.save(); g.globalAlpha = a; g.shadowColor = P.shade; g.shadowBlur = 24 * Math.min(1, z * 4); if (e.sys && o <= .5) endGround(n, R, a, true, z < .1 ? P.bg : P.card); else { g.fillStyle = o > .5 ? P.field : z < .1 ? P.tile : P.card; g.fillRect(R.x, R.y, R.w, R.h); } g.shadowBlur = 0; g.lineWidth = 1; g.strokeStyle = tint(n);
  asOwn(e, () => {
    if (o <= .5 && e.sys) { g.save(); pill(R.x, R.y, R.w, R.h, Math.min(7, R.h * .16)); g.clip(); if (z < .13) sysFace(n, R, R.y + R.h / 2, a * (1 - ease(.03, .13, z))); if (z > .1) sysCard(n, R, a * ease(.1, .28, z)); g.restore(); return; }
    if (o <= .5) { g.strokeRect(R.x, R.y, R.w, R.h); g.fillStyle = tint(n); g.fillRect(R.x - .5, R.y - 1, R.w + 1, 2); if (z > .1) corners(R.x, R.y, R.w, R.h, tint(n)); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip(); if (z < .13) tile(n, {...R, t: 0}, a * (1 - ease(.03, .13, z))); card(n, a, R, ease(.1, .28, z)); return; }
    /* Open: the camera is put where this part has this size. Code that is larger than the room is moved by dragging. */
    const was = marked, lit1 = hot, far = [Math.max(0, n.w * V.kk - B.w), Math.max(0, V.high - B.h)]; if (e.px === undefined) { e.px = e.py = 0; if (e.line && n.code && n.per) { const i = rowOf(n, e.line); e.px = (n.fx + (Math.floor(i / n.per) + .5) * n.colw * n.em) * V.kk - B.w / 2; e.py = (n.head + ((i % n.per) * LH + 1) * n.em) * V.kk - B.h / 2; } } e.px = clamp(e.px, 0, far[0]); e.py = clamp(e.py, 0, far[1]); e.far = far; e.B = B;
    if (e.line) marked = {n, line: e.line}; n.open = o; n.openAt = turn; g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip(); if (c.level === e && !c.k && c.over) hot = c.over;
    try { inEnd(e, () => { const closed = []; open(n, a, closed); paint(closed, null); }); } finally { marked = was; hot = lit1; }
    g.globalAlpha = a; g.strokeStyle = tint(n); g.strokeRect(R.x, R.y, R.w, R.h); g.fillStyle = P.soft; if (far[1] > 1) { const l = Math.max(22, R.h * B.h / (B.h + far[1])); g.fillRect(R.x + R.w - 4, R.y + 2 + (R.h - 4 - l) * e.py / far[1], 2.5, l); } if (far[0] > 1) { const l = Math.max(22, R.w * B.w / (B.w + far[0])); g.fillRect(R.x + 2 + (R.w - 4 - l) * e.px / far[0], R.y + R.h - 4, l, 2.5); }
  });
  g.restore(); g.globalAlpha = 1;
}
/* An open element: its code, as much of it as it has, or as fits. */
function endFit(e, W1, full) {
  if (e.note) return noteFit(e, W1, full);
  if (onMap(e)) { const key = W1 + ' ' + full + ' ' + e.n.w; if (e.fit && e.fit.key === key) return e.fit; const V = endView(e, W1 - 28, full - 20); return e.fit = {key, V, w: V.w + 28, h: V.h + 20}; }
  const key = W1 + ' ' + full; if (e.fit && e.fit.key === key) return e.fit; const px = 12.5, lh = e.lh = px * 1.55, cw = textW('m', CODE) * px, n = e.n, lay = originLay(n, W1 - 60), HEAD = 14 + (lay.length ? ORIGIN.h + 8 : 0) + 40;
  const all = n.path ? lineSet(n.path) : [], own = all.slice(e.from - 1, e.from - 1 + e.total), ind = e.ind = Math.min(...own.filter(s => s.trim()).map(s => s.search(/\S/)), 60), long = Math.max(0, ...own.map(s => s.trimEnd().length - ind));
  return e.fit = {key, lay, HEAD, px, w: clamp(Math.max(long * cw + 5 * cw + 46, originWide(lay) + 150, 440) + 28, Math.min(W1, 440), W1), h: Math.min(full, HEAD + Math.max(1, e.total) * lh + 30)};
}
function cableEndDraw(c, e, z, a) {
  const f = endFit(e, W - room().l - room().r, c.full), T = e.R = endBox(e, f.w, f.h), q = {x: T.x, y: T.y - CABLE.head, w: T.w, h: T.h + CABLE.head}; a *= ease(.2, .8, z); if (a > 0) { g.globalAlpha = a; g.shadowColor = P.shade; g.shadowBlur = 24; g.fillStyle = P.card; g.fillRect(T.x, T.y, T.w, T.h); g.shadowBlur = 0; g.lineWidth = 1; g.strokeStyle = P.line; g.strokeRect(T.x, T.y, T.w, T.h); }
  const n = e.n, x = q.x + 14, w = q.w - 28, top = q.y + CABLE.head, live2 = !c.k && c.level === e, hue = P[originKey(n)]; if (a <= 0) return; g.save(); g.beginPath(); g.rect(q.x, top, q.w, q.h - CABLE.head); g.clip(); g.globalAlpha = a;
  let at = top + 12; if (f.lay.length) { const spots = c.spots; if (!live2) c.spots = []; originDraw(c, f.lay, x, at); c.spots = spots; at += ORIGIN.h + 8; }
  g.fillStyle = P.ink; const l = put(e.name, x, at + 9, 15, CODEB, w - 130); g.fillStyle = P.dim; put(endSays(e) + (e.line ? ', the line is ' + e.line : ''), x, at + 28, 10.5, CODE, w - 130); if (live2) cableButton(c, 'On the map', x + w, at + 12, () => cableGo(n, e.line));
  const y0 = top + f.HEAD, h0 = q.y + q.h - y0 - 12; g.fillStyle = P.field; g.fillRect(x, y0, w, h0); g.lineWidth = 1; g.strokeStyle = P.line; g.strokeRect(x, y0, w, h0); g.fillStyle = hue; g.fillRect(x, y0, 2.5, h0); g.beginPath(); g.rect(x, y0, w, h0); g.clip();
  /* More lines than fit: the line that matters starts in the middle, and the rest is reached by dragging. */
  const px = f.px, lh = e.lh, cw = textW('m', CODE) * px, rows = e.rows = Math.max(1, Math.floor((h0 - 14) / lh)), most = Math.max(0, e.total - rows); if (e.scroll === undefined) e.scroll = e.line ? clamp(e.line - e.from - Math.floor(rows / 2), 0, most) : 0; e.scroll = clamp(e.scroll, 0, most);
  const first = Math.floor(e.scroll), off = (e.scroll - first) * lh, gut = 5 * cw, chars = Math.floor((w - gut - 24) / cw);
  for (let i = 0; i <= rows && first + i < e.total; i++) { const no = e.from + first + i, ly = y0 + 9 + lh * (i + .5) - off, mine = no === e.line; if (mine) { g.fillStyle = P.lift; g.fillRect(x + 3, ly - lh / 2, w - 4, lh); g.fillStyle = P.hue; g.fillRect(x, ly - lh / 2, 2.5, lh); } g.fillStyle = mine ? P.hue : P.faint; right(String(no), x + gut - cw + 6, ly, px * .86, CODE); if (n.path) codeLine(n.path, no, x + gut + 8, ly, px, chars, e.ind); }
  if (most > 0) { const b = Math.max(22, h0 * rows / e.total); g.fillStyle = P.faint; g.fillRect(x + w - 5, y0 + 3 + (h0 - 6 - b) * e.scroll / most, 2.5, b); }
  g.restore(); g.globalAlpha = 1;
}
/* The fields of a table that the call itself names, between its brackets. */
function fieldsAt(p) {
  if (p.fields) return p.fields; const e = p.t.ent && tableOf.get(p.t.ent), n = p.code; if (!e || !e.fields || !n.path || !p.line) return p.fields = []; const {text, mask} = sourceFrom(n.path, p.line, 0, 60), i = mask.indexOf('('), got = i >= 0 && i < mask.indexOf('\n') && between(text, mask, i); if (!got) return p.fields = [];
  const said = new Set(text.slice(i, got.end).match(/[\w$]+/g) || []); return p.fields = e.fields.map(f => f.name).filter(f => said.has(f));
}
/* What passes, each thing on its own strand: [name, what the code says, 1 when it goes to the part used, -1 when it comes back, its value in the run] */
function strandsOf(p, call, most) {
  if (p.st && !(p.r && p.r.kind === 'calls')) return stepStrands(p);
  if (p.t) { const t = p.t, out = [{word: doing(t), says: about2(t), way: 1}]; const f = fieldsAt(p); if (through(t)) out.push({word: '', says: through(t), way: 1, dim: true}); if (f.length) out.push({word: 'names', says: f.join(', '), way: 1}); if (t.type === 'database' && /^reads?$/.test(doing(t))) out.push({word: '', says: 'what it finds', way: -1}); return out; }
  const r = p.r, val = v => runSaid(call.run, () => rtext(v, most)); if (r.kind !== 'calls') return r.sets !== undefined ? [{word: r.op === '=' ? 'set to' : r.op, says: r.sets, way: 1, all: r.whole && r.whole[0]}] : [{word: r.kind === 'extends' ? 'gets' : r.kind === 'imports' ? 'the name' : 'read', says: r.back, way: -1}];
  const args = call ? Object.entries(call.args).filter(([k]) => !/^(self|cls|this)$/.test(k)) : [], used = new Set(), out = (r.sends || []).map((s, i) => { const m = s.match(/^([\w$]+): ([^]*)$/), name = m ? m[1] : '', a = args.find(([k]) => k === name || !m && s.split('.').pop() === k) || args.length === r.sends.length && args[i]; if (a) used.add(a[0]); return {word: name || a && a[0] || '', says: m ? m[2] : s, way: 1, all: r.whole && r.whole[i], real: a ? val(a[1]) : '', v: a && a[1]}; });
  for (const [k, v] of args) if (!used.has(k)) out.push({word: k, says: r.sends ? 'left out, so its usual value' : '', dim: true, way: 1, real: val(v), v}); if (!r.sends) out.unshift({word: '', says: '…', way: 1}); else if (!out.length) out.push({word: '', says: 'nothing goes in', way: 1, dim: true});
  const got = returned(r), own = r.e.b.handsAll && got.endsWith(r.e.b.hands) ? r.e.b.handsAll : '', m = got.match(/^([\w$., ]+): ([^]*)$/), failed2 = call && call.how === 'x'; if (got || call) out.push({word: m && r.into ? m[1] : '', says: got ? m && r.into ? m[2] : got : 'given back', way: -1, all: own, use: r.use && r.use !== got ? r.use : '', real: call && call.how ? (failed2 ? 'fails: ' : '') + val(call.ret) : '', v: call && call.ret, bad: failed2}); return out;
}
/* Without room for a strand each, the last things that go in share one. What comes back keeps its own. */
function fewer(list, most, call) {
  if (list.length <= most) return list; const back2 = most > 1 ? list.filter(v => v.way < 0) : [], ins = list.filter(v => v.way > 0), n = Math.max(1, most - back2.length); if (ins.length <= n) return [...ins, ...back2];
  const rest = ins.slice(n - 1), said = rest.filter(v => !v.dim || v.real); return [...ins.slice(0, n - 1), {word: '', way: 1, says: said.map(v => (v.word ? v.word + (v.real ? ' = ' : ': ') : '') + (v.real || v.says)).join(', ') || rest[0].says, all: said.some(v => v.all || cutValue(v)) ? said.map(v => (v.word ? v.word + (v.real ? ' = ' : ': ') : '') + (v.real ? wholeValue(v, call) : v.all || v.says)).join('\n') : ''}, ...back2];
}
function cablePlace(c, r, q, x, w, a, over) {
  const p = r.n, fit = placeFit(c, p, W - room().l - room().r, c.full), [ea, eb] = placeEnds(p), into = c.k && c.k.kind === 'end' ? c.k : null, y = r.y + 10, h = (into ? fit.h : Math.max(fit.h, r.h)) - 20;
  /* While one of its elements grows, the rest stays where it was. */
  if (into) { const w0 = fit.w - 28; x = into.note ? x + (w - w0) / 2 : into === eb ? x + w - w0 : x; w = w0; }
  const L = x + fit.side, Rr = x + w - fit.side, runs = p.runs, s = p.flip ? -1 : 1, live2 = !c.k && c.level.kind !== 'end'; if (a <= 0) return; g.save(); g.beginPath(); g.rect(q.x, r.y, q.w, r.h); g.clip(); g.globalAlpha = a;
  /* With a recorded run each trip has the values of one call. Pointing between the two elements holds it. */
  const held2 = over && c.mouse[0] > L && c.mouse[0] < Rr || !!(c.k || c.level).note; if (!p.clock) p.clock = 0; if (!held2 && !calm.matches) p.clock += Math.min(step, 60); const TRIP = 5200, i = runs.length ? Math.floor(p.clock / TRIP) % runs.length : 0, call = runs[i], t = calm.matches ? .6 : p.clock % TRIP / TRIP;
  const high = Math.min(h, fit.h - 20), y1 = y + (h - high) / 2; cableTile(c, ea, fit.A, x, y1, fit.side, high, live2); g.globalAlpha = a; cableTile(c, eb, fit.B, Rr, y1, fit.side, high, live2); g.globalAlpha = a;
  /* First what goes in, then what comes back. */
  const free = high - 2 * fit.pad, mid = (L + Rr) / 2, maxw = Rr - L - 44, px = 12, shown2 = fewer(strandsOf(p, call, 90), Math.max(1, Math.floor(free / 30)), call), ins = shown2.filter(v => v.way > 0).length, two = ins && ins < shown2.length, tall = l => l.reduce((s, f) => s + f.h, 0);
  const as = (cap, same) => shown2.map(v => strandFit(p, v, call, maxw, px, cap, same)), same = fit.same || as().some(f => f.chip); let fits = as(0, same); if (tall(fits) > free + .5) fits = as(free / shown2.length, same); let at = y1 + (high - tall(fits)) / 2; const chip = Math.min(maxw - 36, Math.max(fit.chip, ...fits.map(f => chipWide(f, px))));
  if (runs.length) { g.fillStyle = P.dim; const say = 'recorded' + (runs.length > 1 ? ', ' + (i + 1) + ' of ' + runs.length : '') + (held2 && runs.length > 1 ? ', held' : ''), sw = Math.min(textW(say, CODE) * 10.5, Rr - L - 10); put(say, mid - sw / 2, y1 + 9, 10.5, CODE, Rr - L - 10); }
  shown2.forEach((v, j) => {
    const f = fits[j], d = v.way * s, hue = v.bad ? P.red : v.way < 0 ? P.back : p.hue, ink = v.bad ? P.red : v.way < 0 ? P.back : P.ink, wy = at + f.h / 2, x0 = d > 0 ? L : Rr, x1 = d > 0 ? Rr : L; at += f.h;
    g.globalAlpha = a * (v.dim ? .6 : 1); lineIn(wy, x0, x1 - d * 6, hue, p.sure, 1.4); headAt(x1, wy, d, hue, 5); g.beginPath(); g.arc(x0, wy, 3.2, 0, 7); g.fill();      /* from a dot on the one element to an arrow at the other */
    const from = v.way > 0 ? 0 : two ? .5 : 0, len = two ? .5 : 1, u = clamp((t - from) / len, 0, 1); if (!calm.matches && u > 0 && u < 1) { g.globalAlpha = a * ease(0, .08, u) * (1 - ease(.92, 1, u)); g.fillStyle = v.way < 0 ? P.back : P.ink; g.beginPath(); g.arc(d > 0 ? lerp(L + 6, Rr - 6, u) : lerp(Rr - 6, L + 6, u), wy, 3.4, 0, 7); g.fill(); } g.globalAlpha = a * (v.dim ? .8 : 1);
    if (f.chip) { if (f.lines.length) wireLines(f.lines, mid, wy - 21, px * .92, P.soft); return noteChip(c, p, j, f, mid, wy, chip, px, v.dim ? P.soft : ink, hue, live2); }
    wireLines(f.lines, mid, wy, px, v.dim ? P.soft : ink);
  });
  if (!p.sure) { g.fillStyle = P.dim; put('a best guess, from the name', L + 10, y1 + high - 7, 10.5, TEXT, Rr - L - 20); } g.restore(); g.globalAlpha = 1;
}

/* ---- The wires that are drawn by hand or by an AI: a step of a flow and a message of a sequence. Each is one place: the code that does it,
   what passes, and the code it goes to. What they are is in the flow itself, proven before the page was made: see diagrams.js. ---- */
/* The step that zooming at this point would open. A message of a sequence is a small part of the map too, that lies on its wire. */
function stepOf(u, x, y) {
  if (!onMask() || u.dive || u.behind) return null; if (u.n.msg !== undefined && !u.open && !u.row) return {L: u.n.parent, i: u.n.msg};
  return !u.row && !u.side && !u.link && (u.n === root || u.open) ? stepUnder(x, y) : null;
}
const codeIn = (top, id) => { if (!top || !id) return null; if (realId(top) === id) return top; for (const c of top.kids) { const n = codeIn(c, id); if (n) return n; } return null; };
function stepPlace(L, i) {
  const d = L.inflow, s = d.steps[i], A0 = L.lvl.parts.get(s.from), B0 = L.lvl.parts.get(s.to); if (!A0 || !B0) return null;
  /* What comes in is answered by the code it goes to; everything else is done by the code it leaves from. */
  const enter = /^(enter|picks)$/.test(s.how), at = codeIn(enter ? B0 : A0, s.at), goal = s.goal !== s.at && codeIn(B0, s.goal), a = enter ? A0 : at || A0, b = enter ? at || B0 : goal || B0, has = n => n && n.range && n.path && s.line >= n.range.startLine && s.line <= n.range.endLine;
  /* A call is read where it stands, as on the map: what it is given and what comes back. */
  const from = N.get(s.at), on = (e, t) => e.kind === 'calls' && (e.sites || []).find(t => t.line === s.line), edges = from && realId(from) === s.at && /^(direct|through|own)$/.test(s.how) && !/^(table|kind) /.test(s.goal || '') ? from.outs.filter(e => on(e)) : [], e = edges.find(e => realId(e.b) === s.goal) || edges.find(e => (s.via || []).includes(realId(e.b))) || (edges.length === 1 ? edges[0] : null);
  const mid = n => { const q = boxNow(n); return q.x + q.w / 2; };
  return {kind: 'place', kids: [], w: 1, st: {L, i, s, d}, r: e ? reading(e, on(e)) : null, a, b, on: (enter || /^(reach|on|round|holds)$/.test(s.how) ? [b, a] : at ? [a] : [a, b]).find(has) || null, line: s.line || 0, sure: true, hue: stepHue(s), name: stepSays(s), flip: mid(A0) > mid(B0) + 1, runs: []};
}
/* What a step says when it is not a call: how the code proves it, and the line that does it. */
function stepStrands(p) {
  const {s, d} = p.st, code = (s.text || '').replace(/\s+/g, ' ').trim(), gives = s.how === 'answer' && (code.match(/^return\b\s*(.+?);?$/) || [])[1], out = [{word: '', says: gives || stepProof(s, d)[0] || stepSays(s) || 'goes on', way: 1}];
  if (code && s.line && !gives) out.push({word: 'line ' + s.line, says: code, way: 1}); if (/read/.test(s.does || '') && /^table /.test(s.goal || '')) out.push({word: '', says: 'what it finds', way: -1}); return out;
}
function stepCable(st, x, y) {
  const L = st.L, d = L.inflow; if (!L.lvl || isSketch(d) || isTime(d) || isStates(d)) return false; const p = stepPlace(L, st.i); if (!p) return false; const s = d.steps[st.i], line = (L.lvl.lines || []).find(l => l.i === st.i);
  mask.on = false; if (mask.lv === L) { mask.step = st.i; mask.clock = 0; maskMark(); }
  return cableBegin({w: {list: () => maskPick(st)}, st, tree: {kind: 'all', w: 1, kids: [p]}, places: [p], C: p.hue, L: partOf1(d, p.flip ? s.to : s.from).name, Rt: partOf1(d, p.flip ? s.from : s.to).name, flip: p.flip, both: false, at: [x, y], wires: line ? [line.way] : null, total: 1, say: upper(stepWord(d)) + ' ' + (st.i + 1) + (stepSays(s) ? ': ' + stepSays(s) : '')});
}
/* ---- An arrow between two layers: everything in the one that uses something in the other, as the wires between two folders. ---- */
function arrowCable(l, x, y) {
  const of = name => root.kids.find(c => c.layer && c.layer.name === name), a = of(l.from), b = of(l.to), outs = []; if (!a || !b) return false; (function walk(m) { for (const e of m.outs) if (inside(e.b, b)) outs.push(e); m.kids.forEach(walk); })(a); if (!outs.length) return false;
  const arrow = (root.arrows || []).find(r => r.g === l); return cableOpen({from: a, to: b, flow: trips({}, b, {edges: [outs, []]}), C: l.way === 'up' ? P.turn : P.hue, pts: arrow && arrow.pts, list: () => layerGroup(l)}, x, y);
}
