'use strict';
/* A page on this computer to begin a sketch on and to go on with one: overfly sketch, and the link that an AI gets from save_sketch. Each change is
   written to the file of the sketch at once, so there is nothing to save. It serves sketches and nothing else: it reads no code, runs nothing, and the
   one thing it can write is a file in .overfly/sketches, through hand.js and putFile, with the same checks as everywhere. What only this page may ask
   is in `refused` and `headers`, which the page of the map (codemap.js) uses as well. */
const fs = require('fs'), path = require('path'), http = require('http'), {createHash, randomBytes} = require('crypto'), D = require('./diagrams.js'), K = require('./sketches.js'), H = require('./hand.js');
const NEW = 'new-sketch', TITLE = 'New sketch', NAME = /^[a-z0-9][a-z0-9-]{0,59}$/, NEAR = 5, esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ---- What makes an address on this computer safe ---- */
/* What the page may do: run its own script and nothing else, ask this command and nobody else, and never be shown inside another page. So a name or
   a text in someone's code can never turn into a script that runs commands. */
const guard = html => { const s = [...html.matchAll(/<script>([^]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
  return `default-src 'none'; script-src ${s || "'none'"}; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`; };
const headers = (type, policy) => ({'content-type': type, 'cache-control': 'no-store', 'content-security-policy': policy, 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-resource-policy': 'same-origin', 'cross-origin-opener-policy': 'same-origin'});
/* Only the page itself may ask: the address is local, and a browser says which page is asking. One of another site is turned away before anything it
   sends is read. Each request that writes also carries the key that the page was given. */
function refused(req, port) {
  const host = req.headers.host || '', from = req.headers.origin; if (host !== '127.0.0.1:' + port && host !== 'localhost:' + port) return true;
  return req.method !== 'GET' && !!(from && from !== 'http://' + host || /^(cross|same)-site$/.test(req.headers['sec-fetch-site'] || ''));
}
/* The same folder gets the same address each time, so that a link still works tomorrow. */
const steady = (root, what = '') => 20000 + createHash('sha1').update(what + root).digest().readUInt16BE(0) % 20000;
/* Tells the pages of this folder from those of another one that got the same address. */
const markOf = root => createHash('sha256').update('sketches\0' + root).digest('hex').slice(0, 24);
/* Where the sketches of this folder can be: with an AI and a terminal at once there are two, next to each other. */
const doors = root => Array.from({length: NEAR}, (_, i) => steady(root, 'sketches\0') + i);

/* ---- Beginning ---- */
const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').slice(0, 56).replace(/^-+|-+$/g, '') || NEW;
const isNew = s => /^new-sketch(-\d{1,4})?$/.test(s);
const blank = title => ({type: 'sketch', version: K.FORMAT, proven: false, note: K.MARK, title});
/* A name that no file has and that was not given out. */
function free(files, given, name) { for (let i = 1; ; i++) { const key = i > 1 ? `${name}-${i}` : name; if (!files.has(key) && !given.has(key)) return key; } }
/* Why nothing can be written here, or ''. Asked before someone draws for an hour. Nothing is made for it. */
function shut(root) {
  let at = path.join(root, K.DIR); while (!fs.existsSync(at) && path.dirname(at) !== at) at = path.dirname(at);
  try { if (!fs.statSync(at).isDirectory()) return `${at} is a file, and that is where the folder for sketches goes.`; fs.accessSync(at, fs.constants.W_OK | fs.constants.X_OK); const real = path.join(fs.realpathSync(root), path.relative(root, at)); if (fs.realpathSync(at) !== real) return `${at} is a link to another place, so nothing is written there.`; return ''; } catch (e) { return why(e); }
}
const why = e => /^(EACCES|EPERM|EROFS)$/.test(e.code) ? `This computer does not let Overfly write in ${e.path ? e.path.replace(/[\\/][^\\/]*\.new$/, '') : 'that folder'}.` : e.code === 'ENOSPC' ? 'The disk is full.' : /^(ENOTDIR|EEXIST)$/.test(e.code) ? `There is a file in the place of the folder ${K.HOME}.` : String(e.message || e);

/* ---- The address ---- */
const quote = s => process.platform === 'win32' ? `"${s.replace(/"/g, '')}"` : /^[\w.\/@+:-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`;
/* What to type to have this page again. */
const again = (root, key) => `overfly sketch ${key ? quote(key) + ' ' : ''}${quote(root)}`;
/* `page` makes the page of its data (pageOf in codemap.js). `told` hears what was written. Gives {url, link, begin, close}. */
async function open(root, {page, name = path.basename(root) || 'Sketches', told = () => {}} = {}) {
  const token = randomBytes(16).toString('hex'), given = new Map(), mark = markOf(root), policy = guard(fs.readFileSync(path.join(__dirname, 'viewer.html'), 'utf8')), plainly = guard('');
  const files = () => K.readFiles(root), begin = title => { if (isNew(title)) title = ''; const key = free(files(), given, title ? slug(title) : NEW); given.set(key, title || TITLE); while (given.size > 200) given.delete(given.keys().next().value); return key; };
  /* A page that was begun and not drawn on yet is in no file. After a new start it is known by its name. */
  const begun = (all, key) => all.has(key) ? null : given.get(key) || (isNew(key) ? TITLE : null);
  const store = {putFile: D.putFile, readFiles: () => { const all = files(); const title = begun(all, ask.key); if (title) all.set(ask.key, {file: `${K.HOME}/${ask.key}.json`, raw: blank(title)}); return all; }}, ask = {key: ''};
  function show(key) {
    const all = files(), title = key && begun(all, key), empty = title && {key, file: `${K.HOME}/${key}.json`, raw: blank(title)}; if (key && !all.has(key) && !title) return null; if (empty) all.set(key, empty); const list = [...all.keys()].map(K.shelf(all)), d = key && list.find(d => d.key === key); if (d && !K.opens(d)) return {broken: d};
    return {...K.dataOf(list, name, ''), sketch: key || '', ...(title ? {begin: true} : {}), live: {token, again: again(root, key), flows: [], rel: '', cwd: root}};
  }
  const server = http.createServer((req, res) => {
    const send = (code, type, body, more) => { res.writeHead(code, {...headers(type, type.startsWith('text/html') && code === 200 ? policy : plainly), ...more}); res.end(body); }, json = (code, v) => send(code, 'application/json', JSON.stringify(v)), tell = (code, title, text, rows = '') => send(code, 'text/html; charset=utf-8', notice(title, `<p>${text}</p>${rows}`));
    if (refused(req, server.address().port)) return send(403, 'text/plain', 'No.'); let to; try { to = decodeURIComponent(req.url.split('?')[0]); } catch { return send(400, 'text/plain', 'Bad request.'); }
    if (req.method === 'POST' && to === '/drawing') return take(req, res, 3e5, q => {
      if (!q || q.token !== token) return json(403, {error: 'Overfly was started again after this page was opened, so nothing was written. Reload the page and make this change again.'}); if (q.sketch !== true || typeof q.key !== 'string' || !NAME.test(q.key)) return json(409, {error: 'This page only changes sketches.'});
      try { ask.key = q.key; const file = H.save(root, K.DIR, q, store); given.delete(q.key); told(file); json(200, {file}); } catch (e) { e instanceof H.Refused ? json(409, {error: e.message}) : json(500, {error: 'This was not saved. ' + why(e)}); } finally { ask.key = ''; }
    }, send);
    if (req.method !== 'GET') return send(404, 'text/plain', 'Not here.');
    /* A page in a file asks for this picture to see whether this address is there, and goes to it then (`signpost`). It says nothing else. */
    if (to === `/up/${mark}.svg`) return send(200, 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>', {'cross-origin-resource-policy': 'cross-origin'});
    if (to === '/new') return send(303, 'text/plain', '', {location: '/sketch/' + begin()});
    const one = /^\/sketch\/([a-z0-9][a-z0-9-]{0,59})(\.json)?$/.exec(to); if (one && one[2]) return json(200, {sketch: now(root, one[1])}); if (!one && to !== '/') return send(404, 'text/plain', 'Not here.');
    const data = show(one ? one[1] : ''); if (data && !data.broken && (one || data.sketches.length)) return send(200, 'text/html; charset=utf-8', page(data));
    const begin1 = '<p><a href="/new">Begin a new sketch</a></p>', rows = K.readSketches(root).filter(K.opens).map(d => `<li><a href="/sketch/${esc(d.key)}">${esc(d.title)}</a></li>`).join('');
    if (data && data.broken) return tell(422, 'This sketch cannot be opened', `Its file ${esc(path.join(root, data.broken.file))} has something to repair: ${esc(data.broken.problems[0])}. Nothing was changed in it.`, begin1);
    return tell(one ? 404 : 200, one ? 'This sketch is not here' : 'No sketches yet', one ? `There is no sketch “${esc(one[1])}” in ${esc(root)}. It may have another name now, or its file was removed.` : `Nothing is drawn in ${esc(root)} yet.`, (rows ? `<p>These are here:</p><ul>${rows}</ul>` : '') + begin1);
  });
  await listen(server, doors(root)); const url = `http://127.0.0.1:${server.address().port}/`;
  return {url, link: key => url + (key ? 'sketch/' + key : ''), begin, close: () => new Promise(ok => { server.close(ok); if (server.closeAllConnections) server.closeAllConnections(); }), server};
}
/* The sketch as its file has it now, as the page knows sketches. For a page that wants to say what is different. */
function now(root, key) { const all = K.readFiles(root); return all.has(key) ? K.shelf(all)(key) : null; }
function take(req, res, most, then, send) {
  const parts = []; let size = 0; req.on('data', b => { parts.push(b); if ((size += b.length) > most) req.destroy(); });
  req.on('end', () => { let q; try { q = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { return send(400, 'text/plain', 'Bad request.'); } then(q); });
}
/* The first of these ports that is free, or any other. */
const listen = (server, ports) => new Promise((ok, no) => { const left = [...ports, 0], next = () => server.listen(left.shift(), '127.0.0.1'); server.on('error', e => /^(EADDRINUSE|EACCES)$/.test(e.code) && left.length ? next() : no(e)); server.once('listening', ok); next(); });

/* ---- Pages without a drawing ---- */
const notice = (title, inside, script = '') => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
:root{color-scheme:light dark}body{font:17px/1.55 system-ui,sans-serif;max-width:38rem;margin:14vh auto 4rem;padding:0 1.4rem}h1{font-size:1.5rem;line-height:1.25}pre{font:15px/1.5 ui-monospace,monospace;padding:.9rem 1rem;border:1px solid;border-radius:6px;white-space:pre-wrap;overflow-wrap:anywhere;user-select:all}li{margin:.3rem 0}
</style></head><body><main><h1>${esc(title)}</h1>${inside}</main>${script ? `<script>${script}</script>` : ''}</body></html>`;
/* A browser says nothing useful about an address on this computer when nobody is there. So next to it there is this page in a file, outside the project:
   it goes to the sketch when Overfly runs, says what to type when it does not, and goes there by itself once it does. */
const signFile = (root, key) => path.join(require('./saved.js').folder(), 'sketches', createHash('sha256').update(root).digest('hex').slice(0, 12) + '-' + key + '.html');
function signpost(root, key, title, ports = doors(root)) {
  const script = `const ports=${JSON.stringify([...new Set(ports)])};let gone=false;function look(){for(const p of ports){const i=new Image();i.onload=()=>{if(gone)return;gone=true;location.replace('http://127.0.0.1:'+p+'/sketch/${key}')};i.src='http://127.0.0.1:'+p+'/up/${markOf(root)}.svg?'+Date.now()}setTimeout(()=>{if(!gone){document.querySelector('main').hidden=false;look()}},1500)}document.querySelector('main').hidden=true;look()`;
  const file = signFile(root, key); fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, notice(title, `<p>This sketch is kept on your computer, and Overfly is not running now. Your drawing is safe in its file:</p><p><code>${esc(path.join(root, K.DIR, key + '.json'))}</code></p><p>To see it and draw on, type this in a terminal:</p><pre>${esc(again(root, key))}</pre><p>This page opens the sketch by itself then.</p>`, script)); return file;
}
module.exports = {open, guard, headers, refused, steady, doors, markOf, slug, shut, why, again, now, signpost, listen};
