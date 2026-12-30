/* ---- Drawing a sketch by hand. A sketch claims nothing about code, so in it everything can be changed, always in the same way: penDo takes the sketch in
   the form of its file, one function changes that, and what comes out is checked, shown, written and can be undone as one step. ---- */
let penLine = Promise.resolve(), penCount = 0;
const MOSTPARTS1 = 24, MOSTSTEPS1 = 60, penWords = (v, most) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, most);

/* The sketch as its file has it. `tag` follows a step while the page is open, so that it is known again with other words or at another place. */
const penForm = d => ({title: d.title, about: d.about || '', areas: [...d.areas || []], parts: d.parts.map(p => ({id: p.id, name: p.name, say: p.say || '', area: p.area || '', kind: p.kind || '', sketch: p.flow || ''})),
  steps: d.steps.map(s => ({tag: s.tag ||= ++penCount, from: s.from, to: s.to, when: s.when || '', say: s.say || '', later: !!s.later, refused: s.refused || ''})), layout: d.layout ? {...d.layout} : null});
/* And back: the same parts and steps as the command makes of the file (check in sketches.js). */
const penPart = p => ({id: p.id, name: penWords(p.name, 60) || p.id, say: penWords(p.say, 200), area: penWords(p.area, 40), kind: p.kind || '', idea: true, system: '', ids: [], tables: [], gone: [], ...(LOGIC[p.kind] && p.kind !== 'stop' ? {logic: {how: '', text: '', idea: true}} : {}), ...(p.sketch ? {flow: p.sketch} : {})});
const penStep = s => ({tag: s.tag ||= ++penCount, from: s.from, to: s.to, ...(s.when ? {when: penWords(s.when, 40)} : {}), say: penWords(s.say, 200), ...(s.later ? {later: true} : {}), how: 'idea', via: [], ...(s.refused ? {refused: s.refused} : {})});
function penPut(d, v) {
  /* A step that was refused as a flow and is drawn once more is still refused. */
  const known = d.known1 ||= []; for (const s of d.steps) if (s.refused && !known.some(r => r.from === s.from && r.to === s.to && r.say === s.say)) known.push({from: s.from, to: s.to, say: s.say, refused: s.refused});
  d.title = v.title; d.about = v.about; d.areas = [...v.areas]; d.parts.splice(0, d.parts.length, ...v.parts.map(penPart)); d.steps.splice(0, d.steps.length, ...v.steps.map(penStep)); if (v.layout) d.layout = {...v.layout}; else delete d.layout;
  for (const s of d.steps) if (!s.refused) { const r = known.find(r => r.from === s.from && r.to === s.to && r.say === s.say); if (r) s.refused = r.refused; }
}
/* What cannot stay after a change: steps and places of parts that are gone. An area of a new part joins the others. */
function penTidy(v) {
  const ids = new Set(v.parts.map(p => p.id)); v.steps = v.steps.filter(s => ids.has(s.from) && ids.has(s.to)); if (v.layout) { v.layout = Object.fromEntries(Object.entries(v.layout).filter(([id]) => ids.has(id))); if (!Object.keys(v.layout).length) v.layout = null; } for (const p of v.parts) if (p.area && !v.areas.includes(p.area)) v.areas.push(p.area); return v;
}
const penWrong = v => !v.title ? 'A sketch needs a title.' : v.parts.length > MOSTPARTS1 ? `More than ${MOSTPARTS1} parts cannot be read. Put some of them in a sketch of their own.` : v.steps.length > MOSTSTEPS1 ? `More than ${MOSTSTEPS1} steps cannot be read.` : v.steps.some(s => !s.say && !s.when) ? 'A step needs words.' : '';

/* The one way to change a sketch. `change` gets it in the form of its file and changes it, or gives another one back. It can give a text instead: then
   nothing is changed and that is said. One change waits for the one before it. Answers {} or {error}. */
function penDo(change, undo) { const p = penLine.then(() => penRun(change, undo)); penLine = p.catch(() => {}); return p; }
async function penRun(change, undo) {
  await handLine; if (!hand || !isSketch(hand.L.inflow) || isTime(hand.L.inflow)) return {error: 'This is not a sketch that can be changed now.'}; if (hand.drag) handDrop(true);
  const d = hand.L.inflow, list = handList(d), before = penForm(d), back = {...penForm(d), layout: handHad(d)}, own = {...penForm(d), layout: handHad(d)}, out = change(own), say = typeof out === 'string' ? out : '', now1 = penTidy(out && typeof out === 'object' ? out : own), wrong = say || penWrong(now1); if (wrong) { handSay(wrong); return {error: wrong}; }
  if (JSON.stringify(now1) === JSON.stringify(back)) return {}; const ask = {what: 'whole', key: d.key, sketch: true, seen: before, now: {...now1, steps: now1.steps.map(s => { const i = before.steps.findIndex(o => o.tag === s.tag); return i < 0 ? s : {...s, i}; })}}, was = {what: 'whole', now: back}, top = undo ? list.pop() : (list.push(was), null);
  penPut(d, now1); handShut(); handAgain(); const r = await handSend(ask); if (!r.error) { handSay(handSaves() ? 'Saved in ' + d.file + '.' : 'Changed in this page only: it is a file, so nothing is written.'); return r; }
  if (undo) list.push(top); else if (list.includes(was)) list.splice(list.indexOf(was), 1); penPut(d, before); if (hand && hand.L.inflow === d) { if (hand.drag) handDrop(true); handAgain(); } else if (onMask()) handAgain(); toast(r.error, true); return r;
}

/* ---- The changes that every tool is made of. Each is used inside penDo: penDo(v => penAdd(v, {name: 'Till'}, penSpot(x, y))). ---- */
/* A new name for a part, that no part has or had while the page is open. */
function penId(v, name) { const base = penWords(name, 40).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'part', used = new Set([...v.parts.map(p => p.id), ...(penId.gone ||= new Set())]); let id = base; for (let i = 2; used.has(id); i++) id = base + '-' + i; penId.gone.add(id); return id; }
/* A new part, at a free place near `at`. `from`: a part that a step goes from, with the words `say`. The new part is the chosen one. */
function penAdd(v, part1, at = [0, 0], from, say) {
  if (v.parts.length >= MOSTPARTS1) return penWrong({...v, title: 'x', parts: Array(MOSTPARTS1 + 1)}); const id = penId(v, part1.name), p = {id, name: penWords(part1.name, 60) || 'New part', say: part1.say || '', area: part1.area || '', kind: part1.kind || '', sketch: part1.sketch || ''}; v.parts.push(p);
  v.layout = {...v.layout, [id]: handFree({parts: v.parts}, new Map(Object.entries(v.layout || {})), p, at.map(round2))}; if (from) penLink(v, from, id, say); hand.sel = {what: 'part', id};
}
/* A step between two parts, or inside one. It comes last, or at the place `i`. */
function penLink(v, from, to, say, i = v.steps.length) { v.steps.splice(i, 0, {tag: ++penCount, from, to, when: '', say: penWords(say, 200) || 'Goes on', later: false, refused: ''}); }
/* Takes a part away with its steps, or one step: the same {what, id} or {what, i} as what is chosen. */
function penCut(v, t) { if (t.what === 'part') { v.parts = v.parts.filter(p => p.id !== t.id); v.steps = v.steps.filter(s => s.from !== t.id && s.to !== t.id); } else if (t.what === 'step') v.steps.splice(t.i, 1); hand.sel = null; }
/* A point on the screen in the measure of the places. */
function penSpot(x, y) { hand.put = [x, y]; const L = hand.L, c = L.kids.find(c => c.part), [wx, wy] = handWorld(x, y); return c && L.own ? [round2((wx - (c.x - c.rx) - L.own.ox) / L.own.w), round2((wy - (c.y - c.ry) - L.own.oy) / L.own.h)] : [0, 0]; }

/* ---- Where the tools come in. They are asked first, and only while a sketch is edited. True means: used here, nobody else gets it. ---- */
function penDown(e) { return false; }
function penMove(e) { return false; }
function penUp(e) { return false; }
function penKey(e) { return false; }
/* More buttons in the toolbar: b(text, title, what it does). And what it says when there is nothing else to say. */
function penButtons(d, b) { return []; }
const penHint = d => '';
/* Drawn above the sketch while it is edited. */
function penTop(L) {}
