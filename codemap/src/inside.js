/* ---- What is inside an element of "Comes in" or "Outside". A database holds its tables: see model.js. Every other one holds what it is
   made of: its endpoints, its commands, its jobs, the services it stands for. Each of these is a part with `deed`, and holds the code
   that answers, sends, reads or writes it, as parts with `twin`, so zooming in always ends in the code itself.
   An element that stands for one single thing holds that code directly. All of it is made when you go in. ---- */
const DEEDS = {endpoint: 'endpoint', command: 'command', schedule: 'schedule', record: 'record', event: 'event', screen: 'screen', person: 'person', queue: 'job', cache: 'key', files: 'file', request: 'service', email: 'mail service', database: 'table'};
const MAINLY = {endpoint: 'Answered by', command: 'Runs', schedule: 'Runs', record: 'Runs on save', event: 'Starts', screen: 'Opens', person: 'Leads to'}, MOSTPLACES = 60;
/* What one place does with it, as the heading over that place. */
function deedSides(t) {
  if (SYS[t.type].side === 'in') return [MAINLY[t.type]]; const op = t.op || '', out = [];
  if (/handle/.test(op)) out.push('Handled by'); if (/send|publish/.test(op) || t.type === 'queue' && !op) out.push('Sent by'); if (/write|delete|save/.test(op)) out.push('Written by'); if (/read/.test(op)) out.push('Read by'); if (/define/.test(op)) out.push('Defined in');
  return out.length ? out : [t.type === 'request' ? 'Asked by' : t.type === 'email' ? 'Sent by' : 'Used by'];
}
const DEEDORDER = [...new Set(Object.values(MAINLY)), 'Handled by', 'Sent by', 'Asked by', 'Written by', 'Read by', 'Used by', 'Defined in', 'Then reaches'];
/* What a piece of code goes on to do outside, itself or through what it calls: "reads" with the names it reads. */
function effectsOf(ts) {
  const by = new Map(), seen = new Set(); for (const t of ts) for (const r of [...t.n.touch.filter(x => !x.table && SYS[x.type].side === 'out' && (!shares(t) || x.lines && x.lines.some(l => l >= t.lines[0] && l <= (t.end || t.lines[0])))), ...(t.reach || [])]) { const verb = doing(r), what = r.detail || (r.s.unknown ? 'an address known only while it runs' : r.s.name), key = verb + ' ' + what; if (seen.has(key)) continue; seen.add(key); if (!by.has(verb)) by.set(verb, []); by.get(verb).push(what); } return by;
}
/* One function can set up several commands or endpoints. Of what it does, only what stands in the lines of this one belongs to it. */
const shares = t => !!(t.lines && t.lines.length) && new Set(t.n.touch.filter(x => SYS[x.type].side === 'in').map(x => x.type + (x.detail || '') + (x.op || ''))).size > 1 && t.n.range && t.lines[0] > t.n.range.startLine + 1;
const someOf = (list, most) => list.slice(0, most).join(', ') + (list.length > most ? ' and ' + (list.length - most) + ' more' : '');
/* The things in one tile, each with the places in the code that belong to it. */
function deedsOf(tile) {
  const by = new Map(); for (const {t} of tile.items) { const key = t.type === 'endpoint' ? (t.method || 'ANY') + ' ' + (t.route || '/') : t.type === 'schedule' ? (t.op || '') + ' ' + (t.detail || t.n.id) : t.type === 'command' || t.type === 'screen' ? t.detail || t.n.id : tile.object && t.detail === tile.object ? tile.object : t.system + ' ' + (t.detail || (t.type === 'queue' && /handle/.test(t.op || '') ? t.n.id : '')); if (!by.has(key)) by.set(key, []); by.get(key).push(t); }
  const one = by.size === 1, several = new Set(tile.items.map(i => i.t.system)).size > 1, out = [];
  for (const [key, ts] of by) {
    const t = ts[0], into = tile.side === 'in', name = t.type === 'endpoint' ? t.route || '/' : t.detail || (into || t.type === 'queue' && /handle/.test(t.op || '') ? t.n.name : t.s.unknown ? 'Address unknown' : several || t.type === 'request' || t.type === 'email' ? t.s.name : t.type === 'files' ? 'Path not written in the code' : 'Not named in the code');
    const sides = new Map(), put1 = (side, n, t, note) => { if (!sides.has(side)) sides.set(side, new Map()); const m = sides.get(side), v = m.get(n); if (!v) m.set(n, {n, lines: [...(t.lines || [])], ops: [note || doing(t)], guess: !!t.guess, via: note ? null : t.via}); else { for (const l of t.lines || []) if (!v.lines.includes(l)) v.lines.push(l); if (!v.ops.includes(note || doing(t))) v.ops.push(note || doing(t)); } };
    for (const t of ts) for (const side of deedSides(t)) put1(side, t.n, t); if (into) for (const t of ts) for (const r of t.reach) { const last = r.via && r.via[r.via.length - 1]; if (last && last !== t.n) put1('Then reaches', last, {}, doing(r) + ' ' + (r.detail || r.s.name)); }
    const zones = [...sides].sort((a, b) => DEEDORDER.indexOf(a[0]) - DEEDORDER.indexOf(b[0])).map(([name, m]) => ({name, count: m.size, list: [...m.values()].slice(0, MOSTPLACES), minor: name === 'Then reaches'}));
    out.push({key, type: t.type, verb: t.type === 'endpoint' ? t.method || 'ANY' : '', name, one, zones, touches: ts, s: t.s, unknown: !!t.s.unknown, says: deedSays(ts, zones, name, one && !tile.mono, tile.name)});
  }
  const order = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']; return tile.type === 'endpoint' ? out.sort((a, b) => a.name.localeCompare(b.name, 'en') || order.indexOf(a.verb) - order.indexOf(b.verb)) : out.sort((a, b) => (/not (written|named)/i.test(a.name) - /not (written|named)/i.test(b.name)) || a.name.localeCompare(b.name, 'en'));
}
/* What is known of it, as short rows: who, when, with what, and what it sets off. */
function deedSays(ts, zones, name, one, whole) {
  const says = [], t = ts[0], into = SYS[t.type].side === 'in', names = z => someOf(z.list.map(v => title(v.n)), 3);
  if (t.type === 'schedule' && t.op) says.push(['When', cap1(t.op)]); if ((t.type === 'record' || t.type === 'event') && ts.some(x => x.op)) says.push(['When', someOf([...new Set(ts.flatMap(x => (x.op || '').split(', ')).filter(Boolean))], 4)]);
  if (!into && t.s.unknown) says.push(['Goes to', 'An address the code only knows while it runs']); else if (!into && name !== t.s.name && !one && whole !== t.s.name) says.push(['Part of', t.s.name]);
  for (const z of zones) if (!z.minor) says.push([z.name, names(z) + (z.list.length === 1 && z.list[0].n.range ? ', in ' + z.list[0].n.path.split('/').pop() + ', line ' + (z.list[0].lines[0] || z.list[0].n.range.startLine) : '')]);
  if (t.type === 'queue') { const has = s => zones.some(z => z.name === s); if (!has('Sent by')) says.push(['Sent by', 'No place found in this code']); if (!has('Handled by')) says.push(['Handled by', 'No place found in this code']); }
  if (into) { const sig = ts.length === 1 && group(t.n) === 'function' && !shares(t) && /^\(/.test(inputs(t.n)) ? inputs(t.n).slice(1, -1) : ''; if (sig) says.push(['Takes', sig]); for (const [verb, list] of effectsOf(ts)) says.push([cap1(verb), someOf(list, 6)]); }
  else { const line = lineOfPlace(zones[0].list[0]); if (zones.length === 1 && zones[0].list.length === 1 && line) says.push(['The code', line]); }
  if (ts.every(x => x.guess)) says.push(['Note', 'A best guess, read from names alone']); return says;
}
const has = list => list.length ? list : undefined;
const lineOfPlace = v => v && v.lines.length && v.n.path ? (rawSet(v.n.path)[v.lines[0] - 1] || '').trim() : '';
const deedLine = d => d.type === 'endpoint' || SYS[d.type].side === 'in' ? '→ ' + someOf(d.zones[0].list.map(v => v.n.name), 1) : d.zones.map(z => z.name.toLowerCase() + ' ' + (z.count === 1 ? z.list[0].n.name : words(z.count, 'part'))).join(', ');

/* Fill a tile. More things than can be read side by side stand in groups, one for each file that they are written in. */
function fillPlain(t) {
  const deeds = deedsOf(t); if (!deeds.length) return; const at = new Map(), id0 = linkId(t) + ' > ', kids = [], unit = DEEDS[t.type]; t.unit = unit; t.nativeKind = SYS[t.type].one.toLowerCase(); t.outs = []; t.ins = []; t.wired = [];
  const make = (r, parent) => { const n = {pairs: [], sys: [], wired: [], touch: [], marks: [], level: [0, 0, 0, 0, 0], raw: [0, 0, 0, 0, 0], fanin: 0, fans: new Set(), uses: new Set(), usedBy: new Set(), reach: new Set(), testy: false, keepsOf: [], swaps: [], fitsTo: [], keptBy: [], swappedBy: [], fitBy: [], tally: new Map(), far: new Set(), roles: new Map(), outs: [], ins: [], kids: [], path: '', language: '', loc: 0, about: '', hub: false, ...r, store: t, parent, seq: nextSeq++}; n.all = n.kids; parent.kids.push(n); return n; };
  const places = (d, parent, id) => { for (const z of d.zones) for (const v of z.list) { const u = v.n, code = lineOfPlace(v), here = z.minor ? someOf(v.ops, 4) : ''; make({id: id + ' ' + z.name + ' ' + u.id, twin: u, zone: z.name, kind: u.kind, nativeKind: u.nativeKind, name: u.name, language: u.language, path: u.path, range: u.range, loc: u.loc, signature: u.signature, summary: u.summary, about: u.about, raw: u.raw, level: u.level, peak: u.peak, takes: u.takes, uses1: z.minor || z.name === 'Handled by' || v.lines[0] === (u.range && u.range.startLine) ? undefined : v.lines, short: z.minor ? '→ ' + someOf(v.ops, 2) : undefined, says: has([...(here ? [['Does', cap1(here)]] : []), ...(v.via && v.via.length ? [['Through', someOf(v.via.map(title), 3)]] : []), ...(code && !z.minor && z.name !== 'Handled by' && SYS[d.type].side === 'out' ? [['Line ' + v.lines[0], code]] : []), ...(v.guess ? [['Note', 'A best guess']] : []), ...(isXml(u) ? u.says || [] : [])])}, parent); } };
  const about = d => { const n = d.touches[0].n; return SYS[d.type].side === 'in' && n.about && n.summary && new Set(d.touches.map(t => t.n)).size === 1 ? n.about : ''; };
  const add = (d, parent) => { const n = make({id: id0 + d.key, kind: 'class', nativeKind: unit, name: (d.verb ? d.verb + ' ' : '') + d.name, deed: d, says: d.says, about: about(d), loc: d.zones.reduce((s, z) => s + z.count, 0), path: SYS[d.type].side === 'in' ? d.touches[0].n.path : ''}, parent); const to = '→ ' + d.zones[0].list[0].n.name; n.size = n.stats = SYS[d.type].side === 'in' ? to.length > 34 ? to.slice(0, 33) + '…' : to : words(n.loc, 'place'); places(d, n, n.id); };
  if (deeds.length === 1) { t.deed = deeds[0]; places(deeds[0], t, id0); t.about = about(t.deed) || (t.unknown ? 'The code does not say where this goes.' : SYS[t.type].say); }
  else {
    t.grid = true; t.nativeKind = t.type === 'database' ? 'database' : SYS[t.type].many.toLowerCase(); const by = new Map(); if (deeds.length > 24) for (const d of deeds) { const p = d.touches[0].n.path; if (!by.has(p)) by.set(p, []); by.get(p).push(d); }
    if (by.size > 1) { const lone = [], stem = p => p.split('/').pop().replace(/(.)\.\w+$/, '$1'), stems = [...by.keys()].map(stem); for (const [p, list] of [...by].sort((a, b) => b[1].length - a[1].length)) { if (list.length < 2) { lone.push(...list); continue; } const name = stems.filter(s => s === stem(p)).length > 1 ? p.split('/').slice(-2, -1).concat(stem(p)).join('/') : stem(p), n = make({id: id0 + 'group ' + p, kind: 'folder', nativeKind: 'group', name, grid: true, path: p, loc: list.length, size: words(list.length, unit)}, t); n.about = plainPath(p); list.forEach(d => add(d, n)); } lone.forEach(d => add(d, t)); }
    else deeds.forEach(d => add(d, t));
    const parts = new Set(t.items.map(i => i.t.n)).size; t.about = words(deeds.length, unit) + ', ' + (t.side === 'in' ? 'leading to ' : 'used in ') + words(parts, 'part') + ' of the code.';
  }
  t.deeds = deeds; t.all = t.kids; t.stats = t.size = words(deeds.length, unit); const was = ASPECT; ASPECT = innerWidth < 700 ? 1 : 1.3; t.head = 0; place(t, t.x, t.y); ASPECT = was; keepBase(t); spread(t);
}

/* ---- Laying it out: in rows, as large as they can be. ---- */
function cellsIn(list, x, y, w, h, shape, most = 1e9) {
  const m = list.length; let best = null; for (let C = 1; C <= m; C++) { const R = Math.ceil(m / C), cw = Math.min(w / C, h / R * shape * 1.25, most); if (!best || cw > best.cw * 1.02) best = {C, R, cw}; } if (!best) return;
  const {C, R} = best, cw = w / C, ch = h / R; list.forEach((c, i) => { c.w = Math.min(cw * .93, ch * .86 * Math.max(shape, 2.4), most); c.h = Math.min(ch * .86, c.w / shape * 1.25); c.slot = Math.min(cw, ch * 3.9); c.rx = x + cw * (i % C + .5) - c.w / 2; c.ry = y + ch * (Math.floor(i / C) + .5) - c.h / 2; });
}
function deedGrid(n, fw, fh) {
  const tall = n.w * .034, rim = tall * .3, all = n.kids.every(c => c.deed), U = upper((n.store || n).unit) + 's'; n.zones = [{name: all ? U : 'By file', count: n.kids.length, x: 0, y: 0, w: fw, h: fh, note: '', hue: SYS[(n.store || n).type].hue}];
  cellsIn(n.kids, rim, tall, fw - rim * 2, fh - tall - rim, n.kids.length > 12 ? 2.2 : 1.7, fw * .46); return [12, 8];
}
/* One thing: the code it starts at large, and what that goes on to reach beside it. Outside, each kind of use has its own area. */
function deedSheet(n, fw, fh) {
  const zs = n.deed.zones, gap = fw * .02, tall = n.w * .034, rim = tall * .3, share = zs.map(z => (z.minor ? .6 : 1) * (1 + Math.log2(z.list.length) * .35)), sum = share.reduce((a, b) => a + b, 0), all = fw - gap * (zs.length - 1); let x = 0; n.zones = [];
  zs.forEach((z, i) => { const w = all * share[i] / sum, list = n.kids.filter(c => c.zone === z.name); n.zones.push({name: z.name, count: z.count, x, y: 0, w, h: fh, note: '', minor: z.minor, hue: z.minor ? undefined : SYS[n.deed.type].hue}); cellsIn(list, x + rim, tall, w - rim * 2, fh - tall - rim, list.length === 1 && !z.minor ? w / fh : 1.6); if (list.length === 1 && !z.minor) { const c = list[0]; c.h = fh - tall - rim * 2; c.ry = tall; } x += w + gap; }); return [12, 8];
}

/* ---- Drawing ---- */
/* The tile of one thing: what it is called, where it leads, and with more room what is known of it. */
function deedTile(n, q, a) {
  const d = n.deed, c = hueOf(d.type); g.globalAlpha = a; if (q.w < 34 || q.h < 10) { if (q.w > 12 && q.h > 8) mark3(d.type, q.x + q.w / 2, q.y + q.h / 2, Math.min(10, q.h * .6), c, 1); return; }
  const px = clamp(Math.min(q.w * .062, q.h * .3), 7.5, 14), pad = px * .8, big = q.w > 110, x = q.x + pad + (big ? px * 1.5 : 0), w = q.x + q.w - pad - x, rh = px * 1.45, many = Math.floor((q.h - pad * 1.2) / rh); let y = q.y + (many < 2 ? q.h / 2 : pad * .6 + rh / 2);
  if (big) mark3(d.type, q.x + pad + px * .5, y, px * 1.15, c, 1.2); g.fillStyle = c; const vw = d.verb ? put(d.verb, x, y + .5, px * .86, CODEB) : 0; const nx = x + (vw ? vw + px * .6 : 0); g.fillStyle = P.ink; put(d.verb ? clipStart(d.name, CODEB, px * .86, x + w - nx) || '…' : clipMid(d.name, BOLD, px, x + w - nx), nx, y + .5, d.verb ? px * .86 : px, d.verb ? CODEB : BOLD); if (many < 2) return;
  y += rh; g.fillStyle = P.soft; put(clip(deedLine(d), CODE, px * .8, w), x, y, px * .8, CODE); const into = SYS[d.type].side === 'in', rest = n.says.filter(([k]) => into ? !Object.values(MAINLY).includes(k) : /code|Part of|When|Note/.test(k)); for (let i = 0; i < Math.min(many - 2, rest.length); i++) { y += rh; g.fillStyle = c; const s = rest[i], l = put(s[0].toLowerCase(), x, y, px * .76, CODE, w * .4); g.fillStyle = P.soft; put(clip(s[1], TEXT, px * .82, w - l - px * .6), x + l + px * .6, y, px * .82, TEXT); }
  const f = codeOfDeed(d), e = px * .74, lh = e * 1.45, free = Math.min(f ? f.count : 0, Math.floor((q.y + q.h - y - rh * 1.2) / lh)); if (free < 3) return; y += rh * .7; g.fillStyle = P.line; g.fillRect(q.x + pad, y, q.w - pad * 2, 1); y += lh * .8; const cw = textW('0', CODE) * e; g.save(); g.beginPath(); g.rect(q.x, q.y, q.w - pad, q.h); g.clip(); g.globalAlpha = a * .8;
  for (let i = 0; i < free; i++) for (const [col, s, colour] of lineRuns(f.n, f.line + i)) { if ((col - f.ind) * cw > q.w) break; g.fillStyle = P[colour]; put(s, q.x + pad + (col - f.ind) * cw, y + i * lh, e, CODE); } g.restore();
}
/* What is known, at the right of the heading of an open one. */
function deedFacts(n, x, y, w, u, o) { const says = n.deed.says; for (let i = 0; i < Math.min(5, says.length); i++) { g.fillStyle = hueOf(n.deed.type); const l = put(says[i][0], x, y + i * 20 * u, 11 * u, CODE, 96 * u, o); g.fillStyle = P.ink; put(clip(says[i][1], TEXT, 12.5 * u, w - 104 * u), x + 104 * u, y + i * 20 * u, 12.5 * u, TEXT, undefined, o); } }

/* The code to show of it before you go in: the function that answers, or the very lines that use what is outside. */
function codeOfDeed(d) {
  if (d.from !== undefined) return d.from; const v = d.zones.flatMap(z => z.list).find(v => v.n.range && v.n.path && !isXml(v.n) && v.n.kind !== 'file'); if (!v) return d.from = null; const r = v.n.range, L = v.lines[0], inner = L > r.startLine && L <= r.endLine, line = SYS[d.type].side === 'in' && !(inner && shares(d.touches[0])) || !inner ? r.startLine : L, end = Math.min(r.endLine, line + 39), l = lineSet(v.n.path); const deep = s => s.length - s.trimStart().length, ind = deep(l[line - 1] || ''); let last = line; for (let i = line; i <= end; i++) { const s = l[i - 1] || ''; if (s.trim() && deep(s) < ind) break; if (s.trim()) last = i; }
  return d.from = {n: v.n, line, count: last - line + 1, ind: Math.max(0, ind - (v.n.ind || 0))};
}
const deedNodes = n => n.firstDeeds ||= n.kids.flatMap(function all(c) { return c.deed ? [c] : c.kids.flatMap(all); });

/* ---- The sidebar ---- */
function deedPart(body, d) {
  part(body, 'About it', '', el('dl', {className: 'doc1'}, ...d.says.flatMap(([a, b]) => [el('dt', {textContent: a}), el('dd', {textContent: b})])));
  for (const z of d.zones) { const slot = el('div', {className: 'rows'}), s = part(body, z.name, String(z.count), slot); more(slot, s, z.list, v => { const b = hued(row(v.n, title(v.n), [v.lines[0] ? plainPath(v.n.path) + ', line ' + v.lines[0] : where(v.n), v.via && v.via.length ? 'through ' + title(v.via[v.via.length - 1]) : '', v.guess ? 'best guess' : ''].filter(Boolean).join(', '), z.minor ? '' : v.ops[0]), d.type); if (z.minor) b.title = someOf(v.ops, 9); if (v.lines[0]) b.onclick = () => go(v.n, v.lines[0]); return b; }, 10); }
}
function gridPart(body, n) { const slot = el('div', {className: 'rows'}), list = deedNodes(n), s = part(body, upper(n.unit) + 's', String(list.length), slot); more(slot, s, list, c => hued(row(c, c.deed.name, deedLine(c.deed), c.deed.verb), n.type), 14); }
function chooseDeed(n) {
  const {top, body} = head(n, n.name, n.about || SYS[n.deed.type].say, n.path ? plainPath(n.path) : n.deed.s.name), first = n.deed.zones[0].list[0].n; top.append(el('div', {className: 'acts'}, el('button', {textContent: 'Go to it', onclick: () => go(n)}), el('button', {textContent: 'See the code', title: 'Go to this code at its own place on the map', onclick: () => go(first)})));
  $('panel').style.setProperty('--mark', 'var(--' + SYS[n.deed.type].hue + ')'); deedPart(body, n.deed); dirty();
}
