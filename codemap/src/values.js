
/* ---- Starting values: what you say an input holds is carried along while it is passed on unchanged, and settles the conditions
   that can be worked out from it. Nothing is run; whatever is not certain stays open. ---- */
const OPEN = Symbol('not known');
const plainKey = p => p.replace(/^[*&.]+/, '').replace(/[?!]$/, '');
/* What someone types for a value: a number, yes or no, nothing, a list, an object, or else just text. */
function typed(raw) {
  const s = raw.trim(); if (/^(true|yes)$/i.test(s)) return true; if (/^(false|no)$/i.test(s)) return false; if (/^(none|null|nil|undefined)$/i.test(s)) return null; if (/^-?\d+(\.\d+)?$/.test(s)) return +s;
  if (/^[[{"']/.test(s)) { for (const t of [s, s.replace(/'/g, '"').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')]) try { return JSON.parse(t); } catch {} if (/^(['"]).*\1$/.test(s)) return s.slice(1, -1); } return raw;
}
const spoken = v => typeof v === 'string' ? '"' + v + '"' : v === null ? 'nothing' : Array.isArray(v) ? '[' + v.map(spoken).join(', ') + ']' : typeof v === 'object' ? '{' + Object.entries(v).map(([a, b]) => a + ': ' + spoken(b)).join(', ') + '}' : String(v);
function holds(v, L) {                                   /* does it count as true in this language */
  if (v === OPEN) return OPEN; if (typeof v === 'boolean') return v; if (L === 'python') return v !== null && v !== 0 && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
  if (L === 'ruby') return v !== null; if (L === 'php') return !(v === null || v === 0 || v === '' || v === '0' || Array.isArray(v) && !v.length); if (/^(javascript|typescript|tsx)$/.test(L)) return !!v; if (/^(c|cpp)$/.test(L)) return v !== null && v !== 0; return OPEN;
}
/* Works out a short expression from known values. look(path) gives the value of a name, or OPEN. */
function work(text, look, L) {
  const toks = []; const re = /\s+|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\d+(?:\.\d+)?)(?![\w.])|([$@]?[A-Za-z_$][\w$]*[?!]?(?=[^=\w.]|$)|[$@]?[A-Za-z_$][\w$]*)|(===|!==|==|!=|<=|>=|&&|\|\||\?\.|->|::|[!<>().,[\]-])|([^])/gy; let m, last = 0;
  while (last < text.length && (m = re.exec(text))) { last = re.lastIndex; if (m[1]) toks.push(['s', m[1].slice(1, -1)]); else if (m[2]) toks.push(['n', +m[2]]); else if (m[3]) toks.push(['w', m[3]]); else if (m[4]) toks.push(['o', m[4]]); else if (m[5]) return OPEN; }
  let i = 0, bad = false; const at = (...v) => toks[i] && toks[i][0] !== 's' && v.includes(toks[i][1]), eat = (...v) => at(...v) ? toks[i++][1] : null, same = (a, b) => a === OPEN || b === OPEN || typeof a === 'object' && a || typeof b === 'object' && b ? OPEN : a === b;
  const or = () => { let a = and(); while (eat('||', 'or')) { const b = and(), x = holds(a, L); a = x === true ? a : x === false ? b : holds(b, L) === true ? true : OPEN; } return a; };
  const and = () => { let a = not(); while (eat('&&', 'and')) { const b = not(), x = holds(a, L); a = x === false ? a : x === true ? b : holds(b, L) === false ? false : OPEN; } return a; };
  const not = () => { if (eat('!', 'not')) { const x = holds(not(), L); return x === OPEN ? OPEN : !x; } return rel(); };
  const rel = () => {
    const a = unary(); let op = eat('===', '!==', '==', '!=', '<', '>', '<=', '>=', 'is', 'in', 'not'); if (!op) return a; if (op === 'is' && eat('not')) op = '!='; if (op === 'not') { if (!eat('in')) { bad = true; return OPEN; } op = 'not in'; } const b = unary();
    if (at('===', '==', '<', '>', '<=', '>=', '!=')) { bad = true; return OPEN; }
    if (/in$/.test(op)) { if (a === OPEN || b === OPEN || b === null) return OPEN; const r = Array.isArray(b) ? b.includes(a) : typeof b === 'string' ? b.includes(a) : typeof b === 'object' ? a in b : OPEN; return r === OPEN ? OPEN : op === 'in' ? r : !r; }
    if (/^(===|==|is)$/.test(op)) return same(a, b); if (/^!/.test(op)) { const r = same(a, b); return r === OPEN ? OPEN : !r; }
    if (a === OPEN || b === OPEN || typeof a !== typeof b || !/number|string/.test(typeof a)) return OPEN; return op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
  };
  const unary = () => { if (eat('-')) { const v = unary(); return typeof v === 'number' ? -v : OPEN; } return post(); };
  const skipCall = () => { const args = []; if (eat(')')) return args; do args.push(or()); while (eat(',')); if (!eat(')')) bad = true; return args; };
  const member = (v, name, call) => {
    if (v === OPEN) return OPEN; const list = Array.isArray(v), str = typeof v === 'string', x = call && call[0];
    if ((str || list) && /^(length|size|count|len)$/.test(name)) return v.length; if ((str || list) && /^(isEmpty|empty\??|is_empty)$/.test(name)) return !v.length;
    if (call && x === OPEN) return OPEN; if (str && call && /^(startsWith|startswith|start_with\?|hasPrefix|StartsWith|starts_with)$/.test(name)) return typeof x === 'string' ? v.startsWith(x) : OPEN; if (str && call && /^(endsWith|endswith|end_with\?|hasSuffix|EndsWith|ends_with)$/.test(name)) return typeof x === 'string' ? v.endsWith(x) : OPEN;
    if (call && /^(equals|Equals)$/.test(name)) return same(v, x); if ((str || list) && call && /^(includes|contains|Contains|include\?)$/.test(name)) return v.includes(x); if (call && /^(nil\?|is_none)$/.test(name)) return v === null; if (!call && name === 'nil?') return v === null;
    if (!call && v && typeof v === 'object' && !list && Object.hasOwn(v, name)) return v[name]; if (call && name === 'get' && v && typeof v === 'object' && !list && typeof x === 'string' && Object.hasOwn(v, x)) return v[x]; return OPEN;
  };
  const post = () => {
    let v, path = null; if (eat('(')) { v = or(); if (!eat(')')) { bad = true; return OPEN; } }
    else { const t = toks[i++]; if (!t) { bad = true; return OPEN; } if (t[0] === 's' || t[0] === 'n') v = t[1]; else if (t[0] === 'w') { if (/^(true|True)$/.test(t[1])) v = true; else if (/^(false|False)$/.test(t[1])) v = false; else if (/^(null|None|nil|undefined|NULL|nullptr)$/.test(t[1])) v = null; else if (/^(if|for|lambda|await|new|let|var|instanceof|as)$/.test(t[1])) { bad = true; return OPEN; } else if (at('(')) { i++; const a = skipCall(); v = /^(len|count|strlen)$/.test(t[1]) && a[0] !== OPEN && a[0] && a[0].length !== undefined ? a[0].length : t[1] === 'bool' && a.length === 1 ? holds(a[0], L) : OPEN; } else { path = t[1]; v = look(path); } } else { bad = true; return OPEN; } }
    for (;;) {
      if (eat('.', '?.', '->', '::')) { const t = toks[i++]; if (!t || t[0] !== 'w') { bad = true; return OPEN; } if (eat('(')) { v = member(v, t[1], skipCall()); path = null; } else { path = path && path + '.' + t[1]; const own = path ? look(path) : OPEN; v = own !== OPEN ? own : path && look.changed && look.changed(path) ? OPEN : member(v, t[1]); } }
      else if (eat('[')) { const q = or(); if (!eat(']')) { bad = true; return OPEN; } v = v !== OPEN && q !== OPEN && v && typeof v === 'object' && Object.hasOwn(v, q) ? v[q] : OPEN; path = null; } else return v;
    }
  };
  const v = or(); return bad || i < toks.length ? OPEN : v;
}
/* Where a name first gets a new value inside a function; from there on what was passed in no longer counts. */
function changedAt(n, name) {
  const s = bodyOf(n), all = s.sets2 ||= new Map(); if (all.has(name)) return all.get(name); let at = Infinity;
  if (!s.deep) { s.deep = new Int16Array(s.mask.length + 1); let d = 0; for (let i = s.from; i < s.mask.length; i++) { const c = s.mask[i]; if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; s.deep[i] = d; } }
  const q = name.replace(/[.$?!]/g, '\\$&').replace(/\\\./g, '(?:\\.|->)'), re = new RegExp('(?<![\\w$.@>])' + q + '(?![\\w$.]|->)(?=[^=\\n;(){}]*?(?:(?<![=!<>])=(?![=>~])|\\+\\+|--))|\\bfor\\s+[^\\n]*?(?<![\\w$])' + q + '(?![\\w$])[^\\n]*?\\bin\\b', 'g'); re.lastIndex = s.from; let m;
  while ((m = re.exec(s.mask))) if (!s.deep[m.index]) { at = m.index; break; } all.set(name, at); return at;
}
/* The value of a name at one place in a function, as far as it is known there. */
function looker(s, pos) {
  const vals = s.vals; if (!vals || !vals.size) return null;
  const look = path => { const root2 = path.split('.')[0]; if (!vals.has(root2) || changedAt(s.n, root2) < pos) return OPEN; if (path === root2) { look.used = true; return vals.get(root2); } return OPEN; }; look.changed = path => { const p = path.split('.'); for (let i = 2; i <= p.length; i++) if (changedAt(s.n, p.slice(0, i).join('.')) < pos) return true; return false; }; return look;
}
const answerKey = (n, text) => n.id + '\n' + text;
/* true, false or OPEN for a condition as written, first by your own answer, then by the values. */
function settledAs(s, text, pos) {
  const own = act && act.said.get(answerKey(s.n, text)); if (own !== undefined) return own; const look = looker(s, pos); if (!look) return OPEN; const v = holds(work(text, look, s.n.language), s.n.language); return look.used ? v : OPEN;
}
/* Whether what stands around a call lets it happen: true, false or OPEN, and why not. */
function allowed(s, ctx, pos) {
  let all = true, why = ''; for (const c of ctx) {
    if (c.t === 'later') { all = OPEN; break; } let v = OPEN;
    for (const p of c.past || []) { const w = settledAs(s, p.s, pos); if (w !== OPEN && w !== !!p.not) return [false, p.s + (w ? ' is true' : ' is false')]; if (w === OPEN) all = OPEN; }
    if (c.t === 'if' || c.t === 'else' && c.s) { const w = settledAs(s, c.s, pos); v = w === OPEN ? OPEN : c.t === 'else' ? !w : c.not ? !w : w; if (v === false) return [false, c.s + (w ? ' is true' : ' is false')]; }
    if (v !== true) all = OPEN;
  } return [all, why];
}
/* The places where a function stops for good. */
function exitsOf(n) {
  if (n.exits) return n.exits; if (group(n) !== 'function') return n.exits = []; const s = bodyOf(n), out = [], tries = /\b(try|begin|do)\b/.test(s.mask);
  for (const m of s.mask.slice(s.from).matchAll(/(?<![\w$.])(return|raise|throw)\b/g)) { const i = s.from + m.index; if (m[1] !== 'return' && tries) continue; let d = 0, e = i; for (; e < s.mask.length; e++) { const c = s.mask[e]; if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) { if (--d < 0) break; } else if (!d && (c === ';' || c === '\n')) break; } out.push({i, e}); }
  const at = around(n, s, out.map(o => o.i)); for (const o of out) o.ctx = at.get(o.i) || []; return n.exits = out.filter(o => o.ctx.length && !o.ctx.some(c => /later|loop|maybe|error|case|end/.test(c.t)));
}
/* What a call hands to the inputs of the part it starts. */
function handed(s, c, target) {
  const out = new Map(), look = looker(s, c.i); if (!look || !c.parts || c.ctx.some(x => x.t === 'later')) return out; const t = single(target), short = t ? inputs(t) : '', want = short[0] === '(' ? short.slice(1, -1).split(', ') : []; if (c.parts.length > want.length) want.length = 0; let open = true;
  c.parts.forEach((a, i) => { const m = a.match(/^([\w$]+)\s*(?:=(?![=>])|:(?!:))\s*([^]+)$/), key = m ? m[1] : open ? want[i] : null; if (m) open = false; if (!m && /^(\*|\.\.\.|&\w)/.test(a)) { open = false; return; } if (!key) return; if (/^(\*|\.\.\.)/.test(key)) { open = false; return; } look.used = false; const v = work(m ? m[2] : a, look, s.n.language); if (look.used && v !== OPEN) out.set(plainKey(key), v); }); return out;
}
/* Gives every step in view its values, and leaves out the ones that cannot happen with them. */
function settle2(s) {
  const own = act.given.get(s.n.id); s.vals = s.up && s.call ? handed(s.up, s.call, s.n) : new Map(); if (own) for (const [k2, v] of own) { const [a, b] = k2.split('.'), had = s.vals.get(a); if (!b) s.vals.set(a, typed(v)); else s.vals.set(a, {...(had && typeof had === 'object' && !Array.isArray(had) ? had : {}), [b]: typed(v)}); } s.skip = '';
  if (!s.up || !s.call || !act.given.size && !act.said.size) return; const c = s.call, [ok, why] = allowed(s.up, s.ctx, c.i); if (ok === false) { s.skip = why; return; }
  if (s.ctx.some(x => x.t === 'end')) return; for (const x of exitsOf(s.up.n)) if (x.e < c.i && allowed(s.up, x.ctx, x.i)[0] === true) { s.skip = 'it stops before this, at line ' + bodyOf(s.up.n).line(x.i)[0]; return; }
}
