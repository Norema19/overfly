/* ---- Which AI explains the code: none, a service with your own key, a model on your computer, or an AI tool there. The command keeps the choice
   (ai.js there). A key goes from this field to the command and never comes back: the page only knows that there is one. ---- */
let mindAt = null;                                     /* what is filled in, while the box is open */
const mindSet = () => M.live.ai, mindOf = id => mindSet().services.find(s => s.id === id);
function mindOpen() {
  const s = mindSet(), id = s.use !== 'off' ? s.use : 'off'; mindAt = {use: id, url: s.other.url, speaks: s.other.speaks, key: '', model: s.models[id] || '', list: null, busy: '', said: '', bad: false};
  if (!$('aibox').open) $('aibox').showModal(); mindDraw(); $('aibox').querySelector('select').focus();
}
async function mindAsk(act) {
  const m = mindAt; if (m.busy) return; m.busy = act; m.said = {models: 'Asking for the list…', try: 'Asking about a two-line example, not your code…', save: '', forget: ''}[act]; m.bad = false; mindSay(); let r; const at = Date.now();
  try { const res = await fetch('/ai', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({token: M.live.token, act, choice: {use: m.use, url: m.url, speaks: m.speaks, key: m.key, model: m.model}})}); r = await res.json(); } catch { r = {error: 'The map is no longer running in your terminal. Start it again.'}; }
  m.busy = ''; if (r.settings) M.live.ai = r.settings; if (mindAt !== m && act !== 'save') return;
  if (r.error) { m.said = r.error; m.bad = true; return mindSay(); }
  if (act === 'models') { m.list = r.models; m.said = r.models.length ? '' : 'There are no models here yet.'; mindDraw(); const l = $('ailist'); if (l) l.focus(); }
  else if (act === 'try') { m.said = 'It works, in ' + Math.max(1, Math.round((Date.now() - at) / 1000)) + ' s. It said about the example: ' + r.short; m.good = true; mindSay(); m.good = false; }
  else if (act === 'forget') { m.said = 'The key is removed from this computer.'; mindDraw(); }
  else { if (r.ai) M.ai = r.ai; else delete M.ai; if (mindAt === m) $('aibox').close(); askedFor.forEach((a, id) => { if (a.fault) askedFor.delete(id); }); renewMap(M); toast(M.ai ? 'Parts are now explained by ' + aiWhere() + '. Press X on one, or choose "Explain".' : 'AI explanations are off.'); }
}
function mindSay() { const p = $('aibox').querySelector('[role=status]'), m = mindAt; if (!p || !m) return; p.textContent = m.said; p.className = m.bad ? 'bad' : m.good ? 'good' : ''; for (const b of $('aibox').querySelectorAll('.acts button,.end button')) b.disabled = !!m.busy; }
function mindDraw() {
  const box = $('aibox'), m = mindAt, set = mindSet(), s = m.use === 'off' ? null : mindOf(m.use), other = m.use === 'other', speaks = other ? m.speaks : s && s.speaks;
  const field = (name, input, ...more) => el('label', {}, name, input, ...more), type = (key, props) => el('input', {value: m[key], spellcheck: false, autocomplete: 'off', oninput: e => { m[key] = e.target.value; if (key !== 'key') tell(); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); mindAsk('save'); } }, ...props});
  const origin = () => { if (!other) return s ? s.origin : ''; try { return new URL(/:\/\//.test(m.url) ? m.url : (/^(localhost|127\.)/.test(m.url) ? 'http://' : 'https://') + m.url).origin; } catch { return ''; } };
  const kept = () => set.keys.includes(origin()), near = () => /^http:\/\/(localhost|127\.|\[::1\])/.test(origin()), note = el('p', {}), key = s && s.id !== 'claude' && !/ollama|lmstudio/.test(s.id) ? type('key', {type: 'password', ariaLabel: 'Key'}) : null, forget = el('button', {type: 'button', textContent: 'Remove the kept key', onclick: () => mindAsk('forget')});
  const tell = () => {
    if (key) { key.placeholder = kept() ? 'A key is kept. Type here to replace it' : set.env ? 'Empty: the one in OVERFLY_AI_KEY is used' : other ? 'Leave empty if it needs none' : 'Paste your key'; forget.hidden = !kept(); }
    if (!s) return void (note.textContent = 'The map works the same without an AI. Nothing of your code is sent anywhere.');
    const cloud = speaks === 'ollama' && /[:-]cloud$/.test(m.model.trim());
    note.textContent = 'When you choose "Explain" on a part, its code goes to ' + aiWhere({name: other ? (origin() ? new URL(origin()).host : 'that service') : s.name, model: m.model.trim(), where: other || s.id === 'claude' ? '' : new URL(s.url).host, local: near() && !cloud, cloud}) + '. Nothing is sent before that.' + (near() && !cloud ? '' : ' Do not use it on code that you may not share with that service.') + (key ? ' The key is kept in ' + set.file + ', which only you can read, and is sent to no other address.' : '');
  };
  box.replaceChildren(el('button', {className: 'x', ariaLabel: 'Close', onclick: () => box.close()}), el('h2', {id: 'aih', textContent: 'AI explanations'}), el('p', {textContent: 'An AI can explain a part of the code in plain words. This is optional, and you choose which one.'}),
    field('Explained by', el('select', {onchange: e => { m.use = e.target.value; m.model = set.models[m.use] || ''; m.key = ''; m.list = null; m.said = ''; m.bad = false; mindDraw(); box.querySelector('select').focus(); }}, el('option', {value: 'off', textContent: 'Nobody (off)', selected: !s}), ...set.services.map(v => el('option', {value: v.id, textContent: v.says, selected: v === s})))));
  box.firstChild.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  if (other) box.append(field('Address of its API, not of its website', type('url', {placeholder: 'https://api.example.com/v1'})), field('Speaks the language of', el('select', {onchange: e => { m.speaks = e.target.value; m.list = null; mindDraw(); }}, ...[['openai', 'OpenAI (most services)'], ['anthropic', 'Anthropic'], ['ollama', 'Ollama']].map(([v, name]) => el('option', {value: v, textContent: name, selected: v === m.speaks})))));
  if (key) box.append(field('Key', key), el('div', {className: 'acts'}, forget));
  if (s) {
    const model = type('model', {placeholder: s.id === 'claude' ? 'Empty: the one Claude Code uses' : 'The name of a model'}); box.append(field('Model', model));
    if (m.list && m.list.length) box.append(field('Models of ' + (other ? 'this service' : s.name), el('select', {id: 'ailist', onchange: e => { m.model = model.value = e.target.value; tell(); }}, el('option', {value: m.model, textContent: 'Choose from ' + m.list.length, selected: true}), ...m.list.map(v => el('option', {value: v, textContent: v})))));
    else if (s.id !== 'claude') box.append(el('div', {className: 'acts'}, el('button', {type: 'button', textContent: 'Show its models', onclick: () => mindAsk('models')})));
  }
  box.append(note, el('div', {className: 'end'}, el('button', {type: 'button', className: 'go', textContent: 'Save', onclick: () => mindAsk('save')}), ...(s ? [el('button', {type: 'button', textContent: 'Try it first', title: 'Asks about a two-line example, not your code', onclick: () => mindAsk('try')})] : [])), el('p', {role: 'status'})); tell(); mindSay();
}
$('mind').onclick = mindOpen; $('aibox').addEventListener('close', () => { mindAt = null; $('aibox').replaceChildren(); cv.focus({preventScroll: true}); });
/* The keys of the map rest while this box is open. */
$('aibox').addEventListener('keydown', e => e.stopPropagation());
