// A gaveta dos autocolantes e o preenchimento de cada um, feito dentro do próprio autocolante.
import { AlarmClock, AtSign, BarChart3, Check, CircleHelp, CirclePlus, Clapperboard, Clock3, Dices, Hash, ImagePlus, Link2, MapPin, MessageCircleQuestion, Music, Palette, Search, SlidersHorizontal, Smile, Trash2, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { StickerKind } from '../../../core/types';
import { useGet, useMe } from '../../api/queries';
import { TRACKS } from '../../lib/audio';
import { t } from '../../lib/i18n';
import { fold, toLocal } from '../../lib/util';
import { Avatar, Icon } from '../../ui/controls';
import { loadFont, SKINS } from './looks';
import { Piece, Vinyl, type Shown } from './Piece';
import { Sheet, useKeyboard } from './Sheet';

/** Nome, ícone e outras palavras por que se procura. */
export const KINDS: [StickerKind, string, LucideIcon, string][] = [
  ['junta', 'Junta o teu', CirclePlus, 'corrente add yours desafio'], ['local', 'Local', MapPin, 'sitio cidade onde'], ['mencao', 'Mencionar', AtSign, 'pessoa amigo arroba'], ['sondagem', 'Sondagem', BarChart3, 'votar poll'], ['quiz', 'Quiz', CircleHelp, 'certa adivinha jogo'], ['pergunta', 'Perguntas', MessageCircleQuestion, 'caixa responder'],
  ['escala', 'Escala', SlidersHorizontal, 'emoji arrastar slider'], ['contagem', 'Contagem', AlarmClock, 'data relogio falta'], ['musica', 'Música', Music, 'som cancao'], ['gif', 'GIF', Clapperboard, 'frase animada'], ['foto', 'Fotografia', ImagePlus, 'imagem recorte'], ['hora', 'Hora', Clock3, 'relogio data dia'], ['link', 'Ligação', Link2, 'site endereco link'], ['tema', 'Tema', Hash, 'etiqueta hashtag'],
];
const EMOJI = '😀 grin riso|😂 rir lagrimas|🤣 rir|😍 amor olhos|🥰 amor carinho|😘 beijo|😎 fixe oculos|🥳 festa|🤔 pensar|😴 sono|😭 chorar|😡 zangado|🤯 espanto|😱 susto|🙃 ironia|🥺 pena|👍 gosto|👏 palmas|🙏 obrigado|💪 forca|👋 ola|🤝 acordo|🤞 sorte|🫶 amor maos|❤️ amor coracao|💙 azul coracao|💚 verde coracao|💔 triste coracao|✨ brilho|🔥 fogo|💯 cem|⭐ estrela|🎉 festa|🎂 anos bolo|🎁 prenda|🎄 natal|🎆 passagem ano|☕ cafe|🍷 vinho|🍺 cerveja|🥐 pequeno almoco|🍞 pao|🐟 peixe sardinha|🍊 laranja|🍝 jantar massa|🌧️ chuva|☀️ sol|🌙 lua noite|🌊 mar praia|🌳 arvore|🌸 flor|🌻 girassol|🐶 cao|🐱 gato|🐓 galo barcelos|🐝 abelha|⚽ futebol|🚲 bicicleta|🏃 correr|🚋 eletrico|🚗 carro|✈️ viagem|🏠 casa|🎵 musica|🎸 guitarra|📚 livros|📷 fotografia|💡 ideia|✅ feito|❌ nao|👀 olhos|💃 dancar'.split('|').map((x) => { const i = x.indexOf(' '); return [x.slice(0, i), x.slice(i + 1)] as const; });

/** Cada autocolante mostra-se a si próprio, em miniatura. */
const SAMPLE: Partial<Record<StickerKind, Partial<Shown>>> = { junta: { text: 'A tua janela' }, mencao: { text: 'amigos' }, sondagem: { text: 'Mar ou serra?', options: ['Mar', 'Serra'] }, quiz: { text: 'Onde estou?', options: ['Porto', 'Faro'] }, pergunta: { text: 'O que ando a perder?' }, escala: { text: 'Que tal o dia?' }, contagem: { text: 'Férias' }, musica: { text: 'pulso', skin: 2 }, hora: {}, link: { text: 'largo.pt' }, tema: { text: 'largo' } };
function Mini({ kind, icon }: { kind: StickerKind; icon: LucideIcon }) {
  const me = useMe(), [now] = useState(Date.now), x = kind === 'local' ? { text: me.city || 'Alfama' } : SAMPLE[kind];
  return <span aria-hidden inert className="h-mini" data-tipo={kind}>{kind === 'gif' ? <b>GIF</b> : x ? <Piece k={{ id: kind, kind, text: '', y: 0, ...x, ...(x.text && { text: t(x.text) }), ...(kind === 'contagem' && { at: now + 3.2 * 864e5 }), ...(kind === 'hora' && { at: now }), ...(kind === 'junta' && { faces: [me] }) }} /> : <Icon as={icon} size={30} />}</span>;
}
export function Tray({ onPick, onEmoji, onClose }: { onPick: (k: StickerKind) => void; onEmoji: (e: string) => void; onClose: () => void }) {
  const [q, setQ] = useState(''), f = fold(q.trim()), kinds = KINDS.filter(([, name, , more]) => fold(`${t(name)} ${more}`).includes(f)), faces = EMOJI.filter(([, more]) => more.includes(f));
  return <Sheet title={t('Autocolantes')} onClose={onClose}>
    <label className="h-procura"><Icon as={Search} size={18} /><input aria-label={t('Procurar autocolantes')} placeholder={t('Procurar')} value={q} onChange={(e) => setQ(e.target.value)} />{q && <button type="button" aria-label={t('Limpar')} onClick={() => setQ('')}><Icon as={X} size={18} /></button>}</label>
    <div className="h-rolo">
      <div className="h-gaveta">{kinds.map(([k, name, icon]) => <div key={k}><Mini kind={k} icon={icon} /><button type="button" onClick={() => onPick(k)}>{t(name)}</button></div>)}</div>
      <div className="h-emojis" role="group" aria-label={t('Emojis')}>{faces.map(([e]) => <button key={e} type="button" aria-label={e} onClick={() => onEmoji(e)}>{e}</button>)}</div>
      {!kinds.length && !faces.length && <p className="h-nada"><Icon as={Smile} size={26} />{t('Nada com esse nome.')}</p>}
    </div>
  </Sheet>;
}
export function MusicSheet({ value, shown, onPick, onShow, onClose }: { value: string; shown: boolean; onPick: (k: string) => void; onShow: (on: boolean) => void; onClose: () => void }) {
  return <Sheet title={t('Música')} low onClose={onClose}><div className="h-rolo"><ul className="h-lista">{Object.entries(TRACKS).map(([k, m]) => <li key={k}><button type="button" aria-pressed={value === k} onClick={() => onPick(value === k ? '' : k)}><Vinyl k={k} /><span><b>{t(m.name)}</b><small>{m.bpm < 80 ? t('Calma') : m.bpm < 105 ? t('Leve') : t('Mexida')} · {t('{n} batidas por minuto', { n: m.bpm })}</small></span>{value === k && <span aria-hidden className="h-barras"><i /><i /><i /><i /></span>}</button></li>)}</ul></div>{value && <label className="h-troca"><span>{t('Mostrar o autocolante da música')}</span><input type="checkbox" role="switch" checked={shown} onChange={(e) => onShow(e.target.checked)} /></label>}</Sheet>;
}

const IDEAS: Partial<Record<StickerKind, string[]>> = {
  junta: ['A vista da tua janela', 'O teu pequeno-almoço', 'A tua mesa agora', 'O teu sítio no bairro', 'O que estás a ouvir', 'O teu bicho', 'O que vai para o forno', 'Uma fotografia de 2016', 'O teu café de hoje', 'O céu aí'],
  pergunta: ['Pergunta-me o que quiseres', 'Qual é o melhor café do bairro?', 'O que ando a perder?', 'Uma receita que nunca falha?', 'Conselhos, aceito todos'], sondagem: ['Mar ou serra?', 'Com ou sem canela?', 'Hoje saímos?', 'Natal: bacalhau ou polvo?'], quiz: ['Onde estou?', 'Quantos anos faz a minha avó?', 'O que é isto?'], escala: ['Quanta fome tens?', 'Que tal o dia?', 'Vontade de sair hoje?'], contagem: ['Passagem de ano', 'Férias', 'Jantar de sexta', 'O meu dia de anos'],
};
const SLIDE = ['😍', '😂', '😮', '😢', '🔥', '👏', '🎉', '☕', '💯', '🥵'];
/** O autocolante aparece ao centro, a sério, com os campos no lugar do texto. */
export function StickerTool({ k: start, isNew, onDone, onDelete }: { k: Shown; isNew: boolean; onDone: (k: Shown) => void; onDelete: () => void }) {
  const me = useMe(), { data: people } = useGet('getPeople'), [k, setK] = useState<Shown>({ ...start, ...((start.kind === 'sondagem' || start.kind === 'quiz') && !start.options && { options: start.kind === 'quiz' ? ['', '', ''] : [t('Sim'), t('Não')] }), ...(start.kind === 'quiz' && start.right === undefined && { right: 0 }) }), [idea, setIdea] = useState(0), first = useRef<HTMLInputElement>(null), key = useKeyboard(), set = (x: Partial<Shown>) => setK((o) => ({ ...o, ...x }));
  useEffect(() => { first.current?.focus(); if (k.kind === 'local') loadFont(2); }, []);
  const opts = k.options ?? [], full = opts.map((o) => o.trim()).filter(Boolean), twin = new Set(full).size < full.length, href = (u = '') => (/^https?:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`), okUrl = () => { try { return new URL(href(k.url)).hostname.includes('.'); } catch { return false; } };
  const ok = k.kind === 'sondagem' ? full.length > 1 && !twin : k.kind === 'quiz' ? full.length > 1 && !twin && !!opts[k.right ?? 0]?.trim() : k.kind === 'link' ? okUrl() : k.kind === 'contagem' ? !!k.at && k.at > Date.now() : k.kind === 'pergunta' || k.kind === 'escala' ? true : !!k.text.trim();
  const done = () => { if (!ok) return; const right = k.kind === 'quiz' ? full.indexOf(opts[k.right ?? 0]!.trim()) : undefined; onDone({ ...k, text: k.text.trim(), ...(k.options && { options: full }), ...(right !== undefined && { right }), ...(k.kind === 'link' && { url: href(k.url) }) }); };
  const field = (label: string, max: number, more: Record<string, unknown> = {}) => <input ref={first} className="h-titulo h-campo" aria-label={label} placeholder={label} maxLength={max} value={k.text} onChange={(e) => set({ text: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); done(); } }} {...more} />, ideas = IDEAS[k.kind], card = (cls: string, inner: ReactNode) => <div className={`h-cartao ${cls}`} data-estilo={k.skin || undefined}>{inner}</div>, tag = (icon: LucideIcon | null, inner: ReactNode) => <div className="h-etiqueta" data-tipo={k.kind} data-estilo={k.skin || undefined}><span className="h-chip">{icon && <Icon as={icon} />}{inner}</span></div>;
  const options = (quiz: boolean) => <span className="h-opcoes" data-duas={(!quiz && opts.length === 2) || undefined}>{opts.map((o, i) => <span key={i} className="h-opcao" data-certa={(quiz && k.right === i) || undefined}>{quiz && <button type="button" className="h-letra" aria-label={t('A certa é a {v}', { v: 'ABCD'[i]! })} aria-pressed={k.right === i} onClick={() => set({ right: i })}>{k.right === i ? <Icon as={Check} size={14} /> : 'ABCD'[i]}</button>}<input aria-label={t('Opção {n}', { n: i + 1 })} placeholder={t('Opção {n}', { n: i + 1 })} maxLength={30} value={o} onChange={(e) => set({ options: opts.map((x, n) => (n === i ? e.target.value : x)) })} />{opts.length > 2 && <button type="button" aria-label={t('Tirar a opção {n}', { n: i + 1 })} onClick={() => set({ options: opts.filter((_, n) => n !== i), ...(quiz && { right: Math.max(0, (k.right ?? 0) - Number((k.right ?? 0) >= i)) }) })}><Icon as={X} size={14} /></button>}</span>)}{opts.length < 4 && <button type="button" className="h-mais" onClick={() => set({ options: [...opts, ''] })}>{t('Juntar opção')}</button>}</span>;
  const find = fold(k.text.replace(/^@/, '').trim()), who = k.kind === 'mencao' ? people?.filter((p) => p.friendship !== 'eu' && fold(`${p.name} ${p.handle}`).includes(find)).slice(0, 12) ?? [] : [], places = k.kind === 'local' ? [...new Set([me.city, 'Lisboa', 'Porto', 'Coimbra', 'Braga', 'Aveiro', 'Évora', 'Faro', 'Funchal', 'Ponta Delgada', 'Setúbal', 'Viseu', 'Leiria', 'Guimarães'])].filter((p): p is string => !!p && fold(p).includes(fold(k.text.trim())) && p !== k.text).slice(0, 8) : [];
  const body = () => {
    switch (k.kind) {
      case 'sondagem': return card('', <>{field(t('Faz uma pergunta…'), 120)}{options(false)}</>);
      case 'quiz': return card('h-quiz', <><span className="h-topo">{field(t('Faz uma pergunta…'), 120)}</span>{options(true)}<small>{t('Toca na letra da resposta certa.')}</small></>);
      case 'pergunta': return card('h-postal', <>{field(t('Pergunta-me o que quiseres'), 120)}<span className="h-caixa">{t('Aqui respondem os outros')}</span></>);
      case 'escala': return card('h-escala', <>{field(t('Faz uma pergunta…'), 120)}<span className="h-regua" style={{ '--v': 32 } as CSSProperties}><i className="h-cheio" /><span className="h-bola">{k.emoji ?? '😍'}</span></span></>);
      case 'contagem': return card('', <>{field(t('O que vai acontecer?'), 60)}<input className="h-caixa" type="datetime-local" aria-label={t('Quando')} min={toLocal(Date.now())} value={k.at ? toLocal(k.at) : ''} onChange={(e) => { const at = new Date(e.target.value).getTime(); setK(({ at: _, ...o }) => (Number.isFinite(at) ? { ...o, at } : o)); }} /></>);
      case 'junta': return card('h-junta', <><span className="h-caras"><Avatar who={me} size={34} /></span>{field(t('O que é para juntar?'), 60, { readOnly: !!k.chain })}<span className="h-acao"><Icon as={CirclePlus} size={17} />{t('Junta o teu')}</span></>);
      case 'resposta': return card('h-resposta', <><span className="h-topo">{k.note}</span>{field(t('Resposta'), 200)}</>);
      case 'link': return <>{tag(Link2, <input ref={first} className="h-campo" type="url" inputMode="url" aria-label={t('Endereço')} placeholder="largo.pt" value={k.url ?? ''} onChange={(e) => set({ url: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') done(); }} />)}<input className="h-campo h-solta" aria-label={t('Texto da ligação')} placeholder={t('Texto a mostrar (opcional)')} maxLength={40} value={k.text} onChange={(e) => set({ text: e.target.value })} /></>;
      case 'mencao': return tag(AtSign, <input ref={first} className="h-campo" aria-label={t('Nome de utilizador')} placeholder={t('nome')} autoCapitalize="none" maxLength={21} value={k.text.replace(/^@/, '')} onChange={(e) => set({ text: e.target.value.trim() })} onKeyDown={(e) => { if (e.key === 'Enter') done(); }} />);
      default: return tag(k.kind === 'local' ? MapPin : Hash, field(k.kind === 'local' ? t('Onde estás?') : t('tema'), 60, { className: 'h-campo', ...(k.kind === 'tema' && { value: k.text.replace(/^#/, ''), onChange: (e: { target: { value: string } }) => set({ text: e.target.value.replace(/[^\p{L}\p{N}_]/gu, '') }) }) }));
    }
  };
  return (
    <div className="h-ferramenta" style={{ '--teclado': `${key}px` } as CSSProperties} onPointerDown={(e) => { if (e.target === e.currentTarget && ok) done(); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (isNew) onDelete(); else onDone(start); } }}>
      <div className="h-barra"><button type="button" className="h-b" aria-label={isNew ? t('Cancelar') : t('Apagar autocolante')} onClick={onDelete}><Icon as={isNew ? X : Trash2} size={22} /></button><span className="h-linha">{!!SKINS[k.kind] && <button type="button" className="h-b" aria-label={t('Mudar o estilo')} onClick={() => set({ skin: ((k.skin ?? 0) + 1) % SKINS[k.kind]! })}><Icon as={Palette} size={22} /></button>}{ideas && !k.chain && <button type="button" className="h-b" aria-label={t('Dá-me uma ideia')} onClick={() => { set({ text: t(ideas[idea % ideas.length]!) }); setIdea(idea + 1); }}><Icon as={Dices} size={22} /></button>}</span><button type="button" className="h-feito" disabled={!ok} onClick={done}>{t('Concluído')}</button></div>
      <div className="h-meio-tela">{body()}{twin && <p className="h-dica" role="alert">{t('As opções têm de ser diferentes.')}</p>}</div>
      <div className="h-baixo">
        {k.kind === 'escala' && <div className="h-letras" role="group" aria-label={t('Emoji')}>{SLIDE.map((e) => <button key={e} type="button" aria-label={e} aria-pressed={(k.emoji ?? '😍') === e} onClick={() => set({ emoji: e })} className="h-carinha">{e}</button>)}</div>}
        {who.length > 0 && <div className="h-gente">{who.map((p) => <button key={p.id} type="button" onClick={() => onDone({ ...k, text: p.handle })}><Avatar who={p} size={44} />{p.handle}</button>)}</div>}
        {places.length > 0 && <div className="h-letras">{places.map((p) => <button key={p} type="button" onClick={() => onDone({ ...k, text: p })}>{p}</button>)}</div>}
      </div>
    </div>
  );
}
