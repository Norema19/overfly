
/* ---- Two runs side by side. Both are laid along one line of time: what they did alike stands above each other,
        what only one of them did leaves a gap in the other. A place where they take different ways is a split. ---- */
const PAIR_CSS = `

#rcmp[hidden],#rpair[hidden]{display:none}#dock.two #rcmd,#dock.two #rgo,#dock.two #rcmp,#dock.two #rmode,#dock.two #rfail{display:none}#dock.two.tall #rtl{height:142px}
#rpair{display:flex;align-items:center;gap:5px;flex:1 0 auto!important}.say.short #rpair .who>span,.say.short #rpair .gap{display:none}.say.short #rpair .who{padding:0}.say.short #rpair{margin-left:auto;flex:none!important}#rpair .who{display:flex;align-items:center;gap:7px;flex:none;max-width:240px;padding:0 9px 0 0;border-color:var(--c)!important;color:var(--ink)!important}
#rpair .who span{overflow:hidden;text-overflow:ellipsis;font:12px var(--mono)}.ab{display:inline-grid;place-items:center;flex:none;width:20px;height:20px;background:var(--c);color:var(--on);font:600 12px var(--mono);font-style:normal}#rpair .who .ab{height:25px;width:22px}
.val{display:inline-block;background:var(--c);color:var(--on)!important;font:500 12px/1.4 var(--mono);font-style:normal;padding:0 6px;margin:1px 0 1px 4px;overflow-wrap:anywhere;max-width:100%}
.sa{--c:var(--hue)}.sb{--c:var(--other)}#rcard .verdict{margin:6px 12px 0;padding:8px 10px;border:1px solid var(--line);border-left:3px solid var(--add);color:var(--ink)}#rcard .verdict.odd{border-left-color:var(--ink)}#rcard .all>.chg-say{margin:10px 12px 0;padding:0;display:flex;flex-wrap:nowrap;gap:8px}#rcard .split .own{display:block;color:var(--ink)}#dock.both:not(.two) #rcmd,#dock.both:not(.two) #rgo{display:none}#dock.both:not(.two) .say{justify-content:space-between}#rcard.two #rcode .came .n,#rcard.two #rcode .went .n{color:var(--c)}#rcode .went{--c:var(--hue)}#rcode .came{--c:var(--other)}#rform .bothsay{margin:10px 0 0;white-space:pre-wrap;color:var(--soft)}#rform .bothsay.bad>b,#rform .bothsay.bad{color:var(--ink)}#rform .bothsay .to{display:flex;gap:8px;align-items:baseline;margin-top:6px;color:var(--c)}#rform .bothsay pre{margin:4px 0 0 28px;max-height:180px;overflow:auto;font:12px/1.5 var(--mono);color:var(--soft)}#rform .lst button small{display:block;font:12px var(--sans);color:var(--dim)}#rpair .gap{flex:1}#rpair .at{display:flex}#rpair .at button+button{margin-left:-1px}#rpair #rsplit{min-width:104px;color:var(--ink)}
#rcard.two h3{margin:0;padding:10px 12px 4px;font:500 12px var(--sans);color:var(--soft)}#rcard .all{flex:1;overflow:auto;border-top:1px solid var(--line);padding-bottom:12px}
#rcard .dif{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) minmax(0,1fr);gap:1px;margin:0 12px;background:var(--line);border:1px solid var(--line);font:12px/1.5 var(--mono)}#rcard .dif>*{background:var(--well);padding:3px 7px;overflow-wrap:anywhere;color:var(--c,var(--soft));min-width:0}#rcard .dif .none{color:var(--dim)}
#rcard .like{margin:4px 12px 0;font:12px/1.5 var(--mono);color:var(--dim);overflow-wrap:anywhere}#rcard .like.say{font-family:var(--sans)}
#rcard .split{display:block;width:calc(100% - 24px);margin:0 12px 6px;text-align:left;border:1px solid var(--line);background:var(--well);padding:7px 9px;color:var(--soft);font:13px/1.45 var(--sans);white-space:normal;height:auto}#rcard button.split:hover{border-color:var(--ink)}#rcard .split b{color:var(--ink);font-weight:500}#rcard .split code{display:block;font:12px/1.5 var(--mono);color:var(--ink);overflow-wrap:anywhere;margin:2px 0}
#rcard .split .to{display:grid;grid-template-columns:20px minmax(0,1fr);gap:8px;margin-top:4px;align-items:start;color:var(--c);font:12px/1.6 var(--mono);overflow-wrap:anywhere}#rcard .split .why{display:block;font:12px/1.5 var(--mono);overflow-wrap:anywhere}
#rcard.two .io2{max-height:52%;overflow:auto;flex:none;padding-bottom:9px}#rcard .only{margin:0 12px 8px;padding:5px 9px;border:1px solid var(--c);color:var(--c)}
#rcard.two #rcode div{grid-template-columns:3px 3px 30px minmax(0,1fr) auto;gap:0 4px;padding-left:4px}#rcode .g{align-self:stretch}#rcode .g.on{background:var(--c)}#rcard.two #rcode .a{grid-column:4/-1;color:var(--c,var(--soft))}#rcode div.oa{background:color-mix(in srgb,var(--hue) 11%,transparent)}#rcode div.ob{background:color-mix(in srgb,var(--other) 13%,transparent)}#rcard.two #rcode div.cur{background:var(--lift);box-shadow:inset 0 0 0 1px var(--soft)}
#rmsg:has(.both){max-width:none}#rmsg .both{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px}
#rform .lst button{display:block;width:100%;max-width:900px;height:auto;text-align:left;white-space:normal;padding:7px 10px;margin-top:4px;font:13px var(--mono);color:var(--ink);overflow-wrap:anywhere}#rform h4{margin:14px 0 4px;font:500 13px var(--sans);color:var(--soft)}#rform .cmd{display:flex;gap:6px;max-width:900px}#rform .cmd input{flex:1}#rform .cmd button{height:34px}
`;
/* Every value belongs to the run that recorded it, so it is read with that run in place. */
function withRun(run, f) { const was = R; R = run; try { return f(); } finally { R = was; } }

/* ---- Lining two lists up: the longest common order, and what is left over on either side ---- */
function lineUp2(a, b) {
  const out = []; let s = 0, ea = a.length, eb = b.length; while (s < ea && s < eb && a[s] === b[s]) out.push([s, s++]);
  const tail = []; while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) tail.unshift([--ea, --eb]);
  const n = ea - s, m = eb - s; let i = 0, j = 0;
  if (n && m && n * m <= 4e6) {
    const w = m + 1, t = new Uint32Array((n + 1) * w); for (let x = n - 1; x >= 0; x--) for (let y = m - 1; y >= 0; y--) t[x * w + y] = a[s + x] === b[s + y] ? t[(x + 1) * w + y + 1] + 1 : Math.max(t[(x + 1) * w + y], t[x * w + y + 1]);
    while (i < n && j < m) if (a[s + i] === b[s + j]) out.push([s + i++, s + j++]); else if (t[(i + 1) * w + j] >= t[i * w + j + 1]) out.push([s + i++, -1]); else out.push([-1, s + j++]);
  } else while (i < n && j < m) {                              /* too long for that: go on at the nearest place where both agree again */
    if (a[s + i] === b[s + j]) { out.push([s + i++, s + j++]); continue; }
    let hit = null; for (let d = 1; d < 400 && !hit; d++) for (let x = 0; x <= d; x++) if (i + x < n && j + d - x < m && a[s + i + x] === b[s + j + d - x]) { hit = [x, d - x]; break; }
    const [x, y] = hit || [Math.min(400, n - i), Math.min(400, m - j)]; for (let q = 0; q < x; q++) out.push([s + i++, -1]); for (let q = 0; q < y; q++) out.push([-1, s + j++]);
  }
  while (i < n) out.push([s + i++, -1]); while (j < m) out.push([-1, s + j++]);
  return out.concat(tail);
}

/* ---- One run made of two ---- */
const callKey = c => c.path + ':' + (c.lost ? c.name + ':' + c.line0 : c.n.id) + (c.again ? '+' : '') + (c.mod ? '*' : '');
/* The calls made at each line of a call. */
function kidsAt(c, run) { const out = c.own.map(() => []); let i = 0; for (const k of c.kids) { while (i + 1 < c.own.length && c.own[i + 1] < k.m0) i++; out[i].push(k); } return out; }
function pairRuns(A, ca, B, cb) {
  const calls = [], moments = [], tops = [], splits = [];
  const add = (a, b, up) => {
    const x = a || b, c = {id: calls.length, a, b, path: x.path, line0: x.line0, name: x.name, mod: x.mod, args: x.args, again: x.again, n: x.n, lost: x.lost, up, depth: up ? up.depth + 1 : 0, kids: [], own: [], m0: moments.length, m1: moments.length, sure: true, how: x.how, ret: x.ret, run: x.run};
    calls.push(c); (up ? up.kids : tops).push(c); const ka = a && kidsAt(a), kb = b && kidsAt(b), la = a ? a.own.map(m => A.moments[m].line) : [], lb = b ? b.own.map(m => B.moments[m].line) : [];
    const rows = a && b ? [[0, 0], ...lineUp2(la.slice(1), lb.slice(1)).map(([i, j]) => [i < 0 ? -1 : i + 1, j < 0 ? -1 : j + 1])] : (a || b).own.map((_, i) => a ? [i, -1] : [-1, i]);
    let last = null, open = null;
    for (const [i, j] of rows) {
      const q = {c, line: i >= 0 ? la[i] : lb[j], k: c.own.length ? 'l' : 'c', a: i >= 0 ? a.own[i] : -1, b: j >= 0 ? b.own[j] : -1}, at = moments.length; moments.push(q); c.own.push(at);
      if (a && b) { if (i >= 0 && j >= 0) { last = [i, j, at]; open = null; } else if (!open) { open = {c, m: at === 0 ? 0 : last[2], line: la[last[0]], kind: 'line', a: last[0] + 1 < la.length ? la[last[0] + 1] : null, b: last[1] + 1 < lb.length ? lb[last[1] + 1] : null}; splits.push(open); } }
      const xa = i >= 0 ? ka[i] : [], xb = j >= 0 ? kb[j] : [], pairs = i >= 0 && j >= 0 ? lineUp2(xa.map(callKey), xb.map(callKey)) : xa.length ? xa.map((_, z) => [z, -1]) : xb.map((_, z) => [-1, z]);
      /* The same line, but other functions behind it. */
      if (a && b && i >= 0 && j >= 0 && pairs.some(p => p[0] < 0 || p[1] < 0)) { const names = (list, side) => pairs.filter(p => p[1 - side] < 0).map(p => rname(list[p[side]])); splits.push({c, m: at, line: q.line, kind: 'call', a: names(xa, 0), b: names(xb, 1)}); }
      for (const [x, y] of pairs) add(x < 0 ? null : xa[x], y < 0 ? null : xb[y], c);
    }
    /* The same lines to the end, but one of them ends in an error there. */
    if (a && b && !open && a.how !== b.how && (a.how === 'x' || b.how === 'x')) splits.push({c, m: last[2], line: la[last[0]], kind: 'line', a: null, b: null});
    c.m1 = moments.length - 1; return c;
  };
  if (ca && cb) add(ca, cb, null); else for (const [i, j] of lineUp2(A.tops.map(callKey), B.tops.map(callKey))) add(i < 0 ? null : A.tops[i], j < 0 ? null : B.tops[j], null);
  const run = {pair: [A, B], calls, moments, tops, splits: [], names: [], events: [], language: A.language, command: '', failed: null, first: calls[0]}, touched = run.touched = new Set(), sides = run.sides = [new Set(), new Set()];
  for (const c of calls) for (let n = c.n; n; n = n.parent) { touched.add(n); if (c.a) sides[0].add(n); if (c.b) sides[1].add(n); }
  /* The story starts at the first function that both ran. */
  if (!ca || ca.mod) run.first = calls.find(c => c.a === A.first && c.b) || calls.find(c => c.b === B.first && c.a) || calls.find(c => !c.mod && c.a && c.b && group(c.n) === 'function') || calls[0];
  /* An error that comes up from a call inside, or a second stop on the line that already split, is not a split of its own. */
  const passes = s => [0, 1].some(i => { const me = s.c['ab'[i]], line = i ? s.b : s.a; return line === null && me.how === 'x' && s.c.kids.some(k => k.a && k.b && k['ab'[i]].how === 'x' && k.m0 > s.m && s.c.own.every(m => m <= s.m || m > k.m0 || moments[m]['ab'[i]] < 0)); });
  const called = new Set(splits.filter(s => s.kind === 'call').map(s => s.c.id + ':' + s.line)), twice = s => s.kind === 'line' && (s.a === s.line || s.b === s.line) && called.has(s.c.id + ':' + s.line), real = splits.filter(s => !passes(s) && !twice(s));
  /* A loop comes by the same split many times: that is one split, with how often. */
  const seen = new Map(); for (const s of real.sort((x, y) => x.m - y.m)) { if (s.c.mod && !(ca && s.c === calls[0])) continue; const key = callKey(s.c) + '|' + s.line + '|' + s.kind + '|' + s.a + '|' + s.b, had = seen.get(key); if (had) had.times.push(s.m); else { s.times = [s.m]; seen.set(key, s); run.splits.push(s); } }
  run.stops = new Set(run.splits.map(s => s.m));
  for (const c of calls) { let r; Object.defineProperty(c, 'read', {get: () => r || (r = pairRead(c, A, B))}); }
  run.mockedAt = new Set([...(A.mockedAt || []), ...(B.mockedAt || [])]); run.said = pairNames(run); return run;
}
/* What the dot on the map says for a call that both made: what is the same once, what differs twice. */
function pairRead(c, A, B) {
  if (!c.a || !c.b) return (c.a || c.b).read; const a = c.a.read, b = c.b.read, d = c.mod || c.again ? [] : withRun({pair: [A, B]}, () => pairArgs(c)), two = q => [q[0], ...apart(() => [[q[1], A], [q[2], B]].map(([v, run]) => v === GONE ? 'not there' : withRun(run, () => rtext(v, 30))))];
  const gave = c.a.how === c.b.how && /^[ry]$/.test(c.a.how) ? valueDiff(c.a.ret, c.b.ret, [A, B]) : [];
  /* `twoIn` and `twoBack` are [name, in A, in B]: the map draws each value in the color of its run. */
  return {sends: a.sends, back: a.back || b.back, twoIn: d.length ? d.map(two) : null, twoBack: gave.length ? gave.map(two) : a.back === b.back ? null : [['', a.back || 'nothing', b.back || 'nothing']]};
}

/* ---- What differs between two values, down to the smallest part that does ---- */
const GONE = {gone: true};
function valueDiff(va, vb, [A, B], name = '', out = [], depth = 0) {
  if (out.length > 60) return out; const x = va === GONE ? GONE : withRun(A, () => rval(va)), y = vb === GONE ? GONE : withRun(B, () => rval(vb)), put2 = () => { out.push([name, x, y]); return out; };
  if (x === GONE || y === GONE) return x === y ? out : put2(); const obj = v => v !== null && typeof v === 'object';
  if (!obj(x) || !obj(y)) return Object.is(x, y) ? out : put2();
  if (x['~'] !== y['~'] || !!x.i !== !!y.i || !!x.k !== !!y.k || !!x.f !== !!y.f || depth > 12) return depth > 12 ? out : put2();
  const plain = v => typeof v === 'string' && /^[\w$]+$/.test(v), key = v => plain(v) ? '.' + v : '[' + exactly(() => withRun(A, () => rtext(v, 24))) + ']', join = k => name ? name + k : k.replace(/^\./, '');
  if (x.i) { const n0 = out.length, m = Math.max(x.i.length, y.i.length); for (let i = 0; i < m; i++) valueDiff(i < x.i.length ? x.i[i] : GONE, i < y.i.length ? y.i[i] : GONE, [A, B], name + '[' + i + ']', out, depth + 1); if (out.length === n0 && x.n !== y.n) out.push([join('.length'), x.n, y.n]); return out; }
  if (x.k || x.f) {
    const id = k => typeof k === 'string' ? k : JSON.stringify(k), ex = x.k || x.f, ey = y.k || y.f, my = new Map(ey.map(e => [id(e[0]), e[1]])), mx = new Map(ex.map(e => [id(e[0]), e[1]])), n0 = out.length;
    for (const [k, v] of ex) valueDiff(v, my.has(id(k)) ? my.get(id(k)) : GONE, [A, B], join(key(k)), out, depth + 1); for (const [k, v] of ey) if (!mx.has(id(k))) valueDiff(GONE, v, [A, B], join(key(k)), out, depth + 1);
    if (out.length === n0 && x.n !== y.n && x.n !== undefined && y.n !== undefined) out.push([join('.length'), x.n, y.n]); return out;
  }
  return JSON.stringify(x) === JSON.stringify(y) ? out : put2();
}
const pairArgs = c => { const A = c.a ? c.a.args : {}, B = c.b ? c.b.args : {}, out = []; for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) valueDiff(k in A ? A[k] : GONE, k in B ? B[k] : GONE, R.pair, k, out); return out; };
const pairBack = c => c.backs || (c.backs = c.a && c.b && c.a.how && c.b.how ? c.a.how === c.b.how ? valueDiff(c.a.ret, c.b.ret, R.pair) : [['', c.a.ret, c.b.ret]] : []);
/* What to call the two runs: what was different at the start. */
function pairNames(run) {
  if (trialIs(run)) return ['before the edit', 'after the edit'];
  const [A, B] = run.pair, c = run.first; if (A.flow || B.flow) return B.command === A.command + ', nothing mocked' ? ['with mocks', 'nothing mocked'] : [A, B].map((r, i) => A.command === B.command ? 'run ' + (i + 1) : r.command); if (!run.whole2 && c.a && c.b) { const d = withRun(run, () => pairArgs(c)).filter(r => !/^(self|this|cls)$/.test(r[0])); if (d.length && d.length < 3) return apart(() => [1, 2].map(i => d.map(r => r[0].split('.').pop() + (r[i] === GONE ? ' not there' : ' = ' + withRun(run.pair[i - 1], () => rtext(r[i], 26)))).join(', '))); }
  const wa = (A.command || '').split(/\s+/), wb = (B.command || '').split(/\s+/), rows = lineUp2(wa, wb), left = rows.filter(r => r[1] < 0).map(r => wa[r[0]]).join(' '), right = rows.filter(r => r[0] < 0).map(r => wb[r[1]]).join(' ');
  if (!A.call && !B.call && (left || right)) return [left || 'without ' + right, right || 'without ' + left]; return ['the first run', 'the other run'];
}

/* ---- Why it split, and where each one went ---- */
/* What every name held on one side, just before a moment of the pair. */
function pairNow(c, m, side) { const run = R.pair[side ? 1 : 0], me = side ? c.b : c.a, now2 = new Map(); if (!me) return now2; for (const [k, v] of Object.entries(me.args)) now2.set(k, v); for (const x of c.own) { if (x >= m) break; const q = R.moments[x], at = side ? q.b : q.a; if (at >= 0 && run.moments[at].set) for (const [k, v] of Object.entries(run.moments[at].set)) now2.set(k, v); } return now2; }
/* The names a line looks at, as far as the recorded values go: cart.customer.member. */
function pairWhy(s) {
  if (s.why) return s.why; const text = lineTexts(s.c.path, s.line).join(' ').replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""').replace(/(^|\s)(#|\/\/).*$/, ''), now2 = [0, 1].map(i => pairNow(s.c, s.m, i)), out = [], had = new Set(), loop = new Set();
  /* What the line itself set, such as the item of a loop, is known too. */
  [0, 1].forEach(i => { const q = R.moments[s.m], at = i ? q.b : q.a, set = at >= 0 && R.pair[i].moments[at].set; if (set && /^\s*(for|while)\b/.test(text)) for (const [k, v] of Object.entries(set)) { loop.add(k); now2[i].set(k, v); } });
  const walk = (i, parts) => withRun(R.pair[i], () => { const first = now2[i], me = first.get('self') || first.get('this'); let v, used = 1; const field = (o, k) => { o = rval(o); const list = o && typeof o === 'object' && (o.f || o.k); const e = list && list.find(e => e[0] === k); return e ? [e[1]] : null; }; if (first.has(parts[0])) v = first.get(parts[0]); else { const f = me && field(me, parts[0]); if (!f) return null; v = f[0]; } for (; used < parts.length; used++) { const f = field(v, parts[used]); if (!f) break; v = f[0]; } return {v, used}; });
  for (const m of text.matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*(?:\s*\??\.\s*[A-Za-z_$][\w$]*)*/g)) { const parts = m[0].split(/\s*\??\.\s*/), a = walk(0, parts), b = walk(1, parts); if (!a || !b) continue; const used = Math.min(a.used, b.used), name = parts.slice(0, used).join('.'); if (had.has(name) || a.used !== b.used) continue; had.add(name); for (const d of valueDiff(a.v, b.v, R.pair, name)) if (!out.some(o => o[0] === d[0])) out.push(d); }
  /* What a loop hands out says less than what it goes through. */
  const rest2 = out.filter(d => !loop.has(d[0].split(/[.[]/)[0])); return s.why = rest2.length ? rest2 : out;
}
function pairGoes(s, side) {
  const me = side ? s.c.b : s.c.a, to = side ? s.b : s.a; if (s.kind === 'call') { if (!to.length) return 'does not call ' + [...new Set(side ? s.a : s.b)].slice(0, 4).join(', '); const n = new Map(); for (const x of to) n.set(x, (n.get(x) || 0) + 1); return 'calls ' + [...n].slice(0, 4).map(([x, c]) => x + (c > 1 ? ' ' + c + '×' : '')).join(', ') + (n.size > 4 ? '…' : ''); }
  if (me.mock) return 'mocked, its code is skipped: ' + (me.how === 'x' ? 'fails with ' : 'gives back ') + pairSaid(me.ret, side, 80);
  if (to === null) return me.how === 'x' ? 'stops: ' + withRun(R.pair[side], () => rtext(me.ret, 80)) : me.how && withRun(R.pair[side], () => rval(me.ret)) !== null ? 'gives back ' + pairSaid(me.ret, side, 80) : 'is done with ' + rname(s.c); return 'line ' + lineName(s.c.path, to) + ': ' + ownLine(R.pair[side], s.c.path, to).trim();
}
/* The text of a line: once when it is the same in both, twice when the edit changed it. */
const lineTexts = (path, line) => [...new Set(R.pair.map(r => ownLine(r, path, line).trim()).filter(Boolean))];
const pairSaid = (v, side, max = 60) => v === GONE ? 'not there' : withRun(R.pair[side], () => rtext(v, max));
/* The same two values as A and B have them. */
const pairTwo = (a, b, max) => apart(() => [pairSaid(a, 0, max), pairSaid(b, 1, max)]), goesTwo = s => apart(() => [pairGoes(s, 0), pairGoes(s, 1)]);
const abTag = side => el('i', {className: 'ab s' + 'ab'[side], textContent: 'AB'[side]});
/* Two values next to each other, each on the color of its run. */
const twoVals = (a, b, all = [a, b]) => [el('i', {className: 'val sa', textContent: a, title: 'A: ' + all[0]}), el('i', {className: 'val sb', textContent: b, title: 'B: ' + all[1]})], twoSaid = (a, b, max) => twoVals(...pairTwo(a, b, max), exactly(() => [pairSaid(a, 0, 600), pairSaid(b, 1, 600)]));
function splitBox(s, no, click) {
  const b = el(click ? 'button' : 'div', {className: 'split'}), why = pairWhy(s), texts = lineTexts(s.c.path, s.line), goes = goesTwo(s); if (click) { b.onclick = click; b.title = 'Go to this split'; }
  b.append(el('b', {textContent: no}), ' ' + rname(s.c) + ', line ' + lineName(s.c.path, s.line) + (s.times.length > 1 ? ', ' + s.times.length + ' times' : ''), ...(texts.length > 1 ? [] : [el('code', {textContent: texts[0] || ''})]));
  for (const d of why.slice(0, 3)) b.append(el('span', {className: 'why'}, (d[0] || 'value') + ': ', ...twoSaid(d[1], d[2], 40)));
  for (const i of [0, 1]) b.append(el('span', {className: 'to s' + 'ab'[i]}, abTag(i), el('span', {}, ...(texts.length > 1 ? [el('span', {className: 'own', textContent: ownLine(R.pair[i], s.c.path, s.line).trim()}), 'then ' + goes[i]] : [goes[i]])))); return b;
}
/* A small table: what it is, in A, in B. */
function difTable(rows, max = 12) {
  const t = el('div', {className: 'dif'}); let open = false; const draw = () => { t.textContent = ''; t.append(el('span'), ...[0, 1].map(i => el('span', {}, abTag(i)))); for (const [name, a, b] of open ? rows : rows.slice(0, max)) t.append(el('span', {textContent: name || 'result'}), ...pairTwo(a, b, 90).map((t, i) => { const v = i ? b : a; return el('span', {className: 's' + 'ab'[i] + (v === GONE ? ' none' : ''), textContent: t, title: exactly(() => pairSaid(v, i, 1500))}); })); }; draw();
  if (rows.length <= max) return [t]; const more = el('button', {className: 'like', textContent: 'and ' + (rows.length - max) + ' more', onclick: () => { open = true; draw(); more.remove(); }}); return [t, more];
}

/* ---- Showing two runs ---- */
/* Which calls of two runs can be laid side by side: the same function in both. */
function pairable(A, B) {
  if (A === B || A.read || B.read || A.pair || B.pair || !(A.events || []).length || !(B.events || []).length) return null; if (!A.calls) readKeep(A); if (!B.calls) readKeep(B);
  const same = (x, y) => callKey(x) === callKey(y); let a = A.first, b = B.first;
  if (!same(a, b)) { const shared = own => { const sizes = new Map(); let best = null; for (const c of B.calls) if (!c.mod && !c.again && group(c.n) === 'function' && !(own && loading(c))) { const k2 = callKey(c); if (!sizes.has(k2)) sizes.set(k2, c); } for (const c of A.calls) if (!c.mod && !c.again && sizes.has(callKey(c)) && !(own && loading(c)) && (!best || c.m1 - c.m0 > best.m1 - best.m0)) best = c; return best && [best, sizes.get(callKey(best))]; };
    const two = shared(true) || shared(false); if (!two) return null; [a, b] = two; }
  while (a.up && b.up && !a.up.mod && !b.up.mod && same(a.up, b.up)) { a = a.up; b = b.up; }
  /* A script that does more than call one function is compared from its first line. */
  const pa = A.program, pb = B.program, lines = (c, run) => c.own.map(m => run.moments[m].line).join(), more = c => c.kids.filter(k => !k.mod).length > 1;
  if (pa && pb && a.up === pa && b.up === pb && same(pa, pb) && (more(pa) || more(pb) || lines(pa, A) !== lines(pb, B))) return [pa, pb]; return [a, b];
}
/* Whether a call was made while a file was loaded by another one. */
const loading = k => { for (let u = k.up; u; u = u.up) if (u.mod && u !== k.run.program) return true; return false; };
/* Whether the runs did more than what stands side by side, apart from loading files: then "the same path" is not said about all of it. */
function pairPart(run) {
  const c = run.calls[0]; if (!c.a || !c.b || run.pair.some(r => r.call || r.steps)) return false;
  return [c.a, c.b].some((x, i) => run.pair[i].calls.some(k => !k.mod && !k.again && k.m1 - k.m0 > 2 && (k.m0 > x.m1 || k.m1 < x.m0) && !loading(k)));
}
function readKeep(run) { const was = R; readRun(run); R = was; }
function pairShow(A, ca, B, cb) {
  if (!ca || !cb) testsRan(A, B);
  for (const r of [A, B]) if (!r.calls) readKeep(r); if (!ca || !cb) { const p = pairable(A, B); if (!p) return false; [ca, cb] = p; }
  const run = pairRuns(A, ca, B, cb); runShow(run); return true;
}
/* The bar while two runs are compared: who is who, and the way from split to split. */
function pairBar() {
  const box = $('rpair'), [A, B] = R.pair; box.textContent = ''; const n = R.splits.length;
  const who = i => el('button', {className: 'who s' + 'ab'[i], title: R.said[i] + '. Show only this run: ' + (R.pair[i].command || ''), onclick: () => { const c = R.calls[0]['ab'[i]], run = R.pair[i]; runShow(run); if (c) { runZoomTo(c); runTo(c.m0); } }}, abTag(i), el('span', {textContent: R.said[i]}));
  const go = (d, label, icon2) => { const b = el('button', {title: label, ariaLabel: label, disabled: !n, onclick: () => pairStep(d)}); b.append(ricon(icon2)); return b; };
  const it = trialIs(R), call = R.calls[0].b, node = call && call.n, again2 = !it && runLive() && B.call && runnable(node);
  box.append(who(0), who(1), el('span', {className: 'gap'}), el('div', {className: 'at'}, go(-1, 'Back to the split before', ICON.back), el('button', {id: 'rsplit', title: 'List everything that differs', onclick: pairHome}), go(1, 'On to the next split', ICON.fwd))); $('rback').replaceChildren(...(again2 ? [el('button', {textContent: 'Change B', title: 'Run B again with other values, and compare with A again', onclick: () => runForm(node, call, {run: A, call: R.calls[0].a})})] : []),
    ...(it && trial ? [el('button', {textContent: 'Other scenario', title: 'Run something else before and after this edit', onclick: () => bothPick()}), ...(trial.ed ? [el('button', {className: 'go', textContent: 'Back to the edit', title: 'Go back to the change, to save it or to work on it', onclick: runStop})] : [])] : []));
  pairMarkNo();
}
/* Which split you are at: the last one you came past. */
function pairMarkNo() { const n = R.splits.length, i = R.splits.findIndex(s => s.times.includes(act.m)); $('rsplit').textContent = !n ? 'No splits' : i >= 0 ? 'Split ' + (i + 1) + ' of ' + n : words(n, 'split'); }
function pairStep(d) { runPause(); const list = R.splits; if (!list.length) return; let i; if (act.over) i = d > 0 ? 0 : list.length - 1; else if (d > 0) { i = list.findIndex(s => s.m > act.m); if (i < 0) i = 0; } else { i = list.findLastIndex(s => s.m < act.m); if (i < 0) i = list.length - 1; } pairGo(list[i]); }
function pairGo(s, m = s.m) { act.over = false; if (s.c.m1 - s.c.m0 < (rview.b - rview.a) * .06) runZoomTo(s.c.up || s.c); runTo(m, {fresh: true}); }
function pairHome() { runPause(); const {trip, t, ended} = act; act.over = true; act.overAt = act.m; if (cardOff) runCard(); else runTo(act.m, {fresh: true, trip, t}); if (ended) { act.t0 -= 2 * CYCLE; act.rang = 2; } }
/* What the map says at a split, beside the function: which way each run goes. */
function splitRows(s) { return s.rows || (s.rows = [['split ' + (R.splits.indexOf(s) + 1), null, 'the two runs go different ways', undefined, P.ink], ...goesTwo(s).map((t, i) => ['      ' + 'AB'[i], null, t, undefined, i ? P.other : P.hue])]); }

/* The lines that A printed and B did not, and the other way around. How long a test took is not a difference. */
/* What Cargo says while it builds: the first of two runs has more to build, which says nothing about the code. */
const CARGO = /^(Updating|Locking|Adding|Downloading|Downloaded|Blocking|Compiling|Checking|Building|Fresh|Finished|Running|Executable|Doc-tests)$/, building = l => l[12] === ' ' && CARGO.test(l.slice(0, 12).trimStart());
function pairPrint() { if (R.print) return R.print; const all = R.pair.map(p => (p.output || '').split('\n').map(l => l.trimEnd()).filter(l => l && !/^(Result: |Done\.$)/.test(l) && !building(l)).slice(-400)), bare = l => l.replace(/\b\d+([.,]\d+)?\s?(ms|s|sec|seconds)\b/g, '# s').replace(/(duration_ms|elapsed)(:?)\s*[\d.]+/gi, '$1 #').replace(/\b0x[0-9a-f]{6,}\b/gi, '0x#').replace(/\b\d\d:\d\d:\d\d([.,]\d+)?/g, '#').replace(/=+/g, '=').replace(/^.*# s.*$/, t => t.replace(/\b\d+([.,]\d+)?\s?%/g, '#%')), odd = lineUp2(...all.map(l => l.map(bare))); return R.print = [0, 1].map(i => odd.filter(p => p[1 - i] < 0).map(p => all[i][p[i]])); }

/* Everything that differs, in the order in which it matters: what went in, where they split, what came out. */
function pairAll(card) {
  const c = R.calls[0], first = R.first, box = el('div', {className: 'all'}), h = t => box.append(el('h3', {textContent: t})), note = t => box.append(el('p', {className: 'like say', textContent: t})), it = trialIs(R);
  if (it) bothHead(box); if (first.a && first.b && (!it || pairArgs(first).length)) { const d = pairArgs(first), cmd = !R.pair[0].call && !R.pair[1].call && R.pair[0].command !== R.pair[1].command; h('What went into ' + rname(first)); if (d.length) box.append(...difTable(d)); else { note(cmd ? 'The same values. The commands differ:' : 'The same values in both.'); if (cmd) box.append(el('p', {className: 'like'}, ...twoVals(...R.said))); }; }
  h(R.splits.length ? 'Where the paths split' : 'The paths'); const alone = it && !R.splits.length && bothPaths(); if (alone) box.append(...alone); else if (!R.splits.length) note(it ? 'Both take exactly the same path: the same lines, in the same order.' : 'Both take exactly the same path through ' + rname(c) + ': the same lines, in the same order.' + (pairPart(R) ? ' Only this was compared, not what each run did around it.' : '')); R.splits.slice(0, 60).forEach((s, i) => box.append(splitBox(s, i + 1, () => pairGo(s)))); if (R.splits.length > 60) note('and ' + (R.splits.length - 60) + ' more');
  if (it) bothGaveBox(box);
  /* What a flow comes to is what its last step gave. */
  const last = R.pair.every(r => r.steps) && R.calls.filter(q => q.a && q.b && R.pair[0].steps.includes(q.a) && R.pair[1].steps.includes(q.b)).pop() || first;
  if (last.a && last.b && !(it && last.mod) && !(it && pairBack(last).length && last.a.how !== 'x' && last.b.how !== 'x')) { h(last === first ? 'What came out' : 'What came out of ' + rname(last)); const {a, b} = last, d = pairBack(last); if (a.how !== b.how || a.how === 'x') box.append(...apart(() => [a, b].map((x, i) => x.how === 'x' ? 'failed: ' + pairSaid(x.ret, i, 200) : x.how ? 'gave back ' + pairSaid(x.ret, i, 200) : 'never finished')).map((t, i) => el('div', {className: 'split'}, el('span', {className: 'to s' + 'ab'[i]}, abTag(i), el('span', {textContent: t}))))); else if (d.length) box.append(...difTable(d)); else note('The same result: ' + pairSaid(a.ret, 0, 200)); }
  /* The lines that only one of them printed. */
  const print = pairPrint(); if (print.some(l => l.length) && (it || !R.pair.some(p => p.exit))) { h('What only one of them printed'); for (const i of [0, 1]) { const own = print[i]; if (own.length) box.append(el('div', {className: 'split'}, el('span', {className: 'to s' + 'ab'[i]}, abTag(i), el('span', {style: 'white-space:pre-wrap', textContent: own.slice(0, 12).join('\n') + (own.length > 12 ? '\n… and ' + words(own.length - 12, 'line') + ' more' : '')})))); } }
  const only = i => [...R.sides[i]].filter(n => !R.sides[1 - i].has(n) && group(n) === 'function'); if (only(0).length || only(1).length) { h('Functions that only one of them ran'); for (const i of [0, 1]) if (only(i).length) box.append(el('div', {className: 'split'}, el('span', {className: 'to s' + 'ab'[i]}, abTag(i), el('span', {textContent: only(i).map(title).join(', ')})))); }
  const hide = el('button', {title: 'Hide this card (D)', ariaLabel: 'Hide this card', onclick: runCard}); hide.append(ricon(ICON.x));
  card.replaceChildren(el('div', {className: 'hd'}, el('div', {className: 'k'}, el('span', {}, el('b', {textContent: it ? 'Before and after the edit' : 'Two runs side by side'})), hide), el('div', {className: 'nm'}, el('h2', {textContent: it || R.pair[0].flow ? R.pair[0].command : rname(c)}))), box); card.dataset.call = 'all';
}
/* The lines of a function as both runs know it. A line that the edit changed stands there twice, first as it was. */
function pairLines(path, a0, b0) {
  const [a, b] = R.pair.map(r => ownLines(r, path, a0, b0)), at = new Map(); for (const [i, list] of [a, b].entries()) for (const [line, no, text] of list) { if (!at.has(line)) at.set(line, []); at.get(line)[i] = {line, no, text}; }
  const out = []; let went = [], came = []; const flush = () => { out.push(...went, ...came); went = []; came = []; };
  for (const [, [x, y]] of [...at].sort((p, q) => p[0] - q[0])) if (x && y && x.text === y.text) { flush(); out.push({...y}); } else { if (x) went.push({...x, side: 0}); if (y) came.push({...y, side: 1}); } flush(); return out;
}
/* The step you are on, in both runs at once. */
function pairCard() {
  const card = $('rcard'); card.classList.add('two'); card.classList.remove('bad'); if (act.over && act.overAt === undefined) act.overAt = R.first.m0; if (act.over && act.m !== act.overAt) act.over = false; act.tone = null; if (act.over) { pairAll(card); runDock(); runDeck(); runCrumbs(); pairMarkNo(); return; }
  const at = runAt(), c = at.c, both = c.a && c.b, side = c.a ? 0 : 1, alone = both ? at.a >= 0 && at.b >= 0 ? -1 : at.a >= 0 ? 0 : 1 : side; act.tone = both ? null : side ? P.other : null;
  const io = el('div', {className: 'io2'}), h = t => io.append(el('h3', {textContent: t})), split = R.splits.find(s => s.times.includes(act.m));
  if (split) io.append(splitBox({...split, m: act.m, why: act.m === split.m ? split.why : undefined, times: [act.m]}, 'Split ' + (R.splits.indexOf(split) + 1) + '.'), ...(act.on ? [el('p', {className: 'like say', textContent: 'The two runs go different ways here, so Play stays a little longer and then goes on by itself. Press Pause or the space bar to stay.'})] : [])); else if (alone >= 0) io.append(el('div', {className: 'only s' + 'ab'[alone], textContent: both ? 'Only ' + 'AB'[alone] + ' runs this line' : 'Only ' + 'AB'[alone] + ' comes here'}));
  const list = (o, i) => Object.entries(o).filter(([k]) => !/^(self|cls|this)$/.test(k)).map(([k, v]) => k + ' = ' + pairSaid(v, i, 90)).join('\n');
  if (!c.mod && !c.again) {
    if (both) { const d = pairArgs(c), diff = new Set(d.map(r => r[0].split(/[.[]/)[0])), same = Object.fromEntries(Object.entries(c.a.args).filter(([k]) => !diff.has(k))), text = list(same, 0); h('It received'); if (d.length) io.append(...difTable(d, 6)); if (text || !d.length) io.append(el('p', {className: 'like', style: 'white-space:pre-wrap', textContent: (d.length ? 'the same: ' : '') + (text || 'nothing')})); }
    else { h('It received'); io.append(el('p', {className: 'like', style: 'white-space:pre-wrap;color:var(--ink)', textContent: list((c.a || c.b).args, side) || 'nothing'})); }
  }
  if (!c.mod) { const done = runNow() >= c.m1, word2 = x => x.how === 'x' ? 'fails: ' + pairSaid(x.ret, x === c.a ? 0 : 1, 120) : x.how ? pairSaid(x.ret, x === c.a ? 0 : 1, 120) : 'never finished', word = x => c.a && c.b ? words2[x === c.a ? 0 : 1] : word2(x), words2 = c.a && c.b ? apart(() => [word2(c.a), word2(c.b)]) : null; h(done ? 'It gave back' : 'It will give back'); const d = both ? pairBack(c) : []; if (both && c.a.how === c.b.how && c.a.how !== 'x' && d.length) io.append(...difTable(d, 6)); else if (both && word(c.a) !== word(c.b)) io.append(...[c.a, c.b].map((x, i) => el('div', {className: 'split'}, el('span', {className: 'to s' + 'ab'[i]}, abTag(i), el('span', {textContent: word(x)}))))); else io.append(el('p', {className: 'like', style: both ? '' : 'color:var(--ink)', textContent: (both ? 'the same: ' : '') + word(c.a || c.b)})); }
  /* Its code, with a mark for each run beside the lines it ran. */
  const ran = [new Map(), new Map()], sets = new Map(); for (const m of c.own) { const q = R.moments[m]; [q.a, q.b].forEach((x, i) => { if (x < 0) return; ran[i].set(q.line, (ran[i].get(q.line) || 0) + 1); const s = R.pair[i].moments[x].set; if (m < act.m && s) { if (!sets.has(q.line)) sets.set(q.line, []); sets.get(q.line)[i] = s; } }); }
  const n = c.n, known = [...ran[0].keys(), ...ran[1].keys()].map(Math.floor), inNode = !c.lost && n.range && n.path === c.path && !c.mod && (n.kind !== 'file' && group(n) === 'function' || n.range.startLine === c.line0), a0 = inNode ? n.range.startLine : Math.max(1, Math.min(...known) - 2), b0 = inNode ? n.range.endLine : Math.min(lineSet(c.path).length, Math.max(...known) + 2), lines = pairLines(c.path, a0, b0), code = el('div', {id: 'rcode'}); let ind = 99, cur = null; for (const {text: t} of lines) { if (t.trim()) ind = Math.min(ind, t.length - t.trimStart().length); } if (ind === 99) ind = 0;
  for (const {line: i, no, text, side: mine} of lines.slice(0, 1500)) {
    const x = mine === 1 ? 0 : ran[0].get(i) || 0, y = mine === 0 ? 0 : ran[1].get(i) || 0, two = mine === undefined, row = el('div', {className: (x || y ? 'ran' : '') + (both && !!x !== !!y ? x ? ' oa' : ' ob' : '') + (two ? '' : mine ? ' came' : ' went') + (i === at.line && (two || (mine ? at.b : at.a) >= 0) ? ' cur' : '')}, el('span', {className: 'g sa' + (x ? ' on' : '')}), el('span', {className: 'g sb' + (y ? ' on' : '')}), el('span', {className: 'n', textContent: two ? no : (mine ? '+' : '−') + no}), el('span', {className: 't', textContent: text.slice(ind) || ' '})), t = row.lastChild, in2 = t.textContent.length - t.textContent.trimStart().length + 2; t.style.paddingLeft = in2 + 'ch'; t.style.textIndent = -in2 + 'ch';
    if (x || y) { row.title = !two ? (mine ? 'After' : 'Before') + ' the edit, this line ran' : x && y ? 'Both ran this line' : 'Only ' + (x ? 'A' : 'B') + ' ran this line'; const num = row.children[2]; num.onclick = () => { runPause(); const all = c.own.filter(m => R.moments[m].line === i); runTo(all.find(m => m > act.m) ?? all[0]); }; }
    if (both && two ? x !== y && x + y > 1 && x && y || x > 1 && y > 1 : x + y > 1) row.append(both && two && x !== y ? el('span', {className: 'rx'}, ...twoVals('×' + x, '×' + y)) : el('span', {className: 'rx', textContent: '×' + Math.max(x, y)}));
    let s = sets.get(i); if (s && !two) s = mine ? [, s[1]] : [s[0]]; if (s) { const say = o => Object.entries(o).map(([k, v]) => [k, v]), texts = max => [0, 1].map(i => s[i] ? say(s[i]).map(([k, v]) => k + ' = ' + pairSaid(v, i, max)).join(', ') : ''), [ta, tb] = apart(() => texts(40)), tips = exactly(() => texts(600)); if (two && ta === tb) row.append(el('span', {className: 'a', textContent: ta, title: tips[0]})); else for (const [t2, j] of [[ta, 0], [tb, 1]]) if (t2) row.append(el('span', {className: 'a s' + 'ab'[j], textContent: t2, title: tips[j]})); }
    if (i === at.line) cur = row; code.append(row);
  }
  const b = (text, tip2, f) => el('button', {textContent: text, title: tip2, onclick: f}), hide = el('button', {title: 'Hide this card (D)', ariaLabel: 'Hide this card', onclick: runCard}); hide.append(ricon(ICON.x));
  card.replaceChildren(el('div', {className: 'hd'}, el('div', {className: 'k'}, el('span', {}, el('b', {textContent: c.mod ? 'Loading' : 'Step ' + (c.id + 1).toLocaleString('en')}), ' ' + c.path + ', line ' + lineName(c.path, at.line)), hide), el('div', {className: 'nm'}, el('h2', {textContent: rname(c)}), b('All differences', 'List everything that differs between the two runs', pairHome), b('Show on map', 'Go to its code on the map', () => { runPause(); remember(); marked = {n, line: Math.floor(at.line)}; moveTo(fit(n, n.code ? Math.floor(at.line) : 0)); }))), io, code);
  card.dataset.call = c.id; runDock(); if (cur) { const t = cur.offsetTop - code.offsetTop; if (t > code.clientHeight - 50) code.scrollTop = Math.max(0, t - code.clientHeight * .4); } runDeck(); runCrumbs(); pairMarkNo();
}

/* ---- The timeline with two lanes: A above, B below, the splits between them ---- */
const LANEH = 18, LANEGAP = 2, LANE = 3 * (LANEH + LANEGAP), MIDH = 16;
function pairBlocks() {
  /* The slim strip has one lane for both: a call that only one of them made has the colour of that run. */
  if (!rtall) { const r = runBlocks(); for (const b of r.out) { b.both = !b.c || !!(b.c.a && b.c.b); b.side = b.c && !b.c.a ? 1 : 0; b.y = 3 + b.row * (17 + ROWGAP); b.h = 17; } return r; }
  const out = []; let px = 1; for (const i of [0, 1]) { const r = runBlocks(c => !!c['ab'[i]]); px = r.px; for (const b of r.out) { b.side = i; b.y = 3 + i * (LANE + MIDH) + b.row * (LANEH + LANEGAP); b.h = LANEH; out.push(b); } } return {out, px, w: $('rtl').clientWidth}; }
function pairSpots(px) { const out = []; R.splits.forEach((s, i) => s.times.forEach((m, j) => { const x = (m + 1 - rview.a) * px; if (x > -10 && x < $('rtl').clientWidth + 10) out.push({x, m, s, i, j}); })); return out; }
function pairDraw() {
  const cvs = $('rtl'), t = cvs.getContext('2d'), d = cvs.width / (cvs.clientWidth || 1), {out, px, w} = pairBlocks(), LANEH = rtall ? 18 : 17, h = cvs.clientHeight, at = runAt().c, onPath = new Set(); for (let c = at; c; c = c.up) onPath.add(c);
  t.setTransform(d, 0, 0, d, 0, 0); t.clearRect(0, 0, w, h); t.textBaseline = 'middle'; t.textAlign = 'left'; t.font = (rtall ? 12 : 11) + 'px ' + MONO; const tones = [P.hue, P.other];
  for (const b of out) {
    const x = Math.max(b.x0, -2), x1 = Math.min(b.x1, w + 2), bw = Math.max(1, x1 - x - 1.5), hue = tones[b.side], y = b.y; if (!b.c) { t.fillStyle = P.line; t.fillRect(x, y + 5, bw, LANEH - 10); continue; }
    const c = b.c, alone = !(c.a && c.b), me = b.both && c.b.how === 'x' ? c.b : c['ab'[b.side]], on = onPath.has(c), full = c === at, hov = rhover === c; t.globalAlpha = 1; t.fillStyle = P.card; t.fillRect(x, y, bw, LANEH); t.fillStyle = hue; t.globalAlpha = full ? 1 : alone ? .34 : on ? .16 : 0; t.fillRect(x, y, bw, LANEH); t.globalAlpha = 1;
    if (me.mock) { ownHatch(t, x, y, bw, LANEH, c === at ? P.on : P.ink); t.setLineDash([4, 3]); }
    t.strokeStyle = me.how === 'x' ? P.red : me.mock ? P.ink : alone || on || hov ? hue : P.line; t.lineWidth = 1; t.strokeRect(x + .5, y + .5, bw - 1, LANEH - 1); t.setLineDash([]);
    if (bw > 26) { t.save(); t.beginPath(); t.rect(x, y, bw - 4, LANEH); t.clip(); t.fillStyle = full ? P.on : alone || on || hov ? P.ink : P.soft; t.fillText(rname(c), Math.max(x, 0) + 6 + (rtall && b.row === 0 && b.x0 <= 0 ? 18 : 0), y + LANEH / 2 + .5); t.restore(); }
  }
  if (rtall) [0, 1].forEach(i => { const y = 3 + i * (LANE + MIDH); t.fillStyle = tones[i]; t.fillRect(0, y, 18, LANEH); t.fillStyle = P.on; t.font = '600 12px ' + MONO; t.fillText('AB'[i], 5.5, y + LANEH / 2 + .5); });
  const x = (runNow() + .5 - rview.a) * px; t.fillStyle = P.ink; t.fillRect(x - 1, 0, 2, h);
  const y = pairMid(); if (rtall) { t.fillStyle = P.line; t.fillRect(0, y - .5, w, 1); } t.font = '600 11px ' + MONO; t.textAlign = 'center'; let last = -99;
  for (const s of pairSpots(px).sort((p, q) => p.x - q.x)) { const here = s.m === act.m, num = String(s.i + 1), near = s.x - last < 15; if (near && !here) { t.fillStyle = P.soft; t.fillRect(s.x - 1, y - 4, 2, 8); continue; } last = s.x; const r = 6 + num.length * 2; t.fillStyle = here ? P.ink : P.bg; t.fillRect(s.x - r, y - 7, r * 2, 14); t.strokeStyle = P.ink; t.lineWidth = 1; t.strokeRect(s.x - r + .5, y - 6.5, r * 2 - 1, 13); t.fillStyle = here ? P.on : P.ink; t.fillText(num, s.x, y + .5); } t.textAlign = 'left';
}
/* Where the numbers of the splits stand: between the two lanes, or on the upper row of the slim strip. */
const pairMid = () => rtall ? 3 + LANE + MIDH / 2 - 1 : 11.5;
function pairHit(x, y, px) { const spots = Math.abs(y - pairMid()) <= 9 ? pairSpots(px).map(s => [Math.abs(s.x - x), s]).filter(s => s[0] < 12).sort((p, q) => p[0] - q[0]) : []; return spots.length ? spots[0][1] : null; }
function pairTip(tip, hit) {
  if (hit.spot) { const s = hit.spot.s; return tip.append('Split ' + (hit.spot.i + 1) + ': ' + rname(s.c) + ', line ' + lineName(s.c.path, s.line), ...goesTwo(s).map((t, i) => el('small', {textContent: 'AB'[i] + ' ' + t}))); }
  const c = hit.b.c, r = c['ab'[hit.b.side]].read; tip.append((hit.b.both ? '' : 'AB'[hit.b.side] + '  ') + rname(c) + (c.mod ? '' : '(' + r.sends.join(', ') + ')'), el('small', {textContent: (c['ab'[hit.b.side]].how === 'x' ? r.back : 'Gave back ' + (r.back || 'nothing')) + (c.a && c.b ? pairBack(c).length ? hit.b.both ? ' in A, something else in B' : ' · another result in ' + 'BA'[hit.b.side] : '' : ' · only ' + 'AB'[hit.b.side] + ' comes here')}));
}
/* On the map: a part that only one of the runs went into carries its letter. */
function pairTag(n, q) {
  const [a, b] = act.real.sides, x = a.has(n), y = b.has(n); if (x === y || q.w < 26) return; const hue = x ? P.hue : P.other, s = Math.max(12, Math.min(18, 18 * (q.s || 1))); g.globalAlpha = 1; g.strokeStyle = hue; g.lineWidth = 1.5; g.strokeRect(q.x, q.y, q.w, q.h); g.fillStyle = hue; g.fillRect(q.x + q.w - s, q.y - s * .5, s, s); g.fillStyle = P.on; put(x ? 'A' : 'B', q.x + q.w - s * .5 - s * .2, q.y + .5, s * .66, CODEB);
}

/* ---- Choosing what to compare with ---- */
const pairOthers = run => (M.runs || []).filter(r => pairable(run, r));
function runCompare() {
  const run = R, live2 = runLive(), others = pairOthers(run).reverse(), box = $('rform'), c = run.call ? run.first : runAt().c, own = live2 && !c.mod && !c.again && !c.lost && Object.keys(c.args).length > 0 && runnable(c.n); runPause(); $('rsug').hidden = true;
  if (own && run.call && !others.length) return runForm(c.n, c, {run, call: c});
  box.textContent = ''; box.hidden = false; box.append(el('h3', {textContent: 'Compare this run with another one'}), el('p', {textContent: 'You see both along one timeline, and every place where they take a different path.'}));
  if (own) box.append(el('h4', {textContent: run.call ? 'The same function, with other values' : 'The step you are on, with other values'}), el('div', {className: 'lst'}, el('button', {textContent: rname(c) + ' with other values', onclick: () => runForm(c.n, c, {run, call: c})})));
  if (live2 && !run.call) { const i = el('input', {type: 'text', value: run.command, spellcheck: false, ariaLabel: 'The other command'}), say = el('p', {}), b = el('button', {className: 'go', textContent: 'Run it and compare'}); b.onclick = async () => { if (rbusy || !i.value.trim()) return; b.disabled = true; b.textContent = 'Running…'; const r = await runAsk({command: i.value.trim()}); b.disabled = false; b.textContent = 'Run it and compare'; if (!r.events || !r.events.length) return say.textContent = 'Nothing to compare. ' + (r.error || ''); (M.runs = M.runs || []).push(r); if (!pairShow(run, null, r, null)) { runShow(run); runCompare(); $('rform').append(el('p', {textContent: 'That command ran, but it has no function in common with this run.'})); } }; i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') b.click(); if (e.key === 'Escape') i.blur(); }); box.append(el('h4', {textContent: 'The same command, changed'}), el('div', {className: 'cmd'}, i, b), say); }
  if (others.length) box.append(el('h4', {textContent: 'A run you already have'}), el('div', {className: 'lst'}, ...others.map(r => el('button', {textContent: bothName(r), onclick: () => pairShow(run, null, r, null)}))));
  if (!own && !others.length && !live2) box.append(el('p', {textContent: 'There is no other run in this page that goes through the same code.'}));
  box.append(el('div', {className: 'does'}, el('button', {textContent: 'Cancel', onclick: () => { box.hidden = true; runSize(); runTo(act.m, {fresh: true}); }}))); runSize(); runTo(act.m, {fresh: true});
}
/* Asks the command in your terminal to run something. */
/* A run can take minutes when much has to be built first: from the third second on, a line says what it is at and for how long. */
function runWait() {
  const from = Date.now(), box = $('rwait'); if (!box) return () => {}; let over = false;
  const timer = setInterval(async () => {
    const s = Math.round((Date.now() - from) / 1000); if (s < 3) return; let d = {}; try { d = await (await fetch('/doing')).json(); } catch {} if (over) return;
    const text = d.text || 'running', say = (d.side === 0 ? 'Before the edit: ' : d.side === 1 ? 'After the edit: ' : '') + text; box.replaceChildren(el('b', {textContent: say[0].toUpperCase() + say.slice(1)}), ', ' + (s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + s % 60 + ' s') + ' in all.' + (/^build/.test(text) && s > 15 && d.side !== 1 ? ' The first build of a project takes the longest.' : ''));
    if (box.hidden) { box.hidden = false; runSize(); }
  }, 1000);
  return () => { over = true; clearInterval(timer); if (!box.hidden) { box.hidden = true; runSize(); } };
}
async function runAsk(what, to = '/run') { rbusy = true; const done = runWait(); try { const res = await fetch(to, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({token: M.live.token, ...what})}), r = await res.json(); return res.ok ? r : {error: r.error || 'The run could not start.'}; } catch { return {error: 'The map is no longer running in your terminal. Start it again there.'}; } finally { rbusy = false; done(); } }
/* A page made with --compare opens on its last two runs. */
function pairOpen() { const runs = (M.runs || []).filter(r => r.events && r.events.length); runBuild(); const [x, y] = runs.slice(-2); if (y && x.side === 0 && y.side === 1) { bothShow(x, y); return true; } return runs.length > 1 && pairShow(runs[runs.length - 2], null, runs[runs.length - 1], null); }
