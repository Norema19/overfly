/* ---- What is in a database: its tables, with their fields, what points to what, and the code that reads and writes them.
   They stand inside the tile of that database, and are laid out and zoomed by the same code as all other parts. A table is a type
   with `ent`, a field is a variable with `fld`, and code that works with a table stands in it once more, as a part with `twin`.
   All of them know the tile they are in: `store`. ---- */
const CROWD = 36, stored = n => !!n && (n.store || n.ents && n) || null; let tables = [], tableOf = new Map(), nextSeq = 0;
/* What one of them is called here: a table, unless all of them are something else. */
const entWord = list => { const kinds = new Set(list.map(e => e.kind)); return [...kinds].every(k => k === 'table') ? 'table' : [...kinds].every(k => /document|collection|embedded/.test(k)) ? 'collection' : list.every(e => e.tech === 'Salesforce') ? 'object' : 'table'; };
const sizeOf = n => n.size !== undefined ? n.size : words(n.loc, 'line'), unitOf = n => stored(n).unit;
const lkOf = f => f.to || [];
const typeSay = f => f.seen && !f.type ? '' : (f.type || (f.to ? '' : 'any')) + (f.need === false && !/\?$/.test(f.type || '') ? '?' : '');
const upper = s => s[0].toUpperCase() + s.slice(1);
/* Table names are kept as they are; the words in them only help to put tables together. */
const nameWords = s => s.replace(/__[a-z]{1,3}$/i, '').replace(/^\w+?__/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w.toLowerCase());

/* ---- Groups. Up to about forty tables stand side by side. More are put together by what the project itself says: its packages,
   the kinds of Salesforce, the folders and files they are written in, and else the first word of their names. ---- */
function shelves(list, apart, deep) {
  const by = (of, least = 2) => { const m = new Map(), rest = []; for (const e of list) { const key = of(e); if (!key) rest.push(e); else if (m.has(key)) m.get(key).push(e); else m.set(key, [e]); } for (const [key, own] of m) if (own.length < least) { rest.push(...own); m.delete(key); } return {m, rest}; };
  const good = ({m, rest}) => m.size > 1 && Math.max(...[...m.values()].map(v => v.length)) < list.length * .8 && rest.length < list.length * .6;
  if (apart) { const g = by(e => e.group || '(top)', 1); if (g.m.size > 1) return g; }
  if (list.length <= CROWD) return null;
  if (list.some(e => e.tech === 'Salesforce')) { const g = by(e => /event/.test(e.kind) ? 'Platform events' : /setting|metadata/.test(e.kind) ? 'Settings and metadata' : 'Objects'); if (g.m.size > 1 && Math.max(...[...g.m.values()].map(v => v.length)) < list.length * .9) return g; }
  /* Files that hold one step each, or everything at once, say nothing about what belongs together. */
  if (!list.some(e => e.tech === 'Salesforce' || !e.path) && list.filter(e => /migrat|\.sql$|\.prisma$|schema\.\w+$/i.test(e.path)).length < list.length / 2) {
    const parts = list.map(e => e.path.replace(/\.\w+$/, '').split('/')); let i = 0; while (parts.every(p => p.length > i + 1 && p[i] === parts[0][i])) i++;
    const at = new Map(list.map((e, j) => [e, parts[j]])); for (let deep = i; deep < i + 3; deep++) { const g = by(e => { const p = at.get(e); return p.length > deep ? p.slice(i, deep + 1).join('/') : p.slice(i).join('/'); }); if (good(g)) return g; }
  }
  return named(list, deep);
}
/* By the first word of their names, whether one or many: `account_notes` and `accounts` belong together. What is left goes where most of its links go;
   a link to something that everything points to says little about that. */
const singular = w => w.length < 4 || /(ss|us|is)$/.test(w) ? w : /(ss|sh|ch|x|us)es$/.test(w) ? w.slice(0, -2) : /ies$/.test(w) ? w.slice(0, -3) + 'y' : w.replace(/s$/, '');
function named(list, deep) {
  const count = f => { const m = new Map(); for (const e of list) { const w = f(e); if (w) m.set(w, (m.get(w) || 0) + 1); } return m; }; let skip = 0; while (skip < 3 && Math.max(...count(e => nameWords(e.name)[skip]).values()) > list.length * .7) skip++;
  const word = e => singular(nameWords(e.name)[skip] || ''), seen = count(word), home = new Map(); for (const e of list) if (seen.get(word(e)) > (deep ? 1 : 2)) home.set(e, word(e)); if (new Set(home.values()).size < 2) return null;
  const ids = new Map(list.map(e => [e.id, e])), near = new Map(list.map(e => [e, []])), into = new Map(); for (const e of list) for (const f of e.fields) for (const l of lkOf(f)) { const t = ids.get(l.id); if (t && t !== e) { near.get(e).push(t); near.get(t).push(e); into.set(t, (into.get(t) || 0) + 1); } }
  for (let turn = 0; turn < (deep ? 0 : 4); turn++) { const found = []; for (const e of list) { if (home.has(e)) continue; const s = new Map(); for (const t of near.get(e)) if (home.has(t)) s.set(home.get(t), (s.get(home.get(t)) || 0) + 1 / Math.max(into.get(e) || 1, into.get(t) || 1)); const best = [...s].sort((a, b) => b[1] - a[1])[0]; if (best) found.push([e, best[0]]); } if (!found.length) break; for (const [e, w] of found) home.set(e, w); }
  const m = new Map(), rest = []; for (const e of list) { const w = home.get(e); if (!w) rest.push(e); else { const name = upper(w); if (!m.has(name)) m.set(name, []); m.get(name).push(e); } } return Math.max(...[...m.values()].map(v => v.length)) < list.length * .8 && rest.length < list.length * .8 ? {m, rest} : null;
}

/* The parts and links of the tables in one tile, in the form of any other map. `front` keeps the ids of a second copy apart. */
function modelMap(list, langs, front = '') {
  const unit = entWord(list), nodes = [], edges = [], ids = new Map(list.map(e => [e.id, e])), idOf = e => front + e.id, fieldId = (e, f) => front + 'f ' + e.id + ' ' + f; let no = 0;
  const lang = p => !p ? '' : /\.sql$/i.test(p) ? 'sql' : /\.prisma$/i.test(p) ? 'prisma' : langs(p);
  const fieldSay = (e, f) => { const s = [], links = lkOf(f), to = links.map(l => ids.get(l.id)).filter(Boolean); if (to.length) s.push([links[0].holds ? 'Holds' : 'Points to', to.map(t => t.name).join(' or ') + (links[0].many ? ', many of them' : '') + (links.every(l => l.guess) ? '. A best guess, from the name alone' : '') + (links[0].owns ? '. Deleted together with it' : '')]);
    if (f.label) s.push(['Label', f.label]); if (f.values && f.values.length) s.push(['One of', f.values.join(', ')]); if (f.def !== undefined) s.push(['At first', String(f.def)]); if (f.made) s.push(['Note', e.afar ? 'Part of Salesforce itself, not written in this project' : 'Added by the library, not written in the code']); if (f.seen) s.push(['Note', 'Known only from a query']); return s; };
  const entity = (e, parent) => {
    const id = idOf(e), says = [], names = l => (l || []).map(x => tableOf.get(x)).filter(Boolean).map(x => x.name);
    if (e.label) says.push(['Label', e.label]); if (e.table) says.push(['Table', e.table]); const base = names(e.base); if (base.length) says.push(['Kind of', base.join(', ')]);
    if (e.asName && e.asName !== e.name) says.push(['In the code', e.asName]); if (e.held) says.push(['Held in', e.held.slice(0, 6).join(', ')]);
    if (e.afar) says.push(['Note', 'Comes with Salesforce. Only what this project adds or uses is shown']); else if (e.seen) says.push(['Note', 'Nothing in the code defines this ' + unit + '. Its name' + (e.fields.length ? ' and fields come' : ' comes') + ' from the code that uses it']);
    nodes.push({id, kind: 'class', nativeKind: e.kind === 'model' ? 'table' : e.kind, name: e.name, parent, path: e.path || '', language: lang(e.path), range: e.line ? {startLine: e.line, endLine: e.end || e.line} : undefined, loc: e.fields.length, size: words(e.fields.length, 'field'), ent: e, summary: e.doc ? {text: e.doc} : undefined, says});
    const seen = new Set(); e.fields.forEach((f, i) => {
      let fid = fieldId(e, f.name); if (seen.has(fid)) fid += ' ' + i; seen.add(fid); const p = f.path || e.path || '', note = [f.key ? 'key' : '', f.uniq && !f.key ? 'unique' : '', f.need ? 'required' : f.need === false ? 'may be empty' : ''].filter(Boolean);
      nodes.push({id: fid, kind: 'variable', nativeKind: 'field', name: f.name, parent: id, path: p, language: lang(p), range: f.line ? {startLine: f.line, endLine: f.end || f.line} : undefined, loc: f.line ? (f.end || f.line) - f.line + 1 : 1, size: note[0] || '', fld: f, signature: [f.type || 'any', ...note].join(', '), summary: f.doc ? {text: f.doc} : undefined, says: fieldSay(e, f), of: e.id});
      for (const l of lkOf(f)) { const t = ids.get(l.id); if (!t) continue; const own = t === e && l.field && l.field !== f.name && e.fields.some(x => x.name === l.field); edges.push({from: fid, to: own ? fieldId(e, l.field) : idOf(t), kind: l.holds ? 'holds' : 'points', count: 1, confidence: l.guess ? 'guessed' : 'resolved', sites: [], lk: l}); }
    });
    for (const b of e.base || []) if (ids.has(b) && b !== e.id) edges.push({from: id, to: front + b, kind: 'extends', count: 1, confidence: 'resolved', sites: [], lk: {base: true}});
    if (e.line) nodes.push({id: 'd ' + id, kind: 'block', nativeKind: 'definition', name: 'Definition', parent: id, path: e.path, language: lang(e.path), range: {startLine: e.line, endLine: e.end || e.line}, loc: (e.end || e.line) - e.line + 1, def: true});
    for (const u of usesOf(e)) nodes.push({id: 'u ' + id + ' ' + u.side + ' ' + u.n.id, parent: id, twin: u.n, side: u.side, op: u.op});
  };
  const tag = 'g ' + (list[0] ? list[0].sys : '') + ' '; const fill = (own, parent, apart, deep) => {
    const g = deep < 4 && shelves(own, apart, own !== list); if (!g) return own.forEach(e => entity(e, parent)); let {m, rest} = g; rest = [...rest];
    for (const [name, inside] of m) { if (inside.length === 1) { entity(inside[0], parent); continue; } const id = front + tag + no++; nodes.push({id, kind: 'folder', nativeKind: 'group', name: name === '(top)' ? 'Top folder' : name, parent, path: '', loc: inside.length, size: words(inside.length, unit)}); fill(inside, id, false, deep + 1); }
    if (rest.length > 3) { const id = front + tag + no++; nodes.push({id, kind: 'folder', nativeKind: 'group', name: 'Others', parent, path: '', loc: rest.length, size: words(rest.length, unit)}); fill(rest, id, false, 9); } else rest.forEach(e => entity(e, parent));
  };
  fill(list, null, true, 0); return {nodes, edges, unit};
}
/* The code that works with a table: what writes it, what reads it, and what only names it. */
const SIDES = {w: ['Written by', 'writes'], r: ['Read by', 'reads'], o: ['Also used by', 'uses']};
function usesOf(e) {
  if (e.near && e.near.of === root) return e.near; const out = [], add = (side, n, op) => { if (out.filter(u => u.side === side).length < 40) out.push({side, n, op}); };
  for (const [id, op] of e.uses || []) { const n = N.get(id); if (!n) continue; const w = /write|delete/.test(op), r = /read/.test(op); if (w) add('w', n, op); if (r) add('r', n, op); if (!w && !r) add('o', n, op); } out.of = root;
  out.count = {w: Math.max(out.filter(u => u.side === 'w').length, hiddenParts.length ? 0 : e.wr || 0), r: Math.max(out.filter(u => u.side === 'r').length, hiddenParts.length ? 0 : e.rd || 0), o: out.filter(u => u.side === 'o').length}; return e.near = out;
}
const usedSay = e => { const c = usesOf(e).count; return [c.w ? words(c.w, 'part writes', 'parts write') : '', c.r ? (c.w ? c.r + (c.r === 1 ? ' reads' : ' read') : words(c.r, 'part reads', 'parts read')) : ''].filter(Boolean).join(', ') || (c.o ? 'named in ' + words(c.o, 'part') : ''); };

/* Which tables there are, before the tiles are made: a tile asks for those that belong to it. */
function readTables(data) {
  tables = []; const m = data.model; tableOf = new Map((m ? m.stored : []).map(e => [e.id, e])); for (const e of tableOf.values()) e.near = null; if (!m) return;
  const more = 'CREATE TABLE IF NOT EXISTS PRIMARY KEY FOREIGN REFERENCES UNIQUE NULL DEFAULT CHECK CONSTRAINT INDEX ON DELETE UPDATE CASCADE SET ALTER ADD COLUMN AUTOINCREMENT AUTO_INCREMENT COLLATE GENERATED ALWAYS AS IDENTITY WITH WITHOUT ROWID VIEW SELECT FROM WHERE AND OR', x = data.project.syntax ||= {};
  x.sql ||= {title: 'SQL', keywords: more + ' ' + more.toLowerCase()}; x.prisma ||= {title: 'Prisma', keywords: 'model enum type view datasource generator', slash: true};
}
/* The tables of a tile. At the top of the map a database holds all of its tables; deeper in, a tile holds those that the code there works with. */
function entsOf(at, ids, items) {
  const out = new Set(); if (at === root) { for (const e of tableOf.values()) if (ids.has(e.sys)) out.add(e); } else for (const t of items) { const e = t.ent && tableOf.get(t.ent); if (e) out.add(e); } return [...out];
}
/* The place of a tile that can be opened is as wide as the tile and as high as a screen: it only shows once you are in it. */
const tileH = t => t.h * (t.low || 1);
function deepen(t) { const h = Math.max(t.h * 1.01, t.w * clamp(root.h / root.w, .5, 1.1)); t.low = t.h / h; t.y -= (h - t.h) / 2; t.h = h; }
/* Fill a tile with its tables. The tiles at the top are filled when the map is loaded, the others when you go in. */
function furnish(t) {
  if (t.kids.length) return; if (!t.ents) return fillPlain(t); const top = t.parent === root, langs = p => { const f = N.get(p); return f ? f.language : p.split('.').pop(); }, {nodes: list, edges, unit} = modelMap(t.ents, langs, top ? '' : t.id + ' '), at = new Map(), was = ASPECT;
  t.unit = unit; t.nativeKind = 'database'; t.outs = []; t.ins = []; t.wired = []; const blank = {pairs: [], sys: [], wired: [], touch: [], marks: [], level: [0, 0, 0, 0, 0], raw: [0, 0, 0, 0, 0], fanin: 0, fans: new Set(), uses: new Set(), usedBy: new Set(), reach: new Set(), testy: false, keepsOf: [], swaps: [], fitsTo: [], keptBy: [], swappedBy: [], fitBy: []};
  for (const r of list) {
    const u = r.twin, n = Object.assign(u ? {kind: u.kind, nativeKind: u.nativeKind, name: u.name, language: u.language, path: u.path, range: u.range, loc: u.loc, signature: u.signature, summary: u.summary, raw: u.raw, level: u.level, peak: u.peak} : {}, r); for (const key in blank) n[key] ??= blank[key];
    Object.assign(n, {store: t, seq: nextSeq++, kids: [], outs: [], ins: [], tally: new Map(), far: new Set(), roles: new Map()}); n.all = n.kids; at.set(n.id, n);
  }
  for (const n of at.values()) { n.parent = n.parent ? at.get(n.parent) : t; n.parent.kids.push(n); if (top && !n.twin) N.set(n.id, n); } t.all = t.kids; if (top) tables.push(...[...at.values()].filter(n => n.ent || n.fld));
  for (const e of edges) { const a = at.get(e.from), b = at.get(e.to); if (!a || !b) continue; const edge = {a, b, kind: e.kind, count: e.count, sure: e.confidence === 'resolved', sites: [], lk: e.lk}; a.outs.push(edge); b.ins.push(edge); }
  const own = [t, ...at.values()]; pairUp(own); modelMeasure(own); ASPECT = innerWidth < 700 ? 1 : 1.12; t.head = 0; place(t, t.x, t.y); ASPECT = was; modelWires(own); keepBase(t); spread(t);
  const ents = own.filter(n => n.ent); t.stats = t.size = words(ents.length, unit); t.about = ents.length + ' ' + (ents.length === 1 ? unit : unit + 's') + ' with ' + words(ents.reduce((s, n) => s + n.ent.fields.length, 0), 'field') + (edges.length ? ' and ' + words(edges.length, 'link') + ' between them' : '') + '.'; t.kids.forEach(describe); t.sizeLinks = edges.length;
}
/* What links two parts of the same place, counted together. */
function pairUp(own) {
  for (const a of own) for (const e of a.outs) {
    const over = new Set(); for (let p = e.b; p; p = p.parent) over.add(p); let top = e.a, prev = null; for (; top && !over.has(top); prev = top, top = top.parent); let last = null; for (let p = e.b; p && p !== top; last = p, p = p.parent);
    if (!top || !prev || !last || prev === last) continue; const m = top.pair ||= new Map(), key = Math.min(prev.seq, last.seq) + ' ' + Math.max(prev.seq, last.seq); let v = m.get(key); if (!v) m.set(key, v = {a: prev, b: last, count: 0, ab: 0, ba: 0}); v.count += e.count; v[v.a === prev ? 'ab' : 'ba'] += e.count;
  }
  for (const n of own) { n.pairs = n.pair ? [...n.pair.values()].sort((a, b) => b.count - a.count).slice(0, 1500) : []; delete n.pair; }
}
/* Go to a table from anywhere: into its database, wherever you are. */
function toTable(e) { const n = N.get(e.id); if (n) go(n); }

/* ---- Laying it out ---- */
/* Tables that much points to are marked, as much used code is on the other map. The ends of each link say how many can be there. */
function modelMeasure(own) {
  for (const n of own) { n.hub = false; if (n.ent) { const s = new Set(); for (const m of [n, ...n.kids]) for (const e of m.ins) { const o = e.a.ent ? e.a : e.a.parent; if (o !== n) s.add(o); } n.linked = s; n.fanin = s.size; n.raw = [n.loc, 0, 0, n.ent.used || 0, 0]; } else if (!n.twin) { n.fanin = 0; if (n.fld) n.raw = [n.loc, 0, n.outs.length, n.ins.length, 0]; } }
  const all = own.filter(n => n.ent), cut = all.map(n => n.fanin).sort((a, b) => b - a)[Math.floor(all.length * .1)] || 0; for (const n of all) n.hub = n.fanin >= Math.max(4, cut);
}
function modelWires(own) {
  for (const n of own) { if (!n.pairs.length) continue; const at = new Map(n.pairs.map(p => [p.a.seq < p.b.seq ? p.a.seq + ' ' + p.b.seq : p.b.seq + ' ' + p.a.seq, p])); for (const p of n.pairs) { p.main = true; p.quiet = p.back = p.flow = false; p.links = []; }
    for (const e of linksIn(n)) { const a = e.a.ent ? e.a : e.a.parent, b = e.b.ent ? e.b : e.b.parent, p = at.get(a.seq < b.seq ? a.seq + ' ' + b.seq : b.seq + ' ' + a.seq); if (p) p.links.push(e); }
    for (const p of n.pairs) if (p.links.length) { p.feet = feetOf(p.links); p.unsure = p.links.every(e => !e.sure); } }
}
function linksIn(n) { const out = []; for (const c of n.kids) if (c.ent) for (const m of [c, ...c.kids]) out.push(...m.outs); return out; }
/* many: any number of them. one: exactly one. maybe: one or none. */
function feetOf(links) {
  const e = links.find(e => e.sure && !e.lk.base) || links.find(e => !e.lk.base) || links[0], l = e.lk, f = e.a.fld || {}, a = e.a.ent ? e.a : e.a.parent, b = e.b.ent ? e.b : e.b.parent; if (l.base) return {[a.seq]: null, [b.seq]: 'kind'};
  return {[a.seq]: l.holds ? 'holds' : l.both ? 'many' : l.many ? 'one' : l.one || f.uniq || f.key && a.ent.fields.filter(x => x.key).length === 1 ? 'maybe' : 'many', [b.seq]: l.many || l.both ? 'many' : f.need === false || l.opt ? 'maybe' : 'one'};
}
/* An open table: its fields in the order of the code, down the columns, beside them the lines that define it, and at the right the code that writes and reads it. */
function sheet(n, fw, fh) {
  const F = n.kids.filter(c => c.fld), D = n.kids.find(c => c.def), U = Object.keys(SIDES).map(side => [side, n.kids.filter(c => c.side === side)]).filter(([, l]) => l.length), gap = fw * .025, tall = n.w * .034, uw = U.length ? F.length || D ? fw * .27 : fw : 0, all = fw - (uw && uw < fw ? uw + gap : uw), dw = D ? F.length ? all * .36 : all : 0, w = all - (D && F.length ? dw + gap : 0), m = F.length, rim = gap * .4; n.zones = [];   /* rim: the parts stay off the border of their area */
  if (m) {
    const h = fh - tall - gap * .8, wide = w - rim * 2, shape = 2.7; let best = null; for (let C = 1; C <= Math.min(m, 12); C++) { const R = Math.ceil(m / C), tw = Math.min(wide / C * .94, h / R * .86 * shape); if (!best || tw > best.tw * 1.02) best = {C, R, tw}; } const {C, R, tw} = best, cw = wide / C, ch = h / R, wide1 = Math.min(cw * .94, tw * 1.35);
    n.zones.push({name: 'Fields', count: m, x: 0, y: 0, w, h: fh, note: ''}); F.forEach((c, i) => { c.w = wide1; c.h = Math.min(ch * .86, wide1 / 2.2); c.slot = Math.min(cw, ch * 3.9); c.rx = rim + cw * (Math.floor(i / R) + .5) - c.w / 2; c.ry = tall + gap * .3 + ch * (i % R + .5) - c.h / 2; });
  }
  if (D) { const x = m ? w + gap : 0; n.zones.push({name: 'Definition', count: words(D.loc, 'line'), x, y: 0, w: dw, h: fh, note: '', minor: true}); D.w = dw - rim * 2; D.h = fh - tall - gap * .8; D.slot = D.w; D.rx = x + rim; D.ry = tall + gap * .3; }
  /* Each kind of use gets height for what is in it, but never so little that nothing can be read. */
  const x0 = fw - uw, most = uw === fw ? 4 : 2, rows = U.map(([, l]) => Math.ceil(l.length / (l.length > 7 ? most : 1)) + .8), sum = rows.reduce((a, b) => a + b, 0), share = rows.map(r => Math.max(r / sum, .9 / (U.length + 2))), total = share.reduce((a, b) => a + b, 0), count = U.length ? usesOf(n.ent).count : null; let y = 0;
  U.forEach(([side, l], i) => { const h = fh * share[i] / total, C = l.length > 7 ? most : 1, R = Math.ceil(l.length / C), cw = (uw - rim * 2) / C, ch = Math.min((h - tall - gap * .8) / R, cw * .62); n.zones.push({name: SIDES[side][0], count: count[side], x: x0, y, w: uw, h, note: '', hue: side === 'w' ? 'sKeep' : undefined, minor: side === 'o'});
    l.forEach((c, j) => { c.w = Math.min(cw * .94, ch * .84 * 1.9); c.h = c.w / 1.9; c.slot = Math.min(cw, ch * 3.9); c.rx = x0 + rim + cw * (j % C + .5) - c.w / 2; c.ry = y + tall + gap * .3 + ch * (Math.floor(j / C) + .5) - c.h / 2; }); y += h; });
  return [12, 8];
}
/* A table keeps its whole place on the map, so its fields are there to read before you go in. */
const shelf = n => !!n.store && n.kind === 'folder';
function restEnt(n) { const w = n.w * k, h = n.h * k; return {x: sx(n.x), y: sy(n.y), w, h, s: 1, t: ease(300, 430, w)}; }
function restFld(n) { const w = n.w * k, h = n.h * k; return {x: sx(n.x), y: sy(n.y), w, h, s: 1, t: n.def ? ease(220, 300, w) : Math.min(ease(170, 230, w), ease(56, 78, h))}; }

/* ---- Drawing ---- */
function tableMark(x, y, r) { g.strokeRect(x - r, y - r * .85, r * 2, r * 1.7); g.beginPath(); g.moveTo(x - r, y - r * .25); g.lineTo(x + r, y - r * .25); g.moveTo(x - r * .3, y - r * .25); g.lineTo(x - r * .3, y + r * .85); g.stroke(); }
function fieldMark(f, x, y, r, colour) {
  g.strokeStyle = g.fillStyle = colour; g.lineWidth = Math.max(1, r * .28); g.beginPath();
  if (f.key) { g.arc(x - r * .45, y, r * .5, 0, 7); g.moveTo(x, y); g.lineTo(x + r, y); g.lineTo(x + r, y + r * .55); g.moveTo(x + r * .5, y); g.lineTo(x + r * .5, y + r * .45); g.stroke(); }
  else if (f.to) { if (f.to.every(l => l.guess)) { g.moveTo(x - r * 1.2, y); g.lineTo(x - r * .75, y); g.moveTo(x - r * .3, y); g.lineTo(x + r * .8, y); } else { g.moveTo(x - r * .9, y); g.lineTo(x + r * .8, y); } g.moveTo(x + r * .15, y - r * .6); g.lineTo(x + r * .85, y); g.lineTo(x + r * .15, y + r * .6); g.stroke(); }
  else { g.arc(x, y, r * .28, 0, 7); g.fill(); }
}
const targets = n => n.targets ||= n.outs.filter(e => e.lk).map(e => ({n: e.b.ent ? e.b : e.b.parent, sure: e.sure, many: e.lk.many}));
const toSay = t => t.n.name + (t.many ? ' (many)' : '');
/* Of a table that has no room for all of its fields: the keys and the links, then the first of the others, in the order of the code. */
function fieldsFor(n, most) {
  const all = n.kids.filter(c => c.fld); if (all.length <= most) return all; const key = 'pick' + most; if (n[key]) return n[key]; const worth = c => (c.fld.key ? 4 : 0) + (c.outs.length ? 2 : 0), take = new Set([...all].sort((a, b) => worth(b) - worth(a) || a.seq - b.seq).slice(0, Math.max(0, most - 1))); return n[key] = all.filter(c => take.has(c));
}
function entTile(n, q, a) {
  const box = shelf(n), inside1 = box ? [...n.kids].sort((a, b) => b.fanin - a.fanin || b.loc - a.loc) : n.kids.filter(c => c.fld);
  g.globalAlpha = a; const px = clamp(q.w * .088, 7.5, 13.5), pad = clamp(q.w * .05, 4, 11), low = q.h < px * 2.2;
  if (q.w < 34) { if (q.w > 12 && q.h > 8) icon(n, q.x + q.w / 2, q.y + q.h / 2, Math.min(4.5, q.h * .24), n.hub ? P.red : P.soft); return; }
  const hh = low ? q.h : px * 1.95, y = q.y + hh / 2, mark1 = q.w > 90 ? px * 1.15 : 0; if (!low) { g.fillStyle = n.hub ? P.red : P.hue; g.globalAlpha = a * .1; g.fillRect(q.x + .5, q.y + .5, q.w - 1, hh); g.globalAlpha = a; g.fillStyle = P.line; g.fillRect(q.x, q.y + hh, q.w, 1); }
  if (mark1) icon(n, q.x + pad + px * .36, y, px * .36, n.hub ? P.red : P.soft); g.fillStyle = P.ink; const all = inside1, many = q.w > 110 || box ? String(n.loc) : '', mw = many ? textW(many, CODE) * px * .78 + 8 : 0, nameIn = box && textW(n.name, BOLD) * px > q.w - 2 * pad - mark1 - mw ? n.name.split('/').pop() : n.name; put(clipMid(nameIn, BOLD, px, q.w - 2 * pad - mark1 - mw), q.x + pad + mark1, y + .5, px, BOLD); if (many) { g.fillStyle = P.dim; right(many, q.x + q.w - pad, y + .5, px * .78, CODE); } if (low) return;
  const fp = clamp(q.w * .072, 7.5, 11.5), rh = fp * 1.5, room1 = Math.floor((q.h - hh - pad * .6) / rh), said = !box && q.w > 104 && room1 > 4 ? usedSay(n.ent) : '', most = room1 - (said ? 1 : 0); if (most < 1) return; if (said) { g.fillStyle = P.sKeep; g.globalAlpha = a * .85; put(said, q.x + pad, q.y + q.h - pad * .5 - fp * .6, fp * .92, CODE, q.w - 2 * pad); g.globalAlpha = a; } const rows = box ? all.slice(0, all.length > most ? most - 1 : most) : fieldsFor(n, most), left = q.x + pad + fp * 1.15, over = lit(), space = q.x + q.w - pad - left; let Y = q.y + hh + pad * .4 + rh / 2;
  for (const c of rows) {
    if (box) { icon(c, q.x + pad + fp * .36, Y, fp * .36, c.hub ? P.red : P.dim); g.fillStyle = P.soft; const w1 = put(clipMid(c.name, TEXT, fp, q.w > 130 ? space * .74 : space), left, Y + .5, fp, TEXT); if (q.w > 130 && w1 + textW(c.size, CODE) * fp * .88 + 8 < space) { g.fillStyle = P.dim; right(c.size, q.x + q.w - pad, Y + .5, fp * .88, CODE); } Y += rh; continue; }
    const to = targets(c)[0], tied = over && over !== n && !isSys(over) && (inside(over, c) || c.outs.some(e => inside(e.b, over) || over.fld && e.b === over)); if (tied) { g.globalAlpha = a * .22; g.fillStyle = tint(over); g.fillRect(q.x + 1, Y - rh / 2, q.w - 2, rh); g.globalAlpha = a; }
    fieldMark(c.fld, q.x + pad + fp * .36, Y, fp * .42, c.fld.key ? P.hue : to ? P.back : P.faint); g.fillStyle = tied || c.fld.key ? P.ink : P.soft; const w1 = put(clipMid(c.name, TEXT, fp, q.w > 130 ? space * .62 : space), left, Y + .5, fp, TEXT), rest = space - w1 - 8;
    if (q.w > 130 && rest > 26) { const s = to ? toSay(to) : typeSay(c.fld); g.fillStyle = to ? P.back : P.dim; right(s, q.x + q.w - pad, Y + .5, fp * .88, CODE, rest); } Y += rh;
  }
  if (rows.length < all.length && rows.length < most) { g.fillStyle = P.dim; put((rows.length ? 'and ' : '') + (all.length - rows.length) + (rows.length ? ' more' : box ? '' : ' fields'), left, Y + .5, fp * .92, TEXT, space); }
}
function fldTile(n, q, a) {
  g.globalAlpha = a; const f = n.fld, px = clamp(Math.min(q.h * .34, q.w * .085), 7, 13), y = q.y + Math.min(q.h / 2, px * 1.5), x = q.x + px * .8, to = f && targets(n)[0]; if (q.w < 30) return;
  /* The lines that define a table can be read here already, as many as there is room for. */
  if (!f) { const e = clamp(q.w * .036, 5, 11), cw = textW('0', CODE) * e, most = Math.min(n.range.endLine - n.range.startLine + 1, Math.floor((q.h - e) / (e * 1.5))); g.save(); g.beginPath(); g.rect(q.x, q.y, q.w - 4, q.h); g.clip(); for (let i = 0; i < most; i++) for (const [col, s, colour] of lineRuns(n, n.range.startLine + i)) { if (col * cw > q.w) break; g.fillStyle = P[colour]; put(s, q.x + e * .9 + col * cw, q.y + e * (1.4 + i * 1.5), e, CODE); } g.restore(); return; }
  fieldMark(f, x + px * .3, y, px * .4, f.key ? P.hue : to ? P.back : P.dim); g.fillStyle = P.ink; put(clipMid(n.name, BOLD, px, q.w - px * 2.6), x + px * 1.1, y + .5, px, BOLD); if (q.h > px * 3) { g.fillStyle = to ? P.back : P.dim; put(to ? toSay(to) : typeSay(f), x + px * 1.1, y + px * 1.4, px * .85, CODE, q.w - px * 2.6); }
}
/* The end of a link, as in any drawing of a database: a foot with three toes for many, a line for one, a ring for "or none".
   An object that holds another has a diamond on its side, and a kind of something points at it with an open arrow. */
function foot1(s, what, ground, r) {
  if (!what) return; const p = s[s.length - 1], t = Math.atan2(p[7] - p[5], p[6] - p[4]), c = Math.cos(t), v = Math.sin(t), at = (d, o) => [p[6] - c * d * r - v * o * r, p[7] - v * d * r + c * o * r], line = (...ps) => { g.beginPath(); ps.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); }; g.lineWidth = 1.2; g.setLineDash([]);
  if (what === 'many') { line(at(0, -1), at(1.7, 0), at(0, 1)); g.stroke(); } else if (what === 'one') { line(at(.9, -1), at(.9, 1)); g.stroke(); }
  else if (what === 'maybe') { line(at(.8, -1), at(.8, 1)); g.stroke(); g.beginPath(); g.arc(...at(2.1, 0), r * .72, 0, 7); const o = g.fillStyle; g.fillStyle = ground; g.globalAlpha = Math.min(1, g.globalAlpha * 1.6); g.fill(); g.stroke(); g.fillStyle = o; }
  else if (what === 'holds') { line(at(0, 0), at(1.1, -.7), at(2.2, 0), at(1.1, .7)); g.closePath(); g.fill(); } else { line(at(0, 0), at(1.8, -1), at(1.8, 1)); g.closePath(); const o = g.fillStyle; g.fillStyle = ground; g.fill(); g.stroke(); g.fillStyle = o; }
}
const viaFields = edges => { const names = [...new Set(edges.map(e => (e.a.fld ? e.a : e.a.parent || e.a).name))]; return names.slice(0, 2).join(', ') + (names.length > 2 ? ' and ' + (names.length - 2) + ' more' : ''); };
function feet(c, ground) { const size = clamp(c.wide * .035, 2.6, 5); foot1(c, c.feet[1], ground, size); foot1(back(c), c.feet[0], ground, size); }

/* ---- The card of a table: what it is, every field with where it leads, and what points at it. ---- */
function entSteps(n, w) {
  const out = [], fit = WRAPS.findLast(c => c <= (w - 32) / 12.5) || WRAPS[0], text = wrapped(n, fit), told = n.says ? sayRows(n, WRAPS.findLast(c => c <= (w - 32 - 96) / 12) || 12) : [], lines = n.about ? Math.min(4, text.length) : 0, fields = n.kids.filter(c => c.fld), links = strongest(n).filter(v => v.dir || v.kinds.has('extends')), near = usesOf(n.ent), W1 = near.filter(u => u.side === 'w'), R1 = near.filter(u => u.side === 'r'), use = [...W1.slice(0, 3), ...R1.slice(0, 3), ...W1.slice(3), ...R1.slice(3), ...near.filter(u => u.side === 'o')], add = (part, i, h, glance) => out.push({part, i, h, glance});
  for (let i = 0; i < Math.min(lines, 2); i++) add('about', i, 16.5, true); for (let i = 0; i < Math.min(6, told.length); i++) add('say', i, 17, i < 2);
  if (fields.length) add('fieldhead', 0, 24, true); for (let i = 0; i < Math.min(fields.length, 12); i++) add('field', i, 18, i < 7); for (let i = 2; i < lines; i++) add('about', i, 16.5);
  if (use.length) add('usehead', 0, 24, true); for (let i = 0; i < Math.min(use.length, 6); i++) add('use', i, 17.5, i < 3); if (links.length) add('linkhead', 0, 24); for (let i = 0; i < Math.min(links.length, 4); i++) add('link', i, 17.5); for (let i = 12; i < fields.length; i++) add('field', i, 18); for (let i = 4; i < Math.min(links.length, 24); i++) add('link', i, 17.5); for (let i = 6; i < Math.min(use.length, 24); i++) add('use', i, 17.5);
  return {out, text, ai: [], lines, sig: '', all: [], links, fit, types: [], told, fields, use};
}
/* One field in a card: its mark, its name, its type, and where it leads. The end of the row goes there; the row itself is the field. */
function fieldRow(c, n, x, y, w, u, p, own) {
  const on = overRow === c, to = targets(c)[0], hit = to && overRow === to.n, wide1 = w / u; if (on) { g.fillStyle = P.line; g.fillRect(x - 5 * u, y - 7 * u, w + 10 * u, 18 * u); }
  const Y = y + 2 * u; fieldMark(c.fld, x + 5 * u, Y, 4.4 * u, c.fld.key ? P.hue : to ? P.back : P.dim); g.fillStyle = P.ink; const nw = put(clipMid(c.name, c.fld.key ? BOLD : TEXT, 12.5 * u, w * .52), x + 17 * u, Y + .5, 12.5 * u, c.fld.key ? BOLD : TEXT, undefined, p); let r = x + w;
  if (to) { const s = toSay(to) + (targets(c).length > 1 ? ' or ' + (targets(c).length - 1) + ' more' : ''), max = w - nw - 28 * u, shown1 = clip(s, CODE, 10.5 * u, max), tw = textW(shown1, CODE) * 10.5 * u; g.fillStyle = hit ? P.ink : P.back; right(shown1, r, Y + .5, 10.5 * u, CODE, undefined, p); if (p > .8) spots.push({x: x - 5 * u, y: y - 7 * u, w: w - tw, h: 17 * u, n: c, of: n, dive: own}, {x: r - tw - 4, y: y - 7 * u, w: tw + 8, h: 17 * u, n: to.n, of: n, link: true, dive: own}); r -= tw + 12 * u; if (wide1 < 330) return; }
  else if (p > .8) spots.push({x: x - 5 * u, y: y - 7 * u, w: w + 10 * u, h: 17 * u, n: c, of: n, dive: own}); const room1 = r - x - 17 * u - nw - 12 * u; if (room1 > 24 * u) { g.fillStyle = P.dim; right(typeSay(c.fld), r, Y + .5, 10.5 * u, CODE, room1, p); }
}

/* ---- The sidebar ---- */
/* What can be said of a table that has no words of its own in the code. */
function entSay(n) {
  const to = [...new Set(n.kids.flatMap(c => targets(c).map(t => t.n)).filter(t => t !== n))].map(t => t.name), e = n.ent, s = []; if (to.length) s.push('Points to ' + (to.length > 4 ? to.slice(0, 3).join(', ') + ' and ' + (to.length - 3) + ' more' : listOf(to)) + '.');
  if (n.fanin) s.push(upper(words(n.fanin, 'other ' + unitOf(n) + ' points', 'other ' + unitOf(n) + 's point')) + ' to it.'); const u = usedSay(e); if (u) s.push(upper(u) + (u.startsWith('named') ? '' : ' it') + '.'); return s.join(' ');
}
const entNote = n => [n.ent.kind, words(n.ent.fields.length, 'field'), n.fanin ? words(n.fanin, unitOf(n) + ' points', unitOf(n) + 's point') + ' to it' : ''].filter(Boolean).join(', ');
function modelNotes(t) {
  const src = M.model, out = []; for (const x of src.notes || []) {
    if (x.kind === 'dialects' && t.ents.some(e => (e.group || '') === (x.group || ''))) out.push('The same tables are written for several databases. This shows ' + plainPath(x.shown) + ', and leaves out ' + x.also.map(plainPath).join(', ') + '.');
    if (x.kind === 'unnamed') out.push(words(x.n, 'table has', 'tables have') + ' a name that is only made while the program runs, so ' + (x.n === 1 ? 'it is' : 'they are') + ' not here.');
  } const seen = t.ents.filter(e => e.seen).length; if (seen) out.push(words(seen, t.unit + ' is', t.unit + 's are') + ' only known from the code that uses ' + (seen === 1 ? 'it' : 'them') + ', so ' + (seen === 1 ? 'it' : 'they') + ' may have more fields.');
  if (t.ents.some(e => e.fields.some(f => lkOf(f).some(l => l.guess)))) out.push('Dashed links are best guesses: the name of the field fits a table, but nothing in the code says so.'); return [...new Set(out)];
}
/* The sidebar of a database: what is in it. What the code does with it comes after. */
function storePart(body, t) {
  furnish(t); const ents = []; (function walk(n) { for (const c of n.kids) c.ent ? ents.push(c) : walk(c); })(t); const used = ents.filter(n => n.fanin > 1).sort((a, b) => b.fanin - a.fanin).slice(0, 8), U = upper(t.unit) + 's', busy = [...ents].filter(n => n.ent.used).sort((a, b) => b.ent.used - a.ent.used);
  const slot = el('div', {className: 'rows'}), list = busy.length ? busy : ents, s = part(body, busy.length ? U + ' used the most' : U, words(ents.length, t.unit), slot); more(slot, s, list, n => row(n, n.name, [words(n.ent.fields.length, 'field'), usedSay(n.ent)].filter(Boolean).join(', ')), 6);
  if (used.length) part(body, 'At the center', 'how many point to it', ...used.map(n => { const m = meter(n.name, n.fanin / used[0].fanin, n.fanin, 'hot'), b = el('button', {className: m.className, onclick: () => go(n)}, ...m.childNodes); b.style.cssText = m.style.cssText + ';width:100%;min-height:27px'; if (n.hub) b.style.setProperty('--mark', 'var(--red)'); return b; }));
  const groups = t.kids.filter(n => !n.ent); if (groups.length) { const slot = el('div', {className: 'rows'}), s = part(body, 'Groups', '', slot); more(slot, s, groups.sort((a, b) => b.loc - a.loc), n => row(n, n.name, n.size + ': ' + listOf(n.kids.slice(0, 3).map(c => c.name)) + (n.kids.length > 3 ? ' and more' : '')), 8); }
  const files = new Map(); for (const n of ents) if (n.path && !n.ent.seen) files.set(n.path, (files.get(n.path) || 0) + 1); if (files.size && files.size <= 5) part(body, 'Read from', '', el('dl', {className: 'doc1'}, ...[...files].sort((a, b) => b[1] - a[1]).flatMap(([p, c]) => [el('dt', {textContent: words(c, t.unit)}), el('dd', {title: p, textContent: plainPath(p).split('/').slice(-3).join('/')})])));
  const notes = modelNotes(t); if (notes.length) part(body, 'Good to know', '', ...notes.map(t => el('p', {className: 'note', textContent: t})));
}
/* The code that works with a table, by what it does with it. Each row leads to the place of that code on the map. */
function usesPart(body, e) {
  const near = usesOf(e); for (const side in SIDES) { const l = near.filter(u => u.side === side); if (!l.length) continue; const slot = el('div', {className: 'rows'}), s = part(body, SIDES[side][0], String(near.count[side]), slot); more(slot, s, l, u => { const b = row(u.n, title(u.n), where(u.n), / and /.test(u.op) ? u.op : side === 'w' && /delete/.test(u.op) ? 'deletes' : ''); return side === 'w' ? hued(b, 'database') : b; }, 6); }
}
function chooseModel(n) {
  if (n.deed) return chooseDeed(n);
  const e = n.ent || (n.parent && n.parent.ent), {top, body} = head(n, title(n), n.about, n.kind === 'folder' ? n.size : n.path ? where(n) : ''), acts = el('div', {className: 'acts'}, el('button', {textContent: 'Go to it', onclick: () => go(n)})), c = e && !e.seen && (N.get(e.node || e.path) || N.get(e.path));
  if (c && !c.store) acts.append(el('button', {textContent: 'See it in the code', title: 'Go to where this is written, on the map', onclick: () => go(c, c.range && c.kind !== 'file' ? 0 : n.fld && n.fld.line || e.line)}));
  if (n.range) { const b = el('button', {textContent: 'Copy code'}); b.onclick = () => navigator.clipboard.writeText(rawSet(n.path).slice(n.range.startLine - 1, n.range.endLine).join('\n')).then(() => b.textContent = 'Copied', () => b.textContent = 'Copying was blocked'); acts.append(b); } acts.append(routeButton(n)); top.append(acts);
  if (n.hub) top.append(el('p', {textContent: words(n.fanin, unitOf(n) + ' points', unitOf(n) + 's point') + ' to this.' + (reachesFar(n) ? ' Changes here reach far.' : '')}));
  if (n.says && n.says.length || n.fld) part(body, n.fld ? 'What it holds' : 'About it', '', el('dl', {className: 'doc1'}, ...[...(n.fld && !n.fld.seen ? [['Type', n.signature]] : []), ...(n.says || [])].flatMap(([a, b]) => [el('dt', {textContent: a}), el('dd', {textContent: b})])));
  if (n.kind === 'folder') { const slot = el('div', {className: 'rows'}), s = part(body, 'In this group', '', slot); more(slot, s, [...n.kids].sort((a, b) => b.fanin - a.fanin), c => row(c, c.name, c.ent ? entNote(c) : c.size), 12); }
  if (n.ent) usesPart(body, n.ent);
  if (n.ent && n.ent.fields.length) { const slot = el('div', {className: 'rows fields'}), all = n.kids.filter(c => c.fld), s = part(body, 'Fields', String(all.length), slot); more(slot, s, all, c => row(c, c.name, [typeSay(c.fld), c.fld.key ? 'key' : '', c.fld.uniq && !c.fld.key ? 'unique' : '', ...targets(c).slice(0, 2).map(t => '→ ' + toSay(t))].filter(Boolean).join('  '), c.fld.key ? '◆' : c.outs.length ? '→' : ''), 14); }
  const link = (name, list) => { if (!list.length) return; const slot = el('div', {className: 'rows'}), s = part(body, name, String(list.length), slot); more(slot, s, list, x => { const b = row(x.n, title(x.n), x.note); return b; }, 8); };
  const parts1 = n.ent ? [n, ...n.kids] : n.fld ? [n] : []; link('Points to', parts1.flatMap(m => m.outs).map(e => ({n: e.b.ent ? e.b : e.b.parent, note: (e.lk.base ? 'is a kind of it' : 'by ' + e.a.name + (e.lk.many ? ', many of them' : '')) + (e.sure ? '' : ', a best guess')})));
  link('What points to it', parts1.flatMap(m => m.ins).map(e => ({n: e.a, note: (e.lk.base ? 'is a kind of this' : e.a.signature || '') + (e.sure ? '' : ', a best guess')}))); dirty();
}
/* On the code: which table a class stands for, or which tables a function works with, one click away. */
function modelPart(body, n) {
  if (!M.model || !tableOf.size) return; const ix = root.tableIndex ||= (() => { const m = new Map(), put = (id, e, op) => { if (!id) return; if (!m.has(id)) m.set(id, new Map()); if (!m.get(id).has(e)) m.get(id).set(e, op); }; for (const e of tableOf.values()) { put(e.node, e, ''); put(e.as, e, ''); } return m; })();
  const list = [...(ix.get(n.id) || [])].filter(([e]) => N.has(e.id)); if (!list.length) return; const slot = el('div', {className: 'rows'}), s = part(body, 'In the database', '', slot); more(slot, s, list, ([e]) => el('button', {className: 'row', title: 'See it in the database', onclick: () => toTable(e)}, el('b', {textContent: e.name}), el('span', {textContent: [words(e.fields.length, 'field'), usedSay(e)].filter(Boolean).join(', ')})), 6);
}
