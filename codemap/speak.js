'use strict';
/* What the code of a function says about calling it, in Python, JavaScript, Java and Rust: its inputs, what it gives back, what a class is made from,
   how a value is written, what can be mocked, and what a scenario still lacks. The page and the command share it: build.sh puts it into the page,
   and scenarios.js holds what an AI wrote against it. It reads the map from `nodes`, `N` and `M`, which whoever uses it has to give. */
const group = n => /class|interface|enum|module|type/.test(n.kind) ? 'type' : /function|method/.test(n.kind) ? 'function' : n.kind;
/* ---- Functions, their inputs and types ---- */
const isJs = n => /^(javascript|typescript|tsx|jsx)$/.test(n.language || '');
const runnable = n => !!n && group(n) === 'function' && !!n.range && (n.language === 'python' ? /^(async\s+)?def\s/.test(n.signature || '') : isJava(n) ? n.kind === 'method' && !!n.parent && n.parent.kind === 'class' && !/\b(private|abstract)\b/.test(n.signature || '') && !/\b(interface|abstract)\b/.test(n.parent.signature || '') : isRust(n) ? rustBody(n) && (n.parent.kind !== 'module' || /^pub\b/.test(n.signature)) : isJs(n) && n.parent && (n.parent.kind === 'file' || n.kind === 'method' && n.parent.kind === 'class' && n.parent.parent && n.parent.parent.kind === 'file') && !/^(get|set)\s/.test(n.signature || ''));
/* The inputs of a function as its signature lists them: name, type and default. */
function pyParams(n) {
  const s = n.signature || '', i = s.indexOf('('); if (i < 0) return []; let depth = 0, cur = '', out = [], j = i + 1, quote = '';
  for (; j < s.length; j++) { const ch = s[j]; if (quote) { cur += ch; if (ch === quote && s[j - 1] !== '\\') quote = ''; continue; } if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; } if ('([{'.includes(ch)) depth++; if (')]}'.includes(ch)) { if (!depth) break; depth--; } if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur); let keyOnly = false;
  return out.map(p => p.trim()).filter(Boolean).map(p => { if (p === '*' || p === '/') return null; const m = /^(\*{0,2})([A-Za-z_]\w*)\s*(?::\s*([^=]+?))?\s*(?:=\s*(.+))?$/.exec(p); return m ? {name: m[2], star: m[1], type: (m[3] || '').trim(), def: m[4] === undefined ? null : m[4].trim()} : null; }).filter(Boolean);
}
const pyBase = t => (t || '').replace(/^Optional\[(.*)\]$/, '$1').replace(/\s*\|\s*None$/, '').replace(/^['"]|['"]$/g, '').trim();
const pyClass = name => nodes.find(n => n.language === 'python' && n.kind === 'class' && n.name === name);
/* Something to start from for a type: an empty text, a zero, or a class of the project with each of its fields. */
/* A type that only promises its methods has no objects of its own: a stand-in takes the place, and its methods can be mocked. */
function standInFor(t, mine, write) { const up = /^[A-Za-z_$][\w$.]*$/.test(t) && nodes.find(n => mine(n) && n.name === t.split('.').pop() && /class|interface/.test(n.kind)); return ownPromise(up) ? write(t) : ''; }
function pyTemplate(type, depth = 0) {
  const t = pyBase(type), low = t.toLowerCase(); if (low === 'str') return "''"; if (low === 'int') return '0'; if (low === 'float') return '0.0'; if (low === 'bool') return 'False'; if (/^(list|sequence|iterable)\b/.test(low)) return '[]'; if (/^(dict|mapping)\b/.test(low)) return '{}'; if (/^(set)\b/.test(low)) return 'set()'; if (/^tuple\b/.test(low)) return '()'; const stand = standInFor(t, n => n.language === 'python', t => 'mock(' + t + ')'); if (stand) return stand;
  const c = /^[A-Za-z_]\w*$/.test(t) && pyClass(t); if (!c) return ''; if (depth > 2) return t + '()';
  const simple = d => /^(True|False|None|-?[\d.]+|'[^']*'|"[^"]*"|\[\]|\{\}|\(\))$/.test(d), made = d => /default_factory\s*=\s*list/.test(d) ? '[]' : /default_factory\s*=\s*dict/.test(d) ? '{}' : /default_factory\s*=\s*set/.test(d) ? 'set()' : null;
  const init = c.kids.find(k => k.name === '__init__'), ps = init ? pyParams(init).filter(p => p.name !== 'self' && !p.star) : c.kids.filter(k => k.kind === 'variable' && !k.definedIn && /^\w+\s*:/.test(k.signature || '') && !/ClassVar/.test(k.signature)).map(k => { const m = /^(\w+)\s*:\s*([^=]+?)\s*(?:=\s*(.+))?$/.exec(k.signature); return m && {name: m[1], type: m[2], def: m[3] === undefined ? null : m[3]}; }).filter(Boolean);
  /* Every field you could want to change is written out, with the value it has when you say nothing. */
  return t + '(' + ps.map(p => { const v = p.def === null ? pyTemplate(p.type, depth + 1) || 'None' : simple(p.def) ? p.def : made(p.def); return v === null ? null : p.name + '=' + v; }).filter(Boolean).join(', ') + ')';
}
/* A recorded value written back as Python, when all of it was recorded. */
function toPy(v) {
  v = rval(v); if (v === null) return 'None'; if (v === true) return 'True'; if (v === false) return 'False'; if (typeof v === 'number') return String(v);
  const str = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'"; if (typeof v === 'string') return str(v); if (typeof v !== 'object') return null;
  const T = v['~'], all = list => { const out = list.map(toPy); return out.includes(null) ? null : out; };
  if (T === 'str') return v.n > v['='].length ? null : str(v['=']); if (T === 'class') return v['=']; if (T === 'float') return "float('" + v['='] + "')";
  if (v.i) { if (v.n > v.i.length) return null; const p = all(v.i); if (!p) return null; const inner = p.join(', '); return T === 'list' ? '[' + inner + ']' : T === 'tuple' ? '(' + inner + (p.length === 1 ? ',' : '') + ')' : T === 'set' ? (p.length ? '{' + inner + '}' : 'set()') : T === 'frozenset' ? 'frozenset([' + inner + '])' : T + '([' + inner + '])'; }
  if (v.k) { if (v.n > v.k.length) return null; const ks = all(v.k.map(p => p[0])), vs = all(v.k.map(p => p[1])); if (!ks || !vs) return null; const inner = '{' + ks.map((a, i) => a + ': ' + vs[i]).join(', ') + '}'; return T === 'dict' ? inner : T + '(' + inner + ')'; }
  if (v.f) { if ((v.n || 0) > v.f.length || !pyClass(T)) return null; const vs = all(v.f.map(p => p[1])); return vs ? T + '(' + v.f.map((p, i) => p[0] + '=' + vs[i]).join(', ') + ')' : null; }
  if ('=' in v && typeof v['='] === 'string' && pyClass(T) && /^\w+$/.test(v['='])) return T + '.' + v['='];
  return null;
}
/* The same for JavaScript and TypeScript. */
function jsParams(n) {
  let s = n.signature || '', i = s.indexOf('('); if (i < 0) { const m = /=\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*$/.exec(s); return m ? [{name: m[1], star: '', type: '', def: null}] : []; }
  /* a type list before the inputs, as in of<U>(v: U) */
  let depth = 0, cur = '', out = [], j = i + 1, quote = '';
  for (; j < s.length; j++) { const ch = s[j]; if (quote) { cur += ch; if (ch === quote && s[j - 1] !== '\\') quote = ''; continue; } if (ch === '"' || ch === "'" || ch === '`') { quote = ch; cur += ch; continue; } if ('([{<'.includes(ch) && !(ch === '<' && /[=\s]$/.test(cur))) depth++; if (')]}>'.includes(ch) && !(ch === '>' && s[j - 1] === '=')) { if (!depth) break; depth--; } if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur);
  return out.map(p => p.trim()).filter(Boolean).map((p, k) => { p = p.replace(/^((public|private|protected|readonly|override)\s+)+/, ''); const m = /^(\.\.\.)?([A-Za-z_$][\w$]*)(\?)?\s*(?::\s*([^=]+?))?\s*(?:=\s*(.+))?$/.exec(p); if (m) { const def = m[5] !== undefined ? m[5].trim() : m[3] ? 'undefined' : null; let type = (m[4] || '').trim(), guess = false; /* Without a type, the default or the name says what is meant. */ if (!type && def !== null) type = /^(['"`])[^]*\1$/.test(def) ? 'string' : /^-?[\d.]+$/.test(def) ? 'number' : /^(true|false)$/.test(def) ? 'boolean' : ''; if (!type && def === null && !m[1]) { const c = nodes.find(x => isJs(x) && x.kind === 'class' && x.name.toLowerCase() === m[2].toLowerCase()); if (c) { type = c.name; guess = true; } } return {name: m[2], star: m[1] || '', type, def, guess}; } const d = /^([\[{][^]*[\]}])\s*(?::\s*([^=]+?))?\s*(?:=\s*(.+))?$/.exec(p); return d ? {name: 'input ' + (k + 1), star: '', type: (d[2] || '').trim(), def: d[3] !== undefined ? d[3].trim() : null, shape: d[1]} : null; }).filter(Boolean);
}
const jsBase = t => (t || '').replace(/\s*\|\s*(undefined|null)\b/g, '').replace(/^Readonly<(.*)>$/, '$1').trim();
const jsClass = name => nodes.find(n => isJs(n) && n.kind === 'class' && n.name === name);
function jsTemplate(type, depth = 0) {
  const t = jsBase(type), low = t.toLowerCase(); if (low === 'string') return "''"; if (low === 'number') return '0'; if (low === 'boolean') return 'false'; if (/\[\]$|^(readonly\s+)?array\b|^iterable\b/.test(low)) return '[]'; if (/^(record|object)\b|^\{/.test(low)) return '{}'; if (/^map\b/.test(low)) return 'new Map()'; if (/^set\b/.test(low)) return 'new Set()'; const stand = standInFor(t, isJs, t => "mock('" + t + "')"); if (stand) return stand;
  const c = /^[A-Za-z_$][\w$]*$/.test(t) && jsClass(t); if (!c) return ''; if (depth > 2) return 'new ' + t + '()';
  const init = c.kids.find(k => k.name === 'constructor'), ps = init ? jsParams(init) : [];
  /* A new one, with what its setup asks for; inputs that have a default are left to it. */
  let list = ps.map(p => p.def === null ? jsTemplate(p.type, depth + 1) || (p.type ? 'undefined' : "''") : null); while (list.length && list[list.length - 1] === null) list.pop();
  return 'new ' + t + '(' + list.map((v, i) => v === null ? ps[i].def : v).join(', ') + ')';
}
/* A recorded value written back as JavaScript, when all of it was recorded. */
function toJs(v) {
  v = rval(v); if (v === null) return 'null'; if (typeof v === 'boolean' || typeof v === 'number') return String(v); if (typeof v === 'string') return JSON.stringify(v); if (typeof v !== 'object') return null;
  const T = v['~'], all = list => { const out = list.map(toJs); return out.includes(null) ? null : out; }; if (T === 'undefined') return 'undefined'; if (v.more) return null;
  if (v.i && (T === 'Array' || T === 'Set')) { if (v.n > v.i.length) return null; const p = all(v.i); return p ? (T === 'Set' ? 'new Set([' + p.join(', ') + '])' : '[' + p.join(', ') + ']') : null; }
  if (v.k && (T === 'Object' || T === 'Map')) { if (v.n > v.k.length) return null; const vs = all(v.k.map(p => p[1])); if (!vs) return null; if (T === 'Map') { const ks = all(v.k.map(p => p[0])); return ks ? 'new Map([' + ks.map((a, i) => '[' + a + ', ' + vs[i] + ']').join(', ') + '])' : null; } return '{' + v.k.map((p, i) => (/^[A-Za-z_$][\w$]*$/.test(p[0]) ? p[0] : JSON.stringify(p[0])) + ': ' + vs[i]).join(', ') + '}'; }
  /* An object of a class of the project: made again with its fields set, without running its setup. */
  if (v.f && jsClass(T)) { const vs = all(v.f.map(p => p[1]));
    /* When the class is set up from inputs with the names of its fields, the usual way to write it is shorter. */
    const init = vs && jsClass(T).kids.find(k => k.kind === 'method' && k.name === 'constructor'), ps = init ? jsParams(init) : null, at = ps && ps.map(p => p.star ? -1 : v.f.findIndex(f => f[0] === p.name));
    if (ps && ps.length === v.f.length && !at.includes(-1)) return 'new ' + T + '(' + at.map(i => vs[i]).join(', ') + ')';
    return vs ? 'Object.assign(Object.create(' + T + '.prototype), {' + v.f.map((p, i) => (/^[A-Za-z_$][\w$]*$/.test(p[0]) ? p[0] : JSON.stringify(p[0])) + ': ' + vs[i]).join(', ') + '})' : null; }
  return null;
}
/* The same for Java. */
const isJava = n => n.language === 'java';
function javaParams(n) {
  const s = n.signature || '', i = s.indexOf('('); if (i < 0) return []; let depth = 0, cur = '', out = [];
  for (let j = i + 1; j < s.length; j++) { const ch = s[j]; if ('(<[{'.includes(ch)) depth++; if (')>]}'.includes(ch)) { if (!depth) break; depth--; } if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur);
  return out.map(p => p.replace(/@\w+(\([^)]*\))?\s*/g, '').replace(/\bfinal\s+/g, '').trim()).filter(Boolean).map((p, k) => { const m = /^(.+?)\s*(\.\.\.)?\s*([A-Za-z_$][\w$]*)((?:\[\])*)$/.exec(p); return m ? {name: m[3], star: '', type: m[1].trim() + (m[2] ? '[]' : '') + m[4], def: null} : {name: 'input ' + (k + 1), star: '', type: '', def: null}; });
}
const javaBase = t => (t || '').replace(/\bjava\.(lang|util)\./g, '').trim();
const javaClass = name => nodes.find(n => isJava(n) && n.kind === 'class' && n.name === String(name).split('.').pop());
/* What a class is made from: the parts of a record, or the inputs of its first constructor. */
function javaMakes(c) { if (/\brecord\s/.test(c.signature || '')) return javaParams(c); const init = c.kids.find(k => k.kind === 'method' && k.name === c.name); return init ? javaParams(init) : []; }
function javaTemplate(type, depth = 0) {
  const t = javaBase(type), low = t.toLowerCase(); if (low === 'string' || low === 'charsequence') return '""'; if (low === 'boolean') return 'false'; if (/^(int|long|short|byte|integer)$/.test(low)) return '0'; if (/^(double|float)$/.test(low)) return '0.0'; if (/^char(acter)?$/.test(low)) return "'a'";
  if (/\[\]$/.test(t)) return 'new ' + t.replace(/<.*>/, '') + '{}'; if (/^(list|collection|iterable|arraylist)\b/.test(low)) return 'new java.util.ArrayList<>()'; if (/^(set|hashset)\b/.test(low)) return 'new java.util.HashSet<>()'; if (/^(map|hashmap|linkedhashmap)\b/.test(low)) return 'new java.util.HashMap<>()'; if (/^optional\b/.test(low)) return 'java.util.Optional.empty()'; if (/^(Connection|Statement|PreparedStatement|ResultSet)$/.test(t)) return 'mock(java.sql.' + t + '.class)'; if (t === 'DataSource') return 'mock(javax.sql.DataSource.class)';
  const stand = standInFor(t, isJava, t => 'mock(' + t + '.class)'); if (stand) return stand;
  const c = /^[A-Za-z_$][\w$.]*$/.test(t) && javaClass(t); if (!c) return ''; if (depth > 2) return 'null'; if (/\b(enum|interface)\s/.test(c.signature || '')) return '';
  return 'new ' + t + '(' + javaMakes(c).map(p => javaTemplate(p.type, depth + 1) || 'null').join(', ') + ')';
}
/* A recorded value, written as the Java that makes it again. */
function toJava(v) {
  v = rval(v); if (v === null) return 'null'; if (typeof v === 'boolean' || typeof v === 'number') return String(v); if (typeof v === 'string') return JSON.stringify(v); if (typeof v !== 'object') return null;
  const T = v['~'], all = list => { const out = list.map(toJava); return out.includes(null) ? null : out; }; if (v.more) return null; if (v.e) return T + '.' + v['='];
  if (v.i) { if (v.n > v.i.length) return null; const p = all(v.i); if (!p) return null; if (/\[\]$/.test(T)) return 'new ' + T + '{' + p.join(', ') + '}'; if (T === 'Optional') return p.length ? 'java.util.Optional.of(' + p[0] + ')' : 'java.util.Optional.empty()'; return /Set/.test(T) ? 'new java.util.LinkedHashSet<>(java.util.Arrays.asList(' + p.join(', ') + '))' : 'new java.util.ArrayList<>(java.util.Arrays.asList(' + p.join(', ') + '))'; }
  if (v.k) { if (v.n > v.k.length) return null; const ks = all(v.k.map(p => p[0])), vs = all(v.k.map(p => p[1])); return ks && vs ? 'map(' + ks.map((k, i) => k + ', ' + vs[i]).join(', ') + ')' : null; }
  if (v.f && javaClass(T)) { const vs = all(v.f.map(p => p[1])); if (!vs) return null;
    const ps = javaMakes(javaClass(T)), at = ps.map(p => v.f.findIndex(f => f[0] === p.name)); if (ps.length === v.f.length && !at.includes(-1)) return 'new ' + T + '(' + at.map(i => vs[i]).join(', ') + ')';
    /* Otherwise the object is made with its fields set, without running its setup. */
    return 'make(' + T + '.class' + v.f.map((p, i) => ', ' + JSON.stringify(p[0]) + ', ' + vs[i]).join('') + ')'; }
  return null;
}
/* The same for Rust. */
const isRust = n => n.language === 'rust';
/* A function with a body, in a file or in an impl, that is not hidden inside another function. */
const rustBody = n => /\bfn\s/.test(n.signature || '') && !/;\s*$/.test(n.signature) && !!n.parent && /^(file|class|module)$/.test(n.parent.kind);
/* Is it marked as a test? That stands on the lines above it. */
function rustTest(n) {
  if (!n || !isRust(n) || !n.range || group(n) !== 'function') return false; if (n.isTest !== undefined) return n.isTest; const ls = (M.sources[n.path] || '').split('\n'), re = /^\s*#\[\s*(\w+::)*(test|rstest|test_case)\b/;
  let hit = false; for (let i = n.range.startLine - 1; i < n.range.endLine && !hit && !/\bfn\s/.test(ls[i]); i++) hit = re.test(ls[i]); for (let i = n.range.startLine - 2; i >= 0 && !hit && /^\s*(#\[|\/\/|\)\]|$)/.test(ls[i]) && ls[i].trim(); i--) hit = re.test(ls[i]); return n.isTest = hit;
}
/* Cuts "a, b<c, d>" at its outer commas. */
function rustSplit(s) { let d = 0, cur = '', out = []; for (let j = 0; j < s.length; j++) { const c = s[j]; if ('(<[{'.includes(c)) d++; else if (')]}'.includes(c) || c === '>' && s[j - 1] !== '-') d--; if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; } return [...out, cur].map(x => x.trim()).filter(Boolean); }
/* Where the inputs of a function start and end. */
function rustInputs(s) { let d = 0, i = s.search(/\bfn\s/); for (; i >= 0 && i < s.length; i++) { if (s[i] === '<') d++; else if (s[i] === '>' && s[i - 1] !== '-') d--; else if (s[i] === '(' && !d) break; } let j = i; for (; i >= 0 && j < s.length; j++) { if (s[j] === '(') d++; else if (s[j] === ')' && !--d) break; } return [i, j]; }
/* The class or type a method belongs to. In Rust it stands in an impl, which the map calls "impl Cart". */
const classOf = n => !n.parent || n.parent.kind === 'file' ? '' : isRust(n) ? n.id.split('#')[1].replace(/<[^]*?>(?=\.|$)/g, '').split('.').slice(0, -1).pop() || '' : n.parent.name;
const rustSelf = (t, n) => { const T = n.parent && n.parent.kind === 'class' ? classOf(n) : ''; return T ? t.replace(/\bSelf\b(?!::)/g, T) : t; }, rustMe = /^(&\s*('\w+\s+)?)?(mut\s+)?self\b/;
const rustOnSelf = n => { const s = n.signature || '', [i, j] = rustInputs(s); return i >= 0 && rustMe.test(s.slice(i + 1, j).trim()); };
function rustParams(n) {
  const s = n.signature || '', [i, j] = rustInputs(s); if (i < 0) return [];
  return rustSplit(s.slice(i + 1, j)).filter(p => !rustMe.test(p)).map((p, k) => { const c = p.indexOf(':'), name = p.slice(0, c).replace(/^mut\s+/, '').trim(); return {name: /^\w+$/.test(name) ? name : 'input ' + (k + 1), star: '', type: rustSelf(p.slice(c + 1).trim(), n), def: null}; });
}
function rustBack(n) { const s = n.signature || '', [, j] = rustInputs(s), m = /^\)\s*->\s*([^]+?)\s*(\bwhere\b[^]*)?\{?$/.exec(s.slice(j)); return m ? rustSelf(m[1], n) : ''; }
const rustBase = t => (t || '').replace(/^(&\s*('\w+\s+)?(mut\s+)?)+/, '').replace(/^(std|core|alloc)::(\w+::)*/, '').trim(), rustIn = t => { const m = /<([^]*)>$/.exec(t); return m ? rustSplit(m[1]).filter(x => !x.startsWith("'")) : []; };
const rustClass = name => { const bare = String(name).replace(/<[^]*$/, '').split('::').pop(); return nodes.find(n => isRust(n) && /^(class|enum)$/.test(n.kind) && n.name === bare && !/^(unsafe\s+)?impl\b/.test(n.signature || '')); };
const rustFields = c => { const s = c.signature || '', t = /\bstruct\s+\w+(?:<[^(]*>)?\s*\(([^]*)\)/.exec(s); return t ? rustSplit(t[1]).map(x => ({type: x.replace(/^pub(\([^)]*\))?\s+/, '')})) : c.kids.filter(k => k.kind === 'variable' && !k.definedIn && /^[^=]*:/.test(k.signature || '')).map(k => { const m = /^(?:pub(?:\([^)]*\))?\s+)?(\w+)\s*:\s*([^]+?),?$/.exec(k.signature); return m && {name: m[1], type: m[2]}; }).filter(Boolean); };
/* The usual way to make one: a function called new that gives it back. */
const rustNew = c => { const hit = c.kids.flatMap(k => k.kind === 'class' ? k.kids : []).find(k => k.name === 'new' && !rustOnSelf(k)); return hit && rustBase(rustBack(hit)).replace(/<[^]*$/, '') === c.name ? hit : null; };
const RINT = /^([iu](8|16|32|64|128|size))$/;
/* `deep` is 0 for an input itself: the runner puts the & in front there. */
function rustTemplate(type, deep = 0) {
  const t = rustBase(type), at = deep && /^&/.test(type.trim()) ? (/^&\s*('\w+\s+)?mut\b/.test(type.trim()) ? '&mut ' : '&') : '', of = rustIn(t), kid = x => rustTemplate(x, deep + 1), all = xs => { const out = xs.map(kid); return out.includes('') ? '' : out; }; if (deep > 4) return '';
  if (t === 'str') return '""'; if (t === 'String') return at + '"".to_string()'; if (t === 'bool') return at + 'false'; if (RINT.test(t)) return at + '0'; if (/^f(32|64)$/.test(t)) return at + '0.0'; if (t === 'char') return at + "'a'"; if (t === '()') return '()';
  if (/^Option</.test(t)) return at + 'None'; if (/^Vec</.test(t)) return at + 'vec![]'; if (/^\[[^;]*\]$/.test(t)) return at + '[]'; if (/^(HashMap|BTreeMap|HashSet|BTreeSet|VecDeque|BinaryHeap)</.test(t)) return at + 'std::collections::' + t.replace(/<[^]*$/, '') + '::new()';
  if (/^(Box|Rc|Arc|Mutex|RwLock|RefCell|Cell)</.test(t)) { const v = kid(of[0]), w = t.replace(/<[^]*$/, ''); return v && at + ({Rc: 'std::rc::', Arc: 'std::sync::', Mutex: 'std::sync::', RwLock: 'std::sync::', RefCell: 'std::cell::', Cell: 'std::cell::'}[w] || '') + w + '::new(' + v + ')'; }
  if (/^\([^]*,[^]*\)$/.test(t)) { const v = all(rustSplit(t.slice(1, -1))); return v && at + '(' + v.join(', ') + ')'; }
  const c = /^[\w:]+(<[^]*>)?$/.test(t) && rustClass(t); if (!c || c.kind === 'enum') return ''; const mk = rustNew(c); if (mk) { const v = all(rustParams(mk).map(p => p.type)); return v && at + c.name + '::new(' + v.join(', ') + ')'; }
  const fs = rustFields(c), v = all(fs.map(f => f.type)); return v && at + c.name + (!fs.length ? '' : fs[0].name ? ' { ' + fs.map((f, i) => f.name + ': ' + v[i]).join(', ') + ' }' : '(' + v.join(', ') + ')');
}
/* A recorded value, written as the Rust that makes it again. The type says what a text or a number has to be. */
function toRust(v, type = '', deep = 0) {
  v = rval(v); const t = rustBase(type), T0 = (type || '').trim(), at = deep && /^&/.test(T0) ? '&' : '', of = rustIn(t); if (v === null) return '()'; if (typeof v === 'boolean') return at + v; const str = s => JSON.stringify(s).replace(/\\u([0-9a-f]{4})/g, '\\u{$1}').replace(/\\([bf])/g, (m, c) => c === 'b' ? '\\u{8}' : '\\u{c}');
  if (typeof v === 'number') return at + (Number.isInteger(v) && /^f(32|64)$/.test(t) ? v.toFixed(1) : String(v)); if (typeof v === 'string') return t === 'str' ? str(v) : t === 'String' ? at + str(v) + '.to_string()' : deep ? str(v) + '.into()' : str(v); if (typeof v !== 'object' || v.more) return null;
  const box = /^(Box|Rc|Arc)</.exec(t); if (box) { const x = toRust(v, of[0], deep + 1); return x === null ? null : at + ({Rc: 'std::rc::', Arc: 'std::sync::'}[box[1]] || '') + box[1] + '::new(' + x + ')'; }
  const T = v['~'], all = (list, ty) => { const out = list.map((x, i) => toRust(x, typeof ty === 'function' ? ty(i) : ty, deep + 1)); return out.includes(null) ? null : out; };
  if (T === 'None') return at + 'None'; if (T === 'char') return at + (v['='] === "'" || v['='] === '\\' ? "'\\" + v['='] + "'" : "'" + str(v['=']).slice(1, -1).replace(/\\"/g, '"') + "'"); if (T === 'number') return at + v['=']; if (T === 'float') return at + ({inf: 'f64::INFINITY', '-inf': 'f64::NEG_INFINITY', NaN: 'f64::NAN', nan: 'f64::NAN'}[v['=']] || v['=']); if (v.e) return rustClass(T) ? at + T + '::' + v['='] : null;
  if (v.i) { if (v.n > v.i.length) return null;
    if (v.u) { if (/^(Mutex|RwLock|RefCell|Cell)$/.test(T)) { const p = all(v.i, of[0]); return p && at + (/^M|^Rw/.test(T) ? 'std::sync::' : 'std::cell::') + T + '::new(' + p.join('') + ')'; } if (!/^(Some|Ok|Err)$/.test(T) && !rustClass(T.split('::')[0])) return null; const c = !/::/.test(T) && rustClass(T), fs = c ? rustFields(c) : []; const p = all(v.i, i => T === 'Err' ? of[1] || '' : /^(Some|Ok)$/.test(T) ? of[0] || '' : (fs[i] || {}).type || ''); return p && at + T + '(' + p.join(', ') + ')'; }
    if (T === 'tuple') { const ts = rustSplit(t.slice(1, -1)), p = all(v.i, i => ts[i] || ''); return p && at + '(' + p.join(', ') + (p.length === 1 ? ',' : '') + ')'; } const el1 = /^\[/.test(t) ? t.replace(/^\[|(;[^;]*)?\]$/g, '').trim() : of[0] || '', p = all(v.i, el1); if (!p) return null;
    return T === 'Vec' ? at + 'vec![' + p.join(', ') + ']' : T === 'slice' || T === 'array' ? at + '[' + p.join(', ') + ']' : /^(HashSet|BTreeSet|VecDeque|BinaryHeap)$/.test(T) ? at + 'std::collections::' + T + '::from([' + p.join(', ') + '])' : null; }
  if (v.k) { if (v.n > v.k.length || !/^(HashMap|BTreeMap)$/.test(T)) return null; const ks = all(v.k.map(p => p[0]), of[0] || ''), vs = all(v.k.map(p => p[1]), of[1] || ''); return ks && vs && at + 'std::collections::' + T + '::from([' + ks.map((k, i) => '(' + k + ', ' + vs[i] + ')').join(', ') + '])'; }
  if (v.f) { const c = rustClass(T.split('::')[0]); if (!c || (v.n || 0) > v.f.length) return null; const fs = /::/.test(T) ? [] : rustFields(c), vs = all(v.f.map(p => p[1]), i => (fs.find(f => f.name === v.f[i][0]) || {}).type || ''); if (!vs) return null; if (!vs.length) return at + T;
    /* When new takes just these fields, that is the shorter way to write it, and it works for hidden fields too. */
    const mk = /::/.test(T) ? null : rustNew(c), ps = mk ? rustParams(mk) : [], own = mk && ps.length === v.f.length && ps.map(p => v.f.findIndex(f => f[0] === p.name)); if (own && !own.includes(-1)) { const as = all(own.map(i => v.f[i][1]), i => ps[i].type); if (as) return at + T + '::new(' + as.join(', ') + ')'; }
    return at + T + ' { ' + v.f.map((p, i) => p[0] + ': ' + vs[i]).join(', ') + ' }'; }
  const unit = Object.keys(v).length === 1 && rustClass(T); if (unit && unit.kind === 'class' && !rustFields(unit).length) return at + T;
  return null;
}
/* Classes and functions of the project that values name are found by their name, when only one has it. */
const namedKind = x => /class|function|interface/.test(x.kind) || isRust(x) && /^(enum|variable)$/.test(x.kind);
const SPEAK = {
  python: {id: 'python', word: 'Python', params: n => pyParams(n), base: t => pyBase(t).toLowerCase(), named: t => pyBase(t), cls: pyClass, template: pyTemplate, back: toPy, yes: 'True', no: 'False', text: 'str', bool: 'bool', whole: b => b === 'int', num: b => /^(int|float)$/.test(b), any: 'a Python value, such as 5, "text", [1, 2] or None', mine: n => n.language === 'python', me: 'self'},
  javascript: {id: 'javascript', word: 'JavaScript', params: n => jsParams(n), base: t => jsBase(t).toLowerCase(), named: t => jsBase(t), cls: jsClass, template: jsTemplate, back: toJs, yes: 'true', no: 'false', text: 'string', bool: 'boolean', whole: () => false, num: b => b === 'number', any: 'a JavaScript value, such as 5, "text", [1, 2] or null', mine: isJs, me: 'this'},
  java: {id: 'java', word: 'Java', params: n => javaParams(n), base: t => javaBase(t).toLowerCase(), named: t => javaBase(t), cls: javaClass, template: javaTemplate, back: toJava, yes: 'true', no: 'false', text: 'string', bool: 'boolean', whole: b => /^(int|long|short|byte|integer)$/.test(b), num: b => /^(int|long|short|byte|integer|double|float)$/.test(b), any: 'a Java value, such as 5, "text", java.util.List.of(1, 2) or null', mine: isJava, me: 'this'},
  rust: {id: 'rust', word: 'Rust', params: n => rustParams(n), base: t => { const b = rustBase(t); return b === 'String' ? 'str' : b.toLowerCase(); }, named: t => rustBase(t), cls: rustClass, template: t => rustTemplate(t), back: (v, t) => toRust(v, t), yes: 'true', no: 'false', text: 'str', bool: 'bool', whole: b => RINT.test(b), num: b => RINT.test(b) || /^f(32|64)$/.test(b), any: 'a Rust value, such as 5, "text", vec![1, 2] or Some(3)', mine: isRust, me: 'self'}};
/* ---- A scenario, and what fits in it ---- */
const ownCopy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const langOf = n => n.lib ? n.language : isJs(n) ? 'javascript' : isJava(n) ? 'java' : isRust(n) ? 'rust' : 'python';
/* What the code of a function says about calling it. */
function callShape(n) {
  if (n.lib) return {L: SPEAK[n.language], ps: n.ps, make: false, method: false, cls: false};
  const L = SPEAK[langOf(n)], ps = L.params(n), make = L.id === 'javascript' && n.kind === 'method' && n.name === 'constructor' || L.id === 'java' && !!n.parent && n.name === n.parent.name;
  const method = L.id === 'python' ? n.kind === 'method' && !!ps[0] && ps[0].name === 'self' : L.id === 'rust' ? rustOnSelf(n) : n.kind === 'method' && !make && !(L.id === 'java' ? /\bstatic\b/ : /^static\s/).test(n.signature || ''), cls = L.id === 'python' && n.kind === 'method' && !!ps[0] && ps[0].name === 'cls';
  if (L.id === 'python' && (method || cls)) ps.shift(); return {L, ps, make, method, cls};
}
/* Classes and functions of the project that values name are found by their name, when only one has it. */
function ownNames(L, texts) {
  const out = {}; for (const m of texts.join(' ').matchAll(/[A-Za-z_]\w*/g)) { if (out[m[0]]) continue; const hit = nodes.filter(x => L.mine(x) && x.name === m[0] && x.parent && x.parent.kind === 'file' && namedKind(x) && !/^impl\b/.test(x.signature || '')); if (hit.length === 1) out[m[0]] = hit[0].path; } return out;
}
/* A function of a library, as far as the code shows it: its name, what goes in, and the places that call it. */
const ownLibs = () => M.libs || (M.libs = new Map((M.outside || []).map(o => {
  const kind = t => /^(['"`]|f['"])/.test(t) ? {python: 'str', javascript: 'string', java: 'String'}[o.language] : /^-?\d+$/.test(t) ? {python: 'int', javascript: 'number', java: 'int'}[o.language] : /^(true|false)$/i.test(t) ? {python: 'bool', javascript: 'boolean', java: 'boolean'}[o.language] : '';
  const at = o.at.map(a => ({n: N.get((M.nodes[a[0]] || {}).id), line: a[1]})).filter(a => a.n), n = {lib: true, id: 'outside:' + o.language + ':' + o.name, name: o.name, language: o.language, at, count: o.n, path: at.length ? at[0].n.path : '', ps: o.args.map((t, i) => ({name: 'arg' + (i + 1), type: kind(t), star: '', def: null, said: t}))}; return [n.id, n];
}).filter(e => e[1].at.length)));
const mockId = m => m.outside ? 'outside:' + m.language + ':' + m.outside : m.file + '#' + m.qualname;
const ownAt = n => { const k = n.count, own = n.at.find(a => !ownTest(a.n.path)) || n.at[0]; return 'library function, called in ' + own.n.path + ', line ' + own.line + (k > 1 ? ' and ' + (k - 1) + ' more' : ''); }, ownTest = p => /(^|\/)(tests?|__tests__)\/|(^|\/)test_|\.(test|spec)\.|src\/test\//.test(p);
/* What calls of a library usually give back, to start from. */
const LIBGIVES = [['python', /^(requests|httpx)\b.*\.(get|post|put|patch|delete|request|send|head)$|urlopen$/, "reply(200, {'ok': True})"], ['python', /\.fetchall$/, '[]'], ['python', /\.fetchone$/, 'None'], ['python', /\.(json|loads)$/, '{}'], ['python', /^random\.random$|^time\.time$/, '0.5'], ['python', /^os\.(getenv|environ\.get)$/, "''"], ['python', /^datetime\..*\b(now|today)$/, "__import__('datetime').datetime(2026, 1, 1)"],
  ['javascript', /^(node-)?fetch$/, 'Response.json({ok: true})'], ['javascript', /^(axios|got|ky)\b/, '{status: 200, data: {}}'], ['javascript', /\.query$/, '{rows: []}'], ['javascript', /\.(json|parse)$/, '{}'], ['javascript', /\.readFile(Sync)?$/, "''"], ['javascript', /^(Math\.random|Date\.now)$/, '0.5'],
  ['java', /HttpClient\.send$/, 'reply(200, "")'], ['java', /\.prepareStatement$/, 'mock(java.sql.PreparedStatement.class)'], ['java', /\.createStatement$/, 'mock(java.sql.Statement.class)'], ['java', /\.getConnection$/, 'mock(java.sql.Connection.class)'], ['java', /\.executeQuery$/, 'mock(java.sql.ResultSet.class)'], ['java', /\.executeUpdate$/, '1'], ['java', /ResultSet\.next$/, 'false'], ['java', /Files\.readString$|System\.getenv$/, '""'], ['java', /LocalDate\.now$/, 'java.time.LocalDate.of(2026, 1, 1)'], ['java', /LocalDateTime\.now$/, 'java.time.LocalDateTime.of(2026, 1, 1, 12, 0)'], ['java', /Instant\.now$/, 'java.time.Instant.parse("2026-01-01T12:00:00Z")']];
const libGives = n => { const g2 = LIBGIVES.find(g2 => g2[0] === n.language && g2[1].test(n.name)); return g2 ? {kind: 'expr', value: g2[2]} : null; };
/* A type of the project that only promises its methods. */
const ownPromise = n => !!n && (n.kind === 'interface' || /\binterface\b|\babstract\s+class\b/.test(n.signature || '') || n.language === 'python' && /\b(ABC|Protocol|ABCMeta)\b/.test(n.signature || ''));
/* A method without a body of its own: other classes do its work. */
const ownBare = n => !!n && !n.lib && n.kind === 'method' && !!n.parent && ownPromise(n.parent) && (isJava(n) ? /\babstract\b/.test(n.signature || '') || /\binterface\b/.test(n.parent.signature || '') && !/\b(default|static|private)\b/.test((n.signature || '').split('(')[0]) : n.language === 'python');
/* Which functions can be mocked: any that is written in a file, but not what sets up a new object, and any call of a library. */
const mockable = n => !!n && n.lib || !!n && group(n) === 'function' && !!n.range && !!n.parent && (isRust(n) ? rustBody(n) && !/\bconst\s+(unsafe\s+)?fn\b/.test(n.signature) : (n.parent.kind === 'file' || n.kind === 'method' && /class|interface/.test(n.parent.kind)) && (n.language === 'python' ? /^(async\s+)?def\s/.test(n.signature || '') && !/^__(init|new)__$/.test(n.name)
  : isJava(n) ? n.kind === 'method' && n.name !== n.parent.name && !/\bnative\b/.test(n.signature || '') : isJs(n) && n.name !== 'constructor' && !/^(get|set)\s/.test(n.signature || '')));
/* The type a function gives back, as written, or ''. */
function backType(n) {
  if (n.lib) return /^((java\.lang\.)?Thread|time|asyncio)\.sleep$/.test(n.name) ? 'void' : '';
  const s = n.signature || ''; if (n.language === 'python') return (/->\s*([^:]+?)\s*:?\s*$/.exec(s) || [])[1] || '';
  if (isJava(n)) { const i = s.search(new RegExp('\\b' + n.name + '\\s*\\(')); return s.slice(0, i).replace(/@\w+(\([^)]*\))?\s*/g, '').replace(/\b(public|protected|private|static|final|synchronized|default)\s+/g, '').trim(); }
  if (isRust(n)) return rustBack(n);
  let d = 0, i = s.indexOf('('); for (; i >= 0 && i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')' && !--d) break; } const m = i < 0 ? null : /^\)\s*:\s*(.+?)\s*(=>.*|\{)?$/.exec(s.slice(i)), t = m ? m[1] : ''; return /^async\b/.test(s) || /\basync\b/.test(s.slice(0, s.indexOf('('))) ? t.replace(/^Promise<(.*)>$/, '$1') : t;
}
const nothingBack = (L, t) => /^(void|None|undefined)$/.test(t) || L.id === 'rust' && /^(\(\)|!)?$/.test(t);
const ownError = {python: "ValueError('not available')", javascript: "new Error('not available')", java: 'new RuntimeException("not available")', rust: '"not available"'};
/* In Rust a function that gives a Result fails with an Err; any other can only panic. */
function ownFails(L, t) { if (L.id !== 'rust' || !/^(\w+::)*Result</.test(t)) return ownError[L.id]; const e = rustIn(t)[1] || '', c = e && rustClass(e), unit = c && c.kind === 'enum' && (/^\s*([A-Z]\w*)\s*,?\s*(\/\/.*)?$/m.exec((M.sources[c.path] || '').split('\n').slice(c.range.startLine - 1, c.range.endLine).join('\n')) || [])[1]; return unit ? 'Err(' + c.name + '::' + unit + ')' : e === 'String' || /^Box<dyn/.test(e) ? 'Err("not available".into())' : ownError.rust; }
/* What a value is before anything is typed. */
function ownStart(L, type) { type = formAs(L, type, null).type; const b = L.base(type || ''); if (b === L.text) return {kind: 'text', value: ''}; const t = L.template(type || ''); return t ? {kind: 'expr', value: t} : null; }
const ownWords = (L, v) => !v ? '' : v.kind === 'text' ? JSON.stringify(v.value) : v.value;
const ownName = s => s.qualname.replace(/~\d+$/, '');
const ownCut = (s, n = 60) => s.length > n ? s.slice(0, n - 1) + '…' : s;

function ownNew(o = {}) { return {name: '', kind: 'steps', language: null, steps: [], mocks: [], ...o}; }
const ownLang = f => f.language || (f.kind === 'command' ? f.mocks[0] && f.mocks[0].language : (f.steps.find(s => s.kind !== 'value') || {}).language || (f.mocks[0] || {}).language) || null;
const nodeAt = s => s.outside ? ownLibs().get(mockId(s)) : N.get(s.file + '#' + s.qualname);
/* The flow as it is sent and saved: with all the names the values use, and the inputs of each function as written now. */
function ownPack(f) {
  const lang = ownLang(f), L = SPEAK[lang || 'python'], texts = [], see = v => { if (v && v.kind === 'expr') texts.push(v.value); return v; }, out = {name: f.name.trim(), kind: f.kind, language: lang, ...(f.about ? {about: f.about} : {}), ...(f.by ? {by: f.by} : {}), ...(f.hand ? {hand: true} : {}), ...(f.real && f.real.length ? {real: f.real} : {})}, keep = (s, q) => { if (s.say) q.say = s.say; return q; };
  if (f.kind === 'command') out.command = f.command || ''; else out.steps = f.steps.map(s => {
    if (s.kind === 'value') return keep(s, {kind: 'value', as: s.as, value: see(s.value)}); const n = nodeAt(s), {ps, method} = n ? callShape(n) : {ps: [], method: false}, args = [];
    for (const p of ps) { const v = s.vals[p.name]; if (v) args.push({name: p.star + p.name, ...see(v)}); else if (L.id === 'javascript') args.push({name: p.star + p.name, kind: 'none'}); } if (L.id === 'javascript') while (args.length && args[args.length - 1].kind === 'none') args.pop();
    const q = {kind: 'call', language: s.language, file: s.file, qualname: s.qualname, signature: n ? n.signature : s.signature, args}; if (method && s.self) q.self = see(s.self); if (s.as) q.as = s.as; if (s.make) q.make = true; if (s.nothing) q.nothing = true; if (s.check) { q.check = {kind: s.check.kind, value: s.check.kind === 'fails' ? s.check.value || '' : see(s.check.value), ...(s.check.why ? {why: s.check.why} : {})}; } return keep(s, q); });
  out.mocks = f.mocks.map(m => { const n = nodeAt(m), mine = [], add = v => { if (v && v.kind === 'expr') mine.push(v.value); return v; };
    const rules = m.rules.map(r => { const q = {when: r.when, then: r.then, times: r.times || null}; if (r.when === 'test') { q.test = r.test || ''; mine.push(q.test); } if (r.when === 'values') q.values = Object.fromEntries(Object.entries(r.values || {}).filter(e => e[1]).map(([k2, v]) => [k2, add(v)])); if (r.then !== 'real') q.value = add(r.value) || null; return q; });
    if (m.outside) return {on: m.on !== false, language: m.language, file: n ? n.path : m.file, outside: m.outside, qualname: m.outside, params: n ? n.ps.map(p => ({name: p.name, type: p.type})) : m.params || [], rules, calls: m.calls === undefined ? null : m.calls, names: ownNames(L, mine), ...(m.why ? {why: m.why} : {})};
    return {on: m.on !== false, language: m.language, file: m.file, qualname: m.qualname, signature: n ? n.signature : m.signature, type: n && n.parent && /class|interface/.test(n.parent.kind) ? n.parent.signature : undefined, params: n ? callShape(n).ps.map(p => ({name: p.name, type: p.type})) : m.params || [], rules, calls: m.calls === undefined ? null : m.calls, names: ownNames(L, mine), ...(m.why ? {why: m.why} : {})}; });
  out.names = ownNames(L, texts); return out;
}
/* A saved or run flow, opened for changes. */
function ownUnpack(f) {
  const d = ownNew({...ownCopy(f), saved: null}); d.steps = (d.steps || []).map(s => { if (s.kind === 'value') return s; const vals = {}; for (const a of s.args || []) vals[a.name.replace(/^(\*+|\.\.\.)/, '')] = a.kind === 'none' ? null : {kind: a.kind, value: a.value}; return {...s, vals, args: undefined}; }); d.mocks = d.mocks || []; return d;
}
/* What still has to be filled in, or ''. */
function ownMissing(f) {
  if (f.kind === 'command') { if (!(f.command || '').trim()) return 'Type the command to run.'; } else if (!f.steps.some(s => s.kind !== 'value')) return 'Add a step that calls a function.';
  const names = new Set(); let i = 0; if (f.kind !== 'command') for (const s of f.steps) { i++; const at = 'Step ' + i + ': ';
    if (s.as) { if (!/^[A-Za-z_]\w*$/.test(s.as)) return at + '"' + s.as + '" cannot be a name. Use letters, digits and _.'; if (s.as === 'result') return at + '"result" is kept for checks. Choose another name.'; if (names.has(s.as)) return at + 'the name ' + s.as + ' is already used.'; names.add(s.as); }
    if (s.kind === 'value') { if (!s.as) return at + 'give the value a name.'; if (!s.value || s.value.kind === 'expr' && !s.value.value.trim()) return at + 'type the value of ' + s.as + '.'; continue; }
    const n = nodeAt(s); if (!n) return at + ownName(s) + ' is ' + goneSay(s) + '.'; const {ps, method} = callShape(n); if (method && !s.self) return at + 'say on which ' + classOf(n) + ' it is called.'; for (const p of ps) if (p.def === null && !p.star && !s.vals[p.name]) return at + p.name + ' needs a value.';
    if (s.check && s.check.kind !== 'fails' && !s.check.value) return at + 'type what the check should find.'; }
  for (const m of f.mocks) { if (m.on === false) continue; const n = nodeAt(m); if (!n) return ownName(m) + (m.outside ? ' is no longer called by the code.' : ' is ' + goneSay(m) + '.'); const L = SPEAK[m.language]; for (const r of m.rules) { if (r.when === 'test' && !(r.test || '').trim()) return 'Mock of ' + ownName(m) + ': type when it should answer.'; if (r.then === 'give' && !r.value && !m.outside && !nothingBack(L, backType(n)) && (L.id === 'java' || backType(n))) return 'Mock of ' + ownName(m) + ': type what it gives back.'; if (r.then === 'fail' && !r.value) return 'Mock of ' + ownName(m) + ': type the error.'; } }
  return '';
}
/* ---- Values, taken apart and written again ---- */
/* Cuts "a, f(b, c), 'd, e'" at its outer commas. Null when brackets or quotes do not close. */
function cutTop(s, rust) {
  const out = []; let d = 0, cur = '', q = '';
  for (let j = 0; j < s.length; j++) { const c = s[j];
    if (q) { cur += c; if (c === '\\') cur += s[++j] ?? ''; else if (c === q) q = ''; continue; }
    if (c === '"' || c === '`' || c === "'" && (!rust || s[j + 2] === "'" || s[j + 1] === '\\')) { q = c; cur += c; continue; }
    if ('([{'.includes(c)) d++; else if (')]}'.includes(c) && --d < 0) return null;
    if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; }
  if (q || d) return null; if (cur.trim() || out.length) out.push(cur); if (out.length && !out[out.length - 1].trim()) out.pop(); return out.map(x => x.trim());
}
/* 'a text' or "a text" as the text it stands for. Null when it is anything else. */
function unQuote(t) {
  const m = /^(['"])([^]*)\1$/.exec(t.trim()); if (!m) return null; let out = ''; const s = m[2];
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === m[1]) return null; if (c !== '\\') { out += c; continue; } const k = {n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"'}[s[++i]]; if (k === undefined) return null; out += k; } return out;
}
const pyQuote = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t') + "'";
const inAngles = t => { const i = t.indexOf('<'); return i < 0 || !/>$/.test(t) ? null : t.slice(i + 1, -1); };
/* What a class is made from, in Python: the inputs of __init__, or the fields of a dataclass. */
function pyMakes(c) {
  const init = c.kids.find(k => k.name === '__init__'), made = d => /default_factory\s*=\s*list/.test(d) ? '[]' : /default_factory\s*=\s*dict/.test(d) ? '{}' : /default_factory\s*=\s*set/.test(d) ? 'set()' : d;
  if (init) return pyParams(init).filter(p => p.name !== 'self' && !p.star);
  return c.kids.filter(k => k.kind === 'variable' && !k.definedIn && /^\w+\s*:/.test(k.signature || '') && !/ClassVar/.test(k.signature)).map(k => { const m = /^(\w+)\s*:\s*([^=]+?)\s*(?:=\s*(.+))?$/.exec(k.signature); return m && {name: m[1], type: m[2], def: m[3] === undefined ? null : made(m[3])}; }).filter(Boolean);
}
const javaEnum = name => nodes.find(n => isJava(n) && n.name === String(name).split('.').pop() && new RegExp('\\benum\\s+' + n.name + '\\b').test(n.signature || ''));
/* How each language writes an object, a list, a text and a choice, and how it is read back. */
const FORMS = {
  python: {none: 'None', lit: pyQuote, unlit: unQuote,
    cls: t => /^[A-Za-z_]\w*$/.test(t) ? pyClass(t) : null, named: x => (/^([A-Za-z_]\w*)\s*\(/.exec(x) || [])[1], makes: pyMakes,
    write: (c, ps, vs) => c.name + '(' + ps.map((p, i) => vs[i] === null ? (p.def === null ? p.name + '=None' : null) : p.name + '=' + vs[i]).filter(Boolean).join(', ') + ')',
    read(c, ps, x) { const m = /^([A-Za-z_][\w.]*)\s*\(([^]*)\)$/.exec(x), parts = m && m[1].split('.').pop() === c.name ? cutTop(m[2]) : null; if (!parts) return null; const out = ps.map(() => null); let i = 0;
      for (const a of parts) { const kw = /^([A-Za-z_]\w*)\s*=(?!=)\s*([^]+)$/.exec(a); if (kw) { const j = ps.findIndex(p => p.name === kw[1]); if (j < 0) return null; out[j] = kw[2]; } else { if (/^\*/.test(a) || i >= ps.length) return null; out[i++] = a; } } return out; },
    list: t => { const m = /^(?:typing\.)?(list|sequence|iterable|collection)\b\s*(?:\[([^]*)\])?$/i.exec(t); return m ? (m[2] || '').trim() : null; }, writeList: xs => '[' + xs.join(', ') + ']', readList: x => { const m = /^\[([^]*)\]$/.exec(x); return m ? cutTop(m[1]) : null; },
    enums: t => { const c = /^[A-Za-z_]\w*$/.test(t) && pyClass(t); return c && /\((.*\b)?(Str|Int)?(Enum|Flag)\b/.test(c.signature || '') ? c.kids.filter(k => k.kind === 'variable' && !k.definedIn && /^[A-Za-z_]\w*\s*=/.test(k.signature || '')).map(k => c.name + '.' + /^\w+/.exec(k.signature)[0]) : null; }},
  javascript: {none: 'undefined', lit: s => JSON.stringify(s), unlit: unQuote,
    cls: t => /^[A-Za-z_$][\w$]*$/.test(t) ? jsClass(t) : null, named: x => (/^new\s+([A-Za-z_$][\w$]*)\s*\(/.exec(x) || [])[1], makes: c => { const init = c.kids.find(k => k.name === 'constructor'); return init ? jsParams(init).filter(p => !p.star) : []; },
    write: (c, ps, vs) => { const list = vs.slice(); while (list.length && list[list.length - 1] === null) list.pop(); return 'new ' + c.name + '(' + list.map(v => v === null ? 'undefined' : v).join(', ') + ')'; },
    read(c, ps, x) { const m = /^new\s+([A-Za-z_$][\w$.]*)\s*\(([^]*)\)$/.exec(x), parts = m && m[1].split('.').pop() === c.name ? cutTop(m[2]) : null; return !parts || parts.length > ps.length ? null : ps.map((p, i) => parts[i] === undefined || parts[i] === 'undefined' ? null : parts[i]); },
    list: t => { const m = /^(?:readonly\s+)?([^]+)\[\]$/.exec(t) || /^(?:Readonly)?Array<([^]*)>$/.exec(t); return m ? m[1].trim().replace(/^\(([^]*)\)$/, '$1') : null; }, writeList: xs => '[' + xs.join(', ') + ']', readList: x => { const m = /^\[([^]*)\]$/.exec(x); return m ? cutTop(m[1]) : null; },
    enums: t => { const ps = t.includes('|') ? t.split('|').map(x => x.trim()).filter(x => !/^(undefined|null)$/.test(x)) : []; return ps.length > 1 && ps.every(x => /^(['"])[^'"]*\1$|^-?\d+$/.test(x)) ? ps : null; }},
  java: {none: 'null', lit: s => JSON.stringify(s), unlit: t => /^"/.test(t) ? unQuote(t) : null,
    cls: t => { const c = /^[A-Za-z_$][\w$.]*$/.test(t) && javaClass(t); return c && !/\b(enum|interface)\s/.test(c.signature || '') ? c : null; }, named: x => (/^new\s+([\w$.]+)\s*\(/.exec(x) || ['', ''])[1].split('.').pop(), makes: javaMakes,
    write: (c, ps, vs) => 'new ' + c.name + '(' + vs.map(v => v === null ? 'null' : v).join(', ') + ')',
    read(c, ps, x) { const m = /^new\s+([\w$.]+)\s*\(([^]*)\)$/.exec(x), parts = m && m[1].split('.').pop() === c.name ? cutTop(m[2]) : null; return !parts || parts.length !== ps.length ? null : parts.map(v => v === 'null' ? null : v); },
    list: t => { const m = /^(?:List|Collection|Iterable|ArrayList|LinkedList)\s*<([^]*)>$/.exec(t); return m ? m[1].trim() : null; }, writeList: xs => xs.length ? 'new java.util.ArrayList<>(java.util.Arrays.asList(' + xs.join(', ') + '))' : 'new java.util.ArrayList<>()',
    readList: x => { if (/^new\s+(java\.util\.)?(ArrayList|LinkedList)<[^()]*>\(\s*\)$/.test(x)) return []; const m = /^new\s+(?:java\.util\.)?ArrayList<[^()]*>\(\s*(?:java\.util\.)?(?:Arrays\.asList|List\.of)\(([^]*)\)\s*\)$/.exec(x) || /^(?:java\.util\.)?(?:Arrays\.asList|List\.of)\(([^]*)\)$/.exec(x); return m ? cutTop(m[1]) : null; },
    enums: t => { const c = /^[\w$.]+$/.test(t) && javaEnum(t); if (!c || !c.range) return null; const body = (M.sources[c.path] || '').split('\n').slice(c.range.startLine - 1, c.range.endLine).join('\n').replace(/\/\*[^]*?\*\/|\/\/.*/g, ''), at = body.indexOf('{'), part = body.slice(at + 1).split(/;|\}/)[0], names = (cutTop(part) || []).map(x => (/^(?:@\w+\s*)*([A-Za-z_]\w*)/.exec(x) || [])[1]).filter(Boolean); return names.length ? names.map(x => c.name + '.' + x) : null; }},
  rust: {none: '()', lit: (s, t) => JSON.stringify(s) + (rustBase(t) === 'str' ? '' : '.to_string()'), unlit: t => { const m = /^("[^]*")(\.to_string\(\)|\.to_owned\(\)|\.into\(\)|)$/.exec(t); return m ? unQuote(m[1]) : null; },
    cls: t => { const c = /^[\w:]+(<[^]*>)?$/.test(t) && rustClass(t); return c && c.kind !== 'enum' ? c : null; }, named: x => (/^(\w+)(::new\s*\(|\s*\{|\s*\(|$)/.exec(x) || [])[1],
    makes: c => { const mk = rustNew(c); if (mk) return rustParams(mk); return rustFields(c).map((f, i) => ({name: f.name || 'part ' + (i + 1), type: f.type, def: null})); },
    write: (c, ps, vs) => { const all = vs.map((v, i) => v === null ? rustTemplate(ps[i].type, 1) || 'Default::default()' : v); if (rustNew(c)) return c.name + '::new(' + all.join(', ') + ')'; const fs = rustFields(c); return c.name + (!fs.length ? '' : fs[0].name ? ' { ' + fs.map((f, i) => f.name + ': ' + all[i]).join(', ') + ' }' : '(' + all.join(', ') + ')'); },
    read(c, ps, x) { const cut = s => cutTop(s, true); if (rustNew(c)) { const m = /^(\w+)::new\s*\(([^]*)\)$/.exec(x), parts = m && m[1] === c.name ? cut(m[2]) : null; return parts && parts.length === ps.length ? parts : null; } const fs = rustFields(c); if (!fs.length) return x === c.name ? [] : null;
      if (!fs[0].name) { const m = /^(\w+)\s*\(([^]*)\)$/.exec(x), parts = m && m[1] === c.name ? cut(m[2]) : null; return parts && parts.length === ps.length ? parts : null; }
      const m = /^(\w+)\s*\{([^]*)\}$/.exec(x), parts = m && m[1] === c.name ? cut(m[2]) : null; if (!parts) return null; const out = ps.map(() => null); for (const a of parts) { const kv = /^(\w+)\s*:(?!:)\s*([^]+)$/.exec(a), j = kv ? ps.findIndex(p => p.name === kv[1]) : -1; if (j < 0) return null; out[j] = kv[2]; } return out.includes(null) ? null : out; },
    list: t => /^Vec</.test(t) ? (rustIn(t)[0] || '') : null, writeList: xs => 'vec![' + xs.join(', ') + ']', readList: x => { const m = /^vec!\s*\[([^]*)\]$/.exec(x); return m ? cutTop(m[1], true) : null; },
    enums: t => { const c = /^[\w:]+$/.test(t) && rustClass(t), names = c && c.kind === 'enum' ? c.kids.filter(k => k.kind === 'variable' && /^\w+$/.test(k.signature || '')).map(k => c.name + '::' + k.signature) : []; return names.length ? names : null; }}};
/* The type as the forms need it: without what only says "or nothing" or "borrowed". */
const formType = (L, t) => L.id === 'rust' ? rustBase(t) : L.named(t || '');
/* In Rust a borrowed value inside another one gets its & written out. The outer one gets it from the runner. */
const formRef = (L, t, deep) => L.id === 'rust' && deep && /^&/.test((t || '').trim()) && rustBase(t) !== 'str' ? (/^&\s*('\w+\s+)?mut\b/.test(t.trim()) ? '&mut ' : '&') : '';
/* An Option<T> of Rust is a T or nothing. */
const formOpt = (L, t) => L.id === 'rust' && /^Option</.test(rustBase(t)) ? rustIn(rustBase(t))[0] || '' : null;
/* A value inside an object or a list, as the code that is written there. */
function formCode(L, v, type, deep) {
  const F = FORMS[L.id], opt = formOpt(L, type); if (opt !== null) return v === null ? 'None' : v.kind === 'expr' && /^(None$|Some\()/.test(v.value) ? v.value : 'Some(' + formCode(L, v, opt, deep) + ')';
  if (v === null) return null; if (v.kind === 'text') return formRef(L, type, deep) + F.lit(v.value, type); const r = formRef(L, type, deep); return r && !/^&/.test(v.value) ? r + v.value : v.value;
}
/* The code at a place inside an object or a list, as a value of its own. */
function formPart(L, x, type) {
  const F = FORMS[L.id]; if (x === null || x === undefined) return null; x = x.trim(); if (formAlts(L, type)) return !x || /^(None|null|undefined)$/.test(x) ? null : formAs(L, type, {kind: 'expr', value: x}).cur; const opt = formOpt(L, type); if (opt !== null) { if (x === 'None') return null; const m = /^Some\(([^]*)\)$/.exec(x); return m && cutTop(m[1], true) && cutTop(m[1], true).length === 1 ? formPart(L, m[1], opt) : {kind: 'expr', value: x}; }
  if (L.id === 'rust' && /^&/.test((type || '').trim())) x = x.replace(/^&\s*(mut\s+)?/, ''); if (x === F.none || !x) return null;
  /* Without a type, a text in quotes is a text, and the empty one a template wrote is nothing yet. */
  if (L.base(type || '') === L.text || !formType(L, type)) { const t = F.unlit(x, type); if (t !== null) return t === '' && !formType(L, type) ? null : {kind: 'text', value: t}; } return {kind: 'expr', value: x};
}
/* The class a value is an object of: the one its type names, or else the one its code makes. */
function formClass(L, type, cur) {
  const F = FORMS[L.id], t = formType(L, type), ok = c => c && !ownPromise(c) ? c : null; let c = t ? ok(F.cls(t)) : null;
  if (!c && cur && cur.kind === 'expr' && (!t || !L.num(L.base(type)) && L.base(type) !== L.text && L.base(type) !== L.bool)) { const name = F.named(cur.value.trim().replace(/^&\s*(mut\s+)?/, '')); c = name ? ok(F.cls(name)) : null; } return c || null;
}
/* Which form fits a type. */
function formKind(L, type, cur, def) {
  const F = FORMS[L.id], t = formType(L, type), base = L.base(type || ''); if (formOpt(L, type) !== null) return 'opt';
  if (cur && cur.kind === 'text') return t ? 'text' : 'auto'; if (base === L.text) return 'text'; if (L.num(base)) return 'num'; if (base === L.bool) return 'bool'; if (t && F.enums(t)) return 'enum'; if (t && F.list(t) !== null) return 'list'; if (formClass(L, type, cur)) return 'obj';
  if (!t && (cur ? cur.kind === 'expr' && F.readList(cur.value.trim()) : /^\[\s*\]$/.test(def || ''))) return 'list'; return !t && (!cur || formPlain(L, cur.value.trim())) ? 'auto' : 'code';
}
/* What a value without a type is, when it is typed in plainly: a number, a yes or no, nothing, or else a text. */
const formPlain = (L, x) => /^-?(\d+\.?\d*|\.\d+)$/.test(x) ? 'number' : x === L.yes || x === L.no ? 'yes or no' : /^(None|null|undefined)$/.test(x) ? 'nothing' : '';
/* Something to start from, for a value inside another one. */
function formStart(L, type) { type = formAs(L, type, null).type; if (L.base(type || '') === L.text) return {kind: 'text', value: ''}; const t = L.id === 'rust' ? rustTemplate(type, 1).replace(/^&\s*(mut\s+)?/, '') : L.template(type || ''); return t ? formPart(L, t, type) : null; }
const formNum = (L, type, v) => L.id === 'rust' && /^f(32|64)$/.test(rustBase(type)) && /^-?\d+$/.test(v) ? v + '.0' : v;
/* "A | B | None", Union[A, B] and Optional[A]: the types a value may be, without the one for nothing. Null when it is one type. */
function formAlts(L, type) {
  if (L.id !== 'python' && L.id !== 'javascript') return null; const t = (type || '').trim().replace(/^(['"])([^'"]*)\1$/, '$2'), u = L.id === 'python' && /^(?:typing\.)?(Union|Optional)\[([^]*)\]$/.exec(t);
  let parts = u ? cutTop(u[2]) : null; if (!u) { parts = []; let d = 0, cur = ''; for (const c of t) { if ('([{<'.includes(c)) d++; else if (')]}>'.includes(c)) d--; if (c === '|' && !d) { parts.push(cur); cur = ''; } else cur += c; } parts.push(cur); }
  if (!parts) return null; const list = parts.map(x => x.trim()).filter(x => x && !/^(None|null|undefined|void)$/.test(x)).flatMap(x => x !== t && formAlts(L, x) || [x]); return list.length > 1 && !FORMS[L.id].enums(L.named(t)) ? list : null;
}
/* Does a value fit the form of its type? */
function formFits(L, type, kind, cur) {
  const F = FORMS[L.id]; if (!cur || kind === 'auto') return true; if (kind === 'text') return cur.kind === 'text'; if (cur.kind !== 'expr') return false; const x = cur.value.trim();
  if (kind === 'num') return /^-?(\d+\.?\d*|\.\d+)$/.test(x); if (kind === 'bool') return x === L.yes || x === L.no; if (kind === 'enum') return F.enums(formType(L, type)).includes(x); if (kind === 'opt') return true;
  if (kind === 'list') return !!F.readList(x); if (kind === 'obj') { const c = formClass(L, type, cur); return !!c && !!F.read(c, F.makes(c), x.replace(/^&\s*(mut\s+)?/, '')); } return true;
}
/* Which of the types a value may be it is now, or would best start as. A text in quotes is read as the text it stands for.
   `want` is the one that was chosen by hand. */
function formAs(L, type, cur, want) {
  const alts = formAlts(L, type); if (!alts) return {type, cur, alts: null}; const F = FORMS[L.id], isText = a => L.base(a) === L.text;
  if (cur) for (const a of alts) { let c = cur; if (c.kind === 'expr' && isText(a)) { const t = F.unlit(c.value.trim(), a); if (t !== null) c = {kind: 'text', value: t}; } if (c.kind === 'text' ? !isText(a) : isText(a)) continue; const k = formKind(L, a, c); if (k !== 'code' && formFits(L, a, k, c)) return {type: a, cur: c, alts}; }
  const made = cur && cur.kind === 'expr' && (/^(?:new\s+)?([A-Za-z_$][\w$.]*)\s*\(/.exec(cur.value.trim()) || [])[1], byName = made && alts.find(a => a.replace(/[\[<][^]*$/, '').split('.').pop() === made.split('.').pop());
  return {type: byName || (want && alts.includes(want) ? want : '') || (cur && cur.kind === 'text' && alts.find(isText)) || alts.find(a => formKind(L, a, null) !== 'code') || alts[0], cur, alts};
}
