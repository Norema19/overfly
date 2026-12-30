'use strict';
/* Sketches: drawings of an idea, made from a description, for which there is no code yet. They are kept apart from flows in everything, so that
   nobody takes one for the other: a folder of their own (.overfly/sketches), a mark in the file ("type": "sketch", "proven": false), a list of
   their own in the page, and other colors with the words "not proven" on the drawing itself. A sketch cannot name code, and a flow cannot hold
   a sketch. When a step was refused as a flow and comes back in a sketch, the sketch says so, in the file and on the drawing. */
const fs = require('fs'), path = require('path'), D = require('./diagrams.js'), logic = require('./logic.js'), T = require('./timelines.js'), H = require('./hand.js');
const DIR = path.join('.overfly', 'sketches'), HOME = DIR.split(path.sep).join('/'), MOSTPARTS = 24, MOSTSTEPS = 60, FORMAT = 1, MARK = 'Drawn from a description. No line of code proves any of it.';
const RULES = `A sketch is a drawing of something that has no code yet: an idea, a plan, or a system that is told and not read. It looks different from a flow
and always says "not proven". It is never a way out for a flow that was refused: then tell the user what the code does not show, and save the flow
without that step. A step that was refused before and is drawn in a sketch is marked as refused.

title    What it is about, in one short sentence.
about    One or two sentences more. May be left out.
areas    The columns from left to right, such as Outside, Server, Storage. May be left out.
parts    "id" is a short word for the steps, "name" is for people, "say" is one line on what it does. "area" is one of the areas. "kind" says what it
         is, when it is something outside or a place of logic: ${D.KINDS.join(', ')}. "sketch" names another saved sketch that opens inside
         this part. Three to nine parts read best. A part cannot name code.
steps    In their order. "from" and "to" are ids of parts, "say" is what happens, in a few words. "when" is the answer on a step out of a decision,
         loop or parallel, such as yes, no, each, done. "later": true is for a step at another time. An architecture works the same way: the steps
         say what goes from one part to another.

${T.IDEAS}`;
const text = (v, most = 400) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '', list = v => Array.isArray(v) ? v : [], low = s => s.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
/* What only a flow over the code has. */
const CODED = ['code', 'at', 'line', 'proof', 'flow', 'left_out', 'answer', 'opposite', 'value', 'system'], coded = o => CODED.filter(f => o[f] !== undefined);

/* Whether it can be drawn. Nothing here is held against code. In the form of a flow, so that the page lays it out in the same way. */
function check(raw, more = null) {
  const problems = [], notes = [], bad = s => problems.push(s), out = {type: 'sketch', proven: false, title: text(raw.title, 120), about: text(raw.about), areas: list(raw.areas).map(a => text(a, 40)).filter(Boolean), parts: [], steps: [], refused: [], problems, notes}, parts = new Map();
  if (raw.type !== 'sketch') { bad(`it is not marked as a sketch. A flow belongs in ${D.HOME}, where it is held against the code`); return out; }
  if (raw.version !== undefined && !(Number.isInteger(raw.version) && raw.version > 0 && raw.version <= FORMAT)) { bad(`it has the format version ${JSON.stringify(raw.version)}, and this Overfly knows up to ${FORMAT}. A newer Overfly may read it`); return out; }
  if (!out.title) { bad('it has no "title"'); out.title = 'Sketch without a name'; } const own = coded(raw); if (own.length) bad(`it has "${own.join('", "')}", which only a flow over the code has. A sketch cannot name code`); if (raw.events !== undefined) return T.idea(raw, out, bad, coded);
  /* A person begins with an empty page, and with parts that nothing goes between yet. That is no mistake. An AI that saves one is told: see mcp.js. */
  if (!list(raw.parts).length) notes.push('it has no "parts" yet'); else if (!list(raw.steps).length) notes.push('it has no "steps" yet');
  if (list(raw.parts).length > MOSTPARTS) bad(`it has ${raw.parts.length} parts; more than ${MOSTPARTS} cannot be read`); if (list(raw.steps).length > MOSTSTEPS) bad(`it has ${raw.steps.length} steps; more than ${MOSTSTEPS} cannot be read`);
  for (const [i, p] of list(raw.parts).slice(0, MOSTPARTS).entries()) {
    if (!p || typeof p !== 'object') { bad(`part ${i + 1} is not an object`); continue; } const id = text(p.id, 60) || text(p.name, 60), me = `part "${id || i + 1}"`; if (!id) { bad(me + ' has no "id"'); continue; } if (parts.has(id)) { bad(`two parts have the id "${id}"`); continue; }
    const q = {id, name: text(p.name, 60) || id, say: text(p.say, 200), area: text(p.area, 40), kind: '', idea: true, system: '', ids: [], tables: [], gone: []}, kind = text(p.kind, 40), has = coded(p); parts.set(id, q); out.parts.push(q);
    if (has.length) bad(`${me} has "${has.join('", "')}". A sketch cannot name code or hold a flow. When there is code for it, draw it as a flow`); if (q.area && !out.areas.includes(q.area)) out.areas.push(q.area);
    if (kind && !D.KINDS.includes(kind)) bad(`${me} has the kind "${kind}". There are: ${D.KINDS.join(', ')}`); else q.kind = kind; if (logic.TYPES.includes(q.kind)) q.logic = {how: '', text: '', idea: true};
    const inner = text(p.sketch, 60); if (inner) { const d = more ? more(inner) : null; if (d && d.no) bad(`${me}: ${d.no}`); else { if (d && d.problems.length) bad(`${me} opens into the sketch "${inner}", which has something to repair: ${d.problems[0]}`); q.flow = inner; } }
  }
  const were = list(raw.refused).filter(r => r && typeof r === 'object');
  for (const [i, s] of list(raw.steps).slice(0, MOSTSTEPS).entries()) {
    const no = `step ${i + 1}`; if (!s || typeof s !== 'object') { bad(no + ' is not an object'); continue; } const from = text(String(s.from), 60), to = text(String(s.to), 60), say = text(s.say, 200), when = text(s.when, 40), lost = [from, to].find(id => !parts.has(id)), has = coded(s);
    if (lost !== undefined) { bad(`${no} names "${lost}", which is no part. Parts: ${[...parts.keys()].join(', ')}`); continue; } if (has.length) bad(`${no} has "${has.join('", "')}". A sketch cannot name code`); if (!say && !when) notes.push(no + ' has no words');
    const t = {from, to, ...(when ? {when} : {}), say, ...(s.later === true ? {later: true} : {}), how: 'idea', via: []}, r = were.find(r => r.from === from && r.to === to && text(r.say, 200) === say); if (r) t.refused = text(r.why, 400) || 'the code does not prove it'; out.steps.push(t);
  }
  const idle = out.parts.filter(q => !out.steps.some(s => s.from === q.id || s.to === q.id)); if (idle.length && out.steps.length) notes.push(`no step uses ${idle.map(q => '"' + q.id + '"').join(', ')}`); return out;
}
/* Whether there is something to open. An empty sketch is a page to draw on; a file that cannot be read is not. */
const opens = d => d.parts.length > 0 || !d.problems.length;
/* Looks sketches up by name, each once, with those inside them. */
function shelf(files) {
  const done = new Map(), way = []; return function look(key) {
    const f = files.get(key); if (!f) return {no: `there is no sketch "${key}"${files.size ? '. There ' + (files.size > 1 ? 'are' : 'is') + ': ' + [...files.keys()].slice(0, 12).join(', ') : ''}`}; if (done.has(key)) return done.get(key); if (way.includes(key)) return {no: `the sketch "${key}" is inside itself: ${[...way.slice(way.indexOf(key)), key].join(' > ')}`};
    way.push(key); const d = {key, file: f.file, ...(f.no ? {...check({type: 'sketch', title: key}), problems: [f.no]} : H.seen(f.raw, check(f.raw, look)))}; way.pop(); done.set(key, d); return d;
  };
}
const readFiles = root => D.readFiles(root, DIR);
function readSketches(root) { const files = readFiles(root); return [...files.keys()].map(shelf(files)); }
/* As it is kept in its file. The mark comes first, so that it is what one reads first there too. */
const kept = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && !(Array.isArray(v) && !v.length)));
const plain = d => d.form === 'timeline' ? kept({type: 'sketch', version: FORMAT, proven: false, note: MARK, title: d.title, about: d.about, lanes: d.areas, zone: d.zone, events: d.parts.map(p => kept({id: p.id, name: p.name, say: p.say, lane: p.area, kind: p.kind, at: p.at})), refused: d.steps.filter(s => s.refused).map(s => ({from: s.from, to: s.to, say: s.say, why: s.refused}))}) : kept({type: 'sketch', version: FORMAT, proven: false, note: MARK, title: d.title, about: d.about, areas: d.areas, parts: d.parts.map(p => kept({id: p.id, name: p.name, say: p.say, area: p.area, kind: p.kind, sketch: p.flow})), steps: d.steps.map(s => kept({from: s.from, to: s.to, when: s.when, say: s.say, later: s.later})),
  refused: d.steps.filter(s => s.refused).map(s => ({from: s.from, to: s.to, say: s.say, why: s.refused}))});
const write = (root, key, d) => D.writeFile(root, DIR, key, H.kept(d, plain(d)));

/* One sketch with all sketches inside it, in one object: what a file to pass on holds. In a project each sketch is a file of its own, because one can be
   inside several others. Places, marks and the version come along. `unpack` gives the files back, as `readFiles` does. */
function pack(files, key) {
  const out = {format: 'overfly-sketch', version: FORMAT, open: key, sketches: {}}, all = [key]; for (const k of all) { const f = files.get(k); if (!f || f.no) throw new Error(f ? `${f.file}: ${f.no}` : `There is no sketch "${k}".`); const d = H.seen(f.raw, check(f.raw)); if (d.problems.length) throw new Error(`${f.file}: ${d.problems[0]}.`); out.sketches[k] = H.kept(d, plain(d)); for (const p of d.parts) if (p.flow && !all.includes(p.flow)) all.push(p.flow); } return out;
}
function unpack(v) {
  const no = s => { throw new Error('This is not a packed sketch: ' + s + '.'); }; if (!v || typeof v !== 'object' || v.format !== 'overfly-sketch') no('it does not say that it is one'); if (!Number.isInteger(v.version) || v.version < 1 || v.version > FORMAT) no(`it has the version ${JSON.stringify(v.version)}, and this Overfly knows up to ${FORMAT}`);
  const files = new Map(); for (const [k, raw] of Object.entries(v.sketches && typeof v.sketches === 'object' ? v.sketches : {})) { if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(k) || !raw || typeof raw !== 'object' || Array.isArray(raw)) no(`"${k.slice(0, 60)}" is no sketch`); files.set(k, {file: k + '.json', raw}); } if (!files.has(v.open)) no('the one to open is not in it');
  const look = shelf(files); for (const k of files.keys()) { const d = look(k); if (d.problems.length) no(`"${k}": ${d.problems[0]}`); } return {open: v.open, files};
}

/* What was refused as a flow while this server runs, so that it does not come back as a sketch without a word. */
function memory() {
  const turned = [], same = (a, b) => !!low(a) && low(a) === low(b), fits = (r, s, by) => [same(r.from, by(s.from)), same(r.to, by(s.to)), same(r.say, s.say)].filter(Boolean).length > 1, name = d => id => (d.parts.find(p => p.id === id) || {name: id}).name;
  return {
    keep(d) { const by = name(d); for (const s of d.steps) for (let i = turned.length; i--;) if (fits(turned[i], s, by)) turned.splice(i, 1); for (const s of d.refused) { const r = {from: by(s.from), to: by(s.to), say: s.say || '', why: text(s.why, 400)}; if (!turned.some(o => o.from === r.from && o.to === r.to && o.say === r.say)) turned.push(r); } if (turned.length > 500) turned.splice(0, turned.length - 500); },
    /* `before` is the sketch that is written over: a mark does not go away by saving again. */
    mark(d, before) { const by = name(d), old = before ? before.steps.filter(s => s.refused).map(s => ({from: name(before)(s.from), to: name(before)(s.to), say: s.say, why: s.refused})) : []; for (const s of d.steps) { const r = [...turned, ...old].find(r => fits(r, s, by)); if (r) s.refused = r.why; } return d.steps.filter(s => s.refused); }
  };
}

/* The page of sketches alone: a map without any code. It holds only the sketch and those inside it, or all of them. */
function dataOf(all, name, key) {
  const by = new Map(all.map(d => [d.key, d])), on = key ? [key] : [...by.keys()]; for (const k of on) for (const p of by.has(k) ? by.get(k).parts : []) if (p.flow && !on.includes(p.flow)) on.push(p.flow);
  return {version: 1, project: {name, files: 0, languages: {}, calls: {linked: 0, guessed: 0, library: 0, unknown: 0}, failed: [], syntax: {}}, nodes: [{id: '.', kind: 'project', name, parent: null, path: '', loc: 0, language: null, summary: null}], edges: [], systems: [], touches: [], reaches: [], sources: {}, runs: [], alone: true, sketches: on.map(k => by.get(k)).filter(Boolean), sketch: key};
}
/* That page as a file, outside the project, so that an AI can hand over a link to it. */
const pageFile = (root, key) => path.join(require('./saved.js').folder(), 'sketches', require('crypto').createHash('sha256').update(root).digest('hex').slice(0, 12) + '-' + key + '.html');
function writePage(root, key, page, file = pageFile(root, key)) { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, page(dataOf(readSketches(root), path.basename(root) || 'Sketches', key))); return file; }
/* After a sketch was saved: its page, and those of the sketches that hold it. */
function writePages(root, key, page) { const all = readSketches(root); for (const d of all) if (d.key !== key && dataOf(all, '', d.key).sketches.some(o => o.key === key)) writePage(root, d.key, page); return writePage(root, key, page); }
function report(d) {
  const by = id => (d.parts.find(p => p.id === id) || {name: id}).name; return [`${d.title}  (${d.file})  SKETCH, NOT PROVEN${d.problems.length ? ', ' + d.problems.length + ' to repair' : ''}`, ...d.problems.map(p => '  REPAIR ' + p), ...d.notes.map(n => '  look at ' + n), ...d.steps.map((s, i) => `  ${i + 1}. ${d.form === 'timeline' ? d.parts[i].at + ' ' : `${by(s.from)} -> ${by(s.to)}: `}${[s.when, s.say].filter(Boolean).join(': ')}${s.refused ? '\n     REFUSED AS A FLOW: ' + s.refused : ''}`)].join('\n');
}
module.exports = {check, opens, pack, unpack, FORMAT, shelf, readFiles, readSketches, plain, write, memory, dataOf, writePage, writePages, report, RULES, MARK, DIR, HOME};
