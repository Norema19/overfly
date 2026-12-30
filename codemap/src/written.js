/* ---- Written answers and guided stories. An answer is one page of words to a question, a story goes over the map stop by stop. The words are by whoever
   wrote them, mostly an AI, and nobody can prove a sentence. So the page keeps two things apart: the words, and under them what Overfly itself found in
   the code, each a way to that place. A sentence with nothing under it says "not proven". Everything is read from files, so no AI is needed to look at it. ---- */
let tale = null, taleLater = 0;                    /* {d, i, on}: the one that is open, the stop it is at, and whether it goes on by itself */
const answersHere = () => M && M.answers || [], storiesHere = () => M && M.stories || [], isStory = d => d.type === 'story', talesLike = d => isStory(d) ? storiesHere() : answersHere(), telling = () => !!tale && !$('panel').hidden && $('panel').classList.contains('told');
const saysOf = d => isStory(d) ? d.stops : [d.answer, ...d.sections.flatMap(s => s.points)], unprovenIn = d => saysOf(d).filter(s => s.unproven || s.broken.length || !s.proof.length).length, taleWord = d => isStory(d) ? 'stop' : 'sentence';
const shortPath = p => p.split('/').slice(-2).join('/'), taleNode = id => N.get(id) || mask && mask.whole.nodes.find(n => n.id === id) || hiddenParts.find(n => n.id === id);
/* To the place of one finding. Another drawing or the whole map is loaded anew for it, and then the page with the words has to come back. */
function taleGo(p, steps) {
  const back = () => { if (tale && !telling()) talePanel(); };
  if (p.flow) {
    const d = flowsHere().find(d => d.key === p.flow); if (!d || !d.parts.length) return toast('That flow is not here any more.', true); if (!mask || mask.d !== d) { maskOpen(d); if (p.step) mask.step = p.step - 1; } else { remember(); hot = null; }
    back(); if (p.step) maskStep(p.step - 1); moveTo(fitAll(root)); talePace(); return dirty();
  }
  if (!p.at) return; if (mask) { maskClose(); back(); } if (!N.has(p.at) && hiddenParts.some(n => n.id === p.at)) { testsOff = false; renewMap(M); back(); }
  const n = N.get(p.at); if (!n) return toast(bare(p.at) + ' is not in this code any more.', true); const from = holder(); go(n, p.line); steps ? taleSteps(from, n) : talePace();
}
/* Whoever is shown round has to see where they go. The pace is even, and a longer way takes longer than when you go there yourself. */
const taleFly = far => clamp(500 + 300 * far, 700, 7000), evenly = t => t < .2 ? t * t / .32 : t > .8 ? 1 - (1 - t) * (1 - t) / .32 : (t - .1) / .8;
function talePace() { if (fly) { fly.ms = taleFly(fly.f.S) / taleSet.go; fly.even = true; } }
/* From stop to stop the map goes one level at a time and rests at each: out of the function, the file and the folder, to the place that holds both, and in
   again. On the way in the part that comes next has a frame around it. A level that looks nearly the same as the one before is passed over. */
function taleLevels(from, to, k0, v) {
  const step = 1.45, up = n => { const l = []; for (let p = n; p; p = p.parent) l.push(p); return l; }, a = up(from), b = up(to), both = a.find(p => b.includes(p)) || root, legs = []; let z = k0;
  if (both !== from) for (const p of a.slice(1, a.indexOf(both) + (both === to ? 0 : 1))) { const w = fitAll(p); if (w.k < z / step || p === both && w.k < z) { legs.push({...w, out: true}); z = w.k; } }
  for (const p of b.slice(0, b.indexOf(both)).reverse()) { const w = fitAll(p); if (w.k > z * step && w.k < v.k / step) { legs.push({...w, into: p}); z = w.k; } } return legs;
}
function taleSteps(from, to) {
  if (!fly) return; const v = fly.v, legs = taleLevels(from, to, k, v); if (!legs.length) return talePace(); legs.push({...v, into: to}); let at = here(); for (const w of legs) { w.ms = taleFly(flight(at, w).S) * (w.out ? .8 : 1) / taleSet.go; w.even = true; at = w; }
  const [first, ...rest1] = legs; moveTo(first); if (!fly) return; Object.assign(fly, {ms: first.ms, even: true, next: rest1.flatMap((w, i) => [{hold: (legs[i].out && w.out ? 250 : 550) / taleSet.go, into: w.into}, w])});
}
/* The part that the map is about to go into. */
function drawAhead() {
  const n = telling() && fly && (fly.into || fly.v.into); if (!n || n === root || opened(n) > .5) return; const q = boxNow(shown(n)); if (!q) return; g.globalAlpha = 1; g.setLineDash([]); g.lineWidth = 2.5; g.strokeStyle = P.hue; g.strokeRect(q.x - 5, q.y - 5, q.w + 10, q.h + 10);
}
/* How fast it moves and how long it stays, as the reader wants it. */
let taleSet = {go: 1, stay: 1}; try { const v = JSON.parse(localStorage.getItem('codemap-story')) || {}; for (const key of ['go', 'stay']) if (v[key] >= .25 && v[key] <= 4) taleSet[key] = +v[key]; } catch {}
function talePick(key, name, says, list) { const s = el('select', {ariaLabel: says, title: says, onchange: () => { const was = taleSet[key]; taleSet[key] = +s.value; try { localStorage.setItem('codemap-story', JSON.stringify(taleSet)); } catch {} if (key === 'go' && fly && fly.next) for (const w of fly.next) for (const t of ['ms', 'hold']) if (w[t]) w[t] *= was / taleSet.go; taleWait(); cv.focus({preventScroll: true}); }}, ...list.map(([value, textContent]) => el('option', {value, textContent, selected: value === taleSet[key]}))); return el('label', {}, name, s); }
/* Names of code in the words lead to it. */
function taleWords(s) { return s.say.split(/`([^`]+)`/).map((w, i) => { if (!(i % 2)) return w; const id = s.names[w]; return id && taleNode(id) ? el('button', {className: 'name', textContent: w, title: 'Go to ' + id.replace('#', ', '), onclick: () => { taleRest(); taleGo({at: id}); }}) : el('code', {textContent: w}); }); }
function taleFact(p) {
  const where1 = p.at && p.line ? 'line ' + p.line + ' of ' + shortPath(p.at.split('#')[0]) : p.at ? shortPath(p.at.split('#')[0]) : p.flow ? p.step ? 'show the step' : 'show the flow' : '', code = p.kind !== 'flow' && p.text;
  return el('button', {className: 'fact' + (p.note ? ' note1' : ''), title: (p.at ? p.at.replace('#', ', ') : '') + (code ? '\n' + code : ''), onclick: () => { taleRest(); taleGo(p); }}, el('em', {textContent: /^(flow|only)$/.test(p.kind) || p.note ? upper(p.says) : p.says}), ...(code ? [el('code', {textContent: code})] : []), el('span', {textContent: where1}), ...(p.changed ? [el('span', {className: 'warn1', textContent: 'Look again: this line has changed since the words were written.'})] : []));
}
/* What stands under the words, and never as part of them. */
function taleUnder(s) {
  return [...(s.proof.length ? [el('div', {className: 'facts', role: 'group', ariaLabel: 'Found in the code'}, ...s.proof.map(taleFact))] : []), ...s.broken.map(b => el('p', {className: 'unproven gone1'}, el('b', {textContent: 'Does not hold any more. '}), upper(b.why) + '.')), ...(s.unproven || !s.proof.length && !s.broken.length ? [el('p', {className: 'unproven'}, el('b', {textContent: 'Not proven. '}), s.unproven ? s.unproven.replace(/\.$/, '') + '.' : 'Nothing in the code was named for this.')] : [])];
}
function taleOpen(d, i = 0, still) { if (act) stopFollow(); if (route) routeOff(); toolsShow(null); taleRest(); listing = false; tale = {d, i, on: false}; talePanel(); if (isStory(d) && !still) taleStop(i); else dirty(); }
function taleClose() { if (!tale) return; const shown1 = telling(), flow = mask; taleRest(); tale = null; if (flow && shown1) { maskClose(); if (wide()) whole(); } if (telling() || $('panel').classList.contains('told')) shutSide(); $('panel').classList.remove('told'); showOns(); dirty(); cv.focus({preventScroll: true}); }
function talePanel() {
  const {d} = tale, open = unprovenIn(d), all = saysOf(d).length, {top, body} = head(root, d.title, isStory(d) ? d.about : '', ''); routing = true; sideState(); sel = null; const p = $('panel'); p.classList.add('told', isStory(d) ? 'story' : 'answer'); p.setAttribute('aria-label', isStory(d) ? 'Story' : 'Answer'); p.querySelector('.x').onclick = taleClose; p.querySelector('.x').title = 'Close (Escape)';
  top.querySelector('.kind').replaceChildren(el('b', {textContent: isStory(d) ? 'Story' : 'Answer'}), ' ' + words(all, taleWord(d)) + (open ? ', ' + open + ' not proven' : ''));
  const own = d.problems.filter(t => !/does not hold: /.test(t)); if (own.length) part(body, 'To repair', d.file, ...own.map(t => el('p', {className: 'note warn1', textContent: upper(t) + '.'})));
  if (isStory(d)) {
    const b = (d1, name, go2) => { const e = el('button', {title: name, ariaLabel: name, onclick: go2}); e.append(glyph(d1)); return e; }; p.insertBefore(el('div', {className: 'deck'}, b(GLYPH.prev, 'The stop before (left arrow)', () => { taleRest(); taleStop(tale.i - 1); }), el('button', {id: 'play', title: 'Goes on by itself (Space)', onclick: talePlay}), b(GLYPH.next, 'The next stop (right arrow)', () => { taleRest(); taleStop(tale.i + 1); }), el('span', {id: 'stepno', ariaLive: 'off'})), body); p.insertBefore(el('div', {className: 'tset'}, talePick('go', 'Moves', 'How fast the map moves', [[.5, 'slowly'], [1, 'normally'], [2, 'fast'], [4, 'very fast']]), talePick('stay', 'Stays', 'How long it stays at a stop while it plays', [[.5, 'short'], [1, 'normal'], [2, 'long'], [4, 'very long']])), body);
    body.append(el('ol', {className: 'way'}, ...d.stops.map((s, i) => { const li = el('li', {}, el('button', {className: 'stop', title: 'Go to this stop', onclick: () => { taleRest(); taleStop(i); }}, el('i', {textContent: i + 1}), el('b', {textContent: s.title})), el('div', {className: 'inner'}, el('p', {className: 'say1'}, ...taleWords(s)), ...taleUnder(s))); if (s.unproven || s.broken.length || !s.proof.length) li.firstChild.append(el('span', {textContent: s.broken.length ? 'does not hold any more' : 'not proven'})); return li; })));
  } else {
    body.append(el('section', {className: 'lead'}, el('p', {className: 'say1'}, ...taleWords(d.answer)), ...taleUnder(d.answer))); for (const s of d.sections) part(body, s.title, '', ...s.points.map(q => el('div', {className: 'point'}, el('p', {className: 'say1'}, ...taleWords(q)), ...taleUnder(q)))); if (d.scope) part(body, 'What this is about', '', el('p', {className: 'note', textContent: d.scope}));
  }
  const others = talesLike(d).filter(o => o.key !== d.key); if (others.length) taleRows(body, isStory(d) ? 'Other stories' : 'Other answers', others);
  body.append(el('section', {className: 'fine'}, el('p', {className: 'note', textContent: `The sentences are by whoever wrote this, mostly an AI. What stands under them is what Overfly found in the code, looked up again when this map was made. Whether the two say the same is for you to judge. Written in ${d.file}.`}), el('div', {className: 'acts inset'}, el('button', {textContent: 'Copy as text', title: 'With file and line under each sentence, and no code', onclick: () => taleCopy(d)}), el('button', {textContent: isStory(d) ? 'End the story' : 'Close', onclick: taleClose})))); taleMark(); showOns();
}
function taleRows(body, name, list) { part(body, name, String(list.length), el('div', {className: 'rows'}, ...list.map(d => { const n = unprovenIn(d), bad = d.problems.length; return el('button', {className: 'row', disabled: !saysOf(d).some(s => s.say), onclick: () => { taleOpen(d); cv.focus({preventScroll: true}); }}, el('b', {textContent: d.title}), el('span', {textContent: bad ? upper(words(bad, 'thing')) + ' to repair.' : words(saysOf(d).length, taleWord(d)) + (n ? ', ' + n + ' not proven' : '')})); }))); }
/* From the menu: the one there is, the one that is open, or the list. */
function talesShow(type) {
  const all = type === 'story' ? storiesHere() : answersHere(); if (tale && tale.d.type === type) return telling() ? taleClose() : talePanel(); if (all.length === 1 && saysOf(all[0]).some(s => s.say)) return taleOpen(all[0]); if (tale) taleClose(); if (mask) maskClose();
  const {top, body} = head(root, type === 'story' ? 'Stories' : 'Answers', type === 'story' ? 'A walk over the map, one stop after the other.' : 'Questions about this code, each answered on one page.', ''); top.querySelector('.kind').remove(); routing = true; sideState(); taleRows(body, 'Written for this project', all); dirty();
}

/* -- a story, stop by stop */
function taleStop(i) {
  if (!tale || !isStory(tale.d)) return; const {d} = tale; i = clamp(i, 0, d.stops.length - 1); const s = d.stops[i]; if (!s) return; if (fly && fly.next && i === tale.i && !tale.on) { const v = fly.next[fly.next.length - 1]; fly = null; [cx, cy, k] = [v.x, v.y, v.k]; turn++; return dirty(); } tale.i = i; if (!telling()) talePanel(); taleMark(); $('said').textContent = `Stop ${i + 1} of ${d.stops.length}: ${s.title.replace(/[^?!.]$/, '$&.')} ${s.say.replace(/`/g, '')}${s.unproven ? ' Not proven.' : ''}`; const p = s.place || s.proof[0]; if (p) taleGo(p, true); taleWait();
}
/* As long as someone needs to read it, and a flow needs to play. */
const taleTime = s => { const f = !s.place && s.proof[0], d = f && f.flow && !f.step && flowsHere().find(d => d.key === f.flow); return taleSet.stay * Math.max(clamp(800 + 32 * (s.title + s.say + (s.unproven || '')).length, 2500, 13000), d ? d.steps.reduce((t, s) => t + GOES + stands(s), 1500) : 0); };
/* The stay begins when the map has arrived. */
function taleWait() {
  clearTimeout(taleLater); if (!tale || !tale.on) return; const on = () => { if (!telling() || $('dlg').open || edBox.open || act) return taleRest(); if (tale.i >= tale.d.stops.length - 1) return taleRest(); taleStop(tale.i + 1); };
  taleLater = setTimeout(function look1() { if (fly) return taleLater = setTimeout(look1, 100); taleLater = setTimeout(on, taleTime(tale.d.stops[tale.i])); }, 60);
}
function taleRest() { clearTimeout(taleLater); if (tale && tale.on) { tale.on = false; taleMark(); } }
function talePlay() { if (!tale) return; if (tale.on) return taleRest(); tale.on = true; tale.i >= tale.d.stops.length - 1 ? taleStop(0) : taleStop(tale.i); taleMark(); }
function taleMark() {
  if (!telling() || !isStory(tale.d)) return; const p = $('panel'), last = tale.i >= tale.d.stops.length - 1; [...p.querySelectorAll('.way>li')].forEach((li, i) => { const on = i === tale.i; if (on && !li.classList.contains('now')) requestAnimationFrame(() => { const box = p.querySelector('.body'), t = li.offsetTop - box.offsetTop; if (t < box.scrollTop || t + li.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTo({top: Math.max(0, t - 40), behavior: calm.matches ? 'auto' : 'smooth'}); }); li.classList.toggle('now', on); on ? li.firstChild.setAttribute('aria-current', 'step') : li.firstChild.removeAttribute('aria-current'); });
  $('play').replaceChildren(glyph(tale.on ? GLYPH.pause : GLYPH.play), tale.on ? 'Pause' : last && tale.d.stops.length > 1 ? 'Again' : 'Play'); $('stepno').textContent = tale.i + 1 + ' of ' + tale.d.stops.length; const [a, , b] = p.querySelectorAll('.deck button'); a.disabled = !tale.i; b.disabled = last;
}
/* Whoever takes the map in their own hands is not led on. */
for (const type of ['wheel', 'pointerdown']) cv.addEventListener(type, () => taleRest(), {passive: true}); document.addEventListener('visibilitychange', () => { if (document.hidden) taleRest(); });
addEventListener('keydown', e => {
  if (!telling() || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || act || route || picking || sceneOn() || $('dlg').open || $('picbox').open || edBox.open || !$('tools').hidden || !$('key').hidden || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; let hit = true;
  if (e.key === 'Escape') { if (live() || current() !== root || peeked || lens && lens.grow > 0) return; taleClose(); }
  else if (!isStory(tale.d)) return; else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { taleRest(); const to = tale.i + (e.key === 'ArrowLeft' ? -1 : 1); if (tale.d.stops[to]) taleStop(to); } else if (e.key === ' ' && !e.target.closest('button')) talePlay(); else hit = false;
  if (hit) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

/* -- after the map was made anew, in links, and as text */
const taleHeld = () => tale && {key: tale.d.key, type: tale.d.type, i: tale.i, shown: telling()};
function taleAgain(was) { if (!was) return; taleRest(); const d = (was.type === 'story' ? storiesHere() : answersHere()).find(d => d.key === was.key); if (!d) { tale = null; return; } tale = {d, i: clamp(was.i, 0, Math.max(0, saysOf(d).length - 1)), on: false}; if (was.shown) talePanel(); }
/* What a link says of it. True when the link names no other place, so that this is all there is to do. */
function taleLink(q, drawn) {
  const story = q.get('story'), key = story || q.get('answer'), d = key && (story ? storiesHere() : answersHere()).find(d => d.key === key); if (!d) return false; const i = Math.max(0, (+q.get('stop') || 1) - 1), place = ['in', 'at', 'on', 'show', 'line'].some(k2 => q.has(k2)); taleOpen(d, i, place || !!drawn); if (tale && isStory(d)) { tale.i = clamp(i, 0, d.stops.length - 1); taleMark(); } return !place;
}
const taleText = d => { const one = (s, dash) => [dash + s.say, ...s.proof.map(p => `  - ${p.says.replace(/ has the line$/, '')}${p.at && p.line ? ` (${p.at.split('#')[0]}:${p.line})` : ''}`), ...s.broken.map(b => '  - Does not hold any more: ' + b.why), ...(s.unproven ? ['  - Not proven: ' + s.unproven] : [])].join('\n'); return ['# ' + d.title, ...(isStory(d) ? [d.about, ...d.stops.map((s, i) => `## ${i + 1}. ${s.title}\n\n${one(s, '')}`)] : [one(d.answer, ''), ...d.sections.map(s => `## ${s.title}\n\n${s.points.map(p => one(p, '- ').replace(/\n/g, '\n')).join('\n')}`), d.scope]), 'The sentences were written by a person or an AI. The lines under them are what Overfly found in the code.'].filter(Boolean).join('\n\n') + '\n'; };
async function taleCopy(d) { let ok = true; const s = taleText(d); try { await navigator.clipboard.writeText(s); } catch { const t = el('textarea', {value: s, style: 'position:fixed;opacity:0'}); document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove(); } toast(ok ? 'Copied, without any code in it but the names.' : 'Copying was blocked here.', !ok); }
