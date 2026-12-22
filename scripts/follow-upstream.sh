#!/usr/bin/env bash
# Follows @capacitor-community/admob (docs/UPSTREAM.md). If upstream released a version we do not track, this pushes a
# branch that moves the pins (scripts/track-upstream.mjs) and opens its pull request (scripts/open-upstream-pr.mjs).
# A branch without a pull request is unfinished work: the next run opens it.
#
# From 2026-12-16 this does not run on GitHub Actions (the metered billing was stopped; track-upstream.yml is kept,
# but no longer scheduled). Every day at 9:00 JST, org-408/writer-server (apps/web/lib/upstream-follow.ts) checks out
# develop and runs this script. It can be run by hand too: it leaves your working tree alone (it works in a temporary
# worktree of origin/develop). Token: GH_TOKEN (or gh's credentials).
set -euo pipefail

BRANCH=develop
check=""
if [ "${1:-}" = "--check" ]; then
  check=1 # say what would be pushed and opened, without pushing or opening anything
fi

root="$(git rev-parse --show-toplevel)"
cd "${root}"
git fetch -q origin "+refs/heads/${BRANCH}:refs/remotes/origin/${BRANCH}"
work="$(mktemp -d)"
cleanup() {
  cd "${root}"
  git worktree remove --force "${work}/src" >/dev/null 2>&1 || true
  rm -rf "${work}"
}
trap cleanup EXIT
git worktree add -q --detach "${work}/src" "origin/${BRANCH}"
cd "${work}/src"
# 名前の無い箱（writer-server）でもコミットできるように
if [ -z "${GIT_AUTHOR_NAME:-}" ] && [ -z "$(git config user.name || true)" ]; then
  export GIT_AUTHOR_NAME='org-408-dep-keeper[bot]' GIT_COMMITTER_NAME='org-408-dep-keeper[bot]'
  export GIT_AUTHOR_EMAIL='355832165+org-408-dep-keeper[bot]@users.noreply.github.com' GIT_COMMITTER_EMAIL='355832165+org-408-dep-keeper[bot]@users.noreply.github.com'
fi
remote_branch() { git ls-remote --exit-code --heads origin "$1" >/dev/null 2>&1; }

out="$(node scripts/track-upstream.mjs)"
printf '%s\n' "${out}"
if printf '%s\n' "${out}" | grep -q '^up to date'; then exit 0; fi
latest="$(printf '%s\n' "${out}" | sed -n '1s/.*-> //p')"
branch="chore/upstream-${latest}"
title="chore(deps): follow @capacitor-community/admob ${latest}"
cat >"${work}/body.md" <<BODY
Moves the pins to upstream [${latest}](https://github.com/capacitor-community/admob/releases/tag/v${latest}):

\`\`\`
${out}
\`\`\`

If the parity test (\`__tests__/apiParity.test.ts\`) fails, upstream added or removed an API or an event: port it on this branch (docs/UPSTREAM.md). Compare with \`git diff v<previous>..v${latest} -- src ios android\` in the upstream repository.

CI does not run on GitHub Actions (from 2026-12-16). Before merging, run the local CI (\`/ci-local\`) on this branch.
BODY
if [ -n "${check}" ]; then
  echo "--check: would push ${branch} (exists on origin: $(remote_branch "${branch}" && echo yes || echo no)) and open: ${title}"
  git diff --stat
  exit 0
fi
if ! remote_branch "${branch}"; then
  node scripts/track-upstream.mjs --apply >/dev/null
  npm install --package-lock-only --ignore-scripts --no-audit --no-fund
  git commit -qam "${title}"
  git push -q origin "HEAD:refs/heads/${branch}"
fi
node scripts/open-upstream-pr.mjs --base "${BRANCH}" --head "${branch}" --title "${title}" --body-file "${work}/body.md"
