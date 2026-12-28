#!/usr/bin/env python3
"""Gate offline de artefactos Android de ensaio. Não cria assinaturas nem instala SDK."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys
import struct
import subprocess
import tempfile
from collections import Counter
import xml.etree.ElementTree as ET
import zipfile

PKG = 'pt.lusorae.app'
ANDROID = '{http://schemas.android.com/apk/res/android}'
LAUNCHER = PKG + '.LusoraeLauncherActivity'
LAUNCHER_BASE = 'com.google.androidbrowserhelper.trusted.LauncherActivity'
FOCUS = 'com.google.androidbrowserhelper.trusted.FocusActivity'
FILE_PROVIDER = PKG + '.LusoraeSplashFileProvider'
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


def dex_crypto_method_indexes(data):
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
    found={}
    for index in range(methods):
        class_index,_,name_index=struct.unpack_from('<HHI',data,mo+8*index)
        name=descriptor(class_index)
        if name.startswith(CRYPTO_PREFIXES) and re.fullmatch(r'L[A-Za-z0-9_$/]+;',name):
            method=ascii_string(name_index)
            if re.fullmatch(r'[A-Za-z0-9_$<>]+',method):found[index]=name+'->'+method
    return found


def dex_crypto_references(data):
    return sorted(set(dex_crypto_method_indexes(data).values()))


def verify_subclass_bytecode(path, class_name, base_name):
    """Confirm compiled class definition (not just a string/reference) and exact superclass."""
    target = 'L' + class_name.replace('.', '/') + ';'
    parent = 'L' + base_name.replace('.', '/') + ';'
    definitions = []
    with zipfile.ZipFile(path) as archive:
        for entry in archive.infolist():
            if not re.fullmatch(r'base/dex/classes(?:[1-9][0-9]*)?\.dex', entry.filename):
                continue
            require(entry.file_size <= 64 * 1024 * 1024, 'DEX acima do limite de validação.')
            data = archive.read(entry)
            # Reuse header/table validation for supported DEX versions.
            dex_crypto_method_indexes(data)
            u32 = lambda offset: struct.unpack_from('<I', data, offset)[0]
            strings, so, types, to, classes, co = (u32(o) for o in (56, 60, 64, 68, 96, 100))
            require((classes == 0 and co == 0) or (co >= 112 and co + 32 * classes <= len(data)),
                    'Tabela class_defs DEX fora dos limites.')

            def descriptor(index):
                require(index < types, 'Índice de classe DEX inválido.')
                string = u32(to + 4 * index)
                require(string < strings, 'Índice de descritor DEX inválido.')
                start = u32(so + 4 * string)
                require(112 <= start < len(data), 'Offset de descritor DEX inválido.')
                for _ in range(5):
                    require(start < len(data), 'Comprimento DEX inválido.')
                    byte = data[start]
                    start += 1
                    if not byte & 128:
                        break
                else:
                    raise GateError('Comprimento DEX inválido.')
                end = data.find(b'\x00', start, min(start + 512, len(data)))
                return data[start:end].decode('ascii', 'ignore') if end >= 0 else ''

            for i in range(classes):
                class_idx, flags, super_idx = struct.unpack_from('<III', data, co + 32 * i)
                if descriptor(class_idx) == target:
                    definitions.append((descriptor(super_idx), flags))
    require(len(definitions) == 1, 'Subclasse de arranque ausente ou duplicada no DEX.')
    superclass, flags = definitions[0]
    require(superclass == parent and flags & 0x11 == 0x11 and not flags & 0x400,
            'Subclasse de arranque compilada divergente.')


def verify_provider_bytecode(path):
    verify_subclass_bytecode(path, FILE_PROVIDER, 'androidx.core.content.FileProvider')


def verify_launcher_bytecode(path):
    verify_subclass_bytecode(path, LAUNCHER, LAUNCHER_BASE)


# O formato de saída de dexdump -d vem do AOSP (dumpBytecodes/dumpInstruction).
# Só instruções invoke com referência a method_id, nunca pesquisa de strings.
CALLER = re.compile(r'^[0-9a-f]+:\s+\|\[[0-9a-f]+\] ([A-Za-z0-9_$.]{1,250}\.[A-Za-z0-9_$<>-]{1,150}):([A-Za-z0-9_$/;\[\]().]{1,512})\s*$',re.I)
INVOKE = re.compile(r'^[0-9a-f]+:[ 0-9a-f.]+\|([0-9a-f]+): (invoke-(?:virtual|super|direct|static|interface)(?:/range)?) (?:[^\n]*?)// method@([0-9a-f]+)\s*$',re.I)
ANY_INVOKE = re.compile(r'^[0-9a-f]+:[ 0-9a-f.]+\|[0-9a-f]+: (invoke-[a-z/-]+)\b',re.I)
HEADER = re.compile(r'^[0-9a-f]+:\s+\|\[[0-9a-f]+\]',re.I)
CODE_ENTRY = re.compile(r'\.(?:java|kt|kts|class|jar|aar|apk|aab|zip|dex|js|mjs|cjs|jsx|ts|tsx|wasm|html?|css)$',re.I)


def dex_invoke_sites(lines,references,statistics=None):
    current=None
    headers=0
    recognised=0
    other=Counter()
    calls=Counter()
    for line in lines:
        if HEADER.match(line):
            headers+=1
            header=CALLER.match(line)
            # Nunca reatribuir ao método anterior uma instrução após cabeçalho desconhecido.
            current=header.group(1)+':'+header.group(2) if header else None
            continue
        invocation=INVOKE.match(line)
        if not invocation:
            candidate=ANY_INVOKE.match(line)
            if candidate:
                opcode=candidate.group(1).lower()
                require(opcode in ('invoke-custom','invoke-custom/range','invoke-polymorphic','invoke-polymorphic/range'),
                        'Instrução invoke não reconhecida no disassembly.')
                other[opcode]+=1
            continue
        recognised+=1
        offset,opcode,index=invocation.groups()
        target=references.get(int(index,16))
        if target is None:continue
        require(current is not None,'Origem invoke criptográfico não reconhecida no dexdump.')
        # O índice é obtido diretamente da tabela DEX; não confiar em nomes livres.
        calls[(current,opcode.lower(),target)]+=1
    require(headers>0,'Saída de disassembly sem cabeçalhos de código.')
    if statistics is not None:statistics.update({'method_headers':headers,'direct_method_invokes':recognised,
                                                 'dynamic_invokes_not_attributed':dict(sorted(other.items()))})
    return [{'caller':caller,'opcode':opcode,'target':target,'instruction_count':count}
            for (caller,opcode,target),count in sorted(calls.items())]


def scan_dex_invokes(data,references,dexdump):
    # dexdump provém da instalação SDK já existente. O disassembly completo
    # pode conter strings do programa, pelo que fica temporário e nunca é publicado.
    with tempfile.TemporaryDirectory(prefix='lusorae-dex-') as folder:
        source=Path(folder)/'classes.dex';source.write_bytes(data)
        listing=Path(folder)/'classes.txt'
        with listing.open('wb') as out:
            result=subprocess.run([str(dexdump),'-d',str(source)],stdout=out,
                                  stderr=subprocess.DEVNULL,timeout=120,check=False)
        require(result.returncode==0 and 0<listing.stat().st_size<=512*1024*1024,
                'Disassembly dexdump incompleto ou acima do limite.')
        with listing.open(encoding='utf-8',errors='replace') as lines:
            statistics={}
            sites=dex_invoke_sites(lines,references,statistics)
            return sites,statistics


def hash_entry(archive,entry):
    sha=hashlib.sha256()
    with archive.open(entry) as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b''):sha.update(chunk)
    return {'filename':entry.filename,'bytes':entry.file_size,'sha256':sha.hexdigest()}


# Evidência objetiva de composição do candidato, não uma classificação jurídica.
def inventory_archive(path,dexdump=None,dependencies=None):
    verify_archive(path)
    digest=hashlib.sha256()
    with Path(path).open('rb') as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b''):digest.update(chunk)
    with zipfile.ZipFile(path) as archive:
        dex=[];payload=[];sections=Counter()
        for entry in archive.infolist():
            if entry.is_dir():continue
            category=entry.filename.split('/')[:2]
            sections['/'.join(category)]+=1
            if re.fullmatch(r'base/dex/classes(?:[1-9][0-9]*)?\.dex',entry.filename):
                require(entry.file_size<=64*1024*1024,'DEX acima do limite de inventário.')
                data=archive.read(entry);references=dex_crypto_method_indexes(data)
                evidence=hash_entry(archive,entry)
                evidence['crypto_api_references']=sorted(set(references.values()))
                evidence['invoke_scan']='not-run' if dexdump is None else 'dexdump-static-instructions'
                if dexdump is not None:evidence['crypto_invoke_sites'],evidence['invoke_scan_statistics']=scan_dex_invokes(data,references,dexdump)
                dex.append(evidence)
            elif CODE_ENTRY.search(entry.filename):
                # Inclui conteúdo web, fontes, bytecode e arquivos aninhados por extensão.
                # Não declara ausência de código disfarçado nem analisa arquivos aninhados.
                require(re.fullmatch(r'[A-Za-z0-9_.$+@/ -]{1,400}',entry.filename),
                        'Nome de entrada de código fora do inventário estrutural.')
                payload.append(hash_entry(archive,entry))
        require(bool(dex),'Inventário: não foi encontrado código DEX no módulo base.')
    evidence={'aab_sha256':digest.hexdigest(),'native_libraries':0,'signature':False,
              'dex':sorted(dex,key=lambda item:item['filename']),
              'archive_sections':dict(sorted(sections.items())),
              'additional_code_entries':sorted(payload,key=lambda item:item['filename']),
              'additional_code_detection':'filename-extension-only; nested archives not inspected'}
    if dependencies is not None:
        data=Path(dependencies).read_bytes()
        require(len(data)<=4*1024*1024 and b'releaseRuntimeClasspath' in data and
                b'FAILED' not in data and b'Could not resolve' not in data,
                'Relatório de dependências em falta ou não resolvido.')
        evidence['runtime_dependencies_report']={'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
    return evidence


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
        require(name!=LAUNCHER_BASE, 'Launcher base direto não permitido neste candidato.')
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
            require(name!='androidx.core.content.FileProvider', 'FileProvider direto não permitido por compatibilidade.')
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
    parser.add_argument('kind',choices=('bundletool','archive','manifest','inventory','provider','launcher'))
    parser.add_argument('path')
    parser.add_argument('--dexdump',type=Path)
    parser.add_argument('--dependencies',type=Path)
    args=parser.parse_args()
    try:
        if args.kind=='bundletool':
            verify_bundletool(args.path)
        elif args.kind=='archive':
            verify_archive(args.path)
        elif args.kind=='provider':
            verify_provider_bytecode(args.path)
        elif args.kind=='launcher':
            verify_launcher_bytecode(args.path)
        elif args.kind=='inventory':
            print(json.dumps(inventory_archive(args.path,args.dexdump,args.dependencies),sort_keys=True))
        else:
            verify_manifest(ET.parse(args.path).getroot())
    except GateError as error:
        # Mensagens constantes, exceto identificadores estruturais de componentes validados.
        print('Verificação Android recusada: '+str(error),file=sys.stderr)
        return 2
    except (OSError,ET.ParseError,zipfile.BadZipFile,RuntimeError,ValueError,subprocess.TimeoutExpired):
        # Paths fornecidos e dados do manifesto podem ser sensíveis; não os imprimir.
        print('Verificação Android recusada. Formato ou acesso inválido: '+args.kind+'.',file=sys.stderr)
        return 2
    print('Verificação Android concluída: '+args.kind)
    return 0


if __name__=='__main__':
    sys.exit(main())
