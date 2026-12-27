import type {MessageRow} from './types';

/** A eliminação mantém apenas o marco cronológico. Os campos explícitos também
 * limpam dados de versões anteriores; a prova de uma denúncia é separada. */
export const tombstone:Partial<MessageRow>={
 deleted:true,kind:'texto',text:'',media:[],reply:undefined,forwarded:undefined,edited:undefined,
 poll:undefined,place:undefined,post:undefined,story:undefined,note:undefined,hops:undefined,
 once:undefined,opened:[],openedAt:undefined,starred:[],call:undefined,due:undefined,
 gif:undefined,game:undefined,plan:undefined,was:undefined,
};
/** Allowlist: um registo de versões anteriores pode ainda conter conteúdo.
 * Não transmite os campos desse registo num pedido de portabilidade. */
export const deletedMessageExport=(m:MessageRow)=>({
 id:m.id,chat:m.chat,from:m.from,at:m.at,kind:'texto' as const,deleted:true,text:'',media:[],opened:[],hiddenFor:[],starred:[],openedAt:undefined,
});
