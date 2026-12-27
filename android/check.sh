#!/usr/bin/env bash
# CI estático não aceita licenças, não instala SDK, não assina nem publica.
set -euo pipefail
cd "$(dirname "$0")"
bash -n build.sh
node --test wrapper.test.mjs
python3 - <<'PY'
import pathlib, xml.etree.ElementTree as ET
for p in pathlib.Path('app/src/main').rglob('*.xml'):
    ET.parse(p)
    print('XML válido:', p)
PY
if [[ "${1:-}" != "" && "${1:-}" != "--compile" ]]; then
  echo 'Uso: bash android/check.sh [--compile]' >&2
  exit 2
fi
if [[ "${1:-}" == "--compile" ]]; then
  sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
  if [[ ! -d "$sdk/licenses" || ! -f "$sdk/platforms/android-36/android.jar" ||
        ! -x "$sdk/build-tools/36.0.0/aapt2" ]]; then
    echo 'CI não compila sem SDK e ferramentas já instalados e licenciados.' >&2
    exit 2
  fi
  unset LUSORAE_UPLOAD_KEYSTORE LUSORAE_UPLOAD_ALIAS LUSORAE_UPLOAD_STORE_PASSWORD LUSORAE_UPLOAD_KEY_PASSWORD
  bash build.sh :app:lintRelease :app:bundleRelease
  bundle=app/build/outputs/bundle/release/app-release.aab
  unzip -tq "$bundle"
  if unzip -Z1 "$bundle" | grep -E '^META-INF/[^/]+\.(RSA|DSA|EC|SF)$'; then
    echo 'O bundle de validação CI não deve estar assinado.' >&2
    exit 2
  fi
  # bundletool, se fornecido a partir de uma instalação autorizada, valida a estrutura.
  if [[ -n "${BUNDLETOOL_JAR:-}" ]]; then
    java -jar "$BUNDLETOOL_JAR" validate --bundle="$bundle"
    manifest=$(mktemp)
    trap 'rm -f "$manifest"' EXIT
    java -jar "$BUNDLETOOL_JAR" dump manifest --bundle="$bundle" --module=base > "$manifest"
    python3 - "$manifest" <<'PYTHON'
import sys, xml.etree.ElementTree as ET
root=ET.parse(sys.argv[1]).getroot()
a='{http://schemas.android.com/apk/res/android}'
assert root.get('package')=='pt.lusorae.app'
assert root.find('uses-sdk').get(a+'targetSdkVersion')=='36'
assert root.find('uses-sdk').get(a+'minSdkVersion')=='24'
app=root.find('application')
assert app.get(a+'debuggable','false')=='false'
assert app.get(a+'usesCleartextTraffic')=='false'
assert app.get(a+'allowBackup')=='false'
assert not any('WebViewFallbackActivity' in (v.get(a+'name') or '') for v in app.findall('activity'))
print('Manifesto final do AAB verificado.')
PYTHON
  else
    echo 'Estrutura ZIP verificada; falta bundletool para validação profunda do AAB.'
  fi
fi
