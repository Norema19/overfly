'use strict';
/* The styles: node test.js theme. All colors stand in src/theme.js, every style has every color, and what has to be read can be read in each. */
const fs = require('fs'), path = require('path'), vm = require('vm'), src = path.join(__dirname, 'src'), read = f => fs.readFileSync(path.join(src, f), 'utf8');
const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
const apart = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }, blue = c => parseInt(c.slice(5, 7), 16) - parseInt(c.slice(1, 3), 16);
module.exports = tell => {
  let bad = [];
  /* A color written anywhere else would be right in one style and wrong in the others. PAPER is a printed page: that is not on the screen. */
  for (const f of fs.readdirSync(src).filter(f => /\.(js|html)$/.test(f) && f !== 'theme.js')) read(f).split('\n').forEach((l, i) => { if (f === 'picture.js' && /^const PAPER|constructor\(real\)/.test(l.trim())) return; for (const m of l.replace(/href="data:[^"]*"/, '').matchAll(/(?<![&\w])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b(?![-\w.>:{ \[])|\brgba?\(|\bhsla?\(/gi)) bad.push(`src/${f}:${i + 1} has the color ${m[0]}: give it a name in src/theme.js`); });
  tell('no color stands outside theme.js', bad); bad = [];
  const styles = {}, kept = {}, page = {dataset: {}, style: {set: {}, setProperty(k, v) { this.set[k] = v; }}}, night = {matches: false, addEventListener(_, f) { this.go = f; }}, box = vm.createContext({matchMedia: () => night, document: {documentElement: page}, localStorage: {getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; }, removeItem: k => { delete kept[k]; }}}), run = s => vm.runInContext(s, box); run(read('theme.js')); Object.assign(styles, run('TONES'));
  const names = Object.keys(styles.warm); for (const [s, p] of Object.entries(styles)) { for (const c of names) if (!/^#[0-9a-f]{6}$/.test(p[c]) && !(c === 'shade' && /^#[0-9a-f]{8}$/.test(p[c]))) bad.push(`${s} has no good color for ${c}: ${p[c]}`); for (const c of Object.keys(p)) if (!names.includes(c)) bad.push(`${c} is only in ${s}`); }
  const known = new Set(names.map(c => c.length > 1 ? c : 'code-' + c)), all = fs.readdirSync(src).filter(f => /\.(js|html)$/.test(f)).map(read).join('\n'); for (const m of all.matchAll(/\bP\.([a-z]\w*)/g)) if (!names.includes(m[1]) && !/^(dead|mid|out|into|test)$/.test(m[1])) bad.push('P.' + m[1] + ' is no color');
  for (const m of all.matchAll(/var\(--([\w-]+)\)/g)) if (!known.has(m[1]) && !new RegExp('--' + m[1] + "['\"]?\\s*[:,]").test(all.replace(/var\([^)]*\)/g, ''))) bad.push('--' + m[1] + ' is never set');
  tell('every style has every color', bad); bad = [];
  /* Text on the grounds it stands on, and text on filled colors. The styles for high contrast have to do much better. */
  for (const [s, p] of Object.entries(styles)) {
    const need = /strong|print/.test(s) ? 7 : 4.5, dark = /warm|cool|plan/.test(s), low = c => dark && /^(dim|c|red|k)$/.test(c) ? 3.4 : need;
    for (const c of ['ink', 'soft', 'dim', 'hue', 'red', 'back', 'turn', 'sIn', 'sKeep', 'sQueue', 'sOut', 'add', 'mod', 'del', 'other', 'k', 's', 'c', 'n', 'd', 'p', 'l']) { for (const on of ['bg', 'tile', 'card', 'panel', 'well']) if (apart(p[c], p[on]) < low(c)) bad.push(`${s}: ${c} on ${on} is ${apart(p[c], p[on]).toFixed(2)}, it needs ${low(c)}`); }
    for (const c of ['hue', 'red', 'back', 'turn', 'add', 'mod', 'del', 'other', 'ink', 'wRoot', 'wDir', 'wFile', 'wType', 'wCode', 'wPart']) if (apart(p.on, p[c]) < need) bad.push(`${s}: text on ${c} is ${apart(p.on, p[c]).toFixed(2)}`); for (const on of ['lift', 'played']) if (apart(p.ink, p[on]) < need) bad.push(`${s}: ink on ${on}`);
    /* A sketch is known by its blue ground. */
    if (s !== 'plan' && blue(p.bg) > 14) bad.push(s + ' is too blue: people would take it for a sketch');
  } if (blue(styles.plan.bg) < 40) bad.push('the plan has to be blue');
  tell('all text can be read in every style, and only sketches are blue', bad); bad = [];
  const now = () => page.dataset.tone, is = (what, a, b) => { if (a !== b) bad.push(`${what}: ${a}, expected ${b}`); };
  is('at the start', now(), 'warm'); run("setStyle('paper')"); is('chosen', now() + page.style.colorScheme + page.style.set['--bg'] + kept['codemap-style'], 'paperlight' + styles.paper.bg + 'paper'); is('code', page.style.set['--code-k'], styles.paper.k);
  run('planned = true; toneApply()'); is('in a sketch', now(), 'plan'); run("setStyle('day')"); is('chosen in a sketch', now(), 'plan'); run('planned = false; toneApply()'); is('after a sketch', now(), 'day');
  run("setStyle('auto')"); is('by night', now(), 'warm'); night.matches = true; night.go(); is('by day', now(), 'paper'); run("setStyle('warm')"); is('back', now() + kept['codemap-style'], 'warmundefined'); for (const [k] of run('STYLES')) if (k !== 'auto' && !styles[k] || k === 'plan') bad.push('the menu offers ' + k);
  tell('the choice is kept, and a sketch stays a plan', bad);
};
if (require.main === module) module.exports((what, wrong) => console.log((wrong.length ? 'FAIL ' : 'ok   ') + what + wrong.map(w => '\n     ' + w).join('')));
