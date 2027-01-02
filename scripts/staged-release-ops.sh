#!/bin/bash
# Administração: instalar em localização protegida só após revisão e CI do SHA.
# Transições específicas revistas. Nunca restaurar automaticamente a BD.
# Funções chamadas exclusivamente sob /run/lock/lusorae-deploy.lock.
STAGE_FROM=9f22da82f7b7ad2298e04084d19c2c9f7288e284
STAGE_SECOND_FROM=f3f37b4d72bd9a1f45424f98fe314464c58ecd05
STAGE_SECOND_FLOOR=7d7c6c70bd23d8b1ad7bfe1c0636a0ea6befda1c
STAGE_DIR=/var/lib/lusorae-activation
STAGE_ACTIVE=$STAGE_DIR/active
STAGE_PENDING=/var/lib/lusorae-ops/structural-stage.pending
STAGE_DROP=/etc/systemd/system/lusorae.service.d/99-release-stage.conf
STAGE_RELEASE=/var/lib/lusorae-ops/release
stage_sha(){ [[ "$1" =~ ^[0-9a-f]{40}$ ]]; }
stage_current(){ readlink -f /opt/lusorae/current; }
stage_marker(){ [[ -f "$1" && ! -L "$1" && "$(stat -c '%u:%a:%h' "$1")" == "$2" ]]; }
stage_allowed_from(){ [[ "$1" == "$STAGE_FROM" || "$1" == "$STAGE_SECOND_FROM" ]]; }
stage_before_activation(){
 if [[ "$1" == "$STAGE_FROM" ]]; then [[ ! -e "$STAGE_ACTIVE" && ! -L "$STAGE_ACTIVE" ]]
 elif [[ "$1" == "$STAGE_SECOND_FROM" ]]; then stage_marker "$STAGE_ACTIVE" 0:644:1 && [[ "$(cat "$STAGE_ACTIVE")" == "$STAGE_SECOND_FLOOR" ]]
 else return 1; fi
}
stage_write(){ # root-only parent and exact caller-provided basename
 local path=$1 mode=$2 value=$3 tmp
 tmp=$(mktemp "${path}.XXXXXX") || return 1
 if ! printf '%s\n' "$value" > "$tmp" || ! chmod "$mode" "$tmp" || ! mv -Tf "$tmp" "$path"; then
   rm -f -- "$tmp"; return 1
 fi
}
stage_drop_content(){ printf '[Service]\nEnvironment=LUSORAE_RELEASE_STAGE=%s\n' "$1"; }
stage_drop_matches(){ stage_marker "$STAGE_DROP" 0:644:1 && cmp -s "$STAGE_DROP" <(stage_drop_content "$1"); }
stage_drop_remove(){
 stage_drop_matches "$1" || return 1
 rm -- "$STAGE_DROP" && systemctl daemon-reload
}
stage_probe(){ curl -fsS --max-time 4 -H 'Host: lusorae.pt' -H 'X-Forwarded-Proto: https' http://127.0.0.1:8787/saude; }
stage_quiescent(){
 local response
 response=$(curl -sS --max-time 4 -H 'Host: lusorae.pt' -H 'X-Forwarded-Proto: https' -w '\n%{http_code}' http://127.0.0.1:8787/saude) || return 1
 [[ "$response" == $'{"ok":false,"staged":true}\n503' ]]
}
stage_ready(){
 local i r
 for i in {1..30}; do
   r=$(stage_probe 2>/dev/null) && [[ "$r" == '{"ok":true}' ]] && return 0
   sleep 1
 done
 return 1
}
stage_prepare(){
 local from=$1 to=$2
 [[ $(id -u) == 0 ]] && stage_allowed_from "$from" && stage_sha "$to" && [[ "$from" != "$to" ]] || return 1
 [[ "$(stage_current)" == "/opt/lusorae/releases/$from" && ! -e "$STAGE_PENDING" && ! -L "$STAGE_PENDING" && ! -e "$STAGE_DROP" && ! -L "$STAGE_DROP" ]] || return 1
 stage_before_activation "$from" || return 1
 [[ -x /usr/local/sbin/lusorae-release-floor && -f /etc/systemd/system/lusorae.service.d/98-release-floor.conf ]] || return 1
 # EnvironmentFile tem precedência. Nunca ler ou imprimir o seu conteúdo.
 [[ -f /etc/lusorae/app.env ]] && ! grep -Eq '^[[:space:]]*LUSORAE_RELEASE_STAGE=' /etc/lusorae/app.env || return 1
 [[ ! -L "$STAGE_DIR" ]] || return 1
 install -d -o root -g root -m 755 "$STAGE_DIR" || return 1
 [[ "$(stat -c '%u:%a' "$STAGE_DIR")" == 0:755 ]] || return 1
 stage_write "$STAGE_PENDING" 600 "$from $to" || return 1
 if ! stage_write "$STAGE_DROP" 644 "$(stage_drop_content "$to")" || ! systemctl daemon-reload || ! systemctl show -p Environment --value lusorae.service | grep -qw "LUSORAE_RELEASE_STAGE=$to"; then
   if stage_drop_matches "$to"; then stage_drop_remove "$to" || return 1; fi
   rm -- "$STAGE_PENDING"; return 1
 fi
}
stage_finish(){
 local from=$1 to=$2
 [[ "$(stage_current)" == "/opt/lusorae/releases/$to" ]] && stage_marker "$STAGE_PENDING" 0:600:1 && [[ "$(cat "$STAGE_PENDING")" == "$from $to" ]] || return 1
 if stage_before_activation "$from"; then
   stage_drop_matches "$to" && stage_quiescent || { echo 'Candidato não confirmou fase sem escrita; revisão obrigatória.'; return 1; }
   # A autorização persistente ativa os pedidos e impede o arranque de versões anteriores.
   stage_write "$STAGE_ACTIVE" 644 "$to" || return 1
 else
   stage_marker "$STAGE_ACTIVE" 0:644:1 && [[ "$(cat "$STAGE_ACTIVE")" == "$to" ]] || return 1
 fi
 # A recuperação após o marcador também atualiza o registo caso houve interrupção.
 stage_write "$STAGE_RELEASE" 600 "$(date -Is) $to" || return 1
 # Depois do marcador, não existe caminho automático para downgrade.
 stage_ready || { echo 'Versão ativada mas sem saúde; conservar dados e recuperar para a frente.'; return 1; }
 if [[ -e "$STAGE_DROP" || -L "$STAGE_DROP" ]]; then stage_drop_remove "$to" || return 1; fi
 rm -- "$STAGE_PENDING"
 echo "Release faseada ativada e validada $to"
}
stage_abort(){
 local from=$1 to=$2
 stage_before_activation "$from" && stage_marker "$STAGE_PENDING" 0:600:1 && [[ "$(cat "$STAGE_PENDING")" == "$from $to" ]] && stage_drop_matches "$to" || return 1
 # Em caso de saúde inesperadamente OK, não presumir que nenhuma escrita aconteceu.
 if stage_probe 2>/dev/null | grep -qx '{"ok":true}'; then echo 'Candidato já saudável fora da fase esperada; downgrade recusado.'; return 1; fi
 # Parar o candidato antes de retirar a condição de arranque. Evita reinício
 # sem a condição durante a troca de apontador.
 systemctl stop lusorae.service || return 1
 [[ "$(systemctl is-active lusorae.service || true)" == inactive ]] || return 1
 ln -sfn "/opt/lusorae/releases/$from" /opt/lusorae/current.next && mv -Tf /opt/lusorae/current.next /opt/lusorae/current || return 1
 stage_drop_remove "$to" && rm -- "$STAGE_PENDING" && systemctl start lusorae.service
}
stage_recover(){
 [[ -e "$STAGE_PENDING" || -L "$STAGE_PENDING" ]] || return 0
 stage_marker "$STAGE_PENDING" 0:600:1 || return 1
 local from to extra current
 read -r from to extra < "$STAGE_PENDING" || return 1
 stage_allowed_from "$from" && [[ -z "${extra:-}" ]] && stage_sha "$to" || return 1
 current=$(stage_current)
 if [[ "$current" == "/opt/lusorae/releases/$from" ]] && stage_before_activation "$from"; then
   # Interrupção anterior à troca: não houve arranque do candidato.
   if [[ -e "$STAGE_DROP" || -L "$STAGE_DROP" ]]; then stage_drop_remove "$to" || return 1; fi
   rm -- "$STAGE_PENDING"; return 0
 fi
 [[ "$current" == "/opt/lusorae/releases/$to" ]] || return 1
 stage_finish "$from" "$to"
}
