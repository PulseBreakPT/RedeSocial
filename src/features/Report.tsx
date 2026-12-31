import { useState } from 'react';
import { useDo } from '../api/queries';
import type { Person } from '../../core/types';
import type { In } from '../api/backend';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { ArrowLeft, Baby, Check, Copyright, Ellipsis, EyeOff, Gavel, HandCoins, HeartHandshake, IdCard, MailWarning, MessageCircleWarning, Newspaper, ShieldAlert, UserRoundX, type LucideIcon } from 'lucide-react';
import { INK } from './ink';
import './razoes.css';
import { Area, Button, GoButton, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Stack, Text, Wrong } from '../ui/kit';
import { show } from '../ui/modal';

type R = In<'report'>;
export const REASON: Record<R['reason'], string> = { spam: 'Spam', burla: 'Burla ou fraude', odio: 'Discurso de ódio', assedio: 'Bullying ou assédio', violencia: 'Violência', nudez: 'Nudez ou conteúdo sexual', menores: 'Abuso, exploração ou risco infantil', autolesao: 'Suicídio ou autolesão', desinformacao: 'Informação falsa', identidade: 'Faz-se passar por alguém', direitos: 'Direitos de autor', moderacao: 'Abuso de quem modera', outro: 'Outro motivo' };
const LOOK: Record<R['reason'], LucideIcon> = { spam: MailWarning, burla: HandCoins, odio: MessageCircleWarning, assedio: UserRoundX, violencia: ShieldAlert, nudez: EyeOff, menores: Baby, autolesao: HeartHandshake, desinformacao: Newspaper, identidade: IdCard, direitos: Copyright, moderacao: Gavel, outro: Ellipsis };
/** Onde está o caso, do envio à decisão. */
const Path = () => <ol className="dn-passos">{[[t('Recebida'), t('Já está connosco')], [t('Em análise'), t('Uma pessoa da equipa vê o caso')], [t('Decisão'), t('Fica em Denúncias e recursos')]].map(([a, b], i) => <li key={a} data-feito={!i || undefined}><i aria-hidden>{i ? i + 1 : <Icon as={Check} size={16} />}</i><b>{a}</b><small>{b}</small></li>)}</ol>;
export const CHILD_REPORT_HINT = 'Não copies, descarregues, captures ou reenvies material de possível abuso sexual infantil. Descreve o caso sem reproduzir o material. Perigo imediato: 112.';
const HELP = () => t('Se alguém está em perigo agora, em Portugal liga 112. A linha 1411 é gratuita e atende a qualquer hora. Não esperes pela análise da denúncia numa emergência.');
type Who = Pick<Person, 'id' | 'name'>;
/** Com `who`, no fim propõe logo deixar de ver a pessoa. */
export const openReport = (what: R['what'], target: string, who?: Who, protectedMessage = false) => show((close) => <Report what={what} target={target} who={who} protectedMessage={protectedMessage} onClose={close} />);
function Report({ what, target, who, protectedMessage, onClose }: { what: R['what']; target: string; who: Who | undefined; protectedMessage: boolean; onClose: () => void }) {
  const [reason, setReason] = useState<R['reason']>(), [note, setNote] = useState(''), [sent, setSent] = useState<R['reason']>(), go = useDo('report', { done: (_, input) => setSent(input.reason) });
  if (sent) return <Dialog title={t('Denúncia recebida')} onClose={onClose} foot={<><GoButton to="/definicoes/casos">{t('Acompanhar')}</GoButton><Button variant="primary" onClick={onClose}>{t('Fechar')}</Button></>}><Stack><Path /><div role="status"><Text>{t('Uma pessoa vai analisar. A aplicação não mostra automaticamente quem denunciou à pessoa denunciada.')}{what === 'publicacao' && sent !== 'autolesao' && ` ${t('Ocultámos esta publicação das tuas recomendações. Podes ainda encontrá-la por ligação direta e desfazer a ocultação nas definições.')}`}</Text></div>{who && sent !== 'autolesao' && <div><Button variant="danger" onClick={() => { onClose(); void import('./care-extras').then((m) => m.openKeepAway(who)); }}>{t('Deixar de ver {name}', { name: firstName(who.name) })}</Button></div>}{sent === 'autolesao' && <Text>{HELP()}</Text>}{(sent === 'assedio' || sent === 'odio') && <><Text>{t('Se é contigo, não tens de lidar com isto sem ajuda.')}</Text><div><Button icon={HeartHandshake} onClick={() => { onClose(); void import('./Amparo').then((m) => m.openCare('bullying')); }}>{t('Com quem falar')}</Button></div></>}</Stack></Dialog>;
  if (!reason) return <Dialog title={t('Denunciar')} wide onClose={onClose}><Stack gap={8}><h3 className="dn-titulo">{t('O que se passa?')}</h3><Text kind="muted">{t('Escolhe um motivo. A equipa autorizada trata a tua identidade de forma confidencial. O contexto pode permitir que alguém te reconheça e existem exceções legais estritamente necessárias.')}</Text><ul className="x-razoes" style={INK}>{(Object.keys(REASON) as R['reason'][]).map((k) => <li key={k}><button type="button" onClick={() => setReason(k)}><Icon as={LOOK[k]} size={22} />{t(REASON[k])}</button></li>)}</ul></Stack></Dialog>;
  return (
    <Dialog key="nota" quiet title={t(REASON[reason])} onClose={onClose} foot={<><Button icon={ArrowLeft} disabled={go.isPending} onClick={() => { go.reset(); setReason(undefined); }}>{t('Outro motivo')}</Button><Button variant="primary" disabled={go.isPending} onClick={() => { if (!go.isPending) go.mutate({ what, target, reason, note }); }}>{t('Enviar denúncia')}</Button></>}>
      <Stack gap={16}>{reason === 'autolesao' && <Text>{HELP()}</Text>}{reason === 'menores' && <Text>{t(CHILD_REPORT_HINT)}</Text>}<Text kind="muted">{protectedMessage ? t('A equipa recebe a referência da mensagem, o motivo e apenas o relato que escolheres escrever. O conteúdo protegido e os anexos não são enviados automaticamente. Evita copiar informação privada desnecessária.') : t('Uma pessoa vai analisar. Explica o caso sem incluir dados pessoais desnecessários.')}</Text><Area label={t('O que aconteceu (opcional)')} value={note} disabled={go.isPending} maxLength={500} onChange={(e) => setNote(e.target.value)} /><div><div role="status">{go.isPending && <Text kind="muted">{t('A enviar a denúncia…')}</Text>}</div><Wrong>{go.error && t(go.error.message)}</Wrong></div></Stack>
    </Dialog>
  );
}
