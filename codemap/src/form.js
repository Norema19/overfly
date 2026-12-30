/* ---- Values as forms. A value is still what it was: a text, or a line of code such as Cart(customer=Customer(name='Ann')).
        The form is only a way to look at that line and to change it: an object shows one field for each thing it is made
        from, a list one row for each item, a number, a yes or no, a choice. What the form cannot show stays code. ---- */
const FORM_CSS = `
.ve{min-width:0}.ve .r{display:flex;gap:4px;align-items:flex-start;flex-wrap:wrap}.ve input[type=text],.ve textarea,.ve select{flex:1 1 70px;min-width:0;width:auto;background:var(--well);border:1px solid var(--line);color:var(--ink);font:13px/1.5 var(--mono);padding:5px 9px;min-height:32px;resize:vertical;display:block}
.ve select{flex:0 1 auto;font-family:var(--sans);padding:0 6px;max-width:100%}.ve input.n{flex:0 1 140px}.ve .yn{flex:none}.ve input:focus,.ve textarea:focus,.ve select:focus{outline:1px solid var(--hue);outline-offset:-1px}
.ve button{height:32px;padding:0 9px;border:1px solid var(--line);color:var(--soft);font:12.5px var(--sans);white-space:nowrap;flex:none}.ve button:hover{background:var(--lift);color:var(--ink)}.ve button[aria-pressed=true]{background:var(--lift);color:var(--ink);border-color:var(--soft)}
.ve .yn button[aria-pressed=true]{background:var(--hue);border-color:var(--hue);color:var(--on);font-weight:600}.ve .yn{display:flex;gap:2px}.ve .yn button{min-width:48px;text-align:center}
.ve button.sw{width:32px;padding:0;text-align:center;font:11px var(--mono);color:var(--dim);border-color:transparent;margin-left:auto;opacity:.3}.ve .r:hover>button.sw,.ve .oh:hover>button.sw,.ve button.sw:focus-visible,.ve button.sw.wd{opacity:1}.ve button.sw:hover{border-color:var(--line)}.ve button.sw.wd{width:auto;padding:0 8px;font:12px var(--sans);border-color:var(--line);color:var(--soft)}.ve button.cx{width:28px;padding:0;text-align:center;border-color:transparent;color:var(--dim)}
.ve .use{display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;align-items:center;font:12px var(--sans);color:var(--dim)}.ve .use button{height:24px;font:12px var(--mono);padding:0 7px}
.ve .tag{font:11.5px var(--sans);color:var(--dim);padding-top:8px;min-width:54px}.ve .none{color:var(--dim);font:12.5px var(--sans);padding:7px 2px;flex:1 1 120px}.ve .hint{font:12px/1.45 var(--sans);color:var(--dim);margin-top:4px}
.ve .ob{border:1px solid var(--line);border-left:2px solid var(--hue);background:var(--panel);flex:1 1 100%;min-width:0}.ve .ob>.oh{display:flex;gap:6px;align-items:center;padding:5px 5px 5px 10px;min-height:36px;flex-wrap:wrap}.ve .ob>.oh b{font:500 13px var(--mono);color:var(--ink)}.ve .ob>.oh small{color:var(--dim);font:12px var(--sans)}
.ve .ob>.fs{padding:2px 10px 10px;display:grid;gap:7px}.ve .fl{display:grid;grid-template-columns:minmax(90px,172px) minmax(0,1fr);gap:8px;align-items:start}.ve .fl>.lab{font:12.5px var(--mono);padding-top:7px;overflow-wrap:break-word;color:var(--ink)}.ve select.alt{font:12px var(--sans);color:var(--soft);height:32px}.ve button.more{justify-self:start;border-style:dashed;color:var(--soft)}.ve .fl>.lab small{display:block;font:11.5px var(--sans);color:var(--dim)}
.ve .li{display:grid;grid-template-columns:22px minmax(0,1fr) 28px;gap:4px;align-items:start}.ve .li>.no{font:12px var(--mono);color:var(--dim);padding-top:8px;text-align:right}.ve .ob.ls{border-left-color:var(--soft)}
/* A value that is itself an object or a list goes under its name and takes the whole width, so that going deeper does not squeeze it. */
.ve .fl:has(>.ve>.r>.ob){grid-template-columns:1fr;gap:3px}.ve .fl:has(>.ve>.r>.ob)>.lab{padding-top:2px;display:flex;gap:8px;align-items:baseline}.ve .fl:has(>.ve>.r>.ob)>.lab small{display:inline}
.ve .ob>.fs{container-type:inline-size}@container (max-width:400px){.ve .fl{grid-template-columns:1fr;gap:2px}.ve .fl>.lab{padding-top:0;display:flex;gap:8px;align-items:baseline}.ve .fl>.lab small{display:inline}}
.ve .ob .ob>.fs{padding:2px 8px 8px}.ve .li{grid-template-columns:16px minmax(0,1fr) 24px}
@media(max-width:760px){.ve .fl{grid-template-columns:1fr;gap:2px}.ve .fl>.lab{padding-top:0}}
`;
/* ---- Values to start from. A name says a lot about what belongs in it: an email, a price, a number of things. ---- */
const SAMPLE_TEXT = [[/e_?mail/, ['ann@example.com', 'ben@example.com', 'cleo@example.com']], [/url|uri|link|href|website/, ['https://example.com', 'https://example.org/shop', 'https://example.net/a/b']], [/folder|dir/, ['data', 'files', 'out']], [/file_?name/, ['example.txt', 'report.csv', 'notes.md']], [/path|file/, ['data/example.txt', 'files/report.csv', 'out/notes.md']],
  [/country/, ['NL', 'DE', 'FR']], [/currency/, ['EUR', 'USD', 'GBP']], [/lang|locale/, ['en', 'nl', 'fr']], [/city|town/, ['Amsterdam', 'Berlin', 'Paris']], [/phone|mobile/, ['+31 20 555 0100', '+49 30 555 0101', '+33 1 55 55 01 02']], [/date|day|when/, ['2026-01-15', '2026-03-02', '2026-07-20']],
  [/password|secret/, ['correct-horse-1', 'blue-window-2', 'quiet-river-3']], [/code|coupon|token|key|sku|ref/, ['ABC123', 'XYZ789', 'QRS456']], [/colou?r/, ['red', 'blue', 'green']], [/title|subject|label|product|item|thing/, ['Book', 'Pen', 'Lamp']], [/message|text|body|comment|note|desc|content|reason/, ['Hello there', 'Good morning', 'See you soon']],
  [/host|domain|server/, ['example.com', 'example.org', 'localhost']], [/^(first|last|full|user|customer|display|nick|sur)?_?name$|^customer$|^user$|^owner$|^author$|^who$|^person$/, ['Ann', 'Ben', 'Cleo']], [/^id$|_id$|Id$/, ['a1', 'b2', 'c3']]];
const SAMPLE_NUM = [[/price|amount|total|cost|fee|balance|salary|budget|paid|value/, [12.5, 40, 7.25]], [/rate|ratio|share|fraction|factor/, [0.2, 0.1, 0.05]], [/percent|discount|tax/, [10, 20, 5]], [/qty|quantit|count|number|num|size|len|limit|items|times|retries|copies|stock/, [2, 3, 5]], [/age/, [34, 27, 51]], [/year/, [2026, 2025, 2024]], [/month/, [1, 6, 11]], [/port/, [8080, 3000, 5000]],
  [/second|minute|hour|timeout|delay|wait|days|weeks|duration/, [30, 60, 5]], [/weight|height|width|length|distance|speed/, [1.5, 2.5, 4]], [/^id$|_id$|Id$|index|page|^n$|^i$/, [1, 2, 3]]];
const sampleOf = (list, name, k, rest) => (list.find(r => r[0].test(name) || r[0].test(name.toLowerCase())) || [0, rest])[1];
const sampleText = (name, k) => { const l = sampleOf(SAMPLE_TEXT, name, k, ['example', 'sample', 'demo']); return l[k % l.length]; };
const sampleNum = (name, k, whole) => { const l = sampleOf(SAMPLE_NUM, name, k, [1, 2, 3]), v = l[k % l.length]; return String(whole ? Math.floor(v) || 1 : v); };
/* A name is a person's only where the thing it belongs to is one: the name of an Item is that of a thing. */
const sampleName = (name, of) => /^(name|title|label)$/.test(name) && of && !/customer|user|person|people|owner|author|member|client|employee|contact|account|player|student|patient/i.test(of) ? 'title' : name;
/* A value that can be used as it is: what is empty gets something that fits its name, also inside an object. What was typed stays.
   `k` picks another one each time. */
function formSample(L, v, type, name, k = 0, o = {}) {
  const F = FORMS[L.id], deep = o.deep || 0, as = formAs(L, type, v); type = as.type; v = as.cur; if (deep > 4) return v; const kind = formKind(L, type, v, o.def), base = L.base(type || '');
  if (kind === 'text') return !v || v.value === '' ? {kind: 'text', value: sampleText(name, k)} : v;
  if (kind === 'num') return !v || /^-?0?(\.0+)?$/.test(v.value.trim()) ? {kind: 'expr', value: formNum(L, type, sampleNum(name, k, L.whole(base)))} : v;
  if (kind === 'enum') return v || {kind: 'expr', value: (l => l[k % l.length])(F.enums(formType(L, type)))};
  if (kind === 'auto' && !v) { const c = nodes.find(x => L.mine(x) && x.kind === 'class' && x.name.toLowerCase() === name.replace(/_/g, '').toLowerCase() && !ownPromise(x) && L.template(x.name)); if (c) return formSample(L, {kind: 'expr', value: L.template(c.name)}, c.name, name, k, o);
    return sampleOf(SAMPLE_NUM, name, k, null) ? {kind: 'expr', value: sampleNum(name, k, false)} : /^(is|has|can|should|with|use)[_A-Z]|enabled$|active$|flag$/.test(name) ? {kind: 'expr', value: L.no} : {kind: 'text', value: sampleText(name, k)}; }
  if (kind === 'obj') { const c = formClass(L, type, v); if (!v) { const t = L.id === 'rust' ? rustTemplate(c.name, 1) : L.template(c.name); if (!t) return v; v = {kind: 'expr', value: t}; }
    const lead = deep ? '' : (/^&\s*(mut\s+)?/.exec(v.value.trim()) || [''])[0], ps = F.makes(c), parts = F.read(c, ps, v.value.trim().replace(/^&\s*(mut\s+)?/, '')); if (!parts) return v;
    return {kind: 'expr', value: lead + F.write(c, ps, ps.map((p, i) => { const set = p.def === null || p.def === undefined, part = formPart(L, parts[i], p.type) || (!set && /^\[\s*\]$/.test(p.def.trim()) ? {kind: 'expr', value: '[]'} : null); return formCode(L, set || part && formKind(L, p.type, part, p.def) === 'list' ? formSample(L, part, p.type, sampleName(p.name, c.name), k, {deep: deep + 1, def: p.def}) : part, p.type, deep + 1); }))}; }
  /* An empty list gets one item when it is known what belongs in it: from its type, or from its name (items holds an Item). */
  if (kind === 'list' && v && v.kind === 'expr') { const t = formType(L, type), parts = F.readList(v.value.trim()); if (!parts || parts.length) return v; const one = name.replace(/_?(list|array)$/i, '').replace(/ies$/, 'y').replace(/s$/, '').replace(/_/g, '').toLowerCase(), c = nodes.find(x => L.mine(x) && x.kind === 'class' && x.name.toLowerCase() === one && !ownPromise(x)), item = (t && F.list(t)) || (c ? c.name : ''); if (!item) return v;
    const first = formSample(L, formStart(L, item), item, c ? c.name : one || name, k, {deep: deep + 1}), code = formCode(L, first, item, deep + 1); return code ? {kind: 'expr', value: F.writeList([code], t)} : v; }
  return v;
}

/* One value, as a form. `at[key]` holds it: {kind: 'text' | 'expr', value}, or null when it is left empty.
   type: what the code says it is. uses: results of earlier steps. empty: what is said when it may be left empty.
   deep: how far inside another value it stands. change: called after every change. */
function valEdit(at, key, L, o = {}) {
  const F = FORMS[L.id], type0 = o.type || '', deep = o.deep || 0, uses = o.uses || [], wrap = el('div', {className: 've'}), may = !!o.empty, word = L.word;
  let asCode = !!o.onlyCode, typed = !!at[key], type = type0, want = null, allFields = false;
  const put = v => { at[key] = v; if (o.change) o.change(); }, keys = (input, more) => input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') input.blur(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && typeof ownRun === 'function' && own) ownRun(); if (more) more(e); });
  const btn = (text, tip, f, more = {}) => el('button', {type: 'button', textContent: text, title: tip, onmousedown: e => e.preventDefault(), onclick: f, ...more});
  /* Results of earlier steps that can stand here. */
  const useRow = (base, plain, cls) => { const cur = at[key], list = uses.filter(u => plain ? u.type && L.base(u.type) === base : !cls || !u.type || L.named(u.type) === cls.name); if (!list.length) return null; return el('div', {className: 'use'}, 'Use', ...list.map(u => btn(u.name, 'Use ' + u.name + (u.from ? ', ' + u.from : ''), () => { put({kind: 'expr', value: u.name}); draw(); }, {ariaPressed: !!cur && cur.kind === 'expr' && cur.value === u.name}))); };
  const sw = (toCode, fits) => btn(toCode ? '</>' : 'Form', toCode ? 'Write it as ' + word + ' instead' : fits ? 'Back to the form' : 'Back to the form. It starts again from an empty one: the form cannot show what is written here.', () => { if (toCode) { const c = at[key]; if (c && c.kind === 'text') put({kind: 'expr', value: F.lit(c.value, type)}); asCode = true; } else { asCode = false; if (!fits) put(deep ? formStart(L, type) : ownStart(L, type)); } draw(true); }, {className: toCode ? 'sw' : 'sw wd', ariaLabel: toCode ? 'Write it as ' + word : 'Back to the form'});
  const clear = () => may ? btn('×', o.empty, () => { typed = false; put(null); draw(); }, {className: 'cx', ariaLabel: 'Leave it empty'}) : null;
  const fits = (kind, cur) => formFits(L, type, kind, cur), soft = name => name.split(/(?<=_)/).flatMap((x, i) => i ? [el('wbr'), x] : [x]);
  function draw(focus) {
    wrap.textContent = ''; const as = o.onlyCode ? {type: type0, cur: at[key]} : formAs(L, type0, at[key], want); type = as.type; if (as.cur !== at[key]) at[key] = as.cur;
    /* A value that may be of several types says which one it is. */
    const none = !!as.alts && !asCode && !!at[key] && at[key].kind === 'expr' && /^(None|null|undefined)$/.test(at[key].value.trim()), short = a => a.replace(/\b[\w$]+\./g, '');
    const alt = as.alts ? el('select', {className: 'alt', ariaLabel: 'What kind of value', title: 'It may be one of these. Choose which one you give.', onchange: () => { const a = alt.value; if (a === '\0') { asCode = false; put({kind: 'expr', value: F.none === '()' ? 'None' : L.id === 'javascript' ? 'null' : F.none}); } else { want = a; asCode = false; put(formSample(L, deep ? formStart(L, a) : ownStart(L, a), a, o.label || String(key), 0, {deep})); } draw(true); }}, ...as.alts.map(a => el('option', {value: a, textContent: short(a), selected: !none && a === type})), ...(/\b(None|null|undefined)\b|^(typing\.)?Optional\[/.test(type0) ? [el('option', {value: '\0', textContent: 'nothing', selected: none})] : [])) : null;
    if (none) { const row0 = el('div', {className: 'r'}, alt, el('span', {className: 'none', textContent: 'Nothing is given: ' + at[key].value.trim()})); wrap.append(row0); return; }
    const cur = at[key], nat = o.onlyCode ? 'code' : formKind(L, type, cur, o.def), ok = nat !== 'code' && fits(nat, cur), mode = asCode || !ok ? 'code' : nat, base = L.base(type), row = el('div', {className: 'r'}); wrap.append(row); if (alt && !asCode) row.append(alt);
    const first = () => { if (focus) { const i = wrap.querySelector('input,textarea,select,button'); if (i) i.focus(); } };
    /* An object that an earlier step made stands here by its name. */
    const from = nat === 'obj' && !asCode && cur && cur.kind === 'expr' && uses.find(u => u.name === cur.value.trim());
    if (from) { const c = formClass(L, type, null) || FORMS[L.id].cls(formType(L, from.type || '')); row.append(el('div', {className: 'ob'}, el('div', {className: 'oh'}, el('b', {textContent: from.name}), el('small', {textContent: 'the ' + (c ? c.name + ' ' : 'value ') + (from.from || 'from an earlier step')}), sw(true))));
      const others = uses.filter(u => u !== from && (!c || !u.type || L.named(u.type) === c.name)); wrap.append(el('div', {className: 'use'}, 'Or', ...others.map(u => btn(u.name, 'Use ' + u.name + (u.from ? ', ' + u.from : ''), () => { put({kind: 'expr', value: u.name}); draw(); })), ...(c ? [btn('+ New ' + c.name, 'Fill in a new ' + c.name + ' here instead', () => { put({kind: 'expr', value: L.template(c.name)}); draw(true); })] : []))); if (o.hint) wrap.append(el('div', {className: 'hint', textContent: o.hint})); return first(); }
    if (mode === 'code') {
      const value = cur ? (cur.kind === 'text' ? cur.value : cur.value) : '', long = value.length > 56 || value.includes('\n'), input = el(long ? 'textarea' : 'input', {value, spellcheck: false, autocomplete: 'off', ariaLabel: o.label || key, placeholder: o.empty || o.say || (!o.onlyCode && /^[\w$.:]+$/.test(formType(L, type)) ? 'a ' + formType(L, type).split(/\.|::/).pop() + ', written as ' + word : L.any)}); if (long) input.rows = Math.min(6, Math.ceil(value.length / 60) + 1); else input.type = 'text';
      const keep = () => put(input.value.trim() ? {kind: 'expr', value: input.value.trim()} : null); input.addEventListener('input', keep); keys(input); row.append(input); if (nat !== 'code') row.append(sw(false, ok)); const c = clear(); if (c && cur) row.append(c);
      const chips = uses.filter(u => !(L.num(base) || base === L.text || base === L.bool) || u.type && L.base(u.type) === base).map(u => btn(u.name, 'Use ' + u.name, () => { input.select(); ins(u.name); }, {ariaPressed: input.value === u.name}));
      const ins = t => { const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a, whole = !input.value || a === 0 && b === input.value.length; if (whole) input.value = t; else input.setRangeText(t, a, b, 'end'); keep(); if (whole && !o.onlyCode && !asCode) return draw(true); input.focus(); };
      if (!o.onlyCode && !L.num(base) && base !== L.text && base !== L.bool) for (const c2 of formClasses(L, type)) chips.push(btn('+ ' + c2.name, 'Put a new ' + c2.name + ' here', () => ins(L.template(c2.name))));
      if (chips.length) wrap.append(el('div', {className: 'use'}, ...chips)); if (o.hint) wrap.append(el('div', {className: 'hint', textContent: o.hint})); return first();
    }
    if (mode === 'opt') { const inner = formOpt(L, type), h = {v: formPart(L, cur ? cur.value : 'None', type)}; const kid = valEdit(h, 'v', L, {...o, type: inner, deep, empty: 'left empty: None', change: () => put({kind: 'expr', value: formCode(L, h.v, type, deep)})}); wrap.replaceChildren(kid); return first(); }
    if (mode === 'auto') {
      const tag = el('span', {className: 'tag'}), input = el('input', {type: 'text', value: cur ? cur.value : '', spellcheck: false, autocomplete: 'off', ariaLabel: o.label || key, placeholder: o.empty || 'a text or a number'});
      const read = () => { const raw = input.value, x = raw.trim(), plain = formPlain(L, x), used = uses.some(u => u.name === x), code = /^(['"`\[{(]|new\s|vec!)/.test(x); tag.textContent = !x ? '' : plain || (used ? 'from a step' : code ? word : 'text'); return !x ? null : plain || used || code ? {kind: 'expr', value: x} : {kind: 'text', value: raw}; }; read();
      input.addEventListener('input', () => put(read())); input.addEventListener('change', () => { const v = at[key]; if (v && v.kind === 'expr' && !formPlain(L, v.value) && !uses.some(u => u.name === v.value)) draw(); }); keys(input); row.append(input, tag, sw(true));
    } else if (mode === 'text') {
      const input = el('input', {type: 'text', value: cur ? cur.value : '', spellcheck: false, autocomplete: 'off', ariaLabel: o.label || key}), say = () => { input.placeholder = at[key] ? 'an empty text' : o.empty || 'text, without quotes'; }; say();
      input.addEventListener('input', () => { if (input.value) typed = true; put(input.value === '' && !typed && may ? null : {kind: 'text', value: input.value}); say(); }); keys(input); row.append(input, sw(true)); const c = clear(); if (c && cur) row.append(c);
    } else if (mode === 'num') {
      const input = el('input', {type: 'text', inputMode: 'decimal', className: 'n', value: cur ? cur.value : '', spellcheck: false, autocomplete: 'off', ariaLabel: o.label || key, placeholder: o.empty || (L.whole(base) ? 'a whole number' : 'a number')});
      input.addEventListener('input', () => { const v = input.value.trim(); put(v ? {kind: 'expr', value: formNum(L, type, v)} : null); }); keys(input); row.append(input, sw(true));
    } else if (mode === 'bool') {
      const v = cur ? cur.value.trim() : null, one = (t, w) => btn(t, '', () => { put(v === w && may ? null : {kind: 'expr', value: w}); draw(); }, {ariaPressed: v === w}); row.append(el('div', {className: 'yn'}, one('Yes', L.yes), one('No', L.no))); if (!cur && o.empty) row.append(el('span', {className: 'none', textContent: o.empty})); row.append(sw(true));
    } else if (mode === 'enum') {
      const list = F.enums(formType(L, type)), sel = el('select', {ariaLabel: o.label || key, onchange: () => put(sel.value ? {kind: 'expr', value: sel.value} : null)}, ...(may || !cur ? [el('option', {value: '', textContent: o.empty || 'Choose…', selected: !cur})] : []), ...list.map(x => el('option', {value: x, textContent: x.replace(/^.*(\.|::)/, '').replace(/^(['"])(.*)\1$/, '$2'), selected: !!cur && cur.value.trim() === x}))); keys(sel); row.append(sel, sw(true));
    } else if (mode === 'obj') {
      const c = formClass(L, type, cur), ps = F.makes(c);
      if (!cur) { row.append(el('span', {className: 'none', textContent: o.empty || 'not set yet'}), btn('+ New ' + c.name, 'Make a new ' + c.name + ' and fill in its fields', () => { put(deep ? formStart(L, c.name) || {kind: 'expr', value: F.write(c, ps, ps.map(() => null))} : {kind: 'expr', value: L.template(c.name) || F.write(c, ps, ps.map(() => null))}); draw(true); }), sw(true)); }
      else {
        const parts = F.read(c, ps, cur.value.trim().replace(/^&\s*(mut\s+)?/, '')), vals = {}, again = () => put({kind: 'expr', value: F.write(c, ps, ps.map(p => formCode(L, vals[p.name], p.type, deep + 1)))}); ps.forEach((p, i) => { vals[p.name] = formPart(L, parts[i], p.type); });
        const head = el('div', {className: 'oh'}, el('b', {textContent: 'A new ' + c.name}), el('small', {textContent: ps.length ? '' : 'It is made from nothing.'}), sw(true)); const x = clear(); if (x) head.append(x);
        /* What keeps the value the code gives it stays out of the way until it is asked for. */
        const same = p => p.def !== null && p.def !== undefined && (vals[p.name] === null || formCode(L, vals[p.name], p.type, deep + 1) === p.def.trim() || vals[p.name].kind === 'text' && F.unlit(p.def.trim(), p.type) === vals[p.name].value), rest = ps.filter(same), fold = rest.length > 2 && !allFields;
        const fs = el('div', {className: 'fs'}); for (const p of ps) if (!fold || !rest.includes(p)) fs.append(el('div', {className: 'fl'}, el('div', {className: 'lab'}, ...soft(p.name), el('small', {textContent: p.type || ''})), valEdit(vals, p.name, L, {type: p.type, def: p.def, deep: deep + 1, uses, label: p.name, empty: p.def !== null && p.def !== undefined ? 'left empty: ' + p.def : L.id === 'javascript' && p.star ? 'left empty' : '', change: again})));
        if (fold) fs.append(btn('+ ' + words(rest.length, 'more setting') + ', left as the code has them', 'Show the fields that keep the value the code gives them', () => { allFields = true; draw(); }, {className: 'more'}));
        row.append(el('div', {className: 'ob'}, head, ...(ps.length ? [fs] : [])));
      }
    } else if (mode === 'list') {
      const t = formType(L, type), item = (t && F.list(t)) || '', parts = cur ? F.readList(cur.value.trim()) : null;
      if (!cur) row.append(el('span', {className: 'none', textContent: o.empty || 'not set yet'}), btn('+ A list', 'Start an empty list', () => { put({kind: 'expr', value: F.writeList([], t)}); draw(true); }), sw(true));
      else {
        const items = parts.map(x => formPart(L, x, item)), again = () => put({kind: 'expr', value: F.writeList(items.map(v => formCode(L, v, item, deep + 1) ?? F.none), t)}), fs = el('div', {className: 'fs'});
        items.forEach((v, i) => fs.append(el('div', {className: 'li'}, el('span', {className: 'no', textContent: i + 1}), valEdit(items, i, L, {type: item, deep: deep + 1, uses, label: 'item ' + (i + 1), change: again}), btn('×', 'Take this item out', () => { items.splice(i, 1); again(); draw(); }, {className: 'cx', ariaLabel: 'Take item ' + (i + 1) + ' out'}))));
        const add = v => { items.push(v); again(); draw(); const rows = wrap.querySelectorAll(':scope>.r>.ob>.fs>.li'), last = rows[rows.length - 1], i = last && last.querySelector('input,textarea,select'); if (i) i.focus(); };
        const adds = item ? [btn('+ Add ' + (formClass(L, item) ? 'a ' + formClass(L, item).name : 'an item'), 'Add an item to the list', () => add(formStart(L, item)))] : [...formClasses(L, '').map(c2 => btn('+ ' + c2.name, 'Add a new ' + c2.name, () => add(formStart(L, c2.name)))), btn('+ A value', 'Add a number, a text or anything else, written as ' + word, () => add(null))];
        const head = el('div', {className: 'oh'}, el('b', {textContent: 'A list'}), el('small', {textContent: items.length ? words(items.length, 'item') : 'empty'}), sw(true)); const x = clear(); if (x) head.append(x);
        fs.append(el('div', {className: 'use', style: 'margin:0'}, ...adds)); row.append(el('div', {className: 'ob ls'}, head, fs));
      }
    }
    const u = mode === 'auto' ? useRow(base, false, null) : useRow(base, mode === 'text' || mode === 'num' || mode === 'bool' || mode === 'enum', mode === 'obj' ? formClass(L, type, cur) : null); if (u) wrap.append(u); if (o.hint) wrap.append(el('div', {className: 'hint', textContent: o.hint})); first();
  }
  draw(); return wrap;
}
/* Classes of the project one could want to make here: the one the type names first, then the most used. */
function formClasses(L, type) { const want = formType(L, type), word = /^[\w$.:]+$/.test(want) ? new RegExp('\\b' + want.split(/\.|::/).pop() + '\\b') : null; if (want && !word) return []; return nodes.filter(x => (!want || x.name === want || word.test((x.signature || '').replace(/^[^(:<]*?\b(class|struct|record|enum)\s+[\w$]+/, ''))) && L.mine(x) && x.kind === 'class' && x.parent && x.parent.kind === 'file' && !ownTest(x.path) && !/^(unsafe\s+)?impl\b/.test(x.signature || '') && !ownPromise(x) && L.template(x.name)).sort((a, b) => (b.name === want) - (a.name === want) || b.usedBy.size - a.usedBy.size).slice(0, 4); }
