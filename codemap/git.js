'use strict';
/*
 * Asking git about a project that may come from anyone.
 *
 * The settings and hooks inside a project can name programs that git starts by itself, also for a question such as "which files are
 * there": a file watcher, a filter for the text of a file, a hook. A folder that is copied or unpacked can bring them along. The map
 * only reads, so none of these may run. Settings of the user of this computer, outside the project, stay as they are.
 */
const {execFileSync, execFile} = require('child_process');

/* What git would start to reach another computer. Only fetching needs that. */
const REACH = /^(core\.(sshcommand|gitproxy|askpass|alternaterefscommand)|credential\.(.*\.)?helper|remote\..*\.(uploadpack|vcs)|protocol\.(.*\.)?allow)$/i;
/* The settings go along as variables: written as "-c name=value", a name with "=" in it would be read as another one. */
function settings(list, env = process.env) {
  const out = {...env}; let n = parseInt(env.GIT_CONFIG_COUNT, 10) || 0; for (const [k, v] of list) { out['GIT_CONFIG_KEY_' + n] = k; out['GIT_CONFIG_VALUE_' + n++] = v; } out.GIT_CONFIG_COUNT = String(n); return out;
}
/* No watcher, no hooks, and no folder in the project that only looks like the inside of a git project. */
const BASE = [['core.fsmonitor', 'false'], ['core.hooksPath', '/dev/null'], ['safe.bareRepository', 'explicit']];
/* git is started from the folder of this tool, because Windows looks for a program in the folder it is started from first. */
const start = (root, args, env, how = {}) => execFileSync('git', ['-C', root, ...args], {maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'], ...how, cwd: __dirname, env: {...env, GIT_OPTIONAL_LOCKS: '0'}});

const known = new Map();
/* What the settings inside this project would start: {env: how to ask git without that, reach: names of those needed for fetching}. */
function own(root) {
  if (known.has(root)) return known.get(root); const env = settings(BASE); let names = [];
  try { const p = start(root, ['config', '--list', '--show-scope', '--name-only', '-z'], env).toString().split('\0'); for (let i = 0; i + 1 < p.length; i += 2) if (/^(local|worktree)$/.test(p[i])) names.push(p[i + 1]); }
  catch { try { names = start(root, ['config', '--local', '--includes', '--list', '--name-only', '-z'], env).toString().split('\0').filter(Boolean); } catch {} }      /* git before 2.26 */
  const drivers = new Set(names.map(n => (/^filter\.([^]*)\.[^.]*$/i.exec(n) || [])[1]).filter(n => n !== undefined)), reach = [...new Set(names.filter(n => REACH.test(n)))];
  const got = {env: settings([...BASE, ...[...drivers].flatMap(d => [['clean', ''], ['smudge', ''], ['process', ''], ['required', 'false']].map(([k, v]) => [`filter.${d}.${k}`, v]))]), reach};
  /* A project can also be set up to fetch what it lacks while it answers a question. */
  if (reach.length) got.env.GIT_ALLOW_PROTOCOL = 'none'; known.set(root, got); return got;
}
const git = (root, args, how) => start(root, args, own(root).env, how);

/* The same without waiting for it, for many questions at once. Gives null when git has no answer. */
const later = (root, args, input) => new Promise(done => { const c = execFile('git', ['-C', root, ...args], {maxBuffer: 1 << 30, cwd: __dirname, env: {...own(root).env, GIT_OPTIONAL_LOCKS: '0'}}, (e, out) => done(e ? null : out)); c.stdin.on('error', () => {}); c.stdin.end(input); });

module.exports = {git, own, later};
