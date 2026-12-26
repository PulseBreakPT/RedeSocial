// O mosaico da comunidade: as caras de quem lá está e as capas dos álbuns, a formar-se do centro para fora. Só aparece a quem o abre.
import { useMemo, useState, type CSSProperties } from 'react';
import { useGet, useGetIf } from '../api/queries';
import type { Out } from '../api/backend';
import { t } from '../lib/i18n';
import { firstName, plural } from '../lib/util';
import { Avatar, Button, Card, Go, Heading } from '../ui/controls';
import { Pad, Stack, Text } from '../ui/kit';
import { Faces } from '../ui/Faces';
import { Photo } from '../ui/media';
import './collective.css';

/** Primeiro quem cuida da comunidade, depois os mais antigos. As fotografias espalham-se pelo meio das caras. */
function Tiles({ g }: { g: Out<'getGroup'> }) {
  const { data: all } = useGet('getMembers', { id: g.id }), { data: albums } = useGetIf(!!g.joined, 'getAlbums', { group: g.id });
  const list = useMemo(() => { const rank = { dono: 0, admin: 1, moderador: 2, membro: 3 }, crew = (all ?? []).filter((m) => m.state === 'membro').sort((a, b) => rank[a.role] - rank[b.role] || a.at - b.at).slice(0, 60).map((m) => ({ id: m.person.id, to: `/perfil/${m.person.handle}`, name: m.person.name, who: m.person, photo: undefined as string | undefined })), shots = (albums ?? []).flatMap((a) => (a.cover[0] ? [{ id: a.id, to: `/memorias?ver=albuns&id=${a.id}`, name: a.name, who: undefined, photo: a.cover[0] }] : [])).slice(0, 12), step = Math.max(2, Math.floor(crew.length / (shots.length + 1))); return shots.length ? crew.flatMap((x, i) => { const k = shots[Math.floor(i / step)]; return i % step === step - 1 && k ? [x, k] : [x]; }).concat(shots.slice(Math.floor(crew.length / step))) : crew; }, [all, albums]);
  if (!all) return <Text kind="muted">{t('A juntar as peças…')}</Text>;
  const cols = Math.min(6, Math.max(2, Math.ceil(Math.sqrt(list.length))));
  return <><ul className="c-mosaico" style={{ '--colunas': cols } as CSSProperties}>{list.map((x, i) => { const far = Math.hypot((i % cols) - (cols - 1) / 2, Math.floor(i / cols) - (Math.ceil(list.length / cols) - 1) / 2); return <li key={x.id} style={{ '--i': far.toFixed(2) } as CSSProperties}><Go to={x.to} aria-label={x.name}>{x.photo ? <Photo id={x.photo} /> : <Avatar who={x.who!} size={64} square />}<span aria-hidden>{x.who ? firstName(x.name) : x.name}</span></Go></li>; })}</ul>{all.length > 60 && <Text kind="small">{t('Aqui estão as primeiras 60 pessoas.')}</Text>}</>;
}
export function Collective({ g }: { g: Out<'getGroup'> }) {
  const [open, setOpen] = useState(false), { data } = useGet('getMembers', { id: g.id }), who = data?.filter((m) => m.state === 'membro').map((m) => m.person) ?? []; if (g.members < 2) return null;
  return <Card><Pad><Stack gap={16}><Heading action={<Button small variant="text" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t('Fechar') : t('Ver mosaico')}</Button>}>{t('Quem faz a comunidade')}</Heading>{open ? <Tiles g={g} /> : <button type="button" className="c-caras" onClick={() => setOpen(true)}><Faces who={who} of={g.members} size={40} /><Text as="span" kind="muted">{t('{n} e as fotografias dos álbuns, num só mosaico.', { n: plural(g.members, 'pessoa', 'pessoas') })}</Text></button>}</Stack></Pad></Card>;
}
