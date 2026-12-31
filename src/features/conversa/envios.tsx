// O que se acabou de escolher para enviar vê-se logo na conversa, com o que já subiu. Vive só enquanto a conversa está aberta e nunca sai da memória.
import './envios.css';
import { EyeOff, FileText, Mic, RotateCw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaKind } from '../../../core/types';
import { t } from '../../lib/i18n';
import { Icon } from '../../ui/controls';
import { Gallery, type Shown } from '../../ui/media';

export interface Envio { key: string; texto: string; tipo: MediaKind; nomes: string[]; vistas: Shown[]; /** De 0 a 1. */ feito: number; erro?: string; umaVez?: boolean; /** O primeiro ficheiro, já com o nome que lhe deram: quando a mensagem chegar com ele, esta sai. */ chegou?: string }
type Trabalho = (andou: (feito: number) => void) => Promise<string | undefined>;
const tipoDe = (f: File): MediaKind => (f.type.startsWith('image/') ? 'foto' : f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : 'ficheiro');
/** O feitio da fotografia, para a conversa não saltar quando a verdadeira tomar o lugar desta. */
const medir = (src: string) => new Promise<{ w: number; h: number } | undefined>((ok) => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => ok(undefined); i.src = src; });

export function useEnvios() {
  const [lista, setLista] = useState<Envio[]>([]), trabalhos = useRef(new Map<string, Trabalho>()), enderecos = useRef(new Map<string, string[]>()), vivo = useRef(true);
  const larga = (key: string) => { trabalhos.current.delete(key); for (const u of enderecos.current.get(key) ?? []) URL.revokeObjectURL(u); enderecos.current.delete(key); };
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; for (const k of [...enderecos.current.keys()]) larga(k); }; }, []);
  const muda = useCallback((key: string, x: Partial<Envio>) => { if (vivo.current) setLista((l) => l.map((e) => (e.key === key ? { ...e, ...x } : e))); }, []);
  const tirar = useCallback((key: string) => { larga(key); if (vivo.current) setLista((l) => l.filter((e) => e.key !== key)); }, []);
  const corre = useCallback(async (key: string) => {
    const faz = trabalhos.current.get(key); if (!faz) return; setLista((l) => l.map((e) => { if (e.key !== key) return e; const { erro: _erro, ...resto } = e; return { ...resto, feito: 0 }; }));
    try { const id = await faz((feito) => muda(key, { feito: Math.min(1, feito) })); if (id) muda(key, { feito: 1, chegou: id }); else tirar(key); } catch (e) { muda(key, { erro: (e as Error).message }); if (!vivo.current) throw e; }
  }, []);
  const comecar = useCallback((files: File[], o: { texto: string; umaVez?: boolean | undefined; comoFicheiro?: boolean | undefined }, faz: Trabalho) => {
    const key = crypto.randomUUID(), tipo = tipoDe(files[0]!), ver = !o.umaVez && !o.comoFicheiro && (tipo === 'foto' || tipo === 'video') ? files : [], urls = ver.map((f) => URL.createObjectURL(f)), vistas = urls.map((id, i): Shown => ({ id, kind: tipoDe(ver[i]!) }));
    trabalhos.current.set(key, faz); enderecos.current.set(key, urls);
    setLista((l) => [...l, { key, texto: o.texto, tipo: o.comoFicheiro ? 'ficheiro' : tipo, nomes: files.map((f) => f.name), vistas, feito: 0, ...(o.umaVez && { umaVez: true }) }]);
    if (vistas.length === 1 && vistas[0]!.kind === 'foto') void medir(urls[0]!).then((x) => x && muda(key, { vistas: [{ ...vistas[0]!, ...x }] }));
    return corre(key);
  }, []);
  return { lista, comecar, corre, tirar };
}

const VOLTA = 2 * Math.PI * 17;
/** A roda enche-se com o que já subiu. O número só se diz a quem ouve o ecrã. */
const Roda = ({ feito }: { feito: number }) => <span className="v-roda" role="progressbar" aria-label={t('A enviar')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(feito * 100)}><svg viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="20" r="17" /><circle cx="20" cy="20" r="17" strokeDasharray={VOLTA} strokeDashoffset={VOLTA * (1 - Math.max(0.06, feito))} /></svg></span>;
const ICONE = { foto: EyeOff, video: EyeOff, audio: Mic, ficheiro: FileText } as const;
export function EnvioBolha({ e, tentar, apagar }: { e: Envio; tentar: () => void; apagar: () => void }) {
  const nome = e.umaVez ? t('Para ver uma vez') : e.tipo === 'audio' ? t('Mensagem de voz') : e.nomes.length > 1 ? t('{n} ficheiros', { n: e.nomes.length }) : e.nomes[0] ?? t('Ficheiro');
  return <div className="v-envio" data-falhou={e.erro ? '' : undefined}>
    <div className="v-bolha" data-minha>{e.vistas.length ? <div className="v-vista"><Gallery media={e.vistas} />{!e.erro && !e.chegou && <Roda feito={e.feito} />}</div> : <div className="v-linha">{e.erro || e.chegou ? <Icon as={ICONE[e.tipo]} size={22} /> : <Roda feito={e.feito} />}<span>{nome}</span></div>}{e.texto && <p>{e.texto}</p>}</div>
    {e.erro ? <Falhou porque={e.erro} tentar={tentar} apagar={apagar} /> : null}
  </div>;
}
/** O que não seguiu diz porquê, e resolve-se ali mesmo. */
export const Falhou = ({ porque, tentar, apagar }: { porque: string; tentar: () => void; apagar: () => void }) => <div className="v-falhou"><span role="alert">{porque}</span><button type="button" onClick={tentar}><Icon as={RotateCw} size={16} />{t('Tentar outra vez')}</button><button type="button" onClick={apagar}><Icon as={Trash2} size={16} />{t('Apagar')}</button></div>;
