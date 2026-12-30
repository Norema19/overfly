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
const penWrong = v => !v.title ? 'A sketch needs a title.' : v.parts.length > MOSTPARTS1 ? `More than ${MOSTPARTS1} parts cannot be read. Put some of them in a sketch of their own.` : v.steps.length > MOSTSTEPS1 ? `More than ${MOSTSTEPS1} steps cannot be read.` : '';

/* The one way to change a sketch. `change` gets it in the form of its file and changes it, or gives another one back. It can give a text instead: then
   nothing is changed and that is said. One change waits for the one before it. Answers {} or {error}. `how` is true for undo, 'redo', or 'join' when this
   belongs to the change before it, as the name of a part that was just added. `shown` runs as soon as the page shows it, before it is written. */
function penDo(change, how, shown) { const p = penLine.then(() => penRun(change, how, shown)); penLine = p.catch(() => {}); return p; }
const penAhead = new WeakMap(), penNext1 = d => { if (!penAhead.has(d)) penAhead.set(d, []); return penAhead.get(d); };
async function penRun(change, how, shown) {
  await handLine; if (!hand || !isSketch(hand.L.inflow) || isTime(hand.L.inflow)) return {error: 'This is not a sketch that can be changed now.'}; if (hand.drag && hand.drag.moved) handDrop(true); const F = hand.form; if (F && F.back) F.back();
  const d = hand.L.inflow, list = handList(d), next = penNext1(d), before = penForm(d), back = {...penForm(d), layout: handHad(d)}, own = {...penForm(d), layout: handHad(d)}, on = hand.sel, tag = on && on.what === 'step' && d.steps[on.i] ? d.steps[on.i].tag : 0;
  const out = change(own), say = typeof out === 'string' ? out : '', now1 = penTidy(out && typeof out === 'object' ? out : own), wrong = say || penWrong(now1); if (wrong) { penStay(F); handSay(wrong); return {error: wrong}; }
  if (JSON.stringify(now1) === JSON.stringify(back)) { penStay(F); return {}; } hand.note = ''; const ask = {what: 'whole', key: d.key, sketch: true, seen: before, now: {...now1, steps: now1.steps.map(s => { const i = before.steps.findIndex(o => o.tag === s.tag); return i < 0 ? s : {...s, i}; })}};
  /* What undo and redo have to go back to, as it was, for when this is not written after all. */
  const had = [[...list], [...next]], was = {what: 'whole', now: back}; if (how === true) { list.pop(); next.push(was); } else { if (how !== 'join') list.push(was); how === 'redo' ? next.pop() : next.length = 0; }
  penPut(d, now1); if (F && !F.keep) handShut(); if (hand.sel === on && on) { if (tag) { const i = d.steps.findIndex(s => s.tag === tag); hand.sel = i < 0 ? null : {what: 'step', i}; } else if (on.what === 'part' && !d.parts.some(p => p.id === on.id)) hand.sel = null; }
  handAgain(); if (hand.drag && !(hand.drag.c = hand.L.lvl.parts.get(hand.drag.id))) hand.drag = null; penStay(F); if (shown) shown();
  const r = await penWrite(ask, d, before); if (!r.error) { if (hand && hand.L.inflow === d) penBar(); return r; }
  list.splice(0, list.length, ...had[0]); next.splice(0, next.length, ...had[1]); if (hand && hand.form && hand.form.back) hand.form.back(); penPut(d, before); if (hand && hand.L.inflow === d) { if (hand.drag && hand.drag.moved) handDrop(true); handAgain(); if (hand.drag && !(hand.drag.c = hand.L.lvl.parts.get(hand.drag.id))) hand.drag = null; if (hand.sel && !penThere(d, hand.sel)) hand.sel = null; penStay(hand.form); } else if (onMask()) handAgain(); toast(r.error, true); return r;
}
/* The form stays open while the sketch changes under it, as long as what it is about is still there. */
const penThere = (d, t) => t.what === 'part' ? d.parts.some(p => p.id === t.id) : t.what === 'step' ? !!d.steps[t.i] : true;
function penStay(F) { if (!F || !F.keep || !hand || hand.form !== F) return; if (!F.own()) return handShut(); F.peek(); F.at = ''; }

/* ---- Writing it. When the file has something else by now, from an AI or another page, the person says which of the two stays. Nothing is ever written
   over without that question. ---- */
const penBare = v => ({...v, steps: v.steps.map(({tag, i, ...s}) => s)}), penText = v => JSON.stringify({...penBare(v), layout: v.layout && Object.entries(v.layout).sort(([a], [b]) => a < b ? -1 : 1)});
async function penWrite(ask, d, before) {
  let r = await handSend(ask), saw = before; while (r.error && !r.off && handSaves()) {
    let newer = null; try { const a = await fetch('/sketch/' + encodeURIComponent(d.key) + '.json', {cache: 'no-store'}); newer = a.ok ? (await a.json()).sketch : null; } catch {} if (!newer || !newer.parts || !newer.steps) return r; const file = penForm(newer); if (penText(file) === penText(saw)) return r;
    const t = hand && hand.form && hand.form.keep ? hand.form.t : null; if (await penWhich(file) === 'other') { location.reload(); return new Promise(() => {}); } if (t) setTimeout(() => { if (hand && !hand.form && hand.L.inflow === d && penThere(d, t)) penSheet(t, {type: true, fresh: true}); }); saw = file; r = await handSend({...ask, seen: penBare(file), now: penBare(ask.now)});
  } return r;
}
let penAsks = null;
function penWhich(file) {
  return new Promise(ok => {
    const box = el('dialog', {id: 'penask', tabIndex: -1}), b = (text, v, main) => el('button', {type: 'button', className: main ? 'go' : '', textContent: text, onclick: () => { penAsks = null; box.close(); box.remove(); cv.focus({preventScroll: true}); ok(v); }}); box.setAttribute('aria-labelledby', 'penaskh'); box.addEventListener('cancel', e => e.preventDefault()); box.addEventListener('keydown', e => e.stopPropagation());
    box.append(el('h2', {id: 'penaskh', textContent: 'This sketch was also changed elsewhere'}), el('p', {textContent: `Your AI or another page has changed it since you opened it here. That version has ${words(file.parts.length, 'part')} and ${words(file.steps.length, 'step')}. Which one should stay?`}), el('div', {className: 'end'}, b('Keep mine', 'mine', true), b('Show the other version', 'other')), el('p', {textContent: 'Keep mine writes what you see here over the other version. Showing the other version drops only your last change.'})); document.body.append(box); penAsks = box;
    /* It can come up while someone types a name. So no answer is ready to be pressed: a space or Enter meant for the name must not write over the other version. */
    box.showModal(); box.focus();
  });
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
function penLink(v, from, to, say, i = v.steps.length) { v.steps.splice(i, 0, {tag: ++penCount, from, to, when: '', say: penWords(say, 200), later: false, refused: ''}); }
/* Takes a part away with its steps, or one step: the same {what, id} or {what, i} as what is chosen. */
function penCut(v, t) { if (t.what === 'part') { v.parts = v.parts.filter(p => p.id !== t.id); v.steps = v.steps.filter(s => s.from !== t.id && s.to !== t.id); } else if (t.what === 'step') v.steps.splice(t.i, 1); hand.sel = null; }
/* A point on the screen in the measure of the places. */
function penSpot(x, y) { hand.put = [x, y]; const L = hand.L, c = L.kids.find(c => c.part), [wx, wy] = handWorld(x, y); return c && L.own ? [round2((wx - (c.x - c.rx) - L.own.ox) / L.own.w), round2((wy - (c.y - c.ry) - L.own.oy) / L.own.h)] : [0, 0]; }

/* And back: where the middle of a place is on the screen, and how large a part is there. */
const penBase = L => { const c = L.kids.find(c => c.part); return c && L.own ? [c.x - c.rx, c.y - c.ry] : null; }, penSize = (L, kind) => { const w = L.own && penBase(L) ? L.own.w * k : Math.min(200, W * .4), [a, b] = partSize({kind}); return [w * a, w / ASPECT * b]; };
function penBox(L, [x, y], kind) { const b = penBase(L), [w, h] = penSize(L, kind), X = b ? sx(b[0] + L.own.ox + x * L.own.w) : hand.put[0], Y = b ? sy(b[1] + L.own.oy + y * L.own.h) : hand.put[1]; return {x: X - w / 2, y: Y - h / 2, w, h}; }
/* Where a new part would stand: in line with others when it is nearly so, and never on one. */
function penPlace1(L, [x, y], kind) { const all = [...(L.spots || new Map()).values()], line = (v, i) => all.reduce((b, p) => Math.abs(p[i] - v) < Math.min(.22, Math.abs(b - v)) ? p[i] : b, Infinity), a = line(x, 0), b = line(y, 1), p = {id: '', kind}; return handFree({parts: [...L.inflow.parts, p]}, L.spots || new Map(), p, [a < Infinity ? a : x, b < Infinity ? b : y]); }
/* The area that a place is in, when there is one. `but` is the part that is being moved: its own area must not stretch after it. */
function penArea(L, [x, y], but) { if (!L.own) return ''; const X = L.own.ox + x * L.own.w, Y = L.own.oy + y * L.own.h, on = handAreas(L, but).filter(a => X > a.x0 && X < a.x1 && Y > a.y0 && Y < a.y1).map(a => a.name), old = but && partOf1(L.inflow, but).area; return on.includes(old) ? old : on[0] || old || ''; }

/* ---- What a person does, each in one step that can be undone ---- */
const PENNEW = {'': 'New part', person: 'Person', database: 'Database', decision: 'Which way?'}, penName = kind => PENNEW[kind || ''] || (kind === 'event' ? 'Event' : SYS[kind] ? SYS[kind].one : LOGIC[kind] ? LOGIC[kind][0] : 'New part');
const penSee = id => { const c = hand.L.lvl.parts.get(id), q = c && rectOf(c), m = room(); if (q && (q.x < m.l || q.y < m.t || q.x + q.w > W - m.r || q.y + q.h > H - m.b)) bringIn(q); };
/* A new part, and its name to type at once. `from`: with a line from that part. */
function penNew(kind, at, from) {
  const L = hand.L, area = penArea(L, at) || (from && !(L.zones || []).length ? partOf1(L.inflow, from.id || from).area : '') || ''; hand.join = null;
  return penDo(v => { const no = penAdd(v, {name: penName(kind), kind, area}, at, from && (from.id || from)); if (no) return no; if (from) penAnswer(v); }, false, () => { const id = hand.sel.id; penSee(id); penSheet({what: 'part', id}, {type: true, fresh: true}); });
}
/* The way out of a decision has an answer: yes, and then no. The words can wait. */
function penAnswer(v) { const s = v.steps[v.steps.length - 1], p = v.parts.find(p => p.id === s.from), had = v.steps.filter(o => o !== s && o.from === s.from).map(o => o.when.toLowerCase()); if (p.kind !== 'decision') return; const w = ['yes', 'no'].find(w => !had.includes(w)); if (w && had.length < 2) { s.when = w; s.say = ''; } }
function penJoin(from, to) { hand.join = null; return penDo(v => { penLink(v, from, to); penAnswer(v); hand.sel = {what: 'step', i: v.steps.length - 1}; }, false, () => penSheet(hand.sel, {type: true, fresh: true})); }
/* The next part beside this one, on the side that was pressed. */
const PENSIDES = {r: [1, 0], l: [-1, 0], b: [0, 1], t: [0, -1]};
function penBeside(L, id, side) {
  const [x, y] = L.spots.get(id), [dx, dy] = PENSIDES[side], p = {id: '', kind: ''}, d = {parts: [...L.inflow.parts, p]}; for (const far of [0, 1.3, -1.3, 2.6, -2.6]) { const v = [round2(x + dx * 1.75 + (dx ? 0 : far * 1.2)), round2(y + dy * 1.5 + (dx ? far : 0))]; if (handFree(d, L.spots, p, v) === v) return v; } return [round2(x + dx * 1.75), round2(y + dy * 1.5)];
}
const penGrow = (from, side = 'r') => penNew('', penBeside(hand.L, from.id || from, side), from);
/* From the toolbar: in the middle of what you see. */
function penHere(kind) { const m = room(), at = penSpot((m.l + W - m.r) / 2, (m.t + H - m.b) / 2); return penNew(kind, penPlace1(hand.L, at, kind)); }
/* A part let go at another place. In another area it belongs to that one. */
function penPlace(id, at, all, want = at) { const area = penArea(hand.L, want, id); return penDo(v => { v.layout = {...Object.fromEntries(all), [id]: at}; v.parts.find(p => p.id === id).area = area; }, false, () => penSee(id)); }
async function penGone(t) {
  const d = hand.L.inflow, name = t.what === 'part' ? partOf1(d, t.id).name : 'The step', n = t.what === 'part' ? d.steps.filter(s => s.from === t.id || s.to === t.id).length : 0; if (hand.form) handShut();
  const r = await penDo(v => penCut(v, t)); if (!r.error) handSay(`${name} is gone${n ? ', with ' + words(n, 'step') : ''}. Undo brings it back.`); cv.focus({preventScroll: true});
}
const penUndo = () => penDo(() => { const l = handList(hand.L.inflow), q = l[l.length - 1]; return q ? q.now : 'There is nothing more to undo.'; }, true), penRedo = () => penDo(() => { const l = penNext1(hand.L.inflow), q = l[l.length - 1]; return q ? q.now : 'There is nothing to do again.'; }, 'redo');
/* The changes that every drawing knows, made as a change of the whole sketch. */
async function penAs(q) {
  const L = hand.L, r = await penDo(v => { if (q.what === 'title') { v.title = penWords(q.title, 120); v.about = penWords(q.about, 400); } else if (q.what === 'area') { v.areas = v.areas.map(a => a === q.area ? q.name : a); for (const p of v.parts) if (p.area === q.area) p.area = q.name; if (hand.sel && hand.sel.area === q.area) hand.sel = {what: 'area', area: q.name}; } else if (q.what === 'layout') v.layout = q.layout; });
  if (!r.error && q.what === 'layout' && !q.layout && hand && hand.L.inflow === L.inflow) moveTo(fitAll(hand.L)); return r;
}

/* ---- The small form beside a part or a step. What you type shows in the drawing at once, and stays when you go on with something else: there is
   nothing to confirm. A choice from a list is made at once. ---- */
const PENKINDS = [['Comes in', ['person', 'screen', 'endpoint', 'command', 'schedule', 'event', 'record']], ['Outside', ['database', 'cache', 'files', 'queue', 'request', 'email']], ['On the way', ['decision', 'loop', 'parallel', 'wait', 'end', 'outcome']]], penKind = t => t === 'event' ? 'Event' : SYS[t] ? SYS[t].one : LOGIC[t][0];
function penSheet(t, {type, fresh, at} = {}) {
  if (!hand) return; if (hand.form) hand.form.keep ? hand.form.keep() : handLeave(); const d = hand.L.inflow; if (!penThere(d, t)) return; hand.sel = t; const isPart = t.what === 'part', o1 = isPart ? partOf1(d, t.id) : d.steps[t.i], tag = isPart ? 0 : o1.tag ||= ++penCount;
  const own = () => { const d = hand && hand.L.inflow; return !d ? null : isPart ? d.parts.find(p => p.id === t.id) : d.steps.find(s => s.tag === tag); }, input = (name, label, value, most, rows, more) => el('label', {}, label, el(rows ? 'textarea' : 'input', {name, value: value || '', maxLength: most, ...(rows ? {rows} : {type: 'text'}), autocomplete: 'off', ...more})), option = (v, text, now1) => el('option', {value: v, textContent: text, selected: v === now1});
  const pick = (name, label, list, now1) => el('label', {}, label, el('select', {name}, ...list.map(([v, text]) => Array.isArray(text) ? el('optgroup', {label: v}, ...text.map(v => option(v, penKind(v), now1))) : option(v, text, now1)))), pair = (...a) => el('div', {className: 'penpair'}, ...a), names = d.parts.map(p => [p.id, p.name]);
  const areas = el('datalist', {id: 'penareas'}, ...[...new Set([...d.areas || [], ...d.parts.map(p => p.area)])].filter(Boolean).map(a => el('option', {value: a}))), area = input('area', 'Area', o1.area, 40, 0, {placeholder: 'None'}); area.querySelector('input').setAttribute('list', 'penareas');
  const fields = isPart ? [input('name', 'Name', o1.name, 60), input('say', 'What it does', o1.say, 200, 2), pair(pick('kind', 'Kind', [['', 'Part'], ...PENKINDS], o1.kind || ''), area), areas]
    : [input('say', 'What happens', o1.say, 200, 2, {placeholder: 'Words on the line, if you like'}), input('when', partOf1(d, o1.from).kind === 'decision' ? 'Answer' : 'Only when', o1.when, 40), pair(pick('from', 'From', names, o1.from), pick('to', 'To', names, o1.to)), pair(pick('no', 'Place in the order', d.steps.map((s, i) => [String(i), `Step ${i + 1} of ${d.steps.length}`]), String(t.i)), el('label', {className: 'pentick'}, el('input', {type: 'checkbox', name: 'later', checked: !!o1.later}), 'At a later time'))];
  const box = el('form', {id: 'handform', noValidate: true, tabIndex: -1}), read = () => Object.fromEntries([...box.elements].filter(i => i.name).map(i => [i.name, i.type === 'checkbox' ? i.checked : i.value])), said = isPart ? ['name', 'say'] : ['say', 'when'], title1 = isPart ? 'Part' : 'Step ' + (t.i + 1); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', title1 + (isPart ? ' ' + o1.name : ''));
  box.append(el('h3', {textContent: title1}), ...fields, el('div', {className: 'end'}, el('button', {type: 'submit', className: 'go', textContent: 'Done'}), el('button', {type: 'button', textContent: isPart ? 'Delete part' : 'Delete step', title: 'Delete', onclick: () => penGone(isPart ? t : {what: 'step', i: hand.L.inflow.steps.indexOf(own())})})));
  const was = read(), F = hand.form = {box, t, own, at: '', keep: stay => penKeep(F, stay), read, was, tag, fresh,
    peek() { const o = own(); if (!o) return; const v = read(); for (const f of said) o[f] = v[f]; if (isPart && !v.name.trim()) o.name = was.name; hand.L.lvl.said = null; dirty(); },
    back() { const o = own(); if (!o) return; for (const f of said) if (was[f] || f === 'say' || f === 'name') o[f] = was[f]; else delete o[f]; if (hand.L.lvl) hand.L.lvl.said = null; }};
  box.addEventListener('submit', e => { e.preventDefault(); F.keep(); cv.focus({preventScroll: true}); }); box.addEventListener('input', e => { if (!/^(checkbox|select-one)$/.test(e.target.type)) F.peek(); }); box.addEventListener('change', e => { if (!/^(checkbox|select-one)$/.test(e.target.type)) return; const name = e.target.name; clearTimeout(F.soon);
    /* Chosen with the keys, a choice can take several of them. It is kept after a moment of rest, or with whatever comes next. */
    if (e.target.type === 'select-one' && performance.now() - (F.pressed || -1e4) < 700) F.soon = setTimeout(() => { if (hand && hand.form === F) F.keep(name); }, 700); else F.keep(name); });
  box.addEventListener('keydown', e => { F.pressed = performance.now(); if (e.key === 'Escape') return; if (e.key === 'Enter' && !e.isComposing && (e.metaKey || e.ctrlKey)) { e.preventDefault(); F.keep(); if (isPart) penGrow(t); } else if (e.key === 'Enter' && !e.isComposing && e.target.tagName === 'TEXTAREA') { e.preventDefault(); F.keep(); cv.focus({preventScroll: true}); } e.stopPropagation(); });
  /* Going on with anything else keeps the words. Another window or tab is not that. */
  box.addEventListener('focusout', e => { if (hand && hand.form === F && !box.contains(e.relatedTarget) && document.hasFocus()) F.keep(); });
  box.style.opacity = 0; document.body.append(box); handStand(); const f = at ? box.elements[at] : box.querySelector('input,textarea'); if (type || at) { f.focus({preventScroll: true}); if (type && f.select) f.select(); } else cv.focus({preventScroll: true}); dirty();
}
async function penKeep(F, stay) {
  if (F.done || !hand) return; const v = F.read(), {t, tag, was} = F, id0 = F.t.id; for (const f in v) if (typeof v[f] === 'string') v[f] = penWords(v[f], 400); if (v.name === '') v.name = was.name; F.done = true; if (hand.form === F) handShut(); if (Object.keys(v).every(f => v[f] === was[f])) return;
  const r = await penDo(now1 => {
    if (t.what === 'part') { const p = now1.parts.find(p => p.id === t.id); if (!p) return 'That part is gone.'; Object.assign(p, v);
      /* A part that was just added gets its name in the file too, and not "new-part". */
      if (F.fresh && v.name !== was.name) { const old = p.id, id = penId(now1, v.name); p.id = id; for (const s of now1.steps) { if (s.from === old) s.from = id; if (s.to === old) s.to = id; } now1.layout[id] = now1.layout[old]; delete now1.layout[old]; if (hand.sel && hand.sel.id === old) hand.sel = {what: 'part', id}; if (hand.near === old) hand.near = id; for (const o of [hand.pull, hand.drag]) if (o && o.id === old) o.id = id; if (hand.join && hand.join.from === old) hand.join.from = id; t.id = id; } return; } const i = now1.steps.findIndex(s => s.tag === tag), s = now1.steps[i], {no, ...rest} = v; if (!s) return 'That step is gone.'; Object.assign(s, rest);
    if (no !== was.no) { now1.steps.splice(i, 1); now1.steps.splice(+no, 0, s); }
  }, F.fresh && 'join', () => { if (!stay) return; const i = hand.L.inflow.steps.findIndex(s => s.tag === tag); if (t.what === 'part' || i >= 0) penSheet(t.what === 'part' ? t : {what: 'step', i}, {at: stay}); });
  /* What was typed is not lost when it could not be written. */
  if (r.error) t.id = id0; if (r.error && hand && !hand.form && penThere(hand.L.inflow, t)) { penSheet(t, {type: true}); const G = hand.form; if (G) { for (const f in v) { const i = G.box.elements[f]; if (i && i.type !== 'checkbox') i.value = v[f]; } G.peek(); } }
}

/* ---- With the mouse or a finger. They are asked first, and only while a sketch is edited. True means: used here, nobody else gets it. ---- */
const PENOUT = 17, penSoft = e => e.pointerType === 'touch' ? 20 : 11, penSpots = q => ({r: [q.x + q.w + PENOUT, q.y + q.h / 2], l: [q.x - PENOUT, q.y + q.h / 2], b: [q.x + q.w / 2, q.y + q.h + PENOUT], t: [q.x + q.w / 2, q.y - PENOUT]}), penRect = id => { const c = hand.L.lvl && hand.L.lvl.parts.get(id); return c && rectOf(c); };
/* The part that shows its four + signs: the one at the mouse, or else the chosen one. */
const penShows = () => hand.drag || hand.pull || hand.join || hand.lift ? null : hand.near || hand.sel && hand.sel.what === 'part' && hand.sel.id || null;
const penBig = q => !!q && q.w >= 44 && q.h >= 18;
function penKnob(e) { const id = penShows(), q = id && penRect(id); if (!penBig(q)) return null; const s = Object.entries(penSpots(q)).find(([, [x, y]]) => Math.hypot(x - e.clientX, y - e.clientY) < penSoft(e)); return s ? {id, side: s[0], knob: true} : null; }
/* On the outline of a part, where a line begins. */
function penEdge(e) {
  if (e.pointerType === 'touch') return null; const x = e.clientX, y = e.clientY; for (const c of [...hand.L.kids].reverse()) { if (!c.part) continue; const q = rectOf(c), a = Math.min(7, q.w * .1), b = Math.min(7, q.h * .16); if (!penBig(q) || !hits2({x: q.x - 7, y: q.y - 7, w: q.w + 14, h: q.h + 14}, x, y)) continue; if (hits2({x: q.x + a, y: q.y + b, w: q.w - 2 * a, h: q.h - 2 * b}, x, y)) return null; const far = {l: x - q.x, r: q.x + q.w - x, t: y - q.y, b: q.y + q.h - y}; return {id: c.part.id, side: Object.keys(far).reduce((m, s) => far[s] < far[m] ? s : m)}; } return null;
}
const penOn = (x, y, but) => { const c = hand.L.kids.findLast(c => c.part && c.part.id !== but && hits2((q => ({x: q.x - 12, y: q.y - 12, w: q.w + 24, h: q.h + 24}))(rectOf(c)), x, y)); return c ? c.part.id : null; };
const penHold = e => { try { cv.setPointerCapture(e.pointerId); } catch {} land(); pend = 0; mouse = null; };
function penDown(e) {
  if (hand.pull) { hand.pull = null; dirty(); return true; } const x = e.clientX, y = e.clientY;
  if (hand.join) { const t = handAt(x, y); hand.tap = null; if (!t && !hand.join.from) { hand.join = null; penBar(); return false; } penHold(e); if (!hand.join.from) { hand.join.from = t.id; hand.pull = {id: t.id, side: 'r', pid: e.pointerId, x, y, at: [x, y], join: true}; penBar(); } else t ? penJoin(hand.join.from, t.id) : penNew('', penPlace1(hand.L, penSpot(x, y), ''), hand.join.from); return true; }
  const s = penKnob(e) || penEdge(e); if (hand.form) handLeave(); if (!hand || !s) return false; penHold(e); hand.pull = {...s, pid: e.pointerId, x, y, at: [x, y]}; return true;
}
function penMove(e) {
  const x = e.clientX, y = e.clientY, p = hand.pull; if (p) { if (e.pointerId !== p.pid) return true; if (e.pointerType === 'mouse' && !e.buttons) { hand.pull = null; dirty(); return true; } p.at = [x, y]; if (!p.moved && Math.hypot(x - p.x, y - p.y) > 5) { p.moved = true; penBar(); } p.to = penOn(x, y, p.id); dirty(); return true; }
  if (hand.lift || hand.drag || touches.size || e.pointerType === 'touch') return false; if (hand.join) { hand.at = [x, y]; hand.over = handAt(x, y); cv.style.cursor = 'crosshair'; dirty(); return true; }
  const s = penKnob(e) || penEdge(e), t = handAt(x, y), old = hand.near, was = hand.knob; if (t) hand.near = t.id; else if (s) hand.near = s.id; else if (hand.near) { const q = penRect(hand.near); if (!q || !hits2({x: q.x - 32, y: q.y - 32, w: q.w + 64, h: q.h + 64}, x, y)) hand.near = null; }
  hand.knob = s; if (old !== hand.near || (was && was.id + was.side + !!was.knob) !== (s && s.id + s.side + !!s.knob)) dirty(); if (!s) return false; if (hand.over) { hand.over = null; maskNear(null); } cv.style.cursor = s.knob ? 'pointer' : 'crosshair'; return true;
}
function penUp(e) {
  const x = e.clientX, y = e.clientY, gone = e.type === 'pointercancel', p = hand.pull; if (p) {
    if (e.pointerId !== p.pid) return true; hand.pull = null; dirty(); if (gone) return true; if (!p.moved) { if (p.join) return true; if (p.knob) penGrow(p.id, p.side); else penTap(handUnder(x, y) || {what: 'part', id: p.id}, e); return true; }
    const q = penRect(p.id), to = penOn(x, y, p.id); if (to) penJoin(p.id, to); else if (q && hits2({x: q.x - 14, y: q.y - 14, w: q.w + 28, h: q.h + 28}, x, y)) { hand.join = null; penBar(); } else penNew('', penPlace1(hand.L, penSpot(x, y), ''), p.id); return true;
  }
  if (hand.drag) { if (hand.drag.moved) return false; const t = {what: 'part', id: hand.drag.id}; hand.drag = null; if (!gone) penTap(t, e); dirty(); return true; }
  /* The map has to hear that its own drag has ended, so this is not kept from it. */
  if (down && !down.moved && !gone && touches.size < 2) { down.moved = true; penTap(handUnder(x, y), e); } return false;
}
/* One press chooses, and shows the form. The second one, at the same place, is there to type: the words, or on the empty page a new part. */
/* The sign on an empty page looks like a button, so it is one. */
const penSignAt = () => { const m = room(), x = (m.l + W - m.r) / 2, y = (m.t + H - m.b) / 2; return {x: x - 86, y: y - 96, w: 172, h: 88}; };
function penTap(t, e) {
  if (e.timeStamp - hand.begun < 420) return; if (!t && !hand.L.inflow.parts.length && hits2(penSignAt(), e.clientX, e.clientY)) { hand.begun = e.timeStamp; return void penHere(''); }
  const x = e.clientX, y = e.clientY, last = hand.tap, twice = !!last && e.timeStamp - last.t < 420 && Math.hypot(x - last.x, y - last.y) < (e.pointerType === 'touch' ? 26 : 8) && handSame(t, last.of); hand.tap = twice ? null : {x, y, t: e.timeStamp, of: t}; dirty();
  if (!t) { if (twice) return void penNew('', penPlace1(hand.L, penSpot(x, y), '')); hand.sel = null; maskNear(null); return penBar(); } if (t.what === 'area') return handForm(t); if (t.what === 'step') maskNear({L: hand.L, i: t.i}); penSheet(t, {type: twice}); penBar();
}
/* After a finger the browser sends a click of its own, which would land in the form that has just come up there. */
cv.addEventListener('touchend', e => { if (hand && isSketch(hand.L.inflow) && e.cancelable) e.preventDefault(); }, {passive: false});
/* Twice on the empty page of a sketch that is not being edited: that is a wish to draw. */
let penTwice = null;
addEventListener('pointerup', e => {
  const last = penTwice; penTwice = null; if (e.target !== cv || hand || !onSketch() || !onMask() || act || fly || !down || down.moved || isTime((mask.lv || root).inflow)) return; const x = e.clientX, y = e.clientY, u = under(x, y); if (u.link || u.row || u.dive || u.behind || u.side || !(u.n === root || u.open) || stepUnder(x, y)) return;
  if (!last || e.timeStamp - last.t > 420 || Math.hypot(x - last.x, y - last.y) > 26) return void (penTwice = {x, y, t: e.timeStamp}); setTimeout(() => { if (hand || !onSketch()) return; handOn(); if (hand) penNew('', penPlace1(hand.L, penSpot(x, y), '')); });
}, true);
/* A kind taken from the toolbar and let go on the page. */
addEventListener('pointermove', e => { const l = hand && hand.lift; if (!l || e.pointerId !== l.pid) return; if (!l.moved && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 6) return; l.moved = true; l.at = [e.clientX, e.clientY]; dirty(); }, true);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { const l = hand && hand.lift; if (!l || e.pointerId !== l.pid) return; hand.lift = null; dirty(); if (!l.moved) return; hand.dropped = performance.now(); if (type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY) === cv) penNew(l.kind, penPlace1(hand.L, penSpot(e.clientX, e.clientY), l.kind)); }, true);

/* ---- With the keys ---- */
/* Escape, one thing at a time. True when there was something to stop. */
function penStop() { if (penAsks) return true; if (hand.pull || hand.lift || hand.join) { hand.pull = hand.lift = hand.join = null; dirty(); penBar(); return true; } if (hand.form && hand.form.keep) { hand.form.keep(); cv.focus({preventScroll: true}); return true; } if (hand.form || !hand.sel) return false; hand.sel = null; maskNear(null); dirty(); penBar(); return true; }
function penKey(e) {
  if (penAsks) return true; const key = e.key, low = key.toLowerCase(), free = e.target === cv || e.target === document.body, t = hand.sel && hand.sel.what !== 'area' ? hand.sel : null; if (hand.pull || hand.lift) return true;
  if ((e.metaKey || e.ctrlKey) && !e.altKey) { if (low === 'z' && e.shiftKey || low === 'y' && !e.shiftKey) { penRedo(); return true; } if (key === 'Enter') { if (hand.form) handLeave(); t && t.what === 'part' ? penGrow(t) : penHere(''); return true; } return false; } if (e.altKey || e.metaKey || e.ctrlKey || !free) return false;
  if (key === 'Tab' && (hand.form || t) && !e.shiftKey) { if (!hand.form) penSheet(t); const f = hand.form && hand.form.box.querySelector('input,textarea'); if (f) { f.focus({preventScroll: true}); f.select(); } return true; }
  if (key === 'Delete' || key === 'Backspace') { t ? penGone(t) : handSay('Choose a part or a line first.'); return true; } if (key === 'Enter' && !hand.L.inflow.parts.length) { penHere(''); return true; } if (key === 'Enter' && hand.join && t && t.what === 'part') { if (!hand.join.from) { hand.join.from = t.id; penBar(); dirty(); } else penJoin(hand.join.from, t.id); return true; }
  if (key.length !== 1 || !/\p{L}/u.test(key)) return false; if (!t) return low !== 'e'; if (!hand.form) penSheet(t); const f = hand.form && hand.form.box.querySelector('input,textarea'); if (!f) return true; f.focus({preventScroll: true}); f.select(); return 'type';
}

/* ---- The toolbar: what can be drawn, in the order in which it is needed, and below it what to do now ---- */
const penTools = () => [['', 'Part', 'M2 3.5H14V12.5H2Z'], ['person', 'Person', DRAWN.person], ['database', 'Database', DRAWN.database], ['decision', 'Decision', LOGIC.decision[1]]], penSign = d1 => { const s = el('span'); s.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d1}"/></svg>`; return s.firstElementChild; };
function penBar() {
  if (!hand || hand.lift) return; const d = hand.L.inflow, at = document.activeElement, i = at && handBarBox.contains(at) ? at.dataset.does : '', b = (text, title1, go, more) => { const e = el('button', {type: 'button', title: title1, onclick: go, ...more}, el('span', {textContent: text})); e.dataset.does = text; return e; };
  const tools = penTools().map(([kind, text, d1]) => { const e = b(text, `Add: ${text.toLowerCase()}. Press, or drag it onto the page`, () => { if (performance.now() - (hand.dropped || -1e3) > 300) penHere(kind); }, {className: 'pentool', onpointerdown: e => { if (!e.button) hand.lift = {kind, pid: e.pointerId, x: e.clientX, y: e.clientY}; }}); e.prepend(penSign(d1)); return e; });
  const line = b('Line', 'Draw a line: press the part it begins at, then the one it goes to', () => { hand.join = hand.join ? null : {from: null}; if (hand.form) handLeave(); penBar(); dirty(); cv.focus({preventScroll: true}); }, {className: 'pentool', disabled: !d.parts.length}); line.prepend(penSign('M2 12.5H8V4H13.5M10.6 1.2 13.6 4 10.6 6.8')); line.setAttribute('aria-pressed', !!hand.join);
  const said = el('span', {id: 'handsay', textContent: penHint(d)}), kept1 = el('span', {className: 'penkept' + (hand.note || handSaves() ? '' : ' pennot'), textContent: hand.note || (!handSaves() ? 'Not saved: this page is a file' : handList(d).length ? 'Saved' : '')}); said.setAttribute('role', 'status'); kept1.setAttribute('role', 'status'); handBarBox.classList.add('pen'); handBarBox.setAttribute('aria-label', 'Draw this sketch by hand');
  handBarBox.replaceChildren(...tools, line, el('i'), b('Undo', APPLE ? 'Undo (⌘Z)' : 'Undo (Ctrl+Z)', penUndo, {disabled: !handList(d).length}), b('Redo', APPLE ? 'Redo (⇧⌘Z)' : 'Redo (Ctrl+Y)', penRedo, {disabled: !penNext1(d).length}), el('i'), b('Title', 'Change the title of this sketch and the line below it', () => handForm({what: 'title'})), b('Arrange again', 'Let Overfly place the parts', () => handDo({what: 'layout', layout: null}), {disabled: !d.layout}), b('Done', 'Stop drawing (Escape)', () => handOff(), {className: 'go'}), el('div', {className: 'pentold'}, said, kept1)); handBarBox.hidden = false;
  if (i) ([...handBarBox.querySelectorAll('button')].find(b => b.dataset.does === i && !b.disabled) || cv).focus({preventScroll: true});
}
function penHint(d) {
  if (hand.join) return hand.join.from ? `Now press the part that the line from “${partOf1(d, hand.join.from).name}” goes to, or an empty place for a new part.` : 'Press the part where the line begins.'; if (hand.pull && hand.pull.moved) return 'Let go on a part to connect it, or on an empty place for a new part.';
  if (!d.parts.length) return 'Double-click the page to put the first part there, or press one of these.'; if (d.parts.length === 1) return 'Press a + beside the part for the next one, or drag from the + to where it should come.'; return 'Double-click: new part. Drag a +: line or next part. Drag a part: move it. Click: change it.';
}

/* ---- Drawn above the sketch while it is edited ---- */
function penRoad(pts) { g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]]; g.arcTo(...b, ...c, Math.min(8, Math.hypot(a[0] - b[0], a[1] - b[1]) / 2, Math.hypot(c[0] - b[0], c[1] - b[1]) / 2)); } const e = pts[pts.length - 1]; g.lineTo(...e); }
/* A line from box to box, over the sides that face each other. */
function penWire(a, b) {
  const dx = b.x + b.w / 2 - a.x - a.w / 2, dy = b.y + b.h / 2 - a.y - a.h / 2, flat = Math.abs(dx) / (a.w + b.w) > Math.abs(dy) / (a.h + b.h), s = Math.sign(flat ? dx : dy) || 1, p = flat ? [a.x + a.w / 2 + s * a.w / 2, a.y + a.h / 2] : [a.x + a.w / 2, a.y + a.h / 2 + s * a.h / 2], q = flat ? [b.x + b.w / 2 - s * b.w / 2, b.y + b.h / 2] : [b.x + b.w / 2, b.y + b.h / 2 - s * b.h / 2];
  const m = flat ? (p[0] + q[0]) / 2 : (p[1] + q[1]) / 2; penRoad(flat ? [p, [m, p[1]], [m, q[1]], q] : [p, [p[0], m], [q[0], m], q]); g.stroke(); g.setLineDash([]); const [x, y] = q, r = 6; g.beginPath(); if (flat) { g.moveTo(x, y); g.lineTo(x - s * r * 1.7, y - r * .8); g.lineTo(x - s * r * 1.7, y + r * .8); } else { g.moveTo(x, y); g.lineTo(x - r * .8, y - s * r * 1.7); g.lineTo(x + r * .8, y - s * r * 1.7); } g.fill();
}
function penGhost(q, kind) { g.globalAlpha = .75; partShape({kind, idea: true}, {...q, s: 1}, 1); g.fillStyle = P.tile; g.fill(); g.globalAlpha = 1; g.strokeStyle = P.hue; g.lineWidth = 1.6; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); const px = clamp(q.w * .075, 8, 14), s = clip(penName(kind), BOLD, px, q.w - 12); g.fillStyle = P.ink; put(s, q.x + (q.w - textW(s, BOLD) * px) / 2, q.y + q.h / 2 + .5, px, BOLD); }
function penTop(L) {
  const F = hand.form; if (F) { const at = [k, cx, cy, W, H, !!(L.lvl && L.lvl.said)].join(); if (F.at !== at) { F.at = at; if (F.t.what === 'step' && F.tag) F.t.i = Math.max(0, L.inflow.steps.findIndex(s => s.tag === F.tag)); handStand(); F.box.style.opacity = 1; } }
  g.globalAlpha = 1; g.setLineDash([]); const m = room(), mid1 = (m.l + W - m.r) / 2;
  if (!L.inflow.parts.length && !hand.lift) { const y = (m.t + H - m.b) / 2, say = (s, y, px, face, hue) => { g.fillStyle = hue; put(s, mid1 - textW(s, face) * px / 2, y, px, face); }, wide1 = Math.min(1, (W - 40) / 420), q = penSignAt(); g.strokeStyle = P.dim; g.lineWidth = 1.4; g.setLineDash([5, 4]); g.strokeRect(q.x, q.y, q.w, q.h); g.setLineDash([]); g.strokeStyle = P.hue; g.lineWidth = 2; g.beginPath(); g.moveTo(mid1 - 11, y - 52); g.lineTo(mid1 + 11, y - 52); g.moveTo(mid1, y - 63); g.lineTo(mid1, y - 41); g.stroke(); say('Double-click anywhere to begin', y + 26, 20 * wide1, BOLD, P.ink); say('Or press the +. A part appears, and you type its name.', y + 54, 14 * wide1, TEXT, P.soft); }
  const from = hand.pull && hand.pull.moved ? hand.pull : hand.join && hand.join.from && hand.at ? {id: hand.join.from, at: hand.at, to: hand.over && hand.over.what === 'part' && hand.over.id !== hand.join.from ? hand.over.id : null, join: true} : null, a = from && penRect(from.id);
  if (hand.join && hand.join.from) { const q = penRect(hand.join.from); if (q) { g.strokeStyle = P.hue; g.lineWidth = 2.5; g.strokeRect(q.x - 5, q.y - 5, q.w + 10, q.h + 10); } }
  if (a) {
    const to = from.to && penRect(from.to), near = !to && hits2({x: a.x - 14, y: a.y - 14, w: a.w + 28, h: a.h + 28}, ...from.at); if (!near) { const put1 = hand.put, spot1 = to ? null : penPlace1(L, penSpot(...from.at), ''), q = to || penBox(L, spot1, ''); hand.put = put1; if (!to) penGhost(q, ''); else { g.globalAlpha = .18; g.fillStyle = P.hue; g.fillRect(q.x - 4, q.y - 4, q.w + 8, q.h + 8); g.globalAlpha = 1; g.strokeStyle = P.hue; g.lineWidth = 2.5; g.strokeRect(q.x - 4, q.y - 4, q.w + 8, q.h + 8); } g.strokeStyle = g.fillStyle = P.hue; g.lineWidth = 2.4; g.setLineDash([5, 4]); penWire(a, q); }
  }
  const l = hand.lift; if (l && l.moved && l.at[1] > m.t) { const put1 = hand.put, spot1 = penPlace1(L, penSpot(...l.at), l.kind); penGhost(penBox(L, spot1, l.kind), l.kind); hand.put = put1; }
  const id = penShows(), q = id && penRect(id); if (penBig(q)) for (const [side, [x, y]] of Object.entries(penSpots(q))) { const on = hand.knob && hand.knob.knob && hand.knob.id === id && hand.knob.side === side, r = on ? 10 : 8; g.fillStyle = on ? P.hue : P.bg; g.strokeStyle = P.hue; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.strokeStyle = on ? P.on : P.hue; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x - r * .5, y); g.lineTo(x + r * .5, y); g.moveTo(x, y - r * .5); g.lineTo(x, y + r * .5); g.stroke(); }
}
