// A ficha de um amigo, ao lado da lista: quem é, o que têm em comum e o que anda a partilhar, sem sair da página.
import { ChevronRight, Hand, HeartHandshake, MessageCircle } from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import type { Person } from '../../core/types';
import { useGet, usePages } from '../api/queries';
import { t } from '../lib/i18n';
import { ago, clip, count, firstName } from '../lib/util';
import { deckTheme } from '../theme/themes';
import { Avatar, Button, Go, Icon, IconButton, PAPERS } from '../ui/controls';
import { dateName } from './birthdays';
import { INK } from './ink';
import { useOpenChat, useWave } from './people';
import { PhotoWall } from './PhotoWall';
import { Verified } from './PostCard';
import { howLong } from './social';
import './ficha.css';

export function Ficha({ who, since }: { who: Person; since?: number | undefined }) {
  const chat = useOpenChat(), wave = useWave(), { data: all } = useGet('getProfile', { who: who.id }), shots = usePages('getPosts', { author: who.id, show: 'multimedia' }).data?.pages[0]?.items.slice(0, 6), last = usePages('getPosts', { author: who.id, show: 'tudo' }).data?.pages[0]?.items.find((p) => p.text && !p.sensitive && !p.repostOf);
  const name = firstName(who.name), facts = ([[since ? howLong(since).text : undefined, t('de amizade')], [who.mutual ? count(who.mutual) : undefined, t('em comum')], [all?.birthday ? dateName(all.birthday.slice(-5)).replace(/ de (...).*/, ' $1') : undefined, t('faz anos')]] as const).filter(([v]) => v);
  return <section aria-label={t('Ficha de {name}', { name: who.name })} className={`y-ficha ${stylex.props(deckTheme).className ?? ''}`} style={INK}>
    <span aria-hidden className={`y-luz ${stylex.props(PAPERS[who.tone] ?? PAPERS[0]).className ?? ''}`} />
    <div className="y-cimo"><Avatar who={who} size={128} presence /><h2>{who.name}<Verified on={who.verified} /></h2><p className="y-estado" data-ca={who.online || undefined}>{who.online ? t('Está por cá') : who.lastSeen ? t('Visto {when}', { when: ago(who.lastSeen).toLowerCase() }) : `@${who.handle}`}</p>{(who.note?.text || who.bio) && <p className="y-frase">{who.note?.text ?? clip(who.bio, 120)}</p>}</div>
    <div className="y-gestos"><Button variant="primary" full icon={MessageCircle} onClick={() => void chat(who.id)}>{t('Mensagem')}</Button><IconButton label={t('Acenar a {name}', { name })} icon={Hand} onClick={() => wave(who)} /></div>
    {facts.length > 0 && <dl className="y-factos">{facts.map(([v, k]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    {!!shots?.length && <div className="y-fotos"><PhotoWall posts={shots} /></div>}
    {last && <Go to={`/p/${last.id}`} className="y-ultima"><small>{ago(last.at)}</small><span>{clip(last.text, 140)}</span></Go>}
    <nav className="y-portas" aria-label={t('Mais sobre {name}', { name })}><Go to={`/perfil/${who.handle}`}><Avatar who={who} size={28} />{t('Ver perfil')}<Icon as={ChevronRight} size={16} /></Go><Go to={`/nos/${who.handle}`}><Icon as={HeartHandshake} size={20} />{t('Nós os dois')}<Icon as={ChevronRight} size={16} /></Go></nav>
  </section>;
}
