// Adaptador de instalação estrito: a origem tem de ser o publicador conhecido.
// Não instala nada no VPS; a administração revê o resultado e substitui-o sob lock.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
export function patchDeploy(source){
 let s=source;
 const replace=(needle,output)=>{
  if(s.split(needle).length!==2)throw Error('Publicador inesperado; rever integração.');
  s=s.replace(needle,output);
 };
 replace('flock -n 9 || exit 0','flock -n 9 || exit 0\nsource /usr/local/lib/lusorae-entry-guard/staged-release-ops.sh\nstage_recover || exit 1');
 const review='then /opt/node/bin/node /usr/local/sbin/lusorae-structural-review.mjs "$oldSha" "$sha" "$changed" /var/lib/lusorae-ops/structural-review.json || exit 1; fi';
 replace('changed=$(runuser','staged=0\nchanged=$(runuser');
 replace(review,'then review=$(/opt/node/bin/node /usr/local/sbin/lusorae-structural-review.mjs "$oldSha" "$sha" "$changed" /var/lib/lusorae-ops/structural-review.json) || exit 1; printf \'%s\\n\' "$review"; case "$review" in "Revisão estrutural faseada específica válida.") staged=1;; "Revisão estrutural específica válida.") ;; *) exit 1;; esac; fi');
 replace('mv "$work" "$release"\nln -sfn "$release"','mv "$work" "$release"\nif ((staged)); then stage_prepare "$oldSha" "$sha" || exit 1; fi\nln -sfn "$release"');
 const ready=s.split('\n').filter(l=>l.includes('Release privada validada')&&l.includes('> /var/lib/lusorae-ops/release'));
 if(ready.length!==1)throw Error('Validação de release inesperada.');
 replace(ready[0],`if ((staged)); then stage_finish "$oldSha" "$sha" || exit 1; else\n${ready[0]}\nfi`);
 const rollback=s.split('\n').filter(l=>l.includes('Rollback de código')&&l.includes('systemctl restart lusorae.service'));
 if(rollback.length!==1)throw Error('Rollback inesperado.');
 replace(rollback[0],`if ((staged)); then stage_abort "$oldSha" "$sha" || exit 1; echo "Candidato sem ativação revertido; dados conservados"; exit 1; else\n${rollback[0]}\nfi`);
 return s;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [src,dest]=process.argv.slice(2);
 if(!src||!dest||src===dest)throw Error('Indicar fonte e candidato distintos.');
 writeFileSync(dest,patchDeploy(readFileSync(src,'utf8')),{mode:0o700,flag:'wx'});
}
