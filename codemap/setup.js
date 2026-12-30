'use strict';
/*
 * What the settings of a project say about its services: which folders are programs of their own, what each one is called, where it
 * listens, where it keeps its data, and which gateway passes what on to whom.
 *
 * Read from build files, Dockerfiles, compose files, nginx files and the application.yml or .properties of Spring, Quarkus and
 * Micronaut. Passwords, tokens and keys are dropped here, on reading, and go no further. Files called .env are never read.
 */
const BUILD = /(^|\/)(pom\.xml|build\.gradle(\.kts)?|package\.json|go\.mod|pyproject\.toml|requirements\.txt|setup\.py|Pipfile|Gemfile|composer\.json|Cargo\.toml|[^\/]+\.csproj|Dockerfile)$/;
const SPRING = /(^|\/)(application|bootstrap)(-[\w-]+)?\.(ya?ml|properties)$/, COMPOSE = /(^|\/)(docker-)?compose([.-][\w-]+)?\.ya?ml$/, NGINX = /(^|\/)(nginx[^\/]*\.(conf|template)|default\.conf(\.template)?|[^\/]+\.nginx)$/, OPENAPI = /(^|\/)[^\/]*(openapi|swagger)[^\/]*\.ya?ml$|(^|\/)src\/main\/resources\/(api|spec|specs|static|openapi)\/[^\/]+\.ya?ml$/i, PROXY = /(^|\/)proxy\.conf\.json$/;
const ASIDE = /(^|\/)(examples?|samples?|demos?|tests?|__tests__|docs?|fixtures?|testdata|templates?|e2e|benchmarks?|bench|tutorials?|playground|spec)(\/|$)/i, SECRET = /pass(word|wd|phrase)?|secret|token|credential|private|api-?_?key|access-?_?key|signing|jwt|salt/i;
const isSetup = p => BUILD.test(p) || (SPRING.test(p) && !/(^|\/)src\/(test|it)\//.test(p)) || COMPOSE.test(p) || NGINX.test(p) || OPENAPI.test(p) || PROXY.test(p) || /(^|\/)[^\/.][^\/]*\.(ya?ml|properties)$/.test(p) && !/(^|\/)src\/(test|it)\/|messages[\w-]*\.properties$/.test(p);

/* -- YAML, as far as settings use it: documents, maps, lists, texts over several lines, and the short forms {a: b} and [a, b]. */
function yaml(text) {
  const docs = []; for (const part of text.replace(/\t/g, '  ').split(/^---(?:\s.*)?$/m)) { const d = yamlDoc(part); if (d !== null) docs.push(d); } return docs;
}
const bare = s => { let q = null; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\' && q === '"') i++; else if (c === q) q = null; } else if ((c === '"' || c === "'") && (!i || /[\s:,\[{(-]/.test(s[i - 1]))) q = c; else if (c === '#' && (!i || /\s/.test(s[i - 1]))) return s.slice(0, i); } return s; };
function yamlDoc(text) {
  const rows = []; let inBlock = -1;
  for (const raw of text.split('\n')) {
    const pad = raw.search(/\S/); if (inBlock >= 0 && (pad < 0 || pad > inBlock)) { rows[rows.length - 1].more.push(raw); continue; } inBlock = -1; if (pad < 0) continue;
    const s = bare(raw).trimEnd(); if (!s.trim() || /^%/.test(s)) continue; rows.push({pad, s: s.slice(pad), more: []}); if (/(^|[:\-]\s+|:\s*)[|>][+-]?\d?$/.test(s)) inBlock = pad;
  }
  if (!rows.length) return null; let i = 0;
  const KEY = /^("(?:[^"\\]|\\.)*"|'[^']*'|[^\s"'{\[&*!|>%@#-][^#]*?|-[^\s][^#]*?|<<|\*):(?:\s+(.*))?$/, plain = s => s.replace(/^(["'])(.*)\1$/, '$2');
  const value = (s, row, pad) => {
    s = (s || '').replace(/^(&[\w-]+|!\S*)\s*/, ''); if (/^[|>]/.test(s)) { const m = row.more.filter(l => l.trim()), cut = Math.min(...m.map(l => l.search(/\S/))); return row.more.map(l => l.slice(cut)).join(s[0] === '|' ? '\n' : ' ').trim(); }
    if (!s) { const n = rows[i]; return n && (n.pad > pad || (n.pad === pad && /^-(\s|$)/.test(n.s) && !/^-(\s|$)/.test(row.s))) ? block(n.pad) : null; }
    if (/^[\[{]/.test(s)) { while (depth(s) > 0 && i < rows.length) s += ' ' + rows[i++].s; return flow(s); }
    while (/^(["'])/.test(s) && !closed(s) && i < rows.length) s += ' ' + rows[i++].s; while (i < rows.length && rows[i].pad > pad && !/^["']/.test(s) && !KEY.test(rows[i].s) && !/^-\s/.test(rows[i].s)) s += ' ' + rows[i++].s; return plain(s);
  };
  const block = pad => {
    if (/^-(\s|$)/.test(rows[i].s)) { const out = []; while (i < rows.length && rows[i].pad === pad && /^-(\s|$)/.test(rows[i].s)) { const r = rows[i], rest = r.s.slice(1), at = pad + 1 + (rest.length - rest.trimStart().length), s = rest.trim(); if (s && KEY.test(s) && !/^["'].*["']$/.test(s)) { rows[i] = {pad: at, s, more: r.more}; out.push(block(at)); } else { i++; out.push(value(s, r, pad)); } } return out; }
    const out = {}; while (i < rows.length && rows[i].pad === pad) { const r = rows[i], m = r.s.match(KEY); i++; if (!m) { while (i < rows.length && rows[i].pad > pad) i++; continue; } out[plain(m[1])] = value(m[2], r, pad); while (i < rows.length && rows[i].pad > pad) i++; }
    return out;
  };
  try { const d = block(rows[0].pad); return i === 0 ? null : d; } catch { return null; }
}
const closed = s => { const q = s[0]; for (let i = 1; i < s.length; i++) { if (s[i] === '\\' && q === '"') i++; else if (s[i] === q) return true; } return false; };
const depth = s => { let d = 0, q = null; for (const c of s) { if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '{' || c === '[') d++; else if (c === '}' || c === ']') d--; } return d; };
function flow(s) {
  let i = 0; const skip = () => { while (/[\s,]/.test(s[i] || '')) i++; };
  const word = stop => { skip(); if (s[i] === '"' || s[i] === "'") { const q = s[i++]; let o = ''; while (i < s.length && s[i] !== q) o += s[i++]; i++; return o; } let o = '', d = 0; while (i < s.length && (d || !stop.includes(s[i]))) { if (s[i] === '{') d++; if (s[i] === '}') d--; o += s[i++]; } return o.trim(); };
  const any = stop => { skip(); if (s[i] === '[') { i++; const o = []; for (skip(); i < s.length && s[i] !== ']'; skip()) { const at = i; o.push(any(',]')); if (i === at) i++; } i++; return o; } if (s[i] === '{') { i++; const o = {}; for (skip(); i < s.length && s[i] !== '}'; skip()) { const at = i, k = word(':,}'); if (s[i] === ':') { i++; o[k] = any(',}'); } else o[k] = null; if (i === at) i++; } i++; return o; } return word(stop); };
  return any('');
}
/* a.b[0].c, for every value that is no secret. */
function flat(o, out = {}, key = '') {
  if (o === null || typeof o !== 'object') { if (key && o !== null && o !== '' && allowed(key, String(o))) out[key] = clean(String(o)); return out; }
  if (Array.isArray(o)) o.forEach((v, i) => flat(v, out, `${key}[${i}]`)); else for (const k in o) flat(o[k], out, key ? key + '.' + k : k); return out;
}
const allowed = (key, v) => !SECRET.test(key.split('.').pop()) || /^\$\{[^:}]*\}$|^https?:\/\/[^\s@]*$/.test(v), clean = v => v.replace(/([a-z][\w+.-]*:\/\/)[^\s\/@]*@/gi, '$1').replace(/([?&;](?:user(?:name)?|password|pwd|sslpassword|\w*(?:token|secret|key))=)[^&;\s]*/gi, '$1');
function properties(text) {
  const docs = [{}]; for (const l of text.replace(/\\\n\s*/g, '').split('\n')) { if (/^#---|^!---/.test(l)) { docs.push({}); continue; } const m = l.match(/^\s*([^#!\s=:][^=:\s]*)\s*[=:\s]\s*(.*?)\s*$/); if (m && m[2] && allowed(m[1], m[2])) docs[docs.length - 1][m[1]] = clean(m[2]); } return docs;
}
/* The place a file has in its service, without what stands in it that is of no use here. */
function parse(p, text) {
  const base = p.split('/').pop(), dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '', all = re => [...text.matchAll(re)].map(m => m[1]);
  try {
    if (NGINX.test(p)) { const ups = new Map([...text.matchAll(/upstream\s+(\S+)\s*\{\s*(?:[^}]*?\n)?\s*server\s+([^\s;]+)/g)].map(m => [m[1], m[2]])), routes = [...text.matchAll(/location\s+(?:=\s*|\^~\s*)?(\/[^\s{]*)\s*\{([^}]*)\}/g)].map(m => { const to = m[2].match(/proxy_pass\s+(https?:\/\/)([^\/\s;]+)([^\s;]*)/); return to && {to: to[1] + (ups.get(to[2]) || to[2]), paths: [m[1].replace(/\/$/, '') + '/**'], cut: to[3] ? m[1] : null, add: to[3] && to[3] !== '/' ? to[3] : ''}; }).filter(Boolean); return routes.length ? {kind: 'routes', dir, routes} : null; }
    if (PROXY.test(p)) { const o = JSON.parse(text.replace(/^\s*\/\/.*$/gm, '')); return {kind: 'routes', dir, routes: Object.entries(o).filter(([, v]) => v && v.target).map(([k, v]) => ({to: v.target, paths: [k.replace(/\/?\*+$/, '') + '/**'], cut: v.pathRewrite && Object.values(v.pathRewrite)[0] === '' ? k.replace(/\/?\*+$/, '') : null, add: ''}))}; }
    if (COMPOSE.test(p)) {
      const out = []; for (const d of yaml(text)) for (const [name, s] of Object.entries(d && d.services || {})) {
        if (!s || typeof s !== 'object') continue; const env = {}, e = s.environment; if (Array.isArray(e)) for (const x of e) { const i = String(x).indexOf('='); if (i > 0) env[x.slice(0, i)] = x.slice(i + 1); } else if (e) for (const k in e) if (e[k] !== null) env[k] = String(e[k]);
        for (const k in env) if (!allowed(k, env[k])) delete env[k]; else env[k] = clean(env[k]);
        const b = s.build, context = typeof b === 'string' ? b : b && b.context, file = b && b.dockerfile, ports = [].concat(s.ports || []).map(x => typeof x === 'object' && x ? [String(x.published || ''), String(x.target || '')] : String(x).replace(/\$\{[^:}]*:?-?([^}]*)\}/g, '$1').replace(/\/\w+$/, '').split(':').slice(-2)).filter(x => x.length);
        out.push({name, build: context === undefined || context === null ? null : join(dir, context), dockerfile: file || null, image: s.image ? String(s.image).split('/').pop().split(':')[0] : null, host: s.container_name || s.hostname || null, ports, env});
      } return out.length ? {kind: 'compose', dir, containers: out} : null;
    }
    if (/\.properties$/.test(base) || /\.ya?ml$/.test(base)) {
      if (/\.ya?ml$/.test(base) && /^\s*(openapi|swagger)\s*:/m.test(text)) { const d = yaml(text)[0]; if (!d || !d.paths) return null; const base2 = d.servers && d.servers[0] && String(d.servers[0].url || '') || d.basePath || '', ops = []; for (const [path, o] of Object.entries(d.paths)) for (const v of ['get', 'post', 'put', 'patch', 'delete']) if (o && o[v] && o[v].operationId) ops.push([v.toUpperCase(), path, o[v].operationId]); return ops.length ? {kind: 'openapi', dir, base: base2.replace(/^https?:\/\/[^\/]+/, ''), ops} : null; }
      const m = base.match(/^(.*?)(?:-([\w-]+))?\.\w+$/), docs = (/\.properties$/.test(base) ? properties(text) : yaml(text).map(d => flat(d))).filter(d => Object.keys(d).length); if (!docs.length) return null; return {kind: 'settings', dir, base, stem: base.replace(/\.\w+$/, ''), profile: SPRING.test(p) ? m[2] || null : null, docs};
    }
    if (base === 'Dockerfile') return {kind: 'docker', dir, ports: all(/^\s*EXPOSE\s+(\d+)/gm)};
    if (base === 'package.json') { const j = JSON.parse(text), s = j.scripts || {}; return {kind: 'npm', dir, name: j.name || null, deps: Object.keys({...j.dependencies, ...j.devDependencies}), starts: !!(s.start || s.dev || s.serve || s['start:dev']), proxy: typeof j.proxy === 'string' ? j.proxy : null, port: ((s.start || '') + ' ' + (s.dev || '')).match(/(?:--port|-p|PORT=)[ =]?(\d{4,5})/)?.[1] || null}; }
    if (base === 'pom.xml') { const own = text.replace(/<parent>[^]*?<\/parent>|<dependenc(y|ies)>[^]*?<\/dependenc\1>|<build>[^]*?<\/build>/g, ''); return {kind: 'maven', dir, name: (own.match(/<artifactId>\s*([^<\s]+)/) || [])[1] || null, deps: all(/<artifactId>\s*([^<\s]+)/g), within: [...text.matchAll(/<dependency>[^]*?<\/dependency>/g)].filter(m => !/<scope>\s*test\s*</.test(m[0])).map(m => (m[0].match(/<artifactId>\s*([^<\s]+)/) || [])[1]).filter(Boolean), modules: all(/<module>\s*([^<\s]+)/g)}; }
    if (/^build\.gradle/.test(base)) return {kind: 'gradle', dir, name: null, within: all(/^\s*(?!test)\w+[\s(]+["']([\w.-]+:[\w.-]+)/gm), deps: all(/["']([\w.-]+:[\w.-]+)(?::[^"']*)?["']/g).concat(all(/id\s*\(?\s*["']([\w.-]+)["']/g))};
    if (base === 'go.mod') return {kind: 'go', dir, name: (text.match(/^module\s+(\S+)/m) || [])[1] || null, deps: all(/^\s*(?:require\s+)?([\w.-]+\/[\w.\/-]+)\s+v\d/gm)};
    if (/\.csproj$/.test(base)) return {kind: 'dotnet', dir, name: base.replace(/\.csproj$/, ''), web: /Microsoft\.NET\.Sdk\.(Web|Worker)/.test(text), deps: all(/PackageReference\s+Include="([^"]+)/g)};
    if (base === 'pyproject.toml' || base === 'setup.py' || base === 'requirements.txt' || base === 'Pipfile') return {kind: 'python', dir, name: (text.match(/^\s*name\s*=\s*["']([^"']+)/m) || [])[1] || null, deps: base === 'requirements.txt' ? all(/^\s*([\w-]+)/gm) : all(/["']?\b([a-z][\w-]+)\b(?:\[[^\]]*\])?\s*(?:[=<>~^]=?|["'])/gi).slice(0, 200)};
    if (base === 'Cargo.toml') return {kind: 'rust', dir, name: (text.match(/\[package\][^[]*?\bname\s*=\s*"([^"]+)"/) || [])[1] || null, deps: all(/^\s*([\w-]+)\s*=/gm)};
    if (base === 'Gemfile') return {kind: 'ruby', dir, name: null, deps: all(/^\s*gem\s+["']([\w-]+)/gm)}; if (base === 'composer.json') { const j = JSON.parse(text); return {kind: 'php', dir, name: j.name ? j.name.split('/').pop() : null, deps: Object.keys(j.require || {})}; }
  } catch {} return null;
}
function join(a, b) { const out = a ? a.split('/') : []; for (const s of String(b).split('/')) { if (!s || s === '.') continue; if (s === '..') out.pop(); else out.push(s); } return out.join('/'); }

/* Does this folder hold a program that answers others, or that people open? What it is made with, or null. */
const RUNS = [
  ['jvm', /@SpringBootApplication\b|\bSpringApplication\s*\.\s*run\b|\brunApplication\s*</, 'Spring Boot'], ['jvm', /@QuarkusMain|\bQuarkusApplication\b/, 'Quarkus'], ['jvm', /\bMicronaut\s*\.\s*(run|build)\b/, 'Micronaut'], ['jvm', /\bembeddedServer\s*\(/, 'Ktor'], ['jvm', /\bJavalin\s*\.\s*create\b/, 'Javalin'],
  ['js', /\bNestFactory\s*\.\s*create/, 'NestJS'], ['js', /\bexpress\s*\(\s*\)|\brequire\(\s*['"]express['"]\s*\)\s*\(/, 'Express'], ['js', /\b(fastify|Fastify)\s*\(|\brequire\(\s*['"]fastify['"]\s*\)\s*\(/, 'Fastify'], ['js', /\bnew\s+Hono\b/, 'Hono'], ['js', /\bnew\s+Koa\s*\(/, 'Koa'], ['js', /\bcreateServer\s*\([^]*?\.listen\s*\(/, 'Node'],
  ['python', /=\s*(?:fastapi\.)?FastAPI\s*\(/, 'FastAPI'], ['python', /=\s*(?:flask\.)?Flask\s*\(/, 'Flask'], ['python', /DJANGO_SETTINGS_MODULE/, 'Django'], ['python', /=\s*(?:celery\.)?Celery\s*\(/, 'Celery'], ['python', /=\s*(Starlette|Sanic|Quart)\s*\(/, 'Python'],
  ['go', /^package\s+main\b[^]*?\b(http\.ListenAndServe|http\.Server\{|grpc\.NewServer|gin\.(Default|New)|echo\.New|fiber\.New|chi\.NewRouter|mux\.NewRouter)/m, 'Go'], ['rust', /\b(HttpServer::new|axum::serve|axum::Server|rocket::build|warp::serve|Server::builder)\b/, 'Rust'], ['ruby', /<\s*Rails::Application\b/, 'Rails'], ['ruby', /<\s*Sinatra::Base\b|require ['"]sinatra['"]/, 'Sinatra'], ['csharp', /\bWebApplication\s*\.\s*CreateBuilder|\bCreateHostBuilder\b|\bWebHost\b/, 'ASP.NET Core'],
];
const WEB = [['next', 'Next.js'], ['nuxt', 'Nuxt'], ['@angular/core', 'Angular'], ['react-scripts', 'React'], ['@sveltejs/kit', 'SvelteKit'], ['svelte', 'Svelte'], ['vue', 'Vue'], ['react-native', 'React Native'], ['react-dom', 'React']];
const HOUSE = [[/spring-cloud-config-server/, 'settings for the other services'], [/eureka-server|consul-server/, 'keeps the list of running services'], [/spring-cloud-(starter-)?gateway|starter-netflix-zuul/, 'gateway'], [/spring-boot-admin(-starter)?-server/, 'watches over the other services'], [/zipkin-server|hystrix-dashboard|turbine/, 'watches over the other services']];
const famOf = p => /\.(java|kt|kts)$/.test(p) ? 'jvm' : /\.[mc]?[jt]sx?$/.test(p) ? 'js' : /\.py$/.test(p) ? 'python' : /\.go$/.test(p) ? 'go' : /\.rs$/.test(p) ? 'rust' : /\.rb$/.test(p) ? 'ruby' : /\.cs$/.test(p) ? 'csharp' : /\.php$/.test(p) ? 'php' : null;
const under = (p, dir) => !dir || p === dir || p.startsWith(dir + '/'), canon = k => k.toLowerCase().replace(/[-_]/g, ''), TESTS = /(^|\/)(src\/(test|it)|tests?|__tests__|spec|e2e)\/|[._-](test|spec)s?\.\w+$|(Tests?|IT)\.(java|kt)$/;

/* files: {path: text}, setups: [what parse() gave], given: the folders that were asked for, when there are several. */
function layoutOf(files, setups, given = []) {
  const units = new Map(), unit = dir => { if (!units.has(dir)) units.set(dir, {dir, builds: [], files: []}); return units.get(dir); }, inside = p => given.length ? given.find(d => under(p, d)) || '' : '', aside = d => { const r = inside(d), s = d.slice(r ? r.length + 1 : 0); return ASIDE.test(s); };
  for (const d of given) unit(d); for (const s of setups) if (/^(npm|maven|gradle|go|python|rust|ruby|php|dotnet|docker)$/.test(s.kind) && !aside(s.dir)) unit(s.dir).builds.push(s);
  const boxes = setups.filter(s => s.kind === 'compose').flatMap(s => s.containers); for (const b of boxes) if (b.build !== null && Object.keys(files).some(p => under(p, b.build))) unit(b.build);
  const dirs = [...units.keys()].sort((a, b) => b.length - a.length), cache = new Map(), unitOf = p => { const i = p.lastIndexOf('/'), d = i < 0 ? '' : p.slice(0, i); if (!cache.has(d)) cache.set(d, dirs.find(u => under(d, u)) ?? null); return cache.get(d); };
  for (const p in files) { const u = unitOf(p); if (u !== null && !TESTS.test(p)) units.get(u).files.push(p); }
  const services = [];
  for (const u of units.values()) {
    if (!u.files.length) continue; const deps = u.builds.flatMap(b => b.deps || []), npm = u.builds.find(b => b.kind === 'npm'), docker = u.builds.find(b => b.kind === 'docker'), box = boxes.filter(b => b.build === u.dir); let tech = null, main = null;
    /* A program for a browser is not made into a server by the one that hands it out while it is being written. */
    const web = npm && npm.starts && WEB.find(([d]) => npm.deps.includes(d));
    for (const p of u.files) { if (aside(p.slice(0, p.lastIndexOf('/') + 1).replace(/(^|\/)src\/.*/, '').replace(/\/$/, ''))) continue; const f = famOf(p), hit = f && RUNS.find(r => r[0] === f && r[1].test(files[p])); if (hit && !(web && f === 'js' && /config/.test(p)) && (!tech || (/^Celery$/.test(tech) && hit[2] !== 'Celery'))) { tech = hit[2]; main = p; if (f !== 'js' || !web) { if (!/Celery/.test(tech)) break; } } }
    if (tech && web && /^(Express|Node|Fastify|Koa|Hono)$/.test(tech)) { tech = web[1] + ' and ' + tech; } else if (!tech && web) tech = web[1];
    if (!tech && deps.some(d => /quarkus-(rest|resteasy|arc|bom|universe)/.test(d)) && u.files.some(p => famOf(p) === 'jvm')) tech = 'Quarkus'; if (!tech && u.builds.some(b => b.web)) tech = 'ASP.NET Core'; if (!tech && deps.includes('laravel/framework')) tech = 'Laravel'; if (!tech && deps.some(d => /^symfony\/framework/.test(d))) tech = 'Symfony';
    const made = famOf(u.files.find(famOf) || ''); if (!tech && (box.length || docker) && !u.builds.some(b => b.modules && b.modules.length) && (/^(jvm|go|python|php)$/.test(made) || u.builds.some(b => b.kind !== 'docker'))) tech = ({js: 'Node', python: 'Python', go: 'Go', rust: 'Rust', jvm: 'Java', ruby: 'Ruby', csharp: '.NET', php: 'PHP'})[made] || null; if (!tech) continue;
    services.push({dir: u.dir, tech, main, deps, builds: u.builds, box, kind: web && !/and/.test(tech) ? 'app' : 'service'});
  }
  services.sort((a, b) => a.dir < b.dir ? -1 : 1); if (!services.length) return null;
  /* -- the settings of each: its own, then what a config server hands out, then what compose gives it. */
  const sets = setups.filter(s => s.kind === 'settings'), at = [...services].sort((a, b) => b.dir.length - a.dir.length), ownerOf = d => at.find(s => under(d, s.dir)) || (services.length === 1 && !given.length ? services[0] : null), blank = s => { s.set = new Map(); s.env = {}; s.weak = new Map(); };
  const put = (m, doc) => { for (const k in doc) m.set(canon(k), doc[k]); }, onProfile = d => d['spring.config.activate.on-profile'] || d['spring.profiles'] || d['spring.config.activate.on-cloud-platform'];
  const apply = (s, file) => { for (const d of file.docs) { const p = file.profile || onProfile(d); if (!p || /^default$|^!/.test(p) || (s.active || []).includes(p)) put(s.set, d); else for (const k in d) if (!s.weak.has(canon(k))) s.weak.set(canon(k), d[k]); } };
  for (const s of services) {
    blank(s); const own = sets.filter(f => /^(application|bootstrap)(-|$)/.test(f.stem) && ownerOf(f.dir) === s && (/(^|\/)(resources|config|conf)$/.test(f.dir) || f.dir === s.dir)).sort((a, b) => (a.profile ? 1 : 0) - (b.profile ? 1 : 0) || (/^bootstrap/.test(a.stem) ? 1 : 0) - (/^bootstrap/.test(b.stem) ? 1 : 0));
    for (const f of own) for (const d of f.docs) if (!f.profile && !onProfile(d) && d['spring.profiles.active']) s.active = String(d['spring.profiles.active']).split(/\s*,\s*/); s.own = new Set(own); for (const f of own) apply(s, f); s.app = s.set.get('spring.application.name') || s.set.get('quarkus.application.name') || s.set.get('micronaut.application.name') || null; if (s.app && /\$\{/.test(s.app)) s.app = (s.app.match(/:([^}]+)\}/) || [])[1] || null;
  }
  const tail = d => d.split('/').pop() || '', heads = services.map(s => tail(s.dir)).filter(Boolean); let pre = heads.length > 2 ? heads.reduce((a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); }) : ''; pre = pre.replace(/[^-_.]*$/, '');
  for (const s of services) {
    const box = boxes.filter(b => s.box.includes(b) || b.build === null && [s.app, tail(s.dir)].filter(Boolean).some(n => b.name === n || b.image === n)); s.box = box; const pkg = s.builds.map(b => b.name && b.name.split('/').pop()).filter(Boolean), dir = tail(s.dir);
    s.names = [...new Set([s.app, dir, pre && dir.startsWith(pre) && dir.slice(pre.length), ...box.flatMap(b => [b.name, b.host, b.image]), ...pkg].filter(Boolean).map(n => String(n).toLowerCase()))]; s.name = s.app || (pre && dir.startsWith(pre) && dir.slice(pre.length)) || dir || pkg[0] || (box[0] && box[0].name) || 'app'; for (const b of box) Object.assign(s.env, b.env);
  }
  { const n = new Map(); for (const s of services) n.set(s.name, (n.get(s.name) || 0) + 1); for (const s of services) if (n.get(s.name) > 1) s.name = s.dir.split('/').slice(-2).join('/') || s.name; }
  /* Files that carry the name of a service, together in one folder elsewhere, are what a config server hands out. */
  const shared = new Map(); for (const f of sets) { const s = services.find(s => f.stem.toLowerCase() === String(s.app || s.name).toLowerCase() && !(s.dir && under(f.dir, s.dir) && s.own.has(f))); if (s) { if (!shared.has(f.dir)) shared.set(f.dir, []); shared.get(f.dir).push([s, f]); } }
  for (const [dir, list] of shared) if (list.length > 1 || /config|shared/i.test(dir)) { const all = sets.find(f => f.dir === dir && f.stem === 'application'); if (all) for (const s of services) if (/Spring/.test(s.tech) && !s.own.has(all)) apply(s, all); for (const [s, f] of list) apply(s, f); }
  for (const s of services) {
    const own1 = new Set(s.set.keys()); for (const [k, v] of s.weak) if (!s.set.has(k)) s.set.set(k, v); delete s.weak; delete s.own; const get = k => value(s, k), port = [get('server.port'), get('quarkus.http.port'), get('micronaut.server.port'), s.env.PORT, s.env.SERVER_PORT].map(v => v && String(v).replace(/^.*:(\d+)\}?$/, '$1')).find(v => /^\d+$/.test(v || '') && v !== '0');
    s.ports = [...new Set([port, ...s.box.flatMap(b => b.ports.flat()), ...s.builds.flatMap(b => b.kind === 'docker' ? b.ports : b.port ? [b.port] : [])].filter(x => /^\d+$/.test(x || '')))]; if (!s.ports.length && s.main) { const m = files[s.main].match(/\.listen\(\s*(?:[^()]*?(?:\|\||\?\?)\s*)?["'`]?(\d{3,5})|ListenAndServe\(\s*"[^":]*:(\d+)|\bport\s*=\s*(\d{4,5})|\.Run\(\s*":(\d+)/i); if (m) s.ports = [m.slice(1).find(Boolean)]; }
    if (!s.ports.length) { if (/^Spring|^Micronaut|^Quarkus/.test(s.tech)) s.ports = ['8080']; else if (/^Angular/.test(s.tech)) s.ports = ['4200']; } s.port = port || (s.box.length && s.box[0].ports[0] && s.box[0].ports[0].slice(-1)[0]) || s.ports[0] || null;
    const home = HOUSE.find(([re]) => s.deps.some(d => re.test(d))); if (home) s.job = home[1];
    s.base = (get('server.servlet.context-path') || get('server.context-path') || get('spring.webflux.base-path') || get('quarkus.http.root-path') || get('micronaut.server.context-path') || '').replace(/\/$/, ''); const inner = get('spring.mvc.servlet.path') || get('server.servlet-path'); if (inner && inner !== '/') s.base += inner.replace(/\/(\*+)?$/, ''); if (s.base && !/^\/[\w\/.-]*$/.test(s.base)) s.base = '';
    s.routes = routesOf(s); s.data = databases(s); const inside1 = embedded(s, own1); if (inside1) s.data = [{engine: inside1, host: null, db: null}, ...s.data.filter(d => !SQLS.test(d.engine))]; s.stores = drivers(s.deps);
  }
  for (const r of setups.filter(s => s.kind === 'routes')) { const s = ownerOf(r.dir); if (s) s.routes.push(...r.routes); } for (const s of services) { for (const b of s.builds) if (b.proxy) s.routes.push({to: b.proxy, paths: ['/**'], cut: null, add: ''}); }
  const specs = setups.filter(s => s.kind === 'openapi').map(o => ({...o, service: (ownerOf(o.dir) || {}).dir})), gone = new Set(['deps', 'builds', 'box', 'active']);
  return {many: services.length > 1, services: services.map(s => Object.fromEntries(Object.entries(s).filter(([k]) => !gone.has(k)))), specs, go: setups.filter(s => s.kind === 'go' && s.name).map(s => ({name: s.name, dir: s.dir}))};
}
/* A setting by its name, however it is written, with what it refers to filled in. Null when it is not known. */
function value(s, key, d = 0) { const c = canon(key); let v = s.set.get(c); if (v === undefined) v = envOf(s, key); return v === undefined ? null : fill(s, v, d); }
function envOf(s, key) { if (s.env[key] !== undefined) return s.env[key]; const want = key.toUpperCase().replace(/[^A-Z0-9]/g, ''); for (const k in s.env) if (k.toUpperCase().replace(/[^A-Z0-9]/g, '') === want) return s.env[k]; return undefined; }
function fill(s, text, d = 0) {
  if (d > 6) return text; let out = '', i = 0; text = String(text);
  while (i < text.length) { const j = text.indexOf('${', i); if (j < 0) return out + text.slice(i); let n = 1, e = j + 2; for (; e < text.length && n; e++) if (text[e] === '{') n++; else if (text[e] === '}') n--; const body = text.slice(j + 2, e - 1), c = body.indexOf(':'), k = c < 0 ? body : body.slice(0, c), v = value(s, k.trim(), d + 1); out += text.slice(i, j) + (v !== null && !/^\$/.test(v) ? v : c < 0 ? '{}' : fill(s, body.slice(c + 1).replace(/^-/, ''), d + 1)); i = e; }
  return out;
}
/* What a gateway passes on: Spring Cloud Gateway and Zuul. */
function routesOf(s) {
  const by = new Map(), out = []; for (const [k, v] of s.set) { const m = k.match(/^spring\.cloud\.gateway\.(?:server\.)?(?:webflux\.|webmvc\.|mvc\.)?routes\[(\d+)\]\.(.+)$/); if (m) { if (!by.has(m[1])) by.set(m[1], {at: []}); const r = by.get(m[1]); if (m[2] === 'uri') r.uri = fill(s, v); else r.at.push([m[2], fill(s, v)]); } }
  for (const r of by.values()) {
    if (!r.uri) continue; const o = {to: r.uri, paths: [], cut: null, add: ''}, args = new Map();
    for (const [k, v] of r.at) { let m; if ((m = v.match(/^Path=(.*)$/)) && /^predicates/.test(k)) o.paths.push(...m[1].split(/\s*,\s*/).filter(p => p[0] === '/')); else if ((m = v.match(/^StripPrefix=(\d+)/))) o.strip = +m[1]; else if ((m = v.match(/^PrefixPath=(.*)/))) o.add = m[1]; else if ((m = v.match(/^RewritePath=([^,]+),\s*(.*)$/))) o.rewrite = [m[1].trim(), m[2].trim()]; else if ((m = v.match(/^SetPath=(.*)/))) o.fixed = m[1]; else if ((m = k.match(/^(predicates|filters)\[(\d+)\]\.(name|args\.(.+))$/))) { const id = m[1] + m[2]; if (!args.has(id)) args.set(id, {v: []}); if (m[3] === 'name') args.get(id).name = v; else args.get(id).v.push(v); } }
    for (const a of args.values()) { if (a.name === 'Path') o.paths.push(...a.v.filter(p => p[0] === '/')); if (a.name === 'StripPrefix') o.strip = +a.v[0]; if (a.name === 'PrefixPath') o.add = a.v[0]; if (a.name === 'RewritePath' && a.v.length > 1) o.rewrite = a.v; }
    out.push(o);
  }
  const zuul = new Map(), pre = value(s, 'zuul.prefix') || ''; for (const [k, v] of s.set) { const m = k.match(/^zuul\.routes\.([^.]+)(?:\.(\w+))?$/); if (m) { if (!zuul.has(m[1])) zuul.set(m[1], {}); zuul.get(m[1])[m[2] || 'path'] = fill(s, v); } }
  for (const [name, r] of zuul) { const path = r.path || '/' + name + '/**'; out.push({to: r.url && /^https?:/.test(r.url) ? r.url : 'lb://' + (r.serviceid || r.url || name), name, paths: [pre + path], cut: r.stripprefix === 'false' ? (pre || null) : pre + path.replace(/\/\*+$/, ''), add: ''}); }
  return out;
}
/* -- where the data is */
const ENGINE = {postgresql: 'PostgreSQL', postgres: 'PostgreSQL', pgsql: 'PostgreSQL', mysql: 'MySQL', mariadb: 'MariaDB', sqlserver: 'SQL Server', mssql: 'SQL Server', oracle: 'Oracle', mongodb: 'MongoDB', 'mongodb+srv': 'MongoDB', h2: 'H2', hsqldb: 'HSQLDB', sqlite: 'SQLite', db2: 'Db2', cockroachdb: 'PostgreSQL', cassandra: 'Cassandra', neo4j: 'Neo4j'};
function databases(s) {
  const out = [], add = v => {
    const m = String(v).match(/^(?:jdbc:|r2dbc:(?:pool:)?)?(?:tc:|log4jdbc:|p6spy:|aws-wrapper:)?([a-z0-9+]+)(?:\+\w+)?:(?:thin:@)?(.*)$/i), engine = m && ENGINE[m[1].toLowerCase()]; if (!engine) return; const rest = m[2]; let host = null, db = null;
    if (/^(H2|HSQLDB|SQLite)$/.test(engine)) { if (/^\/\/|^(tcp|hsql):/.test(rest)) host = (rest.match(/\/\/([^\/;]+)/) || [])[1]; db = (rest.match(/(?:mem|file):([^;?]+)/) || [])[1] || null; if (!host) db = null; }
    else { const a = rest.replace(/^@?\/\/(?:[^@\/]*@)?/, ''); host = a.split(/[\/;?:]/)[0].split(',')[0] || null; db = (a.match(/^[^\/;?]*[\/:]([A-Za-z_][\w-]*)/) || a.match(/databaseName=(\w+)/i) || [])[1] || null; } if (/\{\}/.test(host || '')) host = null; if (!out.some(o => o.engine === engine && o.host === host && o.db === db)) out.push({engine, host, db}); };
  for (const [k, v] of s.set) if (!/^spring\.(cloud|flyway|liquibase|jpa)\b/.test(k)) add(fill(s, v)); for (const k in s.env) add(fill(s, s.env[k]));
  const h = value(s, 'spring.data.mongodb.host') || value(s, 'spring.mongodb.host'); if (h && !out.some(o => o.engine === 'MongoDB')) out.push({engine: 'MongoDB', host: h, db: value(s, 'spring.data.mongodb.database')}); return out;
}
/* Spring Boot starts the small database that the project brings along when no address is given. An address that only counts in a profile,
   which someone has to ask for, does not change what the project runs on by itself. */
const SQLS = /^(PostgreSQL|MySQL|MariaDB|SQL Server|Oracle|SQLite|H2|HSQLDB|Db2)$/;
function embedded(s, own) {
  if (!/^Spring/.test(s.tech) || ['spring.datasource.url', 'spring.datasource.hikari.jdbcurl', 'spring.datasource.jdbcurl', 'spring.r2dbc.url'].some(k => own.has(canon(k))) || Object.keys(s.env).some(k => /DATASOURCE|JDBC|R2DBC|DATABASE_URL/i.test(k))) return null;
  const t = s.builds.flatMap(b => b.within || []).join(' ').toLowerCase(); return /(^|[\s:])h2(\s|$)/.test(t) ? 'H2' : /(^|[\s:])hsqldb(\s|$)/.test(t) ? 'HSQLDB' : null;
}
const drivers = deps => { const t = deps.join(' ').toLowerCase(), all = [[/\bpostgresql\b|\bpsycopg|\bpgx?\b|asyncpg|npgsql/, 'PostgreSQL'], [/\bmysql|pymysql/, 'MySQL'], [/\bmariadb\b/, 'MariaDB'], [/mssql|sqlserver/, 'SQL Server'], [/\bojdbc/, 'Oracle']].filter(([re]) => re.test(t)).map(x => x[1]); return all.length === 1 ? all : all.length ? all : /\bh2\b/.test(t) ? ['H2'] : /\bhsqldb\b/.test(t) ? ['HSQLDB'] : []; };

/* What the page may know about each service: never a setting itself, as those can hold secrets. */
const told = layout => layout.services.map(s => ({dir: s.dir, name: s.name, kind: s.kind, tech: s.tech || null, port: s.port || null, base: s.base || '', job: s.job || null, routes: s.routes.length}));
module.exports = {told, isSetup, parse, layoutOf, value, fill, canon, yaml, under, SPRING};
