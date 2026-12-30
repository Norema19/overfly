'use strict';
/*
 * The tests of one program, recorded by several debuggers at once. A debugger stops the program at every line and most of the time of a recording
 * goes there, so the tests are handed out: each debugger runs its own part of them, in a process of its own, and the parts are put together again
 * as one run (`joined`, called by record.js). Cargo runs tests beside each other as well, so they already may not count on being alone.
 * The script that index.js writes calls this for every program that Cargo starts:  node share.js <script> <program> inputs...
 */
const fs = require('fs'), os = require('os'), path = require('path'), {spawn, spawnSync} = require('child_process');
const EACH = 4, MOST = 8, ROOM = 1.5e9, EVENTS = 200000, LARGE = 1.5e8;
const holds = (file, ...words) => { try { const b = fs.readFileSync(file); return words.map(w => b.includes(w)); } catch { return []; } };
/* What the program gets: all that this script was given, with the settings for Node that were kept away from this script itself. */
const around = more => { const env = {...process.env, CODEMAP_ALONE: '1', ...more}; if (env.CODEMAP_NODE) env.NODE_OPTIONS = env.CODEMAP_NODE; else delete env.NODE_OPTIONS; delete env.CODEMAP_NODE; return env; };

/* The names of the tests when they can be handed out, and into how many parts. */
function plan(file, args, env = process.env) {
  /* Who asks for one test at a time has a reason for it. A mock can count its answers, over all tests. A benchmark is about time. */
  if (env.RUST_TEST_THREADS || (env.CODEMAP_MOCKS || '[]') !== '[]' || args.some(a => /^--(test-threads|bench|list|help|logfile|format|shuffle)\b|^-[hZ]/.test(a))) return null;
  /* Only a test program that Cargo made, known by its own help text. Tests that take turns with the package serial_test do so inside one process. */
  const [tests, turns] = holds(file, 'Number of threads used for running tests', 'serial_test'); if (!tests || turns) return null;
  const cores = os.availableParallelism ? os.availableParallelism() : os.cpus().length, most = Math.min(MOST, cores - 1, Math.floor(os.totalmem() / 2 / ROOM)); if (most < 2) return null;
  const r = spawnSync(file, [...args, '--list'], {env: around(), encoding: 'utf8', timeout: 20000, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore']}); if (r.status !== 0) return null;
  /* More parts than debuggers, so that one with slow tests does not keep the rest waiting. In a large program getting ready takes longest, and is done once each. */
  const names = r.stdout.split('\n').map(l => /^(.*): test$/.exec(l)).filter(Boolean).map(m => m[1]), n = Math.min(most * (fs.statSync(file).size > LARGE ? 1 : 3), Math.floor(names.length / EACH)); if (n < 2 || names.join(' ').length > 6e5 || names.some(s => s.startsWith('-'))) return null;
  return {names, n, most};
}
/* The words of the test program, once for all parts: the number of tests at the top, and one line for how they went. */
function said(outs, all) {
  const sum = {passed: 0, failed: 0, ignored: 0, measured: 0}, bad = [], why = [], text = []; let found = 0, long = 0, ends = 0;
  for (const o of outs) {
    let t = o.replace(/^\n?running (\d+) tests?\n/m, '');
    t = t.replace(/\n?^test result: \w+\. (\d+) passed; (\d+) failed; (\d+) ignored; (\d+) measured; (\d+) filtered out(?:; finished in ([\d.]+)s)?\n*/m, (_, p, f, i, m, x, s) => { ends++; ['passed', 'failed', 'ignored', 'measured'].forEach((k, j) => { sum[k] += +[p, f, i, m][j]; }); found = Math.max(found, +p + +f + +i + +m + +x); long = Math.max(long, +s || 0); return ''; });
    /* At the end stand what the failed tests said and their names, each under the word failures. */
    const l = /\n*^failures:\n((?: {4}\S.*\n)+)\n*$/m.exec(t); if (l) { bad.push(l[1]); t = t.slice(0, l.index) + '\n'; const i = t.lastIndexOf('\nfailures:\n'); if (i >= 0) { why.push(t.slice(i + 11).replace(/^\n+|\n+$/g, '')); t = t.slice(0, i); } } text.push(t.replace(/\n+$/, '\n'));
  }
  const done = Object.values(sum).reduce((a, b) => a + b, 0);
  return `\nrunning ${all} tests\n${text.join('')}${bad.length ? `\nfailures:\n${why.filter(Boolean).map(s => `\n${s}\n`).join('')}\nfailures:\n${bad.join('')}` : ''}${ends === outs.length ? `\ntest result: ${sum.failed ? 'FAILED' : 'ok'}. ${sum.passed} passed; ${sum.failed} failed; ${sum.ignored} ignored; ${sum.measured} measured; ${Math.max(0, found - done)} filtered out; finished in ${long.toFixed(2)}s\n\n` : ''}`;
}
async function run(script, file, args) {
  const p = plan(file, args); if (!p) { const c = spawn(script, [file, ...args], {stdio: 'inherit', env: around()}); c.on('error', () => process.exit(1)); return c.on('close', code => process.exit(code ?? 1)); }
  const id = process.pid + '-' + path.basename(file), exact = args.includes('--exact') ? [] : ['--exact'], size = p.names.length / p.n, dash = args.includes('--') ? [] : ['--'], events = Math.ceil((+process.env.CODEMAP_MAX_EVENTS || EVENTS) / p.n);
  const one = no => new Promise(done => {
    const env = around({CODEMAP_MAX_EVENTS: String(events), CODEMAP_SHARE: JSON.stringify({id, no, of: p.n, argv: [path.basename(file), ...args]})}), out = ['', ''];
    const c = spawn(script, [file, ...options(args), ...exact, ...dash, ...p.names.slice(Math.round(no * size), Math.round((no + 1) * size))], {env, stdio: ['ignore', 'pipe', 'pipe']});
    c.stdout.setEncoding('utf8').on('data', d => { out[0] += d; }); c.stderr.setEncoding('utf8').on('data', d => { out[1] += d; }); c.on('error', () => done({code: 1, out})); c.on('close', code => done({code: code ?? 1, out}));
  }), parts = Array.from({length: p.n}, () => ({code: 0, out: ['', '']})), stop = path.join(path.dirname(script), 'rust-stop'); let next = 0;
  /* Once the recording was stopped, no new part begins. */
  await Promise.all(Array.from({length: Math.min(p.most, p.n)}, async () => { while (next < p.n && !fs.existsSync(stop)) { const no = next++; parts[no] = await one(no); } }));
  process.stderr.write(parts.map(p => p.out[1]).join('')); process.stdout.write(said(parts.map(p => p.out[0]), p.names.length)); process.exitCode = (parts.find(p => p.code) || {code: 0}).code;
}
/* What was asked without the names: these stand for parts of names, and the parts have the whole names. What to skip is left out already. */
function options(args) { const out = []; for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '--') break; if (a === '--skip') i++; else if (/^--skip=/.test(a)) continue; else if (a === '--color') out.push(a, args[++i]); else if (a[0] === '-') out.push(a); } return out; }

/* The parts of one program as one run: one after the other, in the order of the names, each with its own threads, files and values. */
function joined(runs) {
  const by = new Map(), out = []; for (const r of runs) if (r.share) { if (!by.has(r.share.id)) by.set(r.share.id, []); by.get(r.share.id).push(r); } else out.push(r);
  for (const list of by.values()) {
    list.sort((a, b) => a.share.no - b.share.no); const all = {...list[0], argv: list[0].share.argv, seconds: Math.max(...list.map(r => r.seconds)), full: list.some(r => r.full), files: [], values: [], events: []}; delete all.share; let threads = 0; const files = new Map(), thin = list.reduce((n, r) => n + (r.thinned || 0), 0); if (thin) all.thinned = thin;
    for (const r of list) {
      const from = all.values.length, at = r.files.map(f => { if (!files.has(f)) { files.set(f, all.files.length); all.files.push(f); } return files.get(f); }), put = v => Array.isArray(v) ? [v[0] + from] : v, each = o => { for (const k in o) o[k] = put(o[k]); return o; }; let top = -1; for (const v of r.values) all.values.push(v);
      for (const e of r.events) { if (e[0] === 't') { top = Math.max(top, e[1]); e[1] += threads; } else if (e[0] === 'c') { e[1] = at[e[1]]; each(e[4]); } else if (e[0] === 'l') { if (e[2]) each(e[2]); } else if (e[0] !== 'm') e[1] = put(e[1]); all.events.push(e); }
      threads += top + 1; if (r.trouble && !all.trouble) all.trouble = r.trouble;
    }
    out.push(all);
  }
  return out;
}
if (require.main === module) run(process.argv[2], process.argv[3], process.argv.slice(4));
module.exports = {plan, said, options, joined};
