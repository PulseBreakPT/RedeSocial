#!/usr/bin/env bash
# Não instala SDK nem aceita licenças automaticamente. Usa recursos locais.
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ -z "$sdk" || ! -f "$sdk/platforms/android-36/android.jar" || ! -x "$sdk/build-tools/36.0.0/aapt2" ]]; then
  echo 'É necessário o Android SDK com a plataforma android-36 e Build Tools 36.0.0 instalados.' >&2
  exit 2
fi
command -v java >/dev/null
command -v curl >/dev/null
command -v unzip >/dev/null
command -v sha256sum >/dev/null
version=8.13
sum=20f1b1176237254a6fc204d8434196fa11a4cfb387567519c61556e8710aed78
base="${GRADLE_USER_HOME:-$PWD/.gradle-local}/lusorae-distribution"
mkdir -p "$base"
archive="$base/gradle-$version-bin.zip"
# Verifica os bytes oficiais; nunca executa um ZIP divergente.
if [[ ! -f "$archive" ]]; then
  tmp="$(mktemp "$base/download.XXXXXX")"
  trap 'rm -f "$tmp"' EXIT
  curl --proto '=https' --proto-redir '=https' --fail --location --retry 2 -o "$tmp" "https://services.gradle.org/distributions/gradle-$version-bin.zip"
  printf '%s  %s\n' "$sum" "$tmp" | sha256sum -c -
  mv "$tmp" "$archive"
fi
printf '%s  %s\n' "$sum" "$archive" | sha256sum -c -
if [[ ! -x "$base/gradle-$version/bin/gradle" ]]; then
  unzip -q "$archive" -d "$base"
fi
export ANDROID_HOME="$sdk"
export GRADLE_USER_HOME="${GRADLE_USER_HOME:-$PWD/.gradle-local}"
exec "$base/gradle-$version/bin/gradle" "$@"
