'use strict';
/*
 * How services reach each other: a request to an address that another service answers, a message in a queue that another one reads,
 * and data they both keep in one database.
 *
 * The address of a request is put together from what is written: the texts at the call, the constants, fields and settings they
 * name, and the base address of the client. What only exists while the program runs stays open, as {}. A link is only drawn to what
 * really answers there; where the address leaves room for doubt it is marked as a guess.
 */
const {value, fill, canon, under} = require('./setup.js'), tables = require('./tables.js'), handed = require('./handed.js'), {tested, kids: under1, field: fieldOf} = require('./channels.js'), {before} = require('./before.js');
const NONE = {set: new Map(), env: {}}, HOLE = '{}', VERBS = 'get post put patch delete head'.split(' '), has = s => s !== null && /[^{}\s]/.test(s);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* -- reading an expression from its text -- */
const OPEN = {'(': ')', '[': ']', '{': '}'};
/* The end of the string that starts at i. */
function quoted(s, i) {
  const q = s[i]; if (s.startsWith(q.repeat(3), i) && q !== '`') { const j = s.indexOf(q.repeat(3), i + 3); return j < 0 ? s.length : j + 3; }
  for (let j = i + 1; j < s.length; j++) { if (s[j] === '\\') j++; else if (q === '`' && s[j] === '$' && s[j + 1] === '{') j = shut(s, j + 1); else if (s[j] === q) return j + 1; } return s.length;
}
/* The bracket that closes the one at i. */
function shut(s, i) { let d = 0; for (let j = i; j < s.length; j++) { const c = s[j]; if (c === '"' || c === "'" || c === '`') { j = quoted(s, j) - 1; continue; } if (OPEN[c]) d++; else if (/[)\]}]/.test(c) && !--d) return j; } return s.length - 1; }
/* Cut at a sign that stands outside all brackets and strings. */
function cut(s, at, most = 1e9) { const out = []; let from = 0; for (let j = 0; j < s.length; j++) { const c = s[j]; if (c === '"' || c === "'" || c === '`') { j = quoted(s, j) - 1; continue; } if (OPEN[c]) { j = shut(s, j); continue; } const n = out.length < most ? at(s, j) : 0; if (n) { out.push(s.slice(from, j)); from = j + n; j = from - 1; } } out.push(s.slice(from)); return out; }
const args = s => { const l = cut(s, (t, j) => t[j] === ',' ? 1 : 0).map(x => x.trim()); return l.length === 1 && !l[0] ? [] : l; };
const uncomment = s => s.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\/\/[^\n]*|\/\*[^]*?\*\//g, (m, q) => q || '');
/* a.b(c).d as its parts. */
function chain(s) {
  const out = []; let i = 0; s = s.trim(); const m = s.match(/^(?:new\s+|await\s+|\*|&)*/); i = m[0].length; const made = /\bnew\s+$/.test(m[0]);
  while (i < s.length) {
    const w = s.slice(i).match(/^\s*(?:\?\.|\.|->|::|!\.|!!\.)?\s*([A-Za-z_$@][\w$]*)/); if (!w) break; i += w[0].length; const p = {name: w[1], args: null}; const g = s.slice(i).match(/^\s*(?:::)?<[\w\s,.<>\[\]?|&:'"{};]*>(?=\s*\()/); if (g) i += g[0].length;
    let k = s.slice(i).search(/\S/); while (k >= 0 && (s[i + k] === '(' || s[i + k] === '[')) { const a = i + k, b = shut(s, a); if (s[a] === '(') { if (p.args === null) p.args = s.slice(a + 1, b); } else p.at = s.slice(a + 1, b); i = b + 1; k = s.slice(i).search(/\S/); }
    /* A trailing block: Kotlin and Ruby. */
    if (k >= 0 && s[i + k] === '{' && p.args === null && out.length + 1 > 1) { const b = shut(s, i + k); p.block = s.slice(i + k + 1, b); i = b + 1; } out.push(p); if (!/^\s*(\?\.|\.|->|::|!)/.test(s.slice(i))) break;
  }
  if (made && out[0]) out[0].made = true; out.end = i; return out;
}
/* What stands after a = or a : up to where that ends. */
function take(s, i, line) { let j = i; for (; j < s.length && j < i + 4000; j++) { const c = s[j]; if (c === '"' || c === "'" || c === '`') { j = quoted(s, j) - 1; continue; } if (OPEN[c]) { j = shut(s, j); continue; } if (/[;,)\]}]/.test(c)) break; if (c === '\n' && line && s.slice(i, j).trim() && !/[+.?:=&|(]\s*$/.test(s.slice(i, j)) && !/^\s*([+.?:&|]|\n)/.test(s.slice(j + 1))) break; } return s.slice(i, j).trim(); }

class Reader {
  constructor(types) { this.t = types; this.m = types.m; this.texts = new Map(); this.beans = new Map(); }
  text(path) { let t = this.texts.get(path); if (t === undefined) this.texts.set(path, t = uncomment(this.m.files[path] || '')); return t; }
  svc(path) { return this.m.serviceOf(path) || NONE; }
  /* The text of the function around a place, and of the type around that. */
  around(node) { const m = this.m; let n = m.ids.get(node); while (n && !/function|method/.test(n.kind)) n = m.ids.get(n.parent); return n && n.range ? uncomment(m.lines.get(n.path).slice(n.range.startLine - 1, n.range.endLine).join('\n')) : ''; }

  /* The text an expression comes to, with {} for what is not known. Null when nothing of it is. */
  eval(src, c, d = 0) {
    if (src === null || src === undefined || d > 12) return null; let s = src.trim().replace(/^(await|return|yield|\*|&)\s+/, ''); if (!s || s.length > 4000) return null;
    while (s[0] === '(' && shut(s, 0) === s.length - 1) s = s.slice(1, -1).trim(); s = s.replace(/^\((?:[\w.<>]+)\)\s*(?=[\w"'(])/, '').replace(/\s+as\s+(?:const|string|[A-Z]\w*)$/, '').replace(/!$/, '');
    const sep = cut(s, (t, j) => /^(\|\||\?\?|\?:)/.test(t.slice(j, j + 2)) ? 2 : /^\s(or)\s/.test(t.slice(j, j + 4)) ? 4 : 0); if (sep.length > 1) { for (const x of sep) { const v = this.eval(x, c, d + 1); if (v !== null && has(v)) return v; } return null; }
    const q = cut(s, (t, j) => t[j] === '?' && !/[?.:]/.test(t[j + 1] || '') ? 1 : 0, 1); if (q.length > 1) { const b = cut(q[1], (t, j) => t[j] === ':' && t[j + 1] !== ':' && t[j - 1] !== ':' ? 1 : 0, 1); for (const x of b) { const v = this.eval(x, c, d + 1); if (v !== null) return v; } return null; }
    const php = this.t.files.get(c.path) && this.t.files.get(c.path).lang === 'php', sum = cut(s, (t, j) => t[j] === '+' && t[j + 1] !== '+' && t[j + 1] !== '=' || php && t[j] === '.' && /[\s"'$]/.test(t[j + 1] || '') ? 1 : 0); if (sum.length > 1) { const v = sum.map(x => this.eval(x, c, d + 1)); return v.some(x => x !== null) ? v.map(x => x === null ? HOLE : x).join('') : null; }
    /* Python's "..." "..." next to each other, and "%s" % x */
    const mod = s.match(/^([fr]?["'])/) && cut(s, (t, j) => t[j] === '%' ? 1 : 0, 1); if (mod && mod.length > 1) return this.format(this.eval(mod[0], c, d + 1), mod[1].trim()[0] === '(' ? args(mod[1].trim().slice(1, -1)) : [mod[1]], c, d);
    const str = s.match(/^(?:[a-zA-Z]{0,2}|\$@?|@\$?)(?=["'`])/); if (str) { const i = str[0].length, e = quoted(s, i), body = this.inner(s.slice(i, e), str[0], c, d); return e >= s.length ? body : this.after(body, s.slice(e), c, d); }
    if (/^\d+$/.test(s)) return s; if (/^[\[{]/.test(s) || /=>|->|\blambda\b/.test(s.slice(0, 80)) && !/^[\w.]+\(/.test(s)) return null; const l = chain(s); if (!l.length || l.end < s.length - 1 && !/^[\s;]*$/.test(s.slice(l.end))) return null; return this.links(l, c, d);
  }
  /* What is between the quotes, with the names in it filled in. */
  inner(q, pre, c, d) {
    const n = q.startsWith(q[0].repeat(3)) && q.length > 5 ? 3 : 1, kind = this.t.files.get(c.path) ? this.t.files.get(c.path).lang : '', s = q.slice(n, -n), put = x => { const v = this.eval(x, c, d + 1); return v === null ? HOLE : v; };
    const each = (s, open) => { let out = '', i = 0; for (;;) { const j = s.indexOf(open, i); if (j < 0) return out + s.slice(i); const e = shut(s, j + open.length - 1); out += s.slice(i, j) + put(s.slice(j + open.length, e).replace(/:[\w.,]+$/, '')); i = e + 1; } };
    if (q[0] === '`') return each(s, '${'); if (/f/i.test(pre) && kind === 'python' || pre.includes('$')) return each(s, '{'); if (kind === 'kotlin') return each(s, '${').replace(/\$([A-Za-z_]\w*)/g, (_, x) => put(x)); if (kind === 'ruby' && q[0] === '"') return each(s, '#{'); if (kind === 'php' && q[0] === '"') return each(s, '{').replace(/\$([A-Za-z_]\w*)/g, (_, x) => put('$' + x)); if (kind === 'swift') return each(s, '\\(');
    return /\$\{/.test(s) && /^(java|kotlin)$/.test(kind) ? fill(this.svc(c.path), s) : s;
  }
  /* "...".format(x), "...".formatted(x) */
  after(body, rest, c, d) { const l = chain('x' + rest); return l[1] && /^(format|formatted)$/.test(l[1].name) ? this.format(body, args(l[1].args || ''), c, d) : l[1] && /^(concat)$/.test(l[1].name) ? body + (this.eval(l[1].args, c, d + 1) ?? HOLE) : body; }
  format(s, list, c, d) { if (s === null) return null; let i = 0; const v = list.map(x => this.eval(x.replace(/^\w+\s*=(?!=)\s*/, ''), c, d + 1)); return s.replace(/%(?:\d+\$)?[-+0-9.]*[sdvqiSn]|\{\d*(?:\w+)?(?::[^}]*)?\}/g, m => m === '%n' ? '' : v[i++] ?? HOLE); }

  links(l, c, d) {
    const last = l[l.length - 1], first = l[0], names = l.map(p => p.name).join('.'), a = last.args === null ? null : args(last.args), ev = x => this.eval(x, c, d + 1), svc = this.svc(c.path);
    /* Settings and the environment. */
    const env = names.match(/^(?:process\.env|import\.meta\.env)\.(\w+)$/); if (env) return value(svc, env[1]); const lit = x => x === undefined ? null : ev(x);
    if (/^(process\.env|os\.environ|ENV|_ENV|\$_ENV)$/.test(names) && last.at) { const k = ev(last.at); return k && value(svc, k); }
    if (a && /(^|\.)(getenv|Getenv|LookupEnv|GetEnvironmentVariable|get_env|env)$|^os\.environ\.get$|^ENV\.fetch$|^env\.(var|get)$|(^|\.)(env|environment|config|configService|Configuration|settings)\.(getProperty|getRequiredProperty|get|getOrThrow|GetValue|GetConnectionString|getString)$|^(config|env|getEnv|requireEnv|mustEnv|getEnvOrDefault|envOr)$/i.test(names) && a.length) { const k = lit(a[0]); if (k !== null && /^[\w.:-]+$/.test(k)) { const v = value(svc, k.replace(/:/g, '.')); if (v !== null) return v; return a[1] && /^["'`]|^[A-Za-z_.]+$/.test(a[1]) ? ev(a[1]) : null; } }
    if (/^(config|configuration|_config|_configuration|builder\.Configuration)$/i.test(names) && last.at) { const k = ev(last.at); return k && value(svc, k.replace(/:/g, '.')); }
    /* Ways of putting an address together. */
    if (a) {
      const n = last.name; if (/^(String\.format|fmt\.Sprintf|sprintf|string\.Format|format|str\.format)$/.test(names) || n === 'Sprintf') return this.format(ev(a[0]), a.slice(1), c, d);
      if (last.made && l.length === 1 && /^(URL|URI|Uri)$/.test(n) || /^(URI\.create|Uri\.parse|URL\.parse|url\.parse|url\.Parse|UriComponentsBuilder\.\w+|HttpUrl\.(parse|get)|UriBuilder\.from\w+|URI\.parse|URI|Uri|encodeURI)$/.test(names) || /^new$/.test(n) && /^(URI|URL|Uri)$/.test(first.name)) { const x = ev(a[0]); return a[1] && last.made ? glue(ev(a[1]), x) : x; }
      if (/^(Queue|TopicExchange|DirectExchange|FanoutExchange|HeadersExchange|NewTopic|Topic|QueueBuilder|TopicBuilder|ProducerRecord)$/.test(first.name) && (first.made || l[1])) { const x = first.made || first.args ? args(first.args || '') : args(l[1].args || ''); return ev(x[0]); }
      if (/^(urljoin|urllib\.parse\.urljoin|url\.resolve|url\.JoinPath|path\.join|posixpath\.join|urlJoin|joinUrl)$/.test(names)) return a.map(ev).reduce((x, y) => glue(x, y));
      if (l.length > 1) { const base = () => this.links(Object.assign(l.slice(0, -1), {}), c, d + 1);
        if (/^(path|pathSegment|pathSegments|appendPath|addPathSegment|addPathSegments|addEncodedPathSegments|resolve|replacePath)$/.test(n)) return a.map(ev).reduce(glue, base()); if (/^(toString|to_string|trim|strip|build|buildAndExpand|toUri|toUriString|encode|expand|queryParam|queryParams|queryParamIfPresent|addQueryParameter|fragment|as_str|as_ref|clone|unwrap|unwrap_or_default|into|to_owned|String|newBuilder|value|orElseThrow|strip_suffix|rstrip|removeSuffix|toLowerCase|href|name|partitions|replicas|durable|get)$/.test(n)) return base(); if (/^(replace|replaceAll|replaceFirst|gsub|sub|TrimEnd|TrimSuffix|trimEnd)$/.test(n)) return base(); if (/^(orElse|unwrap_or|unwrap_or_else|getOrElse|orElseGet)$/.test(n)) return base() ?? ev(a[0].replace(/^\(?\)?\s*->\s*|^\|_?\|\s*/, '')); if (/^(concat)$/.test(n)) return a.map(ev).reduce((x, y) => (x ?? HOLE) + (y ?? HOLE), base()); }
      /* A function of the project that only gives back a text. */
      const own = l.length === 1 || /^(this|self|cls)$/.test(first.name) && l.length === 2; const f = this.gives(own ? null : l.slice(0, -1).map(p => p.name), n, a, c, d); if (f !== null) return f; if (/^(get|is)?[A-Za-z]/.test(n) && !a.length) return this.setting(l.map(p => p.name.replace(/^get(?=[A-Z])/, '')), svc); return null;
    }
    if (last.name === 'href' && l.length > 1) return this.links(l.slice(0, -1), c, d + 1); if (l.length === 1 || /^(this|self|cls|@)$/.test(first.name) && l.length === 2) return this.named(last.name.replace(/^@/, ''), c, d);
    return this.member(l, c, d) ?? this.setting(l.map(p => p.name), svc);
  }
  /* A property of a class with settings: orders.url, or getOrders().getUrl(), when only one setting ends that way. */
  setting(names, svc) { for (let i = 0; i < names.length; i++) { const w = names.slice(i).map(canon).join('.'); if (!w.includes('.') && !/url|uri|host|topic|queue|address|endpoint/.test(w)) return null; const hit = [...svc.set.keys()].filter(k => k === w || k.endsWith('.' + w)); if (hit.length === 1) return value(svc, hit[0]); } return null; }
  /* A name: given by the caller, set in the function, set in the class or file, or brought in from another file. */
  named(id, c, d) {
    if (c.given && c.given.has(id)) return c.given.get(id); const key = c.path + '\0' + id, seen = c.seen || new Set(); if (seen.has(key + '\0' + (c.node || ''))) return null; const next = {...c, seen: new Set([...seen, key + '\0' + (c.node || '')])}, svc = this.svc(c.path);
    const from = (text, more) => { for (const x of defsOf(text, id)) { const v = this.eval(x, {...next, ...more}, d + 1); if (v !== null && has(v)) return v; } return null; };
    if (c.node) { const v = from(this.around(c.node), {}); if (v !== null) return v; }
    const text = this.text(c.path), noted = text.match(new RegExp('@(?:Value|ConfigProperty|Property)\\(\\s*((?:[^)"]*"[^"]*")+[^)"]*)\\)\\s*(?:@\\w+(?:\\([^)]*\\))?\\s*)*(?:(?:private|public|protected|final|static|lateinit|val|var|internal|@field:?)\\s+)*(?:[\\w<>\\[\\],.?]+\\s+)?' + esc(id) + '\\b')) || text.match(new RegExp('@Value\\(\\s*((?:[^)"]*"[^"]*")+[^)"]*)\\)\\s*(?:(?:private|public|protected|final)\\s+)*(?:void\\s+)?set' + esc(id[0].toUpperCase() + id.slice(1)) + '\\b'));
    if (noted) { const k = (noted[1].match(/name\s*=\s*"([^"]*)"/) || noted[1].match(/"([^"]*)"/))[1], def = (noted[1].match(/defaultValue\s*=\s*"([^"]*)"/) || [])[1]; if (!/#\{/.test(k)) { const v = /\$\{/.test(k) ? fill(svc, k) : value(svc, k) ?? def ?? null; if (has(v)) return v; } }
    { const v = from(text, {node: null}); if (v !== null) return v; } const at = this.source(id, c); if (at) { const v = this.valueAt(at, id, next, d); if (v !== null) return v; }
    return null;
  }
  /* Where a name comes from, when that is another file. */
  source(id, c) { const m = this.m; if (!m.trees.has(c.path)) return null; let e = null; try { e = m.linker(c.path).name(id, {env: new Map()}); } catch {} if (e && e.k === 'mod') return {path: e.path, whole: true}; const n = e && e.k === 'def' && m.ids.get(e.n); return n && n.path && n.path !== c.path ? {path: n.path, node: e.n, name: n.name} : null; }
  valueAt(at, id, c, d) { const m = this.m, n = at.node && m.ids.get(at.node); if (!n) return null; const part = uncomment(m.lines.get(n.path).slice(n.range.startLine - 1, n.range.endLine).join('\n')); for (const name of new Set([id, n.name])) for (const x of defsOf(part, name)) { const v = this.eval(x, {path: at.path, node: null, seen: c.seen}, d + 1); if (v !== null && has(v)) return v; } return null; }
  /* A.B, where A is an object, a class or a file of the project. */
  member(l, c, d) {
    const id = l[l.length - 1].name, obj = l[l.length - 2].name, tries = []; const at = this.source(obj, c) || (l.length > 2 ? this.source(l[0].name, c) : null); if (at) tries.push(at.path); const text = this.text(c.path); if (new RegExp('\\b(?:class|object|enum|const|let|var|interface|struct)\\s+' + esc(obj) + '\\b|\\b' + esc(obj) + '\\s*:?=\\s*[{\\w]').test(text)) tries.push(c.path); if (!tries.length && /^[A-Z]/.test(obj)) { const g = this.m.near(this.m.globals.get(this.m.group(this.m.lang(c.path)) + obj), c.path); if (g && g.length === 1) tries.push(this.m.ids.get(g[0]).path); }
    for (const p of tries) { const v = this.named(id, {path: p, node: null, seen: c.seen}, d + 1); if (v !== null) return v; } return null;
  }
  /* What a small function gives back for these inputs. */
  gives(on, name, a, c, d) {
    let path = c.path, find = name; if (on || !new RegExp('\\b' + esc(name) + '\\b\\s*(?:=|\\()').test(this.text(path))) { const at = this.source(on ? on[on.length - 1] : name, c); if (!at) { if (!on) return null; } else { path = at.path; if (!on && at.name) find = at.name; } } const text = this.text(path), E = esc(find);
    const m = text.match(new RegExp('(?:\\b(?:def|func|function|fun|fn)\\s+(?:\\([^)]*\\)\\s*)?' + E + '|^[ \\t]*(?:(?:public|private|protected|static|final|async|export|override)\\s+)*(?:[\\w<>\\[\\],.?]+\\s+)?' + E + '|\\b(?:const|let|var)\\s+' + E + '\\s*=\\s*(?:async\\s*)?)\\s*(\\()', 'm')); if (!m) return null; const o = m.index + m[0].length - 1, e = shut(text, o), rest = text.slice(e + 1, e + 1500);
    const ret = rest.match(/^\s*(?::\s*[\w<>\[\]|. ]+?\s*)?(?:=>\s*(?!\{)|=\s*(?!=))/) ? take(rest, rest.match(/^\s*(?::\s*[\w<>\[\]|. ]+?\s*)?(?:=>|=)\s*/)[0].length, true) : (r => r && !/^\s*;/.test(rest) ? take(rest, r.index + r[0].length, true) : null)(rest.match(/^[^{;]*(?:\{|:|\n)\s*(?:[^{}]*?;?\s*)?\breturn\b/)); if (!ret) return null;
    const given = new Map(); args(text.slice(o + 1, e)).filter(x => !/^(self|this|cls)$/.test(x)).forEach((p, i) => { const n = p.replace(/@\w+(\([^)]*\))?/g, '').split(/[=:]/)[0].trim().split(/\s+/), id = this.m.lang(path).id === 'go' ? n[0] : n[n.length - 1]; if (id) given.set(id, a[i] === undefined ? null : this.eval(a[i].replace(/^\w+\s*=(?!=)\s*/, ''), c, d + 1)); }); return this.eval(ret, {path, node: null, given, seen: c.seen}, d + 1);
  }

  /* -- requests: the method and the address, from the whole chain of calls around it -- */
  request(src, c) {
    const s = uncomment(src), l = chain(s); if (!l.length) return null; let verb = null, addr = null, base = null; const verbOf = x => { const m = String(x || '').match(/\b(GET|POST|PUT|PATCH|DELETE|HEAD)\b/i) || String(x || '').match(/Method(Get|Post|Put|Patch|Delete)/); return m && m[1].toUpperCase(); };
    const opts = x => { const o = {}; if (x && /^\s*\{/.test(x)) for (const p of args(x.trim().slice(1, -1))) { const m = p.match(/^["'`]?(\w+)["'`]?\s*(?::\s*([^]*))?$/); if (m) o[m[1]] = m[2] || m[1]; } return o; };
    const lambda = x => { const m = x && x.match(/^\(?\s*\w+\s*\)?\s*(?:->|=>)\s*(?:\{\s*return\s*)?([^]*)$/); if (!m) return null; const k = chain(m[1]); let p = null; for (const q of k) { if (/^(scheme|host)$/.test(q.name)) { const v = this.eval(q.args, c); if (q.name === 'host' && has(v)) base = 'http://' + v; } if (/^(path|pathSegment|replacePath)$/.test(q.name)) for (const y of args(q.args || '')) p = glue(p, this.eval(y, c)); } return p === null ? HOLE : p; };
    const ev = x => { const y = lambda(x); return y !== null ? y : this.eval(x, c); };
    for (let i = 0; i < l.length; i++) {
      const p = l[i], n = p.name, a = p.args === null ? null : args(p.args), low = n.replace(/Async$|AsJson(Async)?$/, '').toLowerCase(), v = VERBS.find(x => low === x || new RegExp('^' + x + '(for|from|_json|string|stream|bytearray|form|async)', 'i').test(n)); if (!a) continue;
      if (/^(baseUrl|rootUri|baseURL|base_url)$/.test(n)) { base = ev(a[0]) ?? base; continue; } const named = a.map(x => x.match(/^(url|base_url|method|uri|path)\s*=(?!=)\s*([^]*)$/)).filter(Boolean); for (const m of named) if (/url|uri|path/.test(m[1]) && m[1] !== 'base_url') addr = this.eval(m[2], c); else if (m[1] === 'method') verb = verbOf(m[2]);
      if (/^(uri|url|setUrl|setURI|URL|path|target|resolve|pathSegment)$/.test(n) && a.length && i) { const x = a[0] === '' ? null : ev(a[0]); addr = n === 'path' && addr !== null ? glue(addr, x) : x ?? addr; continue; } if (/^(method|setMethod)$/.test(n)) { verb = verbOf(a[0]) || verb; if (a[1] && !addr) addr = ev(a[1]); continue; }
      if (v && (i || a.length)) { verb = v.toUpperCase(); const at = a.findIndex(x => !/^(ctx|context\.\w+\(\)|r\.Context\(\))$/.test(x)); if (at >= 0 && addr === null && !named.length && !(/^\{/.test(a[at]) && !opts(a[at]).url)) addr = /^\{/.test(a[at]) ? ev(opts(a[at]).url) : ev(a[at]); continue; }
      if (/^(fetch|\$fetch|ofetch|axios|got|ky|request|exchange|execute|open|urlopen|NewRequest|NewRequestWithContext|Request|HttpRequestMessage|stream|submitForm|send|newBuilder|HttpRequest|requests|getForEntity|\w*[rR]equest|httpClient|http|url|openConnection|openStream|useFetch|ajax)$/.test(n) && addr === null && a.length) {
        let k = 0; if (/^(ctx|context\.\w+\(\)|\w+\.Context\(\))$/.test(a[0])) k = 1; if (/^(["'`](GET|POST|PUT|PATCH|DELETE|HEAD)["'`]|http\.Method\w+|HttpMethod\.\w+|Method\.\w+|reqwest::Method::\w+)$/i.test(a[k] || '')) { verb = verbOf(a[k]); k++; }
        const o = opts(a[k]); if (o.url || o.uri || o.path) { addr = ev(o.url || o.uri || o.path); if (o.baseURL) base = ev(o.baseURL); if (o.method || o.type) verb = verbOf(o.method || o.type) || verb; else if (/^(ajax|\$http)$/.test(n)) verb = 'GET'; } else if (a[k]) { addr = ev(a[k]); const m = a.slice(k + 1).map(x => opts(x).method || (/^(HttpMethod\.|Method\.)/.test(x) ? x : null)).find(Boolean); if (m) verb = verbOf(m) || verb; const b = a.slice(k + 1).map(x => opts(x).baseURL).find(Boolean); if (b) base = ev(b); else if (/^(fetch|\$fetch|axios|got|useFetch|ofetch|ky|ajax)$/.test(n) && !verb && !a.slice(k + 1).some(x => !/^\{/.test(x) || /\.\.\./.test(x))) verb = 'GET'; }
        if (/\.execute|\.send|newCall/.test('.' + n) && addr === null) continue;
      }
    }
    /* What the client itself was made with. */
    if (addr === null || !/^[a-z][\w+.-]*:\/\//i.test(addr)) base = base ?? this.baseOf(l, c); const full = /^[a-z][\w+.-]*:\/\//i.test(addr || '') ? addr : base === null ? addr : glue(base, addr); return {verb, address: full};
  }
  /* The base address of the client at the start of a chain. */
  baseOf(l, c, d = 0) {
    if (d > 6) return null; const skip = /^(this|self|cls|await|new)$/, i = l.findIndex(p => !skip.test(p.name)), id = l[i] && l[i].name.replace(/^@/, ''); if (!id) return null; const inText = (text, cc) => { for (const x of text.matchAll(/(?<![\w])(?:baseUrl|rootUri|baseURL|base_url|prefixUrl|base_uri|setBaseURL|uriTemplateHandler|setUriTemplateHandler|BaseAddress|BaseURL)\s*[(:=]\s*(?:new\s+(?:Uri|DefaultUriBuilderFactory)\s*\(\s*)?/g)) { const v = this.eval(take(text, x.index + x[0].length, true), cc); if (has(v)) return v; } return null; };
    const look = (text, cc) => { for (const x of defsOf(text, id)) { const b = inText(x, cc); if (b) return b; const k = chain(x); if (k.length && !(k.length === 1 && k[0].name === id)) { const y = this.baseOf(k, cc, d + 1); if (y) return y; } } return null; }, text = this.text(c.path);
    const own = (c.node && look(this.around(c.node), c)) || look(text, {...c, node: null}); if (own) return own;
    { const at = this.source(id, c); if (at && at.path !== c.path) { const v = inText(this.text(at.path), {path: at.path, node: null}); if (v) return v; } }
    /* The client is handed in: the bean of that name, or the only one there is. */
    const svc = this.m.serviceOf(c.path), key = svc ? svc.dir : '\0'; if (!this.beans.has(key)) { const list = []; for (const p of this.m.trees.keys()) if (/\.(java|kt|cs|ts|js|py)$/.test(p) && !this.t.files.get(p).test && this.m.serviceOf(p) === svc) { const t = this.text(p); if (!/baseUrl|rootUri|BaseAddress|baseURL|base_url/.test(t)) continue; for (const m of t.matchAll(/@Bean\b(?:\(\s*(?:(?:name|value)\s*=\s*)?"([^"]*)"[^)]*\))?[^{;]*?\b(\w+)\s*\([^)]*\)\s*(?::\s*[\w.<>]+\s*)?[{=]|AddHttpClient(?:<([\w, ]+)>)?\(\s*(?:"([^"]*)"\s*,?)?/g)) { const o = t.indexOf('{', m.index), a = m[0].startsWith('@') ? t.slice(o, shut(t, o) + 1) : t.slice(m.index, shut(t, t.indexOf('(', m.index)) + 1), v = inText(a, {path: p, node: null}); if (v) list.push({names: [m[1], m[2], m[4], ...(m[3] || '').split(/\s*,\s*/)].filter(Boolean), v}); } } this.beans.set(key, list); }
    const beans = this.beans.get(key); if (beans.length) { const q = (text.match(new RegExp('@Qualifier\\(\\s*"([^"]+)"\\s*\\)[^;,()]*?\\b' + esc(id) + '\\b')) || [])[1], cls = [...text.matchAll(/\bclass\s+(\w+)/g)].map(m => m[1]), hit = beans.find(b => b.names.includes(q || id)) || beans.find(b => b.names.some(n => cls.includes(n) || cls.includes(n.replace(/^I(?=[A-Z])/, '')))); if (hit) return hit.v; if (new Set(beans.map(b => b.v)).size === 1) return beans[0].v; }
    const all = new Set(); { const v = inText(text, {...c, node: null}); if (v) all.add(v); } return all.size === 1 ? [...all][0] : null;
  }
  /* The name of the queue or topic a message goes to or comes from. */
  channel(src, t, c) {
    const s = uncomment(src), l = chain(s); const ev = x => { if (x === undefined) return null; const o = x.match(/^(?:List\.of|Arrays\.asList|Collections\.singleton(?:List)?|listOf|setOf|Set\.of|\[)\s*\(?([^]*?)\)?\]?$/); return this.eval(o ? args(o[1])[0] : x, c); };
    for (let i = l.length; i--;) { const p = l[i]; if (p.args === null) continue; const a = args(p.args); if (!a.length || /^(then|catch|get|join|build|on|whenComplete|addCallback|setHeader)$/.test(p.name)) continue; const o = a[0].match(/^\{([^]*)\}$/), key = o && args(o[1]).map(x => x.match(/^["']?(topics?|queue|queueUrl|QueueUrl|TopicArn|Queue|Topic)["']?\s*(?::\s*([^]*))?$/)).find(Boolean); if (key) return {to: ev(key[2] || key[1])}; if (o) continue;
      const named = a.map(x => x.match(/^(topic|queue|routing_key|exchange)\s*=(?!=)\s*([^]*)$/)).filter(Boolean); if (named.length) { const g = n => { const m = named.find(m => m[1] === n); return m ? ev(m[2]) : null; }; return {to: g('topic') || g('queue') || g('routing_key'), ex: g('exchange')}; }
      if (/^(convertAndSend|convertSendAndReceive)$/.test(p.name) && t.system === 'RabbitMQ' && a.length > 2) return {ex: ev(a[0]), to: ev(a[1])}; if (/^(basicPublish|publish|basic_publish)$/.test(p.name) && t.system === 'RabbitMQ' && a.length > 2) return {ex: ev(a[0]), to: ev(a[1])}; return {to: ev(a[0])}; }
    return {to: null};
  }
}
/* Everything a name is set to in a text, the nearest forms first. */
function defsOf(text, id) {
  const out = []; if (!text || !text.includes(id)) return out; for (const m of text.matchAll(new RegExp('(?<![\\w$"\'`-])(?:this\\.|self\\.|@)?["\']?' + esc(id) + '["\']?\\s*(?::\\s*(?!:)([\\w<>\\[\\]|.? ]+?)\\s*)?(:=|=(?![=>~])|:(?!:))\\s*', 'g'))) { const x = take(text, m.index + m[0].length, true); if (x && x !== id && x !== 'null' && x.length < 3000) out.push(x); if (out.length > 6) break; } return out;
}
function glue(a, b) { if (a === null || a === undefined) return b ?? null; if (b === null || b === undefined || b === '') return a; if (/^[a-z][\w+.-]*:\/\//i.test(b)) return b; return a.replace(/\/$/, '') + (/^[?#]/.test(b) ? '' : '/') + b.replace(/^\//, ''); }

/* -- which address belongs to whom -- */
const parts = p => p.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').filter(Boolean), open = s => /[{<*]|^:|\(/.test(s);
/* How well an address that is asked fits one that is answered. 0: not at all. */
function fits(asked, route) {
  const a = parts(asked), r = parts(route); let n = 0; for (let i = 0; i < r.length; i++) { if (/^\*\*|^\{\*|^\*\w*$|\.\.\.\}?$/.test(r[i]) && i === r.length - 1) return n + .5; if (a[i] === undefined) return 0; if (open(r[i])) n += open(a[i]) ? 2 : 1; else if (a[i] === r[i]) n += 3; else if (a[i] === HOLE) n += .1; else return 0; } return a.length === r.length ? n + 1 : 0;
}
const pathFits = (pattern, path) => { const a = parts(path), r = parts(pattern); for (let i = 0; i < r.length; i++) { if (/^\*\*/.test(r[i]) || /^\{\*/.test(r[i])) return true; if (a[i] === undefined) return false; if (!open(r[i]) && a[i] !== r[i] && a[i] !== HOLE) return false; } return a.length === r.length; };
/* The address as the gateway sends it on. */
function passed(route, path) {
  let p = path; if (route.fixed) return route.fixed; if (route.strip) p = '/' + parts(p).slice(route.strip).join('/'); if (route.cut && p.startsWith(route.cut)) p = '/' + p.slice(route.cut.length).replace(/^\//, ''); if (route.rewrite) try { p = p.replace(new RegExp(route.rewrite[0].replace(/\(\?<(\w+)>/g, '(?<$1>')), route.rewrite[1].replace(/\$\\?\{(\w+)\}/g, '$<$1>').replace(/\$\\(\d)/g, '$$$1')); } catch {} return route.add ? glue(route.add, p) : p;
}

/* The links between services, added once everything inside each of them is known. */
function connect(types) {
  const m = types.m, layout = m.layout, R = new Reader(types), many = !!(layout && layout.many), all = layout ? layout.services : [], made = [];
  const place = (from, to, kind, line, a, b, label, guess) => { if (!from || !to || from === to) return; m.place(from, to, kind, line, a, b, guess); const e = m.edges.get(from + '\n' + to + '\n' + kind), s = e.sites.find(s => s.line === line && s.startCol === a); if (s && !s.label) s.label = label; made.push(e); };
  const spot = t => { if (t.col) return t.col; const l = (m.lines.get(m.ids.get(t.node).path) || [])[t.line - 1] || ''; return [l.search(/\S/) < 0 ? 0 : l.search(/\S/), l.length]; }, srcOf = t => t.span ? m.files[m.ids.get(t.node).path].slice(...t.span) : null;
  if (layout) for (const s of all) { s.home = home(m, s); gatewayCode(types, R, s); }
  const ends = types.found.filter(f => f.type === 'endpoint').map(t => ({t, node: t.node, method: t.method, route: t.route, s: m.serviceOf(m.ids.get(t.node).path)}));
  specs(types, layout, ends); before(types, place);
  const byName = new Map(); for (const s of all) for (const n of s.names) if (!byName.has(canon(n))) byName.set(canon(n), s); const byPort = new Map(); for (const s of all) for (const p of s.ports) byPort.set(p, byPort.has(p) && byPort.get(p) !== s ? null : s);
  const who = address => { const x = address && address.match(/^[a-z][\w+.-]*:\/\/([^\/:?#]*)(?::(\d+|\{\}))?/i); if (!x) return null; const h = x[1].toLowerCase(), s = byName.get(canon(h)) || byName.get(canon(h.split('.')[0])); if (s) return s; return /^(localhost|127\.0\.0\.1|0\.0\.0\.0|host\.docker\.internal|10\.0\.2\.2|\[::1\])$/.test(h) && x[2] ? byPort.get(x[2]) || null : null; };
  /* The endpoint of a service that answers this. */
  const answer = (s, verb, path) => { let best = null; for (const e of ends) { if (s && e.s !== s) continue; if (verb && e.method && e.method !== 'ANY' && !e.method.toUpperCase().split(' ').includes(verb)) continue; const n = fits(path, e.route || '/') - (verb || /ANY|GET/.test(e.method || 'ANY') ? 0 : .05); if (n > 0 && (!best || n > best.n)) best = {e, n, many: false}; else if (best && n === best.n && e.node !== best.e.node) best.many = true; } return best && {node: best.e.node, e: best.e, s: best.e.s, guess: best.many || !verb && !/ANY/.test(best.e.method || 'ANY') || best.n < parts(path).length * .9, route: best.e.route}; };
  /* Through a gateway to the one behind it. */
  const behind = (s, verb, path) => { for (const r of [...(s.routes || [])].sort((a, b) => Math.max(...b.paths.map(p => p.length), 0) - Math.max(...a.paths.map(p => p.length), 0))) { if (!r.paths.some(p => pathFits(p, path))) continue; const to = who(r.to.replace(/^lb:(ws:)?\/\//, 'http://')); if (!to || to === s) continue; const p = passed(r, path), hit = answer(to, verb, p); return {s: to, hit, path: p, r}; } return null; };
  const asks = (t, verb, address, known) => {
    const path = m.ids.get(t.node).path, own = m.serviceOf(path), line = t.line, [a, b] = spot(t), p = address === null ? null : address.replace(/^[a-z][\w+.-]*:\/\/[^\/?#]*/i, '').replace(/[?#].*$/, '').replace(/^(?![\/{])/, '/') || '/', at = address !== null && /^[a-z][\w+.-]*:\/\//i.test(address); let s = known || (at ? who(address) : null); const say = x => (verb ? verb + ' ' : '') + x;
    if (!s && at && !/^[a-z][\w+.-]*:\/\/(\{\}|localhost|127\.0\.0\.1)/i.test(address)) return false; let guess = false;
    if (!s && p && many && own) { /* Only the path is known. What this program itself answers or passes on comes first, then the only one that answers it at all. */
      const mine = !at && own.routes.length ? behind(own, verb, p) : null; if (mine && mine.hit) { place(t.node, mine.hit.node, 'asks', line, a, b, say(p), mine.hit.guess); Object.assign(t, {system: mine.s.name, service: mine.s.dir, unknown: false, detail: mine.path, to: [mine.hit.node]}); return true; }
      if (mine && !answer(own, verb, p)) { place(t.node, mine.s.home, 'asks', line, a, b, say(p), false); Object.assign(t, {system: mine.s.name, service: mine.s.dir, unknown: false, detail: mine.path, to: [mine.s.home]}); return true; }
      if (!at) { const hit = answer(own, verb, p); if (hit && hit.node !== t.node) { place(t.node, hit.node, 'asks', line, a, b, say(p), hit.guess); Object.assign(t, {system: 'Its own server', unknown: false, detail: p, to: [hit.node]}); return true; } } const words = parts(p).filter(x => !open(x) && x.length > 2); if (!words.length) return false;
      let q = p; const others = [...new Set(ends.filter(e => e.s && e.s !== own && fits(q, e.route || '/') > words.length * 2 && (!verb || !e.method || e.method === 'ANY' || e.method.split(' ').includes(verb))).map(e => e.s))]; if (others.length !== 1) { const g = all.filter(x => x !== own && x.routes.length && x.job === 'gateway'); const h = g.length === 1 && behind(g[0], verb, p); if (h && h.hit) { s = g[0]; guess = true; } else return false; } else { s = others[0]; guess = true; }
    }
    if (!s) return false; const direct = p === null ? null : answer(s, verb, p), via = !direct && p !== null && s.routes.length ? behind(s, verb, p) : null; Object.assign(t, {system: s.name, service: s.dir, unknown: false, detail: p && p !== '/' ? p : t.detail, ...(guess ? {maybe: true} : {})}); if (verb && !t.op) t.op = verb;
    if (s === own && !direct) return true; if (direct) { if (s !== own || direct.node !== t.node) place(t.node, direct.node, 'asks', line, a, b, say(p), guess || direct.guess); t.to = [direct.node]; return true; }
    if (via && via.hit) { const g = s.home; place(t.node, g, 'asks', line, a, b, say(p), guess); const n = m.ids.get(g), f = forward(s, via, g); if (n && f) place(g, via.hit.node, 'asks', f.line, f.a, f.b, say(via.path), via.hit.guess); t.to = [via.hit.node]; if (n) t.by = s.name; return true; }
    if (s !== own) { place(t.node, s.home, 'asks', line, a, b, p === null ? 'a request' : say(p), guess); t.to = [s.home]; } return true;
  };
  const forward = (s, via, g) => { const n = m.ids.get(g); if (!n || !n.range) return {line: 1, a: 0, b: 0}; if (via.r.line) return via.r; const l = m.lines.get(n.path), i = l.findIndex((x, i) => i >= n.range.startLine - 1 && /\b(class|object|fun|function|def|void)\b/.test(x)), k = i < 0 ? n.range.startLine - 1 : i; return {line: k + 1, a: Math.max(0, l[k].search(/\S/)), b: l[k].length}; };

  for (const t of types.found) if (t.type === 'request' && !t.named) {
    const path = m.ids.get(t.node).path, c = {path, node: t.node}; let verb = t.op, address = null, known = null; const svc = R.svc(path);
    if (t.client) { const k = t.client, url = k.url ? fill(svc, k.url) : k.from ? R.eval(k.from, c) : null; address = url && /^[a-z]+:\/\//i.test(url) ? glue(url, glue(k.path || null, t.detail) || '') : k.name ? glue('http://' + fill(svc, k.name), glue(k.path || null, t.detail) || '') : t.detail; if (!url && !k.name && k.iface) { const b = proxyBase(types, R, k.iface, path); if (b) address = glue(b, address); } }
    else { const src = srcOf(t); if (!src) continue; let r = null; try { r = R.request(src, c); } catch {} if (!r) continue; verb = r.verb || (/^(GET|POST|PUT|PATCH|DELETE)$/.test(t.op || '') ? t.op : null); address = r.address; }
    t.op = verb || t.op; if (asks(t, verb, address, known)) continue;
    /* No service of ours, but the address may be clearer now than it was. */
    const x = address && address.match(/^[a-z][\w+.-]*:\/\/([^\/?#]*)([^?#]*)/i); if (x && has(x[1]) && (t.unknown || t.client)) { t.system = x[1].replace(/^www\./, '').replace(/:\{\}$/, ''); t.unknown = false; t.detail = x[2] && x[2] !== '/' ? x[2] : t.detail; } else if (!x && t.unknown && address && /^\/?[\w-]+(\/|$)/.test(address) && m.lang(path).family === 'js') { t.system = 'Its own server'; t.unknown = false; t.detail = address.replace(/[?#].*$/, '').replace(/^(?!\/)/, '/'); }
  }
  for (const t of [...types.found]) if (t.type === 'request' && !t.named && t.span && t.service === undefined && !t.to) spread(types, R, t, srcOf, asks);
  queues(types, R, place, spot, srcOf); if (many) for (const s of all) for (const r of s.routes) { const to = who(r.to.replace(/^lb:(ws:)?\/\//, 'http://')), n = to && to !== s && m.ids.get(s.home); if (n && !made.some(e => e.kind === 'asks' && e.from === s.home && m.ids.get(e.to) && m.serviceOf((m.ids.get(e.to).path || '') + '/x') === to || e.from === s.home && (m.ids.get(e.to) || {}).path && under(m.ids.get(e.to).path, to.dir))) { const f = forward(s, {r}, s.home); place(s.home, to.home, 'asks', f.line, f.a, f.b, r.paths[0] || 'requests', false); } }
  named(types, place);
  for (const e of made) { if (!types.from.has(e.from)) types.from.set(e.from, []); if (!types.from.get(e.from).includes(e)) types.from.get(e.from).push(e); }
}
/* What is asked for by its name alone: a command of a Tauri program, called from its window, and a request that a Rust program answers to with
   an implementation of its own, as in `AgentAsk = "agent.ask"` with `impl Answered for AgentAsk`. A name that two things have is a guess. */
const GIVEN = /^(Display|Debug|Default|Clone|Copy|Drop|Error|From|Into|TryFrom|TryInto|FromStr|AsRef|Deref|DerefMut|PartialEq|Eq|PartialOrd|Ord|Hash|Serialize|Deserialize|Iterator|IntoIterator|Send|Sync)$/;
const WIRE = /socket|\b(UnixStream|TcpStream|UdpSocket|NamedPipe\w*|reqwest|tungstenite|tonic|zmq|nats|XMLHttpRequest|EventSource|fetch|axios|postMessage|ipcRenderer|sendBeacon|createConnection|write_all)\b|\binvoke\s*[(<]/i, ASKS = /^(call|request|ask|send|invoke|emit|rpc|query|fetch|post|notify|dispatch|execute)/i;
function named(types, place) {
  const m = types.m, files = [...types.files].filter(([, f]) => !f.test), rust = files.filter(([, f]) => f.lang === 'rust').map(([p]) => p); if (!rust.length) return; const T = tables(types), called = new Map(), impls = new Map();
  /* A Unix socket: when the project opens only one, a function that connects to such a socket most likely means that one. */
  const doors = [], knocks = []; for (const p of rust) for (const x of types.scan(p, '\\bUnix(Listener::bind|Stream::connect)\\s*\\(')) if (!inTests(m, p, x.index)) (x[1][0] === 'L' ? doors : knocks).push({p, x, line: types.lineOf(p, x.index)});
  if (doors.length === 1) for (const {p, x, line} of knocks) { const to = taker(m, doors[0]); const a = x.index - (m.files[p].lastIndexOf('\n', x.index) + 1); place(m.leafAt(p, line), to, 'asks', line, a, a + x.whole.length - 1, 'a Unix socket', true); }
  try { asked(types, place, files, rust, T, called, impls); } finally {
    /* From the place where a table is asked and what it gives is called, to each function in the table, with the name it goes by there. */
    for (const r of T.rows) for (const kind of r.into) T.fill(kind, r.alone ? impls.get(r.name) || [] : r.ids, called.get(r.name) || r.name);
    for (const c of T.calls) { const all = new Map(); for (const {id, label} of T.fills.get(c.kind) || []) all.set(id, [...new Set([...all.get(id) || [], label])].filter(Boolean)); const a = c.n.startPosition; for (const [id, l] of all) if (id !== c.from) { place(c.from, id, 'asks', a.row + 1, a.column, a.column + c.n.text.split('\n')[0].length, l.join(', ') || 'a function in the table', !T.sure(c)); for (const x of (m.edges.get(c.from + '\n' + id + '\nasks') || {sites: []}).sites) if (x.line === a.row + 1) x.table = true; } }
  }
}
/* Rust: whether a place is in `#[cfg(test)] mod tests { }`. */
function inTests(m, path, at) { let n = m.trees.get(path).tree.rootNode; for (;;) { if (n.type === 'mod_item' && tested(n)) return true; const c = under1(n).find(c => c.startIndex <= at && c.endIndex > at); if (!c) return false; n = c; } }
/* The function that reads what comes in: the one that is handed what accept() gave, or else the one that opens the socket. */
function taker(m, door) {
  const own = m.leafAt(door.p, door.line), n = m.ids.get(own); if (!n || !n.range) return own; const text = m.files[door.p].split('\n').slice(n.range.startLine - 1, n.range.endLine), at = text.findIndex(l => /\.accept\(\)/.test(l)), x = at >= 0 && text.slice(Math.max(0, at - 1), at + 1).join('\n').match(/\(\s*(?:mut\s+)?(\w+)\s*,[^)]*\)\s*\)?\s*(?:=|=>)/); if (!x) return own; const to = new Set();
  for (const e of m.edges.values()) if (e.kind === 'calls' && e.from === own) for (const s of e.sites) if (!s.guessed && new RegExp('^\\s*\\([^;]*\\b' + x[1] + '\\b').test(m.files[door.p].split('\n')[s.line - 1].slice(s.endCol))) to.add(e.to); return to.size === 1 ? [...to][0] : own;
}
function asked(types, place, files, rust, T, called, impls) {
  const m = types.m;
  const link = (path, x, i, to, guess) => { const at = x.at[i][0], line = types.lineOf(path, at), start = at - (m.files[path].lastIndexOf('\n', at) + 1), from = m.leafAt(path, line); if (from && from !== to) place(from, to, 'asks', line, start, start + x.at[i][1] - x.at[i][0], x[i], guess); };
  const fnAt = (path, i, name) => { const id = m.leafAt(path, types.lineOf(path, i)), n = id && m.ids.get(id); return n && n.name === name && /function|method/.test(n.kind) ? id : null; };
  const window = files.filter(([p]) => m.lang(p).family === 'js' && /\binvoke\b/.test(m.files[p]) && /@tauri-apps\/api|__TAURI__/.test(m.files[p])).map(([p]) => p);
  if (window.length) {
    const commands = new Map(); for (const p of rust) if (/\bcommand\b/.test(m.files[p])) for (const x of types.scan(p, '#\\[\\s*(?:tauri::)?command\\b([^\\]]*)\\]\\s*(?:#\\[[^\\]]*\\]\\s*)*(?:pub(?:\\([^)]*\\))?\\s+)?(?:async\\s+)?fn\\s+(\\w+)')) {
      if (!/^#\[\s*tauri::/.test(x[0]) && !types.has(p, /^tauri\b/)) continue; const id = fnAt(p, x.at[2][0], x[2]), name = (x[1].match(/\brename\s*=\s*"([^"]+)"/) || [])[1] || x[2]; if (id) commands.set(name, [...commands.get(name) || [], id]); }
    if (commands.size) for (const p of window) for (const x of types.scan(p, '\\binvoke(?:<[^()]*?>)?\\(\\s*(~)')) { const to = commands.get(x[2]); if (to) { x[1] = x[2]; link(p, x, 1, to[0], to.length > 1); } }
  }
  const names = new Map(); for (const p of rust) for (const x of types.scan(p, '(\\w+\\s+)?\\b([A-Z]\\w*[a-z]\\w*)\\s*=\\s*~')) if (!/^(const|static|type|let)\s/.test(x[1] || '') && /^[a-z][\w-]*(?:[.\/:][\w-]+)+$/.test(x[3])) names.set(x[3], [...names.get(x[3]) || [], x[2]]);
  for (const r of T.rows) if (r.text && !r.alone && /^[a-z][\w-]*(?:[.\/:][\w-]+)+$/.test(r.name)) { names.set(r.name, [...names.get(r.name) || [], r.name]); r.text = false; }
  if (!names.size) return; const wanted = new Set([...names.values()].flat()), rowed = new Set(), spots = new Map(); for (const [name, own] of names) if (own.length === 1) called.set(own[0], name);
  for (const r of T.rows) if (!r.alone && !r.text && wanted.has(r.name)) { rowed.add(r.name); spots.set(r.name, new Set([...spots.get(r.name) || [], r.path + ':' + r.line])); impls.set(r.name, new Set([...impls.get(r.name) || [], ...r.ids])); }
  for (const p of rust) for (const x of types.scan(p, '\\bimpl(?:<[^{};]*?>)?\\s+(?:\\w+::)*(\\w+)(?:<[^{};]*?>)?\\s+for\\s+(?:\\w+::)*(\\w+)[^{};]*(\\{)')) { if (!wanted.has(x[2]) || rowed.has(x[2]) || GIVEN.test(x[1])) continue; const mask = types.masked(p), a = x.at[3][0], b = types.closing(mask, a); for (const f of mask.slice(a, b).matchAll(/\bfn\s+(\w+)/g)) { const id = fnAt(p, a + f.index, f[1]); if (id) impls.set(x[2], new Set([...impls.get(x[2]) || [], id])); } }
  /* Where that name is handed to a function that sends things: one that comes to a socket or the like, or, where that cannot be seen, one that is called so. */
  const out = new Map(); for (const e of m.edges.values()) if (/^(calls|asks)$/.test(e.kind)) for (const s of e.sites) if (!s.guessed) { if (!out.has(e.from)) out.set(e.from, []); out.get(e.from).push({to: e.to, line: s.line, a: s.startCol, b: s.endCol}); }
  const text = (id, a, b) => { const n = m.ids.get(id); if (!n || !n.range || !types.files.has(n.path)) return ''; const own = m.ids.get(n.parent), l = types.masked(n.path).split('\n'), of = r => l.slice(r.startLine - 1, r.endLine).join('\n'); return a ? l.slice(a - 1, b).join('\n') : of(n.range) + (own && own.range && /class|interface/.test(own.kind) && own.path === n.path ? of({startLine: own.range.startLine, endLine: Math.min(own.range.endLine, n.range.startLine)}) : ''); };
  const known = new Map(), sends = id => { if (known.has(id)) return known.get(id); let row = [{id}], hit = false; const seen = new Set([id]); for (let i = 0; i < 6 && row.length && !hit; i++) { const next = []; for (const x of row) { if (WIRE.test(text(x.id, x.start, x.end))) { hit = true; break; } const n = m.ids.get(x.id); for (const l of [...(out.get(x.id) || []).filter(l => !x.start || l.line >= x.start && l.line <= x.end).map(l => ({id: l.to})), ...(n && n.filledBy || [])]) { const k = l.id + (l.start || ''); if (!seen.has(k)) { seen.add(k); next.push(l); } } } row = next; } known.set(id, hit); return hit; };
  const meets = (p, line, col, word) => { const from = m.leafAt(p, line), calls = (out.get(from) || []).filter(l => l.line === line && l.a <= col && l.b >= col + word.length); return calls.some(l => sends(l.to)) || ASKS.test(word); };
  const js = files.map(([p]) => p).filter(p => m.lang(p).family === 'js'), over = handed(m, js, (p, call, word) => { const f = fieldOf(call, 'function'), n = f.type === 'member_expression' ? fieldOf(f, 'property') : f; return !!word && meets(p, n.startPosition.row + 1, n.startPosition.column, word); });
  for (const [p] of files) for (const [name, own] of names) {
    const to = own.length === 1 && impls.get(own[0]), src = m.files[p]; if (!to || to.size !== 1 && !rowed.has(own[0]) || !src.includes(name)) continue; const mask = types.masked(p);
    for (let i = src.indexOf(name); i >= 0; i = src.indexOf(name, i + 1)) {
      if (mask[i] !== '\x01' || !/["'`]/.test(src[i - 1]) || src[i + name.length] !== src[i - 1] || !/[(,?:]\s*$/.test(mask.slice(Math.max(0, i - 80), i - 1))) continue;
      /* Back to the bracket it stands in. Inside an object or a list it is not handed over by itself. */
      let d = 0, j = i - 2; for (; j >= 0 && i - j < 2000; j--) { const c = mask[j]; if (/[)\]}]/.test(c)) d++; else if (/[(\[{]/.test(c)) { if (!d) break; d--; } } if (mask[j] !== '(') continue;
      const f = mask.slice(Math.max(0, j - 200), j).match(/([A-Za-z_]\w*)\s*(?:(?:::)?<[^()]*>)?\s*$/); if (!f || /^(if|while|for|match|switch|return|Some|Ok|Err|catch|await)$/.test(f[1])) continue;
      const start = Math.max(0, j - 200) + f.index, line = types.lineOf(p, start), col = start - (src.lastIndexOf('\n', start) + 1); if (!meets(p, line, col, f[1]) && !(m.lang(p).family === 'js' && over(p, j, i))) continue;
      const x = [name]; x.at = [[i, i + name.length]]; for (const id of to) link(p, x, 0, id, rowed.has(own[0]) && spots.get(own[0]).size > 1);
    }
  }
}
/* A helper such as request(url), through which the whole program sends its requests: where they go is known at the calls of that helper. */
function spread(types, R, t, srcOf, asks, src = srcOf(t), deep = 0) {
  const m = types.m, n = m.ids.get(t.node); if (!n || !/function|method/.test(n.kind) || deep > 2 || !src) return false; const names = paramsOf(R, m, n); if (!names.length) return false; let some = false, all = true;
  const words = new Set(src.match(/[A-Za-z_$][\w$]*/g)), around = R.around(t.node); if (!names.some(x => words.has(x) || new RegExp('=[^=;\\n][^;\\n]*\\b' + esc(x) + '\\b').test(around))) return false;
  if (!types.back) { types.back = new Map(); for (const e of m.edges.values()) if (e.kind === 'calls') { if (!types.back.has(e.to)) types.back.set(e.to, []); types.back.get(e.to).push(e); } }
  for (const e of types.back.get(t.node) || []) {
    const from = m.ids.get(e.from), f = from && types.files.get(from.path); if (!f || f.test || m.apart(from.path, n.path)) continue;
    for (const s of e.sites) {
      const text = m.files[from.path], at = types.lineOf(from.path, 0) && types.files.get(from.path).starts[s.line - 1] + s.endCol, o = text.slice(at, at + 200).search(/\(/); if (o < 0 || !/^\s*(<[^()]*>)?\s*$/.test(text.slice(at, at + o))) continue; const c = {path: from.path, node: e.from}, a = args(uncomment(text.slice(at + o + 1, shut(text, at + o)))), given = new Map(names.map((x, i) => [x, a[i] === undefined ? null : R.eval(a[i], c)]));
      let r = null; try { r = R.request(src, {path: n.path, node: t.node, given}); } catch {} if (!r || !has(r.address)) { all = false; continue; } const said = a.join(' ').match(/["'`](GET|POST|PUT|PATCH|DELETE)["'`]/), verb = r.verb || (said ? said[1] : /^(GET|POST|PUT|PATCH|DELETE)$/.test(t.op || '') ? t.op : /^(await\s+)?(window\.)?(fetch|axios|\$fetch|ofetch|ky|got)\b/.test(src.trim()) && !a.slice(1).some(x => /^[\w.]+$|\.\.\./.test(x)) ? 'GET' : null);
      const own = {node: e.from, line: s.line, end: s.line, type: 'request', system: t.system, unknown: t.unknown, op: verb, detail: null, col: [s.startCol, s.endCol]}; if (asks(own, verb, r.address, null)) { types.found.push(own); some = true; } else { const x = r.address.match(/^[a-z][\w+.-]*:\/\/([^\/?#]*)([^?#]*)/i); if (x && has(x[1])) { types.found.push({...own, system: x[1].replace(/^www\./, '').replace(/:\{\}$/, ''), unknown: false, detail: x[2] || null}); some = true; } else all = false; }
    }
  }
  if (some && all) types.found.splice(types.found.indexOf(t), 1); return some;
}
/* The names of what a function is given. */
function paramsOf(R, m, n) { const text = R.around(n.id), i = text.search(new RegExp('\\b' + esc(n.name) + '\\b[^(]*\\(')), o = i < 0 ? -1 : text.indexOf('(', i); if (o < 0) return []; return args(text.slice(o + 1, shut(text, o))).filter(x => !/^(self|this|cls)$/.test(x)).map(p => { const w = p.replace(/@\w+(\([^)]*\))?/g, '').replace(/^\{[^]*$/, '').split(/[=:?]/)[0].trim().split(/\s+/); return n.language === 'go' ? w[0] : w[w.length - 1].replace(/^\.{3}/, ''); }); }
/* The part of a service that stands for all of it: the class or file that starts it. */
function home(m, s) { const p = s.main; if (p && m.ids.has(p)) { const c = m.nodes.find(n => n.path === p && /class/.test(n.kind) && /@SpringBootApplication|SpringApplication|class \w*Application/.test(m.lines.get(p).slice(n.range.startLine - 1, n.range.endLine).join('\n'))); return c ? c.id : p; } if (s.dir && m.ids.has(s.dir)) return s.dir; return m.nodes.find(n => n.kind === 'file' && under(n.path, s.dir))?.id || '.'; }
/* Routes of a gateway that are written in code: a RouteLocator of Spring, the proxies of vite, next and express. */
function gatewayCode(types, R, s) {
  const m = types.m; for (const p of m.trees.keys()) {
    if (m.serviceOf(p) !== s || types.files.get(p).test) continue; const raw = m.files[p]; if (!/RouteLocator|proxy|rewrites|MapReverseProxy/.test(raw)) continue; const c = {path: p, node: null}, add = (i, r) => { const line = types.lineOf(p, i), l = m.lines.get(p)[line - 1]; s.routes.push({cut: null, add: '', ...r, line, a: Math.max(0, l.search(/\S/)), b: l.length}); };
    if (/RouteLocatorBuilder|RouteLocator\b/.test(raw)) { const id = m.nodes.find(n => n.path === p && /method|function/.test(n.kind) && /RouteLocator/.test(n.signature || '')); for (const x of raw.matchAll(/\.route\s*\(/g)) { const e = shut(raw, x.index + x[0].length - 1), b = uncomment(raw.slice(x.index, e + 1)), uri = b.match(/\.uri\(\s*([^]*?)\)\s*\)?$/), path = b.match(/\bpath\(\s*([^)]*)\)/); if (!uri || !path) continue; const to = R.eval(uri[1], c), r = {to: to || '', paths: args(path[1]).map(a => R.eval(a, c)).filter(Boolean)}, st = b.match(/stripPrefix\(\s*(\d+)/), rw = b.match(/rewritePath\(\s*("(?:[^"\\]|\\.)*")\s*,\s*("(?:[^"\\]|\\.)*")/), pp = b.match(/prefixPath\(\s*"([^"]*)"/); if (st) r.strip = +st[1]; if (rw) r.rewrite = [rw[1], rw[2]].map(q => q.slice(1, -1).replace(/\\\\/g, '\\')); if (pp) r.add = pp[1]; if (to && r.paths.length) add(x.index, r); } if (id && s.routes.length) s.home = id.id; }
    if (/(vite|vue|next|nuxt|webpack|rsbuild|astro)\.config\.\w+$/.test(p)) { for (const x of raw.matchAll(/["'`](\^?\/[\w\/-]*)["'`]\s*:\s*(?=\{|["'`]https?:|[A-Za-z_])/g)) { const v = take(raw, x.index + x[0].length), t = v[0] === '{' ? defsOf(v, 'target')[0] : v, to = t && R.eval(t, c), cutIt = /replace\(\s*\/\^\\?\/?[\w\\\/-]+\/\s*,\s*["'`]\/?["'`]/.test(v); if (to && /^https?:/.test(to)) add(x.index, {to, paths: [x[1].replace(/^\^/, '').replace(/\/$/, '') + '/**'], cut: cutIt ? x[1].replace(/^\^/, '').replace(/\/$/, '') : null}); }
      for (const x of raw.matchAll(/source\s*:\s*["'`]([^"'`]+)["'`]\s*,\s*destination\s*:\s*/g)) { const to = R.eval(take(raw, x.index + x[0].length), c), u = to && to.match(/^(https?:\/\/[^\/]+)(\/[^:*]*)?/), from = x[1].replace(/\/?:.*$/, ''); if (u) add(x.index, {to: u[1], paths: [from + '/**'], cut: from, add: (u[2] || '').replace(/\/$/, '')}); } }
    else for (const x of raw.matchAll(/\.use\(\s*["'`](\/[^"'`]*)["'`]\s*,\s*(?:createProxyMiddleware|proxy|httpProxy)\(/g)) { const v = raw.slice(x.index, shut(raw, x.index + 4) + 1), t = defsOf(v, 'target')[0], to = t ? R.eval(t, c) : null; if (to && /^https?:/.test(to)) add(x.index, {to, paths: [x[1].replace(/\/$/, '') + '/**'], cut: /pathRewrite/.test(v) ? x[1].replace(/\/$/, '') : null}); }
  }
}
/* What an interface with @GetExchange is made with, where the project turns it into a client. */
function proxyBase(types, R, name, path) { const m = types.m, s = m.serviceOf(path); for (const p of m.trees.keys()) { if (types.files.get(p).test || m.serviceOf(p) !== s) continue; const t = R.text(p), i = t.search(new RegExp('\\bcreate(?:Client)?\\(\\s*' + esc(name) + '(\\.|::)class')); if (i < 0) continue; const id = m.leafAt(p, types.lineOf(p, Math.max(0, m.files[p].indexOf(name + '.class', m.files[p].search(/\bcreate(Client)?\(/))))), near = R.around(id); for (const x of [near, t]) for (const b of x.matchAll(/baseUrl\(\s*/g)) { const v = R.eval(take(x, b.index + b[0].length), {path: p, node: x === near ? id : null}); if (has(v)) return v; } } return null; }
/* Endpoints that only stand in an OpenAPI file, from which the interface is generated: the method with the name of the operation answers them. */
function specs(types, layout, ends) {
  const m = types.m; for (const o of layout ? layout.specs : []) {
    const s = layout.services.find(s => s.dir === o.service), ops = new Map(o.ops.map(x => [x[2], x])), taken = new Set(ends.map(e => e.node)); if (!s) continue;
    for (const n of m.nodes) { if (!/method/.test(n.kind) || !ops.has(n.name) || taken.has(n.id) || m.serviceOf(n.path) !== s || types.files.get(n.path).test) continue; const c = m.ids.get(n.parent), head = c && c.range ? m.lines.get(c.path).slice(c.range.startLine - 1, n.range.startLine - 1).join('\n') : ''; if (!/@(Rest)?Controller\b/.test(head)) continue;
      const [verb, path] = ops.get(n.name), pre = (head.match(/@RequestMapping\(\s*(?:(?:value|path)\s*=\s*)?[{]?\s*"([^"]*)"/) || [])[1], route = pre !== undefined ? glue(glue(s.base || '', pre), path) : glue(o.base || s.base || '', path), l = m.lines.get(n.path); let line = n.range.startLine; for (let i = line; i <= n.range.endLine; i++) if (new RegExp('\\b' + esc(n.name) + '\\s*\\(').test(l[i - 1])) { line = i; break; }
      const full = route[0] === '/' ? route : '/' + route, t = {type: 'endpoint', node: n.id, line, end: line, method: verb, route: full, detail: verb + ' ' + full, entry: true, k: {own: true}}; types.found.push(t); ends.push({t, node: n.id, method: verb, route: full, s}); }
  }
}

/* -- messages: who sends to a topic or queue, and who reads from it. Also events inside one Spring program. -- */
function queues(types, R, place, spot, srcOf) {
  const m = types.m, sends = [], reads = [], binds = []; const bound = (svc, name) => { const v = value(svc, `spring.cloud.stream.bindings.${name}.destination`); return v; };
  for (const [p, f] of types.files) {
    if (f.test || !/^(java|kotlin)$/.test(f.lang)) continue; const raw = m.files[p], c = {path: p, node: null}, svc = R.svc(p), text = /BindingBuilder|@QueueBinding|publishEvent|EventListener|ApplicationListener|StreamListener|spring\.cloud|Consumer<|Supplier<|Function</.test(raw) ? raw : null; if (!text) continue; const nodeAt = i => m.leafAt(p, types.lineOf(p, i));
    for (const x of text.matchAll(/BindingBuilder\s*\.\s*bind\s*\(/g)) { const l = chain(uncomment(text.slice(x.index, x.index + 600))), g = n => { const q = l.find(q => q.name === n); return q && q.args !== null ? args(q.args)[0] : undefined; }, cc = {path: p, node: nodeAt(x.index)}, bean = a => { if (a === undefined) return null; const v = R.eval(a, cc); if (v !== null) return v; const id = a.replace(/\(\)$/, ''), q = raw.match(new RegExp('\\b' + esc(id) + '\\s*\\([^)]*\\)\\s*\\{\\s*return\\s+')); return q ? R.eval(take(raw, q.index + q[0].length), c) : null; }; binds.push({q: bean(g('bind')), ex: bean(g('to')), key: g('with') === undefined ? '#' : R.eval(g('with'), cc)}); }
    if (/publishEvent/.test(text) && /org\.springframework/.test(text)) for (const x of text.matchAll(/\bpublishEvent\s*\(/g)) { const e = shut(text, x.index + x[0].length - 1), a = text.slice(x.index + x[0].length, e).trim(), node = nodeAt(x.index), cls = (a.match(/^(?:new\s+)?([A-Z]\w*)\s*(?:<[^>]*>)?\s*\(/) || [])[1] || (R.around(node).match(new RegExp('\\b([A-Z]\\w*)(?:<[^>]*>)?\\s+' + esc(a) + '\\b')) || R.around(node).match(new RegExp('\\b' + esc(a) + '\\s*:\\s*([A-Z]\\w*)')) || [])[1]; if (cls) sends.push({node, event: cls, svc: m.serviceOf(p), line: types.lineOf(p, x.index), p, i: x.index, j: x.index + x[0].length - 1, path: p}); }
    for (const x of text.matchAll(/@(?:Transactional)?(?:Application)?(?:Module)?(?:EventListener|ModuleListener)\b(?:\s*\(([^)]*)\))?[^{;]*?\(\s*(?:final\s+|@\w+\s+)*(?:([A-Z]\w*)(?:<[^>]*>)?\s+\w+|\w+\s*:\s*([A-Z]\w*))?/g)) { const line = types.lineOf(p, x.index), node = m.leafAt(p, line), cls = x[2] || x[3] || ((x[1] || '').match(/([A-Z]\w*)(\.|::)class/) || [])[1]; if (cls && node) reads.push({node, event: cls, svc: m.serviceOf(p)}); }
    for (const x of text.matchAll(/ApplicationListener\s*<\s*([A-Z]\w*)[^{]*\{/g)) { const n = m.nodes.find(n => n.path === p && n.name === 'onApplicationEvent'); if (n) reads.push({node: n.id, event: x[1], svc: m.serviceOf(p)}); }
    if (svc !== NONE) { for (const x of text.matchAll(/@Bean\b[^{;]*?\b(Consumer|Function|Supplier)<[^{;]*?\b(\w+)\s*\(/g)) { const node = m.leafAt(p, types.lineOf(p, x.index)), i = x[1] !== 'Supplier' && bound(svc, x[2] + '-in-0'), o = x[1] !== 'Consumer' && bound(svc, x[2] + '-out-0'), line = types.lineOf(p, x.index + x[0].length), t = {node, line, end: line, type: 'queue', system: 'Message broker', entry: false}; if (i) { types.found.push({...t, op: 'handles', detail: i, chan: {to: i}}); } if (o) types.found.push({...t, op: 'sends', detail: o, chan: {to: o}}); }
      for (const x of text.matchAll(/@StreamListener\(\s*(?:(?:target|value)\s*=\s*)?([^),]+)/g)) { const n = R.eval(x[1], c) ?? x[1].split('.').pop().toLowerCase(), node = nodeAt(x.index), line = types.lineOf(p, x.index), to = bound(svc, n) || n; types.found.push({node, line, end: line, type: 'queue', system: 'Message broker', op: 'handles', detail: to, chan: {to}}); } }
  }
  for (const t of types.found) if (t.type === 'queue') {
    const p = m.ids.get(t.node).path, c = {path: p, node: t.node}, svc = R.svc(p); let ch = t.chan;
    if (!ch && t.span) try { ch = R.channel(srcOf(t), t, c); } catch {} else if (!ch && t.index !== undefined && /^(java|kotlin)$/.test(types.files.get(p).lang)) {
      const raw = m.files[p], o = raw.indexOf('(', t.index), a = o < 0 ? '' : uncomment(raw.slice(o + 1, shut(raw, o))); ch = {to: null, all: []}; const names = args(a), many = names.length > 1 || /^\w+\s*=(?!=)/.test(a), list = x => args(x.trim().replace(/^[{\[]([^]*)[}\]]$/, '$1')).map(y => R.eval(y.replace(/^@Queue\(\s*(?:(?:value|name)\s*=\s*)?([^,)]*)[^]*$/, '$1'), c)).filter(has);
      for (const x of names) { const k = x.match(/^(topics|queues|destination|value|topicPattern|queueNames|queuesToDeclare)\s*=(?!=)\s*([^]*)$/); if (k) ch.all.push(...list(k[2])); else if (!many || !/^\w+\s*=/.test(x)) ch.all.push(...list(x)); } for (const x of a.matchAll(/@QueueBinding\s*\(/g)) { const b = a.slice(x.index + x[0].length, shut(a, x.index + x[0].length - 1)), g = re => { const q = b.match(re); return q ? R.eval(q[1], c) : null; }, q = g(/@Queue\(\s*(?:(?:value|name)\s*=\s*)?("[^"]*"|[\w.]+)/), ex = g(/@Exchange\(\s*(?:(?:value|name)\s*=\s*)?("[^"]*"|[\w.]+)/), key = g(/\bkey\s*=\s*\{?\s*("[^"]*"|[\w.]+)/) || '#', n = q || ex + ' ' + key; ch.all = [n]; binds.push({q: n, ex, key}); }
      ch.to = ch.all[0] || null; }
    if (!ch) continue; if (/StreamBridge/.test(t.via || '') && ch.to) ch.to = bound(svc, ch.to) || ch.to; const e = {node: t.node, t, to: has(ch.to) && !/^\{\}$/.test(ch.to) ? ch.to : null, all: ch.all && ch.all.length ? ch.all : null, ex: has(ch.ex) ? ch.ex : null, system: t.system, svc: m.serviceOf(p)}; (t.op === 'handles' ? reads : sends).push(e); if (e.to || e.ex) t.detail = e.to ? (e.all && e.all.length > 1 ? e.all.join(', ') : e.to) : e.ex;
  }
  const like = (pattern, key) => pattern === '#' || pattern === key || new RegExp('^' + pattern.split('.').map(w => w === '*' ? '[^.]+' : w === '#' ? '.*' : esc(w)).join('\\.') + '$').test(key), kin = (a, b) => a === b || [a, b].includes('Message broker') || !a || !b;
  for (const s of sends) for (const r of reads) {
    if (s.node === r.node) continue; if (s.event) { if (s.event === r.event && s.svc === r.svc) { const line = s.line, start = s.i - (m.files[s.path].lastIndexOf('\n', s.i) + 1); place(s.node, r.node, 'sends', line, start, start + s.j - s.i, s.event, false); } continue; } if (r.event || !kin(s.system, r.system)) continue;
    const list = r.all || [r.to].filter(Boolean), hit = s.to && list.includes(s.to) && s.to || list.find(q => binds.some(b => b.q === q && b.ex && b.ex === s.ex && like(b.key || '#', s.to || ''))) || s.ex && !s.to && list.includes(s.ex) && s.ex; if (!hit) continue; const [a, b] = spot(s.t); place(s.node, r.node, 'sends', s.t.line, a, b, s.to || hit, false); s.t.to = [...new Set([...(s.t.to || []), r.node])]; }
}
module.exports = {connect, glue, fits, Reader};
