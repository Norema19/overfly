/* ---- Inside a wire. A wire is a place you can zoom into, like a part. It is a bundle: zoomed in on, it spreads into a few
   wires, and each of those is a bundle again, along the way the code is built: folder, file, type, method. A wire that is not a
   bundle any more is one place in the code, and opens into what passes there: the line that sends it, each value on a strand of
   its own, and the code that takes it. A run that was recorded puts its real values on the strands.
   Nothing is guessed here that the wire itself does not say: it is all read by reading() in flow.js. ---- */
let cable = null, resters = [];
const CABLE = {head: 54, row: 46, one: 250, wide: 760, most: 8, open: .52};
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
  cable = {w: one, tree, places, C: one.C || P.hue, L: name(swap ? B : A), Rt: name(swap ? A : B), flip, both: places.some(p => p.flip !== flip), at: [x, y], t: 0, to: 1, s: 1, top: 0, back: 0, past: 0, nodes, wires: w.ways || null, pts: w.pts, spots: [], mouse: null, total: ws.reduce((s, v) => s + v.flow.total, 0), want: null};
  const calls = places.filter(p => p.r && p.r.kind === 'calls').length, more = ws.some(v => !v.flow.sys && v.flow.total > v.flow.list.length), ran = places.reduce((s, p) => s + (p.runs = ranThrough(p)).length, 0);
  const list = ws.flatMap(v => v.flow.sys ? [] : v.flow.list), names = places.some(p => p.r && p.r.kind !== 'imports') ? list.filter(r => r.kind === 'imports').length : 0;
  cable.say = [calls ? words(calls, 'call') : '', places.length - calls ? words(places.length - calls, places.some(p => p.t) ? 'use' : 'other use') : '', names ? words(names, 'import') : '', more ? 'the first of ' + words(cable.total, 'place') : '', ran ? words(ran, 'time') + ' in the recorded run' : ''].filter(Boolean).join(', ');
  $('tip').hidden = true; $('said').textContent = 'Inside the line between ' + cable.L + ' and ' + cable.Rt + ': ' + cable.say; hot = null; overWire = null; peeked = null; settled(); if (typeof stepAt === 'function') stepAt(2); dirty(); return true;
}
function cableShut() { if (!cable) return; cable.to = 0; cable.want = null; settled(); dirty(); }
/* Its size: just enough for what is in it, then with the zoom to the whole free part of the screen. */
function cableBox(c = cable) {
  const m = room(), W1 = W - m.l - m.r, H1 = H - m.t - m.b, full = Math.max(60, H1 - CABLE.head), n = c.tree.kids.length, base = Math.min(full, n === 1 ? CABLE.one : Math.max(150, n * CABLE.row)), tallness = base * c.s, h = Math.min(full, tallness), grown = full > base + 1 ? (h - base) / (full - base) : 0, w0 = Math.min(W1, CABLE.wide), w = lerp(w0, W1, Math.max(grown, ease(1, 2.2, c.s)));
  const q = {w, h: h + CABLE.head}; q.x = clamp(c.at[0] - w / 2, m.l, W - m.r - w); q.y = clamp(c.at[1] - q.h / 2, m.t, H - m.b - q.h); c.full = full; c.base = base; c.len = tallness; c.top = clamp(c.top, c.lo || 0, Math.max(c.hi || 0, tallness - h, 0)); return q;
}
/* Every piece that shows by itself, with its place on the screen. A piece opens when what is inside has room for a line of text. */
function cableRows(c, q) {
  const out = [], HEAD = 24; (function lay(n, y, h, deep) {
    const min = n.kids.length ? Math.min(...n.kids.map(k => k.w)) / n.kids.reduce((s, k) => s + k.w, 0) : 0, head = n.kind === 'all' ? 0 : HEAD, opens = n.kids.length && (n.kind === 'all' || h > c.full * CABLE.open && (h - head) * min > 15);
    if (!opens) return out.push({n, y, h, deep}); if (head) out.push({n, y, h: head, all: h, deep, head: true}); const sum = n.kids.reduce((s, k) => s + k.w, 0); let at = y + head; for (const k of n.kids) { const kh = (h - head) * k.w / sum; lay(k, at, kh, deep + (head ? 1 : 0)); at += kh; }
  })(c.tree, q.y + CABLE.head - c.top, c.len, 0); return out;
}
const chainTo = (tree, n) => { const go = (m, path) => m === n ? [...path, m] : m.kids.reduce((r, k) => r || go(k, [...path, m]), null); return go(tree, []) || [n]; };
/* Where each wire of a closed bundle is drawn: [wire, its height on the screen in the middle, at its ends, the room it has]. They lie
   close together, and the more room the bundle gets the further they spread, to where each will be when the bundle opens. */
function strandsAt(c, r) {
  const {n, y, h} = r, mid = y + h / 2, sum = n.kids.reduce((s, k) => s + k.w, 0), grown = clamp(h / (c.full * CABLE.open), 0, 1), apart2 = ease(.12, 1, grown), ends2 = ease(.6, 1, grown); let at = y + 24;
  return n.kids.map((k, i) => { const kh = (h - 24) * k.w / sum, d = at + kh / 2 - mid, near2 = clamp((i - (n.kids.length - 1) / 2) * 2.2, -h * .3, h * .3); at += kh; return [k, mid + lerp(near2, d, apart2), mid + lerp(near2 * .35, d, ends2), kh]; });
}
const strandNear = (c, r, y) => strandsAt(c, r).reduce((a, b) => Math.abs(b[1] - y) < Math.abs(a[1] - y) ? b : a);
/* Where a wire is drawn now: as a piece of its own, or as one of the wires of the bundle it is still in. */
function drawnAt(c, rows, chain) {
  const r = rows.findLast(r => !r.head && chain.includes(r.n)); if (!r) return null; const next = r.n.kids.length && chain[chain.indexOf(r.n) + 1]; if (!next) return {n: r.n, y: r.y + r.h / 2, h: r.h, r}; const [k, y, , h] = strandsAt(c, r).find(s => s[0] === next); return {n: k, y, h};
}
/* Zooming goes to the wire you point at, and that wire stays where the pointer is, from the bundle down to the place in the code.
   It is chosen as soon as it can be seen, and kept as long as the pointer rests. */
function cableZoom(c, f, y) {
  const q = cableBox(c); y = clamp(y, q.y + CABLE.head + 1, q.y + q.h - 1); const rows = cableRows(c, q); let aim = c.aim && Math.abs(c.aim.y - y) < 3 ? c.aim.n : null;
  if (!aim) { const r = rows.find(r => y >= r.y && y < r.y + r.h) || rows.reduce((a, b) => Math.abs(b.y + b.h / 2 - y) < Math.abs(a.y + a.h / 2 - y) ? b : a); aim = r.n; if (r.head) while (aim.kids.length && rows.some(v => v.head && v.n === aim)) aim = aim.kids[0]; c.aim = {n: aim, y}; }
  let was = drawnAt(c, rows, chainTo(c.tree, aim)); if (was.r && was.n === aim && aim.kids.length) { c.aim.n = aim = strandNear(c, was.r, y)[0]; was = drawnAt(c, rows, chainTo(c.tree, aim)); }
  const chain = chainTo(c.tree, aim), s0 = c.s, one = !was.n.kids.length; if (f > 1 && one && was.h >= c.full - .5) return false; c.s = Math.max(1, c.s * f); c.top = 0; let q2, now2; const look = () => { q2 = cableBox(c); return now2 = drawnAt(c, cableRows(c, q2), chain); }; look();
  /* A place in the code grows no further than the card. */
  if (f > 1 && !now2.n.kids.length && now2.h > c.full) for (let i = 0; i < 5; i++) { c.s *= c.full / now2.h; look(); }
  /* How far the middle of the wire is from the pointer. A place ends in the middle of the card: it gets there bit by bit over the whole way in, never with a shove at the end. */
  const off = y - was.y, end = y - (q2.y + CABLE.head + (q2.h - CABLE.head) / 2); let to = off; if (now2.n === was.n && one) to = now2.h > was.h ? lerp(off, end, clamp((now2.h - was.h) / Math.max(.01, c.full - was.h), 0, 1)) : off * now2.h / was.h;
  /* Pointed at from the empty ground beside it, a wire comes to the pointer. */
  if (f > 1 && Math.abs(to) > now2.h / 2) to = Math.sign(to) * Math.max(now2.h / 2, Math.abs(to) / Math.sqrt(f));
  /* This can leave some ground free above or below. On the way out that ground closes again, bit by bit too. */
  let top = now2.y - y + to; if (c.s < s0) { const most = Math.max(0, c.len - (q2.h - CABLE.head)), in2 = clamp(top, 0, most); top = in2 + (top - in2) * clamp((c.s - 1) / (s0 - 1), 0, 1); }
  c.top = top; c.lo = Math.min(0, top); c.hi = top; cableBox(c); return c.s / s0 > 1.00001 || c.s < s0;
}
/* One step of the wheel. True when it was for the wire. */
function cableStep(step, x, y, near) {
  const c = cable; if (!c) { if (step <= 0 || near >= 1e9 || live() || act || mask || hand || k < fit(current()).k * .8) return false; const u = under(x, y); return !!u.wire && cableOpen(u.wire, x, y); }
  if (!c.to) return true; if (near >= 1e9) { const q = cableBox(c); x = q.x + q.w / 2; y = q.y + q.h / 2; } c.want = null;
  if (step > 0) {
    c.back = 0; if (c.t < 1) return true; if (cableZoom(c, Math.exp(step * 1.3), y)) { c.past = 0; if (cableEnd(c, y)) settled(); return true; }
    /* All the way in, the wire leads on into the code at the end you point at. */
    c.past += step; if (c.past > .35) cableOn(c, x, y); return true;
  }
  c.past = 0; if (c.s > 1.001) { cableZoom(c, Math.exp(step * 1.3), y); if (c.s <= 1.001) settled(); return true; } c.back -= step; if (c.back > .06) cableShut(); return true;
}
const cableRow = (c, y) => cableRows(c, cableBox(c)).find(r => y >= r.y && y < r.y + r.h), cableEnd = (c, y) => { const r = cableRow(c, y); return !!r && !r.n.kids.length && r.h >= c.full - 1; };
function cableOn(c, x, y) { const r = cableRow(c, y), q = cableBox(c); if (!r || r.n.kids.length) return; const right2 = x > q.x + q.w / 2; cableGo(r.n, right2 === r.n.flip); }
/* To the code at one end: `sends` is the end that uses the other. */
function cableGo(p, sends) { cable = null; settled(); if (p.t) return p.t.n && (sends ? p.b !== p.t.n : p.a !== p.t.n) && isSys(sends ? p.a : p.b) ? go(p.t.n, p.line) : go(p.code, p.line); sends ? go(p.a, p.line) : go(p.b); }

/* ---- The pointer. In an open wire everything belongs to it. ---- */
function cableHover(x, y) { cable.mouse = [x, y]; const s = cable.spots.findLast(s => hits2(s, x, y)); cv.classList.toggle('wired', !!s && !s.zoom); cv.classList.toggle('hit', !!s && !!s.zoom); $('tip').hidden = true; if (hot) hot = null; dirty(); }
function cableClick(x, y) { const c = cable, s = c.spots.findLast(s => hits2(s, x, y)); if (s) return s.go(); if (!hits2(cableBox(c), x, y)) cableShut(); }
function cableSlide(dy) { cable.want = cable.aim = null; cable.lo = cable.hi = 0; cable.top += dy; cableBox(); dirty(); }
/* A click on a piece zooms until it is open. */
function cableTo(n) { const c = cable, q = cableBox(c), r = cableRows(c, q).find(r => r.n === n); if (!r) return; c.aim = null; c.want = {n, t0: now, h: n.kids.length ? c.full : Math.min(c.full, 330)}; dirty(); }
function cableFly(c) {
  const v = c.want; if (!v) return; const q = cableBox(c), rows = cableRows(c, q), r = rows.find(r => r.n === v.n), h = r && (r.all || r.h); if (!r || now - v.t0 > 1500) return void (c.want = null); const f = calm.matches ? v.h / h : (v.h / h) ** (1 - Math.exp(-step / 90)); if (Math.abs(v.h / h - 1) < .02 || v.h < h) f < 1 || (c.want = null); else { c.s = Math.max(1, c.s * f); }
  c.lo = c.hi = 0; const q2 = cableBox(c), n2 = cableRows(c, q2).find(r => r.n === v.n), aim = q2.y + CABLE.head + Math.max(0, (q2.h - CABLE.head - (n2.all || n2.h)) / 2), off = n2.y - aim, e = calm.matches || !c.want ? 1 : 1 - Math.exp(-step / 90); c.top += off * e; cableBox(c); changing = true;
}
addEventListener('keydown', e => {
  if (!cable || $('dlg').open || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; const page = cableBox().h * .5; let hit = true;
  if (e.key === 'Escape') cableShut(); else if (e.key === 'ArrowDown') cableSlide(60); else if (e.key === 'ArrowUp') cableSlide(-60); else if (e.key === 'PageDown') cableSlide(page); else if (e.key === 'PageUp') cableSlide(-page); else hit = /^Arrow/.test(e.key); if (hit) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

/* ---- Drawing ---- */
function cableGlow() {
  const w = overWire; if (cable || !w || !w.ways || !w.rest) return; g.globalAlpha = .95; g.strokeStyle = w.C || P.hue; g.lineWidth = 2.6; g.beginPath(); w.ways.forEach(trace); g.stroke(); g.globalAlpha = 1;
}
function drawCable() {
  const c = cable; if (!c) return; if (c.nodes !== nodes || act || mask || hand || fly) { cable = null; return; }
  c.t = calm.matches ? c.to : clamp(c.t + (c.to ? step / 240 : -step / 180), 0, 1); if (c.t !== c.to) changing = true; if (!c.t && !c.to) { cable = null; if (mouse) setTimeout(() => { if (mouse && !cable) hover(...mouse); }); return; } if (c.t === 1) cableFly(c);
  const full = cableBox(c), e = ease(0, 1, c.t), [x0, y0] = c.at, q = {x: lerp(x0 - 34, full.x, e), y: lerp(y0 - 5, full.y, e), w: lerp(68, full.w, e), h: lerp(10, full.h, e)};
  g.globalAlpha = .78 * e; g.fillStyle = P.bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.strokeStyle = c.C; g.lineWidth = lerp(2.6, 5, e); g.beginPath(); if (c.wires) c.wires.forEach(trace); else if (c.pts) c.pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
  g.shadowColor = P.shade; g.shadowBlur = 36; g.fillStyle = P.card; g.fillRect(q.x, q.y, q.w, q.h); g.shadowBlur = 0; g.lineWidth = 1; g.strokeStyle = c.C; g.strokeRect(q.x, q.y, q.w, q.h); g.fillStyle = c.C; g.fillRect(q.x - .5, q.y - 1, q.w + 1, 2); corners(q.x, q.y, q.w, q.h, c.C);
  c.spots = []; const a = ease(.55, 1, c.t); if (a <= 0) return; g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); cableHead(c, full, a);
  g.beginPath(); g.rect(full.x, full.y + CABLE.head, full.w, full.h - CABLE.head); g.clip(); for (const r of cableRows(c, full)) if (r.y < full.y + full.h && r.y + r.h > full.y + CABLE.head) cableRowDraw(c, r, full, a);
  g.restore(); if (c.len > full.h - CABLE.head + 1) { const H1 = full.h - CABLE.head, b = Math.max(18, H1 * H1 / c.len), y = full.y + CABLE.head + (H1 - b) * c.top / (c.len - H1); g.globalAlpha = a; g.fillStyle = P.faint; g.fillRect(full.x + full.w - 4, y, 2, b); }
  g.globalAlpha = 1; if (!calm.matches) moving = true;
}
function cableHead(c, q, a) {
  g.globalAlpha = a; const y = q.y + 19, x = q.x + 14, end = q.x + q.w - 12, button = (word, right, go) => { const w = textW(word, CODE) * 10.5 + 14, b = {x: right - w, y: y - 10, w, h: 20, go}, on = c.mouse && hits2(b, ...c.mouse); g.lineWidth = 1; g.strokeStyle = on ? P.hue : P.line; g.strokeRect(b.x, b.y, w, 20); g.fillStyle = on ? P.hue : P.soft; put(word, b.x + 7, y + .5, 10.5, CODE); c.spots.push(b); return b.x - 6; };
  let to = button('Close', end, cableShut); to = button('List', to, () => { const w = c.w; cable = null; showFlow(w); }); const free = to - x - 10, half = (free - 40) / 2;
  g.fillStyle = P.ink; const l = put(clipMid(c.L, BOLD, 15, half), x, y, 15, BOLD), ax = x + l + 10; g.strokeStyle = g.fillStyle = c.C; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ax, y); g.lineTo(ax + 22, y); g.stroke(); const head = (x, s) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6 * s, y - 3.6); g.lineTo(x - 6 * s, y + 3.6); g.fill(); }; if (c.both || !c.flip) head(ax + 24, 1); if (c.both || c.flip) head(ax - 2, -1);
  g.fillStyle = P.ink; put(clipMid(c.Rt, BOLD, 15, half), ax + 34, y, 15, BOLD); g.fillStyle = P.soft; put(c.say, x, y + 20, 12, TEXT, q.w - 28); g.fillStyle = P.line; g.fillRect(q.x, q.y + CABLE.head - 1, q.w, 1);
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
  const {n, y, h} = r, x = q.x + 14 + r.deep * 12, end = q.x + q.w - 14, w = end - x, over = c.mouse && c.mouse[1] >= Math.max(y, q.y + CABLE.head) && c.mouse[1] < y + h && c.mouse[0] > q.x && c.mouse[0] < q.x + q.w; g.globalAlpha = a;
  const fresh = settle(n, r.head ? 'cHead' : 'cRow', 1, 200) * a; if (!n.kids.length && h > 118) return cablePlace(c, r, q, x, w, fresh, over);
  if (over && !r.head) { g.globalAlpha = a * .7; g.fillStyle = P.lift; g.fillRect(q.x + 1, y, q.w - 2, h); } g.globalAlpha = fresh; const mid = y + h / 2, px = clamp(h * .42, 9, 12.5);
  if (r.head) { g.fillStyle = n.hue; g.fillRect(x, y + 4, 2, r.all - 8); g.fillStyle = P.ink; const l = put(n.name, x + 9, mid, 12.5, n.kind === 'group' ? BOLD : CODEB, w * .6); g.fillStyle = P.dim; put(words(placesIn(n).length, 'place'), x + 19 + l, mid + .5, 11, CODE); return c.spots.push({x: q.x, y, w: q.w, h, zoom: true, go: () => { c.s > 1.001 ? cableZoom(c, .5, mid) : 0; dirty(); }}); }
  c.spots.push({x: q.x, y: Math.max(y, q.y + CABLE.head), w: q.w, h, zoom: true, go: () => cableTo(n)}); const col = w * .25, L = x + col, Rr = end - col, s = n.flip ? -1 : 1, many = placesIn(n).length;
  /* Too thin for words: it is a wire among wires. */
  if (h < 11) { g.globalAlpha = fresh * .7; return lineIn(mid, L, Rr, n.hue, n.sure, clamp(Math.log2(many + 1), 1, Math.max(1, h * .5))); }
  const A = senderOf(n), B = takenAs(n), [lt, rt] = n.flip ? [B, A] : [A, B]; g.fillStyle = n.flip ? P.ink : P.soft; right(lt, L - 10, mid + .5, px, CODE, col - 10); g.fillStyle = n.flip ? P.soft : P.ink; put(rt, Rr + 10, mid + .5, px, CODE, col - 12);
  if (n.kids.length) return cableFan(c, r, L, Rr, fresh, px, over);
  const [into, out] = cableText(n), reads = !into && !!out, dirn = reads ? -s : s, room2 = Rr - L - 34; lineIn(mid, L, Rr, n.hue, n.sure, 1.2); headAt(dirn > 0 ? Rr : L, mid, dirn, n.hue);
  dotsOn(c, n, L, Rr, mid, dirn, 1); if (h > 44 && into && out && n.r) { onWire(into, (L + Rr) / 2, mid - 10, px, room2, P.ink); onWire(out, (L + Rr) / 2, mid + 10, px, room2, P.back); return; }
  onWire(into && out && !n.t ? clip(into, CODE, px, room2 * .58) + '  ⇢  ' + out : into || out || n.name, (L + Rr) / 2, mid, px, room2, reads ? P.back : P.ink);
}
/* A bundle: its wires lie close together, and the more room it gets the further they spread, to where each of them will be when
   the bundle opens. So a wire never turns into a list, it comes apart. */
function cableFan(c, r, L, Rr, a, px, over) {
  const {n, y, h} = r, mid = y + h / 2, grown = clamp(h / (c.full * CABLE.open), 0, 1), ends2 = ease(.6, 1, grown), many = placesIn(n).length, bend = Math.min(90, (Rr - L) * .22), mine = over ? strandNear(c, r, c.mouse[1])[0] : null;
  strandsAt(c, r).forEach(([k, ym, ye, kh], i) => {
    /* The wire that a zoom would go to is lit. */
    const lit2 = k === mine, s = k.flip ? -1 : 1, thick = clamp(.9 + Math.log2(placesIn(k).length) * .35, .9, 3) + (lit2 ? .9 : 0); g.globalAlpha = a * (!mine ? .85 : lit2 ? 1 : .55); g.strokeStyle = k.hue; g.lineWidth = thick; g.setLineDash(k.sure ? [] : [4, 5]); g.beginPath(); g.moveTo(L, ye); g.bezierCurveTo(L + bend * .6, ye, L + bend * .4, ym, L + bend, ym); g.lineTo(Rr - bend, ym); g.bezierCurveTo(Rr - bend * .4, ym, Rr - bend * .6, ye, Rr, ye); g.stroke(); g.setLineDash([]);
    if (ends2 > .3 || i === n.kids.length >> 1) headAt(s > 0 ? Rr : L, ye, s, k.hue); g.globalAlpha = a; dotsOn(c, k, L + bend, Rr - bend, ym, s, 1);
    /* As they come apart each gets its name. */
    const said = ease(.44, .62, grown); if (said > 0 && kh > 13) { g.globalAlpha = a; onWire(k.said ??= wireName(n, k), (L + Rr) / 2, ym, clamp(kh * .4, 8.5, 11.5), Rr - L - 2 * bend, lit2 ? P.ink : P.soft, said); }
  });
  const word = 1 - ease(.26, .44, grown); if (word > 0) { g.globalAlpha = a; onWire(words(n.kids.length, 'wire') + (many > n.kids.length ? ', ' + words(many, 'place') : ''), (L + Rr) / 2, mid, px * .92, Rr - L - 34, P.soft, word); } g.globalAlpha = a;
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
function cableCode(c, n, line, x, y, w, h, head, ends, go) {
  const box = {x, y, w, h, go}, on = c.mouse && hits2(box, ...c.mouse), a = g.globalAlpha; c.spots.push(box); g.fillStyle = P.field; g.fillRect(x, y, w, h); g.lineWidth = 1; g.strokeStyle = on ? P.hue : P.line; g.strokeRect(x, y, w, h); g.fillStyle = on ? P.hue : P.ink; put(head, x + 9, y + 13, 12.5, CODEB, w - 18);
  g.fillStyle = P.dim; put(on ? h > c.full - 40 ? 'Click, or zoom on, to go to this code' : 'Go to this code' : (n.path || '') .split('/').slice(-2).join('/') + (line ? ':' + line : ''), x + 9, y + 28, 10.5, CODE, w - 18); if (!n.path) return; const px = clamp(w / 34, 10.5, 13), lh = px * 1.55, rows = Math.floor((h - 44) / lh); if (rows < 1) return;
  const list = cableLines(n, line, rows, ends), all = lineSet(n.path), toks = lex(n.path), ind = Math.min(...list.filter(i => i && (all[i - 1] || '').trim()).map(i => all[i - 1].search(/\S/)), 60), most = Math.floor((w - 20) / (textW('m', CODE) * px)); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  list.forEach((no, i) => {
    const ly = y + 44 + lh * i + lh * .3; if (!no) { g.fillStyle = P.dim; return put('…', x + 10, ly, px, CODE); } const mine = no === line; if (mine) { g.globalAlpha = a * .9; g.fillStyle = P.lift; g.fillRect(x + 1, ly - lh / 2, w - 2, lh); g.fillStyle = P.hue; g.fillRect(x, ly - lh / 2, 2.5, lh); } g.globalAlpha = a * (mine || ends ? 1 : .72);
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
  const p = r.n, y = r.y + 10, h = r.h - 20, side = w < 560 ? w * .25 : clamp(w * .33, 150, 520), L = x + side, Rr = x + w - side, runs = p.runs, s = p.flip ? -1 : 1; g.globalAlpha = a; if (r.y > q.y + CABLE.head + 1) { g.fillStyle = P.line; g.fillRect(q.x + 1, r.y, q.w - 2, 1); }
  /* With a recorded run each trip has the values of one call. Pointing between the two codes holds it. */
  const held2 = over && c.mouse[0] > L && c.mouse[0] < Rr; if (!p.clock) p.clock = 0; if (!held2 && !calm.matches) p.clock += Math.min(step, 60); const TRIP = 5200, i = runs.length ? Math.floor(p.clock / TRIP) % runs.length : 0, call = runs[i], list = strandsOf(p, call, clamp(Math.floor((Rr - L - 50) / 7.5), 16, 400)), t = calm.matches ? .6 : p.clock % TRIP / TRIP;
  const draw = (n, x) => { const sends = n === p.a; if (isSys(n)) return cableTile(c, n, p, x, y, side, h); if (p.t) return cableCode(c, n, p.line, x, y, side, h, nameAt(n), false, () => cableGo(p, true)); cableCode(c, n, sends ? p.line : 0, x, y, side, h, nameAt(n), !sends, () => cableGo(p, sends)); };
  if (p.flip) { draw(p.b, x); draw(p.a, Rr); } else { draw(p.a, x); draw(p.b, Rr); } g.globalAlpha = a;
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
  if (!p.sure) { g.fillStyle = P.dim; put('a best guess, from the name', L + 10, y + h - 7, 10.5, TEXT, Rr - L - 20); } g.globalAlpha = 1;
}
/* The end that is outside the code: a database, a queue, an address. Of a table its fields are known. */
function cableTile(c, n, p, x, y, w, h) {
  const t = p.t, e = t.ent && tableOf.get(t.ent), hue = hueOf(n.type), box = {x, y, w, h, go: () => cableGo(p, isSys(p.a))}; g.fillStyle = P.field; g.fillRect(x, y, w, h); g.lineWidth = 1; g.strokeStyle = hue; g.strokeRect(x, y, w, h); g.fillStyle = hue; put(e ? e.name : n.name, x + 9, y + 13, 12.5, CODEB, w - 18); g.fillStyle = P.dim; put(e ? n.name + ', ' + words(e.fields.length, 'field') : SYS[n.type].one, x + 9, y + 28, 10.5, CODE, w - 18);
  const said = e ? fieldsAt(p) : [], rows = Math.floor((h - 44) / 17), list = e ? [...e.fields].sort((a, b) => said.includes(b.name) - said.includes(a.name)).map(f => [f.name, f.type || '']) : [[about2(t), '']], some = list.length > rows ? list.slice(0, Math.max(0, rows - 1)) : list; some.forEach(([name, type], i) => { const ly = y + 49 + i * 17, l = (g.fillStyle = !e || said.includes(name) ? P.ink : P.soft, said.includes(name) && (g.fillRect(x, ly - 7, 2.5, 14), 0), put(name, x + 10, ly, 11.5, CODE, w - 20)); g.fillStyle = P.dim; if (type && w - l > 60) right(String(type), x + w - 9, ly, 10.5, CODE, w - l - 30); }); if (some.length < list.length && rows > 0) { g.fillStyle = P.dim; put('+ ' + (list.length - some.length) + ' more', x + 10, y + 49 + some.length * 17, 11, CODE); }
}
