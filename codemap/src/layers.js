/* ---- Layers: the project from far off, as whoever thinks about its architecture sees it. layers.js one folder up says which layers there are, in which
   order, and which links go back up or skip one. While they are on, each layer is one large part of the map: it says what it is for, what it holds, what
   comes in, what it reaches outside and what others use of it, and opens like any part, with everything inside and its links. Between them stands one
   arrow for all links from one to another. `root.bands` says that they are laid out, `n.layer` that a part is one of them. ---- */
let layersOn = false, layered = null, layerOrder, layerPick = null, layerOver = null;
const layerWords = () => M.layers && M.layers.described, layersGiven = () => { const o = layerOrder !== undefined ? layerOrder : M.layers || null, d = layerWords(); return d ? {...o, described: d} : o; }, layerKey = g => g.from + '\n' + g.to;
/* Called while the map is loaded, before anything is counted or placed. */
function layersLay(data) {
  layered = null; layerPick = layerOver = null; if (!layersOn || data.mask) return; const r = layered = LAYERS.make({nodes: data.nodes, edges: data.edges, touches: data.touches, text: p => data.sources[p], gone: p => !N.has(p), given: layersGiven()}); if (!r.layers.length) return;
  const leaves = n => n.kind === 'folder' || n === root ? n.kids.flatMap(leaves) : [n], byPath = new Map(leaves(root).map(n => [n.path, n])), taken = new Set(), fresh = [], gone = new Map();
  /* The fewest parts that hold just these files: whole folders where they can be. */
  const cover = (n, has) => { if (n !== root && n.kind !== 'folder') return has(n) ? [n] : []; const all = leaves(n); return n !== root && all.length && all.every(has) ? [n] : n.kids.flatMap(c => cover(c, has)); };
  const make = (f, kids) => { let n = kids.length === 1 && kids[0].kind === 'folder' ? kids[0] : null; if (!n) { const came = []; /* A folder that holds nearly all of it would be one more door to go through. */ for (let i = 0; i < 9 && kids.length < 4; i++) { const big = kids.filter(c => c.kind === 'folder' && c.kids.length).sort((a, b) => (b.loc || 0) - (a.loc || 0))[0]; if (!big) break; came.push(big); kids = kids.flatMap(c => c === big ? c.kids : [c]); } n = {id: 'layer:' + f.name, kind: 'folder', path: '', range: null, signature: null, doc: null, summary: r.by === 'job' && LAYERS.JOBSAY[f.name] ? {text: LAYERS.JOBSAY[f.name]} : null, loc: kids.reduce((s, c) => s + (c.loc || 0), 0), kids, outs: [], ins: []}; for (const c of kids) c.parent = n; N.set(n.id, n); fresh.push(n); for (const c of came) gone.set(c, n); } n.layer = f; n.name = f.name; if (f.says) n.summary = null; return n; };
  const found = r.layers.map(q => q.map(f => { const set = new Set(f.list.map(p => byPath.get(p)).filter(Boolean)), whole = f.path && N.get(f.path), kids = whole ? [whole] : cover(root, n => set.has(n)); for (const c of kids) for (const n of leaves(c)) taken.add(n); return [f, kids]; }).filter(([, kids]) => kids.length)).filter(q => q.length);
  const beside = cover(root, n => !taken.has(n)), rows = found.map(q => q.map(([f, kids]) => make(f, kids))), rest = beside.length ? make({name: r.by === 'job' ? LAYERS.NOJOB : 'In no layer', rest: true, list: beside.flatMap(leaves).map(n => n.path), files: beside.flatMap(leaves).length}, beside) : null;
  root.kids = [...rows.flat(), ...(rest ? [rest] : [])]; for (const c of root.kids) c.parent = root; root.bands = {rows, rest};
  const kept = new Set([root]); (function walk(n) { for (const c of n.kids) { kept.add(c); walk(c); } })(root); for (const [id, n] of N) if (!kept.has(n)) N.set(id, gone.get(n) || root); nodes = nodes.filter(n => kept.has(n)); nodes.push(...fresh);
}
/* What there is to know about a layer, read from the code and from git. */
function layerFacts(n) {
  if (n.facts) return n.facts; const own = new Set(n.layer.list), outs = new Map(), into = new Map(), doors = new Map(), h = M.history && M.history.files; let changes = 0; if (h) for (const p of own) changes += h[p] || 0;
  (function walk(m) { for (const t of m.touch || []) { const side = SYS[t.type].side; if (side === 'in') into.set(t.type, (into.get(t.type) || 0) + 1); else if (!t.table) { const name = t.s && t.s.name && t.s.name.length < 40 ? t.s.name : SYS[t.type].one, key = t.type + name; if (!outs.has(key)) outs.set(key, {type: t.type, name, count: 0}); outs.get(key).count++; } } m.kids.forEach(walk); })(n);
  for (const g of layered.links) if (g.to === n.name && !n.layer.rest) for (const l of g.list) { if (!doors.has(l.to)) doors.set(l.to, new Set()); doors.get(l.to).add(l.from); }
  const used = p => (doors.get(p) || {size: 0}).size, weight = c => c.kind === 'folder' ? c.kids.reduce((s, m) => s + weight(m), 0) : used(c.path);
  /* On the card, one folder that holds nearly everything says little: what is in it stands there instead. */
  let tops = [...n.kids]; for (let i = 0; i < 9 && tops.length < 4; i++) { const big = tops.filter(c => c.kind === 'folder' && c.kids.length).sort((a, b) => (b.loc || 0) - (a.loc || 0))[0]; if (!big) break; tops = tops.flatMap(c => c === big ? c.kids : [c]); }
  const byUse = list => list.sort((a, b) => weight(b) - weight(a) || (b.loc || 0) - (a.loc || 0)); byUse(tops);
  return n.facts = {tops, changes, into: [...into].map(([type, count]) => ({type, count})), outs: [...outs.values()].sort((a, b) => b.count - a.count), doors: [...doors].map(([path, by]) => ({path, n: N.get(path), by: by.size})).sort((a, b) => b.by - a.by), parts: byUse([...n.kids]),
    up: layered.links.filter(g => g.from === n.name && g.way === 'up').reduce((s, g) => s + g.count, 0), says: n.layer.says || layered.by === 'job' && LAYERS.JOBSAY[n.layer.name] || (n.summary ? n.summary.text.replace(/`+/g, '') : '') || (aiOf(n) ? aiLines(n, 400).join(' ') : ''), byAi: !!n.layer.says || layered.by !== 'job' && !n.summary && !!aiOf(n)};
}
/* ---- Where they stand ---- */
function bandsPlace(n, fw, fh) {
  const {rows, rest} = n.bands, r = layered, edge = n.w * .018, row = new Map(); rows.forEach((q, i) => q.forEach(c => row.set(c.name, i))); const far = r.links.filter(g => row.has(g.from) && row.has(g.to)), step = g => row.get(g.to) - row.get(g.from);
  /* What goes up has a lane at the left; what goes past a row has one at the right. The strongest get a line, the sidebar has all. */
  const ups = far.filter(g => g.way === 'up').slice(0, 4), past = far.filter(g => g.way !== 'up' && step(g) > 1).slice(0, 4), next = far.filter(g => step(g) === 1), lane = fw * (innerWidth < 700 ? .04 : .026), x0 = edge + (ups.length ? lane * (ups.length + .7) : 0), wide1 = edge + fw - (past.length ? lane * (past.length + .7) : 0) - x0;
  const gap = Math.min(fh * .06, fh * .3 / rows.length), most = rest ? .5 : 0, high = Math.min(wide1 * .24, (fh - gap * (rows.length - 1 + (rest ? 1 : 0))) / (rows.length + most)), all = high * (rows.length + most) + gap * (rows.length - 1 + (rest ? 1 : 0)); let y = Math.max(0, (fh - all) / 2);
  for (const q of rest ? [...rows, [rest]] : rows) { const h = q[0] === rest ? high * most : high, w = (wide1 - gap * (q.length - 1)) / q.length; q.forEach((c, i) => { c.card = {x: x0 + i * (w + gap), y, w, h, first: !i, last: i === q.length - 1}; c.h = h; c.w = Math.min(w, h * n.w / n.h); c.h = c.w * n.h / n.w; c.slot = w; c.rx = c.card.x - edge + (w - c.w) / 2; c.ry = y + (h - c.h) / 2; }); y += h + gap; }
  const at = new Map(rows.flat().map(c => [c.name, c])); n.arrows = [...next.map(g => ({g, kind: 'next'})), ...past.map((g, i) => ({g, kind: 'past', lane: i})), ...ups.map((g, i) => ({g, kind: 'up', lane: i}))].map(a => ({...a, a: at.get(a.g.from), b: at.get(a.g.to)})); n.gap = gap; n.lane = lane; return [8, 6];
}
const restLayer = n => ({x: sx(n.parent.x + n.card.x), y: sy(n.parent.y + n.card.y), w: n.card.w * k, h: n.card.h * k, s: 1, t: 1});
/* ---- One layer, closed: the larger it is, the more it says ---- */
function layerCard(n, q, a, fade = 1, top = q.h) {
  if (q.x > W || q.y > H || q.x + q.w < 0 || q.y + q.h < 0) return; const F = layerFacts(n), f = n.layer, on = n === hot || n === sel, hue = f.rest ? P.dim : P.hue, u = clamp(Math.min(q.w / (q.w < 640 ? 430 : 890), top / (f.rest ? 74 : 108)), .74, 1.7), pad = 16 * u, linked = !picked() || picked().split('\n').includes(n.name); a *= linked ? 1 : .45;
  g.globalAlpha = a; g.fillStyle = f.rest ? P.field : P.card; g.fillRect(q.x, q.y, q.w, q.h); g.lineWidth = on ? 2 : 1.2; g.strokeStyle = hue; g.globalAlpha = a * (on ? 1 : f.rest ? .5 : .7); if (f.rest) g.setLineDash([5, 5]); g.strokeRect(q.x, q.y, q.w, q.h); g.setLineDash([]); g.globalAlpha = a; if (!f.rest) { g.fillStyle = hue; g.fillRect(q.x - 1, q.y - 1, 5, q.h + 2); } if (on) corners(q.x, q.y, q.w, q.h, hue);
  q = {...q, h: top}; g.globalAlpha = a = a * fade; const x = q.x + pad + 4, end = q.y + q.h - 7 * u, cols = q.w / u, left = cols > 560 ? q.w * (cols > 860 ? .36 : .5) - pad : q.w - pad * 2; let y = q.y + Math.min(21 * u, q.h / 2);
  /* What it is */
  const room1 = left - 4, size = clamp(room1 * .72 / textW(n.name, BOLD), 12 * u, 19 * u); g.fillStyle = P.ink; const nw = Math.min(put(n.name, x, y, size, BOLD, room1) || 1e9, textW(n.name, BOLD) * size), count = words(f.files, 'file'); g.fillStyle = P.dim; if (room1 - nw > textW(count, CODE) * 11 * u + 12 * u) put(count, x + nw + 10 * u, y + 1, 11 * u, CODE);
  y += 21 * u; const facts = [n.loc ? words(n.loc, 'line') : '', F.changes ? words(F.changes, 'change') + ' in a year' : ''].filter(Boolean).join(', '), foot = facts || F.up ? 1 : 0, lines = F.says ? wrapText(F.says, 12.5 * u, room1 - (F.byAi ? aiMark.width * u : 0)) : [], fit1 = Math.max(0, Math.min(lines.length, 4, Math.floor((end - y - Math.min(1, foot) * 15 * u + 8 * u) / (16 * u))));
  for (let i = 0; i < fit1; i++) { const m = F.byAi ? aiMark.width * u : 0; if (!i && m) aiMark(x, y, u); g.fillStyle = P.soft; put(i === fit1 - 1 && lines.length > fit1 ? clipWord(lines[i] + ' ' + lines[i + 1], TEXT, 12.5 * u, room1 - m) : lines[i], x + m, y, 12.5 * u, TEXT, room1 - m); y += 16 * u; }
  if (foot && y < end) { let fx = x; if (F.up) { const t = words(F.up, 'link goes', 'links go') + ' back up'; g.fillStyle = P.turn; put(t, x, y, 11.5 * u, BOLD, room1); fx += textW(t, BOLD) * 11.5 * u + 10 * u; } g.fillStyle = P.dim; if (facts && x + room1 - fx > 40 * u) put(facts, fx, y, 11 * u, TEXT, x + room1 - fx); }
  if (cols <= 560) { if (foot) y += 18 * u; if (y + 11 * u > end) return; let bx = x; for (const c of F.tops) { const name = chipSay(c), w = Math.min(textW(name, BOLD) * 11.5 * u + 32 * u, q.w * .6); if (bx + w > q.x + q.w - pad) break; layerChip(c, n, bx, y - 6 * u, w, 20 * u, u, fade, name); bx += w + 6 * u; } return; } const free = q.w - left - pad * 3, three = cols > 860, w2 = three ? free * .52 : free, x2 = q.x + left + pad * 2, head = (s, x, w) => { g.fillStyle = P.dim; put(s, x, q.y + 15 * u, 10 * u, CODE, w); };
  /* What it holds, as parts that can be gone into. The ones that others use most come first. */
  { const th = 21 * u, step = 26 * u, per = Math.max(1, Math.floor(w2 / (128 * u))), tw = (w2 - (per - 1) * 7 * u) / per, high = Math.max(1, Math.floor((q.h - 26 * u - 4 * u) / step)), slots = per * high, all = F.tops, shown1 = all.length > slots ? slots - 1 : all.length; head(f.rest ? 'holds' : 'holds, most used first', x2, w2);
    for (let i = 0; i < Math.min(all.length, slots); i++) { const tx = x2 + (i % per) * (tw + 7 * u), ty = q.y + 26 * u + Math.floor(i / per) * step; if (i === shown1) { g.fillStyle = P.soft; put('and ' + (all.length - shown1) + ' more', tx + 6 * u, ty + th / 2, 11.5 * u, TEXT, tw); break; }
      const c = all[i]; layerChip(c, n, tx, ty, tw, th, u, fade, chipSay(c)); } }
  if (!three) return; const x3 = x2 + w2 + pad, w3 = q.x + q.w - pad - x3; let yy = q.y + 15 * u;
  /* What comes in, what it reaches outside, and what the others use of it. */
  const ends = [...F.into.map(m => ({type: m.type, text: m.count + ' ' + wordOf(m)})), ...F.outs.map(o => ({type: o.type, text: o.name}))]; if (ends.length) { let bx = x3; for (const e of ends) { const w = Math.min(w3, 20 * u + textW(e.text, CODEB) * 9.9 * u + 6 * u); if (bx + w > x3 + w3 && bx > x3) { bx = x3; yy += 22 * u; if (yy + 9 * u > end) break; } bx += badge(e.type, e.text, bx, yy - 9 * u, 18 * u, w3) + 6 * u; } yy += 22 * u; }
  if (F.doors.length && yy + 19 * u < end) { g.fillStyle = P.dim; put('others use', x3, yy, 10 * u, CODE, w3); yy += 16 * u; for (const d of F.doors) { if (yy + 3 * u > end) break; const over = overRow === d.n && d.n, many = words(d.by, 'file'), mw = textW(many, CODE) * 10 * u; g.fillStyle = over ? P.hue : P.ink; put(fileSay(d.path).replace(/(.)\.\w+$/, '$1'), x3, yy, 11.5 * u, TEXT, w3 - mw - 10 * u); g.fillStyle = P.dim; right(many, x3 + w3, yy, 10 * u, CODE); if (d.n && fade === 1) spots.push({x: x3, y: yy - 8 * u, w: w3, h: 16 * u, n: d.n, of: n}); yy += 16 * u; } }
}
/* On the way into a layer its words stay on top, and the room below fills with what is inside, as the same map that opens in the end. */
function layerGrown(d, n, q, fade) {
  const top = Math.min(q.h, d.from.h * clamp(q.w / d.from.w, 1, 1.25)), y = q.y + top, h = q.y + q.h - y; layerCard(n, q, 1, fade, top); if (h < 60 || !n.kids.length) return;
  const pad = 14, r = {x: q.x + pad, y: y + 8, w: q.w - pad * 2, h: h - 8 - pad}, old = [cx, cy, k], kept = spots.length, z = Math.min(r.w / n.w, r.h / (n.h - n.head)), tall = (n.h - n.head) * z, x0 = r.x + (r.w - n.w * z) / 2, y0 = r.y + (r.h - tall) / 2;
  g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); k = z; cx = n.x + (W / 2 - x0) / k; cy = n.y + n.head + (H / 2 - y0) / k;
  layerAjar = n; try { const closed = []; open(n, 1, closed); paint(closed, null); } finally { layerAjar = null; [cx, cy, k] = old; g.restore(); spots.length = kept; }
  g.globalAlpha = 1 - ease(50, 120, h) * fade; g.fillStyle = P.card; g.fillRect(r.x - 4, r.y, r.w + 8, r.h); g.globalAlpha = .7; g.strokeStyle = P.line; g.lineWidth = 1; g.beginPath(); g.moveTo(q.x + pad, y + .5); g.lineTo(q.x + q.w - pad, y + .5); g.stroke(); g.globalAlpha = 1;
}
const chipSay = c => c.kind === 'file' ? fileSay(c.path).replace(/(.)\.\w+$/, '$1') : c.name;
/* A part on the card of its layer, to go straight into it. */
function layerChip(c, n, x, y, w, h, u, fade, name) {
  const over = overRow === c; g.fillStyle = over ? P.line : P.tile; g.fillRect(x, y, w, h); g.strokeStyle = over ? tint(c) : c.hub ? P.red + '99' : P.faint; g.lineWidth = 1; g.strokeRect(x, y, w, h); icon(c, x + 11 * u, y + h / 2, 4 * u, over || c.hub ? tint(c) : P.soft); g.fillStyle = P.ink; put(name, x + 21 * u, y + h / 2 + .5, 11.5 * u, BOLD, w - 26 * u); if (fade === 1) spots.push({x, y, w, h, n: c, of: n});
}
/* Text that does not fit ends after a whole word, never in the middle of one. */
function clipWord(s, face, px, max) { const t = clip(s, face, px, max); if (t === s || !t) return t; const cut = t.slice(0, -1), i = cut.lastIndexOf(' '); return /\s/.test(s[cut.length]) || i < 1 ? t : cut.slice(0, i).replace(/[,;:]$/, '') + '…'; }
function wrapText(s, px, w) { const out = []; let line = ''; for (const word of s.split(/\s+/)) { const next = line ? line + ' ' + word : word; if (line && textW(next, TEXT) * px > w) { out.push(line); line = word; } else line = next; } if (line) out.push(line); return out; }
/* ---- The arrows ---- */
/* What an arrow says: the words someone wrote for it, or else what is used most. */
function arrowSays(l) { if (l.says) return l.says; if (l.top) return l.top; const by = new Map(); for (const m of l.list) by.set(m.to, (by.get(m.to) || 0) + 1); const all = [...by].sort((a, b) => b[1] - a[1]).map(([p]) => fileSay(p).replace(/(.)\.\w+$/, '$1')); return l.top = 'uses ' + all.slice(0, 3).join(', ') + (all.length > 3 ? ' and ' + (all.length - 3) + ' more' : ''); }
/* Where the arrows between two rows turn. Two that pass each other keep a height of their own, and no arrow starts on the line of another: sharing a line, they would read as links that are not there. `ways` holds {A, xb, pa}: the box it leaves, where it arrives, and where it would like to leave. */
function bandWays(ways, off) {
  const xs = ways.map(q => q.xb), bent = ways.filter(q => { q.level = 0; q.xa = q.xb; return q.xb < q.A.x + 12 || q.xb > q.A.x + q.A.w - 12; }), rows = [];
  for (const q of bent) { const to = q.xb < q.pa ? -1 : 1, free = x => x >= q.A.x + 4 && x <= q.A.x + q.A.w - 4 && xs.every(o => Math.abs(o - x) >= off - .01); let x = q.pa; for (let i = 1; i < 60 && !free(x); i++) x = q.pa + (i % 2 ? to : -to) * Math.ceil(i / 2) * off; q.xa = free(x) ? x : q.pa; xs.push(q.xa); }
  for (const q of [...bent].sort((a, b) => Math.abs(a.xa - a.xb) - Math.abs(b.xa - b.xb))) { const l = Math.min(q.xa, q.xb), r = Math.max(q.xa, q.xb); let i = 0; while (rows[i] && rows[i].some(([a, b]) => l < b + off && a - off < r)) i++; (rows[i] = rows[i] || []).push([l, r]); q.level = i; }
  for (const q of ways) q.turn = rows.length > 1 ? .14 + .3 * q.level / (rows.length - 1) : .3;
}
function bandArrows(n, near) {
  const box = c => restLayer(c), gap = n.gap * k, lane = n.lane * k, all = n.bands.rows.flat().map(box), L = Math.min(...all.map(q => q.x)), R = Math.max(...all.map(q => q.x + q.w)), u = clamp(n.w * k / 1100, .6, 1.6), px = Math.min(12.5 * u, gap * .5), held = lit() && lit() !== root ? shown(lit()).name : null, many = new Map(), used = new Map(), labels = [];
  for (const a of n.arrows) if (a.kind === 'next') for (const v of [a.a.name + '\na', a.b.name + '\nb']) many.set(v, (many.get(v) || 0) + 1);
  const port = (c, t) => { const key = c.name + '\n' + t, j = used.get(key) || 0, q = box(c); used.set(key, j + 1); return q.x + q.w * (j + .5) / many.get(key) * (many.get(key) > 1 ? 1 : .5); }, between = new Map();
  for (const w of n.arrows) if (w.kind === 'next') { w.way = {A: box(w.a), xb: port(w.b, 'b'), pa: port(w.a, 'a')}; const row = w.a.card.y; between.set(row, [...(between.get(row) || []), w.way]); }
  for (const ways of between.values()) bandWays(ways, 11 * u);
  for (const arrow of n.arrows) {
    const {g: l, kind, lane: no, a, b} = arrow, A = box(a), B = box(b), key = layerKey(l), on = picked() === key || layerOver === key, mine = held && (l.from === held || l.to === held), quiet = !on && (picked() || held && !mine), hue = kind === 'up' ? P.turn : on || mine ? P.hue : P.soft; let pts, at;
    if (kind === 'next') { const {xa, xb, turn} = arrow.way, ya = A.y + A.h, y = ya + gap * turn; pts = Math.abs(xa - xb) < 3 ? [[xb, ya], [xb, B.y]] : [[xa, ya], [xa, y], [xb, y], [xb, B.y]]; at = [xb, xa === xb ? (ya + B.y) / 2 : ya + gap * .62, (many.get(b.name + '\nb') > 1 ? B.w / many.get(b.name + '\nb') : B.x + B.w - xb) - 16 * u]; }
    else {
      const up = kind === 'up', x = up ? L - lane * (no + .8) : R + lane * (no + .8), out = up ? a.card.first : a.card.last, into = up ? b.card.first : b.card.last, ea = up ? A.x : A.x + A.w, eb = up ? B.x : B.x + B.w, f = (no + 1) / 6, ya = up ? A.y - gap * (.2 + no * .08) : A.y + A.h + gap * (.12 + no * .06), yb = up ? B.y + B.h + gap * (.86 - no * .06) : B.y - gap * (.14 + no * .06), h1 = A.y + A.h * (up ? .5 - f * .4 : .5 + f * .4), h2 = B.y + B.h * (up ? .5 + f * .4 : .5 - f * .4), xa = A.x + A.w * (up ? .04 + no * .03 : .96 - no * .03), xb = B.x + B.w * (up ? .04 + no * .03 : .96 - no * .03);
      const from = out ? [[ea, h1], [x, h1]] : [[xa, up ? A.y : A.y + A.h], [xa, ya], [x, ya]], to = into ? [[x, h2], [eb, h2]] : [[x, yb], [xb, yb], [xb, up ? B.y + B.h : B.y]]; pts = [...from, ...to]; at = [x, (from[from.length - 1][1] + to[0][1]) / 2, 0];
    }
    arrow.pts = pts; g.globalAlpha = near * (on ? 1 : quiet ? .22 : kind === 'up' ? 1 : mine ? 1 : kind === 'past' ? .7 : .9); g.strokeStyle = g.fillStyle = hue; g.lineWidth = clamp((1.3 + Math.log2(l.count) * .24) * (kind === 'past' ? .75 : 1), 1.3, 3.2) + (on ? 1 : 0); g.setLineDash(l.way === 'skips' ? [2, 5] : []); g.lineJoin = 'round'; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); g.setLineDash([]); g.lineJoin = 'miter';
    const [ex, ey] = pts[pts.length - 1], [fx, fy] = pts[pts.length - 2], t = Math.atan2(ey - fy, ex - fx), c = Math.cos(t), s = Math.sin(t), z = clamp(8 * u, 5, 11); g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - z * c - z * .6 * s, ey - z * s + z * .6 * c); g.lineTo(ex - z * c + z * .6 * s, ey - z * s - z * .6 * c); g.fill(); labels.push([l, at, hue, g.globalAlpha]);
  }
  /* The words come after all lines, on ground of their own. */
  arrowBoxes = []; for (const [l, [x, y, wide1], hue, alpha] of labels) {
    const num = l.count.toLocaleString('en'), nw = textW(num, CODEB) * px; if (px < 5) continue; if (!wide1) { g.globalAlpha = near; g.fillStyle = P.bg; g.fillRect(x - nw / 2 - 2, y - px * .75, nw + 4, px * 1.5); g.globalAlpha = alpha; g.fillStyle = hue; put(num, x - nw / 2, y, px, CODEB); arrowBoxes.push({l, x: x - nw / 2 - 4, y: y - px, w: nw + 8, h: px * 2}); continue; }
    const say = clipWord(arrowSays(l), TEXT, px, Math.max(0, wide1 - nw - px * 1.6)), sw = say.length > 6 ? textW(say, TEXT) * px + px * .7 : 0, x1 = x + px * .8; g.globalAlpha = near; g.fillStyle = P.bg; g.fillRect(x1 - 2, y - px * .8, nw + sw + 6, px * 1.6); g.globalAlpha = alpha; g.fillStyle = hue; put(num, x1, y, px, CODEB); if (sw) { g.fillStyle = alpha < .5 ? P.dim : P.soft; put(say, x1 + nw + px * .7, y, px, TEXT); } arrowBoxes.push({l, x: x - 6, y: y - px, w: nw + sw + px + 8, h: px * 2});
  }
}
let arrowBoxes = [];
/* The arrow at a point of the screen, by its words or its line. */
function arrowAt(x, y) {
  if (!root || !root.arrows || current() !== root || live()) return null; const b = arrowBoxes.find(b => hits2(b, x, y)); if (b) return b.l; let best = null, bd = 7;
  for (const a of root.arrows) if (a.pts) for (let i = 1; i < a.pts.length; i++) { const [ax, ay] = a.pts[i - 1], [bx, by] = a.pts[i], dx = Math.max(Math.min(ax, bx) - x, 0, x - Math.max(ax, bx)), dy = Math.max(Math.min(ay, by) - y, 0, y - Math.max(ay, by)), d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = a.g; } } return best;
}
function arrowOver(l) { const key = l ? layerKey(l) : null; if (key !== layerOver) { layerOver = key; dirty(); } return !!l; }
const picked = () => layersPanel() ? layerPick : null;
const layersPanel = () => routing && !$('panel').hidden && $('panel').classList.contains('layers');
function layersPut(on, again) {
  const before = layersOn; layersOn = on; if (on !== before || again) { if (mask) maskClose(); if (act) stopFollow(); renewMap(M); }
  if (on && !(layered && layered.layers.length) && layered && layered.given === undefined && layerOrder && layerOrder.by) { layerOrder = undefined; toast('No layers that way. ' + layered.why); renewMap(M); return; }
  if (on && !(layered && layered.layers.length)) { layersOn = false; const why = layered ? layered.why : ''; layered = null; toast('No layers here. ' + why); return; }
  showOns(); dirty();
}
const layersHome = () => root && root.bands ? root : null;
function layersOpen() { layersPut(true); if (!layersOn) return; layersList(); if (layersHome()) moveTo(fitAll(root)); }
function layersOff() { const shut2 = layersPanel(); layersPut(false); if (shut2) shutSide(); if (!act) moveTo(fitAll(root)); }
/* What needs the usual map, such as a scenario, takes it back first. */
const layersLeave = n => { if (!layersOn) return n; const id = n && n.id, shut2 = layersPanel(); layersPut(false); if (shut2) shutSide(); return id ? N.get(id) || n : n; };
/* From the menu: on with its sidebar; when only the sidebar was closed it comes back; else off. */
function layersKey() { if (layersOn && layersPanel()) layersOff(); else if (layersOn) layersList(); else layersOpen(); }
function layerLight(key) { if (layerPick !== key) { layerPick = key; dirty(); } }
function layersHead(name, about) { sel = null; const h = head(root, name, about, ''); h.top.querySelector('.kind').remove(); routing = true; sideState(); $('panel').classList.add('route', 'report', 'layers'); $('panel').setAttribute('aria-label', 'Layers'); return h; }
const layerSay = g => g.from + ' → ' + g.to;
function layersList() {
  const r = layered; layerLight(null); const {top, body} = layersHead('Layers', ''), note = t => el('p', {className: 'note', textContent: t}), names = r.layers.map(q => q.map(f => f.name)), where = r.at ? plainPath(r.at) : root.name;
  const how = (by, text, why) => { const b = el('button', {textContent: text, title: why, onclick: () => r.by !== by && layersOrder(r.by === 'own' || by === 'own' ? {by} : {at: r.at, by})}); b.setAttribute('aria-pressed', r.by === by); return b; }; if (r.can || layerWords()) top.append(el('div', {className: 'tabs'}, ...(layerWords() ? [how('own', 'Described', 'The layers as they were described for this project')] : []), how('folder', 'By folder', 'The folders of the project are the layers'), ...(r.can ? [how('job', 'By what files do', 'Each file goes to a layer by what its code does')] : [])));
  if (r.by === 'own') body.append(note('An AI wrote the names and the descriptions. The files, the numbers and every link are read from the code.')); else if (r.by === 'job') body.append(note('Each file stands in the layer of what it does. A route, a query or a mark such as @Service in the code tells, and where only a name does it is a guess.')); else body.append(note(r.given ? 'What uses stands above what is used, in the order that was chosen for this project.' : 'What uses stands above what is used. Overfly worked the order out from the links: it is the one in which the fewest of them go back up.'));
  const list = el('ol', {className: 'layerlist'}); r.layers.forEach((q, i) => q.forEach(f => {
    const up = r.links.filter(g => g.from === f.name && g.way === 'up').reduce((s, g) => s + g.count, 0), first = i === 0 && q.length === 1, last = i === names.length - 1 && q.length === 1;
    const b = el('button', {className: 'nm', title: 'Everything about ' + f.name, onclick: () => layerPage(root.kids.find(c => c.layer && c.layer.name === f.name))}, el('b', {textContent: f.name}), el('span', {}, words(f.files, 'file') + (f.guess ? ', ' + f.guess + ' guessed' : ''), ...(up ? [', ', el('em', {textContent: up + ' back up'})] : []))), arrow = (d, no) => el('button', {className: 'mv', textContent: d < 0 ? '↑' : '↓', title: 'Move ' + f.name + (d < 0 ? ' up' : ' down'), ariaLabel: 'Move ' + f.name + (d < 0 ? ' up' : ' down'), disabled: no, onclick: () => layerMove(f.name, d)});
    list.append(el('li', {}, el('i', {textContent: i + 1}), b, arrow(-1, first), arrow(1, last)));
  })); body.append(list); if (!layerWords()) body.append(layersAsk()); if (r.given) body.append(el('button', {className: 'more', textContent: r.by === 'own' ? 'Back to the order as it was described' : 'Let Overfly work out the order', onclick: () => layersOrder(r.by !== 'folder' || layerWords() ? {at: r.at, by: r.by} : null)}));
  const rowsOf = way => r.links.filter(g => g.way === way).map(g => { const b = el('button', {className: 'row', onclick: () => layerGroup(g)}, el('b', {textContent: layerSay(g)}), el('span', {textContent: words(g.count, 'link') + (g.types === g.count ? ', only for types' : '') + (g.guess ? ', ' + (g.guess === g.count ? 'a guess' : g.guess + ' of them a guess') : '') + (g.over.length ? ', past ' + g.over.join(', ') : '') + (LAYERS.even(g) ? ', and ' + g.back + ' the other way' : '')})); b.onpointerenter = e => { if (e.pointerType !== 'touch') layerLight(layerKey(g)); }; b.onpointerleave = () => layerLight(null); b.onfocus = () => layerLight(layerKey(g)); b.onblur = () => layerLight(null); return b; }), up = rowsOf('up'), skips = rowsOf('skips'), show = (rows, most) => { const slot = el('div', {className: 'rows'}, ...rows.slice(0, most)); if (rows.length <= most) return [slot]; const b = el('button', {className: 'more', textContent: 'Show ' + (rows.length - most) + ' more', onclick: () => { slot.append(...rows.slice(most)); b.remove(); }}); return [slot, b]; };
  if (up.length) part(body, 'Go back up', r.up.toLocaleString('en') + ' of ' + words(r.total, 'link'), ...show(up, 8)); else body.append(el('section', {}, note('No link goes back up: every layer here only uses what stands below it.')));
  if (skips.length) part(body, 'Skip a layer', r.skips.toLocaleString('en') + ' of ' + words(r.total, 'link'), note('There is a way over the layer in between, and these do not take it. Many projects do that on purpose.'), ...show(skips, 5));
  const c = M.project.calls || {}; body.append(el('section', {className: 'fine'}, note((r.by === 'own' ? '' : r.by === 'job' ? 'The files in ' + where + '. ' : 'The layers are the folders in ' + where + '. ') + 'A link is one file that uses another, ' + r.left + '. Best guesses do not count.' + (r.apart.length ? ' Not linked to the others: ' + r.apart.join(', ') + '.' : '') + (r.beside.length && r.by === 'own' ? ' ' + words(r.beside.length, 'file') + (r.beside.length === 1 ? ' is' : ' are') + ' in none of the described layers.' : r.beside.length && r.by === 'job' ? ' No layer was found for ' + words(r.beside.length, 'file') + ', because the code there does not say what they are for.' : r.beside.length ? ' ' + words(r.beside.length, 'file') + (r.beside.length === 1 ? ' stands' : ' stand') + ' in no folder there, so in no layer.' : '') + (c.unknown ? ' This project has ' + words(c.unknown, 'call') + ' that could not be followed.' : '')))); aside();
}
/* All links from one layer to another, each with its line. */
function layerGroup(g) {
  const {top, body} = layersHead(layerSay(g), ''), note = t => body.append(el('p', {className: 'note', textContent: t})); top.prepend(el('button', {className: 'outer', textContent: '← All layers', onclick: layersList})); layerPick = null; layerLight(layerKey(g));
  if (g.says) note(g.says[0].toUpperCase() + g.says.slice(1) + (/[.!?]$/.test(g.says) ? '' : '.')); if (g.way === 'up' || g.over.length) note(g.way === 'up' ? g.to + ' stands above ' + g.from + ', and is used by it all the same. So neither can be changed without looking at the other.' : 'These go past ' + g.over.join(', ') + ', which ' + g.from + ' also uses and which uses ' + g.to + '. That can be on purpose.');
  if (LAYERS.even(g)) note(g.to + ' uses ' + g.from + ' ' + words(g.back, 'time') + ', so which of the two stands above is nearly a choice. The arrows beside a layer change it.');
  const make = l => { const path = l.at.id.split('#')[0], code = (fileText(path).split('\n')[l.at.line - 1] || '').trim(), n = N.get(l.at.id) || N.get(path), b = el('button', {className: 'row', title: path + ', line ' + l.at.line, onclick: () => n && go(n, l.at.line)}, el('b', {textContent: fileSay(l.from) + ' → ' + fileSay(l.to)}), el('span', {textContent: 'line ' + l.at.line + (l.firm === REPORT.TYPES ? ', only for types' : '') + (l.guess ? ', the layer of one of them is a guess' : '')}), el('code', {textContent: code.length > 140 ? code.slice(0, 139) + '…' : code})); return b; };
  body.append(...reportRows(g.list, make, 30)); aside(); top.querySelector('.outer').focus({preventScroll: true});
}
/* A way to have the layers described: words to give to the AI you work with. */
function layersAsk() {
  const whole = 'Use the Overfly tools to describe the layers of this project. Start with find_layers and project_overview, and read the code that decides. Then save with describe_layers: three to seven layers from what uses to what is used, each with a short name, what it is responsible for and its folders and files, and a few words for each link between them. Try it with dry_run first. Then tell me which links go against the order, and what you would change.', said1 = el('p', {className: 'hint', role: 'status'});
  const copy = el('button', {className: 'sbt', textContent: 'Copy it for your AI', onclick: async () => { let ok = true; try { await navigator.clipboard.writeText(whole); } catch { ok = false; } said1.textContent = ok ? 'Copied. Paste it to your AI, in the folder of this project, and load this page again when it is done.' : 'Copying was blocked here. Copy this yourself:'; if (said1.nextSibling) said1.nextSibling.remove(); if (!ok) said1.after(el('pre', {className: 'cmd', textContent: whole})); }});
  return el('section', {className: 'layerask'}, el('h3', {className: 'cap', textContent: 'Let your AI describe them'}), el('p', {className: 'note', textContent: 'It can say which layers this project really has, what each is for and what they use each other for. Overfly checks every path and every link against the code.'}), copy, said1);
}
/* Everything about one layer. */
function layerPage(n) {
  const f = n.layer, F = layerFacts(n), r = layered, {top, body} = layersHead(n.name, ''), rows = list => el('div', {className: 'rows'}, ...list); top.prepend(el('button', {className: 'outer', textContent: '← All layers', onclick: layersList})); layerPick = null; sel = n; dirty();
  if (F.says) { const p = el('p', {className: 'says1', textContent: F.says}); if (F.byAi) p.prepend(el('i', {className: 'ai1', textContent: 'AI', title: 'Written by an AI'})); body.append(p); }
  body.append(el('p', {className: 'note', textContent: [words(f.files, 'file'), n.loc ? words(n.loc, 'line') : '', F.changes ? words(F.changes, 'change') + ' in the last year' : '', f.guess ? f.guess + ' only guessed from a name' : ''].filter(Boolean).join(', ') + '.'}), el('div', {className: 'acts'}, el('button', {textContent: 'Go into it', onclick: () => go(n)})));
  const ways = (list, name) => list.map(g => { const b = el('button', {className: 'row', onclick: () => layerGroup(g)}, el('b', {textContent: name(g)}), el('span', {}, words(g.count, 'link') + ', ' + (g.says || arrowSays(g)), ...(g.way === 'up' ? [' ', el('em', {textContent: 'Goes back up.'})] : g.way === 'skips' ? ['. Past ' + g.over.join(', ') + '.'] : []))); b.onpointerenter = e => { if (e.pointerType !== 'touch') layerLight(layerKey(g)); }; b.onpointerleave = () => layerLight(null); return b; });
  const out = f.rest ? [] : r.links.filter(g => g.from === n.name), into = f.rest ? [] : r.links.filter(g => g.to === n.name); if (out.length) part(body, 'Uses', '', rows(ways(out, g => g.to))); if (into.length) part(body, 'Used by', '', rows(ways(into, g => g.from)));
  if (F.doors.length) part(body, 'What the others use of it', words(F.doors.length, 'file'), ...reportRows(F.doors.filter(d => d.n), d => row(d.n, fileSay(d.path), 'used by ' + words(d.by, 'file') + ' of other layers'), 8)); sysParts(body, n);
  part(body, 'Holds', '', ...reportRows(F.parts, c => row(c, title(c), c.kind === 'folder' ? words(c.loc || 0, 'line') + ', ' + plainPath(c.path) : (c.about || words(c.loc || 0, 'line'))), 10)); aside();
}
/* A step up or down: out of a shared layer first, then past the one beside it. */
function layerMove(name, d) {
  const rows = layered.layers.map(q => q.map(f => f.name)), i = rows.findIndex(q => q.includes(name)), alone1 = rows[i].length === 1; rows[i] = rows[i].filter(n => n !== name); rows.splice(d < 0 ? alone1 ? i - 1 : i : alone1 ? i + 2 : i + 1, 0, [name]);
  layersOrder({at: layered.at, by: layered.by, layers: rows.filter(q => q.length)}, name, d);
}
let layerLine = Promise.resolve();   /* one after the other, so that the last order is the one that stays */
async function layersOrder(order, name, d) {
  layerOrder = order; layersPut(true, true); if (!layersOn) return; layersList(); if (layersHome()) moveTo(fitAll(root)); const again = name && [...$('panel').querySelectorAll('.mv')].filter(b => !b.disabled && b.title.startsWith('Move ' + name + ' ')); if (again && again.length) (again.find(b => b.title.endsWith(d < 0 ? ' up' : ' down')) || again[0]).focus({preventScroll: true});
  if (!M.live) return; const r = await (layerLine = layerLine.then(() => editAsk({order}, '/layers'))); if (r.error || r.off) toast('The order could not be kept. ' + (r.off ? 'Overfly is no longer running in your terminal.' : r.error), true);
}
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !M || !layersPanel() || $('dlg').open || edBox.open || e.target === $('q') || !$('key').hidden || !$('tools').hidden) return;
  e.stopImmediatePropagation(); if ($('panel').querySelector('.outer')) layersList(); else shutSide(); cv.focus({preventScroll: true});
}, true);
