// Denunciar conteúdo sem ter conta, e saber depois em que pé está (Regulamento (UE) 2022/2065, art. 16.º).
import { INK } from '../features/ink';
import * as stylex from '@stylexjs/stylex';
import { Copy, KeyRound, Send, UserRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { auth, type AuthIn, type AuthOut } from '../api/backend';
import { REASON } from '../features/Report';
import { Frame } from '../legal/Frame';
import { t } from '../lib/i18n';
import { shortDay } from '../lib/util';
import { kept, useKeep } from '../lib/view';
import { bp, c, font } from '../theme/tokens.stylex';
import { Area, Button, Field, Icon } from '../ui/controls';
import { CheckRow, Chips, Line, Stack, Text, Wrong } from '../ui/kit';
import '../features/plus.css';

type Why = AuthIn<'denounce'>['reason'];
const s = stylex.create({
  text: { display: 'grid', gap: 40, maxWidth: 640 }, h2: { fontSize: { default: 25, [bp.phone]: 20 }, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.035em' },
  two: { display: 'grid', gridTemplateColumns: { default: 'repeat(2, minmax(0, 1fr))', [bp.phone]: 'minmax(0, 1fr)' }, gap: 16 }, urgent: { padding: 16, borderRadius: 16, backgroundColor: c.inset },
  code: { padding: 24, borderRadius: 16, backgroundColor: c.inset, fontFamily: font.big, fontSize: { default: 31, [bp.phone]: 20 }, fontWeight: 700, textAlign: 'center' }, follow: { display: 'grid', gap: 16, paddingTop: 24, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.edge },
});

function Follow() {
  const [code, setCode] = useState(''), [said, setSaid] = useState<AuthOut<'denounced'>>(), [error, setError] = useState(''), [more, setMore] = useState(''), [sent, setSent] = useState(false);
  const add = async (e: FormEvent) => { e.preventDefault(); setError(''); try { await auth('denounceMore', { code, text: more }); setMore(''); setSent(true); } catch (x) { setError(t((x as Error).message)); } };
  const look = async (e: FormEvent) => { e.preventDefault(); setError(''); setSaid(undefined); setSent(false); try { setSaid(await auth('denounced', { code })); } catch (x) { setError(t((x as Error).message)); } };
  return <section {...stylex.props(s.follow)}><h2 {...stylex.props(s.h2)}>{t('Já denunciaste?')}</h2><form onSubmit={(e) => void look(e)}><Stack gap={24}><Field label={t('Código da denúncia')} hint={t('Tem doze letras e números, por exemplo ABCD-EFGH-2345.')} autoComplete="off" autoCapitalize="characters" spellCheck={false} required minLength={12} maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} /><Wrong>{error}</Wrong><div><Button type="submit">{t('Ver o estado')}</Button></div></Stack></form>
    <div role="status">{said && <div {...stylex.props(s.urgent)}><Text kind="strong">{said.state === 'aberta' ? t('Em análise') : said.acted ? t('Analisada: tomámos medidas') : t('Analisada: não encontrámos uma violação')}</Text><Text kind="muted">{t(REASON[said.reason as Why])} · {t('enviada a {date}', { date: shortDay(said.at) })}{said.closed && ` · ${t('decidida a {date}', { date: shortDay(said.closed) })}`}</Text></div>}</div>{said?.state === 'aberta' && <form onSubmit={(e) => void add(e)}><Stack gap={24}><Area label={t('Juntar informação')} hint={t('Uma ligação, uma data ou o que faltou dizer. Junta-se à mesma denúncia.')} required minLength={10} maxLength={1000} value={more} onChange={(e) => { setMore(e.target.value); setSent(false); }} /><Line gap={12}><Button variant="yes" type="submit">{t('Juntar')}</Button><span role="status">{sent && t('Junto à denúncia.')}</span></Line></Stack></form>}</section>;
}

export default function Denounce() {
  const [params] = useSearchParams(), [old] = useState(() => kept.read<{ link: string; note: string; reason: Why }>('denuncia')), [f, setF] = useState({ link: params.get('ligacao') ?? old.link ?? '', reason: (Object.keys(REASON) as Why[]).find((k) => k === (params.get('motivo') ?? old.reason)), note: old.note ?? '', name: '', email: '', good: false }), set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x })), [busy, setBusy] = useState(false), [error, setError] = useState(''), [code, setCode] = useState(''), [copied, setCopied] = useState(false), free = f.reason === 'menores';
  // O que se escreveu aguenta uma ida às Regras. O nome e o email não se guardam. O que vem na ligação manda.
  useKeep('denuncia', code ? {} : { link: f.link, note: f.note, reason: f.reason });
  let away = false; try { away = f.link.includes('://') && new URL(f.link).host !== location.host; } catch { /* ainda a escrever */ }
  const send = async (e: FormEvent) => {
    e.preventDefault(); if (!f.reason) return setError(t('Escolhe um motivo.')); if (!f.good) return setError(t('Confirma que o que escreveste é verdade, tanto quanto sabes.')); setBusy(true); setError('');
    try { setCode((await auth('denounce', { link: f.link, reason: f.reason, note: f.note, good: true, ...(f.name.trim() && { name: f.name }), ...(f.email.trim() && { email: f.email }) })).code); scrollTo({ top: 0 }); } catch (x) { setError(t((x as Error).message)); } setBusy(false);
  };
  return (
    <Frame path="/denunciar" title={t('Denunciar conteúdo')} lead={t('Não precisas de ter conta. Uma pessoa da equipa analisa e responde-te.')} facts={[t('Sem conta'), t('Lido por uma pessoa')]}><div {...stylex.props(s.text)}>
      {code ? <section role="status"><Stack gap={16}><h2 {...stylex.props(s.h2)}>{t('Denúncia recebida')}</h2><Text>{t('Guarda este código: é a única forma de veres aqui o estado da denúncia, e não volta a aparecer.')}</Text><p {...stylex.props(s.code)}>{code}</p><Line gap={8} wrap><Button variant="primary" icon={Copy} onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true), () => {})}>{copied ? t('Copiado') : t('Copiar o código')}</Button><Button onClick={() => { setCode(''); setCopied(false); set({ link: '', note: '', reason: undefined, good: false }); }}>{t('Fazer outra denúncia')}</Button></Line></Stack></section>
        : <><ol className="x-tres" style={INK}>{([[Send, 'Contas o que viste'], [UserRound, 'Uma pessoa analisa'], [KeyRound, 'Vês a resposta com o código']] as const).map(([icon, k]) => <li key={k}><Icon as={icon} size={20} />{t(k)}</li>)}</ol><form onSubmit={(e) => void send(e)}><Stack gap={24}>
          <div {...stylex.props(s.urgent)}><Text>{t('Se alguém está em perigo agora, liga 112. A linha SOS Voz Amiga atende no 213 544 545.')}</Text></div>
          <Field label={t('Ligação para o conteúdo')} hint={t('Abre a publicação, o perfil, a comunidade ou o encontro e copia o endereço. Se for um comentário, uma história ou uma mensagem, cola a ligação do perfil e explica em baixo.')} inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={600} value={f.link} onChange={(e) => set({ link: e.target.value })} />{away && <Text kind="small">{t('Este endereço não é do Largo. Só podemos agir sobre o que está aqui.')}</Text>}
          <Stack gap={12}><Text kind="strong">{t('O que se passa?')}</Text><Chips label={t('Motivo')} value={f.reason} onChange={(reason) => set({ reason })} options={(Object.keys(REASON) as Why[]).map((k) => [k, t(REASON[k])] as const)} /></Stack>
          <Area label={t('Porque achas que é ilegal ou vai contra as regras?')} hint={t('Pelo menos 20 caracteres. Quanto mais concreto, mais depressa se decide.')} required minLength={20} maxLength={2000} value={f.note} onChange={(e) => set({ note: e.target.value })} />
          <Stack gap={8}><div {...stylex.props(s.two)}><Field label={free ? t('O teu nome (opcional)') : t('O teu nome')} autoComplete="name" required={!free} minLength={2} maxLength={80} value={f.name} onChange={(e) => set({ name: e.target.value })} /><Field label={free ? t('O teu email (opcional)') : t('O teu email')} type="email" autoComplete="email" required={!free} maxLength={200} value={f.email} onChange={(e) => set({ email: e.target.value })} /></div><Text kind="muted">{free ? t('Neste motivo podes ficar anónimo.') : t('Só a equipa vê quem és. Apagamos o teu contacto seis meses depois da decisão.')}</Text></Stack>
          <CheckRow label={t('Confirmo, de boa-fé, que o que escrevi é verdade e está completo.')} checked={f.good} onChange={(good) => set({ good })} />
          <Wrong>{error}</Wrong><div><Button type="submit" variant="primary" disabled={busy}>{busy ? t('É só um instante…') : t('Enviar denúncia')}</Button></div>
        </Stack></form></>}
      <Follow />
    </div></Frame>
  );
}
