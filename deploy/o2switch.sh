#!/usr/bin/env bash
set -eo pipefail
umask 077

state="$HOME/learning-academy-deploy"
app="$HOME/learning-academy.re/Back-End"
mkdir -p "$state/releases"
exec 9>"$state/deploy.lock"
flock -n 9 || exit 0
repo="$state/repo.git"
export GIT_TERMINAL_PROMPT=0
git --git-dir="$repo" fetch --quiet origin refs/heads/o2switch-ready
revision=$(git --git-dir="$repo" rev-parse 'FETCH_HEAD^{commit}')
marker="$state/applied"
previous=''
if [[ -f "$marker" ]]; then
  previous="$state/releases/$(<"$marker")"
  test -f "$previous/.ready"
  if [[ "$previous" == "$state/releases/$revision" && "$(readlink "$state/current")" == "$previous" ]]; then
    exit 0
  fi
fi

test -f "$app/passenger.cjs"
test -d "$app/uploads"
source "$HOME/nodevenv/learning-academy/22/bin/activate"
[[ $(node -p 'process.versions.node.split(".")[0]') == 22 ]]
# Le même commit réutilise ses dépendances si une tentative HTTPS a échoué.
release="$state/releases/$revision"
if [[ ! -f "$release/.ready" ]]; then
  mkdir -p "$release"
  git --git-dir="$repo" archive "$revision" Front-End Back-End deploy/smoke.cjs | tar -x -C "$release" --exclude='Back-End/uploads' --exclude='Back-End/.env' --exclude='Back-End/node_modules'
  cd "$release/Back-End"
  ln -sfnT "$app/uploads" uploads
  if [[ -f "$app/.env" ]]; then ln -sfnT "$app/.env" .env; fi
  npm ci --omit=dev --no-audit --no-fund
  node "$release/deploy/smoke.cjs"
  printf '%s\n' "$revision" > "$release/Front-End/deploy-version.txt"
  touch "$release/.ready"
fi

activate() {
  ln -sfnT "$1" "$state/current.next"
  mv -Tf "$state/current.next" "$state/current"
  mkdir -p "$app/tmp"
  touch "$app/tmp/restart.txt"
}

activate "$release"
for attempt in {1..12}; do
  response=$(curl -fsS --max-time 8 "https://learning-academy.re/deploy-version.txt?v=$revision-$attempt" || true)
  if [[ "$response" == "$revision" ]]; then
    printf '%s\n' "$revision" > "$marker.next"
    mv -f "$marker.next" "$marker"
    echo "Version en ligne : $revision"
    exit 0
  fi
  sleep 5
done
if [[ -n "$previous" ]]; then
  activate "$previous"
else
  unlink "$state/current"
  touch "$app/tmp/restart.txt"
fi
echo "Contrôle HTTPS en échec. Retour à la version précédente demandé." >&2
exit 1
