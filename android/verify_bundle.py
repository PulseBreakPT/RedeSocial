#!/usr/bin/env python3
"""Gate offline de artefactos Android de ensaio. Não cria assinaturas nem instala SDK."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys
import struct
import xml.etree.ElementTree as ET
import zipfile

PKG = 'pt.lusorae.app'
ANDROID = '{http://schemas.android.com/apk/res/android}'
LAUNCHER = 'com.google.androidbrowserhelper.trusted.LauncherActivity'
FOCUS = 'com.google.androidbrowserhelper.trusted.FocusActivity'
FILE_PROVIDER = 'androidx.core.content.FileProvider'
PROVIDER_AUTHORITY = PKG + '.twa.splash'
SELF_PERMISSION = PKG + '.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
BUNDLETOOL_SHA = 'a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29'


class GateError(Exception):
    pass


def require(valid, reason):
    # Não usar assert: PYTHONOPTIMIZE=1 não pode desativar o gate.
    if not valid:
        raise GateError(reason)


def a(element, name, default=None):
    return element.get(ANDROID + name, default)


def safe_component_identifier(value):
    # Só identificadores Java qualificados e comprimento limitado, sem valores/URLs.
    if value and re.fullmatch(r'[A-Za-z_$][A-Za-z0-9_$.]{0,199}', value):
        return value
    return '(ausente ou inválido)'


def component_summary(tag, component):
    exported=a(component,'exported')
    exported=exported if exported in ('true','false') else 'não explícito'
    return (f'tipo={tag}; classe={safe_component_identifier(a(component,"name"))}; '
            f'exported={exported}; permission={safe_component_identifier(a(component,"permission"))}; '
            f'filtros={len(component.findall("intent-filter"))}')


def verify_bundletool(path, expected=BUNDLETOOL_SHA):
    digest = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    require(digest.hexdigest() == expected, 'SHA-256 do bundletool não corresponde à versão oficial fixada.')


def verify_archive(path):
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        require(bool(names) and len(names) == len(set(names)), 'AAB vazio ou com entradas duplicadas.')
        require(all(n and not n.startswith('/') and '\\' not in n
                    and all(part not in ('.','..','') for part in n.removesuffix('/').split('/'))
                    for n in names), 'Caminho ZIP inválido.')
        manifests=[n for n in names if n.lower().endswith('/manifest/androidmanifest.xml')]
        # A arquitetura atual tem um único módulo. Um segundo módulo requer
        # revisão de permissões e componentes; não validar apenas o manifesto base.
        require(manifests==['base/manifest/AndroidManifest.xml'],
                'Manifesto base em falta ou módulo adicional inesperado.')
        require(not any(re.search(r'^META-INF/[^/]+\.(?:RSA|DSA|EC|SF)$', n, re.I) for n in names),
                'O AAB de ensaio não deve estar assinado.')
        # Este wrapper não declara código NDK. Uma biblioteca nativa inesperada
        # exige rever ELF/ZIP alignment 16 KB e a cadeia de fornecimento.
        require(not any(n.lower().endswith('.so') for n in names),
                'Biblioteca nativa inesperada: rever compatibilidade 16 KB antes de avançar.')
        require(archive.testzip() is None, 'Entrada AAB corrompida.')


# Referências de métodos no DEX, segundo o formato AOSP; não é análise de alcance/execução.
# Imprime apenas nomes de APIs em namespaces fixos, nunca strings livres do programa.
CRYPTO_PREFIXES = ('Ljavax/crypto/', 'Ljavax/net/ssl/', 'Ljava/security/',
                   'Landroid/security/', 'Lorg/bouncycastle/', 'Lorg/conscrypt/',
                   'Lcom/google/crypto/', 'Lorg/spongycastle/')


def dex_crypto_references(data):
    require(len(data)>=112 and re.fullmatch(rb'dex\n0(?:35|37|38|39|40)\x00',data[:8]) is not None,
            'Formato DEX não reconhecido para inventário de cifragem.')
    u32=lambda offset:struct.unpack_from('<I',data,offset)[0]
    require(u32(32)==len(data) and u32(36)==112 and u32(40)==0x12345678,
            'Cabeçalho DEX fora do formato suportado.')
    def table(offset,width):
        count,start=u32(offset),u32(offset+4)
        require((count==0 and start==0) or (start>=112 and start+count*width<=len(data)),
                'Tabela DEX fora dos limites.')
        return count,start
    strings,so=table(56,4); types,to=table(64,4); methods,mo=table(88,8)
    memo={}
    def ascii_string(index):
        require(index<strings,'Índice de string DEX inválido.')
        if index in memo:return memo[index]
        start=u32(so+4*index)
        require(112<=start<len(data),'Offset de string DEX inválido.')
        # Ignora o tamanho UTF-16 (ULEB128), depois lê só descritores ASCII curtos.
        for _ in range(5):
            require(start<len(data),'Comprimento DEX inválido.')
            byte=data[start];start+=1
            if not byte&128:break
        else:raise GateError('Comprimento DEX inválido.')
        end=data.find(b'\x00',start,min(start+512,len(data)))
        value=data[start:end].decode('ascii','ignore') if end>=0 else ''
        memo[index]=value
        return value
    def descriptor(index):
        require(index<types,'Índice de tipo DEX inválido.')
        return ascii_string(u32(to+4*index))
    found=set()
    for index in range(methods):
        class_index,_,name_index=struct.unpack_from('<HHI',data,mo+8*index)
        name=descriptor(class_index)
        if name.startswith(CRYPTO_PREFIXES) and re.fullmatch(r'L[A-Za-z0-9_$/]+;',name):
            method=ascii_string(name_index)
            if re.fullmatch(r'[A-Za-z0-9_$<>]+',method):found.add(name+'->'+method)
    return sorted(found)


# Evidência objetiva de composição do candidato, não uma classificação jurídica.
def inventory_archive(path):
    verify_archive(path)
    digest = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    with zipfile.ZipFile(path) as archive:
        dex = []
        for entry in archive.infolist():
            if re.fullmatch(r'base/dex/classes(?:[1-9][0-9]*)?\.dex', entry.filename):
                sha = hashlib.sha256()
                with archive.open(entry) as stream:
                    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
                        sha.update(chunk)
                require(entry.file_size<=64*1024*1024,'DEX acima do limite de inventário.')
                references=dex_crypto_references(archive.read(entry))
                dex.append({'filename': entry.filename, 'bytes':entry.file_size, 'sha256':sha.hexdigest(), 'crypto_api_references':references})
        require(bool(dex), 'Inventário: não foi encontrado código DEX no módulo base.')
    return {'aab_sha256':digest.hexdigest(), 'native_libraries':0, 'signature':False,
            'dex':sorted(dex,key=lambda item:item['filename'])}


def verify_manifest(root):
    require(root.tag == 'manifest' and root.get('package') == PKG, 'Identificador de pacote inválido.')
    require(not a(root, 'sharedUserId'), 'Partilha de identidade de sistema não autorizada.')
    sdk = root.find('uses-sdk')
    require(sdk is not None and a(sdk, 'targetSdkVersion') == '36' and a(sdk, 'minSdkVersion') == '24',
            'API mínima/alvo divergente.')

    # Algumas versões da biblioteca AndroidX introduzem uma permissão própria
    # para broadcasts não exportados. Só se admite se estiver declarada como signature.
    declared=[a(v,'name') for v in root.findall('permission')]
    require(not any(n != SELF_PERMISSION for n in declared), 'Permissão própria inesperada.')
    require(len(declared)==len(set(declared)), 'Permissão própria duplicada.')
    for item in root.findall('permission'):
        require(a(item,'protectionLevel') in ('signature','0x2','0x00000002','2'),
                'A permissão própria AndroidX deve ser de assinatura.')
    requested=[]
    for tag in ('uses-permission','uses-permission-sdk-23','uses-permission-sdk-m'):
        requested.extend(a(p,'name') for p in root.findall(tag))
    allowed={'android.permission.INTERNET'} | ({SELF_PERMISSION} if SELF_PERMISSION in declared else set())
    require('android.permission.INTERNET' in requested and set(requested)<=allowed,
            'Permissão inesperada no manifesto fundido; rever a dependência e Data Safety.')

    apps=root.findall('application')
    require(len(apps)==1, 'Manifesto sem aplicação única.')
    app=apps[0]
    require(a(app,'debuggable','false')=='false' and a(app,'testOnly','false')=='false',
            'O AAB release não pode ser debug/testOnly.')
    require(a(app,'usesCleartextTraffic')=='false' and not a(app,'networkSecurityConfig'),
            'Proteção contra cleartext divergente.')
    require(a(app,'allowBackup')=='false', 'Cópia Android não autorizada.')

    expected = {(tag,a(c,'name')) for tag in ('activity','activity-alias','service','receiver','provider') for c in app.findall(tag)}
    require((('activity',LAUNCHER) in expected and ('activity',FOCUS) in expected
             and ('provider',FILE_PROVIDER) in expected), 'Componentes esperados em falta.')
    components=[(tag,c) for tag in ('activity','activity-alias','service','receiver','provider') for c in app.findall(tag)]
    require(len(expected)==len(components), 'Componentes duplicados.')
    for tag,c in components:
        name=a(c,'name') or ''
        require(not any(x in name for x in ('WebViewFallbackActivity','ShortcutTrampolineActivity','ColdShortcutActivity')),
                'Atividade de fallback/atalho não autorizada.')
        # Componente exportado sem controlo conhecido também é problema
        # mesmo que venha de uma dependência e não da source principal.
        exported=a(c,'exported')
        is_launcher=tag=='activity' and name==LAUNCHER
        require(exported=='true' if is_launcher else (exported=='false' or (exported is None and not c.findall('intent-filter'))),
                'Componente exportado ou com intent-filter inesperado: '+component_summary(tag,c)+'.')
        require(name!='androidx.profileinstaller.ProfileInstallReceiver',
                'Receiver de benchmarking não deve integrar o release.')
        if tag=='provider':
            if name==FILE_PROVIDER:
                require(exported=='false' and a(c,'grantUriPermissions')=='true'
                        and a(c,'authorities')==PROVIDER_AUTHORITY, 'FileProvider fora do âmbito esperado.')
                meta=[m for m in c.findall('meta-data') if a(m,'name')=='android.support.FILE_PROVIDER_PATHS']
                require(len(meta)==1 and bool(a(meta[0],'resource')), 'Definição de caminhos FileProvider em falta.')
            else:
                require(a(c,'grantUriPermissions','false')=='false' and not c.findall('grant-uri-permission'),
                        'Outro provider concede acesso URI.')
    launcher=next(c for c in app.findall('activity') if a(c,'name')==LAUNCHER)
    require(a(launcher,'enabled','true')=='true','Launcher desativado.')
    filters=launcher.findall('intent-filter')
    require(len(filters)==2, 'Intent-filters do launcher divergentes.')
    actual=[]
    for item in filters:
        actions=[a(n,'name') for n in item.findall('action')]
        categories=[a(n,'name') for n in item.findall('category')]
        data=item.findall('data')
        if actions==['android.intent.action.MAIN']:
            require(categories==['android.intent.category.LAUNCHER'] and not data, 'Launcher MAIN divergente.')
            actual.append('MAIN')
        elif actions==['android.intent.action.VIEW']:
            require(set(categories)=={'android.intent.category.DEFAULT','android.intent.category.BROWSABLE'} and len(categories)==2
                    and a(item,'autoVerify')=='true' and len(data)==1
                    and data[0].attrib=={ANDROID+'scheme':'https',ANDROID+'host':'lusorae.pt'},
                    'App Link divergente: apenas HTTPS e host canónico autorizados.')
            actual.append('VIEW')
        else:
            raise GateError('Ação inbound desconhecida.')
    require(sorted(actual)==['MAIN','VIEW'], 'Conjunto de intents divergente.')
    metadata={a(m,'name'):a(m,'value') for m in launcher.findall('meta-data')}
    require(metadata.get('android.support.customtabs.trusted.DEFAULT_URL')=='https://lusorae.pt/entrar'
            and metadata.get('android.support.customtabs.trusted.FALLBACK_STRATEGY')=='customtabs',
            'URL de entrada ou fallback divergente.')
    require('android.support.customtabs.trusted.ADDITIONAL_TRUSTED_ORIGINS' not in metadata,
            'Origem adicional não autorizada.')


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('kind',choices=('bundletool','archive','manifest','inventory'))
    parser.add_argument('path')
    args=parser.parse_args()
    try:
        if args.kind=='bundletool':
            verify_bundletool(args.path)
        elif args.kind=='archive':
            verify_archive(args.path)
        elif args.kind=='inventory':
            print(json.dumps(inventory_archive(args.path),sort_keys=True))
        else:
            verify_manifest(ET.parse(args.path).getroot())
    except GateError as error:
        # Mensagens constantes, exceto identificadores estruturais de componentes validados.
        print('Verificação Android recusada: '+str(error),file=sys.stderr)
        return 2
    except (OSError,ET.ParseError,zipfile.BadZipFile,RuntimeError,ValueError):
        # Paths fornecidos e dados do manifesto podem ser sensíveis; não os imprimir.
        print('Verificação Android recusada. Formato ou acesso inválido: '+args.kind+'.',file=sys.stderr)
        return 2
    print('Verificação Android concluída: '+args.kind)
    return 0


if __name__=='__main__':
    sys.exit(main())
