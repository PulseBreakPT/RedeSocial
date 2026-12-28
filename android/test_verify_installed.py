import unittest
from unittest.mock import patch
from verify_installed import VerificationError, main, verify

CERT = ':'.join(f'{i:02X}' for i in range(32))
OTHER = ':'.join(f'{i:02X}' for i in range(32, 64))


class InstalledEvidenceTest(unittest.TestCase):
    def setUp(self):
        self.commands = []
        self.package = 'package:pt.lusorae.app versionCode:7 installer=com.android.vending'
        self.links = f'''pt.lusorae.app:
  ID: private-fixture
  Signatures: [{CERT}]
  Domain verification state:
    lusorae.pt: verified
  User 0:
    Verification link handling allowed: true
    Selection state:
      Disabled:
        lusorae.pt'''
        self.sdk = '36'
        self.status = 'device'

    def read(self, serial, *args):
        self.assertEqual(serial, 'synthetic-device')
        self.commands.append(args)
        return {('get-state',): self.status,
                ('shell', 'getprop', 'ro.build.version.sdk'): self.sdk,
                ('shell', 'pm', 'list', 'packages', '--show-versioncode', '-i', '--user', 'current', 'pt.lusorae.app'): self.package,
                ('shell', 'pm', 'get-app-links', '--user', 'cur', 'pt.lusorae.app'): self.links}[args]

    def check(self, code=7, certs=(CERT, OTHER)):
        return verify('synthetic-device', code, certs, self.read)

    def test_exact_read_only_queries_and_redacted_report(self):
        result = self.check()
        self.assertEqual(result['versionCode'], 7)
        self.assertEqual(result['matchingCertificateCount'], 1)
        self.assertEqual(result['appLinksReported'], 'verified')
        self.assertEqual(len(self.commands), 4)
        self.assertNotIn(CERT, str(result))
        self.assertNotIn('private-fixture', str(result))
        self.assertNotIn('synthetic-device', str(result))

    def test_installer_not_play_or_other_package(self):
        for line in ['package:pt.lusorae.app versionCode:7 installer=null',
                     'package:pt.lusorae.app.fake versionCode:7 installer=com.android.vending']:
            self.package = line
            with self.assertRaises(VerificationError): self.check()

    def test_wrong_version(self):
        with self.assertRaises(VerificationError): self.check(code=8)

    def test_wrong_certificate_and_example_cert_before_adb(self):
        with self.assertRaises(VerificationError): self.check(certs=(OTHER,))
        self.commands.clear()
        with self.assertRaises(VerificationError): self.check(certs=('0'*64,))
        self.assertEqual(self.commands, [])

    def test_unverified_or_forced_association(self):
        for state in ('none', 'approved', 'restored', '1026'):
            self.links = self.links.replace('verified', state)
            with self.assertRaises(VerificationError): self.check()
            self.links = self.links.replace(state, 'verified')

    def test_user_disabled_and_ambiguous_state(self):
        original = self.links
        self.links = original.replace('allowed: true', 'allowed: false')
        with self.assertRaises(VerificationError): self.check()
        self.links = original.replace('lusorae.pt: verified', 'lusorae.pt: verified\n    lusorae.pt: approved')
        with self.assertRaises(VerificationError): self.check()
        self.links = original.replace('lusorae.pt: verified', 'lusorae.pt: verified\n    other.invalid: verified')
        with self.assertRaises(VerificationError): self.check()

    def test_older_android_or_unauthorized(self):
        self.sdk = '30'
        with self.assertRaises(VerificationError): self.check()
        self.assertEqual(len(self.commands), 2)
        self.commands.clear()
        self.status = 'unauthorized'
        with self.assertRaises(VerificationError): self.check()
        self.assertEqual(len(self.commands), 1)

    def test_cli_requires_explicit_consent_without_adb(self):
        with patch('verify_installed.verify') as mock, patch('sys.stderr'):
            self.assertEqual(main(['--device', 'synthetic-device', '--version-code', '7', '--play-app-signing', CERT]), 2)
            mock.assert_not_called()


if __name__ == '__main__': unittest.main()
