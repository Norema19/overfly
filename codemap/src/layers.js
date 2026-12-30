/* ---- Layers: the folders of the project in bands, what uses above and what is used below. layers.js one folder up says which folders, in which order,
   and which links go back up or skip a layer. While they are on, the whole map is the layers: each is a box with its name, and holds its parts.
   Where that is too much, one tile holds the rest. Between the boxes stands one arrow for all links from one layer to another; the links of a single
   part come when it is pointed at. `root.bands` says that the layers are laid out. ---- */
let layersOn = false, layered = null, layerOrder, layerPick = null; const BANDMOST = 14, BANDALL = 110;
const layersGiven = () => layerOrder !== undefined ? layerOrder : M.layers || null, layerKey = g => g.from + '\n' + g.to;
/* Called while the map is loaded, before anything is counted or placed. */
function layersLay(data) {
  layered = null; layerPick = null; if (!layersOn || data.mask) return; const r = LAYERS.make({nodes: data.nodes, edges: data.edges, touches: data.touches, text: p => data.sources[p], gone: p => !N.has(p), given: layersGiven()}), at = r.at ? N.get(r.at) : root;
  layered = r; if (!r.layers.length || !at) return; if (r.by === 'job') return bandsByJob(r, at); const rows = r.layers.map(q => q.map(f => ({...f, n: N.get(f.path)})).filter(f => f.n && f.n.parent === at)).filter(q => q.length), all = rows.flat(), most = clamp(Math.floor(BANDALL / all.length), 5, BANDMOST);
  /* Every layer shows what it holds. Where that is too much, the longest parts stand there and one tile has the rest. */
  for (const f of all) {
    f.open = f.n.kids.length > 0; f.kids = f.open ? f.n.kids : [f.n]; if (f.kids.length <= most) continue; const by = [...f.kids].sort((a, b) => sizeIn(b) - sizeIn(a)), more = by.slice(most - 1);
    const d = {id: 'layer:more:' + f.name, parent: at, kind: 'folder', name: more.length + ' more', path: f.path, range: null, signature: null, doc: null, summary: null, loc: more.reduce((s, c) => s + (c.loc || 0), 0), kids: more, outs: [], ins: []}; for (const c of more) c.parent = d; N.set(d.id, d); nodes.push(d); f.kids = [...by.slice(0, most - 1), d];
  }
  const own = new Set(all.map(f => f.n)), rest = at.kids.filter(c => !own.has(c)), into = new Map(all.filter(f => f.open).map(f => [f.n, at]));
  for (const [id, n] of N) if (into.has(n)) N.set(id, at); for (const f of all) for (const c of f.kids) { c.band = f.name; if (f.open) c.parent = at; }
  nodes = nodes.filter(n => !into.has(n)); at.kids = [...all.flatMap(f => f.kids), ...rest]; bandsLift(at, rows, rest);
}
const sizeIn = n => n.kind === 'folder' ? n.kids.reduce((s, c) => s + sizeIn(c), 0) : n.loc || 0;
/* The place that holds the layers becomes the whole map, so that they are all there is to see. What stands beside it is kept as one tile. */
function bandsLift(at, rows, rest, left) {
  const up = new Set(), beside = []; for (let p = at; p !== root; p = p.parent) { up.add(p); beside.push(...p.parent.kids.filter(c => c !== p)); }
  let more = beside; if (beside.length > 1) { const d = {id: 'layer:else', parent: root, kind: 'folder', name: 'Everything else', path: '', range: null, signature: null, doc: null, summary: null, loc: beside.reduce((s, c) => s + (c.loc || 0), 0), kids: beside, outs: [], ins: []}; for (const c of beside) c.parent = d; N.set(d.id, d); nodes.push(d); more = [d]; }
  if (up.size) { for (const [id, n] of N) if (up.has(n)) N.set(id, root); nodes = nodes.filter(n => !up.has(n)); root.kids = at.kids; } for (const c of more) if (!root.kids.includes(c)) root.kids.push(c); for (const c of root.kids) c.parent = root;
  root.bands = {rows, rest: rest.concat(more.filter(c => !rest.includes(c))), left};
}
/* Where files stand in layers by what they do, their folders come apart. A band with many files has a tile for each folder that some of them are from. */
function bandsByJob(r, at) {
  const gone = new Set(), files = []; (function walk(n) { for (const c of n.kids) if (c.kind === 'folder') { gone.add(c); walk(c); } else files.push(c); })(at); const placed = new Set(), byPath = new Map(files.map(f => [f.path, f])), cut = at === root ? 0 : (r.at ? r.at.length + 1 : 0), fresh = [];
  const tiles = (list, name) => {
    list.forEach(f => { f.band = name; f.parent = at; }); if (list.length <= BANDMOST) return list; const by = new Map(), out = []; for (const f of list) { const s = f.path.slice(cut).split('/'), key = s.length > 1 ? s[0] : ''; if (!by.has(key)) by.set(key, []); by.get(key).push(f); }
    for (let d = 2; by.size === 1 && !by.has('') && d < 12; d++) { by.clear(); for (const f of list) { const s = f.path.slice(cut).split('/'), key = s.length > d ? s.slice(0, d).join('/') : ''; if (!by.has(key)) by.set(key, []); by.get(key).push(f); } }
    for (const [key, l] of by) { if (!key || l.length < 2) { out.push(...l); continue; } const d = {id: 'layer:' + name + ':' + key, parent: at, kind: 'folder', name: key.split('/').pop(), path: (cut ? r.at + '/' : '') + key, range: null, signature: null, doc: null, summary: null, loc: l.reduce((s, f) => s + (f.loc || 0), 0), kids: l, outs: [], ins: [], band: name}; for (const f of l) f.parent = d; N.set(d.id, d); fresh.push(d); out.push(d); } return out;
  };
  const rows = r.layers.map(q => q.map(f => { const list = f.list.map(p => byPath.get(p)).filter(Boolean); list.forEach(n => placed.add(n)); return {...f, open: true, kids: tiles(list, f.name)}; }).filter(f => f.kids.length)), rest = tiles(files.filter(f => !placed.has(f)), LAYERS.NOJOB);
  for (const [id, n] of N) if (gone.has(n)) N.set(id, at); nodes = nodes.filter(n => !gone.has(n)).concat(fresh); at.kids = [...rows.flat().flatMap(f => f.kids), ...rest]; bandsLift(at, rows, rest, files.length - placed.size);
}
/* Which tiles a link that goes up or skips runs between, as they stand now. */
function layerPairs(n) {
  const tile = id => { let p = N.get(id); while (p && p.parent !== n) p = p.parent; return p; }, by = new Map(), key = (a, b) => a.seq < b.seq ? a.seq + ' ' + b.seq : b.seq + ' ' + a.seq;
  for (const g of layered.links) for (const l of g.list) { const a = tile(l.from), b = tile(l.to); if (!a || !b || a === b) continue; const k2 = key(a, b); let v = by.get(k2); if (!v) by.set(k2, v = {up: null, skips: false, down: false, groups: new Set()}); v.groups.add(layerKey(g)); if (g.way === 'up') v.up = a; else if (g.way === 'skips') v.skips = true; else v.down = true; }
  for (const p of n.pairs) { const v = by.get(key(p.a, p.b)); p.main = false; p.back = false; p.flow = true; p.up = v ? v.up : null; p.skips = !!v && v.skips && !v.up && !v.down; p.groups = v ? v.groups : null; p.quiet = !v || p.a.band === p.b.band; }
  /* The strongest link of each tile down and from above is bright, as in the order from left to right. */
  const out = new Map(), into = new Map(), size = p => p.count; for (const p of n.pairs) { if (p.quiet || p.up || p.skips) continue; const [a, b] = p.ab >= p.ba ? [p.a, p.b] : [p.b, p.a]; if (!out.has(a) || size(p) > size(out.get(a))) out.set(a, p); if (!into.has(b) || size(p) > size(into.get(b))) into.set(b, p); }
  for (const p of [...new Set([...out.values(), ...into.values()])].sort((a, b) => b.count - a.count).slice(0, 48)) p.main = true;
}
/* Every layer is a box over the full width, the ones that do not use each other side by side. Its name stands on a strip at the left, or on top where
   boxes share a row. The parts are as large as lets all of them fit. The arrows have the room between the boxes, and a lane at each side. */
function bandsPlace(n, fw, fh) {
  const {rows, rest, left} = n.bands, r = layered, list = rows.map(q => q.map(f => ({name: f.name, files: f.files, kids: f.kids, up: r.links.filter(g => g.from === f.name && g.way === 'up').reduce((s, g) => s + g.count, 0)}))); if (rest.length) list.push([{name: r.by === 'job' ? LAYERS.NOJOB : 'In no layer', files: left, kids: rest, minor: true}]);
  layerPairs(n); const row = new Map(); rows.forEach((q, i) => q.forEach(f => row.set(f.name, i)));
  /* What goes up has the lane at the left; what goes past a row has the one at the right. The strongest get a line, the sidebar has all. */
  const far = r.links.filter(g => row.has(g.from) && row.has(g.to)), ups = far.filter(g => g.way === 'up').slice(0, 5), past = far.filter(g => g.way !== 'up' && row.get(g.to) - row.get(g.from) > 1).slice(0, 5), next = far.filter(g => row.get(g.to) - row.get(g.from) === 1);
  const edge = n.w * .018, slim = innerWidth < 700, lane = fw * (slim ? .035 : .024), x0 = ups.length ? lane * (ups.length + .8) : 0, x1 = fw - (past.length ? lane * (past.length + .8) : 0), bw = x1 - x0, gap = Math.min(fh * .042, fh * .3 / list.length), pad = Math.min(fh * .014, gap * .5), tall = Math.min(fh * .042, fh * .3 / list.length), strip = bw * .17;
  const boxes = list.map(q => { const all = q.reduce((s, z) => s + z.kids.length, 0), top = slim || q.length > 1, own = q.map(z => z.kids.length / all * .5 + .5 / q.length), room = bw - gap * (q.length - 1); let x = x0; return q.map((z, i) => { const w = room * own[i], o = {...z, x, w, top, strip: top ? 0 : strip}; x += w + gap; return o; }); });
  let pick = null; for (let p = bw * .2; !pick; p *= .97) {
    const ch = p / 3.3, fits = boxes.map(q => { for (const z of q) { z.cols = Math.max(1, Math.floor((z.w - z.strip - pad * 2) / p)); z.lines = Math.ceil(z.kids.length / z.cols); } return Math.max(...q.map(z => z.lines)) * ch + pad * 2 + (q[0].top ? tall : 0); }), sum = fits.reduce((a, b) => a + b, 0) + gap * (list.length - 1); if (sum <= fh || p < bw * .002) pick = {p, ch, fits, more: Math.max(0, fh - sum)};
  }
  const {p, ch, fits, more} = pick, grow = Math.min(more / list.length, ch * .8), w = Math.min(p * .7, ch * .74 * ASPECT), h = w / ASPECT; n.zones = []; let y = Math.max(0, (more - grow * list.length) / 2); const at = new Map();
  boxes.forEach((q, i) => {
    const high = fits[i] + grow; q.forEach(z => {
      n.zones.push({name: z.name, count: z.files === undefined ? '' : words(z.files, 'file'), x: z.x + edge, y, w: z.w, h: high, note: '', minor: z.minor, box: true, side: z.strip / z.w, tag: z.up ? z.up.toLocaleString('en') + ' back up' : ''}); at.set(z.name, {i: n.zones.length - 1, row: i, first: z === q[0], last: z === q[q.length - 1]});
      const inner = z.w - z.strip - pad * 2, step = inner / z.cols, most = Math.min(step, p * 1.25), top = y + (z.top ? tall : 0) + (high - (z.top ? tall : 0) - z.lines * ch) / 2;
      [...z.kids].sort((a, b) => /^layer:(more|else)/.test(a.id) - /^layer:(more|else)/.test(b.id) || (title(a) < title(b) ? -1 : 1)).forEach((c, j) => { c.w = w; c.h = h; c.slot = Math.min(most, ch * 3.9); c.rx = z.x + z.strip + pad + (j % z.cols + .5) * most - w / 2; c.ry = top + (Math.floor(j / z.cols) + .5) * ch - h / 2; });
    }); y += high + gap;
  });
  n.arrows = [...next.map(g => ({g, kind: 'next'})), ...past.map((g, i) => ({g, kind: 'past', lane: i})), ...ups.map((g, i) => ({g, kind: 'up', lane: i}))].map(a => ({...a, a: at.get(a.g.from), b: at.get(a.g.to), n: next.length}));
  n.gap = gap / n.h; n.lane = lane / n.w; return [8, 6];
}
/* The boxes, before anything that stands in them. */
function drawBands(n, x0, y0, near) {
  const u = n.w * k / 1100 / Math.max(1, k / fitAll(n).k), px = clamp(17 * u, 10, 26), names = [];
  for (const z of n.zones) {
    const x = x0 + z.x * k, y = y0 + z.y * k, w = z.w * k, h = z.h * k; if (x > W || y > H || x + w < 0 || y + h < 0) continue; const hue = z.minor ? P.dim : P.hue, side = z.side * w, head = Math.min(h, n.h * k * .042);
    g.globalAlpha = near; g.fillStyle = P.field; g.fillRect(x, y, w, h); g.fillStyle = hue; g.globalAlpha = near * .05; g.fillRect(x, y, w, h); g.globalAlpha = near * (z.minor ? .08 : .16); g.fillRect(x, y, side || w, side ? h : head);
    g.globalAlpha = near * (z.minor ? .6 : .85); g.strokeStyle = hue; g.lineWidth = z.minor ? 1 : 1.5; if (z.minor) g.setLineDash([5, 5]); g.strokeRect(x, y, w, h); g.setLineDash([]); if (!z.minor) { g.globalAlpha = near; g.fillRect(x - 1, y - 1, 4, h + 2); }
    g.globalAlpha = near; const left = x + 14 * Math.max(.6, u), most = (side || w) - 22 * Math.max(.6, u), size = clamp(most / textW(z.name, BOLD), px * .62, px), small = Math.max(10, px * .7);
    if (side) { const step = small * 1.45, fit1 = Math.floor((h - size * 1.25) / step), lines = (fit1 < 2 && z.tag ? [z.tag] : [z.count, z.tag]).filter(Boolean).slice(0, Math.max(0, fit1)), high = size * 1.2 + lines.length * step; let ty = y + h / 2 - high / 2 + size * .6; g.fillStyle = P.ink; put(z.name, left, ty, size, BOLD, most); ty += size * .6 + step * .5; for (const t of lines) { g.fillStyle = t === z.tag ? P.turn : P.soft; put(t, left, ty, small, t === z.tag ? BOLD : SANS, most); ty += step; } }
    else { const ty = y + head / 2, s = Math.min(size, head * .72); g.fillStyle = P.ink; const l = put(z.name, left, ty, s, BOLD, most) || Math.min(most, textW(z.name, BOLD) * s), sm = Math.min(small, head * .6); g.fillStyle = P.soft; const room = most - l - 10; if (z.tag && textW(z.tag, BOLD) * sm < room) { g.fillStyle = P.turn; right(z.tag, x + w - 10, ty, sm, BOLD); } else if (textW(z.count, SANS) * sm < room) { g.fillStyle = P.soft; put(z.count, left + l + 10, ty, sm, SANS); } }
  }
  bandArrows(n, x0, y0, near, u);
}
/* One arrow for all links from one layer to another, with their number: down through the gap, past a layer at the right, back up at the left. */
function bandArrows(n, x0, y0, near, u) {
  const box = i => { const z = n.zones[i]; return {x: x0 + z.x * k, y: y0 + z.y * k, w: z.w * k, h: z.h * k}; }, gap = n.gap * n.h * k, lane = n.lane * n.w * k, L = x0 + Math.min(...n.zones.map(z => z.x)) * k, R = x0 + Math.max(...n.zones.map(z => z.x + z.w)) * k, held = lit() && lit() !== root && lit().parent, labels = [];
  const many = new Map(); for (const a of n.arrows) if (a.kind === 'next') { for (const v of [a.a.i + 'a', a.b.i + 'b']) many.set(v, (many.get(v) || 0) + 1); } const used = new Map(), port = (i, t) => { const key = i + t, j = used.get(key) || 0, q = box(i); used.set(key, j + 1); return q.x + q.w * (j + 1) / (many.get(key) + 1); };
  for (const {g: l, kind, lane: no, a, b} of n.arrows) {
    const A = box(a.i), B = box(b.i), picked = layerPick === layerKey(l), hue = picked ? P.hue : kind === 'up' ? P.turn : P.soft; let pts, at;
    if (kind === 'next') { const alone1 = many.get(a.i + 'a') === 1 && many.get(b.i + 'b') === 1, xa = alone1 ? (Math.max(A.x, B.x) + Math.min(A.x + A.w, B.x + B.w)) / 2 : port(a.i, 'a'), xb = alone1 ? xa : port(b.i, 'b'), ya = A.y + A.h, y = (ya + B.y) / 2; pts = Math.abs(xa - xb) < 3 ? [[xb, ya], [xb, B.y]] : [[xa, ya], [xa, y - gap * .2], [xb, y - gap * .2], [xb, B.y]]; at = [xb, y + (many.get(b.i + 'b') + many.get(a.i + 'a') > 2 ? gap * .14 : 0), 1]; }
    else {
      const up = kind === 'up', x = up ? L - lane * (no + .9) : R + lane * (no + .9), out = up ? a.first : a.last, into = up ? b.first : b.last, ea = up ? A.x : A.x + A.w, eb = up ? B.x : B.x + B.w, f = (no + 1) / 7, ya = up ? A.y - gap * (.25 + no * .1) : A.y + A.h + gap * (.25 + no * .1), yb = up ? B.y + B.h + gap * (.75 - no * .1) : B.y - gap * (.45 + no * .08);
      const from = out ? [[ea, A.y + A.h * (up ? .5 - f * .4 : .5 + f * .4)], [x, A.y + A.h * (up ? .5 - f * .4 : .5 + f * .4)]] : [[A.x + A.w * (.3 + f * .4), up ? A.y : A.y + A.h], [A.x + A.w * (.3 + f * .4), ya], [x, ya]], to = into ? [[x, B.y + B.h * (up ? .5 + f * .4 : .5 - f * .4)], [eb, B.y + B.h * (up ? .5 + f * .4 : .5 - f * .4)]] : [[x, yb], [B.x + B.w * (.3 + f * .4), yb], [B.x + B.w * (.3 + f * .4), up ? B.y + B.h : B.y]];
      pts = [...from, ...to]; at = [x, (from[from.length - 1][1] + to[0][1]) / 2, 0];
    }
    g.globalAlpha = near * (picked ? 1 : layerPick || held ? .25 : kind === 'up' ? 1 : kind === 'next' ? .85 : .75); g.strokeStyle = g.fillStyle = hue; g.lineWidth = clamp((1.2 + Math.log2(l.count) * .22) * (kind === 'past' ? .75 : 1), 1.2, 3); g.setLineDash(l.way === 'skips' ? [2, 5] : []); g.lineJoin = 'round'; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); g.setLineDash([]); g.lineJoin = 'miter';
    const [ex, ey] = pts[pts.length - 1], [fx, fy] = pts[pts.length - 2], t = Math.atan2(ey - fy, ex - fx), c = Math.cos(t), s = Math.sin(t), z = clamp(7 * u, 5, 10); g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - z * c - z * .6 * s, ey - z * s + z * .6 * c); g.lineTo(ex - z * c + z * .6 * s, ey - z * s - z * .6 * c); g.fill();
    labels.push([l.count.toLocaleString('en'), at, hue, g.globalAlpha, kind]);
  }
  const px = clamp(12 * u, 9.5, 15); for (const [s, [x, y, beside], hue, alpha, kind] of labels) { const w = textW(s, CODEB) * px; g.globalAlpha = 1; if (beside && gap > px) { g.globalAlpha = alpha; g.fillStyle = hue; put(s, x + 8, y, px, CODEB); } else if (!beside) { g.fillStyle = P.bg; g.fillRect(x - w / 2 - 2, y - px * .75, w + 4, px * 1.5); g.globalAlpha = Math.max(alpha, .8 * alpha + .2); g.fillStyle = hue; put(s, x - w / 2, y, px, CODEB); } }
}
/* A link that was picked in the sidebar stands alone; else those that go back up are bright. */
const layerHue = p => layerPick ? p.groups && p.groups.has(layerPick) ? p.up ? P.turn : P.hue : null : p.up ? P.turn : null;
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
function layerLight(key) { if (layerPick === key) return; layerPick = key; const n = layersHome(); if (n) n.nets = null; dirty(); }
function layersHead(name, about) { sel = null; const h = head(root, name, about, ''); h.top.querySelector('.kind').remove(); routing = true; sideState(); $('panel').classList.add('route', 'report', 'layers'); $('panel').setAttribute('aria-label', 'Layers'); return h; }
const layerSay = g => g.from + ' → ' + g.to;
function layersList() {
  const r = layered; layerLight(null); const {top, body} = layersHead('Layers', ''), note = t => el('p', {className: 'note', textContent: t}), names = r.layers.map(q => q.map(f => f.name)), where = r.at ? plainPath(r.at) : root.name;
  const how = (by, text, why) => { const b = el('button', {textContent: text, title: why, onclick: () => r.by !== by && layersOrder({at: r.at, by})}); b.setAttribute('aria-pressed', r.by === by); return b; }; if (r.can) top.append(el('div', {className: 'tabs'}, how('folder', 'By folder', 'The folders of the project are the layers'), how('job', 'By what files do', 'Each file goes to a layer by what its code does')));
  if (r.by === 'job') body.append(note('Each file stands in the layer of what it does. A route, a query or a mark such as @Service in the code tells, and where only a name does it is a guess.')); else body.append(note(r.given ? 'What uses stands above what is used, in the order that was chosen for this project.' : 'What uses stands above what is used. Overfly worked the order out from the links: it is the one in which the fewest of them go back up.'));
  const list = el('ol', {className: 'layerlist'}); r.layers.forEach((q, i) => q.forEach(f => {
    const up = r.links.filter(g => g.from === f.name && g.way === 'up').reduce((s, g) => s + g.count, 0), first = i === 0 && q.length === 1, last = i === names.length - 1 && q.length === 1;
    const b = el('div', {className: 'nm', title: f.path || f.name}, el('b', {textContent: f.name}), el('span', {}, words(f.files, 'file') + (f.guess ? ', ' + f.guess + ' guessed' : ''), ...(up ? [', ', el('em', {textContent: up + ' back up'})] : []))), arrow = (d, no) => el('button', {className: 'mv', textContent: d < 0 ? '↑' : '↓', title: 'Move ' + f.name + (d < 0 ? ' up' : ' down'), ariaLabel: 'Move ' + f.name + (d < 0 ? ' up' : ' down'), disabled: no, onclick: () => layerMove(f.name, d)});
    list.append(el('li', {}, el('i', {textContent: i + 1}), b, arrow(-1, first), arrow(1, last)));
  })); body.append(list); if (r.given) body.append(el('button', {className: 'more', textContent: 'Let Overfly work out the order', onclick: () => layersOrder(r.by === 'job' ? {at: r.at, by: 'job'} : null)}));
  const rowsOf = way => r.links.filter(g => g.way === way).map(g => { const b = el('button', {className: 'row', onclick: () => layerGroup(g)}, el('b', {textContent: layerSay(g)}), el('span', {textContent: words(g.count, 'link') + (g.types === g.count ? ', only for types' : '') + (g.guess ? ', ' + (g.guess === g.count ? 'a guess' : g.guess + ' of them a guess') : '') + (g.over.length ? ', past ' + g.over.join(', ') : '') + (LAYERS.even(g) ? ', and ' + g.back + ' the other way' : '')})); b.onpointerenter = e => { if (e.pointerType !== 'touch') layerLight(layerKey(g)); }; b.onpointerleave = () => layerLight(null); b.onfocus = () => layerLight(layerKey(g)); b.onblur = () => layerLight(null); return b; }), up = rowsOf('up'), skips = rowsOf('skips'), show = (rows, most) => { const slot = el('div', {className: 'rows'}, ...rows.slice(0, most)); if (rows.length <= most) return [slot]; const b = el('button', {className: 'more', textContent: 'Show ' + (rows.length - most) + ' more', onclick: () => { slot.append(...rows.slice(most)); b.remove(); }}); return [slot, b]; };
  if (up.length) part(body, 'Go back up', r.up.toLocaleString('en') + ' of ' + words(r.total, 'link'), ...show(up, 8)); else body.append(el('section', {}, note('No link goes back up: every layer here only uses what stands below it.')));
  if (skips.length) part(body, 'Skip a layer', r.skips.toLocaleString('en') + ' of ' + words(r.total, 'link'), note('There is a way over the layer in between, and these do not take it. Many projects do that on purpose.'), ...show(skips, 5));
  const c = M.project.calls || {}; body.append(el('section', {className: 'fine'}, note((r.by === 'job' ? 'The files in ' + where + '. ' : 'The layers are the folders in ' + where + '. ') + 'A link is one file that uses another, ' + r.left + '. Best guesses do not count.' + (r.apart.length ? ' Not linked to the others: ' + r.apart.join(', ') + '.' : '') + (r.beside.length && r.by === 'job' ? ' No layer was found for ' + words(r.beside.length, 'file') + ', because the code there does not say what they are for.' : r.beside.length ? ' ' + words(r.beside.length, 'file') + (r.beside.length === 1 ? ' stands' : ' stand') + ' in no folder there, so in no layer.' : '') + (c.unknown ? ' This project has ' + words(c.unknown, 'call') + ' that could not be followed.' : '')))); aside();
}
/* All links from one layer to another, each with its line. */
function layerGroup(g) {
  const {top, body} = layersHead(layerSay(g), ''), note = t => body.append(el('p', {className: 'note', textContent: t})); top.prepend(el('button', {className: 'outer', textContent: '← All layers', onclick: layersList})); layerPick = null; layerLight(layerKey(g));
  note(g.way === 'up' ? g.to + ' stands above ' + g.from + ', and is used by it all the same. So neither can be changed without looking at the other.' : 'These go past ' + g.over.join(', ') + ', which ' + g.from + ' also uses and which uses ' + g.to + '. That can be on purpose.');
  if (LAYERS.even(g)) note(g.to + ' uses ' + g.from + ' ' + words(g.back, 'time') + ', so which of the two stands above is nearly a choice. The arrows beside a layer change it.');
  const make = l => { const path = l.at.id.split('#')[0], code = (fileText(path).split('\n')[l.at.line - 1] || '').trim(), n = N.get(l.at.id) || N.get(path), b = el('button', {className: 'row', title: path + ', line ' + l.at.line, onclick: () => n && go(n, l.at.line)}, el('b', {textContent: fileSay(l.from) + ' → ' + fileSay(l.to)}), el('span', {textContent: 'line ' + l.at.line + (l.firm === REPORT.TYPES ? ', only for types' : '') + (l.guess ? ', the layer of one of them is a guess' : '')}), el('code', {textContent: code.length > 140 ? code.slice(0, 139) + '…' : code})); return b; };
  body.append(...reportRows(g.list, make, 30)); aside(); top.querySelector('.outer').focus({preventScroll: true});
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
