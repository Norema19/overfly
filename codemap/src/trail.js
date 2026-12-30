/* ---- The path: where you are, from the project down to the part you look at, as arrows that point into each other. Each kind of
   part has its own color. It has the line under the map to itself. When it is too long for that line, the levels between the first
   and the last ones fold into one arrow, which opens a list of them. ---- */
const TRAILKINDS = {project: 'wRoot', folder: 'wDir', file: 'wFile', type: 'wType', function: 'wCode'};
let trailOf = null, trailFolded = [];
const trailHue = n => 'var(--' + (n === root ? TRAILKINDS.project : n.kind === 'folder' || n.layer || n.svc ? TRAILKINDS.folder : n.ent ? TRAILKINDS.type : TRAILKINDS[n.kind] || TRAILKINDS[group(n)] || 'wPart') + ')';
const trailGo = n => { trailShut(); cv.focus({preventScroll: true}); n === root ? whole() : go(n); };
const trailName = n => n.mono ? n.name + ' ' + n.sub : n.name;   /* an endpoint that stands alone: with its address */
const trailCut = (s, most) => s.length > most ? s.slice(0, most - 1) + '…' : s;
function trailArrow(n, most, last) {
  const kind = n === root ? 'Project' : kindOf(n), b = el('button', {textContent: trailCut(trailName(n), most), title: kind + ': ' + trailName(n) + (last ? '. You are here' : '. Click to go back to it'), onclick: () => trailGo(n)});
  b.setAttribute('aria-label', kind + ' ' + trailName(n)); b.style.setProperty('--c', trailHue(n)); if (last) b.setAttribute('aria-current', 'location'); return b;
}
/* "6 folders" when they are all of one kind, else "6 levels". */
const trailCount = list => words(list.length, list.every(n => n.kind === 'folder' && !n.layer && !n.svc) ? 'folder' : 'level');
/* What to try, from the most told to the least: [how many are folded, how long a name may be]. Up to three stay at the end for as long as that goes, with shorter names if need be. */
function trailTries(count) { const all = [], few = Math.max(0, count - 4), most = Math.max(0, count - 2); for (let i = 0; i <= few; i++) if (i !== 1 || few === 1) all.push([i, 44]); all.push([few, 24]); for (let i = few + 1; i <= most; i++) all.push([i, 24]); return all; }
function trailDraw(n = trailOf) {
  if (!n) return; const t = $('trail'), had = t.contains(document.activeElement), all = []; trailOf = n; trailShut(); for (let p = n; p; p = p.parent) all.unshift(p);
  for (const [fold, most] of trailTries(all.length)) {
    trailFolded = all.slice(1, 1 + fold); const shown = all.filter(p => !trailFolded.includes(p)).map(p => trailArrow(p, most, p === n));
    if (fold) { const b = el('button', {id: 'trailfold', textContent: '… ' + trailCount(trailFolded), title: trailFolded.map(trailName).join(' / '), onclick: () => $('trailmore').hidden ? trailOpen() : trailShut()}); b.setAttribute('aria-haspopup', 'true'); b.setAttribute('aria-expanded', false); shown.splice(1, 0, b); }
    t.classList.remove('tight'); t.replaceChildren(...shown); if (t.scrollWidth <= t.clientWidth) break; t.classList.add('tight');          /* the last try stays: its names give way */
  }
  if (had) t.lastElementChild.focus({preventScroll: true});
}
function trailOpen() {
  const box = $('trailmore'), b = $('trailfold'), at = b.getBoundingClientRect(); toolsShow(null); box.replaceChildren(...trailFolded.map(n => { const r = trailArrow(n, 80); r.className = 'tool'; return r; })); box.hidden = false; b.setAttribute('aria-expanded', true);
  const low = at.top > innerHeight / 2; box.style.left = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, at.left)) + 'px'; box.style.top = low ? 'auto' : at.bottom + 4 + 'px'; box.style.bottom = low ? innerHeight - at.top + 4 + 'px' : 'auto'; box.lastElementChild.focus({preventScroll: true});
}
function trailShut(back) { const box = $('trailmore'); if (box.hidden) return false; box.hidden = true; const b = $('trailfold'); if (b) { b.setAttribute('aria-expanded', false); if (back) b.focus({preventScroll: true}); } return true; }
/* A scenario needs the bar at the bottom for its own path of calls: then this one stands at the top. */
function trailPlace() { const t = $('trail'), up = document.body.classList.contains('running'), at = document.querySelector(up ? 'header' : 'footer'); if (t.parentNode === at) return; if (up) $('link').before(t); else at.prepend(t); }
$('trailmore').addEventListener('keydown', e => { const all = [...$('trailmore').children], i = all.indexOf(document.activeElement), to = e.key === 'ArrowDown' ? all[(i + 1) % all.length] : e.key === 'ArrowUp' ? all[(i - 1 + all.length) % all.length] : null; if (to) { e.preventDefault(); e.stopPropagation(); to.focus(); } });
addEventListener('pointerdown', e => { if (!$('trailmore').contains(e.target) && !$('trail').contains(e.target)) trailShut(); }, true);
{ let was = 0; /* Drawn in the next picture: changing the path inside the observer makes the browser report a loop. */ new ResizeObserver(() => requestAnimationFrame(() => { const w = $('trail').clientWidth; if (w !== was) { was = w; trailDraw(); } })).observe($('trail')); }
new MutationObserver(() => { if ($('trail').parentNode !== document.querySelector(document.body.classList.contains('running') ? 'header' : 'footer')) bars(); }).observe(document.body, {attributes: true, attributeFilter: ['class']});
if (document.fonts) document.fonts.ready.then(() => trailDraw());
