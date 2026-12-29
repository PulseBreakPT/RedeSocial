// Dedicated, explicitly installed entry point. Production server/main.ts never imports it.
import { assertInstalledReviewPaths, assertReady, beginReviewWorkspace, openFixtureHelper, openReviewSocket, provisionReviewWorkspace, readReviewSecrets } from './reviewWorkspace';
import { openReviewPrefixGateway } from './reviewPrefixGateway';
import { assertPrefixRelease,readPrefixEntryToken } from './reviewPrefixInstallation';
const command=process.argv[2],root='/var/lib/lusorae-review',web='/opt/lusorae-review/release/dist';
let gateway:Awaited<ReturnType<typeof openReviewPrefixGateway>>|undefined;
let runtime:Awaited<ReturnType<typeof beginReviewWorkspace>>|undefined;
let helper:Awaited<ReturnType<typeof openFixtureHelper>>|undefined;
const relays:Awaited<ReturnType<typeof openReviewSocket>>[]=[];
try{
 if(!['provision','serve','serve-prefix'].includes(command??'')||process.argv.length!==3||process.getuid?.()===0)throw Error('Synthetic service must run as non-root with explicit mode.');
 if(process.env.DATABASE_URL||process.env.SMTP_URL||process.env.ADMIN_CONTACT||process.env.LARGO_OTP_KEY||process.env.LARGO_TOTP_KEY||process.env.LARGO_BACKUP_KEY||process.env.TURN_URL||process.env.TWILIO_ACCOUNT_SID||process.env.GOOGLE_CLIENT_ID||process.env.APPLE_CLIENT_ID||process.env.ANTHROPIC_API_KEY||process.env.LARGO_CONFIRMED_ACCOUNTS||process.env.LARGO_TRUSTED_REPORTERS||process.env.LARGO_EXPOSURE_DIR)throw Error('Production configuration is forbidden in the synthetic workspace.');
 assertInstalledReviewPaths(root,web);
 const secrets=readReviewSecrets(root+'/fixture-secrets.json');
 const prefix=command==='serve-prefix';
 const entryToken=prefix?readPrefixEntryToken(root+'/prefix-entry-token'):undefined;
 if(prefix)assertPrefixRelease(web);
 runtime=await beginReviewWorkspace({dir:root+'/state',web,secrets,port:8878,prefixMode:prefix});
 if(command==='provision'){
  await provisionReviewWorkspace(runtime,secrets);await assertReady(runtime,secrets);await runtime.app.stop();
  console.log('Synthetic fixture provisioned and validated. No outbound delivery.');
 }else{
  await assertReady(runtime,secrets);helper=await openFixtureHelper(runtime,secrets,8879);
  const gid=Number(process.env.REVIEW_PROXY_GID);if(!process.env.REVIEW_PROXY_GID||gid<=0)throw Error('Proxy socket group required.');
  if(prefix){
   gateway=await openReviewPrefixGateway({appPort:8878,helperPort:8879,entryToken:entryToken!,helperToken:secrets.helperToken});
   relays.push(await openReviewSocket('/run/lusorae-review/gateway.sock',gateway.port,gid));
  }else{
   relays.push(await openReviewSocket('/run/lusorae-review/app.sock',8878,gid));
   relays.push(await openReviewSocket('/run/lusorae-review/helper.sock',8879,gid));
  }
  console.log('Synthetic review workspace ready (private namespace and fixed Unix sockets).');
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{void Promise.all([...relays.map(r=>r.close()),gateway?.close(),helper?.close(),runtime?.app.stop()]).then(()=>process.exit(0),()=>process.exit(1));});
 }
}catch{
 try{await Promise.all(relays.map(r=>r.close()));await gateway?.close();await helper?.close();await runtime?.app.stop();}catch{/* do not log sensitive data */}
 console.error('Synthetic review workspace stopped: provisioning or isolation prerequisite failed. Inspect private operator state.');
 process.exit(1);
}
