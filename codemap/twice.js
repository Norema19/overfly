'use strict';
/*
 * One scenario, run twice: with the code as it was before an edit, and with the edit in it.
 *
 * Both runs happen in a copy of the project in the temp folder, so nothing in the project itself is touched, also when the edit
 * was not saved yet. The two copies are made at the same moment and take turns at one and the same place: both runs start from
 * the same files, and a path that the program writes down does not make them look different.
 */
const fs = require('fs'), os = require('os'), path = require('path'), {git} = require('./git.js');

const real = p => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
const inside = (dir, p) => { const r = path.relative(dir, p); return r === '' || r !== '..' && !r.startsWith('..' + path.sep) && !path.isAbsolute(r); };
const FILES = 150000, BYTES = 3 * 2 ** 30;

const PROJECT = /^(package\.json|pyproject\.toml|setup\.(py|cfg)|requirements\.txt|tox\.ini|pytest\.ini|manage\.py|Pipfile|Cargo\.toml|pom\.xml|build\.gradle(\.kts)?|settings\.gradle(\.kts)?|Makefile|\.git)$/;
/* What belongs to the project: the whole git project, or else the folder the commands start in when that is one, or else the folder of the map.
   `home` is what the copy stands for. It is wider than the project when the commands start in a folder around it: what lies there beside it is then only pointed at. */
function homeOf(root, cwd) {
  const wide = d => d === real(os.homedir()) || d === path.parse(d).root || !inside(d, root); let project = root;
  try { const top = real(git(root, ['rev-parse', '--show-toplevel']).toString().trim()); if (!wide(top)) project = top; } catch {}
  if (project === root && !wide(cwd) && fs.readdirSync(cwd).some(f => PROJECT.test(f))) project = cwd;
  return {project, home: inside(cwd, project) ? cwd : project};
}

/* Installed packages are not copied but pointed at: they do not change. A package that is a part of this project points at the copy. */
function packages(from, to, home, at) {
  fs.mkdirSync(to, {recursive: true});
  for (const e of fs.readdirSync(from, {withFileTypes: true})) {
    const a = path.join(from, e.name), b = path.join(to, e.name); if (e.name === '.cache' || e.name === '.vite') continue; if (e.isDirectory() && (e.name[0] === '@' || e.name === '.bin')) { packages(a, b, home, at); continue; }
    const t = real(a), own = inside(home, t) && !path.relative(home, t).split(path.sep).includes('node_modules'); link(own ? path.join(at, path.relative(home, t)) : e.name === '.bin' || path.basename(from) === '.bin' ? a : t, b, e.isDirectory());
  }
}
function link(target, at, dir) { try { fs.symlinkSync(target, at, process.platform === 'win32' ? dir ? 'junction' : 'file' : undefined); } catch (e) { if (e.code !== 'EPERM') throw e; fs.cpSync(target, at, {recursive: true}); } }

/* What a build made is made again; what tools only keep to be faster is not needed. */
const CACHE = /^(\.git|\.hg|\.svn|__pycache__|\.pytest_cache|\.mypy_cache|\.ruff_cache|\.gradle|\.next|\.turbo|\.DS_Store)$/;
const built = (name, names) => name === 'target' && ['pom.xml', 'Cargo.toml'].some(f => names.has(f)) || /^(build|out)$/.test(name) && ['build.gradle', 'build.gradle.kts', 'pom.xml'].some(f => names.has(f));
/* `to` gets the project. Links in it lead to `at`, where the copy will be when it is used. */
function copy(home, project, to, at) {
  let files = 0, bytes = 0; const big = () => Object.assign(Error('This project is too large to copy, and a scenario runs before and after an edit in a copy of it.'), {plain: true});
  (function walk(from, dir) {
    const around = from !== project && inside(from, project); fs.mkdirSync(dir, {recursive: true}); const list = fs.readdirSync(from, {withFileTypes: true}), names = new Set(list.map(e => e.name));
    for (const e of list) {
      const a = path.join(from, e.name), b = path.join(dir, e.name); if (CACHE.test(e.name) || e.isDirectory() && built(e.name, names)) continue;
      if (around && !inside(a, project)) { let s; try { s = fs.statSync(a); } catch { continue; } if (s.isFile() && s.size < 2 ** 22) try { fs.copyFileSync(a, b); } catch {} else link(a, b, s.isDirectory()); continue; }
      if (e.isSymbolicLink()) { let t = fs.readlinkSync(a); const full = path.resolve(from, t); if (path.isAbsolute(t) && inside(home, full)) t = path.join(at, path.relative(home, full)); else if (!inside(home, full)) t = full; link(t, b, true); }
      else if (e.isDirectory()) { if (e.name === 'node_modules') packages(a, b, home, at); else if (fs.existsSync(path.join(a, 'pyvenv.cfg'))) link(a, b, true); else walk(a, b); }
      else if (e.isFile()) {
        let s; try { s = fs.statSync(a); } catch { continue; } if (++files > FILES || (bytes += s.size) > BYTES) throw big();
        /* Where the disk can do it, a copy takes no room until one of the two is written to. */
        try { fs.copyFileSync(a, b, fs.constants.COPYFILE_FICLONE); } catch (err) { if (/ENOSPC|EDQUOT/.test(err.code)) throw err; if (/EACCES|EPERM/.test(err.code)) continue; throw err; } try { fs.chmodSync(b, s.mode | 0o200); fs.utimesSync(b, s.atime, s.mtime); } catch {}
      }
    }
  })(home, to);
}

/* One pair of runs at a time uses the place of a project, also when its map is open twice. */
function take(home) {
  const id = require('crypto').createHash('sha1').update(home).digest('hex').slice(0, 12), uid = os.userInfo().uid, base = path.join(real(os.tmpdir()), `codemap-twice-${id}-${uid}`), mark = path.join(base, 'in-use');
  fs.mkdirSync(base, {recursive: true, mode: 0o700}); if (process.platform !== 'win32' && fs.statSync(base).uid !== uid) throw Error('The folder ' + base + ' belongs to someone else.');
  for (let i = 0; i < 2; i++) try { fs.writeFileSync(mark, String(process.pid), {flag: 'wx'}); return {base, free() { try { fs.unlinkSync(mark); fs.rmdirSync(base); } catch {} }}; } catch (e) {
    if (e.code !== 'EEXIST') throw e; const pid = +fs.readFileSync(mark, 'utf8'); let there = pid !== process.pid; if (there) try { process.kill(pid, 0); } catch (e) { there = e.code === 'EPERM'; } if (!there) fs.unlinkSync(mark);
  }
  throw Object.assign(Error('Another map of this project is running something before and after an edit. Try again when it is done.'), {plain: true});
}

/* A command written for the project, made to work on the copy: every place where it names the project names the copy. */
function aim(command, names, to) {
  let hits = 0; const q = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [name, now] of names) { if (name.length < 2) continue; command = command.replace(new RegExp(`(^|[\\s"'=:,;(])${q(name)}(?=[\\\\/\\s"':,;)]|$)`, 'g'), (_, lead) => { hits++; return lead + now; }); }
  return {command, hits};
}

/*
 * edit: {file, before, after}, the file as the map names it and its two texts, byte for byte.
 * go({root, cwd, env, command}) runs the scenario in the copy; `command` turns a typed command into one for the copy.
 * Gives back [the run before, the run after].
 */
async function twice(root, edit, go, {cwd = process.cwd()} = {}) {
  root = real(root); cwd = real(cwd); const {home, project} = homeOf(root, cwd), place = take(project), at = path.join(place.base, path.basename(home) || 'project'), wait = path.join(place.base, 'wait'), wipe = () => { for (const d of [at, wait]) fs.rmSync(d, {recursive: true, force: true, maxRetries: 3}); };
  const here = path.join(at, path.relative(home, root)), start = inside(home, cwd) ? path.join(at, path.relative(home, cwd)) : cwd, rel = p => path.relative(cwd, p).split(path.sep).join('/');
  /* What the copy is called is replaced by what the project is called, wherever it was written down. */
  const say = s => JSON.stringify(s).slice(1, -1), back = r => JSON.parse(JSON.stringify(r).split(say(at)).join(say(home)));
  const command = text => { const out = aim(text, [[home, at], [root, here], ...(start === cwd ? [[rel(root), here], [rel(home), at]] : [])].sort((a, b) => b[0].length - a[0].length)); if (start === cwd && !out.hits) throw Object.assign(Error(`Commands start in ${cwd}, outside this project, so the command has to name the project to run in a copy of it. Or start the map from inside the project.`), {plain: true}); return out.command; };
  const rust = require('./record/rust'), env = {CARGO_TARGET_DIR: path.join(place.base, 'target'), ...rust.AGAIN}; for (const k of ['PYTHONPATH', 'NODE_PATH', 'CLASSPATH']) if (process.env[k]) env[k] = process.env[k].split(home).join(at);
  /* A package that is installed from this folder would still be read from it: the copy goes first. */
  if (/\.py$/.test(edit.file)) { let d = path.dirname(path.join(root, edit.file)), pack = false; while (d !== home && fs.existsSync(path.join(d, '__init__.py'))) { d = path.dirname(d); pack = true; } if (pack || path.basename(d) === 'src') env.PYTHONPATH = [path.join(at, path.relative(home, d)), env.PYTHONPATH].filter(Boolean).join(path.delimiter); }
  try {
    wipe(); rust.seedFor(path.join(root, edit.file), home, env.CARGO_TARGET_DIR); copy(home, project, at, at); copy(home, project, wait, at); const out = [];
    for (const text of [edit.before, edit.after]) {
      if (out.length) { fs.rmSync(at, {recursive: true, force: true, maxRetries: 3}); fs.renameSync(wait, at); }
      /* Written now, so that a build sees that it is new. */
      fs.writeFileSync(path.join(here, edit.file), text); let r; try { r = await go({root: here, cwd: start, env, command, side: out.length}); } catch (e) { if (e.plain) throw e; r = {error: String(e.message || e), output: ''}; } out.push(back(r));
    }
    return out;
  } finally { try { wipe(); } finally { place.free(); } }
}
module.exports = {twice, aim, homeOf};
