'use strict';
/* The calm start: node test.js calm. What leaves the bars must still be found in the menu, and every key must be in the sheet of keys. */
const fs = require('fs'), path = require('path'), src = path.join(__dirname, 'src'), read = f => fs.readFileSync(path.join(src, f), 'utf8');
module.exports = tell => {
  const head = read('head.html'), calm = read('calm.js'), all = fs.readdirSync(src).filter(f => /\.js$/.test(f)).map(read).join('\n') + head, body = head.slice(head.indexOf('<body>'));
  const cut = (from, to) => { const i = body.indexOf(from); return body.slice(i, body.indexOf(to, i)); }, has = id => new RegExp(`id="${id}"|id: '${id}'`).test(all);
  const menus = calm.slice(calm.indexOf('const MENUS'), calm.indexOf('const here2')), tools = [...menus.matchAll(/\{icon: '([^']*)', name: '([^']*)', says: '([^']*)'(?:, key: '([^']*)')?/g)].map(m => m.slice(1));
  const names = [...menus.matchAll(/press\('(\w+)'\)/g)].map(m => m[1]), settings = tools.map(t => t[0]).filter(t => /^\w+$/.test(t));
  let bad = [];
  if (tools.length < 8) bad.push('only ' + tools.length + ' tools were read from calm.js'); for (const id of [...names, ...settings]) if (!has(id)) bad.push(`the menu presses #${id}, which is not on the page`);
  /* Every button of the two bars: in the menu, or left on the screen on purpose. */
  const stay = ['mExplore', 'mView', 'mHelp', 'types', 'back', 'fwd', 'all', 'out', 'in', 'chg', 'ways', 'legend', 'tests'], inBars = [...(cut('<header>', '</header>') + cut('<footer>', '</footer>')).matchAll(/<(?:button|select|input)[^>]* id="(\w+)"/g)].map(m => m[1]), within = {gap: 'space', peek: 'point', q: 'find'};
  for (const id of inBars) if (!stay.includes(id) && within[id] !== 'find' && !names.includes(id) && !settings.includes(within[id] || id)) bad.push(`#${id} is in a bar, but not in the menu`); tell('all tools are in the menu', bad);
  bad = []; const sheet = cut('<div id="key"', '<div id="tip"'), told = new Set([...sheet.matchAll(/<kbd[^>]*>([^<]*)<\/kbd>/g)].flatMap(m => m[1].split(' '))), keys = new Set([...all.matchAll(/\/\^(?:\[([a-z]+)\]|([a-z]))\$\/i\.test\((?:e\.)?key\)/g)].flatMap(m => [...(m[1] || m[2]).toUpperCase()]));
  if (keys.size < 8) bad.push('only these keys were found: ' + [...keys].join(' ')); for (const key of keys) if (key !== 'Z' && !told.has(key)) bad.push(key + ' does something, but the sheet of keys does not name it');
  for (const t of tools) if (t[3] && t[3] !== '?' && !told.has(t[3])) bad.push(t[1] + ' shows the key ' + t[3] + ', which the sheet does not name'); tell('every key is in the sheet', bad);
  bad = []; const tips = [...calm.slice(calm.indexOf('const TIPS'), calm.indexOf('const coachMay')).matchAll(/\n  \['(\w+)'/g)].map(m => m[1]); if (tips.length < 8 || new Set(tips).size < tips.length) bad.push('tips: ' + tips.join(' ')); tell('each tip has its own name', bad);
  /* A pane that closes has no height for a moment. A card that is open then must not get a height below zero: the browser refuses to draw that, and the map stops. */
  bad = []; const draw = read('draw.js'), line = draw.split('\n').find(l => l.startsWith('const highest =')), high = line && new Function('H', line + ' return highest;'); for (const H of [0, 60, 100, 700]) if (!high || !(high(H)({t: 52, b: 48}) > 0)) bad.push('no height for a card in a window of ' + H); if (/Math\.min\(H - m\.t - m\.b/.test(draw)) bad.push('a card takes its height from the window without a lower limit'); tell('a card in a very low window', bad);
  /* Beside what comes in and what is outside, the code is an area with a name too, and every part lies inside the border of its area. */
  bad = []; const place = new Function('stored', 'group', 'clamp', 'ASPECT', 'hash', 'shapeOf', read('order.js') + head.slice(head.indexOf('function scatter('), head.indexOf('const shapeOf =')) + ' return order;')(() => false, () => 'file', (v, a, b) => Math.max(a, Math.min(b, v)), 1.5, () => .9, () => 1.5);
  for (const [m, links] of [[1, []], [5, []], [6, [[0, 1], [1, 2], [2, 3]]], [20, [...Array(14).keys()].map(i => [i, (i * 5 + 3) % 16]).filter(([a, b]) => a !== b)]]) for (const sys of [[], [{}]]) {
    const kids = Array.from({length: m}, (_, i) => ({id: 'p' + i, kind: 'file'})), n = {w: 1000, kids, sys, zones: null, pairs: links.map(([a, b]) => ({a: kids[a], b: kids[b], ab: 1, ba: 0, count: 1}))}, what = `${m} parts, ${links.length} links, ${sys.length ? 'with' : 'without'} an edge`; place(n, kids, 640, 520);
    if (sys.length && !(n.zones || []).length) bad.push(what + ': the code has no area'); if (n.zones) for (const c of kids) if (!n.zones.some(z => c.rx >= z.x + 4 && c.rx + c.w <= z.x + z.w - 4 && c.ry >= z.y + 34 && c.ry + c.h <= z.y + z.h - 5)) bad.push(`${what}: ${c.id} sticks out of its area`);
  } tell('every part lies inside its area', bad);
};
