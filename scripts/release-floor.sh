#!/bin/bash
set -euo pipefail
# Fronteira persistente: nunca arrancar código anterior após ativar novos dados.
# Este script e os marcadores pertencem a root; Git não corre com privilégios de root.
release_floor(){
 local current=$1 floor=$2 pending=$3 sha min from to extra
 [[ "$current" =~ ^/opt/lusorae/releases/([0-9a-f]{40})$ ]] || return 1
 sha=${BASH_REMATCH[1]}
 if [[ -n "${LUSORAE_RELEASE_STAGE:-}" && "$LUSORAE_RELEASE_STAGE" != "$sha" ]]; then return 1; fi
 if [[ -e "$pending" || -L "$pending" ]]; then
   [[ -f "$pending" && ! -L "$pending" && "$(stat -c '%u:%a:%h' "$pending")" == 0:600:1 ]] || return 1
   read -r from to extra < "$pending" || return 1
   [[ "$to" =~ ^[0-9a-f]{40}$ && "$from" != "$to" && -z "${extra:-}" ]] || return 1
   local prior
   case "$from" in
     9f22da82f7b7ad2298e04084d19c2c9f7288e284) prior='' ;;
     f3f37b4d72bd9a1f45424f98fe314464c58ecd05) prior=7d7c6c70bd23d8b1ad7bfe1c0636a0ea6befda1c ;;
     *) return 1 ;;
   esac
   if [[ -e "$floor" || -L "$floor" ]]; then
     [[ -f "$floor" && ! -L "$floor" && "$(stat -c '%u:%a:%h:%s' "$floor")" == 0:644:1:41 ]] || return 1
     read -r min < "$floor"
     if [[ "$min" == "$to" ]]; then [[ "$sha" == "$to" ]] || return 1
     else [[ -n "$prior" && "$min" == "$prior" ]] || return 1
       if [[ "$sha" == "$to" ]]; then [[ "${LUSORAE_RELEASE_STAGE:-}" == "$to" ]] || return 1
       else [[ "$sha" == "$from" && -z "${LUSORAE_RELEASE_STAGE:-}" ]] || return 1; fi
     fi
   else
     [[ -z "$prior" ]] || return 1
     if [[ "$sha" == "$to" ]]; then [[ "${LUSORAE_RELEASE_STAGE:-}" == "$to" ]] || return 1
     else [[ "$sha" == "$from" && -z "${LUSORAE_RELEASE_STAGE:-}" ]] || return 1; fi
   fi
 fi
 [[ -e "$floor" || -L "$floor" ]] || return 0
 [[ -f "$floor" && ! -L "$floor" && "$(stat -c '%u:%a:%h:%s' "$floor")" == 0:644:1:41 ]] || return 1
 read -r min < "$floor"
 [[ "$min" =~ ^[0-9a-f]{40}$ ]] || return 1
 [[ "$sha" == "$min" ]] && return 0
 git_read(){ runuser -u lusorae -- env HOME=/nonexistent GIT_CONFIG_NOSYSTEM=1 /usr/bin/git -c safe.directory="$current" -C "$current" "$@"; }
 [[ "$(git_read rev-parse --verify HEAD)" == "$sha" ]] && git_read merge-base --is-ancestor "$min" "$sha"
}
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
 release_floor "$(readlink -f /opt/lusorae/current)" /var/lib/lusorae-activation/active /var/lib/lusorae-ops/structural-stage.pending
fi
