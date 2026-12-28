// One-time, local operator-only setup; no email, network, or output of secrets.
// Execute as root after reviewing the isolated fixed directories and dedicated service identity.
// No overwrite, no reading or copying any production credentials.
import { randomBytes } from 'node:crypto';
import { mkdirSync,writeFileSync,lstatSync,realpathSync,chownSync,chmodSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const state='/var/lib/lusorae-review',owner='/root/lusorae-review-private';
if(process.getuid?.()!==0||process.argv.length!==2)throw Error('Requires the authorized root operator, no arguments.');
const uid=Number(execFileSync('/usr/bin/id',['-u','lusorae-review'],{encoding:'utf8'}).trim()),gid=Number(execFileSync('/usr/bin/id',['-g','lusorae-review'],{encoding:'utf8'}).trim());
if(!Number.isSafeInteger(uid)||!Number.isSafeInteger(gid)||uid<=0||gid<=0)throw Error('Dedicated review user required.');
const material=()=>randomBytes(32).toString('hex'),password=()=>'T3st!'+material();
const write=(p,v)=>writeFileSync(p,v,{flag:'wx',mode:0o600});
// Refuse existing directories, symlink redirection, or incomplete previous setup. Investigate explicitly.
mkdirSync(owner,{mode:0o700});mkdirSync(state,{mode:0o700});
if(realpathSync(owner)!==owner||realpathSync(state)!==state||lstatSync(owner).uid!==0||lstatSync(state).uid!==0)throw Error('Invalid fixed isolation paths.');
const secrets={version:1,otpKey:material(),totpKey:material(),helperToken:material(),passwords:Object.fromEntries(['principal','parceiro','apagavel','equipa'].map(k=>[k,password()]))};
write(state+'/fixture-secrets.json',JSON.stringify(secrets)+'\n');
chownSync(state+'/fixture-secrets.json',uid,gid);
chownSync(state,uid,gid);chmodSync(state,0o700);
write(owner+'/gateway-password',password()+'\n');
write(owner+'/helper-header.conf','proxy_set_header X-Lusorae-Review-Helper "'+secrets.helperToken+'";\n');
// No duplicate password file; root can securely read the dedicated state if necessary.
console.log('Created private synthetic fixture and operator files. No credentials printed.');
