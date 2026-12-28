'use strict';
/* node test.js access: methods with one name. An interface has it, each class that implements it has it, and one class may have several, told apart by what they take. */
const fs = require('fs'), os = require('os'), path = require('path'), {map} = require('./codemap.js');

/* files, then "method: the one it writes out, or > the one it calls (? where that is a guess)". The number after ~ counts the methods of that name in one class, from the top. */
const CASES = {
  java: [{'A.java': 'package x;\ninterface Shape {\n  double area();\n  double area(int scale);\n}\ninterface Sized { double area(); }\ninterface Repo<T> {\n  void save(T t);\n  void save(String id, T t);\n}\nclass Circle implements Shape, Sized {\n  public double area() { return 1; }\n  public double area(int scale) { return area() * scale; }\n}\nclass Square implements Shape {\n  public double area() { return 2; }\n  public double area(int s) { return 3; }\n}\nclass Big extends Square {\n  @Override public double area() { return super.area() * super.area(2); }\n}\nclass UserRepo implements Repo<Circle> {\n  public void save(Circle c) {}\n  public void save(String id, Circle c) {}\n}\ninterface Fmt {\n  String f(String a);\n  String f(int a);\n  String f(Shape a);\n  String f(String a, Object... more);\n}\nclass Conv implements Fmt {\n  public String f(int a) { return ""; }\n  public String f(String a) { return f(a.length()); }\n  public String f(Shape a) { return ""; }\n  public String f(String a, Object... more) { return ""; }\n}\nclass Use {\n  double viaInterface(Shape s) { return s.area(); }\n  double viaInterface2(Shape s) { return s.area(2); }\n  double viaClass(Circle c) { return c.area(); }\n  double viaClass2(Circle c) { return c.area(3); }\n  double viaNew() { Shape s = new Square(); return s.area(1); }\n  double viaVar() { var s = new Square(); return s.area(); }\n  double viaBig(Big b) { return b.area(); }\n  double viaBig2(Big b) { return b.area(1); }\n  void gen(Repo<Circle> r) { r.save(null); }\n  void gen2(UserRepo u) { u.save("a", null); }\n  void over(Fmt f) { f.f(1); }\n  void over2(Fmt f) { f.f("a" + 1); }\n  void over3(Conv c, Big b) { c.f(b); }\n  void over4(Conv c, int n) { c.f(n); }\n  void over5(Conv c) { c.f("a", 1, 2); }\n  void over6(Conv c) { c.f(name()); }\n  String name() { return ""; }\n}\n'}, [
    'Circle.area: Shape.area, Sized.area',
    'Circle.area~2: Shape.area~2, > Circle.area',
    'Square.area: Shape.area',
    'Square.area~2: Shape.area~2',
    'Big.area: Square.area, > Square.area, > Square.area~2',
    'UserRepo.save: Repo.save',
    'UserRepo.save~2: Repo.save~2',
    'Conv.f: Fmt.f~2',
    'Conv.f~2: Fmt.f, > Conv.f?',
    'Conv.f~3: Fmt.f~3',
    'Conv.f~4: Fmt.f~4',
    'Use.viaInterface: > Shape.area',
    'Use.viaInterface2: > Shape.area~2',
    'Use.viaClass: > Circle.area',
    'Use.viaClass2: > Circle.area~2',
    'Use.viaNew: > Shape.area~2',
    'Use.viaVar: > Square.area',
    'Use.viaBig: > Big.area',
    'Use.viaBig2: > Square.area~2',
    'Use.gen: > Repo.save',
    'Use.gen2: > UserRepo.save~2',
    'Use.over: > Fmt.f~2',
    'Use.over2: > Fmt.f',
    'Use.over3: > Conv.f~3',
    'Use.over4: > Conv.f',
    'Use.over5: > Conv.f~4',
    'Use.over6: > Conv.f~2, > Use.name']],
  csharp: [{'A.cs': 'namespace X;\ninterface IA {\n  int Go();\n  int Go(int a);\n}\ninterface IB { int Go(); }\nclass Both : IA, IB {\n  int IA.Go() { return 1; }\n  int IB.Go() { return 2; }\n  public int Go(int a) { return 3; }\n}\nclass Mixed : IA, IB {\n  public int Go() { return 1; }\n  int IB.Go() { return 2; }\n  public int Go(int a) { return 3; }\n}\nclass One : IA {\n  public int Go() { return 1; }\n  public int Go(int a) { return 2; }\n}\nclass Use {\n  int I(IA a) { return a.Go(); }\n  int I2(IA a) { return a.Go(1); }\n  int B(IB a) { return a.Go(); }\n  int C(One o) { return o.Go(); }\n  int C2(One o) { return o.Go(4); }\n  int M(Mixed o) { return o.Go(); }\n}\n'}, [
    'Both.Go: IA.Go',
    'Both.Go~2: IB.Go',
    'Both.Go~3: IA.Go~2',
    'Mixed.Go: IA.Go',
    'Mixed.Go~2: IB.Go',
    'Mixed.Go~3: IA.Go~2',
    'One.Go: IA.Go',
    'One.Go~2: IA.Go~2',
    'Use.I: > IA.Go',
    'Use.I2: > IA.Go~2',
    'Use.B: > IB.Go',
    'Use.C: > One.Go',
    'Use.C2: > One.Go~2',
    'Use.M: > Mixed.Go']],
  kotlin: [{'a.kt': 'package p\ninterface Shape {\n  fun area(): Int\n  fun area(s: Int): Int\n  fun area(s: String, more: Int = 2): Int\n}\nclass Square : Shape {\n  override fun area(): Int { return 1 }\n  override fun area(s: Int): Int { return 2 }\n  override fun area(s: String, more: Int): Int { return 2 }\n}\nfun a(s: Shape) = s.area()\nfun b(c: Square) = c.area(1)\nfun c(c: Shape) = c.area("x")\nfun d(c: Shape, n: Int) = c.area(n)\n'}, [
    'Square.area: Shape.area',
    'Square.area~2: Shape.area~2',
    'Square.area~3: Shape.area~3',
    'a: > Shape.area',
    'b: > Square.area~2',
    'c: > Shape.area~3',
    'd: > Shape.area~2']],
  swift: [{'a.swift': 'protocol Shape {\n  func area() -> Int\n  func area(by s: Int) -> Int\n  func area(_ s: Int) -> Int\n}\nclass Square: Shape {\n  func area() -> Int { return 1 }\n  func area(by s: Int) -> Int { return 2 }\n  func area(_ s: Int) -> Int { return 2 }\n}\nfunc a(s: Shape) -> Int { return s.area() }\nfunc b(s: Square) -> Int { return s.area(by: 1) }\nfunc c(s: Shape) -> Int { return s.area(1) }\n'}, [
    'Square.area: Shape.area',
    'Square.area~2: Shape.area~2',
    'Square.area~3: Shape.area~3',
    'a: > Shape.area',
    'b: > Square.area~2',
    'c: > Shape.area~3']],
  cpp: [{'a.cpp': '#include <string>\nclass Shape {\npublic:\n  virtual int area() = 0;\n  virtual int area(int s) = 0;\n  virtual int area(const std::string& s) = 0;\n};\nclass Square : public Shape {\npublic:\n  int area() override { return 1; }\n  int area(int s) override;\n  int area(const std::string& s) override { return area(); }\n};\nint Square::area(int s) { return s; }\nint a(Shape& s) { return s.area(); }\nint b(Square& s) { return s.area(2); }\nint c(Shape* s) { return s->area("x"); }\n'}, [
    'Square.area: Shape.area',
    'Square.area~2: Shape.area~3, > Square.area',
    'area: Shape.area~2',
    'a: > Shape.area',
    'b: > area',
    'c: > Shape.area~3']],
  apex: [{'c/Circle.cls': 'public class Circle implements Shape {\n  public Decimal area() { return 1; }\n  public Decimal area(Integer s) { return 2; }\n}\n', 'c/Shape.cls': 'public interface Shape {\n  Decimal area();\n  Decimal area(Integer s);\n}\n', 'c/Square.cls': 'public class Square implements Shape {\n  public Decimal area() { return 1; }\n  public Decimal area(Integer s) { return 2; }\n}\n', 'c/Use.cls': 'public class Use {\n  Decimal viaInterface(Shape s) { return s.area(); }\n  Decimal viaInterface2(Shape s) { return s.area(2); }\n  Decimal viaClass(Square s) { return s.area(3); }\n}\n', 'sfdx-project.json': '{"packageDirectories":[{"path":"c"}]}\n'}, [
    'Circle.area: Shape.area',
    'Circle.area~2: Shape.area~2',
    'Square.area: Shape.area',
    'Square.area~2: Shape.area~2',
    'Use.viaInterface: > Shape.area',
    'Use.viaInterface2: > Shape.area~2',
    'Use.viaClass: > Square.area~2']],
  typescript: [{'a.ts': 'export interface Shape { area(): number; draw: (x: number) => void; }\nexport class Circle implements Shape { area() { return 1; } draw = (x: number) => {}; }\nexport class Square implements Shape { area() { return 2; } draw(x: number) {} }\nexport function viaInterface(s: Shape) { return s.area(); }\nexport function viaClass(c: Circle) { return c.area(); }\nexport function viaNew() { const s: Shape = new Square(); return s.area(); }\nexport function drawIt(s: Shape) { s.draw(1); }\n'}, [
    'Circle.area: Shape.area',
    'Square.area: Shape.area',
    'viaInterface: > Shape.area',
    'viaClass: > Circle.area',
    'viaNew: > Shape.area']],
  python: [{'a.py': 'from abc import ABC, abstractmethod\nclass Shape(ABC):\n    @abstractmethod\n    def area(self): ...\nclass Circle(Shape):\n    def area(self): return 1\nclass Square(Shape):\n    def area(self): return 2\ndef via_interface(s: Shape): return s.area()\ndef via_class(s: Square): return s.area()\n'}, [
    'Circle.area: Shape.area',
    'Square.area: Shape.area',
    'via_interface: > Shape.area',
    'via_class: > Square.area']],
  php: [{'a.php': '<?php\ninterface Shape { public function area(); }\nclass Circle implements Shape { public function area() { return 1; } }\nclass Square implements Shape { public function area() { return 2; } }\nfunction viaInterface(Shape $s) { return $s->area(); }\nfunction viaClass(Square $s) { return $s->area(); }\n'}, [
    'Circle.area: Shape.area',
    'Square.area: Shape.area',
    'viaInterface: > Shape.area',
    'viaClass: > Square.area']],
  go: [{'a.go': 'package a\n\ntype Shape interface {\n	Area() int\n}\ntype Circle struct{}\n\nfunc (c Circle) Area() int { return 1 }\n\ntype Square struct{}\n\nfunc (c Square) Area() int { return 2 }\n\nfunc ViaInterface(s Shape) int { return s.Area() }\nfunc ViaClass(s Square) int    { return s.Area() }\n', 'go.mod': 'module ex.com/m\n'}, [
    'Area: Shape.Area',
    'Area~2: Shape.Area',
    'ViaInterface: > Shape.Area',
    'ViaClass: > Area~2']],
};
const links = data => { const by = new Map(data.nodes.map(n => [n.id, n])), fn = n => /function|method/.test(n.kind), short = id => id.split('#')[1]; return data.nodes.filter(fn).map(n => [short(n.id), [...[...(n.keeps || []), ...(n.replaces || [])].map(short), ...data.edges.filter(e => e.from === n.id && e.kind === 'calls' && fn(by.get(e.to))).map(e => '> ' + short(e.to) + (e.confidence === 'resolved' ? '' : '?'))]]).filter(x => x[1].length).map(([n, l]) => n + ': ' + l.join(', ')); };
const put = (dir, files) => { for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), {recursive: true}); fs.writeFileSync(path.join(dir, f), s); } };

module.exports = async () => {
  let failed = 0; const tell = (what, wrong) => { console.log(`${wrong.length ? 'FAIL' : 'ok  '} methods with one name, ${what}`); if (wrong.length) { failed++; wrong.forEach(w => console.log('     ' + w)); } }, fresh = () => fs.mkdtempSync(path.join(os.tmpdir(), 'codemap-')), gone = d => fs.rmSync(d, {recursive: true, force: true});
  for (const [lang, [files, want]] of Object.entries(CASES)) { const dir = fresh(); put(dir, files); const got = links((await map(dir)).data); gone(dir); tell(lang, [...want.filter(w => !got.includes(w)).map(w => 'missing: ' + w), ...got.filter(g => !want.includes(g)).map(g => 'not expected: ' + g)]); }
  /* What a method takes is changed in one file; the calls in another then mean another method. */
  const wrong = [], was = process.env.CODEMAP_CACHE, cache = process.env.CODEMAP_CACHE = fresh(), dir = fresh(), plain = r => JSON.stringify({...r.data, project: {...r.data.project, generatedAt: 0}});
  const a = 'package x;\nclass Pen {\n  void draw(int a) {}\n  void draw(String a) {}\n}\n', n = 'package x;\nclass Ink {\n  String tone() { return ""; }\n}\n';
  put(dir, {'x/Pen.java': a, 'x/Ink.java': n, 'x/Use.java': 'package x;\nclass Use {\n  void go(Pen p, Ink i) { p.draw(i.tone()); }\n}\n', 'x/Far.java': 'package x;\nclass Far {\n  void other() {}\n}\n'}); (await map(dir, 'x', {keep: true})).save({always: true});
  const step = async (what, files, want) => { put(dir, files); const r = await map(dir, 'x', {keep: true}), l = links(r.data).join(); if (!l.includes(want)) wrong.push(`${what}: should have ${want}, got ${l}`); if (plain(r) !== plain(await map(dir, 'x'))) wrong.push(what + ': not the map a full reading gives'); if (r.followed > 3) wrong.push(what + ': all files were followed again'); r.save({always: true}); };
  await step('what a value is', {'x/Ink.java': n.replace('String tone() { return "";', 'int tone() { return 1;')}, 'Use.go: > Pen.draw, > Ink.tone'); await step('what the methods take', {'x/Pen.java': a.replace('int a', 'boolean a').replace('String a', 'long a')}, 'Use.go: > Pen.draw~2, > Ink.tone');
  if (was === undefined) delete process.env.CODEMAP_CACHE; else process.env.CODEMAP_CACHE = was; gone(cache); gone(dir); tell('after an edit elsewhere', wrong);
  return failed;
};
if (require.main === module) module.exports().then(f => process.exit(f ? 1 : 0));
