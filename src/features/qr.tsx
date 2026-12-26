import { Share2 } from 'lucide-react';
import { t } from '../lib/i18n';
import { Button } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Stack, Text } from '../ui/kit';
import { show } from '../ui/modal';
import { Qr } from '../ui/Qr';
import { openShareLink } from './ShareDialog';

export function openQr(url: string, title: string) { show((close) => <Dialog title={title} onClose={close} foot={<Button icon={Share2} onClick={() => { close(); openShareLink(url, title); }}>{t('Partilhar')}</Button>}><Stack><div style={{ display: 'grid', justifyItems: 'center', gap: 16 }}><Qr text={url} label={t('Código QR de {name}', { name: title })} /><Text kind="muted">{t('Mostra-o a quem está ao pé de ti: basta apontar a câmara do telemóvel.')}</Text></div></Stack></Dialog>); }
