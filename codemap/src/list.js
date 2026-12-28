/* ---- The list: every file, type or function in one table, sorted by a column. It takes the place of the sidebar and stays there
   while you go from row to row on the map; "Details" brings back the sidebar of one part. ---- */
let listing = false; const lister = {kind: null, by: 'used', up: false, tests: false, most: 100, y: 0, of: null};
const LISTED = [['file', 'Files'], ['type', 'Types'], ['function', 'Functions'], ['table', 'Tables']];
const COLUMNS = {
  name: ['Name', n => called(n).toLowerCase(), 'Sort by name'],
  used: ['Used by', n => n.raw[3], 'How many parts of the code use it. What much depends on is worth knowing first'],
  loc: ['Lines', n => n.loc, 'How long it is. Large parts often hold most of the logic'],
  links: ['Links', n => n.raw[2] + n.raw[3], 'What it uses and what uses it, together. Many links make a part risky to change'],
};
/* Many files share a name such as index.js: then the folder says which one it is. */
const called = n => n.kind === 'file' && /^(__init__|__main__|index|main|mod|lib|page|route|layout)\.\w+$/.test(n.name) ? n.path.split('/').slice(-2).join('/') : exactName(n);
function sorted(all, cols) {
  const of = cols[lister.by][1], way = lister.up ? 1 : -1, cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  return all.map(n => [of(n), n]).sort((a, b) => way * cmp(a[0], b[0]) || b[1].raw[3] - a[1].raw[3] || b[1].loc - a[1].loc || a[1].seq - b[1].seq).map(v => v[1]);
}
function showList() {
  if (act && act.real) return; if (act) remember();
  if (lister.of !== root) Object.assign(lister, {of: root, kind: null, most: 100, y: 0});
  const review = !!M.changes && /changes|near/.test(lister.kind), tabs = review ? [['changes', 'Changes'], ['near', 'Affected']]  : LISTED, by = new Map(tabs.map(([kind]) => [kind, kind === 'changes' ? hideSeen ? changeList.filter(n => !isSeen(n)) : changeList : kind === 'near' ? nearChanges() : kind === 'table' ? tables.filter(n => n.ent) : nodes.filter(n => group(n) === kind && !isGone(n))])), kinds = tabs.filter(([kind]) => by.get(kind).length || kind === 'changes');
  lister.kind ||= (kinds.find(([kind]) => by.get(kind).length > 1) || kinds[0] || ['file'])[0];
  const COLS = review ? CHANGE_COLS : lister.kind === 'table' ? {...COLUMNS, loc: ['Fields', n => n.loc, 'How many fields it has'], links: ['Links', n => n.fanin, 'How many other tables point to it']} : COLUMNS; if (!COLS[lister.by]) lister.by = 'used';
  const {top, body} = head(root, 'List', '', ''), all = by.get(lister.kind), code = all.filter(n => !isTest(n)), some = !review && lister.kind !== 'table' && code.length && code.length < all.length;
  listing = true; hot = null; $('panel').classList.add('list'); $('panel').setAttribute('aria-label', 'List of parts'); sideState(); const again = () => { lister.most = 100; lister.y = 0; showList(); };
  top.textContent = ''; top.append(el('div', {className: 'tabs'}, ...kinds.map(([kind, name]) => { const b = el('button', {title: kind === 'changes' ? 'What is new, different or gone' : kind === 'near' ? words(by.get(kind).length, 'part uses', 'parts use') + ' what changed' : words(by.get(kind).length, name.toLowerCase().slice(0, -1)), onclick: () => { lister.kind = kind; again(); $('panel').querySelector('.tabs [aria-pressed=true]').focus(); }}, name); b.setAttribute('aria-pressed', kind === lister.kind); return b; })));
  if (some) { const c = el('input', {type: 'checkbox', checked: lister.tests, onchange: () => { lister.tests = c.checked; again(); $('panel').querySelector('.tests input').focus(); }}); top.append(el('label', {className: 'tests'}, c, (hiddenParts.length ? 'With examples (' : 'With tests and examples (') + (all.length - code.length).toLocaleString('en') + ')')); }
  if (review) changeTop(top, lister.kind, again);
  const list = sorted(some && !lister.tests ? code : all, COLS), of = COLS[lister.by][1], max = lister.by === 'name' ? 0 : Math.max(1, ...list.slice(0, 1).map(of), ...list.slice(-1).map(of));
  const table = el('table'), rows = el('tbody'), hrow = el('tr'); table.append(el('thead', {}, hrow), rows);
  for (const [key, [name, , why]] of Object.entries(COLS)) {
    const on = lister.by === key, th = el('th', {scope: 'col'}, el('button', {title: why, onclick: () => { lister.up = on ? !lister.up : key === 'name'; lister.by = key; again(); $('panel').querySelector('th[aria-sort] button').focus(); }}, name + (on ? lister.up ? ' ↑' : ' ↓' : '')));
    if (on) th.setAttribute('aria-sort', lister.up ? 'ascending' : 'descending'); hrow.append(th);
  }
  if (lister.kind === 'changes') table.className = 'rev'; if (lister.kind === 'changes') hrow.append(el('th', {scope: 'col', className: 'seen', title: 'Seen', textContent: '✓'}));
  const cell = (n, key) => el('td', {className: key === lister.by ? 'on' : '', textContent: key === 'name' ? '' : short(COLS[key][1](n))});
  const add = n => {
    const at = lister.kind === 'near' ? 'uses ' + n.near.map(title).join(', ') : n.kind === 'file' || n.kind === 'folder' ? plainPath(n.path).split('/').slice(0, -1).join('/') : plainPath(n.path).split('/').slice(-2).join('/') + (n.range ? ':' + n.range.startLine : '');
    const r = el('tr', {className: (n.hub ? 'hub' : '') + (isGone(n) ? ' gone' : '') + (lister.kind === 'changes' ? ' rev' : ''), onclick: () => go(n)}, el('td', {}, el('button', {title: title(n) + '\n' + n.path}, el('b', {}, ...(lister.kind === 'changes' ? [el('i', {className: 'ch ' + n.change.s, textContent: SIGN[n.change.s]})] : []), ...called(n).split(n.kind === 'file' ? /(?<=\/)/ : /(?<=\.)/).flatMap(t => [t, el('wbr')])), el('span', {textContent: lister.kind === 'changes' && n.change.from && n.kind !== 'file' ? (n.change.moved ? 'from ' : 'was ') + n.change.from : at}))), ...Object.keys(COLS).slice(1).map(key => cell(n, key)));
    if (lister.kind === 'changes') { const on = isSeen(n), b = el('button', {className: 'tick', textContent: '✓', title: on ? 'Seen. Click to take the tick away' : 'Mark as seen (S)', onclick: e => { e.stopPropagation(); lister.y = body.scrollTop; setSeen([n], !on); }}); b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', on); b.setAttribute('aria-label', 'Seen: ' + title(n)); r.append(el('td', {className: 'seen'}, b)); if (on) r.classList.add('ticked'); }
    if (max) r.style.setProperty('--v', 100 * of(n) / max + '%'); r.of = n;
    /* Pointing at a row brings up its card on the map, or the card of the place it is in. */
    r.onpointerenter = e => { if (e.pointerType === 'touch') return; const s = shown(n); if (s !== root) { hot = s; dirty(); } }; r.onpointerleave = () => { if (hot) { hot = null; dirty(); } };
    return r;
  };
  const fill = () => { rows.append(...list.slice(rows.children.length, lister.most).map(add)); rest.hidden = list.length <= lister.most; rest.textContent = 'Show more, ' + (list.length - lister.most).toLocaleString('en') + ' left'; listMark(); }, rest = el('button', {className: 'more', onclick: () => { lister.most += 200; fill(); }});
  if (review && !list.length) body.append(el('p', {className: 'note', style: 'padding:14px', textContent: lister.kind === 'changes' ? changeList.length ? 'You have seen every change.' : 'Nothing in the code is different.' : 'Nothing else uses what changed.'})); else body.append(table, rest); fill(); body.scrollTop = lister.y; body.onscroll = () => { lister.y = body.scrollTop; };
  table.onkeydown = e => { const r = e.target.closest('tbody tr'), to = r && (e.key === 'ArrowDown' ? r.nextElementSibling : e.key === 'ArrowUp' ? r.previousElementSibling : null); if (to) { e.preventDefault(); to.querySelector('button').focus(); } };
  aside();
}
/* The row of the part you are at, or of what it is in. */
function listMark() { let seen = false; const rows = [...$('panel').querySelectorAll('tbody tr')]; for (let p = sel; p && !seen; p = p.parent) for (const r of rows) if (r.of === p) seen = r; for (const r of rows) r === seen ? r.setAttribute('aria-current', 'true') : r.removeAttribute('aria-current'); }
/* Which of the two buttons at the top is on. */
function sideState() { const on = !$('panel').hidden; if (!on) listing = routing = false; const rev = listing && /changes|near/.test(lister.kind); $('chg').setAttribute('aria-pressed', rev); $('chg').title = (rev ? 'Close' : 'Open') + ' the list of changes (C)'; $('side').setAttribute('aria-pressed', on && !listing && !routing); $('side').title = (on && !listing && !routing ? 'Close' : 'Open') + ' the sidebar (D)'; $('list').setAttribute('aria-pressed', listing && !rev); $('list').title = (listing ? 'Close' : 'Open') + ' the list of files, types and functions (L)'; }
function toggleList() { if (listing && !reviewing()) { shutSide(); cv.focus({preventScroll: true}); } else { if (reviewing()) lister.kind = null; showList(); } }
$('list').onclick = toggleList;
addEventListener('keydown', e => { if (/^l$/i.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && !$('dlg').open && !document.body.classList.contains('running') && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) toggleList(); });
