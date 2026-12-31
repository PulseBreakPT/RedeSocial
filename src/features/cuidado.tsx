// O que se pergunta antes de um gesto de que alguém se podia arrepender. Pergunta-se uma vez, e quem decide é sempre a pessoa.
import { hurts } from '../../core/palavras';
import { EXPOSED, exposes, givesKey } from '../../core/sinais';
import { rpc } from '../api/backend';
import { touch } from '../api/queries';
import { t } from '../lib/i18n';
import { ask } from '../ui/ask';
import { Button } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { Text } from '../ui/kit';
import { show } from '../ui/modal';

const and = (l: string[]) => new Intl.ListFormat('pt', { type: 'conjunction' }).format(l);
/** Um telefone, uma morada ou um NIF à vista de toda a gente: pergunta-se antes de sair. */
export async function sureToShow(text: string, yes: string) {
  const found = exposes(text); if (!found.length) return true;
  return (await ask({ title: t('Isto fica à vista de muita gente'), text: t('Escreveste {what}. Se era só para uma pessoa, manda-lhe antes por mensagem.', { what: and(found.map((k) => t(EXPOSED[k]))) }), yes, no: t('Rever') })) !== false;
}
/** Um texto que parece um ataque a alguém: uma pausa antes de sair. Quem decide é quem escreve. */
export const sureToSay = async (text: string, yes: string) => !hurts(text) || (await ask({ title: t('Queres mesmo dizer isto?'), text: t('Do outro lado há uma pessoa, e isto pode magoar. Se estás com a cabeça quente, respira e volta cá daqui a pouco.'), yes, no: t('Rever'), bad: true })) !== false;
/** Um código ou uma palavra-passe numa mensagem: é assim que se roubam contas. */
export const sharesKey = givesKey;
export const sureToTell = async (name: string) => (await ask({ title: t('Isto parece um código ou uma palavra-passe'), text: t('Ninguém de confiança te pede isto por mensagem, nem que diga que é {name}. Quem o tiver pode entrar nas tuas contas.', { name }), yes: t('Enviar na mesma'), no: t('Não enviar'), bad: true })) !== false;
/** As regras de uma comunidade, lidas antes da primeira publicação. */
export const Rules = ({ rules }: { rules: string[] }) => <ol style={{ display: 'grid', gap: 12, margin: 0, paddingInlineStart: 24, listStyle: 'decimal' }}>{rules.map((r) => <li key={r}><Text as="span">{r}</Text></li>)}</ol>;
export const agree = (id: string) => rpc('agreeRules', { id }).then(() => touch('groups'));
export async function readRules(id: string) {
  const g = await rpc('getGroup', { id }); if (!g.agree) return true;
  return new Promise<boolean>((done) => show((close) => { const end = (ok: boolean) => { close(); done(ok); }; return <Dialog title={t('As regras de {name}', { name: g.name })} onClose={() => end(false)} foot={<Button variant="primary" onClick={() => void agree(id).then(() => end(true), () => end(false))}>{t('Alinho nestas regras')}</Button>}><Rules rules={g.rules} /></Dialog>; }));
}
