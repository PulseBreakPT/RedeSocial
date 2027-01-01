// A cara de uma conversa e o ponto em que vai a última mensagem que lá se escreveu: na lista, no topo e na caixa do computador.
import * as stylex from '@stylexjs/stylex';
import { BarChart3, CalendarClock, FileText, Gamepad2, Image, ImagePlay, MapPin, Mic, Phone, PhoneMissed, Sticker, Video, type LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Chat } from '../../core/types';
import { t } from '../lib/i18n';
import { c } from '../theme/tokens.stylex';
import { Avatar, Icon, type FaceSize } from '../ui/controls';
import { chatFace } from './chat-lib';
import { MsgState } from './MsgState';

const s = stylex.create({ state: { display: 'inline-flex', flexShrink: 0, color: c.muted }, read: { color: c.link }, kind: { display: 'inline-block', flexShrink: 0, verticalAlign: '-2px', marginRight: 4 } });
type Size = 40 | 48 | 60 | 128;
const PAIR: Record<Size, FaceSize> = { 40: 24, 48: 28, 60: 40, 128: 80 };
/** Um grupo de amigos sem fotografia mostra duas das pessoas que lá estão. Canais, difusões e grupos com fotografia ficam com a cara que lhes deram. */
export function ChatFace({ chat, size, presence }: { chat: Chat; size: Size; presence?: boolean }) {
  const [front, back] = chat.people;
  if (chat.kind !== 'conversa' || chat.group || chat.photo || !front || !back) return <Avatar who={chatFace(chat)} size={size} square={chat.isGroup} presence={!!presence && !chat.isGroup} />;
  // A cara de trás abre-se à volta da da frente, para assentar bem em qualquer fundo.
  const px = PAIR[size], off = size - px, hole = `radial-gradient(circle at ${px / 2 - off}px ${px / 2 + off}px, transparent ${px / 2 + 1.5}px, #000 ${px / 2 + 2}px)`, behind: CSSProperties = { position: 'absolute', top: 0, right: 0, maskImage: hole, WebkitMaskImage: hole };
  return <span aria-hidden data-par style={{ position: 'relative', display: 'block', flexShrink: 0, width: size, height: size }}><span style={behind}><Avatar who={back} size={px} /></span><span style={{ position: 'absolute', bottom: 0, left: 0 }}><Avatar who={front} size={px} /></span></span>;
}

const SAYS = { enviada: 'Enviada', entregue: 'Entregue', lida: 'Lida' } as const;
/** Se a última coisa que se disse é minha, vê-se na lista se já chegou e se já foi lida. */
export function LastState({ chat }: { chat: Chat }) {
  const m = chat.last;
  if (!m?.mine || m.deleted || m.call || m.kind === 'sistema' || m.status === 'agendada' || chat.unread > 0) return null;
  const says = t(SAYS[m.status]);
  return <span role="img" aria-label={says} data-dica={says} {...stylex.props(s.state, m.status === 'lida' && s.read)}><MsgState is={m.status} /></span>;
}
const KIND: Partial<Record<string, LucideIcon>> = { voz: Mic, recado: Video, autocolante: Sticker, local: MapPin, sondagem: BarChart3, gif: ImagePlay, jogo: Gamepad2, marcada: CalendarClock, foto: Image, video: Video, audio: Mic, ficheiro: FileText };
/** Quando a última coisa não foi só texto, um símbolo diz logo o que é. */
export function LastIcon({ chat }: { chat: Chat }) { const m = chat.last, as = !m || m.deleted ? undefined : m.call ? (m.call.state === 'feita' ? Phone : PhoneMissed) : KIND[m.kind] ?? (m.media[0] && KIND[m.media[0].kind]); return as && <Icon as={as} size={14} style={s.kind} />; }
