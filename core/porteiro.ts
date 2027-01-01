// Antes de uma coisa ficar à vista dos outros: as palavras feias trocam-se, e as imagens com nudez não passam.
import type { Ctx, Op } from './ctx';
import { limpa, sitePorno } from './pudim';
import { Fault } from './schema';
import { DAY } from './text';

/** O que os outros veem. As conversas privadas ficam de fora: não as lemos. A moderação também, porque precisa das palavras exatas. */
const OPEN = new Set(['posts', 'reels', 'groups', 'events', 'albums', 'rooms', 'people']);
export const aberto = (name: string, op: Op) => !!op.write && (OPEN.has(op.topic) || name === 'updateProfile');
/** Só campos de texto corrido. As listas de palavras a evitar, os sinais das chamadas e os identificadores não se mexem. */
const WORDY = new Set(['text', 'name', 'title', 'about', 'bio', 'work', 'city', 'place', 'topic', 'label', 'options', 'lines', 'alias', 'warn', 'alt', 'note', 'rules', 'welcome', 'question', 'questions', 'what', 'bring', 'access', 'rain', 'tribute', 'pronouns', 'hooks', 'badge']);
const LINKS = new Set(['url', 'link', 'source']);
const PORN = 'Aqui não se partilham ligações para sites de pornografia.';

/** Troca as palavras em tudo o que foi escrito e guarda o original só enquanto dura o pedido, para a deteção de burlas e perigos o poder ler. */
export function passaTexto(data: unknown, said: Map<string, string>, key = '', wordy = false): unknown {
  if (typeof data === 'string') {
    if (LINKS.has(key) ? sitePorno(data) : wordy && sitePorno(data)) throw new Fault(PORN, 'proibido');
    if (!wordy) return data; const now = limpa(data); if (now !== data) said.set(now, data); return now;
  }
  if (Array.isArray(data)) return data.map((k) => passaTexto(k, said, key, wordy));
  if (data && typeof data === 'object') return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, passaTexto(v, said, k, WORDY.has(k) || key === 'hooks')]));
  return data;
}
/** Os meus ficheiros a que este pedido se refere. */
export function ficheiros(x: Ctx, data: unknown, out = new Set<string>()): Set<string> {
  if (typeof data === 'string') { if (data.length <= 160 && x.db.media.get(data)?.owner === x.me) out.add(data); } else if (data && typeof data === 'object') for (const k of Object.values(data)) { if (out.size > 200) break; ficheiros(x, k, out); }
  return out;
}
/** A partir daqui não se publica; a partir de `DUVIDA`, fica tapado até uma pessoa da equipa ver. */
export const CERTO = 80, DUVIDA = 45;
export const naDuvida = (x: Ctx, id: string) => (x.db.media.get(id)?.nu ?? 0) >= DUVIDA;
/** Vê o que ainda não foi visto. Fica guardado só o número, para não repetir as contas. */
export async function espreita(x: Ctx, ids: Set<string>): Promise<void> {
  if (!x.env.nudez) return;
  for (const id of ids) { const m = x.db.media.get(id); if (!m || m.nu !== undefined || (m.kind !== 'foto' && m.kind !== 'video')) continue; const nu = await x.env.nudez(m); if (nu !== undefined && x.db.media.has(id)) x.db.media.patch(id, { nu }); }
}
/** O que fazer com estas imagens: recusar já, ou dizer por que razão uma pessoa as deve ver. */
export function decideImagens(x: Ctx, ids: Set<string>): { porque?: string; tapa?: boolean; insiste?: boolean } {
  if (!x.env.nudez) return {};
  const all = [...ids].map((k) => x.db.media.get(k)!).filter((m) => m && (m.kind === 'foto' || m.kind === 'video'));
  if (all.some((m) => (m.nu ?? 0) >= CERTO)) return { insiste: x.db.media.by('owner', x.me).filter((m) => (m.nu ?? 0) >= CERTO && m.at > x.now - DAY).length >= 3 };
  if (all.some((m) => (m.nu ?? 0) >= DUVIDA)) return { porque: 'Pode ter nudez ou conteúdo sexual', tapa: true };
  if (all.some((m) => m.nu === undefined)) return { porque: 'Não conseguimos verificar a imagem ou o vídeo' };
  return {};
}
export const RECUSA = 'Não publicámos: parece haver nudez ou conteúdo sexual numa imagem. Escolhe outra. Se foi engano, diz-nos em Definições, Apoio.';
