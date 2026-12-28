#!/usr/bin/env node
'use strict';
/* The command: overfly [folder]. It opens the map and keeps running until Ctrl+C. All the options are in codemap.js. */
if (+process.versions.node.split('.')[0] < 18) { console.error('Overfly needs Node.js 18 or later. This is ' + process.version + '. You can get a newer one at https://nodejs.org'); process.exit(1); }
require('./codemap.js').main(true).catch(e => { console.error(String(e.stack || e)); process.exit(1); });
