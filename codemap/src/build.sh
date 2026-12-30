#!/bin/bash
# Joins the parts of this folder into one page. Usage: bash build.sh <output file, seen from this folder, such as ../viewer.html>
set -e; cd "$(dirname "$0")"; out=${1:?output file}
report=$(mktemp); speak=$(mktemp); layers=$(mktemp); trap 'rm -f "$report" "$speak" "$layers"' EXIT; sed -e "/^'use strict';$/d" -e '/^module\.exports/d' ../layers.js > "$layers"; sed -e "/^'use strict';$/d" ../speak.js > "$speak"; sed -e "/^'use strict';$/d" -e '/^module\.exports/d' ../report.js > "$report"        # shared with the command
cat head.html "$speak" lex.js sound.js space.js peek.js flow.js cable.js steps.js values.js wires.js draw.js systems.js services.js chart.js saves.js follow.js run.js compare.js form.js own.js scene.js ptr.js keys.js list.js model.js inside.js route.js "$report" report.js "$layers" layers.js tests.js access.js used.js idle.js review.js edit.js explain.js choose.js both.js hand.js pen.js still.js written.js mask.js states.js sequences.js sketch.js timeline.js picture.js trail.js calm.js tail.js > "$out"
python3 - "$out" <<'P'
import sys,re
p=sys.argv[1]; s=open(p).read().replace('/*ORDER*/\n',open('order.js').read().strip()+'\n').replace('/*THEME*/\n',open('theme.js').read().strip()+'\n'); open(p,'w').write(s)
open('/tmp/viewer-check.js','w').write(max(re.findall(r'<script[^>]*>(.*?)</script>',s,re.S),key=len))
P
# Two functions with one name do not fail: the later one quietly takes the place of the other.
twice=$(grep -ohE '^(async )?function [A-Za-z0-9_$]+' ./*.js ../speak.js head.html | sed 's/.*function //' | sort | uniq -d); if [ -n "$twice" ]; then echo "Defined twice in src/: $twice" >&2; exit 1; fi
node --check /tmp/viewer-check.js; node --check theme.js
