/* ---- Search ---- */
let found = [], at = 0;
/* Names first, then what was drawn or written, then lines of the code. */
function hits(list, why = [], away = 0, drawn = [], lines = {list: [], all: 0}) {
  found = [...list, ...drawn, ...lines.list]; at = 0; const h = $('hits'); h.hidden = !$('q').value.trim() || document.activeElement !== $('q'); $('q').setAttribute('aria-expanded', !h.hidden); h.textContent = '';
  /* What only the hidden tests have. */
  const more = away ? el('button', {className: 'more', tabIndex: -1, textContent: (list.length ? away + ' more' : 'Found ' + away) + ' in the hidden tests. Show tests', onclick: () => { toggleTests(); $('q').focus(); look(); }}) : '';
  if (!found.length) return h.append(away ? more : el('p', {textContent: 'Nothing has that name, and it is not in the code.', style: 'margin:8px 10px'}));
  const row = (of, name, note, cls = '') => { const b = el('button', {className: 'row' + cls, id: 'hit' + found.indexOf(of), tabIndex: -1, onclick: () => pick(of)}, el('b', {textContent: name}), el('span', {textContent: note})); b.setAttribute('role', 'option'); h.append(b); }, cap = text => h.append(el('h3', {className: 'cap', textContent: text}));
  list.forEach((n, i) => row(n, title(n), (why[i] ? doing(why[i]) + ' ' + about2(why[i]) + ', ' : '') + kindOf(n) + (n.range && n.kind !== 'file' ? ' in ' : ', ') + where(n))); h.append(more);
  if (drawn.length) { cap('Drawn and written'); for (const d of drawn) row(d, d.drawn.title, d.what); }
  if (lines.list.length) { cap(lines.all > lines.list.length && lines.all > LINES ? 'In the code, the first ' + lines.list.length + ' of ' + lines.all.toLocaleString('en') + ' lines' : 'In the code'); for (const l of lines.list) row(l, l.text.length > 160 ? l.text.slice(0, 160) + '…' : l.text, title(l.n) + ', ' + l.n.path + ':' + l.hit, ' line'); } mark();
}
function mark() { [...$('hits').querySelectorAll('.row')].forEach((b, i) => { b.setAttribute('aria-selected', i === at); if (i === at) b.scrollIntoView({block: 'nearest'}); }); $('q').setAttribute('aria-activedescendant', 'hit' + at); }
function pick(n) { if (!n) return; $('q').value = ''; $('hits').hidden = true; cv.focus({preventScroll: true}); if (n.drawn) return n.start(); const part = n.hit ? n.n : n; foundOne(part); go(part, n.hit); }
/* What fits these letters, best first: [how well, part, the address or table it was found by]. */
function search(q) {
  const rank = {folder: 0, file: 1, class: 1, interface: 1, enum: 1, module: 1, type: 2, function: 2, method: 3, variable: 4, block: 5, docs: 6}, out = [];
  /* Among names that fit equally well: the code before its tests, and what much depends on first. A file is found by its name without the ending too. */
  for (const n of nodes) { if (n === root) continue; const a = title(n).toLowerCase(), i = a.indexOf(q); if (i < 0) continue; const own = n.name.toLowerCase(), same = own === q || (n.kind === 'file' && own.replace(/(.)\.\w+$/, '$1') === q); const whole = a === q;
    /* The very name that was typed comes first, also with its type before it: "Client.send" is not AsyncClient.send. A test comes after the code, unless it is what was typed. */
    out.push([(whole ? -10 : same ? 0 : own.startsWith(q) || a.startsWith(q) ? 10 : 20) + rank[n.kind] + own.length / 50 + (!isTest(n) ? 0 : whole || same ? 6 : 40) - Math.min(.9, Math.log2(1 + (n.fanin || 0)) / 8), n]); }
  for (const n of tables) { const own = n.name.toLowerCase(), i = own.indexOf(q); if (i >= 0) out.push([(own === q ? 0 : i ? 20 : 10) + (n.ent ? 1 : 4.5) + own.length / 50 - Math.min(.9, Math.log2(1 + (n.ent && n.ent.used || 0)) / 8), n]); }
  /* An address, a table or a service is found by its own name, and leads to the code that has it. */
  const seen = new Set(out.map(o => o[1])); for (const t of held2) { const s = (t.type === 'endpoint' ? doing(t) + ' ' : '') + about2(t), i = s.toLowerCase().indexOf(q); if (i < 0 || seen.has(t.n)) continue; seen.add(t.n); out.push([(i ? 21 : 12) + s.length / 50, t.n, t]); }
  return out.sort((a, b) => a[0] - b[0]).slice(0, 30);
}
/* Drawn flows, sketches, answers and stories, by their title. */
function drawnHits(q) { return [[flowsHere(), 'Drawn flow', maskOpen], [sketchesHere(), 'Sketch', maskOpen], [storiesHere(), 'Story', taleOpen], [answersHere(), 'Answer', taleOpen]].flatMap(([list, what, open]) => list.filter(d => (d.title || '').toLowerCase().includes(q) && (!d.parts || d.parts.length)).map(d => ({drawn: d, what, start: () => open(d)}))).slice(0, 8); }
/* Lines of the code with this text, those of tests last. A line belongs to the smallest part that has it. Each file is made small once. */
let lowOf = null; const LINES = 12;
function lineHits(q) {
  if (q.length < 3) return {list: [], all: 0}; if (!lowOf || lowOf.nodes !== nodes) { const by = new Map(); for (const n of nodes) if (n.range && n.path && !isGone(n)) { if (!by.has(n.path)) by.set(n.path, []); by.get(n.path).push(n); } lowOf = {nodes, files: [...by].map(([path, parts]) => ({path, parts, test: isTest(parts[0])})).sort((a, b) => a.test - b.test)}; }
  const list = []; let all = 0; for (const f of lowOf.files) {
    f.low ??= fileText(f.path).toLowerCase(); let no = 1, from = 0; for (let i = f.low.indexOf(q); i >= 0; ) {
      for (let j = f.low.indexOf('\n', from); j >= 0 && j < i; j = f.low.indexOf('\n', from)) { no++; from = j + 1; } all++;
      if (list.length < LINES) { const n = f.parts.reduce((a, p) => p.kind !== 'file' && p.range.startLine <= no && p.range.endLine >= no && (!a || p.range.endLine - p.range.startLine <= a.range.endLine - a.range.startLine) ? p : a, null); if (n) list.push({n, hit: no, text: (rawSet(f.path)[no - 1] || '').trim()}); else all--; }
      const end = f.low.indexOf('\n', i); if (end < 0) break; i = f.low.indexOf(q, end + 1);
    }
  } return {list, all};
}
function look() {
  const q = $('q').value.trim().toLowerCase(); if (!q) { found = []; $('hits').hidden = true; return; }
  const best = search(q), lines = lineHits(q), named = new Set(best.map(o => o[1])); lines.list = lines.list.filter(l => !(named.has(l.n) && l.n.range.startLine === l.hit));
  hits(best.map(o => o[1]), best.map(o => o[2]), hiddenParts.filter(n => !/block|docs/.test(n.kind) && title(n).toLowerCase().includes(q)).length, drawnHits(q), lines);
}
$('q').addEventListener('input', () => { if (!pastedLink($('q').value)) look(); }); $('q').addEventListener('focus', look);
$('q').addEventListener('blur', () => setTimeout(() => { if (!$('find').contains(document.activeElement)) $('hits').hidden = true; }, 180));
$('q').addEventListener('keydown', e => { if (e.key === 'ArrowDown') at = Math.min(at + 1, found.length - 1); else if (e.key === 'ArrowUp') at = Math.max(at - 1, 0); else if (e.key === 'Enter') return pick(found[at]); else return; e.preventDefault(); mark(); });

/* The button goes from one style to the next, the menu names them all. In a sketch the choice is kept for the map: a sketch stays blue. */
function pickStyle(name) { setStyle(name); if (planned) toast('A sketch always has the blue of a plan, so that it is never taken for real code. Your choice shows on the map.'); }
function toneSay() { $('tone').title = 'Colors: ' + STYLES.find(v => v[0] === toneName)[1]; }
$('tone').onclick = () => { const all = STYLES.slice(0, -1).map(v => v[0]); pickStyle(all[(all.indexOf(toneName) + 1) % all.length]); toneSay(); };
/* The words beside a step keep their colors, so they are written again. */
onTone.push(() => { if (act && act.list) for (const s of act.list) delete s.plate; if (R && R.splits) for (const s of R.splits) delete s.rows; runDraw(); dirty(); }); toneSay();
let wasSilent = false; const noteWait = () => { wasSilent = $('sound').classList.contains('waits'); }; addEventListener('pointerdown', noteWait, true); addEventListener('keydown', noteWait, true);
$('sound').onclick = () => { setSound(wasSilent || !sounding, true); wasSilent = false; };
let liked = false; try { liked = !!localStorage.getItem('codemap-sound'); } catch {} setSound(liked);
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
$('side').onclick = side;
new MutationObserver(() => { sideState(); sideMoved(atWhole()); }).observe($('panel'), {attributes: true, attributeFilter: ['hidden']});
/* The left edge of the sidebar can be dragged, and the width is remembered. */
{
  const grip = $('grip'); let drag = null, was = false; try { setSide(+localStorage.getItem('codemap-side') || SIDE0); } catch {}
  const done = () => { try { localStorage.setItem('codemap-side', sideW); } catch {} sideMoved(was); if (act && act.real) runTo(act.m, {fresh: true}); };
  grip.onpointerdown = e => { grip.setPointerCapture(e.pointerId); drag = [e.clientX, sideW]; was = atWhole(); grip.classList.add('on'); };
  grip.onpointermove = e => { if (drag) setSide(drag[1] + drag[0] - e.clientX); };
  grip.onpointerup = grip.onpointercancel = () => { if (!drag) return; const moved = drag[1] !== sideW; drag = null; grip.classList.remove('on'); if (moved) done(); };
  grip.ondblclick = () => { was = atWhole(); setSide(SIDE0); done(); };
}
new ResizeObserver(() => requestAnimationFrame(() => { bars(); if (act && act.real) runSize(); dirty(); })).observe(document.querySelector('footer'));
new ResizeObserver(() => requestAnimationFrame(() => { if (document.querySelector('header').offsetHeight !== TOPH) { bars(); dirty(); } })).observe(document.querySelector('header'));
$('ways').onclick = showWays; $('open').onclick = () => $('dlg').showModal(); $('shut').onclick = () => $('dlg').close();

const first = JSON.parse($('data').textContent);
$('open').hidden = !first.project.credit;
if (first.project.credit) { $('credit').hidden = false; $('credit').firstElementChild.textContent = 'About this sample'; $('credit').lastElementChild.textContent = first.project.credit; }
load(first); setPeek(peek); const linked = !framed && location.hash.length > 1; $('ways').hidden = true; if (M.changes && wide() && !(first.runs && first.runs.some(r => r.events && r.events.length))) toggleChanges();
{ runBuild(); if (!(linked && openLink(location.hash, true)) && first.runs && first.runs.some(r => r.events && r.events.length) && !(first.compare && pairOpen())) runOpen(); }
/* A page made for one flow shows the whole map for a moment, and then what belongs to the flow comes forward. */
if (first.diagram && !linked && flowsHere().some(d => d.key === first.diagram)) { const at = {k, cx, cy}; setTimeout(() => { if (!mask && !act && at.k === k && at.cx === cx) maskOpen(flowsHere().find(d => d.key === first.diagram)); }, calm.matches ? 0 : 1300); }
if (first.alone && !linked) { const d = first.sketch && sketchesHere().find(d => d.key === first.sketch); d ? maskOpen(d) : sketchesShow(); } else if (first.sketch && !linked) { const at = {k, cx, cy}, d = sketchesHere().find(d => d.key === first.sketch); if (d) setTimeout(() => { if (!mask && !act && at.k === k && at.cx === cx) maskOpen(d); }, calm.matches ? 0 : 1300); }
if ((first.story || first.answer) && !linked) { const d = first.story ? storiesHere().find(d => d.key === first.story) : answersHere().find(d => d.key === first.answer), at = {k, cx, cy}; if (d) setTimeout(() => { if (!mask && !act && !tale && at.k === k && at.cx === cx) taleOpen(d); }, calm.matches ? 0 : 900); }
/* A scenario is only opened. It runs when you press the button. */
if (first.scenario && !linked) { const at = {k, cx, cy}, f = ownAll().find(f => f.name === first.scenario); if (f) setTimeout(() => { if (!mask && !act && !tale && !own && at.k === k && at.cx === cx) ownOpen(ownSaved(f)); }, calm.matches ? 0 : 900); }
if (document.fonts) Promise.all(['500 20px "Space Grotesk"', '400 20px "Space Grotesk"', '400 20px "JetBrains Mono"', '600 20px "JetBrains Mono"'].map(f => document.fonts.load(f))).then(() => { widths.clear(); nodes.forEach(n => { for (const x in n) if (x.startsWith('wrap')) delete n[x]; }); dirty(); }, () => {});
}
</script>
</body>
</html>
