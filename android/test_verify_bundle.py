"""Só fixtures sintéticas XML/ZIP; não exige SDK, Java, rede nem chave."""
import hashlib
from pathlib import Path
import tempfile
import struct
import unittest
import xml.etree.ElementTree as ET
import zipfile
import verify_bundle as gate

HERE=Path(__file__).parent
A=gate.ANDROID


def fixture():
    # Aproxima o manifesto após fusão, sem afirmar que é o artefacto efetivamente construído.
    root=ET.parse(HERE/'app/src/main/AndroidManifest.xml').getroot()
    root.set('package',gate.PKG)
    ET.SubElement(root,'uses-sdk',{A+'minSdkVersion':'24',A+'targetSdkVersion':'36'})
    app=root.find('application')
    app.find('provider').set(A+'authorities',gate.PROVIDER_AUTHORITY)
    for item in list(app):
        if item.get('{http://schemas.android.com/tools}node')=='remove':
            app.remove(item)
    return root


class TestManifest(unittest.TestCase):
    def test_normal_e_androidx_signature_permission(self):
        manifest=fixture()
        gate.verify_manifest(manifest)
        ET.SubElement(manifest,'permission',{A+'name':gate.SELF_PERMISSION,A+'protectionLevel':'signature'})
        ET.SubElement(manifest,'uses-permission',{A+'name':gate.SELF_PERMISSION})
        gate.verify_manifest(manifest)

    def test_permissions_merge(self):
        for tag,name in [('uses-permission','android.permission.READ_CONTACTS'),
                         ('uses-permission-sdk-23','android.permission.ACCESS_FINE_LOCATION'),
                         ('permission',gate.PKG+'.plain')]:
            manifest=fixture();ET.SubElement(manifest,tag,{A+'name':name})
            with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)
        manifest=fixture()
        ET.SubElement(manifest,'permission',{A+'name':gate.SELF_PERMISSION,A+'protectionLevel':'normal'})
        with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)
        manifest=fixture()
        ET.SubElement(manifest,'uses-permission',{A+'name':gate.SELF_PERMISSION})
        with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)

    def test_exported_or_new_filter(self):
        for tag in ('activity','service','receiver','provider','activity-alias'):
            manifest=fixture()
            ET.SubElement(manifest.find('application'),tag,{A+'name':'synthetic.invalid',A+'exported':'true'})
            with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)
        manifest=fixture()
        service=ET.SubElement(manifest.find('application'),'service',{A+'name':'synthetic.invalid'})
        ET.SubElement(service,'intent-filter')
        with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)

    def test_profile_removal_marker_only_lint_exception(self):
        source=ET.parse(HERE/'app/src/main/AndroidManifest.xml').getroot()
        tools='{http://schemas.android.com/tools}'
        ignored=[e for e in source.iter() if e.get(tools+'ignore')]
        self.assertEqual(len(ignored),1)
        element=ignored[0]
        self.assertEqual(element.tag,'receiver')
        self.assertEqual(element.get(A+'name'),'androidx.profileinstaller.ProfileInstallReceiver')
        self.assertEqual(element.get(tools+'node'),'remove')
        self.assertEqual(element.get(tools+'ignore'),'MissingClass')

    def test_unnecessary_profile_installer_receiver_rejected(self):
        for exported in ('true','false'):
            manifest=fixture()
            receiver=ET.SubElement(manifest.find('application'),'receiver',{
                A+'name':'androidx.profileinstaller.ProfileInstallReceiver',A+'exported':exported,
                A+'permission':'android.permission.DUMP'})
            ET.SubElement(receiver,'intent-filter')
            with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)

    def test_diagnostic_is_structural_only(self):
        manifest=fixture()
        receiver=ET.SubElement(manifest.find('application'),'receiver',{
            A+'name':'synthetic.Receiver',A+'exported':'true',A+'permission':'https://example.invalid/secret'})
        ET.SubElement(receiver,'intent-filter')
        ET.SubElement(receiver,'meta-data',{A+'name':'secret',A+'value':'SECRET-CANARY'})
        with self.assertRaises(gate.GateError) as error:gate.verify_manifest(manifest)
        self.assertIn('classe=synthetic.Receiver',str(error.exception))
        self.assertIn('exported=true',str(error.exception))
        self.assertIn('filtros=1',str(error.exception))
        self.assertNotIn('secret',str(error.exception).lower())

    def test_direct_base_launcher_rejected(self):
        manifest=fixture()
        manifest.find('application/activity').set(A+'name',gate.LAUNCHER_BASE)
        with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)

    def test_launcher_never_opens_public_demonstration(self):
        for url in ('https://lusorae.pt/', 'https://demo.lusorae.pt/',
                    'https://demo.lusorae.pt/entrar', 'http://lusorae.pt/entrar',
                    'https://lusorae.pt/entrar?next=https://demo.lusorae.pt/'):
            manifest=fixture()
            metadata=next(m for m in manifest.find('application/activity').findall('meta-data')
                          if m.get(A+'name')=='android.support.customtabs.trusted.DEFAULT_URL')
            metadata.set(A+'value',url)
            with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)

    def test_origins_and_fallback_stay_restricted(self):
        for field,value in [('scheme','http'),('host','other.invalid'),('port','8443')]:
            manifest=fixture();node=manifest.find('.//activity/intent-filter/data');node.set(A+field,value)
            with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)
        for label in ('ShortcutTrampolineActivity','ColdShortcutActivity','WebViewFallbackActivity'):
            manifest=fixture()
            ET.SubElement(manifest.find('application'),'activity',{A+'name':'synthetic.'+label,A+'exported':'false'})
            with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)
        manifest=fixture();manifest.find('application').set(A+'networkSecurityConfig','@xml/synthetic')
        with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)
        manifest=fixture();launcher=manifest.find('application/activity')
        ET.SubElement(launcher,'meta-data',{A+'name':'android.support.customtabs.trusted.ADDITIONAL_TRUSTED_ORIGINS',A+'value':'https://other.invalid'})
        with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)

    def test_provider_restricted(self):
        manifest=fixture()
        manifest.find('application/provider').set(A+'name','androidx.core.content.FileProvider')
        with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)
        for field,value in [('exported','true'),('grantUriPermissions','false')]:
            manifest=fixture();manifest.find('application/provider').set(A+field,value)
            with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)
        manifest=fixture();manifest.find('application/provider').set(A+'authorities','synthetic.invalid')
        with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)
        manifest=fixture();ET.SubElement(manifest.find('application'),'provider',{A+'name':'synthetic.Provider',A+'exported':'false',A+'grantUriPermissions':'true'})
        with self.assertRaises(gate.GateError):gate.verify_manifest(manifest)


class TestArchive(unittest.TestCase):
    def test_splash_provider_bytecode_definition(self):
        self.check_subclass_definition(gate.FILE_PROVIDER, 'androidx.core.content.FileProvider',
                                       gate.verify_provider_bytecode)

    def test_recovery_launcher_bytecode_definition(self):
        self.check_subclass_definition(gate.LAUNCHER, gate.LAUNCHER_BASE,
                                       gate.verify_launcher_bytecode)

    def check_subclass_definition(self, class_name, base_name, verify):
        # Minimal structural DEX fixture, not executable bytecode.
        target=('L'+class_name.replace('.','/')+';').encode()
        parent=('L'+base_name.replace('.','/')+';').encode()
        def dex(superclass=parent, defined=True, flags=0x11):
            values=[target,superclass]
            data=bytearray(112+8+8+(32 if defined else 0))
            data[:8]=b'dex\n035\x00'
            struct.pack_into('<II',data,36,112,0x12345678)
            struct.pack_into('<II',data,56,2,112)
            struct.pack_into('<II',data,64,2,120)
            struct.pack_into('<II',data,120,0,1)
            if defined:
                struct.pack_into('<II',data,96,1,128)
                struct.pack_into('<III',data,128,0,flags,1)
            for i,value in enumerate(values):
                struct.pack_into('<I',data,112+4*i,len(data))
                data.extend(bytes([len(value)])+value+b'\x00')
            struct.pack_into('<I',data,32,len(data))
            return data
        with tempfile.TemporaryDirectory() as folder:
            target_bundle=Path(folder)/'provider.aab'
            for data,extra,valid in [(dex(),False,True),(dex(defined=False),False,False),
                                     (dex(b'Ljava/lang/Object;'),False,False),
                                     (dex(flags=1),False,False),(dex(),True,False)]:
                with zipfile.ZipFile(target_bundle,'w') as archive:
                    archive.writestr('base/dex/classes.dex',data)
                    if extra:archive.writestr('base/dex/classes2.dex',data)
                if valid:verify(target_bundle)
                else:
                    with self.assertRaises(gate.GateError):verify(target_bundle)

    def test_unsigned_no_native_libraries(self):
        with tempfile.TemporaryDirectory() as folder:
            target=Path(folder)/'synthetic.aab'
            for added in (None,'base/lib/arm64-v8a/libsynthetic.so','META-INF/SYNTHETIC.RSA'):
                with zipfile.ZipFile(target,'w') as archive:
                    archive.writestr('base/manifest/AndroidManifest.xml',b'synthetic')
                    if added:archive.writestr(added,b'synthetic')
                if added:
                    with self.assertRaises(gate.GateError):gate.verify_archive(target)
                else:gate.verify_archive(target)

    def test_inventory_contains_only_artifact_facts(self):
        # Fixture mínima de tabelas do formato DEX, não bytecode executável.
        values=[b'Ljava/security/MessageDigest;',b'getInstance',b'Ljavax/crypto/Cipher;',b'doFinal',b'NOT_AN_API_SECRET_CANARY']
        data=bytearray(112+4*len(values)+8+16)
        data[:8]=b'dex\n035\x00'
        struct.pack_into('<II',data,36,112,0x12345678)
        struct.pack_into('<II',data,56,len(values),112)
        start=112+4*len(values);struct.pack_into('<II',data,64,2,start)
        struct.pack_into('<II',data,start,0,2)
        struct.pack_into('<II',data,88,2,start+8)
        struct.pack_into('<HHIHHI',data,start+8,0,0,1,1,0,3)
        for i,value in enumerate(values):
            struct.pack_into('<I',data,112+4*i,len(data));data.extend(bytes([len(value)])+value+b'\x00')
        struct.pack_into('<I',data,32,len(data))
        expected=['Ljava/security/MessageDigest;->getInstance','Ljavax/crypto/Cipher;->doFinal']
        self.assertEqual(gate.dex_crypto_references(data),expected)
        with self.assertRaises(gate.GateError):gate.dex_crypto_references(data[:100])
        with tempfile.TemporaryDirectory() as folder:
            target=Path(folder)/'synthetic.aab'
            with zipfile.ZipFile(target,'w') as archive:
                archive.writestr('base/manifest/AndroidManifest.xml',b'synthetic')
                archive.writestr('base/dex/classes.dex',data)
            self.assertEqual(gate.inventory_archive(target),{
                'aab_sha256':hashlib.sha256(target.read_bytes()).hexdigest(),
                'native_libraries':0,'signature':False,
                'dex':[{'filename':'base/dex/classes.dex','bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'crypto_api_references':expected,'invoke_scan':'not-run'}],
                'archive_sections':{'base/dex':1,'base/manifest':1},
                'additional_code_entries':[],
                'additional_code_detection':'filename-extension-only; nested archives not inspected'})
            with zipfile.ZipFile(target,'w') as archive:
                archive.writestr('base/manifest/AndroidManifest.xml',b'synthetic')
            with self.assertRaises(gate.GateError):gate.inventory_archive(target)

    def test_dexdump_invoke_attribution_and_no_free_strings(self):
        # Exemplo sintético do formato de saída AOSP; não é disassembly real.
        refs={0:'Ljava/security/MessageDigest;->getInstance',1:'Ljavax/crypto/Cipher;->doFinal',2:'Ljavax/crypto/Mac;->init'}
        listing=[
            '000100:                                        |[000100] androidx.synthetic.Digest.run-abc:()V\n',
            '000110: 7110 0000 0000                         |0000: invoke-static {v0}, Ljava/security/MessageDigest;.getInstance:()V // method@0000\n',
            '000116: 7110 0000 0000                         |0003: invoke-static {v0}, Ljava/security/MessageDigest;.getInstance:()V // method@0000\n',
            '00011c: 1a00 0000                              |0006: const-string v0, "SECRET_CANARY invoke-virtual // method@0002" // string@0003\n',
            '000200:                                        |[000200] org.synthetic.Other.next:()V\n',
            '000210: 7400 0100 0000                         |0000: invoke-virtual/range {v0 .. v1}, Ljavax/crypto/Cipher;.doFinal:()V // method@0001\n',
            '000216: 7110 0000 0000                         |0003: invoke-static {v0}, Ljava/lang/Object;.fake:()V // method@0009\n',
        ]
        expected=[
            {'caller':'androidx.synthetic.Digest.run-abc:()V','opcode':'invoke-static','target':refs[0],'instruction_count':2},
            {'caller':'org.synthetic.Other.next:()V','opcode':'invoke-virtual/range','target':refs[1],'instruction_count':1},
        ]
        stats={}
        self.assertEqual(gate.dex_invoke_sites(listing,refs,stats),expected)
        self.assertEqual(stats,{'method_headers':2,'direct_method_invokes':4,'dynamic_invokes_not_attributed':{}})
        dynamic='000300: fc00 0000 0000                         |0000: invoke-custom {}, synthetic // call_site@0000\n'
        stats={}
        self.assertEqual(gate.dex_invoke_sites([listing[0],dynamic],refs,stats),[])
        self.assertEqual(stats['dynamic_invokes_not_attributed'],{'invoke-custom':1})
        with self.assertRaises(gate.GateError):gate.dex_invoke_sites([listing[0],listing[1].replace('method@','unknown@')],refs)
        self.assertNotIn('SECRET_CANARY',str(expected))
        with self.assertRaises(gate.GateError):gate.dex_invoke_sites(listing[1:],refs)
        unknown=['000300:                                        |[000300] malformed header\n',listing[1]]
        with self.assertRaises(gate.GateError):gate.dex_invoke_sites(unknown,refs)
        self.assertEqual(gate.dex_invoke_sites([listing[0],listing[3]],refs),[])
        with self.assertRaises(gate.GateError):gate.dex_invoke_sites([],refs)

    def test_additional_payload_and_runtime_report(self):
        # Usa uma fixture mínima DEX sem method_ids; nenhuma chamada executada.
        data=bytearray(112);data[:8]=b'dex\n035\x00'
        struct.pack_into('<III',data,32,len(data),112,0x12345678)
        with tempfile.TemporaryDirectory() as folder:
            target=Path(folder)/'synthetic.aab';dependencies=Path(folder)/'runtime.txt'
            dependencies.write_text('releaseRuntimeClasspath\nsynthetic:dependency:1\n')
            with zipfile.ZipFile(target,'w') as archive:
                archive.writestr('base/manifest/AndroidManifest.xml',b'synthetic')
                archive.writestr('base/dex/classes.dex',data)
                archive.writestr('base/assets/app.js',b'SECRET_CANARY')
                archive.writestr('base/assets/protocol.wasm',b'wasm')
                archive.writestr('base/assets/nested.jar',b'archive')
                archive.writestr('base/root/unused.kt',b'kotlin')
            result=gate.inventory_archive(target,dependencies=dependencies)
            self.assertEqual([x['filename'] for x in result['additional_code_entries']],
                ['base/assets/app.js','base/assets/nested.jar','base/assets/protocol.wasm','base/root/unused.kt'])
            self.assertNotIn('SECRET_CANARY',str(result))
            self.assertEqual(result['runtime_dependencies_report']['sha256'],hashlib.sha256(dependencies.read_bytes()).hexdigest())
            dependencies.write_text('releaseRuntimeClasspath\nFAILED')
            with self.assertRaises(gate.GateError):gate.inventory_archive(target,dependencies=dependencies)

    def test_reject_extra_feature_and_path_traversal(self):
        with tempfile.TemporaryDirectory() as folder:
            target=Path(folder)/'synthetic.aab'
            for added in ('extra/manifest/AndroidManifest.xml','base/../secret','/base/file','base\\file','base//file'):
                with zipfile.ZipFile(target,'w') as archive:
                    archive.writestr('base/manifest/AndroidManifest.xml',b'synthetic')
                    archive.writestr(added,b'synthetic')
                with self.assertRaises(gate.GateError):gate.verify_archive(target)

    def test_verify_bundletool_before_execution(self):
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'synthetic.jar';data=b'not-a-real-jar';path.write_bytes(data)
            # O programa não executa esta coisa; o digest sintético apenas exerce o comparador.
            gate.verify_bundletool(path,hashlib.sha256(data).hexdigest())
            with self.assertRaises(gate.GateError):gate.verify_bundletool(path)


if __name__=='__main__':
    unittest.main()
