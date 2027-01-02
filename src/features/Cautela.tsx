// O aviso a quem recebe uma mensagem perigosa. Lê-se tudo neste aparelho: a mensagem não vai para a equipa nem fica marcada em lado nenhum.
import * as stylex from '@stylexjs/stylex';
import { ShieldAlert, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { perigo, type Perigo } from '../../core/grave';
import type { Chat, Message } from '../../core/types';
import { t } from '../lib/i18n';
import { c } from '../theme/tokens.stylex';
import { Button, Icon, IconButton } from '../ui/controls';
import { Line, Text } from '../ui/kit';
import { openReport } from './Report';

const s = stylex.create({
  box: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', alignItems: 'start', gap: 12, padding: 12, marginInline: 12, marginBlock: 8, borderRadius: 16, backgroundColor: c.paper, color: c.ink },
  words: { display: 'grid', gap: 8 }, icon: { display: 'grid', paddingTop: 2, color: c.danger },
});
const SAY: Record<Perigo, [string, string]> = {
  burla: ['Isto parece uma burla', 'Não envies dinheiro nem dados, e não abras ligações. Ninguém sério promete ganhos garantidos.'],
  familia: ['Confirma primeiro se é mesmo essa pessoa', 'Dizer que mudou de número é uma burla muito comum. Liga para o número antigo antes de responder ou de pagar.'],
  codigo: ['Não partilhes códigos', 'Nenhum banco, nenhuma empresa e ninguém do Lusorae te pede um código ou uma palavra-passe por mensagem.'],
  chantagem: ['Não pagues nem envies mais nada', 'Isto é chantagem, e a culpa não é tua. Guarda as mensagens, denuncia, bloqueia e fala com a APAV, no 116 006.'],
  menores: ['Cuidado com esta conversa', 'Ninguém te deve pedir segredo, fotografias ou a idade. Não respondas, e conta a alguém em quem confies. SOS Criança: 116 111.'],
  ligacao: ['Esta ligação pode enganar', 'O endereço parece ser de um sítio, mas vai para outro. Não escrevas lá palavras-passe nem códigos.'],
  dinheiro: ['Liga antes de enviares dinheiro', 'Mesmo que pareça alguém teu, telefona-lhe para o número que já tinhas. Pedir dinheiro por mensagem é uma burla muito comum.'],
  pressao: ['Não tens de enviar nada', 'Ninguém te pode cobrar fotografias nem favores. Podes não responder, bloquear e denunciar. Se precisares de falar, a APAV atende no 116 006.'],
  perseguicao: ['Isto pode ser perigoso para ti', 'Guarda as mensagens e conta a alguém de confiança. A APAV ajuda-te no 116 006. Se estiveres em perigo agora, liga 112.'],
  ataque: ['Não tens de ler isto', 'Podes bloquear e denunciar. A outra pessoa não fica a saber que foste tu.'],
};
/** A última mensagem recebida que pede cuidado. De amigos, uma zanga não conta: só o que pode ser burla ou chantagem. */
export function Cautela({ chat, list }: { chat: Chat; list: Message[] }) {
  const [shut, setShut] = useState<string>(), friend = chat.people.some((p) => p.friendship === 'amigo');
  const found = useMemo(() => { for (const m of list.slice(-10).reverse()) { if (m.mine || m.deleted || !m.text) continue; const kind = perigo(m.text); if (kind && !(kind === 'ataque' && (friend || chat.isGroup))) return { id: m.id, kind }; } return undefined; }, [list, friend, chat.isGroup]);
  if (!found || shut === found.id) return null; const [title, text] = SAY[found.kind];
  return <div role="note" {...stylex.props(s.box)}><span {...stylex.props(s.icon)}><Icon as={ShieldAlert} size={20} /></span><div {...stylex.props(s.words)}><div><Text as="span" kind="strong">{t(title)}</Text><Text kind="small">{t(text)}</Text></div><Line gap={8}><Button small onClick={() => openReport('mensagem', found.id)}>{t('Denunciar')}</Button></Line></div><IconButton icon={X} label={t('Fechar o aviso')} onClick={() => setShut(found.id)} /></div>;
}
