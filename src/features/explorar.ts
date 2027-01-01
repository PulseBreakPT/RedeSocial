// As partes de Explorar. Os Diretos são uma página à parte, mas abrem-se e fecham-se como um separador.
import { Clapperboard, Compass, Image, MapPin, MessageCircle, Radio } from 'lucide-react';
import { t } from '../lib/i18n';

export type Parte = 'tudo' | 'perto' | 'fotos' | 'videos' | 'diretos' | 'conversas';
export const partes = () => [{ id: 'tudo' as const, label: t('Tudo'), icon: Compass }, { id: 'perto' as const, label: t('Perto de ti'), icon: MapPin }, { id: 'fotos' as const, label: t('Fotografias'), icon: Image }, { id: 'videos' as const, label: t('Vídeos'), icon: Clapperboard }, { id: 'diretos' as const, label: t('Diretos'), icon: Radio }, { id: 'conversas' as const, label: t('Conversas'), icon: MessageCircle }];
