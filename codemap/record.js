'use strict';
/*
 * Runs a command for real and records what the project's code did, for the map to replay.
 * The command runs as it would in your terminal, with one addition: a recorder that the
 * language loads at start: Python (record/python) and Node, for JavaScript and TypeScript (record/node).
 * Java and Rust programs are recorded from outside, by the debugger of the language (record/java, record/rust).
 */
const fs = require('fs'), os = require('os'), path = require('path'), {spawn} = require('child_process'), rust = require('./record/rust');

const TAIL = 20000, LIMIT = 10 * 60 * 1000, BUILD = 60 * 60 * 1000;

/* ---- One Java method, called with the values typed into the page ----
   A small class with the call in it is written next to the project's classes, compiled against them, and run. */
const sh = (command, cwd) => new Promise(resolve => { const c = spawn(command, {cwd, shell: true, stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, JAVA_TOOL_OPTIONS: (process.env.JAVA_TOOL_OPTIONS || '').replace(/-agentlib:jdwp=\S+/g, '')}}); let out = ''; c.stdout.on('data', b => out += b); c.stderr.on('data', b => out += b); c.on('error', e => resolve({code: 1, out: String(e.message || e)})); c.on('close', code => resolve({code, out: out.replace(/^Picked up _?JAVA_(TOOL_)?OPTIONS:.*\r?\n/gm, '')})); });
const HELPERS = `
  /** An object with its fields set, made without running its constructor. */
  @SuppressWarnings("unchecked") static <T> T make(Class<T> type, Object... namesAndValues) throws Exception {
    Class<?> factory = Class.forName("sun.reflect.ReflectionFactory"); Object f = factory.getMethod("getReflectionFactory").invoke(null);
    java.lang.reflect.Constructor<?> c = (java.lang.reflect.Constructor<?>) factory.getMethod("newConstructorForSerialization", Class.class, java.lang.reflect.Constructor.class).invoke(f, type, Object.class.getDeclaredConstructor());
    T made = (T) c.newInstance();
    for (int i = 0; i + 1 < namesAndValues.length; i += 2) { java.lang.reflect.Field field = null; for (Class<?> k = type; k != null && field == null; k = k.getSuperclass()) try { field = k.getDeclaredField((String) namesAndValues[i]); } catch (NoSuchFieldException e) { }
      if (field == null) throw new IllegalArgumentException(type.getSimpleName() + " has no field " + namesAndValues[i]); field.setAccessible(true); field.set(made, namesAndValues[i + 1]); }
    return made;
  }
  @SuppressWarnings("unchecked") static <K, V> java.util.Map<K, V> map(Object... keysAndValues) { java.util.Map<Object, Object> m = new java.util.LinkedHashMap<>(); for (int i = 0; i + 1 < keysAndValues.length; i += 2) m.put(keysAndValues[i], keysAndValues[i + 1]); return (java.util.Map<K, V>) m; }
  static boolean same(Object a, Object b) { if (a instanceof Number && b instanceof Number) { double x = ((Number) a).doubleValue(), y = ((Number) b).doubleValue(); return x == y || Math.abs(x - y) <= 1e-9 * Math.max(Math.abs(x), Math.abs(y)); } return java.util.Objects.deepEquals(a, b); }
  /** An object that stands in for an interface. Its methods fail until they are mocked; those that give nothing back do nothing. For a class: one with empty fields. */
  @SuppressWarnings("unchecked") static <T> T mock(Class<T> type) throws Exception {
    if (!type.isInterface()) return make(type);
    return (T) java.lang.reflect.Proxy.newProxyInstance(type.getClassLoader() == null ? ClassLoader.getSystemClassLoader() : type.getClassLoader(), new Class<?>[]{type}, (on, m, in) -> {
      if (m.getDeclaringClass() == Object.class) return m.getName().equals("equals") ? (Object) (on == in[0]) : m.getName().equals("hashCode") ? (Object) System.identityHashCode(on) : "mock " + type.getSimpleName();
      if (m.isDefault()) try { return java.lang.reflect.InvocationHandler.class.getMethod("invokeDefault", Object.class, java.lang.reflect.Method.class, Object[].class).invoke(null, on, m, in); } catch (java.lang.reflect.InvocationTargetException e) { throw e.getCause(); } catch (NoSuchMethodException e) { }
      if (m.getReturnType() == void.class) return null;
      throw new UnsupportedOperationException(type.getSimpleName() + "." + m.getName() + " is not mocked. Add a mock for it.");
    });
  }
  /** An answer from the web, as java.net.http gives one. */
  @SuppressWarnings("unchecked") static <T> T reply(int status, Object body) throws Exception {
    return (T) java.lang.reflect.Proxy.newProxyInstance(ClassLoader.getSystemClassLoader(), new Class<?>[]{Class.forName("java.net.http.HttpResponse")}, (on, m, in) -> {
      switch (m.getName()) {
        case "statusCode": return status; case "body": return body; case "toString": return "reply " + status + " " + body; case "hashCode": return System.identityHashCode(on); case "equals": return on == in[0];
        case "headers": return Class.forName("java.net.http.HttpHeaders").getMethod("of", java.util.Map.class, java.util.function.BiPredicate.class).invoke(null, new java.util.HashMap<String, Object>(), (java.util.function.BiPredicate<Object, Object>) (a, b) -> true);
        case "previousResponse": case "sslSession": return java.util.Optional.empty(); default: return null;
      }
    });
  }
  static String show(Object v) { return v == null ? "null" : v.getClass().isArray() ? java.util.Arrays.deepToString(new Object[]{v}).replaceAll("^\\\\[|\\\\]$", "") : String.valueOf(v); }
`;
const javaTools = {};
const javaPack = text => (/^\s*package\s+([\w.]+)\s*;/m.exec(text) || [])[1] || '', javaLit = a => a.kind === 'text' ? JSON.stringify(a.value) : a.value.trim().replace(/;$/, '');
/* The classes that values name, so that they can be used by their short name. */
const javaImports = (root, names, pack) => Object.entries(names || {}).map(([name, f]) => { let t; try { t = fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } const p = javaPack(t); return p && p !== pack ? `import ${p}.${name};\n` : ''; }).join('');
/* The part between < and > that belongs to the first of them. */
const angled = s => { let d = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '<') d++; else if (s[i] === '>' && !--d) return s.slice(1, i); } return ''; };
/* For each mock a small Java class next to the mocked one: which rule holds for these inputs, and what its answer is.
   The recorder compiles it, puts it into the program, and asks it at every call (record/java). */
function javaHelper(root, m, text, name, parts, T, inputs, back) {
  /* The names that the file imports can be used in values, and for a promised method also those of its own file. */
  const seen = new Set(), lines = []; for (const t of m.outside ? [text] : [text, fs.readFileSync(path.join(root, m.origin || m.file), 'utf8')]) for (const l of t.match(/^\s*import\s+[^;]+;/gm) || []) { const last = l.trim().replace(/;$/, '').split(/[.\s]/).pop(), k = last === '*' ? l.trim() : last; if (!seen.has(k)) { seen.add(k); lines.push(l.trim()); } }
  const pack = javaPack(text), when = r => r.when === 'test' ? `(${javaLit({kind: 'expr', value: r.test})})` : r.when === 'values' ? Object.entries(r.values || {}).map(([n, v]) => `same(${n}, ${javaLit(v)})`).join(' && ') || 'true' : 'true';
  const body = `  static ${T}int pick(long spent, ${inputs}) throws Throwable {\n${m.rules.map((r, k) => `    if ((spent & ${2 ** k}L) == 0 && ${when(r)}) return ${r.then === 'real' ? -2 - k : k};`).join('\n')}\n    return -1;\n  }\n` +
      m.rules.map((r, k) => r.then === 'real' || r.then !== 'fail' && back === 'void' ? '' : r.then === 'fail' ? `  static ${T}Throwable answer${k}(${inputs}) throws Throwable {\n    return ${!r.value ? 'new RuntimeException()' : r.value.kind === 'text' ? 'new RuntimeException(' + javaLit(r.value) + ')' : javaLit(r.value)};\n  }\n` : `  static ${T}${back} answer${k}(${inputs}) throws Throwable {\n    return ${r.value ? javaLit(r.value) : 'null'};\n  }\n`).join('');
  const nest = parts.map((_, i) => `import ${pack ? pack + '.' : ''}${parts.slice(0, i + 1).join('.')}.*;\n`).join('');
  return `${pack ? 'package ' + pack + ';\n' : ''}${lines.map(l => l + '\n').join('')}import java.util.*;\n${pack ? nest : ''}${javaImports(root, m.names, pack)}public class ${name} {\n${body}${HELPERS}}\n`;
}
/* The types in a list of inputs, up to the bracket that closes it. */
const pieces = s => { const out = []; let d = 0, from = 0, i = 0; for (; i < s.length; i++) { const c = s[i]; if (c === '<' || c === '(') d++; else if (c === '>') d--; else if (c === ')' && d-- === 0) break; else if (c === ',' && !d) { out.push(s.slice(from, i)); from = i + 1; } } out.push(s.slice(from, i)); return out.map(p => p.replace(/@\w+(\([^)]*\))?\s*|\bfinal\s+/g, '').trim()).filter(Boolean).map(p => { const m = /^([^]*?)\s*([\w$]+)((?:\[\])*)$/.exec(p); return m ? (m[1].trim() + m[3]).replace(/\.\.\.$/, '[]') : 'Object'; }); };
function javaMocks(root, dir, mocks) {
  const list = []; fs.mkdirSync(dir, {recursive: true});
  const one = (m, no, name) => {
    const text = fs.readFileSync(path.join(root, m.file), 'utf8'), pack = javaPack(text), parts = m.qualname.split('.'), method = parts.pop(), cls = parts.join('.');
    /* What the method gives back and the types it speaks of, from how it is written. */
    let sig = (m.signature || '').replace(/@\w+(\([^)]*\))?\s*/g, '').replace(/^\s*((public|protected|private|static|final|synchronized|native|strictfp|default|abstract)\s+)+/, ''), own = ''; if (sig.startsWith('<')) { own = angled(sig); sig = sig.slice(own.length + 2).replace(/^\s*((public|protected|private|static|final|synchronized)\s+)+/, ''); }
    const back = sig.slice(0, sig.search(new RegExp('\\b' + method.replace(/\$/g, '\\$') + '\\s*\\('))).trim() || 'Object', cs = (m.type || '').replace(/^[^<{(]*?\b(class|record|enum|interface)\s+[\w$]+\s*/, ''), shared = cs.startsWith('<') ? angled(cs) : '';
    const types = [shared, own].filter(Boolean).join(', '), T = types ? '<' + types + '> ' : '', self = shared ? 'Object' : cls, inputs = [self + ' self', ...(m.params || []).map(p => (p.type || 'Object') + ' ' + p.name)].join(', ');
    fs.writeFileSync(path.join(dir, name + '.java'), javaHelper(root, m, text, name, parts, T, inputs, back));
    list.push([no, m.file, cls, method, m.start, m.end, (pack ? pack + '.' : '') + name, m.rules.map(r => r.then).join(','), m.shown || m.qualname, m.rules.map(r => +r.times || 0).join(',')].join('\t'));
  };
  /* The recorder fills in the types: it reads them from the call as it was compiled. */
  const calls = (m, no) => { const texts = new Map(); (m.at || []).forEach((c, i) => {
    if (!/\.java$/.test(c.file)) return; const text = fs.readFileSync(path.join(root, c.file), 'utf8'), pack = javaPack(text), parts = (c.qualname || '').split('.').slice(0, -1), up = m.outside ? m.outside.split('.').slice(-2, -1)[0] || '' : m.qualname.split('.').slice(0, -1).join('.');
    let name = texts.get(c.file + ' ' + parts); if (!name) { texts.set(c.file + ' ' + parts, name = 'CodemapMock' + no + 'c' + i + '__'); fs.writeFileSync(path.join(dir, name + '.java'), javaHelper(root, m, text, '@NAME@', parts, '', '@INPUTS@', '@BACK@')); }
    list.push([no, c.file, parts.join('.'), '', m.outside ? 0 : m.start, 0, (pack ? pack + '.' : '') + name, m.rules.map(r => r.then).join(','), m.qualname, m.rules.map(r => +r.times || 0).join(','), c.line, c.to, c.call, up, m.outside ? '' : (m.params || []).map(p => p.name).join(','), m.file].join('\t'));
  }); };
  mocks.forEach((m, no) => {
    if (!/\.java$/.test(m.file)) return; if (!m.at) return one(m, no, 'CodemapMock' + no + '__'); calls(m, no);
    /* The names of the inputs are those of the promise; the types are those of the method that does the work. */
    (m.places || []).forEach((p, i) => { const names = (m.params || []).map(q => q.name), types = pieces((p.signature || '').slice((p.signature || '').indexOf('(', (p.signature || '').search(new RegExp('\\b' + p.qualname.split('.').pop() + '\\s*\\('))) + 1)); one({...m, ...p, origin: m.file, at: undefined, shown: m.qualname, params: types.map((t, k) => ({name: names[k] || 'arg' + (k + 1), type: t}))}, no, 'CodemapMock' + no + 'p' + i + '__'); });
  });
  if (!list.length) return null; fs.writeFileSync(path.join(dir, 'list.txt'), list.join('\n') + '\n'); return dir;
}
/* The steps of a flow as the body of a Java program. Each result keeps its own type, so later steps can use it. */
function javaFlow(root, ask, pack) {
  const out = []; ask.steps.forEach((s, i) => {
    if (s.kind === 'value') return out.push(`    var ${s.as} = kept(${i}, ${JSON.stringify(s.as)}, () -> ${javaLit(s.value)});`);
    const p = javaPack(fs.readFileSync(path.join(root, s.file), 'utf8')), parts = s.qualname.split('.'), method = parts.pop(), cls = (p && p !== pack ? p + '.' : '') + parts.join('.'), args = (s.args || []).map(javaLit).join(', '), c = s.check, name = s.as || 'step' + (i + 1) + '__', label = JSON.stringify(s.as || s.qualname);
    const expr = s.make ? `new ${cls}(${args})` : s.self ? `(${javaLit(s.self)}).${method}(${args})` : `${cls}.${method}(${args})`, run = s.nothing ? `{ ${expr}; return (Object) null; }` : expr;
    out.push(`    var ${name} = ${c && c.kind === 'fails' ? `fails(${i}, ${label}, ${JSON.stringify(c.value.trim())}, () -> ${run})` : `run(${i}, ${label}, ${c ? JSON.stringify(c.kind) : 'null'}, () -> ${run})`};`);
    if (c && c.kind === 'equals') out.push(`    equal(${i}, ${name}, ${javaLit(c.value)});`); else if (c && c.kind === 'true') out.push(`    { var result = ${name}; hold(${i}, result, ${javaLit(c.value)}); }`);
  });
  return `${out.join('\n')}
    System.out.flush(); System.exit(wrong > 0 ? 1 : 0);`;
}
const FLOW = `
  static int wrong = 0;
  static String json(String s) { StringBuilder b = new StringBuilder("\\""); for (char c : s.toCharArray()) { if (c == '"' || c == '\\\\') b.append('\\\\').append(c); else if (c < 32 || c > 126) b.append(String.format("\\\\u%04x", (int) c)); else b.append(c); } return b.append('"').toString(); }
  static void say(int step, String check, Boolean ok, String got, String want, boolean failed) throws Exception {
    java.nio.file.Files.write(java.nio.file.Paths.get(System.getenv("CODEMAP_SAID")), ("{\\"step\\":" + step + (check == null ? "" : ",\\"check\\":" + json(check)) + (ok == null ? "" : ",\\"ok\\":" + ok) + ",\\"got\\":" + json(got) + (want == null ? "" : ",\\"want\\":" + json(want)) + (failed ? ",\\"failed\\":true" : "") + "}\\n").getBytes("UTF-8"), java.nio.file.StandardOpenOption.CREATE, java.nio.file.StandardOpenOption.APPEND);
    if (ok != null && !ok) wrong++;
  }
  static String told(Throwable e) { return e.getClass().getSimpleName() + (e.getMessage() == null ? "" : ": " + e.getMessage()); }
  static <T> T kept(int step, String name, java.util.concurrent.Callable<T> make) throws Throwable { T v = make.call(); System.out.println(name + " = " + show(v)); say(step, null, null, show(v), null, false); return v; }
  static <T> T run(int step, String name, String check, java.util.concurrent.Callable<T> call) throws Throwable {
    T v; try { v = call.call(); } catch (Throwable e) { System.out.println(name + " failed with " + told(e)); say(step, check, false, told(e), null, true); e.printStackTrace(); System.out.flush(); System.exit(1); return null; }
    System.out.println(name + " = " + show(v)); if (check == null) say(step, null, null, show(v), null, false); return v;
  }
  static <T> T fails(int step, String name, String want, java.util.concurrent.Callable<T> call) throws Throwable {
    try { T v = call.call(); System.out.println(name + " = " + show(v)); say(step, "fails", false, show(v), null, false); return v; }
    catch (Throwable e) { System.out.println(name + " failed with " + told(e)); say(step, "fails", told(e).toLowerCase().contains(want.toLowerCase()), told(e), null, true); return null; }
  }
  static void equal(int step, Object got, Object want) throws Throwable { say(step, "equals", same(got, want), show(got), show(want), false); }
  static void hold(int step, Object got, boolean ok) throws Throwable { say(step, "true", ok, show(got), null, false); }
`;
async function callJava(root, ask, o = {}) {
  const lead = ask.steps ? ask.steps.find(s => s.kind !== 'value') : ask; ask = ask.steps ? {...ask, file: lead.file, qualname: lead.qualname} : ask;
  const fail = error => ({command: ask.label || ask.qualname, call: ask, error, output: ''}), file = path.join(root, ask.file), java = o.java || 'java', javac = o.java ? path.join(path.dirname(o.java), 'javac') : 'javac', q = s => '"' + s + '"';
  let text; try { text = fs.readFileSync(file, 'utf8'); } catch { return fail('The file ' + ask.file + ' could not be read.'); }
  const pack = javaPack(text), parts = ask.qualname.split('.'), method = parts.pop(), cls = parts.join('.');
  /* Where the project is built: the nearest folder with a Maven or Gradle file. */
  let home = path.dirname(file), tool = ''; for (let d = home; ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'pom.xml'))) { home = d; tool = 'maven'; break; } if (['build.gradle', 'build.gradle.kts'].some(f => fs.existsSync(path.join(d, f)))) { home = d; tool = 'gradle'; break; } if (d === path.dirname(d) || path.relative(root, d).startsWith('..') || d === root) break; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-java-')), done = () => fs.rmSync(tmp, {recursive: true, force: true}), win = process.platform === 'win32', test = [ask, ...(ask.steps || []), ...(o.mocks || [])].some(s => /(^|[\\/])src[\\/]test[\\/]/.test(s.file || ''));
  /* A build is kept while no Java file of the project changes. */
  const newest = (function walk(d, n) { let t = 0; if (n > 20) return t; let list = []; try { list = fs.readdirSync(d, {withFileTypes: true}); } catch {} for (const e of list) { if (e.name.startsWith('.') || /^(node_modules|target|build|out)$/.test(e.name)) continue; const f = path.join(d, e.name); if (e.isDirectory()) t = Math.max(t, walk(f, n + 1)); else if (/\.(java|kt|xml|gradle|kts)$/.test(e.name)) try { t = Math.max(t, fs.statSync(f).mtimeMs); } catch {} } return t; })(home, 0);
  const key = home + '|' + test, had = javaTools[key]; let cp = [];
  if (tool && had && had.newest === newest && had.cp.every(f => fs.existsSync(f))) cp = had.cp;
  else if (tool === 'maven') {
    const mvn = fs.existsSync(path.join(home, 'mvnw')) ? (win ? 'mvnw' : './mvnw') : 'mvn', list = path.join(tmp, 'cp.txt');
    const r = await sh(`${mvn} -q ${test ? 'test-compile' : 'compile'} dependency:build-classpath -Dmdep.outputFile=${q(list)}`, home);
    if (r.code) { done(); return fail('The project could not be built with Maven. ' + r.out.slice(-800)); }
    cp = [path.join(home, 'target', 'classes'), ...(test ? [path.join(home, 'target', 'test-classes')] : []), ...(fs.existsSync(list) ? fs.readFileSync(list, 'utf8').trim().split(path.delimiter).filter(Boolean) : [])];
  } else if (tool === 'gradle') {
    const gradle = (() => { for (let d = home; ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'gradlew'))) return q(path.join(d, win ? 'gradlew.bat' : 'gradlew')); if (d === path.dirname(d)) return 'gradle'; } })(), init = path.join(tmp, 'init.gradle');
    fs.writeFileSync(init, `allprojects { afterEvaluate { p -> if (p.plugins.hasPlugin('java')) p.tasks.register('codemapClasspath') { dependsOn(${test ? "'testClasses'" : "'classes'"}); doLast { println 'CODEMAP-CP ' + p.sourceSets.${test ? 'test' : 'main'}.runtimeClasspath.asPath } } } }\n`);
    const r = await sh(`${gradle} -q -I ${q(init)} codemapClasspath`, home), m = /^CODEMAP-CP (.*)$/m.exec(r.out);
    if (r.code || !m) { done(); return fail('The project could not be built with Gradle. ' + r.out.slice(-800)); }
    cp = m[1].trim().split(path.delimiter).filter(Boolean);
  } else {
    /* No build tool: every Java file under the same source folder is compiled. */
    let src = path.dirname(file); for (const p of pack ? pack.split('.').reverse() : []) { if (path.basename(src) === p) src = path.dirname(src); }
    const all = []; (function walk(d, n) { if (n > 20) return; for (const e of fs.readdirSync(d, {withFileTypes: true})) { if (e.name.startsWith('.') || e.name === 'node_modules') continue; const f = path.join(d, e.name); if (e.isDirectory()) walk(f, n + 1); else if (e.name.endsWith('.java')) all.push(f); } })(src, 0);
    const out = path.join(tmp, 'classes'); fs.mkdirSync(out); fs.writeFileSync(path.join(tmp, 'files.txt'), all.map(f => q(f.replace(/\\/g, '/'))).join('\n'));
    const r = await sh(`${q(javac)} -g -nowarn -d ${q(out)} @${q(path.join(tmp, 'files.txt'))}`, root);
    if (r.code) { done(); return fail('The Java files could not be compiled. ' + r.out.slice(-800)); }
    cp = [out];
  }
  if (tool) javaTools[key] = {cp, newest};
  /* The call itself, in the package of the class so that it can reach what the class can. */
  const args = (ask.args || []).map(javaLit).join(', '), expr = ask.steps ? '' : ask.make ? `new ${cls}(${args})` : ask.self ? `(${javaLit(ask.self)}).${method}(${args})` : `${cls}.${method}(${args})`;
  const imports = javaImports(root, ask.names, pack);
  const source = `${pack ? 'package ' + pack + ';\n' : ''}${imports}public class CodemapCall__ {\n  public static void main(String[] none) throws Throwable {\n${ask.steps ? javaFlow(root, ask, pack) : ask.nothing ? `    ${expr};\n    System.out.println("Done.");` : `    Object result =\n      ${expr};\n    System.out.println("Result: " + show(result));`}\n  }\n${HELPERS}${ask.steps ? FLOW : ''}}\n`;
  const dir = path.join(tmp, 'call', ...(pack ? pack.split('.') : [])), made = path.join(tmp, 'made'); fs.mkdirSync(dir, {recursive: true}); fs.mkdirSync(made); fs.writeFileSync(path.join(dir, 'CodemapCall__.java'), source);
  const c = await sh(`${q(javac)} -g -nowarn -cp ${q(cp.join(path.delimiter))} -d ${q(made)} ${q(path.join(dir, 'CodemapCall__.java'))}`, home);
  if (c.code) { done(); const errs = c.out.split(/\r?\n/).filter(l => /error:/.test(l)).map(l => l.replace(/^.*CodemapCall__\.java:\d+:\s*error:\s*/, '')).slice(0, 3).join('; '); return fail('Java could not read the values: ' + (errs || c.out.slice(-600))); }
  const r = await record(root, `${q(java)} -cp ${q([made, ...cp].join(path.delimiter))} ${pack ? pack + '.' : ''}CodemapCall__`, {...o, cwd: home});
  done(); return Object.assign(r, {command: ask.label || ask.qualname, call: ask});
}

/* From version 7 on, TypeScript is a program of its own and translates nothing when it is loaded. */
const translates = at => { try { return parseInt(JSON.parse(fs.readFileSync(at.replace(/([\\/]typescript[\\/]).*$/, '$1package.json'), 'utf8')).version, 10) < 7; } catch { return false; } };
/* One function, called with the values typed into the page, or the steps of a flow. */
function call(root, ask, o = {}) {
  const file = ask.steps ? (ask.steps.find(s => s.kind !== 'value') || {}).file || '' : ask.file;
  if (/\.java$/.test(file)) return callJava(root, ask, o);
  if (/\.rs$/.test(file)) return rust.callRust(root, ask, o, record);
  const py = o.python || (process.platform === 'win32' ? 'python' : 'python3'), q = s => '"' + s + '"', js = /\.(m|c)?[jt]sx?$/.test(file);
  /* JavaScript runs on the Node that runs the map. TypeScript is translated by tsx when the project has it, and otherwise by another tool of the project that can. */
  let tsx = '', more = {}; const typed = js ? [ask, ...(ask.steps || [])].map(s => s.file || '').filter(f => /\.(m|c)?tsx?$/.test(f)) : [];
  if (typed.length) {
    const paths = [...typed.map(f => path.dirname(path.join(root, f))), root, o.cwd || root], find = name => { try { return require.resolve(name, {paths}); } catch { return null; } };
    if (find('tsx')) tsx = ' --import tsx'; else for (const name of ['esbuild', 'typescript', 'vite']) { const at = find(name); if (at && (name !== 'typescript' || translates(at))) { tsx = ' --import ' + q(require('url').pathToFileURL(path.join(__dirname, 'record', 'node', 'codemap_typescript.mjs')).href); more = {CODEMAP_TS: JSON.stringify([name, at])}; break; } }
  }
  return record(root, js ? q(o.node || process.execPath) + tsx + ' ' + q(path.join(__dirname, 'record', 'node', 'codemap_call.js')) : q(py) + ' ' + q(path.join(__dirname, 'record', 'python', 'codemap_call.py')), {...o, env: {...o.env, ...more, CODEMAP_CALL: JSON.stringify(ask)}}).then(r => { const said = r.exit === 2 && /codemap: ([\s\S]*)$/.exec(r.output || ''); if (said) { delete r.events; r.error = said[1].trim(); r.output = ''; } return Object.assign(r, {command: ask.label || ask.qualname, call: ask}); });
}
/* Java is recorded from outside: a recorder waits, and every Java program the command starts calls in (record/java). */
const javaish = (root, cwd, command) => /(^|[\s\/\\"'])(java|javaw|mvn|mvnw|gradle|gradlew|ant|kotlin|scala|sbt|jbang)(\.cmd|\.bat|\.exe)?(["'\s]|$)/.test(command) || [root, cwd].some(d => ['pom.xml', 'build.gradle', 'build.gradle.kts'].some(f => fs.existsSync(path.join(d, f))));
function javaRecorder(root, dir, java, mocks) {
  return new Promise(resolve => {
    let child, out = '', done = false; const give = v => { if (!done) { done = true; resolve(v); } };
    /* The recorder is compiled once, and again when its file changes. */
    const src = path.join(__dirname, 'record', 'java', 'CodemapRecorder.java'); const more = mocks ? [mocks] : []; let args = [src, root, dir, ...more];
    try { const out = path.join(os.tmpdir(), 'codemap-recorder-' + Math.round(fs.statSync(src).mtimeMs) + '-' + (os.userInfo().uid || 0)); if (!fs.existsSync(path.join(out, 'CodemapRecorder.class'))) { const {spawnSync} = require('child_process'), part = out + '-' + process.pid; fs.mkdirSync(part, {recursive: true}); const c = spawnSync(java ? path.join(path.dirname(java), 'javac') : 'javac', ['-nowarn', '-d', part, src], {stdio: 'ignore', env: {...process.env, JAVA_TOOL_OPTIONS: ''}}); if (c.status === 0) { try { fs.renameSync(part, out); } catch { fs.rmSync(part, {recursive: true, force: true}); } } }
      if (fs.existsSync(path.join(out, 'CodemapRecorder.class'))) args = ['-cp', out, 'CodemapRecorder', root, dir, ...more]; } catch {}
    try { child = spawn(java || 'java', args, {stdio: ['pipe', 'pipe', 'ignore'], env: {...process.env, JAVA_TOOL_OPTIONS: '', _JAVA_OPTIONS: ''}}); } catch { return give(null); }
    child.on('error', () => give(null)); child.on('close', () => give(null));
    child.stdout.on('data', b => { out += b; const m = /CODEMAP-PORT (\d+)/.exec(out); if (m) give({port: +m[1], stop: () => new Promise(r => { const t = setTimeout(() => { child.kill(); r(); }, 8000); child.on('close', () => { clearTimeout(t); r(); }); try { child.stdin.end(); } catch { r(); } })}); else if (/CODEMAP-FAIL/.test(out)) give(null); });
    setTimeout(() => { if (!done) { try { child.kill(); } catch {} give(null); } }, 20000);
  });
}
function record(root, command, {cwd = process.cwd(), limit = LIMIT, env: more = {}, java, mocks, lldb} = {}) {
  return new Promise(async resolve => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-run-')), asked = command, from = cwd, refuse = error => { fs.rmSync(dir, {recursive: true, force: true}); resolve({command: asked, error, output: ''}); };
    /* Rust: Cargo starts the program inside LLDB. With mocks a copy of the project is built, unless that was done already. */
    let rs = null, free = () => {}; if (rust.rustish(command, cwd)) {
      if (mocks && mocks.some(m => /\.rs$/.test(m.file)) && !more.CODEMAP_COPY) try { const c = await rust.mockedCommand(root, cwd, mocks); free = c.free; cwd = c.cwd; more = {...more, ...c.env}; } catch (e) { return refuse(String(e.message || e)); }
      rs = rust.prepare(root, command, cwd, dir, {lldb}); if (rs.error) { free(); return refuse(rs.error); } command = rs.command; more = {...rs.env, ...more};
    }
    const jm = mocks && mocks.length ? javaMocks(root, path.join(dir, 'mocks'), mocks) : null, jr = javaish(root, cwd, command) ? await javaRecorder(root, dir, java, jm) : null;
    if (jm && !jr) { fs.rmSync(dir, {recursive: true, force: true}); return resolve({command, error: 'Could not mock: the recorder for Java did not start. It needs a JDK.', output: ''}); }
    const t0 = Date.now();
    const env = {...process.env, ...more, CODEMAP_ROOT: root, CODEMAP_TRACE: path.join(dir, 'run-%p.json'), CODEMAP_SAID: path.join(dir, 'said.txt'), CODEMAP_MOCKS: mocks && mocks.length ? JSON.stringify(mocks) : undefined, PYTHONPATH: [path.join(__dirname, 'record', 'python'), more.PYTHONPATH || process.env.PYTHONPATH].filter(Boolean).join(path.delimiter), JAVA_TOOL_OPTIONS: [more.JAVA_TOOL_OPTIONS || process.env.JAVA_TOOL_OPTIONS, jr ? '-agentlib:jdwp=transport=dt_socket,server=n,suspend=y,address=127.0.0.1:' + jr.port : ''].filter(Boolean).join(' ') || undefined, NODE_OPTIONS: [more.NODE_OPTIONS || process.env.NODE_OPTIONS, '--require ' + JSON.stringify(path.join(__dirname, 'record', 'node', 'codemap_recorder.js'))].filter(Boolean).join(' ')};
    const child = spawn(command, {cwd, env, shell: true, stdio: ['ignore', 'pipe', 'pipe']});
    let out = '', late = false; const take = b => { out += b; if (rs) rust.building.on(b); if (out.length > TAIL * 2) out = out.slice(-TAIL); };
    child.stdout.on('data', take); child.stderr.on('data', take);
    let timer; const wait = ms => { timer = setTimeout(() => { late = ms; if (rs) { fs.writeFileSync(rs.stop, ''); setTimeout(() => child.kill(), 20000).unref(); } else child.kill(); }, ms); };
    /* The first build of a large Rust project can take longer than a run may: the time of the run counts from when its program starts. */
    let look; wait(rs ? Math.max(limit, BUILD) : limit); if (rs) { look = setInterval(() => { if (fs.readdirSync(dir).some(f => /^rust-(?!stop)/.test(f))) { clearInterval(look); clearTimeout(timer); wait(limit); } }, 1000); }
    child.on('error', e => finish(null, String(e.message || e)));
    child.on('close', code => finish(code));
    let done = false;
    async function finish(code, error) {
      if (done) return; done = true; clearTimeout(timer); clearInterval(look); if (jr) await jr.stop();
      if (jr) out = out.replace(/^Picked up _?JAVA_(TOOL_)?OPTIONS:.*\r?\n/gm, '');
      const run = {command: asked, cwd: from, exit: code, output: out.slice(-TAIL), wall: (Date.now() - t0) / 1000, when: new Date().toISOString()};
      /* Every Python or Node process the command started wrote its own file. The one that did most is the run. */
      const parts = []; for (const f of fs.readdirSync(dir)) { if (!f.endsWith('.json')) continue; try { parts.push(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))); } catch {} }
      /* How the steps of a flow went, one line for each. */
      try { run.said = fs.readFileSync(path.join(dir, 'said.txt'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch {}
      let refused = ''; try { refused = fs.readFileSync(path.join(dir, 'refused.txt'), 'utf8'); } catch {}
      if (rs) parts.splice(0, parts.length, ...rust.joined(parts)); free(); const hurt = rs && rs.trouble(); fs.rmSync(dir, {recursive: true, force: true});
      parts.sort((a, b) => b.events.length - a.events.length);
      if (late) run.error = `Stopped after ${late / 60000} minutes.`;
      else if (error) run.error = error;
      /* A mock that cannot be used ends the run, so that nothing that should be skipped happens for real. */
      if (refused) run.output = 'codemap: ' + refused;
      const no = mocks && mocks.length && (/codemap: (Could not (?:mock|read a value)[\s\S]*)$/.exec(run.output) || rs && !parts.length && (m => m && [0, 'Could not mock, or the project could not be built: ' + m.map(l => l.replace(/^.*?\^+\s*/, '')).join('; ')])(run.output.match(/^error\[E\d+\]: .*|^error: .*|^.*\^\s+\w.*/gm))); if (no) { run.error = no[1].trim().slice(0, 1200); run.output = ''; }
      else if (!parts.length) run.error = (run.error ? run.error + ' ' : '') + (hurt || rs && code && rust.unbuilt(run.output) || 'Nothing was recorded. The command has to start Python, Node, Java or Rust, and run code from the mapped folder.');
      else Object.assign(run, parts[0], {others: parts.length - 1});
      /* What was mocked, with how often each answer was used. */
      if (mocks && mocks.length && run.events) { const told = parts.flatMap(p => p.mocks || []); run.mocks = mocks.map((m, no) => told.filter(k => k.no === no).reduce((a, k) => ({...a, used: a.used.map((u, i) => u + (k.used[i] || 0)), passed: a.passed + k.passed, ready: a.ready || k.ready}), {...m, no, used: m.rules.map(() => 0), passed: 0, ready: false})); }
      resolve(run);
    }
  });
}
/* A flow of your own: steps that call functions one after another, or a command, with mocks in place. */
function runFlow(root, flow, o = {}) {
  /* Of two functions with one name, the map calls the second name~2. The lines say which one it is. */
  const bare = s => s.qualname ? {...s, qualname: s.qualname.replace(/~\d+$/, '')} : s, on = (flow.mocks || []).filter(m => m.on !== false), mocks = on.map(bare), done = r => Object.assign(r, r.mocks && {mocks: r.mocks.map((m, i) => ({...m, qualname: on[i].qualname}))}, {command: flow.name || 'Your flow', flow, call: undefined});
  return (flow.kind === 'command' ? record(root, flow.command, {...o, mocks}) : call(root, {steps: flow.steps.map(bare), names: flow.names, label: flow.name}, {...o, mocks})).then(done);
}
module.exports = {record, call, runFlow, doing: rust.doing};
