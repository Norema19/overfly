'use strict';
/* Scenarios written by an AI: node test.js scenarios. Above all that saving one runs nothing, that what does not fit the code is refused with a reason,
   and that what it can really reach outside is never kept without one. */
const fs = require('fs'), os = require('os'), path = require('path'), {spawnSync} = require('child_process'), S = require('./scenarios.js'), {map} = require('./codemap.js'), D = require('./diagrams.js');
const FILES = {
  'shop/__init__.py': '', 'shop/desk.py': `import io
import sqlite3
import urllib.request
from time import sleep as wait

io.FileIO('RAN', 'w').close()


class Bank:
    def charge(self, card: str, amount: float) -> str:
        return urllib.request.urlopen('http://127.0.0.1:9/' + card).read()


class Customer:
    def __init__(self, name: str, member: bool = False):
        self.name = name
        self.member = member


def stock(name: str) -> int:
    db = sqlite3.connect('shop.db')
    return db.execute('select n from stock where name = ?', (name,)).fetchone()[0]


def price(customer: Customer, amount: float) -> float:
    if amount <= 0:
        raise ValueError('nothing to pay')
    return amount * 0.9 if customer.member else amount


def pay(customer: Customer, bank: Bank, amount: float, card: str = 'none') -> str:
    try:
        return bank.charge(card, price(customer, amount))
    except ConnectionError:
        wait(60)
        return 'later'
`};
const AT = 'shop/desk.py#', step = (call, inputs, more) => ({call: AT + call, with: inputs, say: 'it happens', ...more}), ADA = "Customer('Ada', True)", member = step('price', {customer: ADA, amount: 100}, {expect: {gives: '90.0', why: 'members get ten percent'}});
const PAY = {steps: [step('pay', {customer: ADA, bank: 'Bank()', amount: '20.0'}, {expect: {gives: "'P-1'", why: 'the bank gives a number'}})]}, bank = more => ({function: AT + 'Bank.charge', answers: [{gives: "'P-1'"}], why: 'it costs money', ...more});
/* [what, scenario, what the refusal says] and the same without a refusal: what the notes say, when they should. */
const NO = [
  ['a function that is not there', {steps: [step('prise', {})]}, /"shop\/desk\.py#prise" is not in the code/], ['an input that is not there', {steps: [step('price', {customer: ADA, amount: 1, coupon: 1})]}, /price has no input coupon\. Its inputs: customer: Customer, amount: float/], ['a missing input', {steps: [step('price', {amount: 1})]}, /price also needs customer/],
  ['a text without quotes', {steps: [step('stock', {name: 'mug'})]}, /mug is not a name that is known here\. A text needs quotes/], ['a class made wrong', {steps: [step('price', {customer: 'Customer()', amount: 1})]}, /Customer is made from \(name: str, member: bool = False\)\. Missing: name/], ['a class with too much', {steps: [step('price', {customer: "Customer('a', True, 3)", amount: 1})]}, /and here are 3/],
  ['a bracket too few', {steps: [step('price', {customer: "Customer('a'", amount: 1})]}, /does not close/], ['two values', {steps: [step('stock', {name: "'a', 'b'"})]}, /a comma between two/], ['no Python', {steps: [step('stock', {name: "'a' + + * 'b'"})]}, /is not Python/],
  ['reading a file', {steps: [step('stock', {name: "open('/etc/hosts').read()"})]}, /"open" may not stand in a value/], ['running a command', {steps: [step('stock', {name: "__import__('os').popen('ls').read()"})]}, /__import__\('os'\) may not stand in a value/], ['a way round the names', {steps: [step('stock', {name: '().__class__.__base__'})]}, /"__class__" may not stand/], ['a filled in text', {steps: [step('stock', {name: 'f"{1}"'})]}, /filled in while it runs/],
  ['a method without its object', {steps: [step('Bank.charge', {card: "'1'", amount: 1})]}, /called on an object/], ['a class as a step', {steps: [step('Customer', {name: "'a'"})]}, /Customer is a class/], ['a later result', {steps: [step('price', {customer: 'ada', amount: 1}), {value: ADA, as: 'ada', say: 'Ada'}]}, /ada is not a name/],
  ['a check without a reason', {steps: [{...member, expect: {gives: '90.0'}}]}, /"expect" has no "why"/], ['a check of something else', {steps: [{...member, expect: {holds: '1 > 0', why: 'so'}}]}, /has to look at result/], ['no words', {steps: [{...member, say: undefined}]}, /has no "say"/], ['something unknown', {steps: [{...member, run: true}]}, /"run" is not something it can have/],
  ['a library that is not called', {steps: [member], mocks: [{library: 'requests.post', answers: [{}], why: 'x'}]}, /calls no library function requests\.post/], ['a mock of the step', {steps: [member], mocks: [{function: AT + 'price', answers: [{gives: 1}], why: 'x'}]}, /is what a step calls/], ['an answer nobody gets', {...PAY, mocks: [bank({answers: [{gives: "'a'"}, {gives: "'b'"}]})]}, /is never used/], ['a mock without a reason', {...PAY, mocks: [bank({why: ''})]}, /has no "why"/],
  ['the web, not mocked', PAY, /it can really reach urllib\.request\.urlopen: calls it in shop\/desk\.py#Bank\.charge, line 11/], ['a database, not mocked', {steps: [step('stock', {name: "'mug'"})]}, /it can really reach (table stock|sqlite3\.connect)/], ['a mock for some calls only', {...PAY, mocks: [bank({answers: [{when: 'amount > 5', gives: "'a'"}]})]}, /does not answer every call/], ['a reason of one word', {...PAY, runs_for_real: [{what: ['urllib.request.urlopen'], why: 'ok'}]}, /a "why" that the user can judge/]];
const YES = [['a check', {steps: [member]}], ['a value for later', {steps: [{value: ADA, as: 'ada', say: 'Ada'}, step('price', {customer: 'ada', amount: 0}, {expect: {fails: 'nothing to pay', why: 'the code says so'}})]}], ['a mock', {...PAY, mocks: [bank()]}], ['a mock of the library', {...PAY, mocks: [{library: 'urllib.request.urlopen', answers: [{gives: "reply(200, 'P-1')"}], why: 'the web'}]}], ['a reason', {...PAY, runs_for_real: [{what: ['urllib.request.urlopen'], why: 'the address is this computer'}]}],
  ['no check', {steps: [{...member, expect: undefined}]}, /tests nothing/], ['another type', {steps: [step('price', {customer: ADA, amount: "'x'"})]}, /it is a text, and the code asks for float/], ['an error from nowhere', {steps: [{...member, expect: {fails: 'zebra crossing', why: 'x'}}]}, /nowhere in the code/], ['an unused mock', {steps: [member], mocks: [bank()]}, /no step seems to reach Bank\.charge/]];
/* The same in the other languages, on the sample shops: what holds, and a value that does not fit. */
const SHOPS = {node: ["new Cart(new Customer('Ada', true))", 'shop/checkout.js#checkout', "new Cart()", /Not given|made from/, "process.exit()"], java: ['new Cart(new Customer("Ada", true, "NL"))', 'src/main/java/shop/Checkout.java#Checkout.checkout', 'new Cart()', /Cart is made from/, 'Runtime.getRuntime().exec("ls")'], rust: ['Cart::new(Customer::new("Ada", true, "NL"))', 'src/checkout.rs#checkout', 'Cart::new()', /Cart is made from/, 'std::fs::read_to_string("x").unwrap()']};

module.exports = async tell => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'overfly-scenarios-')), root = path.join(top, 'proj'), env = {...process.env, CODEMAP_CACHE: path.join(top, 'cache')}, cmd = (args, input) => spawnSync(process.execPath, [path.join(__dirname, 'overfly.js'), ...args], {cwd: root, env, input, encoding: 'utf8', timeout: 90000});
  const ask = calls => { const r = cmd(['--mcp'], calls.map(([name, args], id) => JSON.stringify({jsonrpc: '2.0', id, method: 'tools/call', params: {name, arguments: args}})).join('\n') + '\n'), by = new Map(r.stdout.trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).map(m => [m.id, m.result])); return calls.map((c, i) => ({bad: !!(by.get(i) || {}).isError, text: ((by.get(i) || {}).content || [{text: 'no answer. ' + r.stderr}])[0].text})); };
  let wrong; const back0 = t => { try { return JSON.parse(t.slice(t.indexOf('{\n'))); } catch { throw new Error('no scenario in: ' + t); } }, has = (what, text, re) => { if (!re.test(text)) wrong.push(`${what}: ${re} is not in ${String(text).slice(0, 500)}`); }, ran = () => ['RAN', 'shop.db'].filter(f => fs.existsSync(path.join(root, f)));
  try {
    for (const f in FILES) { fs.mkdirSync(path.dirname(path.join(root, f)), {recursive: true}); fs.writeFileSync(path.join(root, f), FILES[f]); } const file = path.join(root, '.overfly', 'flows.json'), kept = () => JSON.parse(fs.readFileSync(file, 'utf8')).flows, named = (name, s, more) => ({name, about: 'A case', ...s, ...more});
    wrong = []; let r = ask(NO.map(([what, s]) => ['save_scenario', named(what, s)])); NO.forEach(([what, , re], i) => { if (!r[i].bad) wrong.push(what + ' was not refused'); has(what, r[i].text, re); }); if (fs.existsSync(file)) wrong.push('a refused scenario was saved'); tell('what does not fit the code is refused, with the reason', wrong);

    wrong = []; r = ask([...YES.map(([what, s]) => ['save_scenario', named(what, s, {dry_run: true})]), ['save_scenario', named('Bank', {...PAY, mocks: [bank()]})], ['save_scenario', named('Bank', {steps: [member]})], ['save_scenario', named('Bank', {...PAY, mocks: [bank({used: 1})]}, {replace: true})], ['get_scenario', {}], ['get_scenario', {name: 'Bank'}], ['save_scenario', named('Nothing to pay', YES[1][1])], ['project_overview', {}]]); const n = YES.length;
    YES.forEach(([what, , re], i) => { if (r[i].bad) wrong.push(`${what} was refused: ${r[i].text}`); has(what, r[i].text, /nothing was run/); if (re) has(what, r[i].text, re); }); has('saved', r[n].text, /Only the user starts it/); if (!r[n + 1].bad) wrong.push('it wrote over one without being told'); if (r[n + 2].bad) wrong.push('it did not replace: ' + r[n + 2].text); has('the list', r[n + 3].text, /"Bank" {2}by an AI/); has('the overview', r[n + 6].text, /Scenarios there are[^]*"Bank"/);
    if (r[n + 4].bad) wrong.push('get_scenario: ' + r[n + 4].text); const back = back0(r[n + 4].text), again = ask([['save_scenario', {...back, replace: true}]])[0]; if (again.bad) wrong.push('what get_scenario gives is refused: ' + again.text); if (kept().length !== 2) wrong.push('there are ' + kept().length + ' saved'); tell('what fits is saved, read back and replaced', wrong);

    wrong = ran().length ? ['saving ran the code: ' + ran()] : []; const out = path.join(top, 'page.html'), first = cmd(['--scenario', 'Bank', '--no-open', '-o', out]), d = JSON.parse(fs.readFileSync(out, 'utf8').match(/<script[^>]*id="data"[^>]*>([^]*?)<\/script>/)[1]); if (first.status) wrong.push(first.stderr); if (d.scenario !== 'Bank' || d.scenarios.length !== 2 || d.scenarios[0].problems.length || d.scenarios[0].flow.mocks[0].why !== 'it costs money') wrong.push('the page has ' + JSON.stringify(d.scenarios).slice(0, 300)); const told = cmd(['--check-diagrams']); if (told.status) wrong.push('--check-diagrams: ' + told.stdout); has('--check-diagrams', told.stdout, /ok {3}Bank {2}\(scenario written by an AI, not run\)/); if (ran().length) wrong.push('opening it ran the code: ' + ran()); if (cmd(['--scenario', 'Bnk', '--no-open', '-o', out]).status !== 1) wrong.push('a wrong name is taken'); tell('neither saving nor opening a scenario runs any code', wrong);

    wrong = []; const run = cmd(['--flow', 'Bank', '--flow', 'Nothing to pay', '--no-open', '-o', out]); if (run.status) wrong.push('it did not come out: ' + run.stdout + run.stderr); has('the run', run.stdout, /mock of Bank\.charge used 1 times, expected 1/); if (!ran().includes('RAN')) wrong.push('the run did not run'); tell('the user can run what an AI wrote, and its checks hold', wrong);

    wrong = []; const flows = kept(); flows[0].hand = true; fs.writeFileSync(file, JSON.stringify({version: 1, flows})); has('changed by hand', ask([['save_scenario', {...back, replace: true, dry_run: true}]])[0].text, /changed this scenario by hand/); fs.writeFileSync(path.join(root, 'shop/desk.py'), FILES['shop/desk.py'].replace('customer: Customer, bank', 'who: Customer, bank')); const gone = cmd(['--check-diagrams']); if (gone.status !== 1) wrong.push('it does not see that the inputs changed'); has('a change', gone.stdout, /FAIL Bank[^]*inputs of pay have changed[^]*ok {3}Nothing to pay/); tell('a scenario that no longer fits the code says so', wrong);

    wrong = []; for (const [lang, [cart, call, less, why, far]] of Object.entries(SHOPS)) { const {data} = await map(path.join(__dirname, 'record', 'sample-' + lang), lang), F = D.finder(data), check = v => S.check({name: lang, about: 'A case', steps: [{value: v, as: 'cart', say: 'a cart'}, {call, with: {cart: 'cart', ...(lang === 'node' ? {} : {coupon: '""'})}, say: 'pays', expect: {fails: 'empty', why: 'the code says so'}}]}, data, F); const good = await check(cart), bad = await check(less), out1 = await check(far); if (good.errors.length) wrong.push(lang + ': ' + good.errors.join('; ')); has(lang, [...bad.errors, ...bad.notes].join('; '), why); has(lang, out1.errors.join('; '), /may not stand in a value/); }
    tell('the same in JavaScript, Java and Rust', wrong);
  } finally { fs.rmSync(top, {recursive: true, force: true}); }
};
