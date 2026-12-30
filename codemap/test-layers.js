'use strict';
/* Layers: node test.js layers. Small projects whose layers are known, what must not be called a link up or a skip, and an order that someone chose. */
const fs = require('fs'), os = require('os'), path = require('path'), {spawn, spawnSync} = require('child_process'), {map} = require('./codemap.js'), L = require('./layers.js'), S = require('./layered.js'), M = require('./mcp.js');
const write = (top, files) => { for (const f in files) { fs.mkdirSync(path.dirname(path.join(top, f)), {recursive: true}); fs.writeFileSync(path.join(top, f), files[f]); } };
const project = async files => { const top = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-layers-')); write(top, files); return {top, ...await map(top, 'shop')}; }, done = p => fs.rmSync(p.top, {recursive: true, force: true});
const layersOf = (data, given = null) => L.make({nodes: data.nodes, edges: data.edges, touches: data.touches, text: p => data.sources[p], given});
/* One line for all of it: "web > app > store; up store-web 1; skips web-store 1 past app". */
const say = r => r.layers.length ? [r.layers.map(q => q.map(f => f.name + (f.guess ? '?' : '')).join(' | ')).join(' > '), ...r.links.filter(g => g.way === 'up' || g.way === 'skips').map(g => `${g.way} ${g.from}-${g.to} ${g.count}${g.over.length ? ' past ' + g.over.join(' ') : ''}${g.types ? ' types' : ''}`)].join('; ') : 'none';
const py = (...uses) => uses.map(u => `from ${u} import X as ${u.replace(/\W/g, '_')}\n`).join('') + 'X = 1\n', THREE = {'src/web/a.py': py('src.app.b'), 'src/web/a2.py': py('src.app.b'), 'src/app/b.py': py('src.store.c'), 'src/store/c.py': py(), 'src/store/d.py': py()};
const JAVA = (name, body, marks = '') => `package shop.${name.split('/')[0]};\n${marks}class ${name.split('/')[1]} {\n${body}\n}\n`;
const MIXED = Object.fromEntries(['cart', 'pay', 'user'].flatMap(k => { const N = k[0].toUpperCase() + k.slice(1); return [
  [`src/${k}/${N}Controller.java`, `package shop.${k};\n\nimport org.springframework.web.bind.annotation.*;\n\n@RestController\nclass ${N}Controller {\n  ${N}Service s;\n  @GetMapping("/${k}")\n  int get() { return s.get(); }\n}\n`],
  [`src/${k}/${N}Service.java`, `package shop.${k};\n\nimport org.springframework.stereotype.Service;\n\n@Service\nclass ${N}Service {\n  ${N}Repository r;\n  int get() { return r.get(); }\n}\n`],
  [`src/${k}/${N}Repository.java`, `package shop.${k};\n\nclass ${N}Repository {\n  int get() { return 1; }\n}\n`],
  [`src/${k}/${N}Things.java`, `package shop.${k};\n\nclass ${N}Things {\n  int n;\n}\n`]]; }));
const CASES = [
  ['what uses stands above what is used, whatever the names', THREE, 'web > app > store'],
  ['names do not decide', {'src/api/a.py': py(), 'src/database/b.py': py('src.api.a')}, 'database > api'],
  ['back up', {...THREE, 'src/app/b2.py': py('src.store.c'), 'src/store/d.py': py('src.web.a')}, 'web > app > store; up store-web 1'],
  ['past a layer that could do it', {...THREE, 'src/web/a2.py': py('src.store.c')}, 'web > app > store; skips web-store 1 past app'],
  ['no way round, no skip', {'src/web/a.py': py('src.app.b', 'src.store.c'), 'src/app/b.py': py('src.tools.t'), 'src/tools/t.py': py(), 'src/store/c.py': py()}, 'web > app > store | tools'],
  ['only for types', {'src/web/a.ts': "import {b} from '../app/b';\nexport interface A { x: number }\nexport const a = () => b({x: 1});\n", 'src/web/a2.ts': "import {b} from '../app/b';\nexport const a2 = () => b({x: 2});\n", 'src/app/b.ts': "import type {A} from '../web/a';\nexport const b = (v: A) => v.x;\n"}, 'web > app; up app-web 1 types'],
  ['tests do not count', {...THREE, 'tests/test_a.py': py('src.web.a'), 'src/store/test_c.py': 'from src.web.a import X\n\ndef test_x():\n    assert X\n'}, 'web > app > store'],
  ['folders that do not use each other', {'src/a/a.py': py(), 'src/b/b.py': py()}, 'none'],
  ['nearly all in no folder', {'a.py': py('b.x'), 'c.py': py(), 'd.py': py(), 'e.py': py(), 'f.py': py(), 'b/x.py': py('g.y'), 'g/y.py': py()}, 'none'],
  ['one folder', {'src/a.py': py('src.b'), 'src/b.py': py()}, 'none'],
  ['one folder per subject: by what the files do', MIXED, 'API > Logic > Data access?'],
];
module.exports = async tell => {
  for (const [what, files, want] of CASES) { const p = await project(files), got = say(layersOf(p.data)); tell('layers: ' + what, got === want ? [] : [`${got}, not ${want}`]); done(p); }
  let bad = []; const same = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  let p = await project(MIXED), r = layersOf(p.data); same('what has none', [r.by, r.beside.length, r.layers.flat().map(f => f.guess)], ['job', 3, [0, 0, 3]]); same('by folder, when chosen', say(layersOf(p.data, {by: 'folder'})), 'none');
  same('an order of jobs', say(layersOf(p.data, {by: 'job', layers: [['Logic'], ['API']]})), 'Logic > API > Data access?; up API-Logic 3'); if (!/2\. Logic \(3 files\)/.test(L.ofMap(p.data)) || !/3 of them guessed from a name/.test(L.ofMap(p.data)) || !/No layer found for 3 files/.test(L.ofMap(p.data))) bad.push('the text says ' + L.ofMap(p.data)); done(p); tell('layers: by what files do', bad);
  /* An order someone chose counts, but no link disappears by it. */
  bad = []; p = await project({...THREE, 'src/web/a2.py': py('src.store.c')}); const {data} = p; same('turned round', say(layersOf(data, {layers: [['store'], ['app'], ['web']]})), 'store > app > web; up app-store 1; up web-app 1; up web-store 1'); same('side by side', say(layersOf(data, {layers: [['web'], ['app', 'store']]})), 'web > app | store');
  same('what is left out stands below', say(layersOf(data, {layers: [['web']]})), 'web > app > store; skips web-store 1 past app'); same('a folder that is gone', say(layersOf(data, {layers: [['old', 'web'], ['app'], ['store']]})), 'web > app > store; skips web-store 1 past app'); same('where', layersOf(data).at, 'src');
  const total = o => { const q = layersOf(data, o); return [q.total, q.links.reduce((s, g) => s + g.list.length, 0)]; }; same('all links', [total(null), total({layers: [['store'], ['web', 'app']]})], [[3, 3], [3, 3]]);
  same('its line', layersOf(data).links.find(g => g.way === 'skips').list[0].at.line, 1); tell('layers: an order that was chosen', bad);
  /* What may stand in the file. */
  bad = []; for (const [what, q] of Object.entries({'nothing': null, 'no list': {layers: 'web'}, 'empty': {layers: []}, 'twice': {layers: [['a'], ['a']]}, 'a path': {layers: [['../a']]}, 'out of the project': {at: '../x', layers: [['a']]}, 'from the top of the disk': {at: '/etc', layers: [['a']]}, 'no name': {layers: [[1]]}, 'another way': {by: 'color', layers: [['a']]}, 'too many': {layers: Array.from({length: 61}, (_, i) => ['a' + i])}})) { let took = true; try { S.clean(q); } catch (e) { took = !(e instanceof S.Refused); } if (took) bad.push('it took ' + what); }
  same('nothing else is kept', S.clean({at: 'src/', by: 'folder', layers: ['a', ['b']], more: 1}), {at: 'src', by: 'folder', layers: [['a'], ['b']]}); same('no file', S.read(p.top), null); write(p.top, {'.overfly/layers.json': '{"layers": [['}); same('a broken file', S.read(p.top), null); S.write(p.top, null); same('taken away', fs.existsSync(path.join(p.top, S.FILE)), false); tell('layers: the file', bad);
  /* The command, an AI and the page all tell and keep the same. */
  bad = []; const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-layers-')), env = {...process.env, CODEMAP_CACHE: path.join(tmp, 'cache'), OVERFLY_CONFIG: path.join(tmp, 'conf')}, over = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'overfly.js'), p.top, ...a], {env, encoding: 'utf8', timeout: 60000}), order = t => (t.match(/^\d+\. \w+/gm) || []).map(l => l.split(' ')[1]).join(' ');
  same('the command', order(over('--layers').stdout), 'web app store'); if (over('--layers', '--report').status === 0) bad.push('--layers went with --report'); const T = M.tools(p.top, async () => ({data, F: null})); same('an AI', order(await T.find_layers({})), 'web app store');
  const no = async q => { try { await T.save_layers(q); return 'saved'; } catch (e) { return e instanceof M.No ? 'refused' : String(e); } }; same('an AI, a folder that is not there', [await no({layers: [['shed']]}), fs.existsSync(path.join(p.top, S.FILE))], ['refused', false]);
  same('an AI saves', order(await T.save_layers({layers: [['app'], ['web'], ['store']]})), 'app web store'); same('and the command knows', order(over('--layers').stdout), 'app web store');
  const child = spawn(process.execPath, [path.join(__dirname, 'overfly.js'), p.top, '--live', '--no-open'], {env, stdio: ['ignore', 'pipe', 'ignore']});
  try {
    const url = await new Promise((ok, no) => { let s = ''; child.stdout.on('data', b => { s += b; const m = /http:\/\/127\S+/.exec(s); if (m) ok(m[0]); }); child.on('exit', () => no(new Error('it stopped: ' + s))); }), page = JSON.parse((await (await fetch(url)).text()).match(/<script[^>]*id="data"[^>]*>([^]*?)<\/script>/)[1]), send = async (q, token = page.live.token) => (await fetch(new URL('/layers', url), {method: 'POST', body: JSON.stringify({order: q, token})})).status;
    same('the page has it', page.layers.layers, [['app'], ['web'], ['store']]); same('without the token', await send(null, 'x'), 403); same('no order', await send({layers: [['..', '../x']]}), 409); same('nothing changed', S.read(p.top).layers[0], ['app']);
    same('the page saves', [await send({at: 'src', layers: [['web', 'app'], ['store']]}), S.read(p.top)], [200, {at: 'src', layers: [['web', 'app'], ['store']]}]); same('and takes it away', [await send(null), S.read(p.top)], [200, null]);
  } catch (e) { bad.push(String(e.stack || e)); } finally { child.kill(); }
  done(p); fs.rmSync(tmp, {recursive: true, force: true}); tell('layers: the command, an AI and the page', bad);
};
