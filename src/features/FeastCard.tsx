// Em dia de festa, mandar as saudações a quem se quer, de uma vez só e com as palavras de cada um.
import * as stylex from '@stylexjs/stylex';
import { PartyPopper, X } from 'lucide-react';
import { useState } from 'react';
import { rpc } from '../api/backend';
import { touch } from '../api/queries';
import { t } from '../lib/i18n';
import { festive } from '../lib/largo';
import { plural } from '../lib/util';
import { ask } from '../ui/ask';
import { Button, Card, Icon, IconButton } from '../ui/controls';
import { Line, Pad, Stack, Text } from '../ui/kit';
import { toast } from '../ui/toast';
import { pickPeople } from './pick';

const s = stylex.create({ grow: { flexGrow: 1, flexBasis: 140 } }), KEY = 'largo:festa';
export function FeastCard() {
  const day = new Date().toDateString(), [off, setOff] = useState(() => { try { return localStorage.getItem(KEY) === day; } catch { return false; } }), wish = festive(new Date()); if (off || !wish || wish.startsWith('Hoje é')) return null;
  const hide = () => { setOff(true); try { localStorage.setItem(KEY, day); } catch { /* só nesta página */ } };
  const go = async () => {
    const text = await ask({ title: t('Mandar as tuas saudações'), text: t('Vai em mensagem privada para cada pessoa.'), field: { label: t('Mensagem'), value: `${t(wish)}!`, long: true, min: 1, max: 500 }, yes: t('Escolher a quem') }); if (!text) return;
    pickPeople({ title: t('Para quem?'), yes: t('Enviar'), min: 1, max: 100, onDone: (ids) => void (async () => { let n = 0; for (const who of ids) try { const c = await rpc('openChat', { who }); await rpc('sendMessage', { chat: c.id, text }); n++; } catch { /* quem não recebe mensagens fica de fora */ } touch('chats'); toast(n ? t('Enviado a {n}.', { n: plural(n, 'pessoa', 'pessoas') }) : t('Não foi possível enviar.')); if (n) hide(); })() });
  };
  return <Card label={t(wish)}><Pad><Line gap={14} top><Icon as={PartyPopper} size={26} /><div {...stylex.props(s.grow)}><Stack gap={10}><div><Text kind="strong">{t(wish)}</Text><Text kind="muted">{t('Um dia bom para dizer olá a quem não vês há muito.')}</Text></div><div><Button small onClick={() => void go()}>{t('Mandar aos amigos')}</Button></div></Stack></div><IconButton label={t('Esconder')} icon={X} size={18} onClick={hide} /></Line></Pad></Card>;
}
