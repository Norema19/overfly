/* ---- A part explained in plain words by an AI. Only there when someone chose an AI (choose.js). Nothing is sent until you press
   "Explain"; the command does the asking (explain.js and ai.js there). A place that is explained also gives one line to the
   folders, files and types in it, and to the functions that matter most. ---- */
const canExplain = n => !!M.ai && !/^layer:/.test(n.id) && !isGone(n) && !/^(part|state|subflow)$/.test(n.nativeKind) && /^(project|folder|file|class|interface|enum|module|type|function|method)$/.test(n.kind);
const aiOf = n => n.layer && n.layer.says ? n.layer.said ||= {short: n.layer.says} : M.ai && M.ai.said[n.id] || null;
const aiName = () => { const t = M.ai && M.ai.to; return t ? t.model || t.name : 'The AI'; };
/* Who gets the code, in full. */
const aiWhere = (t = M.ai && M.ai.to) => !t ? 'the AI' : t.name === 'Claude Code' ? 'Claude, through Claude Code on this computer' : (t.model ? t.model + ' at ' : '') + t.name + (t.where && t.where !== t.name ? ' (' + t.where + ')' : '') + (t.cloud ? ', which passes it on to the servers of Ollama' : t.local ? ', on this computer' : '');
const askedFor = new Map();                          /* id: {since} while the AI is writing, {fault} when it did not work */
/* The one line for a card, broken to its width. */
function aiLines(n, chars) {
  const s = aiOf(n); if (!s) return []; const key = 'aiwrap' + chars; if (n[key] && n[key].of === s) return n[key].lines;
  const lines = []; let line = ''; for (const w of s.short.replace(/`+/g, '').split(/\s+/)) { const t = line ? line + ' ' + w : w; if (textW(t, TEXT) > chars && line) { lines.push(line); line = w; } else line = t; } if (line) lines.push(line); n[key] = {of: s, lines}; return lines;
}
/* The mark that says who wrote it. Gives the room it took. */
function aiMark(x, y, u) { const w = 16 * u; g.strokeStyle = g.fillStyle = P.back; g.lineWidth = 1; g.strokeRect(x, y - 5.5 * u, w, 11 * u); put('AI', x + 3.4 * u, y + .5, 7.6 * u, CODEB); return w + 7 * u; }
aiMark.width = 22;
/* The button in the heading of an open part. */
function explainKey(n, x, y, u) {
  const word = askedFor.has(n.id) && askedFor.get(n.id).since ? 'Explaining…' : 'Explain', w = textW(word, CODE) * 10 * u + 14 * u, h = 18 * u; if (h < 9) return 0;
  g.lineWidth = 1; if (overSide === n) { g.fillStyle = P.line; g.fillRect(x, y - 9 * u, w, h); } g.strokeStyle = g.fillStyle = P.back; g.strokeRect(x, y - 9 * u, w, h); put(word, x + 7 * u, y + .5, 10 * u, CODE);
  spots.push({x: x - 4, y: y - 9 * u - 4, w: w + 8, h: h + 8, n, of: n, side: true, explain: true, dive: dives.find(e => e.n === n && !e.done)}); return w + 14 * u;
}
/* From the map: the sidebar opens on the part, and if it was not explained yet, that starts. */
function explainShow(n) { if (!canExplain(n)) return; if (!(n === root ? !$('panel').hidden && !listing && !act && !sel : listed(n))) showIn(n); const s = aiOf(n); if (!s || !s.what) explainAsk(n); const box = $('aisay'); if (box) box.scrollIntoView({block: 'nearest'}); }
async function explainAsk(n) {
  const id = n.id, was = askedFor.get(id); if (was && was.since) return; askedFor.set(id, {since: Date.now()}); explainDraw(id); dirty(); let r;
  try { const res = await fetch('/explain', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({token: M.live && M.live.token, id})}); r = await res.json(); if (!res.ok && !r.error) r = {error: 'It could not be done.'}; } catch { r = {error: 'The map is no longer running in your terminal. Start it again.'}; }
  if (r.error) askedFor.set(id, {fault: r.error}); else { askedFor.delete(id); if (M.ai) Object.assign(M.ai.said, r.said); for (const m of nodes) if (r.said[m.id]) for (const key in m) if (key.startsWith('want')) delete m[key]; }
  for (const key of [id, ...Object.keys(r.said || {})]) explainDraw(key); dirty();
}
/* A name between backticks leads to that part, when it is clear which one is meant: in here, else linked to it, else beside it, else
   the only one. A plain word such as `total` can also be a value or a key, so a member of a type has to be written like one: `Cart.total` or `cart.total()`. */
function namedIn(n, word) {
  const w = word.replace(/\(.*$/, '').replace(/^\.\//, '').replace(/\/$/, ''), last = w.split('.').pop(), {out, into} = ends(n), tied = new Set([...out.keys(), ...into.keys()]), near = [m => inside(m, n), m => tied.has(m), m => m.path === n.path];
  const member = m => m.parent && group(m.parent) === 'type', all = nodes.filter(m => m !== n && m !== root && !/block|docs/.test(m.kind) && !isGone(m) && (title(m) === w || /file|folder/.test(m.kind) && (m.path === w || m.name === w) || (member(m) ? /[.(]/.test(word) && m.name === last && near.some(f => f(m)) : m.name === w)));
  for (const f of [...near, () => true]) { const got = all.filter(f); if (got.length) return got.length === 1 ? got[0] : null; } return null;
}
function aiText(n, s) { return s.split(/(`[^`]+`)/).filter(Boolean).map(t => { if (!/^`.+`$/.test(t)) return t; const word = t.slice(1, -1), to = namedIn(n, word); return to ? el('button', {className: 'name', textContent: word, title: 'Go to ' + title(to) + ' in ' + where(to), onclick: () => go(to)}) : el('code', {textContent: word}); }); }
/* The section in the sidebar. */
function explainPart(body, n) { if (!canExplain(n)) return; const s = el('section', {id: 'aisay'}); s.of = n.id; body.append(s); explainFill(s, n); }
function explainDraw(id) { const s = $('aisay'); if (!s || s.of !== id) return; const n = N.get(id); if (!n) return; const held = s.contains(document.activeElement); explainFill(s, n); if (held) { const b = s.querySelector('button'); if (b) b.focus({preventScroll: true}); } }
let aiClock = 0;
function explainFill(box, n) {
  clearInterval(aiClock); box.textContent = ''; const s = aiOf(n), a = askedFor.get(n.id) || {}, what = n === root ? 'project' : kindOf(n).toLowerCase(), p = (cls, ...kids) => { const e = el('p', {className: cls}, ...kids); box.append(e); return e; };
  box.append(el('h3', {className: 'cap'}, 'In plain words', el('span', {className: 'ai', textContent: 'AI'})));
  if (s) {
    if (s.old) p('note old', 'The code has changed since this was written.');
    p('note', ...aiText(n, s.what || s.short));
    if (s.steps && s.steps.length) box.append(el('h4', {textContent: 'Step by step'}), el('ol', {}, ...s.steps.map(t => el('li', {}, ...aiText(n, t)))));
    if (s.role) box.append(el('h4', {textContent: 'Its role'})), p('note', ...aiText(n, s.role));
    if (s.watch && s.watch.length) box.append(el('h4', {textContent: 'Good to know'}), el('ul', {}, ...s.watch.map(t => el('li', {}, ...aiText(n, t)))));
  }
  const say = p('note small'), acts = el('div', {className: 'acts'}); box.append(acts); say.setAttribute('role', 'status');
  if (a.since) { const tell = () => { say.textContent = aiName() + ' is reading this ' + what + '… ' + Math.round((Date.now() - a.since) / 1000) + ' s'; }; tell(); aiClock = setInterval(() => box.isConnected ? tell() : clearInterval(aiClock), 1000); return; }
  if (a.fault) { say.className = 'note small bad'; say.textContent = a.fault; }
  else if (s && s.what) say.textContent = 'Written by ' + (s.by || 'AI') + ' from ' + ({code: 'the code', start: 'the first part of the code, which is very long', names: 'names, signatures and notes only, because the code is too long'}[s.from] || 'the code') + '. It can be wrong.';
  else say.textContent = (s ? (s.why ? 'It has a line because ' + s.why + '. ' : '') : '') + 'Explaining sends ' + (/function|method/.test(n.kind) ? 'this code, the lines that call it and the names of what it uses' : 'the code of this ' + what + ', or only its names and signatures when it is long,') + ' to ' + aiWhere() + '.';
  if (M.ai.demo && !(s && s.what)) say.textContent = 'In this sample, the answers were written beforehand. Nothing is sent.';
  if (!(M.ai.demo && s && s.what)) acts.append(el('button', {textContent: a.fault ? 'Try again' : s && s.what ? 'Write it again' : s ? 'Explain more' : 'Explain this ' + what, title: 'Explain in plain words (X)', onclick: () => explainAsk(n)}));
  if (runLive()) acts.append(el('button', {textContent: 'Choose the AI', title: 'Which AI explains the code, or none', onclick: () => mindOpen()}));
}
addEventListener('keydown', e => {
  if (!M || !M.ai || !/^x$/i.test(e.key) || e.metaKey || e.ctrlKey || e.altKey || edBox.open || $('dlg').open || act && act.real || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const n = live() ? live().n : hot && !hot.link ? hot : sel || current(); if (n && canExplain(n)) { e.preventDefault(); explainShow(n); }
});
