'use strict';
/* The logic inside a function, for drawn flows: where it decides, repeats, waits, does several things at once and ends, and which code
   belongs to which answer. It is read from the syntax tree, so an answer such as "yes" is only given to code that really runs then.
   Nothing is run. load() has to be done once before look(), because the grammars come in on their own time. */
const {LANGUAGES} = require('./languages.js'), trees = require('./trees.js');
const TYPES = ['decision', 'loop', 'parallel', 'wait', 'end'];

/* The names that the grammars have for the same things. */
const IF = /^(if_statement|if_expression|elif_clause|else_if_clause|if|elsif|unless|if_modifier|unless_modifier|guard_statement)$/, EITHER = /^(ternary_expression|conditional_expression|conditional)$/;
const CASES = /^(switch_statement|switch_expression|expression_switch_statement|type_switch_statement|select_statement|match_statement|match_expression|when_expression|case|case_match)$/;
const CASE = /^(switch_case|switch_default|switch_block_statement_group|switch_rule|switch_section|switch_expression_arm|expression_case|type_case|communication_case|default_case|case_clause|match_arm|case_statement|default_statement|match_conditional_expression|match_default_expression|switch_entry|when_entry|when|in_clause)$/;
const TRY = /^(try_statement|try_with_resources_statement|try_expression|begin|body_statement|do_statement)$/, FAILS = /^(catch_clause|catch_block|except_clause|except_group_clause|rescue)$/, LAST = /^(finally_clause|finally_block|ensure)$/;
const LOOP = /^(for_statement|for_in_statement|for_of_statement|foreach_statement|for_each_statement|enhanced_for_statement|for_range_loop|for_expression|while_statement|while_expression|loop_expression|do_statement|do_while_statement|repeat_while_statement|while|until|for|while_modifier|until_modifier)$/;
const OUTS = /^(return_statement|return_expression|return|throw_statement|throw_expression|raise_statement|jump_expression|control_transfer_statement|exit_statement)$/, BREAKS = /^(break_statement|break_expression|break)$/, GOES = /^(continue_statement|continue_expression|next|redo)$/;
const OWN = /^(function_declaration|function_definition|function_expression|function|arrow_function|method_definition|generator_function|generator_function_declaration|lambda|lambda_expression|lambda_literal|anonymous_function|anonymous_function_creation_expression|anonymous_method_expression|local_function_statement|method_declaration|constructor_declaration|compact_constructor_declaration|func_literal|function_item|closure_expression|method|singleton_method|do_block|init_declaration|deinit_declaration|secondary_constructor|trigger_declaration|accessor_declaration)$/;
const CALL = /^(call_expression|call|method_invocation|invocation_expression|function_call_expression|member_call_expression|scoped_call_expression|macro_invocation|object_creation_expression)$/, NOTE = /comment/;
const ATONCE = /^(await\s+)?(Promise\.(all|allSettled|any|race)|asyncio\.(gather|wait|as_completed)|CompletableFuture\.(allOf|anyOf)|Task\.(WhenAll|WhenAny|WaitAll)|Parallel\.\w+|(\w+::)*(try_)?join(_all)?!?|(\w+::)*try_join_all|with(Throwing)?TaskGroup|.*\.(awaitAll|invokeAll))\s*[({<\[]/s;
const WAITS = /(^|[.:>\s])(sleep|usleep|nanosleep|setTimeout|setInterval|delay|Delay|Sleep|After|wait|Wait|waitFor\w*|wait_for\w*|waitUntil|await|acquire|recv|recv_timeout|recv_async|blocking_recv|notified|sleep_until)\s*!?$/, STOPS = /^((\w+::)*(panic|unreachable|todo|unimplemented)!|panic\(|process\.exit\(|sys\.exit\(|os\.(Exit|_exit)\(|log\.Fatal\w*\(|exit\(|die\b|abort\(|fatalError\(|preconditionFailure\(|raise\b)/;

/* Rust: `tokio::select! { x = a() => ..., }` waits for whichever comes first. To the parser it is loose words, so it is read as the `match`
   that it is like: `match SELECT { x if a() => ..., }`. `back` tells for each place in the new text where it was. */
const SELECT = 'whichever_comes_first';
function opened(text) {
  const parts = []; let last = 0, len = 0; const starts = [], keep = (a, b) => { if (b > a) { starts.push([len, a, true]); parts.push(text.slice(a, b)); len += b - a; } }, put = (s, at, to) => { s += text.slice(at, to).replace(/[^\n]+/g, ''); starts.push([len, at, false]); parts.push(s); len += s.length; };
  const mask = text.replace(/\/\/[^\n]*|\/\*[^]*?\*\/|"(?:\\[^]|[^"\\])*"|'(?:\\.|[^'\\\n])'/g, s => s.replace(/[^\n]/g, /^\//.test(s) ? ' ' : '_'));
  /* Up to the first of these marks that stands outside all brackets. */
  const until = (i, end, re) => { let d = 0; for (; i < end; i++) { const c = mask[i]; if (!d) { re.lastIndex = i; if (re.test(mask)) return i; } if (/[([{]/.test(c)) d++; else if (/[)\]}]/.test(c)) d--; } return -1; }, close = i => { let d = 0; for (; i < mask.length; i++) { if (/[([{]/.test(mask[i])) d++; else if (/[)\]}]/.test(mask[i]) && !--d) return i; } return -1; };
  const one = (from, to) => { for (const re = /(?<![\w:])(?:\w+\s*::\s*)*select(?:_biased)?\s*!\s*[({[]/g;;) {
    re.lastIndex = from; const m = re.exec(mask); if (!m || m.index >= to) break; const a = re.lastIndex, b = close(a - 1); if (b < 0 || b > to) break; const arms = []; let i = a, ok = true; const biased = /^\s*biased\s*;/.exec(mask.slice(a, b)); if (biased) i += biased[0].length;
    while (mask.slice(i, b).trim()) {
      const go = until(i, b, /=>/y), start = i + mask.slice(i, b).search(/\S/); if (go < 0) { ok = false; break; } let e = go + 2 + mask.slice(go + 2, b).search(/\S/), stop; if (mask[e] === '{') { stop = close(e) + 1; const c = /^\s*,/.exec(mask.slice(stop, b)); i = c ? stop + c[0].length : stop; } else { const c = until(e, b, /,/y); stop = c < 0 ? b : c; i = c < 0 ? b : c + 1; }
      if (/^else\s*$/.test(mask.slice(start, go))) { arms.push({start, go, e, stop}); continue; } const eq = until(start, go, /=(?![=>])/y), cond = eq < 0 ? -1 : until(eq + 1, go, /,\s*if\b/y); if (eq < 0) { ok = false; break; } arms.push({start, eq, cond, go, e, stop});
    }
    if (!ok || !arms.length) { from = a; continue; }
    keep(last, m.index); put('match ' + SELECT + ' {', m.index, arms[0].start);
    arms.forEach((x, n) => {
      if (x.eq === undefined) put('_ => ', x.start, x.e); else { keep(x.start, x.eq); put(' if ', x.eq, x.eq + 1); keep(x.eq + 1, x.cond < 0 ? x.go : x.cond); if (x.cond >= 0) { const c = x.cond + mask.slice(x.cond).search(/\bif\b/) + 2; put(' && (', x.cond, c); keep(c, x.go); put(')', x.go, x.go); } put(' => ', x.go, x.e); }
      last = x.e; one(x.e, x.stop); keep(last, x.stop); put(', ', x.stop, arms[n + 1] ? arms[n + 1].start : b);
    });
    put('}', b, b); last = from = b + 1;
  } };
  one(0, mask.length); if (!parts.length) return null; keep(last, text.length);
  return {text: parts.join(''), back: i => { let a = 0, b = starts.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (starts[c][0] <= i) a = c; else b = c - 1; } const [n, at, same] = starts[a]; return same ? at + i - n : at; }};
}

const loaded = new Map();
/* The grammars of these languages, made ready. */
async function load(languages) { for (const l of new Set(languages)) { const g = LANGUAGES[l] && LANGUAGES[l].grammar; if (g && !loaded.has(g)) { const p = await trees.parserOf(g); if (p) loaded.set(g, p); } } }

const named = n => n.namedChildren.filter(c => c && !NOTE.test(c.type)), field = (n, ...f) => { for (const x of f) { const c = n.childForFieldName(x); if (c) return c; } return null; }, span = n => [n.startIndex, n.endIndex], same = (a, b) => !!a && !!b && a.id === b.id;
const row = n => n.startPosition.row + 1, tidy = s => { s = s.replace(/\s+/g, ' ').trim(); while (s[0] === '(' && s.at(-1) === ')') { let d = 0, i = 0; for (; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')' && !--d) break; } if (i < s.length - 1) break; s = s.slice(1, -1).trim(); } return s.slice(0, 240); };
const isTry = n => TRY.test(n.type) && (n.type !== 'try_expression' || named(n).some(c => FAILS.test(c.type) || LAST.test(c.type))) && (!/^(begin|body_statement|do_statement)$/.test(n.type) || named(n).some(c => FAILS.test(c.type))), isLoop = n => LOOP.test(n.type) && !isTry(n);

/* The two sides of an if: {test, yes, no}, each a list of nodes. No nodes on a side: the code just goes on. */
function sides(n) {
  const t = n.type, kids = named(n);
  if (t === 'conditional_expression' && !field(n, 'condition')) return {test: kids.slice(1, 2), yes: kids.slice(0, 1), no: kids.slice(2)};      /* Python: a if b else c */
  const inner = c => c && /^(else_clause|else|control_structure_body)$/.test(c.type) ? c : c, words = n.children.filter(Boolean);
  if (/^(if|guard)_(statement|expression)$/.test(t) && !field(n, 'consequence', 'body')) {                                                   /* Swift and Kotlin: told apart by the word else */
    const at = words.findIndex(c => c.type === 'else'), first = words.findIndex(c => /^(statements|control_structure_body)$/.test(c.type) || c.type === '{'), cut = at < 0 ? words.length : at, blocks = l => l.filter(c => c.isNamed && !NOTE.test(c.type)), before = blocks(words.slice(0, first < 0 ? cut : Math.min(first, cut))), then = blocks(words.slice(first < 0 ? cut : first, cut)), other = blocks(words.slice(cut + 1));
    return t === 'guard_statement' ? {test: before, yes: [], no: other} : {test: before, yes: then, no: other};
  }
  const test = field(n, 'condition'), yes = field(n, 'consequence', 'body', 'if_true'), no = field(n, 'alternative', 'if_false'); let alt = no ? [inner(no)] : [];
  /* An elif stands beside the first block in Python and PHP, so what comes after it belongs to it. */
  if (/^(elif_clause|else_if_clause)$/.test(t) && n.parent) { const next = named(n.parent).filter(c => /^(elif_clause|else_if_clause|else_clause)$/.test(c.type) && c.startIndex > n.startIndex); alt = next; }
  else if (t === 'if_statement') { const all = kids.filter(c => /^(elif_clause|else_if_clause|else_clause)$/.test(c.type)); if (all.length) alt = all; }
  const out = {test: test ? [test] : [], yes: yes ? [yes] : [], no: alt}; return /^unless/.test(t) ? {test: out.test, yes: out.no, no: out.yes} : out;
}
const first = n => n.type === 'match_expression' && (field(n, 'value') || {}).text === SELECT;
/* The cases of a switch: [{labels, nodes, node}], and whether one of them takes all that is left. */
function casesOf(n) {
  const out = [], find = p => { for (const c of named(p)) if (CASE.test(c.type) || n.type === 'case' && c.type === 'else') out.push(c); else if (/body|block/.test(c.type) || c.type === 'compound_statement') find(c); }; find(n);
  if (first(n)) {
    const all = out.map(c => { const p = named(c)[0], w = field(p, 'condition'), t = w && tidy(w.text.replace(/\s&& \(\s*([^]*)\)$/, ', if $1')); return {c, t, whole: w && tidy(p.text.slice(0, w.startIndex - p.startIndex).replace(/\s*\bif\s*$/, '')) + ' = ' + t}; });
    return all.map(x => ({node: x.c, rest: !x.t, labels: [!x.t ? 'else' : all.filter(y => y.t === x.t).length > 1 ? x.whole : x.t], nodes: named(x.c).slice(1)}));
  }
  return out.map(c => {
    const kids = named(c), text = c.text, rest = /default|^else$/.test(c.type) || /^(default|else)\b/.test(text) || kids.some(k => /^(default_switch_label|default_keyword|discard)$/.test(k.type) || k.type === 'switch_label' && /^default/.test(k.text)) || /^(case\s+)?_\s*(=>|:|->)/.test(text);
    const label = k => /^(switch_label|case_switch_label|case_pattern|match_pattern|switch_pattern|when_condition|pattern|constant_pattern|match_condition_list|case_pattern_switch_label)$/.test(k.type) || field(c, 'value') && k.type !== 'block' && same(k, field(c, 'value')) && c.type !== 'match_arm' || same(k, field(c, 'pattern')) || same(k, field(c, 'communication')) || same(k, field(c, 'type')) || c.type === 'switch_expression_arm' && same(k, kids[0]) || /^(default_switch_label|default_keyword|discard)$/.test(k.type);
    const labels = kids.filter(label), nodes = kids.filter(k => !label(k)); return {node: c, rest, labels: rest ? ['else'] : labels.flatMap(l => l.text.replace(/^case\s+/, '').replace(/:$/, '').split(/\s*[,|]\s*(?![^(]*\))/)).map(tidy).filter(Boolean), nodes};
  });
}
const FALLS = /^(switch_case|switch_default|switch_block_statement_group|case_statement|default_statement)$/;
const wrap = n => /^(expression_statement|parenthesized_expression)$/.test(n.type) && named(n).length === 1 ? wrap(named(n)[0]) : n;

/* How a piece of code can end: does it go on to what follows, leave by break, or by continue. */
const DONE = {on: true, breaks: false, turns: false};
function ends(n) {
  n = wrap(n); const t = n.type;
  if (OUTS.test(t)) { const w = /^(jump_expression|control_transfer_statement)$/.test(t) ? n.text : ''; return {on: false, breaks: /^break/.test(w), turns: /^continue/.test(w)}; } if (BREAKS.test(t)) return {on: false, breaks: true, turns: false}; if (GOES.test(t)) return {on: false, breaks: false, turns: true};
  if (CALL.test(t)) return {...DONE, on: !STOPS.test(n.text)}; if (OWN.test(t)) return DONE;
  const any = l => ({on: l.some(e => e.on), breaks: l.some(e => e.breaks), turns: l.some(e => e.turns)});
  if (IF.test(t)) { const s = sides(n); return any([s.yes, s.no].map(row1)); } if (EITHER.test(t)) return DONE;
  if (CASES.test(t)) { const c = casesOf(n), l = c.map((x, i) => { let e = row1(x.nodes); for (let j = i; e.on && FALLS.test(c[j].node.type) && c[j + 1];) e = row1(c[++j].nodes); return e; }); const e = any(c.some(x => x.rest) || /^(match|when|switch)_expression$/.test(t) ? l : [...l, DONE]); return {on: e.on || e.breaks, breaks: false, turns: e.turns}; }
  if (isTry(n)) { const k = named(n), last = k.find(c => LAST.test(c.type)); if (last && !ends(last).on) return ends(last); const body = k.filter(c => !FAILS.test(c.type) && !LAST.test(c.type) && !/param|resource/.test(c.type)); return any([row1(body), ...k.filter(c => FAILS.test(c.type)).map(ends)]); }
  if (isLoop(n)) { const body = bodyOf(n), e = row1(body); return {...DONE, on: !(/^(loop_expression)$/.test(t) || /^while\s*\(?\s*(true|True|1)\b/.test(n.text) || /^for\s*(\(\s*;\s*;\s*\)\s*)?\{/.test(n.text)) || e.breaks}; }
  if (SEQ.test(t)) return row1(named(n)); return DONE;
}
const SEQ = /^(statement_block|block|statements|compound_statement|then|do|else|else_clause|control_structure_body|function_body|body_statement|begin|program|module|source_file|catch_clause|catch_block|except_clause|rescue|finally_clause|ensure|switch_case|switch_default|switch_block_statement_group|switch_section|switch_rule|expression_case|type_case|communication_case|default_case|case_clause|case_statement|default_statement|switch_entry|when_entry|when|unsafe_block|using_statement|with_statement|synchronized_statement|lock_statement|labeled_statement|translation_unit)$/;
/* One after the other: the first that does not go on ends the row. */
function row1(list) { const out = {...DONE}; for (const n of list) { const e = ends(n); out.breaks ||= e.breaks; out.turns ||= e.turns; if (!e.on) { out.on = false; return out; } } return out; }
const bodyOf = n => { const b = field(n, 'body'); if (b) return [b]; const k = named(n).filter(c => /^(statements|control_structure_body|block|compound_statement)$/.test(c.type) || /statement$/.test(c.type)); return k.slice(-1); };

/* The code that runs after `n`, up to the end of the function it is in: [spans, whether the end is reached]. */
function after(n) {
  const out = []; let cur = n, falls = false;
  for (;;) {
    const p = cur.parent; if (!p || OWN.test(cur.type)) return {spans: out, end: !!p};
    if (p.type === 'match_arm' && cur.type === 'match_pattern') { const b = named(p).filter(c => c.startIndex > cur.startIndex); out.push(...b.map(span)); const e = row1(b); if (!e.on) return {spans: out.concat(e.breaks || e.turns ? leaves(p) : []), end: false}; }
    if (isTry(p) && !(p.type === 'body_statement' && !FAILS.test(cur.type) && named(p).some(c => c.startIndex > cur.startIndex && !FAILS.test(c.type)))) { for (const c of named(p)) if (c.startIndex > cur.startIndex && (LAST.test(c.type) || /^(else_clause|else)$/.test(c.type) && !FAILS.test(cur.type))) { out.push(span(c)); if (!ends(c).on) return {spans: out, end: false}; } }
    else if (SEQ.test(p.type) && !IF.test(p.type) && !(CASE.test(cur.type))) { for (const c of named(p)) if (c.startIndex > cur.startIndex && !FAILS.test(c.type)) { const e = ends(c); out.push(span(c)); if (!e.on) return {spans: out.concat(e.breaks || e.turns ? leaves(c) : []), end: false}; } }
    cur = p;
  }
}
/* After the loop or switch that a break or continue belongs to. */
function leaves(n) { let p = n.parent; while (p && !OWN.test(p.type)) { if (isLoop(p) || CASES.test(p.type)) return after(p).spans; p = p.parent; } return []; }

/* What belongs to one answer: `own`, the code only for it, and `then`, where it goes on afterwards. */
function answer(when, n, nodes, more = {}) { const e = row1(nodes), a = e.on ? after(n) : {spans: e.breaks || e.turns ? leaves(n) : [], end: false}; return {when, own: nodes.map(span), then: a.spans, end: a.end, ...more}; }
function shape(n) {
  const at = {line: row(n), last: n.endPosition.row + 1, from: n.startIndex, to: n.endIndex};
  if (IF.test(n.type) || EITHER.test(n.type)) { const s = sides(n); if (!s.test.length) return null; const a = s.test[0].startIndex, b = s.test.at(-1).endIndex; return {type: 'decision', how: 'if', ...at, line: row(s.test[0]), text: tidy(cut(n, a, b)), answers: [answer('yes', n, s.yes), answer('no', n, s.no)]}; }
  if (n.type === 'let_declaration' && field(n, 'alternative')) { const no = field(n, 'alternative'); return {type: 'decision', how: 'if', ...at, text: tidy(cut(n, n.startIndex, no.startIndex).replace(/\s*else\s*$/, '')), answers: [answer('yes', n, []), answer('no', n, [no])]}; }
  if (CASES.test(n.type)) {
    const c = casesOf(n); if (!c.length) return null; const v = field(n, 'value', 'condition', 'subject', 'expr') || named(n).find(k => k.type === 'when_subject'), subject = v && !c.some(x => x.node.startIndex <= v.startIndex) ? v : n.type === 'switch_expression' && !CASE.test(named(n)[0].type) ? named(n)[0] : null, answers = [];
    c.forEach((x, i) => { let nodes = x.nodes, j = i; while (FALLS.test(c[j].node.type) && c[j + 1] && row1(c[j].nodes).on) nodes = nodes.concat(c[++j].nodes); const a = answer(x.labels[0] || 'else', n, nodes, {labels: x.labels}), e = row1(nodes); if (!e.on && e.breaks) { const r = after(n); a.then = r.spans; a.end = r.end; } answers.push(a); });
    if (!c.some(x => x.rest) && !/^(match_expression|select_statement)$/.test(n.type)) answers.push(answer('else', n, [], {labels: ['else']})); return {type: 'decision', how: 'cases', ...at, text: first(n) ? 'whichever comes first' : subject ? tidy(subject.text) : '', answers};
  }
  if (isTry(n)) {
    const k = named(n), fails = k.filter(c => FAILS.test(c.type)); if (!fails.length) return null; const body = k.filter(c => !FAILS.test(c.type) && !LAST.test(c.type) && !/param|resource/.test(c.type) && !/^else/.test(c.type)), other = k.filter(c => /^else/.test(c.type) && c.type !== 'else_clause' || c.type === 'else_clause'), list = body.length === 1 && SEQ.test(body[0].type) ? named(body[0]) : body, out = list.filter(c => OUTS.test(wrap(c).type)), w = answer('works', n, [...body, ...other]);
    const f = fails.map(c => answer('fails', n, [c])); return {type: 'decision', how: 'try', ...at, line: n.type === 'body_statement' ? row(fails[0]) : at.line, text: tidy((fails[0].text.match(/^[^{:\n]*/) || [''])[0]) || 'catch', answers: [{...w, own: [...other, ...out].map(span)}, {when: 'fails', own: f.flatMap(x => x.own), then: f.flatMap(x => x.then), end: f.some(x => x.end)}], tried: body.map(span)};
  }
  if (isLoop(n)) { const b = bodyOf(n), a = after(n), head = b[0] && b[0].startIndex > n.startIndex + 2 ? cut(n, n.startIndex, b[0].startIndex) : field(n, 'condition') ? 'while (' + tidy(field(n, 'condition').text) + ')' : n.text.split('\n')[0]; return {type: 'loop', how: 'loop', ...at, text: tidy(head.replace(/\s*(\{|:|do)?\s*$/, '')), answers: [{when: 'each', own: b.map(span), then: [], end: false}, {when: 'done', own: [], then: a.spans, end: a.end}]}; }
  if (n.type === 'go_statement') { let p = n.parent; while (p && !OWN.test(p.type)) p = p.parent; const all = (p || n).descendantsOfType('go_statement'), a = after(n); return {type: 'parallel', how: 'call', ...at, text: tidy(n.text.split('\n')[0]), answers: [{when: '', own: all.map(span), then: [], end: false}, {when: 'done', own: [], then: a.spans, end: a.end}]}; }
  if (CALL.test(n.type)) {
    const list = field(n, 'arguments') || named(n).at(-1), head = list && list.startIndex > n.startIndex ? cut(n, n.startIndex, list.startIndex) : (n.text.match(/^[^({]*/) || [''])[0], text = tidy(n.text.split('\n')[0]);
    if (ATONCE.test(n.text) && !/\n[^]*\(/.test(head)) {
      /* Work that was started before and is only waited for here belongs to it as well. */
      let p = n.parent; while (p && !OWN.test(p.type)) p = p.parent; const names = new Set((n.descendantsOfType(['identifier', 'simple_identifier']) || []).map(c => c.text)), started = !p ? [] : p.descendantsOfType(['variable_declarator', 'assignment', 'short_var_declaration', 'let_declaration', 'property_declaration']).filter(d => d.endIndex <= n.startIndex && names.has((d.text.match(/^(?:let|val|var|mut|\s)*([\w$]+)/) || [])[1])), a = after(n); return {type: 'parallel', how: 'call', ...at, text, answers: [{when: '', own: [span(n), ...started.map(span)], then: [], end: false}, {when: 'done', own: [], then: a.spans, end: a.end}]};
    }
    if (WAITS.test(head.replace(/\($/, '').trim())) { const a = after(n); return {type: 'wait', how: 'call', ...at, text, answers: [{when: '', own: list ? [span(list)] : [], then: a.spans, end: a.end}]}; } if (STOPS.test(n.text)) return {type: 'end', how: 'fails', ...at, text, answers: []}; return null;
  }
  if (OUTS.test(n.type) && !/^(break|continue|fallthrough)/.test(n.text)) return {type: 'end', how: /^(throw|raise|exit|die)/.test(n.text) ? 'fails' : 'return', ...at, text: tidy(n.text.split('\n')[0]), answers: []}; return null;
}
const cut = (n, a, b) => n.text.slice(a - n.startIndex, b - n.startIndex);

/* All places of logic in one function, in the order of the code. `range` is {startLine, endLine}. Null when the language cannot be read. */
function look(language, text, range) {
  const g = LANGUAGES[language] && LANGUAGES[language].grammar, parser = loaded.get(g); if (!parser) return null; const as = language === 'rust' && /\bselect(_biased)?\s*!/.test(text) ? opened(text) : null, tree = parser.parse(as ? as.text : text), out = []; if (!tree) return null;
  try {
    let whole = null; (function walk(n) { if (n.endPosition.row + 1 < range.startLine || row(n) > range.endLine) return; if (!whole && OWN.test(n.type) && row(n) >= range.startLine && n.endPosition.row + 1 <= range.endLine) whole = n; if (n.isNamed && row(n) >= range.startLine) { const s = shape(n); if (s && s.line <= range.endLine) out.push(s); } for (const c of n.namedChildren) if (c) walk(c); })(tree.rootNode);
    /* A function can end without a word for it: with its last line. */
    if (whole) { let b = field(whole, 'body') || named(whole).at(-1); while (b && SEQ.test(b.type) && named(b).length === 1 && SEQ.test(named(b)[0].type)) b = named(b)[0]; const l = b && (SEQ.test(b.type) ? named(b).at(-1) : b); if (l && ends(l).on && !out.some(s => s.type === 'end' && s.from === l.startIndex)) out.push({type: 'end', how: 'last', line: row(l), last: l.endPosition.row + 1, from: l.startIndex, to: l.endIndex, text: tidy(l.text.split('\n')[0]), answers: []}); }
  } finally { tree.delete(); }
  if (as) { const at = ([a, b]) => [as.back(a), b > a ? as.back(b - 1) + 1 : as.back(b)]; for (const s of out) { [s.from, s.to] = at([s.from, s.to]); if (s.tried) s.tried = s.tried.map(at); for (const a of s.answers) { a.own = a.own.map(at); a.then = a.then.map(at); } } }
  return out.sort((a, b) => a.from - b.from || b.to - a.to);
}

const inside = (spans, i) => spans.some(([a, b]) => i >= a && i < b);
/* Does this place in the code belong to the answer? To its own code, or to what follows when no other answer gets there as well.
   An answer without code of its own just goes on, so all that follows is its. Gives '', or why not. */
function belongs(s, a, i) {
  if (inside(a.own, i)) return ''; const other = s.answers.filter(b => b !== a);
  if (inside(a.then, i)) { if (!a.own.length || !other.some(b => inside(b.own, i) || inside(b.then, i))) return ''; return 'it happens whatever the answer is'; }
  if (s.tried && inside(s.tried, i)) return 'it is part of what is tried'; const b = other.find(b => inside(b.own, i) || inside(b.then, i)); return b ? `it happens when the answer is "${b.when || 'at once'}"` : i < s.from ? 'it comes before' : 'the code does not get there from here';
}
/* The answer that a step names, or why there is none. */
function answerOf(s, when) {
  const w = String(when === undefined || when === null ? '' : when).trim(), low = t => t.toLowerCase().replace(/^['"`]|['"`]$/g, ''), all = s.answers.map(a => (a.labels || [a.when]).join(', ')).map(t => `"${t || 'at once'}"`).join(', ');
  if (!w) { const a = s.type === 'loop' ? s.answers[0] : s.answers.find(a => !a.when); return a ? {a} : {no: `it needs "when": ${all}`}; } const yes = f => s.answers.filter(f), hit = yes(a => (a.labels || [a.when]).some(l => low(l) === low(w))), near = hit.length ? hit : yes(a => (a.labels || []).some(l => low(l.split(/[.:\\]+/).pop()) === low(w)) || a.labels && a.labels.join(', ') === w || /^(default|_)$/.test(w) && a.when === 'else' || !a.when && /^at once$/i.test(w));
  return near.length === 1 ? {a: near[0]} : {no: `"when" cannot be "${w.slice(0, 40)}". It can be: ${all}`};
}
module.exports = {TYPES, load, look, belongs, answerOf, inside};
