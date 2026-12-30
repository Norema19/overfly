
/* ---- System types. What starts the code from outside stands at the left edge, what the code reaches outside itself at the right.
   Colour says the direction, the icon says the type; the roles inside the code stay grey. ---- */
const SYS = {
  endpoint: {side: 'in', hue: 'sIn', one: 'Endpoint', many: 'Endpoints', say: 'An address this code answers.'}, command: {side: 'in', hue: 'sIn', one: 'Command', many: 'Commands', say: 'Started by typing a command.'}, schedule: {side: 'in', hue: 'sIn', one: 'Schedule', many: 'Schedules', say: 'Started by the clock.'},
  record: {side: 'in', hue: 'sIn', one: 'Saved record', many: 'Saved records', say: 'Salesforce starts these when such a record is saved.'}, event: {side: 'in', hue: 'sIn', one: 'Platform event', many: 'Platform events', say: 'Salesforce starts these when the event is published.'}, screen: {side: 'in', hue: 'sIn', one: 'Screen', many: 'Screens', say: 'A person opens it.'}, person: {side: 'in', hue: 'sIn', one: 'Person', many: 'People', say: 'Someone who presses, types or answers.'},
  database: {side: 'out', hue: 'sKeep', one: 'Database', many: 'Database', say: 'Stored outside this code.'}, cache: {side: 'out', hue: 'sKeep', one: 'Cache', many: 'Cache', say: 'Kept for a short time outside this code.'}, files: {side: 'out', hue: 'sKeep', one: 'Files', many: 'Files', say: 'Files on the disk.'},
  queue: {side: 'out', hue: 'sQueue', one: 'Queue', many: 'Queue', say: 'Work handed over to be done later.'}, request: {side: 'out', hue: 'sOut', one: 'HTTP request', many: 'HTTP requests', say: 'Another service, reached over the network.'}, email: {side: 'out', hue: 'sOut', one: 'Email', many: 'Email', say: 'Messages sent to people.'},
};
const ROLE = {controller: ['Controller', 'Controllers'], service: ['Service', 'Services'], model: ['Data model', 'Data models'], ui: ['UI component', 'UI components'], config: ['Configuration', 'Configuration'], test: ['Test', 'Tests'], unused: ['Unused', 'Unused']};
const DRAWN = {
  endpoint: 'M1.5 8H10M6.8 4.6 10.2 8 6.8 11.4M9.5 2H14V14H9.5', command: 'M2 4 6.2 8 2 12M8 12.5H14', schedule: 'M8 1.8A6.2 6.2 0 1 0 8 14.2 6.2 6.2 0 1 0 8 1.8M8 4.6V8.2L10.6 9.8',
  database: 'M2.5 4C2.5 1.6 13.5 1.6 13.5 4V12C13.5 14.4 2.5 14.4 2.5 12ZM2.5 4C2.5 6.4 13.5 6.4 13.5 4M2.5 8C2.5 10.4 13.5 10.4 13.5 8', cache: 'M9 1.5 3.5 9H7.8L7 14.5 12.5 7H8.2Z', files: 'M3.5 1.8H9.5L12.8 5V14.2H3.5ZM9.3 1.8V5.2H12.8',
  record: 'M3 1.8H13V14.2H3ZM5.5 8 7.3 9.8 10.7 6.2', event: 'M8 6.5A1.5 1.5 0 1 0 8 9.5 1.5 1.5 0 1 0 8 6.5M4.5 4.5A5 5 0 0 0 4.5 11.5M11.5 4.5A5 5 0 0 1 11.5 11.5M2.3 2.3A8 8 0 0 0 2.3 13.7M13.7 2.3A8 8 0 0 1 13.7 13.7', screen: 'M1.8 2.5H14.2V13.5H1.8ZM1.8 5.6H14.2M4.5 10.5H8',
  person: 'M8 2A2.7 2.7 0 1 0 8 7.4 2.7 2.7 0 1 0 8 2M2.6 14.2C2.6 10.8 5 9.4 8 9.4S13.4 10.8 13.4 14.2',
  request: 'M8 1.8A6.2 6.2 0 1 0 8 14.2 6.2 6.2 0 1 0 8 1.8M1.8 8H14.2M8 1.8C4.6 5 4.6 11 8 14.2M8 1.8C11.4 5 11.4 11 8 14.2', email: 'M1.8 3.5H14.2V12.5H1.8ZM1.8 4 8 9 14.2 4', queue: 'M1.8 3H5V13H1.8ZM6.6 3H9.8V13H6.6ZM11.4 3H14.4V13H11.4Z',
  controller: 'M2 8H6M6 8 10 3.5H14M6 8H14M6 8 10 12.5H14', service: 'M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8ZM8 6A2 2 0 1 0 8 10 2 2 0 1 0 8 6', model: 'M2 2.5H14V13.5H2ZM2 6H14M6.5 6V13.5', ui: 'M1.8 2.5H14.2V13.5H1.8ZM1.8 5.6H14.2M4.5 8.5H9M4.5 11H7', config: 'M2 4.5H14M2 11.5H14M5 2.7V6.3M11 9.7V13.3', test: 'M8 1.8A6.2 6.2 0 1 0 8 14.2 6.2 6.2 0 1 0 8 1.8M5 8.2 7.2 10.4 11 5.8', unused: 'M8 1.8A6.2 6.2 0 1 0 8 14.2 6.2 6.2 0 1 0 8 1.8M5 8H11',
};
const TYPES = Object.keys(SYS), glyphs = {}; let only = null, held2 = [], kindsHere = [];
const isSys = n => n.kind === 'system', hueOf = t => SYS[t] ? P[SYS[t].hue] : P.soft, listOf = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function mark3(t, x, y, size, colour, line = 1.4) { const z = size / 16; g.save(); g.translate(x - size / 2, y - size / 2); g.scale(z, z); g.strokeStyle = colour; g.lineWidth = line / z; g.lineJoin = g.lineCap = 'round'; g.stroke(glyphs[t] ||= new Path2D(DRAWN[t])); g.restore(); }
function pill(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, Math.max(0, r)); else g.rect(x, y, w, h); }
/* A type with its count. Strong because it is read from the code; dashed where it is a guess. */
function badge(t, text, x, y, h, max = 1e9, guess = false, far = false) {
  const c = hueOf(t), px = h * .55, s = text === '' ? '' : clip(String(text), CODEB, px, max - h * 1.3), w = h + (s ? textW(s, CODEB) * px + h * .3 : 0), a = g.globalAlpha;
  pill(x, y, w, h, 3); if (!guess && !far) { g.fillStyle = c; g.globalAlpha = a * .2; g.fill(); g.globalAlpha = a; } g.strokeStyle = c; g.lineWidth = 1; if (guess) g.setLineDash([3, 2.5]); g.stroke(); g.setLineDash([]);
  mark3(t, x + h / 2, y + h / 2, h * .62, c, Math.max(.9, h * .07)); if (s) { g.fillStyle = c; put(s, x + h * .98, y + h / 2 + .5, px, CODEB); } return w;
}
function roleMark(r, x, y, h, colour = P.dim) { if (!r.sure) { pill(x, y, h, h, 3); g.strokeStyle = colour; g.lineWidth = 1; g.setLineDash([3, 2.5]); g.stroke(); g.setLineDash([]); } mark3(r.role, x + h / 2, y + h / 2, h * .62, colour, Math.max(.8, h * .06)); return h; }

/* What one place does with a system, in a few words. */
const doing = t => t.type === 'endpoint' ? t.method || 'any' : t.type === 'command' ? 'command' : t.type === 'schedule' ? 'runs' : t.type === 'record' ? 'on save' : t.type === 'event' ? 'on event' : t.type === 'screen' ? 'opens' : t.op || {database: 'uses', cache: 'uses', files: 'uses', queue: 'sends', request: 'asks', email: 'sends'}[t.type];
const about2 = t => t.type === 'endpoint' ? t.route || '/' : t.type === 'command' ? t.detail || t.n.name : t.type === 'schedule' ? (t.op || 'by the clock') + (t.detail ? ', ' + t.detail : '') : t.type === 'record' || t.type === 'event' ? t.detail + (t.op ? ', ' + t.op : '') : t.type === 'screen' ? t.detail || t.n.name : t.type === 'database' && t.detail ? (t.s.name === 'Salesforce data' ? '' : 'table ') + t.detail : t.s.unknown ? 'address unknown' : t.type === 'request' || t.type === 'email' || !t.detail ? t.s.name + (t.detail ? ', ' + t.detail : '') : t.type === 'queue' ? 'job ' + t.detail : t.detail;
const through = t => t.via && t.via.length ? 'through ' + title(t.via[t.via.length - 1]) : '';

function readSystems(data) {
  only = null; const of = new Map((data.systems || []).map(s => [s.id, s])), list = (data.touches || []).map(t => { const n = N.get(t.node), s = of.get(t.system); return n && s && SYS[t.type] ? {...t, n, s, reach: []} : null; });
  for (const n of nodes) { n.touch = []; n.sys = []; n.all = n.kids; n.wired = []; n.tally = new Map(); n.far = new Set(); n.roles = new Map(); }
  for (const t of list) if (t) t.n.touch.push(t);
  for (const r of data.reaches || []) { const e = list[r.entry], s = of.get(r.system); if (e && s && SYS[s.type]) e.reach.push({...r, type: s.type, s, n: e.n, via: r.via.map(id => N.get(id)).filter(Boolean)}); }
  for (const n of nodes) {
    for (const t of n.touch) if (!t.table) for (let p = n; p; p = p.parent) { let v = p.tally.get(t.type); if (!v) p.tally.set(t.type, v = new Set()); v.add(SYS[t.type].side === 'in' ? t : n); }
    for (const t of n.touch) for (const r of t.reach) for (let p = n; p && p.kind !== 'folder' && p !== root; p = p.parent) p.far.add(r.type);
    if (n.role && ROLE[n.role.role]) for (let p = n; p; p = p.parent) p.roles.set(n.role.role, (p.roles.get(n.role.role) || 0) + (n.kind === 'file' ? 1 : 0)); else n.role = null;
  }
  for (const n of nodes) n.marks = TYPES.filter(t => n.tally.has(t)).map(t => ({type: t, count: n.tally.get(t).size}));
  held2 = list.filter(Boolean); kindsHere = [...TYPES.filter(t => root.tally.has(t)), ...Object.keys(ROLE).filter(r => root.roles.has(r))];
  readTables(data); let seq = nodes.length; for (const n of nodes) if (!n.bands && (n.kids.length && !wraps(n) && n.marks.length + n.kids.some(c => c.touch.some(t => t.table)) || n === root && tableOf.size)) for (const t of tilesOf(n)) { t.seq = seq++; t.id = 'tile' + t.seq; n.sys.push(t); }
  nextSeq = seq; for (const n of nodes) if (n.sys.length) {
    n.all = n.kids.concat(n.sys); let faint = 0;
    for (const t of n.sys) { const ls = [...t.links.values()].sort((a, b) => (a.via | 0) - (b.via | 0) || b.count - a.count); ls.forEach((l, i) => { l.main = i < (t.side === 'in' ? 3 : 1); if (l.main || ++faint < 60) n.wired.push(l); }); }
  }
}
/* A place that only holds one other place would show the same tiles twice. */
const wraps = n => { const c = n.kids.filter(c => !/block|docs/.test(c.kind)); return c.length === 1 && c[0].kids.length > 0 && !n.kids.some(k => k !== c[0] && k.touch.length); };
const MOSTIN = 14, MOSTOUT = 9;
/* The tiles at the edges of one open place: grouped by part where it is a folder, one for each address and each table inside a file. */
function tilesOf(n) {
  const deep = n !== root && n.kind !== 'folder', got = [], out = []; for (const c of n.kids) (function walk(m) { for (const t of m.touch) if ((!t.table || deep) && !staysIn(t, n)) got.push({part: c, t}); m.kids.forEach(walk); })(c);
  const tile = (type, name, sub, items, more = {}) => {
    const links = new Map(), o = {kind: 'system', side: SYS[type].side, type, name, sub, items, links, parent: n, kids: [], all: [], sys: [], pairs: [], path: '', loc: 0, about: '', touch: [], marks: [], tally: new Map(), roles: new Map(), raw: [0, 0, 0, 0, 0], level: [0, 0, 0, 0, 0], ...more};
    for (const {part, t} of items) { let l = links.get(part); if (!l) links.set(part, l = {tile: o, part, type, count: 0, items: [], via: true, sure: false}); l.count++; l.items.push(t); if (!t.via || !t.via.length) l.via = false; if (!t.guess) l.sure = true; } out.push(o); return o;
  };
  const of = type => got.filter(g => g.t.type === type), names = (list, most = 3) => { const u = [...new Set(list)]; return u.slice(0, most).join(', ') + (u.length > most ? ' + ' + (u.length - most) : ''); };
  /* What comes in. */
  const ends = of('endpoint'), common = list => { const r = list.map(g => (g.t.route || '/').split('/').slice(1)); let i = 0; while (r[0][i] && !/[{:<*(\[]/.test(r[0][i]) && r.every(x => x[i] === r[0][i])) i++; return '/' + r[0].slice(0, i).join('/'); };
  if (deep || ends.length < 4) { const line = g => g.t.lines && g.t.lines[0] || 0, all = deep ? ends.sort((a, b) => line(a) - line(b)) : ends; for (const g of all.slice(0, all.length > MOSTIN ? MOSTIN - 1 : MOSTIN)) tile('endpoint', g.t.method || 'ANY', g.t.route || '/', [g], {mono: true}); if (all.length > MOSTIN) { const rest = all.slice(MOSTIN - 1); tile('endpoint', words(rest.length, 'more endpoint'), common(rest), rest); } }
  else {
    let sets = [{at: n, list: ends}]; const split = s => { const by = new Map(); for (const g of s.list) { let c = g.t.n; while (c.parent !== s.at) c = c.parent; if (!by.has(c)) by.set(c, {at: c, list: []}); by.get(c).list.push(g); } return [...by.values()]; };
    for (let turn = 0; turn < 12; turn++) { const s = sets.filter(s => s.at.kind === 'folder' || s.at === n).sort((a, b) => b.list.length - a.list.length).find(s => { const v = split(s); return sets.length === 1 || v.length + sets.length - 1 <= 5; }); if (!s) break; const v = split(s); sets.splice(sets.indexOf(s), 1, ...v); }
    /* Many projects call every such folder "routers"; the folder above says which one it is. */
    for (const s of sets) { let p = s.at; while (p.parent && p.parent !== n && !sets.some(o => o !== s && inside(o.at, p.parent))) p = p.parent; s.name = /^(routers?|routes?|controllers?|handlers?|endpoints?|views?|urls)$/i.test(p.name) && p.parent !== n ? p.parent.name + '/' + p.name : p.name; }
    sets.sort((a, b) => b.list.length - a.list.length); const over = sets.length > 7 ? sets.splice(6) : [];
    for (const s of sets) tile('endpoint', s.list.length < 2 ? s.list[0].t.method || 'ANY' : s.name.replace(/(.)\.\w+$/, '$1'), s.list.length < 2 ? s.list[0].t.route || '/' : (common(s.list) === '/' ? words(s.list.length, 'endpoint') : common(s.list) + ' · ' + s.list.length), s.list);
    if (over.length) { const list = over.flatMap(s => s.list); tile('endpoint', words(over.length, 'more file'), words(list.length, 'endpoint'), list); }
  }
  for (const type of ['command', 'schedule']) { const l = of(type); if (!l.length) continue; if (deep && l.length <= 8 || l.length === 1) for (const g of l) type === 'command' ? tile(type, g.t.detail || g.t.n.name, 'command', [g]) : tile(type, cap1(g.t.op || 'By the clock'), g.t.detail || g.t.n.name, [g]);
    else { const when = [...new Set(l.map(g => g.t.op).filter(Boolean))]; tile(type, type === 'command' ? 'Commands' : when.length === 1 ? cap1(when[0]) : 'Schedules', type === 'command' ? words(l.length, 'command') : names(l.map(g => g.t.detail || g.t.n.name)), l); } }
  for (const type of ['record', 'event']) { const by = new Map(); for (const g of of(type)) { const o = g.t.detail; if (!by.has(o)) by.set(o, []); by.get(o).push(g); } const all = [...by].sort((a, b) => b[1].length - a[1].length), most = all.length > 8 ? 7 : 8; for (const [o, l] of all.slice(0, most)) tile(type, o, (words(new Set(l.map(g => g.t.n)).size, 'part') + (type === 'record' ? ' run on save' : ' start on it')).replace(/^(1 part \w+)/, '$1s'), l, {object: o}); if (all.length > most) tile(type, words(all.length - most, 'more ' + (type === 'record' ? 'object' : 'event')), names(all.slice(most).map(x => x[0])), all.slice(most).flatMap(x => x[1])); }
  { const l = of('screen'); if (l.length && l.length < (deep ? 9 : 4)) for (const g of l) tile('screen', g.t.detail || g.t.n.name, g.t.op === 'page' ? 'page' : 'screen flow', [g]); else if (l.length) tile('screen', words(l.length, 'screen'), names(l.map(g => g.t.detail)), l); }
  /* What is outside. Inside a file, also what an entry point reaches by way of other files. */
  const all = got.filter(g => SYS[g.t.type].side === 'out'); if (deep) for (const g of got) for (const r of g.t.reach) if (!all.some(o => o.part === g.part && o.t.system === r.system && o.t.detail === r.detail && o.t.op === r.op)) all.push({part: g.part, t: r});
  const by = new Map(), ones = []; for (const g of all) { const key = g.t.type === 'email' && !deep ? 'email' : g.t.system + (deep && g.t.type === 'database' ? ' ' + (g.t.detail || '') : ''); if (!by.has(key)) by.set(key, []); by.get(key).push(g); }
  for (const list of by.values()) {
    const {type, s} = list[0].t, ops = names([...new Set(list.map(g => g.t.op).filter(Boolean))].flatMap(o => o.split(' and '))), details = list.map(g => g.t.detail).filter(Boolean), tables = type === 'database' && deep && details.length, sys = [...new Set(list.map(g => g.t.s.name))]; let name = s.name, sub = '';
    /* One database for each service: the kind is the name, and whose it is stands below. */
    const [kind, whose] = name.split(' · ');
    if (tables) { name = details[0]; sub = ops || s.name; } else if (type === 'database') sub = !deep && details.length ? words(new Set(details).size, s.name === 'Salesforce data' ? 'object' : 'table') : ops || 'where is not clear'; else if (type === 'queue') { const jobs = new Set(list.filter(g => g.t.op === 'handles').map(g => g.t.detail || g.t.n.id)); sub = !deep && jobs.size ? words(jobs.size, 'background job') : ops; } else if (type === 'email') { if (sys.length > 1) { name = 'Email'; sub = names(sys); } else sub = 'sends email'; } else sub = s.unknown ? 'address unknown' : names(details, 2) || ops;
    ones.push({type, whose: tables ? '' : whose, name: tables ? name : kind, sub: (whose && !tables ? whose + ', ' : '') + (sub || words(list.length, 'place')), list, unknown: s.unknown, table: !!tables});
  }
  /* A database that is only described, and that no code here asks, is there too. */
  if (n === root) for (const s of new Map((M.systems || []).map(s => [s.id, s])).values()) if (s.type === 'database' && !ones.some(o => o.list[0].t.system === s.id) && [...tableOf.values()].some(e => e.sys === s.id)) { const [name, whose] = s.name.split(' · '); ones.push({type: 'database', id: s.id, name, whose, sub: '', list: []}); }
  for (const o of ones) if (o.type === 'database') { const e = entsOf(n, new Set(o.list.length ? o.list.map(g => g.t.system) : o.id ? [o.id] : []), o.list.map(g => g.t)); if (e.length) { o.ents = e; if (!o.table) o.sub = (o.whose ? o.whose + ', ' : '') + words(e.length, entWord(e)); } }
  ones.sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || b.list.length - a.list.length); const most = deep ? 12 : MOSTOUT;
  if (ones.length > most) { const least = [...ones].sort((a, b) => (n === root && !!b.ents) - (n === root && !!a.ents) || b.list.length - a.list.length).slice(most - 1), kinds = new Map(); for (const o of least) { ones.splice(ones.indexOf(o), 1); if (!kinds.has(o.type)) kinds.set(o.type, []); kinds.get(o.type).push(o); } for (const [type, os] of kinds) ones.push(os.length === 1 ? os[0] : {type, name: os[0].table ? words(os.length, os[0].list[0].t.s.name === 'Salesforce data' ? 'more object' : 'more table') : words(os.length, 'more ' + {request: 'service', queue: 'queue', database: 'database', cache: 'cache', files: 'place', email: 'mail service'}[type]), sub: names(os.map(o => o.name)), list: os.flatMap(o => o.list), ents: os.some(o => o.ents) ? [...new Set(os.flatMap(o => o.ents || []))] : undefined}); }
  for (const o of ones) tile(o.type, o.name, o.sub, o.list, {unknown: o.unknown, table: o.table, ents: o.ents}); return out;
}
const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;

/* The strips at both edges. The parts are laid out in what is left between them. */
const strips = n => { const l = n.sys && n.sys.some(t => t.side === 'in'), r = n.sys && n.sys.some(t => t.side === 'out'), w = innerWidth < 700 ? .2 : n === root || n.kind === 'folder' ? .15 : .17, gap = w * .22; return {l: l ? w + gap : 0, r: r ? w + gap : 0, w}; };
function edges(n, fw, fh, s) {
  const top = n.w * .034, w = fw * s.w; n.zones ||= [];
  for (const c of n.kids) c.rx += fw * s.l; for (const z of n.zones) z.x += fw * s.l;
  for (const [side, name, x] of [['in', 'Comes in', 0], ['out', 'Outside', fw - w]]) {
    const list = n.sys.filter(t => t.side === side); if (!list.length) continue; n.zones.push({name, count: list.length, x, y: 0, w, h: fh, edge: true, hue: side === 'in' ? 'sIn' : 'sOut'});
    const room = fh - top * 1.65, h = Math.min(w * .27, room / list.length * .84), gap = Math.min(h * 1.32, room / list.length), y0 = top * 1.2 + h / 2, y1 = top * 1.2 + room - h / 2;
    for (const t of list) { let v = 0, c = 0; for (const l of t.links.values()) { v += (l.part.ry + l.part.h / 2) * l.count; c += l.count; } t.want = c ? v / c : fh / 2; }
    list.sort((a, b) => a.want - b.want); let y = -1e9; for (const t of list) t.at = y = Math.max(t.want, y + gap, y0); y = 1e9; for (const t of [...list].reverse()) { t.at = y = Math.min(t.at, y - gap, y1); }
    for (const t of list) { t.w = w; t.h = h; t.slot = w; t.x = n.x + n.w * .018 + x; t.y = n.y + n.head + t.at - h / 2; t.head = 0; deepen(t); }
  }
}
function restSys(n) { const w = n.w * k, h = tileH(n) * k; return {x: sx(n.x), y: sy(n.y + (n.h - tileH(n)) / 2), w, h, s: Math.min(w / 185, h / 46, 1.4), t: 0}; }

/* Which parts the filter keeps bright. */
const shows = n => !(dimRest && changeList.length && !(n.delta && (n.delta.n || n.change))) && (!only || (isSys(n) ? n.type === only : n.tally.has(only) || n.far.has(only) || n.roles.has(only)));
function setOnly(t) { only = only === t ? null : t; bar(trailKey || root); dirty(); }
function bar(n) {
  while (n.store || isSys(n)) n = n.parent; const b = $('types'); if (!kindsHere.length) return; b.textContent = ''; const add = (t, name, count) => { const e = el('button', {className: t && !count ? 'none' : '', title: t ? 'Show only ' + name.toLowerCase() : 'Show everything', onclick: () => t ? setOnly(t) : setOnly(only)}); e.setAttribute('aria-pressed', only === t); if (t) { e.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + DRAWN[t] + '"/></svg>'; e.style.setProperty('--c', SYS[t] ? 'var(--' + SYS[t].hue + ')' : 'var(--soft)'); } e.append(el('span', {textContent: name})); if (t && SYS[t]) e.append(el('i', {textContent: count})); b.append(e); };
  const size = t => { const own = n.tally.get(t) || new Set(); if (!n.far.has(t)) return own.size; const s = new Set(own); (function walk(m) { if (m.touch.some(x => x.reach.some(r => r.type === t))) s.add(m); m.kids.forEach(walk); })(n); return s.size; };
  b.append(el('em', {textContent: 'Show'})); add(null, 'Everything'); for (const t of kindsHere) add(t, SYS[t] ? SYS[t].many : ROLE[t][1], SYS[t] ? size(t) : n.roles.has(t) ? 1 : 0);
}

/* A tile at the edge, and the card it grows into. */
function shutSys(n, a, joined) {
  const q = spot(n); if (q.x > W || q.y > H || q.x + q.w < 0 || q.y + q.h < 0) return; const off1 = offRoute(n) ? lerp(.3, 1, q.lens || 0) : 1; if (off1 < 1) a *= off1; if (routeLit()) routeTag(n, q); const on = n === sel || n === hot, tied = joined && joined.has(n), quiet = joined && !tied && !on && !q.lens && !inside(n, lit()), c = hueOf(n.type), A = a * (shows(n) ? quiet ? .6 : 1 : lerp(.22, 1, q.lens || 0)), r = Math.min(7, q.h * .16);
  g.globalAlpha = a; if (q.lens) { g.shadowColor = P.shade; g.shadowBlur = 30 * q.lens; } pill(q.x, q.y, q.w, q.h, r); g.fillStyle = q.lens ? P.card : P.bg; g.fill(); g.shadowBlur = 0; g.globalAlpha = A * (q.lens ? .07 : on ? .16 : .09); g.fillStyle = c; g.fill();
  g.globalAlpha = A; g.strokeStyle = c; g.lineWidth = on || tied ? 2 : clamp(q.s * 1.4, .7, 1.4); if (n.unknown) g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]);
  const full = settle(n, 'full', q.lens > .5 ? 1 : 0, 200); if (full > .3) sysCard(n, q, A * ease(.3, 1, full)); if (full >= .5) return; sysFace(n, q, q.y + tileH(n) * k / 2, A * (1 - full * 2));
}
/* What a tile says: its mark, its name, and what it is. `m` is the height of its middle. Also drawn inside a wire, see cable.js. */
function sysFace(n, q, m, A) {
  g.globalAlpha = A; const s = q.s, c = hueOf(n.type); if (s < .42) { if (q.h > 5) mark3(n.type, q.x + q.w / 2, q.y + q.h / 2, Math.min(q.h * .7, q.w * .7), c, 1); return; }
  const z = 30 * s, x = q.x + 7 * s, tx = x + z + 9 * s, w = q.x + q.w - tx - 7 * s; g.globalAlpha *= .24; pill(x, m - z / 2, z, z, 4 * s); g.fillStyle = c; g.fill(); g.globalAlpha /= .24; mark3(n.type, x + z / 2, m, 17 * s, c, 1.4 * Math.max(.8, s));
  g.fillStyle = n.mono ? c : P.ink; put(clipMid(n.name, n.mono ? CODEB : BOLD, (n.mono ? 11.5 : 14) * s, w), tx, m - 8.5 * s, (n.mono ? 11.5 : 14) * s, n.mono ? CODEB : BOLD); g.fillStyle = n.unknown ? c : n.mono ? P.ink : P.soft; put((n.mono ? clipStart : clip)(n.sub, CODE, 10.5 * s, w), tx, m + 9.5 * s, 10.5 * s, CODE);
}
/* Each place once, those that do it themselves first. */
function placesOf(n) { if (n.places) return n.places; const seen = new Set(); return n.places = n.items.map(i => i.t).sort((a, b) => (a.via && a.via.length ? 1 : 0) - (b.via && b.via.length ? 1 : 0)).filter(t => { const key = t.n.id + doing(t) + (t.detail || ''); return !seen.has(key) && seen.add(key); }); }
const sysWants = (n, most) => { furnish(n); if (n.deed) { const own = 96 + 17 * Math.min(n.deed.says.length, 6); return own + 26 + 18 * Math.min(placesOf(n).length, most ? Math.max(1, Math.floor((most - own - 26) / 18)) : 3); } if (n.ents || n.grid) { const c = n.ents ? cardTables(n).length : n.deeds.length; return 112 + 19 * Math.min(c, most ? Math.floor((most - 112) / 19) : 7); } const c = placesOf(n).length; return 88 + 18 * Math.min(c, most ? Math.floor((most - 88) / 18) : 4); };
/* The tables a database shows first: those the code uses most. */
const cardTables = n => n.first ||= n.kids.flatMap(function all(c) { return c.ent ? [c] : c.kids.flatMap(all); }).sort((a, b) => (b.ent.used || 0) - (a.ent.used || 0) || b.fanin - a.fanin || b.loc - a.loc);
const sysOpen = (n, a, q, p) => { if (p > .01) sysCard(n, q, a * p); };
function sysCard(n, q, a) {
  furnish(n); const u = cardUnit(q.w), pad = 16 * u, x = q.x + pad, r = q.x + q.w - pad, w = r - x, c = hueOf(n.type), list = n.ents ? cardTables(n) : n.grid ? deedNodes(n) : placesOf(n), own = dives.find(e => e.n === n && !e.done); let y = q.y + 20 * u; g.globalAlpha = a;
  mark3(n.type, x + 7 * u, y, 15 * u, c); g.fillStyle = c; put(SYS[n.type].one.toUpperCase(), x + 21 * u, y + .5, 10 * u, CODEB, w * .5); sideKey(n, r, y, u, own); y += 25 * u;
  g.fillStyle = P.ink; put(n.name + (n.mono ? ' ' + n.sub : ''), x, y, 17 * u, BOLD, w); y += 21 * u; g.fillStyle = P.soft; put(n.ents || n.grid || n.deed && n.about ? n.about : n.mono ? SYS[n.type].say : n.unknown ? 'The code does not say where this goes.' : n.sub, x, y, 11.5 * u, n.mono || n.unknown || n.ents || n.grid || n.deed ? TEXT : CODE, w); y += 20 * u;
  if (n.ents || n.grid) {
    g.fillStyle = P.line; g.fillRect(x, y - 9 * u, w, 1); y += 4 * u; const rows = Math.min(list.length, Math.floor((q.y + q.h - 8 * u - y) / (19 * u) + .6));
    for (let i = 0; i < rows; i++, y += 19 * u) {
      if (i === rows - 1 && list.length > rows) { g.fillStyle = P.dim; put('and ' + (list.length - rows + 1) + ' more, zoom in to see all', x, y, 11.5 * u, TEXT, w); break; }
      const t = list[i], hit = overRow === t; if (hit) { g.fillStyle = P.line; g.fillRect(x - 5 * u, y - 9 * u, w + 10 * u, 18 * u); } g.strokeStyle = g.fillStyle = hit ? c : t.hub ? P.red : P.soft; g.lineWidth = 1; n.ents ? tableMark(x + 5 * u, y - .5 * u, 4.4 * u) : mark3(n.type, x + 5 * u, y - .5 * u, 11 * u, hit ? c : P.soft, 1);
      g.fillStyle = P.ink; const nw = put(clipMid(t.name, BOLD, 12 * u, w * .56), x + 17 * u, y, 12 * u, BOLD), note = n.ents ? usedSay(t.ent) || t.size : deedLine(t.deed); g.fillStyle = P.dim; right(note, r, y, 10 * u, CODE, w - nw - 28 * u); spots.push({x: x - 5 * u, y: y - 9 * u, w: w + 10 * u, h: 18 * u, n: t, of: n, link: true, dive: own});
    } return;
  }
  if (n.deed) { const says = n.deed.says, most = Math.min(says.length, Math.max(1, Math.floor((q.y + q.h - 34 * u - y) / (17 * u)))); for (let i = 0; i < most; i++, y += 17 * u) { g.fillStyle = c; put(says[i][0], x, y, 10.5 * u, CODE, 88 * u); g.fillStyle = P.ink; put(says[i][1], x + 96 * u, y, 12 * u, TEXT, w - 96 * u); } g.fillStyle = P.line; g.fillRect(x, y - 5 * u, w, 1); g.fillStyle = P.dim; y += 6 * u; if (y > q.y + q.h - 10 * u) return; put('zoom in to see the code', x, y, 10.5 * u, CODE, w); y += 18 * u; }
  const rows = Math.min(list.length, Math.floor((q.y + q.h - 6 * u - y) / (18 * u) + .55));
  for (let i = 0; i < rows; i++, y += 18 * u) {
    if (i === rows - 1 && list.length > rows) { g.fillStyle = P.dim; put('and ' + (list.length - rows + 1) + ' more, zoom in to see all', x, y, 11.5 * u, TEXT); break; }
    const t = list[i], hit = overRow === t.n, by = n.side === 'in'; g.fillStyle = c; const vw = put(by && n.type === 'endpoint' ? doing(t) + ' ' + about2(t) : by ? about2(t) : doing(t), x, y, 10.5 * u, CODE, w * (by ? .62 : .36)) + 9 * u; g.fillStyle = hit ? c : P.ink; const nw = put(by ? '→ ' + t.n.name : title(t.n), x + vw, y, 12 * u, TEXT, w - vw);
    const note = !by && !n.table && t.detail ? t.detail : through(t); if (note && w - vw - nw > 60 * u) { g.fillStyle = P.dim; right(note, r, y, 10 * u, CODE, w - vw - nw - 14 * u); } spots.push({x, y: y - 9 * u, w, h: 18 * u, n: t.n, of: n, link: true});
  }
}

/* Where a tile has only one line, the types stand at its end as icons. */
function marksInline(n, q, y, s, draw) { const list = n.marks.length ? n.marks : n.role ? [{role: 1}] : [], m = Math.min(3, list.length), w = m * 17 * s; if (draw) for (let i = 0; i < m; i++) { const x = q.x + q.w - 8 * s - w + i * 17 * s + 8.5 * s; list[i].role ? roleMark(n.role, x - 8 * s, y - 8 * s, 16 * s) : mark3(list[i].type, x, y, 12.5 * s, hueOf(list[i].type), Math.max(.8, 1.3 * s)); } return w; }
/* The second line of a small tile: up to three types, then how many more, and the role at the end. */
/* What sort of type it is, as a badge: types and functions lie in one area. Gives the room it takes. */
function typeBadge(n, x, y, h, max = 1e9, draw = true) {
  if (group(n) !== 'type') return 0; const px = h * .55, t = kindOf(n).toLowerCase(), w = textW(t, CODEB) * px + h * .7; if (w > max) return 0; if (draw) { pill(x, y - h / 2, w, h, 3); g.strokeStyle = P.dim; g.lineWidth = 1; g.stroke(); g.fillStyle = P.soft; put(t, x + h * .35, y + .5, px, CODEB); } return w + h * .28;
}
const hasLine = n => !n.step && !!(n.marks && (n.marks.length || n.role));
function badges(n, q, y, s) {
  const h = 18 * s, x0 = q.x + 10 * s, end = q.x + q.w - 9 * s, leaf = group(n) === 'function'; let x = x0, i = 0; x += typeBadge(n, x, y, h, (end - x) * .5); if (n.idle) x += badge('unused', 'unused', x, y - h / 2, h, end - x) + 5 * s; const role = n.idle ? null : n.role, keep = role ? h + 5 * s : 0;
  const all = leaf && n.far.size ? n.marks2 ||= [...n.marks, ...TYPES.filter(t => n.far.has(t) && !n.tally.has(t)).map(t => ({type: t, count: 1, far: true}))] : n.marks, list = only && SYS[only] ? [...all].sort((a, b) => (b.type === only) - (a.type === only)) : all, after = leaf ? list.slice(1, 3).length * (h + 5 * s) + (list.length > 3 ? 22 * s : 0) : 0;
  for (; i < list.length && i < 3; i++) {
    const m = list[i], t = leaf && SYS[m.type].side === 'in' ? n.touch.find(t => t.type === m.type) : null, route = t && t.type === 'endpoint' && m.count === 1, text = route ? (doing(t) + ' ' + clipStart(t.route || '/', CODEB, h * .55, end - keep - x - (i ? 0 : after) - h * 1.6 - textW(doing(t) + ' ', CODEB) * h * .55, true)).trim() : m.count > 1 || !leaf ? m.count : '', more = leaf && !i ? after : list.length - i > 1 && !leaf ? 22 * s : 0, free = end - keep - more - x, need = h + (text === '' ? 0 : textW(String(text), CODEB) * h * .55 + h * .3);
    if (need > free && !(t && free > 50 * s)) break; const a = g.globalAlpha; if (only && m.type !== only) g.globalAlpha = a * .35; x += badge(m.type, text, x, y - h / 2, h, free, false, m.far) + 5 * s; g.globalAlpha = a;
  }
  if (i < list.length) { g.fillStyle = P.dim; x += put('+' + (list.length - i), x + 1 * s, y + .5, 10.5 * s, CODE) + 6 * s; }
  if (!role) return; const c = only === role.role ? P.ink : P.dim; if (list.length) roleMark(role, end - h, y - h / 2, h, c); else { roleMark(role, x, y - h / 2, h, c); g.fillStyle = c; put(ROLE[role.role][0].toLowerCase(), x + h + 6 * s, y + .5, 10.5 * s, CODE, end - x - h - 6 * s); }
}
/* The end of an address says most about one function: the start is the same for the whole file. */
function clipStart(r, face, px, max, whole) { if (textW(r, face) * px <= max) return r; const p = r.split('/'); for (let i = 2; i < p.length; i++) { const t = '…/' + p.slice(i).join('/'); if (textW(t, face) * px <= max) return t; } if (whole) return ''; for (let i = 1; i < r.length - 2; i++) if (textW('…' + r.slice(i), face) * px <= max) return '…' + r.slice(i); return ''; }
/* What a card says about types: for a function one line each, for the rest one line of badges with words. */
function sysLines(n) {
  if (n.lines2) return n.lines2; const leaf = group(n) === 'function', out = []; if (!n.touch) return n.lines2 = out; if (!leaf) return n.lines2 = n.marks.length || n.role ? [null] : out;
  const direct = n.touch.filter(t => !t.table); for (const t of direct) if (SYS[t.type].side === 'in') out.push(t); for (const t of direct) if (SYS[t.type].side === 'out') out.push(t); const seen = new Set(out.map(t => t.type + doing(t) + about2(t)));
  for (const t of n.touch) for (const r of t.reach) { const key = r.type + doing(r) + about2(r); if (!seen.has(key)) { seen.add(key); out.push(r); } } return n.lines2 = out.length > 7 ? [...out.slice(0, 6), {more: out.length - 6}] : out;
}
function sysRow(t, n, x, y, w, u) {
  const h = 18 * u; if (t && t.more) { g.fillStyle = P.dim; put('and ' + t.more + ' more', x, y, 11 * u, TEXT); return; } if (t) { const b = badge(t.type, doing(t), x, y - h / 2, h, w * .5, !!t.guess), a = put; g.fillStyle = P.ink; const l = a(about2(t), x + b + 8 * u, y + .5, 11.5 * u, t.type === 'endpoint' ? CODE : TEXT, w - b - 8 * u), v = through(t), free = w - b - l - 24 * u; if (v && free > 50 * u) { g.fillStyle = P.dim; right(v, x + w, y + .5, 10 * u, CODE, free); } return; }
  if (n.idle) { const b = badge('unused', 'unused', x, y - h / 2, h) + 6 * u; x += b; w -= b; } const r = n.idle ? null : n.role, rw = r ? h + 4 * u + textW(ROLE[r.role][0].toLowerCase(), CODE) * 10.5 * u : 0; let at = x; const long = n.marks.map(m => m.count + ' ' + wordOf(m)), wide = long.reduce((s, t) => s + h * 1.3 + textW(t, CODEB) * h * .55 + 6 * u, 0) + rw < w;
  n.marks.forEach((m, i) => { if (at + 40 * u < x + w - (n.marks.length ? h : 0)) at += badge(m.type, wide ? long[i] : m.count, at, y - h / 2, h) + 6 * u; });
  if (r) { roleMark(r, at, y - h / 2, h, P.soft); if (at + rw <= x + w) { g.fillStyle = P.soft; put(ROLE[r.role][0].toLowerCase(), at + h + 4 * u, y + .5, 10.5 * u, CODE); } }
}
const wordOf = m => ({endpoint: m.count > 1 ? 'endpoints' : 'endpoint', command: m.count > 1 ? 'commands' : 'command', schedule: m.count > 1 ? 'schedules' : 'schedule', database: 'use§ the database', cache: 'use§ the cache', files: 'use§ files', queue: 'use§ the queue', request: 'ask§ the network', email: 'send§ email', record: 'run§ on a save', event: 'start§ on an event', screen: m.count > 1 ? 'screens' : 'screen'}[m.type]).replace('§', m.count > 1 ? '' : 's');

/* What passes along a wire to a tile, as short texts for the dots. */
function sysFlow(l, from) {
  const key = from === l.tile ? 'flowT' : 'flowP'; if (l[key]) return l[key]; const seen = new Set(), trips = [], into = l.tile.side === 'in', out = (from === l.tile) === into;
  for (const t of l.items) { const text = (doing(t) + ' ' + about2(t)).trim(), ends = into ? endsOf(l.tile, t.n) : endsOf(t.n, l.tile), key = [text, ...ends].join(' '); if (!seen.has(key) && trips.length < 24) { seen.add(key); trips.push({legs: [{text, ends, out, sure: !t.guess}], out, path: t.n.path || '', line: t.lines && t.lines[0] || 0}); } } return l[key] = {list: [], trips, todo: null, total: l.items.length, sys: l};
}
/* The tiles a part is tied to, and the parts a tile is tied to, as the links the pointer brings up. */
function sysTies(it, from, many) {
  const add = (l, t) => { const into = l.tile.side === 'in', out = (from === l.tile) === into; many.set(t, {t, count: l.count, sure: l.sure, by: out ? [1, 0] : [0, 1], kinds: [new Map(), new Map()], edges: [[], []], sys: l, hue: hueOf(l.type)}); };
  if (isSys(it)) for (const l of it.links.values()) add(l, l.part); else if (from.parent) for (const t of from.parent.sys) { const l = t.links.get(from); if (l && (from === it || l.items.some(i => inside(i.n, it)))) add(l, t); }
}
function sysTip(l) { const t = $('tip'); t.textContent = ''; t.className = 'wire'; t.append(el('b', {textContent: l.part.name + ' and ' + l.tile.name})); for (const i of l.items.slice(0, 4)) t.append(el('div', {className: 'pass'}, el('code', {textContent: doing(i) + ' ' + about2(i)}), el('span', {textContent: [title(i.n), through(i), i.guess ? 'best guess' : ''].filter(Boolean).join(', ')}))); t.append(el('span', {textContent: (l.items.length > 4 ? words(l.items.length, 'place') + '. ' : '') + 'Zoom in to look inside, click for the list'})); }

/* The sidebar. */
const more = (slot, s, list, add, most) => { slot.append(...list.slice(0, most).map(add)); if (list.length > most) s.append(el('button', {className: 'more', textContent: 'Show ' + (list.length - most) + ' more', onclick: e => { slot.append(...list.slice(most).map(add)); e.target.remove(); }})); };
const hued = (b, type) => { b.classList.add('typed'); b.style.setProperty('--c', 'var(--' + SYS[type].hue + ')'); return b; };
function chooseSys(n) {
  furnish(n);
  const {body} = head(n, n.name + (n.mono ? ' ' + n.sub : ''), n.unknown ? 'The code asks for an address that it only knows while it runs, so where this goes cannot be read from the code.' : n.ents ? n.about + ' All of it is read from the code: nothing was run and no database was opened.' : SYS[n.type].say, n.mono ? '' : n.sub), list = placesOf(n), slot = el('div', {className: 'rows'}), s = (n.ents ? storePart(body, n) : n.deed ? deedPart(body, n.deed) : gridPart(body, n), part(body, n.side === 'in' ? 'Leads to' : 'Used in', words(list.length, 'place'), slot)); if (!list.length || !n.ents) s.remove(); { const h = el('button', {textContent: 'Go to it', onclick: () => go(n)}); $('panel').querySelector('.top').append(el('div', {className: 'acts'}, h, routeButton(n))); }
  $('panel').style.setProperty('--mark', 'var(--' + SYS[n.type].hue + ')'); more(slot, s, list, t => { const b = hued(row(t.n, n.side === 'in' ? title(t.n) : title(t.n), [n.side === 'in' && n.type !== 'endpoint' ? '' : about2(t), through(t), where(t.n), t.guess ? 'best guess' : ''].filter(Boolean).join(', '), doing(t)), n.type); if (t.lines && t.lines[0]) b.onclick = () => go(t.n, t.lines[0]); return b; }, 12); if (n.object && savesFor(n.object)) { s.remove(); savePart(body, savesFor(n.object)); } dirty();
}
function sysParts(body, n) {
  if (!n.touch) return; const lines = [], leaf = group(n) === 'function';
  if (leaf) { for (const t of n.touch) { lines.push(t); lines.push(...t.reach); } }
  for (const [name, side] of [['Comes in', 'in'], ['Reaches outside', 'out']]) {
    const slot = el('div', {className: 'rows'});
    if (leaf) { const list = lines.filter(t => SYS[t.type].side === side); if (list.length) { const s = part(body, name, String(list.length), slot); more(slot, s, list, t => { const to = t.via && t.via.length ? t.via[t.via.length - 1] : n, b = hued(row(to, about2(t), [t.type === 'database' || t.s.unknown ? t.s.name : SYS[t.type].one, through(t), t.guess ? 'best guess' : ''].filter(Boolean).join(', '), doing(t)), t.type); if (to === n && t.lines && t.lines[0]) b.onclick = () => go(n, t.lines[0]); return b; }, 8); } continue; }
    const by = new Map(); (function walk(m) { for (const t of m.touch) if (!t.table && SYS[t.type].side === side) { if (!by.has(t.s)) by.set(t.s, []); by.get(t.s).push(t); } m.kids.forEach(walk); })(n); if (!by.size) continue;
    const list = [...by].sort((a, b) => b[1].length - a[1].length), s = part(body, name, '', slot); more(slot, s, list, ([sys, ts]) => { const what = [...new Set(ts.map(t => side === 'in' ? about2(t) : t.detail).filter(Boolean))], b = hued(row(n, sys.name, what.slice(0, 5).join(', ') + (what.length > 5 ? ' + ' + (what.length - 5) : '') || (sys.unknown ? 'address unknown' : words(ts.length, 'place')), String(ts.length)), sys.type); b.title = 'Show only ' + SYS[sys.type].many.toLowerCase(); b.onclick = () => setOnly(sys.type); return b; }, 8);
  }
}
