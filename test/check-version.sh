#!/usr/bin/env bash
# 変更された *.user.js の @version が BASE より上がっていなければ失敗する。
# @version が同じだと Tampermonkey は更新を配らないため。
set -euo pipefail
base=$1
fail=0
version() { sed -n 's|^// @version  *||p' | head -n1; }
while IFS= read -r f; do
  old=$(git show "$base:$f" | version)
  new=$(version < "$f")
  if [ "$old" = "$new" ] || [ "$(printf '%s\n%s\n' "$old" "$new" | sort -V | tail -n1)" != "$new" ]; then
    echo "$f: @version を $old より上げてください（現在 $new）"
    fail=1
  fi
done < <(git diff --name-only --diff-filter=M "$base"...HEAD -- 'scripts/*.user.js' all-scripts.user.js)
exit $fail
