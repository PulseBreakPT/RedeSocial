// O histórico e o cabeçalho completos só são necessários quando há conversa selecionada.
import { Thread } from './Thread';
import { ChatHead } from './ChatHead';
export default function MessageThread({id,at,info}:{id:string;at:string|null;info:()=>boolean}) {
 return <Thread id={id} at={at} header={chat=><ChatHead chat={chat} back="/mensagens" info={info}/>} />;
}
