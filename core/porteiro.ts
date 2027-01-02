// Antes de uma coisa ficar à vista dos outros: as palavras feias trocam-se, e as imagens com nudez não passam.
import type { Ctx, Op } from './ctx';
import { grave, type Grave } from './grave';
import { limpa, sitePorno } from './pudim';
import { Fault } from './schema';
import { DAY, HOUR } from './text';
import type { MediaRow } from './types';

/** O que os outros veem. As conversas privadas ficam de fora: não as lemos. A moderação também, porque precisa das palavras exatas. */
const OPEN = new Set(['posts', 'reels', 'groups', 'events', 'albums', 'rooms', 'people']);
export const aberto = (name: string, op: Op) => !!op.write && (OPEN.has(op.topic) || name === 'updateProfile');
/** Só campos de texto corrido. As listas de palavras a evitar, os sinais das chamadas e os identificadores não se mexem. */
const WORDY = new Set(['text', 'name', 'title', 'about', 'bio', 'work', 'city', 'place', 'topic', 'label', 'options', 'lines', 'alias', 'warn', 'alt', 'note', 'rules', 'welcome', 'question', 'questions', 'what', 'bring', 'access', 'rain', 'tribute', 'pronouns', 'hooks', 'badge', 'steps', 'thanks']);
const LINKS = new Set(['url', 'link', 'source']);
const PORN = 'Aqui não se partilham ligações para sites de pornografia.';

/** Troca as palavras em tudo o que foi escrito e guarda o original só enquanto dura o pedido, para a deteção de burlas e perigos o poder ler. */
export function passaTexto(data: unknown, said: Map<string, string>, read: string[] = [], key = '', wordy = false): unknown {
  if (typeof data === 'string') {
    if (LINKS.has(key) ? sitePorno(data) : wordy && sitePorno(data)) throw new Fault(PORN, 'proibido');
    if (LINKS.has(key)) read.push(data); if (!wordy) return data; read.push(data); const now = limpa(data); if (now !== data) said.set(now, data); return now;
  }
  if (Array.isArray(data)) return data.map((k) => passaTexto(k, said, read, key, wordy));
  if (data && typeof data === 'object') return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, passaTexto(v, said, read, k, WORDY.has(k) || key === 'hooks')]));
  return data;
}
/** Os meus ficheiros a que este pedido se refere. */
export function ficheiros(x: Ctx, data: unknown, out = new Set<string>(), fundo = 0): Set<string> {
  // Nada do que o site envia tem tantas caixas dentro de caixas: isto só serve para esgotar a memória.
  if (fundo > 40) throw new Fault('Alguma coisa não bateu certo. Tenta outra vez.');
  if (typeof data === 'string') { if (data.length <= 160 && x.db.media.get(data)?.owner === x.me) out.add(data); } else if (data && typeof data === 'object') for (const k of Object.values(data)) { if (out.size > 200) break; ficheiros(x, k, out, fundo + 1); }
  return out;
}
/** A partir daqui não se publica; a partir de `DUVIDA`, fica tapado até uma pessoa da equipa ver. */
export const CERTO = 80, DUVIDA = 45;
export const naDuvida = (x: Ctx, id: string) => (x.db.media.get(id)?.nu ?? 0) >= DUVIDA;

// ---------- a mesma imagem outra vez ----------
const bits = (a: string, b: string) => { let n = 0; for (let i = 0; i < 16; i += 4) { let k = parseInt(a.slice(i, i + 4), 16) ^ parseInt(b.slice(i, i + 4), 16); while (k) { k &= k - 1; n++; } } return n; };
/** O mesmo desenho, virado ao espelho. */
const espelho = (m: string) => m.match(/../g)!.map((k) => { let v = parseInt(k, 16) ^ 255, out = 0; for (let i = 0; i < 8; i++) { out = (out << 1) | (v & 1); v >>= 1; } return out.toString(16).padStart(2, '0'); }).join('');
/** Esta imagem já foi retirada pela equipa, mesmo que agora venha mais pequena, noutro formato ou com outra qualidade. */
export function jaVedada(x: Ctx, marcas: string[] | undefined): boolean {
  if (!marcas?.length) return false; const all = x.db.vedadas.all(); if (!all.length) return false;
  // Num vídeo, um instante parecido pode ser acaso; metade deles não.
  return marcas.filter((m) => all.some((v) => bits(m, v.id) <= 5 || bits(espelho(m), v.id) <= 5)).length >= Math.max(1, Math.ceil(marcas.length / 2));
}
/** Guarda o sinal das imagens que a equipa retirou, ou esquece-o se a decisão for anulada. Do sinal não se consegue voltar à imagem. */
export function veda(x: Ctx, files: string[], on: boolean) { for (const id of files) for (const k of x.db.media.get(id)?.marcas ?? []) if (on) x.db.vedadas.put({ id: k, at: x.now }); else x.db.vedadas.del(k); }

/** Vê o que ainda não foi visto. Fica guardado só um número e o sinal da imagem, para não repetir as contas. */
export async function espreita(x: Ctx, ids: Set<string>): Promise<void> {
  if (!x.env.nudez) return;
  for (const id of ids) { const m = x.db.media.get(id); if (!m || m.nu !== undefined || (m.kind !== 'foto' && m.kind !== 'video')) continue; const seen = await x.env.nudez(m); if (seen && x.db.media.has(id)) x.db.media.patch(id, { nu: seen.nu, ...(seen.marcas?.length && { marcas: seen.marcas }) }); }
}
const mau = (x: Ctx, m: MediaRow) => (m.nu ?? 0) >= CERTO || jaVedada(x, m.marcas);
/** O que fazer com estas imagens: recusar já, ou dizer por que razão uma pessoa as deve ver. */
export function decideImagens(x: Ctx, ids: Set<string>): { recusa?: boolean; porque?: string; tapa?: boolean } {
  if (!x.env.nudez) return {};
  const all = [...ids].map((k) => x.db.media.get(k)!).filter((m) => m && (m.kind === 'foto' || m.kind === 'video'));
  if (all.some((m) => mau(x, m))) return { recusa: true };
  if (all.some((m) => (m.nu ?? 0) >= DUVIDA)) return { porque: 'Pode ter nudez ou conteúdo sexual', tapa: true };
  if (all.some((m) => m.nu === undefined)) return { porque: 'Não conseguimos verificar a imagem ou o vídeo' };
  return {};
}
export const RECUSA = 'Não publicámos: parece haver nudez ou conteúdo sexual numa imagem. Escolhe outra. Se foi engano, diz-nos em Definições, Apoio.';
export const MONTRA = 'Não dá para ter a certeza de que esta imagem serve para aqui, que é o que toda a gente vê primeiro. Escolhe outra. Se foi engano, diz-nos em Definições, Apoio.';

// ---------- quem insiste ----------
/** À terceira recusa num dia a equipa é avisada; à quinta, para-se uma hora. */
const AVISA = 3, PARA = 5;
const hoje = (x: Ctx) => (x.db.users.get(x.me)?.recusas ?? []).filter((r) => r.at > x.now - DAY);
/** Quem foi recusado muitas vezes seguidas espera um bocado antes de voltar a publicar. Conversar e ler continua tudo igual. */
export function descansa(x: Ctx) { const l = hoje(x), last = l.at(-1); if (l.length >= PARA && last!.at > x.now - HOUR) throw new Fault(`Hoje já recusámos ${l.length} coisas tuas. Podes voltar a publicar daqui a ${Math.max(1, Math.ceil((last!.at + HOUR - x.now) / 60_000))} minutos.`, 'limite'); }
/** Aponta a recusa. Diz se a equipa deve ver esta conta. */
export function recusou(x: Ctx, reason: Grave['reason']): boolean {
  const l = [...hoje(x), { at: x.now, why: reason }].slice(-20); x.db.users.patch(x.me, { recusas: l });
  return reason === 'menores' || l.length === AVISA || l.length === PARA;
}
/** O que se lê deste pedido, todo junto: partir uma burla por três campos não a esconde. */
export const graveEm = (read: string[]) => grave(read.join('\n'));
