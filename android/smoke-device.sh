#!/usr/bin/env bash
# Só um emulador descartável, não certificado, isolado da Internet e sem contas reais. Não instala SDK ou publica.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
fail() { printf '%s\n' "$1" >&2; exit 2; }
blocked() { printf 'BLOQUEADO: %s\n' "$1" >&2; exit 3; }
if [[ ${1:-} == --check-only ]]; then
  for tool in adb java keytool python3 openssl timeout; do
    command -v "$tool" >/dev/null || blocked "$tool indisponível; não instalar automaticamente."
  done
  printf 'Ferramentas presentes; emulador/artifacto ainda não validados.\n'; exit 0
fi
[[ $# == 3 ]] || fail 'Uso: smoke-device.sh emulator-<porta> /caminho/app-release.aab /caminho/bundletool.jar'
serial=$1; aab=$2; jar=$3
[[ ${LUSORAE_ISOLATED_EMULATOR:-} == 1 ]] || fail 'Confirma primeiro que o emulador é descartável, não contém contas/dados reais e a rede é controlada.'
# Um identificador observado em Android certificado antes da criação da app pode
# exigir prova da chave original. Nunca permitir que a chave efémera se torne essa chave.
[[ ${LUSORAE_UNCERTIFIED_OFFLINE_EMULATOR:-} == 1 ]] || fail 'Confirma isolamento da Internet ao nível do host e imagem AOSP não certificada, sem serviços Google Play.'
[[ $serial =~ ^emulator-[0-9]{4,5}$ ]] || fail 'Apenas emulador local explícito; nunca um aparelho real.'
[[ $aab == /* && $jar == /* && -f $aab && -f $jar ]] || fail 'Usa artefactos locais existentes e caminhos absolutos.'
for tool in adb java keytool python3 openssl timeout; do command -v "$tool" >/dev/null || blocked "$tool indisponível."; done
[[ -z ${LUSORAE_UPLOAD_KEYSTORE:-}${LUSORAE_UPLOAD_ALIAS:-}${LUSORAE_UPLOAD_STORE_PASSWORD:-}${LUSORAE_UPLOAD_KEY_PASSWORD:-} ]] || fail 'Remover configuração de assinatura de produção deste processo.'
# Um só dispositivo, não reutilizar uma app já instalada nem alterar definições de rede.
adb_cmd() { timeout 30 adb -s "$serial" "$@"; }
[[ $(timeout 30 adb devices | awk 'NR>1 && NF>0 {n++} END{print n+0}') == 1 ]] || blocked 'É necessário um único dispositivo ADB descartável.'
[[ $(adb_cmd get-state) == device ]] || blocked 'Emulador não disponível.'
[[ $(adb_cmd shell getprop ro.kernel.qemu | tr -d '\r') == 1 || $(adb_cmd shell getprop ro.boot.qemu | tr -d '\r') == 1 ]] || blocked 'Dispositivo não confirmado como emulador.'
[[ $(adb_cmd shell getprop sys.boot_completed | tr -d '\r') == 1 ]] || blocked 'Arranque Android ainda incompleto.'
# A confirmação explícita acima é indispensável; ausência destes pacotes sozinha
# não prova que o dispositivo não é certificado nem que está offline.
packages=$(adb_cmd shell pm list packages | tr -d '\r') || blocked 'Não foi possível verificar pacotes do emulador.'
[[ -n $packages ]] || blocked 'Inventário de pacotes vazio.'
if grep -Eq '^package:(com\.android\.vending|com\.google\.android\.gms)$' <<< "$packages"; then
  blocked 'Imagem com Google Play/Google Play Services; usar AOSP offline, sem chave de distribuição.'
fi
if grep -qx 'package:pt.lusorae.app' <<< "$packages"; then fail 'Lusorae já instalada; não remover nem substituir.'; fi
# Copiar os inputs para trabalho privado e conferir antes de executar bundletool.
tmp=$(mktemp -d); installed=0
cleanup() {
  local status=$?
  if [[ $installed == 1 ]]; then
    if ! adb_cmd uninstall pt.lusorae.app >/dev/null 2>&1; then printf 'ATENÇÃO: desmontar o emulador descartável; desinstalação não confirmada.\n' >&2; status=2; fi
  fi
  rm -rf -- "$tmp"
  exit "$status"
}
trap cleanup EXIT
cp -- "$aab" "$tmp/input.aab"; cp -- "$jar" "$tmp/bundletool.jar"
python3 -B verify_bundle.py bundletool "$tmp/bundletool.jar"
python3 -B verify_bundle.py archive "$tmp/input.aab"
python3 -B verify_bundle.py provider "$tmp/input.aab"
python3 -B verify_bundle.py launcher "$tmp/input.aab"
# O ensaio instala apenas o mesmo perfil de pacote validado na CI release.
# Verificar conteúdo e manifesto antes de gerar qualquer chave ou instalar APK.
java -jar "$tmp/bundletool.jar" validate --bundle="$tmp/input.aab" >/dev/null
java -jar "$tmp/bundletool.jar" dump manifest --bundle="$tmp/input.aab" --module=base > "$tmp/manifest.xml"
python3 -B verify_bundle.py manifest "$tmp/manifest.xml"
# Chave exclusivamente local e secreta efémera; nunca usar chave de upload/Play.
openssl rand -hex 32 > "$tmp/pass"
export SMOKE_KEY_PASSWORD="$(cat "$tmp/pass")"
keytool -genkeypair -keystore "$tmp/smoke.p12" -storetype PKCS12 -alias synthetic-emulator \
  -storepass:env SMOKE_KEY_PASSWORD -keypass:env SMOKE_KEY_PASSWORD -keyalg RSA -keysize 2048 \
  -validity 2 -dname 'CN=Lusorae emulator smoke test' >/dev/null 2>&1
unset SMOKE_KEY_PASSWORD
java -jar "$tmp/bundletool.jar" build-apks --bundle="$tmp/input.aab" --output="$tmp/smoke.apks" \
  --mode=universal --ks="$tmp/smoke.p12" --ks-key-alias=synthetic-emulator \
  --ks-pass=file:"$tmp/pass" --key-pass=file:"$tmp/pass" >/dev/null
python3 - "$tmp" <<'PY'
import pathlib, sys, zipfile
p=pathlib.Path(sys.argv[1])
with zipfile.ZipFile(p/'smoke.apks') as z:
    (p/'smoke.apk').write_bytes(z.read('universal.apk'))
PY
# Não conceder permissões em massa, nem usar -r (não substituir apps existentes).
# Marcar antes de instalar para limpar estado parcial se a operação falhar.
installed=1
adb_cmd install "$tmp/smoke.apk" > "$tmp/install.log"
grep -qx 'Success' <(tr -d '\r' < "$tmp/install.log") || fail 'Instalação não confirmada.'
# Arranque explícito normal. Não escrever credenciais, não manipular DAL, não alterar gate.
adb_cmd shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER \
  -n pt.lusorae.app/pt.lusorae.app.LusoraeLauncherActivity > "$tmp/start.log"
grep -q '^Status: ok' "$tmp/start.log" || fail 'Despacho do arranque não confirmado.'
sleep 8
adb_cmd logcat -b crash -d -t 200 > "$tmp/crash.log"
if grep -Eq '^.*Process: pt\.lusorae\.app([,:]|$)' "$tmp/crash.log"; then fail 'Crash Java identificado para o wrapper; investigar localmente no emulador.'; fi
printf 'PASS parcial: instalação, despacho MAIN e ausência de crash Java identificado na janela observada. Não confirma interface, DAL, TWA sem barra, login, offline nem submissão.\n'
