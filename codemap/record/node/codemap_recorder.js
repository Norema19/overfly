'use strict';
/* Records a real run of a Node program for the code map. It is loaded before the program (NODE_OPTIONS=--require).
   It talks to this process's own debugger, from inside: every place in the project's files where a debugger can stop
   gets a stop, and at each one the call, the line and the real values are written down. Everything outside the project
   runs at full speed. Nothing in the program is changed, and no port is opened. */
(() => {
const tracePath = process.env.CODEMAP_TRACE, root = process.env.CODEMAP_ROOT; if (!tracePath || !root) return;
let wt = null; try { wt = require('worker_threads'); } catch {} if (wt && !wt.isMainThread) return;
const inspector = require('inspector'), fs = require('fs'), path = require('path'), url = require('url');
const session = new inspector.Session(); try { session.connect(); } catch { return; }
const post = (m, p) => { let out = null; session.post(m, p || {}, (err, r) => { out = err ? null : r; }); return out; };
const limit = +process.env.CODEMAP_MAX_EVENTS || 200000, maxMs = (+process.env.CODEMAP_MAX_SECONDS || 120) * 1000, me = __filename;
const rootReal = (() => { try { return fs.realpathSync(root); } catch { return root; } })();
const started = Date.now(), files = [], fileIdx = new Map(), scripts = new Map(), events = [], values = [], valueIdx = new Map();
let full = false, saved = false, lastError, lastFail = '';

/* ---- Mocks: chosen functions give a value, or fail, instead of running (codemap_place.js puts the question in) ---- */
const place = require('./codemap_place.js'), {isDeepStrictEqual} = require('util');
const mocks = JSON.parse(process.env.CODEMAP_MOCKS || '[]').map((m, no) => ({...m, no, used: m.rules.map(() => 0), passed: 0, ready: false})).filter(m => /\.[cm]?[jt]sx?$/.test(m.file)), entries = place.spec(mocks);
let quiet = false, answer, through = null;
/* Better no run at all than a run in which something that should be skipped happens for real. */
function refuse(text) { try { fs.writeSync(2, 'codemap: ' + text + '\n'); } catch {} process.reallyExit ? process.reallyExit(2) : process.exit(2); }
const said = new Map();
/* A class or function of the project by its name: from the copy the program itself loaded, when there is one. */
function named(m, name) {
  const file = m.names && m.names[name]; if (!file) return undefined; if (globalThis.__codemapNames && name in globalThis.__codemapNames) return globalThis.__codemapNames[name]; if (said.has(name)) return said.get(name);
  let mod; try { const full = path.join(rootReal, file), Module = require('module'); mod = Module.createRequire(full)(full); } catch (e) { refuse('Could not read a value in the mock of ' + m.qualname + ': ' + file + ' could not be loaded for ' + name + ': ' + (e && e.message)); }
  const v = mod && name in mod ? mod[name] : mod && mod.default && (mod.default.name === name ? mod.default : mod.default[name]) || (mod && mod.name === name ? mod : undefined); said.set(name, v); return v;
}
function valueOf(m, item, have) {
  if (item.kind === 'text') return item.value; const text = item.value.trim().replace(/;$/, ''), scope = {};
  try { for (const w of text.matchAll(/[A-Za-z_$][\w$]*/g)) if (!(w[0] in scope) && !(w[0] in have)) { const v = named(m, w[0]); if (v !== undefined) scope[w[0]] = v; else if (w[0] === 'mock' && !(m.names && m.names.mock)) scope.mock = require('./codemap_standin.js').mock; }
    for (const k in have) if (k !== 'this' && /^[A-Za-z_$][\w$]*$/.test(k)) scope[k] = have[k];
    return new Function(...Object.keys(scope), 'return (' + text + '\n)').apply(have.this, Object.values(scope)); }
  catch (e) { refuse('Could not read a value in the mock of ' + m.qualname + ': ' + (e && e.name) + ': ' + (e && e.message) + '\n  ' + item.value); }
}
const alike = (a, b) => typeof a === 'number' && typeof b === 'number' ? a === b || Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b)) : isDeepStrictEqual(a, b);
if (mocks.length) {
  const hidden = v => ({value: v, enumerable: false, configurable: true});
  /* The first rule that holds. True when there is an answer; an error to give is thrown. */
  const choose = (m, args, me, tell) => {
    const have = {...args, this: me};
    for (let k = 0; k < m.rules.length; k++) {
      const r = m.rules[k]; if (r.times && m.used[k] >= r.times) continue; let v; quiet = true;
      try { if (r.when === 'test' ? !valueOf(m, {kind: 'expr', value: r.test}, have) : r.when === 'values' && !Object.entries(r.values || {}).every(([n, w]) => n in args && alike(args[n], valueOf(m, w, have)))) continue; if (r.then !== 'real' && r.value) v = valueOf(m, r.value, have); } finally { quiet = false; }
      m.used[k]++; if (r.then === 'real') break;
      tell(k);
      if (r.then === 'fail') throw typeof v === 'string' || v === undefined ? new Error(v || '') : v;
      answer = v; return true;
    }
    m.passed++; return false;
  };
  Object.defineProperty(globalThis, '__codemapMock', hidden((no, args, me) => {
    if (quiet) return false; if (through === no) { through = null; return false; } const m = mocks.find(m => m.no === no); if (!m) return false;
    return choose(m, args, me, k => { const t = stack[stack.length - 1]; if (t && t.mock === no && !t.told && !saved && !full) { t.told = true; events.push(['m', no, k]); } });
  }));
  /* A call of something that has no code of the project to put a question in: a library's function, or a method that is only promised. */
  const look = v => { try { hidden2 = v; const r = post('Runtime.evaluate', {expression: 'globalThis.__codemapLook()', generatePreview: true}); return keep(r && r.result ? seeDeep(r.result, 2) : {'~': '?'}); } catch { return {'~': '?'}; } finally { hidden2 = undefined; } }; let hidden2;
  Object.defineProperty(globalThis, '__codemapLook', hidden(() => hidden2));
  const via = (no, k, on, name, how) => {
    const m = mocks.find(m => m.no === no), bare = how.includes('f'); if (!bare && (on === null || on === undefined)) return how.includes('q') ? undefined : on[name]; const fn = bare ? on : on[name];
    return (...args) => {
      const real = () => { if (typeof fn !== 'function') throw new TypeError(name + ' is not a function'); return Reflect.apply(fn, bare ? undefined : on, args); }; if (quiet || !m) return real();
      const known = m.outside ? [] : (m.params || []).map(p => p.name), have = {}, shown = {}; args.forEach((v, i) => { have['arg' + (i + 1)] = v; if (known[i]) have[known[i]] = v; shown[known[i] || 'arg' + (i + 1)] = v; });
      const promised = how.includes('w') || fn === globalThis.fetch || typeof fn === 'function' && fn.constructor && fn.constructor.name === 'AsyncFunction' || /:\s*Promise\b[^)]*$/.test(m.signature || ''); let told = false;
      const done = (kind, v) => { if (told && !full && !saved) { events.push([kind, look(v)]); if (stack.length) stack[stack.length - 1].line = 0; soon(1000); } };
      let hit; try {
        hit = choose(m, have, bare ? undefined : on, rule => {
          if (saved || full) return; told = true; if (stack.length && stack[stack.length - 1].ended) leave('r', stack[stack.length - 1].ret); const c = m.at[k], put = {}; for (const n in shown) put[n] = look(shown[n]);
          events.push(['c', fileOf(m.outside ? c.file : m.file), m.outside ? c.line : m.start, m.qualname, put]); events.push(['m', no, rule]);
        });
      } catch (e) { done('x', e); if (promised) return Promise.reject(e); throw e; }
      if (!hit) { const before = through; through = no; try { return real(); } finally { through = before; } }
      const v = answer; answer = undefined; done('r', v); return promised && !(v && typeof v.then === 'function') ? Promise.resolve(v) : v;
    };
  };
  Object.defineProperty(globalThis, '__codemapVia', hidden(via));
  Object.defineProperty(globalThis, '__codemapGiven', hidden(() => { const v = answer; answer = undefined; return v; }));
  /* ES modules get the question while they are loaded. */
  try { const Module = require('module'), hooks = url.pathToFileURL(path.join(__dirname, 'codemap_hooks.mjs')); if (Module.register) Module.register(hooks); } catch (e) { refuse('Could not mock in ES modules: ' + (e && e.message)); }
}
/* A script was read and has not started: the question goes in now. */
function mock(sc, id, isModule) {
  const mine = entries.filter(m => sc.map ? sc.map.rels.includes(m.file) : m.file === sc.rel), not = (m, why) => refuse('Could not mock ' + m.name + ': ' + why); if (!mine.length) return;
  let {scriptSource: text} = post('Debugger.getScriptSource', {scriptId: id}) || {}; if (!text) return;
  const has = m => m.call ? text.includes(place.VIA + m.no + ',' + m.k + ',') : text.includes(place.MARK + m.no + ','), lost = m => (m.call ? 'its call on line ' + m.line + ' of ' + m.file : 'it') + ' was not found' + (m.call ? '' : ' in ' + m.file) + ' as it runs.';
  if (!text.includes(place.MARK) && !text.includes(place.VIA)) {
    const starts = [0]; for (let j = text.indexOf('\n'); j >= 0; j = text.indexOf('\n', j + 1)) starts.push(j + 1);
    const at = i => { let a = 0, b = starts.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (starts[c] <= i) a = c; else b = c - 1; } return {scriptId: id, lineNumber: a, columnNumber: i - starts[a]}; };
    const made = place.put(text, mine, (i, file) => { const w = where(at(i)); return w && w.rel === file ? w.line : 0; }, !sc.map);
    if (!made.count) { if (!sc.map || text.length > 200) not(mine[0], lost(mine[0])); return; }
    if (made.missing.length) not(made.missing[0], lost(made.missing[0]));
    const done = isModule ? null : post('Debugger.setScriptSource', {scriptId: id, scriptSource: made.text}); if (!done || done.exceptionDetails || done.status && done.status !== 'Ok') not(mine[0], 'this Node (' + process.version + ') did not let ' + mine[0].file + ' change. Node 20 or later can.');
    text = made.text; sc.shifted = true;
  } else if (mine.some(m => !has(m))) { const m = mine.find(m => !has(m)); not(m, lost(m)); }
  if (text.includes(place.AFTER)) sc.shifted = true; for (const m of mine) mocks.find(k => k.no === m.no).ready = true; sc.pieces = place.pieces(text); const nos = [...text.matchAll(/globalThis\.__codemapMock\((\d+)/g)].map(q => +q[1]); sc.pieces.forEach((p, i) => p.push(nos[i])); if (sc.shifted) sc.shifts = place.shifts(text, sc.pieces);
}
/* The question of a mock this place is in, if any. */
const pieceAt = loc => { const sc = scripts.get(loc.scriptId), c = loc.columnNumber || 0; return sc && sc.pieces && sc.pieces.find(p => p[0] === loc.lineNumber && c >= p[1] && c < p[2]) || null; };

/* Which scripts belong to the project: files under its folder, outside node_modules. */
function ownFile(u) {
  if (!u) return null; let p = u; if (u.startsWith('file:')) { try { p = url.fileURLToPath(u); } catch { return null; } } else if (!path.isAbsolute(u)) return null;
  try { p = fs.realpathSync(p); } catch {}
  if (!p.startsWith(rootReal + path.sep) || p.includes(path.sep + 'node_modules' + path.sep) || p === me) return null;
  return path.relative(rootReal, p).split(path.sep).join('/');
}
const fileOf = rel => { let i = fileIdx.get(rel); if (i === undefined) { i = files.length; files.push(rel); fileIdx.set(rel, i); } return i; };
session.on('Debugger.scriptParsed', ({params: s}) => {
  const sc = {rel: ownFile(s.url), url: s.url, map: null}; scripts.set(s.scriptId, sc);
  /* Code that was translated first, such as TypeScript, says where each place came from. */
  if (s.sourceMapURL && (sc.rel || /^(file:|\/|[A-Za-z]:\\)/.test(s.url || ''))) { try { sc.map = readMap(s.sourceMapURL, s.url); } catch {} if (sc.map && !sc.map.any) sc.map = null; }
  if (mocks.length && (sc.rel || sc.map)) mock(sc, s.scriptId, s.isModule);
  if ((sc.rel || sc.map) && !saved && !full) try { arm(s.scriptId); } catch {}
});
function readMap(ref, scriptUrl) {
  let text, base = scriptUrl.startsWith('file:') ? url.fileURLToPath(scriptUrl) : scriptUrl;
  if (ref.startsWith('data:')) { const i = ref.indexOf(','); text = /;base64/.test(ref.slice(0, i)) ? Buffer.from(ref.slice(i + 1), 'base64').toString('utf8') : decodeURIComponent(ref.slice(i + 1)); }
  else { const p = ref.startsWith('file:') ? url.fileURLToPath(ref) : path.resolve(path.dirname(base), ref); text = fs.readFileSync(p, 'utf8'); base = p; }
  const m = place.readMap(text), lines = m && m.lines; let any = false; if (!m) return null;
  const rels = m.sources.map(src => { if (!src) return null; let p = src.startsWith('file:') ? url.fileURLToPath(src) : path.resolve(path.dirname(base), m.sourceRoot, src.replace(/^webpack:\/\/[^/]*\//, '')); return ownFile(p); });
  for (const r of rels) if (r) any = true; return {rels, lines, any};
}
/* Where a place in a running script is in the project: file and line, both as written by hand. */
function where(loc, strict) {
  const sc = scripts.get(loc.scriptId); if (!sc) return null;
  const moved = sc.map && sc.shifts && sc.shifts.get(loc.lineNumber); if (moved) { let col = loc.columnNumber || 0, less = 0; for (const p of moved) { if (col >= p[2]) less += p[3]; else { if (col > p[1]) col = p[1]; break; } } loc = {...loc, columnNumber: Math.max(0, col - less)}; }
  if (sc.map) { const row = sc.map.lines[loc.lineNumber]; if (!row) return null; let hit = strict ? null : row[0]; for (const seg of row) { if (seg[0] <= (loc.columnNumber || 0)) hit = seg; else break; } if (!hit) return null; const rel = sc.map.rels[hit[1]]; return rel ? {rel, line: hit[2] + 1} : null; }
  return sc.rel ? {rel: sc.rel, line: loc.lineNumber + 1} : null;
}

/* A value as the debugger shows it, without running any code of the program. */
function seeProp(p) {
  if (p.type === 'undefined') return {'~': 'undefined'}; if (p.subtype === 'null') return null;
  if (p.type === 'number') { const n = Number(p.value); return Number.isFinite(n) && String(n) === p.value ? n : {'~': 'number', '=': p.value}; }
  if (p.type === 'boolean') return p.value === 'true'; if (p.type === 'string') return p.value;
  if (p.type === 'function') return {'~': 'function', '=': (p.value || '').replace(/^(async )?(function\*?|class)\s*/, '').split('(')[0].trim() || 'function'};
  if (p.valuePreview) return seePreview(p.valuePreview);
  return {'~': p.subtype === 'array' ? 'Array' : (p.value || p.type), '=': p.value || ''};
}
function seePreview(v) {
  const name = (v.description || v.type || '').replace(/\(\d+\)$/, '');
  if (v.subtype === 'array' || v.subtype === 'typedarray') { const n = +((v.description || '').match(/\((\d+)\)$/) || [0, v.properties.length])[1]; return {'~': name || 'Array', n, i: v.properties.filter(p => /^\d+$/.test(p.name)).map(seeProp)}; }
  if (v.subtype === 'map' || v.subtype === 'set') { const n = +((v.description || '').match(/\((\d+)\)$/) || [0, (v.entries || []).length])[1]; return v.subtype === 'map' ? {'~': name, n, k: (v.entries || []).map(e => [e.key ? seePreview(e.key) : null, seePreview(e.value)])} : {'~': name, n, i: (v.entries || []).map(e => seePreview(e.value))}; }
  if (v.subtype === 'error' || v.subtype === 'date' || v.subtype === 'regexp' || v.subtype === 'promise') { const first = (v.description || '').split('\n')[0].slice(0, 300); if (v.subtype !== 'error') return {'~': name, '=': first}; const i = first.indexOf(': '); return {'~': i > 0 ? first.slice(0, i) : first || 'Error', '=': i > 0 ? first.slice(i + 2) : ''}; }
  if (v.type !== 'object') return seeProp({type: v.type, subtype: v.subtype, value: v.description});
  const pairs = v.properties.map(p => [p.name, seeProp(p)]), out = name === 'Object' ? {'~': 'Object', n: pairs.length + (v.overflow ? 1 : 0), k: pairs} : {'~': name, f: pairs}; if (v.overflow) out.more = 1; return out;
}
function seeRemote(o) {
  if (!o) return {'~': 'undefined'}; if (o.type === 'undefined') return {'~': 'undefined'}; if (o.subtype === 'null') return null;
  if (o.type === 'number') return typeof o.value === 'number' ? o.value : {'~': 'number', '=': o.unserializableValue || o.description};
  if (o.type === 'boolean' || o.type === 'string') return o.value; if (o.type === 'bigint') return {'~': 'bigint', '=': o.description};
  if (o.type === 'symbol') return {'~': 'symbol', '=': o.description};
  if (o.type === 'function') return {'~': 'function', '=': (o.description || '').replace(/^(async )?(function\*?|class)\s*/, '').split(/[({]/)[0].trim() || 'function'};
  if (o.preview) return seePreview(o.preview);
  { const first = (o.description || '').split('\n')[0].slice(0, 300); if (o.subtype === 'error') { const i = first.indexOf(': '); return {'~': i > 0 ? first.slice(0, i) : o.className || 'Error', '=': i > 0 ? first.slice(i + 2) : ''}; } return {'~': o.className || o.subtype || 'object', '=': first === o.className ? '' : first}; }
}
/* One level further than the debugger's short look: the fields of an object, each with its own short look. */
function seeDeep(o, depth = 1, room = {n: 40}) {
  const v = seeRemote(o); if (!o || !o.objectId || !v || typeof v !== 'object' || o.type !== 'object' || /^(error|date|regexp|proxy)$/.test(o.subtype || '') || room.n-- <= 0) return v;
  const r = post('Runtime.getProperties', {objectId: o.objectId, ownProperties: true, generatePreview: true}); if (!r) return v;
  if (o.subtype === 'promise') { const inner = r.internalProperties || [], state = inner.find(p => p.name === '[[PromiseState]]'), res = inner.find(p => p.name === '[[PromiseResult]]'); return state && state.value && state.value.value === 'fulfilled' && res ? (res.value.subtype === 'promise' ? seeRemote(res.value) : seeDeep(res.value, depth, room)) : {'~': 'Promise', '=': state && state.value ? state.value.value : 'pending'}; }
  const inside = p => depth > 0 && p.value.type === 'object' && p.value.objectId && !p.value.subtype || depth > 0 && p.value.subtype === 'array' ? seeDeep(p.value, depth - 1, room) : seeRemote(p.value);
  const own = r.result.filter(p => p.value && p.enumerable !== false || p.value && /^\d+$/.test(p.name)).slice(0, 60);
  if (o.subtype === 'array' || o.subtype === 'typedarray') { v.i = own.filter(p => /^\d+$/.test(p.name)).map(inside); return v; }
  if (o.subtype === 'map' || o.subtype === 'set') return v;
  const pairs = own.map(p => [p.name, inside(p)]); delete v['=']; if (v.k || v['~'] === 'Object') { v.k = pairs; v.n = pairs.length; } else v.f = pairs; return v;
}
/* Long values are written once and pointed to. */
function keep(v) { if (v === null || typeof v !== 'object') { if (typeof v !== 'string' || v.length < 40) return v; } const s = JSON.stringify(v); if (s.length < 40) return v; let i = valueIdx.get(s); if (i === undefined) { i = values.length; values.push(v); valueIdx.set(s, i); } return [i]; }

/* The names a function can see right now: its own and those of the blocks it is in. */
function locals(frame) {
  const out = {}; for (const sc of frame.scopeChain) { if (sc.type !== 'local' && sc.type !== 'block' && sc.type !== 'catch') continue; const r = post('Runtime.getProperties', {objectId: sc.object.objectId, ownProperties: true, generatePreview: true}); if (!r) continue; for (const p of r.result) if (!(p.name in out) && p.value) out[p.name] = p.value; if (sc.type === 'local') break; }
  return out;
}
const stack = [];                                           /* the project's functions that are running, outermost first */
function changes(top, now) { const ch = {}; let any = false; for (const k in now) { const o = now[k], s = o.type === 'undefined' ? 'u' : JSON.stringify(seeRemote(o)); if (top.seen[k] !== s) { top.seen[k] = s; if (o.type !== 'undefined') { ch[k] = keep(seeDeep(o)); any = true; } } } return any ? ch : null; }
function leave(how, v) { const f = stack.pop(); if (!f) return; const ev = [how, keep(v === undefined ? {'~': 'undefined'} : v)]; if (f.late) ev.push(f.late); events.push(ev); if (stack.length) stack[stack.length - 1].line = 0; }

const waiting = new Map(), firsts = new Map();                                  /* functions that stopped at an await or a yield, by where they are written */
/* A stop costs about a millisecond. A function called very often, or a line that runs very often, is recorded
   for its first rounds only; after that its stops are taken away and it runs at full speed. */
const CALLS = 200, HITS = 600, hits = new Map(), fns = new Map(); let thinned = 0, stopsSet = 0;
function drop(id) { if (post('Debugger.removeBreakpoint', {breakpointId: id}) !== null) thinned++; hits.delete(id); }
function paused({callFrames, reason, data, hitBreakpoints}) {
  if (quiet) return;
  if (reason === 'exception' || reason === 'promiseRejection') { lastError = data ? seeRemote(data) : {'~': 'Error'}; return; }
  { const f0 = callFrames[0], fl0 = f0.functionLocation, key0 = fl0 ? fl0.scriptId + ':' + fl0.lineNumber + ':' + fl0.columnNumber : null; let fn = key0 && fns.get(key0); if (key0 && !fn) fns.set(key0, fn = {calls: 0, ids: new Set(), off: false});
    for (const id of hitBreakpoints || []) { if (fn) fn.ids.add(id); const n = (hits.get(id) || 0) + 1; hits.set(id, n); if (n > HITS || fn && fn.off) drop(id); }
    if (fn && fn.off) return; }
  /* The project's frames of this moment, outermost first. */
  /* Helpers that a translator such as esbuild adds are not the project's own code. */
  const helper = f => { const sc = scripts.get(f.location.scriptId); if (!sc || !sc.map) return false; if (/^(__[A-Za-z]\w*|<static_initializer>|<instance_members_initializer>)$/.test(f.functionName)) return true; const fl = f.functionLocation; return !!fl && !(fl.lineNumber === 0 && fl.columnNumber <= 0) && !where(fl, true); }; if (helper(callFrames[0])) return;
  const mine = []; for (let i = callFrames.length - 1; i >= 0; i--) { const f = callFrames[i], at = helper(f) ? null : where(f.location); if (!at) continue; const fl = f.functionLocation, start = fl && where(fl); mine.push({f, at, start, key: fl ? fl.scriptId + ':' + fl.lineNumber + ':' + fl.columnNumber : f.location.scriptId + ':top'}); }
  if (!mine.length) return;
  /* A function that stood at its end last time has left by now. */
  if (stack.length && stack[stack.length - 1].ended) leave('r', stack[stack.length - 1].ret);
  let same = 0; while (same < stack.length && same < mine.length && stack[same].key === mine[same].key) same++;
  while (stack.length > same) { const t = stack[stack.length - 1]; if (t.ended) leave('r', t.ret); else if (lastError) leave('x', lastError); else { if (!waiting.has(t.key)) waiting.set(t.key, []); waiting.get(t.key).push(t.seen); leave('y', {'~': 'pause', '=': 'it waits here, or hands out a value'}); } }
  lastError = undefined;
  for (let i = same; i < mine.length; i++) {
    const m = mine[i], top = i === mine.length - 1, fl = m.f.functionLocation, mod = !fl || !m.f.functionName && fl.lineNumber === 0 && fl.columnNumber <= 0;   /* a file being loaded */
    const fr = {key: m.key, seen: {}, mod, ended: false, line: 0}; stack.push(fr); { const p = mocks.length && top && pieceAt(m.f.location); if (p) fr.mock = p[3]; }
    { const fn = fns.get(m.key); if (fn && !mod && ++fn.calls >= CALLS) { fn.off = true; for (const id of fn.ids) drop(id); fn.ids.clear(); } }
    /* A function seen for the first time shows where its first stop is; later, standing elsewhere means it goes on after a wait. */
    const here = m.f.location.lineNumber + ':' + (m.f.location.columnNumber || 0), list = waiting.get(m.key); let back = false;
    if (top && fl) { if (!firsts.has(m.key) && !list) firsts.set(m.key, here); back = !!list && firsts.get(m.key) !== here; } else if (!top && list) back = true;
    if (back) { fr.seen = list.shift(); if (!list.length) waiting.delete(m.key); }
    let args = {}; if (top && !mod && !back) { const now = locals(m.f); for (const k in now) { const o = now[k]; fr.seen[k] = o.type === 'undefined' ? 'u' : JSON.stringify(seeRemote(o)); if (o.type !== 'undefined') args[k] = keep(seeDeep(o, 2)); } const t = m.f.this; if (t && t.type === 'object' && t.className && !/^(Object|global|Window)$/.test(t.className) && t.subtype !== 'null') args = Object.assign({this: keep(seeDeep(t, 2))}, args); }
    const ev = ['c', fileOf(m.at.rel), mod ? 0 : (m.start || m.at).line, mod ? '<module>' : m.f.functionName || '(anonymous)', args]; if (back) ev.push(1); events.push(ev);
  }
  const m = mine[mine.length - 1], top = stack[stack.length - 1], line = m.at.line, last = events[events.length - 1];
  const ch = top.mod ? null : changes(top, locals(m.f));
  /* What changed since the last stop is told with the line reached now: the line before it set it. */
  let put = false; if (ch && last[0] === 'c' && last[5]) { Object.assign(last[4], ch); put = true; }
  if (m.f.returnValue !== undefined) { top.ended = true; top.ret = top.mod ? undefined : seeDeep(m.f.returnValue); if (ch && !put) top.late = Object.assign(top.late || {}, ch); return; }
  if (mocks.length && pieceAt(m.f.location)) return;          /* the question of the mock, not a line of the program */
  /* Several stops on one line are one moment, unless something changed in between. */
  if (last[0] === 'l' && top.line === line && (!ch || put)) return;
  top.line = line; events.push(ch && !put ? ['l', line, ch] : ['l', line]);
}
/* When a file of the project is loaded, before it starts, every place in it where the debugger can stop gets a stop. Everything else runs at full speed. */
function arm(scriptId) {
  const s = scripts.get(scriptId); if (!s || !(s.rel || s.map) || s.armed) return; s.armed = true; s.stops = new Set();
  const r = post('Debugger.getPossibleBreakpoints', {start: {scriptId, lineNumber: 0, columnNumber: 0}}); if (!r) return;
  /* The first stop of every function tells a fresh call from one that goes on after a wait. */
  for (const l of r.locations) s.stops.add(l.lineNumber + ':' + (l.columnNumber || 0));
  for (const l of r.locations) post('Debugger.setBreakpoint', {location: {scriptId, lineNumber: l.lineNumber, columnNumber: l.columnNumber}});
  stopsSet += r.locations.length;
}
session.on('Debugger.paused', ({params}) => {
  if (saved || full) return;
  try { paused(params); } catch (e) { lastFail = String(e && e.stack || e); }
  if (events.length >= limit || Date.now() - started > maxMs) { full = true; /* with mocks, files that are still to come must be changed too */ if (mocks.length) { post('Debugger.setBreakpointsActive', {active: false}); post('Debugger.setPauseOnExceptions', {state: 'none'}); } else post('Debugger.disable'); }
  /* Soon after the outermost function of the project is done, and at least every second while it runs. */
  soon(stack.length <= 1 && (!stack.length || stack[0].ended) ? 40 : 1000);
});
/* The recording is written when the program ends, and also every little while, because a test runner may
   stop its helpers without letting them end. */
let wrote = -1, took = 0;
function write() {
  if (wrote === events.length) return; wrote = events.length; const t = Date.now(), out = tracePath.replace('%p', String(process.pid));
  /* Functions still running are closed in the written copy only. */
  const open = stack.map((t, i) => { const f = stack[stack.length - 1 - i]; return [f.ended || !lastError || !saved ? 'r' : 'x', f.ended ? keep(f.ret === undefined ? {'~': 'undefined'} : f.ret) : saved && lastError ? keep(lastError) : {'~': 'undefined'}]; });
  try { fs.writeFileSync(out + '.part', JSON.stringify({version: 1, language: 'javascript', node: process.version, way: 'inspector', thinned: thinned || undefined, argv: process.argv.slice(1), seconds: (Date.now() - started) / 1000, full, files, values, events: events.concat(open), mocks: mocks.length ? mocks.map(m => ({no: m.no, used: m.used, passed: m.passed, ready: m.ready})) : undefined, trouble: lastFail || undefined})); fs.renameSync(out + '.part', out); } catch {}
  took = Date.now() - t;
}
function save() { if (saved) return; saved = true; try { post('Debugger.disable'); } catch {} wrote = -1; write(); }
process.on('exit', save);
/* Stopped from outside: write first, then stop as asked, unless the program has its own way of stopping. */
process.once('SIGTERM', () => { if (process.listenerCount('SIGTERM')) { wrote = -1; write(); } else { save(); process.kill(process.pid, 'SIGTERM'); } });
let due = null, last = 0, dueAt = 0;
/* Some runners stop their helper within a few milliseconds after the last test, so a short recording is written at once. */
function soon(ms) { if (saved) return; if (ms < 100 && took < 8 && Date.now() - last > 5 + took * 25) { last = Date.now(); return write(); } ms = Math.max(ms, took * 25 - (Date.now() - last)); const at = Date.now() + ms; if (due && at >= dueAt) return; clearTimeout(due); dueAt = at; due = setTimeout(() => { due = null; if (saved) return; last = Date.now(); write(); }, ms); if (due.unref) due.unref(); }
/* A debugger is attached, from inside. Test runners such as Vitest ask for that before they hand out the source
   maps of translated code, and before they stop a slow test; without a port there is no address, so they get this one. */
try { const real = inspector.url; inspector.url = function () { return real.call(inspector) || 'ws://127.0.0.1:0/codemap-recorder'; }; } catch {}
post('Debugger.enable', {maxScriptsCacheSize: 0}); post('Runtime.enable');
post('Debugger.setPauseOnExceptions', {state: 'all'});
})();
