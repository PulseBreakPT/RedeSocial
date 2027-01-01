import { test } from 'node:test';
import assert from 'node:assert/strict';
import { patchDeploy } from './staged-deploy-patch.mjs';
import { execFileSync } from 'node:child_process';
const fixture=`#!/bin/bash
set -Eeuo pipefail
flock -n 9 || exit 0
changed=$(runuser -u lusorae-build -- git diff)
if grep -Eq "core/" <<< "$changed"; then /opt/node/bin/node /usr/local/sbin/lusorae-structural-review.mjs "$oldSha" "$sha" "$changed" /var/lib/lusorae-ops/structural-review.json || exit 1; fi
systemctl start lusorae-backup.service
mv "$work" "$release"
ln -sfn "$release" /opt/lusorae/current.next
if systemctl restart lusorae.service; then
printf '%s %s\\n' "$(date -Is)" "$sha" > /var/lib/lusorae-ops/release; echo "Release privada validada $sha"
else
ln -sfn "$old" /opt/lusorae/current.next; systemctl restart lusorae.service; echo "Rollback de código, base de dados não restaurada"; exit 1
fi
`;
test('integra fase e recuperação, preserva backup e caminho original para as restantes releases',()=>{
 const s=patchDeploy(fixture);
 assert.ok(s.indexOf('stage_recover || exit 1')<s.indexOf('changed=$(runuser'));
 assert.ok(s.indexOf('systemctl start lusorae-backup.service')<s.indexOf('stage_prepare "$oldSha" "$sha"'));
 assert.ok(s.indexOf('stage_prepare "$oldSha" "$sha"')<s.indexOf('ln -sfn "$release"'));
 assert.match(s,/staged\)\); then stage_finish/);
 assert.match(s,/staged\)\); then stage_abort/);
 assert.match(s,/Rollback de código, base de dados não restaurada/);
 execFileSync('bash',['-n'],{input:s});
 assert.throws(()=>patchDeploy(s));
 assert.throws(()=>patchDeploy(fixture.replace('systemctl restart lusorae.service; echo "Rollback','systemctl stop lusorae.service; echo "Rollback')));
});
