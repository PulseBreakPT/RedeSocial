// Verificação de uma revisão operacional específica, executada pelo administrador do VPS.
// Não gera aprovações: a autorização tem de existir fora do checkout, em ficheiro privado de root.
// Alterações do motor de armazenamento, esquema físico ou migrações continuam bloqueadas.
// Revisões da fronteira de segurança do armazenamento exigem classificação própria e autorização exata.
import { constants, openSync, fstatSync, readFileSync, closeSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const sha = /^[0-9a-f]{40}$/;
const pathGate = /^(?:core\/(?:store|schema|types)\.|server\/storage)|(?:^|\/)(?:migration|migrations|schema)\//;

export function verifyReview({from,to,changed}, record, now=Date.now()) {
  if (!sha.test(from) || !sha.test(to) || from === to || typeof changed !== 'string') return false;
  const structural=changed.split('\n').filter(x=>pathGate.test(x));
  if (!record || record.from!==from || record.to!==to) return false;
  const typesOnly=structural.length===1 && structural[0]==='core/types.ts';
  // A fronteira de armazenamento é distinta do motor e das migrações. Não admite outros caminhos estruturais.
  // O teste tem de fazer parte da alteração revista; a classificação não é uma prova automática de compatibilidade.
  const boundaryOnly=structural.length===2 && structural.includes('server/storageSecurity.ts') && structural.includes('server/storageSecurity.test.ts');
  // Caso fechado de ampliação da marca: prova de ida/volta com o SHA legado efetivo.
  // Não é uma classificação genérica de alterações a enums; exige nova revisão noutro ponto de partida.
  const brandingOnly=typesOnly && from==='8121e6dde68f1548a2cae80d8ebc3fa8f504fc6c' && changed.split('\n').includes('scripts/branding-rollback.test.mjs') && record.rollback==='legacy-json-preserved-with-visual-fallback';
  // Transição única do PR #514: novos índices em memória e linhas JSON lógicas.
  // Exige publicador faseado instalado pelo administrador; não autoriza downgrade após ativação.
  const stageOnly=from==='9f22da82f7b7ad2298e04084d19c2c9f7288e284' && structural.length===2 && structural.includes('core/store.ts') && structural.includes('core/types.ts') && ['server/releaseActivation.ts','server/releaseActivation.test.ts','scripts/staged-release-ops.sh'].every(x=>changed.split('\n').includes(x)) && record.rollback==='staged-before-write-forward-only-after';
  // Segunda transição: tabelas lógicas asks/vedadas e semântica de moderação.
  // Origem exata revista; nenhuma alteração de esquema físico ou motor.
  const stageSecond=from==='f3f37b4d72bd9a1f45424f98fe314464c58ecd05' && structural.length===3 && structural.includes('core/store.ts') && structural.includes('core/types.ts') && structural.includes('core/schema.ts') && ['scripts/staged-release-ops.sh','scripts/release-floor.sh','scripts/staged-release-550-compat.test.mjs'].every(x=>changed.split('\n').includes(x)) && record.rollback==='staged-before-write-forward-only-after';
  if (!((stageOnly || stageSecond) && record.classification==='logical-row-extension-staged-v1') && !(typesOnly && record.classification==='optional-json-fields-only') && !(boundaryOnly && record.classification==='storage-boundary-validation-only') && !(brandingOnly && record.classification==='append-only-branding-values-v1')) return false;
  if (typeof record.ticket!=='string' || !/^PR-[1-9][0-9]{0,8}$/.test(record.ticket)) return false;
  if (!Number.isSafeInteger(record.expiresAt) || record.expiresAt<=now || record.expiresAt>now+2*3600000) return false;
  return true;
}
export function readRootReview(path) {
  if (process.getuid?.()!==0) throw Error('A revisão requer administração autorizada.');
  const fd=openSync(path, constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try {
    const s=fstatSync(fd);
    if(!s.isFile() || s.nlink!==1 || s.uid!==0 || (s.mode&0o077)!==0 || s.size<1 || s.size>4096) throw Error('A revisão não é privada de root.');
    return JSON.parse(readFileSync(fd,'utf8'));
  } finally { closeSync(fd); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [from,to,changed,file]=process.argv.slice(2);
    const record=readRootReview(file);
    if(!verifyReview({from,to,changed},record)) throw Error('Revisão em falta ou incompatível.');
    process.stdout.write(record.classification==='logical-row-extension-staged-v1'?'Revisão estrutural faseada específica válida.\n':'Revisão estrutural específica válida.\n');
  } catch { process.stderr.write('Alteração estrutural exige revisão e estratégia de migração.\n');process.exitCode=1; }
}
