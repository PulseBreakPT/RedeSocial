// As perguntas a que se responde para entrar numa comunidade.
import { useState } from 'react';
import { t } from '../../lib/i18n';
import { Area, Button } from '../../ui/controls';
import { Dialog } from '../../ui/Dialog';
import { Stack, Text } from '../../ui/kit';
import { show } from '../../ui/modal';

function Form({ list, name, send, onClose }: { list: string[]; name: string; send: (a: string[]) => void; onClose: () => void }) {
  const [say, setSay] = useState(() => list.map(() => '')), ready = say.every((k) => k.trim());
  return <Dialog title={t('Entrar em {name}', { name })} onClose={onClose} foot={<Button type="submit" form="perguntas" variant="primary" disabled={!ready}>{t('Enviar pedido')}</Button>}><form id="perguntas" onSubmit={(e) => { e.preventDefault(); if (!ready) return; send(say.map((k) => k.trim())); onClose(); }}><Stack><Text kind="muted">{t('Só quem modera lê as tuas respostas.')}</Text>{list.map((q, i) => <Stack key={i} gap={8}><Text kind="strong">{q}</Text><Area label={t('A tua resposta')} aria-label={q} maxLength={400} value={say[i]!} autoFocus={!i} onChange={(e) => setSay(say.map((k, n) => (n === i ? e.target.value : k)))} /></Stack>)}</Stack></form></Dialog>;
}
export const openQuestions = (list: string[], name: string, send: (a: string[]) => void) => show((close) => <Form list={list} name={name} send={send} onClose={close} />);
