#!/usr/bin/env python3
"""Compare the release payload before and after signing; not a signature verifier."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys
import zipfile

from verify_bundle import GateError, require, verify_archive

SIGNATURE_BLOCK = re.compile(r'^META-INF/([A-Z0-9_-]{1,8})\.(RSA|DSA|EC)$')
SIGNATURE_FILE = re.compile(r'^META-INF/([A-Z0-9_-]{1,8})\.SF$')
SIGNATURE_MANIFEST = 'META-INF/MANIFEST.MF'


def digest_stream(stream):
    digest = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        digest.update(chunk)
    return digest.hexdigest()


def file_digest(path):
    with Path(path).open('rb') as stream:
        return digest_stream(stream)


def compare_payload(unsigned, candidate, expected_unsigned_sha256):
    require(re.fullmatch(r'[0-9a-f]{64}', expected_unsigned_sha256) is not None,
            'SHA-256 esperado do original inválido.')
    require(file_digest(unsigned) == expected_unsigned_sha256,
            'O AAB original não corresponde ao artefacto validado.')
    verify_archive(unsigned)
    with zipfile.ZipFile(unsigned) as original, zipfile.ZipFile(candidate) as signed:
        entries = signed.infolist()
        names = {entry.filename for entry in entries}
        require(len(names) == len(entries), 'Entradas duplicadas no candidato.')
        originals = {entry.filename for entry in original.infolist()}
        require(originals <= names, 'Faltam entradas originais no candidato.')
        additions = names - originals
        blocks = [SIGNATURE_BLOCK.fullmatch(n) for n in additions if SIGNATURE_BLOCK.fullmatch(n)]
        files = [SIGNATURE_FILE.fullmatch(n) for n in additions if SIGNATURE_FILE.fullmatch(n)]
        require(len(blocks) == len(files) == 1 and blocks[0][1] == files[0][1],
                'O candidato deve conter um único par de metadados de assinatura.')
        allowed_additions = {SIGNATURE_MANIFEST, blocks[0][0], files[0][0], 'META-INF/'}
        require(additions <= allowed_additions and SIGNATURE_MANIFEST in additions,
                'Entradas adicionais inesperadas ou manifesto de assinatura em falta.')
        for name in additions - {'META-INF/'}:
            require(signed.getinfo(name).file_size > 0, 'Metadados de assinatura vazios.')
        for name in originals:
            require(original.getinfo(name).file_size == signed.getinfo(name).file_size,
                    'Tamanho de uma entrada original alterado.')
            with original.open(name) as a, signed.open(name) as b:
                require(digest_stream(a) == digest_stream(b), 'Conteúdo original alterado.')
        require(signed.testzip() is None, 'Entrada do candidato corrompida.')
    return {'unsigned_sha256': expected_unsigned_sha256,
            'candidate_sha256': file_digest(candidate),
            'original_entries_identical': len(originals),
            'signature_verified': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('unsigned')
    parser.add_argument('candidate')
    parser.add_argument('--expected-unsigned-sha256', required=True)
    args = parser.parse_args()
    try:
        print(json.dumps(compare_payload(args.unsigned, args.candidate,
                                        args.expected_unsigned_sha256), sort_keys=True))
    except GateError as error:
        print('Comparação recusada: ' + str(error), file=sys.stderr)
        return 2
    except (OSError, ValueError, RuntimeError, zipfile.BadZipFile):
        print('Comparação recusada: formato ou acesso inválido.', file=sys.stderr)
        return 2
    print('Payload idêntico; assinatura criptográfica ainda NÃO verificada.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
