import { DeadEnd, Banner } from '../features/society';
import { useState } from 'react';
import { useOpenChat } from '../features/people';
import { openReport } from '../features/Report';
import { Flag, Lock, Phone, Unlink, Video } from 'lucide-react';
import { useParams } from 'react-router';
import { useGet } from '../api/queries';
import { call, joined } from '../features/call-state';
import { Ensaio } from '../features/chamada/Ensaio';
import '../features/chamada/ensaio.css';
import { openShareLink } from '../features/ShareDialog';
import { Page } from '../layout/Page';
import { t } from '../lib/i18n';
import { absolute, clock, dayLabel, firstName } from '../lib/util';
import { Button, Card, Empty, GoButton, Heading } from '../ui/controls';
import { Faces } from '../ui/Faces';
import { Line, Pad, Text } from '../ui/kit';
import { RowsSkeleton } from '../ui/Skeleton';

/** Convite para uma chamada: vê-se quem lá está antes de entrar. */
export default function CallLink() {
  const { code = '' } = useParams(), chat = useOpenChat(), { data: l, error } = useGet('getCallLink', { code }), busy = !!joined.use(), [mic, setMic] = useState(true), [cam, setCam] = useState(true), [no, setNo] = useState(false);
  if (error) return <DeadEnd page={t('Chamada')} icon={Unlink} title={t('Esta ligação já não funciona')}>{t('Pede outra a quem te convidou.')}</DeadEnd>;
  if (!l) return <Page title={t('Chamada')}><Card><RowsSkeleton /></Card></Page>;
  if (no) return <Page title={l.title}><Card><Empty icon={Phone} title={t('Ficaste de fora desta')} action={<Line gap={8} wrap><Button onClick={() => void chat(l.by.id)}>{t('Dizer porquê')}</Button><GoButton to="/">{t('Ir para o Início')}</GoButton></Line>}>{t('Ninguém ficou a saber. Se mudares de ideias, a ligação continua a funcionar.')}</Empty></Card></Page>;
  const shut = l.full || l.locked || busy, why = busy ? t('Já estás noutra chamada. Desliga essa para entrares nesta.') : l.locked ? t('{name} fechou a porta. Pede-lhe que a abra.', { name: firstName(l.by.name) }) : l.full ? t('Já não cabe mais ninguém. Espera que alguém saia e tenta outra vez.') : '';
  return <Page title={l.title}><Banner tone={l.by.tone} face={l.by} title={l.mine ? t('A tua chamada') : t('{name} chama-te para uma conversa', { name: firstName(l.by.name) })}>{l.video ? t('Com câmara') : t('Só voz')}</Banner>
    <Card><Pad><div className="cv-sala">
      {shut ? <Empty icon={l.locked ? Lock : l.video ? Video : Phone} title={l.locked ? t('Porta fechada') : l.full ? t('Está cheia') : t('Uma de cada vez')}>{why}</Empty> : <Ensaio video={l.video} mic={mic} cam={cam} onMic={setMic} onCam={setCam} />}
      <div className="cv-lado"><Heading>{t('Pronto para entrar?')}</Heading>
        <Line gap={12}>{l.people.length > 0 && <Faces who={l.people} size={40} />}<Text kind="muted">{l.people.length ? l.people.length === 1 ? t('{name} já lá está', { name: firstName(l.people[0]!.name) }) : t('{names} já lá estão', { names: names(l.people.map((p) => firstName(p.name))) }) : t('Ainda ninguém entrou. Se fores já, és tu quem abre a porta.')}</Text></Line>
        <Button full variant="yes" icon={l.video ? Video : Phone} disabled={shut} onClick={() => call({ kind: 'chamada', link: code, video: l.video, mic, cam })}>{l.full ? t('Já não cabe mais ninguém') : l.locked ? t('Porta fechada') : t('Entrar na chamada')}</Button>
        <Text kind="small">{shut ? '' : [!mic && t('Entras com o microfone desligado.'), l.video && !cam && t('Entras sem imagem.'), mic || (l.video && cam) ? l.video && cam ? t('O navegador pode perguntar se deixas usar o microfone e a câmara.') : t('O navegador pode perguntar se deixas usar o microfone.') : '', t('Lá dentro mudas quando quiseres. Nada fica gravado.')].filter(Boolean).join(' ')}</Text>
        <Line gap={8} wrap>{l.mine ? <Button onClick={() => openShareLink(absolute(`/chamada/${code}`), l.title)}>{t('Convidar com a ligação')}</Button> : <><Button small onClick={() => setNo(true)}>{t('Agora não')}</Button><Button small variant="danger" icon={Flag} onClick={() => openReport('pessoa', l.by.id, l.by)}>{t('Denunciar convite')}</Button></>}</Line>
        {l.until && <Text kind="small">{t('Esta ligação funciona até {when}', { when: `${dayLabel(l.until).toLowerCase()}, ${clock(l.until)}` })}</Text>}
      </div></div></Pad></Card></Page>;
}
/** «Inês», «Inês e Rui», «Inês, Rui e mais 3». */
const names = (l: string[]) => (l.length > 3 ? t('{names} e mais {n}', { names: l.slice(0, 2).join(', '), n: l.length - 2 }) : `${l.slice(0, -1).join(', ')} ${t('e')} ${l.at(-1)}`);
