REVISE

Step 4 plan improved, but still not execution-ready.

Blockers:

- STATUS says "Python script" but does not record exact command/script. Worker cannot rerun exact verification from plan. Paste full `python - <<'PY' ... PY` commands or equivalent.
- Local doc-reference plan ignores anchors. R005 required missing local targets/anchors or invalid `docs/*.md` refs fail. Current plan says empty anchors ignored and only target file existence checked. Need either validate in-file/local anchors or explicitly justify why anchor validation out of scope.
- Pass/fail logging plan exists, but no concrete output fields. Add plan to record command, result, and rerun outcome in STATUS execution log/notes before checking boxes.

Accept after:

1. Full docs verification command present in STATUS.
2. Full local ref/anchor check command present in STATUS.
3. `git diff --check` listed exactly.
4. Failure/rerun recording location stated.
