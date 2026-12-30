'use strict';
/*
 * Real runs for Rust. Cargo starts every program it builds through a "runner"; here that is a small script that starts
 * the program inside LLDB with the recorder (codemap_recorder.py). So `cargo run`, `cargo test` and `cargo bench` are
 * recorded as they are, and a program that was built before is recorded too.
 *
 * One function with typed values, the steps of a flow, and mocks need a few lines of Rust of their own. They are never
 * written in the project: a copy of its sources in the temp folder gets them, and is built there. The added lines stand
 * after the end of a file, or behind the opening brace of a mocked function, so every line keeps its number.
 */
const fs = require('fs'), os = require('os'), path = require('path'), {spawn, spawnSync, execFileSync} = require('child_process');
const q = s => "'" + String(s).replace(/'/g, "'\\''") + "'", inside = (dir, f) => f === dir || f.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
const real = f => { try { return fs.realpathSync(f); } catch { return path.resolve(f); } };

/* ---- Is this a Rust program, and can it be recorded here? ---- */
const cargoish = c => /(^|[\s\/"';&|])cargo(\s|$)/.test(c);
/* A program that is already built: the first word of the command names it. */
function program(command, cwd) {
  const m = /^\s*(?:"([^"]+)"|'([^']+)'|(\S+))/.exec(command), f = m && path.resolve(cwd, m[1] || m[2] || m[3]); if (!f || !/[\\/]/.test(m[0])) return null;
  try { const b = Buffer.alloc(4), fd = fs.openSync(f, 'r'); fs.readSync(fd, b, 0, 4, 0); fs.closeSync(fd); return ['7f454c46', 'cffaedfe', 'cafebabe'].includes(b.toString('hex')) && /[\\/]target[\\/]|[\\/]debug[\\/]|[\\/]release[\\/]/.test(real(f)) ? {file: f, rest: command.slice(m[0].length)} : null; } catch { return null; }
}
const rustish = (command, cwd) => cargoish(command) || !!program(command, cwd);
let lldb; function debuggerOf(given) {
  if (given) return spawnSync(given, ['--version'], {stdio: 'ignore', timeout: 20000}).status === 0 ? given : null; if (lldb !== undefined) return lldb; lldb = null;
  for (const c of ['lldb', ...[22, 21, 20, 19, 18, 17, 16, 15].map(n => 'lldb-' + n), '/usr/bin/lldb', '/opt/homebrew/opt/llvm/bin/lldb', '/usr/local/opt/llvm/bin/lldb']) { const r = spawnSync(c, ['--version'], {stdio: 'ignore', timeout: 20000}); if (r.status === 0) { lldb = c; break; } } return lldb;
}
const NOLLDB = process.platform === 'win32' ? 'Real runs of Rust need LLDB, and do not work on Windows yet.' : 'Real runs of Rust need LLDB, and it was not found. ' + (process.platform === 'darwin' ? 'Install it with: xcode-select --install' : 'Install the package lldb, for example: sudo apt install lldb');
const hosts = {}; function host(cwd) { if (hosts[cwd] === undefined) { const r = spawnSync('rustc', ['-vV'], {cwd, encoding: 'utf8'}); hosts[cwd] = (/^host: (.+)$/m.exec(r.stdout || '') || [])[1] || ''; } return hosts[cwd]; }

/* The debugger needs the names and places of everything, and lines in the order they are written. For a usual project
   this is what `cargo build` does anyway, so nothing is built twice. A project that sets its own way of building, such as
   without debug information to save room, would have every package built again: there only its own crates are built this way. */
const profile = p => ({[`CARGO_PROFILE_${p}_DEBUG`]: '2', [`CARGO_PROFILE_${p}_STRIP`]: 'none', [`CARGO_PROFILE_${p}_OPT_LEVEL`]: '0', ...(/REL|BEN/.test(p) ? {[`CARGO_PROFILE_${p}_LTO`]: 'off'} : {})});

/* In the temp folder one crate is built again and again with little that is new: there Cargo keeps what helps with that, also when the project does not. */
const AGAIN = {CARGO_INCREMENTAL: process.env.CARGO_INCREMENTAL || '1'};
/* What Cargo is at, for a page that waits: the last crate it began. */
const doing = {text: ''}, building = {on(b) { const m = String(b).match(/^(?:   Compiling| Downloading|    Blocking|    Finished|     Running)\b.*$/gm); if (!m) return; const [word, name] = m.pop().trim().split(/\s+/); doing.text = word === 'Compiling' ? 'building ' + name : word === 'Downloading' ? 'downloading packages' : word === 'Blocking' ? 'waiting for another build to finish' : 'running'; }};
const SET = /^\s*\[\s*profile\s*\.\s*(dev|test)\b[^\]]*\]|^\s*profile\s*\.\s*(dev|test)\b/m;
function settings(command, cwd) {
  const all = {}; for (const p of ['DEV', 'TEST', 'RELEASE', 'BENCH']) Object.assign(all, profile(p));
  if (process.platform === 'win32' || process.env.RUSTC_WORKSPACE_WRAPPER || /\s(--release|-r|--profile|bench)\b/.test(command)) return all;
  try {
    const m = /--manifest-path[= ]\s*(?:"([^"]+)"|'([^']+)'|(\S+))/.exec(command), meta = metadata(m ? path.dirname(path.resolve(cwd, m[1] || m[2] || m[3])) : cwd), ws = real(meta.workspace_root), texts = [], read = f => { try { texts.push(fs.readFileSync(f, 'utf8')); } catch {} };
    read(path.join(ws, 'Cargo.toml')); const homes = [process.env.CARGO_HOME || path.join(os.homedir(), '.cargo')]; for (let d = path.resolve(cwd); ; d = path.dirname(d)) { homes.push(path.join(d, '.cargo')); if (d === path.dirname(d)) break; } for (const h of homes) { read(path.join(h, 'config.toml')); read(path.join(h, 'config')); }
    const set = texts.some(t => SET.test(t)) || Object.keys(process.env).some(k => /^CARGO_PROFILE_(DEV|TEST)_/.test(k));
    /* A crate that is used by its path from outside the workspace counts as a package for Cargo, but it may well be on the map. */
    if (!set || texts.some(t => /^\s*lto\s*=/m.test(t)) || meta.packages.some(p => p.dependencies.some(d => d.path && !meta.packages.some(q => real(path.dirname(q.manifest_path)) === real(d.path))))) return all;
    return {RUSTC_WORKSPACE_WRAPPER: path.join(__dirname, 'rustc.sh')};
  } catch { return all; }
}

/* What a command needs to be recorded: another command, and what to add to its surroundings. */
function prepare(root, command, cwd, dir, o = {}) {
  const tool = process.platform === 'win32' ? null : debuggerOf(o.lldb); if (!tool) return {error: o.lldb ? o.lldb + ' did not start as LLDB.' : NOLLDB};
  const shim = path.join(dir, 'rust.sh'), stop = path.join(dir, 'rust-stop');
  fs.writeFileSync(shim, `#!/bin/sh
# Starts one Rust program inside LLDB, and passes on what it prints and how it ends.
case "$1" in *rustdoctest*) exec "$@";; esac
[ -n "$CODEMAP_ALONE" ] || CODEMAP_NODE="$NODE_OPTIONS" NODE_OPTIONS= exec ${q(process.execPath)} ${q(path.join(__dirname, 'share.js'))} "$0" "$@"
export RUST_TEST_THREADS="\${RUST_TEST_THREADS:-1}"
CODEMAP_WORK=$(mktemp -d ${q(path.join(dir, 'rust-XXXXXX'))}) || exec "$@"
export CODEMAP_WORK CODEMAP_STOP=${q(stop)} CODEMAP_PYTHONPATH="$PYTHONPATH"
unset PYTHONPATH PYTHONHOME
${q(tool)} --batch --no-lldbinit -o ${q('command script import "' + path.join(__dirname, 'codemap_recorder.py') + '"')} -- "$@" 3>&1 4>&2 >"$CODEMAP_WORK/log" 2>&1 </dev/null
exit "$(cat "$CODEMAP_WORK/code" 2>/dev/null || echo 1)"
`, {mode: 0o755});
  const env = {RUST_TEST_NOCAPTURE: '1'}, own = program(command, cwd), triple = own ? '' : host(cwd);
  if (!own) Object.assign(env, settings(command, cwd));
  if (triple) env[`CARGO_TARGET_${triple.toUpperCase().replace(/[-.]/g, '_')}_RUNNER`] = shim;
  if (!own && !triple) return {error: 'Rust was not found. Install it from https://rustup.rs, or start the map from a terminal where cargo works.'};
  return {command: own ? q(shim) + ' ' + q(own.file) + own.rest : command, env, stop,
    /* What went wrong, in words: LLDB could not start the program, or the recorder itself failed. */
    trouble() { for (const d of fs.readdirSync(dir)) if (/^rust-/.test(d)) try { const t = fs.readFileSync(path.join(dir, d, 'failed'), 'utf8'); return t + (process.platform === 'darwin' && /attach|not allowed|denied|debug|lost connection|-1/i.test(t) ? ' macOS may have to allow debugging first: run  sudo DevToolsSecurity -enable  once.' : ''); } catch {} return ''; }};
}

/* ---- The project as Cargo sees it ---- */
/* `still`: the map is only being opened, so nothing of the project may start. Cargo takes settings that name programs, and which Rust to use,
   from the folder it is started in, so then it starts in the folder of this tool. */
function metadata(dir, still) {
  const r = spawnSync('cargo', ['metadata', '--no-deps', '--format-version', '1', ...(still ? ['--manifest-path', path.join(real(dir), 'Cargo.toml')] : [])], {cwd: still ? __dirname : dir, encoding: 'utf8', maxBuffer: 1 << 28});
  if (r.error) throw Error('Cargo was not found. Start the map from a terminal where cargo works.'); if (r.status) throw Error('Cargo could not read the project. ' + (r.stderr || '').slice(-600)); return JSON.parse(r.stdout);
}
/* Source text with comments and strings blanked out, every character in its place. */
function blank(s) {
  const out = s.split(''), clear = (a, b) => { for (let k = a; k < b && k < out.length; k++) if (out[k] !== '\n') out[k] = ' '; }; let i = 0;
  while (i < s.length) {
    const c = s[i], at = i; let m;
    if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; clear(at, i); }
    else if (c === '/' && s[i + 1] === '*') { let d = 0; do { if (s.startsWith('/*', i)) { d++; i += 2; } else if (s.startsWith('*/', i)) { d--; i += 2; } else i++; } while (d && i < s.length); clear(at, i); }
    else if (/[rb]/.test(c) && !/\w/.test(s[i - 1] || '') && (m = /^b?r(#*)"/.exec(s.slice(i, i + 40)))) { const e = s.indexOf('"' + m[1], i + m[0].length); i = e < 0 ? s.length : e + 1 + m[1].length; clear(at, i); }
    else if (c === '"') { i++; while (i < s.length && s[i] !== '"') i += s[i] === '\\' ? 2 : 1; i++; clear(at, i); }
    else if (c === "'" && (m = /^'(\\(u\{[^}]*\}|x..|.)|[^\\'])'/.exec(s.slice(i, i + 14)))) { i += m[0].length; clear(at, i); }
    else i++;
  }
  return out.join('');
}
/* The files of one crate and the module each of them is, from its first file. */
function modules(first) {
  const out = new Map(); (function read(f, mod, dir) {
    let t; try { t = blank(fs.readFileSync(f, 'utf8')); } catch { return; } if (out.has(f)) return; out.set(f, mod); const raw = fs.readFileSync(f, 'utf8');
    for (const m of t.matchAll(/\bmod\s+(r#)?(\w+)\s*;/g)) { const p = /#\[\s*path\s*=\s*"([^"]+)"\s*\]\s*(pub(\([^)]*\))?\s+)?$/.exec(raw.slice(0, m.index)), tries = p ? [path.join(path.dirname(f), p[1])] : [path.join(dir, m[2] + '.rs'), path.join(dir, m[2], 'mod.rs')], hit = tries.find(x => fs.existsSync(x)); if (hit) read(hit, [...mod, m[2]], path.basename(hit) === 'mod.rs' || p ? path.dirname(hit) : path.join(dir, m[2])); }
  })(first, [], path.dirname(first)); return out;
}
/* Which package and which crate a file belongs to. */
function belongs(meta, file) {
  const pack = meta.packages.filter(p => inside(path.dirname(p.manifest_path), file)).sort((a, b) => b.manifest_path.length - a.manifest_path.length)[0]; if (!pack) return null;
  const rank = t => t.kind.some(k => /lib|proc-macro/.test(k)) ? 0 : t.kind.includes('bin') ? 1 : 2, crates = pack.targets.filter(t => !t.kind.includes('custom-build')).sort((a, b) => rank(a) - rank(b)).map(t => ({t, mods: modules(real(t.src_path)), kind: rank(t) ? t.kind[0] : 'lib'}));
  const crate = crates.find(c => c.mods.has(file)); return crate ? {pack, crate, lib: crates.find(c => c.kind === 'lib')} : null;
}

/* ---- What was built before ----
   A copy is built in a folder of its own, and the first time that is everything the project uses. The project's own build folder has most of it
   already, so a new folder starts with those packages, and with what their build scripts put beside them, such as a library that was downloaded.
   The project's own crates stay out: they are built again, being in another place. Only where the disk can share a file between two places
   (APFS, Btrfs, XFS) until one of them is written to; elsewhere it would take the room of a full build. Nothing in the project is touched. */
const MADE = /^(release|doc|package|tmp|incremental|examples|criterion|debug)$/, MOST = 150000;
/* Node cannot share files on macOS, but its `cp -c` can. 26 is APFS, which shares within one volume. */
const MAC = process.platform === 'darwin', shares = (a, b) => !MAC || fs.statfsSync(a).type === 26 && fs.statSync(a).dev === fs.statSync(b).dev;
/* A build folder of before this was done is replaced once. */
const SEEDED = '.codemap-seeded', seeded = to => fs.existsSync(path.join(to, SEEDED));
function seed(meta, to, also) {
  if (seeded(to)) return false; const t0 = Date.now(), fresh = to + '.new', own = new Set(meta.packages.flatMap(p => [p.name, ...p.targets.map(t => t.name)]).flatMap(n => [n, n.replace(/-/g, '_'), 'lib' + n.replace(/-/g, '_')])); let files = 0;
  const mine = name => own.has(name) || own.has(name.replace(/-[0-9a-f]{16}(\..*)?$/, '')), stop = why => { throw Error(why); };
  /* Cargo tells by the time of a file whether it is up to date, so that is kept. A file from just now may still be being written. */
  const each = (a, b, e) => { if (e.isDirectory()) { if (!MAC) fs.mkdirSync(b, {recursive: true}); for (const k of fs.readdirSync(a, {withFileTypes: true})) each(path.join(a, k.name), path.join(b, k.name), k); } else if (e.isSymbolicLink()) { if (!MAC) fs.symlinkSync(fs.readlinkSync(a), b); } else if (e.isFile()) {
    if (++files > MOST) stop('too many files'); const s = fs.statSync(a); if (s.mtimeMs > t0 - 3000) stop('a build is going on'); if (!MAC) { fs.copyFileSync(a, b, fs.constants.COPYFILE_FICLONE_FORCE); fs.utimesSync(b, s.atimeMs / 1000, s.mtimeMs / 1000); } } };
  const all = (from, at, skip) => {
    fs.mkdirSync(at, {recursive: true}); const list = fs.readdirSync(from, {withFileTypes: true}).filter(e => !skip(e)); for (const e of list) each(path.join(from, e.name), path.join(at, e.name), e);
    if (MAC) for (let i = 0; i < list.length; i += 500) execFileSync('/bin/cp', ['-cRp', ...list.slice(i, i + 500).map(e => path.join(from, e.name)), at], {stdio: 'ignore'});
  };
  for (const from of new Set([also, meta.build_directory, meta.target_directory])) { if (!from || !fs.existsSync(path.join(from, 'debug')) || inside(real(from), real(path.dirname(to)))) continue;
    try {
      if (!shares(from, path.dirname(to))) continue; fs.rmSync(fresh, {recursive: true, force: true}); all(from, fresh, e => MADE.test(e.name) || e.name === SEEDED || e.isDirectory() && ['debug', 'release', '.cargo-lock'].some(n => fs.existsSync(path.join(from, e.name, n))));
      for (const name of ['.fingerprint', 'build', 'deps']) if (fs.existsSync(path.join(from, 'debug', name))) all(path.join(from, 'debug', name), path.join(fresh, 'debug', name), e => mine(e.name));
      fs.writeFileSync(path.join(fresh, SEEDED), ''); fs.rmSync(to, {recursive: true, force: true, maxRetries: 3}); fs.renameSync(fresh, to); return true;
    } catch { files = 0; try { fs.rmSync(fresh, {recursive: true, force: true}); } catch {} }
  }
  return false;
}
/* The same for a build folder that is used for the copy of a whole project: `file` is the one that is edited. */
function seedFor(file, top, to) {
  if (seeded(to)) return false; for (let d = path.dirname(file); inside(top, d); d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'Cargo.toml'))) try { return seed(metadata(d), to); } catch { return false; } if (d === path.dirname(d)) break; } return false;
}

/* ---- The copy ---- */
const kept = {};
function copyOf(meta, root) {
  const ws = real(meta.workspace_root), id = require('crypto').createHash('sha1').update(ws).digest('hex').slice(0, 12), home = path.join(real(os.tmpdir()), `codemap-rust-${id}-${os.userInfo().uid}`), dir = path.join(home, 'a', 'b', 'c', path.basename(ws));
  fs.mkdirSync(dir, {recursive: true, mode: 0o700}); if (process.platform !== 'win32' && fs.statSync(home).uid !== os.userInfo().uid) throw Error('The folder ' + home + ' belongs to someone else.');
  /* Projects next to this one that it uses by their path. */
  for (const p of meta.packages) for (const d of p.dependencies) if (d.path && !inside(ws, real(d.path))) { const at = path.resolve(dir, path.relative(ws, real(d.path))); if (inside(home, at) && !fs.existsSync(at)) { fs.mkdirSync(path.dirname(at), {recursive: true}); fs.symlinkSync(real(d.path), at); } }
  /* What lies beside it in the same git project, such as a file that include_str!("../../spec/a.json") reads: pointed at, not copied. */
  let top = null; try { const r = spawnSync('git', ['-C', ws, 'rev-parse', '--show-toplevel'], {encoding: 'utf8'}); if (!r.status) top = real(r.stdout.trim()); } catch {} if (!top && root && inside(real(root), ws)) top = real(root);
  if (top && inside(top, ws) && top !== real(os.homedir())) for (let from = ws, to = dir, n = 0; from !== top && n < 3; n++) {
    const own = path.basename(from), here = to; from = path.dirname(from); to = path.dirname(to); if (path.basename(here) !== own && !fs.existsSync(path.join(to, own))) fs.symlinkSync(here, path.join(to, own));
    for (const name of fs.readdirSync(from)) { if (name === own || /^(\.git|target|node_modules)$/.test(name)) continue; const at = path.join(to, name); let was = null; try { was = fs.lstatSync(at); } catch {} if (was && was.isSymbolicLink() && !fs.existsSync(at)) { fs.unlinkSync(at); was = null; } if (!was) try { fs.symlinkSync(path.join(from, name), at); } catch {} }
  }
  return kept[ws] = {ws, home, dir, target: path.join(home, 'target')};
}
/* One run at a time uses the copy, also when two maps of one project are open. Gives back what frees it again. */
async function alone(copy) {
  const mark = path.join(copy.home, 'in-use');
  for (;;) {
    try { fs.writeFileSync(mark, String(process.pid), {flag: 'wx'}); let mine = true; return () => { if (mine) try { mine = false; fs.unlinkSync(mark); } catch {} }; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    /* The one that had it may be gone without freeing it. */
    let pid = 0, age = 0; try { pid = +fs.readFileSync(mark, 'utf8'); age = Date.now() - fs.statSync(mark).mtimeMs; } catch { continue; } let there = !!pid || age < 2000; if (pid) try { process.kill(pid, 0); } catch (e) { there = e.code === 'EPERM'; } if (!there) { try { fs.unlinkSync(mark); } catch {} continue; }
    await new Promise(r => setTimeout(r, 150));
  }
}
/* Brings the copy up to date. Only what differs is written, so that Cargo builds again only what changed. */
function sync(copy, changed) {
  const have = new Set(); (function walk(from, to, depth) {
    fs.mkdirSync(to, {recursive: true}); for (const e of fs.readdirSync(from, {withFileTypes: true})) {
      if (/^(target|node_modules|\.git|\.codemap|\.overfly)$/.test(e.name)) continue; const a = path.join(from, e.name), b = path.join(to, e.name); have.add(b); let s; try { s = fs.statSync(a); } catch { continue; }
      if (s.isDirectory()) { if (e.isSymbolicLink()) { if (!fs.existsSync(b)) fs.symlinkSync(real(a), b); } else if (depth < 30) walk(a, b, depth + 1); continue; } if (!s.isFile()) continue;
      if (s.size > 1 << 20 && !changed.has(a)) { if (!fs.existsSync(b)) fs.symlinkSync(a, b); continue; }
      const want = changed.has(a) ? Buffer.from(changed.get(a)) : fs.readFileSync(a); let had = null; try { had = fs.readFileSync(b); } catch {} if (!had || !had.equals(want)) fs.writeFileSync(b, want);
    }
    for (const e of fs.readdirSync(to)) if (!have.has(path.join(to, e)) && e !== 'target' && !(e === 'Cargo.lock' && depth === 0)) fs.rmSync(path.join(to, e), {recursive: true, force: true});
  })(copy.ws, copy.dir, 0);
}

/* ---- Values, as Rust ---- */
const plain = t => (t || '').replace(/'\w+\s*/g, '').replace(/\bmut\s+/g, '').trim(), float = t => /^&*\s*f(32|64)$/.test(plain(t)), str = s => JSON.stringify(s).replace(/\\u([0-9a-f]{4})/g, '\\u{$1}').replace(/\\[bf]/g, m => m === '\\b' ? '\\u{8}' : '\\u{c}');
/* A value for an input of this type. What is missing at the front of a reference is added. */
function lit(v, type = '') {
  const t = plain(type); if (v.kind === 'text') return /^String$/.test(t.replace(/^.*::/, '')) ? `String::from(${str(v.value)})` : /&|^impl\b/.test(t) || !t ? str(v.value) : `${str(v.value)}.into()`;
  let s = v.value.trim().replace(/;$/, ''); if (float(type) && /^-?\d+$/.test(s)) s += '.0'; if (!/^&/.test(t) || /^&/.test(s)) return s; return (/^&\s*('\w+\s+)?mut\b/.test(type.trim()) ? '&mut ' : '&') + `(${s})`;
}
/* The inputs of a function, from how it is written: "name: Type", without self. */
function inputs(signature) {
  const s = signature || '', at = s.search(/\bfn\s/), i = opening(s, at), out = []; if (i < 0) return out; let d = 0, cur = '';
  for (let j = i + 1; j < s.length; j++) { const c = s[j]; if ('(<[{'.includes(c)) d++; else if (')]}'.includes(c) || c === '>' && s[j - 1] !== '-') { if (!d) break; d--; } if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; }
  out.push(cur); return out.map(p => p.trim()).filter(p => p && !/^(&\s*('\w+\s+)?)?(mut\s+)?self\b/.test(p)).map(p => { const k = p.indexOf(':'); return {name: p.slice(0, k).replace(/\bmut\s+/, '').trim(), type: p.slice(k + 1).trim()}; });
}
/* Where the inputs start: behind the name and what stands between < and > after it. */
function opening(s, at) { let d = 0; for (let i = at; i >= 0 && i < s.length; i++) { if (s[i] === '<') d++; else if (s[i] === '>' && s[i - 1] !== '-') d--; else if (s[i] === '(' && !d) return i; } return -1; }
const gives = signature => { const s = (signature || '').replace(/\s+where\b[\s\S]*$/, ''), i = opening(s, s.search(/\bfn\s/)); let d = 0, j = i; for (; j >= 0 && j < s.length; j++) { if (s[j] === '(') d++; else if (s[j] === ')' && !--d) break; } const m = /^\)\s*->\s*([\s\S]+?)\s*[{;]?\s*$/.exec(s.slice(j)); return m ? m[1] : ''; };
const typed = (signature, args) => { const ps = inputs(signature); return (args || []).map((a, i) => lit(a, (ps.find(p => p.name === a.name) || ps[i] || {}).type)).join(', '); };

/* Classes of the project that values name, brought in by where they are. */
function uses(where, root, names, own) {
  const out = []; for (const [name, f] of Object.entries(names || {})) { const file = real(path.join(root, f)); if (file === own) continue;
    const here = where.crate.mods.get(file), lib = where.lib && where.lib !== where.crate && where.lib.mods.get(file); if (here) out.push(`use ${['crate', ...here, name].join('::')};`); else if (lib) out.push(`use ${[where.lib.t.name.replace(/-/g, '_'), ...lib, name].join('::')};`); } return out.join(' ');
}
const HELP = `
    pub static WRONG: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
    fn json(s: &str) -> String { let mut o = String::from("\\""); for c in s.chars() { match c { '"' | '\\\\' => { o.push('\\\\'); o.push(c) } c if (c as u32) < 32 => o.push_str(&format!("\\\\u{:04x}", c as u32)), c => o.push(c) } } o.push('"'); o }
    pub fn say(step: usize, check: &str, ok: Option<bool>, got: &str, want: Option<String>, failed: bool) {
        use std::io::Write; let mut s = format!("{{\\"step\\":{},\\"got\\":{}", step, json(got)); if check != "" { s += &format!(",\\"check\\":{}", json(check)); } if let Some(ok) = ok { s += &format!(",\\"ok\\":{}", ok); if !ok { WRONG.fetch_add(1, std::sync::atomic::Ordering::SeqCst); } } if let Some(w) = want { s += &format!(",\\"want\\":{}", json(&w)); } if failed { s += ",\\"failed\\":true"; }
        if let Ok(p) = std::env::var("CODEMAP_SAID") { if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(p) { let _ = writeln!(f, "{}}}", s); } }
    }
    pub fn end() -> ! { use std::io::Write; let _ = std::io::stdout().flush(); std::process::exit(if WRONG.load(std::sync::atomic::Ordering::SeqCst) > 0 { 1 } else { 0 }) }
    pub fn cut(s: String) -> String { if s.chars().count() > 2000 { s.chars().take(2000).collect() } else { s } }
    pub fn panicked(e: Box<dyn std::any::Any + Send>) -> String { let m = if let Some(s) = e.downcast_ref::<&str>() { s.to_string() } else if let Some(s) = e.downcast_ref::<String>() { s.clone() } else { String::new() }; if m.is_empty() { "panic".to_string() } else { format!("panic: {}", m) } }
    pub fn caught<T>(f: impl FnOnce() -> T) -> Result<T, String> { std::panic::catch_unwind(std::panic::AssertUnwindSafe(f)).map_err(panicked) }
    #[inline(never)] pub fn codemap_mocked__(mock: i32, rule: i32) { core::hint::black_box((mock, rule)); }
    /* What is only done to show or compare a value is not part of the run. */
    pub fn quiet<T>(f: impl FnOnce() -> T) -> T { codemap_mocked__(-1, 1); let v = f(); codemap_mocked__(-1, 0); v }
    pub fn same<T: PartialEq + ?Sized>(a: &T, b: &T) -> bool { a == b }
    pub fn near(a: f64, b: f64) -> bool { a == b || (a - b).abs() <= 1e-9 * a.abs().max(b.abs()) }
    pub fn wait<F: std::future::Future>(f: F) -> F::Output {
        struct W(std::thread::Thread); impl std::task::Wake for W { fn wake(self: std::sync::Arc<Self>) { self.0.unpark() } }
        let mut f = Box::pin(f); let w = std::task::Waker::from(std::sync::Arc::new(W(std::thread::current()))); let mut c = std::task::Context::from_waker(&w);
        loop { if let std::task::Poll::Ready(v) = f.as_mut().poll(&mut c) { return v; } std::thread::park(); }
    }
    pub struct See<'a, T: ?Sized>(pub &'a T);
    pub trait Plain { fn see(&self) -> String; } impl<'a, T: ?Sized> Plain for See<'a, T> { fn see(&self) -> String { format!("a {}", std::any::type_name::<T>()) } }
    pub trait Shown { fn see(&self) -> String; } impl<'a, 'b, T: std::fmt::Debug + ?Sized> Shown for &'b See<'a, T> { fn see(&self) -> String { cut(format!("{:?}", self.0)) } }
    pub trait Quiet { fn told(&self) -> String; } impl<'a, T: ?Sized> Quiet for See<'a, T> { fn told(&self) -> String { String::new() } }
    pub trait Told { fn told(&self) -> String; } impl<'a, 'b, T: std::fmt::Display + ?Sized> Told for &'b See<'a, T> { fn told(&self) -> String { cut(format!("{}", self.0)) } }
`;
/* The call, or the steps of a flow, as a Rust test at the end of the file of the first function. */
function callCode(root, where, ask, own) {
  const steps = ask.steps || [{...ask, kind: 'call'}], out = [], names = {...ask.names}, dep = where.pack.dependencies.find(d => d.name === 'tokio'), wait = dep && dep.features.some(f => /^(full|rt-multi-thread)$/.test(f)) ? x => `tokio::runtime::Runtime::new().unwrap().block_on(${x})` : dep && dep.features.includes('rt') ? x => `tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap().block_on(${x})` : x => `help::wait(${x})`;
  const show = v => `help::quiet(|| { use help::{Plain, Shown}; (&&help::See(&${v})).see() })`;
  steps.forEach((s, i) => {
    if (s.kind === 'value') { out.push(`let mut ${s.as} = ${lit(s.value)};`, `{ let t = ${show(s.as)}; println!("{} = {}", ${str(s.as)}, t); help::say(${i}, "", None, &t, None, false); }`); return; }
    const parts = s.qualname.replace(/<[^]*?>(?=\.|$)/g, '').split('.'), fn = parts.pop(), file = real(path.join(root, s.file)), args = typed(s.signature, s.args), back = gives(s.signature), c = s.check, name = s.as || 'step' + (i + 1) + '__', label = str(s.as || s.qualname.replace(/\./g, '::')), first = (parts[0] || fn).replace(/~\d+$/, '');
    if (file !== own && !names[first]) names[first] = s.file;
    /* An object that was made here is called on as it is; one that is written out gets a name first. */
    let call = s.self ? `(${/^\w+$/.test(s.self.value.trim()) ? s.self.value.trim() : 'it__'}).${fn}(${args})` : [...parts.map(p => p.replace(/~\d+$/, '')), fn].join('::') + `(${args})`; if (/\basync\s+(unsafe\s+)?fn\b/.test(s.signature || '')) call = wait(call); if (/\bunsafe\s+(extern\s+"[^"]*"\s+)?fn\b/.test(s.signature || '')) call = `unsafe { ${call} }`;
    if (s.self && !/^\w+$/.test(s.self.value.trim())) out.push(`let mut it__ = ${lit(s.self)};`);
    const res = /^(\w+::)*Result\b/.test(back), kind = c ? str(c.kind) : '""', want = c && c.kind === 'fails' ? str((c.value || '').trim().toLowerCase()) : '';
    if (c && c.kind === 'fails') {
      const bad = t => `{ let t: String = ${t}; println!("{} failed with {}", ${label}, t); help::say(${i}, "fails", Some(t.to_lowercase().contains(${want})), &t, None, true); }`, good = `{ let t = ${show('v')}; println!("{} = {}", ${label}, t); help::say(${i}, "fails", Some(false), &t, None, false); }`;
      out.push(`match help::caught(|| ${call}) { Err(t) => ${bad('t')} ${res ? `Ok(Err(v)) => ${bad(`{ use help::{Quiet, Told}; let a = ${show('v')}; let b = help::quiet(|| (&&help::See(&v)).told()); if b.is_empty() || a == format!("{:?}", b) { a } else { format!("{} ({})", a, b) } }`)}` : ''} Ok(v) => ${good} }`); return;
    }
    out.push(`let mut ${name} = match help::caught(|| ${call}) { Ok(v) => v, Err(t) => { println!("{} failed with {}", ${label}, t); help::say(${i}, ${kind}, Some(false), &t, None, true); help::end() } };`);
    out.push(back || ask.steps ? `{ let t = ${show(name)}; println!("{} = {}", ${ask.steps ? label : '"Result"'}, t);${c && c.kind === 'equals' ? '' : c ? '' : ` help::say(${i}, "", None, &t, None, false);`} }` : 'println!("Done.");');
    if (c && c.kind === 'equals') { const ref = /^&/.test(plain(back)), text = c.value.kind === 'text', w = text && !ref ? lit(c.value, back) : lit(c.value, float(back) ? 'f64' : ''); out.push(float(back) ? `{ let w = ${w}; let ok = help::near(${ref ? '*' : ''}${name} as f64, w as f64); help::say(${i}, "equals", Some(ok), &${show(name)}, Some(${show('w')}), false); }` : `{ let ok; let t; { let w = &(${w}); ok = help::quiet(|| help::same(${ref ? '' : '&'}${name}, w)); t = ${show('w')}; } help::say(${i}, "equals", Some(ok), &${show(name)}, Some(t), false); }`); }
    if (c && c.kind === 'true') out.push(`let mut ${name} = { let result = ${name}; let ok: bool = ${lit(c.value)}; help::say(${i}, "true", Some(ok), &${show('result')}, None, false); result };`);
  });
  return `\n#[cfg(test)]\n#[allow(warnings, clippy::all)]\nmod codemap_call__ {\n    mod help {${HELP}    }\n    use super::*; ${uses(where, root, names, own)}\n    #[test]\n    fn codemap_run__() {\n${out.map(l => '        ' + l).join('\n')}\n        help::end()\n    }\n}\n`;
}

/* ---- Mocks: the answer stands at the very start of the function, on the line of its opening brace ---- */
function mockCode(root, meta, mocks, changed) {
  const files = new Map(); mocks.forEach((m, no) => { if (!/\.rs$/.test(m.file)) return;
    const name = m.qualname.replace(/~\d+$/, '').replace(/\./g, '::'), no2 = why => { throw Error(`Could not mock ${name}: ${why}`); }; if (m.at || m.outside || m.places) no2('in Rust only functions with a body in this project can be mocked.');
    const file = real(path.join(root, m.file)), text = fs.readFileSync(file, 'utf8'), t = blank(text), where = belongs(meta, file); if (!where) no2('its file is not part of a crate.'); const told = ['crate', ...where.crate.mods.get(file), 'codemap_mocked__'].join('::');
    let from = 0; for (let l = 1; l < m.start; l++) from = t.indexOf('\n', from) + 1; const fn = name.split('::').pop(), re = new RegExp('\\bfn\\s+(r#)?' + fn + '\\b', 'g'); re.lastIndex = from; const hit = re.exec(t); if (!hit) no2('it was not found in ' + m.file + '.');
    let d = 0, i = opening(t, hit.index); for (; i < t.length; i++) { const c = t[i]; if ('(['.includes(c)) d++; else if (')]'.includes(c)) d--; else if (!d && (c === '{' || c === ';')) break; } if (t[i] !== '{') no2('it has no body of its own.');
    if (/\bconst\s+(unsafe\s+)?$/.test(t.slice(Math.max(0, hit.index - 30), hit.index))) no2('a const fn can run while the program is built.');
    const sig = text.slice(hit.index, i), back = gives(sig), ps = inputs(sig), of = n => (ps.find(p => p.name === n) || {}).type || '', ways = m.rules.map((r, k) => {
      const eq = ([n, v]) => { const ty = plain(of(n)), one = ty.startsWith('&') && !/^&\s*(str|\[)/.test(ty) ? '*' + n : n; if (float(ty)) return `((${one}) as f64 - (${lit(v, 'f64')}) as f64).abs() <= 1e-9 * ((${one}) as f64).abs().max(1.0)`; return v.kind === 'text' ? `${n}[..] == *${str(v.value)}` : /^&/.test(v.value.trim()) ? `${n} == ${v.value}` : `${one} == (${v.value})`; };
      const when = r.when === 'test' ? `(${r.test})` : r.when === 'values' ? Object.entries(r.values || {}).map(eq).join(' && ') || 'true' : 'true', v = r.value;
      const answer = r.then === 'real' ? '' : r.then === 'fail' ? (!v ? 'panic!()' : v.kind === 'text' ? `panic!("{}", ${str(v.value)})` : /^(return\b|Err\s*\()/.test(v.value.trim()) ? 'return ' + v.value.trim().replace(/^return\b/, '').replace(/;$/, '') : /^\w+!/.test(v.value.trim()) ? v.value.trim().replace(/;$/, '') : `panic!("{}", ${v.value})`) : 'return ' + (v && back ? lit(v, back) : '');
      return `if ${r.times ? `USED__[${k}].load(core::sync::atomic::Ordering::SeqCst) < ${+r.times} && ` : ''}${when} { USED__[${k}].fetch_add(1, core::sync::atomic::Ordering::SeqCst); ${told}(${no}, ${k}); ${answer} } else `; }).join('');
    const code = ` #[allow(warnings, clippy::all)] { ${uses(where, root, m.names, file)} static USED__: [core::sync::atomic::AtomicUsize; ${m.rules.length}] = [${m.rules.map(() => 'core::sync::atomic::AtomicUsize::new(0)').join(', ')}]; ${ways}{ ${told}(${no}, -1); } }`;
    if (!files.has(file)) files.set(file, {text, put: []}); files.get(file).put.push([i + 1, code]); });
  for (const [file, {text, put}] of files) { let s = text; for (const [i, code] of put.sort((a, b) => b[0] - a[0])) s = s.slice(0, i) + code + s.slice(i); changed.set(file, s + '\n#[allow(warnings, clippy::all)] #[inline(never)] pub(crate) fn codemap_mocked__(mock: i32, rule: i32) { core::hint::black_box((mock, rule)); }\n'); }
}

/* ---- Building and running the copy ---- */
/* Cargo's own words for what is wrong, and whether that is in the lines that were added. */
function errorsOf(out, copy, changed) {
  const errs = []; for (const l of out.split('\n')) { if (l[0] !== '{') continue; let d; try { d = JSON.parse(l); } catch { continue; } if (d.reason === 'compiler-message' && d.message.level === 'error' && d.message.spans.length) errs.push(d.message); }
  const added = e => e.spans.some(s => { const f = path.join(copy.ws, path.relative(copy.dir, path.resolve(copy.dir, s.file_name))); return changed.has(f) && (s.text || []).some(t => !fs.readFileSync(f, 'utf8').split('\n').includes(t.text)); });
  return {errs, mine: errs.length > 0 && errs.every(added), text: errs.slice(0, 3).map(e => e.message + (e.children || []).filter(c => c.level === 'help' && c.message.length < 160).slice(0, 1).map(c => ' (' + c.message + ')').join('')).join('; ')};
}
const run = (args, cwd, env) => new Promise(done => { const c = spawn('cargo', args, {cwd, env: {...process.env, ...env}, stdio: ['ignore', 'pipe', 'pipe']}); let out = '', err = ''; c.stdout.on('data', b => out += b); c.stderr.on('data', b => { err += b; building.on(b); }); c.on('error', e => done({code: 1, out, err: String(e.message)})); c.on('close', code => done({code, out, err})); });
const buildEnv = copy => ({CARGO_TARGET_DIR: copy.target, ...AGAIN, ...settings('cargo test', copy.dir)});

async function callRust(root, ask, o, record) {
  root = real(root); const lead = ask.steps ? ask.steps.find(s => s.kind !== 'value') : ask, label = ask.label || ask.qualname, fail = error => ({command: label, call: ask, error, output: ''}), mocks = o.mocks || [];
  if (process.platform === 'win32' || !debuggerOf(o.lldb)) return fail(NOLLDB);
  let copy, where, exe, free = () => {}; const changed = new Map(), file = real(path.join(root, lead.file));
  try {
    const meta = metadata(path.dirname(file)); where = belongs(meta, file); if (!where) return fail(`${lead.file} is not part of a crate that Cargo knows.`); copy = copyOf(meta, root); free = await alone(copy); seed(meta, copy.target, (o.env || {}).CARGO_TARGET_DIR);
    mockCode(root, meta, mocks, changed); changed.set(file, (changed.get(file) || fs.readFileSync(file, 'utf8')) + callCode(root, where, ask, file)); sync(copy, changed);
    const kind = where.crate.kind, args = ['test', '--no-run', '--message-format=json', '--manifest-path', path.join(copy.dir, path.relative(copy.ws, real(where.pack.manifest_path))), ...(kind === 'lib' ? ['--lib'] : ['--' + kind, where.crate.t.name]), ...(where.crate.t['required-features'] || []).flatMap(f => ['--features', f])];
    const b = await run(args, copy.dir, buildEnv(copy)); if (b.code) { const e = errorsOf(b.out, copy, changed); return fail(e.mine ? (mocks.length ? 'Rust could not read the values or the mocks: ' : 'Rust could not read the values: ') + e.text : e.text ? 'The project could not be built with Cargo. ' + e.text : unbuilt(b.err) || 'The project could not be built with Cargo. ' + b.err.slice(-800)); }
    for (const l of b.out.split('\n')) if (l[0] === '{') { const d = JSON.parse(l); if (d.reason === 'compiler-artifact' && d.executable && d.profile.test && d.target.name === where.crate.t.name && real(d.target.src_path) === real(path.join(copy.dir, path.relative(copy.ws, real(where.crate.t.src_path))))) exe = d.executable; }
    if (!exe) return fail('Cargo built nothing that can be run for ' + lead.file + '.');
  const test = [...where.crate.mods.get(file), 'codemap_call__', 'codemap_run__'].join('::'), pack = path.dirname(real(where.pack.manifest_path));
  const r = await record(root, `${q(exe)} ${test} --exact --nocapture --test-threads=1`, {...o, cwd: path.join(copy.dir, path.relative(copy.ws, pack)), env: {...o.env, CODEMAP_COPY: copy.dir, CODEMAP_COPY_OF: copy.ws, CARGO_MANIFEST_DIR: path.join(copy.dir, path.relative(copy.ws, pack))}});
  if (r.output) r.output = r.output.replace(/^\s*running 1 test\s*\n/, '').replace(/^test \S*codemap_run__ \.\.\. ?/m, ''); delete r.cwd; return Object.assign(r, {command: label, call: ask});
  } catch (e) { return fail(String(e.message || e)); } finally { free(); }
}
/* A command with mocks runs in the copy. */
async function mockedCommand(root, cwd, mocks) {
  root = real(root); cwd = real(cwd); const changed = new Map(), meta = metadata(path.dirname(real(path.join(root, mocks[0].file)))), copy = copyOf(meta, root); if (!inside(copy.ws, cwd)) throw Error('Could not mock: the command has to start inside the Rust project. Start the map from ' + copy.ws + '.');
  const free = await alone(copy); try { seed(meta, copy.target); mockCode(root, meta, mocks, changed); sync(copy, changed); } catch (e) { free(); throw e; } return {free, cwd: path.join(copy.dir, path.relative(copy.ws, cwd)), env: {CARGO_TARGET_DIR: copy.target, ...AGAIN, CODEMAP_COPY: copy.dir, CODEMAP_COPY_OF: copy.ws}};
}
/* Why a command of Cargo never came to run anything: what Cargo said, without the lines about what it was building. Empty when that was not it. */
function unbuilt(output) {
  const l = output.split('\n'), at = l.findIndex(x => /^error(\[E\d+\])?: /.test(x)); if (at < 0 || l.some(x => /^\s+Running\b/.test(x))) return '';
  return 'The project could not be built with Cargo. ' + l.slice(at).filter(x => x.trim() && !/^\s*(Compiling|Building|Checking|Downloading|Downloaded|Blocking)\b|^warning: build failed/.test(x)).slice(0, 14).join('\n').slice(0, 1200);
}
/* How this project is tested, for the page: which file is which crate, and the module it is. A project can hold several Rust projects, each
   with a Cargo.toml of its own; `folders` are the ones with Rust code in them. The third entry of a file says which command is its own. */
function cargoTests(root, folders = []) {
  const base = real(root), files = {}, cmds = [], seen = new Set(), has = d => fs.existsSync(path.join(d, 'Cargo.toml'));
  const dirs = [root, ...(has(root) ? [] : [process.cwd()]), ...folders.slice().sort((a, b) => a.split('/').length - b.split('/').length).map(d => path.join(root, d))].filter(has);
  for (const dir of dirs) {
    if (seen.has(real(dir)) || cmds.length > 11) continue; let meta; try { meta = metadata(dir, true); } catch { continue; } seen.add(real(dir)); if (seen.has('ws ' + meta.workspace_root)) continue; seen.add('ws ' + meta.workspace_root);
    const many = meta.packages.length > 1, at = cmds.length; for (const p of meta.packages) { seen.add(real(path.dirname(p.manifest_path))); for (const t of p.targets) { if (t.kind.includes('custom-build')) continue; const kind = t.kind.some(k => /lib|proc-macro/.test(k)) ? '--lib' : `--${t.kind[0]} ${t.name}`; for (const [f, mod] of modules(real(t.src_path))) { const rel = path.relative(base, f).split(path.sep).join('/'); if (!files[rel]) files[rel] = [(many ? `-p ${p.name} ` : '') + kind, mod.join('::'), at]; } } }
    cmds.push('cargo test' + (inside(real(meta.workspace_root), real(process.cwd())) ? '' : ` --manifest-path ${path.relative(process.cwd(), path.join(meta.workspace_root, 'Cargo.toml')) || 'Cargo.toml'}`));
  }
  return cmds.length ? {cmds, files} : null;
}
module.exports = {joined: require('./share.js').joined, doing, building, AGAIN, shares, seed, seedFor, unbuilt, rustish, prepare, callRust, mockedCommand, cargoTests, blank, inputs, gives};
