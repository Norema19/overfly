/* ---- Only the code: the map without its tests. The tests are left out before the map is laid out, so the code gets all the room,
   and "used by" and the other numbers count only code. What runs them still knows them: see everyPart() and hiddenBy.
   This is how a map opens. Tests are there at once where the page is about them, such as changes to review, and always once you chose so. ---- */
let testsOff = true, testsSet = false, hiddenParts = [], testCount = 0; try { const v = localStorage.getItem('codemap-tests'); testsSet = !!v; testsOff = v !== 'on'; } catch {}
/* Files that are a test by their name, folders that hold only what tests need, and names that also stand for other things: those count when a test is in them.
   So the folder django/test and the file jinja2/tests.py, which are part of what those libraries offer, stay on the map. */
const TESTFILE = /^(test_.+|.+[_.-](test|tests|spec|specs)|.*[a-z0-9](Tests?|Spec|TestCase)|conftest|test-?(utils?|helpers?))\.\w+$/, TESTHELP = /^(__tests__|test[_-]?(utils?|helpers?|support|fixtures?|data)|(src|integration|android|unit|functional|common|jvm|e2e)Test)$/, MAYBE = /^(tests?|specs?|e2e|cypress)$|^tests?[_-]|[a-z0-9](Tests?|Specs?)$|[._-](tests?|specs?)$/i;
const REALTEST = /^\s*(import pytest\b|(async )?def test_\w+\((self\b|\))|(describe|it|test|context)(\.\w+)*\(\s*["'`]|import (static )?org\.(junit|testng)|import kotlin\.test|using (Xunit|NUnit|Microsoft\.VisualStudio\.TestTools)|func Test\w+\(\w+ \*testing\.|#\[(\w+::)*test\b|(RSpec\.)?describe\b|import XCTest|import Testing\b|TEST(_F|_P)?\(|(final |abstract )?class \w+ extends \S*Test(Case)?\b|use PHPUnit\b)/m;
/* Which files are tests: the first folder on the way to a file that is one decides for all of it. */
function testFiles(files) {
  const proof = new Map(), isProof = f => { if (!proof.has(f)) proof.set(f, TESTFILE.test(f.name) || REALTEST.test(M.sources[f.path] || '')); return proof.get(f); }, held = new Map(), out = new Set();
  const maybe = f => { const s = plainPath(f.path).split('/').slice(0, -1); return s.map((name, i) => [name, s.slice(0, i + 1).join('/')]).filter(([name]) => TESTHELP.test(name) || MAYBE.test(name)); };
  /* A Python folder that lists what it offers is a part of the library. */
  const offers = new Set(files.filter(f => f.name === '__init__.py' && /^__all__\b/m.test(M.sources[f.path] || '')).map(f => f.path.slice(0, -12)));
  for (const f of files) for (const [name, at] of maybe(f)) if (!held.get(at) && !offers.has(at) && (TESTHELP.test(name) || isProof(f))) held.set(at, true);
  /* A test class in Apex says so itself, and may have any name. */
  const apexTest = f => f.language === 'apex' && /^\s*@istest\b[^]*?\bclass\b/i.test((M.sources[f.path] || '').replace(/\/\*[^]*?\*\/|\/\/.*/g, ''));
  for (const f of files) if (apexTest(f) || TESTFILE.test(f.name) || MAYBE.test(f.name.replace(/\.\w+$/, '')) && isProof(f) || maybe(f).some(([, at]) => held.get(at))) out.add(f); return out;
}
/* Rust keeps tests in the file they test: a module for them, or a function marked as one. */
function testInside(n) {
  if (n.language !== 'rust' || !n.range || !/^(module|function)$/.test(n.kind)) return false; const ls = lineSet(n.path), mark = /^\s*#\[\s*(cfg\(\s*test\s*\)|(\w+::)*(test|rstest|test_case)\b)/;
  for (let i = n.range.startLine - 1; i < n.range.endLine && /^\s*(#|\/\/|$)/.test(ls[i]); i++) if (mark.test(ls[i])) return true;
  for (let i = n.range.startLine - 2; i >= 0 && /^\s*(#\[|\/\/)/.test(ls[i]); i--) if (mark.test(ls[i])) return true; return false;
}
/* Called while the map is loaded, when every part knows what is in it. Takes the tests out, and folders that held nothing else. */
function leaveTests() {
  hiddenParts = []; const files = nodes.filter(n => n.kind === 'file'), tests = testFiles(files); for (const n of nodes) if (n.kind !== 'file' && testInside(n)) tests.add(n);
  testCount = files.filter(f => tests.has(f)).length; const some = !M.mask && tests.size > 0 && testCount < files.length; $('tests').hidden = !some; if (!testsSet) testsOff = !M.changes; showTestsButton(); if (!some || !testsOff) return;
  const gone = new Set(), drop = n => { if (gone.has(n)) return; gone.add(n); n.kids.forEach(drop); };
  for (const n of tests) { drop(n); for (let p = n.parent; p && p !== root && p.kind === 'folder' && p.kids.every(c => gone.has(c)); p = p.parent) gone.add(p); }
  hiddenParts = nodes.filter(n => gone.has(n)); nodes = nodes.filter(n => !gone.has(n)); for (const n of nodes) if (n.kids.length) n.kids = n.kids.filter(c => !gone.has(c)); for (const n of hiddenParts) { n.path = n.path || ''; N.delete(n.id); }
  /* A folder is as long as what is left in it. */
  (function count(n) { if (n.kind === 'folder' || n === root) n.loc = n.kids.reduce((s, c) => s + count(c), 0); return n.loc; })(root);
}
/* What the hidden tests use, for finding the tests that can reach a part. */
function hiddenLinks(edges) {
  if (!hiddenParts.length) return; const at = new Map(hiddenParts.map(n => [n.id, n]));
  for (const e of edges) { const a = at.get(e.from); if (!a || e.change === 'removed') continue; for (let p = at.get(e.to) || N.get(e.to); p && p.kind !== 'folder' && p !== root; p = p.parent) (p.hiddenBy ||= new Set()).add(a); }
}
const everyPart = () => hiddenParts.length ? nodes.concat(hiddenParts) : nodes;
const isHidden = id => hiddenParts.some(n => n.id === id);
/* What leads into the tests brings them back, for this visit. */
function bringTests() { testsOff = false; testsSet = true; renewMap(M); showOns(); }
/* So does a run that goes through one, unless you hid them yourself: then its steps in them stand beside the map. */
function testsRan(...runs) {
  if (testsSet || !hiddenParts.length) return; const at = new Map(); for (const n of hiddenParts) if (n.path && (n.kind === 'file' || n.range)) { if (!at.has(n.path)) at.set(n.path, []); at.get(n.path).push(n); }
  if (runs.some(r => (r.events || []).some(e => e[0] === 'c' && (at.get(r.files[e[1]]) || []).some(n => n.kind === 'file' || e[2] >= n.range.startLine && e[2] <= n.range.endLine)))) { bringTests(); toast('This run goes through tests, so they are on the map now.'); }
}
const goneSay = s => isHidden(s.file + '#' + s.qualname) ? 'in the tests, which are hidden. Press T outside this scenario to show them' : 'no longer in the code';
/* The languages of what is on the map, in lines. */
function languagesNow() {
  const all = M.project.languages || {}; if (!hiddenParts.length) return all; const out = {}; for (const n of nodes) if (n.kind === 'file' && !isGone(n)) { const t = ((M.project.syntax || {})[n.language] || {}).title; if (!t) return all; out[t] = (out[t] || 0) + n.loc; }
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
}
function showTestsButton() { const b = $('tests'), n = testCount ? words(testCount, 'test file') : 'the tests inside files'; b.lastElementChild.textContent = testsOff ? 'Show tests' : 'Hide tests'; b.setAttribute('aria-pressed', testsOff); b.title = (testsOff ? 'Only the code is on the map. Bring back ' : 'See only the code, without ') + n + ' (T)'; }
function toggleTests() {
  if ($('tests').hidden || document.body.classList.contains('running')) return; testsOff = !testsOff; testsSet = true; try { localStorage.setItem('codemap-tests', testsOff ? 'off' : 'on'); } catch {}
  const list = layersPanel(); renewMap(M); if (list && layered) { layersList(); const at = layersHome(); if (at) moveTo(fit(at)); }
}
$('tests').onclick = () => { toggleTests(); cv.focus({preventScroll: true}); };
addEventListener('keydown', e => { if (M && /^t$/i.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && !$('dlg').open && !edBox.open && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) toggleTests(); });
