'use strict';
/* Drawn flows: one process, told in a few parts and steps, as a mask over the code. Each is a small file in .overfly/diagrams, made to be
   written by an AI (or by hand). Every part names real code, and every step is looked up in the links of the map, so a drawing that no
   longer fits the code says so. Nothing of the project is run for this. */
const fs = require('fs'), path = require('path');
const DIR = path.join('.overfly', 'diagrams'), LARGE = 300000, MOSTPARTS = 24, MOSTSTEPS = 60;
/* Things that a process touches and that are not code of the project. */
const KINDS = ['person', 'screen', 'service', 'database', 'cache', 'queue', 'files', 'request', 'email', 'schedule'];
const LEADS = new Set(['calls', 'asks', 'sends', 'fires', 'next', 'references']), DEEP = 5;

const GUIDE = `A drawn flow shows one process of a project as a few parts and the steps between them. Each part leads to its real code on the map.
It is a JSON file in the project: ${DIR.split(path.sep).join('/')}/<name>.json

{
  "title": "An order is placed",
  "about": "What happens between the button and the row in the database.",
  "areas": ["Browser", "Server", "Storage"],
  "parts": [
    {"id": "button", "name": "Order button", "say": "Sends the cart", "area": "Browser", "code": "web/src/Button.tsx#Button"},
    {"id": "orders", "name": "Order desk",   "say": "Checks the cart and keeps the order", "area": "Server",
     "code": ["orders/OrderController.java#OrderController.place", "orders/OrderService.java"]},
    {"id": "db",     "name": "Database",     "say": "Keeps all orders", "area": "Storage", "kind": "database", "code": "table orders"}
  ],
  "steps": [
    {"from": "button", "to": "orders", "say": "Sends the order"},
    {"from": "orders", "to": "db",     "say": "Adds one row"},
    {"from": "orders", "to": "button", "say": "Gives back the number of the order"}
  ]
}

title   What happens, in one short sentence.
about   One or two sentences more. May be left out.
areas   The columns, from left to right. May be left out.
parts   Three to nine read best. "name" is for people, "say" is one line on what it does here.
        "code" is where it lives: a file or folder ("src/load.ts"), something in a file ("src/load.ts#fetchWebsite",
        "Cart.java#Cart.add") or a table ("table orders"). A list puts several pieces of code in one part. A name alone will do when
        only one thing in the project has it. No piece of code can be in two parts.
        "kind" is for what is not code of this project: ${KINDS.join(', ')}.
        A part has "code" or "kind", or both.
steps   In the order in which they happen. "say" is what happens, in a few words. A step back to a part that asked before is its answer.

Then run: overfly <folder> --check-diagrams
It says which names it does not know, which it found instead, and for each step the line of code that does it. A step that is
"not seen in the code" is drawn with a dashed line. It can still be right, for example when a web address is only put together while
the program runs, but look twice. The exit code is 1 when something has to be repaired.
To see it: overfly <folder> --diagram "An order is placed"
`;

const text = (v, most = 400) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '';
const many = v => v === undefined || v === null || v === '' ? [] : Array.isArray(v) ? v : [v];

/* Everything in the map that a drawing can name, and the links between them. */
function finder(data) {
  const byId = new Map(data.nodes.map(n => [n.id, n])), kids = new Map(), byName = new Map(), out = new Map(), tables = new Map();
  for (const n of data.nodes) { if (n.parent) { if (!kids.has(n.parent)) kids.set(n.parent, []); kids.get(n.parent).push(n.id); } if (/block|docs|project/.test(n.kind)) continue; for (const s of new Set([n.name, n.id.split('#')[1]])) if (s) { if (!byName.has(s)) byName.set(s, []); byName.get(s).push(n); } }
  const put = (from, l) => { if (!out.has(from)) out.set(from, []); out.get(from).push(l); };
  for (const e of data.edges) if (LEADS.has(e.kind) && e.change !== 'removed') put(e.from, {to: e.to, kind: e.kind, line: e.sites && e.sites[0] && e.sites[0].line, sure: e.confidence === 'resolved'});
  const stored = data.model ? data.model.stored : [];
  for (const e of stored) for (const s of new Set([e.name, e.table, e.asName])) if (s && !tables.has(s.toLowerCase())) tables.set(s.toLowerCase(), e);
  const lineOf = (id, t) => { const x = (data.touches || []).find(x => x.node === id && t(x)); return x && x.lines && x.lines[0]; };
  for (const e of stored) for (const [id, op] of e.uses || []) put(id, {to: 'table ' + e.id, kind: 'table', op: op || 'uses', line: lineOf(id, x => x.ent === e.id), sure: true});
  for (const t of data.touches || []) if (t.side !== 'in' && !['endpoint', 'command', 'schedule', 'record', 'event', 'screen'].includes(t.type)) put(t.node, {to: 'kind ' + t.type, kind: 'system', op: t.op || 'uses', line: t.lines && t.lines[0], sure: !t.guess});
  const all = id => { const s = [id]; for (let i = 0; i < s.length; i++) s.push(...kids.get(s[i]) || []); return s; };
  /* The names nearest to one that is not there: same last word first, then those that hold it. */
  const near = ref => { const file = ref.split('#')[0], last = ref.split(/[#/.]/).filter(Boolean).pop() || ref, low = last.toLowerCase(), hit = []; for (const [s, l] of byName) { const a = s.toLowerCase(), v = a === low ? 0 : low.length > 3 && (a.includes(low) || a.length > 3 && low.includes(a)) ? 1 + Math.abs(a.length - low.length) / 20 : 9; if (v < 3) for (const n of l) if (!/#L\d+/.test(n.id)) hit.push([v - (n.path === file ? 2 : 0), n.id]); } return [...new Map(hit.sort((a, b) => a[0] - b[0] || a[1].length - b[1].length).map(h => [h[1], 1])).keys()].slice(0, 3); };
  function find(ref) {
    const t = ref.match(/^table[ :]\s*(.+)$/i); if (t) { const e = tables.get(t[1].toLowerCase()); return e ? {id: 'table ' + e.id, table: e} : {no: `there is no table "${t[1]}"${tables.size ? '. Tables: ' + stored.slice(0, 12).map(e => e.table || e.name).join(', ') + (stored.length > 12 ? ' and more' : '') : ' in this project'}`}; }
    const id = ref.replace(/^\.\//, '').replace(/\/$/, ''), n = byId.get(id); if (n && id !== '.') return {id: n.id};
    /* The end of a path will do, as long as it says which one. */
    const [file, name] = id.split('#'), ends = data.nodes.filter(n => name ? n.id.endsWith('#' + name) && ('/' + n.path).endsWith('/' + file) : /\//.test(id) && n.id === n.path && ('/' + n.path).endsWith('/' + id)), named = ends.length ? ends : id.includes('#') || id.includes('/') ? [] : byName.get(id) || [];
    if (named.length === 1) return {id: named[0].id}; if (named.length) return {no: `"${ref}" can be ${named.length} things: ${named.slice(0, 4).map(n => n.id).join(', ')}${named.length > 4 ? ' and more' : ''}`};
    const like = near(id); return {no: `"${ref}" is not in the code${like.length ? '. Did you mean ' + like.join(' or ') + '?' : ''}`};
  }
  return {byId, out, all, find};
}

/* How one part reaches another in the code: the shortest way over calls, from anything in the first to anything in the second. */
function wayTo(F, S, T) {
  const by = new Map(), seen = new Set(S); let row = [...S];
  for (let deep = 0; deep < DEEP && row.length; deep++) {
    const next = []; let best = null;
    for (const id of row) for (const l of F.out.get(id) || []) {
      if (T.has(l.to)) { const v = (l.kind === 'references' ? 2 : 0) + (l.sure ? 0 : 1) + (/#L\d+$/.test(id) ? .5 : 0); if (!best || v < best.v) best = {v, id, l}; continue; }
      if (seen.has(l.to) || l.kind === 'references' || !F.byId.has(l.to)) continue; seen.add(l.to); by.set(l.to, {id, l}); next.push(l.to);
    }
    if (best) { const steps = [{id: best.id, l: best.l}]; while (by.has(steps[0].id)) steps.unshift(by.get(steps[0].id)); return steps; } row = next;
  }
  return null;
}

/* One drawing, looked up in the code. `problems` have to be repaired; `notes` are only worth knowing. */
function check(d, data, F = finder(data)) {
  const problems = [], notes = [], bad = s => problems.push(s), out = {title: text(d.title, 120), about: text(d.about), areas: many(d.areas).map(a => text(a, 40)).filter(Boolean), parts: [], steps: [], problems, notes};
  if (!out.title) { bad('it has no "title"'); out.title = 'Flow without a name'; } if (!Array.isArray(d.parts) || !d.parts.length) { bad('it has no "parts"'); return out; } if (!Array.isArray(d.steps) || !d.steps.length) bad('it has no "steps"');
  if (d.parts.length > MOSTPARTS) bad(`it has ${d.parts.length} parts; more than ${MOSTPARTS} cannot be read`); const parts = new Map(), taken = new Map(), sets = new Map();
  for (const [i, p] of d.parts.slice(0, MOSTPARTS).entries()) {
    if (!p || typeof p !== 'object') { bad(`part ${i + 1} is not an object`); continue; } const id = text(p.id, 60) || text(p.name, 60), name = text(p.name, 60) || id, own = `part "${id || i + 1}"`; if (!id) { bad(own + ' has no "id"'); continue; } if (parts.has(id)) { bad(`two parts have the id "${id}"`); continue; }
    const q = {id, name, say: text(p.say, 200), area: text(p.area, 40), kind: text(p.kind, 20), ids: [], tables: [], gone: []}; if (q.kind && !KINDS.includes(q.kind)) { bad(`${own} has the kind "${q.kind}". Kinds: ${KINDS.join(', ')}`); q.kind = 'service'; }
    const refs = many(p.code).filter(r => typeof r === 'string' && r.trim()).map(r => r.trim()); if (!refs.length && !q.kind) bad(own + ' needs "code", or a "kind" when it is not code of this project');
    for (const r of refs) { const f = F.find(r); if (f.no) { bad(`${own}: ${f.no}`); q.gone.push(r); continue; }
      const inside = f.table ? [f.id] : F.all(f.id), clash = inside.find(x => taken.has(x)); if (clash) { bad(`${own}: ${r} is already in part "${taken.get(clash)}"`); continue; } for (const x of inside) taken.set(x, id);
      q.ids.push(f.id); if (f.table) { const e = f.table; q.tables.push({id: f.id, name: e.table || e.name, path: e.path || '', line: e.line || 0, end: e.end || e.line || 0, fields: (e.fields || []).length}); } }
    if (q.area && !out.areas.includes(q.area)) out.areas.push(q.area); parts.set(id, q); out.parts.push(q); sets.set(id, new Set(q.ids.flatMap(x => /^table /.test(x) ? [x] : F.all(x))));
  }
  if (out.areas.length) for (const q of out.parts) if (!q.area) q.area = out.areas[0];
  for (const [i, s] of many(d.steps).slice(0, MOSTSTEPS).entries()) {
    const say = s && text(s.say, 200), no = `step ${i + 1}`; if (!s || typeof s !== 'object') { bad(no + ' is not an object'); continue; } const wrong = [s.from, s.to].filter(x => !parts.has(x)); if (wrong.length) { bad(`${no} names "${wrong[0]}", which is no part. Parts: ${[...parts.keys()].join(', ')}`); continue; } if (!say) bad(no + ' has no "say"');
    const a = parts.get(s.from), b = parts.get(s.to), t = {from: s.from, to: s.to, say: say || '', how: 'unseen'}; out.steps.push(t); if (a === b) { t.how = 'own'; continue; }
    const S = sets.get(a.id), T = new Set(sets.get(b.id)); let w = S.size ? wayTo(F, S, T) : null, loose = false; if (!w && S.size && b.kind) { w = wayTo(F, S, new Set(['kind ' + b.kind])); loose = b.ids.length > 0; }
    if (w) { const l = w[w.length - 1].l; Object.assign(t, {how: w.length > 1 ? 'through' : 'direct', at: w[0].id, line: w[0].l.line, goal: l.to, does: l.op || l.kind, sure: w.every(x => x.l.sure), via: w.slice(1).map(x => x.id)}); if (loose) t.loose = true; continue; }
    const asked = out.steps.slice(0, -1).findLastIndex(p => p.from === b.id && p.to === a.id); if (asked >= 0) { t.how = 'answer'; t.of = asked; } else if (!S.size || !T.size && !b.kind) t.how = 'outside';
  }
  const idle = out.parts.filter(q => !out.steps.some(s => s.from === q.id || s.to === q.id)); if (idle.length && out.steps.length) notes.push(`no step uses ${idle.map(q => '"' + q.id + '"').join(', ')}`); return out;
}

/* All drawings of a project, looked up in its code. A file that cannot be read is in the list too, with the reason. */
function readDiagrams(root, data) {
  let files = []; try { files = fs.readdirSync(path.join(root, DIR), {withFileTypes: true}).filter(e => e.isFile() && /\.json$/i.test(e.name)).map(e => e.name).sort(); } catch { return []; }
  const F = files.length ? finder(data) : null; return files.map(name => {
    const file = DIR.split(path.sep).join('/') + '/' + name, key = name.replace(/\.json$/i, ''), full = path.join(root, DIR, name); let d;
    try { if (fs.statSync(full).size > LARGE) throw new Error('it is too large'); d = JSON.parse(fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, '')); if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('it does not hold one drawing'); } catch (e) { return {key, file, title: key, about: '', areas: [], parts: [], steps: [], problems: ['the file could not be read: ' + e.message], notes: []}; }
    return {key, file, ...check(d, data, F)};
  });
}

/* Whether a step cannot be checked because the code of a part is not there any more. */
const lost = (d, s) => d.parts.some(p => (p.id === s.from || p.id === s.to) && p.gone.length && !p.ids.length);
/* What the check found, for a terminal. */
function report(d, data) {
  const byId = new Map(data.nodes.map(n => [n.id, n])), name = id => /^table /.test(id) ? 'table ' + id.split(':').pop() : /^kind /.test(id) ? 'the ' + id.slice(5) : (byId.get(id) || {name: id}).name, out = [`${d.problems.length ? 'FAIL' : 'ok  '} ${d.title}  (${d.file})`]; for (const p of d.problems) out.push('     repair: ' + p); for (const n of d.notes) out.push('     note: ' + n);
  d.steps.forEach((s, i) => { const n = byId.get(s.at), say = s.how === 'direct' || s.how === 'through' ? `${n && n.path || s.at}${s.line ? ':' + s.line : ''}  ${s.via.length ? 'through ' + s.via.map(name).join(', ') + ' to ' : ''}${name(s.goal)}${s.sure ? '' : '  (best guess)'}${s.loose ? '  (which table is not clear)' : ''}` : {answer: 'the answer to step ' + (s.of + 1), own: 'something it does itself', outside: lost(d, s) ? 'its code is gone, so not checked' : 'not code of this project, so not checked', unseen: 'NOT SEEN in the code'}[s.how]; out.push(`     ${String(i + 1).padStart(2)}. ${s.from} -> ${s.to}: ${s.say}\n         ${say}`); });
  return out.join('\n');
}
module.exports = {readDiagrams, check, report, GUIDE, DIR, KINDS};
