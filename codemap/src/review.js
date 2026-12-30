/* ---- Changes: what is new, different or gone since an earlier state of the code. The command puts `change` on those parts and
   adds the ones that are gone, with their old text. Here they get a mark on the map, their lines in the code, and a list. ---- */
const CHANGE = {get added() { return P.add; }, get changed() { return P.mod; }, get removed() { return P.del; }}, SIGN = {added: '+', changed: '~', removed: '−'}, SAID = {added: 'New', changed: 'Changed', removed: 'Removed'};
/* A file that only has another name now is not said to be changed. */
const saidOf = n => n.change.from ? (n.change.moved ? n.change.named ? 'Moved, renamed' : 'Moved' : 'Renamed') + (n.change.add || n.change.del ? ', changed' : '') : SAID[n.change.s], plainPath = s => s.replace('(before)/', '');
let changeList = [], dimRest = true, nearList = null, lostEdges = [];
const touched = n => !!n.delta && (n.delta.n > 0 || !!n.change);
const isGone = n => !!n.change && n.change.s === 'removed';
/* A change at its own place: the function that reads differently, not the file and the folder around it; what is new or gone, once and as a whole.
   What moved or has another name is a change of its own, also when something inside it reads differently. */
const isChange = n => !!n.change && (n.change.s === 'changed' ? !!n.change.from || !n.kids.some(c => c.change) : !(n.parent && n.parent.change && n.parent.change.s === n.change.s));
function readChanges() {
  changeList = []; nearList = null; $('chg').hidden = !M.changes; for (const e of document.querySelectorAll('#key .chg')) e.hidden = !M.changes; if (!M.changes) return;
  const of = n => n.delta ||= {n: 0, add: 0, del: 0, added: 0, changed: 0, removed: 0};
  for (const n of nodes) if (n.change) { of(n).add = n.change.add; n.delta.del = n.change.del; }
  for (const n of nodes) {
    if (isChange(n)) { changeList.push(n); for (let p = n; p; p = p.parent) { of(p).n++; p.delta[n.change.s]++; } }
    /* A folder has no lines of its own: it counts those of its files. */
    if (n.kind === 'file' && n.change) for (let p = n.parent; p; p = p.parent) if (p.kind === 'folder' || p.kind === 'project') { of(p).add += n.change.add; p.delta.del += n.change.del; }
  }
  try { seenSet = new Set(JSON.parse(localStorage.getItem(seenStore()) || '[]')); } catch { seenSet = new Set(); }
  countSeen();
}
/* ---- Seen: the changes you have checked. A change is known by where it is and what it says, not by its line, so it stays ticked when
   you make the page again, and counts as not seen once more when it reads differently. Kept in this browser, per project. ---- */
let seenSet = new Set(), hideSeen = false;
const seenStore = () => 'codemap-seen:' + root.name, hashOf = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
function seenKey(n) {
  if (n.seenKey) return n.seenKey; const c = n.change, rows = c.rows;
  const text = rows ? rows.filter(r => r & 3).map(r => ((r & 3) === 2 ? '-' : '+') + (rawSet((r & 3) === 2 ? c.old : n.path)[(r >> 2) - 1] || '')).join('\n') : n.range ? rawSet(n.path).slice(n.range.startLine - 1, n.range.endLine).join('\n') : '';
  return n.seenKey = [n.kind, plainPath(n.path || ''), title(n), c.s, c.from || '', hashOf(text)].join('|');
}
const isSeen = n => !!n.change && seenSet.has(seenKey(n)), seenIn = n => changeList.filter(m => m === n || inside(m, n)), leftIn = n => n.delta ? n.delta.n - (n.delta.seen || 0) : 0;
function countSeen() {
  for (const n of nodes) if (n.delta) n.delta.seen = 0; let all = 0; for (const n of changeList) if (isSeen(n)) { all++; for (let p = n; p; p = p.parent) p.delta.seen++; }
  const b = $('chg').lastElementChild, left = changeList.length - all; b.textContent = all ? left ? left + ' left' : '✓' : changeList.length; b.className = all && !left ? 'done' : ''; return all;
}
function setSeen(list, on) {
  for (const n of list) on ? seenSet.add(seenKey(n)) : seenSet.delete(seenKey(n)); try { localStorage.setItem(seenStore(), JSON.stringify([...seenSet].slice(-5000))); } catch {}
  countSeen(); if (reviewing()) showList(); else if (sel && !$('panel').hidden && !listing) choose(sel); dirty();
}
/* S ticks the change you are at and goes to the next one that is left; once more takes the tick away. At a place, it is all the changes inside. */
function tickHere() {
  let n = sel; while (n && !(n.delta && n.delta.n)) n = n.parent; if (!n || n === root) return; let own = n; while (own && !isChange(own)) own = own.parent; const list = own ? [own] : seenIn(n), on = list.some(m => !isSeen(m));
  setSeen(list, on); if (on && changeList.some(m => !isSeen(m))) stepChange(1);
}
const changeHue = n => CHANGE[n.change ? n.change.s : n.delta.added === n.delta.n ? 'added' : n.delta.removed === n.delta.n ? 'removed' : 'changed'];
/* The mark on a part with a change: its sign, or for a place how many changes are in it. It sits on the top edge, where nothing else is written. */
function changeTag(n, q, a) {
  const d = n.delta; if (!d || !d.n) return; const c = changeHue(n); g.globalAlpha = a; g.fillStyle = c;
  if (q.w < 46 || q.h < 12) { g.fillRect(q.x - 1, q.y - 1, Math.min(3, q.w), q.h + 2); return; }
  const done = !leftIn(n); if (done) g.globalAlpha = a * .75;
  const s = clamp(q.s || 1, .8, 1.1), t = done ? '✓' : isChange(n) ? SIGN[n.change.s] : String(leftIn(n)), px = 10.5 * s, tw = textW(t, CODEB) * px, w = Math.max(15 * s, tw + 9 * s), h = 14 * s, x = Math.min(q.x + q.w, W - room().r) - w - 7 * s, y = q.y - h / 2;
  if (x < q.x + 4) return; if (done) { g.fillStyle = P.on; g.fillRect(x, y, w, h); g.strokeStyle = c; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w - 1, h - 1); g.fillStyle = c; } else { g.fillRect(x, y, w, h); g.fillStyle = P.on; }
  put(t, x + (w - tw) / 2, y + h / 2 + .5, px, CODEB);
}
/* The same mark inside a row of a card: x is its right end. Gives the room it took. */
function changeChip(n, x, y, u) {
  const done = n.delta.n > 0 && !leftIn(n), t = done ? '✓' : isChange(n) ? SIGN[n.change.s] : n.delta.n ? String(leftIn(n)) : SIGN[n.change.s], px = 10 * u, tw = textW(t, CODEB) * px, w = Math.max(14 * u, tw + 8 * u), h = 13 * u, was = g.fillStyle;
  g.fillStyle = changeHue(n); if (done) { g.strokeStyle = g.fillStyle; g.lineWidth = 1; g.strokeRect(x - w + .5, y - h / 2 + .5, w - 1, h - 1); } else { g.fillRect(x - w, y - h / 2, w, h); g.fillStyle = P.on; }
  put(t, x - w + (w - tw) / 2, y + .5, px, CODEB); g.fillStyle = was; return w + 6 * u;
}
/* In words and numbers: "Changed  +2 −2 lines", or for a place "3 changes  +10 −4 lines". Gives the width it took. */
function changeNote(n, x, y, px, p = 1, max = 1e9) {
  const d = n.delta; if (!d || !d.n) return 0; const own = isChange(n), name = own ? saidOf(n) + (isSeen(n) ? ', seen' : '') : words(d.n, 'change') + (d.seen ? d.seen === d.n ? ', all seen' : ', ' + (d.n - d.seen) + ' left' : ''); let at = x;
  g.fillStyle = changeHue(n); at += put(name, at, y, px, CODEB, max, p) + px * .9;
  if (d.add && at - x < max - px * 4) { g.fillStyle = CHANGE.added; at += put('+' + d.add, at, y, px, CODE, undefined, p) + px * .6; }
  if (d.del && at - x < max - px * 4) { g.fillStyle = CHANGE.removed; at += put('−' + d.del, at, y, px, CODE, undefined, p) + px * .6; }
  if ((d.add || d.del) && at - x < max - px * 4) { g.fillStyle = P.dim; at += put(d.add + d.del === 1 ? 'line' : 'lines', at, y, px, CODE, undefined, p); }
  return at - x;
}

/* ---- Code. A part that reads differently shows its lines as they are now, and between them the lines that went. Each row is a
   line number times four, plus 0 for a line that stayed, 1 for one that came, 2 for one that went (numbered as it was before). ---- */
const rowCount = n => n.change && n.change.rows ? n.change.rows.length : n.loc;
/* The old text is read like a part of its own, with the same left edge. */
const oldSide = n => { const o = n.oldSide ||= {path: n.change.old, ind: 0}; o.ind = n.ind; return o; };
/* What stands in a row: its line, 0, 1 or 2, and where to read it. Nothing past the end. */
function rowAt(n, i) {
  const c = n.change; if (!c || !c.rows) { const no = n.range.startLine + i; return no > n.range.endLine ? null : [no, c ? c.s === 'added' ? 1 : c.s === 'removed' ? 2 : 0 : 0, n]; }
  const r = c.rows[i]; return r === undefined ? null : [r >> 2, r & 3, (r & 3) === 2 ? oldSide(n) : n];
}
/* The row a line of the code as it is now stands in. */
const rowOf = (n, line) => { const r = n.change && n.change.rows; if (!r) return line - n.range.startLine; const i = r.findIndex(v => v >> 2 === line && (v & 3) !== 2); return i < 0 ? 0 : i; };
const ROWHUE = [null, 'add', 'del'];
/* Where a line was rewritten, the part of it that is different stands out: [row, first column, last column], for the old line and the new. */
function rowSpans(n) {
  const c = n.change; if (c.spans) return c.spans; const out = c.spans = new Map(), rows = c.rows || [], text = i => lineSet((rows[i] & 3) === 2 ? c.old : n.path)[(rows[i] >> 2) - 1] || '';
  for (let i = 0; i < rows.length;) {
    if ((rows[i] & 3) !== 2) { i++; continue; } let j = i; while ((rows[j] & 3) === 2) j++; let e = j; while ((rows[e] & 3) === 1) e++;
    if (j - i === e - j) for (let q = 0; q < j - i; q++) { const a = text(i + q), b = text(j + q); let s = 0, t = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++; while (t < a.length - s && t < b.length - s && a[a.length - 1 - t] === b[b.length - 1 - t]) t++; if (s + t > 3 && (a.length - s - t) + (b.length - s - t) < (a.length + b.length) * .7) { out.set(i + q, [s, a.length - t]); out.set(j + q, [s, b.length - t]); } }
    i = e;
  }
  return out;
}

/* ---- The sidebar of one part ---- */
function changePart(body, n) {
  const d = n.delta; if (!d || !d.n) return; const c = n.change, own = isChange(n), kids = [];
  const say = el('p', {className: 'chg-say'}, el('b', {className: n.change ? c.s : 'changed', textContent: own ? saidOf(n) : words(d.n, 'change') + ' inside'}), ...(d.add ? [el('i', {className: 'added', textContent: '+' + d.add})] : []), ...(d.del ? [el('i', {className: 'removed', textContent: '−' + d.del})] : []), d.add || d.del ? (d.add + d.del === 1 ? 'line' : 'lines') : '');
  { const list = own ? [n] : seenIn(n), left = list.filter(m => !isSeen(m)).length; say.append(el('button', {className: 'undo', textContent: left ? own ? 'Mark as seen' : left === list.length ? 'Mark all as seen' : 'Mark the ' + left + ' left as seen' : 'Seen ✓', title: (left ? 'You have checked this' : 'Take the tick away') + ' (S)', onclick: () => setSeen(list, left > 0)})); }
  kids.push(say); if (c && c.from) kids.push(el('p', {className: 'note', textContent: 'Was ' + (c.moved ? 'in ' : '') + c.from + ' before.', style: 'padding:0 18px 6px'}));
  if (c && c.was) kids.push(el('h3', {className: 'cap', textContent: 'Before'}), el('pre', {textContent: c.was}));
  if (own && c.s === 'removed') kids.push(el('p', {className: 'note', textContent: 'This is gone. The map shows it as it was, where it was.', style: 'padding:0 18px 6px'}));
  if (own && c.s === 'changed' && n.usedBy && n.usedBy.size) kids.push(el('p', {className: 'note', textContent: words(n.usedBy.size, 'part uses', 'parts use') + ' this. They are listed below, under "Used by".', style: 'padding:0 18px 6px'}));
  if (!own || n.kids.some(k => k.delta && k.delta.n)) { const here = changeList.filter(m => m !== n && inside(m, n)); kids.push(el('div', {className: 'rows'}, ...here.slice(0, 8).map(m => row(m, title(m), plainPath(where(m)), SIGN[m.change.s] + ' ')))); if (here.length > 8) kids.push(el('p', {className: 'note', textContent: 'and ' + (here.length - 8) + ' more, in the list of changes.', style: 'padding:6px 18px 0'})); }
  part(body, 'What changed', M.changes.base.name ? 'since ' + M.changes.base.name : '', ...kids);
}

/* ---- The list. Parts that did not change themselves but use one that did: the places where a change can be felt. ---- */
function nearChanges() {
  if (nearList) return nearList; const hit = new Map();
  for (const c of changeList) if (c.change.s === 'changed' && !/docs|block/.test(c.kind)) (function walk(m) { for (const e of m.ins) { let a = e.a; if (a.kind === 'block' && /^(Imports|Definition)$/.test(a.name)) continue; if (a.delta && a.delta.n || inside(a, c)) continue; if (!hit.has(a)) hit.set(a, new Set()); hit.get(a).add(c); } m.kids.forEach(walk); })(c);
  for (const [a, set] of hit) a.near = [...set]; return nearList = [...hit.keys()];
}
const CHANGE_COLS = {
  name: ['Name', n => n.seq, 'In the order of the files'],
  used: ['Used by', n => n.raw[3], 'How many parts of the code use it. A change to what much depends on is worth reading first'],
  add: ['+', n => n.delta ? n.delta.add : 0, 'Lines that came'],
  del: ['−', n => n.delta ? n.delta.del : 0, 'Lines that went'],
};
/* What stands above the rows of the changes. */
function changeTop(top, kind, again) {
  const c = M.changes, f = c.files, files = f.added + f.changed + f.removed;
  undoRow(top); if (kind === 'near') return top.append(el('p', {className: 'chg-about', textContent: 'These did not change, but they use something that did. Look here for what the changes might break.'}));
  top.append(el('p', {className: 'chg-about', textContent: c.about}));
  const sum = el('p', {className: 'chg-say'}, el('i', {className: 'added', textContent: '+' + c.add}), el('i', {className: 'removed', textContent: '−' + c.del}), 'lines in ' + words(files, 'file') + (c.other.length ? ', and ' + words(c.other.length, 'file') + ' that ' + (c.other.length === 1 ? 'is' : 'are') + ' not code' : ''));
  /* Without a change in the code, the other files are all there is to say, so they are in sight. */
  const rest = c.other.length ? el('details', {className: 'chg-rest', open: !files}, el('summary', {textContent: words(c.other.length, 'file') + ' that ' + (c.other.length === 1 ? 'is' : 'are') + ' not on the map'}), ...c.other.slice(0, 60).map(o => el('div', {}, el('i', {className: o.s, textContent: SIGN[o.s]}), o.path)), ...(c.other.length > 60 ? [el('div', {textContent: 'and ' + (c.other.length - 60) + ' more'})] : [])) : '';
  if (c.links && c.links.added + c.links.removed) top.append(el('p', {className: 'chg-say'}, 'Links:', el('i', {className: 'added', textContent: c.links.added + ' new'}), el('i', {className: 'removed', textContent: c.links.removed + ' gone'})));
  const away = hiddenParts.filter(isChange).length; if (away) top.append(el('p', {className: 'chg-say'}, words(away, 'change') + ' in hidden tests', el('button', {className: 'undo', textContent: 'Show tests', onclick: toggleTests})));
  const box = el('input', {type: 'checkbox', checked: dimRest, onchange: () => { dimRest = box.checked; dirty(); }}); const seen = changeList.filter(isSeen).length, hide = el('input', {type: 'checkbox', checked: hideSeen, onchange: () => { hideSeen = hide.checked; showList(); }});
  top.append(sum, rest, el('div', {className: 'chg-opts'}, el('label', {className: 'tests'}, box, 'Dim what did not change'), el('label', {className: 'tests', title: 'Tick a change in the list, or press S, when you have checked it'}, hide, seen + ' of ' + changeList.length + ' seen, hide them'), ...(seen ? [el('button', {className: 'undo', textContent: 'Start over', title: 'Take all the ticks away', onclick: () => setSeen(changeList, false)})] : [])));
}
/* The button at the top, and C. */
const reviewing = () => listing && /changes|near/.test(lister.kind);
function toggleChanges() { if (!M.changes) return; if (reviewing()) { shutSide(); return cv.focus({preventScroll: true}); } Object.assign(lister, {of: root, kind: 'changes', most: 100, y: 0}); showList(); }
/* N and P go from one change to the next, in the order of the list when it is open. */
function stepChange(dir) {
  if (!changeList.length || act) return; const rows = reviewing() && lister.kind === 'changes' ? [...$('panel').querySelectorAll('tbody tr')].map(r => r.of) : changeList;
  /* While some are left to check, those come first: the ones that are ticked are passed over. */
  let i = -1; for (let p = sel; p && i < 0; p = p.parent) i = rows.indexOf(p); const some = rows.some(n => !isSeen(n)); if (!rows.length) return;
  for (let k = 0; k < rows.length; k++) { i = (i + dir + rows.length) % rows.length; if (!some || !isSeen(rows[i])) break; } go(rows[i] || rows[0]);
}
$('chg').onclick = toggleChanges;
addEventListener('keydown', e => { if (!M || !M.changes || e.metaKey || e.ctrlKey || e.altKey || $('dlg').open || document.body.classList.contains('running') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; if (/^c$/i.test(e.key)) toggleChanges(); else if (/^n$/i.test(e.key)) stepChange(1); else if (/^p$/i.test(e.key)) stepChange(-1); else if (/^s$/i.test(e.key)) tickHere(); });

/* ---- Links that came and went. Between two parts that lie side by side in one place, a link that is gone gets a pair of its own,
   unless the two are still linked. ---- */
function lostPairs() {
  for (const e of lostEdges) {
    const over = new Set(); for (let p = e.b; p; p = p.parent) over.add(p); let top = e.a, prev = null; for (; top && !over.has(top); prev = top, top = top.parent); let last = null; for (let p = e.b; p && p !== top; last = p, p = p.parent);
    if (!top || !prev || !last || prev === last) continue; const key = prev.seq < last.seq ? prev.seq + ' ' + last.seq : last.seq + ' ' + prev.seq, m = top.pair || (top.pair = new Map()); let v = m.get(key); if (!v) m.set(key, v = {a: prev, b: last, count: 0, ab: 0, ba: 0});
    v.lost = (v.lost || 0) + e.count; const dir = v.a === prev ? 'lab' : 'lba'; v[dir] = (v[dir] || 0) + e.count;
  }
}
const pairHue = p => p.gone ? CHANGE.removed : p.isNew ? CHANGE.added : layerHue(p) || (p.over ? P[OVER[p.over]] : null);
/* The links of one part that are gone, by the part at the other end. */
function lostEnds(n) {
  if (n.lostEnds) return n.lostEnds; const out = new Map(), into = new Map(), add = (set, m, e) => { const v = set.get(m) || {n: m, count: 0, kinds: new Map()}; v.count += e.count; v.kinds.set(e.kind, (v.kinds.get(e.kind) || 0) + e.count); set.set(m, v); };
  (function walk(m) { for (const e of m.lostOut || []) if (!inside(e.b, n)) add(out, e.b, e); for (const e of m.lostIn || []) if (!inside(e.a, n)) add(into, e.a, e); m.kids.forEach(walk); })(n);
  return n.lostEnds = {out, into};
}
/* Among the wires of the part you point at: the ones to parts it is no longer linked to at all. */
function lostTies(it, from, many) {
  if (!lostEdges.length) return; const {out, into} = lostEnds(it);
  for (const [set, dir] of [[into, 1], [out, 0]]) for (const v of set.values()) {
    const t = shown(v.n); if (t === from || inside(from, t) || inside(t, from)) continue; let m = many.get(t); if (m && !m.gone) continue;
    if (!m) many.set(t, m = {t, count: 0, sure: true, by: [0, 0], kinds: [new Map(), new Map()], edges: [[], []], gone: true, hue: CHANGE.removed}); m.count += v.count; m.by[dir] += v.count; for (const [a, b] of v.kinds) m.kinds[dir].set(a, (m.kinds[dir].get(a) || 0) + b);
  }
}
/* In the sidebar: what it no longer uses, and what no longer uses it. */
function lostPart(body, n) {
  if (!lostEdges.length) return; const {out, into} = lostEnds(n);
  for (const [name, set, dir] of [['No longer uses', out, 0], ['No longer used by', into, 1]]) { const rows = [...set.values()].sort((a, b) => b.count - a.count); if (rows.length) part(body, name, rows.length + '', el('div', {className: 'rows gone'}, ...rows.slice(0, 12).map(v => row(v.n, title(v.n), where(v.n) + (isGone(v.n) ? ', gone as well' : ''), '✕ ' + verb(v.kinds, dir))))); }
}
