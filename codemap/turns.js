'use strict';
/* What comes first: the order in which one function makes its calls, for drawn sequences. Read from the syntax tree, and nothing is run. Code that stands
   above other code does not always run before it, so there are more answers than two:
     after    the second runs after the first, every time that both run
     before   the other way round
     either   only one of the two runs: the answers of an if, or a return in between
     any      the code does not say: work at the same time, a call that nobody waits for, a function that is handed over and runs when another likes
   When something is not understood the answer is "any", never a guess. */
const L = require('./logic.js'), {IF, EITHER, CASES, CASE, SWITCH, FAILS, LAST, OUTS, BREAKS, GOES, OWN, CALL, SEQ, FALLS, ATONCE, sides, casesOf, ends, row1, isTry, isLoop, bodyOf, named, field, tidy} = L.syntax;
const TURN = {after: 'before', before: 'after', either: 'either', any: 'any'}, turned = r => ({...r, rel: TURN[r.rel]});
/* Functions that are handed to these run right away, once for each thing, or once. */
const EACH = /^(map|forEach|for_each|filter|filter_map|filterMap|reduce|reduceRight|fold|some|every|find|findIndex|findLast|flatMap|flat_map|mapNotNull|forEachIndexed|mapIndexed|each|each_with_index|each_with_object|each_slice|find_each|select|reject|collect|inject|times|upto|downto|step|any|all|none|anyMatch|allMatch|noneMatch|sumOf|associate|groupBy|group_by|partition|sort|sortBy|sort_by|sorted|toSorted|removeIf|computeIfAbsent|ForEach|Select|Where|SelectMany|Any|All)[?!]?$/;
const ONCE = /^(\$?transaction|\$?transactional|\$interactiveTransaction|with_?[tT]ransaction|inTransaction|in_transaction|atomic|with_?[lL]ock|synchronized|runBlocking|withContext|coroutineScope|supervisorScope|withTimeout|withTimeoutOrNull|block_on|unwrap_or_else|or_else|ok_or_else|and_then|map_err|map_or_else|or_insert_with|orElseGet|orElseThrow|ifPresent|ifPresentOrElse|getOrElse|getOrPut|runCatching|autoreleasepool)$/, ONCE1 = {kotlin: /^(let|also|apply|run|with|use|repeat|buildList|buildString|require|check)$/, ruby: /^(tap|then|loop|synchronize|open)$/, rust: /^(scope|then|get_or_init|inspect)$/, java: /^(execute|executeInTransaction|doInTransaction)$/};
const LATER = /^(setTimeout|setInterval|setImmediate|nextTick|queueMicrotask|requestAnimationFrame|requestIdleCallback|spawn|spawn_blocking|spawn_local|create_task|ensure_future|start_soon|run_in_executor|submit|launch|supplyAsync|runAsync|StartNew|Run|QueueUserWorkItem|waitUntil|dispatch_async|async|asyncAfter|Task|Thread|on|once|addEventListener|addListener|subscribe|defer|after)$/;
const THEN = /^(then|catch|finally|thenApply|thenCompose|thenAccept|thenRun|thenCombine|handle|whenComplete|exceptionally|ContinueWith)$/, SCRIPT = /^(javascript|typescript|tsx|jsx)$/, LAZY = /^(python|rust)$/;
const WAITS = /^(await_expression|await)$/, BLOCK = /^(async_block|go_statement|defer_statement)$/, EACHOF = /comprehension$|^generator_expression$/, short1 = (s, n = 90) => (s = tidy(s)).length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
const within = (n, a) => !!a && n.startIndex >= a.startIndex && n.endIndex <= a.endIndex, door = c => OWN.test(c.type) || BLOCK.test(c.type) || c.type === 'block' && !!c.parent && c.parent.type === 'call', among = (n, list) => list.some(a => within(n, a)), rowOf = n => n.startPosition.row + 1;

/* For one project. close() has to be called at the end, because the trees are kept outside of what Node cleans up. */
function turns(F) {
  const files = new Map(), scopes = new Map(), said = new Map();
  const fileOf = id => { const n = F.byId.get(id), p = n && n.path; if (!p || !F.sources[p]) return null; const lang = n.language || (F.byId.get(p) || {}).language, k = p + '\0' + lang; if (!files.has(k)) files.set(k, {...L.treeOf(lang, F.sources[p]), lang, text: F.sources[p]}); const f = files.get(k); return f.tree ? f : null; };
  /* A function without a name that a loose line hands over, such as app.post('/orders', async (req, res) => ...): that line then stands for the function. */
  const hands = new Map(), FUNC = /function|method|component|constructor/; function handed(id) {
    if (hands.has(id)) return hands.get(id); hands.set(id, null); const n = F.byId.get(id), f = n && n.range && !FUNC.test(n.kind) && !/^(file|class|folder)$/.test(n.kind) && F.byId.has(n.path) ? fileOf(id) : null, all = []; if (!f) return null;
    (function walk(c) { if (c.endPosition.row + 1 < n.range.startLine || rowOf(c) > n.range.endLine) return; if (OWN.test(c.type)) { if (rowOf(c) >= n.range.startLine && c.endPosition.row + 1 <= n.range.endLine) all.push(c); return; } for (const x of c.namedChildren) if (x) walk(x); })(f.tree.rootNode);
    const s = all.length ? scope(n.path) : null, hit = s ? all.filter(d => taker(d) && !runs(d, s).now).pop() || null : null; hands.set(id, hit); return hit;
  }
  /* The function that a piece of code is in: a loose line belongs to what is around it. */
  const home = id => { let n = F.byId.get(id); if (n && handed(id)) return id; while (n && !/function|method|component|constructor/.test(n.kind) && n.parent && F.byId.has(n.parent) && !/^(file|class)$/.test(n.kind)) n = F.byId.get(n.parent); return n ? n.id : id; };
  /* Its node in the tree: the function itself, or the whole file. */
  function scope(id) {
    if (scopes.has(id)) return scopes.get(id); const n = F.byId.get(id), f = fileOf(id); let hit = handed(id); if (!hit && f && n.range && n.kind !== 'file') (function walk(c) { if (hit || c.endPosition.row + 1 < n.range.startLine || rowOf(c) > n.range.endLine) return; if (OWN.test(c.type) && rowOf(c) >= n.range.startLine && c.endPosition.row + 1 <= n.range.endLine) { hit = c; return; } for (const x of c.namedChildren) if (x) walk(x); })(f.tree.rootNode);
    const s = f ? {f, id, top: hit || f.tree.rootNode, own: hit} : null; scopes.set(id, s); return s;
  }
  const argsOf = c => field(c, 'arguments') || named(c).find(x => /argument|call_suffix|token_tree/.test(x.type)) || null, headOf = c => { const a = argsOf(c), t = a && a.startIndex > c.startIndex ? c.text.slice(0, a.startIndex - c.startIndex) : c.text.slice(0, 200).split(/[({]/)[0]; return ((t.replace(/::<[^]*>$|<[^<>]*>\s*$/, '').match(/([$\w]+[?!]?)\s*[!(]?\s*$/) || [])[1] || ''); };
  /* The call that a name belongs to, or the name itself. */
  function callOf(n) { for (let c = n, i = 0; c.parent && i < 7; c = c.parent, i++) { const p = c.parent; if (CALL.test(p.type) || p.type === 'new_expression') { const a = argsOf(p); if (!a || c.startIndex < a.startIndex) return p; return n; } if (SEQ.test(p.type) || OWN.test(p.type) || /argument|statement|declarat/.test(p.type)) return n; } return n; }
  /* Where a call stands: by the name of what is called, on its line. */
  function spot(id, line, name) {
    const s = scope(id); if (!s || !line) return null; const src = s.f.text; let from = 0; for (let i = 1; i < line; i++) { from = src.indexOf('\n', from) + 1; if (!from) return null; } let end = src.indexOf('\n', from); if (end < 0) end = src.length; const row = src.slice(from, end), at = i => { const p = s.f.to(from + i); return s.f.tree.rootNode.descendantForIndex(p, p); };
    if (name) for (let i = row.indexOf(name); i >= 0; i = row.indexOf(name, i + 1)) if (!/[\w$]/.test(row[i - 1] || '') && !/[\w$]/.test(row[i + name.length] || '')) { const n = at(i); if (n && within(n, s.top)) return callOf(n); }
    /* Without a name to go by, the first call on that line; else what the line is. */
    let hit = null; const a = s.f.to(from), b = s.f.to(end); (function walk(c) { if (hit || c.endIndex < a || c.startIndex > b) return; if (c.startIndex >= a && CALL.test(c.type)) { hit = c; return; } for (const x of c.namedChildren) if (x) walk(x); })(s.top); if (hit) return hit;
    const n = at(Math.max(0, row.search(/\S/))); return n && within(n, s.top) ? n : null;
  }
  const spanOf = (id, a, b) => { const s = scope(id), x = s && s.f.to(a), y = s && Math.max(x, s.f.to(b) - 1); return s ? s.f.tree.rootNode.descendantForIndex(x, y) : null; };
  const up = (n, top) => { const l = [n]; for (let p = n; p && p.id !== top.id; ) { p = p.parent; if (p) l.push(p); } return l; };

  /* ---- Functions that are handed over ---- */
  /* The call that a function is given to. */
  function taker(d, field1) { for (let c = d, i = 0; c.parent && i < 9; c = c.parent, i++) { const p = c.parent; if (CALL.test(p.type) || p.type === 'new_expression') return p; if (SEQ.test(p.type) || OWN.test(p.type) || /declarator|assignment|return/.test(p.type) || /pair$|property/.test(p.type) && !field1) return null; } return null; }
  /* Does the code stay with a call until it is done? Up from the call to an await, or to a return, whose caller then waits. */
  function waited(n, s) {
    const lang = s.f.lang; for (let c = n, i = 0; c && i < 14; c = c.parent, i++) {
      if (WAITS.test(c.type) || c.type === 'yield' && lang === 'python') return true; const p = c.parent; if (!p || c.id === s.top.id) return false; if (/^(await|try await)\b/.test(p.text.slice(0, 9)) && !SEQ.test(p.type) && !OWN.test(p.type)) return true;
      if (/^(return_statement|return_expression)$/.test(p.type)) { const o = up(p, s.top).slice(1).find(x => OWN.test(x.type)); return !o || !s.own || o.id === s.own.id || waited(o, s); }
      if (OWN.test(p.type) && field(p, 'body') && field(p, 'body').id === c.id) { if (!s.own || p.id === s.own.id) return true; const w = runs(p, s), t = taker(p, true); return w.now && w.each === undefined && t ? (!w.by || w.by.waited) && waited(t, s) : waited(p, s); }
      if (SEQ.test(p.type) || /statement$|declarat/.test(p.type)) return false;
      if (CALL.test(p.type)) { const h = headOf(p), a = argsOf(p); if (a && within(c, a)) { if (ATONCE.test(p.text) || THEN.test(h) || EACH.test(h) || ONCE.test(h) || /^(timeout|wait_for|shield|list|run)$/.test(h)) continue; return false; } if (!THEN.test(h) && !EACH.test(h)) return false; }
    } return false;
  }
  /* The function of this project that a call goes to, when that is certain. */
  function calleeOf(c, s) { const h = headOf(c), a = argsOf(c), line = rowOf(c), last = a ? s.f.text.slice(0, s.f.back(a.startIndex)).split('\n').length : c.endPosition.row + 1; if (!h) return null; const hits = new Set(); for (const x of F.all(s.id)) for (const l of F.out.get(x) || []) if (l.sure && l.kind === 'calls' && l.lines.some(n => n >= line && n <= last) && l.to.split('#').pop().replace(/~\d+$/, '').split(/[.:]/).pop() === h) hits.add(l.to); return hits.size === 1 ? [...hits][0] : null; }
  /* A function of this project that is given `d` and calls it: where it does so. Null when it also does something else with it, such as keeping it or passing it on. */
  const uses = new Map(); function calledBy(d, c, s) {
    const k = s.id + ' ' + d.id; if (uses.has(k)) return uses.get(k); uses.set(k, null); const to = calleeOf(c, s), g = to && scope(to), a = argsOf(c); if (!g || !g.own || !a) return null; const i = named(a).findIndex(x => within(d, x)), ps = field(g.own, 'parameters', 'parameter'), list = ps ? /parameters$/.test(ps.type) ? named(ps).filter(x => !/^(self|&self|this)$/.test(x.text)) : [ps] : [], p = list[i]; if (i < 0 || !p) return null;
    let name = (p.text.match(/^[\s.]*([A-Za-z_$][\w$]*)/) || [])[1]; if (/^\s*\{/.test(p.text)) { let q = d; while (q && !/pair$/.test(q.type) && q.id !== a.id) q = q.parent; name = q && /pair$/.test(q.type) ? (q.text.match(/^\s*(\w+)/) || [])[1] : null; } if (!name) return null;
    const calls = []; for (const o of g.own.descendantsOfType(['identifier', 'simple_identifier', 'shorthand_property_identifier'])) {
      if (!o || o.text !== name || within(o, ps) || o.parent && /member_expression|field|attribute/.test(o.parent.type) && o.parent.startIndex < o.startIndex) continue; let x = o; while (x.parent && /^(member_expression|subscript_expression|subscript|non_null_expression|parenthesized_expression|as_expression|attribute|field_access|index_expression)$/.test(x.parent.type) && x.parent.startIndex <= x.startIndex + 1) x = x.parent;
      if (doors(up(o, g.top), g.own).some(q => q.id !== g.own.id && !runs(q, g).now)) return null; const u = x.parent; if (u && CALL.test(u.type) && u.startIndex === x.startIndex) { calls.push(u); continue; }
      const over = up(x, g.top); if (over.some((q, n) => n && IF.test(q.type) && among(o, sides(q).test)) && !over.slice(1).some(q => /arguments?$|argument_list/.test(q.type))) continue; return null; }
    const r = calls.length ? {id: g.id, calls, waited: calls.every(q => waited(q, g))} : null; uses.set(k, r); return r;
  }
  /* When a function runs that stands inside another: "now", or else what is known about it. */
  function runs(d, s) {
    const k = s.id + ' ' + d.id; if (said.has(k)) return said.get(k); const lang = s.f.lang, set = r => { said.set(k, r); return r; }, late = why => ({now: false, why});
    if (d.type === 'go_statement') return set(late('started beside it')); if (d.type === 'defer_statement') return set({now: false, last: true, why: 'when the function ends'});
    const c = taker(d), async1 = d.type === 'async_block' || /^async\b/.test(d.text.slice(0, 6)); if (d.type === 'async_block' && (!c || within(d, c) && waited(d, s))) return set(waited(d, s) ? {now: true} : late('not waited for here')); if (!c) { const t = d.type !== 'async_block' && taker(d, true), by = t && calledBy(d, t, s); if (by) return set(SCRIPT.test(lang) && async1 && !(by.waited && waited(t, s)) ? late('nobody waits for it') : {now: true, by, of: headOf(t)}); return set(late('a function that runs when it is called')); }
    const own1 = /^(do_block|block)$/.test(d.type), a = argsOf(c) || (own1 ? d : null), h = a === d ? (c.text.slice(0, d.startIndex - c.startIndex).match(/([$\w]+[?!]?)\s*$/) || [])[1] || '' : headOf(c); if (!a || d.startIndex < a.startIndex && !/lambda|block/.test(d.type)) return set(!async1 || waited(c, s) ? {now: true} : late('not waited for'));
    if (THEN.test(h)) return set(waited(c, s) ? {now: true, then: c, fails: /^(catch|exceptionally)$/.test(h)} : {...late('when that is done, and nobody waits for it'), then: c, fails: /^(catch|exceptionally)$/.test(h)});
    if (SCRIPT.test(lang) && c.type === 'new_expression' && h === 'Promise') return set({now: true}); const each = EACH.test(h), once = ONCE.test(h) || ONCE1[lang] && ONCE1[lang].test(h);
    if (each || once) return set(async1 && !waited(c, s) ? late(each ? 'started for each, and nobody waits for it' : 'nobody waits for it') : {now: true, ...(each ? {each: short1(c.text.slice(0, a.startIndex - c.startIndex).replace(/\s*\.?\s*\w+[?!]?\s*$/, ''), 60)} : {})});
    if (!LATER.test(h) || calleeOf(c, s)) { const by = calledBy(d, c, s), slow = SCRIPT.test(lang) && async1; if (by) return set(slow && !(by.waited && waited(c, s)) ? late('nobody waits for it') : {now: true, by, of: h}); }
    return set(late(LATER.test(h) ? `started by ${h}` : h ? `${h} decides when it runs` : 'it runs when another function likes'));
  }
  const doors = (list, upto) => list.slice(1).filter(c => c.id !== upto.id && door(c));

  /* ---- Two places in one function ---- */
  /* Whether the code can go on after `n` to what follows `top`, which holds it. Not when a return, a throw or a break comes first. */
  function goesOn(n, top) {
    let s = {on: true, breaks: false, turns: false}, c = n; for (; c.id !== top.id; ) {
      const p = c.parent, t = p.type; if (OWN.test(t)) s = {on: true, breaks: false, turns: false}; else if (OUTS.test(t)) { s = ends(p); let q = p; while (q.parent && q.id !== top.id && !OWN.test(q.type)) { const u = q.parent; if (isTry(u) && named(u).some(x => FAILS.test(x.type)) && !FAILS.test(q.type) && /^(throw|raise)/.test(p.text)) s = {...s, on: true}; q = u; } }
      else if (IF.test(t) && among(c, sides(p).test) || CASES.test(t) && !CASE.test(c.type) && !named(c).some(x => CASE.test(x.type))) s = ends(p); else if (isTry(p)) s = {...s, on: s.on || named(p).some(x => FAILS.test(x.type) && !within(n, x) && ends(x).on)}; else if (isLoop(p)) s = {on: true, breaks: false, turns: false}; else if (SWITCH.test(t)) s = {...s, on: s.on || s.breaks, breaks: false};
      else if (SEQ.test(t) && s.on && !CASE.test(c.type)) { const r = row1(named(p).filter(x => x.startIndex > c.startIndex && !FAILS.test(x.type) && !/^(elif|else|elsif)/.test(x.type))); s = {on: r.on, breaks: s.breaks || r.breaks, turns: s.turns || r.turns}; } c = p;
    } return s.on;
  }
  /* The order of two places next to each other in `top`, when each of them runs in its turn. */
  function plain(top, a, b, A, B, lang) {
    if (a.startIndex > b.startIndex) return turned(plain(top, b, a, B, A, lang)); const t = top.type, first = {rel: 'after'}, one = {rel: 'either'};
    if (IF.test(t) || EITHER.test(t)) { const s = sides(top), of = x => among(x, s.test) ? 0 : among(x, s.yes) ? 1 : 2, x = of(a), y = of(b); if (x === 2 && y === 2) { if (IF.test(a.type) && among(A, sides(a).test)) return first; return one; } if (x && y) return one; return x > y ? {rel: 'before'} : first; }
    if (CASE.test(a.type) && CASE.test(b.type)) { let c = a; while (c && c.id !== b.id) { if (!FALLS.test(c.type) || !row1(named(c)).on) return one; c = c.nextNamedSibling; } return goesOn(A, a) ? first : one; }
    if (isTry(top) || FAILS.test(b.type)) { if (FAILS.test(a.type) && (FAILS.test(b.type) || /^else/.test(b.type))) return one; return first; }
    if (isLoop(top)) { const inc = field(top, 'increment', 'update'); if (inc && within(a, inc) && bodyOf(top).some(x => within(b, x))) return {rel: 'before'}; return first; }
    if (EACHOF.test(t)) { const c1 = /^(for_in_clause|if_clause)$/.test(a.type), c2 = /^(for_in_clause|if_clause)$/.test(b.type); return !c1 && c2 ? {rel: 'before'} : first; }
    for (let p = top, i = 0; p && i < 3; p = p.parent, i++) { if (CALL.test(p.type) && ATONCE.test(p.text) && (() => { const g = argsOf(p); return g && within(a, g) && within(b, g); })()) return {rel: 'any', why: 'they run at the same time'}; if (SEQ.test(p.type)) break; }
    if (/^(c|cpp)$/.test(lang) && t === 'argument_list') return {rel: 'any', why: 'the compiler may take them in any order'}; return goesOn(A, a) ? first : one;
  }
  /* Whether the outcome of A is waited for, further on but surely before B: const p = a(); ...; await p; b(). */
  function waitedLater(A, B, s) {
    let d = A; for (let i = 0; d && i < 8 && !/^(variable_declarator|assignment|let_declaration|local_declaration_statement|property_declaration)$/.test(d.type); i++) d = SEQ.test(d.type) || OWN.test(d.type) ? null : d.parent; const name = d && (d.text.match(/^(?:let|const|var|val|mut|\s)*([\w$]+)/) || [])[1]; if (!name) return false; const word = new RegExp('(^|[^\\w$.])' + name.replace(/\$/g, '\\$') + '(?![\\w$])');
    return s.top.descendantsOfType(['await_expression', 'await']).some(w => { if (!w || w.startIndex <= A.endIndex || w.endIndex > B.startIndex || !word.test(w.text)) return false; const over = up(B, s.top), at = up(w, s.top), i = at.findIndex(x => over.some(y => y.id === x.id)); return at.slice(1, i).every(x => !IF.test(x.type) && !EITHER.test(x.type) && !CASES.test(x.type) && !OWN.test(x.type) && !isLoop(x) && !FAILS.test(x.type) && !BLOCK.test(x.type)); });
  }
  /* Does B run after A? Both are nodes in the function `id`. `idle` says of each that it is only begun there, and does its work at another time. */
  function order(id, A, B) {
    const s = scope(id); if (!s || !A || !B) return {rel: 'any', why: 'the code there could not be read'}; if (A.id === B.id) return {rel: 'same'}; const ua = up(A, s.top), ub = up(B, s.top), inA = ub.some(x => x.id === A.id), inB = ua.some(x => x.id === B.id);
    /* One inside the other: what a call is given is worked out first. Only a function that it is given runs later. */
    if (inA) { const d = doors(ub.slice(0, ub.findIndex(x => x.id === A.id) + 1), A); return d.length ? {rel: 'after', given: runs(d.at(-1), s)} : {rel: 'before'}; } if (inB) return turned(order(id, B, A));
    const top = ua.find(x => ub.some(y => y.id === x.id)); if (!top) return {rel: 'any', why: 'the code there could not be read'}; const i = ua.findIndex(x => x.id === top.id), j = ub.findIndex(x => x.id === top.id), a = ua[i - 1], b = ub[j - 1];
    const da = doors(ua.slice(0, i + 1), top).map(d => [d, runs(d, s)]).filter(x => !x[1].now).pop(), db = doors(ub.slice(0, j + 1), top).map(d => [d, runs(d, s)]).filter(x => !x[1].now).pop(), base = plain(top, a, b, A, B, s.f.lang);
    /* Two functions given to one call: only that call says which comes first, or which of them runs at all. */
    if (!da && !db) { const of = l => doors(l, top).filter(d => runs(d, s).by).pop(), x = of(ua.slice(0, i + 1)), y = of(ub.slice(0, j + 1)); if (x && y && taker(x, true).id === taker(y, true).id) return {rel: 'any', why: `${runs(x, s).of} says which of them runs`}; return base; } const [d, w] = da || db;
    if (da && db) { if (da[1].then && db[1].then && within(da[1].then, db[1].then)) return {rel: 'after'}; if (da[1].then && db[1].then && within(db[1].then, da[1].then)) return {rel: 'before'}; if (da[1].last && db[1].last) return turned(base); return {rel: 'any', why: da[1].why}; }
    /* What waits for the end of the function comes after all the rest. */
    if (w.last) return base.rel === 'either' ? base : {rel: db ? 'after' : 'before'};
    /* Nothing that is handed over runs before the line that hands it over. After that line it can be any moment. */
    if (db) return base.rel === 'after' || base.rel === 'either' ? base : {rel: 'any', why: w.why}; if (base.rel === 'before' || base.rel === 'either') return base; return {rel: 'any', why: w.why};
  }

  /* ---- What a place stands in ---- */
  const oneRound = (c, p) => isLoop(p) && bodyOf(p).some(x => within(c, x));
  /* From the outside to the inside: the conditions, loops and so on under which this place runs, and the early ends it has to get past. */
  function frames(id, n) {
    const s = scope(id), out = [], past = []; if (!s || !n) return {list: out, past}; let c = n, skip = null; const add = (p, o) => out.unshift({key: p.startIndex + ' ' + p.type, line: rowOf(p), ...o});
    while (c.id !== s.top.id && c.parent) {
      const p = c.parent, t = p.type;
      if (IF.test(t) || EITHER.test(t)) {
        const x = sides(p), yes = among(c, x.yes), no = !yes && among(c, x.no), test = short1(x.test.map(q => q.text).join(' ')), chained = no && IF.test((c.type === 'else_clause' && named(c).length === 1 ? named(c)[0] : c).type);
        if (yes || no) { const stops = !goesOn(n, c) || !ends(c).on; if (skip === p.id) { skip = null; } if (chained && out[0] && out[0].kind === 'if' && out[0].node === (c.type === 'else_clause' ? named(c)[0] : c).id) { out[0].key = p.startIndex + ' ' + t; out[0].root = rowOf(p); out[0].node = p.id; } else add(p, {kind: 'if', node: p.id, when: yes ? 'yes' : 'no', text: test, ...(stops ? {stops} : {})}); }
      } else if (CASE.test(c.type)) { let q = p; while (q && !CASES.test(q.type) && q.id !== s.top.id) q = q.parent; if (q && CASES.test(q.type)) { const x = casesOf(q).find(x => x.node.id === c.id), v = field(q, 'value', 'condition', 'subject'); if (x && among(n, x.nodes)) add(q, {kind: 'case', when: x.labels.join(', ') || 'else', text: v ? short1(v.text) : '', ...(!row1(x.nodes).on && !row1(x.nodes).breaks ? {stops: true} : {})}); } }
      else if (FAILS.test(c.type) && isTry(p)) add(p, {kind: 'fails', when: 'fails', text: short1((c.text.match(/^[^{:\n]*/) || [''])[0]), ...(!ends(c).on ? {stops: true} : {})});
      else if (oneRound(c, p)) { const b = bodyOf(p)[0]; add(p, {kind: 'loop', when: 'each', text: short1(b && b.startIndex > p.startIndex + 2 ? p.text.slice(0, b.startIndex - p.startIndex).replace(/\s*(\{|:|do)?\s*$/, '') : p.text.split('\n')[0])}); }
      else if (/^(binary_expression|boolean_operator|binary|conjunction_expression|disjunction_expression|elvis_expression|logical_expression|nil_coalescing_expression)$/.test(t) && named(p).length > 1 && c.id === named(p).at(-1).id) { const l = named(p)[0], op = p.text.slice(l.endIndex - p.startIndex, c.startIndex - p.startIndex).trim(); if (/^(&&|and|\|\||or|\?\?|\?:)$/.test(op)) add(p, {kind: 'if', when: /^(&&|and)$/.test(op) ? 'yes' : 'no', text: short1(l.text)}); }
      else if (CALL.test(t) && ATONCE.test(p.text)) { const g = argsOf(p); if (g && within(c, g)) { const l = up(n, p), k = l.findIndex(x => x.id === g.id), row = l[k - 1] && /^(array|list|array_expression|array_creation_expression)$/.test(l[k - 1].type) ? l[k - 1] : g, item = l.find(x => x.parent && x.parent.id === row.id); if (named(row).length > 1 && item) add(p, {kind: 'together', when: String(named(row).findIndex(x => x.id === item.id) + 1), text: headOf(p) || 'at the same time'}); } }
      if (door(c)) { const r = runs(c, s); if (!r.now) add(c, {kind: 'later', when: 'later', text: r.why}); else if (r.fails) add(c, {kind: 'fails', when: 'fails', text: 'catch'}); else if (r.by) { const g = r.by.calls.length === 1 ? frames(r.by.id, r.by.calls[0]).list.map(x => ({at: r.by.id, ...x, key: c.startIndex + '>' + x.key})) : [{key: c.startIndex + ' given', kind: 'if', when: 'yes', line: rowOf(c), text: r.of + ' picks this one'}]; out.unshift(...g); } else if (r.each !== undefined) add(c, {kind: 'loop', when: 'each', text: 'each of ' + (r.each || 'them')}); }
      if (SEQ.test(t) && !CASE.test(c.type)) { const all = []; for (const q of named(p)) if (q.startIndex < c.startIndex && IF.test(q.type)) { const x = sides(q), y = row1(x.yes).on, z = row1(x.no).on; if (y !== z) all.push({line: rowOf(q), text: short1(x.test.map(v => v.text).join(' ')), when: y ? 'yes' : 'no'}); } past.unshift(...all); }
      c = p;
    } for (const f of out) delete f.node; return {list: out, past};
  }
  /* Whether the work of a call is done when the code goes on after it. `callee` is what is called. */
  function stays(id, n, callee) {
    const s = scope(id), c = F.byId.get(callee), src = c && c.range && F.sources[c.path], lines = src ? src.split('\n').slice(c.range.startLine - 1, c.range.endLine).join('\n') : '', head = lines.slice(0, 600), lang = c && c.language; if (!s || !n) return {done: true, sure: false}; let slow = false, lazy = false;
    if (SCRIPT.test(lang)) slow = /^\W*((export|default|public|private|protected|static|override|readonly|abstract)\s+)*async\b/.test(head) || /^[^\n;{]*=\s*async\b/.test(head) || /^[^{]*\)\s*:\s*Promise\s*</.test(head) || /\.then\s*\(|new Promise\b/.test(lines) || /^[^\n]*function\s*\*/.test(head);
    else if (lang === 'python') slow = lazy = /^\s*(@[^\n]*\n\s*)*async\s+def/.test(head) || /\n\s+(.*=\s*)?yield\b/.test(lines); else if (lang === 'rust') slow = lazy = /^[^{]*\basync\s+(unsafe\s+)?fn\b/.test(head); else if (lang === 'csharp') slow = /^[^{]*\b(async|Task<|Task\s)/.test(head); else if (lang === 'java') slow = /@Async\b/.test(head) || /^[^{]*CompletableFuture</.test(head);
    return !slow || waited(n, s) ? {done: true} : {done: false, lazy, why: lazy ? 'it does nothing yet on this line' : 'nobody waits for it here'};
  }
  /* The lines of the code around a place, for people: the whole statement, and a few lines before and after it in the same function. */
  function around(id, n, line) { const s = scope(id), f = F.byId.get(id), top = f && f.range ? f.range.startLine : 1, end = f && f.range ? f.range.endLine : line; let a = line, b = line; if (s && n) { let c = n; while (c.parent && !SEQ.test(c.parent.type) && c.parent.id !== s.top.id && !OWN.test(c.parent.type) && c.parent.endPosition.row - c.parent.startPosition.row < 12) c = c.parent; if (c.endPosition.row - c.startPosition.row < 14) { a = Math.min(line, rowOf(c)); b = Math.max(line, c.endPosition.row + 1); } } return [Math.max(top, a - 3), Math.min(end, b + 3)]; }
  return {home, scope, spot, spanOf, order, frames, stays, around, waitedLater: (id, a, b) => { const s = scope(id); return !!s && !!a && !!b && waitedLater(a, b, s); }, close: () => { for (const f of files.values()) if (f.tree) f.tree.delete(); files.clear(); scopes.clear(); said.clear(); }};
}
module.exports = {turns};
