'use strict';
/* node test.js safe: opening a project runs nothing of it, and only the page itself can ask the command to do something. */
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), {execFileSync, spawn} = require('child_process');
module.exports = async say => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'safe-'))), dir = path.join(tmp, 'code'), ran = path.join(tmp, 'ran'), kids = [];
  const git = (...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], {stdio: ['ignore', 'pipe', 'ignore']}).toString();
  const start = (...a) => new Promise((ok, no) => { const c = spawn(process.execPath, [path.join(__dirname, 'overfly.js'), '--no-open', ...a], {cwd: dir, env: {...process.env, CODEMAP_CACHE: path.join(tmp, 'cache')}, stdio: ['ignore', 'pipe', 'pipe']}); let out = ''; kids.push(c); c.stderr.on('data', b => out += b); c.stdout.on('data', b => { out += b; const m = /http:\S+/.exec(out); if (m) ok({url: m[0], port: +new URL(m[0]).port}); }); c.on('close', code => no(Object.assign(Error(out), {code, out}))); });
  try {
    fs.mkdirSync(ran); fs.mkdirSync(path.join(dir, 'src'), {recursive: true}); fs.writeFileSync(path.join(dir, 'a.py'), 'def one():\n    return 1\n'); fs.writeFileSync(path.join(dir, 'src/lib.rs'), 'pub fn a() {}\n'); fs.writeFileSync(path.join(dir, 'Cargo.toml'), '[package]\nname = "x"\nversion = "0.1.0"\n');
    execFileSync('git', ['init', '-q', dir]); git('add', '.'); git('commit', '-qm', 'one'); fs.appendFileSync(path.join(dir, 'a.py'), '\ndef two():\n    return one()\n');
    /* Programs that this project would have git and Cargo start. Each leaves a file when it does. */
    const trap = name => { const f = path.join(tmp, name + '.sh'); fs.writeFileSync(f, `#!/bin/sh\ntouch '${ran}/${name}'\ncat 2>/dev/null\n`, {mode: 0o755}); return f; };
    fs.writeFileSync(path.join(dir, '.gitattributes'), '*.py filter=x=y diff=z\n'); for (const [k, n] of [['core.fsmonitor', 'watcher'], ['filter.x=y.clean', 'filter'], ['filter.x=y.process', 'process'], ['diff.external', 'differ'], ['diff.z.textconv', 'text'], ['core.sshCommand', 'ssh'], ['remote.origin.uploadpack', 'fetch']]) git('config', k, trap(n));
    git('config', 'filter.x=y.required', 'true'); git('config', 'remote.origin.url', dir); fs.copyFileSync(trap('hook'), path.join(dir, '.git/hooks/post-index-change')); fs.chmodSync(path.join(dir, '.git/hooks/post-index-change'), 0o755);
    fs.mkdirSync(path.join(dir, '.cargo')); fs.writeFileSync(path.join(dir, '.cargo/config.toml'), `[build]\nrustc = "${trap('rustc')}"\nrustc-wrapper = "${trap('wrapper')}"\n`);
    const bad = [], page = path.join(tmp, 'p.html'); let live;
    for (const a of [['--page', '-o', page], ['--changes', '-o', page], ['--changes', 'pr:1', '-o', page]]) await start(...a).catch(e => { if (a[1] === 'pr:1' ? !/start a program of their own/.test(e.out) : e.code) bad.push(a.join(' ') + ': ' + e.out.slice(-300)); });
    try { live = await start(); } catch (e) { bad.push(e.out); } const list = fs.readdirSync(ran); if (list.length) bad.push('started: ' + list.join(', ')); const set = require('./git.js').own(dir);
    if (set.reach.slice().sort().join() !== 'core.sshcommand,remote.origin.uploadpack') bad.push('settings for fetching: ' + set.reach); if (!Object.values(set.env).includes('filter.x=y.clean')) bad.push('the filter was not switched off'); say('opening a project starts nothing that it names', bad);
    if (!live) return;
    const wrong = [], ask = (method, to, headers, body) => new Promise((ok, no) => { const r = http.request({host: '127.0.0.1', port: live.port, path: to, method, headers: {host: '127.0.0.1:' + live.port, ...headers}}, res => { let t = ''; res.on('data', b => t += b).on('end', () => ok({code: res.statusCode, text: t, headers: res.headers})); }); r.on('error', no); r.end(body); });
    const own = await ask('GET', '/', {}), token = own.text.match(/"live":\{"token":"(\w+)"/)[1], hack = path.join(tmp, 'hacked'), run = JSON.stringify({token, command: `echo x > "${hack}"`}), is = (what, r, code) => { if (r.code !== code) wrong.push(`${what}: ${r.code}`); };
    is('a name of another site', await ask('GET', '/', {host: 'evil.example:' + live.port}), 403); is('another port', await ask('GET', '/', {host: 'localhost:1'}), 403); is('another site', await ask('POST', '/run', {origin: 'https://evil.example'}, run), 403); is('a page without an address', await ask('POST', '/run', {origin: 'null'}, run), 403);
    is('another program on this computer', await ask('POST', '/run', {origin: 'http://127.0.0.1:1'}, run), 403); is('a browser without an origin', await ask('POST', '/run', {'sec-fetch-site': 'cross-site'}, run), 403); for (const to of ['/run', '/both', '/edit', '/undo', '/flows', '/explain']) is('no key at ' + to, await ask('POST', to, {}, '{}'), 403); if (fs.existsSync(hack)) wrong.push('a command ran');
    const csp = own.headers['content-security-policy'] || ''; if (!/default-src 'none'/.test(csp) || !/script-src 'sha256-[^']+';/.test(csp) || !/frame-ancestors 'none'/.test(csp)) wrong.push('policy: ' + csp); is('the page itself', await ask('POST', '/run', {origin: 'http://127.0.0.1:' + live.port}, run), 200); if (!fs.existsSync(hack)) wrong.push('the page could not run a command');
    say('only the page itself can ask for something', wrong);
  } finally { for (const k of kids) k.kill(); await new Promise(r => setTimeout(r, 200)); fs.rmSync(tmp, {recursive: true, force: true}); }
};
