'use strict';
/* Drawn sequences: who calls whom, one message after the other. Each is a file in .overfly/diagrams with "type": "sequence". A message is proven in
   the same way as a step of a flow, by diagrams.js. What is added here is the order. A sequence says "first this, then that", and that is only as
   true as the code makes it. So all messages have to hang together: each is made by the function the sequence starts in, or by code that a message
   before it called. For each two of them turns.js then says what the code says about their order. The wrong way round is refused. Where the
   code leaves it open, or where only one of the two happens, the drawing shows that in a frame, which comes from the code and not from the writer. */
const logic = require('./logic.js'), {turns} = require('./turns.js');
const MOSTWHO = 12, MOSTMESSAGES = 60, ENTRY = /^(person|endpoint|command|schedule|event|screen|record)$/;
const RULES = `A sequence shows who calls whom, from top to bottom in the order in which it happens. Use it when the order matters, for one request or one
command from its start to its answer. Each message leads to the line that makes the call. A message that the code does not prove is refused,
and so is one that stands in the wrong place. Never bend one only to get it accepted: leave it out, and tell the user what is missing and why.

title     What happens, in one short sentence.
about     One or two sentences more. May be left out.
who       Those who take part, from left to right in the order in which they come in. Three to seven read best. "id" is a short word for the
          messages, "name" is for people, "say" is one line on what it does here. "code" is where it lives, as in a flow: a file or folder, something in a
          file ("src/load.ts#fetchWebsite") or a table ("table orders"); a list puts several pieces of code together. "kind" without "code" is
          for what is not code of this project, with "system" when there are several: database, cache, queue, files, request, email are used by it;
          person, endpoint, command, schedule, event, screen, record set it off.
messages  "from" and "to" are ids of who, "say" is what is asked or sent, in a few words. "at" (the function that makes the call) and "line" say
          which place is meant; give them whenever you know them. What proves a message is the same as for a step of a flow.
          The first message starts it: something that sets the code off, or the first call of the function you start in. Every other one is
          made by the function it starts in, or by code that a message before it called. A function in between that is not shown is found.
          - Order. Overfly reads from the code what comes first: the lines, what a call is given, branches, returns, what is waited for. A message
            in the wrong place is refused, and it says after which one it belongs. follow_calls gives all calls in the right order.
          - Conditions and loops. Do not write them down. Overfly finds the if, the case, the loop, the catch or the work at the same time that a
            message stands in, and draws a frame around it. "when" on a message gives that frame better words, such as "The website is known". They
            have to say the same as the condition in the code for that answer, which it tells you.
          - Where the code does not settle the order, such as for a call nobody waits for, the frame says so. That is how it is, not a mistake.
          - Answers. "answer": true is the answer to the last message the other way that has none yet. Its "line" is the return that gives it, in the function
            that was called, needed when that has several. An error that is thrown can be an answer too. Show an answer when what comes back matters, not
            for every call. All that the call sets off stands before its answer.
          - From someone to itself: "code" is the function inside it that is called.
          - "later": true starts again at another time, such as a second request or a job that picks the work up. It is refused when the code
            comes there by itself.
left_out  What the code does as well and the messages do not show: a row that is written, a message, a request. As in a flow, Overfly names them,
          and each is a message more or has its reason here: {"what": "src/orders.ts#place > saveDiscount", "why": "Only with a coupon"}.`;
const text = (v, most = 400) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '', many = v => v === undefined || v === null || v === '' ? [] : Array.isArray(v) ? v : [v];
const bare = id => String(id).split('#').pop().replace(/~\d+$/, ''), lastName = id => /^(table|kind) /.test(id) ? '' : bare(id).split(/[.:]/).pop(), noList = l => l.map(i => i + 1).join(', ').replace(/, (\d+)$/, ' and $1');
/* What a frame says, for people and for an AI. */
const armOf = f => [f.key, f.when, f.arm || ''].join('\0'), frameSays = f => f.kind === 'if' ? (f.when === 'no' ? 'if not: ' : 'if: ') + f.text + (f.before ? ` (and not: ${f.before.join('; ')})` : '') : f.kind === 'case' ? `if ${f.text ? f.text + ' is ' : ''}${f.when}` : f.kind === 'fails' ? `if that fails (${f.text})` : f.kind === 'loop' ? 'each time: ' + f.text : f.kind === 'together' ? 'at the same time' : f.kind === 'later' ? 'at its own time: ' + f.text : f.kind === 'maybe' ? 'perhaps: ' + f.text : f.text;

/* The same words for both kinds of drawing: a flow has steps, a sequence has messages. */
const reword = s => s.replace(/\bstep (\d)/g, 'message $1').replace(/\bsteps (\d)/g, 'messages $1').replace(/\b([Tt])he step does/g, '$1he message does').replace(/"parts"/g, '"who"').replace(/"steps"/g, '"messages"').replace(/\bno step\b/g, 'no message').replace(/\bpart "/g, 'participant "').replace(/Parts: /g, 'Who: ').replace(/which is no part\b/g, 'which is not in "who"').replace(/\b(this|a|that|the|each) step\b/g, '$1 message').replace(/The (two )?parts do meet/g, 'The two do meet').replace(/give it a part of its own/g, 'let it take part by itself').replace(/Show it as a step/, 'Show it as a message');
/* Notes of a flow about its order, which is worked out better here. */
const NOTFOR = /stands above the step before it|^no step before step|^nothing before step|goes over part/;

/* One sequence, looked up in the code. `flow` is the check of a flow, which proves the messages. */
function check(d, data, F, opts, flow) {
  const raw = many(d.messages).slice(0, MOSTMESSAGES), clean = raw.map(m => { if (!m || typeof m !== 'object') return m; const {when, ...s} = m; if (s.answer === true) { delete s.proof; delete s.line; delete s.at; } return s; });
  const who = many(d.who).map(p => { if (!p || typeof p !== 'object') return p; const {flow: f, line, value, opposite, area, ...q} = p; return q; });
  const out = flow({title: d.title, about: d.about, parts: who.length ? who : undefined, steps: clean, left_out: d.left_out}, data, F, opts), bad = s => out.problems.push(s); out.type = 'sequence';
  out.problems = out.problems.map(reword); out.notes = out.notes.filter(n => !NOTFOR.test(n)).map(reword); for (const r of out.refused) r.why = reword(r.why); const plainOnes = out.problems, notes = out.notes; if (out.title === 'Flow without a name') out.title = 'Sequence without a name';
  if (who.length > MOSTWHO) plainOnes.push(`${who.length} take part; more than ${MOSTWHO} cannot be read next to each other`); if (many(d.messages).length > MOSTMESSAGES) plainOnes.push(`it has ${d.messages.length} messages; more than ${MOSTMESSAGES} cannot be read`); for (const p of out.parts) if (logic.TYPES.includes(p.kind)) plainOnes.push(`participant "${p.id}" cannot be a ${p.kind}. Conditions, loops and the like are found in the code and drawn as frames`);
  const T = turns(F); try { settle(out, raw, F, T, opts); } finally { T.close(); }
  out.problems = [...new Set(out.problems)]; return out;
}

/* Which of the messages that were given each proven one is. */
function numbers(out, count) { const gone = new Set(out.refused.map(r => r.no - 1)), at = []; for (let i = 0; i < count; i++) if (!gone.has(i)) at.push(i); return at; }

/* The place of every message in the calls: `chain` is the way to it from the function that the sequence starts in, one entry for each function on the way,
   with the place in it that leads on. Two messages differ at the first entry where these ways part, and the order there is their order. */
function settle(out, raw, F, T, {choose = false} = {}) {
  /* Steps that were not even an object or named someone who is not there have no number in `refused`, so they are matched by what they say. */
  const src = (() => { const used = new Set(), at = numbers(out, raw.length); return out.steps.map((s, i) => { const fits = j => !used.has(j) && raw[j] && raw[j].from === s.from && raw[j].to === s.to && text(raw[j].say, 200) === s.say, j = fits(at[i]) ? at[i] : raw.findIndex((m, j) => fits(j)); used.add(j); return j; }); })();
  const steps = out.steps, kept = [], reached = [], drop = [], refuse = (s, no, why) => { out.refused.push({from: s.from, to: s.to, say: s.say, no: no + 1, why}); out.problems.push(`message ${no + 1}, "${s.say}", is not proven by the code: ${why}`); drop.push(s); };
  const goals = m => m.goals, name = i => `message ${src[steps.indexOf(kept[i].s)] + 1}, "${kept[i].s.say}"`, spotOf = e => { const n = F.byId.get(e.fn); return `${n ? n.path : e.fn}${e.line ? ':' + e.line : ''}`; };
  /* One link of a way: the function, the place in it, and whether what it calls is done when the code goes on. */
  const entry = (fn, line, to, l) => { const id = T.home(fn), node = line ? T.spot(id, line, lastName(l && l.table ? '' : to)) : null, off = l && /^(sends|fires|next)$/.test(l.kind), e = {fn: id, line: line || 0, node, to}; if (off) Object.assign(e, {done: false, why: l.kind === 'sends' ? 'it is only sent, and picked up at another moment' : 'it only sets this off'}); else { const r = F.byId.has(to) ? T.stays(id, node, to) : {done: true}; Object.assign(e, r); } return e; };
  const linkOf = (a, b) => (F.out.get(a) || []).find(l => l.sure && (l.to === b || (l.by || []).includes(b))), leads = id => { const l = [id, T.home(id)]; for (const x of [...l]) for (const k of F.out.get(x) || []) if (k.op === 'runs' && k.sure) l.push(k.to); return l; };
  /* The functions between a message and the code that it is meant for. */
  const rest = s => { const way = [...s.via || [], s.goal], list = []; for (let i = 0; i + 1 < way.length; i++) { const l = linkOf(way[i], way[i + 1]); list.push(entry(way[i], l && l.lines[0], way[i + 1], l)); } return list; };
  const madeBy = id => { const n = F.byId.get(id); if (!n || !/class|struct|record|type/.test(n.kind)) return []; const l = []; for (const list of F.out.values()) for (const x of list) if (x.to === id && x.by) l.push(...x.by); return [...new Set(l)]; };
  /* How two ways relate. */
  function relate(a, b) {
    const n = Math.min(a.length, b.length); let round = false; for (let i = 0; i < n; i++) {
      const x = a[i], y = b[i]; if (x.fn !== y.fn) return {rel: 'any', why: 'they are in different code'}; if (x.end || y.end) return x.end && y.end ? {rel: 'same'} : {rel: x.end ? 'before' : 'after', x, y};
      if (x.node && y.node && x.node.id !== y.node.id || x.line !== y.line) {
        let r = T.order(x.fn, x.node, y.node); if (round) r = T.rounds(x.fn, x.node, y.node, r); if (r.rel === 'same') return {rel: 'any', why: 'both are on one line', x, y}; const first = r.rel === 'after' ? x : y, later = r.rel === 'after' ? y : x, deep = r.rel === 'after' ? i < a.length - 1 : i < b.length - 1;
        /* What a call was given to run: whether that comes before or after the rest of the call, only the place says where it is called. */
        if (r.given && deep) { const by = r.given.by, next = (r.rel === 'after' ? a : b)[i + 1], to = by && next && next.fn === by.id && next.node ? by.calls.map(c => T.order(by.id, next.node, c).rel) : []; if (!to.length || !/^(after|before)$/.test(to[0]) || to.some(q => q !== to[0])) return {rel: 'any', why: r.given.why || 'one is given to the other to run', x, y}; return {rel: (r.rel === 'after') === (to[0] === 'after') ? 'after' : 'before', x, y}; }
        /* The call is begun before the other, but its work goes on beside it, unless someone waits for it in between. */
        if (/after|before/.test(r.rel) && first.done === false && (deep || first.lazy) && !T.waitedLater(x.fn, first.node, later.node)) return {rel: 'any', why: first.why, x, y}; if (r.round && r.rel === 'before') return {rel: 'any', why: r.round, x, y}; return {...r, x, y};
      }
      if (x.node && !round) round = T.frames(x.fn, x.node).list.some(f => f.kind === 'loop');
      if (x.to !== y.to && i < n - 1) return {rel: 'any', why: 'both are on one line', x, y};
    }
    return a.length === b.length ? {rel: 'same'} : {rel: a.length < b.length ? 'after' : 'before', nested: true};
  }
  const judge = (chain, all) => { const r = all.map(k => relate(k.chain, chain)); return {r, wrong: r.findIndex(x => x.rel === 'before'), same: r.findIndex(x => x.rel === 'same'), open: r.filter(x => x.rel === 'any').length, other: r.filter(x => x.rel === 'either').length}; };
  /* The lines that could be meant, when the message does not say which. */
  const linesOf = (s, given) => { const next = (s.via || [])[0] || s.goal, l = linkOf(s.at, next) || (F.out.get(s.at) || []).find(l => l.to === next); return {l, lines: given || !l || !l.lines.length ? [s.line] : l.lines}; };
  let root = null;
  steps.forEach((s, i) => {
    const no = src[i], m = raw[no] || {}, given = !!(m.line || m.proof && m.proof.line), later = !!s.later; let best = null;
    if (s.how === 'answer') {
      const j = kept.findLastIndex(k => k.s.from === s.to && k.s.to === s.from && k.s.how !== 'answer' && !k.told); if (j < 0) return refuse(s, no, 'every message the other way has its answer already'); const asked = kept[j], last = asked.chain.at(-1); s.of = j;
      if (last && last.done === false && !asked.enter) return refuse(s, no, `it is no answer to ${name(j)}: ${last.why} (${spotOf(last)})`); const fn = asked.enter ? T.home(asked.s.goal) : T.home([...goals(asked)].pop()), all = F.byId.has(fn) ? F.logicOf(fn) : null, base = asked.chain;
      const outs = (all || []).filter(x => x.type === 'end'), gives = outs.filter(x => x.how === 'return' && !/^(return)?\s*;?$/.test(x.text) || x.how === 'last' && valued(F, fn)), proof = m.proof && typeof m.proof === 'object' ? m.proof : null; let list = gives, picked = null;
      if (Number.isInteger(m.line)) { picked = outs.find(x => x.line === m.line); if (!picked && outs.length) return refuse(s, no, `line ${m.line} of ${bare(fn)} gives nothing back. It ends at: ${outs.slice(0, 8).map(x => `line ${x.line} "${x.text.slice(0, 60)}"`).join(', ')}`); }
      else if (proof && typeof proof.text === 'string') { picked = [...outs].sort((x, y) => Math.abs(x.line - proof.line) - Math.abs(y.line - proof.line)).find(x => F.text(fn, x.line) === proof.text); if (!picked) return refuse(s, no, `"${text(proof.text, 120)}" was its proof when this was saved, and that is gone from ${bare(fn)}. Read the code again`); }
      const chainOf = x => [...base, x ? {fn, line: x.line, node: T.spanOf(fn, x.from, x.to), to: '', done: true, ret: true} : {fn, end: true, line: 0, node: null, to: '', done: true}];
      if (!picked && list.length > 1) { const ok = list.map(x => ({x, j: judge(chainOf(x), kept)})).filter(o => o.j.wrong < 0 && o.j.same < 0); if (choose) return refuse(s, no, `${bare(fn)} gives something back at ${list.length} places: ${list.slice(0, 8).map(x => `line ${x.line} "${x.text.slice(0, 60)}"`).join('; ')}. Say in "line" which one it is`); list = ok.length ? [ok.at(-1).x] : list; }
      const x = picked || list.at(-1) || null, chain = chainOf(x); best = {chain, ...judge(chain, kept)}; if (!x && F.byId.has(fn)) notes1(out, `message ${no + 1}: ${bare(fn)} gives nothing back in the code, it only ends. See whether "${s.say}" is right`);
      if (best.wrong >= 0) { const w = best.wrong; return refuse(s, no, best.r[w].nested || kept[w].chain.length > base.length ? `${name(w)} is still part of what ${name(j)} sets off, and comes before this answer${x ? ` (line ${x.line})` : ''}` : wrongWay(best, w)); }
      if (best.same >= 0) return refuse(s, no, `it is the same answer as ${name(best.same)}`); if (x) { Object.assign(s, {at: fn, line: x.line, text: F.text(fn, x.line), goal: asked.s.at || '', gives: x.how}); if (proof && typeof proof.text === 'string' && proof.text !== s.text) s.changed = `line ${s.line} was: ${text(proof.text, 160)}`; } asked.told = true; best.under = kept.indexOf(asked);
    } else if (s.how === 'enter') {
      const fn = T.home(s.goal); if (kept.length && !later) { const j = kept.findIndex(k => k.enter && k.root === fn); return refuse(s, no, j >= 0 ? `it is the same start as ${name(j)}` : `a sequence starts once, and this starts ${bare(fn)} as well. When that is at another time, say "later": true`); }
      root = {fn, no: kept.length}; best = {chain: [], r: [], enter: true};
    } else {
      const at = T.home(s.at), {l, lines} = linesOf(s, given), own = line => [entry(s.at, line, (s.via || [])[0] || s.goal, l), ...rest(s)]; if (!root || later) root = {fn: at, no: kept.length};
      const here = kept.map((k, j) => ({k, j})).filter(o => o.j >= root.no && o.k.s.how !== 'answer'), froms = [];
      for (const {k, j} of here.reverse()) if (!k.enter && goals(k).has(at)) froms.push({base: k.chain, under: j, way: []}); if (root.fn === at) froms.push({base: [], under: kept[root.no] && kept[root.no].enter ? root.no : -1, way: []});
      if (!froms.length) for (const o of [...here.map(({k, j}) => ({from: k.enter ? new Set([root.fn]) : goals(k), base: k.enter ? [] : k.chain, under: j})), {from: new Set([root.fn]), base: [], under: -1}]) { const w = hidden(F, T, o.from, at); if (w) froms.push({...o, way: w.map(x => entry(x.id, x.line, x.to, x.l))}); }
      if (!froms.length) return refuse(s, no, `nothing before it comes to ${bare(at)}. The sequence starts in ${bare(root.fn)}${here.length ? ', and none of the messages above leads there' : ''}. Show how it gets there, or say "later": true when it starts by itself at another time`);
      for (const f of froms) for (const line of lines) { const chain = [...f.base, ...f.way, ...own(line)], j = judge(chain, kept.slice(root.no)), v = (j.wrong >= 0 ? 1e6 : 0) + (j.same >= 0 ? 1e5 : 0) + f.way.length * 100 + j.open * 3 + j.other + froms.indexOf(f) * .01 + lines.indexOf(line) * .001; if (!best || v < best.v) best = {...j, chain, v, line, under: f.under, over: f.way}; }
      best.r = [...Array(root.no).fill({rel: 'apart'}), ...best.r]; if (best.same >= 0) { const same = kept[best.same + root.no]; return refuse(s, no, `it is the same call as message ${src[steps.indexOf(same.s)] + 1}, on line ${s.line} of ${bare(s.at)}. Show it once`); } if (best.wrong >= 0) return refuse(s, no, wrongWay(best, best.wrong + root.no));
      if (best.line !== s.line) { s.line = best.line; s.text = F.text(s.at, s.line); }
    }
    s.inOrder = true; const k = {s, chain: best.chain, enter: !!best.enter, root: root && root.fn, goals: new Set([...leads(s.goal || ''), ...madeBy(s.goal), ...(s.how === 'answer' ? [] : [T.home(s.goal || '')])])}; kept.push(k); reached.push(best.r);
    if (best.under >= 0) s.under = best.under; if (best.over && best.over.length) s.over = best.over.map(x => x.fn); s.done = !k.chain.length || k.chain.at(-1).done !== false; if (!s.done) s.async = k.chain.at(-1).why; const open = best.r.flatMap((r, j) => r.rel === 'any' ? [j] : []); if (open.length) { s.open = open; s.why = best.r[open.at(-1)].why; } const round = best.r.flatMap((r, j) => r.rel === 'after' && r.round ? [j] : []); if (round.length) s.round = round;
    /* The frames: all that it stands in, from the function where it starts down to the call itself. */
    const list = [], past = []; let way = root && root.no + ''; k.chain.forEach((e, n) => { const f = e.node ? T.frames(e.fn, e.node) : {list: [], past: []}, p = F.byId.get(e.fn); for (const x of f.list) list.push({at: e.fn, ...x, key: way + '/' + x.key, path: (F.byId.get(x.at || e.fn) || p || {path: ''}).path}); for (const x of f.past) past.push({at: e.fn, ...x}); if (e.done === false && n < k.chain.length - 1) list.push({key: way + '/' + e.line + ' begun', kind: 'later', when: 'later', text: e.why, line: e.line, at: e.fn, path: p ? p.path : ''}); way += '/' + e.fn + ':' + (e.node ? e.node.startIndex : e.line); });
    if (list.length) s.frames = list; const last = [...past.filter(x => !x.by).slice(-3), ...past.filter((x, i) => x.by && !past.slice(i + 1).some(y => y.by === x.by && y.at === x.at))]; if (last.length) s.past = last; const words = text(m.when, 60); if (words) { const f = list.filter(x => !/^(later|together|maybe)$/.test(x.kind)).at(-1); if (!f) out.problems.push(`message ${no + 1} has "when", but the code makes it whatever happens. Leave "when" out`); else { f.words = words; s.when = words; } }
    if (s.at && s.line && F.byId.has(T.home(s.at))) { const e = k.chain.find(x => x.fn === T.home(s.at) && x.line === s.line); s.span = T.around(T.home(s.at), e && e.node, s.line); s.home = T.home(s.at); }
  });
  function wrongWay(b, w) { const r = b.r[w], k = kept[w]; if (r.ends) return `it comes before ${name(w)}, which ends the loop that both are in: when both run, this one ran in an earlier round. Move it up`; if (r.nested) return `it calls the code that ${name(w)} is in, so it comes before that`; return `it comes before ${name(w)}${r.x && r.y ? r.x.end ? ', which ends that call' : `: ${spotOf(r.y)} runs before ${r.x.line === r.y.line ? 'the rest of that line' : spotOf(r.x)}` : ''}. Move it up${k.s.how === 'answer' ? ', above that answer' : ''}`; }
  for (const s of drop) steps.splice(steps.indexOf(s), 1);
  /* Words for a frame count for all messages in the same part of it. */
  const said = new Map(); for (const s of steps) for (const f of s.frames || []) if (f.words) { const k = armOf(f), had = said.get(k); if (had && had !== f.words) out.notes.push(`two messages under the same condition call it "${had}" and "${f.words}". The first is used`); else said.set(k, f.words); } for (const s of steps) for (const f of s.frames || []) { const w = said.get(armOf(f)); if (w) f.words = w; }
  steps.forEach((s, i) => { const l = (s.frames || []).filter(f => /^(if|case)$/.test(f.kind)), f = l.some(f => f.words) ? null : l.at(-1); if (f && choose && !out.notes.some(n => n.includes(`line ${f.line} of ${bare(f.at)}`))) out.notes.push(`message ${i + 1} only happens ${frameSays(f)}, on line ${f.line} of ${bare(f.at)}. Better words for people can go in its "when"`); if (s.open) out.notes.push(`the code does not say whether message ${i + 1} comes before or after message${s.open.length > 1 ? 's' : ''} ${noList(s.open)}: ${s.why}. The drawing shows that`); }); const once = steps.flatMap((s, i) => s.round ? [i] : []); if (once.length) out.notes.push(`${once.length > 1 ? 'messages' : 'message'} ${noList(once)}: the order is that of one round of the loop. A round can leave out what stands above, so another message can be the first to run`);
}
function notes1(out, s) { if (!out.notes.includes(s)) out.notes.push(s); }
/* Whether the last line of a function is what it gives back: so in Rust and Ruby, and where a function is only one expression. */
const valued = (F, id) => { const n = F.byId.get(id), l = n && n.language, src = n && n.range && (F.sources[n.path] || '').split('\n').slice(n.range.startLine - 1, n.range.endLine).join('\n') || ''; return l === 'ruby' || l === 'rust' && /->/.test(src.split('{')[0]) && !/;\s*\}\s*$/.test(src) || l === 'kotlin' && /\)\s*(:\s*[\w<>?, .]+)?\s*=[^=]/.test(src.split('\n')[0]) || /^(javascript|typescript|tsx)$/.test(l) && /=>\s*[^{\s]/.test(src.slice(0, 400).split('\n')[0]); };
/* From code that runs already to a function that is not shown on the way: the shortest way, with the line of each call. */
function hidden(F, T, from, to) {
  const by = new Map(), seen = new Set(from); let row = [...from]; for (let deep = 0; deep < 6 && row.length; deep++) { const next = []; for (const id of row) for (const l of F.out.get(id) || []) if (l.sure && !l.idle) for (const y of [l.to, ...l.by || []]) { if (seen.has(y) || !F.byId.has(y)) continue; seen.add(y); by.set(y, {id, l}); if (y === to || T.home(y) === to && y === to) { const way = []; for (let x = y; by.has(x); x = by.get(x).id) way.unshift({id: by.get(x).id, l: by.get(x).l, line: by.get(x).l.lines[0], to: x}); return way; } next.push(y); } row = next; } return null;
}

/* As it is kept in its file. */
function plain(d, kept, partOf) {
  return kept({type: 'sequence', title: d.title, about: d.about, who: d.parts.map(p => { const {area, ...q} = partOf(p); return q; }), messages: d.steps.map(s => kept({from: s.from, to: s.to, when: s.when, later: s.later, say: s.say, code: s.code, answer: s.how === 'answer' ? true : undefined, proof: s.at ? s.how === 'answer' ? {at: s.at, line: s.line, text: s.text} : kept({at: s.at, line: s.line, text: s.text, to: s.goal, via: s.via}) : undefined})), left_out: (d.left || []).filter(x => x.why).map(x => ({what: x.what, why: x.why}))});
}
/* The place in the order, for a terminal or an AI. */
/* The nearest place where the code can end before this one, and the nearest in each function that was given what this is in. */
const pastOf = (l = []) => [...l.filter(p => !p.by).slice(-1), ...l.filter(p => p.by)];
const placeSays = s => [...(s.frames || []).map(f => frameSays(f) + (f.words ? ` ("${f.words}")` : '')), ...pastOf(s.past).map(p => p.by ? `only when ${p.by} does not end before it. At line ${p.line} it ends${p.when === 'ends' ? ` with: ${p.text}` : ` if ${p.when === 'no' ? '' : 'not '}${p.text}`}` : p.when === 'ends' ? `only when it does not end at line ${p.line} (${p.text})` : `only when line ${p.line} lets it go on (${p.when === 'no' ? 'not ' : ''}${p.text})`)].join(' > ');

/* For an AI: what a function sets off, call by call, in the order in which it runs. */
function follow(F, id, {depth = 3, most = 120} = {}) {
  const T = turns(F), out = []; try {
    const fn = T.home(id); let count = 0; const say = (id, deep, way) => {
      const links = F.all(id).filter(x => T.home(x) === id).flatMap(x => (F.out.get(x) || []).filter(l => l.sure && l.op !== 'runs' && !(l.idle && !(l.by || []).length) && !/#L\d+$/.test(l.to)).flatMap(l => l.lines.map(line => ({l, line, node: T.spot(id, line, lastName(l.table ? '' : l.to))})))), seen = new Set(), all = links.filter(x => { const k = x.line + ' ' + x.l.to; return seen.has(k) ? false : seen.add(k); }); const rows = new Set(all.filter(x => /^table /.test(x.l.to)).map(x => x.line)), done = [];
      /* Each goes in front of the first that runs after it. */
      for (const x of all.filter(x => !/^kind database /.test(x.l.to) || !rows.has(x.line)).sort((a, b) => a.line - b.line || (a.node ? a.node.endIndex : 0) - (b.node ? b.node.endIndex : 0))) { let i = done.length; while (i > 0 && T.order(id, done[i - 1].node, x.node).rel === 'before') i--; done.splice(i, 0, x); }
      for (const {l, line, node} of done) {
        if (++count > most) return; const at = node ? T.frames(id, node) : {list: [], past: []}, f = at.list, gate = placeSays({past: at.past}), stay = F.byId.has(l.to) ? T.stays(id, node, l.to) : {done: true}, to = /^table /.test(l.to) ? F.tableRef(F.stored.find(e => 'table ' + e.id === l.to)) : /^kind /.test(l.to) ? `${l.to.split(' ')[1]} "${l.to.split(' ').slice(2).join(' ')}"${l.detail ? ' ' + l.detail : ''}` : l.to, does = /^(calls|next)$/.test(l.op || l.kind) ? 'calls' : l.op || l.kind;
        out.push(`${'  '.repeat(deep)}line ${line}  ${does} ${to}${f.length ? `  [${f.map(frameSays).join(' > ')}]` : ''}${gate ? `  [${gate}]` : ''}${stay.done ? '' : `  [${stay.why}, so what is in it runs at its own time]`}`);
        const next = [l.to, ...l.by || []].map(x => T.home(x)).filter(x => F.byId.has(x) && /function|method|component|constructor/.test(F.byId.get(x).kind)), go = (F.out.get(l.to) || []).filter(x => x.op === 'runs' && x.sure).map(x => T.home(x.to)).concat(next); for (const y of new Set(go)) if (!way.includes(y) && deep + 1 < depth) say(y, deep + 1, [...way, y]);
      }
    }; say(fn, 0, [fn]); const ends = (F.logicOf(fn) || []).filter(x => x.type === 'end').map(x => `line ${x.line} "${x.text.slice(0, 80)}"`);
    return [`${fn}, in the order in which it runs. What is further to the right is done by the call above it. Inside a loop it is the order of one round, and what ends the loop comes last.`, ...out.length ? out : ['It calls nothing that was found.'], ...(count > most ? [`... and more. Ask for a function inside it, or a smaller depth.`] : []), ...(ends.length ? ['', `It ends at: ${ends.slice(0, 12).join('; ')}`] : [])].join('\n');
  } finally { T.close(); }
}
module.exports = {check, plain, follow, placeSays, frameSays, RULES};
