/* ---- Layers: the folders of the project in bands, what uses above and what is used below. layers.js one folder up says which folders, in which order,
   and which links go back up or skip a layer. While they are on, the map is laid out anew: what a layer holds stands in its band, so you see it
   without going in, and a folder with too much in it stays one tile. `n.bands` is on the place that holds the bands. ---- */
let layersOn = false, layered = null, layerOrder, layerPick = null; const BANDMOST = 14, BANDALL = 80;
const layersGiven = () => layerOrder !== undefined ? layerOrder : M.layers || null, layerKey = g => g.from + '\n' + g.to;
/* Called while the map is loaded, before anything is counted or placed. */
function layersLay(data) {
  layered = null; layerPick = null; if (!layersOn || data.mask) return; const r = LAYERS.make({nodes: data.nodes, edges: data.edges, touches: data.touches, text: p => data.sources[p], gone: p => !N.has(p), given: layersGiven()}), at = r.at ? N.get(r.at) : root;
  layered = r; if (!r.layers.length || !at) return; if (r.by === 'job') return bandsByJob(r, at); const rows = r.layers.map(q => q.map(f => ({...f, n: N.get(f.path)})).filter(f => f.n && f.n.parent === at)).filter(q => q.length), all = rows.flat(); let room = BANDALL;
  /* The small ones open first, so that as many as possible show what they hold. */
  for (const f of [...all].sort((a, b) => a.n.kids.length - b.n.kids.length)) { const m = f.n.kids.length; f.open = m > 0 && m <= BANDMOST && m <= room; if (f.open) room -= m; f.kids = f.open ? f.n.kids : [f.n]; }
  const own = new Set(all.map(f => f.n)), rest = at.kids.filter(c => !own.has(c)), into = new Map(all.filter(f => f.open).map(f => [f.n, at]));
  for (const [id, n] of N) if (into.has(n)) N.set(id, at); for (const f of all) for (const c of f.kids) { c.band = f.name; if (f.open) c.parent = at; }
  nodes = nodes.filter(n => !into.has(n)); at.kids = [...all.flatMap(f => f.kids), ...rest]; at.bands = {rows, rest};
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
  for (const [id, n] of N) if (gone.has(n)) N.set(id, at); nodes = nodes.filter(n => !gone.has(n)).concat(fresh); at.kids = [...rows.flat().flatMap(f => f.kids), ...rest]; at.bands = {rows, rest, left: files.length - placed.size};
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
function bandsPlace(n, fw, fh) {
  const {rows, rest, left} = n.bands, r = layered, list = rows.map(q => q.map(f => ({name: f.name, count: f.files, kids: f.kids, up: r.links.filter(g => g.from === f.name && g.way === 'up').reduce((s, g) => s + g.count, 0)}))); if (rest.length) list.push([{name: r.by === 'job' ? LAYERS.NOJOB : 'In no layer', count: left || rest.length, kids: [...rest], minor: true}]);
  layerPairs(n); const tall = n.w * .034, gap = n.w * .008, most = Math.max(...list.map(q => q.length)); let pick = null;
  for (let C = Math.max(2, most); C <= Math.max(16, most); C++) {
    /* The columns of a band go to its folders by what they hold, at least one each. */
    const bands = list.map(q => { const have = q.map(() => 1); for (let i = q.length; i < C; i++) { let b = 0; for (let j = 1; j < q.length; j++) if (q[j].kids.length / have[j] > q[b].kids.length / have[b]) b = j; have[b]++; } return {have, lines: Math.max(...q.map((z, i) => Math.ceil(z.kids.length / have[i])))}; });
    const R = bands.reduce((s, b) => s + b.lines, 0), cw = fw / C, ch = (fh - (tall + gap) * list.length) / R; if (ch <= 0) continue; const w = Math.min(cw * .7, ch * .74 * ASPECT), score = w * .4 + Math.min(cw, ch * 3.9) * .42; if (!pick || score > pick.score * 1.001) pick = {score, bands, C, R, cw, ch, w};
  }
  if (!pick) return order(n, n.kids, fw, fh); const {bands, C, R, cw, ch, w} = pick, h = w / ASPECT, near = new Map(n.kids.map(c => [c, []])), mid = new Map(); for (const p of n.pairs) if (!p.quiet) { near.get(p.a).push([p.b, p.count]); near.get(p.b).push([p.a, p.count]); }
  n.zones = []; let y = 0;
  list.forEach((q, b) => {
    const {have, lines} = bands[b]; let x = 0; q.forEach((z, i) => {
      /* Each stands near those above it that it is linked to, so that wires cross little. */
      const want = new Map(z.kids.map(c => { let s = 0, v = 0; for (const [m, k2] of near.get(c)) if (mid.has(m)) { const e = Math.log2(1 + k2); s += e; v += e * mid.get(m); } return [c, s ? v / s : (x + have[i] / 2) * cw]; })), kids = [...z.kids].sort((a, c) => want.get(a) - want.get(c) || a.seq - c.seq), per = Math.ceil(kids.length / Math.ceil(kids.length / have[i])), left = x * cw + (i ? gap * 2 : 0);
      n.zones.push({name: z.name, count: z.count.toLocaleString('en'), x: left, y, w: have[i] * cw - (i ? gap * 2 : 0), h: tall + lines * ch, note: '', minor: z.minor, tag: z.up ? z.up.toLocaleString('en') + ' back up' : ''});
      kids.forEach((c, j) => { const line = Math.floor(j / per), here = Math.min(per, kids.length - line * per), px = (x + (j % per + .5) * have[i] / here) * cw, py = y + tall + ch * (line + .5); mid.set(c, px); c.w = w; c.h = h; c.slot = Math.min(cw * Math.min(1.6, have[i] / here), ch * 3.9); c.rx = px - w / 2; c.ry = py - h / 2; }); x += have[i];
    }); y += tall + lines * ch + gap;
  });
  return [C, R];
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
const layersHome = () => layered ? nodes.find(n => n.bands) : null;
function layersOpen() { layersPut(true); if (!layersOn) return; layersList(); const at = layersHome(); if (at) moveTo(fit(at)); }
function layersOff() { const shut2 = layersPanel(), at = layered && layered.at; layersPut(false); if (shut2) shutSide(); const n = at ? N.get(at) : root; if (n && !act) moveTo(fit(n)); }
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
  layerOrder = order; layersPut(true, true); if (!layersOn) return; layersList(); const at = layersHome(); if (at) moveTo(fit(at)); const again = name && [...$('panel').querySelectorAll('.mv')].filter(b => !b.disabled && b.title.startsWith('Move ' + name + ' ')); if (again && again.length) (again.find(b => b.title.endsWith(d < 0 ? ' up' : ' down')) || again[0]).focus({preventScroll: true});
  if (!M.live) return; const r = await (layerLine = layerLine.then(() => editAsk({order}, '/layers'))); if (r.error || r.off) toast('The order could not be kept. ' + (r.off ? 'Overfly is no longer running in your terminal.' : r.error), true);
}
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !M || !layersPanel() || $('dlg').open || edBox.open || e.target === $('q') || !$('key').hidden || !$('tools').hidden) return;
  e.stopImmediatePropagation(); if ($('panel').querySelector('.outer')) layersList(); else shutSide(); cv.focus({preventScroll: true});
}, true);
