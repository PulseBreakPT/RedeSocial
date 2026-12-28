#!/usr/bin/env bash
# CI estático não aceita licenças, não instala SDK, não assina nem publica.
set -euo pipefail
cd "$(dirname "$0")"
bash -n build.sh
bash -n smoke-device.sh
node --test wrapper.test.mjs verify-assetlinks.test.mjs
python3 -B -m unittest -v test_verify_bundle test_verify_signed_payload test_verify_installed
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
  # Exercita a política determinística sem Android runtime, rede ou dependência nova.
  (
    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    javac -d "$work" app/src/main/java/pt/lusorae/app/LaunchRecoveryPolicy.java tests/LaunchRecoveryPolicyTest.java
    java -cp "$work" pt.lusorae.app.LaunchRecoveryPolicyTest
  )
  unset LUSORAE_UPLOAD_KEYSTORE LUSORAE_UPLOAD_ALIAS LUSORAE_UPLOAD_STORE_PASSWORD LUSORAE_UPLOAD_KEY_PASSWORD
  bash build.sh :app:lintRelease :app:bundleRelease
  # Os runtimes Android 16 e 17 do Robolectric exigem Java 21.
  bash build.sh :app:testReleaseUnitTest --stacktrace
  bundle=app/build/outputs/bundle/release/app-release.aab
  # Verifica o ficheiro real, incluindo ausência de assinatura e de bibliotecas nativas.
  python3 -B verify_bundle.py archive "$bundle"
  python3 -B verify_bundle.py launcher "$bundle"
  # bundletool é opcional para uma primeira compilação; a validação profunda requer
  # o JAR oficial autorizado. Copiar para área temporária e verificar antes de executar.
  if [[ -n "${BUNDLETOOL_JAR:-}" ]]; then
    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    jar="$work/bundletool.jar"
    cp -- "$BUNDLETOOL_JAR" "$jar"
    python3 -B verify_bundle.py bundletool "$jar"
    java -jar "$jar" validate --bundle="$bundle"
    java -jar "$jar" dump manifest --bundle="$bundle" --module=base > "$work/manifest.xml"
    python3 -B verify_bundle.py manifest "$work/manifest.xml"
  else
    echo 'Estrutura ZIP verificada; falta bundletool para validação profunda do AAB.'
  fi
fi
