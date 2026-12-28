import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {assetlinks} from './assetlinks.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');

test('wrapper fixa API 36 e dependências; sem permissões sensíveis ou WebView configurada',()=>{
  const build=read('./app/build.gradle'),manifest=read('./app/src/main/AndroidManifest.xml');
  assert.match(build,/targetSdk 36/);assert.match(build,/compileSdk 36/);assert.match(build,/minSdk 24/);assert.match(build,/buildToolsVersion '36\.0\.0'/);assert.match(build,/androidbrowserhelper:2\.8\.0/);
  assert.match(build,/applicationId 'pt\.lusorae\.app'/);
  assert.ok(build.includes("providers.gradleProperty('versionCode').getOrElse('2')"));
  assert.ok(build.includes("providers.gradleProperty('versionName').getOrElse('0.1.1')"));
  assert.match(manifest,/android:usesCleartextTraffic="false"/);assert.match(manifest,/android:allowBackup="false"/);
  assert.match(manifest,/android:value="customtabs"/);assert.doesNotMatch(manifest,/WebViewFallbackActivity|android:value="webview"/);
  assert.deepEqual([...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map(m=>m[1]),['android.permission.INTERNET']);
  assert.match(manifest,/DEFAULT_URL"\s+android:value="https:\/\/lusorae\.pt\/entrar"/);
  assert.deepEqual([...manifest.matchAll(/android:host="([^"]+)"/g)].map(m=>m[1]),['lusorae.pt']);
  assert.match(manifest,/android:autoVerify="true"/);
  assert.match(manifest,/android:name="pt\.lusorae\.app\.LusoraeLauncherActivity"\s+android:exported="true"/);
  assert.doesNotMatch(manifest,/android:name="com\.google\.androidbrowserhelper\.trusted\.LauncherActivity"|LAUNCHING_BROWSER|ADDITIONAL_TRUSTED_ORIGINS/);
  assert.match(manifest,/android:name="pt\.lusorae\.app\.LusoraeSplashFileProvider"\s+android:authorities="\$\{applicationId\}\.twa\.splash"\s+android:exported="false" android:grantUriPermissions="true"/);
  assert.doesNotMatch(manifest,/android:name="androidx\.core\.content\.FileProvider"/);
  assert.match(read('./app/src/main/java/pt/lusorae/app/LusoraeSplashFileProvider.java'),/public final class LusoraeSplashFileProvider extends FileProvider\s*\{\s*\}/);
  assert.match(read('./app/src/main/res/xml/splash_paths.xml'),/<files-path name="twa_splash" path="twa_splash\/"/);
  const splashPaths=read('./app/src/main/res/xml/splash_paths.xml');
  assert.match(splashPaths,/<paths>\s*<files-path name="twa_splash" path="twa_splash\/"\s*\/?>\s*<\/paths>/);
  assert.doesNotMatch(splashPaths,/root-path|external-path/);
});
const synthetic=(start)=>Array.from({length:32},(_,i)=>(i+start).toString(16).padStart(2,'0')).join(':');
test('DAL suporta certificados diferentes, numa só declaração determinística, sem duplicados',()=>{
  const legacy=synthetic(0),classical=synthetic(32),postQuantum=synthetic(64);
  const expected=[{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:'pt.lusorae.app',sha256_cert_fingerprints:[legacy,classical,postQuantum].map(s=>s.toUpperCase())}}];
  assert.deepEqual(assetlinks(postQuantum,legacy,classical,legacy.toUpperCase()),expected);
  assert.deepEqual(assetlinks(legacy),[{...expected[0],target:{...expected[0].target,sha256_cert_fingerprints:[legacy.toUpperCase()]}}]);
  assert.throws(()=>assetlinks());
  for(const bad of [undefined,'PREENCHER','00',Array(32).fill('00').join(':'),Array(32).fill('FF').join(':'),'AB:CD',' '+legacy,legacy+' ',legacy+'\n',legacy+'\r\n'])assert.throws(()=>assetlinks(legacy,bad));
  const statements=read('./app/src/main/res/values/strings.xml');assert.match(statements,/https:\/\/lusorae\.pt/);
});
test('CLI exige declaração explícita de origem e só envia JSON válido para stdout',()=>{
  const script=fileURLToPath(new URL('./assetlinks.mjs',import.meta.url)),valid=synthetic(0),second=synthetic(32);
  const run=(args)=>spawnSync(process.execPath,[script,...args],{encoding:'utf8'});
  for(const args of [[],[valid],['--debug',valid],['--upload-key',valid],['--play-app-signing'],['--play-app-signing',valid,'PREENCHER']]){
    const result=run(args);assert.equal(result.status,2);assert.equal(result.stdout,'');assert.ok(result.stderr);
  }
  const result=run(['--play-app-signing',second,valid,valid.toUpperCase()]);
  assert.equal(result.status,0);assert.equal(result.stderr,'');assert.deepEqual(JSON.parse(result.stdout),assetlinks(valid,second));
});
test('ícones provêm da PWA e não alteram a proteção da beta',()=>{
  const build=read('./app/build.gradle');
  for(const [image,size] of [['icon-192.png',192],['icon-512.png',512],['icon-mask.png',512]]){
    if(image!=='icon-mask.png')assert.ok(build.includes('../public/'+image));
    assert.ok(read('../public/manifest.webmanifest').includes(image));
    const png=readFileSync(new URL('../public/'+image,import.meta.url));
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);
  }
  assert.match(read('./build.sh'),/android-36\/android.jar/);
  assert.doesNotMatch(read('./build.sh'),/yes\s*\|\s*sdkmanager/);
});

test('ícone adaptável usa a mesma marca da web e inclui a camada temática no Android 13',()=>{
  const base='./app/src/main/res/';
  const adaptive=read(base+'mipmap-anydpi-v26/ic_launcher.xml');
  const themed=read(base+'mipmap-anydpi-v33/ic_launcher.xml');
  for(const xml of [adaptive,themed]){
    assert.ok(xml.includes('<background android:drawable="@color/lusorae_icon_blue"'));
    assert.ok(xml.includes('<foreground android:drawable="@drawable/lusorae_foreground"'));
  }
  assert.ok(!adaptive.includes('<monochrome'));
  assert.ok(themed.includes('<monochrome android:drawable="@drawable/lusorae_foreground"'));
  assert.ok(read(base+'values/cores_marca.xml').includes('name="lusorae_icon_blue">#2A5BEA'));
  const paths=[...read(base+'drawable/lusorae_foreground.xml').matchAll(/android:pathData="([^"]+)"/g)];
  const symbol=read('../index.html').split('<symbol id="lusorae"')[1].split('</symbol>')[0];
  assert.equal(paths.length,2);
  for(const [,d] of paths)assert.ok(symbol.includes('d="'+d+'"'));
});

test('CI não cria chaves, não instala SDK e nunca executa envio',()=>{
  const check=read('./check.sh');
  assert.match(check,/unset LUSORAE_UPLOAD_KEYSTORE/);
  assert.match(check,/:app:lintRelease :app:bundleRelease/);
  assert.doesNotMatch(check,/assembleDebug|keytool|sdkmanager|publishBundle|uploadBundle/);
  assert.match(check,/bundletool|BUNDLETOOL_JAR/);
});

test('smoke exige confirmação offline e imagem não certificada antes de criar a chave',()=>{
  const script=read('./smoke-device.sh'), gate=script.indexOf('LUSORAE_UNCERTIFIED_OFFLINE_EMULATOR');
  const inventory=script.indexOf('pm list packages'), key=script.indexOf('keytool -genkeypair'), install=script.indexOf('adb_cmd install');
  assert.ok(gate>0&&inventory>gate&&inventory<key&&key<install);
  assert.match(script,/com\\\.android\\\.vending\|com\\\.google\\\.android\\\.gms/);
  const path=fileURLToPath(new URL('./smoke-device.sh',import.meta.url));
  const result=spawnSync('bash',[path,'emulator-5554','/nonexistent.aab','/nonexistent.jar'],{env:{...process.env,LUSORAE_ISOLATED_EMULATOR:'1',LUSORAE_UNCERTIFIED_OFFLINE_EMULATOR:''},encoding:'utf8'});
  assert.equal(result.status,2);assert.match(result.stderr,/imagem AOSP não certificada/);
});

test('recuperação do arranque mantém TWA, origem, proteções e uma única tentativa explícita',()=>{
  const launcher=read('./app/src/main/java/pt/lusorae/app/LusoraeLauncherActivity.java');
  const policy=read('./app/src/main/java/pt/lusorae/app/LaunchRecoveryPolicy.java');
  assert.match(launcher,/public final class LusoraeLauncherActivity extends LauncherActivity/);
  assert.match(launcher,/extends QualityEnforcer/);
  assert.match(launcher,/if \(failure == null\) return super\.extraCallbackWithResult\(callbackName, args\)/);
  assert.match(launcher,/putBoolean\(LaunchRecoveryPolicy\.QUALITY_ACK_KEY, true\)/);
  assert.match(launcher,/super\.launchTwa\(\)/);
  assert.equal((launcher.match(/^\s*super\.launchTwa\(\);\s*$/gm)||[]).length,1);
  assert.match(launcher,/!attempt\.beginAttempt\(\)/);
  assert.match(policy,/if \(attempted\) return false/);
  assert.match(policy,/"quality_enforcement\.crash"/);
  assert.match(launcher,/new Intent\(Intent\.ACTION_VIEW, Uri\.parse\(ENTRY\)\)/);
  assert.match(launcher,/ENTRY = "https:\/\/lusorae\.pt\/entrar"/);
  assert.match(launcher,/Intent\.EXTRA_EXCLUDE_COMPONENTS/);
  assert.match(launcher,/putString\(FAILURE_KEY, failure\.name\(\)\)/);
  assert.doesNotMatch(launcher,/catch\s*\(\s*(?:Throwable|RuntimeException|Exception)\b|Log\.|getMessage\(\)|printStackTrace|WebView|setPackage\(|createTwaLauncher\(|getFallbackStrategy\(|LAUNCHING_BROWSER|FLAG_ACTIVITY_NEW_TASK|HttpURLConnection/);
  // No raw reason is stored, shown or sent; only fixed prefix categories are retained.
  assert.equal((launcher.match(/args\.getString\(/g)||[]).length,1);
  assert.match(launcher,/args == null \? null : args\.getString\(LaunchRecoveryPolicy\.QUALITY_REASON_KEY\)/);
  assert.match(policy,/return Failure\.QUALITY_DAL/);
  assert.match(policy,/return Failure\.QUALITY_OFFLINE/);
  assert.match(policy,/return Failure\.QUALITY_HTTP/);
  const check=read('./check.sh');
  assert.match(check,/LaunchRecoveryPolicyTest/);
  assert.match(check,/verify_bundle\.py launcher/);
});
