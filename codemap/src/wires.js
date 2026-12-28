/* ---- The ways of the wires. A wire runs only through the free space between parts, in level and upright pieces with
   round corners. What one part uses shares one trunk that branches; wires of different parts never share a track.
   Works on plain boxes: links are {a, b, net} (places in the list of boxes), or {a, exit: [side, where], net} for one that leaves at the border.
   Links of one net start at the same box and share their way as far as they can. Each link gets `res`, its corners. ---- */
function wireWays(boxes, area, links, soft = [], GAP = 7) {
  const uniq = v => { v.sort((a, b) => a - b); const o = []; for (const x of v) if (!o.length || x - o[o.length - 1] > .5) o.push(x); return o; };
  const inX = x => x > area.x0 && x < area.x1, inY = y => y > area.y0 && y < area.y1, all = boxes.concat(soft);
  const xs = uniq([area.x0, area.x1, ...all.flatMap(b => [b.x0, b.x1]).filter(inX)]), ys = uniq([area.y0, area.y1, ...all.flatMap(b => [b.y0, b.y1]).filter(inY)]);
  const X = xs.length - 1, Y = ys.length - 1, size = X * Y, mx = i => (xs[i] + xs[i + 1]) / 2, my = j => (ys[j] + ys[j + 1]) / 2, id = (i, j) => j * X + i;
  const wall = new Int32Array(size).fill(-1), slow = new Float32Array(size);
  const fill = (b, f) => { for (let j = 0; j < Y; j++) if (my(j) > b.y0 && my(j) < b.y1) for (let i = 0; i < X; i++) if (mx(i) > b.x0 && mx(i) < b.x1) f(id(i, j)); };
  boxes.forEach((b, n) => fill(b, c => wall[c] = n)); soft.forEach(b => fill(b, c => slow[c] = 1));
  /* The free room around every place, to both sides and up and down. */
  const L = new Float64Array(size), R = new Float64Array(size), T = new Float64Array(size), B = new Float64Array(size);
  for (let j = 0; j < Y; j++) { let a = area.x0; for (let i = 0; i < X; i++) { const c = id(i, j); if (wall[c] >= 0) a = xs[i + 1]; L[c] = a; } a = area.x1; for (let i = X - 1; i >= 0; i--) { const c = id(i, j); if (wall[c] >= 0) a = xs[i]; R[c] = a; } }
  for (let i = 0; i < X; i++) { let a = area.y0; for (let j = 0; j < Y; j++) { const c = id(i, j); if (wall[c] >= 0) a = ys[j + 1]; T[c] = a; } a = area.y1; for (let j = Y - 1; j >= 0; j--) { const c = id(i, j); if (wall[c] >= 0) a = ys[j]; B[c] = a; } }

  /* How full a gap is counts for the whole gap: all places side by side between the same two parts are one run. */
  const run = [new Int32Array(size), new Int32Array(size)]; { let r = 0; for (let i = 0; i < X; i++) for (let j = 0; j < Y; j++) { const c = id(i, j); if (wall[c] >= 0 || !j || wall[id(i, j - 1)] >= 0) r++; run[0][c] = r; } for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const c = id(i, j); if (wall[c] >= 0 || !i || wall[id(i - 1, j)] >= 0) r++; run[1][c] = r; } var runs = r + 1; }
  const used = [new Float32Array(size), new Float32Array(size)], full = [new Float32Array(runs), new Float32Array(runs)], TURN = 34;
  const take = (s, v) => { used[s & 1][s >> 1] += v; full[s & 1][run[s & 1][s >> 1]] += v; };
  const room = (c, d) => (d ? R[c] - L[c] : B[c] - T[c]) / GAP;
  const cost = (c, d, len) => { const u = full[d][run[d][c]], cap = Math.max(1, room(c, d) - 1); return len * (1 + .8 * u / cap) + (u >= cap ? 90 : 0) + used[1 - d][c] * 9 + (room(c, d) < 1.4 ? 40 : 0) + slow[c] * (40 + len * 4); };
  /* Where a wire can leave or enter a box: [cell, direction, side, extra cost]. */
  const doors = b => { const o = [], cy = (b.y0 + b.y1) / 2, cx = (b.x0 + b.x1) / 2, h = b.y1 - b.y0, w = b.x1 - b.x0; let i0 = xs.findIndex(x => x > b.x0 - .6), i1 = xs.findIndex(x => x > b.x1 - .6), j0 = ys.findIndex(y => y > b.y0 - .6), j1 = ys.findIndex(y => y > b.y1 - .6);
    for (let j = j0; j < j1; j++) { const y = my(j), off = Math.abs(y - cy) / h * 16 + (h > 16 && (y < b.y0 + 4 || y > b.y1 - 4) ? 40 : 0); for (const [c, side] of [[i1 < X && i1 >= 0 ? id(i1, j) : -1, 'r'], [i0 > 0 ? id(i0 - 1, j) : -1, 'l']]) if (c >= 0 && wall[c] < 0) o.push([c, 0, side, off, Math.min(B[c], b.y1) - Math.max(T[c], b.y0)]); }
    for (let i = i0; i < i1; i++) { const x = mx(i), off = Math.abs(x - cx) / w * 30 + (x < b.x0 + 6 || x > b.x1 - 6 ? 40 : 0); for (const [c, side] of [[j1 < Y && j1 >= 0 ? id(i, j1) : -1, 'b'], [j0 > 0 ? id(i, j0 - 1) : -1, 't']]) if (c >= 0 && wall[c] < 0) o.push([c, 1, side, off, Math.min(R[c], b.x1) - Math.max(L[c], b.x0)]); }
    /* A way out must be wide enough to end well inside the side of the box. */
    const wide = o.filter(d => d[4] >= Math.min(8, (d[1] ? w : h) * .3)); return wide.length ? wide : o; };
  const door = boxes.map(() => null), doorsOf = n => door[n] ||= doors(boxes[n]);
  const dist = new Float64Array(size * 2), from = new Int32Array(size * 2);

  /* Which side to leave by: the one that faces the other end. */
  const towards = (a, b, exit) => { const dir = exit ? exit[0] : b.x0 >= a.x1 - 1 ? 'r' : b.x1 <= a.x0 + 1 ? 'l' : b.y0 + b.y1 > a.y0 + a.y1 ? 'b' : 't'; return dir === 'r' ? {r: 0, l: 60, t: 34, b: 34} : dir === 'l' ? {l: 0, r: 60, t: 34, b: 34} : dir === 'b' ? {b: 0, t: 60, l: 16, r: 16} : {t: 0, b: 60, l: 16, r: 16}; };
  const seenAt = new Int32Array(size * 2); let stamp = 0; const hk = [], hs = [];
  function search(net, link) {
    stamp++; hk.length = hs.length = 0; const a = boxes[link.a], b = link.exit ? null : boxes[link.b], ex = link.exit;
    /* Never more than what is left to go: straight to the other end. */
    const left = c => { const i = c % X, x = mx(i), y = my((c - i) / X); return b ? Math.max(b.x0 - x, 0, x - b.x1) + Math.max(b.y0 - y, 0, y - b.y1) : ex[0] === 'r' ? area.x1 - x : ex[0] === 'l' ? x - area.x0 : ex[0] === 'b' ? area.y1 - y : y - area.y0; };
    const push = (f, s) => { let i = hk.length; hk.push(f); hs.push(s); while (i) { const p = (i - 1) >> 1; if (hk[p] <= f) break; hk[i] = hk[p]; hs[i] = hs[p]; i = p; } hk[i] = f; hs[i] = s; };
    const pop = () => { const s = hs[0], f = hk.pop(), t = hs.pop(), m = hk.length; if (m) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= m) break; if (c + 1 < m && hk[c + 1] < hk[c]) c++; if (hk[c] >= f) break; hk[i] = hk[c]; hs[i] = hs[c]; i = c; } hk[i] = f; hs[i] = t; } return s; };
    const reach = (s, d, p) => { if (seenAt[s] !== stamp || d < dist[s]) { seenAt[s] = stamp; dist[s] = d; from[s] = p; push(d + left(s >> 1), s); } };
    const start = new Map(), end = new Map(), out = towards(a, b, link.exit), into = b && towards(b, a);
    for (const [c, s] of net.tree) reach(s, 0, -1);
    for (const [c, d, side, off] of doorsOf(link.a)) { if (net.tree.size && net.doors.has(side + c)) continue; const s = c * 2 + d, v = off + out[side] + (net.tree.size ? 26 : 0) + used[d][c] * 12 + cost(c, d, 4); if (seenAt[s] !== stamp || v < dist[s]) { reach(s, v, -1); start.set(s, side); } }
    if (b) for (const [c, d, side, off] of doorsOf(link.b)) { const s = c * 2 + d, v = off + into[side] + used[d][c] * 12; if (!end.has(s) || end.get(s)[0] > v) end.set(s, [v, side]); }
    else { const [side, v] = link.exit; if (side === 'l' || side === 'r') { const i = side === 'r' ? X - 1 : 0; for (let j = 0; j < Y; j++) if (wall[id(i, j)] < 0) end.set(id(i, j) * 2 + 1, [Math.abs(my(j) - v) * .6 + 2, side]); } else { const j = side === 'b' ? Y - 1 : 0; for (let i = 0; i < X; i++) if (wall[id(i, j)] < 0) end.set(id(i, j) * 2, [Math.abs(mx(i) - v) * .6 + 2, side]); } }
    let best = Infinity, stop = -1; while (hk.length) {
      const f = hk[0], s = pop(), d = dist[s]; if (f >= best) break; if (f > d + left(s >> 1) + 1e-9) continue; const e = end.get(s); if (e && d + e[0] < best) { best = d + e[0]; stop = s; }
      const c = s >> 1, t = s & 1, i = c % X, j = (c - i) / X; reach(c * 2 + 1 - t, d + TURN + (xs[i + 1] - xs[i] < 3 && t ? 4 : 0), s);
      for (const q of [-1, 1]) { const i2 = t ? i : i + q, j2 = t ? j + q : j; if (i2 < 0 || j2 < 0 || i2 >= X || j2 >= Y) continue; const c2 = id(i2, j2); if (wall[c2] >= 0) continue; reach(c2 * 2 + t, d + cost(c2, t, t ? Math.abs(my(j2) - my(j)) : Math.abs(mx(i2) - mx(i))), s); }
    }
    if (stop < 0) return null; const path = []; for (let s = stop; s >= 0; s = from[s]) path.push(s); path.reverse();
    let head = []; const first = path[0]; if (net.tree.has(first)) head = net.back.get(first).slice(0, -1); const whole = head.concat(path);
    const side = net.tree.has(first) ? net.sides.get(first) : start.get(first); if (!net.tree.has(first)) net.doors.add(side + (first >> 1));
    whole.forEach((s, i) => { if (!net.tree.has(s)) { net.tree.set(s, s); net.back.set(s, whole.slice(0, i + 1)); net.sides.set(s, side); take(s, 1); } });
    return {link, states: whole, side, end: end.get(stop)[1]};
  }
  const byStart = new Map(); for (const l of links) { l.res = null; const key = l.net; if (!byStart.has(key)) byStart.set(key, []); byStart.get(key).push(l); }
  const gap = l => { const a = boxes[l.a], b = boxes[l.b]; return b ? Math.abs(a.x0 + a.x1 - b.x0 - b.x1) + Math.abs(a.y0 + a.y1 - b.y0 - b.y1) : 0; }, nets = [...byStart.values()].map(list => ({list: list.sort((a, b) => (b.first | 0) - (a.first | 0) || gap(a) - gap(b))})).sort((a, b) => gap(a.list[a.list.length - 1]) - gap(b.list[b.list.length - 1]));
  const lay = net => { net.tree = new Map(); net.back = new Map(); net.sides = new Map(); net.doors = new Set(); net.legs = net.list.map(l => search(net, l)).filter(Boolean); };
  nets.forEach(lay); for (let t = 0; t < (links.length > 150 ? 0 : links.length > 50 ? 1 : 2); t++) for (const net of nets) { for (const s of net.tree.keys()) take(s, -1); lay(net); }

  /* From places to pieces: every straight run of one net is one piece with one free number, its height or its sideways place. */
  const pieces = []; for (const net of nets) {
    const up = new Map(), find = s => { while (up.get(s) !== s) s = up.get(s); return s; }, join = (a, b) => { a = find(a); b = find(b); if (a !== b) up.set(a, b); };
    for (const s of net.tree.keys()) up.set(s, s); for (const l of net.legs) for (let i = 1; i < l.states.length; i++) if ((l.states[i] & 1) === (l.states[i - 1] & 1)) join(l.states[i], l.states[i - 1]);
    const by = new Map(); for (const s of net.tree.keys()) { const r = find(s); let p = by.get(r); if (!p) { const d = s & 1; by.set(r, p = {net, d, lo: -Infinity, hi: Infinity, touch: new Set(), ends: [], a: 0, b: 0}); pieces.push(p); } const c = s >> 1; p.lo = Math.max(p.lo, p.d ? L[c] : T[c]); p.hi = Math.min(p.hi, p.d ? R[c] : B[c]); const i = c % X; p.pos ??= p.d ? mx(i) : my((c - i) / X); }
    const pin = (p, box, side) => { const v = p.d === 1; p.ends.push(side === 'r' ? box.x1 : side === 'l' ? box.x0 : side === 'b' ? box.y1 : box.y0); const [a, b] = v ? [box.x0, box.x1] : [box.y0, box.y1], m = Math.min(5, (b - a) * .16); p.lo2 = Math.max(p.lo2 ?? -Infinity, a + m); p.hi2 = Math.min(p.hi2 ?? Infinity, b - m); p.lo3 = Math.max(p.lo3 ?? -Infinity, a); p.hi3 = Math.min(p.hi3 ?? Infinity, b); p.port = true; };
    for (const l of net.legs) {
      l.way = []; for (const s of l.states) { const p = by.get(find(s)); if (l.way[l.way.length - 1] !== p) { const q = l.way[l.way.length - 1]; if (q) { q.touch.add(p); p.touch.add(q); } l.way.push(p); } }
      pin(l.way[0], boxes[l.link.a], l.side); const last = l.way[l.way.length - 1]; if (l.link.exit) last.ends.push(l.link.exit[1]); else pin(last, boxes[l.link.b], l.end);
    }
  }
  /* A piece may slide sideways, and then the pieces it meets grow or shrink. Its room is what stays free however far they slide. */
  for (const p of pieces) { const a = Math.min(...p.ends, ...[...p.touch].map(t => t.lo)), b = Math.max(...p.ends, ...[...p.touch].map(t => t.hi)); let lo = p.lo, hi = p.hi; for (const q of boxes) { const [a0, a1, c0, c1] = p.d ? [q.y0, q.y1, q.x0, q.x1] : [q.x0, q.x1, q.y0, q.y1]; if (a1 > a + 1 && a0 < b - 1) { if (c1 <= p.pos + .01) lo = Math.max(lo, c1); else if (c0 >= p.pos - .01) hi = Math.min(hi, c0); } } if (!p.d) for (const q of soft) if (q.x1 > a + 1 && q.x0 < b - 1) { if (q.y1 <= p.pos && hi - q.y1 > 6) lo = Math.max(lo, q.y1); else if (q.y0 >= p.pos && q.y0 - lo > 6) hi = Math.min(hi, q.y0); } p.room = [lo, hi]; }
  for (const p of pieces) { [p.lo, p.hi] = p.room; const w = p.hi - p.lo, m = Math.min(p.d ? 11 : 5, w * .25); p.lo += m; p.hi -= m; if (p.port) { if (Math.max(p.lo, p.lo2) <= Math.min(p.hi, p.hi2)) { p.lo = Math.max(p.lo, p.lo2); p.hi = Math.min(p.hi, p.hi2); } else { const a = Math.max(p.room[0], p.lo3), b = Math.min(p.room[1], p.hi3); p.lo = p.hi = a <= b ? (a + b) / 2 : clamp((p.lo2 + p.hi2) / 2, p.room[0], p.room[1]); } } p.pos = clamp(p.pos, p.lo, p.hi); p.mid = (p.lo + p.hi) / 2; }
  const reachOf = p => { const v = [...p.ends, ...[...p.touch].map(t => t.pos)]; p.a = Math.min(...v); p.b = Math.max(...v); };
  for (let turn = 0; turn < (pieces.length > 250 ? 3 : 5); turn++) for (const d of [1, 0]) {
    pieces.forEach(reachOf); const list = pieces.filter(p => p.d === d), near = (p, q) => p.net !== q.net && p.a < q.b + 5 && q.a < p.b + 5, meets = list.map(() => []), seen = new Set();
    const order = list.map((p, i) => i).sort((a, b) => list[a].a - list[b].a); for (let u = 0; u < order.length; u++) for (let v = u + 1; v < order.length; v++) { const p = list[order[u]], q = list[order[v]]; if (q.a > p.b + 5) break; if (near(p, q) && p.lo < q.hi + GAP && q.lo < p.hi + GAP) { meets[order[u]].push(order[v]); meets[order[v]].push(order[u]); } }
    for (let i = 0; i < list.length; i++) { if (seen.has(i)) continue; const group = [], todo = [i]; seen.add(i); while (todo.length) { const x = todo.pop(); group.push(x); for (const y of meets[x]) if (!seen.has(y)) { seen.add(y); todo.push(y); } } arrange(group.map(x => list[x]), group, meets, d); }
  }
  /* The order of pieces that lie side by side: the one with the fewest crossings. */
  function arrange(g, ids, meets, d) {
    if (g.length === 1) { g[0].pos = g[0].mid; return; }
    const at = new Map(ids.map((x, i) => [x, i])), next = ids.map(x => meets[x].map(y => at.get(y))), sides = g.map(p => [...p.touch].map(t => [t.pos, t.a < p.pos - 1 ? 1 : 0, t.b > p.pos + 1 ? 1 : 0]));
    const over = (i, j) => { const p = g[i], q = g[j]; let s = p.hi < q.lo ? -.1 : p.lo > q.hi ? 50 : (p.mid - q.mid) * .0005; for (const [y, l, r] of sides[i]) if (r) s += y > q.a + .5 && y < q.b - .5 ? 1 : y > q.a - 5 && y < q.b + 5 ? .4 : 0; for (const [y, l, r] of sides[j]) if (l) s += y > p.a + .5 && y < p.b - .5 ? 1 : y > p.a - 5 && y < p.b + 5 ? .4 : 0; return s; };
    /* An order is good only if every piece still finds a place inside its own room. */
    const fits = (line, step) => { const rank = [], lo = []; line.forEach((i, r) => rank[i] = r); for (const i of line) { lo[i] = g[i].lo; for (const j of next[i]) if (rank[j] < rank[i]) lo[i] = Math.max(lo[i], lo[j] + step); if (lo[i] > g[i].hi + .01) return false; } return true; };
    const c = new Map(); next.forEach((v, i) => v.forEach(j => c.set(i * 4096 + j, over(i, j)))); let line = g.map((p, i) => i).sort((a, b) => g[a].pos - g[b].pos || a - b); if (!fits(line, 0)) line.sort((a, b) => g[a].lo - g[b].lo || g[a].hi - g[b].hi);
    for (let t = 0; t < 6; t++) { let won = false; for (const i of [...line]) { const u = line.indexOf(i), rest = line.filter(x => x !== i); let s = 0; const near = new Set(next[i]); for (const j of rest) if (near.has(j)) s += c.get(i * 4096 + j); let best = Infinity, bu = u, own = 0; const v = [s]; for (const j of rest) { if (near.has(j)) s += c.get(j * 4096 + i) - c.get(i * 4096 + j); v.push(s); } own = v[u]; v.forEach((x, k) => { if (x < best - 1e-9) { best = x; bu = k; } }); if (best < own - 1e-6) { rest.splice(bu, 0, i); if (fits(rest, 0)) { line = rest; won = true; } } } if (!won) break; }
    /* Each piece keeps its full distance to its neighbours, and only those in a tight spot move closer together. */
    const rank = [], own = g.map(() => GAP), step = (i, j) => Math.min(own[i], own[j]); line.forEach((i, r) => rank[i] = r); let lo, hi;
    for (let t = 0; t < 60; t++) { lo = []; hi = []; for (const i of line) { lo[i] = g[i].lo; for (const j of next[i]) if (rank[j] < rank[i]) lo[i] = Math.max(lo[i], lo[j] + step(i, j)); } for (const i of [...line].reverse()) { hi[i] = g[i].hi; for (const j of next[i]) if (rank[j] > rank[i]) hi[i] = Math.min(hi[i], hi[j] - step(i, j)); } const bad = line.filter(i => lo[i] > hi[i] + .01 && own[i] >= .6); if (!bad.length) break; for (const i of bad) own[i] *= .86; }
    for (const i of line) { let before = 0, after = 0, low = lo[i]; for (const j of next[i]) if (rank[j] < rank[i]) { before++; low = Math.max(low, g[j].pos + step(i, j)); } else after++; g[i].pos = Math.max(low, Math.min(hi[i], g[i].mid + (before - after) / 2 * own[i])); }
  }
  pieces.forEach(reachOf);
  for (const net of nets) for (const l of net.legs) {
    const w = l.way, pts = [], pt = (p, v) => p.d ? [p.pos, v] : [v, p.pos], box = boxes[l.link.a], edge = (b, s) => s === 'r' ? b.x1 : s === 'l' ? b.x0 : s === 'b' ? b.y1 : b.y0;
    pts.push(pt(w[0], edge(box, l.side))); for (let i = 1; i < w.length; i++) pts.push(w[i].d ? [w[i].pos, w[i - 1].pos] : [w[i - 1].pos, w[i].pos]); const z = w[w.length - 1];
    if (l.link.exit) { const [s, v] = l.link.exit; pts.push(pt(z, v)); pts.push(s === 'r' ? [area.x1, v] : s === 'l' ? [area.x0, v] : s === 'b' ? [v, area.y1] : [v, area.y0]); } else pts.push(pt(z, edge(boxes[l.link.b], l.end)));
    l.link.res = {pts, side: l.side, end: l.end};
  }
  return pieces;
}
