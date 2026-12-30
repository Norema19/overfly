
/* ---- Following one action: the steps play on the map, one after another. The dot carries what is passed, then what is given back. ---- */
let act = null;                                    /* {top, rows, list, i, on, t0, depth, stop, given, said} */
let pace = 1; try { pace = +localStorage.getItem('codemap-pace') || 1; } catch {}
const CYCLE = 3600;
const follows = n => !!n && !!n.range && /function|block/.test(group(n)) && callsIn(n).list.length > 0;
function follow(n) { return runRead(layersLeave(maskLeave(n))); }
function followOld(n, given) { remember(); hot = null; marked = null; act = {top: plan(n), i: 0, on: true, t0: 0, depth: 0, stop: null, given: new Map(given ? [[n.id, given]] : []), said: new Map(), tuned: !!(act && act.tuned)}; lineUp(); showSteps(); toStep(0); }
/* Which steps play: those that are open, without the ones your values rule out. */
function lineUp() { act.rows = []; (function walk(s) { act.rows.push(s); settle2(s); if (s.open && !s.skip) stepsIn(s).forEach(walk); })(act.top); act.list = act.rows.filter(s => !s.skip); }
/* After any change: the list again, at the same step or the nearest one that is still there. */
function again(s = act.list[act.i], still = true) { lineUp(); while (s.up && !act.list.includes(s)) s = s.up; const box = $('panel').querySelector('.body'), y = box.scrollTop; listSteps(); box.scrollTop = y; toStep(act.list.indexOf(s), still); }
function setDepth(d) { pause(); act.depth = d; d ? unfoldTo(act.top, d) : (act.rows.forEach(s => s.open = false), unfold(act.top)); if (act.stop) reachTo(act.stop, true); again(); tuning(); }
/* Every part this start can arrive at, nearest first, and the first step that gets there. */
function arrivals() {
  if (act.far) return act.far; const far = act.far = new Map(), todo = [act.top]; far.set(act.top.n, act.top); for (let i = 0; i < todo.length && i < 1500; i++) for (const s of stepsIn(todo[i])) if (!far.has(s.n)) { far.set(s.n, s); if (!s.again) todo.push(s); } return far;
}
function reachTo(n, quiet2) { const s = arrivals().get(n); if (!s) return null; for (let p = s.up; p; p = p.up) p.open = true; if (!quiet2) again(); return s; }
function setStop(n) { pause(); act.stop = n; if (n && !act.list.some(s => s.n === n)) reachTo(n, true); again(); tuning(); }
function setValue(n, name, raw) { pause(); let m = act.given.get(n.id); if (!m) act.given.set(n.id, m = new Map()); raw === '' ? m.delete(name) : m.set(name, raw); if (!m.size) act.given.delete(n.id); again(); tuning(); }
function answerWith(s, c, yes) { pause(); const key = answerKey(s.up.n, c.s), v = c.t === 'else' || c.not ? !yes : yes; act.said.get(key) === v ? act.said.delete(key) : act.said.set(key, v); again(s.skip ? s : undefined); tuning(); }
function toStep(i, still) {
  if (!act) return; const s = act.list[act.i = clamp(i, 0, act.list.length - 1)]; act.t0 = performance.now(); act.seen = 0; act.gave = null; hot = null; if (s.call) s.read ||= reading(s.call.e, s.call.site);
  if (!still) { const from = mid(s.up ? s.up.n : s.n), to = mid(s.n), v = fit(frameOf(s), 0, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]), m = room(), n = standIn(s, v.k), x = q => (q - v.x) * v.k + W / 2, y = q => (q - v.y) * v.k + H / 2; /* The step itself is never left under the panel. */ if (n.h * v.k < H - m.t - m.b - 40) { const over = y(n.y + n.h) + 34 - (H - m.b), up = m.t - y(n.y); v.y += (over > 0 ? over : up > 0 ? -up : 0) / v.k; } if (n.w * v.k < W - m.l - m.r) { const over = x(n.x + n.w) - (W - m.r), left = m.l - x(n.x); v.x += (over > 0 ? over : left > 0 ? -left : 0) / v.k; } const calm2 = act.real && act.frame === frameOf(s) && Math.abs(Math.log(v.k / k)) < .02 && [s.n, ...(s.up ? [s.up.n] : [])].every(e => { const q = standIn({n: e, place: frameOf(s)}, k), a = sx(q.x), b = sy(q.y); return a > m.l && b > m.t && a + q.w * k < W - m.r && b + q.h * k < H - m.b; }); if (calm2) dirty(); else if (Math.hypot((v.x - cx) * k, (v.y - cy) * k) > 3 || Math.abs(Math.log(v.k / k)) > .01) { legsTo(v, act.frame, frameOf(s)); } else dirty(); } act.frame = frameOf(s); act.rang = still ? 2 : 0; act.hush = still ? 0 : performance.now() + (fly ? fly.ms : 0) + 500; mark2(); dirty();
}
/* Going to a step that is deeper in, or further out, the camera goes one level at a time and stands still at each:
   out of the function, out of the file, into the other file, into its class. So you see where it is going. */
function legsTo(v, from, to) {
  const speed = pace > 1 ? Math.sqrt(pace) : 1, up = n => { const out = []; for (let p = n; p; p = p.parent) out.push(p); return out; }, a = from ? up(from) : [], b = up(to), shared = a.find(p => b.includes(p)) || root;
  const legs = []; let z = k; const step = 1.45;
  if (!calm.matches && from) {
    for (const p of a.slice(0, a.indexOf(shared) + 1)) { const w = fitAll(p); if (w.k < z / step && (w.k > v.k * step || p === shared && b.indexOf(shared) > 0 && w.k < v.k)) { legs.push(w); z = w.k; } }
    for (const p of b.slice(0, Math.max(0, b.indexOf(shared))).reverse()) { const w = fitAll(p); if (w.k > z * step && w.k < v.k / step) { legs.push(w); z = w.k; } }
  }
  /* A change of level takes its time, so the eye can follow where it goes. */
  const deep = w => Math.abs(Math.log(w.k / k)) > Math.log(step);
  if (!legs.length) { const d = deep(v); moveTo(v); if (fly) fly.ms = (d ? Math.max(fly.ms * 1.8, 1100) : fly.ms) / speed; return; }
  const all = legs.slice(0, 5).concat([v]), first = all.shift(); moveTo(first); if (!fly) return;
  fly.ms = Math.max(fly.ms * 1.8, 1100) / speed; fly.next = []; for (const w of all) { w.slow = 1.8 / speed; w.least = 1100 / speed; fly.next.push({hold: 500 / speed}, w); }
}
/* What shows a step once the camera is there: its own card, or the closed tile it is in, as large as that tile is drawn. */
function standIn(s, z) { const f = frameOf(s); let p = s.n; while (p.parent && p.parent !== f) p = p.parent; if (p.parent !== f || p.w * z > openAt() * .92) return s.n; const w = Math.max(p.w, CHIP / z), h = Math.max(p.h, 57 / z); return {x: p.x + p.w / 2 - w / 2, y: p.y + p.h / 2 - h / 2, w, h}; }
/* The smallest place that holds both ends of a step. */
function frameOf(s) { if (s.place) return s.place; const b = s.n; let p = b.parent; if (s.up) while (p && p.parent && !(inside(s.up.n, p) && p !== s.up.n)) p = p.parent; return p || root; }
function play(on) { if (!act) return; if (act.real) return runPlay(on); if (on && act.i < act.list.length - 1 && act.list[act.i].n === act.stop && act.i) { act.on = true; toStep(act.i + 1); return playing(); } if (on && act.i === act.list.length - 1) { act.on = true; return toStep(0), playing(); } act.on = on; if (on) toStep(act.i); playing(); dirty(); }
function setPace(v) { pace = v; try { localStorage.setItem('codemap-pace', v); } catch {} if (act) act.t0 = performance.now(); dirty(); }
function pause() { if (act && act.on) { act.on = false; playing(); } }
function stopFollow() { if (act && act.real) return runStop(); const n = act && act.top.n; act = null; if (n) choose(n); }

const GLYPH = {prev: 'M18 6l-8 6 8 6zM7 6v12', next: 'M6 6l8 6-8 6zM17 6v12', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14'};
const glyph = d => { const b = el('span'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return b.firstElementChild; };
function playing() { const b = $('play'); if (!b || !act) return; b.replaceChildren(glyph(act.on ? GLYPH.pause : GLYPH.play), act.on ? 'Pause' : 'Play'); $('stepno').textContent = act.i + 1 + ' of ' + act.list.length; }
function showSteps() {
  const n = act.top.n, keep = act; sel = null; const {top, body} = head(n, title(n), '', where(n)); act = keep; $('panel').classList.add('steps'); top.querySelector('b').textContent = 'Follow';
  top.append(el('p', {textContent: 'Read from the code, not from a real run.'}));
  const b = (id, label, d, f) => { const x = el('button', {id, ariaLabel: label, title: label, onclick: f}); x.append(glyph(d)); return x; };
  body.before(el('div', {className: 'deck'}, b('prev', 'Previous step', GLYPH.prev, () => { pause(); toStep(act.i - 1); }), el('button', {id: 'play', onclick: () => play(!act.on)}), b('nextstep', 'Next step', GLYPH.next, () => { pause(); toStep(act.i + 1); }), speedPick(), el('span', {id: 'stepno', ariaLive: 'off'})), tuner());
  $('panel').querySelector('.x').onclick = () => { shutSide(); cv.focus({preventScroll: true}); };
  body.append(el('ol', {className: 'path'}), el('section', {className: 'fine'}, el('h3', {className: 'cap', textContent: 'How far to trust this'}), el('p', {className: 'note', textContent: 'The steps come in the order the code is written to run them. Every branch is shown, so in one real run some of these steps are skipped, and an early return or an error can end it sooner. Code that waits or runs in parallel can finish in another order.'})));
  listSteps(); tuning(); playing();
}
function speedPick() { const s = el('select', {id: 'pace', ariaLabel: 'Speed', title: 'Speed', onchange: () => setPace(+s.value)}, ...[.5, 1, 2, 4].map(v => el('option', {value: v, textContent: v === .5 ? '½×' : v + '×', selected: v === pace}))); return s; }
/* How deep to go, what the inputs hold, and where to stop. */
function tuner() {
  const deep = el('div', {className: 'deep', role: 'group', ariaLabel: 'How many levels deep to go'}, el('span', {textContent: 'Levels'}), ...[0, 1, 2, 3, 4, 5, 99].map(d => el('button', {textContent: d === 0 ? 'Auto' : d === 99 ? 'All' : d, title: d === 0 ? 'Opens the steps that lead furthest' : d === 99 ? 'Everything, each function opened once' : 'Go ' + words(d, 'level') + ' deep', onclick: () => setDepth(d), value: d})));
  const more = el('details', {id: 'tune', open: act.tuned, ontoggle: () => { if (act) act.tuned = more.open; }}, el('summary', {}, el('b', {textContent: 'Start, values and stop'}), el('span', {id: 'tuned'})), el('div', {className: 'field'}, el('label', {htmlFor: 'startat', textContent: 'Start at'}), placeField(true)), el('div', {className: 'field'}, el('label', {htmlFor: 'stopat', textContent: 'Stop at'}), placeField(false)), el('p', {id: 'tunesay', className: 'say', ariaLive: 'polite'}), el('p', {className: 'say', textContent: 'What the inputs hold at the start:'}), fields(act.top.n), el('button', {id: 'wipe', className: 'more', textContent: 'Clear all', onclick: () => { pause(); act.given.clear(); act.said.clear(); act.stop = null; again(); showSteps(); toStep(act.i, true); }}));
  return el('div', {className: 'tuner'}, deep, more);
}
let fieldNo = 0;
/* One line for each input of a function, to say what it holds. */
function fields(n) {
  const box = el('div', {className: 'fields'}), m = group(n) === 'function' ? inputs(n) : '', names = m[0] === '(' ? m.slice(1, -1).split(', ').map(plainKey).filter(p => p && !/^(self|this|cls|_)$/.test(p) && /^[$\w]+$/.test(p)) : [];
  if (!names.length) { box.append(el('p', {className: 'say', textContent: title(n) + ' takes no inputs. Answer yes or no at a condition, or start from a step that has inputs.'})); return box; }
  /* What its conditions look at inside an input gets a line of its own. */
  for (const p of [...names]) { const seen = new Set(), c = callsIn(n), re = new RegExp('(?<![\\w$.])' + p.replace(/\$/g, '\\$') + '(?:\\?\\.|\\.|->)([\\w$]+)(?![\\w$(]|\\??\\.|->|\\s*\\()', 'g'); for (const x of [...c.list, ...c.away, ...exitsOf(n)]) for (const q of x.ctx) if (/^(if|else)$/.test(q.t)) for (const m of (q.s || '').matchAll(re)) seen.add(p + '.' + m[1]); names.splice(names.indexOf(p) + 1, 0, ...[...seen].slice(0, 6)); }
  for (const p of names) { const id = 'val' + ++fieldNo, had = act.given.get(n.id), i = el('input', {id, type: 'text', value: had && had.get(p) || '', placeholder: 'any value', autocomplete: 'off', spellcheck: false, onchange: () => setValue(n, p, i.value)}); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } }); box.append(el('div', {className: 'field'}, el('label', {htmlFor: id, textContent: p}), i)); } return box;
}
function placeField(first) {
  const list = el('datalist', {id: first ? 'starts' : 'stops'}), label = (n, all) => all.get(title(n)) > 1 ? title(n) + ', ' + n.path : title(n), now2 = () => first ? title(act.top.n) : act.stop ? title(act.stop) : '', i = el('input', {id: first ? 'startat' : 'stopat', type: 'text', placeholder: 'the last step', autocomplete: 'off', spellcheck: false, value: now2()}); i.setAttribute('list', list.id); let by = null;
  const fill = () => { if (by) return; const all = first ? [...new Set([...entries(), ...[...arrivals().keys()].filter(follows)])] : [...arrivals().keys()].filter(n => n !== act.top.n), seen = new Map(); for (const n of all) seen.set(title(n), (seen.get(title(n)) || 0) + 1); by = new Map(all.map(n => [label(n, seen), n])); list.append(...[...by.keys()].slice(0, 500).map(value => el('option', {value}))); }; i.onfocus = () => { fill(); i.select(); };
  i.onchange = () => {
    fill(); const raw = i.value.trim(), q = raw.toLowerCase(), all = [...by]; if (!q) { if (first) i.value = now2(); else setStop(null); return; }
    let hit = (all.find(([k2]) => k2.toLowerCase() === q) || all.find(([, n]) => n.name.toLowerCase() === q) || [])[1]; if (!hit && first) hit = nodes.find(n => group(n) === 'function' && (title(n).toLowerCase() === q || n.name.toLowerCase() === q) && follows(n)); if (!hit) hit = (all.find(([k2]) => k2.toLowerCase().includes(q)) || [])[1];
    if (!hit) { const say = first ? 'No function named "' + raw + '" sets off any steps.' : 'Nothing named "' + raw + '" is reached from ' + title(act.top.n) + '.'; if (!first) act.stop = null; else i.value = now2(); tuning(); $('tunesay').textContent = say; return; } if (!first) return setStop(hit); if (hit === act.top.n) return; const stop = act.stop; follow(hit); if (stop && arrivals().has(stop)) setStop(stop); pause();
  }; i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } });
  return el('div', {className: 'pair'}, i, list);
}
/* The state of all that, in short. */
function tuning() {
  if (!act || !$('tune')) return; for (const b of $('panel').querySelectorAll('.deep button')) b.setAttribute('aria-pressed', +b.value === act.depth); const set = [...act.given.values()].reduce((s, m) => s + m.size, 0) + act.said.size, off = act.rows.length - act.list.length, stopped = act.stop && act.list.some(s => s.n === act.stop);
  $('tuned').textContent = [set ? words(set, 'value') + ' set' : '', act.stop ? 'stops at ' + act.stop.name : ''].filter(Boolean).join(', '); if ($('stopat') !== document.activeElement) $('stopat').value = act.stop ? title(act.stop) : ''; $('wipe').hidden = !set && !act.stop;
  $('tunesay').textContent = [set ? off ? words(off, 'step is', 'steps are') + ' skipped with this.' : 'This rules out none of the steps in the list.' : '', act.stop && !stopped ? 'With these values it does not arrive at ' + title(act.stop) + '.' : '', act.depth === 99 && act.rows.length >= TOP_COUNT - 60 ? 'Only the first ' + act.rows.length + ' steps are opened.' : ''].filter(Boolean).join(' ');
}
function listSteps() {
  const ol = $('panel').querySelector('.path'); ol.textContent = ''; const at = new Map(act.list.map((s, i) => [s, i]));
  act.rows.forEach(s => {
    const i = at.get(s), li = el('li', {className: s.skip ? 'off' : s.n === act.stop ? 'stop' : ''}); li.style.setProperty('--in', Math.min(s.depth, 7)); const said = s.ctx.map(says2).join('; '), last = s.up ? s.up.kids[s.up.kids.indexOf(s) - 1] : null;
    if (said && !(last && last.ctx.map(says2).join('; ') === said)) li.append(el('div', {className: 'when'}, ...s.ctx.map(c => { const line = el('span', {textContent: says2(c), title: c.s || ''}); if ((c.t === 'if' || c.t === 'else') && c.s && s.up) { const v = act.said.get(answerKey(s.up.n, c.s)), yes = v === undefined ? v : c.t === 'else' || c.not ? !v : v; line.append(el('span', {className: 'yn' + (v === undefined ? '' : ' set')}, ...[true, false].map(w => el('button', {textContent: w ? 'Yes' : 'No', ariaPressed: yes === w, ariaLabel: (w ? 'Yes, follow this: ' : 'No, skip this: ') + says2(c), onclick: () => answerWith(s, c, w)})))); } return line; })));
    const inner = s.skip ? 0 : stepsIn(s).length, b = el('button', {className: 'step' + (s.n.hub ? ' hub' : ''), disabled: !!s.skip, onclick: () => { pause(); toStep(i); }}, el('i', {textContent: s.skip ? '' : i + 1}), el('b', {}, ...title(s.n).split(/(?<=[._])/).flatMap(t => [t, el('wbr')])));
    const place2 = s.skip ? 'skipped, ' + tidy(s.skip, 80) : [s.up && s.up.n.path !== s.n.path ? s.n.path : '', s.sure ? '' : 'best guess'].filter(Boolean).join(', '); if (place2) b.append(el('em', {textContent: place2})); if (!s.skip && s.vals && s.vals.size) b.append(el('em', {className: 'val', textContent: [...s.vals].map(([a, v]) => a + ' = ' + tidy(spoken(v), 40)).join(', ')})); if (!s.skip && s.n === act.stop) b.append(el('em', {className: 'halt', textContent: 'Stops here'})); const line = el('div', {className: 'line'}, b);
    if (inner && s.up) line.append(el('button', {className: 'fold', textContent: s.open ? 'Hide ' + inner : '+' + inner, title: s.open ? 'Hide the steps inside' : 'Show the ' + words(inner, 'step') + ' inside', ariaLabel: (s.open ? 'Hide' : 'Show') + ' the ' + words(inner, 'step') + ' inside ' + title(s.n), ariaExpanded: s.open, onclick: () => foldStep(s)}));
    li.append(line); ol.append(li); s.li = li; s.more = null;
  });
}
function foldStep(s) { pause(); const at = act.list[act.i]; s.open = !s.open; act.depth = -1; let p = at; while (p && p !== s) p = p.up; again(p && !s.open ? s : at); tuning(); s.li.querySelector('.fold').focus({preventScroll: true}); }
/* The step you are at says more: what goes in, what comes back, and where the reading had to stop. */
function mark2() {
  if (act.real) return runMark();
  const s = act.list[act.i], old = act.shown; if (old && old.more) { old.more.remove(); old.more = null; old.li.classList.remove('now'); } act.shown = s; act.list.forEach((x, j) => x.li.classList.toggle('done', j < act.i)); s.li.classList.add('now');
  const m = s.more = el('div', {className: 'more2'}), r = s.read, say = (t, cls = 'say') => m.append(el('p', {className: cls, textContent: t}));
  if (r) { m.append(el('code', {textContent: says(r)})); const a = answer(r); if (a) m.append(el('code', {className: 'got', textContent: a})); } else if (s.n.about) say(s.n.about);
  if (s.made) say(s.n === s.made ? 'Makes a new ' + s.made.name + '. It has no setup code of its own.' : 'Makes a new ' + s.made.name + ', and this is its setup.');
  if (s.via) say('The code calls it ' + s.via + ', the name under which it was handed over.');
  if (s.n.range && s.n.language !== 'ruby' && !s.again && /\byield\b/.test(bodyOf(s.n).mask)) say('It hands out results one at a time, so its steps run only as they are asked for.');
  if (s.again) say('This one is already running, at step ' + (act.list.indexOf(s.again) + 1) + ', so its steps are not repeated here.');
  if (!s.sure) say('A best guess: more than one part has this name, or only the name matched.');
  if (s.only) say('The code asks for this method without saying whose. This is the only version in the project.');
  if (s.pick) { const row2 = el('div', {className: 'picks'}), all = s.hollow || s.pick.includes(s.n) ? s.pick : [s.n, ...s.pick]; say(words(s.pick.length, 'version') + ' of this method exist. Which one runs depends on the object. Pick one to follow:'); for (const p of all.slice(0, 8)) row2.append(el('button', {textContent: p.parent.name, ariaPressed: p === s.n, onclick: () => { pause(); s.n = p; s.kids = null; s.hollow = false; delete s.away; s.open = true; s.again = null; for (let q = s.up; q; q = q.up) if (q.n === p) { s.again = q; break; } act.far = null; again(s, false); }})); if (all.length > 8) row2.append(el('span', {textContent: 'and ' + (all.length - 8) + ' more'})); m.append(row2); }
  stepsIn(s); if (s.away.length && !s.again) say('Not followed, because it is outside this project or could not be found: ' + s.away.slice(0, 6).join(', ') + (s.away.length > 6 ? ' and ' + (s.away.length - 6) + ' more' : '') + '.', 'say dim');
  const see = (t, n, line) => el('button', {textContent: t, onclick: () => { pause(); remember(); hot = null; marked = line ? {n, line} : null; moveTo(fit(n, line)); }}); m.append(el('div', {className: 'acts'}, see('See its code', s.n), ...(s.call && s.up.n.code ? [see('See the call', s.up.n, s.call.site.line)] : [])));
  m.lastChild.classList.add('wraps'); if (s.up) m.lastChild.append(...(follows(s.n) ? [el('button', {textContent: 'Start here', title: 'Follow from this step on', onclick: () => follow(s.n, new Map([...s.vals].map(([a, v]) => [a, typeof v === 'string' && typed(v) !== v ? JSON.stringify(v) : typeof v === 'string' ? v : JSON.stringify(v)])))})] : []), el('button', {textContent: s.n === act.stop ? 'Do not stop here' : 'Stop here', onclick: () => setStop(s.n === act.stop ? null : s.n)}));
  s.li.append(m); const box = $('panel').querySelector('.body'), t = s.li.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop, h = s.li.offsetHeight; if (t < box.scrollTop + 8 || t + h > box.scrollTop + box.clientHeight - 8) box.scrollTo({top: Math.max(0, t - Math.max(30, Math.min(box.clientHeight * .3, box.clientHeight - h - 20))), behavior: calm.matches ? 'auto' : 'smooth'}); playing();
}

/* The line of a step, between whatever stands for its two ends right now. */
function wayOf(s) {
  if (!s.up) return null; const A = shown(s.up.n), B = shown(s.n); if (A === B || inside(A, B) || inside(B, A)) return null; const rect = n => opened(n) > .5 ? {x: sx(n.x), y: sy(n.y), w: n.w * k, h: n.h * k} : rest(n);
  const found = wiresTo(A, [B], 'f').get(B); if (found) return {A, B, way: curves(found, rect(A), rect(B))};
  const a = rect(A), b = rect(B), ox = a.x + a.w / 2, oy = a.y + a.h / 2, dx = b.x + b.w / 2 - ox, dy = b.y + b.h / 2 - oy, edge = (q, dx, dy) => { const s = Math.min(q.w / 2 / (Math.abs(dx) || 1e-6), q.h / 2 / (Math.abs(dy) || 1e-6), .5); return [q.x + q.w / 2 + dx * s, q.y + q.h / 2 + dy * s]; };
  const [ax, ay] = edge(a, dx, dy), [bx, by] = edge(b, -dx, -dy), [mx, my] = arc(ax, ay, bx, by, .07); return {A, B, way: [[ax, ay, ax + (mx - ax) * 2 / 3, ay + (my - ay) * 2 / 3, bx + (mx - bx) * 2 / 3, by + (my - by) * 2 / 3, bx, by]]};
}
function drawSteps() {
  wires = []; moving = true; const s = act.list[act.i], joined = new Set(), paths = new Map(); act.lines = null;
  for (let j = Math.max(1, act.i - 80); j < act.i; j++) { const w = wayOf(act.list[j]); if (w) paths.set(w.A.seq + ' ' + w.B.seq, w); }
  g.lineWidth = 1.2; g.strokeStyle = g.fillStyle = P.hue; for (const w of paths.values()) { joined.add(w.A); joined.add(w.B); g.globalAlpha = .34; g.beginPath(); trace(w.way); g.stroke(); }
  const w = act.way = wayOf(s); if (w) { joined.add(w.A); joined.add(w.B); g.globalAlpha = 1; g.lineWidth = 2.4; g.setLineDash(s.sure ? [] : [5, 5]); g.beginPath(); trace(w.way); g.stroke(); g.setLineDash([]); tip(w.way, 5); } else joined.add(shown(s.n)); return joined;
}
/* What a step received and gave back stands still beside its function for as long as you are on it, so there is time to read.
   Rows: [word in front, name, value, value in B, color]. The second value is there when two runs are compared. */
function plateRows(s) {
  if (s.plate) return s.plate; const r = s.read, rows = []; if (!r) return s.plate = rows; const mocked = s.mock || s.a && s.a.mock || s.b && s.b.mock, gives = s.mock ? 'mock gives' : 'gives back'; if (mocked) rows.push(['MOCKED', null, s.mock ? s.lib ? s.lib : 'its code was skipped' : 'in ' + (s.a && s.a.mock ? s.b && s.b.mock ? 'both' : 'A' : 'B'), undefined, P.soft]);
  const ins = r.twoIn || (r.sends || []).map(t => [null, t]); ins.slice(0, 4).forEach((q, i) => rows.push([i ? '' : 'receives', q[0], q[1], q[2], P.ink])); if (ins.length > 4) rows.push(['', null, '…', undefined, P.soft]);
  if (r.twoBack) { r.twoBack.slice(0, 4).forEach((q, i) => rows.push([i ? '' : 'gives back', q[0], q[1], q[2], P.back, true])); if (r.twoBack.length > 4) rows.push(['', null, '…', undefined, P.soft, true]); } else if (r.back) rows.push([/^(fails|ends)/.test(r.back) ? '' : gives, null, r.back, undefined, /^fails/.test(r.back) ? P.red : P.back, true]);
  return s.plate = rows;
}
function drawPlate(s, w, used, m, hue) {
  const rows = act.real && act.split ? [...(act.trip === 'rest' ? [] : plateRows(s).filter(r => !r[5])), ...splitRows(act.split)] : plateRows(s); if (!rows.length) return; const wide2 = (t, face) => textW(t, face) * 12, cut = (t, face, max) => clip(String(t), face, 12, max), two = rows.some(r => r[3] !== undefined);
  const say = rows.map(r => ({word: r[0], name: r[1] ? cut(r[1], CODE, 210) : '', a: r[2] === undefined ? '' : cut(r[2], r[3] === undefined ? CODE : CODEB, r[3] === undefined ? 400 : 190), b: r[3] === undefined ? null : cut(r[3], CODEB, 190), color: r[4], back: r[5]})), c0 = Math.max(...say.map(r => r.word ? wide2(r.word, TEXT) + 12 : 0)), c1 = Math.max(...say.map(r => r.name ? wide2(r.name, CODE) + 12 : 0)), left = r => r.name ? c0 + c1 : c0;
  const tw = 20 + Math.max(...say.map(r => left(r) + (r.b === null ? wide2(r.a, CODE) : wide2(r.a, CODEB) + wide2(r.b, CODEB) + 28))), th = rows.length * 22 + 8, at = shown(s.n), box = opened(at) > .5 ? {x: sx(at.x), y: sy(at.y), w: at.w * k, h: at.h * k} : rest(at), low = used.length ? used[0].y + used[0].h : box.y + box.h, mid2 = box.x + box.w / 2;
  if (box.x > W || box.x + box.w < 0 || box.y > H || box.y + box.h < 0) return;
  /* Below the name, above, or beside: where it covers the least. */
  const hard = [...used, ...(opened(at) > .5 ? [] : [box]), ...(w && opened(w.A) <= .5 ? [rest(w.A)] : [])], over = (q, u) => Math.max(0, Math.min(q.x + tw, u.x + u.w) - Math.max(q.x, u.x)) * Math.max(0, Math.min(q.y + th, u.y + u.h) - Math.max(q.y, u.y));
  const spot2 = [[mid2 - tw / 2, low + 6], [mid2 - tw / 2, box.y - th - 10], [box.x + box.w + 12, box.y], [box.x - tw - 12, box.y], [box.x, low + 6], [box.x + box.w - tw, low + 6], [box.x, box.y - th - 10]].map(([x, y], i) => { const q = {x: clamp(x, m.l, Math.max(m.l, W - m.r - tw)), y: clamp(y, m.t - 4, Math.max(m.t, H - m.b - th))}; q.cost = i * 30 + hard.reduce((n, u) => n + over(q, u) * 8, 0) + laid.reduce((n, u) => n + over(q, u), 0); return q; }).reduce((p, q) => q.cost < p.cost ? q : p);
  const {x, y} = spot2; used.push({x, y, w: tw, h: th}); g.globalAlpha = 1; g.fillStyle = P.bg; g.fillRect(x, y, tw, th); g.strokeStyle = hue; g.lineWidth = 1; g.strokeRect(x, y, tw, th);
  say.forEach((r, i) => { const py = y + 4 + i * 22 + 11.5, back = r.back, x0 = x + 10; if (r.word) { g.fillStyle = P.soft; put(r.word, x0, py, 12, TEXT); } if (back && act.gave !== s) { g.fillStyle = P.dim; if (r.word || !i || !say[i - 1].back) put('…', x0 + left(r), py, 12, CODE); return; } if (r.name) { g.fillStyle = P.ink; put(r.name, x0 + c0, py, 12, CODE); }
    let vx = x0 + left(r); if (r.b === null) { g.fillStyle = r.color; put(r.a, vx, py, 12, CODE); return; } for (const [t, color] of [[r.a, P.hue], [r.b, P.other]]) { const vw = wide2(t, CODEB) + 12; g.fillStyle = color; g.fillRect(vx, py - 9.5, vw, 18); g.fillStyle = P.on; put(t, vx + 6, py, 12, CODEB); vx += vw + 4; } });
}
/* Above the tiles: which part each end is, and the dot that travels between them. */
function drawRider() {
  const s = act.list[act.i], w = act.way, t = (now - act.t0) * pace, m = room(), used = [], hue = act.tone || P.hue; let dot = null; if (fly) { act.t0 = now; }
  /* A real run says what the dot does: go in, come back, both, or stay. Two functions of one closed file have no wire between them, so the name says who calls whom. */
  const trip = act.real ? act.trip : null, inTile = !!trip && trip !== 'rest' && !w && s.up && !s.up.mod && s.up.n !== s.n && shown(s.up.n) === shown(s.n), gone = t > CYCLE * .4;
  /* A call that is not on the map, such as one in a hidden test, goes by its own name. */
  const nameOf = (c, n) => c.lib || (c.lost && c.name ? c.name : title(n));
  const tag = (n, x, y, strong) => { const own = strong ? nameOf(act.list[act.i], n) : title(n), text = strong ? act.i + 1 + '  ' + (inTile ? trip === 'out' || trip === 'both' && gone ? own + ' → ' + nameOf(s.up, s.up.n) : nameOf(s.up, s.up.n) + ' → ' + own : own) : title(n), face = strong ? CODEB : CODE, px = 11.5, show = clip(text, face, px, 300), tw = textW(show, face) * px + 16, q = {x: clamp(x - tw / 2, m.l, W - m.r - tw), y: clamp(y, m.t - 8, H - m.b - 14), w: tw, h: 22}; for (const u of used) if (u.x < q.x + q.w && u.x + u.w > q.x && u.y < q.y + q.h && u.y + u.h > q.y) q.y = u.y + u.h + 4; used.push(q); g.globalAlpha = 1; g.fillStyle = strong ? hue : P.bg; g.fillRect(q.x, q.y, tw, 22); g.strokeStyle = hue; g.lineWidth = 1; g.strokeRect(q.x, q.y, tw, 22); g.fillStyle = strong ? P.bg : P.ink; put(show, q.x + 8, q.y + 11.5, px, face); };
  const end = (n, stands, strong) => { if (opened(stands) > .5 && stands !== n) return; const q = opened(stands) > .5 ? {x: sx(stands.x), y: sy(stands.y), w: stands.w * k, h: 0} : rest(stands); if (q.x > W || q.x + q.w < 0 || q.y > H || q.y + q.h < 0) return; if (strong) { g.globalAlpha = 1; corners(q.x, q.y, q.w, opened(stands) > .5 ? stands.h * k : q.h, hue); } if (strong || stands !== n) tag(n, q.x + q.w / 2, opened(stands) > .5 ? q.y - 30 : q.y + q.h + 5, strong); };
  if (!fly && !act.rang) { act.rang = 1; act.on && s.n === act.stop ? stopAt2(s.depth) : stepAt(s.depth); }
  end(s.n, shown(s.n), true); if (s.up && w) end(s.up.n, w.A, false);
  if (w && !fly) {
    const backs = s.read && s.read.back, still = calm.matches, u = still ? .4 : clamp(t / CYCLE, 0, 1), out = trip === 'out' ? false : trip === 'in' || trip === 'rest' || u < (trip ? .36 : .5) || !backs, p = trip === 'rest' ? 1 : still ? trip === 'in' ? 1 : trip === 'out' ? 0 : .5 : trip === 'out' ? 1 - ease(0, .3, u) : out ? ease(0, .3, u) : trip ? 1 - ease(.36, .6, u) : 1 - ease(.54, .84, u), [x, y] = along(w.way, p);
    if (!out && act.rang === 1 && act.on) { act.rang = 2; stepAt(s.depth, true); } if (trip === 'in' || trip === 'rest' ? false : still || u >= (trip === 'out' ? .3 : trip ? .6 : .84)) act.gave = s;
    if (x > m.l - 8 && x < W - m.r + 8 && y > m.t - 12 && y < H - m.b + 12) { g.globalAlpha = 1; g.fillStyle = out ? P.ink : P.back; g.beginPath(); g.arc(x, y, 4.6, 0, 7); g.fill(); dot = {x, y, out}; }
  }
  if (!fly) { if (!w && (!trip || trip === 'out' || trip === 'both' && gone)) act.gave = s; drawPlate(s, w, used, m, hue); }
  if (dot && trip !== 'rest') {
    const [a, b] = endsOf(s.up.n, s.n), to = s.lib || b, L = labelOf(dot.out ? [a, to] : [to, a], '', 340), [rx, ry] = along(w.way, 1), {q, veil} = placeLabel(act.label ||= {}, L, dot.x, dot.y, rx, ry, [...laid, ...used], []);
    drawLabel(L, q, 1, veil, {edge: dot.out ? hue : P.back, sure: s.sure !== false});
  }
  if (act.real) return; if (act.on && !fly && t > (w ? CYCLE + 250 : 2000)) { if (s.n === act.stop) { act.on = false; playing(); } else if (act.i < act.list.length - 1) setTimeout(() => act && act.on && toStep(act.i + 1)); else { act.on = false; playing(); } } else if (!act.on && w && t > CYCLE + 900) act.t0 = now;
}
