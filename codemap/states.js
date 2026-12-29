'use strict';
/* Drawn state machines: which states something can be in, and what moves it from one to the next. Each is a file in .overfly/diagrams with
   "type": "states". What the code says comes from machines.js; here a drawing is held against it. A change is only drawn when a line of code
   makes it and the code makes sure of what the state was before. After the check a drawing has the form of a flow: the states are its parts
   and the changes its steps, so that a flow can hold one, and the page opens both in the same way. */
const MOSTSTATES = 24, MOSTCHANGES = 60, FIRST = 'start', ANY = 'any', HOW = {sets: s => 'sets it to ' + s, allows: s => `allows ${s} next`, rule: s => 'goes to ' + s, gives: s => 'gives ' + s, start: s => 'starts as ' + s};
const RULES = `A state machine shows which states something can be in, such as an order, and what moves it from one to the next. The states and the changes
come from the code. A change that the code does not prove is refused and not drawn. Never bend one only to get it accepted: leave it out, and
tell the user what is missing and why.

title    What it is about, such as "The life of an order".
about    One or two sentences more. May be left out.
of       The values in the code, as find_states gives them: an enum, a type, or the field that holds texts ("src/order.ts#Status").
holds    The field that keeps the state, such as "status". Only needed when several fields hold these values.
states   "id" is a short word for the changes, "name" is for people, "say" is one line on what it means. "code" is the value in the code, such
         as "PAID"; it can be left out when it is the same as the id. Three to nine read best.
changes  "from" and "to" are ids of states, "say" is what makes it happen, in a few words. "when" is
         a short condition, only where it decides between two ways, such as "No money left". What proves a change:
         - a line that sets the new state, where the code has made sure of the old one: an if, a switch, a check that throws, the WHERE of an update
         - a table or a library that says what may follow, such as a list of allowed changes, XState, AASM or Spring Statemachine
         "from": "start" is for what a new one begins as. "from": "any" is for a line that sets the state without looking at what it was before;
         then no single state may be named. "at" (the function) and "line" say which place is meant, when there are several. Without them all
         places that make this change stand for it. Read the line, and say what it really does.`;
const text = (v, most = 400) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '', many = v => v === undefined || v === null || v === '' ? [] : Array.isArray(v) ? v : [v], low = s => s.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
const spot = x => `${x.path}:${x.line}`, words = s => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase(), upper = s => s.charAt(0).toUpperCase() + s.slice(1), plainId = s => s.replace(/~\d+$/, ''), nameIn = id => id.includes('#') ? plainId(id.slice(id.indexOf('#') + 1)) : '';
/* A line that does not look at what the state was: from anywhere. */
const open = (m, x) => !ruled(m, x) && (!x.from || x.from[0] !== FIRST && m.states.every(s => s.name === x.to || x.from.includes(s.name)));
/* It does not look either, but the code has a list of what is allowed, and that list says it for this new state. */
const ruled = (m, x) => x.how !== 'allows' && (!x.from || x.from[0] !== FIRST && m.states.every(s => s.name === x.to || x.from.includes(s.name))) && m.moves.some(y => y.how === 'allows' && y.to === x.to), before = (m, x) => ruled(m, x) ? [] : x.from || [];
const begins = x => !!x.from && x.from[0] === FIRST;

/* The state machine of the code that a name stands for. */
function machine(data, ref) {
  const all = data.machines || [], t = ref.trim().replace(/^table\s+/i, ''), by = [m => m.id === ref, m => `${m.path}#${m.name}` === t, m => m.name === t, m => ('/' + m.path + '#' + m.name).endsWith('/' + t), m => low(m.name) === low(t.split(/[#.]/).pop())]; for (const test of by) { const l = all.filter(test); if (l.length === 1) return l[0]; if (l.length > 1) return {no: `"${ref}" can be ${l.length} things: ${l.slice(0, 6).map(m => `${m.path}#${m.name}`).join(', ')}`}; }
  const near = all.filter(m => low(m.name).includes(low(t)) || low(t).includes(low(m.name))).slice(0, 4); return {no: `no state called "${ref}" is changed anywhere in the code${near.length ? '. Did you mean ' + near.map(m => `${m.path}#${m.name}`).join(' or ') + '?' : ''}`};
}
/* The value that a word stands for: as it is written in the code, or as people write it. */
function valueOf(m, ref) { const t = ref.replace(/^['":]|['"]$/g, ''), last = t.split(/\.|::/).pop(); for (const test of [s => s.name === t, s => s.value === t, s => s.name === last, s => low(s.name) === low(last)]) { const l = m.states.filter(test); if (l.length === 1) return l[0]; } return null; }
/* The function that a line is in: that is what opens inside a state. */
function owner(F, id) { let n = F.byId.get(id), top = n; while (n && !/function|method/.test(n.kind)) { n = n.parent && F.byId.get(n.parent); if (n && /file|folder|project/.test(n.kind)) n = null; } return (n || top || {id}).id; }
/* A loose line has its number for a name, and that is no news when it only moved. */
const home = id => String(id).replace(/#L\d+$/, '');
const placed = (F, x) => `${spot(x)}, in ${(s => /^L\d+$/.test(s) ? 'a list or a value of its own' : s)(nameIn(owner(F, x.at))) || x.path}`;

function check(d, data, F) {
  const problems = [], notes = [], bad = s => problems.push(s), out = {type: 'states', title: text(d.title, 120), about: text(d.about), areas: [], parts: [], steps: [], refused: [], left: [], problems, notes, deep: 1};
  if (!out.title) { bad('it has no "title"'); out.title = 'States without a name'; } const ref = text(d.of, 300); out.of = ref; if (!ref) { bad('it does not say in "of" which values of the code it is about'); return out; } const m = machine(data, ref); if (m.no) { bad(m.no); return out; }
  if (!many(d.states).length) bad('it has no "states"'); if (!many(d.changes).length) bad('it has no "changes"'); if (many(d.states).length > MOSTSTATES) bad(`it has ${d.states.length} states; more than ${MOSTSTATES} cannot be read`); if (many(d.changes).length > MOSTCHANGES) bad(`it has ${d.changes.length} changes; more than ${MOSTCHANGES} cannot be read`);
  out.of = `${m.path}#${m.name}`; out.code = {path: m.path, line: m.line, name: m.name}; const fields = [...new Set(m.moves.filter(x => x.how === 'sets' && x.holder).map(x => x.holder))], holds = low(text(d.holds, 60)); if (holds) { out.holds = text(d.holds, 60); if (!fields.includes(holds)) bad(`no field "${d.holds}" gets these values. Fields: ${fields.join(', ') || 'none'}`); } else if (fields.length > 1) notes.push(`these values are kept in several fields (${fields.slice(0, 6).join(', ')}). Say in "holds" which one is meant, unless they are all the same thing`);
  const moves = m.moves.filter(x => !holds || !x.holder || x.holder === holds || begins(x) && low(x.holder).endsWith(holds)), states = new Map(), used = new Map();
  for (const [i, s] of many(d.states).slice(0, MOSTSTATES).entries()) {
    if (!s || typeof s !== 'object') { bad(`state ${i + 1} is not an object`); continue; } const id = text(s.id, 60) || text(s.name, 60), own = `state "${id || i + 1}"`; if (!id) { bad(own + ' has no "id"'); continue; } if (id === FIRST || id === ANY) { bad(`${own}: "${id}" is only for "from" of a change`); continue; } if (states.has(id)) { bad(`two states have the id "${id}"`); continue; }
    const code = text(typeof s.code === 'string' ? s.code : '', 200) || id, v = valueOf(m, code), q = {id, name: text(s.name, 60) || id, say: text(s.say, 200), area: '', kind: 'state', system: '', ids: [], tables: [], gone: []}; states.set(id, q); out.parts.push(q); if (!v) { bad(`${own}: "${code}" is not one of the values of ${m.name}: ${m.states.slice(0, 20).map(x => x.name).join(', ')}`); q.gone.push(code); continue; }
    if (used.has(v.name)) { bad(`${own} and state "${used.get(v.name)}" are the same value, ${v.name}`); continue; } used.set(v.name, id); q.state = v.name; q.line = v.line; q.path = m.path; q.last = !moves.some(x => !begins(x) && !open(m, x) && before(m, x).includes(v.name) && x.to !== v.name);
    if (!moves.some(x => x.to === v.name)) notes.push(`no line was found that sets ${v.name}`);
  }
  const shown = new Set(), extra = id => { if (!states.has(id)) { const q = {id, name: id === FIRST ? 'Start' : 'Any state', say: '', area: '', kind: id, system: '', ids: [], tables: [], gone: []}; states.set(id, q); out.parts.push(q); } };
  for (const [i, s] of many(d.changes).slice(0, MOSTCHANGES).entries()) {
    const no = `change ${i + 1}`; if (!s || typeof s !== 'object') { bad(no + ' is not an object'); continue; } const say = text(s.say, 200), when = text(s.when, 40), from = String(s.from), to = String(s.to), known = x => states.has(x) && !/^(start|any)$/.test(x); if (!known(to) || !known(from) && from !== FIRST && from !== ANY) { bad(`${no} names "${text(known(to) ? from : to, 60)}", which is no state. States: ${[...states.values()].filter(q => q.kind === 'state').map(q => q.id).join(', ')}`); continue; } if (!say) bad(no + ' has no "say"');
    const a = states.get(from), b = states.get(to), t = {from, to, ...(when ? {when} : {}), say}, refuse = why => { out.refused.push({...t, no: i + 1, why}); bad(`${no}, "${say}", is not proven by the code: ${why}`); }, lost = [a, b].find(q => q && q.kind === 'state' && !q.state); if (lost) { refuse(`the code no longer knows the state "${lost.id}"`); continue; }
    const proof = s.proof && typeof s.proof === 'object' ? s.proof : null; let at = null; if (s.at !== undefined) { const f = F.find(text(String(s.at), 300)); if (f.no) { refuse(f.no); continue; } at = new Set(F.all(f.id)); }
    const into = moves.filter(x => x.to === b.state), here = into.filter(x => (!at || at.has(x.at)) && (!Number.isInteger(s.line) || x.line === s.line)), fits = x => from === FIRST ? begins(x) : from === ANY ? !begins(x) && open(m, x) : !begins(x) && before(m, x).includes(a.state); let list = here.filter(fits);
    if (!list.length) { const other = into.filter(fits), free = into.filter(x => !begins(x) && open(m, x)), told = into.filter(x => !begins(x) && !open(m, x)); refuse(!into.length ? `no line was found that sets ${b.state}` : (at || s.line) && other.length ? `not at that place, but at ${other.slice(0, 4).map(x => placed(F, x)).join('; ')}`
      : from === FIRST ? `nothing begins as ${b.state}. It is set later, at ${into.slice(0, 3).map(x => placed(F, x)).join('; ')}` : from === ANY ? into.some(x => ruled(m, x)) ? `there is a list of what may become ${b.state}: ${[...new Set(told.flatMap(x => before(m, x)))].join(', ')}, at ${spot(told.find(x => x.how === 'allows'))}. Name those states` : told.length ? `each line that sets ${b.state} first looks at what it was: ${told.slice(0, 4).map(x => `${before(m, x).join(' or ')} at ${spot(x)}`).join('; ')}` : `only a new one gets ${b.state}, at ${spot(into[0])}`
      : free.length ? `${placed(F, free[0])}, sets ${b.state}, but nothing there makes sure that it was ${a.state} before. Use "from": "any" if that is what the code does${told.length ? `. It does come from ${[...new Set(told.flatMap(x => before(m, x)))].slice(0, 5).join(', ')}` : ''}` : told.length ? `${b.state} only comes from ${[...new Set(told.flatMap(x => before(m, x)))].slice(0, 6).join(', ')}, at ${told.filter(x => x.from).slice(0, 3).map(spot).join('; ')}` : `only a new one gets ${b.state}, at ${spot(into[0])}`); continue; }
    /* One line that does it is better proof than a list that allows it, and that is better than nothing. */
    const near = x => proof ? (home(x.at) === home(proof.at) ? 0 : 1e6) + (F.text(x.at, x.line) === proof.text ? 0 : 1e5) + Math.abs(x.line - proof.line) : (x.how === 'allows' ? 1 : 0) * 1e3 + (x.from ? x.from.length : 0); list = [...list].sort((x, y) => near(x) - near(y)); const x = list[0], line = F.text(x.at, x.line);
    const does = list.filter(y => y.how !== 'allows'); if (does.length > 1 && !proof && new Set(does.map(y => owner(F, y.at))).size > 1) notes.push(`${no}: ${does.length} places do this: ${does.slice(0, 5).map(y => placed(F, y)).join('; ')}${does.length > 5 ? ' and more' : ''}. The words have to fit all of them, or say with "at" and "line" which one is meant`);
    if (from === FIRST || from === ANY) extra(from); Object.assign(t, {how: 'change', does: HOW[x.how](x.to), at: x.at, path: x.path, line: x.line, goal: x.at, detail: '', via: [], text: line}); if (x.lines && x.lines.length) t.lines = x.lines; if (x.event) t.event = x.event; if (x.when) t.only = x.when; if (at || Number.isInteger(s.line)) t.meant = true;
    if (x.how === 'allows') { const set = into.filter(y => ruled(m, y)); if (set.length) t.done = set.slice(0, 12).map(y => ({at: y.at, path: y.path, line: y.line})); }
    if (list.length > 1) t.places = list.slice(1, 12).map(y => ({at: y.at, path: y.path, line: y.line})); for (const y of list) shown.add(y);
    if (proof) { if (home(proof.at) !== home(x.at)) t.changed = `${proof.at} does not do this any more, ${x.at} does`; else if (typeof proof.text === 'string' && proof.text !== line) t.changed = `line ${x.line} was: ${text(proof.text, 160)}`; if (t.changed) notes.push(`the code of ${no} has changed since this was saved. ${t.changed}`); } out.steps.push(t);
  }
  /* What is inside a state: the functions that lead into it and those that lead on from it. */
  for (const q of out.parts) if (q.state) { const ids = [...new Set(moves.filter(x => x.to === q.state || !begins(x) && !open(m, x) && before(m, x).includes(q.state)).map(x => owner(F, x.at)))].filter(id => F.byId.has(id)); q.ids = ids.filter(id => !ids.some(o => o !== id && F.all(o).includes(id))).slice(0, 24); q.first = moves.some(x => begins(x) && x.to === q.state); }
  /* What the code does as well, and the drawing does not show. */
  const pair = new Set(out.steps.map(s => s.from + '\0' + s.to)), seen = new Set(); for (const x of moves) { if (shown.has(x) || begins(x)) continue; const to = used.get(x.to); for (const v of open(m, x) ? [ANY] : before(m, x)) { const from = v === ANY ? ANY : used.get(v), k = v + '\0' + x.to; if (v === x.to || seen.has(k) || from && to && pair.has(from + '\0' + to)) continue; seen.add(k); out.left.push({from: from ? states.has(from) && from !== ANY ? states.get(from).name : 'Any state' : v, to: to ? states.get(to).name : x.to, at: x.at, path: x.path, line: x.line}); } }
  const unseen = m.states.filter(s => !used.has(s.name)); if (unseen.length) notes.push(`not in the drawing: ${unseen.slice(0, 12).map(s => s.name).join(', ')}`); if (out.left.length) notes.push(`the code has ${out.left.length} more change${out.left.length > 1 ? 's' : ''}: ${out.left.slice(0, 12).map(x => `${x.from} > ${x.to} at ${spot(x)}`).join('; ')}${out.left.length > 12 ? ' and more' : ''}`);
  const idle = out.parts.filter(q => q.kind === 'state' && !out.steps.some(s => s.from === q.id || s.to === q.id)); if (idle.length && out.steps.length) notes.push(`no change uses ${idle.map(q => '"' + q.id + '"').join(', ')}`); out.all = out.parts.length; return out;
}
/* The drawing as it is kept in its file. */
function plain(d, kept) { return kept({type: 'states', title: d.title, about: d.about, of: d.of, holds: d.holds, states: d.parts.filter(p => p.kind === 'state').map(p => kept({id: p.id, name: p.name, say: p.say, code: p.state === p.id ? '' : p.state || p.gone[0]})), changes: d.steps.map(s => kept({from: s.from, to: s.to, when: s.when, say: s.say, at: s.meant ? s.at : '', line: s.meant ? s.line : undefined, proof: {at: s.at, line: s.line, text: s.text}}))}); }
const proves = s => `${s.path}:${s.line}  ${s.does}${s.done ? ', and it is set at ' + s.done.map(spot).join(', ') : ''}${s.lines ? `, checked at line ${s.lines.join(' and ')}` : ''}${s.event ? `, on ${s.event}` : ''}${s.only ? `, only if ${s.only.join(' and ')}` : ''}${s.places ? `. Also at ${s.places.map(spot).join(', ')}` : ''}`;

/* For an AI: which state machines there are, or all that is known about one, with a first draft that only needs better words. */
const known = m => m.moves.filter(x => !begins(x) && !open(m, x) && !ruled(m, x)).length;
function list(data) { const all = (data.machines || []).filter(m => m.moves.some(x => !begins(x))), good = all.filter(known), rest = all.filter(m => !known(m)), row = m => `  ${m.path}#${m.name}  ${m.states.length} states (${m.states.slice(0, 6).map(s => s.name).join(', ')}${m.states.length > 6 ? ', ...' : ''}), ${m.moves.length} places`; return [good.length ? 'What it was before is known for some or all changes:' : 'Nothing in this project changes a state in a way that says what it was before.', ...good.slice(0, 40).map(row), ...(rest.length ? ['', 'Values that are set without looking at what they were, so these may be no state machines:', ...rest.slice(0, 20).map(row), ...(rest.length > 20 ? [`  ... and ${rest.length - 20} more`] : [])] : [])].join('\n'); }
function draft(m, F) {
  const key = s => words(s).replace(/ /g, '-'), changes = new Map(), on = new Set(); for (const x of m.moves) for (const v of begins(x) ? [FIRST] : open(m, x) ? [ANY] : before(m, x)) { if (v === x.to) continue; const k = v + '\0' + x.to, own = owner(F, x.at), fn = nameIn(own).split('.').pop().replace(/^#/, ''), n = {from: /^(start|any)$/.test(v) ? v : key(v), to: key(x.to), say: x.event ? upper(words(x.event)) : v === FIRST ? 'Begins' : /^L\d/.test(fn) || x.how === 'allows' ? 'Allowed to go on' : upper(words(fn))}; if (!changes.has(k)) changes.set(k, n); on.add(x.to); if (v !== FIRST && v !== ANY) on.add(v); }
  return {title: upper(words(m.name)), of: `${m.path}#${m.name}`, states: m.states.filter(s => on.has(s.name)).slice(0, MOSTSTATES).map(s => ({id: key(s.name), name: upper(words(s.name)), code: s.name})), changes: [...changes.values()].slice(0, MOSTCHANGES)};
}
function detail(m, F) {
  const out = [`${m.name}, ${m.path}:${m.line}`, `Values: ${m.states.map(s => s.name + (s.value ? ` ("${s.value}")` : '')).join(', ')}`, '', 'Where it changes:']; for (const x of m.moves.slice(0, 120)) out.push(`  ${begins(x) ? 'start' : open(m, x) ? 'any' : ruled(m, x) ? 'as the list allows' : x.from.join(' or ')} > ${x.to}  ${spot(x)}  ${owner(F, x.at)}${x.holder ? `  field ${x.holder}` : ''}${x.lines && x.lines.length ? `, checked at line ${x.lines.join(', ')}` : ''}${x.event ? `, on ${x.event}` : ''}${x.when ? `, only if ${x.when.join(' and ')}` : ''}\n      ${F.text(x.at, x.line).slice(0, 160)}`); if (m.moves.length > 120) out.push(`  ... and ${m.moves.length - 120} more`);
  return out.join('\n') + '\n\nA first draft for save_states. Read the lines and give it better words:\n' + JSON.stringify(draft(m, F), null, 1);
}
module.exports = {check, plain, proves, list, detail, draft, machine, RULES};
