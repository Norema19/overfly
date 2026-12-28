'use strict';
/* Calls one function of the project with the values typed into the code map, or the steps of a flow one after
   another, so that the recorder can write down what they do. The values come as text, or as JavaScript that is
   read here. A step of a flow can keep its result under a name that later steps use, and say what it should give
   back; how it went goes to the file CODEMAP_SAID names, one line of JSON for each step. */
const path = require('path'), url = require('url'), util = require('util'), fs = require('fs');
const stop = text => { process.stderr.write('codemap: ' + text + '\n'); process.exit(2); };
const show = v => { try { return util.inspect(v, {depth: 4, breakLength: 120}).slice(0, 2000); } catch { return 'a ' + typeof v; } };
(async () => {
  const ask = JSON.parse(process.env.CODEMAP_CALL), root = process.env.CODEMAP_ROOT;
  const load = async file => { const m = await import(url.pathToFileURL(path.join(root, file)).href); return m; };
  /* A name is looked for among what the file gives out, the way either kind of module does it. */
  const pick = (m, name) => name in m ? m[name] : m.default && (typeof m.default === 'object' || typeof m.default === 'function') && name in m.default ? m.default[name] : m.default && m.default.name === name ? m.default : undefined;
  const module = async file => { try { return await load(file); } catch (e) { stop('Could not load ' + file + ':\n' + (/\.tsx?$/.test(file) && /Unknown file extension|ERR_UNKNOWN_FILE_EXTENSION|SyntaxError|ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX/.test(String(e && (e.code || '') + e)) && !process.env.CODEMAP_TS ? 'This Node (' + process.version + ') cannot load this TypeScript file by itself. Add tsx to the project (npm install --save-dev tsx) and try again.' : (e && e.stack || e))); } };
  const project = {}, seen = async names => { for (const [name, file] of Object.entries(names || {})) { if (name in project) continue; try { const v = pick(await load(file), name); if (v !== undefined) project[name] = v; } catch {} } };
  const given = mod => { const scope = {}; for (const m of [mod.default && typeof mod.default === 'object' ? mod.default : {}, mod]) for (const k of Object.keys(m)) if (k !== 'default' && /^[A-Za-z_$][\w$]*$/.test(k)) scope[k] = m[k]; return scope; };
  /* The values of mocks can name classes too: those are loaded here, once. */
  for (const m of JSON.parse(process.env.CODEMAP_MOCKS || '[]')) if (/\.[cm]?[jt]sx?$/.test(m.file)) await seen(m.names);
  globalThis.__codemapNames = project; Object.defineProperty(globalThis, '__codemapNames', {enumerable: false});
  const {mock} = require('./codemap_standin.js');
  const read = (item, what, scope) => { if (item.kind === 'text') return item.value; if (item.kind === 'none') return undefined; try { scope = {mock, ...scope}; return new Function(...Object.keys(scope), 'return (' + item.value + '\n)')(...Object.values(scope)); } catch (e) { stop('Could not read the value for ' + what + ': ' + (e && e.name) + ': ' + (e && e.message) + '\n  ' + item.value); } };
  /* One function with its inputs read: what is given back makes the call. */
  const ready = (ask, mod, scope) => {
    const parts = ask.qualname.split('.'), first = pick(mod, parts[0]);
    if (first === undefined) stop(parts[0] + ' is not given out by ' + ask.file + ' (not exported), so it cannot be called from outside. Export it, or run a command or test that uses it.');
    const args = []; for (const item of ask.args || []) { const v = read(item, item.name.replace(/^\.\.\./, ''), scope); if (item.name.startsWith('...')) args.push(...(v || [])); else args.push(v); }
    if (parts.length === 1) return () => first(...args);
    if (parts[1] === 'constructor') return () => new first(...args);
    if (typeof first === 'function' && first.prototype && typeof first.prototype[parts[1]] === 'function' && ask.self) { const on = read(ask.self, 'the object it is called on', scope); return () => first.prototype[parts[1]].apply(on, args); }
    if (typeof first[parts[1]] === 'function') return () => first[parts[1]](...args);
    stop(ask.qualname + ' was not found in ' + ask.file + '.');
  };
  const settle = async result => {
    if (result && typeof result.then === 'function') return await result;
    if (result && typeof result.next === 'function' && typeof result[Symbol.iterator] === 'function') return Array.from(result);
    if (result && typeof result.next === 'function' && typeof result[Symbol.asyncIterator] === 'function') { const all = []; for await (const v of result) all.push(v); return all; }
    return result;
  };
  if (!ask.steps) { const mod = await module(ask.file); await seen(ask.names); return console.log('Result: ' + show(await settle(ready(ask, mod, {...project, ...given(mod)})()))); }

  /* A flow. The files are loaded first, so that the steps stand next to each other in the recording. */
  const mods = new Map(); for (const s of ask.steps) if (s.kind !== 'value' && !mods.has(s.file)) mods.set(s.file, await module(s.file)); await seen(ask.names);
  const have = {}, say = (step, told) => fs.appendFileSync(process.env.CODEMAP_SAID, JSON.stringify({...told, step}) + '\n'); let wrong = 0;
  const alike = (a, b) => typeof a === 'number' && typeof b === 'number' ? a === b || Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b)) : util.isDeepStrictEqual(a, b);
  for (let i = 0; i < ask.steps.length; i++) {
    const s = ask.steps[i], name = s.as, check = s.check, want = check && check.kind;
    if (s.kind === 'value') { have[name] = read(s.value, name, {...project, ...have}); say(i, {got: show(have[name])}); console.log(name + ' = ' + show(have[name])); continue; }
    const scope = {...project, ...given(mods.get(s.file)), ...have}, go = ready(s, mods.get(s.file), scope); let result, error, failed = false;
    try { result = await settle(go()); } catch (e) { error = e; failed = true; }
    const text = failed ? (error instanceof Error ? error.name + (error.message ? ': ' + error.message : '') : show(error)) : show(result); console.log((name || s.qualname) + (failed ? ' failed with ' : ' = ') + text);
    if (want === 'fails') { const told = check.value.trim(), ok = failed && (!told || text.toLowerCase().includes(told.toLowerCase())); say(i, {check: want, ok, got: text, failed}); if (ok) failed = false; else wrong++; }
    else if (failed) { say(i, {check: want, ok: false, got: text, failed}); wrong++; }
    else if (want === 'equals') { const hope = read(check.value, 'the check of ' + s.qualname, scope), ok = alike(result, hope); say(i, {check: want, ok, got: text, want: show(hope)}); if (!ok) wrong++; }
    else if (want === 'true') { const ok = !!read(check.value, 'the check of ' + s.qualname, {...scope, result}); say(i, {check: want, ok, got: text}); if (!ok) wrong++; }
    else say(i, {got: text});
    if (failed) { console.error(error && error.stack || error); break; } if (name) have[name] = result;
  }
  process.exitCode = wrong ? 1 : 0;
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
