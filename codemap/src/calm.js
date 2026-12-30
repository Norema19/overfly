/* ---- A calm start: the map, search and zoom are on the screen, everything else is in the menus. They do not make anything
   anew: they press the same buttons as before, which only leave the bars. Who knows the tools well can keep them on the screen.
   What is switched on always shows at the top, so nothing changes the map without a sign of it. ---- */
let simple = true; try { simple = localStorage.getItem('codemap-tools') !== 'all'; } catch {}
const phrase = id => $(id) && !$(id).hidden, press = id => () => $(id).click();
const lightName = t => t ? (SYS[t] || {}).many || (ROLE[t] || [])[1] || t : 'Everything';
const PEEKNAMES = {links: 'Links first', card: 'Card at once', room: 'Make room', both: 'Links, then room'};
/* What the menus offer. icon: a button that has it, or a drawing. opts: what there is to choose from. check: on or off. '-' is a line. */
const MENUS = [
  ['Explore', [
    {icon: 'M6 20V4M6 5h12l-3 4 3 4H6', name: 'Where to start', says: 'What this code is, and where it begins', there: () => !alone(), go: () => { listing = routing = false; hot = null; overview(); aside(); }},
    {icon: 'list', name: 'List', says: 'All files, types and functions, to sort', key: 'L', there: () => phrase('list') && !alone(), go: press('list'), on: () => listing && !reviewing()},
    {icon: 'side', name: 'Details', says: 'All about the part you are at, in a sidebar', key: 'D', go: press('side'), on: () => !$('panel').hidden && !listing && !routing}, '-',
    {icon: 'route', name: 'Route', says: 'Pick two parts and see how one reaches the other', key: 'R', there: () => !alone(), go: press('route'), on: () => !!route && !route.of},
    {icon: 'M4.500 9a8 8 0 0114-2.500M19 3v4h-4M19.500 15a8 8 0 01-14 2.500M5 21v-4h4', name: 'Cycles and hotspots', says: 'Files that go round in a cycle, and files to be careful with', there: () => !alone(), go: () => reportOpen(), on: () => reportOn()},
    {icon: 'M3 5h18M3 12h18M3 19h18M7 8.500v0M12 5v7M17 12v7', name: 'Layers', says: 'The large parts of the project above each other: what each is for, who uses whom, and the links that go the wrong way', there: () => !alone() && !mask, go: () => layersKey(), on: () => layersOn},
    {icon: 'runbtn', name: 'Play a scenario', says: 'Watch what happens in the code, step by step', there: () => phrase('runbtn') && !alone(), go: press('runbtn')},
    {icon: 'M3 5h6v5H3zM15 5h6v5h-6zM9 14h6v5H9zM9 7.500h6M18 10v6.500h-3', name: 'Flows', says: 'Processes, states, sequences and timelines, each open to its real code', there: () => flowsHere().length > 0, go: () => flowsShow(), on: () => !!mask && !onSketch()},
    {icon: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3M12 20h8', name: 'Sketches', says: 'Ideas that have no code yet, drawn from a description and not proven', there: () => sketchesHere().length > 0, go: () => sketchesShow(), on: () => onSketch()},
    {icon: 'M5 4h10l4 4v12H5zM8 11h8M8 14h8M8 17h5', name: 'Answers', says: 'Questions about this code, each answered on one page that leads to the code', there: () => answersHere().length > 0, go: () => talesShow('answer'), on: () => !!tale && !isStory(tale.d)},
    {icon: 'M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500M12 6.500v13', name: 'Stories', says: 'A guided walk over the map, stop by stop', there: () => storiesHere().length > 0, go: () => talesShow('story'), on: () => !!tale && isStory(tale.d)},
    {icon: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', name: 'Edit by hand', says: 'Move the boxes of this drawing and change its words. In a sketch: draw parts and lines', key: 'E', there: () => !!mask && !isTime((mask.lv || root).inflow), go: () => hand ? handOff() : handOn(), on: () => !!hand},
    {icon: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15 9v.2', name: 'Save as a picture', says: 'For a document or a pull request, without any code in it', there: () => !!mask, go: () => pictureOpen()},
    {icon: 'chg', name: 'Changes', says: 'What is new, different or gone in this version', key: 'C', there: () => phrase('chg'), go: press('chg'), on: () => reviewing()},
    {icon: 'mind', name: 'AI explanations', says: 'Parts of the code in plain words, by an AI that you choose. Off until you do', there: () => phrase('mind'), go: press('mind'), on: () => !!M.ai}, '-',
    {icon: 'link', name: 'Copy a link', says: 'A link that brings you back to this exact place', key: 'K', go: press('link')}]],
  ['View', [
    {icon: 'M12 3v3M12 18v3M3 12h3M18 12h3M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7', name: 'Light up', says: 'Keep one kind of part bright and dim the rest', there: () => kindsHere.length > 0, opts: () => [null, ...kindsHere].map(t => ({name: lightName(t), on: only === t, go: () => { if (only !== t) setOnly(t || only); }}))},
    {icon: 'tests', name: 'Tests', says: 'Show the tests on the map too, or only the code', key: 'T', there: () => phrase('tests'), check: () => !testsOff, go: () => toggleTests()}, '-',
    {icon: 'space', name: 'Space', says: 'Room between the parts', slide: true},
    {icon: 'point', name: 'Pointing', says: 'What pointing at a part does', opts: () => Object.entries(PEEKNAMES).map(([v, name]) => ({name, on: peek === v, go: () => setPeek(v, true)}))},
    {icon: 'tone', name: 'Colors', says: 'Dark or light, warm, cool or with high contrast', opts: () => STYLES.map(([v, name]) => ({name, on: toneName === v, go: () => { pickStyle(v); toneSay(); }}))},
    {icon: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9.2a4 4 0 010 5.6M18 6.8a7.4 7.4 0 010 10.4', name: 'Sound', says: 'Ticks while you zoom', check: () => sounding, go: press('sound')}, '-',
    {icon: 'M3.500 5h17v14h-17zM3.500 9h17M3.500 15.500h17', name: 'All buttons in the bars', says: 'Keep every tool on the screen', check: () => !simple, go: () => setSimple(!simple)}]],
  ['Help', [
    {icon: 'M9 9.2a3 3 0 115 2.2c-1.2 1-2 1.500-2 3M12 18v.2', name: 'Marks and keys', says: 'What every color, sign and key means', key: '?', go: () => helpShow(true)},
    {icon: 'M9.500 18h5M10 21h4M12 3a6 6 0 00-3.500 10.900V15.500h7v-1.600A6 6 0 0012 3', name: 'Tips', says: 'A short line when something is of use', check: () => tipsOn, go: () => { tipsOn = !tipsOn; keepTold(); }},
    {icon: 'M12 5v14M5 12h14', name: 'Map your own code', says: 'How to make a map like this one', there: () => phrase('open'), go: press('open')}]],
];
const here2 = list => list.filter(m => m === '-' || !m.there || m.there()).filter((m, i, all) => m !== '-' || i && i < all.length - 1 && all[i + 1] !== '-');
function signOf(m) { const from = !/\s/.test(m.icon) && $(m.icon) && $(m.icon).querySelector('svg'); if (from) return from.cloneNode(true); const i = el('i'); i.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + m.icon + '"/></svg>'; return i.firstChild; }
function toolsMove() { document.body.classList.toggle('simple', simple); bars(); }
function setSimple(on) { const was = atWhole(); simple = on; try { on ? localStorage.removeItem('codemap-tools') : localStorage.setItem('codemap-tools', 'all'); } catch {} toolsMove(); onsKey = null; showOns(); sideMoved(was); }
/* One row: a sign, a name, and at the end its key, a tick, or what is chosen now. */
function toolRow(m, again) {
  const b = el(m.opts || m.slide ? 'label' : 'button', {className: 'tool', title: m.says}); b.append(signOf(m), el('b', {textContent: m.name}));
  if (m.slide) { const r = el('input', {type: 'range', min: 100, max: 300, step: 5, value: Math.round(air * 100), ariaLabel: m.says}), at = () => r.style.setProperty('--at', (air - 1) / (AIRMAX - 1) * 100 + '%'); at(); r.oninput = () => { setAir(r.value / 100); at(); }; b.append(r); return b; }
  if (m.opts) { const o = m.opts(), sel2 = el('select', {ariaLabel: m.says, onchange: () => { o[sel2.selectedIndex].go(); }}, ...o.map(v => el('option', {textContent: v.name, selected: v.on}))); b.append(sel2); return b; }
  if (m.key) b.append(el('kbd', {textContent: m.key}));
  if (m.check) { b.setAttribute('role', 'menuitemcheckbox'); b.setAttribute('aria-checked', !!m.check()); b.append(el('u', {className: 'tick2'})); b.onclick = () => { m.go(); again(m); }; return b; }
  if (m.on) b.setAttribute('aria-pressed', !!m.on()); b.onclick = () => { toolsShow(null); cv.focus({preventScroll: true}); m.go(); }; return b;
}
let menuAt = null;
function toolsFill(focus) {
  const box = $('tools'), list = MENUS.find(m => 'm' + m[0] === menuAt.id)[1], again = m => { if (menuAt) toolsFill(m.name); };
  box.replaceChildren(...here2(list).map(m => m === '-' ? el('hr') : toolRow(m, again)));
  if (focus) for (const b of box.querySelectorAll('button.tool')) if (b.querySelector('b').textContent === focus) b.focus();
  box.style.left = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, menuAt.getBoundingClientRect().left)) + 'px';
}
function toolsShow(b) {
  if (menuAt) menuAt.setAttribute('aria-expanded', false); menuAt = b; if (!b) { $('tools').hidden = true; return; }
  helpShow(false); coachEnd(); b.setAttribute('aria-expanded', true); $('tools').hidden = false; toolsFill();
}
for (const b of $('menus').children) { b.onclick = e => { toolsShow(menuAt === b ? null : b); if (menuAt && !e.detail) $('tools').querySelector('.tool').focus(); }; b.onpointerenter = e => { if (menuAt && menuAt !== b && e.pointerType !== 'touch') toolsShow(b); }; }
$('tools').addEventListener('keydown', e => {
  const all = [...$('tools').querySelectorAll('button.tool,select,input')], i = all.indexOf(document.activeElement); if (/^(SELECT|INPUT)$/.test(e.target.tagName) && e.key !== 'Escape') return; let to = null;
  if (e.key === 'ArrowDown') to = all[(i + 1) % all.length]; else if (e.key === 'ArrowUp') to = all[(i - 1 + all.length) % all.length];
  else if (/^Arrow(Left|Right)$/.test(e.key)) { const l = [...$('menus').children], b = l[(l.indexOf(menuAt) + (e.key === 'ArrowLeft' ? l.length - 1 : 1)) % l.length]; toolsShow(b); to = $('tools').querySelector('.tool'); }
  if (to) { e.preventDefault(); e.stopPropagation(); to.focus(); }
});

/* -- what is on, at the top, each with a way to switch it off */
let onsKey = null;
function showOns() {
  if (!root) return; const list = [];
  if (simple && !document.body.classList.contains('running')) {
    if (hiddenParts.length) list.push(['Show tests', 'The tests are not on the map. Bring them back (T)', toggleTests, true]);
    if (only) list.push([upper(((SYS[only] || {}).many || (ROLE[only] || [])[1] || 'one kind')) + ' lit up', 'Show everything again', () => setOnly(only)]);
    if (layersOn && !mask) list.push(['Layers', 'Back to the usual map', layersOff]);
    if (mask && !alone()) list.push([(isSeq(mask.d) ? 'Sequence: ' : isTime(mask.d) && !onSketch() ? 'Timeline: ' : onSketch() ? 'Sketch, not proven: ' : 'Flow: ') + (mask.d.title.length > 34 ? mask.d.title.slice(0, 33) + '…' : mask.d.title), 'Back to the whole map (Escape)', () => maskClose()]);
    if (tale) list.push([(isStory(tale.d) ? 'Story: ' : 'Answer: ') + (tale.d.title.length > 34 ? tale.d.title.slice(0, 33) + '…' : tale.d.title), isStory(tale.d) ? 'End the story' : 'Close the answer', taleClose]);
    if (route && route.of) list.push([route.marks ? 'Hotspots' : 'A cycle', 'Take the marks off the map (Escape)', reportOff]); else if (route) list.push(['Route', 'Take the route off the map (Escape)', routeOff]);
  }
  const key = list.map(v => v[0]).join(); if (key === onsKey) return; onsKey = key;
  $('ons').replaceChildren(...list.map(([name, why, off, add]) => el('button', {className: add ? 'ison calmer' : 'ison', title: why, ariaLabel: name + '. ' + why, onclick: () => { off(); showOns(); cv.focus({preventScroll: true}); }}, el('span', {textContent: name}), ...(add ? [] : [el('i', {textContent: '×'})]))));
}

/* -- marks and keys: one sheet, with only what is on this map */
function helpShow(on) { const h = $('key'); if (on === !h.hidden) return; if (on) { toolsShow(null); coachEnd(); for (const e of h.querySelectorAll('.cm')) e.hidden = false; for (const e of h.querySelectorAll('.dm')) e.hidden = !tables.length; for (const e of h.querySelectorAll('.ts')) e.hidden = $('tests').hidden; for (const e of h.querySelectorAll('.st')) e.hidden = !storiesHere().length; h.querySelector('.ed').hidden = !M.live; h.querySelector('.hd').hidden = !flowsHere().length && !sketchesHere().length; } h.hidden = !on; $('legend').setAttribute('aria-expanded', on); if (on) h.focus({preventScroll: true}); else if (h.contains(document.activeElement)) cv.focus({preventScroll: true}); }
function sheetsOff() { const m = !$('tools').hidden, b = menuAt; if (!m && $('key').hidden) return false; toolsShow(null); helpShow(false); m ? b && b.focus() : cv.focus({preventScroll: true}); return true; }
$('legend').onclick = () => helpShow($('key').hidden); $('keyx2').onclick = () => { helpShow(false); cv.focus({preventScroll: true}); };
addEventListener('pointerdown', e => { const at = e.target; if (!$('key').hidden && !$('key').contains(at) && !$('legend').contains(at)) helpShow(false); if (!$('tools').hidden && !$('tools').contains(at) && !$('menus').contains(at)) toolsShow(null); }, true);
/* A key always does something you can see: where a tool has nothing to work on, it says why. */
const NOTHERE = {t: ['tests', 'There are no tests to hide in this code.'], c: ['chg', 'This map shows one version of the code, so there are no changes to list. Start with --changes to see them.'], s: ['chg', 0], n: ['chg', 0], p: ['chg', 0]}; NOTHERE.s[1] = NOTHERE.n[1] = NOTHERE.p[1] = NOTHERE.c[1];
addEventListener('keydown', e => {
  if (!M || $('dlg').open || edBox.open || sceneOn()) return; const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '?') { e.preventDefault(); return helpShow($('key').hidden); }
  if (e.key.length > 1 || e.key === ' ') return; if (!$('tools').hidden) toolsShow(null); if (document.body.classList.contains('running')) return;
  const no = NOTHERE[e.key.toLowerCase()]; if (no) { if (!phrase(no[0])) toast(no[1]); }
  else if (e.key.toLowerCase() === 'x' && !M.ai) { if (runLive()) { e.preventDefault(); mindOpen(); } else toast('This page is a file, so no AI can explain the code in it.'); }
  else if (e.key.toLowerCase() === 'e' && !M.live) toast('This page is a file: it shows the code, but cannot change it.');
  else if (/^[a-z]$/i.test(e.key) && !/[ktlrdxecsnp]/i.test(e.key)) toast('That key does nothing here. Press ? for all keys.');
});

/* ---- Tips: one short line at the bottom, at the moment it is of use, and each only once. They stand in the empty row under the
   map, so they cover nothing. ---- */
let told = {}, tipsOn = true, coach = null, coachAt = 0, finds = []; try { const v = JSON.parse(localStorage.getItem('codemap-told')); if (v) { tipsOn = v.on !== false; told = v.told || {}; } } catch {}
function keepTold() { try { localStorage.setItem('codemap-told', JSON.stringify({on: tipsOn, told})); } catch {} if (!tipsOn) coachEnd(); }
const born = performance.now(), codeOf = n => !n.link && group(n) === 'function' ? n : null;
/* [name, when, text, words on the button, what the button does, does it go before the others, because it is about what you do right now] */
const TIPS = [
  ['hub', () => hot && !hot.link && hot.hub, () => 'Red marks what is used the most here: ' + words(hot.fanin, hot.ent ? 'table' : 'file') + ' depend' + (hot.fanin === 1 ? 's' : '') + ' on it.', '', null, true],
  ['lock', () => hot && !hot.link && hot.access && NARROW[hot.access.to] === 'closed', () => 'The lock means that not everyone may use it: ' + accessWho(hot) + '.', '', null, true],
  ['ring', () => hot && !hot.link && hot.access && NARROW[hot.access.to] === 'ring', () => 'The small ring means that not everyone may use it: ' + accessWho(hot) + '.', '', null, true],
  ['route', () => finds.length > 1 && !route, () => 'How does ' + title(finds[0]) + ' reach ' + title(finds[1]) + '?', 'Show the route', () => { const [a, b] = finds; routeStart(); route.from = a; routeSet('to', b); }, true],
  ['wire', () => overWire && !cable, () => 'A line can be opened too: zoom in on it to see what passes along it.', '', null, true],
  ['stories', () => current() === root && !mask && !tale && storiesHere().length > 0, () => 'New to this code? A story shows you round: ' + storiesHere()[0].title + '.', 'Start it', () => taleOpen(storiesHere()[0]), true],
  ['flows', () => current() === root && !mask && flowsHere().some(d => d.parts.length), () => { const l = flowsHere().filter(d => d.parts.length); return l.length === 1 ? 'There is a flow here: ' + l[0].title + '.' : words(l.length, 'flow') + ' of this project can be shown on its code.'; }, 'Show me', () => flowsShow(), true],
  ['code', () => current().code, () => 'Names in color lead somewhere: click one to go there.'],
  ['out', () => current() !== root && !live(), () => 'Zoom out to leave, or press Escape. The arrow on the left goes back to where you were.'],
  ['play', () => current().code && codeOf(current()) && follows(current()), () => 'See what ' + title(current()) + ' sets off, step by step.', 'Play its steps', () => follow(current())],
  ['tests', () => current() === root && testCount > 4 && !testsOff && !$('tests').hidden && testCount > nodes.filter(n => n.kind === 'file').length * .25, () => testCount + ' of the ' + nodes.filter(n => n.kind === 'file').length + ' files are tests.', 'Hide them', toggleTests],
  ['start', () => current() === root && !onSketch() && performance.now() - born > 9000 && $('panel').hidden, () => 'New to this code?', 'Show me where to start', () => overview()],
  ['list', () => !current().code && current().kids.length > 30, () => words(current().kids.length, 'part') + ' here. A list can be easier.', 'Open the list', showList],
  ['space', () => hot && !hot.link && air === 1 && hot.ins && hot.ins.length + hot.outs.length > 24, () => 'Many lines here. More space between the parts makes them easier to follow.', 'Give more space', () => setAir(1.7)],
];
const coachMay = () => root && tipsOn && !hand && !cable && !act && !fly && !live() && !routing && !picking && !document.body.classList.contains('running') && $('tools').hidden && $('key').hidden && tip2.hidden && !$('dlg').open && !edBox.open && !sceneOn() && (!teaching && +getComputedStyle($('hint')).opacity < .05);
let coachWait = null, hintRead = false;
function coachTick() {
  showOns(); if (coach) { if (!coachMay() || performance.now() - coach.t > (coach.button ? 20000 : 12000)) coachEnd(); return; }
  /* The first line has been there long enough to be read. */
  if (!hintRead && performance.now() - born > 12000) { hintRead = true; quiet(); }
  if (!coachMay()) return void (coachWait = null); const now = performance.now(), gap = now - coachAt; if (coachAt && gap < 6000) return;
  const tip = TIPS.find(t => !told[t[0]] && (t[5] || !coachAt || gap > 18000) && t[1]()); if (!tip) return void (coachWait = null);
  /* Only when you rest: what holds for a moment on the way past needs no words. */
  if (!coachWait || coachWait[0] !== tip) return void (coachWait = [tip, now]); if (now - coachWait[1] < 700) return; coachWait = null;
  const [name, , text, button, go] = tip; told[name] = 1; keepTold(); coach = {name, t: now, button};
  $('coach').replaceChildren(el('span', {textContent: text()}), ...(button ? [el('button', {className: 'undo', textContent: button, onclick: () => { coachEnd(); go(); cv.focus({preventScroll: true}); }})] : []), el('button', {className: 'shut', textContent: '×', title: 'Close this tip', ariaLabel: 'Close this tip', onclick: () => { coachEnd(); cv.focus({preventScroll: true}); }})); $('coach').hidden = false;
}
function coachEnd() { if (!coach) return; coach = null; coachAt = performance.now(); $('coach').hidden = true; }
/* The last two parts that were looked up by name: the moment to say that a route between them can be shown. */
function foundOne(n) { if (n.kind === 'folder' || finds[finds.length - 1] === n) return; finds.push(n); if (finds.length > 2) finds.shift(); }
setInterval(coachTick, 350); toolsMove();
