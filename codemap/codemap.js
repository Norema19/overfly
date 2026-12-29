#!/usr/bin/env node
'use strict';
/*
 * overfly path/to/code             opens a zoomable map of the code in the browser (overfly.js)
 * node codemap.js path/to/code      the same, as a page in a file, which was the first way to use it
 *
 * Needs Node 18 or later and nothing else. Everything runs on this computer.
 */
const fs = require('fs'), os = require('os'), path = require('path'), {spawn} = require('child_process'), {git} = require('./git.js');
/* The grammars are large; compiling them fully takes longer than using them. The first of these is enough for Node 22. Node 24 has
   settled by now what follows from it, compiles them fully all the same and can run out of memory there, so it needs the others. */
for (const f of ['--liftoff-only', '--no-wasm-tier-up', '--no-wasm-dynamic-tiering']) require('v8').setFlagsFromString(f);
const {buildMap, readme, BY_EXT} = require('./engine.js'), {languageOf} = require('./languages.js'), {works} = require('./flows.js'), {spelling} = require('./apex.js');
const {isSchema} = require('./schema.js'), {parseAll} = require('./trees.js'), {isSetup, parse: setup, SPRING} = require('./setup.js'), saved = require('./saved.js'), drawings = require('./diagrams.js'), sketches = require('./sketches.js'), {history} = require('./history.js'), REPORT = require('./report.js'), written = require('./written.js');

const SKIP = /(^|\/)(node_modules|staticresources|bower_components|vendor|third_party|Pods|venv|env|__pycache__|site-packages|build|dist|out|target|coverage|\.[^/]+|[^/]+\.egg-info)\//;
const MAX = 800000, SLOW = 1000;      /* SLOW: milliseconds after which a map is worth keeping */

const HELP = `Usage: overfly [<folder> ...] [options]

  Opens a zoomable map of the code in your browser. Without a folder: of the folder you are in. It keeps running until you press
  Ctrl+C, so that you can also run and change code from the map. The page comes from this computer and only this computer can open it.

  With several folders, such as the repositories of services that work together, all of them are put on one map.

      --page            write the map as one page in a file, <name>-map.html, and stop. It opens without this command, so you can
                        keep it or pass it on; it holds the source code
  -o, --output <file>   the same, in a file you name
      --json <file>     write only the map data
      --name <name>     the name to show
      --no-open         do not open the browser
      --run "<command>" run the command for real and record what the code does, to replay on the map
                        (Python, JavaScript, TypeScript, Java and Rust; can be given more than once)
      --flow "<name>"   run a flow you saved from the page, with its mocks and checks, and record it
                        (can be given more than once; the exit code is 1 when a check fails)
      --flows           run all saved flows
      --diagram "<name>"  open the page on a drawn flow of the project: one process as a few parts, each open to its real code
      --check-diagrams  look up all drawn flows, answers and stories in the code and say what does not fit any more; no page is made
                        (the exit code is 1 when something has to be repaired)
      --sketch "<name>"  open a sketch: a drawing of an idea that has no code yet, made by an AI from your description. Nothing in it
                        is proven, and it says so. It works in a folder without code too. With --page or -o the
                        file has only the sketch in it and none of your code
      --report          tell which files and folders go round in a cycle, and which files to be careful with; no page is made
                        (the same is in the page, under Explore)
      --answer "<name>"  open the page on a written answer to a question about the code, with what the code shows under each sentence
      --story "<name>"  open the page on a guided story: a walk over the map, stop by stop
      --mcp             let an AI look things up in the map and build flows from what it finds, write answers and guided
                        stories in which every claim is looked up in the code, or sketch an idea that has no code
                        yet. An AI tool starts this by itself, as a local (stdio) MCP server. For Claude Code, in the folder of the
                        project:
                        claude mcp add overfly -- overfly --mcp
      --diagram-guide   what makes a drawn flow, an answer or a story, and how to write one by hand
      --compare         open the page on its last two runs side by side, to see where their paths split
      --python <path>   the Python that runs a single function from the page (default: python3)
      --node <path>     the Node that runs a single function from the page (default: the one running this command)
      --java <path>     the java that runs a single method from the page (default: java)
      --lldb <path>     the LLDB that records Rust programs (default: lldb)
      --live            keep running. This is what overfly does by itself; "node codemap.js" writes a page without it
      --ai              switch on explanations in plain words, by the AI you chose in the page (Explore, "AI explanations"), or by
                        Claude Code when you chose none. What you press "Explain" on is sent to that AI. Off until you choose
      --no-ai           leave them off this time
      --ai-url <url>    use this AI service this time: https://api.openai.com/v1, http://localhost:11434 for Ollama, and so on.
                        Its key is the one kept from the page, or the one in the environment variable OVERFLY_AI_KEY
      --ai-model <name> the model that explains
      --claude <path>   explain with Claude Code, and this is its command (default: claude)
      --changes [what]  show what changed, to review it on the map. Without a value: your work that is not committed yet.
                        With a branch, tag or commit, such as main: this folder against the point where it left that.
                        With two, such as main..topic: the second as it is committed, against the point where it left the first
                        With a pull request, such as pr:12 or its address on GitHub: that pull request, fetched with git,
                        against the point where it left the branch it goes into. Nothing is switched in the folder
      --fresh           read everything again, also when nothing has changed since the last map
`;

function options(argv, short) {
  const o = {open: true};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], value = () => { if (argv[i + 1] === undefined) stop(`${a} needs a value.`); return argv[++i]; };
    if (a === '-h' || a === '--help') { process.stdout.write(HELP); process.exit(0); }
    else if (a === '-o' || a === '--output') o.output = value(); else if (a === '--page') o.page = true; else if (a === '--json') o.json = value(); else if (a === '--name') o.name = value(); else if (a === '--no-open') o.open = false; else if (a === '--run') (o.runs = o.runs || []).push(value()); else if (a === '--flow') (o.flows = o.flows || []).push(value()); else if (a === '--flows') o.allFlows = true; else if (a === '--diagram') o.diagram = value(); else if (a === '--sketch') o.sketch = value(); else if (a === '--answer') o.answer = value(); else if (a === '--story') o.story = value(); else if (a === '--check-diagrams') o.checkDiagrams = true; else if (a === '--report') o.report = true; else if (a === '--mcp') o.mcp = true; else if (a === '--diagram-guide') { process.stdout.write(drawings.GUIDE + written.GUIDE); process.exit(0); } else if (a === '--live') o.live = true; else if (a === '--ai') o.ai = o.live = true; else if (a === '--no-ai') o.noAi = true; else if (a === '--ai-model') { o.aiModel = value(); o.ai = o.live = true; } else if (a === '--ai-url') { o.aiUrl = value(); o.ai = o.live = true; } else if (a === '--claude') { o.claude = value(); o.ai = o.live = true; } else if (a === '--fresh') o.fresh = true; else if (a === '--changes') o.changes = argv[i + 1] !== undefined && !argv[i + 1].startsWith('-') && (o.source || i + 2 < argv.length || /^(pr|mr)[:\/#!]?\d+$|^https?:\/\/|\.\./i.test(argv[i + 1])) ? argv[++i] : true; else if (a.startsWith('--changes=')) o.changes = a.slice(10); else if (a === '--compare') o.compare = true; else if (a === '--python') o.python = value(); else if (a === '--node') o.node = value(); else if (a === '--java') o.java = value(); else if (a === '--lldb') o.lldb = value();
    else if (a.startsWith('-')) stop(`Unknown option ${a}.\n\n${HELP}`); else { o.source = o.source || a; (o.sources = o.sources || []).push(a); }
  }
  if (short && !o.source) { const at = path.resolve('.'); if (at === os.homedir() || at === path.dirname(at)) { if (o.mcp || o.sketch) o.noProject = true; else stop('Go to the folder of a project first, or name one: overfly path/to/code\n(overfly --help lists what else it can do.)'); } o.source = o.noProject ? os.homedir() : '.'; o.sources = [o.source]; }
  if (o.page && o.live) stop('--page writes a file and stops, so it cannot go together with --live or --ai.');
  if (short && !(o.live || o.page || o.output || o.json || o.flows || o.allFlows || o.checkDiagrams || o.report || o.mcp)) o.live = o.byItself = true;
  if (o.report && (o.live || o.page || o.output || o.json || o.runs || o.flows || o.allFlows || o.checkDiagrams || o.mcp)) stop('--report only writes text, so it goes without --live, --ai, --page, --output, --json, --run, --flow, --check-diagrams and --mcp.');
  if (!o.source) stop(HELP); if (o.ai && o.noAi) stop('--no-ai switches the explanations off, so it cannot go together with --ai, --ai-url, --ai-model or --claude.'); if (o.ai && o.json) stop('--ai works in the page, so it cannot go together with --json.'); return o;
}
function stop(text) { process.stderr.write(text + '\n'); process.exit(1); }

/* Flows made in the page are kept in the project, in .overfly/flows.json, so that they can be shared and run again. Projects from before the tool had this
   name keep theirs in .codemap. */
const flowFile = root => { const [now, before] = ['.overfly', '.codemap'].map(d => path.join(root, d, 'flows.json')); return !fs.existsSync(now) && fs.existsSync(before) ? before : now; };
function readFlows(root) {
  let text; try { text = fs.readFileSync(flowFile(root), 'utf8'); } catch { return []; }
  try { const d = JSON.parse(text); if (Array.isArray(d.flows)) return d.flows.filter(f => f && typeof f.name === 'string'); } catch {} throw new Error(flowFile(root) + ' could not be read. Repair it or move it away.');
}
function writeFlows(root, flows) { readFlows(root); fs.mkdirSync(path.dirname(flowFile(root)), {recursive: true}); const part = flowFile(root) + '.part'; fs.writeFileSync(part, JSON.stringify({version: 1, flows}, null, 2) + '\n'); fs.renameSync(part, flowFile(root)); }
/* A flow names functions of the code. They must still be there, and written the way they were. */
/* A method that is only promised: in an interface, or abstract. Its work is done by the classes that build on it, or by one made while the program runs. */
function isPromise(n, byId, data) {
  if (n.kind !== 'method') return false; const p = byId.get(n.parent), s = n.signature || ''; if (!p) return false;
  if (n.language === 'python') return /\bProtocol\b/.test(p.signature || '') || /@(\w+\.)?abstractmethod\b/.test(((data.sources || {})[n.path] || '').split('\n').slice(Math.max(0, n.range.startLine - 4), n.range.startLine + 2).join('\n').split(/\bdef\s/).slice(0, 2).join('') );
  return /\babstract\b/.test(s) || (p.kind === 'interface' || /\binterface\b/.test(p.signature || '')) && !/\b(default|static|private)\b/.test(s.split('(')[0]);
}
/* Where the code calls it, and which methods do the work. */
function placesOf(n, data, byId) {
  const within = id => { for (let p = byId.get(id); p; p = byId.get(p.parent)) if (/function|method/.test(p.kind)) return p; return null; }, spot = (file, line, end, call, from) => { const f = within(from); return {file, line, end, call, ...(f ? {qualname: f.id.split('#')[1].replace(/~\d+$/, ''), start: f.range.startLine, end: f.range.endLine, to: end} : {to: end})}; };
  const below = new Set([n.parent]); for (let more = true; more;) { more = false; for (const e of data.edges) if (e.kind === 'extends' && below.has(e.to) && !below.has(e.from)) { below.add(e.from); more = true; } }
  const count = m => (m.signature || '').split('(').slice(1).join('(').split(',').length, impl = data.nodes.filter(m => m.kind === 'method' && m.name === n.name && m !== n && below.has(m.parent) && m.range && m.path && (n.language !== 'java' || count(m) === count(n)) && !isPromise(m, byId, data));
  const at = []; for (const e of data.edges) if (e.to === n.id && e.kind === 'calls' && e.confidence !== 'guess' && e.confidence !== 'guessed') { const from = byId.get(e.from); if (from) for (const s of e.sites) at.push(spot(from.path, s.line, s.line, n.name, e.from)); }
  return {at, places: [...(n.language === 'python' ? [n] : []), ...impl].map(m => ({file: m.path, qualname: m.id.split('#')[1].replace(/~\d+$/, ''), signature: m.signature, type: (byId.get(m.parent) || {}).signature, start: m.range.startLine, end: m.range.endLine}))};
}
/* The same for a function of a library, by the name the map has for it. */
function outsideOf(name, language, data, byId) {
  const o = (data.outside || []).find(o => o.name === name && o.language === language); if (!o) return null;
  return {at: o.at.map(([id, line, end, call, col]) => { const from = byId.get(id); let f = from; while (f && !/function|method/.test(f.kind)) f = byId.get(f.parent); return {file: from.path, line, to: end, call, col, ...(f ? {qualname: f.id.split('#')[1].replace(/~\d+$/, ''), start: f.range.startLine, end: f.range.endLine} : {})}; }), args: o.args};
}
function freshFlow(flow, data) {
  const byId = new Map(data.nodes.map(n => [n.id, n])), out = JSON.parse(JSON.stringify(flow));
  for (const s of [...(out.steps || []).filter(s => s.kind !== 'value'), ...(out.mocks || []).filter(m => m.on !== false)]) {
    if (s.outside) { const o = outsideOf(s.outside, s.language, data, byId); if (!o) return {error: `Your code no longer calls ${s.outside}. Open the flow and take that mock out.`}; Object.assign(s, {file: o.at[0].file, at: o.at}); continue; }
    const n = byId.get(s.file + '#' + s.qualname); if (!n || !n.range) return {error: `${s.qualname} is no longer in ${s.file}. Open the flow and choose it again.`};
    if (s.signature !== undefined && s.signature !== n.signature) return {error: `The inputs of ${s.qualname} have changed since this flow was saved. Open the flow, look at it, and save it again.`};
    s.start = n.range.startLine; s.end = n.range.endLine; if (s.rules && isPromise(n, byId, data)) { const p = placesOf(n, data, byId); if (!p.at.length && !p.places.length) return {error: `Nothing in your code calls ${s.qualname}, so there is nothing to mock.`}; Object.assign(s, p); }
  }
  return out;
}
/* What a flow comes to: every check, and every mock that was to be used a certain number of times. */
function flowSays(r) {
  const out = [], f = r.flow; for (const d of r.said || []) if (d.ok !== undefined || d.failed) out.push({ok: !!d.ok, text: `${f.steps[d.step].as || f.steps[d.step].qualname}: ${d.failed ? 'failed with ' : 'gave '}${d.got}${d.want !== undefined && !d.ok ? ', expected ' + d.want : ''}`});
  if (f.kind === 'command') out.push({ok: r.exit === 0, text: `${f.command} ended with exit code ${r.exit}`});
  for (const m of r.mocks || []) { const n = m.used.reduce((a, b, i) => a + (m.rules[i].then === 'real' ? 0 : b), 0); if (m.calls !== undefined && m.calls !== null) out.push({ok: n === m.calls, text: `mock of ${m.qualname} used ${n} times, expected ${m.calls}`}); }
  return out;
}

/* In a git project, git knows which files count. Elsewhere, walk the folder. */
function list(root, given = []) {
  if (given.length) return [...new Set(given.flatMap(d => list(path.join(root, d)).map(p => d + '/' + p)))];
  try { return git(root, ['ls-files', '-co', '--exclude-standard', '-z']).toString().split('\0').filter(Boolean); } catch {}
  const out = [];
  (function walk(dir, rel) {
    if (rel && fs.existsSync(path.join(dir, '.git'))) { for (const p of list(dir)) out.push(rel + p); return; }      /* a folder that holds several repositories */
    let found = []; try { found = fs.readdirSync(dir, {withFileTypes: true}); } catch { return; }
    if (found.some(e => e.name === 'pyvenv.cfg')) return;
    for (const e of found) { const r = rel + e.name; if (e.isDirectory()) { if (!SKIP.test(r + '/')) walk(path.join(dir, e.name), r + '/'); } else if (e.isFile()) out.push(r); }
  })(root, '');
  return out;
}

/* Where a TypeScript or JavaScript project says its short import names lead. */
function tsconfig(root, p, get, depth) {
  let c; try {
    const text = String(get(p)).replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[^]*?\*\//g, (m, s) => s || '').replace(/("(?:[^"\\]|\\.)*")|,(\s*[}\]])/g, (m, s, e) => s || e);
    c = JSON.parse(text);
  } catch { return null; }
  const dir = path.posix.dirname(p), o = c.compilerOptions || {}, at = b => path.posix.join(dir, b).replace(/^\.(\/|$)|\/$/g, '');
  if (o.paths || o.baseUrl) { const own = {base: o.baseUrl !== undefined ? at(o.baseUrl) : null, root: at(o.baseUrl || '.'), paths: o.paths || {}}; return own.root.startsWith('..') ? null : own; }
  for (const e of [].concat(c.extends || [])) if (/^\./.test(e) && depth < 5) { const q = path.posix.join(dir, /\.json$/.test(e) ? e : e + '.json'), hit = q.startsWith('..') ? null : tsconfig(root, q, get, depth + 1); if (hit) return hit; }
  return null;
}

/* The text of a source file as the map reads it, or null for one that is left out: very large, minified or not text. */
function sourceText(p, raw) {
  const base = path.posix.basename(p); if (raw.length > MAX || /\.min\.(js|css)$/.test(base) || raw.includes(0)) return null;
  const text = raw.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); return text.length > 20000 && text.length / text.split('\n').length > 400 ? null : text;     /* minified */
}
const isSource = p => { const base = path.posix.basename(p); return !SKIP.test(p) && base.includes('.') && !!languageOf(p); };
/* A folder with one of these is a package of its own. */
const ROOT = /(^|\/)(pom\.xml|build\.gradle(\.kts)?|pyproject\.toml|setup\.py|Gemfile|composer\.json|go\.mod|Package\.swift|[^\/]+\.csproj)$/;
/* With `at`, the files are those of a commit and not those of the folder. */
function read(root, at, given = []) {
  const files = {}, extra = {readmes: {}, says: {}, packages: {}, crates: {}, configs: {}, roots: [], schemas: {}, apexApi: {}, given, commit: null}, setups = []; let other = 0, big = 0;
  let get = p => { try { const f = path.join(root, p); return fs.lstatSync(f).isFile() ? fs.readFileSync(f) : null; } catch { return null; } }, all;
  if (at) { const {tree, readAt} = require('./changes.js'), sizes = tree(root, at); all = [...sizes.keys()]; const held = readAt(root, at, all.filter(p => !SKIP.test(p) && sizes.get(p) <= MAX * 2 && (isSource(p) || isSetup(p) || /(^|\/)(readme(\.\w+)?|[^\/]*\.json|go\.mod|Cargo\.toml|pyproject\.toml)$/i.test(p) || isSchema(p) || ROOT.test(p) || /\.(cls|trigger)-meta\.xml$/.test(p)))); get = p => held.get(p) || (sizes.has(p) && isSource(p) ? Buffer.alloc(MAX + 1) : null); }
  for (const p of all || list(root, given)) {
    if (SKIP.test(p)) continue; if (isSetup(p)) { const b = get(p), s = b && b.length <= MAX && !b.includes(0) && setup(p, b.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')); if (s) setups.push(s); }
    const base = path.posix.basename(p), dir = path.posix.dirname(p) === '.' ? '' : path.posix.dirname(p); if (ROOT.test(p) && dir) extra.roots.push(dir);
    if (isSchema(p)) { const b = get(p); if (b && b.length <= MAX * 2 && !b.includes(0)) extra.schemas[p] = b.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); }
    /* Which version of Salesforce a class is written for decides what it means when it says nothing about sharing. */
    if (/\.(cls|trigger)-meta\.xml$/.test(p)) { const v = String(get(p) || '').match(/<apiVersion>\s*(\d+)/); if (v) extra.apexApi[p.replace(/-meta\.xml$/, '')] = +v[1]; continue; }
    if (/^readme(\.(md|rst|txt))?$/i.test(base)) { const b = get(p), d = b && readme(b.toString('utf8')); if (d) extra.readmes[dir] = d; continue; }
    if (base === 'package.json') { try { const {name: n, description: d} = JSON.parse(get(p)); if (n) extra.packages[n] = dir; if (d && typeof d === 'string') extra.says[dir] = d; } catch {} continue; }
    if (/^[tj]sconfig(\.\w+)?\.json$/.test(base)) { const c = tsconfig(root, p, get, 0); if (c && (!extra.configs[dir] || /^tsconfig\.json$/.test(base))) extra.configs[dir] = c; continue; }
    if (base === 'go.mod' && dir === '') { const m = String(get(p)).match(/^module\s+(\S+)/m); if (m) extra.goModule = m[1]; continue; }
    if (base === 'Cargo.toml' || base === 'pyproject.toml') { const d = String(get(p)).match(/\[(?:package|project|tool\.poetry)\][^[]*?^description\s*=\s*"([^"]+)"/m); if (d) extra.says[dir] = d[1]; }
    if (base === 'Cargo.toml') { const m = String(get(p)).match(/\[package\][^[]*?\bname\s*=\s*"([^"]+)"/); if (m) extra.crates[m[1].replace(/-/g, '_')] = dir; continue; }
    if (!languageOf(p)) { other++; continue; }
    const raw = get(p); if (!raw) continue;
    const text = sourceText(p, raw); if (text === null) { big++; continue; } if (!works(p, text)) { other++; continue; }
    files[p] = text;
  }
  /* Of all other files with settings, only those that carry the name of a service matter. */
  const named = new Set([...Object.keys(files).flatMap(p => p.split('/').slice(0, -1)), ...setups.flatMap(s => s.kind === 'settings' ? s.docs.map(d => d['spring.application.name']) : [])].filter(Boolean).map(n => n.toLowerCase()));
  extra.setups = setups.filter(s => s.kind !== 'settings' || SPRING.test(s.dir + '/' + s.base) || named.has(s.stem.toLowerCase()));
  const apex = Object.keys(files).filter(p => languageOf(p) === 'apex'); if (apex.length) extra.spelling = spelling(apex.map(p => files[p]));
  if (at) extra.commit = at; else try { extra.commit = git(root, ['rev-parse', 'HEAD']).toString().trim(); } catch {}
  return {files, extra, other, big};
}

const embed = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
/* The page only needs to know which library functions are called and where: functions by their number, not every place of what is called everywhere,
   and not the small change of every program, such as cutting a text or adding to a list. */
const SMALL = /\.(map|filter|flatMap|reduce|push|pop|shift|unshift|splice|slice|concat|join|split|replace|replaceAll|match|matchAll|test|exec|includes|startsWith|endsWith|startswith|endswith|indexOf|lastIndexOf|toLowerCase|toUpperCase|lower|upper|trim|trimStart|trimEnd|strip|lstrip|rstrip|forEach|some|every|sort|reverse|fill|charAt|charCodeAt|codePointAt|padStart|padEnd|repeat|toString|toFixed|append|extend|insert|items|keys|values|entries|size|length|isEmpty|equals|hashCode|substring|contains|containsKey|computeIfAbsent|getOrDefault|valueOf|has|add|set)$|^(Math\.(?!random)\w+|(String|Number|Array|Object|Symbol|Boolean|Integer|Long|Double|List|Map|Set|Arrays|Collections|Objects)(\.\w+)?|len|str|int|float|bool|list|dict|set|tuple|range|enumerate|zip|sorted|sum|min|max|abs|isinstance|getattr|setattr|hasattr|repr|type|parseInt|parseFloat|isNaN)$/;
const calledOutside = data => { const no = new Map(data.nodes.map((n, i) => [n.id, i])); return (data.outside || []).filter(o => !SMALL.test(o.name)).map(o => ({name: o.name, language: o.language, args: o.args, n: o.at.length, at: o.at.slice(0, 60).map(a => [no.get(a[0]), a[1]])})); };
const forPage = data => ({...data, machines: undefined, outside: calledOutside(data)});
/* The drawn flows are read each time a page is made, so one that was just written is there after a reload. */
const drawn = (root, data) => { const all = root ? drawings.readDiagrams(root, data) : [], ideas = root ? sketches.readSketches(root) : []; return {...(all.length ? {diagrams: all} : {}), ...(ideas.length ? {sketches: ideas} : {}), ...(root ? written.readAll(root, data, all) : {})}; };
/* What the page may do when it is served from here: run its own script and nothing else, ask this command and nobody else, and never be shown inside
   another page. So a name or a text in someone's code can never turn into a script that runs commands. */
const guard = html => { const s = [...html.matchAll(/<script>([^]*?)<\/script>/g)].map(m => `'sha256-${require('crypto').createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
  return `default-src 'none'; script-src ${s}; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`; };
const page = (data, root, {diagram, sketch, answer, story}) => pageOf({...forPage(data), ...drawn(root, data), ...(diagram ? {diagram} : {}), ...(sketch ? {sketch} : {}), ...(answer ? {answer} : {}), ...(story ? {story} : {})});
const pageOf = data => { const t = fs.readFileSync(path.join(__dirname, 'viewer.html'), 'utf8'), [a, b] = t.split('__MAP_DATA__'); return a + embed(data) + b; };

/* With keep, the map of a large project is saved for the next time, and used again when nothing has changed. save() does the saving, once there is time for it. */
async function map(root, name, how = {}) { const m = await readMap(root, name, how); await drawings.ready(m.data); const h = history(root, how.given, how.at); if (h) m.data.history = {...h, files: Object.fromEntries(Object.entries(h.files).filter(([p]) => m.data.sources[p] !== undefined))}; return m; }
async function readMap(root, name, {keep = false, fresh = false, at = null, given = []} = {}) {
  const got = read(root, at, given), kept = root + given.map(d => '\0' + d).join(''); if (at) keep = false; if (!Object.keys(got.files).length) throw Object.assign(new Error(`No source files that this tool can read in ${root}.\nIt reads: ${Object.keys(BY_EXT).map(e => '.' + e).join(' ')}, and Salesforce flows`), {empty: true});
  const key = keep ? saved.keyOf(name, got.files, got.extra) : null, same = keep && !fresh ? saved.load(kept, name, key, got.files, got.extra.commit) : null; if (same) return {data: same, followed: 0, ...got, save() {}};
  /* Something has changed: files that are the same as last time are not parsed again. */
  const began = Date.now(), tty = process.stderr.isTTY, hashes = keep ? saved.hashes(got.files) : null, before = keep && !fresh ? saved.loadParts(kept, name, got.extra) : null; if (before) before.hashes = hashes;
  const parse = async (jobs, progress) => {
    if (!before) return parseAll(jobs, progress); const out = jobs.map(j => before.files[j.path] && before.files[j.path].hash === hashes[j.path] ? before.tree(j.path, j.text) : null), left = jobs.filter((_, i) => !out[i]), made = await parseAll(left, progress);
    let i = 0; return out.map(t => t || made[i++]);
  };
  const {data, mapper} = await buildMap(got.files, name, got.extra, parse, (i, n) => { if (tty && (i % 20 === 0 || i === n)) process.stderr.write(`\rReading ${i} of ${n} files`); }, before);
  if (tty) process.stderr.write('\r\x1b[K'); const slow = before || Date.now() - began > SLOW; return {data, followed: mapper.followed, ...got, save({always = false} = {}) { if (keep && (slow || always)) saved.save(kept, name, key, data, {mapper, extra: got.extra, hashes, before}); }};
}

/* One folder, or several with what they have in common as the root. */
function placed(o) {
  const all = [...new Set(o.sources.map(s => path.resolve(s)))]; for (const [i, d] of all.entries()) if (!fs.existsSync(d) || !fs.statSync(d).isDirectory()) stop(`${o.sources[i]} is not a folder.`);
  const own = all.filter(d => !all.some(e => e !== d && d.startsWith(e + path.sep))); if (own.length < 2) return {root: own[0], given: []};
  if (o.changes !== undefined) stop('--changes works on one folder at a time.');
  let root = own[0]; while (!own.every(d => d.startsWith(root.replace(/[\\/]$/, '') + path.sep))) { const up = path.dirname(root); if (up === root) stop('These folders have no folder in common.'); root = up; }
  return {root, given: own.map(d => path.relative(root, d).split(path.sep).join('/')).sort()};
}
/* A folder without code can still hold sketches: they open on a page of their own. */
function alone(root, o) {
  const all = sketches.readSketches(root).filter(d => d.parts.length), key = o.sketch || (all.length === 1 ? all[0].key : ''), out = o.output || o.page ? path.resolve(o.output || `${key || path.basename(root)}-sketch.html`) : undefined;
  const file = sketches.writePage(root, key, pageOf, out); console.log(`${key ? 'A sketch' : words(all.length)} without code, so nothing in it is proven.\nWrote ${file}`); if (o.open) openIt(file);
}
const words = n => n + (n === 1 ? ' sketch' : ' sketches');
function openIt(what) { const [cmd, args] = process.platform === 'darwin' ? ['open', [what]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', what]] : ['xdg-open', [what]]; const child = spawn(cmd, args, {cwd: __dirname, stdio: 'ignore', detached: true}); child.on('error', () => {}); child.unref(); }
async function main(short = false) {
  try { return await open1(short); } catch (e) { if (e.empty) stop(e.message + (short ? '\nAn idea that has no code yet can be drawn as a sketch, by your AI: overfly --help tells how, under --mcp.' : '')); throw e; }
}
async function open1(short) {
  const o = options(process.argv.slice(2), short), {root, given} = placed(o);
  if (o.mcp) { if (given.length || o.changes !== undefined) stop('--mcp works on one folder at a time, and not together with --changes.'); return require('./mcp.js').start(root, {map, list, page: pageOf, isSource, noProject: o.noProject}); }
  if (o.sketch) { const all = sketches.readSketches(root), d = all.find(d => d.key === o.sketch || d.title === o.sketch); if (!d) stop(`There is no sketch called "${o.sketch}". There are: ${all.map(d => d.title).join(', ') || 'none'}`); if (!d.parts.length) stop(sketches.report(d)); o.sketch = d.key; }
  if (o.noProject) return alone(root, o);
  let at = null; if (o.changes !== undefined) { try { at = require('./changes.js').resolve(root, o.changes); } catch (e) { stop(e.message); } if (at.head && o.byItself) o.live = false; if (at.head && (o.runs || o.flows || o.allFlows || o.live)) stop('A branch or pull request that is not what is in this folder cannot be run from here. Switch to it first, or leave out --run, --flow, --live and --ai.'); }
  const name = o.name || (given.length > 3 ? path.basename(root) : given.map(d => d.split('/').pop()).join(' + ')) || path.basename(root), out = path.resolve(o.json || o.output || `${name.replace(/ \+ /g, '-')}-map.html`);
  /* A sketch that is written to a file goes there alone, without the code around it. */
  if (o.sketch && (o.page || o.output)) return alone(root, o);
  let got; try { got = await map(root, name, {keep: true, fresh: o.fresh, at: at && at.head, given}); } catch (e) { if (!e.empty || o.json || o.runs || o.flows || o.allFlows || o.checkDiagrams || o.report || !sketches.readSketches(root).some(d => d.parts.length)) throw e; return alone(root, o); }
  const {data: read, big, save, extra} = got;
  /* The changes go into a copy: the map that is kept for next time stays that of the code alone. */
  const data = at ? await review(root, name, read, at, extra) : read;
  if (o.report) { process.stdout.write(REPORT.ofMap(data)); save(); return; }
  if (o.checkDiagrams) { const all = drawings.readDiagrams(root, data); console.log(all.length ? all.map(d => drawings.report(d, data)).join('\n') : `There are no drawn flows in ${path.join(root, drawings.DIR)}. overfly --diagram-guide tells how to write one.`); const ideas = sketches.readSketches(root); if (ideas.length) console.log(`Not looked up, because a sketch has no code: ${ideas.map(d => d.title).join(', ')}`); const told = Object.values(written.readAll(root, data, all)).flat(), F = told.length ? drawings.finder(data) : null; for (const d of told) console.log(written.report(d, F)); if ([...all, ...told].some(d => d.problems.length)) process.exitCode = 1; save(); return; }
  if (o.diagram) { const all = drawings.readDiagrams(root, data), d = all.find(d => d.key === o.diagram || d.title === o.diagram); if (!d) stop(`There is no drawn flow called "${o.diagram}". There are: ${all.map(d => d.title).join(', ') || 'none'}`); if (!d.parts.length) stop(drawings.report(d, data)); o.diagram = d.key; }
  for (const type of ['answer', 'story']) if (o[type]) { const all = written.readAll(root, data)[written.MANY[type]] || [], d = all.find(d => d.key === o[type] || d.title === o[type]); if (!d) stop(`There is no ${type} called "${o[type]}". There are: ${all.map(d => d.title).join(', ') || 'none'}`); o[type] = d.key; }
  const {record} = require('./record.js'); data.runs = [];
  for (const c of o.runs || []) { console.log('Running: ' + c); const r = await record(root, c, {lldb: o.lldb}); data.runs.push(r); console.log(r.events ? `Recorded ${r.events.length.toLocaleString('en')} steps in ${r.wall.toFixed(1)} s` + (r.full ? ' (stopped recording at the limit)' : '') : r.error); }
  if (o.flows || o.allFlows) {
    const saved = readFlows(root), {runFlow} = require('./record.js'), names = o.allFlows ? saved.map(f => f.name) : o.flows; if (!names.length) stop('No flows are saved in ' + flowFile(root) + '.');
    for (const n of names) {
      const f = saved.find(f => f.name === n); if (!f) stop(`There is no flow called "${n}". Saved: ${saved.map(f => f.name).join(', ') || 'none'}`);
      const fresh = freshFlow(f, data), r = fresh.error ? fresh : await runFlow(root, fresh, {python: o.python, node: o.node, java: o.java, lldb: o.lldb}), says = r.events ? flowSays(r) : [{ok: false, text: r.error || 'It did not run.'}], bad = says.filter(s => !s.ok);
      console.log(`${bad.length ? 'FAIL' : 'ok  '} ${n}`); for (const s of says) console.log(`     ${s.ok ? 'ok  ' : 'FAIL'} ${s.text}`); if (bad.length) process.exitCode = 1; if (r.events) data.runs.push(r);
    }
  }
  if (o.compare) data.compare = true;
  if (o.live && !o.json) { 
    const again = async () => { const m = await map(root, name, {keep: true, given}); setTimeout(m.save, 1500).unref(); return at ? review(root, name, m.data, at, m.extra) : m.data; };
    serve(data, root, o, record, again); setTimeout(save, 4000).unref(); return; }      /* after the page has been opened */
  fs.writeFileSync(out, o.json ? JSON.stringify(data, null, 1) : page(data, root, o));
  const p = data.project, c = p.calls, lines = Object.values(p.languages).reduce((a, b) => a + b, 0);
  console.log(`${p.files} files, ${lines.toLocaleString('en')} lines: ${Object.keys(p.languages).join(', ')}`);
  console.log(`Calls: ${c.linked} linked, ${c.guessed} best guesses, ${c.library} to libraries, ${c.unknown} not followed`);
  if (big) console.log(`Left out ${big} very large or minified files.`);
  if (data.changes) { const c = data.changes, f = c.files; console.log(`Changes: ${f.added + f.changed + f.removed ? `${f.changed} changed, ${f.added} new and ${f.removed} removed files, +${c.add} -${c.del} lines` : 'none in the code'}${c.other.length ? `, and ${c.other.length} that ${c.other.length === 1 ? 'is' : 'are'} not code` : ''}. ${c.about}`); }
  for (const f of p.failed) console.log(`Could not read ${f.path}: ${f.why}`);
  console.log('Wrote ' + out);
  if (o.open && !o.json) openIt(out);
  save();
}
/* The map with what changed in it: the parts that are new, different or gone since an earlier state, read from git. */
async function review(root, name, data, at, extra = {}) {
  const {changedFiles, readAt, mark} = require('./changes.js'), files = changedFiles(root, at), was = files.filter(f => f.status !== 'A').map(f => f.from || f.path).filter(isSource);
  /* All the code as it was: the files that did not change as they are, the others from git. With all of it, the links of before can be followed too. */
  const held = readAt(root, at.base, was), before = {...data.sources}; for (const f of files) delete before[f.path]; for (const p of was) { const raw = held.get(p), text = raw ? sourceText(p, raw) : null; if (text !== null && works(p, text)) before[p] = text; }
  if (!Object.keys(before).length) before['.empty.py'] = '';
  const {data: old} = await buildMap(before, name, {readmes: {}, says: {}, packages: {}, crates: {}, configs: {}, ...extra, spelling: undefined, commit: at.base}, parseAll);
  return mark(data, old, files, at);
}

/* The page, served from this computer only, so that its "Run" bar can start runs. */
/* How this project runs its JavaScript tests, read from its package.json, so that the page can offer them. */
function jsTests(root, files = []) {
  const read = dir => { let p; try { p = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch { return null; }
    const deps = {...p.dependencies, ...p.devDependencies}, script = p.scripts && p.scripts.test || '';
    const runner = /\bvitest\b/.test(script) || deps.vitest ? 'vitest' : /\bjest\b/.test(script) || deps.jest ? 'jest' : /\bmocha\b/.test(script) || deps.mocha ? 'mocha' : /node\s+(--\S+\s+)*--test/.test(script) ? 'node' : '';
    return {runner, npm: !!script && !/no test specified/.test(script)}; };
  /* One project can hold several, each with a package.json of its own: their tests start in their own folder. */
  const homes = foldersOf(files).filter(d => d).map(dir => ({dir, ...read(path.join(root, dir))})).filter(h => h.runner || h.npm);
  const own = read(root) || read(process.cwd()); return own || homes.length ? {runner: '', npm: false, ...own, homes} : null;
}
/* Every folder that has one of these files somewhere below it. */
function foldersOf(files) { const out = new Set(['']); for (const f of files) for (let i = f.lastIndexOf('/'); i > 0; i = f.lastIndexOf('/', i - 1)) { const d = f.slice(0, i); if (out.has(d)) break; out.add(d); } return [...out]; }
/* How a Java project is built and tested: Maven or Gradle, with the project's own wrapper when it has one. */
function javaBuild(root) {
  for (const dir of [root, process.cwd()]) { const has = f => fs.existsSync(path.join(dir, f)), win = process.platform === 'win32';
    if (has('pom.xml')) return {tool: 'maven', cmd: has('mvnw') ? (win ? 'mvnw' : './mvnw') : 'mvn'};
    if (has('build.gradle') || has('build.gradle.kts') || has('settings.gradle') || has('settings.gradle.kts')) return {tool: 'gradle', cmd: has('gradlew') ? (win ? 'gradlew' : './gradlew') : 'gradle'}; }
  return null;
}
function serve(data, root, o, record, again) {
  const {editor, folder, plain, Refused} = require('./edit.js'), {LANGUAGES} = require('./languages.js'), {faults} = require('./trees.js');
  const edits = editor({data, disk: folder(root), rebuild: again, already: o.changes !== undefined, faults: (p, text) => faults(LANGUAGES[languageOf(p)].grammar, text)});
  /* The map as it is after an edit. A run that went through a file that is different now would point at the wrong lines, so it is let go,
     unless it brings the text it ran with: then the page can tell which line is which. */
  const renewed = out => { if (out.data) { const same = p => data.sources[p] === out.data.sources[p], runs = data.runs.filter(r => (r.files || []).every(p => same(p) || r.texts && p in r.texts)); data = {...out.data, runs}; files = new Set(Object.keys(data.sources)); const {runs: _, ...rest} = {...forPage(data), ...drawn(root, data)}; out = {...out, data: mind.on ? {...rest, ai: aiPart()} : rest}; } return out; };
  const {call, runFlow, doing} = require('./record.js'), rustTests = require('./record/rust').cargoTests(root, foldersOf(Object.keys(data.sources).filter(f => f.endsWith('.rs')))); let files = new Set(Object.keys(data.sources));
  const {explainer, claude, TRY} = require('./explain.js'), {chooser, Plain} = require('./ai.js'); let mind;
  /* The map works without an AI, so a choice from before that is no longer complete does not stand in its way. */
  try { mind = chooser(o, claude); mind.check(); } catch (e) { if (!(e instanceof Plain)) throw e; if (o.ai) stop('AI explanations: ' + e.message); mind.off(); console.log(`AI explanations are off this time: ${e.message} Choose again in the page, under Explore.`); }
  const ai = explainer(root, {ask: q => mind.ask(q), most: () => mind.most}), aiPart = () => ({said: ai.known(data), to: mind.to()}), aiTold = () => { const t = mind.to(); return `what you press "Explain" on is sent to ${t.model ? t.model + ' at ' : ''}${t.name}${t.where && t.where !== t.name ? ' (' + t.where + ')' : ''}${t.local ? ', on this computer' : ''}. Nothing else is sent.`; };
  const http = require('http'), token = require('crypto').randomBytes(16).toString('hex'); let busy = false, side = null;
  /* One scenario before and after an edit: the last one that was saved, or one that is still being looked at. */
  async function both(q, ask, send) {
    const flow = q.flow && typeof q.flow === 'object' ? q.flow : null, tools = {python: o.python, node: o.node, java: o.java, lldb: o.lldb};
    if (q.token !== token || (!flow && !ask && (typeof q.command !== 'string' || !q.command.trim()))) return send(403, {error: 'No.'}); if (busy) return send(409, {error: 'Another run is still going.'});
    busy = true;
    try {
      const e = edits.around(q.edit || {}); if (!e) return send(200, renewed(await edits.fresh())); const name = flow ? flow.name || 'your flow' : ask ? ask.label || ask.qualname : q.command.trim(); console.log('Running before and after the edit: ' + name);
      const runs = await require('./twice.js').twice(root, e, async at => { doing.text = ''; side = at.side;
        const how = {...tools, cwd: at.cwd, env: at.env}; if (ask) return call(at.root, ask, how); if (!flow) return record(at.root, at.command(q.command.trim()), how);
        /* The mocks and steps of a flow stand at lines, so they are looked up in the code of each side. */
        const {data: there} = await map(at.root, data.name, {}), f = freshFlow(flow, there); return f.error ? {error: f.error, output: ''} : runFlow(at.root, f.kind === 'command' ? {...f, command: at.command(f.command)} : f, how);
      });
      runs.forEach((r, i) => { Object.assign(r, {command: name, side: i, texts: {[e.file]: plain(i ? e.after : e.before)}, edit: {file: e.file, label: q.edit.last ? e.label : String(q.edit.label || e.file).slice(0, 200), at: e.at}}); if (flow) r.flow = flow; if (r.events && r.events.length) data.runs.push(r); }); while (data.runs.length > 12) data.runs.shift();
      send(200, {runs});
    } catch (e) { send(e instanceof Refused || e.plain ? 409 : 500, {error: String(e.message || e)}); } finally { busy = false; side = null; }
  }
  const policy = guard(fs.readFileSync(path.join(__dirname, 'viewer.html'), 'utf8')), server = http.createServer((req, res) => {
    const send = (code, type, body) => { res.writeHead(code, {'content-type': type, 'cache-control': 'no-store', 'content-security-policy': policy, 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-resource-policy': 'same-origin', 'cross-origin-opener-policy': 'same-origin'}); res.end(body); };
    /* Only this page may ask: the address is local, and each request carries the key the page was given. */
    const port = server.address().port, host = req.headers.host || '', from = req.headers.origin; if (host !== '127.0.0.1:' + port && host !== 'localhost:' + port) return send(403, 'text/plain', 'No.');
    /* A browser says which page is asking. One of another site is turned away before anything it sends is read. */
    if (req.method !== 'GET' && (from && from !== 'http://' + host || /^(cross|same)-site$/.test(req.headers['sec-fetch-site'] || ''))) return send(403, 'text/plain', 'No.');
    if (req.method === 'GET' && req.url === '/') return send(200, 'text/html; charset=utf-8', page({...data, ...(mind.on ? {ai: aiPart()} : {}), live: {token, ai: mind.settings(), undo: edits.last(), cwd: process.cwd(), rel: path.relative(process.cwd(), root).split(path.sep).join('/'), js: jsTests(root, [...files].filter(f => /\.[cm]?[jt]sx?$/.test(f))), java: javaBuild(root), rust: rustTests, flows: (() => { try { return readFlows(root); } catch { return []; } })()}}, root, o));
    if (req.method === 'POST' && req.url === '/flows') {
      let body = ''; req.on('data', b => { body += b; if (body.length > 5e6) req.destroy(); });
      req.on('end', () => {
        let q; try { q = JSON.parse(body); } catch { return send(400, 'text/plain', 'Bad request.'); } if (q.token !== token) return send(403, 'text/plain', 'No.');
        /* One flow at a time, so that what another page or a teammate added stays. */
        try { let flows = readFlows(root); if (typeof q.remove === 'string') flows = flows.filter(f => f.name !== q.remove); if (q.save && typeof q.save.name === 'string' && q.save.name.trim()) { const i = flows.findIndex(f => f.name === (q.was || q.save.name)); if (i >= 0) flows[i] = q.save; else flows.push(q.save); } writeFlows(root, flows); send(200, 'application/json', JSON.stringify({flows, file: path.relative(process.cwd(), flowFile(root))})); }
        catch (e) { send(500, 'application/json', JSON.stringify({error: String(e.message || e)})); }
      }); return;
    }
    /* A drawing that was changed by hand: where its boxes stand, or its words. See hand.js. */
    if (req.method === 'POST' && req.url === '/drawing') {
      const parts = []; let size = 0; req.on('data', b => { parts.push(b); if ((size += b.length) > 3e5) req.destroy(); });
      req.on('end', () => {
        let q; try { q = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { return send(400, 'text/plain', 'Bad request.'); } if (!q || q.token !== token) return send(403, 'text/plain', 'No.');
        const hand = require('./hand.js'); try { send(200, 'application/json', JSON.stringify({file: hand.save(root, q.sketch === true ? sketches.DIR : drawings.DIR, q, drawings)})); } catch (e) { send(e instanceof hand.Refused ? 409 : 500, 'application/json', JSON.stringify({error: String(e.message || e)})); }
      }); return;
    }
    if (req.method === 'POST' && (req.url === '/edit' || req.url === '/undo')) {
      const parts = []; let size = 0; req.on('data', b => { parts.push(b); if ((size += b.length) > 2e7) req.destroy(); });
      req.on('end', async () => {
        let q; try { q = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { return send(400, 'text/plain', 'Bad request.'); } if (!q || q.token !== token) return send(403, 'text/plain', 'No.');
        if (busy) return send(409, 'application/json', JSON.stringify({error: 'A run or another edit is still going. Nothing was written; try again when it is done.'}));
        busy = true;
        try { const out = renewed(await (req.url === '/undo' ? edits.undo() : edits.edit(q))); if (out.saved || out.undone) console.log((out.saved ? 'Saved ' : 'Put back ') + out.file); send(200, 'application/json', JSON.stringify(out)); }
        catch (e) { send(e instanceof Refused ? 409 : 500, 'application/json', JSON.stringify({error: e instanceof Refused ? e.message : /EACCES|EPERM|EROFS/.test(e.code) ? `This file may not be written: ${e.message}` : String(e.message || e)})); }
        finally { busy = false; }
      }); return;
    }
    if (req.method === 'POST' && req.url === '/explain') {
      let body = ''; req.on('data', b => { body += b; if (body.length > 1e4) req.destroy(); });
      req.on('end', async () => {
        let q; try { q = JSON.parse(body); } catch { return send(400, 'text/plain', 'Bad request.'); } if (!q || q.token !== token || !mind.on) return send(403, 'application/json', '{"error":"No."}');
        try { const ids = await ai.explain(data, q.id); console.log('Explained ' + (q.id === '.' ? data.project.name : q.id)); send(200, 'application/json', JSON.stringify({said: ai.known(data, ids)})); }
        catch (e) { send(e instanceof Plain ? 409 : 500, 'application/json', JSON.stringify({error: String(e.message || e)})); }
      }); return;
    }
    /* Which AI explains: keep the choice, list its models, try it with a small piece of code of our own, or forget a key. */
    if (req.method === 'POST' && req.url === '/ai') {
      let body = ''; req.on('data', b => { body += b; if (body.length > 1e4) req.destroy(); });
      req.on('end', async () => {
        let q; try { q = JSON.parse(body); } catch { return send(400, 'text/plain', 'Bad request.'); } if (!q || q.token !== token) return send(403, 'application/json', '{"error":"No."}'); const c = q.choice && typeof q.choice === 'object' ? q.choice : {};
        try {
          const out = {}; if (q.act === 'models') out.models = await mind.models(c); else if (q.act === 'try') out.short = String((await mind.attempt(c, TRY)).short || '').slice(0, 300); else if (q.act === 'forget') mind.forget(c);
          else if (q.act === 'save') { mind.save(c); console.log(mind.on ? 'AI explanations are on: ' + aiTold() : 'AI explanations are off.'); if (mind.on) out.ai = aiPart(); } else return send(400, 'text/plain', 'Bad request.');
          send(200, 'application/json', JSON.stringify({...out, settings: mind.settings()}));
        } catch (e) { send(e instanceof Plain ? 409 : 500, 'application/json', JSON.stringify({error: String(e.message || e)})); }
      }); return;
    }
    /* What the run that is going on is at. A page of another site cannot read the answer. */
    if (req.method === 'GET' && req.url === '/doing') return send(200, 'application/json', JSON.stringify(busy ? {side, text: doing.text} : {}));
    if (req.method === 'POST' && (req.url === '/run' || req.url === '/both')) {
      let body = ''; req.on('data', b => { body += b; if (body.length > 5e6) req.destroy(); });
      req.on('end', async () => {
        let q; try { q = JSON.parse(body); } catch { return send(400, 'text/plain', 'Bad request.'); }
        const ask = q.call && typeof q.call.file === 'string' && typeof q.call.qualname === 'string' && files.has(q.call.file) ? q.call : null;
        if (req.url === '/both') return both(q, ask, (code, out) => send(code, 'application/json', JSON.stringify(out)));
        const flow = q.flow && typeof q.flow === 'object' ? freshFlow(q.flow, data) : null; if (flow && flow.error) return send(q.token === token ? 409 : 403, 'application/json', JSON.stringify(flow));
        if (q.token !== token || (!flow && !ask && (typeof q.command !== 'string' || !q.command.trim()))) return send(403, 'text/plain', 'No.');
        if (busy) return send(409, 'application/json', JSON.stringify({error: 'Another run is still going.'}));
        busy = true; doing.text = ''; console.log('Running: ' + (flow ? flow.name || 'your flow' : ask ? ask.label || ask.qualname : q.command));
        try { const r = flow ? await runFlow(root, flow, {python: o.python, node: o.node, java: o.java, lldb: o.lldb}) : ask ? await call(root, ask, {python: o.python, node: o.node, java: o.java, lldb: o.lldb}) : await record(root, q.command.trim(), {lldb: o.lldb}); data.runs.push(r); if (data.runs.length > 12) data.runs.shift(); send(200, 'application/json', JSON.stringify(r)); } finally { busy = false; }
      }); return;
    }
    send(404, 'text/plain', 'Not here.');
  });
  /* The same folder gets the same address each time, so a link to a place in its map still works tomorrow. When that address is taken, any free one will do. */
  const steady = 20000 + require('crypto').createHash('sha1').update(root).digest().readUInt16BE(0) % 20000;
  if (!o.port) server.once('error', e => { if (e.code !== 'EADDRINUSE' && e.code !== 'EACCES') throw e; server.listen(0, '127.0.0.1'); });
  server.listen(o.port || steady, '127.0.0.1'); server.on('listening', () => {
    const url = 'http://127.0.0.1:' + server.address().port + '/'; console.log((o.open ? 'The map opens in your browser. If it does not, go to ' : 'The map is at ') + url + '\nLeave this running while you use the map. Only this computer can open that address, and your code stays here' + (mind.on ? ' unless you ask the AI' : '') + '.\nCommands you run from the page start in ' + process.cwd() + (mind.on ? '\nAI explanations are on: ' + aiTold() : '') + '\nPress Ctrl+C to stop.');
    if (o.open) openIt(url);
  });
}
module.exports = {main, map, list, page, pageOf, freshFlow, flowSays, review, jsTests, foldersOf};
if (require.main === module) main().catch(e => stop(String(e.stack || e)));
