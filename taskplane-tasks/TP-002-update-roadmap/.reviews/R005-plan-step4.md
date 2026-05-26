REVISE

Step 4 plan too generic. It repeats outcomes, but lacks concrete verification commands and pass/fail criteria required by PROMPT.

Required fixes before execution:

- Add exact docs-verification command/script. Must count headings/tables in `docs/10-roadmap.md` and assert required roadmap terms exist, including phase/gate/dependency/metrics/risk coverage plus canonical statuses: `needs_setup`, `blocked`, `partial`, `ready_local`, `ready_hosted`.
- Add exact local doc-reference check. Should scan markdown links in changed docs and fail on missing local targets/anchors or invalid `docs/*.md` refs.
- Add exact whitespace check: `git diff --check`.
- State failure handling: fix docs/backlog issues, rerun same commands, record command outcomes in STATUS.
- Keep scope docs-only. No full app test suite needed unless verification script exposes non-doc dependency.

Suggested command shape acceptable:

```bash
python - <<'PY'
from pathlib import Path
import re, sys
p = Path('docs/10-roadmap.md')
s = p.read_text()
required = [
  'needs_setup','blocked','partial','ready_local','ready_hosted',
  'dependency','gate','metrics','risk','billing','usage','audit',
  'hosted MCP','local MCP','browser verification','artifact'
]
missing = [x for x in required if x.lower() not in s.lower()]
headings = len(re.findall(r'^#{1,6} ', s, re.M))
tables = len(re.findall(r'^\|.*\|$', s, re.M))
if missing or headings < 10 or tables < 10:
    raise SystemExit(f'missing={missing} headings={headings} table_rows={tables}')
print(f'roadmap verification ok headings={headings} table_rows={tables}')
PY

python - <<'PY'
from pathlib import Path
import re, sys
files = [Path('docs/10-roadmap.md'), Path('docs/12-implementation-backlog.md')]
errors = []
for f in files:
    text = f.read_text()
    for m in re.finditer(r'\[[^\]]+\]\(([^)]+)\)', text):
        href = m.group(1).split('#',1)[0]
        if not href or re.match(r'^[a-z]+:', href) or href.startswith('mailto:'):
            continue
        target = (f.parent / href).resolve()
        if not target.exists():
            errors.append(f'{f}:{m.start()}: missing link target {m.group(1)}')
if errors:
    raise SystemExit('\n'.join(errors))
print('local doc refs ok')
PY

git diff --check
```

After plan includes equivalent commands and STATUS logging, Step 4 can proceed.
