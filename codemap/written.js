'use strict';
/* Written answers and guided stories. An answer is one page of text to a question about the code. A story walks over the map, stop by stop. Both are
   words, and words cannot be proven the way a step of a flow can: Overfly can hold a claim such as "place calls charge" against the code, but not a
   sentence. So it never says that a sentence is proven. Under each sentence stands what Overfly itself found, in its own words and with the line,
   and a sentence that nothing in the code stands behind has to say so. A claim that does not hold is refused, and then nothing is saved.
   They are kept in .overfly/answers and .overfly/stories, and looked up in the code again each time they are read. */
const path = require('path'), D = require('./diagrams.js');
const DIRS = {answer: path.join('.overfly', 'answers'), story: path.join('.overfly', 'stories')}, HOME = {answer: '.overfly/answers', story: '.overfly/stories'}, MANY = {answer: 'answers', story: 'stories'};
const MOST = {sections: 6, points: 24, stops: 20, proof: 6}, KEY = /^[a-z0-9][a-z0-9-]{0,59}$/;

const PROOF = `proof     A list of what in the code stands behind the sentence. Overfly looks up each one, and shows what it found under the sentence, in its own
          words. When one does not hold, nothing is saved. There are five kinds:
          {"from": A, "to": B}  the code of A leads to B: a call that Overfly followed, at once or over functions in between, or a table or system
              that A uses. "at" and "line" pick the call that is meant, "does" what is done with a table: reads, writes or deletes. A or B is a
              file, a function, "table orders", or something outside as get_links names it, such as request "Stripe". A can also be what sets the
              code off: endpoint "POST /orders", command, schedule, person and so on.
          {"code": A, "line": 12, "shows": "total > 500"}  this line of A has this piece of code in it. For a condition, a number, an error.
          {"code": A, "holds": ["place", "refund"]}  these are inside A, a folder, file or class.
          {"code": A, "used_by": [B, C]}  only these lead to A, and nothing else that Overfly found. For words such as "only" and "nowhere else".
              With "does", only what reads, writes or deletes a table counts.
          {"flow": "place-order", "step": 3}  this step of a saved flow, sequence or states.
unproven  Why the code does not show what the sentence says. Needed when there is no "proof": for a reason why, an intention, what happens in
          another system, or a guess. The sentence then says "not proven" in the page. It can stand next to "proof" when only a part is shown;
          better is a sentence for each. Never give a proof that is only near the subject to get rid of "unproven".`;
const RULES = `Overfly can tell that a claim in "proof" holds. It cannot tell that your sentence says the same, and the page tells the reader so. That part is
yours: write only what the proof shows, read the code first, and put the rest under "unproven". Code shows what happens, seldom why.
Names of code go between backticks. They become links, and a name that is nowhere in the code is refused.

${PROOF}`;
const ANSWER = `An answer is one page that someone reads next to the map. The answer comes first, then what stands behind it.

question  The question, as the user would ask it.
answer    The answer in one to three sentences: "say", with "proof" or "unproven".
sections  Two to four read best. Each has a "title" and "points", and each point is one sentence or two, with its own "proof" or "unproven".
scope     What the answer is about and what it leaves out. May be left out.

${RULES}`;
const STORY = `A story shows someone round the code, one stop after the other. The map goes to each stop, and the words stand beside it. Good for "how does this
project work" and "follow one order through the code". Let each stop follow from the one before.

title     What the story tells, in one short sentence.
about     One or two sentences more. May be left out.
stops     Four to nine read best. "title" is a few words, "say" is one to three sentences on what one sees there, with "proof" or "unproven".
          The map goes to the first proof. "place" is for another spot, {"code": A, "line": 12}, and is needed when there is no proof.

${RULES}`;
const GUIDE = `
Written answers and guided stories

Your AI can write them with the same tools. By hand, an answer is a JSON file ${HOME.answer}/<name>.json:

{
  "type": "answer",
  "question": "When is an order refused?",
  "answer": {"say": "When the cart is empty.", "proof": [{"code": "src/orders.ts#place", "line": 12, "shows": "cart.length === 0"}]},
  "sections": [{"title": "What happens then", "points": [
    {"say": "\`place\` stops before anything is paid.", "proof": [{"code": "src/orders.ts#place", "line": 12, "shows": "throw"}]},
    {"say": "This keeps empty orders out of the reports.", "unproven": "The code does not say why it is done"}]}]
}

${ANSWER}

A story is a JSON file ${HOME.story}/<name>.json:

{
  "type": "story",
  "title": "From the cart to the row in the database",
  "stops": [
    {"title": "The request", "say": "\`place\` takes the cart in.", "proof": [{"from": "endpoint \\"POST /orders\\"", "to": "src/orders.ts#place"}]},
    {"title": "The row", "say": "The order is written.", "proof": [{"from": "src/orders.ts#place", "to": "table orders", "does": "writes"}]}]
}

${STORY.split('\n\n').slice(0, 2).join('\n\n')}

--check-diagrams looks these up as well. To see them: overfly <folder> --answer "<question or name>", --story "<title or name>"
`;

const text = (v, most = 600) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '', many = v => v === undefined || v === null || v === '' ? [] : Array.isArray(v) ? v : [v], object = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
const bare = id => D.nameIt(id).split('#').pop(), calls = l => /^(calls|next)$/.test(l.op || l.kind) ? 'calls' : l.op || l.kind, squeeze = s => s.replace(/\s+/g, ''), list1 = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || '';
const KINDS = new RegExp(`^(${[...D.OUT, ...D.ENTER].join('|')})(?:\\s+"([^"]+)"|\\s+(\\S.*))?$`), TESTS = /(^|\/)(tests?|specs?|__tests__|e2e)\/|(^|\/)test_[^/]*$|[._-](test|spec)\.\w+$|Tests?\.\w+$/;
/* A comment tells what someone thought, not what the code does. */
const isNote = (s, language) => /^(\/\/|\/\*|\*(\s|\/|$)|--\s|<!--|"""|''')/.test(s) || /^#(?!\[|!\[)/.test(s) && /^(python|ruby|php|yaml|shell)$/.test(language || 'python');

/* What one claim comes to. Gives {says, at, line, text} in Overfly's own words, or {no} with the reason. `flows` are the drawings, already checked. */
function look(raw, F, flows) {
  const p = object(raw); if (!p) return {no: 'it is not an object'}; const line = Number.isInteger(p.line) && p.line > 0 ? p.line : 0, was = typeof p.text === 'string' ? p.text : typeof p.goal === 'string' ? '' : null, does = text(p.does, 20);
  if (does && !/^(reads|writes|deletes)$/.test(does)) return {no: `"does" is reads, writes or deletes, not "${does}"`}; const fits = l => !does || (l.op || '').includes(does);
  if (p.flow !== undefined) {
    const key = text(p.flow, 60), d = flows.find(d => d.key === key), step = Number.isInteger(p.step) ? p.step : 0; if (!d) return {no: `there is no flow "${key}"${flows.length ? '. There are: ' + flows.map(d => d.key).slice(0, 12).join(', ') : ''}`}; if (d.problems.length) return {no: `the flow "${key}" has something to repair first: ${d.problems[0]}`};
    if (!p.step) return {kind: 'flow', flow: key, step: 0, says: `the flow "${d.title}", in which the code proves each step`}; const tell = s => `${s.from} -> ${s.to}: ${s.say || s.when}`, same = was === null ? -1 : d.steps.findIndex(s => tell(s) === was), s = was === null ? d.steps[step - 1] : d.steps[same];
    if (!s) return {no: was === null ? `the flow "${key}" has ${d.steps.length} steps, and no step ${step}` : `step ${step} of the flow "${key}" is gone: ${text(was, 120)}`}; const no = d.steps.indexOf(s) + 1; return {kind: 'flow', flow: key, step: no, text: tell(s), says: `step ${no} of "${d.title}": ${s.say || s.when}`};
  }
  if (p.from !== undefined || p.to !== undefined) return leads();
  const f = place(F, p.code); if (f.no) return f; const S = new Set(f.table ? [f.id] : F.all(f.id)), n = F.byId.get(f.id);
  if (p.holds !== undefined) {
    const names = many(p.holds).map(h => text(h, 300)).filter(Boolean), kids = [...S].map(id => F.byId.get(id)).filter(n => n && n.id !== f.id && !/#L\d+/.test(n.id)), fields = f.table ? (f.table.fields || []).map(x => x.name || x) : []; if (!names.length) return {no: '"holds" names nothing'};
    const lost = names.filter(h => f.table ? !fields.includes(h) : !kids.some(k => k.name === h || k.id === h || (k.id.split('#')[1] || '') === h || k.path === h)); if (lost.length) return {no: `${list1(lost.map(s => `"${s}"`))} ${lost.length > 1 ? 'are' : 'is'} not in ${D.nameIt(f.id)}`};
    return {kind: 'holds', at: f.table ? f.table.path || '' : f.id, line: f.table ? f.table.line || 0 : 0, says: `${short(f.id)} has ${list1(names.map(short))} in it`};
  }
  if (p.used_by !== undefined) return only();
  /* A line, with the piece of code that is meant. That piece has to be named, so that whoever writes has read the line. */
  if (f.table || !n.path || !F.sources[n.path]) return {no: `${D.nameIt(f.id)} has no lines. A claim about it needs "holds", "used_by", or "from" and "to"`}; if (!line) return {no: 'it needs a "line" with "shows", or "holds", or "used_by"'};
  const r = n.range || {startLine: 1, endLine: Infinity}, rows = F.sources[n.path].split('\n'), end = Math.min(r.endLine, rows.length), row = i => (rows[i - 1] || '').trim(), shows = text(p.shows, 200); if (was === null && (line < r.startLine || line > end)) return {no: `line ${line} is not in ${short(f.id)}, which is line ${r.startLine} to ${end}`};
  if (squeeze(shows).length < 2 || !/[\p{L}\p{N}]/u.test(shows)) return {no: 'it needs "shows": the piece of code on that line that says it'}; const has = i => squeeze(row(i)).includes(squeeze(shows)), all = []; for (let i = r.startLine; i <= end; i++) if (has(i)) all.push(i);
  const same = was === null ? [] : all.filter(i => row(i).slice(0, 300) === was), at = (was === null ? has(line) ? [line] : [] : same.length ? same : all.length === 1 ? all : []).sort((a, b) => Math.abs(a - line) - Math.abs(b - line))[0];
  if (!at) return {no: was === null ? `line ${line} of ${n.path} does not have "${shows}". It says: ${row(line).slice(0, 160) || 'nothing'}${all.length ? `. It is on line ${all.slice(0, 5).join(', ')}` : ''}` : `"${shows}" is no longer where it was in ${short(f.id)}`};
  const note = isNote(row(at), n.language); return {kind: 'line', at: f.id, line: at, text: row(at).slice(0, 300), ...(note ? {note} : {}), ...(was !== null && was !== row(at).slice(0, 300) ? {changed: was} : {}), says: note ? 'a comment says' : `${n.kind === 'file' ? short(f.id) : bare(f.id)} has the line`};

  function leads() {
    const kind = text(p.from).match(KINDS); if (kind && D.ENTER.includes(kind[1])) {
      const to = place(F, p.to); if (to.no) return to; if (to.table) return {no: 'a table is not set off by anything. Name the code'}; const want = kind[2] || kind[3] || '', all = F.comesIn(kind[1], F.all(to.id)), hit = all.filter(([, e]) => !want || e.detail === want || e.system === want), [id, e] = (was === null ? hit.find(([id, e]) => !line || (e.line || startOf(id)) === line) : hit.find(([id, e]) => F.text(id, e.line) === was) || hit[0]) || [];
      if (!id) return {no: `${short(to.id)} does not answer to ${text(p.from)}${all.length ? `. It does to: ${[...new Set(all.map(([, e]) => `${kind[1]} "${e.detail || e.system}"`))].slice(0, 6).join(', ')}` : ''}`}; return {kind: 'link', at: id, line: e.line || startOf(id), text: F.text(id, e.line), to: id, says: kind[1] === 'person' ? `${bare(id)} takes in what a person does: ${e.detail}` : `${bare(id)} answers to the ${kind[1]} ${e.detail || e.system}`};
    }
    const a = place(F, p.from), b = place(F, p.to, true); if (a.no || b.no) return {no: a.no || b.no}; if (a.table || !F.byId.has(a.id)) return {no: `${short(a.id)} sets nothing off by itself. Turn the claim round: which code reads it?`}; const S = new Set(F.all(a.id)), T = new Set(b.table || !F.byId.has(b.id) ? [b.id] : F.all(b.id)); if ([...S].some(x => T.has(x))) return {no: `${short(a.id)} and ${short(b.id)} hold the same code. Use "holds"`};
    const at = p.at === undefined ? null : place(F, p.at); if (at && at.no) { if (was === null) return at; } const o = {goal: typeof p.goal === 'string' ? p.goal : undefined}, last = w => w[w.length - 1].l; if (at && !at.no) o.at = at.id; if (line && was === null) o.line = line;
    let ways = D.waysTo(F, S, T, {...o, all: !!does || was !== null}).filter(w => fits(last(w))); if (!ways.length && was !== null) ways = D.waysTo(F, S, T, {all: true}).filter(w => fits(last(w))); if (!ways.length) return {no: D.waysTo(F, S, T, {...o, all: true}).length ? `${short(a.id)} leads to ${short(b.id)}, but nothing there ${does} it` : D.whyNot(F, S, T, o)};
    /* A claim that was kept stays with its line as long as that is there. The claim itself is asked again every time. */
    let w = ways[0], on = line && w[0].l.lines.includes(line) ? line : w[0].l.lines[0]; if (was !== null) { const near = ways.flatMap(w => w[0].l.lines.map(l => ({w, l}))).filter(x => F.text(x.w[0].id, x.l) === was).sort((x, y) => Math.abs(x.l - line) - Math.abs(y.l - line))[0]; if (near) { w = near.w; on = near.l; } }
    const l = last(w), id = w[0].id, via = w.slice(1).map(x => bare(x.id)), now = F.text(id, on); return {kind: 'link', at: id, line: on || startOf(id), text: now, to: l.to, goal: l.to, ...(was && was !== now ? {changed: was} : {}), says: via.length ? `${short(owner(id))} leads to ${goal(l)}, through ${list1(via)}` : `${short(owner(id))} ${calls(l)} ${goal(l)}`};
  }
  /* A link to a table can be known without a line. It is shown at the start of the function, and that is not a line that has to prove it later:
     such a claim is kept with "goal" and without "text". */
  function startOf(id) { return (F.byId.get(id).range || {}).startLine || 0; }
  function goal(l) { return /^kind /.test(l.to) ? short(l.to) + (l.detail && l.detail !== short(l.to) ? ' ' + l.detail : '') : short(l.to); }
  function owner(id) { let n = F.byId.get(id); while (n && /#L\d+/.test(n.id) && n.parent) n = F.byId.get(n.parent); return n ? n.id : id; }
  function only() {
    const said = many(p.used_by).map(r => place(F, r)), wrong = said.find(s => s.no); if (wrong) return wrong; if (!said.length) return {no: '"used_by" names nothing'}; const by = new Map(), guess = new Set();
    for (const [id, all] of F.out) if (!S.has(id)) for (const l of all) if (S.has(l.to) && fits(l) && !l.idle) { if (l.sure) by.set(owner(id), l); else guess.add(owner(id)); }
    for (const id of [...by.keys()]) guess.delete(id); const sets = said.map(s => new Set(F.all(s.id))), more = [...by.keys()].filter(id => !sets.some(s => s.has(id))), prod = more.filter(id => !TESTS.test(F.byId.get(id).path)), idle = said.find((s, i) => ![...by.keys()].some(id => sets[i].has(id)));
    if (prod.length) return {no: `these lead to ${short(f.id)} as well: ${prod.slice(0, 8).join(', ')}${prod.length > 8 ? ' and more' : ''}`}; if (idle) return {no: `${short(idle.id)} does not lead to it`}; const maybe = [...guess].filter(id => !sets.some(s => s.has(id)) && !TESTS.test(F.byId.get(id).path)); if (maybe.length) return {no: `there may be more: ${maybe.slice(0, 5).join(', ')} ${maybe.length > 1 ? 'have calls that look' : 'has a call that looks'} like it, which is only a best guess. So "only these" cannot be proven`};
    return {kind: 'only', at: f.table ? f.table.path || '' : f.id, line: f.table ? f.table.line || 0 : 0, says: `nothing else was found that ${does || 'leads to'} ${short(f.id)} than ${list1(said.map(s => short(s.id)))}${more.length ? ', apart from tests' : ''}`};
  }
}
const short = id => /^table /.test(id) ? 'the table ' + bare(id).replace(/^table /, '') : /^kind /.test(id) ? D.nameIt(id) : id.includes('#') ? bare(id) : id;
/* A piece of code, a table, or, where that can be, something outside. */
function place(F, ref, outside) {
  const s = text(ref, 300); if (!s) return {no: 'a name of code is missing'}; const k = outside && s.match(KINDS);
  if (k && D.OUT.includes(k[1])) { const there = [...F.systems.get(k[1]) || []], want = k[2] || k[3]; if (!there.length) return {no: `no ${k[1]} was found in the code of this project`}; if (want && !there.includes(want) || !want && there.length > 1) return {no: `${want ? `there is no ${k[1]} "${want}"` : `the code has more than one ${k[1]}`}. There ${there.length > 1 ? 'are' : 'is'}: ${there.map(t => `${k[1]} "${t}"`).join(', ')}`}; return {id: `kind ${k[1]} ${want || there[0]}`}; }
  const f = F.find(s); return f.no ? {no: f.no} : f;
}

/* One sentence or a few with what stands behind them. `broken` are claims that held once and do not any more. */
function told(raw, me, F, flows, bad, notes, fresh) {
  const s = object(raw), out = {say: '', proof: [], broken: [], names: {}}; if (!s) { bad(`${me} is not an object with "say"`); return out; } out.say = text(s.say); if (!out.say) bad(me + ' has no "say"'); if (typeof s.say === 'string' && s.say.replace(/\s+/g, ' ').trim().length > 600) bad(`${me} is longer than 600 letters. Make it two`);
  const why = text(s.unproven, 300); if (why) out.unproven = why; if (s.unproven !== undefined && why.length < 8) bad(`${me}: "unproven" has to say why the code does not show it`);
  if (many(s.proof).length > MOST.proof) bad(`${me} has more than ${MOST.proof} proofs. Split the sentence`);
  many(s.proof).slice(0, MOST.proof).forEach((p, i) => { const r = look(p, F, flows); if (r.no) { bad(`${me}, proof ${i + 1}, does not hold: ${r.no}`); out.broken.push({why: r.no}); return; } out.proof.push({...r, raw: claim(p)}); if (r.note) notes.push(`${me}, proof ${i + 1}, is a comment. That shows what someone wrote, not what the code does`); if (r.changed) notes.push(`${me}: line ${r.line} was: ${text(r.changed, 160)}`); });
  if (!many(s.proof).length && !why) bad(`${me} has no "proof". Name what in the code shows it, or say in "unproven" why the code does not`);
  /* The names in it. One that is nowhere in the code was made up, or is of something else. */
  for (const m of out.say.matchAll(/`([^`]+)`/g)) { const w = m[1], f = F.find(w.replace(/\(.*\)$/, '')); const near = f.id ? '' : out.proof.flatMap(p => [p.at, p.to, p.via]).find(id => id && F.byId.has(id) && id.includes('#') && bare(id) === w.replace(/\(.*\)$/, '')); if (near || f.id && !f.table) out.names[w] = near || f.id; else if (!why && !known(F, w)) bad(`${me} names \`${w}\`, which is nowhere in the code`); }
  if (fresh && out.proof.length && !why) { if (/\b(only|never|always|nowhere|no other|nothing else|every|all)\b/i.test(out.say) && !out.proof.some(p => /^(only|flow)$/.test(p.kind))) notes.push(`${me} says something about all of the code, and its proof is about single places. Use "used_by" if that is what you mean, or say less`); if (/\b(because|so that|in order to|probably|likely|should|meant to|to avoid|to prevent|for performance|for security)\b/i.test(out.say)) notes.push(`${me} gives a reason or a guess. Code shows what happens, seldom why. If it does not here, put that in a sentence of its own, with "unproven"`); }
  return out;
}
const claim = p => Object.fromEntries(['from', 'to', 'at', 'does', 'code', 'line', 'shows', 'holds', 'used_by', 'flow', 'step'].filter(k => p[k] !== undefined).map(k => [k, p[k]]));
function known(F, w) {
  const s = w.replace(/\(\s*\)$/, ''), last = s.split(/[.#/:]/).filter(Boolean).pop() || s, low = s.toLowerCase(); if (F.stored.some(e => [e.name, e.table, e.asName].some(x => x && x.toLowerCase() === low.replace(/^table /, '')))) return true; if ([...F.enters.values()].some(l => l.some(e => e.detail === s))) return true;
  const word = /^[\w$]+$/.test(last) ? new RegExp('(?<![\\w$])' + last.replace(/\$/g, '\\$') + '(?![\\w$])') : null; for (const p in F.sources) if (F.sources[p].includes(s) || /^[\w$.:#/]+$/.test(s) && word && word.test(F.sources[p])) return true; return false;
}

/* One answer or story, looked up in the code. `problems` have to be repaired, `notes` are to look at again. */
function check(raw, type, F, flows, fresh = false) {
  const problems = [], notes = [], bad = s => problems.push(s), say = (s, me) => told(s, me, F, flows, bad, notes, fresh), out = {type, title: text(type === 'answer' ? raw.question : raw.title, 160), problems, notes}; if (raw.type !== type) bad(`it is not marked with "type": "${type}"`);
  if (!out.title) { bad(`it has no "${type === 'answer' ? 'question' : 'title'}"`); out.title = 'Without a name'; }
  if (type === 'answer') {
    out.answer = say(raw.answer, 'the answer'); out.scope = text(raw.scope); const all = many(raw.sections), points = all.flatMap(s => many(object(s) && s.points)); if (all.length > MOST.sections) bad(`it has ${all.length} sections; more than ${MOST.sections} are no single page`); if (points.length > MOST.points) bad(`it has ${points.length} points; more than ${MOST.points} are no single page`);
    out.sections = all.slice(0, MOST.sections).map((s, i) => { const o = object(s) || {}, title = text(o.title, 100); if (!title) bad(`section ${i + 1} has no "title"`); if (!many(o.points).length) bad(`section ${i + 1} has no "points"`); return {title: title || 'Section ' + (i + 1), points: many(o.points).slice(0, MOST.points).map((p, j) => say(p, `section ${i + 1}, point ${j + 1}`))}; }); return out;
  }
  out.about = text(raw.about); const all = many(raw.stops); if (!all.length) bad('it has no "stops"'); if (all.length > MOST.stops) bad(`it has ${all.length} stops; more than ${MOST.stops} are too long a walk`);
  out.stops = all.slice(0, MOST.stops).map((s, i) => {
    const me = `stop ${i + 1}`, t = say(s, me), o = object(s) || {}; t.title = text(o.title, 80); if (!t.title) { bad(me + ' has no "title"'); t.title = 'Stop ' + (i + 1); }
    const p = object(o.place); if (p) { const f = place(F, p.code), n = f.id && F.byId.get(f.id); if (f.no) bad(`${me}: its place is not there. ${f.no}`); else if (f.table) t.place = {at: f.table.path || '', line: f.table.line || 0, code: text(p.code, 300)};
      else { let line = Number.isInteger(p.line) ? p.line : 0; const was = typeof p.text === 'string' ? p.text : null, r = n.range; if (line && r && was !== null && F.text(f.id, line) !== was) { let hit = 0; for (let j = r.startLine; j <= r.endLine; j++) if (F.text(f.id, j) === was && (!hit || Math.abs(j - line) < Math.abs(hit - line))) hit = j; line = hit; } if (line && was === null && r && (line < r.startLine || line > r.endLine)) bad(`${me}: line ${line} is not in ${short(f.id)}, which is line ${r.startLine} to ${r.endLine}`); t.place = {at: f.id, line, code: f.id, ...(line ? {text: F.text(f.id, line)} : {})}; } }
    else if (!t.proof.length && !t.broken.length) bad(`${me} needs a "place", because it has no proof to go to`); return t;
  }); return out;
}
/* Every sentence of one, with where it stands. */
const sentences = d => d.type === 'answer' ? [['The answer', d.answer], ...d.sections.flatMap((s, i) => s.points.map((p, j) => [`${i + 1}.${j + 1}`, p]))] : d.stops.map((s, i) => [`${i + 1}. ${s.title}`, s]);
const readFiles = (root, type) => D.readFiles(root, DIRS[type]);
function read(root, type, F, flows) { return [...readFiles(root, type)].map(([key, f]) => ({key, file: f.file, ...(f.no ? {...check({type}, type, F, flows), title: key, problems: [f.no]} : check(f.raw, type, F, flows))})); }
/* All of a project, for its page: {answers, stories}, each only when there are some. Without any, nothing is looked up. */
function readAll(root, data, flows = null) {
  const types = Object.keys(DIRS).filter(t => readFiles(root, t).size), out = {}; if (!types.length) return out; const F = D.finder(data), drawn = flows || D.readDiagrams(root, data); for (const t of types) { out[MANY[t]] = read(root, t, F, drawn); for (const d of out[MANY[t]]) for (const [, s] of sentences(d)) for (const p of s.proof) delete p.raw; } return out;
}
/* As it is kept: what was claimed, and for each claim the line as it was. */
function plain(d) {
  const kept = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && !(Array.isArray(v) && !v.length))), proof = p => kept({...p.raw, ...(p.kind === 'link' ? {at: p.at, line: p.line, goal: p.goal} : p.kind === 'line' ? {line: p.line} : p.kind === 'flow' ? {step: p.step || undefined} : {}), text: p.text}), say = s => ({say: s.say, proof: s.proof.map(proof), unproven: s.unproven});
  return d.type === 'answer' ? kept({type: 'answer', question: d.title, answer: kept(say(d.answer)), sections: d.sections.map(s => ({title: s.title, points: s.points.map(p => kept(say(p)))})), scope: d.scope}) : kept({type: 'story', title: d.title, about: d.about, stops: d.stops.map(s => kept({title: s.title, ...say(s), place: s.place && kept({code: s.place.code, line: s.place.line || undefined, text: s.place.text})}))});
}
const write = (root, key, d) => D.writeFile(root, DIRS[d.type], key, plain(d));
const fact = (F, p) => p.kind === 'flow' ? p.says : `${p.says}${p.line && F.byId.has(p.at) ? `  (${D.spotOf(F, p.at, p.line)})` : ''}${p.text ? '\n         ' + p.text.slice(0, 160) : ''}`;
function report(d, F) {
  return [`${d.problems.length ? 'FAIL' : 'ok  '} ${d.title}  (${d.file || d.type})`, ...d.problems.map(p => '     repair: ' + p), ...d.notes.map(n => '     look at: ' + n), ...sentences(d).flatMap(([no, s]) => [`     ${no}: ${s.say}`, ...s.proof.map(p => '       - ' + fact(F, p)), ...(s.unproven ? ['       NOT PROVEN: ' + s.unproven] : [])])].join('\n');
}
module.exports = {check, look, read, readAll, readFiles, plain, write, report, sentences, ANSWER, STORY, GUIDE, DIRS, HOME, MANY, KEY};
