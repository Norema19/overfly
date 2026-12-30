/* ---- Changing the code. A part that shows its code can be changed in its card: you type, look at what will be different, and
   only then is it written to the file. The command does the writing (edit.js there), and sends back the map of the code as it is then. ---- */
const editLive = () => M.live && (location.protocol.startsWith('http') || M.live.demo);
const canEdit = n => !!n.code && !!editLive() && !isGone(n) && !(act && act.real) && M.sources[n.path] !== undefined;
let ed = null;                                      /* {n, file, start, end, was, text, look, busy, sure} */
/* The button in the heading of an open part. Gives the room it took. */
function editKey(n, x, y, u) {
  const w = textW('Edit', CODE) * 10 * u + 28 * u, h = 18 * u, X = x, Y = y - 9 * u, lit = overSide === n; if (h < 9) return 0;
  g.lineWidth = 1; if (lit) { g.fillStyle = P.line; g.fillRect(X, Y, w, h); } g.strokeStyle = g.fillStyle = tint(n); g.strokeRect(X, Y, w, h);
  g.beginPath(); g.moveTo(X + 7 * u, y + 4 * u); g.lineTo(X + 8 * u, y + u); g.lineTo(X + 13 * u, y - 4 * u); g.lineTo(X + 15 * u, y - 2 * u); g.lineTo(X + 10 * u, y + 3 * u); g.closePath(); g.stroke(); put('Edit', X + 21 * u, y + .5, 10 * u, CODE);
  spots.push({x: X - 4, y: Y - 4, w: w + 8, h: h + 8, n, of: n, side: true, edit: true, dive: dives.find(e => e.n === n && !e.done)}); return w + 14 * u;
}
async function editAsk(what, to = '/edit') {
  try { const res = await fetch(to, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({token: M.live.token, ...what})}), r = await res.json(); return res.ok ? r : {error: r.error || 'It could not be done.'}; }
  catch { return {error: 'The map is no longer running in your terminal, so nothing was written. Copy your text, and start the map again.', off: true}; }
}
const textOf = n => rawSet(n.path).slice(n.range.startLine - 1, n.range.endLine).join('\n');
const LANGNAME = {python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript', tsx: 'TypeScript', java: 'Java', kotlin: 'Kotlin', csharp: 'C#', go: 'Go', rust: 'Rust', ruby: 'Ruby', php: 'PHP', swift: 'Swift', c: 'C', cpp: 'C++'};
const editFile = () => ed.file.split('/').pop();

/* ---- The window over the card ---- */
const edBox = el('dialog', {id: 'edit'}); edBox.setAttribute('aria-labelledby', 'edname'); document.body.append(edBox);
/* It lies where the card is, in the part of the screen that nothing covers. */
function editPlace() {
  if (!ed) return; const m = room(), v = fly ? fly.v : {x: cx, y: cy, k}, q = rectOf(ed.n, v), full = {x: m.l, y: m.t - 4, w: W - m.l - m.r, h: H - m.t - m.b + 8}, w = Math.min(full.w, Math.max(560, q.w)), h = Math.min(full.h, Math.max(340, q.h));
  const s = edBox.style; s.width = w + 'px'; s.height = h + 'px'; s.left = clamp(q.x + (q.w - w) / 2, full.x, full.x + full.w - w) + 'px'; s.top = clamp(q.y + (q.h - h) / 2, full.y, full.y + full.h - h) + 'px';
}
async function editOpen(n) {
  if (!canEdit(n) || edBox.open || editing) return; editing = true; $('tip').hidden = true;
  /* The file may have changed since the map was made: then the map is read again first. */
  let note = ''; const r = await editAsk({file: n.path, seen: M.sources[n.path]}); editing = false;
  if (r.error) return toast(r.error, true); if (r.stale) { const m = twin(n, r.data); renewMap(r.data); if (!m || !canEdit(m)) return toast(title(n) + ' is no longer in ' + n.path + ' on disk. The map now shows the files as they are.', true); n = m; note = plainPath(n.path) + ' had changed on disk, so the map read it again. This is the code as it is now.'; }
  if (edBox.open) return; untoast();
  if (current() !== n || dives.length) { hot = null; if ($('panel').hidden || !wide()) { remember(); dives = []; moveTo(fit(n)); } else go(n); }
  ed = {n, file: n.path, start: n.range.startLine, end: n.range.endLine, was: textOf(n), text: textOf(n), look: false, busy: false, sure: false, note}; editDraw(); edBox.showModal(); editPlace(); ed.area.focus({preventScroll: true}); ed.area.setSelectionRange(0, 0);
}
let editing = false;
function editShut() { ed = null; edBox.close(); edBox.textContent = ''; cv.focus({preventScroll: true}); dirty(); }
const editDirty = () => !!ed && ed.text !== ed.was;
/* Typed text is not thrown away by one key. */
function editCancel() { if (!ed || ed.busy) return; if (editDirty() && !ed.sure) { ed.sure = true; ed.say('Your change is not saved. Close again to throw it away.', 'warn'); return; } editShut(); }
edBox.addEventListener('cancel', e => { e.preventDefault(); if (ed && ed.look && !ed.busy) editBack(); else editCancel(); });
/* The keys of the map stay out of it. */
edBox.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); if (ed.look && !ed.busy) editBack(); else editCancel(); } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); const b = edBox.querySelector('.go'); if (b && !b.disabled) b.click(); } });
addEventListener('beforeunload', e => { if (editDirty() || trial && trial.ed) e.preventDefault(); });
addEventListener('resize', () => requestAnimationFrame(editPlace));
function editBack() { ed.look = false; ed.fault = null; editDraw(); ed.area.focus({preventScroll: true}); if (ed.caret) { ed.area.setSelectionRange(...ed.caret); ed.scroller.scrollTop = ed.top; } }

/* A line in its colours. */
function editInk(text, toks) { const out = []; let at = 0; for (const [a, b, t] of toks || []) { if (a < at) continue; if (a > at) out.push(text.slice(at, a)); const s = el('span', {textContent: text.slice(a, b)}); s.style.color = 'var(--code-' + t + ')'; if (t === 'd') s.style.fontWeight = 600; out.push(s); at = b; } if (at < text.length) out.push(text.slice(at)); return out; }
const editToks = (text, n) => text.length > 120000 ? [] : lexed(text, n.language);
function editDraw() {
  const {n, look} = ed, x = el('button', {className: 'x', ariaLabel: 'Close', title: 'Close (Escape)', onclick: editCancel}); x.append($('shut').firstElementChild.cloneNode(true)); edBox.textContent = '';
  const say = el('p', {className: 'edsay'}), foot = el('div', {className: 'edfoot'}, say); say.setAttribute('role', 'status'); ed.say = (t, how = '') => { say.textContent = t; say.className = 'edsay ' + how; };
  edBox.append(el('div', {className: 'edtop'}, el('span', {className: 'cap', textContent: look ? 'What will change' : 'Edit ' + kindOf(n)}), el('h2', {id: 'edname', textContent: n.kind === 'docs' ? 'Documentation' : title(n)}), el('span', {className: 'edpath', textContent: ed.file + ' : ' + ed.start}), x));
  if (look) { editLook(foot); edBox.append(foot); return; }
  const ink = el('pre'), nos = el('div', {className: 'ednos'}), area = ed.area = el('textarea', {value: ed.text, spellcheck: false, autocomplete: 'off', wrap: 'off'}), stack = el('div', {className: 'edstack'}, ink, area), scroller = ed.scroller = el('div', {className: 'edcode'}, nos, stack);
  ink.setAttribute('aria-hidden', 'true'); nos.setAttribute('aria-hidden', 'true'); area.setAttribute('aria-label', 'Code of ' + title(n)); area.setAttribute('autocapitalize', 'off');
  const next = el('button', {className: 'go', textContent: 'See the change', title: (/Mac|iP/.test(navigator.platform) ? 'Command' : 'Ctrl') + ' and Enter', onclick: editReview});
  const paint = () => {
    const lines = ed.text.split('\n'), toks = editToks(ed.text, n); ink.replaceChildren(...lines.flatMap((l, i) => [...editInk(l, toks[i]), '\n'])); if (nos.children.length !== lines.length) nos.replaceChildren(...lines.map((_, i) => el('i', {textContent: ed.start + i})));
    next.disabled = !editDirty();
  };
  area.oninput = () => { ed.text = area.value; if (ed.sure || ed.note) { ed.sure = false; ed.note = ''; ed.say(hint); } paint(); }; area.onkeydown = editTyping;
  const hint = 'Nothing is written until you have seen the change.'; if (ed.note) ed.say(ed.note, 'warn'); else ed.say(hint);
  foot.append(el('button', {textContent: 'Cancel', onclick: editCancel}), next); edBox.append(scroller, foot); paint();
}
/* How this file is indented: with tabs, or by 4 or 2 spaces. */
function editUnit(text) { if (/^\t/m.test(text)) return '\t'; const leads = [...text.matchAll(/^( {2,})\S/gm)].map(m => m[1].length); return ' '.repeat(leads.filter(n => n % 4).length > leads.length * .15 ? 2 : 4); }
/* Tab sets the text in, Enter keeps the indent. Both go through the browser, so its own undo knows them. */
function editTyping(e) {
  if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return; const a = e.target, v = a.value, s = a.selectionStart, t = a.selectionEnd, from = s ? v.lastIndexOf('\n', s - 1) + 1 : 0,
    unit = editUnit(M.sources[ed.file]);
  const type = text => document.execCommand('insertText', false, text) || (a.setRangeText(text, a.selectionStart, a.selectionEnd, 'end'), a.dispatchEvent(new Event('input')));
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const lead = v.slice(from, s).match(/^[ \t]*/)[0], opens = /[{([:]\s*$/.test(v.slice(from, s)); type('\n' + lead + (opens ? unit : '')); }
  else if (e.key === 'Tab') {
    e.preventDefault(); if (s === t && !e.shiftKey) return type(unit);
    let to = v.indexOf('\n', t > s && v[t - 1] === '\n' ? t - 1 : t); if (to < 0) to = v.length; const old = v.slice(from, to), now = old.split('\n').map(l => e.shiftKey ? l.startsWith('\t') ? l.slice(1) : l.replace(new RegExp('^ {1,' + (unit === '\t' ? 4 : unit.length) + '}'), '') : l && unit + l).join('\n'); if (now === old) return;
    a.setSelectionRange(from, to); if (now) type(now); else document.execCommand('delete'); if (s === t) { const p = Math.max(from, s - (old.length - now.length)); a.setSelectionRange(p, p); } else a.setSelectionRange(from, from + now.length);
  }
}

/* ---- The change, before it is written ---- */
/* Which lines stay, come and go: [0 | 1 | 2, line of a, line of b]. What went comes first, then what came. */
function lineDiff(a, b) {
  let s = 0, e = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++; while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const n = a.length - s - e, m = b.length - s - e, out = []; for (let i = 0; i < s; i++) out.push([0, i, i]);
  let i = 0, j = 0; if (n * m && n * m < 9e6) {
    const T = new Uint16Array((n + 1) * (m + 1)), at = (i, j) => i * (m + 1) + j; for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[at(i, j)] = a[s + i] === b[s + j] ? T[at(i + 1, j + 1)] + 1 : Math.max(T[at(i + 1, j)], T[at(i, j + 1)]);
    let came = []; while (i < n && j < m) if (a[s + i] === b[s + j]) { out.push(...came, [0, s + i++, s + j++]); came = []; } else if (T[at(i + 1, j)] >= T[at(i, j + 1)]) out.push([2, s + i++, -1]); else came.push([1, -1, s + j++]);
    while (i < n) out.push([2, s + i++, -1]); out.push(...came);
  }
  while (i < n) out.push([2, s + i++, -1]); while (j < m) out.push([1, -1, s + j++]); for (let q = 0; q < e; q++) out.push([0, a.length - e + q, b.length - e + q]); return out;
}
const editParts = () => [ed.was.split('\n'), ed.text === '' ? [] : ed.text.split('\n')];
function faultSaid(f, lang) {
  const l = 'Line ' + f.line, said = {deep: l + ' is indented more than the line before it, and nothing there starts a block.', shallow: l + ' should be indented more: the line before it starts a block.', uneven: l + ' is indented in a way that fits none of the lines above it.', open: 'The "' + f.sign + '" on line ' + f.line + ' is never closed.', closes: 'The "' + f.sign + '" on line ' + f.line + ' does not close anything that is open there.', quote: 'The text that starts on line ' + f.line + ' does not end there: a quote is missing.'}[f.why]; if (said) return said;
  if (f.missing && /^\W+$/.test(f.missing)) return 'A "' + f.missing + '" seems to be missing near line ' + f.line + '.';
  return f.from ? 'With this change the file does not read as ' + lang + ' any more. Look at ' + (f.from === f.to ? 'line ' + f.from : 'lines ' + f.from + ' to ' + f.to) + '.' : l + ' does not read as ' + lang + '.';
}
function editLook(foot) {
  const [a, b] = editParts(), rows = lineDiff(a, b), ta = editToks(ed.was, ed.n), tb = editToks(ed.text, ed.n), add = rows.filter(r => r[0] === 1).length, del = rows.filter(r => r[0] === 2).length;
  /* Only what is near a change is shown. */
  const near = new Set(); rows.forEach((r, i) => { if (r[0]) for (let j = i - 4; j <= i + 4; j++) near.add(j); }); const list = el('div', {className: 'eddiff'}); let hid = 0;
  const gap = () => { if (hid) list.append(el('div', {className: 'gap', textContent: words(hid, 'line') + ' that ' + (hid === 1 ? 'stays' : 'stay') + ' the same'})); hid = 0; };
  rows.forEach(([kind, i, j], at) => { if (!near.has(at)) return hid++; gap(); const t = kind === 2 ? a[i] : b[j]; list.append(el('div', {className: ['', 'added', 'removed'][kind]}, el('i', {textContent: kind === 2 ? '−' : kind === 1 ? '+' : ''}), el('i', {textContent: ed.start + (kind === 2 ? i : j)}), el('code', {}, ...(editInk(t, (kind === 2 ? ta[i] : tb[j])).concat(t ? [] : [' ']))))); }); gap();
  const used = ed.n.usedBy ? ed.n.usedBy.size : 0, sum = el('p', {className: 'chg-say'}, el('i', {className: 'added', textContent: '+' + add}), el('i', {className: 'removed', textContent: '−' + del}), 'lines in ' + ed.file + '.' + (!b.length ? ' This takes ' + title(ed.n) + ' out of the file.' : '') + (used ? ' ' + words(used, 'part uses', 'parts use') + ' this.' : ''));
  const fault = ed.fault ? [el('p', {className: 'edwarn', textContent: faultSaid(ed.fault, LANGNAME[ed.n.language] || 'code') + ' You can still save it.'})] : [];
  const save = el('button', {className: 'go', textContent: ed.busy ? 'Saving…' : M.live.demo ? 'Save in this page' : 'Save to ' + editFile(), disabled: ed.busy, onclick: editSave}); ed.say(ed.busy ? '' : 'Not written yet. You can undo it after saving.');
  foot.append(el('button', {textContent: 'Back to editing', disabled: ed.busy, onclick: editBack}), ...(runLive() ? [el('button', {textContent: 'Run before and after', title: 'Run one scenario with the code as it is and with this change, and see what behaves differently. Nothing is saved.', disabled: ed.busy, onclick: bothFromEdit})] : []), save); edBox.append(el('div', {className: 'edcode look'}, sum, ...fault, list));
}
async function editReview() {
  if (ed.busy || !editDirty()) return; const me = ed; me.caret = [me.area.selectionStart, me.area.selectionEnd]; me.top = me.scroller.scrollTop; me.busy = true; edBox.querySelector('.go').disabled = true; me.area.readOnly = true;
  const r = await editAsk({file: me.file, start: me.start, end: me.end, seen: M.sources[me.file], text: me.text}); if (ed !== me) return; me.busy = false; me.area.readOnly = false; if (editStale(r)) return; edBox.querySelector('.go').disabled = false; if (r.error) return me.say(r.error, 'bad');
  me.fault = r.fault || null; me.look = true; editDraw(); edBox.querySelector('.go').focus({preventScroll: true});
}
/* Someone else changed the file. What you typed is kept, and the change is now seen against the code as it is. */
function editStale(r) {
  if (!r.stale) return false; const me = ed, old = me.n, m = twin(old, r.data); renewMap(r.data); me.look = false; me.fault = null;
  if (!m) { me.lost = true; me.note = title(old) + ' is no longer in ' + me.file + ' on disk, so this can not be saved. Nothing was written; copy your text if you want to keep it.'; editDraw(); edBox.querySelector('.go').hidden = true; return true; }
  const same = textOf(m) === me.was; Object.assign(me, {n: m, file: m.path, start: m.range.startLine, end: m.range.endLine, was: textOf(m)}); me.note = same ? editFile() + ' changed on disk, but not in this part. Nothing was written yet; look at the change again.' : 'This code was changed on disk in the meantime. Nothing was written. Your text is kept: look at the change again to see what saving would replace.'; editDraw(); editPlace(); return true;
}
async function editSave() {
  if (ed.busy) return; const me = ed; me.busy = true; editDraw(); const r = await editAsk({file: me.file, start: me.start, end: me.end, seen: M.sources[me.file], text: me.text, save: true, label: title(me.n)}); if (ed !== me) return; me.busy = false;
  if (editStale(r)) return; if (r.error) { editDraw(); return me.say(r.error, 'bad'); }
  const rows = lineDiff(...editParts()), n = me.n, what = title(n), file = me.file; editShut(); if (r.failed) return toast('Saved ' + file + ', but the map could not be made again: ' + r.failed, true);
  if (r.data) { M.live.undo = r.undo; renewMap(r.data); } toast('Saved ' + what + ' in ' + (M.live.demo ? 'this page' : file) + ', +' + rows.filter(q => q[0] === 1).length + ' −' + rows.filter(q => q[0] === 2).length, false, true);
}
async function editUndo() {
  if (editing || edBox.open || !M.live || !M.live.undo) return; editing = true; const r = await editAsk({}, '/undo'); editing = false; if (r.error) return toast(r.error, true);
  if (r.data) { M.live.undo = r.undo; renewMap(r.data); } toast(r.failed ? 'Put back ' + r.file + ', but the map could not be made again: ' + r.failed : 'Undone: ' + r.label + ' is as it was before.', !!r.failed);
}
/* In the list of changes, the last edit can be undone at any time. */
function undoRow(top) { const u = editLive() && M.live.undo; if (u) top.append(el('p', {className: 'chg-say'}, 'Last edit here: ' + u.label, el('button', {className: 'undo', textContent: 'Undo', title: 'Put ' + u.file + ' back as it was before this edit', onclick: editUndo}), ...(runLive() && u.at ? [el('button', {className: 'undo', textContent: 'Run before and after', title: 'Run one scenario with the code from before this edit and with the edit, and see what behaves differently', onclick: bothLast})] : []))); }

/* ---- What was done, in one line above the bar at the bottom ---- */
const tip2 = el('div', {id: 'toast', hidden: true}); tip2.setAttribute('role', 'status'); document.body.append(tip2); let toastAt = 0;
function untoast() { clearTimeout(toastAt); tip2.hidden = true; }
function toast(text, bad, undo) { clearTimeout(toastAt); tip2.className = bad ? 'bad' : ''; $('hint').style.opacity = 0; tip2.replaceChildren(el('span', {textContent: text})); if (undo && M.live.undo) tip2.append(el('button', {className: 'undo', textContent: 'Undo', onclick: editUndo}), ...(runLive() && M.live.undo.at ? [el('button', {className: 'undo', textContent: 'Run before and after', onclick: bothLast})] : [])); tip2.append(el('button', {className: 'undo', textContent: 'Close', onclick: () => { untoast(); cv.focus({preventScroll: true}); }})); tip2.hidden = false; toastAt = setTimeout(untoast, undo || bad ? 15000 : 6000); }

/* ---- The map after an edit: new parts, the same view ---- */
/* The same part in the new map. Names last; the ids of variables, notes and loose code hold their line, so those are found by what they are called. */
function twin(n, data) {
  const list = data ? data.nodes : nodes, id = list.find(m => m.id === n.id && m.kind === n.kind && m.name === n.name); if (id && !/variable|block|docs/.test(n.kind)) return id;
  const up = n.parent && n.parent.id, from = n.range ? n.range.startLine : 0, like = list.filter(m => m.kind === n.kind && m.name === n.name && m.path === n.path && !isGone(m) && (m.parent && m.parent.id || m.parent) === up); return like.sort((a, b) => Math.abs((a.range ? a.range.startLine : 0) - from) - Math.abs((b.range ? b.range.startLine : 0) - from))[0] || null;
}
function renewMap(data) {
  const said1 = taleHeld();
  const flow = mask && data !== M ? {key: mask.d.key, sketch: isSketch(mask.d), lv: mask.lv.id, step: mask.step, view: heldView()} : null; if (flow) maskClose();
  const old = root, live2 = M.live, had = !!M.changes, runs2 = (M.runs || []).filter(r => !r.read && !r.pair && (r.files || []).every(p => M.sources[p] === data.sources[p] || r.texts && p in r.texts)), was = {only, sel, listing, shown: !$('panel').hidden}, way = route && route.from && route.to ? {from: route.from.id, to: route.to.id, shown: routing} : null; if (fly) { [cx, cy, k] = [fly.v.x, fly.v.y, fly.v.k]; fly = null; }
  act = null; dives = []; pend = 0; const now = {x: cx, y: cy, k}, been = past.length, held = [now, ...[...past, ...ahead].map(p => ({...p, act: null, at: null}))].map(anchor), at = twin2 => { for (let p = twin2; p; p = p.parent) { if (p === old) return root; const m = twin(p); if (m) return m; } return root; };
  marked = glance = overRow = overSide = overWire = null; load({...data, live: live2, runs: runs2}); for (const r of runs2) delete r.calls;
  if (lens) lens.grow = 0; lens = hot = null; held.forEach(a => { a.n = at(a.n); regain(a); }); [cx, cy, k] = [now.x, now.y, now.k]; byKey = false; for (const [i, a] of held.slice(1).entries()) { if (a.v.sel) { const m = at(a.v.sel); a.v.sel = m === root ? null : m; } (i < been ? past : ahead).push(a.v); } backs();
  if (was.only && kindsHere.includes(was.only)) only = was.only; bar(trailKey || root); if (!had && M.changes) dimRest = false; if (lister.of === old) lister.of = root; if (!M.changes && /changes|near/.test(lister.kind)) { lister.kind = null; was.listing = false; }
  teaching = false; $('hint').style.opacity = 0; hold();
  if (was.listing && was.shown) { sel = was.sel ? at(was.sel) : null; showList(); } else if (was.sel && at(was.sel) !== root) choose(at(was.sel)); else if (!was.shown) choose(null); else if (wide()) overview();
  if (way) routeAgain(way); whole.k = fitAll(root).k; dirty(); if (flow) maskAgain(flow); taleAgain(said1);
}
addEventListener('keydown', e => {
  if (!M || edBox.open || $('dlg').open || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (/^z$/i.test(e.key) && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) { if (editLive() && M.live.undo && !(act && act.real)) { e.preventDefault(); editUndo(); } return; }
  if (!/^e$/i.test(e.key) || e.metaKey || e.ctrlKey || e.altKey || act && act.real) return; const n = live() ? live().n : byKey && hot && !hot.link ? hot : lens && hot === lens ? lens : current().code ? current() : sel; if (n && canEdit(n)) { e.preventDefault(); editOpen(n); }
});
