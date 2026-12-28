import * as stylex from '@stylexjs/stylex';
import { Droplets, EyeOff, MapPin, Thermometer, Wind } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import type { Sky, Weather } from '../../core/weather';
import { REVIEW_WEATHER_SOURCE } from '../../core/weatherSource';
import { useDo, useMe } from '../api/queries';
import { locale, t } from '../lib/i18n';
import { setPrefs } from '../lib/prefs';
import { night } from '../theme/themes';
import { bp, c, font } from '../theme/tokens.stylex';
import { Button, Heading, Icon } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { floor } from '../ui/floor';
import { Row, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { RowsSkeleton } from '../ui/Skeleton';
import { toast } from '../ui/toast';
import { CityField } from './CityField';
import { openPlan } from './gather';
import { degrees, skyIcon, skyName, skyTint, useWeather } from './Weather';
import './weather.css';

const s = stylex.create({
  stack: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16 },
  hero: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: { default: '22px 26px 24px', [bp.phone]: '18px 20px 20px' }, borderRadius: 24, backgroundColor: c.deck, color: c.ink, boxShadow: `inset 0 0 0 1px ${c.deck2}` }, words: { minWidth: 0 },
  temp: { display: 'block', fontFamily: font.big, fontSize: { default: 76, [bp.phone]: 61 }, fontWeight: 700, lineHeight: 1, letterSpacing: '-.07em', marginLeft: -3 }, sky: { display: 'block', marginTop: 8, fontSize: 20, fontWeight: 700, letterSpacing: '-.02em' }, feels: { display: 'block', color: c.second, fontSize: 16, fontWeight: 600 }, place: { display: 'block', color: c.muted, fontSize: 14, textWrap: 'pretty' }, icon: { flexShrink: 0, color: 'var(--ceu, currentColor)', width: { default: 104, [bp.phone]: 80 }, height: 'auto' },
  say: { fontFamily: font.big, fontSize: 20, fontWeight: 700, letterSpacing: '-.035em', lineHeight: 1.3, textWrap: 'balance' },
  hours: { display: 'grid', gridAutoFlow: 'column', gridAutoColumns: 'minmax(54px, 1fr)', overflowX: 'auto', scrollbarWidth: 'none', marginInline: -8 },
  hour: { display: 'grid', justifyItems: 'center', alignContent: 'start', gap: 8, paddingBlock: 4, fontSize: 13, color: c.muted }, hourTemp: { fontSize: 16, fontWeight: 700, color: c.ink }, wet: { fontSize: 12, color: c.link, fontWeight: 600, whiteSpace: 'nowrap' },
  facts: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }, fact: { display: 'grid', justifyItems: 'start', alignContent: 'start', gap: 2, padding: { default: '14px 16px', [bp.phone]: '12px 12px' }, borderRadius: 16, backgroundColor: c.inset, color: c.muted, fontSize: 13 }, big: { marginTop: 4, color: c.ink, fontSize: { default: 16, [bp.phone]: 16 }, fontWeight: 700, letterSpacing: '-.02em' },
  source: { color: c.muted, fontSize: 13, textWrap: 'pretty' }, link: { textDecorationLine: 'underline', textUnderlineOffset: 3 }, row: { display: 'flex', flexWrap: 'wrap', gap: 8 },
});
/** O que o tempo quer dizer para quem quer sair e estar com gente. */
export function advice({ feels, sky, night, wind, slots }: Pick<Weather, 'feels' | 'sky' | 'night' | 'wind' | 'slots'>) {
  const wet = (k: Weather['slots'][number] | undefined) => !!k && k.rain >= 0.3;
  if (sky === 'trovoada') return 'Trovoada. Fica por casa e telefona a alguém.';
  if (sky === 'neve') return 'Neve lá fora. Dia de lareira e de companhia.';
  if (sky === 'chuva' || sky === 'chuviscos' || wet(slots[0])) return 'Leva guarda-chuva, ou combina num café.';
  if (wet(slots[1]) || wet(slots[2])) return 'Para já não chove, mas leva guarda-chuva.';
  if (feels >= 33) return 'Calor a sério. Procura a sombra e leva água.';
  if (wind >= 45) return 'Muito vento. Segura bem o chapéu.';
  if (sky === 'nevoeiro') return 'Nevoeiro. Combinem num sítio que toda a gente conheça.';
  if (feels <= 5) return 'Frio a sério. Casaco e um café bem quente.';
  if (feels < 16) return night ? 'Noite de casaco e de boa companhia.' : sky === 'nublado' ? 'Fresco. Dia de café e conversa.' : 'Fresco, mas ao sol está-se bem.';
  return night ? 'Está-se bem na rua. Boa noite para dar uma volta.' : sky === 'nublado' ? 'Está bom para dar uma volta.' : 'Bom tempo para uma esplanada.';
}
const clock = (at: number) => new Date(at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }), number = (n: number) => n.toLocaleString(locale);
const Out = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noopener noreferrer" {...stylex.props(s.link)}>{children}</a>;

const tint = (tom: string) => ({ '--tom': tom }) as CSSProperties;
/** Do azul do gelo ao vermelho do pico do verão. O número vai sempre escrito ao lado. */
const HEAT: [number, string][] = [[2, '#4a7fe0'], [9, '#2b9cc4'], [16, '#2f9f6e'], [22, '#dba11c'], [28, '#e5762a'], [99, '#d4412f']], heat = (n: number) => HEAT.find(([k]) => n <= k)![1];
const SkyIcon = ({ sky, night, size }: { sky: Sky; night: boolean; size: number }) => { const As = skyIcon(sky, night); return <As aria-hidden size={size} strokeWidth={1.9} className="t-icone" data-ceu={sky} data-noite={night || undefined} style={tint(skyTint(sky, night))} />; };
/** Do mínimo ao máximo do dia, na escala da semana toda: vê-se logo qual é o dia mais quente. */
function Span({ d, from, to }: { d: Weather['days'][number]; from: number; to: number }) { const at = (n: number) => `${((n - from) / Math.max(1, to - from)) * 100}%`; return <span className="t-faixa"><span>{degrees(d.low)}</span><i aria-hidden style={{ '--de': at(d.low), '--ate': `calc(100% - ${at(Math.max(d.high, d.low + 1))})`, '--frio': heat(d.low), '--quente': heat(d.high) } as CSSProperties} /><span>{degrees(d.high)}</span></span>; }

/** Os próximos dias, com o que está bom para se combinar alguma coisa na rua. */
const Next = ({ days }: { days: Weather['days'] }) => { const best = days.filter((d) => d.good).sort((a, b) => Math.abs(a.high - 23) - Math.abs(b.high - 23))[0], from = Math.min(...days.map((d) => d.low)), to = Math.max(...days.map((d) => d.high)); return <section aria-label={t('Próximos dias')}><Heading small>{t('Próximos dias')}</Heading><ul>{days.map((d, i) => <Row key={d.at} flat lead={<SkyIcon sky={d.sky} night={false} size={28} />} title={i || new Date(d.at).getDate() !== new Date().getDate() ? new Date(d.at).toLocaleDateString(locale, { weekday: 'long', day: 'numeric' }) : t('Hoje')} sub={<>{d.rain >= 0.5 ? `${skyName(d.sky)}, ${number(d.rain)} mm` : skyName(d.sky)}<Span d={d} from={from} to={to} /></>}>{d === best && <Button small onClick={() => openPlan({ what: 'Passeio', date: d.at })}>{t('Bom para combinar')}</Button>}</Row>)}</ul></section>; };

export function WeatherForecast({ w }: { w: Weather }) {
  const Big = skyIcon(w.sky, w.night), facts = [[Thermometer, t('Próximas 24 horas'), `${degrees(w.low)} ${t('a')} ${degrees(w.high)}`, 'light-dark(#c8531c, #ff9b6b)'], [Wind, t('Vento'), `${w.wind} km/h`, 'light-dark(#127d72, #6fdccb)'], [Droplets, t('Humidade'), `${w.humidity}%`, 'light-dark(#2563c9, #86b2ff)']] as const;
  return <>
    {w.by === REVIEW_WEATHER_SOURCE && <p role="note" {...stylex.props(s.source)}>{t('Dados sintéticos de revisão. Não são uma previsão meteorológica real.')}</p>}
    <div data-mar data-ceu={w.sky} data-noite={w.night || undefined} style={floor(2)} className={`${stylex.props(night, s.hero).className} t-ceu`}><div {...stylex.props(s.words)}><strong {...stylex.props(s.temp)}>{degrees(w.temp)}</strong><strong {...stylex.props(s.sky)}>{skyName(w.sky)}</strong>{Math.abs(w.feels - w.temp) > 1 && <span {...stylex.props(s.feels)}>{t('Sente-se {n}', { n: degrees(w.feels) })}</span>}<span {...stylex.props(s.place)}>{w.place}</span></div><Big aria-hidden strokeWidth={1.3} {...stylex.props(s.icon)} /></div>
    <p className={`${stylex.props(s.say).className} t-dica`} style={tint(skyTint(w.sky, w.night))}>{t(advice(w))}</p>
    <ol aria-label={t('Próximas horas')} tabIndex={0} {...stylex.props(s.hours)}>{w.slots.map((h, i) => <li key={h.at} {...stylex.props(s.hour)}><span>{i ? `${new Date(h.at).getHours()}h` : t('Agora')}</span><span role="img" aria-label={skyName(h.sky)}><SkyIcon sky={h.sky} night={h.night} size={26} /></span><strong {...stylex.props(s.hourTemp)}>{degrees(h.temp)}</strong><span aria-hidden className="t-calor" style={tint(heat(h.temp))} />{h.rain >= 0.1 && <span {...stylex.props(s.wet)}>{number(h.rain)} mm</span>}</li>)}</ol>
    <dl {...stylex.props(s.facts)}>{facts.map(([As, name, value, tom]) => <div key={name} {...stylex.props(s.fact)}><span style={{ display: 'flex', color: tom }}><Icon as={As} size={20} /></span><dd {...stylex.props(s.big)}>{value}</dd><dt>{name}</dt></div>)}</dl>
    {w.days.length > 1 && <Next days={w.days} />}
    {w.by !== REVIEW_WEATHER_SOURCE && <p {...stylex.props(s.source)}>{t('Previsão recebida às {at}, de', { at: clock(w.at) })} {w.by === 'MET Norway' ? <Out to="https://www.met.no/en">MET Norway</Out> : <Out to="https://open-meteo.com/">Open-Meteo</Out>} (<Out to="https://creativecommons.org/licenses/by/4.0/deed.pt">CC BY 4.0</Out>). {t('Terras:')} <Out to="https://www.geonames.org/">GeoNames</Out>. {t('Usamos a terra que escreveste no perfil, nunca o sítio onde estás.')}</p>}
  </>;
}
function Ask({ start, lost, done }: { start: string; /** O que está no perfil não vem no mapa. */ lost: boolean; done: () => void }) {
  const [city, set] = useState(start), save = useDo('updateProfile', { also: ['people'], done });
  return <form onSubmit={(e) => { e.preventDefault(); if (city.trim()) save.mutate({ city: city.trim() }); }} {...stylex.props(s.stack)}>
    <Text>{lost ? t('Não demos com «{city}» no mapa. Escreve a cidade ou a vila e, se houver outra com o mesmo nome, o país: «Santarém, Brasil».', { city: start }) : t('Escreve a tua cidade ou vila, cá dentro ou lá fora. Fica escrita no teu perfil.')}</Text>
    <CityField label={t('A tua terra')} value={city} onChange={set} /><div><Button type="submit" variant="yes" disabled={!city.trim() || save.isPending}>{t('Guardar')}</Button></div>
  </form>;
}
function More({ onClose }: { onClose: () => void }) {
  const me = useMe(), { data: w, isFetching: busy } = useWeather(), [edit, set] = useState(false), ask = edit || !me.city || !!w?.lost;
  return <Dialog title={ask ? t('De onde és?') : t('O tempo em {city}', { city: w?.city ?? me.city ?? '' })} onClose={onClose}>
    <div {...stylex.props(s.stack)}>{ask ? <Ask key={String(!!w?.lost)} start={me.city ?? ''} lost={!!w?.lost} done={() => set(false)} /> : w && !w.lost ? <WeatherForecast w={w} /> : busy ? <RowsSkeleton /> : <Text>{t('Agora não conseguimos saber o tempo. Volta a espreitar daqui a uns minutos.')}</Text>}
      <div {...stylex.props(s.row)}>{!ask && <Button small icon={MapPin} onClick={() => set(true)}>{t('Mudar de terra')}</Button>}<Button small variant="danger" icon={EyeOff} onClick={() => { setPrefs({ weather: false }); onClose(); toast(t('Combinado, já não mostramos o tempo no Início.'), { to: '/definicoes/feed' }); }}>{t('Não mostrar')}</Button></div></div>
  </Dialog>;
}
export const openWeather = () => show((close) => <More onClose={close} />);
