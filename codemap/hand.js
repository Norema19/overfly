'use strict';
/* Drawings that a person changes by hand in the page: where the boxes stand, and the words. What a drawing claims about the code is never
   touched here: not who a step goes from and to, not its answer in a flow, not its line. So a step stays exactly as proven as it was. The words are
   another matter, no line proves those. When someone changes the words of a flow, states or a sequence, the file keeps in "was" what they were
   before, and the page says next to the step that they were changed. A sketch proves nothing, so there it needs no such mark, and there a person can
   change everything: add and remove parts and steps, and say what goes where. See `whole`. */
const text = (v, most = 400) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '', list = v => Array.isArray(v) ? v : [], isOne = v => !!v && typeof v === 'object' && !Array.isArray(v);
const MOST = {title: 120, about: 400, name: 60, say: 200, when: 40, area: 40}, FAR = 1000;
class Refused extends Error {}
const PARTS = {states: 'states', sequence: 'who'}, STEPS = {states: 'changes', sequence: 'messages'}, partsOf = raw => list(raw[PARTS[raw.type] || 'parts']), stepsOf = raw => list(raw[STEPS[raw.type] || 'steps']);
const idOf = p => isOne(p) ? text(p.id, 60) || text(p.name, 60) : '';

/* Places as a file has them: for each part its middle, across in widths of a part and down in heights of one. Null when there are none that count. */
function layoutOf(v, ids) {
  if (!isOne(v)) return null; const out = {}; for (const id of ids) { const q = Object.prototype.hasOwnProperty.call(v, id) ? v[id] : null; if (Array.isArray(q) && q.length === 2 && q.every(n => Number.isFinite(n) && Math.abs(n) <= FAR)) out[id] = q.map(n => Math.round(n * 100) / 100); } return Object.keys(out).length ? out : null;
}
const wasOf = (v, fields) => { if (!isOne(v)) return null; const out = {}; for (const f of fields) if (typeof v[f] === 'string') out[f] = text(v[f], MOST[f]); return Object.keys(out).length ? out : null; };
/* Which step of the file each step of a checked drawing is. Refused ones are only in the file. */
function pairs(raw, steps) { const all = stepsOf(raw), used = new Set(); return steps.map(s => { const j = all.findIndex((r, j) => !used.has(j) && isOne(r) && String(r.from) === s.from && String(r.to) === s.to && text(r.say, MOST.say) === s.say); used.add(j); return all[j]; }); }
/* A checked drawing `d` with what was done to it by hand, as its file `raw` has it. */
function seen(raw, d) {
  if (!isOne(raw)) return d; const at = d.type === 'sequence' ? null : layoutOf(raw.layout, d.parts.map(p => p.id)); if (at) d.layout = at; if (d.type === 'sketch') return d;
  const by = new Map(partsOf(raw).map(p => [idOf(p), p])); for (const p of d.parts) { const was = by.has(p.id) && wasOf(by.get(p.id).was, ['name', 'say']); if (was) p.was = was; }
  pairs(raw, d.steps).forEach((r, i) => { const was = r && wasOf(r.was, ['say', 'when']); if (was) d.steps[i].was = was; }); return d;
}
/* The other way: `file` is the drawing `d` as it is about to be written. */
function kept(d, file) {
  const by = new Map(partsOf(file).map(p => [p.id, p])); for (const p of d.parts) if (p.was && by.has(p.id)) by.get(p.id).was = p.was; stepsOf(file).forEach((s, i) => { if (d.steps[i] && d.steps[i].was) s.was = d.steps[i].was; }); if (d.layout) file.layout = d.layout; return file;
}

/* An AI saves a drawing again. The places of the boxes stay, for the parts that are still there. So does the mark on words that someone changed, as
   long as the words are theirs. Gives the drawing, and where the AI wrote over someone's words. */
function carry(before, raw) {
  const strip = v => { if (!isOne(v)) return v; const {was, ...rest} = v; return rest; }, own = {parts: PARTS[raw.type] || 'parts', steps: STEPS[raw.type] || 'steps'}, out = {...raw, layout: undefined}, lost = []; for (const key of Object.values(own)) if (Array.isArray(raw[key])) out[key] = raw[key].map(strip);
  if (!isOne(before) || (before.type || 'flow') !== (raw.type || 'flow')) return {raw: out, lost}; if (isOne(before.layout)) out.layout = before.layout;
  const now = new Map(partsOf(out).map(p => [idOf(p), p])); for (const p of partsOf(before)) { const q = isOne(p) && isOne(p.was) && now.get(idOf(p)); if (!q) continue; const was = {}; for (const f of ['name', 'say']) if (typeof p.was[f] === 'string') { if (text(q[f], MOST[f]) === text(p[f], MOST[f])) was[f] = p.was[f]; else lost.push(`the ${f === 'name' ? 'name' : 'line'} of "${idOf(p)}" was "${text(p[f])}"`); } if (Object.keys(was).length) q.was = was; }
  const used = new Set(), all = stepsOf(out); for (const s of stepsOf(before)) if (isOne(s) && isOne(s.was)) { const j = all.findIndex((q, j) => !used.has(j) && isOne(q) && q.from === s.from && q.to === s.to && text(q.say, 200) === text(s.say, 200)); if (j < 0) { lost.push(`the words from "${s.from}" to "${s.to}" were "${text(s.say)}"`); continue; } used.add(j); all[j].was = s.was; } return {raw: out, lost};
}
/* What the user changed, for an AI that reads the drawing. */
const told = raw => [...partsOf(raw).filter(p => isOne(p) && isOne(p.was)).map(p => `part "${idOf(p)}": ${[text(p.name), text(p.say)].filter(Boolean).join(', ')}`), ...stepsOf(raw).filter(s => isOne(s) && isOne(s.was)).map(s => `${s.from} -> ${s.to}: ${text(s.say)}`)];

/* One change from the page, made in what the file has. `q.seen` are the words that the page showed: when the file has others by now, nothing is done. */
function change(raw, q) {
  const out = JSON.parse(JSON.stringify(raw)), marks = out.type !== 'sketch', gone = what => { throw new Refused(`${what} is different in the file by now. Nothing was written. Reload the page to see the drawing as it is.`); };
  const put = (o, fields, was) => { if (!isOne(q.seen)) throw new Refused('It does not say what the words were.'); for (const f of fields) if (text(o[f], MOST[f]) !== text(q.seen[f], MOST[f])) gone('This');
    for (const f of fields) { if (typeof q[f] !== 'string') continue; const v = text(q[f], MOST[f]), old = text(o[f], MOST[f]); if (v === old) continue; if (was) { const w = isOne(o.was) ? o.was : {}; if (typeof w[f] !== 'string') w[f] = old; else if (text(w[f], MOST[f]) === v) delete w[f]; if (Object.keys(w).length) o.was = w; else delete o.was; } if (v) o[f] = v; else delete o[f]; } };
  if (out.type === 'timeline' || Array.isArray(out.events)) throw new Refused('A timeline cannot be changed by hand.'); if (q.what === 'whole') return whole(out, q);
  if (q.what === 'layout') { const ids = [...partsOf(out).map(idOf), ...(out.type === 'states' ? ['start', 'any'] : [])].filter(Boolean); if (out.type === 'sequence') throw new Refused('In a sequence the code says where a message stands.'); delete out.layout; if (q.layout !== null) { const at = layoutOf(q.layout, ids); if (!at) throw new Refused('There are no places in it for the parts of this drawing.'); out.layout = at; } }
  else if (q.what === 'order') { const who = partsOf(out), by = new Map(who.map(p => [idOf(p), p])), ids = list(q.order); if (out.type !== 'sequence') throw new Refused('Only who takes part in a sequence has an order.'); if (ids.length !== who.length || new Set(ids).size !== ids.length || !ids.every(id => by.has(id))) gone('Who takes part'); out.who = ids.map(id => by.get(id)); }
  else if (q.what === 'title') { if (!text(q.title)) throw new Refused('A drawing needs a title.'); put(out, ['title', 'about'], false); }
  else if (q.what === 'area') { const to = text(q.name, MOST.area), from = text(q.area, MOST.area), all = new Set([...list(out.areas), ...partsOf(out).map(p => isOne(p) ? p.area : '')].map(a => text(a, MOST.area)).filter(Boolean)); if (!to) throw new Refused('An area needs a name.'); if (!all.has(from)) gone('This area'); if (to !== from && all.has(to)) throw new Refused(`There is an area "${to}" already.`); if (Array.isArray(out.areas)) out.areas = out.areas.map(a => text(a, MOST.area) === from ? to : a); for (const p of partsOf(out)) if (isOne(p) && text(p.area, MOST.area) === from) p.area = to; }
  else if (q.what === 'part') { const p = partsOf(out).find(p => idOf(p) === q.id); if (!p) gone('This part'); if (!text(q.name)) throw new Refused('A part needs a name.'); const id = idOf(p); if (!text(p.name)) p.name = id; p.id = id; put(p, ['name', 'say'], marks); }
  else if (q.what === 'step') {
    const same = stepsOf(out).filter(s => isOne(s) && String(s.from) === q.from && String(s.to) === q.to && text(s.say, MOST.say) === text(isOne(q.seen) ? q.seen.say : '', MOST.say)), s = same[q.nth]; if (!s || same.length !== q.of) gone('This step');
    /* The answer of a step in a flow and the condition of a message belong to the code. In states and sketches they are only words. */
    const free = /^(states|sketch)$/.test(out.type); if (!text(q.say) && !(free ? text(q.when) : s.when !== undefined)) throw new Refused('A step needs words.'); const say = text(q.say, MOST.say);
    if (out.type === 'sketch') for (const r of list(out.refused)) if (isOne(r) && r.from === s.from && r.to === s.to && text(r.say, MOST.say) === text(s.say, MOST.say)) r.say = say; put(s, free ? ['say', 'when'] : ['say'], marks);
  } else throw new Refused('That cannot be changed by hand.'); return out;
}
/* A sketch as it is after a change by hand, all of it at once: `q.now` is what it should be and `q.seen` what the page had, both in the form of the file.
   When the file has something else by now, from an AI or another page, nothing is written. It has to pass the same check as a sketch from an AI.
   A step that was refused as a flow keeps that mark with other words, and when it is removed and drawn again: `i` says which step of `seen` it was. */
function whole(raw, q) {
  if (raw.type !== 'sketch') throw new Refused('Only a sketch can be changed as a whole. What a flow says is proven by the code.'); if (!isOne(q.now) || !isOne(q.seen)) throw new Refused('It does not say what the sketch should be.');
  const K = require('./sketches.js'), read = v => K.check({...v, type: 'sketch', refused: undefined}), form = d => JSON.stringify(K.plain(d)), places = (v, d) => layoutOf(v.layout, d.parts.map(p => p.id)), had = read(raw), saw = read(q.seen), want = read({title: q.now.title, about: q.now.about, areas: q.now.areas, parts: q.now.parts, steps: q.now.steps});
  if (had.problems.length) throw new Refused(`This sketch has something to repair in its file first: ${had.problems[0]}.`); if (form(had) !== form(saw) || JSON.stringify(sorted(places(raw, had))) !== JSON.stringify(sorted(places(q.seen, saw)))) throw new Refused('This sketch is different in the file by now. Nothing was written. Reload the page to see it as it is.'); if (want.problems.length) throw new Refused(`This cannot be drawn: ${want.problems[0]}.`);
  const marks = list(raw.refused).filter(isOne).map(r => ({...r})), is = (r, s) => r.from === s.from && r.to === s.to && text(r.say, MOST.say) === s.say, free = new Set(marks); list(q.now.steps).forEach((s, i) => { const old = isOne(s) && Number.isInteger(s.i) && had.steps[s.i], now = want.steps[i]; if (!old || old.from !== now.from || old.to !== now.to) return; const r = [...free].find(r => is(r, old)); if (r) { free.delete(r); r.say = now.say; } });
  const out = {...K.plain(want)}, at = places(q.now, want); if (marks.length) out.refused = marks; if (at) out.layout = at; return out;
}
const sorted = v => v && Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1);
/* From the page into the file. `D` is diagrams.js or a stand-in for it. */
function save(root, dir, q, D) { const f = typeof q.key === 'string' && D.readFiles(root, dir).get(q.key); if (!f || f.no) throw new Refused(f ? `${f.file}: ${f.no}` : 'The file of this drawing is gone.'); const now = change(f.raw, q); if (q.what === 'whole') inside(D.readFiles(root, dir), q.key, f, now); D.putFile(root, dir, f.file.split('/').pop(), now); return f.file; }
/* A part can open into another sketch: that one has to be there, and never holds this one. What was wrong before this change does not stand in its way. */
function inside(files, key, f, raw) { const K = require('./sketches.js'), was = K.shelf(files)(key).problems, bad = K.shelf(new Map(files).set(key, {...f, raw}))(key).problems.find(p => !was.includes(p)); if (bad) throw new Refused(`This cannot be drawn: ${bad}.`); }
/* A place is one line in the file, so that a change of one box is one line in git. */
const print = v => JSON.stringify(v, null, 2).replace(/\[\n\s*(-?[\d.]+),\n\s*(-?[\d.]+)\n\s*\]/g, '[$1, $2]') + '\n';
module.exports = {seen, kept, carry, told, change, save, print, Refused};
