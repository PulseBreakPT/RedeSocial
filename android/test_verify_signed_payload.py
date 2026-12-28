"""Fixtures ZIP sintéticas, deliberadamente sem assinatura válida ou chave."""
from pathlib import Path
import tempfile
import unittest
import warnings
import zipfile

from verify_bundle import GateError
from verify_signed_payload import compare_payload, file_digest


class TestSignedPayload(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.original = Path(self.temp.name) / 'unsigned.aab'
        self.candidate = Path(self.temp.name) / 'candidate.aab'
        self.payload = {'base/manifest/AndroidManifest.xml': b'original',
                        'base/dex/classes.dex': b'code',
                        'base/root/META-INF/notice': b'license'}
        self.signature = {'META-INF/MANIFEST.MF': b'not cryptographically signed',
                          'META-INF/UPLOAD.SF': b'fake',
                          'META-INF/UPLOAD.RSA': b'fake'}
        self.write(self.original, self.payload.items())
        self.expected = file_digest(self.original)

    def write(self, path, entries):
        with zipfile.ZipFile(path, 'w') as archive:
            for name, content in entries:
                archive.writestr(name, content)

    def candidate_from(self, payload=None, signature=None):
        self.write(self.candidate, {**(self.payload if payload is None else payload),
                                    **(self.signature if signature is None else signature)}.items())

    def test_exact_payload_does_not_claim_signature(self):
        self.candidate_from()
        result = compare_payload(self.original, self.candidate, self.expected)
        self.assertEqual(result['original_entries_identical'], 3)
        self.assertFalse(result['signature_verified'])
        self.assertEqual(result['candidate_sha256'], file_digest(self.candidate))

    def test_wrong_original_hash(self):
        self.candidate_from()
        with self.assertRaises(GateError):
            compare_payload(self.original, self.candidate, '0' * 64)

    def test_missing_or_changed_payload(self):
        for changed in ({**self.payload, 'base/dex/classes.dex': b'evil'},
                        {'base/manifest/AndroidManifest.xml': b'original'}):
            self.candidate_from(payload=changed)
            with self.assertRaises(GateError):
                compare_payload(self.original, self.candidate, self.expected)

    def test_additional_payload_and_unexpected_signature(self):
        for changed in ({**self.signature, 'base/assets/injected.js': b'evil'},
                        {**self.signature, 'META-INF/other.txt': b'new'},
                        {**self.signature, 'META-INF/../../evil': b'new'},
                        {**self.signature, 'META-INF/OTHER.SF': b'fake'},
                        {**self.signature, 'META-INF/UPLOAD.RSA': b''},
                        {'META-INF/MANIFEST.MF': b'x', 'META-INF/OTHER.SF': b'y',
                         'META-INF/UPLOAD.EC': b'z'}):
            self.candidate_from(signature=changed)
            with self.assertRaises(GateError):
                compare_payload(self.original, self.candidate, self.expected)

    def test_unsigned_not_accepted(self):
        self.candidate_from(signature={})
        with self.assertRaises(GateError):
            compare_payload(self.original, self.candidate, self.expected)

    def test_duplicate_entry_rejected(self):
        with warnings.catch_warnings():
            warnings.simplefilter('ignore', UserWarning)
            self.write(self.candidate, [*self.payload.items(), *self.signature.items(),
                                        ('base/dex/classes.dex', b'evil')])
        with self.assertRaises(GateError):
            compare_payload(self.original, self.candidate, self.expected)


if __name__ == '__main__':
    unittest.main()
