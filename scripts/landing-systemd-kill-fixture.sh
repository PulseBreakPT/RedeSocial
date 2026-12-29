#!/usr/bin/env bash
# CI-only disposable Ubuntu VM fixture. Never run on production or VPS.
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true || { echo "CI fixture only"; exit 1; }
test "$(id -u)" -ne 0 || { echo "Runner user required"; exit 1; }
command -v systemd-run >/dev/null
command -v flock >/dev/null
command -v sudo >/dev/null
node_bin=$(command -v node)
repo=$PWD
dir=$(mktemp -d "${RUNNER_TEMP:?}/lusorae-landing-kill.XXXXXX")
[[ "$dir" != *" "* && "$repo" != *" "* && "$node_bin" != *" "* ]] || exit 1
unit="lusorae-landing-fixture-${GITHUB_RUN_ID:-local}-$$.service"
cleanup() {
  sudo systemctl stop "$unit" >/dev/null 2>&1 || true
  sudo systemctl reset-failed "$unit" >/dev/null 2>&1 || true
  rm -rf "$dir"
}
trap cleanup EXIT
cp "$repo/docs/seguranca/assets/lusorae-public-landing.html" "$dir/new.html"
printf '%s' 'previous static landing fixture' > "$dir/old.bytes"
cp "$dir/old.bytes" "$dir/index.html"
cat > "$dir/worker.mjs" <<'JS'
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
const [repo,dir]=process.argv.slice(2);
const {syncLanding}=await import(pathToFileURL(join(repo,'scripts/public-landing-sync.mjs')).href);
const sha='a'.repeat(40),state={privateRelease:'/synthetic/private/'+sha,demoRelease:'/synthetic/demo/'+sha,privateMarker:sha,demoMarker:sha};
syncLanding({source:join(dir,'new.html'),target:join(dir,'index.html'),journal:join(dir,'rollback.json'),state,verify:()=>{
 writeFileSync(join(dir,'armed'),'yes');
 Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0);
 return true;
}});
JS
cat > "$dir/recover.mjs" <<'JS'
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [repo,dir]=process.argv.slice(2);
const {recoverLandingJournal}=await import(pathToFileURL(join(repo,'scripts/public-landing-sync.mjs')).href);
assert.equal(recoverLandingJournal({target:join(dir,'index.html'),journal:join(dir,'rollback.json')}),true);
assert.deepEqual(readFileSync(join(dir,'index.html')),readFileSync(join(dir,'old.bytes')));
writeFileSync(join(dir,'recovered'),'yes');
JS
# Dedicated transient unit, same lock in start and stop hook, no network,
# unprivileged code, temp write access only. No actual service or VPS path.
sudo systemd-run --quiet --no-block --unit="$unit" \
 --property=Type=oneshot --property=TimeoutStartSec=30s --property=TimeoutStopSec=15s --property=KillMode=control-group \
 --property="User=$(id -un)" --property=NoNewPrivileges=yes --property=PrivateNetwork=yes --property=ProtectSystem=strict --property=ProtectHome=read-only \
 --property="ReadWritePaths=$dir" --property="WorkingDirectory=$dir" \
 --property="ExecStopPost=/usr/bin/flock -w 5 $dir/lock $node_bin $dir/recover.mjs $repo $dir" \
 /usr/bin/flock -n -F "$dir/lock" "$node_bin" "$dir/worker.mjs" "$repo" "$dir"
for _ in $(seq 1 50); do
  test -f "$dir/armed" && break
  sleep .2
done
test -f "$dir/armed"
test -f "$dir/rollback.json"
cmp "$dir/new.html" "$dir/index.html"
if flock -n "$dir/lock" true; then echo "Fixture lock unexpectedly free"; exit 1; fi
# Only the disposable fixture process group is killed.
sudo systemctl kill --kill-whom=all --signal=KILL "$unit"
for _ in $(seq 1 75); do
  test -f "$dir/recovered" && break
  sleep .2
done
test -f "$dir/recovered"
cmp "$dir/old.bytes" "$dir/index.html"
test ! -e "$dir/rollback.json"
flock -n "$dir/lock" true
sudo systemctl show "$unit" -p Result -p ActiveState
printf '%s\n' 'Synthetic systemd kill: same flock, stop hook restored exact previous bytes; journal removed.'
