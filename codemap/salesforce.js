'use strict';
/*
 * What ties the parts of a Salesforce project together. Little of it is a call that can be read from one line: a trigger starts because
 * a record is saved somewhere else, a flow names an Apex class in a setting, a component calls a method through an import.
 *
 * link()   runs after the links of every file have been followed. It adds
 *            next    from a step of a flow to the step that follows, with the name of the branch
 *            calls   between flows, Apex, components and pages, wherever one names the other
 *            fires   from a line that saves records to the triggers and flows that Salesforce starts because of it
 *          and it writes down what every step of a flow does, in words.
 * saves()  what runs when a record of an object is saved, in the order that Salesforce promises.
 *
 * The order is that of "Triggers and Order of Execution" in the Apex Developer Guide.
 */
const {STANDARD} = require('./apex.js');
const {read, all, one, says, attr, decode, STEPS, HOLDS} = require('./flows.js');
const {kids, field} = require('./languages.js'), {clock} = require('./libraries.js');

const DATA = 'Salesforce data', LATER = 'Async Apex', EVENTS = 'Platform events', MOST = 400;
const low = s => (s || '').toLowerCase(), cut = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s, flat = s => s.replace(/\s+/g, ' ').trim(), base = p => p.slice(p.lastIndexOf('/') + 1);
const list = (a, word = 'and') => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ' + word + ' ' + a[a.length - 1], an = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
/* ApexSharingRecalculation reads better in words. */
const words = s => flat(s.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/_/g, ' ')).toLowerCase();
const plainText = s => flat(decode(s.replace(/<(br|\/p|\/li|\/div)\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')));

const DONE = {insert: 'created', update: 'updated', delete: 'deleted', undelete: 'restored', publish: 'published'};
const DML = {insert: ['insert'], update: ['update'], upsert: ['insert', 'update'], delete: ['delete'], undelete: ['undelete'], merge: ['update', 'delete'], publish: ['publish']};
const isEvent = o => /__(e|ChangeEvent)$|^\w+ChangeEvent$/i.test(o || '');

const TEST = {EqualTo: '=', NotEqualTo: '≠', GreaterThan: '>', LessThan: '<', GreaterThanOrEqualTo: '≥', LessThanOrEqualTo: '≤', StartsWith: 'starts with', EndsWith: 'ends with', Contains: 'contains', In: 'is one of', NotIn: 'is not one of', HasSelected: 'includes'};
const FLAG = {IsNull: ['is empty', 'has a value'], IsBlank: ['is blank', 'is not blank'], IsEmpty: ['is empty', 'is not empty'], IsChanged: ['has changed', 'has not changed'], WasSet: ['was set', 'was not set'], WasSelected: ['was chosen', 'was not chosen'], WasVisited: ['was visited', 'was not visited']};
const SET = {Assign: (a, b) => `${a} = ${b}`, Add: (a, b) => `add ${b} to ${a}`, Subtract: (a, b) => `take ${b} from ${a}`, AddItem: (a, b) => `add ${b} to ${a}`, AddAtStart: (a, b) => `put ${b} first in ${a}`, RemoveAll: (a, b) => `remove ${b} from ${a}`, RemoveFirst: (a, b) => `remove the first ${b} from ${a}`, RemoveBeforeFirst: (a, b) => `remove what comes before ${b} from ${a}`, RemoveAfterFirst: (a, b) => `remove what comes after ${b} from ${a}`, RemovePosition: (a, b) => `remove number ${b} from ${a}`, RemoveUncommon: (a, b) => `keep in ${a} only what is in ${b}`, AssignCount: (a, b) => `${a} = the number of ${b}`};

/* ---- One flow, read from its file ---- */
class Flow {
  constructor(m, path) {
    this.m = m; this.path = path; this.text = m.files[path]; const doc = read(this.text); this.top = doc.kids.find(k => k.tag === 'Flow') || doc.kids[0] || doc;
    this.api = base(path).replace(/\.flow(-meta\.xml)?$/i, '').replace(/-\d+$/, ''); this.file = m.ids.get(path); this.parts = new Map(); this.start = null;
    const S = t => this.say(this.top, t); this.label = S('label') || this.api; this.status = S('status') || 'Draft'; this.process = S('processType');
    for (const e of this.top.kids) {
      if (!STEPS[e.tag] && !HOLDS[e.tag]) continue; const line = this.line(e), id = m.leafAt(path, line), n = id && m.ids.get(id); if (!n || n.range.startLine !== line) continue;
      const p = {e, id, n, line, api: this.say(e, 'name'), label: this.say(e, 'label'), type: STEPS[e.tag] || HOLDS[e.tag], step: !!STEPS[e.tag]}; if (p.type === 'start') { if (this.start && e.tag !== 'start') continue; this.start = p; } if (p.api) this.parts.set(low(p.api), p); else this.parts.set(':' + line, p);
    }
    const s = this.start && this.start.e.tag === 'start' ? this.start.e : null; this.trigger = s ? this.say(s, 'triggerType') : ''; this.object = s ? this.say(s, 'object') : ''; this.on = s ? ({Create: ['insert'], Update: ['update'], CreateAndUpdate: ['insert', 'update'], Delete: ['delete']})[this.say(s, 'recordTriggerType')] || [] : [];
    const meta = t => { const x = all(this.top, 'processMetadataValues').find(v => this.say(v, 'name') === t); return x ? this.value(one(x, 'value'), true) : ''; };
    if (/^(Workflow|InvocableProcess|CustomEvent)$/.test(this.process)) { this.old = true; this.object = this.object || meta('ObjectType') || meta('EventType'); this.on = this.process !== 'Workflow' ? [] : /onCreateOnly/i.test(meta('TriggerType')) ? ['insert'] : ['insert', 'update']; }
    if (this.trigger === 'PlatformEvent' || this.process === 'CustomEvent') this.on = ['publish']; if (/^RecordBeforeDelete$/.test(this.trigger)) this.on = ['delete'];
    this.kind = this.old ? 'process from Process Builder' : /^Record/.test(this.trigger) ? 'record-triggered flow' : this.trigger === 'Scheduled' ? 'scheduled flow' : this.trigger === 'PlatformEvent' ? 'event-triggered flow' : this.process === 'Flow' ? 'screen flow' : !this.process || this.process === 'AutoLaunchedFlow' ? 'autolaunched flow' : /Orchestrat/.test(this.process) ? 'orchestration' : words(this.process).replace(/ ?flow$/, '') + ' flow';
    this.active = this.status === 'Active'; this.order = +S('triggerOrder') || null;
  }
  line(e) { return this.m.types.lineOf(this.path, e.start); }
  say(e, tag) { return says(one(e, tag), this.text); }
  /* `bare` gives a text without quotes, for a name. */
  value(v, bare) {
    if (!v || !v.kids.length) return v && says(v, this.text) || (bare ? '' : 'nothing'); const k = v.kids[0], s = says(k, this.text);
    return k.tag === 'elementReference' ? this.ref(s) : k.tag === 'stringValue' ? bare ? s : s ? `“${cut(flat(plainText(s)), 90)}”` : 'an empty text' : k.tag === 'numberValue' ? s.replace(/\.0+$/, '') : s || 'nothing';
  }
  /* `$Record.StageName` is a field of the record that started the flow. A step is called by its label. */
  ref(s) { const [a, ...rest] = s.split('.'), p = this.parts.get(low(a)); if (p && p.step && p.label) return p.label + (rest.length ? ' › ' + rest.join('.') : p.type === 'create records' ? ' › Id' : ''); return s; }
  condition(c, name) {
    const left = this.ref(this.say(c, name || 'leftValueReference')), op = this.say(c, 'operator'), right = one(c, 'rightValue') || one(c, 'value'), v = this.value(right);
    if (FLAG[op]) return `${left} ${FLAG[op][v === 'false' ? 1 : 0]}`; return `${left} ${TEST[op] || words(op)} ${v}`;
  }
  conditions(list_, logic, name) {
    const c = list_.map(x => this.condition(x, name)), l = low(logic || 'and'); if (!c.length) return ''; if (l === 'and' || c.length < 2) return c.join(' and '); if (l === 'or') return c.join(' or ');
    return flat(logic.replace(/\d+/g, d => c[d - 1] || d).replace(/\bAND\b/g, 'and').replace(/\bOR\b/g, 'or').replace(/\bNOT\b/g, 'not'));
  }
  /* The object that the records behind a name belong to. */
  objectOf(name, deep = 0) {
    const [a, ...rest] = (name || '').split('.'); if (rest.length || deep > 5) return ''; if (/^\$Record(__Prior)?$/i.test(a)) return this.object; const p = this.parts.get(low(a)); if (!p) return ''; const S = t => this.say(p.e, t);
    return S('objectType') || S('object') || S('outputSObjectType') || (p.type === 'loop' || p.type === 'collection' ? this.objectOf(S('collectionReference'), deep + 1) : '');
  }
  /* What starts this flow, in words. */
  when() {
    const s = this.start && this.start.e, o = this.object;
    if (this.on.length && this.on[0] !== 'publish') return `${this.trigger === 'RecordBeforeSave' ? 'Just before' : this.trigger === 'RecordBeforeDelete' ? 'Just before' : 'After'} ${an(o || 'record')} is ${list(this.on.map(x => DONE[x]), 'or')}`;
    if (this.on.length) return `When ${an(o || 'platform event')} is published`;
    if (this.trigger === 'Scheduled') { const c = s && one(s, 'schedule'); return c ? this.schedule(c) + (o ? `, for every ${o} that fits` : '') : 'On a schedule'; }
    if (this.kind === 'screen flow') return 'When a person opens it'; if (/orchestr/.test(this.kind)) return 'When the orchestration starts'; return 'When another part starts it';
  }
  schedule(c) { const f = this.say(c, 'frequency'), t = this.say(c, 'startTime').slice(0, 5), d = this.say(c, 'startDate'); return f === 'Once' ? `Once, on ${d}${t ? ' at ' + t : ''}` : `${({Daily: 'Every day', Weekly: 'Every week', Hourly: 'Every hour'})[f] || words(f)}${t ? ' at ' + t : ''}${d ? `, from ${d}` : ''}`; }
  path_(p) {
    const n = +this.say(p, 'offsetNumber'), unit = low(this.say(p, 'offsetUnit')).replace(/s$/, ''), src = this.say(p, 'recordField') || 'the save'; if (/AsyncAfterCommit/.test(this.say(p, 'pathType'))) return this.say(p, 'label') || 'Right after the save, on its own';
    const at = !this.say(p, 'offsetNumber') ? '' : n ? `${Math.abs(n)} ${unit}${Math.abs(n) === 1 ? '' : 's'} ${n < 0 ? 'before' : 'after'} ${src}` : `at ${src}`; return this.say(p, 'label') ? this.say(p, 'label') + (at ? `, ${at}` : '') : at || 'Later';
  }

  /* What a step does: `short` for a tile, `sum` as a sentence, and `rows` of [what, text] for its card. */
  describe(p) {
    const {e} = p, S = t => this.say(e, t), A = t => all(e, t), rows = [], row = (a, b) => { if (b) rows.push([a, cut(flat(b), MOST)]); }, name = r => this.ref(r);
    const filters = () => this.conditions(A('filters'), S('filterLogic'), 'field'), sets = tag => A(tag).map(x => `${this.say(x, 'field')} = ${this.value(one(x, 'value'))}`);
    const gives = tag => { for (const x of A(tag)) row('Gives', `${this.say(x, 'name')} = ${this.value(one(x, 'value'))}`); }, takes = () => { for (const x of A('outputParameters').concat(A('outputAssignments'))) row('Keeps', `${this.say(x, 'name') || this.say(x, 'field')} in ${this.say(x, 'assignToReference')}`); };
    let short = '', sum = '';
    switch (p.type) {
      case 'start': {
        sum = this.when() + '.'; short = this.object || (this.kind === 'screen flow' ? 'opened by a person' : ''); row('Starts', this.when()); const f = S('filterFormula') || filters(); row(this.on.length ? 'Only if' : 'For', f);
        if (S('doesRequireRecordChangedToMeetCriteria') === 'true') row('And', 'only when the record did not fit before this save'); for (const x of A('scheduledPaths')) row('Also', this.path_(x)); if (S('flowRunAsUser')) row('Runs as', words(S('flowRunAsUser'))); if (this.on.length && this.trigger === 'RecordBeforeSave') row('Good to know', 'Changes to this record are saved without a save of their own.'); break;
      }
      case 'get records': { const o = S('object'), held = this.parts.get(low(S('outputReference'))), first = S('getFirstRecordOnly') ? S('getFirstRecordOnly') === 'true' : !(held && this.say(held.e, 'isCollection') === 'true'), f = filters(); short = o; sum = `Gets ${first ? 'the first ' + o : `all ${o} records`}${f ? ` where ${f}` : ''}.`; row('Object', o); row('Where', f || 'no conditions, so every record counts'); row('Sorted by', S('sortField') && `${S('sortField')}${/desc/i.test(S('sortOrder')) ? ', last first' : ''}`); row('Takes', first ? 'only the first record' : S('limit') ? `at most ${this.value(one(e, 'limit'))} records` : 'all records'); row('Fields', A('queriedFields').map(x => says(x, this.text)).join(', ')); row('Kept in', S('outputReference')); takes(); break; }
      case 'create records': case 'update records': case 'delete records': {
        const verb = {create: 'Creates', update: 'Updates', delete: 'Deletes'}[p.type.split(' ')[0]], r = S('inputReference'), o = S('object') || this.objectOf(r), f = filters(), v = sets('inputAssignments'), own = /^\$Record$/i.test(r), held = this.parts.get(low(r)), single = held && (HOLDS[held.e.tag] ? this.say(held.e, 'isCollection') !== 'true' : held.type === 'loop' || held.type === 'get records' && this.say(held.e, 'getFirstRecordOnly') !== 'false'); short = o || r;
        sum = own ? `${verb} the ${o || 'record'} that started this flow${v.length ? `: ${v.join(', ')}` : ''}.` : r ? `${verb} the ${single ? o || 'record' : o ? o + ' records' : 'records'} ${held && held.step ? 'from' : 'in'} ${name(r)}.` : `${verb} ${p.type[0] === 'c' ? an(o) + (v.length ? ` with ${v.join(', ')}` : '') : `every ${o}${f ? ` where ${f}` : ''}${v.length ? `, and sets ${v.join(', ')}` : ''}`}.`;
        row('Object', o); row('Records', own ? 'the record that started this flow' : r && name(r)); row('Where', f); for (const x of v) row('Sets', x); row('Keeps', S('assignRecordIdToReference') && `the new Id in ${S('assignRecordIdToReference')}`); break;
      }
      case 'roll back records': sum = 'Undoes every change to records that this run made so far.'; break;
      case 'decision': { const r = A('rules'), d = S('defaultConnectorLabel') || 'Default Outcome'; short = r.map(x => this.say(x, 'label')).join(' / '); sum = r.length > 5 ? `Chooses between ${r.length} outcomes and ${d}.` : `Chooses between ${list([...r.map(x => this.say(x, 'label')), d], 'and')}.`; for (const x of r) row(this.say(x, 'label'), this.conditions(all(x, 'conditions'), this.say(x, 'conditionLogic')) + (this.say(x, 'doesRequireRecordChangedToMeetCriteria') === 'true' ? ', and that was not so before this save' : '') || 'no conditions'); row(d, 'in every other case'); break; }
      case 'assignment': { const v = A('assignmentItems').map(x => { const op = this.say(x, 'operator'), a = this.ref(this.say(x, 'assignToReference')), b = this.value(one(x, 'value')); return (SET[op] || ((a, b) => `${a}: ${words(op)} ${b}`))(a, b); }); short = list([...new Set(A('assignmentItems').map(x => this.say(x, 'assignToReference')))].slice(0, 3)); sum = v.length ? cut(v.join(', '), 200).replace(/^./, c => /^(add|take|put|remove|keep) /.test(v[0]) ? c.toUpperCase() : c) + '.' : ''; for (const x of v) row('Sets', x); break; }
      case 'loop': { const c = S('collectionReference'), o = this.objectOf(c); short = name(c); sum = `Goes through ${o ? `each ${o}` : 'each item'} in ${name(c)}, one at a time.`; row('Goes through', name(c)); row('Order', S('iterationOrder') === 'Desc' ? 'last to first' : 'first to last'); row('Each one is in', S('assignNextValueToReference')); break; }
      case 'screen': { const f = (function walk(x) { return all(x, 'fields').flatMap(y => [y, ...walk(y)]); })(e), title = x => { const t = this.say(x, 'fieldType'); return t === 'DisplayText' ? null : /Region|Column/.test(t) ? null : plainText(this.say(x, 'fieldText')) || this.say(x, 'extensionName').replace(/^\w+:/, '') || this.say(x, 'name'); }, asks = f.map(title).filter(Boolean); short = asks.length ? asks.slice(0, 3).join(', ') : 'a message'; sum = asks.length ? `Shows a screen that asks for ${list(asks.slice(0, 5).concat(asks.length > 5 ? [`${asks.length - 5} more`] : []))}.` : 'Shows a message.';
        for (const x of f) { const t = this.say(x, 'fieldType'); if (t === 'DisplayText') row('Text', plainText(this.say(x, 'fieldText'))); else if (title(x)) row(({InputField: 'Input', DropdownBox: 'Choice', RadioButtons: 'Choice', MultiSelectCheckboxes: 'Choices', MultiSelectPicklist: 'Choices', LargeTextArea: 'Long text', PasswordField: 'Password', ComponentInstance: 'Component', ObjectProvided: 'Field'})[t] || words(t), title(x) + (this.say(x, 'dataType') ? `, ${words(this.say(x, 'dataType'))}` : '') + (this.say(x, 'isRequired') === 'true' ? ', required' : '')); const v = one(x, 'visibilityRule'); if (v) row('Shown if', `${this.conditions(all(v, 'conditions'), this.say(v, 'conditionLogic'))} (${title(x) || 'text'})`); } break; }
      case 'action': case 'Apex action': { const t = S('actionType') || 'apex', a = S('actionName') || S('apexClass'); short = t === 'apex' ? a : /^email/.test(t) ? 'email' : a; sum = t === 'apex' ? `Runs the Apex class ${a}.` : t === 'emailSimple' ? 'Sends an email.' : t === 'emailAlert' ? `Sends the email alert ${a}.` : t === a ? `Runs the action “${words(a)}” of Salesforce.` : `Runs ${a}, ${an(words(t))}.`; row('Action', t === a ? words(a) : `${a}${t === 'apex' ? ', in Apex' : `, ${words(t)}`}`); gives('inputParameters'); takes(); row('Timing', ({CurrentTransaction: 'in the same transaction', NewTransaction: 'in a transaction of its own'})[S('flowTransactionModel')]); break; }
      case 'subflow': short = S('flowName'); sum = `Runs the flow ${S('flowName')}.`; row('Flow', S('flowName')); gives('inputAssignments'); takes(); break;
      case 'wait': { const w = A('waitEvents'); short = w.map(x => this.say(x, 'label')).join(' / '); sum = `Waits${w.length ? ' for ' + list(w.map(x => this.say(x, 'label') || 'an event'), 'or') : ''}.`; for (const x of w) row(this.say(x, 'label') || 'Event', [words(this.say(x, 'eventType')), ...all(x, 'inputParameters').map(y => `${this.say(y, 'name')} = ${this.value(one(y, 'value'))}`), this.conditions(all(x, 'conditions'), this.say(x, 'conditionLogic'))].filter(Boolean).join(', ')); row('Until', S('resumeDate') || S('duration') && `${S('duration')} ${low(S('durationUnit'))}`); break; }
      case 'collection': { const t = S('collectionProcessorType') || S('elementSubtype'), c = name(S('collectionReference')); short = c; const f = S('formula') || this.conditions(A('conditions'), S('conditionLogic')); sum = /Sort/.test(t) ? `Sorts ${c}${A('sortOptions').length ? ` by ${list(A('sortOptions').map(x => this.say(x, 'sortField') || 'value'))}` : ''}${S('limit') ? ` and keeps at most ${S('limit')}` : ''}.` : /Filter/.test(t) ? `Keeps from ${c} only what fits${f ? `: ${f}` : ''}.` : `Works on the list ${c}.`; row('List', c); row('Keeps', /Filter/.test(t) && f); for (const x of A('sortOptions')) row('Sorted by', `${this.say(x, 'sortField') || 'value'}${/desc/i.test(this.say(x, 'sortOrder')) ? ', last first' : ''}`); break; }
      case 'transform': short = S('objectType') || words(S('dataType')); sum = `Makes ${S('isCollection') === 'true' ? 'a list of ' : ''}${short || 'new data'} out of other data.`; for (const v of A('transformValues').flatMap(x => all(x, 'transformValueActions'))) row('Sets', `${this.say(v, 'outputFieldApiName') || words(this.say(v, 'transformType'))}${one(v, 'value') ? ` = ${this.value(one(v, 'value'))}` : ''}`); break;
      case 'error message': { const t = A('customErrorMessages').map(x => plainText(this.say(x, 'errorMessage'))); short = cut(t.join(' '), 60); sum = `Stops the save and shows “${cut(t.join(' '), 160)}”.`; for (const x of A('customErrorMessages')) row('Error', plainText(this.say(x, 'errorMessage')) + (this.say(x, 'fieldSelection') ? `, at ${this.say(x, 'fieldSelection')}` : '')); break; }
      case 'stage': { const t = A('stageSteps'); short = list(t.map(x => this.say(x, 'label'))); sum = t.length ? `Does ${list(t.map(x => this.say(x, 'label')))}.` : ''; for (const x of t) row(this.say(x, 'label') || 'Step', `${this.say(x, 'actionName')}, ${words(this.say(x, 'actionType'))}`); break; }
      case 'end': sum = 'The flow ends here.'; break;
    }
    const d = S('description'); if (d) rows.unshift(['Note', cut(flat(d), MOST)]); return {short: cut(flat(short), 120), sum: cut(flat(sum), 300), rows};
  }
  describeHeld(p) {
    const {e} = p, S = t => this.say(e, t), many = S('isCollection') === 'true', type = S('objectType') || S('apexClass') || words(S('dataType') || (p.type === 'text template' ? 'text' : '')), way = S('isInput') === 'true' ? S('isOutput') === 'true' ? 'comes in and goes out' : 'comes in' : S('isOutput') === 'true' ? 'goes out' : '';
    const formula = S('expression'), rows = []; if (type) rows.push(['Type', many ? `list of ${type}` : type]); if (way) rows.push(['Use', way]); if (one(e, 'value')) rows.push(['Value', this.value(one(e, 'value'))]); if (formula) rows.push(['Formula', cut(flat(formula), MOST)]); if (S('text')) rows.push(['Text', cut(plainText(S('text')), MOST)]); if (S('choiceText')) rows.push(['Shown as', plainText(S('choiceText'))]); if (S('object') && !S('objectType')) rows.push(['Object', S('object')]); if (S('picklistField')) rows.push(['Picklist', `${S('picklistObject')}.${S('picklistField')}`]); const d = S('description'); if (d) rows.unshift(['Note', cut(flat(d), MOST)]);
    return {short: [many ? `list of ${type}` : type, way].filter(Boolean).join(', '), sum: d || (formula ? cut(flat(formula), 200) : `${many ? 'A list of' : cap(an(type || 'value').split(' ')[0])} ${type || 'value'}${way ? ` that ${way}` : ''}.`), rows};
  }
  /* Every way out of a step: [where it goes, name of the branch, tone, element]. Without a target, the flow ends there. */
  ways(p) {
    const {e} = p, out = [], S = (x, t) => this.say(x, t), go = (c, label = '', tone = '') => out.push([c ? S(c, 'targetReference') : '', label, tone, c || e]);
    if (e.tag === 'startElementReference') return [[says(e, this.text), '', '', e]]; const on = one(e, 'connector');
    if (p.type === 'decision') { for (const r of all(e, 'rules')) go(one(r, 'connector'), S(r, 'label') || S(r, 'name')); go(one(e, 'defaultConnector'), S(e, 'defaultConnectorLabel') || 'Default Outcome', 'else'); }
    else if (p.type === 'loop') { go(one(e, 'nextValueConnector'), 'For each'); go(one(e, 'noMoreValuesConnector'), 'After the last', 'else'); }
    else if (p.type === 'wait') { for (const w of all(e, 'waitEvents')) go(one(w, 'connector'), S(w, 'label') || S(w, 'name')); if (on || !all(e, 'waitEvents').length) go(on); if (one(e, 'defaultConnector')) go(one(e, 'defaultConnector'), S(e, 'defaultConnectorLabel') || 'Otherwise', 'else'); }
    else if (p.type === 'start') { const later = all(e, 'scheduledPaths'); go(on, later.length ? 'Right away' : ''); for (const s of later) go(one(s, 'connector'), this.path_(s)); }
    else { const more = all(e, 'connectors'); if (more.length) more.forEach(c => go(c)); else if (!/^(end|error message)$/.test(p.type) || on) go(on); }
    for (const f of all(e, 'faultConnector')) go(f, 'Fault', 'fault'); return out;
  }
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

/* ---- Everything that link() finds out ---- */
class Salesforce {
  constructor(m) {
    this.m = m; this.runs = []; this.flows = new Map(); this.classes = new Map(); this.triggers = []; this.rules = []; this.fired = [];
    for (const [path, t] of m.trees) if (t.id === 'flow') { const f = new Flow(m, path); if (f.start || f.parts.size) { const old = this.flows.get(low(f.api)); if (!old || !old.active) this.flows.set(low(f.api), f); } }
    for (const [id, x] of m.info) if (x.L.id === 'apex') { const n = m.ids.get(id), top = m.ids.get(n.parent); if (n.kind !== 'method' && x.def.name && top && top.kind === 'file') this.classes.set(low(x.def.name.text), id); }
  }
  test(path) { return this.m.types.files.get(path).test; }
  find(t) { this.m.types.found.push({end: t.line, ...t}); }
  /* An Apex class or one of its methods, as another file writes it: Name, Outer.Inner or namespace.Name. */
  cls(name) { if (!name) return null; const p = name.split('.'), a = this.classes.get(low(p[0])); if (!a) return p.length > 1 ? this.classes.get(low(p[p.length - 1])) || null : null; return p.length > 1 && this.member(a, p[1]) || a; }
  member(id, name, d = 0) { for (const [k, v] of this.m.members.get(id) || []) if (low(k) === low(name)) return v; if (d < 6) for (const b of this.m.bases.get(id) || []) { const r = this.member(b, name, d + 1); if (r) return r; } return null; }
  method(name) { const i = name.lastIndexOf('.'); const c = i > 0 && this.cls(name.slice(0, i)); return c ? this.member(c, name.slice(i + 1)) || c : null; }
  marked(id, note) { const x = this.m.info.get(id); return !!x && new RegExp('^\\s*(?:@\\w+(?:\\([^)]*\\))?\\s*)*@' + note + '\\b', 'i').test(x.at.text.slice(0, 600)); }
  invocable(c) { if (!c) return null; for (const [, v] of this.m.members.get(c) || []) if (this.marked(v, 'InvocableMethod')) return v; return this.member(c, 'invoke') || c; }
  placeAt(path, from, to, kind, index, length, more) {
    if (!from || !to || from === to) return null; const line = this.m.types.lineOf(path, index), start = this.m.types.files.get(path).starts[line - 1], col = index - start, end = this.m.lines.get(path)[line - 1].length;
    this.m.place(from, to, kind, line, col, Math.min(end, col + length)); const e = this.m.edges.get(from + '\n' + to + '\n' + kind), s = e.sites.find(s => s.line === line && s.startCol === col); if (more) Object.assign(s, more); return s;
  }

  flow(f) {
    const {m, path, text} = f, stepped = [...f.parts.values()], reach = new Set();
    f.file.name = f.label; f.file.nativeKind = 'Salesforce flow'; const doc = f.say(f.top, 'description'); f.file.doc = doc || null; f.file.summary = doc ? flat(doc) : cap(an(f.kind)) + '. ' + f.when() + '.';
    f.file.flow = {kind: f.kind, status: f.status, when: f.when(), object: f.object || null, start: f.start ? f.start.id : null, api: f.api, order: f.order, runs: ({SystemModeWithoutSharing: 'as the system, with access to every record', SystemModeWithSharing: 'as the system, within the sharing rules'})[f.say(f.top, 'runInMode')] || null};
    f.file.says = [['Starts', f.when()], ['Only if', f.start && (f.describe(f.start).rows.find(r => r[0] === 'Only if') || [])[1]], ['Status', {Active: 'active', Draft: 'draft, so it does not run', Obsolete: 'turned off, so it does not run', InvalidDraft: 'draft with errors, so it does not run'}[f.status] || f.status], ['Kind', f.kind], ['Runs', f.file.flow.runs], ['Order', f.order && String(f.order)], ['API name', f.api]].filter(r => r[1]);
    for (const p of stepped) {
      const d = p.step ? f.describe(p) : f.describeHeld(p), n = p.n; n.name = p.type === 'start' ? 'Start' : p.label || p.api || cap(p.type); n.nativeKind = p.type; n.says = d.rows; const note = f.say(p.e, 'description'); n.doc = note || null; n.summary = p.step ? d.sum || note : note || d.sum; n.signature = null;
      n.short = d.short; if (p.step) n.step = {type: p.type, short: d.short};
    }
    for (const p of stepped.filter(p => p.step)) {
      const ends = [];
      for (const [to, label, tone, e] of f.ways(p)) { const t = to && f.parts.get(low(to)); if (!t) { ends.push(tone ? [label, tone] : [label]); continue; } this.placeAt(path, p.id, t.id, 'next', e.start, e.tag.length + 1, {...(label ? {label: cut(flat(label), 80)} : {}), ...(tone ? {tone} : {})}); if (p.type === 'loop' && label === 'For each') p.body = t; }
      if (ends.length) p.n.step.ends = ends;
    }
    /* Steps that no way leads to. */
    if (f.start) { const go = [f.start.id], from = new Map(); for (const p of stepped) from.set(p.id, []); for (const e of m.edges.values()) if (e.kind === 'next' && from.has(e.from)) from.get(e.from).push(e.to); while (go.length) { const x = go.pop(); if (reach.has(x)) continue; reach.add(x); go.push(...from.get(x)); } for (const p of stepped) if (p.step && !reach.has(p.id)) p.n.step.lost = true; }
    /* What a step uses of what the flow holds and of earlier steps. */
    for (const p of stepped) for (const x of text.slice(p.e.start, p.e.end).matchAll(/<(\w*[rR]eference|elementReference|recordField)\s*>\s*([\w$.]+)|\{!\s*([\w$]+(?:\.[\w]+)*)|<expression\s*>([^<]*)/g)) {
      if (x[1] === 'targetReference') continue; for (const w of x[4] ? decode(x[4]).match(/[A-Za-z_]\w*/g) || [] : [(x[2] || x[3]).split('.')[0]]) { const t = f.parts.get(low(w)); if (t && t !== p && t.type !== 'start') this.placeAt(path, p.id, t.id, 'references', p.e.start + x.index, x[0].length); }
    }
    for (const p of stepped) this.stepOut(f, p); this.starts(f);
  }
  /* Where a step leaves the flow. */
  stepOut(f, p) {
    const {e, id, line} = p, S = t => f.say(e, t), at = (tag, to, kind = 'calls') => { const x = one(e, tag) || e; return this.placeAt(f.path, id, to, kind, x.from || x.start, says(x, f.text).length || 4); }, end = f.m.types.lineOf(f.path, e.end - 1);
    const db = (op, o) => this.find({node: id, line, end, type: 'database', system: DATA, op, detail: o || null}), save = (verb, o) => { db(verb === 'delete' ? 'deletes' : 'writes', o); this.runs.push({path: f.path, node: id, index: e.start, length: e.tag.length + 1, object: o, on: DML[verb]}); };
    switch (p.type) {
      case 'get records': db('reads', S('object')); break;
      case 'create records': case 'update records': case 'delete records': { const r = S('inputReference'), o = S('object') || f.objectOf(r); if (isEvent(o)) { this.find({node: id, line, end, type: 'queue', system: EVENTS, op: 'sends', detail: o}); this.runs.push({path: f.path, node: id, index: e.start, length: e.tag.length + 1, object: o, on: ['publish']}); break; } if (f.trigger === 'RecordBeforeSave' && /^\$Record$/i.test(r)) { db('writes', o); break; } save({c: 'insert', u: 'update', d: 'delete'}[p.type[0]], o); break; }
      case 'subflow': { const t = this.flows.get(low(S('flowName'))); if (t && t.start) { at('flowName', t.start.id); p.n.short = p.n.step.short = t.label; p.n.summary = `Runs the flow “${t.label}”.`; } break; }
      case 'Apex action': { const t = this.cls(S('apexClass')); if (t) at('apexClass', this.invocable(t)); break; }
      case 'action': {
        const t = S('actionType'), a = S('actionName'); if (t === 'apex') { const c = this.cls(a), to = this.invocable(c); if (to) { at('actionName', to); const x = f.m.info.get(to), l = x && x.at.text.slice(0, 900).match(/@InvocableMethod\s*\([^)]*?label\s*=\s*'([^']+)'/i); if (l) p.n.short = p.n.step.short = l[1]; } }
        else if (t === 'flow') { const x = this.flows.get(low(a)); if (x && x.start) at('actionName', x.start.id); }
        else if (/^email/.test(t)) { this.find({node: id, line, end, type: 'email', system: 'Email', op: 'sends', detail: null}); const r = this.rules.find(r => r.type === 'email alert' && low(`${r.object}.${r.name}`) === low(a)); if (r) at('actionName', r.id, 'references'); }
        else if (t === 'externalService') this.find({node: id, line, end, type: 'request', system: a.split('.')[0], op: null, detail: a.split('.').slice(1).join('.') || null}); break;
      }
      case 'screen': for (const x of f.text.slice(e.start, e.end).matchAll(/<extensionName\s*>\s*c:(\w+)/g)) { const c = this.component(x[1]); if (c) this.placeAt(f.path, id, c, 'references', e.start + x.index + x[0].length - x[1].length, x[1].length); } break;
      case 'stage': for (const x of all(e, 'stageSteps')) { const t = this.flows.get(low(f.say(x, 'actionName'))), n = one(x, 'actionName'); if (t && t.start && n) this.placeAt(f.path, id, t.start.id, 'calls', n.from, says(n, f.text).length); } break;
      case 'variable': { const a = one(e, 'apexClass'), c = a && this.cls(says(a, f.text)); if (c) at('apexClass', c, 'references'); }
    }
  }
  starts(f) {
    if (!f.start) return; const {id, line} = f.start, when = f.on.map(x => DONE[x]).join(', '), t = {node: id, line, entry: true}; if (!f.active) return void (f.file.flow.idle = true);
    if (f.on.length && f.object) this.find({...t, type: isEvent(f.object) ? 'event' : 'record', detail: f.object, op: (f.trigger === 'RecordBeforeSave' || f.trigger === 'RecordBeforeDelete' ? 'before it is ' : f.on[0] === 'publish' ? '' : 'after it is ') + when});
    else if (f.trigger === 'Scheduled') this.find({...t, type: 'schedule', detail: f.label, op: low(f.when()[0]) + f.when().slice(1)}); else if (f.kind === 'screen flow') this.find({...t, type: 'screen', detail: f.label, op: null});
  }

  /* -- validation and workflow rules -- */
  ruleFile(path) {
    const m = this.m, text = m.files[path], doc = read(text), top = doc.kids[0] || doc, object = (path.match(/(?:^|\/)objects\/([^\/]+)\//) || [])[1] || base(path).split('.')[0], S = (e, t) => says(one(e, t), text), T = {validationRules: 'validation rule', ValidationRule: 'validation rule', rules: 'workflow rule', fieldUpdates: 'field update', alerts: 'email alert', outboundMessages: 'outbound message', tasks: 'task'};
    const file = m.ids.get(path), made = []; file.nativeKind = 'Salesforce rules'; if (/validationRule-meta/i.test(path)) file.name = S(top, 'fullName') || file.name;
    for (const e of top.tag === 'ValidationRule' ? [top] : top.kids) {
      const type = T[e.tag], line = m.types.lineOf(path, e.start), id = type && m.leafAt(path, line), n = id && m.ids.get(id); if (!n || n.range.startLine !== line && e !== top) continue;
      let title = S(e, 'fullName'); try { title = decodeURIComponent(title); } catch {} n.name = title || n.name;
      const r = {id, n, e, type, object, path, name: title, active: S(e, 'active') !== 'false', on: ['insert', 'update']}, rows = [], row = (a, b) => { if (b) rows.push([a, cut(flat(b), MOST)]); }; made.push(r); this.rules.push(r); const note = S(e, 'description'); row('Note', note);
      if (type === 'validation rule') { row('Refuses the save if', S(e, 'errorConditionFormula')); row('Shows', S(e, 'errorMessage')); row('At', S(e, 'errorDisplayField')); n.summary = `Refuses to save ${an(object)}: “${S(e, 'errorMessage')}”.`; }
      else if (type === 'workflow rule') { const t = S(e, 'triggerType'); if (t === 'onCreateOnly') r.on = ['insert']; const c = all(e, 'criteriaItems').map(x => `${S(x, 'field')} ${words(S(x, 'operation')).replace('equals', '=').replace('not equal', '≠')} ${S(x, 'value') || S(x, 'valueField') || 'nothing'}`); row('If', S(e, 'formula') || c.join(' and ')); for (const a of all(e, 'actions')) row('Then', `${S(a, 'name')}, ${words(S(a, 'type'))}`); for (const w of all(e, 'workflowTimeTriggers')) for (const a of all(w, 'actions')) row('Later', `${S(a, 'name')}, ${S(w, 'timeLength')} ${words(S(w, 'workflowTimeTriggerUnit'))} on`); n.summary = `When ${an(object)} is ${list(r.on.map(x => DONE[x]), 'or')}${rows.some(x => x[0] === 'Then') ? `: ${list(rows.filter(x => x[0] === 'Then').map(x => x[1].split(',')[0]))}` : ''}.`; r.does = all(e, 'actions').concat(all(e, 'workflowTimeTriggers').flatMap(w => all(w, 'actions'))).map(a => ({name: S(a, 'name'), a})); }
      else { row('Field', S(e, 'field')); row('Becomes', S(e, 'literalValue') || S(e, 'formula') || S(e, 'lookupValue')); row('Template', S(e, 'template')); row('To', all(e, 'recipients').map(x => S(x, 'recipient') || words(S(x, 'type'))).concat(all(e, 'ccEmails').map(x => says(x, text))).join(', ')); row('Address', S(e, 'endpointUrl')); n.summary = type === 'field update' ? `Sets ${object}.${S(e, 'field')}.` : note; }
      if (!r.active) { rows.unshift(['Off', 'this rule is not active']); n.idle = true; } n.says = rows; n.doc = note || null; n.signature = null; if (type === 'validation rule' || type === 'workflow rule') { if (r.active) this.find({node: id, line, type: 'record', entry: true, detail: object, op: (type === 'validation rule' ? 'checks before it is ' : 'after it is ') + r.on.map(x => DONE[x]).join(', ')}); }
      if (type === 'email alert') this.find({node: id, line, type: 'email', system: 'Email', op: 'sends', detail: null});
    }
    for (const r of made) for (const d of r.does || []) { const t = made.find(x => x.name === d.name && x !== r); if (t) this.placeAt(path, r.id, t.id, 'references', d.a.start, 8); }
  }

  /* -- Apex -- */
  apex(path) {
    const m = this.m, {tree} = m.trees.get(path), k = m.linker(path), test = this.test(path), src = m.files[path], leafOf = n => m.leafAt(path, n.startPosition.row + 1), own = n => src.slice(n.startIndex, n.endIndex), fnOf = n => { for (let p = n; p; p = p.parent) if (/^(method|constructor|trigger)_declaration$/.test(p.type)) return p; return null; }, clsOf = n => { for (let p = n; p; p = p.parent) if (p.type === 'class_declaration') { const id = m.defs.get(path).get(p.id); if (id) return id; } return null; };
    for (const n of tree.rootNode.descendantsOfType('trigger_declaration')) {
      const id = m.defs.get(path).get(n.id), object = own(field(n, 'object')), on = [...n.descendantsOfType('trigger_event')].map(e => low(e.text).split(/\s+/)); if (!id) continue; const x = m.ids.get(id), ev = [...new Set(on.map(e => e[1]))]; x.name = own(field(n, 'name')); this.triggers.push({id, path, name: x.name, object, on});
      if (test) continue; const say = w => { const l = on.filter(e => e[0] === w).map(e => DONE[e[1]]); return l.length ? `${w} it is ${list(l, 'or')}` : ''; }; if (!x.doc) x.summary = `Runs ${list([say('before'), say('after')].filter(Boolean)).replace(/\bit is/, an(object) + ' is')}.`; x.says = [['Object', object], ...['before', 'after'].map(w => [cap(w), list(on.filter(e => e[0] === w).map(e => DONE[e[1]]))]).filter(r => r[1])];
      this.find({node: id, line: n.startPosition.row + 1, type: isEvent(object) ? 'event' : 'record', entry: true, detail: object, op: isEvent(object) ? 'published' : list([say('before'), say('after')].filter(Boolean))});
    }
    if (test) return;
    const text = t => !t ? '' : flat(t.table === tree.rootNode.table ? own(t) : t.text), inner = t => { t = t.replace(/\s/g, ''); for (let x; (x = t.match(/^(?:List|Set|Iterable|Iterator)<(.*)>$/i)) || (x = t.match(/^(.*)\[\]$/)) || (x = t.match(/^Map<[^,<]*,(.*)>$/i));) t = x[1]; return t; };
    /* The type of a value, as far as it is written down near by. */
    const typeOf = (n, d = 0) => {
      if (!n || d > 6) return ''; const fn = fnOf(n), env = fn ? k.envOf(fn) : new Map();
      const known = v => v && (v.type ? text(v.type) : v.value && v.value !== n ? typeOf(v.value, d + 1) : ''), ofField = (c, name) => { for (let x = c, i = 0; x && i < 5; i++) { const f = m.fields.get(x); if (f && f.has(name)) return known(f.get(name)) || ''; const p = m.ids.get(x).parent, b = (m.bases.get(x) || [])[0]; x = b || (m.ids.get(p) && m.ids.get(p).kind === 'class' ? p : null); } return ''; };
      switch (n.type) {
        case 'identifier': { const v = env.get(n.text); let t = v ? known(v) : ofField(clsOf(n), n.text); if (/^(List|Set)?<?s?object>?(\[\])?$/i.test(t.replace(/\s/g, ''))) t = v && v.value ? typeOf(v.value, d + 1) || t : filled(n.text, fn, d) || t; return t; }
        case 'object_creation_expression': case 'cast_expression': return text(field(n, 'type')); case 'array_creation_expression': return text(field(n, 'type')); case 'parenthesized_expression': return typeOf(kids(n)[0], d + 1); case 'array_access': return inner(typeOf(field(n, 'array') || kids(n)[0], d + 1)); case 'ternary_expression': return typeOf(field(n, 'consequence'), d + 1) || typeOf(field(n, 'alternative'), d + 1);
        case 'query_expression': return from(n)[0] || '';
        case 'field_access': { const o = field(n, 'object'), p = field(n, 'field'); if (low(o.text) === 'trigger') { const t = this.triggers.find(t => t.path === path); return t ? t.object : ''; } if (o.type === 'this') return ofField(clsOf(n), p.text); const c = this.cls(o.type === 'identifier' && !env.has(o.text) ? o.text : inner(typeOf(o, d + 1))); return c ? ofField(c, p.text) : ''; }
        case 'method_invocation': { const o = field(n, 'object'), id = field(n, 'name').text; if (o && /^(values|get|remove|clone|deepClone|new|iterator|next)$/i.test(id)) { const t = typeOf(o, d + 1); if (t) return /^(get|remove|next)$/i.test(id) ? inner(t) : t; } const e = k.resolve(k.L.norm(n, k.L).fn, {env, cls: clsOf(n)}), x = e && e.k === 'def' && m.info.get(e.n); return x && x.def.returns ? text(x.def.returns) : ''; }
      }
      return '';
    };
    /* A list of any records shows what it holds where something is put into it. */
    const filled = (name, fn, d) => { if (!fn) return ''; const all_ = new Set(); for (const c of fn.descendantsOfType('method_invocation')) { const o = field(c, 'object'), a = field(c, 'arguments'); if (o && o.text === name && /^add(All)?$/i.test(field(c, 'name').text) && a && kids(a).length) { const t = inner(typeOf(kids(a)[kids(a).length - 1], d + 2)); if (t) all_.add(t); } } return all_.size === 1 ? [...all_][0] : ''; };
    const from = q => { const b = kids(q)[0], out = []; if (!b) return out; for (const c of kids(b)) if (c.type === 'from_clause') { const s = kids(c)[0], t = s && own(s).split(/\s/)[0]; if (t && !t.includes('.')) out.push(t); } if (!out.length) for (const s of b.descendantsOfType('sobject_return')) out.push(own(s).split(/[\s(]/)[0]); return out; };
    const objectOf = n => { const t = inner(typeOf(n)); return !t || /^(s?object|id|string)$/i.test(t) || this.cls(t) || !/^\w+$/.test(t) ? null : t; };
    const db = (n, op, detail) => { const id = leafOf(n); if (id) this.find({node: id, line: n.startPosition.row + 1, end: n.endPosition.row + 1, type: 'database', system: DATA, op, detail}); };
    const save = (n, verb, what) => { const o = objectOf(what), id = leafOf(n); if (!id) return; if (isEvent(o)) verb = 'publish'; if (verb === 'publish') this.find({node: id, line: n.startPosition.row + 1, end: n.endPosition.row + 1, type: 'queue', system: EVENTS, op: 'sends', detail: o}); else db(n, verb === 'delete' ? 'deletes' : 'writes', o); if (o) this.runs.push({path, node: id, index: n.startIndex, length: n.text.split('\n')[0].length, object: o, on: DML[verb]}); };
    const job = (n, what, op) => { const t = what && inner(typeOf(what)), c = this.cls(t), id = leafOf(n); if (id) this.find({node: id, line: n.startPosition.row + 1, end: n.endPosition.row + 1, type: 'queue', system: LATER, op: 'sends', detail: t || null}); if (!c || !id) return; const to = this.member(c, 'execute'); this.placeAt(path, id, to || c, 'calls', n.startIndex, n.text.split('\n')[0].length); if (to) this.find({node: to, line: m.ids.get(to).range.startLine, type: 'queue', system: LATER, op: 'handles', detail: m.ids.get(c).name}); };
    for (const n of tree.rootNode.descendantsOfType('query_expression')) for (const o of from(n)) db(n, 'reads', o);
    for (const n of tree.rootNode.descendantsOfType('dml_expression')) { const v = kids(n).find(c => c.type === 'dml_type'), what = field(n, 'target') || kids(n).find(c => !/^dml_/.test(c.type)); if (v && what) save(n, low(v.text), what); }
    for (const n of tree.rootNode.descendantsOfType('method_invocation')) {
      const o = field(n, 'object'), id = low(field(n, 'name').text), on = o ? low(o.text) : '', a = field(n, 'arguments'), args = a ? kids(a) : [], line = n.startPosition.row + 1, leaf = leafOf(n), str = x => x && x.type === 'string_literal' ? x.text.slice(1, -1) : null; if (!leaf) continue;
      if (on === 'database') { if (/^(insert|update|upsert|delete|undelete|merge)(immediate|async)?$/.test(id) && args[0]) save(n, id.replace(/(immediate|async)$/, ''), args[0]); else if (/^(query|querywithbinds|getquerylocator|countquery)/.test(id)) { const f = (args[0] && args[0].type !== 'query_expression' && args[0].text.match(/\bFROM\s+(\w+)/i) || [])[1]; if (args[0] && args[0].type !== 'query_expression') db(n, 'reads', f || null); } else if (id === 'executebatch') job(n, args[0]); }
      else if (on === 'system' && id === 'enqueuejob') job(n, args[0]); else if (on === 'system' && /^schedule(batch)?$/.test(id)) { const w = args[id === 'schedule' ? 2 : 0]; job(n, w); const c = w && this.cls(inner(typeOf(w))); if (c && str(args[1])) (this.crons || (this.crons = new Map())).set(c, clock(str(args[1]).replace(/\?/g, '*'))); }
      else if (on === 'eventbus' && id === 'publish' && args[0]) save(n, 'publish', args[0]); else if (on === 'messaging' && /^sendemail/.test(id)) this.find({node: leaf, line, end: n.endPosition.row + 1, type: 'email', system: 'Email', op: 'sends', detail: null});
      else if (id === 'setendpoint' && args[0]) { const s = this.address(args[0], n, fnOf(n), k, path), v = (fnOf(n) || n).text.match(/\.setMethod\(\s*'(\w+)'/i); this.find({node: leaf, line, end: n.endPosition.row + 1, type: 'request', system: s ? s.host : 'HTTP requests', unknown: !s, op: v ? v[1].toUpperCase() : null, detail: s ? s.path : null}); }
      else if (/^cache\.(org|session)(\.|$)/.test(on) || (/^(cache\.)?(org|session)partition$/i.test(typeOf(o)))) { if (/^(get|put|remove|contains)$/.test(id)) this.find({node: leaf, line, end: n.endPosition.row + 1, type: 'cache', system: 'Platform Cache', op: {get: 'reads', contains: 'reads', put: 'writes', remove: 'deletes'}[id], detail: null}); }
      else if (/^flow\.interview$/.test(on) && id === 'createinterview') { const f = this.flows.get(low(str(args[args.length > 2 ? 1 : 0]))); if (f && f.start) this.placeAt(path, leaf, f.start.id, 'calls', n.startIndex, n.text.split('\n')[0].length); }
    }
    for (const x of src.matchAll(/\bFlow\.Interview\.(\w+)\s*\(/gi)) { const f = this.flows.get(low(x[1])); if (f && f.start) this.placeAt(path, m.leafAt(path, m.types.lineOf(path, x.index)), f.start.id, 'calls', x.index, x[0].length - 1); }
    this.offers(path);
  }
  /* Where a request goes: a named credential, or an address in the text or in a constant that it names. */
  address(a, n, fn, k, path) {
    const look = s => { const c = s.match(/callout:(\w+)([^'"?\s]*)/i); if (c) return {host: c[1], path: c[2] || null}; const u = s.match(/https?:\/\/([\w.-]+)([^'"?\s]*)/); return u && /\./.test(u[1]) ? {host: u[1].replace(/^www\./, ''), path: u[2] || null} : null; }, hit = look(a.text); if (hit) return hit;
    for (const i of [a, ...a.descendantsOfType('identifier')]) { if (i.type !== 'identifier') continue; const v = fn && k.envOf(fn).get(i.text); if (v && v.value) { const r = look(v.value.text); if (r) return r; } for (const l of this.m.files[path].match(new RegExp('\\b' + i.text + '\\s*=[^;]*', 'gi')) || []) { const r = look(l); if (r) return r; } } return null;
  }
  /* What an Apex class offers to the outside: a web service, a scheduled job, an action for flows. */
  offers(path) {
    const m = this.m;
    for (const [id, x] of m.infoIn.get(path)) {
      const n = m.ids.get(id), head = x.at.text.slice(0, 1200).split('{')[0], line = n.range.startLine, at = {node: id, line, end: n.range.endLine, entry: true};
      if (/method/.test(n.kind)) {
        const host = m.info.get(n.parent), rest = host && host.at.text.slice(0, 900).split('{')[0].match(/@RestResource\s*\(\s*urlMapping\s*=\s*'([^']*)'/i), verb = head.match(/@Http(Get|Post|Put|Patch|Delete)\b/i);
        if (rest && verb) { const route = '/services/apexrest' + (rest[1][0] === '/' ? '' : '/') + rest[1], method = verb[1].toUpperCase(); this.find({...at, type: 'endpoint', method, route, detail: `${method} ${route}`}); }
        else if (/\bwebservice\b/i.test(head)) { const route = `/services/Soap/class/${m.ids.get(n.parent).name}`; this.find({...at, type: 'endpoint', method: 'SOAP', route, detail: `SOAP ${route} ${n.name}`}); }
        if (/@future\b/i.test(head)) { n.nativeKind = 'future method'; this.find({node: id, line, type: 'queue', system: LATER, op: 'handles', detail: n.name}); }
        else if (/@InvocableMethod\b/i.test(head)) { n.nativeKind = 'flow action'; const l = head.match(/\blabel\s*=\s*'([^']+)'/i), d = head.match(/\bdescription\s*=\s*'([^']+)'/i); if (!n.doc && (l || d)) n.summary = d ? d[1] : `The action “${l[1]}” in Flow Builder.`; }
        else if (/@AuraEnabled\b/i.test(head)) n.nativeKind = 'method for components';
      } else if (/class/.test(n.kind) && /\bimplements\b[^{]*\bSchedulable\b/i.test(head)) this.jobs = (this.jobs || []).concat([[id, at]]);
    }
  }

  /* -- components and pages -- */
  component(name) {
    const m = this.m; if (!this.parts) { this.parts = new Map(); for (const p of m.trees.keys()) { const x = p.match(/(?:^|\/)(lwc|aura)\/(\w+)\/(\w+)\.(js|ts|cmp|app)$/) || p.match(/(?:^|\/)(components)\/((\w+))\.(component)$/); if (x && x[2] === x[3] && (!this.parts.has(low(x[2])) || x[1] === 'lwc')) this.parts.set(low(x[2]), {path: p, id: (m.nodes.find(n => n.path === p && n.kind === 'class') || m.nodes.find(n => n.path === p && n.kind !== 'file') || m.ids.get(p)).id}); } }
    const c = this.parts.get(low(name)); return c ? c.id : null;
  }
  script(path) {
    const m = this.m, text = m.files[path], mask = m.types.masked(path); if (this.test(path)) return;
    for (const x of text.matchAll(/^\s*import\s+(\w+|\{[^}]*\})\s+from\s*['"](@salesforce\/apex\/|c\/)([\w.]+)['"]/gm)) {
      const apex = x[2] !== 'c/', at = x.index + x[0].length - 1 - x[3].length, own = m.leafAt(path, m.types.lineOf(path, at));
      if (!apex) { const c = this.parts && this.parts.get(low(x[3])) || (this.component(x[3]), this.parts.get(low(x[3]))); if (!c || c.path === path) continue; this.placeAt(path, own, c.path, 'imports', at, x[3].length); const names = x[1][0] === '{' ? x[1].slice(1, -1).split(',').map(s => s.trim().split(/\s+as\s+/)).filter(a => a[0]) : [], t = m.symbols.get(c.path); for (const [a, b] of names) { const to = t && t.get(a); if (to) this.uses(path, mask, b || a, to, x.index, x.index + x[0].length); } continue; }
      const to = this.method(x[3]); if (!to) continue; if (!this.uses(path, mask, x[1], to, x.index, x.index + x[0].length)) this.placeAt(path, own, to, 'references', at, x[3].length);
    }
    const aura = path.match(/^(.*\/aura\/(\w+)\/)\w+(Controller|Helper|Renderer)\.js$/); if (!aura) return; const cmp = [...m.trees.keys()].find(p => p.startsWith(aura[1]) && /\.(cmp|app)$/.test(p)), c = cmp && this.cls((m.files[cmp].match(/\bcontroller\s*=\s*"(\w+(?:\.\w+)?)"/) || [])[1]);
    for (const x of text.matchAll(/\.get\(\s*["']c\.(\w+)["']\s*\)/g)) { const to = c && this.member(c, x[1]); if (to) this.placeAt(path, m.leafAt(path, m.types.lineOf(path, x.index)), to, 'calls', x.index + x[0].indexOf(x[1]), x[1].length); }
    const h = aura[1] + aura[2] + 'Helper.js'; if (m.trees.has(h) && h !== path) for (const x of mask.matchAll(/\b(?:helper|h)\s*\.\s*(\w+)\s*\(/g)) { const to = this.held(h, x[1]); if (to) this.placeAt(path, m.leafAt(path, m.types.lineOf(path, x.index)), to, 'calls', x.index + x[0].indexOf(x[1]), x[1].length); }
    for (const x of text.matchAll(/\.startFlow\(\s*["'](\w+)["']/g)) { const f = this.flows.get(low(x[1])); if (f && f.start) this.placeAt(path, m.leafAt(path, m.types.lineOf(path, x.index)), f.start.id, 'calls', x.index, x[0].length); }
  }
  uses(path, mask, name, to, a, b) { const m = this.m; let found = 0; for (const x of mask.matchAll(new RegExp('(@wire\\(\\s*)?\\b' + name + '\\b(\\s*\\()?', 'g'))) { if (x.index >= a && x.index < b || /[.'"\w$]/.test(mask[x.index - 1] || '') && !x[1]) continue; const at = x.index + (x[1] || '').length; found++; this.placeAt(path, m.leafAt(path, m.types.lineOf(path, at)), to, x[1] || x[2] ? 'calls' : 'references', at, name.length); } return found; }
  /* In Aura, the functions of a controller are the values of one object. */
  held(path, name) { const x = new RegExp('(?:^|[{,\\s])["\']?' + name + '["\']?\\s*:\\s*(?:async\\s+)?(?:function|\\()', 'm').exec(this.m.files[path]); return x ? this.m.leafAt(path, this.m.types.lineOf(path, x.index + x[0].indexOf(name))) : null; }
  markup(path) {
    const m = this.m, text = m.files[path], leaf = m.leaves.get(path)[0], doc = read(text, true); if (!leaf) return; const n = m.ids.get(leaf.id), dir = path.replace(/[^\/]*$/, ''), name = base(path).replace(/\.\w+$/, ''), lwc = /(^|\/)lwc\//.test(path), aura = /(^|\/)aura\//.test(path), root = doc.kids.find(k => /:(component|application|page)$/.test(k.tag)) || doc.kids[0];
    n.name = 'Template'; n.nativeKind = lwc ? 'component template' : aura ? 'Aura markup' : 'Visualforce markup'; const js = lwc && (m.trees.has(`${dir}${name}.js`) ? `${dir}${name}.js` : m.trees.has(`${dir}${name}.ts`) ? `${dir}${name}.ts` : null), host = js && m.nodes.find(x => x.path === js && x.kind === 'class'), ctrl = aura && m.trees.has(`${dir}${name}Controller.js`) ? `${dir}${name}Controller.js` : null;
    const apex = root ? [attr(root, 'controller'), ...attr(root, 'extensions').split(',')].map(s => this.cls(s.trim())).filter(Boolean) : [], put = (to, kind, a, more) => to && this.placeAt(path, leaf.id, to, kind, a.start, Math.max(1, a.end - a.start), more), own = nm => (host && this.member(host.id, nm)) || (ctrl && this.held(ctrl, nm)) || apex.map(c => this.member(c, nm)).find(Boolean) || null;
    if (root) for (const a of root.attrs) if (/^(controller|extensions)$/i.test(a.name)) for (const c of a.value.split(',')) put(this.cls(c.trim()), 'references', a);
    const shown = new Set(), walk = e => {
      const c = e.tag.match(/^c-([\w-]+)$/i) || e.tag.match(/^c:(\w+)$/); if (c) { const nm = c[1].replace(/-(\w)/g, (_, x) => x.toUpperCase()), to = this.component(nm); if (to && to !== leaf.id) { put(to, 'references', {start: e.start + 1, end: e.start + 1 + e.tag.length}); shown.add(nm); } }
      if (/^(lightning-flow|flow:interview|lightning:flow)$/i.test(e.tag)) { const a = e.attrs.find(a => /^(flow-api-name|name)$/i.test(a.name)), f = a && this.flows.get(low(a.value)); if (f && f.start) put(f.start.id, 'calls', a); }
      for (const a of e.attrs) { const x = lwc ? /^on/.test(a.name) && a.value.match(/^\{(\w+)\}$/) : aura ? a.value.match(/^\{!\s*c\.(\w+)\s*\}$/) : /^(action|onclick|oncomplete)$/i.test(a.name) && a.value.match(/^\{!\s*(\w+)\s*\}$/); if (x) { const to = own(x[1]); if (to) put(to, 'calls', a, {label: `${a.name.replace(/^on/, '')} of ${e.tag}`}); } }
      e.kids.forEach(walk);
    }; doc.kids.forEach(walk);
    if (shown.size) n.summary = `Shows ${list([...shown].slice(0, 4).concat(shown.size > 4 ? [`${shown.size - 4} more`] : []))}.`;
    if (/\.page$/.test(path)) this.find({node: leaf.id, line: leaf.start, type: 'screen', entry: true, detail: name, op: 'page'});
  }

  link() {
    const m = this.m; for (const [path, t] of m.trees) if (t.id === 'sfrule') this.ruleFile(path);
    for (const f of this.flows.values()) this.flow(f); for (const [path, t] of m.trees) if (t.id === 'apex') this.apex(path);
    for (const [id, at] of this.jobs || []) { const to = this.member(id, 'execute') || id, n = m.ids.get(to); this.find({...at, node: to, line: n.range.startLine, end: n.range.endLine, type: 'schedule', detail: m.ids.get(id).name, op: this.crons && this.crons.get(id) || null}); }
    for (const [path, t] of m.trees) if (t.id === 'markup') this.markup(path); else if (t.L.family === 'js' && /(^|\/)(lwc|aura)\//.test(path)) this.script(path);
    for (const n of m.nodes) if (typeof n.summary === 'string') n.summary = n.summary ? {text: cut(n.summary, 300), origin: n.doc ? 'comment' : 'settings'} : null;
    /* One object can be written as Account and as account. The way that most places write it is the way it is shown. */
    const seen = new Map(), all_ = [...m.types.found.filter(t => /^(database|record|event)$/.test(t.type) || t.system === EVENTS).map(t => [t, 'detail']), ...this.runs.map(r => [r, 'object']), ...this.triggers.map(t => [t, 'object'])]; for (const [o, k] of all_) if (o[k]) { const l = low(o[k]); if (!seen.has(l)) seen.set(l, new Map()); const c = seen.get(l); c.set(o[k], (c.get(o[k]) || 0) + 1); }
    const usual = new Map([...seen].map(([l, c]) => [l, STANDARD.get(l) || [...c].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]])); for (const [o, k] of all_) if (o[k] && usual.has(low(o[k]))) o[k] = usual.get(low(o[k]));
    /* What a save sets off. */
    const by = new Map(), put = (o, r) => { if (!o) return; const k = low(o); if (!by.has(k)) by.set(k, []); by.get(k).push(r); };
    for (const t of this.triggers) if (!this.test(t.path)) put(t.object, {id: t.id, on: isEvent(t.object) ? ['publish'] : t.on.map(e => e[1])}); for (const f of this.flows.values()) if (f.active && f.start && f.on.length) put(f.object, {id: f.start.id, on: f.on});
    for (const r of this.runs) for (const a of by.get(low(r.object)) || []) { const hit = r.on.filter(x => a.on.includes(x)); if (hit.length) this.placeAt(r.path, r.node, a.id, 'fires', r.index, r.length, {label: `${r.object} ${list(hit.map(x => DONE[x]), 'or')}`}); }
  }
  /* Per object, everything that Salesforce runs when a record is saved. `step` is the place in Salesforce's own order. */
  saves() {
    const by = new Map(), put = (o, r) => { if (!o || !r.on.length) return; const k = low(o); if (!by.has(k)) by.set(k, {object: o, event: isEvent(o), rows: []}); by.get(k).rows.push(r); };
    for (const f of this.flows.values()) if (f.start && f.on.length) put(f.object, {node: f.start.id, name: f.label, kind: f.kind, step: f.old ? 13 : /Before/.test(f.trigger) ? 3 : 14, on: f.on, ...(f.order ? {order: f.order} : {}), ...(f.active ? {} : {idle: f.status}), ...(this.only(f) ? {only: this.only(f)} : {}), ...(f.start.e.tag === 'start' && all(f.start.e, 'scheduledPaths').length ? {later: all(f.start.e, 'scheduledPaths').map(p => f.path_(p))} : {})});
    for (const t of this.triggers) if (!this.test(t.path)) for (const w of ['before', 'after']) put(t.object, {node: t.id, name: t.name, kind: 'Apex trigger', step: w === 'before' ? 4 : 8, on: isEvent(t.object) ? w === 'after' ? ['publish'] : [] : t.on.filter(e => e[0] === w).map(e => e[1])});
    for (const r of this.rules) if (/rule$/.test(r.type)) put(r.object, {node: r.id, name: r.name, kind: r.type, step: r.type === 'validation rule' ? 5 : 11, on: r.on, ...(r.active ? {} : {idle: 'Off'})});
    const place = r => r.order ? r.order <= 1000 ? r.order : r.order + 1e6 : 5e5, out = [...by.values()]; for (const o of out) o.rows.sort((a, b) => a.step - b.step || place(a) - place(b) || (a.name < b.name ? -1 : 1));
    return out.length ? out.sort((a, b) => b.rows.length - a.rows.length || (a.object < b.object ? -1 : 1)) : undefined;
  }
  only(f) { const r = (f.start.n.says || []).find(r => r[0] === 'Only if'); return r ? cut(r[1], 160) : ''; }
}

const here = m => m.sf !== undefined ? m.sf : (m.sf = [...m.trees.values()].some(t => /^(apex|flow|sfrule|markup)$/.test(t.id)) ? new Salesforce(m) : null);
module.exports = {link: m => { if (here(m)) m.sf.link(); }, saves: m => here(m) ? m.sf.saves() : undefined};
