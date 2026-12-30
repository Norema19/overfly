
/* ---- What flows along a link, read from the code at the place where one part uses the other:
   what a call is given, and what its result goes into. ---- */
/* Text from one place on, with comments blanked out and string contents marked, so brackets can be counted. */
function sourceFrom(path, line, col, most = 40) {
  const all = rawSet(path), toks = rawLex(path); let text = '', mask = '';
  for (let i = line - 1; i < Math.min(all.length, line - 1 + most); i++) {
    const s = all[i], m = s.split(''); for (const [a, b, t] of toks[i] || []) if (t === 'c' || t === 's') for (let j = a; j < b; j++) m[j] = t === 'c' ? ' ' : '_';
    const from = i === line - 1 ? col : 0, raw = s.split('').map((c, j) => m[j] === ' ' ? ' ' : c); text += raw.slice(from).join('') + '\n'; mask += m.slice(from).join('') + '\n';
  }
  return {text, mask};
}
/* The parts between two brackets, split at the commas that belong to them. */
function between(text, mask, at) {
  const out = []; let depth = 0, from = at + 1; if (mask[at] !== '(') return null;
  for (let i = at; i < mask.length; i++) { const c = mask[i]; if (c === '|' && depth === 1 && /^\s*((async|move|static)\s+)*$/.test(mask.slice(from, i))) { const end = mask.indexOf('|', i + 1); if (end > 0) i = end; /* the inputs of a Rust closure, `|a, b|`, have commas of their own */ } else if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) { if (!--depth) { out.push(text.slice(from, i)); const own = out.filter(s => s.trim()); return {parts: own.map(s => s.replace(/\s+/g, ' ').trim()), raw: own, end: i + 1}; } } else if (c === ',' && depth === 1) { out.push(text.slice(from, i)); from = i + 1; } }
  return null;
}
const brief = s => /^((async|move|static)\s+)*(function\b|lambda\b|func\b|fn\b|\|[^|]*\||(\([^()]*\)|[\w$]+)\s*=>)/.test(s) ? 'a function' : s.length > 44 && /^[{[]/.test(s) ? s[0] + '…' + (s[0] === '{' ? '}' : ']') : s.length > 48 ? s.slice(0, 46) + '…' : s;
/* The same code as it is written, with the empty room before its lines taken off. A wire opens into this when `brief` left something out. */
const asWritten = s => { const l = s.trim().split('\n').map(x => x.trimEnd()), ind = Math.min(...l.slice(1).filter(Boolean).map(x => x.search(/\S/))); return l.map((x, i) => i ? x.slice(ind) : x).join('\n'); };
const unless = (said, raw) => said === raw.replace(/\s+/g, ' ').trim() ? '' : asWritten(raw);
/* With several functions of one name it is not certain which one is meant, so its input names are not used. */
const single = n => n && n.parent && n.parent.kids.filter(c => c.name === n.name && group(c) === 'function').length < 2 && (n.signature || '').includes(n.name) ? n : null;
const maker = n => group(n) === 'type' ? n.kids.find(c => group(c) === 'function' && (/^(__init__|constructor|init|initialize|__construct)$/.test(c.name) || c.name === n.name)) : n;
/* What a function says it gives back. */
function gives(n) {
  if (n.gives !== undefined) return n.gives; if (group(n) === 'type') return n.gives = 'a new ' + n.name; if (group(n) !== 'function') return n.gives = '';
  const s = (n.signature || '').replace(/\s+/g, ' '), i = s.search(new RegExp('(^|[^\\w$])' + n.name.replace(/[^\w]/g, '\\$&') + '\\s*[(<]')), j = s.indexOf('(', i < 0 ? 0 : i), p = j < 0 ? null : between(s, s, j); let r = '';
  if (p) {
    const after = s.slice(p.end), L = n.language;
    if (/^(java|csharp|c|cpp)$/.test(L)) { r = s.slice(0, i + 1).replace(/@\w+(\([^)]*\))?/g, '').replace(/\b(public|private|protected|internal|static|final|abstract|virtual|override|sealed|async|synchronized|native|default|extern|inline|const|constexpr|unsafe|partial|new|explicit|friend)\b/g, '').replace(/^\s*<[^>]*>/, '').replace(/[\w:]+::\s*$/, '').trim(); r = (r.match(/[\w.$:]+(?:<[^()]*>)?[\[\]?*& ]*$/) || [''])[0].trim(); }
    else if (L === 'go') r = after.replace(/\{.*/, ''); else { const m = after.match(/^\s*(?:->|:)\s*([^#{=]+)/); r = m ? m[1] : ''; if (L === 'python') r = r.replace(/:.*$/, ''); r = r.replace(/\bwhere\b.*/, ''); }
  }
  r = r.replace(/[;{]\s*$/, '').replace(/^['"]|['"]$/g, '').trim(); return n.gives = /^(void|None|Unit|undefined|\(\)|never|Void)?$/.test(r) ? '' : r;
}
/* What the code of a function hands back, read from its return lines. Functions written inside it have their own. Empty when the
   code does not say it, 'nothing' when it has a body and gives nothing back. */
const NOVOID = /^(python|javascript|typescript|tsx|php)$/, CONTROL = /^\s*(else\b|if|for|foreach|while|switch|catch|try|do|synchronized|using|lock|with|match|guard|unless|elseif)\b/;
function hands(n) {
  if (n.hands !== undefined) return n.hands; if (group(n) !== 'function' || !n.range) return n.hands = ''; const L = n.language, {text, mask} = sourceFrom(n.path, n.range.startLine, 0, Math.min(400, n.range.endLine - n.range.startLine + 1)), found = [], full = new Map(), keep = (said, raw) => { const all = unless(said, raw); if (said && all) full.set(said, [...new Set([...(full.get(said) || []), all])]); return said; };
  /* From one place to the end of the expression that starts there. */
  const take = at => { let i = at, depth = 0; for (; i < mask.length; i++) { const c = mask[i]; if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) { if (--depth < 0) break; } else if (!depth && (c === ';' || c === ',' && L !== 'python' && L !== 'go' || c === '\n' && (L === 'python' || !/^\s*(\.|\?|:|&&|\|\||[+*\/-]\s)/.test(mask.slice(i + 1, i + 200))))) break; }
    let a = at, b = i; const trim = () => { while (a < b && /\s/.test(mask[a]) && /\s/.test(text[a])) a++; while (b > a && /\s/.test(text[b - 1])) b--; }; trim(); while (mask[a] === '(' && (between(text, mask, a) || {}).end === b) { a++; b--; trim(); }
    const t = text.slice(a, b).replace(/\s+/g, ' '), tag = /^(javascript|typescript|tsx)$/.test(L) && t.match(/^<([\w.]*)/); if (tag) return keep('<' + tag[1] + '>…', text.slice(a, b)); if (t.length < 45 || t[0] !== '{' || t[t.length - 1] !== '}') return keep(brief(t), text.slice(a, b));
    /* Of a long record the names of its fields say most. */
    const own = between('(' + text.slice(a + 1, b - 1) + ')', '(' + mask.slice(a + 1, b - 1) + ')', 0), keys = own && own.parts.map(k => (k.match(/^['"]?([\w$ -]+)['"]?\s*(?=:|$)/) || [])[1]); return keep(keys && keys.length && keys.every(Boolean) && !/\sfor\s/.test(own.parts[0]) ? '{' + keys.join(', ') + '}' : brief(t), text.slice(a, b)); };
  if (L === 'ruby') return n.hands = '';       /* the last line counts there, whatever it is */
  if (L === 'python') {
    let at = 0, own = -1, skip = -1, round = 0; if (/\byield\b/.test(mask)) return n.hands = '';
    for (const line of mask.split('\n')) {
      const ind = line.search(/\S/), in2 = round > 0; for (const c of line) if ('([{'.includes(c)) round++; else if (')]}'.includes(c)) round--;
      if (ind >= 0 && !in2) { if (skip >= 0 && ind <= skip) skip = -1; if (skip < 0) { if (/^\s*(async\s+)?(def|class)\b/.test(line)) { if (own < 0) own = ind; else skip = ind; } const m = skip < 0 && line.match(/(^|[:;])\s*return\b/); if (m) found.push(take(at + m.index + m[0].length)); } } at += line.length + 1;
    }
    if (!found.length && /(:\s*|\n\s*)(\.\.\.|raise NotImplementedError\b[^\n]*)\s*$/.test(mask)) return n.hands = '';
  } else {
    const stack = [], word = /\breturn\b|=>|[(){}\[\]]/g; let m, body = false;
    while ((m = word.exec(mask))) {
      const c = m[0], i = m.index;
      if (c === 'return') { if (!stack.includes('f')) found.push(take(i + 6)); }
      else if (c === '=>') { if (!stack.length && !body && NOVOID.test(L) && !/^\s*\{/.test(mask.slice(i + 2))) { found.push(take(i + 2)); body = true; break; } }
      else if (')]}'.includes(c)) stack.pop(); else if (c !== '{') stack.push(c);
      else { const say = mask.slice(Math.max(0, i - 400), i).match(/[^;{}]*$/)[0]; if (!stack.length) body = true; stack.push(stack.length && !CONTROL.test(say) && (/(=>|->)\s*$|\b(function|func|fn|fun)\b/.test(say) || /\]\s*\([^()]*\)\s*(mutable\s*)?$/.test(say) || /^[\s\w$]*[\w$]+\s*\([^()]*\)\s*$/.test(say)) ? 'f' : c); }
    }
    if (!body) return n.hands = /\b(void|Unit|Void)\b/.test(mask) ? 'nothing' : ''; const top = mask.slice(0, mask.indexOf('{'));
    if (!found.some(Boolean) && !NOVOID.test(L) && !/\b(void|Unit|Void)\b/.test(top) && (!/^(go|rust|swift|kotlin)$/.test(L) || /->/.test(top))) return n.hands = '';
  }
  const all = [...new Set(found.filter(Boolean))], last = all[all.length - 1]; if (!all.length) return n.hands = 'nothing'; const few = all.length === 2 && all.join('').length < 40;
  /* What was left out: code that was shortened, and the other answers. */
  if (all.some(s => full.has(s)) || all.length > 1 && !few) n.handsAll = all.flatMap(s => full.get(s) || [s]).join('\nor\n');
  if (all.length === 1) return n.hands = last;
  return n.hands = few ? all.join(' or ') : last + ', or …';
}
/* What a call gets back, for its label: where the answer is kept and what it is. */
function returned(r) {
  const to = r.e.b; if (isXml(r.e.a)) return r.back; if (/^thrown/.test(r.use || '')) return r.use; if (maker(to) === to && to.parent && group(to.parent) === 'type' && maker(to.parent) === to) return r.into ? r.into + ': ' + to.parent.name : 'a new ' + to.parent.name;
  /* A Java record is read with a call too, and that makes no new one. */
  const read = r.name.split('.').pop(); if (to.language === 'java' && group(to) === 'type' && /^[a-z]\w*$/.test(read)) { const m = (to.signature || '').match(new RegExp('([\\w.$]+(?:<[^()]*>)?(?:\\[\\])?)\\s+' + read + '\\s*[,)]')), of = m ? m[1] : ''; return r.into && of ? r.into + ': ' + of : r.into || of; }
  const type = gives(to), own = type ? '' : hands(to); if (!r.into) return type || own; return type || !own || own === 'nothing' || own === r.into ? r.back : r.into + ': ' + own;
}
function reading(e, site) {
  if (site.read) return site.read; const to = e.b, path = e.a.path, r = {e, site, kind: e.kind, line: site.line, sure: e.sure && !site.guessed, name: e.kind === 'calls' && rawSet(path)[site.line - 1]?.slice(site.startCol, site.endCol) || to.name, sends: null, back: '', into: ''};
  if (chartReading(e, site, r)) return site.read = r;      /* parts of Salesforce, see chart.js */
  if (e.kind === 'calls') {
    const {text, mask} = sourceFrom(path, site.line, site.endCol), open = mask.match(/^\s*(::)?(<[^()]*?>|\[[^\[\]()]*\](?=\())?[!?.]*\s*(?=\()/), got = open && between(text, mask, open[0].length), rest = got ? mask.slice(got.end) : mask;
    /* Something else happens to the result first: a field is read, a method called on it, a sum made. */
    const whole = /^\s*:[ \t]*(?:\n|$)/.test(rest) && e.a.language === 'python' || /^[!? \t]*(?:$|[;,)\]}{]|(?:if|unless|catch|as|else|or|and|rescue|do)\b|\n(?!\s*(?:[?&]?\.|->|::|[+*\/%|&?:-]|\[)))/.test(rest);
    if (got) {
      const m = single(maker(to)), s = m ? inputs(m) : '', want = s[0] === '(' ? s.slice(1, -1).split(', ') : []; if (got.parts.length > want.length) want.length = 0; let open = true;
      r.whole = got.parts.map((a, i) => { const named = /^[\w$]+\s*(=(?![=>])|:(?!:))\s*/, v = a.replace(named, ''); return unless(brief(v), v === a ? got.raw[i] : got.raw[i].trim().replace(named, '')); });
      r.sends = got.parts.map((a, i) => { if (/^[\w$]+\s*(=(?![=>])|:(?!:))/.test(a)) { open = false; return a.replace(/^([\w$]+)\s*[=:]\s*/, '$1: ').replace(/^([\w$]+): (.*)$/, (_, k, v) => k === v ? k : k + ': ' + brief(v)); } const p = want[i]; if (!p || !/^[\w$]+$/.test(p)) open = false; a = brief(a); return !open || p === a || a.endsWith('.' + p) || /^[*.&]/.test(a) ? a : p + ': ' + a; });
    }
    const line = rawSet(path)[site.line - 1] || '', before = line.slice(0, site.startCol).replace(/(?:(?:await|new|try[!?]?|yield|from)\s+|[&*!](?!=))*(?:[\w$]+(?:\([^()]*\)|\[[^\[\]]*\])?[!?]?(?:\?\.|\.|::|->))*$/, ''), type = gives(to);
    const set = before.match(/(\([^()=]*\)|\{[^{}=]*\}|\[[^\[\]=]*\]|[\w$.]+(?:\[[^\[\]]*\])?(?:\s*,\s*[\w$.]+)*)\s*(?::\s*[^=()]+?)?\s*(?::=|\|\|=|\?\?=|(?<![=!<>+\-*\/|&%?])=)\s*[\[(]?$/), defines = /\b(fun|def|func|fn|function)\b/.test(before);
    if (set && whole && !defines && !/^\s*[,)]/.test(rest)) r.into = set[1].replace(/\s+/g, ' ').replace(/^\((.*)\)$/, '$1'); const alone = !before.trim();
    r.back = r.into ? r.into + (type && type.replace(/^a new /, '') !== r.into ? ': ' + type : '') : alone ? '' : type;
    r.use = r.into || !got || alone && whole ? '' : /\b(throw|raise)\s*$/.test(before) ? 'thrown as an error' : !whole ? 'then used right there' : /\breturn\s*\(?$/.test(before) || defines ? 'handed on as its own result' : /\b(if|elif|while|unless|until)\b/.test(before) ? 'used to decide' : /\b(in|of)\s*$/.test(before) ? 'gone through one by one' : /[(,:]\s*$/.test(before) ? 'passed straight on' : ''; if (r.use[0] === 't' && r.use[2] === 'r') r.back = '';
  } else if (e.kind === 'references' && to.kind === 'variable') {
    /* Setting a value sends it there; anything else reads it. */
    const {text, mask} = sourceFrom(path, site.line, site.endCol, 12), eq = mask.match(/^\s*(?:\[[^\]]*\]\s*)?(?::\s*[^=()\n]+)?([+\-*\/|&?%.]{0,2}|:)=(?![=>~])\s*/);
    if (eq) { let depth = 0, k = eq[0].length; for (; k < mask.length; k++) { const c = mask[k]; if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) { if (!depth--) break; } else if (!depth && (c === '\n' || c === ';' || c === ',')) break; } const raw = text.slice(eq[0].length, k); r.sets = brief(raw.replace(/\s+/g, ' ').trim()); r.whole = [unless(r.sets, raw)]; r.op = (eq[1] === ':' ? '' : eq[1]) + '='; }
    else r.back = (to.signature && to.signature.length > to.name.length ? to.signature.replace(/\s+/g, ' ') : to.name).replace(/^(self|this|cls)\./, '').replace(/^([\w$]+) = \1$/, '$1');
  } else r.back = e.kind === 'extends' ? 'everything in ' + to.name : to.name;
  return site.read = r;
}
/* The two ends of a trip, by name. Code outside any function goes by the name of its file or type. */
function endsOf(a, b) {
  const up = (n, all) => { while (n.kind === 'block' && n.parent && (all || /^(Imports|Definition)$/.test(n.name))) n = n.parent; return n; }, name = n => isSys(n) && n.mono ? n.name + ' ' + n.sub : exactName(n);
  a = up(a, true); b = up(b); const p = name(a), q = name(b); if (p !== q || a === b) return [p, q];
  const far = n => n.path ? n.kind === 'file' ? n.path.split('/').slice(-2).join('/') : p + ' in ' + n.path.split('/').pop() : p; return [far(a), far(b)];
}
/* The trips along one wire. A trip is one place in the code. A call goes once, from the caller to what it calls, and its label has both
   what goes in and what comes out. Data that is only read travels to its reader. */
let budget = 0;                                    /* until when this frame may go on reading code */
const MOST = 400;
function trips(it, t, m) {
  const all = it.flows ||= new Map(); let f = all.get(t);
  if (!f) { f = {list: [], legs: 0, trips: [], todo: [], next: 0, total: 0}; all.set(t, f); for (const dir of [0, 1]) for (const e of m.edges[dir]) for (const s of e.sites || []) { f.total++; if (f.todo.length < MOST) f.todo.push([e, s, dir]); } }
  if (f.todo) allRead(f, budget); return f;
}
/* Reads a few places at a time, so a link with hundreds of them never stops the picture. */
function allRead(f, until = Infinity) {
  if (!f.todo) return f; while (f.next < f.todo.length) { if (performance.now() > until) return f; const [e, s, dir] = f.todo[f.next++]; f.list.push({...reading(e, s), dir}); }
  f.todo = null; const seen = new Set();
  const rank = r => (r.kind === 'imports' ? 50 : r.kind === 'calls' ? 0 : r.kind === 'extends' ? 20 : r.e.b.kind === 'variable' ? 30 : 40) - (r.sends && r.sends.length ? 4 : 0) - (r.back ? 2 : 0) + (r.sure ? 0 : 1);
  f.list.sort((a, b) => rank(a) - rank(b) || a.line - b.line);
  for (const r of f.list) {
    const whole = r.name + (r.sends ? '(' + r.sends.join(', ') + ')' : r.kind === 'calls' ? '()' : ''), there = endsOf(r.e.a, r.e.b), back = [there[1], there[0]], key = [whole, r.leg || '', r.back, r.sets ?? '', r.kind === 'calls' ? returned(r) : '', r.dir, ...there].join(' '); if (seen.has(key) || f.legs > 23) continue; seen.add(key);
    /* An import only says that a name is known, so it is shown when there is nothing better. */
    if (r.kind === 'imports' && f.legs) continue; const legs = [];
    if (r.sets !== undefined) legs.push({text: 'sets ' + r.name + ' ' + r.op + ' ' + r.sets, ends: there, out: !r.dir, sure: r.sure});
    if (r.leg) legs.push({text: r.leg, ends: there, out: !r.dir, sure: r.sure}); if (r.kind === 'calls') { const gets = returned(r); legs.push({text: whole + ' ' + gets, rows: [...(r.sends ? [['in', r.sends.length ? r.sends : ['nothing']]] : []), ...(gets ? [['out', [gets]]] : [])], ends: there, out: !r.dir, sure: r.sure}); } else if (r.back) legs.push({text: r.back, ends: back, out: !!r.dir, back: true, sure: r.sure});
    if (legs.length) { f.legs += legs.length; f.trips.push({legs, late: r.kind === 'imports', out: !r.dir, path: r.e.a.path || '', line: r.line}); }
  }
  return f;
}

/* A dot does not rush past: it comes in, stands still on its wire for as long as its words take to read, and goes on.
   Pointing at the wire holds it there. */
const RIDE = 1000, STOPS = .6, readFor = leg => clamp(1000 + 45 * (leg.text + leg.ends.join('').slice(0, 30)).length, 1800, 5400);
/* The wires of a part take turns, so that there is only one label to read at a time: while one dot leaves, the next one sets out. First comes who uses the part, then what it uses, in the order of the code; an import, which only says that a name is known, comes last. When every wire has had
   its turn, each goes again with its next place. `all` has the wires on the screen: {flow, on: pointed at, seen: its dot can be read}. */
const AT_ONCE = 2; let turns = null;
const sooner = (a, b) => !!a.late - !!b.late || a.out - b.out || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0) || a.line - b.line;
function takeTurns(it, all) {
  if (!turns || turns.it !== it) turns = {it, went: new Map(), riding: [], since: now, tick: now}; const T = turns, gone = now - T.tick, dt = gone > 400 ? 16 : gone, on = all.find(w => w.on && w.flow.trips.length); T.tick = now;
  const read = r => RIDE + readFor(r.trip.legs[r.leg]), next = f => f.trips[(T.went.get(f) || 0) % f.trips.length], start = f => { T.riding.push({flow: f, trip: next(f), leg: 0, clock: 0}); T.went.set(f, (T.went.get(f) || 0) + 1); };
  T.riding = T.riding.filter(r => {
    const w = all.find(w => w.flow === r.flow); if (!w) return false; const stands = r.clock >= RIDE && r.clock < read(r);
    /* The wire you point at has the word: its dot waits for you, and the others leave. A label that has no room yet is not being read. */
    if (on && w !== on) { r.leaves = true; if (r.clock < RIDE) return false; r.clock = Math.max(r.clock, read(r)); } else if (stands && (w.on || r.waits && w.seen)) return true;
    r.clock += dt; if (r.clock < read(r) + RIDE) return true; r.clock = 0; return !r.leaves && ++r.leg < r.trip.legs.length;
  });
  if (on) { if (!T.riding.some(r => r.flow === on.flow)) start(on.flow); return T.riding; }
  /* The next one sets out when the one before has been read. Until the code of all wires has been read, the first is not known. */
  if (T.riding.length >= AT_ONCE || T.riding.some(r => !r.leg && r.clock < read(r)) || now - T.since < 1500 && all.some(w => w.flow.todo)) return T.riding;
  const free = all.filter(w => w.seen && !w.flow.todo && w.flow.trips.length); if (!free.length) return T.riding;
  /* A wire that has just come into view does not catch up on the turns it missed. */
  const known = all.filter(w => T.went.has(w.flow)).map(w => T.went.get(w.flow)), least = known.length ? Math.min(...known) : 0; for (const w of free) if (!T.went.has(w.flow)) T.went.set(w.flow, least);
  const best = free.filter(w => !T.riding.some(r => r.flow === w.flow)).sort((a, b) => T.went.get(a.flow) - T.went.get(b.flow) || sooner(next(a.flow), next(b.flow)))[0]; if (best) start(best.flow); return T.riding;
}
/* Where a dot is on its wire, from 0 at the part to 1 at the other end, and how clearly it shows. */
function ride(r) {
  const leg = r.trip.legs[r.leg], c = r.clock, rest = readFor(leg), stop = leg.out ? STOPS : 1 - STOPS, t = calm.matches ? stop : c < RIDE ? stop * ease(0, 1, c / RIDE) : c < RIDE + rest ? stop : lerp(stop, 1, ease(0, 1, (c - RIDE - rest) / RIDE));
  return {leg, t: leg.out ? t : 1 - t, fade: ease(0, .3, c / RIDE) * (1 - ease(.75, 1, (c - RIDE - rest) / RIDE))};
}

/* The label of a dot: where it comes from and where it goes, and under that what it carries. A call has a row for what goes in, two when
   there is much of it, and a row for what comes out. */
const WORD = 27;                                   /* room for the words "in" and "out" */
function labelOf(ends, text, most, io) {
  const px = 10.5, gap = 22, half = (most - 14 - gap) / 2, wide2 = ends.map(e => textW(e, CODE) * px), names = ends.map((e, i) => clipMid(e, CODE, px, Math.max(half, most - 14 - gap - wide2[1 - i]))), w0 = textW(names[0], CODE) * px, rows = [];
  if (io) for (const [word, parts] of io) {
    const free = most - 14 - WORD, fits = s => textW(s, CODE) * 11.5 <= free; let n = parts.length; while (n > 1 && !fits(parts.slice(0, n).join(', ') + (n < parts.length ? ',' : ''))) n--;
    rows.push({word, s: clip(parts.slice(0, n).join(', ') + (n < parts.length ? ',' : ''), CODE, 11.5, free)}); if (n < parts.length) rows.push({word: '', s: clip(parts.slice(n).join(', '), CODE, 11.5, free), of: word});
  } else if (text && text !== ends[0] && text !== ends[1]) rows.push({s: clip(text, CODE, 11.5, most - 14)});
  return {names, w0, rows, s: rows.map(r => r.s).join(), w: Math.max(w0 + gap + textW(names[1], CODE) * px, ...rows.map(r => textW(r.s, CODE) * 11.5 + (io ? WORD : 0))) + 14, h: 20 + rows.length * 15};
}
const meet = (q, t) => t.x < q.x + q.w + 4 && t.x + t.w + 4 > q.x && t.y < q.y + q.h + 3 && t.y + t.h + 3 > q.y;
/* The nearest place beside a card for something that would stand on it, or null when the screen has none. `it` keeps to its way out. */
function beside(it, q, main, m) {
  if (!main || !meet(main, q)) return q; const x1 = Math.max(m.l, W - m.r - q.w), y0 = m.t - 8, y1 = H - m.b - q.h;
  const best = [[q.x, main.y - q.h - 5], [q.x, main.y + main.h + 5], [main.x - q.w - 6, q.y], [main.x + main.w + 6, q.y]].map(([x, y], i) => ({x, y, i, far: Math.abs(x - q.x) + Math.abs(y - q.y) - (it.exit === i ? 24 : 0)})).filter(c => c.x >= m.l - 1 && c.x <= x1 + 1 && c.y >= y0 - 1 && c.y <= y1 + 1).sort((a, b) => a.far - b.far)[0];
  return best ? {...q, x: best.x, y: best.y, exit: best.i} : null;
}
/* A label never stands on `main`, the card you are reading. Else it keeps its side of the dot while it can, and slides to another one
   where it would stand on another card, on another label or far from its dot.
   `it` remembers this between frames; [rx, ry] is where the dot is going to stand still. */
function placeLabel(it, L, x, y, rx, ry, cards, others, main = null) {
  const m = room(), put4 = (dx, dy, x, y) => ({x: clamp(x + dx, m.l, Math.max(m.l, W - m.r - L.w)), y: clamp(y + dy, m.t - 8, H - m.b - L.h), w: L.w, h: L.h}), off = i => [i & 1 ? -9 - L.w : 9, i & 2 ? 8 : -7 - L.h], clash = q => !q || others.some(t => meet(q, t));
  const side = it.side || 0, cost = i => { const p = put4(...off(i), rx, ry), q = beside(it, p, main, m); return !q ? 1e4 : Math.hypot(q.x - p.x, q.y - p.y) + (cards.some(t => t !== main && meet(q, t)) ? 40 : 0) + (rx > q.x && rx < q.x + q.w && ry > q.y && ry < q.y + q.h ? 40 : 0) + (i === side ? 0 : 6 + i); };
  const sides = [0, 1, 2, 3].filter(i => !clash(beside(it, put4(...off(i), x, y), main, m))).map(i => [cost(i), i]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  /* Not back and forth: it stays a moment on a side before it leaves it only for a better one. */
  const to = sides[0] ?? side; if (to !== side && (!sides.includes(side) || !(now - it.moved < 1200))) { it.side = to; it.moved = now; } else it.side = side; const p = put4(...off(it.side), x, y), out = beside(it, p, main, m), aim = out || p, dx = aim.x - x, dy = aim.y - y, same = it.placed >= turn - 2 && it.label === L.names.join() + L.s && !calm.matches, go = same ? Math.min(1, step / 90) : 1; it.dx = go < 1 ? lerp(it.dx, dx, go) : dx; it.dy = go < 1 ? lerp(it.dy, dy, go) : dy; it.placed = turn; it.label = L.names.join() + L.s; it.exit = aim.exit;
  const at = put4(it.dx, it.dy, x, y), q = beside(it, at, main, m), end = q || at; return {q: end, free: !clash(q), fits: !!q, veil: settle(it, 'veil', cards.some(t => meet({x: end.x + 4, y: end.y + 3, w: end.w - 8, h: end.h - 6}, t)) ? 1 : 0, 200)};
}
/* Over a card the label turns see-through, so that both can still be read. */
function drawLabel(L, q, v, veil, {edge, ink, sure = true}) {
  const a = v * lerp(1, .9, veil); g.globalAlpha = v * lerp(.94, .76, veil); g.fillStyle = P.bg; g.fillRect(q.x, q.y, L.w, L.h); g.globalAlpha = a * lerp(1, .6, veil); g.strokeStyle = edge; g.lineWidth = 1; g.setLineDash(sure ? [] : [3, 3]); g.strokeRect(q.x, q.y, L.w, L.h); g.setLineDash([]);
  const x = q.x + 7, y = q.y + 10.5, ax = x + L.w0 + 5; g.globalAlpha = a; g.fillStyle = P.soft; put(L.names[0], x, y, 10.5, CODE); put(L.names[1], x + L.w0 + 22, y, 10.5, CODE); g.strokeStyle = g.fillStyle = edge; g.beginPath(); g.moveTo(ax, y); g.lineTo(ax + 8, y); g.stroke(); g.beginPath(); g.moveTo(ax + 12, y); g.lineTo(ax + 6.5, y - 3); g.lineTo(ax + 6.5, y + 3); g.fill();
  L.rows.forEach((r, i) => { const at = y + 14.5 + i * 15, out = r.word === 'out'; if (r.word) { g.fillStyle = out ? P.back : P.soft; put(r.word, x, at, 10.5, CODE); } g.fillStyle = out ? P.back : ink; put(r.s, x + (r.word === undefined ? 0 : WORD), at, 11.5, CODE); });
}

let wires = [], overWire = null, letGo = 0;
function wireAt(x, y) {
  let best = null, bd = 8; for (const w of wires) for (let i = 1; i < w.pts.length; i++) { const [ax, ay] = w.pts[i - 1], [bx, by] = w.pts[i], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(ax + dx * t - x, ay + dy * t - y); if (d < bd) { bd = d; best = w; } }
  return best;
}
const says = r => CROSSES.has(r.kind) ? r.leg + ' → ' + title(r.e.b) : r.kind === 'calls' ? r.name + '(' + (r.sends ? r.sends.join(', ') : '…') + ')' : r.kind === 'extends' ? 'extends ' + r.name : r.kind === 'imports' ? 'imports ' + r.name : r.sets !== undefined ? 'sets ' + r.name + ' ' + r.op + ' ' + r.sets : 'uses ' + (r.e.b.kind === 'variable' ? r.back : r.name);
const answer = r => r.kind !== 'calls' ? '' : r.back ? 'gets back ' + r.back + (r.use ? ', ' + r.use : '') : r.use || '';
const spotOf = r => (r.e.a.kind === 'block' ? '' : title(r.e.a) + ', ') + r.e.a.path + ' line ' + r.line + (r.sure ? '' : ', best guess');
/* Pointing at a link: the first few things that pass along it. */
function wireTip(w, x, y) {
  if (w.flow.sys) { sysTip(w.flow.sys); return tipAt(x, y); }
  const t = $('tip'), n = allRead(w.flow).total; t.textContent = ''; t.className = 'wire'; t.append(el('b', {textContent: w.from.name + ' and ' + w.to.name + (w.all && w.all.length > 1 ? ', and ' + words(w.all.length - 1, 'other line') : '')}));
  const real = w.flow.list.filter(r => r.kind !== 'imports'), some = (real.length ? real : w.flow.list).slice(0, 2); for (const r of some) { const a = answer(r); t.append(el('div', {className: 'pass'}, el('code', {textContent: says(r)}), ...(a ? [el('em', {textContent: a})] : []), el('span', {textContent: spotOf(r)}))); }
  t.append(el('span', {textContent: n > some.length ? words(n, 'place') + '. Zoom in to look inside, click for the list' : 'Zoom in to look inside, click for the list'})); tipAt(x, y);
}
function tipAt(x, y) { const t = $('tip'); t.hidden = false; t.style.left = clamp(x + 16, 8, W - t.offsetWidth - 10) + 'px'; t.style.top = (y + 20 + t.offsetHeight > H - foot() - 6 ? Math.max(8, y - t.offsetHeight - 14) : y + 20) + 'px'; }
/* Clicking a link: every place, with what goes in and what comes back. */
function showFlow(w) {
  if (w.flow.sys) return choose(w.flow.sys.tile);
  const it = w.from, t = w.to, n = allRead(w.flow).total; sel = it; const {top, body} = head(it, title(it) + ' and ' + title(t), '', n > w.flow.list.length ? 'First ' + w.flow.list.length + ' of ' + words(n, 'place') : words(n, 'place')); top.querySelector('b').textContent = 'Flow';
  top.append(el('div', {className: 'acts'}, el('button', {textContent: 'Go to ' + it.name, onclick: () => go(it)}), el('button', {textContent: 'Go to ' + t.name, onclick: () => go(t)})));
  for (const dir of [0, 1]) {
    const list = w.flow.list.filter(r => r.dir === dir); if (!list.length) continue; const [a, b] = dir ? [t, it] : [it, t];
    const add = r => { const s = answer(r), k = el('button', {className: 'row flow' + (it.hub ? ' hub' : ''), onclick: () => go(r.e.a, r.line)}, el('code', {textContent: says(r)}), ...(s ? [el('em', {textContent: s})] : []), el('span', {textContent: spotOf(r)})); return k; };
    const slot = el('div', {className: 'rows'}); slot.append(...list.slice(0, 10).map(add)); const s = part(body, a.name + ' uses ' + b.name, String(list.length), slot);
    if (list.length > 10) s.append(el('button', {className: 'more', textContent: 'Show ' + (list.length - 10) + ' more', onclick: e => { slot.append(...list.slice(10).map(add)); e.target.remove(); }}));
  }
  dirty();
}
