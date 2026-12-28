#!/usr/bin/env python3
"""Read-only evidence from an explicitly authorized Android 12+ device."""
import argparse
import json
import re
import subprocess
import sys

PACKAGE = 'pt.lusorae.app'
HOST = 'lusorae.pt'


class VerificationError(Exception):
    pass


def require(condition, message):
    if not condition:
        raise VerificationError(message)


def fingerprint(value):
    require(re.fullmatch(r'(?:[\da-fA-F]{2}:){31}[\da-fA-F]{2}|[\da-fA-F]{64}', value, re.ASCII),
            'Impressão SHA-256 inválida.')
    compact = value.replace(':', '').upper()
    require(compact not in {'0' * 64, 'F' * 64}, 'Impressão SHA-256 de exemplo recusada.')
    return compact


def read_adb(serial, *args):
    # Never include raw output, serial, user IDs or subprocess arguments in errors.
    try:
        result = subprocess.run(['adb', '-s', serial, *args], capture_output=True,
                                text=True, timeout=20, check=True)
    except (OSError, UnicodeError, subprocess.SubprocessError):
        raise VerificationError('ADB indisponível, sem autorização ou consulta falhou.') from None
    require(len(result.stdout) <= 32768, 'Resposta ADB maior que o limite previsto.')
    return result.stdout.strip()


def exactly_one(pattern, content, message):
    matches = re.findall(pattern, content, flags=re.MULTILINE)
    require(len(matches) == 1, message)
    return matches[0]


def verify(serial, code, certs, reader=read_adb):
    require(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._:-]{0,127}', serial), 'Identificador explícito de dispositivo inválido.')
    require(0 < code <= 2100000000, 'versionCode inválido.')
    expected = {fingerprint(item) for item in certs}
    require(expected, 'Indica os certificados oficiais Play App Signing, nunca a chave de upload.')
    require(reader(serial, 'get-state') == 'device', 'Dispositivo não está disponível ou autorizado.')
    sdk = reader(serial, 'shell', 'getprop', 'ro.build.version.sdk')
    require(re.fullmatch(r'[0-9]{2,3}', sdk) and int(sdk) >= 31,
            'Consulta App Links estruturada requer Android 12 ou superior.')
    packages = reader(serial, 'shell', 'pm', 'list', 'packages', '--show-versioncode', '-i', '--user', 'current', PACKAGE)
    # The package filter is substring-based; identify only the exact target.
    line = exactly_one(r'^package:pt\.lusorae\.app[ \t]+([^\r\n]+)$', packages,
                       'Pacote Lusorae não encontrado ou ambíguo.')
    actual_code = exactly_one(r'(?:^|[ \t])versionCode:([0-9]+)(?=[ \t]|$)', line, 'versionCode não confirmado.')
    installer = exactly_one(r'(?:^|[ \t])installer=([A-Za-z0-9._]+)(?=[ \t]|$)', line, 'Instalador não confirmado.')
    require(int(actual_code) == code, 'A versão instalada difere do versionCode esperado.')
    require(installer == 'com.android.vending', 'O instalador reportado não é a Google Play Store.')
    links = reader(serial, 'shell', 'pm', 'get-app-links', '--user', 'cur', PACKAGE)
    require(len(re.findall(r'^\s*pt\.lusorae\.app:[ \t]*$', links, flags=re.MULTILINE)) == 1,
            'Resposta App Links sem pacote confirmado.')
    raw_signatures = exactly_one(r'^[ \t]*Signatures: \[([^\]\r\n]+)\][ \t]*$', links,
                                 'Certificado reportado pelo sistema não confirmado.')
    installed = {fingerprint(item.strip()) for item in raw_signatures.split(',')}
    require(installed and installed <= expected, 'Certificado reportado não pertence ao conjunto oficial fornecido.')
    domains = exactly_one(r'^[ \t]*Domain verification state:[ \t]*\r?\n([\s\S]*?)(?=^[ \t]*User [0-9]+:)', links,
                          'Secção de verificação do domínio ausente ou ambígua.')
    states = re.findall(r'^[ \t]*([^:\s]+): ([a-z0-9_]+)[ \t]*$', domains, flags=re.MULTILINE)
    require(states == [(HOST, 'verified')], 'Apenas lusorae.pt deve estar verificado, sem domínios adicionais.')
    # `approved` may be force-set; only actual OS-reported verification is accepted.
    allowed = exactly_one(r'^[ \t]*Verification link handling allowed: (true|false)[ \t]*$', links,
                          'Permissão App Links do utilizador atual não confirmada.')
    require(allowed == 'true', 'A abertura dos links está desativada neste utilizador.')
    return {'package': PACKAGE, 'versionCode': code, 'androidApi': int(sdk),
            'installerReported': 'Google Play', 'matchingCertificateCount': len(installed),
            'appLinksReported': 'verified', 'linkHandlingAllowed': True,
            'limitations': 'Estado reportado pelo Android; não substitui apksigner nem teste funcional.'}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--device', required=True, help='Identificador local do aparelho explicitamente autorizado')
    parser.add_argument('--authorized-device', action='store_true', help='Confirma consentimento e acesso de diagnóstico')
    parser.add_argument('--version-code', required=True, type=int)
    parser.add_argument('--play-app-signing', required=True, nargs='+', help='SHA-256 oficiais dos certificados de distribuição')
    config = parser.parse_args(argv)
    try:
        require(config.authorized_device, 'Confirma primeiro a autorização do aparelho.')
        print(json.dumps(verify(config.device, config.version_code, config.play_app_signing), ensure_ascii=False))
    except VerificationError as error:
        print(f'NÃO VERIFICADO: {error}', file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
