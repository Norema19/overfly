/* ---- What runs when a record is saved. In Salesforce one save sets off flows, triggers and rules in a fixed order, and nothing in
   the code says so. Here they stand in that order, for each object. ---- */
const PHASES = {3: ['Before it is saved', 'flows'], 4: ['Before it is saved', 'triggers'], 5: ['Checks', 'can refuse the save'], 8: ['After it is saved', 'triggers'], 11: ['After it is saved', 'workflow rules'], 13: ['After it is saved', 'processes'], 14: ['After it is saved', 'flows']};
const EVENTS1 = [['insert', 'Created'], ['update', 'Updated'], ['delete', 'Deleted'], ['undelete', 'Restored']];
const savesFor = o => (M.saves || []).find(s => s.object.toLowerCase() === (o || '').toLowerCase()); let event1 = null;
const anA = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
/* The objects that one automation saves in turn, by itself or through what it calls. */
function savesOn(n) { const out = new Set(), at = t => { if (t.type === 'database' && t.detail && /writes|deletes/.test(t.op || '')) out.add(t.detail); }; const from = n.step ? chartOf(n.parent).steps : [n]; for (const c of from) for (const t of c.touch || []) { at(t); t.reach.forEach(at); } return [...out]; }
/* The list for one object, with a choice of what happens to the record. `here` is the part it is shown for. */
function savePart(body, s, here) {
  const box = part(body, s.event ? 'When ' + s.object + ' is published' : 'When ' + anA(s.object) + ' is saved', '');
  const has = EVENTS1.filter(([e]) => s.rows.some(r => r.on.includes(e) && !r.idle)); let on = s.event ? 'publish' : has.some(([e]) => e === event1) && (!here || s.rows.some(r => r.node === here.id && r.on.includes(event1))) ? event1 : (has.find(([e]) => !here || s.rows.some(r => r.node === here.id && r.on.includes(e))) || has[0] || ['insert'])[0];
  const pick = el('div', {className: 'picks inset'}), list = el('div', {className: 'saves'}); if (has.length > 1) box.append(pick); box.append(list);
  const show = () => {
    pick.textContent = ''; for (const [e, name] of has) { const b = el('button', {textContent: name, onclick: () => { on = event1 = e; show(); }}); b.setAttribute('aria-pressed', on === e); pick.append(b); }
    list.textContent = ''; const rows = s.rows.filter(r => r.on.includes(on) && !r.idle && N.get(r.node)), idle = s.rows.filter(r => r.idle && r.on.includes(on)), later = rows.filter(r => r.later), then = new Map(); let no = 0;
    for (const step of [...new Set(rows.map(r => r.step))]) {
      const own = rows.filter(r => r.step === step), [name, note] = s.event ? ['Starts', step === 8 ? 'triggers' : 'flows'] : PHASES[step]; list.append(el('h4', {}, name, el('span', {textContent: note}))); const slot = el('div', {className: 'rows'}); list.append(slot);
      more(slot, list, own, r => {
        const n = N.get(r.node), saves = savesOn(n).filter(o => o !== s.object || step !== 3 && step !== 4), b = row(n, r.name, [r.kind, r.order ? 'order ' + r.order : '', r.only ? 'only if ' + r.only : '', saves.length ? 'can save ' + listOf(saves.slice(0, 3)) + (saves.length > 3 ? ' and more' : '') : ''].filter(Boolean).join(', '), String(++no)); if (here && n === here) b.setAttribute('aria-current', 'true');
        for (const o of saves) if (o !== s.object && !then.has(o)) then.set(o, r.name); return b;
      }, 10);
      const loose = own.filter(r => !r.order); if (loose.length > 1 && step !== 5 && step !== 11) list.append(el('p', {className: 'note', textContent: 'Salesforce does not promise an order between ' + (step === 14 || step === 3 ? 'the ' + loose.length + ' that have no order set.' : 'these ' + loose.length + '.')}));
    }
    /* A record that is saved along the way sets off its own list. */
    const next = [...then].filter(([o]) => (savesFor(o) || {rows: []}).rows.some(r => !r.idle)); if (next.length) { list.append(el('h4', {}, 'Goes on with', el('span', {textContent: 'other records saved on the way'}))); const slot = el('div', {className: 'rows'}); for (const [o, by] of next) { const b = row(root, o, 'can be saved by ' + by + ', which starts a list of its own', '→'); b.onclick = () => showSave(savesFor(o)); slot.append(b); } list.append(slot); }
    if (later.length) { list.append(el('h4', {}, 'Later', el('span', {textContent: 'on its own'}))); const slot = el('div', {className: 'rows'}); for (const r of later) slot.append(row(N.get(r.node), r.name, r.later.join('; '), '')); list.append(slot); }
    if (rows.some(r => r.step === 11)) list.append(el('p', {className: 'note', textContent: 'If a workflow rule changes a field, Salesforce runs the update triggers once more.'}));
    if (idle.length) list.append(el('p', {className: 'note', textContent: 'Not active, so left out: ' + listOf(idle.slice(0, 5).map(r => r.name)) + (idle.length > 5 ? ' and ' + (idle.length - 5) + ' more' : '') + '.'}));
    if (!rows.length) list.append(el('p', {className: 'note', textContent: 'Nothing in this project runs then.'}));
  }; show(); return box;
}
/* The sidebar for one object. */
function showSave(s) { sel = hot = null; const {top, body} = head(root, s.object, 'Everything in this project that a save sets off, in the order in which Salesforce runs it.', ''); top.querySelector('.kind').remove(); savePart(body, s); dirty(); }
/* In the overview: the objects with the most going on. */
function savesPart(body) {
  const all = (M.saves || []).filter(s => s.rows.some(r => !r.idle)); if (!all.length) return; const slot = el('div', {className: 'rows'}), box = part(body, 'When a record is saved', words(all.length, 'object'), slot);
  more(slot, box, all, s => { const live1 = s.rows.filter(r => !r.idle), kinds = new Map(); for (const id of new Set(live1.map(r => r.node))) { const r = live1.find(r => r.node === id), w = /trigger$/.test(r.kind) && !/flow/.test(r.kind) ? 'trigger' : /rule/.test(r.kind) ? 'rule' : 'flow'; kinds.set(w, (kinds.get(w) || 0) + 1); } const b = row(root, s.object, [...kinds].map(([w, c]) => words(c, w)).join(', ') + (s.event ? ', when it is published' : '')); b.onclick = () => showSave(s); return b; }, 5);
}
/* For a part that a save starts: the whole list, with this part marked in it. */
const savedBy = (body, n) => { for (const o of new Set((n.touch || []).filter(t => t.type === 'record' || t.type === 'event').map(t => t.detail))) { const s = savesFor(o); if (s) savePart(body, s, n); } };
