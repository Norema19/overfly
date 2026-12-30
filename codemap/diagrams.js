'use strict';
/* Drawn flows: one process, told in a few parts and steps, as a mask over the code. Each is a small file in .overfly/diagrams, built by an
   AI with the tools of mcp.js, or written by hand. A step is only drawn when the links of the map prove it: a call that was followed, a
   table or another system that is used, or a request that comes in. All else is refused, with the reason. Nothing of the project is run.
   A part can hold a flow of its own, which is another of these files: from an overview into the flows it is made of, and from those into the code. */
const fs = require('fs'), path = require('path'), S = require('./states.js'), Q = require('./sequences.js'), T = require('./timelines.js'), logic = require('./logic.js'), H = require('./hand.js');
const DIR = path.join('.overfly', 'diagrams'), LARGE = 300000, MOSTLEFT = 15, MOSTPARTS = 24, MOSTSTEPS = 60, LEVELS = 6, MOSTALL = 200;
/* What a part can be when it is not code of the project: something outside that the code uses, or something that sets the code off. */
const OUT = ['database', 'cache', 'queue', 'files', 'request', 'email'], ENTER = ['person', 'endpoint', 'command', 'schedule', 'event', 'screen', 'record'], KINDS = [...OUT, ...ENTER, ...logic.TYPES];
/* Links that say one piece of code sets off another. Only naming something, such as a type, does not. */
const LEADS = new Set(['calls', 'asks', 'sends', 'fires', 'next', 'readies']), DEEP = 5, HOME = DIR.split(path.sep).join('/');

const RULES = `A flow shows one process of a project as a few parts and the steps between them. Each part leads to its real code on the map, and each step
to the line that does it. A step that the code does not prove is refused and not drawn. Never rename or bend a step only to get it accepted:
leave it out, and tell the user what is missing and why.

title   What happens, in one short sentence.
about   One or two sentences more. May be left out.
areas   The columns, from left to right. May be left out.
parts   Three to nine read best. "id" is a short word for the steps, "name" is for people, "say" is one line on what it does here.
        "code" is where it lives: a file or folder ("src/load.ts"), something in a file ("src/load.ts#fetchWebsite",
        "Cart.java#Cart.add") or a table ("table orders", or "table orders in shop/schema.sql" when there are two). A list puts several pieces of code in one part. No piece of code can be in two parts.
        "kind" without "code" is for what is not code of this project:
        used by the code: ${OUT.join(', ')}. With "system" when there are several, such as "Kafka";
        setting the code off: ${ENTER.join(', ')}. A step from such a part to code is a request that comes in, a command, and so on.
        A person is proven where the code takes in what they do: a button, a form, a key, a question or command in a terminal. That is often a
        piece of the window, so give that a part of its own. A web address alone does not say that it is a person.
        "flow" is the name of another flow, which you see when you zoom into this part. Its code is then the code of that flow, so "code" can be
        left out. Give "code" as well when the part is more than that flow, such as the folder of a service. Code that two such
        flows have belongs to the one in which it does something, and not to one that only leads to it. When both do something with it, it
        counts for neither.
        What the code decides can be a part too. Its "code" is one function, its "line" the line in it, and that function may also belong to
        another part. Use them where the process really splits, not for every "if":
        decision  an if, a switch or a try. Name it as a short question that fits the condition in the code, so that "yes" is when that is true.
                  When the code asks the opposite, as in "if (!website)", and "Website known?" reads better, add "opposite": true.
        loop      something that is repeated            parallel  things that are done at the same time
        wait      a pause, a timer, waiting for work     end       where it stops: a return, an error, or the last line
        outcome   a value that only one answer gives, such as "passed" here and "failed" there, when the function goes on or ends the same way
                  for both. "value" is a word of that line, needed when the line has several. Steps can lead on from it.
steps   In the order in which they happen. "say" is what happens, in a few words. What proves a step:
        - from code to code: a call that Overfly followed, at once or over functions in between. Building an object or a record is no
          proof, unless its constructor goes on to do something. A best guess from the name alone is no proof either.
          What an interface promises leads on to the code that carries it out, when there is only one
        - from code to a table or a system: a place where the code uses it
        - from a table, file, cache or queue to code: that this code reads what was kept there. This is how work that was put aside is picked up
        - from a person to code: the line that takes in what they do. Back to a person: the answer, or a line that asks them to do something
        - from an endpoint, command, schedule and so on to code: that this code answers to it
        - back to a part that asked before: its answer. Say "answer": true when the code has other links that way as well
        - from a part to itself: a function inside the part that it calls, named in "code" of the step
        - to a decision, loop, parallel, wait or end: from the part whose code holds it, or that calls the function it is in, and from
          another one of these before it in the same function
        - to a wait, from the code that ends it: a message that is sent to the line that waits. Name that line in "at" and "line"
        - back to a loop: from what comes last in it, when the loop then starts again. Show it, so that people see that it goes round
        - from one of these: only what runs then. Such a step has "when": "yes" or "no", the value of a case or "else", "works" or "fails" for
          a try, "each" or "done" for a loop, and needs a "say" only when there is more to tell. A parallel has none for what it does at once, and "done" for what comes after. Back to a part
          that asked before, it is the answer that is given there, such as an error
        "at" (the function that makes the call) and "line" say which place is meant. They are needed when several places could prove the
        step. Overfly can tell that a line leads there, not that your words fit it. So read the line, and take the one that does what
        "say" says.
        "later": true is for what happens at another time than the steps before it, such as a second request days later. It is refused when the
        code of an earlier step leads there by itself.

An overview of a whole system is a flow whose parts hold flows. Make the flows inside first, each good on its own, and then the overview, with
three to seven parts. Its steps are proven by the same lines of code as the steps inside. When a step leads out of a part with a flow, show that
in the flow inside as well.
left_out  What the code does as well, but the flow does not show: a row that is written, a message, a request, or another way to one of the
        steps. Overfly looks for these from the code of the steps and names them. For each, add a step, or say why it is not shown:
        {"what": "src/orders.ts#place > saveDiscount", "why": "Only for orders with a coupon, and this is about one without"}.
        "what" is the name that Overfly gave, or a list of such names with one reason. The reason is shown to people next to the flow, so give
        the real one. When the user's description names it, it belongs in the flow.`;
const GUIDE = `How to draw a flow for Overfly

The best way is to let your AI build it with the tools of Overfly, which only take what is in the code:

  claude mcp add overfly -- overfly --mcp        for Claude Code, in the folder of the project
  or run "overfly --mcp <folder>" as a local (stdio) MCP server in any other AI tool

Then describe the process to it. By hand, a flow is a JSON file in the project: ${HOME}/<name>.json

{
  "title": "An order is placed",
  "about": "What happens between the request and the row in the database.",
  "areas": ["Outside", "Server", "Storage"],
  "parts": [
    {"id": "web",    "name": "Web request", "say": "Brings the cart", "area": "Outside", "kind": "endpoint"},
    {"id": "orders", "name": "Order desk",  "say": "Checks the cart and keeps the order", "area": "Server",
     "code": ["orders/OrderController.java#OrderController.place", "orders/OrderService.java"]},
    {"id": "db",     "name": "Database",    "say": "Keeps all orders", "area": "Storage", "kind": "database", "code": "table orders"}
  ],
  "steps": [
    {"from": "web",    "to": "orders", "say": "Sends the order"},
    {"from": "orders", "to": "db",     "say": "Adds one row"},
    {"from": "orders", "to": "web",    "say": "Gives back the number of the order"}
  ]
}

An overview is the same kind of file, with parts that open into other flows:
  {"id": "order", "name": "Placing an order", "say": "From the cart to the row", "flow": "<name of the other file, without .json>"}

${RULES}

States

What an order or a job goes through is a file of its own kind, in the same folder:

{
  "type": "states",
  "title": "The life of an order",
  "of": "src/order.ts#OrderStatus",
  "states": [{"id": "open", "name": "Open", "say": "Waits for the money", "code": "OPEN"}, {"id": "paid", "name": "Paid", "code": "PAID"}],
  "changes": [{"from": "start", "to": "open", "say": "The order is placed"}, {"from": "open", "to": "paid", "say": "The payment comes in"}]
}

${S.RULES}

Sequences

Who calls whom, in the order in which it happens, is a file of its own kind as well:

{
  "type": "sequence",
  "title": "An order is placed",
  "who": [{"id": "web", "name": "Browser", "kind": "endpoint"}, {"id": "desk", "name": "Order desk", "code": "orders/OrderController.java"}, {"id": "db", "name": "Database", "code": "table orders"}],
  "messages": [{"from": "web", "to": "desk", "say": "Sends the cart"}, {"from": "desk", "to": "db", "say": "Adds one row"}, {"from": "desk", "to": "web", "say": "The number of the order", "answer": true}]
}

${Q.RULES}

Timelines

When something happened to the code, with a commit or a tag of the project behind each event, is a file of its own kind too:

{
  "type": "timeline",
  "title": "How paying by card came in",
  "lanes": ["Releases", "Payments"],
  "events": [{"name": "First card payment", "say": "Only for new customers", "lane": "Payments", "commit": "3f2a91c"}, {"name": "Version 2", "lane": "Releases", "tag": "v2.0.0"}]
}

${T.RULES}

Then run: overfly <folder> --check-diagrams
It says for each step the line of code that proves it, or why it is refused. The exit code is 1 when something has to be repaired.
To see it: overfly <folder> --diagram "An order is placed"
`;

const text = (v, most = 400) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '';
const many = v => v === undefined || v === null || v === '' ? [] : Array.isArray(v) ? v : [v];

/* Everything in the map that a drawing can name, and the links between them. */
function finder(data) {
  const byId = new Map(data.nodes.map(n => [n.id, n])), kids = new Map(), byName = new Map(), out = new Map(), named = new Map(), tables = new Map(), enters = new Map(), lines = l => [...new Set(l.filter(Boolean))].sort((a, b) => a - b);
  for (const n of data.nodes) { if (n.parent) { if (!kids.has(n.parent)) kids.set(n.parent, []); kids.get(n.parent).push(n.id); } if (/block|docs|project/.test(n.kind)) continue; for (const s of new Set([n.name, n.id.split('#')[1]])) if (s) { if (!byName.has(s)) byName.set(s, []); byName.get(s).push(n); } }
  const put = (from, l) => { if (!out.has(from)) out.set(from, []); out.get(from).push(l); };
  for (const e of data.edges) if (LEADS.has(e.kind) && e.change !== 'removed') put(e.from, {to: e.to, kind: e.kind, lines: lines((e.sites || []).map(s => s.line)), sure: e.confidence === 'resolved', ...(e.kind === 'readies' ? {op: 'first runs'} : {}), ...((e.sites || []).some(s => s.toLine) ? {toLine: e.sites.find(s => s.toLine).toLine, into: e.sites.map(s => [s.line, s.toLine || 0])} : {}), ...((e.sites || []).some(s => s.table) && e.sites.every(s => s.table) ? {table: e.sites[0].label} : {})}); else if (e.kind === 'references' && e.change !== 'removed') { if (!named.has(e.from)) named.set(e.from, []); named.get(e.from).push({to: e.to, lines: lines((e.sites || []).map(s => s.line))}); }
  /* What runs before a handler goes on to that handler. This stands apart: which handler comes next depends on the request, so no longer way goes over it. */
  const ahead = new Map(), prepLine = n => { const l = (data.sources && data.sources[n.path] || '').split('\n').slice(n.range.startLine - 1, n.range.endLine), i = l.findIndex(s => /^\s*@.*\b(ModelAttribute|InitBinder)\b/.test(s)); return n.range.startLine + Math.max(0, i); };
  for (const e of data.edges) if (e.kind === 'readies' && e.change !== 'removed' && byId.get(e.to)) ahead.set(e.to, [...ahead.get(e.to) || [], {to: e.from, kind: 'next', op: 'runs before', lines: [prepLine(byId.get(e.to))], sure: e.confidence === 'resolved'}]);
  const stored = data.model ? data.model.stored : [];
  for (const e of stored) for (const s of new Set([e.name, e.table, e.asName])) if (s && !(tables.get(s.toLowerCase()) || []).includes(e)) tables.set(s.toLowerCase(), [...tables.get(s.toLowerCase()) || [], e]);
  /* Two parts of a project can each have a table of the same name. Then the file says which is meant. */
  const tableRef = e => { const name = e.table || e.name, twins = tables.get(name.toLowerCase()) || []; return 'table ' + name + (twins.length > 1 ? ' in ' + (twins.filter(t => t.path === e.path).length > 1 ? e.path + ':' + e.line : e.path || e.id) : ''); };
  const nameOf = new Map((data.systems || []).map(y => [y.id, y.name])), touches = data.touches || [], spots = new Map(), systems = new Map(), spot = (node, key, l) => { const k = node + '\0' + key; if (!spots.has(k)) spots.set(k, []); spots.get(k).push(...l || []); };
  for (const t of touches) if (t.ent) spot(t.node, t.ent, t.lines);
  for (const e of stored) for (const [id, op] of e.uses || []) put(id, {to: 'table ' + e.id, kind: 'table', op: op || 'uses', lines: lines(spots.get(id + '\0' + e.id) || []), sure: true});
  /* What is outside: used by the code, or setting it off. */
  for (const t of touches) { const system = nameOf.get(t.system) || t.system || t.type; if (OUT.includes(t.type)) put(t.node, {to: 'kind ' + t.type + ' ' + system, kind: 'system', op: t.op || 'uses', lines: lines(t.lines || []), sure: !t.guess, detail: t.detail || ''}); else if (ENTER.includes(t.type)) { if (!enters.has(t.node)) enters.set(t.node, []); enters.get(t.node).push({type: t.type, system, detail: t.detail || '', line: t.lines && t.lines[0], sure: !t.guess}); } else continue; if (!systems.has(t.type)) systems.set(t.type, new Set()); systems.get(t.type).add(system); }
  /* Making an object, or filling in a record, is no step by itself: only when the code that sets it up goes on to do something. */
  const makes = new Map(), SETUP = /^(constructor|__init__|__post_init__|__new__|__construct|initialize|init|render)$/, above = new Map(); for (const e of data.edges) if (e.kind === 'extends' && e.confidence === 'resolved') { if (!above.has(e.from)) above.set(e.from, []); above.get(e.from).push(e.to); }
  const made = id => {
    if (makes.has(id)) return makes.get(id); const n = byId.get(id); if (!n || !/^(class|enum|interface|struct|type|record)$/.test(n.kind)) { makes.set(id, null); return null; } const own = (kids.get(id) || []).map(k => byId.get(k)), r = {by: [], idle: true}; makes.set(id, r);
    r.by = own.filter(k => SETUP.test(k.name) || k.name === n.name && /function|method/.test(k.kind)).map(k => k.id); if (!r.by.length) for (const b of above.get(id) || []) { const m = made(b); if (m) r.by.push(...m.by); }
    r.idle = !r.by.some(k => (out.get(k) || []).some(l => l.sure && l.to !== id && !(l.kind === 'calls' && (made(l.to) || {}).idle))); return r;
  };
  for (const l of [...out.values()].flat()) if (l.kind === 'calls') { const m = made(l.to); if (m) { l.op = 'builds'; l.idle = m.idle; l.by = m.by; } }
  /* What an interface promises is done by the one that carries it out. With several, it depends on the object, so none is certain. */
  const TESTS = /(^|[\/_.-])(tests?|specs?|mocks?|fakes?|stubs?|__\w+__)([\/_.-]|$)/i, doers = new Map(), does = (id, d) => { if (TESTS.test((byId.get(d.id) || {path: 'test'}).path)) return; if (!doers.has(id)) doers.set(id, []); doers.get(id).push(d); };
  for (const n of data.nodes) { for (const id of n.keeps || []) does(id, {id: n.id}); for (const d of n.filledBy || []) does(n.id, d); }
  for (const [id, list] of doers) for (const d of list) put(id, {to: d.id, kind: 'calls', op: 'runs', lines: [], sure: list.length === 1, many: list.length, ...(d.start ? {span: [d.start, d.end]} : {})});
  const read = new Map(), all = id => { const s = [id]; for (let i = 0; i < s.length; i++) s.push(...kids.get(s[i]) || []); return s; };
  /* The names nearest to one that is not there: same last word first, then those that hold it. */
  const near = ref => { const file = ref.split('#')[0], last = ref.split(/[#/.]/).filter(Boolean).pop() || ref, low = last.toLowerCase(), hit = []; for (const [s, l] of byName) { const a = s.toLowerCase(), v = a === low ? 0 : low.length > 3 && (a.includes(low) || a.length > 3 && low.includes(a)) ? 1 + Math.abs(a.length - low.length) / 20 : 9; if (v < 3) for (const n of l) if (!/#L\d+/.test(n.id)) hit.push([v - (n.path === file ? 2 : 0), n.id]); } return [...new Map(hit.sort((a, b) => a[0] - b[0] || a[1].length - b[1].length).map(h => [h[1], 1])).keys()].slice(0, 3); };
  function find(ref) {
    const t = ref.match(/^table[ :]\s*(.+)$/i); if (t) { const [, name, where] = t[1].match(/^(.*?)(?:\s+in\s+(\S+))?$/), low = name.toLowerCase(), hits = (tables.get(low) || []).filter(e => !where || (e.path || e.id) === where || e.path + ':' + e.line === where), e = hits[0] || !where && stored.find(e => e.id === name); if (hits.length > 1) return {no: `"${ref}" can be ${hits.length} tables: ${hits.map(tableRef).join(', ')}`}; return e ? {id: 'table ' + e.id, table: e} : {no: `there is no table "${name}"${where ? ' in ' + where : ''}${tables.size ? '. Tables: ' + stored.slice(0, 12).map(e => tableRef(e).slice(6)).join(', ') + (stored.length > 12 ? ' and more' : '') : ' in this project'}`}; }
    const id = ref.replace(/^\.\//, '').replace(/\/$/, ''), n = byId.get(id); if (n && id !== '.') return {id: n.id};
    /* The end of a path will do, as long as it says which one. */
    const [file, name] = id.split('#'), ends = data.nodes.filter(n => name ? n.id.endsWith('#' + name) && ('/' + n.path).endsWith('/' + file) : /\//.test(id) && n.id === n.path && ('/' + n.path).endsWith('/' + id)), named = ends.length ? ends : id.includes('#') || id.includes('/') ? [] : byName.get(id) || [];
    if (named.length === 1) return {id: named[0].id}; if (named.length) return {no: `"${ref}" can be ${named.length} things: ${named.slice(0, 4).map(n => n.id).join(', ')}${named.length > 4 ? ' and more' : ''}`};
    const like = near(id); return {no: `"${ref}" is not in the code${like.length ? '. Did you mean ' + like.join(' or ') + '?' : ''}`};
  }
  /* The logic of one function: its decisions, loops and so on. Null when that cannot be read. */
  const known = new Map(), logicOf = id => { if (!known.has(id)) { const n = byId.get(id), t = n && n.range && data.sources && data.sources[n.path]; known.set(id, t ? logic.look(n.language, t, n.range) : null); } return known.get(id); };
  /* Where a person sets code off, by the function that takes it in: a button, a form, a question in a terminal. Read when it is asked for. */
  const deeds = new Map(), byFile = new Map(), deedsOf = id => {
    const n = byId.get(id); if (!n || !n.range || !data.sources || !data.sources[n.path]) return []; if (!byFile.size) for (const m of data.nodes) if (m.range) { if (!byFile.has(m.path)) byFile.set(m.path, []); byFile.get(m.path).push(m); }
    if (!deeds.has(n.path)) { const by = new Map(), here = byFile.get(n.path).filter(m => !/#L\d+/.test(m.id)).sort((a, b) => (a.range.endLine - a.range.startLine) - (b.range.endLine - b.range.startLine)); for (const a of logic.acts((here.find(m => m.language) || n).language, data.sources[n.path])) { const m = here.find(m => m.range.startLine <= a.line && m.range.endLine >= a.line); if (m) { if (!by.has(m.id)) by.set(m.id, []); by.get(m.id).push({type: 'person', system: '', detail: a.does + (a.what ? ' ' + a.what : ''), line: a.line, sure: true}); } } deeds.set(n.path, by); }
    return [...deeds.get(n.path).get(id) || [], ...(enters.get(id) || []).filter(e => /^(command|screen)$/.test(e.type)).map(e => ({...e, type: 'person', detail: `${e.type} ${e.detail}`.trim()}))];
  }, sets1 = (kind, ids) => [...ids].flatMap(id => (kind === 'person' ? deedsOf(id) : enters.get(id) || []).filter(e => e.type === kind && e.sure).map(e => [id, e]));
  /* All code that a piece of code sets off, near or far. */
  const flows1 = new Map(), leadsTo = id => { if (!flows1.has(id)) { const seen = new Set(byId.has(id) ? all(id) : [id]); for (const x of seen) for (const l of out.get(x) || []) if (l.sure && !l.idle) for (const y of [l.to, ...l.by || []]) if (!seen.has(y) && byId.has(y)) for (const z of /function|method|component/.test(byId.get(y).kind) ? all(y) : [y]) seen.add(z); flows1.set(id, seen); } return flows1.get(id); };
  return {deedsOf, comesIn: sets1, leadsTo, byId, out, ahead, tableRef, named, enters, systems, all, find, near, stored, touches, logicOf, sources: data.sources || {}, text: (id, line) => { const n = byId.get(id), t = n && data.sources && data.sources[n.path]; if (!t || !line) return ''; if (!read.has(n.path)) read.set(n.path, t.split('\n')); return (read.get(n.path)[line - 1] || '').trim().slice(0, 300); }};
}

/* How one part reaches another in the code: the shortest ways over links that are certain, from anything in the first to anything in the
   second, best first. `at` and `line` say where it has to start, `goal` where it should end if it can. With `any`, best guesses count too; with `all`,
   longer ways are told as well, after the short ones. */
function waysTo(F, S, T, {at, line, goal, any, all, only} = {}) {
  const by = new Map(), found = [], first = at ? F.all(at).filter(id => S.has(id)) : [...S], seen = new Set(at ? first : S), key = (id, span) => span ? id + '\0' + span : id; let row = first.map(id => ({id, key: id}));
  for (let deep = 0; deep < DEEP && row.length; deep++) {
    const next = [], hits = [], on = (x, l, to) => { const k = key(to, l.span); if (seen.has(k) || !F.byId.has(to)) return; seen.add(k); by.set(k, {x, l}); next.push({id: to, key: k, span: l.span}); };
    for (const x of row) for (const l of F.out.get(x.id) || []) {
      if (!l.sure && !any || !deep && line && !l.lines.includes(line) || !deep && only && !only(x.id, l) || x.span && !l.lines.some(n => n >= x.span[0] && n <= x.span[1])) continue; if (l.idle) continue;
      const to = T.has(l.to) ? l.to : (l.by || []).find(x => T.has(x)); if (to) { hits.push({v: (l.sure ? 0 : 1) + (/#L\d+$/.test(x.id) ? .5 : 0) - (goal === l.to ? 2 : 0), x, l}); continue; }
      on(x, l, l.to); for (const y of l.by || []) on(x, l, y);
    }
    if (!deep && !hits.length) for (const x of row) for (const l of F.ahead.get(x.id) || []) if ((l.sure || any) && T.has(l.to) && (!line || l.lines.includes(line)) && (!only || only(x.id, l))) hits.push({v: goal === l.to ? 0 : 2, x, l});
    found.push(...hits.sort((a, b) => a.v - b.v).map(best => { const steps = [{id: best.x.id, l: best.l}]; for (let x = best.x; by.has(x.key);) { const b = by.get(x.key); steps.unshift({id: b.x.id, l: b.l}); x = b.x; } return steps; })); if (found.length && !all) break; row = next;
  }
  return found;
}
const wayTo = (F, S, T, o) => waysTo(F, S, T, o)[0] || null;
const spotOf = (F, id, line) => { const n = F.byId.get(id); return (n ? n.path : id) + (line ? ':' + line : ''); }, nameIt = id => /^table /.test(id) ? 'table ' + id.split(':').pop() : /^kind /.test(id) ? id.split(' ').slice(2).join(' ') : id;
const bare = id => nameIt(id).split('#').pop(), calls = l => /^(calls|next)$/.test(l.op || l.kind) ? 'calls' : l.op || l.kind;
/* Why a step was refused: what is there instead, so that it can be looked at again. A line that was pointed at is looked at first. */
function whyNot(F, S, T, o = {}) {
  const from = o.at ? F.all(o.at).filter(id => S.has(id)) : [...S], here = l => !o.line || l.lines.includes(o.line), to = l => T.has(l.to) || (l.by || []).some(x => T.has(x));
  const g = wayTo(F, S, T, {...o, any: true}), hop = g && g.find(x => !x.l.sure); if (hop && hop.l.many > 1) return `${bare(hop.id)} is a promise that ${hop.l.many} pieces of code carry out, and which one runs depends on the object. So no step into it can be proven, also not when a part names one of them. Let this step end at ${bare(hop.id)}, and let a next step start at the one that this process uses, or leave the step out`; if (hop) { const l = hop === g[0] && o.line || hop.l.lines[0]; return `at ${spotOf(F, hop.id, l)} there is a call that looks like ${bare(hop.l.to)}, but that is only a best guess from the name alone, so it is no proof`; }
  for (const id of from) for (const l of F.out.get(id) || []) if (l.idle && here(l) && to(l)) return `${spotOf(F, id, o.line || l.lines[0])} only builds a ${bare(l.to)}. That sets nothing off, so it does not prove a step. Look for the line that does something with it`;
  for (const id of from) for (const l of F.named.get(id) || []) if (T.has(l.to) && here(l)) return `the code only names it, at ${spotOf(F, id, o.line || l.lines[0])}, and no call was found there`;
  if (o.at || o.line) {
    const w = wayTo(F, S, T), near = from.flatMap(id => (F.out.get(id) || []).filter(l => o.line && here(l)).map(l => bare(l.to)))[0];
    return `nothing ${o.line ? 'on line ' + o.line : 'in ' + bare(o.at)} leads to it${near ? `. That line goes to ${near}` : ''}${w ? `. The two parts do meet at ${spotOf(F, w[0].id, w[0].l.lines[0])}, which ${calls(w[0].l)} ${bare(w[0].l.to)}. Read it first: it proves this step only when that is what the step says` : ''}`; }
  const back = wayTo(F, T, S); return 'no link in the code leads from the one to the other' + (back ? `. The other way round there is one, at ${spotOf(F, back[0].id, back[0].l.lines[0])}` : '');
}
/* The different places that could be meant by a step that does not say which one. Of two ways to the same thing the shortest is told. */
const places = ways => [...new Map([...ways].reverse().map(w => [w[0].id + '\0' + w[w.length - 1].l.to + '\0' + (w[w.length - 1].l.op || ''), w])).values()].reverse();

/* The numbers of steps, for people. */
const stepsNo = l => (l.length > 1 ? 'steps ' : 'step ') + l.map(i => i + 1).join(', ').replace(/, (\d+)$/, ' and $1');
/* One drawing, looked up in the code. `more` gives the other drawings by their names, for the parts that hold one. `steps` are the steps that are proven, `refused` the others. `problems` have to be repaired, `notes`
   are to look at again. With `choose`, a step that several places could prove is refused until it says which one. */
/* The functions that do something in a flow, or in one of the flows inside it: not those that a step only leads to. */
const actsOf = (f, more, deep = 0) => new Set([...many(f.steps).flatMap(s => s.at ? [s.at, ...s.via || []] : []), ...many(f.parts).flatMap(q => q.logic ? [q.logic.at] : q.flow && more && deep < LEVELS ? [...actsOf(more(q.flow), more, deep + 1)] : [])]);
/* The code of the parts that a step goes on from, in a flow and in the flows inside it. */
const leadsOn = (F, f, more, deep = 0) => new Set(many(f.parts).flatMap(q => q.flow && more && deep < LEVELS ? [...leadsOn(F, more(q.flow), more, deep + 1)] : many(f.steps).some(s => s.from === q.id && s.to !== q.id && s.how !== 'answer') ? many(q.ids).flatMap(F.all) : []));
function check(d, data, F = finder(data), {choose = false, more = null, root = ''} = {}) {
  if (d.type === 'states') return S.check(d, data, F); if (d.type === 'sequence') return Q.check(d, data, F, {choose, more}, check); if (d.type === 'timeline') return T.check(d, data, F, root); if (d.type === 'sketch' || d.proven === false) return {title: text(d.title, 120) || 'Sketch without a name', about: '', areas: [], parts: [], steps: [], refused: [], problems: ['this is a sketch, which no code proves, so it cannot stand among the flows. Sketches are in .overfly/sketches'], notes: []}; if (d.type !== undefined && d.type !== 'flow') return {title: text(d.title, 120) || 'Drawing without a name', about: '', areas: [], parts: [], steps: [], refused: [], problems: [`it has the type "${text(String(d.type), 40)}". There are flows, without a type, "sequence", "states" and "timeline"`], notes: []};
  const problems = [], notes = [], bad = s => problems.push(s), out = {title: text(d.title, 120), about: text(d.about), areas: many(d.areas).map(a => text(a, 40)).filter(Boolean), parts: [], steps: [], refused: [], problems, notes, acts: new Set()};
  if (!out.title) { bad('it has no "title"'); out.title = 'Flow without a name'; } if (!Array.isArray(d.parts) || !d.parts.length) { bad('it has no "parts"'); return out; } if (!Array.isArray(d.steps) || !d.steps.length) bad('it has no "steps"');
  if (d.parts.length > MOSTPARTS) bad(`it has ${d.parts.length} parts; more than ${MOSTPARTS} cannot be read`); if (many(d.steps).length > MOSTSTEPS) bad(`it has ${d.steps.length} steps; more than ${MOSTSTEPS} cannot be read`); const parts = new Map(), taken = new Map(), sets = new Map(), within = new Map(); let deep = 0, all = d.parts.length;
  for (const [i, p] of d.parts.slice(0, MOSTPARTS).entries()) {
    if (!p || typeof p !== 'object') { bad(`part ${i + 1} is not an object`); continue; } const id = text(p.id, 60) || text(p.name, 60), name = text(p.name, 60) || id, own = `part "${id || i + 1}"`; if (!id) { bad(own + ' has no "id"'); continue; } if (parts.has(id)) { bad(`two parts have the id "${id}"`); continue; }
    const q = {id, name, say: text(p.say, 200), area: text(p.area, 40), kind: text(p.kind, 20), system: text(p.system, 120), ids: [], tables: [], gone: []}; if (p.flow) q.flow = text(p.flow, 60); if (q.kind && !KINDS.includes(q.kind)) { bad(`${own} has the kind "${q.kind}". Kinds: ${KINDS.join(', ')}`); q.kind = ''; }
    if (logic.TYPES.includes(q.kind)) { place(F, p, q, own, bad, notes); if (q.area && !out.areas.includes(q.area)) out.areas.push(q.area); parts.set(id, q); out.parts.push(q); sets.set(id, new Set()); continue; }
    const refs = many(p.code).filter(r => typeof r === 'string' && r.trim()).map(r => r.trim()); if (q.kind === 'person') { if (refs.length || q.flow) bad(`${own} is a person, and a person has no code. Give the code that takes in what they do a part of its own`); if (q.area && !out.areas.includes(q.area)) out.areas.push(q.area); parts.set(id, q); out.parts.push(q); sets.set(id, new Set(['kind person'])); continue; } if (q.flow) q.given = refs.length > 0; if (!refs.length && !q.flow) {
      const there = [...F.systems.get(q.kind) || []]; if (!q.kind) bad(own + ' needs "code", or a "kind" when it is not code of this project'); else if (!there.length) bad(`${own}: no ${q.kind} was found in the code of this project`);
      else if (q.system && !there.includes(q.system)) { bad(`${own}: there is no ${q.kind} "${q.system}". There ${there.length === 1 ? 'is' : 'are'}: ${there.join(', ')}${[...F.enters].some(([, l]) => l.some(e => e.type === q.kind && e.detail === q.system)) ? `. "${q.system}" is one of the ${there.join(', ')}: put that in the "name" of the part, and leave "system" out` : ''}`); q.gone.push(q.system); } else if (!q.system && there.length > 1) bad(`${own} needs a "system", because the code has more than one ${q.kind}: ${there.join(', ')}`); else q.system = q.system || there[0]; }
    for (const r of refs) { const f = F.find(r); if (f.no) { bad(`${own}: ${f.no}`); q.gone.push(r); continue; }
      const inside = f.table ? [f.id] : F.all(f.id), clash = inside.find(x => taken.has(x)); if (clash) { bad(`${own}: ${r} is already in part "${taken.get(clash)}"`); continue; } for (const x of inside) taken.set(x, id);
      q.ids.push(f.id); if (f.table) { const e = f.table; q.tables.push({id: f.id, ref: F.tableRef(e), name: e.table || e.name, path: e.path || '', line: e.line || 0, end: e.end || e.line || 0, fields: (e.fields || []).length}); } }
    if (q.area && !out.areas.includes(q.area)) out.areas.push(q.area); parts.set(id, q); out.parts.push(q); sets.set(id, new Set(q.ids.length || q.gone.length || !q.system ? q.ids.flatMap(x => /^table /.test(x) ? [x] : F.all(x)) : ['kind ' + q.kind + ' ' + q.system]));
  }
  /* A part that holds a flow: its code is what the parts of that flow are, as far as no other part has it. */
  const share = new Map(); for (const q of out.parts) if (q.flow) {
    const own = `part "${q.id}"`, f = more ? more(q.flow) : {no: 'other flows cannot be looked up here'}; if (f.no) { bad(`${own}: ${f.no}`); continue; } if (f.type === 'timeline') { bad(`${own}: "${q.flow}" is a timeline, and a part of a flow cannot open into one`); continue; } within.set(q.id, f); deep = Math.max(deep, f.deep || 1); all += f.all || f.parts.length; q.holds = {title: f.title, parts: f.parts.length, steps: f.steps.length, deep: f.deep || 1};
    if (f.problems.length) bad(`${own}: the flow in it, "${q.flow}", has ${f.problems.length} thing${f.problems.length > 1 ? 's' : ''} to repair first`);
    const ids = [...new Set(f.parts.flatMap(x => x.ids))].filter(id => F.byId.has(id)), codes = new Set(ids.flatMap(F.all)); if (q.given) { const S = sets.get(q.id); if (S.size && ![...codes].some(id => S.has(id))) bad(`${own}: nothing of the flow "${q.flow}" is in the code of this part`); }
    else { q.ids = ids; sets.set(q.id, codes); for (const id of codes) share.set(id, [...share.get(id) || [], q.id]); }
  }
  /* What two of them have belongs to the one in which it does something. The other only leads to it. When it does nothing by itself in either, it
     belongs to the one that goes on from the part it is in. */
  const doing = new Map(), acts = x => { if (!doing.has(x)) doing.set(x, actsOf(within.get(x), more)); return doing.get(x); }, going = new Map(), goes = x => { if (!going.has(x)) going.set(x, leadsOn(F, within.get(x), more)); return going.get(x); }, ofOne = id => { const l = share.get(id); if (l.length < 2) return l[0]; const does = l.filter(x => acts(x).has(id)); if (does.length) return does.length === 1 ? does[0] : null; const on = l.filter(x => goes(x).has(id)); return on.length === 1 ? on[0] : null; };
  for (const q of out.parts) if (q.flow && !q.given && within.has(q.id)) { const S = new Set([...sets.get(q.id)].filter(id => ofOne(id) === q.id && !taken.has(id))); sets.set(q.id, S); q.ids = q.ids.filter(id => F.all(id).some(x => S.has(x))); if (!S.size) bad(`part "${q.id}": all code of the flow "${q.flow}" is in other parts as well, so it is no part of its own`); }
  for (const q of out.parts) if (q.flow && !q.given) for (const id of sets.get(q.id)) taken.set(id, q.id);
  out.deep = deep + 1; out.all = all; if (out.deep > LEVELS) bad(`it has ${out.deep} flows inside each other; more than ${LEVELS} cannot be followed`); if (all > MOSTALL) bad(`it has ${all} parts with those of the flows inside; more than ${MOSTALL} are too many for one map`);
  if (out.areas.length) for (const q of out.parts) if (!q.area) q.area = out.areas[0];
  const last = new Map(), reached = new Set(), comesIn = (q, id) => within.has(q.id) && within.get(q.id).steps.some(x => x.how === 'enter' && x.at === id);
  for (const [i, s] of many(d.steps).slice(0, MOSTSTEPS).entries()) {
    const say = s && text(s.say, 200), no = `step ${i + 1}`; if (!s || typeof s !== 'object') { bad(no + ' is not an object'); continue; } const wrong = [s.from, s.to].filter(x => !parts.has(x)); if (wrong.length) { bad(`${no} names "${text(String(wrong[0]), 60)}", which is no part. Parts: ${[...parts.keys()].join(', ')}`); continue; } if (!say && s.when === undefined) bad(no + ' has no "say"');
    const a = parts.get(s.from), b = parts.get(s.to), t = {from: s.from, to: s.to, say: say || '', ...(s.later === true ? {later: true} : {})}, S = a.logic ? new Set(F.all(a.logic.at)) : sets.get(a.id); let T = sets.get(b.id), from = S; const store = !a.logic && S.size > 0 && [...S].every(x => /^(table|kind (database|cache|queue|files)) /.test(x));
    const refuse = why => { out.refused.push({...t, no: i + 1, why}); bad(`${no}, "${t.say}", is not proven by the code: ${why}`); }, lost = [a, b].find(q => !q.logic && !sets.get(q.id).size); if (lost) { refuse(logic.TYPES.includes(lost.kind) ? `"${lost.id}" was not found in the code` : lost.flow ? `part "${lost.id}" has no code of its own` : lost.gone.length ? `the code of "${lost.id}" is gone` : `part "${lost.id}" has no code`); continue; }
    const proof = s.proof && typeof s.proof === 'object' ? s.proof : null, o = {goal: proof && proof.to}; if (s.at !== undefined) { const f = F.find(text(String(s.at), 300)); const P = store || /^kind /.test([...S][0]) && ENTER.includes(a.kind) ? T : S; if (f.no || !P.has(f.id) && !F.all(f.id).some(x => P.has(x))) { refuse(f.no || `${f.id}, named in "at", is not in part "${P === S ? a.id : b.id}"`); continue; } o.at = f.id; } if (Number.isInteger(s.line)) o.line = s.line;
    const asked = a !== b ? out.steps.findLastIndex(p => p.from === b.id && p.to === a.id && p.how !== 'answer') : -1, answer = () => { const q = out.steps[asked]; if (/^(calls|builds|runs|asks|endpoint|command|person)$/.test(q.does) || /read/.test(q.does) || /^kind request/.test(q.goal)) { Object.assign(t, {how: 'answer', of: asked, via: []}); out.steps.push(t); } else refuse(`step ${asked + 1} only ${q.does} something, and that has no answer`); };
    /* True when the step has to say first which place it means. */
    const unclear = list => {
      if (list.length < 2 || proof) return false; const told = `${list.length} places could prove it: ${list.slice(0, 6).join('; ')}${list.length > 6 ? '; and more' : ''}`;
      if (choose) { refuse(`${told}. Say in "at" and "line" which of these does what the step says, or leave it out when none does${asked >= 0 ? `. If it is only the answer to step ${asked + 1}, say "answer": true` : ''}`); return true; } notes.push(`${no}: ${told}. The first was taken, because the step does not say which with "at" and "line"`); return false; };
    if (a.logic || b.logic) { const r = logicStep(F, s, a, b, {sets, steps: out.steps, parts, last, at: o.at}); if (r.unclear && unclear(r.unclear)) continue; for (const n of r.notes || []) notes.push(`${no} ${n}`); if (r.no) refuse(r.no); else { Object.assign(t, r.t); if (t.how === 'answer') { t.text = F.text(t.at, t.line); if (proof && typeof proof.text === 'string' && proof.text !== t.text) t.changed = `line ${t.line} was: ${text(proof.text, 160)}`; reached.add(t.to); out.steps.push(t); } else saw(); } continue; }
    if (s.when !== undefined) { bad(`${no} has "when", but "${a.id}" is no decision, loop or parallel`); continue; }
    if (a === b) {
      const f = typeof s.code === 'string' && s.code.trim() ? F.find(s.code.trim()) : null; if (!f || f.no || !S.has(f.id)) { refuse(f && f.no || (f ? `${f.id} is not in part "${a.id}"` : 'a step of a part to itself needs "code": the function inside the part that does it')); continue; }
      t.code = f.id; T = new Set(F.all(f.id)); from = new Set([...S].filter(x => !T.has(x)));
    } else if (/^kind /.test([...S][0]) && ENTER.includes(a.kind)) {
      /* Something that sets the code off: the code has to be there for it. */
      const near1 = ([id, e]) => (id === proof.at) * 4 + (F.text(id, e.line) === proof.text) * 2 + (e.line === proof.line); let all = F.comesIn(a.kind, T).filter(([, e]) => a.kind === 'person' || e.system === a.system).filter(([id, e]) => (!o.at || F.all(o.at).includes(id)) && (!o.line || e.line === o.line)).sort((x, y) => proof ? near1(y) - near1(x) : 0); if (!o.at && !proof && all.some(([id]) => comesIn(b, id))) all = all.filter(([id]) => comesIn(b, id)); const [id, e] = all[0] || []; if (id && proof && typeof proof.at === 'string' && proof.at !== id && !o.at) { refuse(`${proof.at} answered to it when the flow was saved, and does not any more`); continue; } if (!id) { refuse(a.kind === 'person' ? `${o.line ? `line ${o.line}` : `nothing in part "${b.id}"`} ${o.line ? 'does not take' : 'takes'} in what a person does, such as a button, a form or a question in a terminal. When that is in other code, give it a part of its own` : `nothing in part "${b.id}" answers to ${a.kind === 'endpoint' || a.kind === 'event' ? 'an' : 'a'} ${a.kind}`); continue; }
      if (unclear([...new Set(all.map(([id, e]) => `${spotOf(F, id, e.line)} ${bare(id)} ${a.kind === 'person' ? 'takes in' : 'answers to'} ${e.detail || e.type}`))])) continue;
      Object.assign(t, {how: 'enter', at: id, line: e.line || (F.byId.get(id).range || {}).startLine, goal: id, does: a.kind, detail: e.detail, via: []}); saw(); continue;
    }
    /* What was kept is picked up again: the code there reads it. */
    if (store && !(asked >= 0 && !o.at && !o.line && !proof && !t.later) && s.answer !== true) {
      const all = [...T].flatMap(id => (F.out.get(id) || []).filter(l => l.sure && S.has(l.to) && /read|handles/.test(l.op || '')).flatMap(l => (l.lines.length ? l.lines : [0]).map(line => ({id, l, line})))).filter(x => (!o.at || F.all(o.at).includes(x.id)) && (!o.line || x.line === o.line)), hit = proof ? all.filter(x => x.id === proof.at && F.text(x.id, x.line) === (proof.text || '')).sort((x, y) => Math.abs(x.line - proof.line) - Math.abs(y.line - proof.line))[0] : all[0];
      if (hit) { if (unclear([...new Set(all.map(x => `${spotOf(F, x.id, x.line)} ${bare(x.id)} ${x.l.op} ${bare(x.l.to)}`))])) continue; Object.assign(t, {how: 'picks', at: hit.id, line: hit.line || (F.byId.get(hit.id).range || {}).startLine, goal: hit.l.to, does: 'reads', detail: hit.l.detail || '', via: []}); saw(); continue; }
      if (asked < 0 || o.at || o.line) { refuse(`nothing in part "${b.id}"${o.line ? ` on line ${o.line}` : ''} reads "${a.id}"`); continue; }
    }
    /* The code asks a person to do something: it shows the button, or puts the question. */
    if (b.kind === 'person' && s.answer !== true && (asked < 0 || o.at || o.line || proof)) {
      const all = F.comesIn('person', S).filter(([id, e]) => !/^(command|screen) /.test(e.detail) && (!o.at || F.all(o.at).includes(id)) && (!o.line || e.line === o.line)), [id, e] = (proof ? all.find(([id, e]) => id === proof.at && F.text(id, e.line) === proof.text) : all[0]) || []; if (!id) { refuse(`nothing ${o.line ? 'on line ' + o.line : `in part "${a.id}"`} asks a person to do something. A step to a person is the answer to what they did, or a line with a button, a form or a question`); continue; }
      if (unclear([...new Set(all.map(([id, e]) => `${spotOf(F, id, e.line)} ${bare(id)} asks for ${e.detail}`))])) continue; Object.assign(t, {how: 'asks', at: id, line: e.line, goal: 'kind person', does: 'asks for', detail: e.detail, via: []}); saw(); continue;
    }
    if (s.answer === true) { if (asked >= 0) answer(); else refuse(`no proven step before it goes from "${b.id}" to "${a.id}", so there is nothing it can be the answer to`); continue; }
    /* A step that was saved stays with the function, the line and the goal that proved it. It never goes over to another place by itself. */
    const kept = proof && !o.at && !o.line && typeof proof.at === 'string'; let ways = [], shown = [];
    if (kept) {
      const L = /#L\d+(~\d+)?$/, like = (x, y) => x === y || L.test(x) && L.test(y) && x.split('#')[0] === y.split('#')[0], text1 = typeof proof.text === 'string' ? proof.text : null, places = [];
      for (const id of from) if (like(id, proof.at)) for (const w of waysTo(F, from, T, {at: id, all: true})) if (w[0].id === id && (typeof proof.to !== 'string' || like(w[w.length - 1].l.to, proof.to))) for (const line of w[0].l.lines.length ? w[0].l.lines : [0]) places.push({w, line, id, same: text1 === null ? id === proof.at : F.text(id, line) === text1});
      const far = x => Math.abs(x.line - (proof.line || 0)), exact = places.filter(x => x.same).sort((x, y) => far(x) - far(y)), left = exact.length ? exact : places.filter(x => x.id === proof.at && !L.test(x.id)), hit = exact[0] || (new Set(left.map(x => x.line)).size === 1 ? left[0] : null);
      if (!hit) { const n = F.byId.get(proof.at), r = n && n.range; let now = 0; for (let i = r ? r.startLine : 1; r && text1 && i <= r.endLine; i++) if (F.text(proof.at, i) === text1 && (!now || Math.abs(i - proof.line) < Math.abs(now - proof.line))) now = i;
        refuse(`${now ? whyNot(F, from, T, {at: proof.at, line: now}) : `${n ? spotOf(F, proof.at, proof.line) : proof.at} was its proof when the flow was saved${text1 ? `, with "${text(text1, 120)}"` : ''}, and that is gone`}. Read the code again, and save the flow with the place that does it now`); continue; }
      ways = [hit.w]; o.line = hit.line || undefined;
    } else {
      /* What the flow inside shows already is the best proof there is for the step out of it, and which line does it was said there. */
      if (!proof && a !== b && within.has(a.id)) shown = within.get(a.id).steps.filter(x => x.at && S.has(x.at) && T.has(x.goal) && (!o.at || F.all(o.at).includes(x.at)) && (!o.line || x.line === o.line)).map(x => [x, wayTo(F, from, T, {at: x.at, line: x.line, goal: x.goal})]).filter(x => x[1]);
      if (shown.length) { if (unclear([...new Map(shown.map(([x]) => [x.at + ' ' + x.line, `${spotOf(F, x.at, x.line)} ${x.does} ${bare(x.goal)}, as in "${x.say || x.when}" inside`])).values()])) continue; ways = [shown[0][1]]; o.line = shown[0][0].line; }
      else ways = waysTo(F, from, T, o);
    }
    const w = ways[0];
    if (w && !shown.length && unclear(places(choose && !(o.at && o.line) && !proof ? waysTo(F, from, T, {...o, all: true}) : ways).map(w => `${spotOf(F, w[0].id, o.line || w[0].l.lines[0])} ${calls(w[0].l)} ${bare(w[0].l.to)}${w.length > 1 ? ', which leads to ' + bare(w[w.length - 1].l.to) : ''}`))) continue;
    if (w) {
      const l = w[w.length - 1].l, first = w[0], before = last.get(first.id) || 0; const line = o.line || first.l.lines.find(x => x > before) || first.l.lines[0];
      Object.assign(t, {how: a === b ? 'own' : w.length > 1 ? 'through' : 'direct', at: first.id, line: line || (F.byId.get(first.id).range || {}).startLine, goal: l.to, does: l.op || l.kind, detail: l.detail || '', via: w.slice(1).map(x => x.id)}); const over = [...new Set(t.via.map(x => taken.get(x)).filter(x => x && x !== a.id && x !== b.id))]; if (over.length) notes.push(`${no} goes over part "${over[0]}", so there may be a step missing`);
      if (line && before > line) notes.push(`${no} stands above the step before it in ${nameIt(first.id)} (line ${line} and line ${before}). Look whether the order is right`); saw(); continue;
    }
    if (asked >= 0) { answer(); continue; }
    refuse(ENTER.includes(b.kind) && !b.ids.length ? `"${b.id}" sets code off, so a step to it can only be the answer to one that came from it` : whyNot(F, from, T, o));
    /* Kept for the next time: what the line says. When that is different now, someone has to look again. */
    function saw() {
      /* The same step as the flows inside have it: there it leads out of the one part, and here into the other. */
      const has = (q, test) => within.has(q.id) ? within.get(q.id).steps.flatMap((x, j) => x.how !== 'answer' && test(x) ? [j] : []) : [], out1 = a === b ? [] : has(a, x => T.has(x.goal)), in1 = a === b ? [] : has(b, x => x.goal === t.goal);
      if (out1.length || in1.length) t.inside = {...(out1.length ? {from: out1} : {}), ...(in1.length ? {to: in1} : {})}; if (a !== b && within.has(a.id) && within.get(a.id).type !== 'states' && !out1.length) notes.push(`${no} leads out of "${a.id}", but the flow in it, "${a.flow}", does not show that. Add ${bare(t.goal)} there as a part, with a step to it. Its code still belongs to ${b.flow ? `"${b.id}", where it does something` : `"${b.id}"`} in this flow`);
      /* Two moments: nothing that ran before comes to this by itself. */
      if (t.how !== 'round') { const own = t.at, before = own && !/^(person|endpoint|command|schedule|event|screen|record)$/.test(t.does) ? out.steps.findIndex(x => x.at && (F.leadsTo(x.at).has(own) || F.byId.has(x.goal) && F.leadsTo(x.goal).has(own))) : -1; if (t.later) { if (!out.steps.length) { delete t.later; notes.push(`${no} is the first, so it cannot be "later"`); } else if (before >= 0) { refuse(`it says "later", but the code of step ${before + 1} comes to ${bare(own)} by itself, so it is no other moment. Leave "later" out`); return; } }
        else if (own && out.steps.length && reached.has(t.from) && before < 0 && !/^(enter|asks|picks)$/.test(t.how) && !out.steps.some(x => x.at && F.leadsTo(own).has(x.at))) notes.push(`nothing before ${no} leads to ${bare(own)}, so it starts by itself. When that is at another time, say "later": true`); }
      t.text = F.text(t.at, t.line); if (t.line) last.set(t.at, t.line); if (out.steps.length && !reached.has(t.from) && !t.later && t.how !== 'enter') notes.push(`no step before ${no} leads to "${t.from}". When it happens at another time, say "later": true`); reached.add(t.from).add(t.to); out.steps.push(t);
      if (proof && typeof proof.text === 'string' && proof.text !== t.text) t.changed = `line ${t.line} was: ${text(proof.text, 160)}`; if (t.changed) notes.push(`the code of ${no} has changed since the flow was saved. ${t.changed}`);
    }
  }
  for (const q of out.parts) if (q.logic) { const away = out.steps.filter(s => s.from === q.id), into = out.steps.filter(s => s.to === q.id); if (/^(decision|loop|parallel)$/.test(q.kind) && !away.length && into.length) notes.push(`no step leaves "${q.id}", so its ${q.kind === 'decision' ? `answers "${q.logic.answers.join('", "')}" lead` : 'way leads'} nowhere. Show what happens then, or leave it out`);
    if (q.kind === 'loop' && away.some(s => s.when === 'each') && !into.some(s => s.how === 'round')) notes.push(`nothing shows that "${q.id}" goes round again. A step from what comes last in it back to "${q.id}" does`);
    if (q.kind === 'decision' && into.length) { const by = judged(F, q, out, sets); const before = new Set([q.id]); for (const x of before) for (const s of out.steps) if (s.to === x && s.how !== 'round') before.add(s.from); if (by && !before.has(by.id)) notes.push(`"${q.id}" asks about what "${by.id}" gives (line ${by.line}), but no step leads from "${by.id}" to it`); } if (/^(decision|loop)$/.test(q.kind) && away.length) { const open = q.logic.answers.filter(w => !away.some(s => s.when === w) && !(w === 'done' && q.place && q.place.endless)); if (open.length && q.logic.how !== 'cases') notes.push(`no step says what happens after "${q.id}" when the answer is "${open.join('" or "')}"`); } if (q.kind === 'parallel' && away.filter(s => !s.when).length === 1) notes.push(`"${q.id}" does only one thing at once`); }
  for (const q of out.parts) delete q.place;
  const idle = out.parts.filter(q => !out.steps.some(s => s.from === q.id || s.to === q.id)); if (idle.length && out.steps.length) notes.push(`no step uses ${idle.map(q => '"' + q.id + '"').join(', ')}`);
  /* What the code does as well, next to what the steps show. Each is a step more, or says why it is none. */
  if (out.steps.length && !out.refused.length) {
    const inner = [], add = f => { if (f && f.steps && !inner.includes(f)) { inner.push(f); for (const p of f.parts) if (p.flow && more) add(more(p.flow)); } }; for (const f of within.values()) add(f); const said = many(d.left_out).filter(x => x && typeof x === 'object').map(x => ({what: many(x.what).map(w => text(w, 300)), why: text(x.why, 300)})), there = inner.flatMap(f => (f.left || []).map(x => x.what)), all = leftOut(F, out, inner).filter(x => !there.includes(x.what));
    out.left = all.map(x => { const s = said.find(s => s.what.includes(x.what)); return s && s.why.length > 7 ? {...x, why: s.why} : x; }); const open = out.left.filter(x => !x.why), told = x => `"${x.what}": ${spotOf(F, x.at, x.line)} ${x.says}`, ask = open.slice(0, MOSTLEFT);
    if (choose && !problems.length) { for (const x of ask) bad(`the flow leaves out ${told(x)}. Show it as a step, or name it in "left_out" and say why it is not shown`); } else if (open.length) notes.push(`the code also does ${open.length === 1 ? 'something' : open.length + ' things'} that the flow does not show, and nothing says why: ${open.slice(0, 5).map(told).join('; ')}${open.length > 5 ? '; and more' : ''}`);
    if (open.length > ask.length && choose) notes.push(`${open.length - ask.length} more things that the code does were not asked about, because they are further away`); const old = said.flatMap(s => s.what).filter(w => w && !all.some(x => x.what === w)); if (old.length) notes.push(`"left_out" explains what is not left out${choose ? '' : ' any more'}: ${old.slice(0, 5).map(w => `"${w}"`).join(', ')}`);
  }
  return out;
}

/* The part whose result a decision asks about: called in the condition itself, or kept before in a name that the condition has. */
function judged(F, q, d, sets) {
  const n = F.byId.get(q.logic.at), names = new Set(q.logic.text.match(/[A-Za-z_]\w*/g) || []), calls1 = d.steps.filter(s => s.at === q.logic.at && s.line && /^(direct|through)$/.test(s.how)), givers = [...new Set(calls1.map(s => s.to))].filter(id => id !== q.id && !d.parts.find(p => p.id === id).logic && [...sets.get(id)].some(x => F.byId.has(x)));
  for (const s of calls1.filter(s => givers.includes(s.to) && s.line <= q.logic.line).sort((x, y) => y.line - x.line)) { if (s.line === q.logic.line && names.has(lastName(s.via[0] || s.goal))) return {id: s.to, line: s.line}; const m = F.text(n.id, s.line).match(/^(?:(?:let|const|var|val|mut|final|auto)\s+)*([A-Za-z_]\w*)\s*(?::[^=]*)?(?::=|=)(?!=)/); if (m && names.has(m[1])) { let again = 0; for (let i = s.line + 1; i < q.logic.line; i++) if (new RegExp('\\b' + m[1] + '\\s*(:=|=(?!=))').test(F.text(n.id, i))) again = i; if (!again) return {id: s.to, line: s.line}; } } return null;
}

/* ---- Decisions, loops and the like: a place in a function, and which code belongs to which answer. ---- */
/* Finds the place that a part names, by its line, or by what stood there when the flow was saved. */
function place(F, p, q, own, bad, notes) {
  const refs = many(p.code).filter(r => typeof r === 'string' && r.trim()); if (refs.length !== 1) return bad(`${own}: a ${q.kind} needs "code" with the one function it is in, and the "line" of it`);
  const f = F.find(refs[0].trim()), n = f.id && F.byId.get(f.id); if (f.no || !n || !n.range) { q.gone.push(refs[0].trim()); return bad(`${own}: ${f.no || f.id + ' is not one function'}`); } if (/file|folder/.test(n.kind)) return bad(`${own}: a ${q.kind} is in one function, and ${f.id} is a ${n.kind}`);
  const all = F.logicOf(f.id); if (!all) return bad(`${own}: the logic of ${f.id} could not be read`); const kind = all.filter(s => s.type === q.kind), line = Number.isInteger(p.line) ? p.line : 0, was = p.proof && typeof p.proof.text === 'string' ? p.proof.text : null, near = l => [...l].sort((x, y) => Math.abs(x.line - line) - Math.abs(y.line - line))[0], shift = p.proof && Number.isInteger(p.proof.after) ? n.range.startLine + p.proof.after : line;
  let value = q.kind === 'outcome' ? text(p.value, 80) : '', s = was !== null ? [...kind.filter(s => s.text === was)].sort((x, y) => Math.abs(x.line - shift) - Math.abs(y.line - shift))[0] : null; if (!s && value && was === null) { const l = kind.filter(s => (!line || s.line === line) && s.text.includes(value)); if (l.length !== 1) return bad(`${own}: ${l.length ? l.length + ' outcomes' : 'no outcome'}${line ? ' on line ' + line : ''} of ${f.id} ${l.length > 1 ? 'have' : 'has'} "${value}". There is: ${(l.length ? l : line && kind.some(s => s.line === line) ? kind.filter(s => s.line === line) : kind).slice(0, 8).map(s => `line ${s.line} "${s.text.slice(0, 60)}"`).join(', ') || 'none'}`); s = l[0]; } else if (!s && was === null && q.kind === 'outcome' && line) { const l = kind.filter(s => s.line === line); if (l.length > 1) return bad(`${own}: line ${line} has ${l.length} outcomes. Say in "value" which: ${l.map(s => `"${s.text.slice(0, 60)}"`).join(', ')}`); } if (!s) s = was !== null ? kind.find(s => s.line === shift) : line ? kind.find(s => s.line === line) : kind.length === 1 ? kind[0] : null;
  if (!s) { const some = line ? [near(kind.filter(s => s.line < line)), near(kind.filter(s => s.line > line))].filter(Boolean) : kind.slice(0, 8), what = {decision: 'decision', loop: 'loop', parallel: 'work at the same time', wait: 'wait', end: 'end', outcome: 'value that only one answer gives'}[q.kind]; if (was !== null) q.gone.push(was); return bad(`${own}: ` + (kind.length ? `${line ? `there is no ${what} on line ${line} of` : `it needs a "line", because there are ${kind.length} in`} ${f.id}. There is: ${some.map(s => `line ${s.line} "${s.text.slice(0, 80)}"`).join(', ')}` : `there is no ${what} in ${f.id}`)); }
  if (was !== null && was !== s.text) { q.changed = `line ${s.line} was: ${text(was, 160)}`; notes.push(`the code of "${q.id}" has changed since the flow was saved. ${q.changed}`); }
  const opposite = q.kind === 'decision' && s.how === 'if' && p.opposite === true; if (value) q.value = value; q.place = s; q.logic = {type: s.type, how: s.how, text: s.text, line: s.line, last: s.last, at: f.id, path: n.path, after: s.line - n.range.startLine, answers: s.answers.map(a => a.when).filter(Boolean), ...(opposite ? {opposite} : {})};
}
/* Where in the file the work of a line is, so that two answers on one line are told apart: the name that is used, else the first word of it. */
function placesOf(F, file, line, name) {
  const src = F.sources[file] || '', from = line < 2 ? 0 : (() => { let i = -1; for (let k = 1; k < line; k++) { i = src.indexOf('\n', i + 1); if (i < 0) return src.length; } return i + 1; })(), end = src.indexOf('\n', from), row = src.slice(from, end < 0 ? src.length : end), out = [];
  if (name) for (let i = row.indexOf(name); i >= 0; i = row.indexOf(name, i + 1)) if (!/[\w$]/.test(row[i - 1] || '') && !/[\w$]/.test(row[i + name.length] || '')) out.push(from + i); return {named: out.length > 0, at: out.length ? out : [from + Math.max(0, row.search(/\S/)), from + Math.max(0, row.trimEnd().length - 1)]};
}
/* Why a line does not belong to an answer, or '' when it does. Without a name to go by, both ends of the line have to. */
function lineIn(F, L, a, line, name) { const {named, at} = placesOf(F, L.logic.path, line, name), why = at.map(i => logic.belongs(L.place, a, i)); return named ? why.some(w => !w) ? '' : why[0] : why.find(Boolean) || ''; }
const lastName = id => /^(table|kind) /.test(id) ? '' : id.split('#').pop().replace(/~\d+$/, '').split(/[.:]/).pop();
function logicStep(F, s, a, b, {sets, steps, parts, last, at}) {
  const A = a.logic, B = b.logic, held = id => [...parts.values()].find(q => !q.logic && sets.get(q.id).has(id)); if (a === b) return {no: `a ${a.kind} cannot lead to itself`}; let ans = null, when;
  if (A) { if (a.kind === 'end') return {no: 'it leaves an end, and nothing comes after that'}; if (A.opposite && /^(yes|no)$/i.test(s.when || '')) when = /^yes$/i.test(s.when) ? 'no' : 'yes'; else when = s.when; const r = logic.answerOf(a.place, when); if (r.no) return {no: r.no}; ans = r.a; } else if (s.when !== undefined) return {no: `it has "when", but "${a.id}" is no decision, loop or parallel`};
  const says = A && ans.when ? {when: A.opposite ? s.when.toLowerCase() : ans.labels && ans.labels.length > 1 ? String(s.when) : ans.when} : {}, spot = (how, line, goal, more) => ({t: {how, at: A ? A.at : B.at, line, goal, does: how, detail: '', via: [], ...says, ...more}});
  const round = () => ({t: {how: 'round', at: B.at, line: B.line, goal: B.at, does: 'round', detail: '', via: [], ...says}});
  /* To a place of logic. */
  if (B) {
    if (A) { if (A.at === B.at) { if (b.kind === 'loop' && a.place.from > b.place.from && a.place.from < b.place.to) return (ans.round || []).includes(b.place.from) ? round() : {no: `after that answer the loop on line ${B.line} does not start again`}; /* Whether all of it worked is asked after what is tried. */ if (b.place.tried && logic.inside(b.place.tried, a.place.from)) return spot('reach', B.line, B.at); const why = logic.belongs(a.place, ans, b.place.from); return why ? {no: why.replace(/^it /, `line ${B.line} `)} : spot('reach', B.line, B.at); } const w = wayTo(F, new Set(F.all(A.at)), new Set([B.at]), {at, only: (id, l) => l.lines.some(x => !lineIn(F, a, ans, x, lastName(l.to)))}); return w ? take([w]) : {no: `the code of that answer does not lead to ${B.at}`}; }
    /* The lines on which a "whichever comes first" waits: those of its answers. */
    const first = b.kind === 'decision' && B.text === 'whichever comes first', heads = first && new Set((F.logicOf(B.at) || []).filter(x => x.type === 'wait' && x.line >= B.line && x.line <= B.last && b.place.answers.some(y => [y.when, ...String(y.when).split(/, if | = /)].includes(x.text))).map(x => x.line));
    const S = sets.get(a.id), wakes = w => { const l = w[w.length - 1].l; return (l.into || []).filter(([, to]) => heads ? heads.has(to) : to >= B.line && to <= Math.max(B.line, B.last)); }, only1 = w => { const l = w[w.length - 1].l; return !l.into || l.into.some(([, to]) => !to || to <= B.line); };
    /* What ends a wait: a message to the very line that waits. */
    if (b.kind === 'wait' || first) { const ways = waysTo(F, S, new Set([B.at]), {at, all: true}).filter(w => wakes(w).length && (w.length > 1 || !s.line || wakes(w).some(([x]) => x === s.line))); if (ways.length && (!S.has(B.at) || at || s.line || s.proof)) { const r = take(ways.map(w => w.length > 1 ? w : [{...w[0], l: {...w[0].l, lines: wakes(w).map(([x]) => x)}}])); r.t.how = 'wakes'; return r; } }
    /* Round again: the loop runs this part, and nothing after that stops it. */
    if (b.kind === 'loop' && steps.some(p => p.to === b.id)) { const p = calledIn(); if (p) { const {at: where} = placesOf(F, B.path, p.line, lastName(p.via[0] || p.goal)); if (where.some(i => logic.goesRound(F.byId.get(B.at).language, F.sources[B.path], i, b.place.from))) return round(); return {no: `after line ${p.line}, which goes to "${p.to}", the loop does not start again`}; } }
    const from = steps.findLastIndex(p => p.to === a.id && (parts.get(p.from).logic || {}).at === B.at || p.to === a.id && F.all(B.at).includes(p.at));
    if (S.has(B.at)) return spot('holds', B.line, B.at); if (ENTER.includes(a.kind) && !a.ids.length) { const [, e] = F.comesIn(a.kind, [B.at]).find(([, e]) => a.kind === 'person' || e.system === a.system) || []; return e ? {t: {how: 'enter', at: B.at, line: e.line || F.byId.get(B.at).range.startLine, goal: B.at, does: a.kind, detail: e.detail, via: []}} : {no: a.kind === 'person' ? `${B.at} does not take in what a person does` : `${B.at} does not answer to ${a.kind} ${a.system}`}; }
    const ways = waysTo(F, S, new Set([B.at]), {at, line: s.line}).filter(only1); if (ways.length) return take(ways); if (from >= 0 && steps[from].how !== 'answer') { const p = steps[from]; if (p.line > B.line) return {no: `line ${B.line} comes before step ${from + 1}, which asks "${a.id}"`}; return {t: {how: 'answer', of: from, at: B.at, line: B.line, goal: B.at, via: []}}; }
    return {no: whyNot(F, S, new Set([B.at]), {})};
  }
  /* From an answer to code, a table, a system, or back. */
  const T = sets.get(b.id), S = new Set(F.all(A.at)), gives = steps.findLastIndex(p => p.from === b.id && p.how !== 'answer' && (p.goal === A.at || S.has(p.goal))), enters = ENTER.includes(b.kind) && !b.ids.length;
  if (!enters) { let why = ''; const ways = waysTo(F, S, T, {at, goal: s.proof && s.proof.to, only: (id, l) => (!s.line || l.lines.includes(s.line)) && l.lines.some(x => { const no = lineIn(F, a, ans, x, lastName(l.to)); if (no && T.has(l.to)) why ||= `line ${x}: ${no}`; return !no; })}); if (ways.length) return take(ways); if (T.has(A.at)) { const n = firstOf(F, a, ans); return n ? spot('on', n, A.at) : {no: 'nothing comes after that answer in this function'}; } if (gives < 0) return {no: why || `nothing that runs then leads to "${b.id}"` + (wayTo(F, S, T) ? ', though the function does at another place' : '')}; }
  if (gives < 0) return {no: enters ? `"${b.id}" sets code off, so a step to it can only be the answer to one that came from it, and none leads to ${A.at}` : `nothing that runs then leads to "${b.id}"`};
  const out = (F.logicOf(A.at) || []).filter(x => x.type === 'end' && x !== a.place && !logic.belongs(a.place, ans, x.from)), kept = out.find(x => s.proof && x.line === keeps(F, s, A.at, out.map(y => y.line))) || out[0]; return kept ? {t: {how: 'answer', of: gives, at: A.at, line: kept.line, goal: A.at, via: [], ...says}} : {no: 'the function does not end there'};
  /* The step by which the function with the loop came to this part, at once or over the parts in between. */
  function calledIn() { const seen = new Set(), look = id => { if (seen.has(id)) return null; seen.add(id); for (let i = steps.length - 1; i >= 0; i--) { const p = steps[i]; if (p.to !== id || p.how === 'answer' || !p.at) continue; if (p.at === B.at || F.all(B.at).includes(p.at)) { if (/^(direct|through)$/.test(p.how) && p.line >= B.line && p.line <= B.last) return p; continue; } const q = look(p.from); if (q) return q; } return null; }; return look(a.id); }
  /* The place that is meant. When the step does not say so and there are several, that is told. */
  function take(ways) {
    const near = w => A ? w[0].l.lines.filter(x => !lineIn(F, a, ans, x, lastName(w[0].l.to))) : w[0].l.lines, list = places(ways), t = along(list[0]), notes = [];
    if (A && t.at) for (const q of parts.values()) if (q.logic && q !== a && q.logic.at === A.at && /^(decision|loop)$/.test(q.kind) && !logic.belongs(a.place, ans, q.place.from) && q.place.line < t.line && q.place.answers.some(x => !lineIn(F, q, x, t.line, lastName(list[0][0].l.to))) && q.place.answers.some(x => lineIn(F, q, x, t.line, lastName(list[0][0].l.to)))) { notes.push(`goes past "${q.id}", which decides whether it happens`); break; }
    return {t, notes, unclear: s.line ? null : list.flatMap(w => near(w).map(x => `${spotOf(F, w[0].id, x)} ${calls(w[0].l)} ${bare(w[0].l.to)}`))};
  }
  function along(w) { const l = w[w.length - 1].l, first = w[0], ok = A ? first.l.lines.filter(x => !lineIn(F, a, ans, x, lastName(first.l.to))) : first.l.lines, before = last.get(first.id) || 0, line = ok.includes(s.line) ? s.line : keeps(F, s, first.id, ok) || ok.find(x => x > before) || ok[0]; return {how: w.length > 1 ? 'through' : 'direct', at: first.id, line: line || (F.byId.get(first.id).range || {}).startLine, goal: l.to, does: l.op || l.kind, detail: l.detail || '', via: w.slice(1).map(x => x.id), ...says}; }
}
/* The line that was kept as proof, wherever it stands now. */
const keeps = (F, s, id, lines) => s.proof && typeof s.proof === 'object' ? [...lines].sort((x, y) => Math.abs(x - s.proof.line) - Math.abs(y - s.proof.line)).find(x => F.text(id, x) === s.proof.text) : 0;
/* The first line that runs for an answer. Nothing when all it does is stop. */
function firstOf(F, L, a) { const at = [...a.own, ...a.then][0]; if (!at) return 0; const src = F.sources[L.logic.path], from = at[0] + src.slice(at[0], at[1]).search(/[^\s{:]/), stop = (F.logicOf(L.logic.at) || []).find(s => s.type === 'end' && s.how !== 'last' && Math.abs(s.from - from) < 2); return stop ? 0 : src.slice(0, from).split('\n').length; }

/* ---- What the flow passes by. ---- */
/* Doing something that lasts or that others notice: a row that is written, a message, a request. Reading is not told. */
const lasting = l => l.sure && (/^table /.test(l.to) ? /write|delete/.test(l.op || '') : /^kind (request|email|queue) /.test(l.to) || /^kind (database|files) /.test(l.to) && /write|delete/.test(l.op || ''));
/* From the functions that the steps run through, every call that no step shows, when it does something lasting that is not in the flow, or
   gets to a step that does so by another way. Nearest first. Each has a name, `what`, that stays the same when lines move. */
function leftOut(F, d, within) {
  const steps = [d, ...within].flatMap(f => f.steps.filter(s => s.at)), code = id => !!id && F.byId.has(id) && !/^(file|folder|project)$/.test(F.byId.get(id).kind), walked = new Set(steps.flatMap(s => [s.at, ...s.via || [], s.goal]).filter(code));
  const key = l => l.to, twice = (f, l) => /^kind (database|request) /.test(l.to) && (F.out.get(f) || []).some(m => m.sure && (/^kind d/.test(l.to) ? /^table /.test(m.to) : m.kind === 'asks' && F.byId.has(m.to)) && m.lines.some(x => l.lines.includes(x))), does = l => `${l.op} ${/^table /.test(l.to) ? F.tableRef(F.stored.find(e => 'table ' + e.id === l.to)) : l.to.split(' ').slice(2).join(' ')}${/^kind /.test(l.to) && l.detail ? ' ' + l.detail : ''}`;
  const shown = new Set(steps.filter(s => lasting({to: s.goal || '', op: s.does, sure: true})).map(s => s.goal)), doing = new Set(steps.filter(s => shown.has(s.goal)).map(s => [s.at, ...s.via || []].pop())), covered = (f, l) => steps.some(s => (s.at === f || (s.via || []).includes(f)) && (s.goal === l.to || (s.via || []).includes(l.to)));
  const out = [], told = new Set(shown), sites = [];
  for (const f of walked) for (const l of F.out.get(f) || []) if (l.sure && !l.idle && !l.table && !covered(f, l) && l.to !== f && !twice(f, l)) sites.push({f, l});
  /* Reading back what another step of the flow wrote ties the two together: such as a queue that is a table. */
  const wrote = new Map(steps.filter(s => /^table /.test(s.goal || '') && /write/.test(s.does || '')).map(s => [s.goal, [s.at, ...s.via || []].pop()])), back = (f, l) => wrote.has(l.to) && wrote.get(l.to) !== f && l.op === 'reads' && !steps.some(s => s.goal === l.to && /read/.test(s.does || ''));
  /* What one call comes to, not over what the flow goes through itself. */
  const comes = ({f, l}) => { if (lasting(l) || back(f, l)) return [{deep: 0, l, in: f}]; const got = [], seen = new Set([f, l.to]); let row = walked.has(l.to) || !F.byId.has(l.to) ? [] : [l.to]; for (let deep = 1; deep < DEEP && row.length; deep++) { const next = []; for (const id of row) for (const m of F.out.get(id) || []) { if (!m.sure || m.idle || m.table) continue; if (lasting(m)) { if (!twice(id, m)) got.push({deep, l: m, in: id}); } else if (walked.has(m.to)) { if (m.to !== f) got.push({deep, on: m.to, in: id}); } else if (!seen.has(m.to) && F.byId.has(m.to)) { seen.add(m.to); next.push(m.to); } } row = next; } if (walked.has(l.to)) got.push({deep: 0, on: l.to, in: f}); return got; };
  /* The functions of the flow from which a step that lasts is reached. */
  const leads = new Set(doing); for (let i = 0, n = -1; n !== leads.size && i < 12; i++) { n = leads.size; for (const id of walked) if (!leads.has(id) && (F.out.get(id) || []).some(l => l.sure && leads.has(l.to))) leads.add(id); }
  /* Whether it is the other side of a decision, one side of which the flow does show. */
  const other = ({f, l}) => {
    const all = F.logicOf(f), path = F.byId.get(f).path; if (!all) return ''; const own = steps.filter(s => s.at === f && s.line); let best = null;
    for (const s of all) if (s.type === 'decision') { const L = {logic: {path}, place: s}, on = (a, line, id) => !lineIn(F, L, a, line, lastName(id || '')), reaches = (a, line, id) => /^$|whatever the answer is/.test(lineIn(F, L, a, line, lastName(id || ''))), seen = s.answers.filter(a => own.some(x => x.line && on(a, x.line, (x.via || [])[0] || x.goal))); if (!seen.length || seen.length === s.answers.length) continue; const a = s.answers.find(a => !seen.includes(a) && l.lines.some(x => on(a, x, l.to) && !seen.some(b => reaches(b, x, l.to)))); if (a) best = {s, a}; }
    return best ? `when "${best.s.text.slice(0, 80)}" (line ${best.s.line}) is "${best.a.when}"` : '';
  };
  const all = sites.map(x => ({...x, got: comes(x)})).filter(x => x.got.length).sort((x, y) => Math.min(...x.got.map(g => g.deep)) - Math.min(...y.got.map(g => g.deep)));
  for (const x of all) {
    const fresh = x.got.filter(g => g.l && (!told.has(key(g.l)) || back(x.f, g.l))), when = other(x), again = x.got.filter(g => g.l ? true : leads.has(g.on)); if (!fresh.length && !(when && again.length)) continue;
    const list = (fresh.length ? fresh : again).sort((a, b) => a.deep - b.deep); for (const g of fresh) told.add(key(g.l)); const says = [...new Set(list.map(g => g.l ? does(g.l) + (g.deep ? ` (${spotOf(F, g.in, g.l.lines[0])})` : '') : g.deep ? `gets to ${bare(g.on)}, which is in the flow, by another way` : 'is in the flow, but not by this way'))];
    const direct = lasting(x.l) || back(x.f, x.l), what = `${x.f} > ${direct ? does(x.l).replace(/^\w+( and \w+)* /, '') : bare(x.l.to)}`; if (out.some(o => o.what === what)) continue; out.push({what, at: x.f, line: x.l.lines[0] || 0, when, name: direct ? '' : bare(x.l.to), does: [...new Set(list.map(g => g.l ? does(g.l) : `${g.deep ? 'gets to' : 'calls'} ${bare(g.on)} in another way`))].slice(0, 3).join(', '), says: `${when ? when + ', ' : ''}${direct && back(x.f, x.l) ? 'what the flow wrote is read here: ' : ''}${direct ? '' : `${calls(x.l)} ${bare(x.l.to)}, which `}${says.slice(0, 4).join(', ')}${says.length > 4 ? ' and more' : ''}`});
  }
  return out;
}
/* The files with drawings, as they are written: name to {file, raw}, or {file, no} with the reason why it cannot be read. */
function readFiles(root, dir = DIR) {
  let files = []; try { files = fs.readdirSync(path.join(root, dir), {withFileTypes: true}).filter(e => e.isFile() && /\.json$/i.test(e.name)).map(e => e.name).sort(); } catch { return new Map(); }
  return new Map(files.map(name => {
    const file = dir.split(path.sep).join('/') + '/' + name, full = path.join(root, dir, name); let raw;
    try { if (fs.statSync(full).size > LARGE) throw new Error('it is too large'); raw = JSON.parse(fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, '')); if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('it does not hold one drawing'); } catch (e) { return [name.replace(/\.json$/i, ''), {file, no: 'the file could not be read: ' + e.message}]; } return [name.replace(/\.json$/i, ''), {file, raw}];
  }));
}
/* Looks drawings up by name, each once, together with those inside it. For the one that is being written, `asked`, a step has to say which
   place in the code it means when there are more. */
function shelf(files, data, F = finder(data), asked = '', root = '') {
  const done = new Map(), way = []; return function look(key) {
    const f = files.get(key); if (!f) return {no: `there is no flow "${key}"${files.size ? '. There ' + (files.size > 1 ? 'are' : 'is') + ': ' + [...files.keys()].slice(0, 12).join(', ') : ''}`}; if (done.has(key)) return done.get(key);
    if (way.includes(key)) return {no: `the flow "${key}" is inside itself: ${[...way.slice(way.indexOf(key)), key].join(' > ')}`};
    way.push(key); const d = {key, file: f.file, ...(f.no ? {title: key, about: '', areas: [], parts: [], steps: [], refused: [], problems: [f.no], notes: []} : H.seen(f.raw, check(f.raw, data, F, {choose: key === asked, more: look, root})))}; way.pop(); done.set(key, d); return d;
  };
}
/* All drawings of a project, looked up in its code. A file that cannot be read is in the list too, with the reason. */
function readDiagrams(root, data) { const files = readFiles(root); return files.size ? [...files.keys()].map((look => key => look(key))(shelf(files, data, undefined, '', root))) : []; }

/* What the check found, for a terminal or an AI. */
const insideSays = s => s.inside ? [s.inside.from && stepsNo(s.inside.from) + ' of the flow in it', s.inside.to && stepsNo(s.inside.to) + ' of the flow it leads to'].filter(Boolean).join(', ') : '';
const proves = (F, s) => s.how === 'change' ? S.proves(s) : s.how === 'answer' ? `the answer to ${s.inOrder ? 'message' : 'step'} ${s.of + 1}${s.at ? ', given at ' + spotOf(F, s.at, s.line) : ''}` : /^(holds|reach|on|round)$/.test(s.how) ? `${spotOf(F, s.at, s.line)}  ${s.how === 'round' ? 'the loop starts again here' : s.how === 'holds' ? 'the code of the part comes to it' : s.how === 'reach' ? 'the code gets there then' : 'the code goes on there'}` : `${spotOf(F, s.at, s.line)}  ${/^(enter|asks)$/.test(s.how) ? `${s.does} ${s.detail}`.trim() : s.how === 'picks' ? `reads ${nameIt(s.goal)}` : s.how === 'wakes' ? `ends the wait in ${nameIt(s.goal)}` : (s.via.length ? 'through ' + s.via.map(nameIt).join(', ') + ' to ' : '') + nameIt(s.goal) + (/^(calls|next)$/.test(s.does) ? '' : ` (${s.does}${s.detail ? ' ' + s.detail : ''})`)}`;
function report(d, data, F = finder(data)) {
  const out = [`${d.problems.length ? 'FAIL' : 'ok  '} ${d.title}  (${d.file})`]; for (const p of d.problems) out.push('     repair: ' + p); for (const n of d.notes) out.push('     look at: ' + n); if (d.type === 'timeline') return [...out, ...(d.steps.length ? [T.report(d)] : [])].join('\n');
  d.steps.forEach((s, i) => out.push(`     ${String(i + 1).padStart(2)}. ${s.from} -> ${s.to}: ${s.when ? '[' + s.when + '] ' : ''}${s.later ? '(later) ' : ''}${s.say}${s.was ? `  (words changed by hand${s.was.say ? `, before: "${s.was.say}"` : ''})` : ''}\n         ${proves(F, s)}${s.frames || s.past ? '\n         ' + Q.placeSays(s) : ''}${s.inside ? '\n         ' + insideSays(s) : ''}`)); return out.join('\n');
}
/* A drawing as it is kept: only what was checked, and for each step the line that proves it. */
function plain(d) {
  const kept = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length))); if (d.type === 'states') return S.plain(d, kept); if (d.type === 'timeline') return T.plain(d, kept);
  const partOf = p => kept({id: p.id, name: p.name, say: p.say, area: p.area, kind: p.kind, system: p.ids.length || p.logic || p.flow ? '' : p.system, flow: p.flow, ...(p.logic ? {code: p.logic.at, line: p.logic.line, value: p.value, opposite: p.logic.opposite, proof: {text: p.logic.text, after: p.logic.after}} : {}), ...(p.logic ? {} : {code: p.flow && !p.given ? [] : p.ids.map(id => /^table /.test(id) ? p.tables.find(t => t.id === id).ref : id)})}); if (d.type === 'sequence') return Q.plain(d, kept, partOf);
  return kept({title: d.title, about: d.about, areas: d.areas, parts: d.parts.map(partOf),
    steps: d.steps.map(s => kept({from: s.from, to: s.to, when: s.when, later: s.later, say: s.say, code: s.code, answer: s.how === 'answer' && !s.at ? true : undefined, proof: s.how === 'answer' && !s.at ? undefined : kept({at: s.at, line: s.line, text: s.text, to: s.goal, via: s.via})})),
    left_out: (d.left || []).filter(x => x.why).map(x => ({what: x.what, why: x.why}))});
}
/* Written next to the file and then put in its place, and never through a link that leads out of the project. */
const writeDiagram = (root, key, d) => writeFile(root, DIR, key, H.kept(d, plain(d)));
function writeFile(root, to, key, value) {
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(key)) throw new Error('A name has small letters, digits and dashes only.'); return putFile(root, to, key + '.json', value);
}
function ownFolder(root, to) {
  const dir = path.join(root, to); fs.mkdirSync(dir, {recursive: true}); if (fs.realpathSync(dir) !== path.join(fs.realpathSync(root), to)) throw new Error(`${to.split(path.sep).join('/')} is a link to another place, so nothing is written there.`); return dir;
}
function putFile(root, to, name, value) {
  const dir = ownFolder(root, to), home = to.split(path.sep).join('/');
  const file = path.join(dir, name), next = file + '.' + process.pid + '.new'; fs.writeFileSync(next, H.print(value), {flag: 'wx'}); fs.renameSync(next, file); return home + '/' + name;
}
/* The grammars that the check needs for decisions and the like. To be waited for once after a map is made. */
const ready = data => logic.load(data.nodes.map(n => n.language).filter(Boolean));
module.exports = {ready, leftOut, lineIn, lastName, readDiagrams, readFiles, shelf, insideSays, check, report, finder, wayTo, waysTo, places, proves, spotOf, nameIt, whyNot, writeDiagram, writeFile, putFile, ownFolder, GUIDE, RULES, DIR, HOME, KINDS, OUT, ENTER};
