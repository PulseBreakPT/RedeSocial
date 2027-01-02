import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const ops=new URL('./staged-release-ops.sh',import.meta.url).pathname;
test('simulação sem servidor: falha em fase sem escrita e falha após ativação têm recuperações diferentes',()=>{
 const script=`
set -eu
source "$1"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
STAGE_DIR=$tmp
STAGE_ACTIVE=$tmp/active
STAGE_PENDING=$tmp/pending
STAGE_DROP=$tmp/drop
STAGE_RELEASE=$tmp/release
from=$STAGE_FROM
to=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
stage_current(){ printf '/opt/lusorae/releases/%s\\n' "$to"; }
stage_marker(){ local mode=${'$'}{2#*:}; mode=${'$'}{mode%:*}; [[ -f "$1" && ! -L "$1" && "$(stat -c '%a:%h' "$1")" == "$mode:1" ]]; }
stage_drop_remove(){ stage_drop_matches "$1" && rm "$STAGE_DROP"; }
stage_quiescent(){ [[ "$quiet" == yes ]]; }
stage_ready(){ [[ "$healthy" == yes ]]; }
quiet=no healthy=no
stage_write "$STAGE_PENDING" 600 "$from $to"
stage_write "$STAGE_DROP" 644 "$(stage_drop_content "$to")"
stage_write "$STAGE_RELEASE" 600 "old $from"
if stage_finish "$from" "$to"; then exit 2; fi
[[ ! -e "$STAGE_ACTIVE" && "$(cat "$STAGE_RELEASE")" == "old $from" ]]
quiet=yes
if stage_finish "$from" "$to"; then exit 3; fi
[[ "$(cat "$STAGE_ACTIVE")" == "$to" && -e "$STAGE_PENDING" && -e "$STAGE_DROP" ]]
if stage_abort "$from" "$to"; then exit 4; fi
healthy=yes
stage_recover
[[ "$(cat "$STAGE_ACTIVE")" == "$to" && ! -e "$STAGE_PENDING" && ! -e "$STAGE_DROP" ]]
echo SUCESSO
`;
 assert.match(execFileSync('bash',['-c',script,'test',ops],{encoding:'utf8'}),/SUCESSO/);
});
test('fronteira persistente nega candidato sem estágio e versões anteriores depois de ativar',()=>{
 const floor=new URL('./release-floor.sh',import.meta.url).pathname;
 const script=`
set -eu
source "$1"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
from=9f22da82f7b7ad2298e04084d19c2c9f7288e284
to=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
next=cccccccccccccccccccccccccccccccccccccccc
expected=$to
active=$tmp/active; pending=$tmp/pending
# Em CI o proprietário dos ficheiros de ensaio não é root. Só substituímos
# a observação do UID no ambiente isolado, conservando modo, tamanho e links.
stat(){ command stat "$@" | sed -E 's/^[0-9]+:/0:/'; }
runuser(){ if [[ "${'$'}{*: -2}" == '--verify HEAD' ]]; then printf '%s\\n' "$next"; else [[ "${'$'}{*: -3}" == "merge-base --is-ancestor $expected $next" ]] && return 0; [[ "${'$'}{*: -4}" == "merge-base --is-ancestor $expected $next" ]]; fi; }
check(){ release_floor "/opt/lusorae/releases/$1" "$active" "$pending"; }
printf '%s %s\\n' "$from" "$to" > "$pending"; chmod 600 "$pending"
check "$from"
if check "$to"; then exit 2; fi
LUSORAE_RELEASE_STAGE=$to check "$to"
printf '%s\\n' "$to" > "$active"; chmod 644 "$active"
if check "$from"; then exit 3; fi
check "$to"
if check "$next"; then exit 5; fi
rm "$pending"
check "$next"
chmod 666 "$active"
if check "$to"; then exit 4; fi
echo SUCESSO
`;
 assert.match(execFileSync('bash',['-c',script,'test',floor],{encoding:'utf8'}),/SUCESSO/);
});

test('segunda ativação conserva piso existente e não permite downgrade depois do novo piso',()=>{
 const script=`
set -eu
source "$1"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
STAGE_DIR=$tmp STAGE_ACTIVE=$tmp/active STAGE_PENDING=$tmp/pending STAGE_DROP=$tmp/drop STAGE_RELEASE=$tmp/release
from=$STAGE_SECOND_FROM; to=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
stage_current(){ printf '/opt/lusorae/releases/%s\\n' "$to"; }
stage_marker(){ local mode=\${2#*:}; mode=\${mode%:*}; [[ -f "$1" && ! -L "$1" && "$(stat -c '%a:%h' "$1")" == "$mode:1" ]]; }
stage_drop_remove(){ stage_drop_matches "$1" && rm "$STAGE_DROP"; }
stage_quiescent(){ [[ "$quiet" == yes ]]; }
stage_ready(){ [[ "$healthy" == yes ]]; }
stage_write "$STAGE_ACTIVE" 644 "$STAGE_SECOND_FLOOR"
stage_write "$STAGE_PENDING" 600 "$from $to"
stage_write "$STAGE_DROP" 644 "$(stage_drop_content "$to")"
stage_write "$STAGE_RELEASE" 600 "old $from"
quiet=no healthy=no
if stage_finish "$from" "$to"; then exit 2; fi
[[ "$(cat "$STAGE_ACTIVE")" == "$STAGE_SECOND_FLOOR" && "$(cat "$STAGE_RELEASE")" == "old $from" ]]
quiet=yes
if stage_finish "$from" "$to"; then exit 3; fi
[[ "$(cat "$STAGE_ACTIVE")" == "$to" && -e "$STAGE_PENDING" && -e "$STAGE_DROP" ]]
if stage_abort "$from" "$to"; then exit 4; fi
healthy=yes; stage_recover
[[ "$(cat "$STAGE_ACTIVE")" == "$to" && ! -e "$STAGE_PENDING" && ! -e "$STAGE_DROP" ]]
echo SUCESSO
`;
 assert.match(execFileSync('bash',['-c',script,'test',ops],{encoding:'utf8'}),/SUCESSO/);
});
test('piso anterior continua obrigatório até à ativação exata da segunda versão',()=>{
 const floor=new URL('./release-floor.sh',import.meta.url).pathname;
 const script=`
set -eu
source "$1"
tmp=$(mktemp -d); trap 'rm -rf -- "$tmp"' EXIT
from=f3f37b4d72bd9a1f45424f98fe314464c58ecd05
prior=7d7c6c70bd23d8b1ad7bfe1c0636a0ea6befda1c
to=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
other=cccccccccccccccccccccccccccccccccccccccc
active=$tmp/active pending=$tmp/pending
stat(){ command stat "$@" | sed -E 's/^[0-9]+:/0:/'; }
runuser(){ if [[ "\${*: -2}" == '--verify HEAD' ]]; then printf '%s\\n' "$checking"; else [[ "\${*: -2:1}" == "$prior" && ( "$checking" == "$from" || "$checking" == "$to" ) ]]; fi; }
check(){ checking=$1; release_floor "/opt/lusorae/releases/$1" "$active" "$pending"; }
printf '%s %s\\n' "$from" "$to" > "$pending"; chmod 600 "$pending"
if check "$from"; then exit 2; fi
printf '%s\\n' "$prior" > "$active"; chmod 644 "$active"
check "$from"
if check "$to"; then exit 3; fi
LUSORAE_RELEASE_STAGE=$to check "$to"
if LUSORAE_RELEASE_STAGE=$other check "$other"; then exit 4; fi
printf '%s\\n' "$to" > "$active"
if check "$from"; then exit 5; fi
check "$to"
if check "$other"; then exit 6; fi
echo SUCESSO
`;
 assert.match(execFileSync('bash',['-c',script,'test',floor],{encoding:'utf8'}),/SUCESSO/);
});
