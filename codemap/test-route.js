'use strict';
/* The route between two parts: node test.js route. A small shop of three services: a page, orders and payments, whose links are known. */
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), {map} = require('./codemap.js');
const dep = (g, a) => `<dependency><groupId>${g}</groupId><artifactId>${a}</artifactId></dependency>`, boot = 'org.springframework.boot';
const pom = name => `<project><artifactId>${name}</artifactId><dependencies>${dep(boot, 'spring-boot-starter-web')}${dep(boot, 'spring-boot-starter-data-jpa')}${dep('org.springframework.kafka', 'spring-kafka')}${dep('org.postgresql', 'postgresql')}</dependencies></project>`;
const app = p => `package ${p};\nimport org.springframework.boot.SpringApplication;\nimport org.springframework.boot.autoconfigure.SpringBootApplication;\n@SpringBootApplication\npublic class App {\n  public static void main(String[] a) { SpringApplication.run(App.class, a); }\n}\n`;
const yml = (name, port) => `server:\n  port: ${port}\nspring:\n  application:\n    name: ${name}\n  datasource:\n    url: jdbc:postgresql://${name}-db/${name}\n`;
const repo = (p, e) => `package ${p};\nimport org.springframework.data.jpa.repository.JpaRepository;\npublic interface ${e}Repository extends JpaRepository<${e}, Long> {}\n`, entity = (p, e) => `package ${p};\nimport jakarta.persistence.*;\n@Entity\npublic class ${e} {\n  @Id private Long id;\n}\n`;
const SHOP = {
  'web/package.json': '{"name": "web", "dependencies": {"react": "19", "axios": "1"}}', 'web/src/api.ts': "import axios from 'axios';\nexport function placeOrder(cart) {\n  return axios.post('http://localhost:8080/orders', cart);\n}\n",
  'web/src/Button.tsx': "import { placeOrder } from './api';\nexport function Button({ cart }) {\n  if (cart.full) placeOrder(cart);\n  return <button />;\n}\n", 'web/src/Lines.tsx': 'export function Lines() {\n  return <ul />;\n}\n',
  'web/src/Page.tsx': "import { Button } from './Button';\nimport { Lines } from './Lines';\nexport function Page() {\n  return <main><Lines /><Button /></main>;\n}\n", 'web/src/alone.ts': 'export function alone() {\n  return 1;\n}\n',
  'orders/pom.xml': pom('orders'), 'orders/src/main/resources/application.yml': yml('orders', 8080), 'orders/src/main/java/o/App.java': app('o'), 'orders/src/main/java/o/Order.java': entity('o', 'Order'), 'orders/src/main/java/o/OrderRepository.java': repo('o', 'Order'),
  'orders/src/main/java/o/OrderController.java': 'package o;\nimport org.springframework.web.bind.annotation.*;\n@RestController\npublic class OrderController {\n  private OrderService service;\n  @PostMapping("/orders")\n  public Order place(@RequestBody String cart) { return service.place(cart); }\n}\n',
  'orders/src/main/java/o/OrderService.java': 'package o;\nimport org.springframework.kafka.core.KafkaTemplate;\npublic class OrderService {\n  private OrderRepository orders;\n  private KafkaTemplate<String, String> kafka;\n  public Order place(String cart) {\n    Order order = orders.save(new Order());\n    kafka.send("placed", cart);\n    return order;\n  }\n}\n',
  'payments/pom.xml': pom('payments'), 'payments/src/main/resources/application.yml': yml('payments', 8081), 'payments/src/main/java/p/App.java': app('p'), 'payments/src/main/java/p/Invoice.java': entity('p', 'Invoice'), 'payments/src/main/java/p/InvoiceRepository.java': repo('p', 'Invoice'),
  'payments/src/main/java/p/Listener.java': 'package p;\nimport org.springframework.kafka.annotation.KafkaListener;\npublic class Listener {\n  private Payments payments;\n  @KafkaListener(topics = "placed")\n  public void onPlaced(String cart) { payments.charge(cart); }\n}\n',
  'payments/src/main/java/p/Payments.java': 'package p;\npublic class Payments {\n  private InvoiceRepository invoices;\n  public void charge(String cart) { invoices.save(new Invoice()); }\n}\n'};
const read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8'), line = (f, start) => read(f).split('\n').find(l => l.startsWith(start));
module.exports = async tell => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-route-'));
  try {
    for (const f in SHOP) { fs.mkdirSync(path.dirname(path.join(top, f)), {recursive: true}); fs.writeFileSync(path.join(top, f), SHOP[f]); }
    const {data} = await map(top, 'shop'), N = new Map(), nodes = data.nodes.map((n, seq) => ({...n, seq, kids: [], outs: [], touch: []})); for (const n of nodes) N.set(n.id, n); for (const n of nodes) { n.parent = N.get(n.parent) || null; if (n.parent) n.parent.kids.push(n); }
    for (const e of data.edges) if (N.has(e.from) && N.has(e.to)) N.get(e.from).outs.push({a: N.get(e.from), b: N.get(e.to), kind: e.kind, sites: e.sites, sure: e.confidence !== 'guessed'});
    const tableOf = new Map(data.model.stored.map(e => [e.id, e])); for (const e of tableOf.values()) { const n = {id: e.id, ent: e, name: e.name, kind: 'table', seq: nodes.length, kids: [], outs: [], touch: [], parent: null}; nodes.push(n); N.set(n.id, n); }
    const code = read('route.js'), box = {N, nodes, root: nodes[0], tableOf, group: n => /class|interface/.test(n.kind) ? 'type' : /function|method|component/.test(n.kind) ? 'function' : n.kind, versions: () => [], doing: () => '', isTest: () => false}; vm.createContext(box);
    vm.runInContext(line('draw.js', 'const inside = ') + '\n' + line('flow.js', 'const maker = ') + "\nconst isSys = n => n.kind === 'system';\n" + code.slice(0, code.indexOf('/* ---- What a step says')), box);
    const at = s => { const n = nodes.find(n => n.id.endsWith(s)); if (!n) throw new Error('no part ' + s); return n; };
    const way = (a, b) => { const f = box.findRoute(at(a), at(b)), w = f.ways[0]; return (f.back ? 'back: ' : f.meet ? 'meet in ' + f.meet.name + ': ' : '') + (w ? w.steps.map((l, i) => (!i || i === w.cut ? (i ? '; ' : '') + l.a.name : '') + ' ' + l.kind + ' ' + l.b.name).join('') : 'none'); };
    const wrong = [], is = (a, b, want) => { const got = way(a, b); if (got !== want) wrong.push(`${a} to ${b}: ${got}, expected ${want}`); };
    is('#Button', 't:orders:Order', 'Button calls placeOrder asks place calls place table Order');
    is('#Button', '#Payments.charge', 'Button calls placeOrder asks place calls place sends onPlaced calls charge');
    is('#Payments.charge', '#Button', 'back: Button calls placeOrder asks place calls place sends onPlaced calls charge');
    is('#Lines', '#Button', 'meet in Page: Page calls Lines; Page calls Button');
    is('web/src/Button.tsx', '#OrderController', 'Button calls placeOrder asks place'); is('#alone', '#Page', 'none'); is('#Page', '#alone', 'none');
    const last = box.findRoute(at('#Button'), at('t:payments:Invoice')).ways[0]; if (!last || last.steps[last.steps.length - 1].b.name !== 'Invoice' || !last.steps.some(l => l.kind === 'sends')) wrong.push('the route should reach the table of payments over the message');
    tell('the route between two parts', wrong);
  } finally { fs.rmSync(top, {recursive: true, force: true}); }
};
