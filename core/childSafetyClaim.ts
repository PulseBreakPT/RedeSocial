// Atribuição, confirmação e perda de responsabilidade não são a mesma ação.
// A UI e a fila reservada usam o mesmo reconhecimento do último ato de posse.
export const lastReportClaim=<T extends {what:string}>(log:readonly T[]|undefined)=>log?.findLast(l=>l.what==='Ficou com o caso'||l.what==='Largou o caso'||l.what.startsWith('Atribuiu a ')||l.what.startsWith('Responsável deixou de ser elegível')||l.what.startsWith('Pediu revisão:')||l.what.startsWith('Pediu segunda revisão:'));
