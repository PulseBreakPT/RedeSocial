import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, MapPin, Moon, Sun, type LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Sky } from '../../core/weather';
import { REVIEW_WEATHER_SOURCE } from '../../core/weatherSource';
import { q, useMe } from '../api/queries';
import { t } from '../lib/i18n';
import { usePrefs } from '../lib/prefs';
import { plural } from '../lib/util';
import { bp, c } from '../theme/tokens.stylex';
import { Icon, reach } from '../ui/controls';
import { toast } from '../ui/toast';

const LOOK: Record<Sky, [LucideIcon, string]> = { limpo: [Sun, 'Céu limpo'], poucas: [CloudSun, 'Algumas nuvens'], nublado: [Cloud, 'Céu nublado'], nevoeiro: [CloudFog, 'Nevoeiro'], chuviscos: [CloudDrizzle, 'Chuva fraca'], chuva: [CloudRain, 'Chuva'], neve: [CloudSnow, 'Neve'], trovoada: [CloudLightning, 'Trovoada'] };
export const skyIcon = (sky: Sky, night: boolean) => (night && sky === 'limpo' ? Moon : night && sky === 'poucas' ? CloudMoon : LOOK[sky][0]);
/** A cor de cada céu: a primeira para a folha clara, a segunda para fundos escuros. */
const HUE: Record<Sky | 'noite', [string, string]> = { limpo: ['#bd7a00', '#ffc64d'], poucas: ['#bd7a00', '#ffd27a'], nublado: ['#5f7896', '#b4c6dc'], nevoeiro: ['#6b7a86', '#bcc7d0'], chuviscos: ['#2f7dbd', '#8cc6f5'], chuva: ['#2563c9', '#86b2ff'], neve: ['#17869f', '#9be6f6'], trovoada: ['#7a4cc9', '#c6a8ff'], noite: ['#5364c6', '#bccaff'] };
const hue = (sky: Sky, night: boolean) => HUE[night && (sky === 'limpo' || sky === 'poucas') ? 'noite' : sky];
export const skyTint = (sky: Sky, night: boolean) => `light-dark(${hue(sky, night).join(', ')})`;
export const skyName = (sky: Sky) => t(LOOK[sky][1]);
/** O sinal de menos a sério, da largura dos algarismos. */
export const degrees = (n: number) => `${String(n).replace('-', '−')}°`;

/** O tempo de uma terra; sem ela, da do perfil. Refresca-se sozinho enquanto se está a ver, e nunca bloqueia a página. */
export const useWeather = (city?: string) => { const me = useMe(), { weather } = usePrefs(); const target=(city??me.city)?.trim(); return useQuery({ ...q('getWeather', { ...(target && { city:target }) }), enabled: weather && !!target, staleTime: 10 * 6e4, refetchInterval: 15 * 6e4, refetchOnWindowFocus: true, retry: false }); };

const s = stylex.create({
  now: { display: 'inline-flex', alignItems: 'center', gap: 8, maxWidth: '100%', color: { default: c.muted, ':hover': c.ink }, borderRadius: 6, outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: 3 },
  // A cor é a da luz a esta hora: branca de dia, âmbar ao poente, azul de noite.
  sky: { color: 'var(--ceu, currentColor)' }, temp: { color: c.ink, fontWeight: 700 }, where: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, maxWidth: { default: '18ch', [bp.phone]: '28ch' } }, wait: { minWidth: 86, minHeight: '1.5em' },
  line: { display: 'flex', alignItems: 'center', gap: 8, color: c.muted }, lineTemp: { color: c.ink },
});
export const openForecast = () => void import('./WeatherMore').then((m) => m.openWeather(), () => toast(t('Não deu para abrir. Vê se tens rede e tenta outra vez.')));

/** Ao lado da data: o que faz lá fora. Quem ainda não disse de onde é pode dizê-lo aqui. */
export function WeatherNow() {
  const me = useMe(), { weather } = usePrefs(), { data: w, isPending } = useWeather();
  // Guarda o lugar enquanto não chega, para o que está por baixo não saltar.
  if (!weather) return null;
  if (me.city && !w && isPending) return <span aria-hidden {...stylex.props(s.now, s.wait)} />;
  if (!me.city || !w || w.lost) return <button type="button" onClick={openForecast} {...stylex.props(s.now, reach)}><Icon as={MapPin} size={17} /><span {...stylex.props(s.where)}>{w ? t('Que terra é {city}?', { city: w.city }) : me.city ? t('Tempo indisponível') : t('Ver o tempo')}</span></button>;
  return <button type="button" onClick={openForecast} aria-label={`${plural(w.temp, 'grau', 'graus')} ${t('em')} ${w.city}, ${skyName(w.sky).toLowerCase()}. ${t('Ver as próximas horas')}${w.by === REVIEW_WEATHER_SOURCE ? '. '+t('Dados sintéticos de revisão') : ''}`} {...stylex.props(s.now, reach)} style={{ '--ceu': skyTint(w.sky, w.night) } as CSSProperties}><Icon as={skyIcon(w.sky, w.night)} size={18} style={s.sky} /><strong {...stylex.props(s.temp)}>{degrees(w.temp)}</strong><span {...stylex.props(s.where)}>{w.city}{w.by === REVIEW_WEATHER_SOURCE && ` · ${t('Ensaio')}`}</span></button>;
}
/** Uma linha no topo de uma terra. */
export function TownWeather({ city }: { city: string }) {
  const w = useWeather(city).data; if (!w || w.lost) return null;
  return <p {...stylex.props(s.line)}><span style={{ display: 'flex', color: skyTint(w.sky, w.night) }}><Icon as={skyIcon(w.sky, w.night)} size={18} /></span><span><strong {...stylex.props(s.lineTemp)}>{degrees(w.temp)}</strong>, {skyName(w.sky).toLowerCase()}{w.by === REVIEW_WEATHER_SOURCE && ` · ${t('Dados sintéticos de revisão')}`}</span></p>;
}
