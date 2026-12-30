'use strict';
/* The path of arrows under the map: node test.js trail. What folds when the line is too short, and what stays. */
const fs = require('fs'), path = require('path'), vm = require('vm'), src = fs.readFileSync(path.join(__dirname, 'src/trail.js'), 'utf8');
module.exports = tell => {
  let bad = []; const box = vm.createContext({words: (n, one) => n + ' ' + one + (n === 1 ? '' : 's')}), run = s => vm.runInContext(s, box), line = from => { const i = src.indexOf(from); return src.slice(i, src.indexOf('\n', i)); };
  run(line('function trailTries')); run(line('const trailCount') + '; this.count = trailCount'); run(line('const trailCut') + '; this.cut = trailCut');
  for (let n = 1; n < 16; n++) {
    const tries = run(`trailTries(${n})`), folds = tries.map(t => t[0]); if (folds[0] !== 0) bad.push(n + ' levels: the whole path is not tried first');
    if (folds.some((f, i) => i && f < folds[i - 1])) bad.push(n + ' levels: a later try folds less than one before it: ' + folds); if (folds.at(-1) !== Math.max(0, n - 2)) bad.push(n + ' levels: the first and the last do not stay');
    /* The last three stay until shorter names no longer help. */
    const short = tries.findIndex(t => t[1] < 44); if (n > 4 && tries.slice(0, short).some(t => t[0] > n - 4)) bad.push(n + ' levels: one of the last three folds before the names get shorter');
  }
  const dir = {kind: 'folder'}, file = {kind: 'file'}; for (const [list, want] of [[[dir, dir], '2 folders'], [[dir], '1 folder'], [[dir, file], '2 levels'], [[dir, {kind: 'folder', layer: {}}], '2 levels']]) if (box.count(list) !== want) bad.push(box.count(list) + ', expected ' + want);
  if (box.cut('abcdef', 4) !== 'abc…' || box.cut('abcd', 4) !== 'abcd') bad.push('a long name is not cut well'); tell('the path folds in the middle', bad);
};
