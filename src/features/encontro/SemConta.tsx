// Para quem organiza: abrir o encontro a quem não tem conta e ver quem já respondeu por essa ligação.
import { Link2, X } from 'lucide-react';
import type { Out } from '../../api/backend';
import { useDo } from '../../api/queries';
import { t } from '../../lib/i18n';
import { plural } from '../../lib/util';
import { ask } from '../../ui/ask';
import { Avatar, Button, Card, IconButton } from '../../ui/controls';
import { Line, Pad, Row, Stack, Switch, Text } from '../../ui/kit';
import { visitUrl } from '../PlannedCalls';
import { CopyButton, openShareLink } from '../ShareDialog';

export function SemConta({ e, shut }: { e: Out<'getEvent'>; shut: boolean }) {
  const open = useDo('openEvent'), drop = useDo('dropOut'), list = e.outs ?? [], url = e.door && visitUrl(e.door); if (shut && !list.length) return null;
  return <Card><Pad><Stack gap={8}>{!shut && <Switch label={t('Responder sem conta')} hint={t('Quem tiver a ligação vê o encontro no navegador e diz se vai. Não precisa de conta.')} checked={!!url} disabled={open.isPending} onChange={async (on) => { if (on || !list.length || await ask({ title: t('Fechar a ligação?'), text: t('A ligação deixa de funcionar. As respostas que já tens ficam.'), yes: t('Fechar') })) open.mutate({ id: e.id, on }); }} />}{url && !shut && <Line gap={8} wrap><CopyButton small text={url}>{t('Copiar')}</CopyButton><Button small icon={Link2} onClick={() => openShareLink(url, e.name)}>{t('Enviar')}</Button></Line>}{list.length > 0 && <Text kind="strong">{plural(list.length, 'resposta sem conta', 'respostas sem conta')}</Text>}</Stack></Pad>
    {list.length > 0 && <ul>{list.map((o) => <Row key={o.id} flat lead={<Avatar who={{ id: o.id, name: o.name, tone: 0 }} size={40} />} title={o.name} sub={[o.state === 'vou' ? t('Vai') : t('Talvez vá'), !!o.n && t('Leva {n}', { n: plural(o.n, 'pessoa', 'pessoas') })].filter(Boolean).join(', ')}><IconButton label={t('Tirar {name} da lista?', { name: o.name }).replace('?', '')} icon={X} onClick={async () => { if (await ask({ title: t('Tirar {name} da lista?', { name: o.name }), yes: t('Tirar'), danger: true })) drop.mutate({ id: e.id, who: o.id }); }} /></Row>)}</ul>}</Card>;
}
