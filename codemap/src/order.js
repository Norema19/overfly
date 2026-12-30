
const areaName = (n, c, f = c.filter(x => x.kind === 'folder').length, m = c.length) => stored(n) ? c.every(x => x.ent) ? upper(unitOf(n)) + 's' : 'Groups' : f === m ? c.every(x => x.svc) ? 'Services' : c.some(x => x.svc) ? 'Services and folders' : 'Folders' : f ? 'Files and folders' : group(c[0]) === 'function' ? 'Functions' : group(c[0]) === 'type' ? 'Types' : 'Files';
/* ---- Reading order. What uses something stands left of it, so links run right (or down, inside a column).
   Parts that many others use get their own strip, and parts without links here stand aside. ---- */
function order(n, c, fw, fh, ox = 0, oy = 0, inZone = false) {
  const m = c.length, index = new Map(c.map((x, i) => [x, i])), all = [];
  for (const p of n.pairs) { const i = index.get(p.a), j = index.get(p.b); if (i !== undefined && j !== undefined) all.push(p.ab >= p.ba ? {i, j, w: p.count, p} : {i: j, j: i, w: p.count, p}); }
  const edged = !inZone && !!(n.sys && n.sys.length);   /* beside what comes in and what is outside, the code itself is an area too */
  if (!all.length || m < 2) { const tall = edged ? n.w * .034 : 0, rim = tall * .3; if (edged) (n.zones ||= []).push({name: areaName(n, c), count: m, x: ox, y: oy, w: fw, h: fh, note: ''}); return scatter(c, n.pairs, fw - rim * 2, fh - tall - rim, ox + rim, oy + tall); }
  const fan = new Array(m).fill(0), out = new Array(m).fill(0); for (const l of all) { fan[l.j]++; out[l.i]++; }
  let shared = m < 12 ? [] : c.map((x, i) => i).filter(i => fan[i] >= Math.max(4, m * .25) && out[i] <= fan[i] * .5).sort((a, b) => fan[b] - fan[a]).slice(0, Math.floor(m / 5)), links, core;
  const split = () => { const s = new Set(shared); links = all.filter(l => !s.has(l.i) && !s.has(l.j)); const t = new Set(); for (const l of links) t.add(l.i).add(l.j); core = c.map((x, i) => i).filter(i => t.has(i)); };
  split(); if (core.length < Math.max(2, m * .2)) { shared = []; split(); }
  const inCore = new Set(core), inShared = new Set(shared), alone = c.map((x, i) => i).filter(i => !inCore.has(i) && !inShared.has(i));
  /* The main links: for every part the strongest one out and the strongest one in. */
  const best = [new Map(), new Map()]; for (const l of links) for (const [s, i] of [[0, l.i], [1, l.j]]) { const b = best[s].get(i); if (!b || l.w > b.w) best[s].set(i, l); }
  for (const l of all) { l.p.main = false; l.p.quiet = inShared.has(l.i) || inShared.has(l.j); l.p.flow = true; } for (const l of [...new Set(best.flatMap(b => [...b.values()]))].sort((a, b) => b.w - a.w).slice(0, 48)) l.p.main = true;

  const rank = sequence(m, core, links); for (const l of links) l.p.back = rank[l.i] > rank[l.j];
  const ahead = links.map(l => rank[l.i] < rank[l.j] ? l : {i: l.j, j: l.i, w: l.w * .3, p: l.p}), strip = shared.length, tall = n.w * .034, titled = !inZone && (strip > 0 || edged), zoned = strip > 0 || titled, foot = tall * .3;   /* an area leaves some room below its last part */
  const space = fh - ((titled ? tall + foot : 0) + (strip ? tall + (inZone ? 0 : foot) : 0)), guess = Math.sqrt(m * 1.2 * fw / space / (ASPECT * .92)); let pick = null;
  for (let C = Math.max(2, Math.floor(guess) - 2); C <= Math.max(3, Math.ceil(guess) + 3); C++) for (const extra of [0, 1, 2]) {
    const base = columns(core, ahead, rank, C, Math.ceil(core.length / C) + extra); if (!base) continue;
    /* What has no link to the others fills the room below them, in the shortest columns, or in columns of its own at the right. */
    for (let more = 0; more <= Math.min(alone.length, C - base.length); more++) {
    const cols = base.map(q => [...q]), rest = base.map(() => 0); for (let i = 0; i < more; i++) { cols.push([]); rest.push(0); }
    for (const i of alone) { let x = 0; cols.forEach((q, a) => { if (q.length < cols[x].length) x = a; }); cols[x].push(i); rest[x]++; }
    const Q = Math.max(cols.length, 2), R = Math.max(...cols.map(q => q.length)), below = Math.ceil(shared.length / Q);
    const cw = fw / Q, ch = space / (R + below), w = Math.min(cw * .7, ch * .74 * ASPECT), at = new Map(); cols.forEach((q, x) => q.forEach(i => at.set(i, x))); let flat = 0; for (const l of ahead) if (at.get(l.i) === at.get(l.j)) flat++;
    const score = stored(n) ? w * (1 - .35 * flat / Math.max(1, ahead.length)) : (w * .4 + Math.min(cw, ch * 3.9) * .42) * (1 - .6 * flat / Math.max(1, ahead.length));   /* room for a name counts as much as room for a card */ if (!pick || score > pick.score * 1.001) pick = {score, cols, rest, Q, R, below, cw, ch, w}; }
  }
  const {cols, rest, Q, R, below, cw, ch, w} = pick, h = w / ASPECT, high = ch * R, ys = lines(m, cols.map((q, x) => q.slice(0, q.length - rest[x])), ahead, rank, high / ch, rest), put = (i, x, y) => { const q = c[i]; q.w = w; q.h = h; q.slot = Math.min(cw, ch * 3.9); q.rx = ox + x - w / 2; q.ry = oy + y - h / 2; };
  cols.forEach((q, x) => { const own = q.length - rest[x]; q.slice(own).forEach((i, a) => ys[i] = own ? high / ch - rest[x] + a + .5 : (a + .5) * Math.min(R / q.length, 1.4) + Math.max(0, R - 1.4 * q.length) / 2); });
  const top = zoned && !inZone ? tall : 0; cols.forEach((q, x) => q.forEach(i => put(i, cw * (x + .5) + (fw - cw * cols.length) / 2 * (cols.length < Q ? 1 : 0), top + clamp(ys[i] * ch, h / 2, high - h / 2))));
  if (zoned) {
    const y0 = top + high + (inZone ? 0 : foot), zs = n.zones ||= []; if (!inZone) { zs.push({name: areaName(n, c), count: core.length + alone.length, x: ox, y: oy, w: fw, h: y0, note: stored(n) ? 'left points to right' : 'left uses right'}); }
    if (strip) { zs.push({name: stored(n) ? 'Many point here' : 'Used by many', count: strip, x: ox, y: oy + y0, w: fw, h: tall + below * ch + (inZone ? 0 : foot), minor: inZone, within: inZone}); shared.forEach((i, a) => put(i, cw * (a % Q + .5), y0 + tall + ch * (Math.floor(a / Q) + .5))); }
  }
  return [Q, R + below];
}
/* The order that leaves the fewest links running back. */
function sequence(m, core, links) {
  const out = new Array(m).fill(0), into = new Array(m).fill(0), next = core.map(() => null), O = new Map(core.map(i => [i, []])), I = new Map(core.map(i => [i, []])), left = [], right = [], rest = new Set(core);
  for (const l of links) { out[l.i] += l.w; into[l.j] += l.w; O.get(l.i).push(l); I.get(l.j).push(l); }
  const take = (i, list) => { rest.delete(i); list.push(i); for (const l of O.get(i)) into[l.j] -= l.w; for (const l of I.get(i)) out[l.i] -= l.w; };
  while (rest.size) { let sink, source, best, top = -1e9; for (const i of rest) { if (out[i] <= 0) { sink = i; break; } if (source === undefined && into[i] <= 0) source = i; const v = out[i] - into[i]; if (v > top) { top = v; best = i; } } if (sink !== undefined) take(sink, right); else take(source ?? best, left); }
  const rank = new Array(m).fill(-1); left.concat(right.reverse()).forEach((i, r) => rank[i] = r); return rank;
}
/* At most C columns of at most `most` parts. Neighbouring steps are joined where that puts the fewest links inside a column. */
function columns(core, links, rank, C, most) {
  const next = new Map(core.map(i => [i, []])), step = new Map(), full = []; for (const l of links) next.get(l.i).push(l.j);
  for (const i of [...core].sort((a, b) => rank[b] - rank[a])) { let s = 0; for (const j of next.get(i)) s = Math.max(s, step.get(j) + 1); while ((full[s] || 0) >= most) s++; step.set(i, s); full[s] = (full[s] || 0) + 1; }
  let cols = []; for (const i of [...core].sort((a, b) => rank[a] - rank[b])) (cols[full.length - 1 - step.get(i)] ||= []).push(i); cols = cols.filter(Boolean);
  while (cols.length > C) {
    const at = new Map(); cols.forEach((q, x) => q.forEach(i => at.set(i, x))); const cost = new Array(cols.length).fill(0); for (const l of links) if (at.get(l.j) - at.get(l.i) === 1) cost[at.get(l.i)]++;
    let b = -1, bc = 1e9; for (let x = 0; x + 1 < cols.length; x++) { const size = cols[x].length + cols[x + 1].length, v = cost[x] + size * .3; if (size <= most && v < bc) { bc = v; b = x; } }
    if (b < 0) return null; cols.splice(b, 2, cols[b].concat(cols[b + 1]));
  }
  return cols;
}
/* How high each part stands in its column: near what it is linked to, with few links crossing. */
function lines(m, cols, links, rank, R, rest = []) {
  const y = new Array(m).fill(0), near = new Map(), col = new Map(); cols.forEach((q, x) => q.forEach(i => { near.set(i, []); col.set(i, x); })); for (const l of links) { near.get(l.i).push(l.j); near.get(l.j).push(l.i); }
  const high = q => R - (rest[cols.indexOf(q)] || 0);   /* below that stands what has no links */
  const lay = q => { const R = high(q), gap = Math.min(R / q.length, 1.4), want = q.map(i => { const v = near.get(i); return v.reduce((s, j) => s + y[j], 0) / v.length; }), mid = want.reduce((s, v) => s + v, 0) / q.length, half = gap * q.length / 2, c = clamp(mid || R / 2, half, R - half); q.forEach((i, a) => y[i] = c + (a - (q.length - 1) / 2) * gap); };
  const cost = () => { let s = 0; const big = links.length > 160; for (let a = 0; a < links.length; a++) { const p = links[a], x0 = col.get(p.i), x1 = col.get(p.j), y0 = y[p.i], y1 = y[p.j]; s += Math.abs(y1 - y0) * .05; for (let x = Math.min(x0, x1) + 1; x < Math.max(x0, x1); x++) { const v = y0 + (y1 - y0) * (x - x0) / (x1 - x0); for (const i of cols[x]) if (Math.abs(y[i] - v) < .33) s += 1.5; } if (!big) for (let b = 0; b < a; b++) { const q = links[b], u0 = Math.max(x0, col.get(q.i)), u1 = Math.min(x1, col.get(q.j)); if (u1 <= u0 || x1 <= x0) continue; const Y = (l, u) => y[l.i] + (y[l.j] - y[l.i]) * (u - col.get(l.i)) / (col.get(l.j) - col.get(l.i)), d0 = Y(p, u0) - Y(q, u0), d1 = Y(p, u1) - Y(q, u1); if (d0 * d1 < -1e-9) s++; } } return s; };
  cols.forEach(q => { const R = high(q), gap = Math.min(R / q.length, 1.4); q.forEach((i, a) => y[i] = R / 2 + (a - (q.length - 1) / 2) * gap); });
  let best = cost(), keep = cols.map(q => [...q]), hold = [...y]; const turns = m > 150 ? 4 : 8;
  for (let t = 0; t < turns; t++) { for (const q of t % 2 ? [...cols].reverse() : cols) { const want = new Map(q.map(i => { const v = near.get(i); return [i, v.reduce((s, j) => s + y[j], 0) / v.length]; })); q.sort((a, b) => want.get(a) - want.get(b)); lay(q); } const v = cost(); if (v < best) { best = v; keep = cols.map(q => [...q]); hold = [...y]; } }
  cols.forEach((q, x) => q.splice(0, q.length, ...keep[x])); hold.forEach((v, i) => y[i] = v);
  if (links.length <= 60) for (let t = 0; t < 3; t++) { let won = false; for (const q of cols) for (let a = 0; a + 1 < q.length; a++) for (let b = a + 1; b < Math.min(q.length, a + 4); b++) { const i = q[a], j = q[b]; [y[i], y[j]] = [y[j], y[i]]; const v = cost(); if (v < best - 1e-6) { best = v; q[a] = j; q[b] = i; won = true; } else [y[i], y[j]] = [y[j], y[i]]; } if (!won) break; }
  return y;
}
