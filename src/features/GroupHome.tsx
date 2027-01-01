// O que é a comunidade, quem cuida dela e, enquanto está vazia, o que falta para ter vida.
import { CalendarHeart, Camera, DoorOpen, EyeOff, Globe, Hash, ListChecks, Lock, UserPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { pageOf } from '../../core/paginas';
import type { Group } from '../../core/types';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { fullDate, plural } from '../lib/util';
import { Avatar, Card, Heading, Icon } from '../ui/controls';
import { Pad, Row, Stack, Text } from '../ui/kit';
import { openGroupForm } from './forms';
import { INK } from './ink';
import { groupKind } from './groupWords';
import { Hello, PersonRow } from './people';
import './grupo.css';

const WHO = { publico: [Globe, 'Qualquer pessoa vê o que aqui se publica'], privado: [Lock, 'Só quem é da comunidade vê o que se publica'], secreto: [EyeOff, 'Só dá com ela quem for convidado'] } as const, ROLE = { dono: 'Dono', admin: 'Administra', moderador: 'Modera' } as const;
const Fact = ({ icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) => <li><i><Icon as={icon} size={20} /></i><span><b>{title}</b>{children && <small>{children}</small>}</span></li>;
/** As páginas que andam com a comunidade ou, numa página, as comunidades com que anda. */
export const Ligadas = ({ g }: { g: Group }) => g.pages?.length ? <Card><Pad><Heading small>{pageOf(g) ? t('Comunidades ligadas') : t('Páginas ligadas')}</Heading></Pad><ul>{g.pages.map((p) => <Row key={p.id} lead={<Avatar who={p} size={40} square />} title={p.name} sub={plural(p.members, pageOf(g) ? 'membro' : 'seguidor', pageOf(g) ? 'membros' : 'seguidores')} to={`/grupos/${p.id}`} />)}</ul></Card> : null;
export function AboutGroup({ g }: { g: Group }) {
  const { data, error } = useGet('getMembers', { id: g.id }), crew = (error ? undefined : data)?.filter((m) => m.state === 'membro' && m.role !== 'membro') ?? [], [look, says] = WHO[g.privacy];
  return <>
    <Card><Pad><Stack gap={12}><Heading>{t('Sobre')}</Heading><Text>{g.about || t('Ainda ninguém escreveu a apresentação.')}</Text>
      <ul className="g-factos" style={INK}>
        <Fact icon={g.circle ? Lock : look} title={g.circle ? t('Círculo') : groupKind(g)}>{g.circle ? t('Só entra quem for convidado por quem o criou') : t(says)}</Fact>
        {!g.circle && !pageOf(g) && <Fact icon={DoorOpen} title={g.askJoin || g.privacy !== 'publico' ? t('Entra quem for aceite') : t('Entra quem quiser')}>{g.askJoin || g.privacy !== 'publico' ? t('Quem cuida da casa responde aos pedidos') : t('Não é preciso pedir a ninguém')}</Fact>}
        {g.topic && !pageOf(g) && <Fact icon={Hash} title={g.topic}>{t('É disto que mais se fala')}</Fact>}
        {!!g.sealed && <Fact icon={Lock} title={t('Já foi privada')}>{t('O que se publicou até {when} só vê quem cá estava', { when: fullDate(g.sealed) })}</Fact>}
        {!!g.since && <Fact icon={CalendarHeart} title={t('Já cá estás')}>{t('Desde {when}', { when: fullDate(g.since) })}</Fact>}
      </ul></Stack></Pad></Card>
    <Ligadas g={g} />
    {g.rules.length > 0 && <Card><Pad><Stack gap={12}><Heading>{t('Regras da casa')}</Heading><ol className="g-regras" style={INK}>{g.rules.map((r, i) => <li key={i}>{r}</li>)}</ol></Stack></Pad></Card>}
    {crew.length > 0 && <Card><Pad><Heading>{t('Quem cuida da casa')}</Heading></Pad><ul>{crew.map((m) => <PersonRow key={m.person.id} who={m.person} why={t(ROLE[m.role as 'dono'])}><Hello who={m.person} /></PersonRow>)}</ul></Card>}
  </>;
}
/** Só para quem administra, e só enquanto faltar alguma coisa. */
export function FirstSteps({ g, invite }: { g: Group; invite: () => void }) {
  const edit = () => openGroupForm(g), all: [boolean, LucideIcon, string, string, () => void][] = [
    [g.members < 3, UserPlus, t('Convida gente'), pageOf(g) ? t('Para terem as tuas novidades') : t('Com três pessoas já há conversa'), invite],
    [!g.photo, Camera, t('Põe uma fotografia'), t('Para darem logo com ela'), edit],
    [!g.rules.length && !pageOf(g), ListChecks, t('Escreve as regras'), t('Duas ou três chegam'), edit],
  ], left = all.filter(([k]) => k);
  if (!left.length || g.members > 12) return null;
  return <Card><Pad><Stack gap={8}><Heading small>{pageOf(g) ? t('Para dares vida à página') : t('Para dares vida à comunidade')}</Heading><ul className="g-passos" style={INK}>{left.map(([, icon, title, say, run]) => <li key={title}><button type="button" onClick={run}><i><Icon as={icon} size={20} /></i><b>{title}</b><small>{say}</small></button></li>)}</ul></Stack></Pad></Card>;
}
