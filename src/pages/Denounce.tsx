// Denunciar conteúdo sem ter conta, e saber depois em que pé está (Regulamento (UE) 2022/2065, art. 16.º).
import * as stylex from '@stylexjs/stylex';
import { Copy } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { auth, DEMO, type AuthIn, type AuthOut } from '../api/backend';
import { CHILD_REPORT_HINT, REASON } from '../features/Report';
import { Frame } from '../legal/Frame';
import { CHILD_SAFETY_CONTACT, USER_CONTACT } from '../legal/dono';
import { t } from '../lib/i18n';
import { shortDay } from '../lib/util';
import { kept, useKeep } from '../lib/view';
import { night } from '../theme/themes';
import { bp, c, font } from '../theme/tokens.stylex';
import { Area, Button, Field } from '../ui/controls';
import { CheckRow, Chips, Line, Stack, Text, Wrong } from '../ui/kit';
import '../features/plus.css';

type Why = AuthIn<'denounce'>['reason'];
const s = stylex.create({
  text: { display: 'grid', gap: 12, maxWidth: 820 }, h2: { fontSize: { default: 31, [bp.phone]: 25 }, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-.035em' },
  two: { display: 'grid', gridTemplateColumns: { default: 'repeat(2, minmax(0, 1fr))', [bp.phone]: 'minmax(0, 1fr)' }, gap: 16 }, urgent: { padding: 16, borderRadius: 16, backgroundColor: c.inset },
  code: { width: '100%', minWidth: 0, borderWidth: 0, color: c.ink, userSelect: 'text', padding: 24, borderRadius: 16, backgroundColor: c.inset, fontFamily: font.big, fontSize: { default: 31, [bp.phone]: 20 }, fontWeight: 700, textAlign: 'center' }, follow: { display: 'grid', gap: 16 },
});

function Follow() {
  const [code, setCode] = useState(''), [checked, setChecked] = useState(''), [status, setStatus] = useState<AuthOut<'denounced'>>(), [error, setError] = useState(''), [more, setMore] = useState(''), [sent, setSent] = useState(false), [busy,setBusy] = useState(false), said = checked === code ? status : undefined;
  const add = async (e: FormEvent) => { e.preventDefault(); if (!said || busy) return; setBusy(true); setError(''); try { if (said.state === 'aberta') { await auth('denounceMore', { code: checked, text: more }); setSent(true); } else if (!said.acted && !said.appeal) { setStatus(await auth('denounceAppeal', { code: checked, text: more })); } setMore(''); } catch (x) { setError(t((x as Error).message)); } finally { setBusy(false); } };
  const look = async (e: FormEvent) => { e.preventDefault(); if(busy)return; const entered=code; setBusy(true); setError(''); setStatus(undefined); setSent(false); try { const result=await auth('denounced', { code:entered }); setChecked(entered); setStatus(result); } catch (x) { setError(t((x as Error).message)); } finally { setBusy(false); } };
  const canAppeal=said?.state==='fechada'&&!said.acted&&!said.appeal;
  return <section {...stylex.props(s.follow)}><h2 {...stylex.props(s.h2)}>{t('Já denunciaste?')}</h2><form onSubmit={(e) => void look(e)}><Stack gap={24}><Field label={t('Código da denúncia')} hint={t('Tem doze letras e números, por exemplo ABCD-EFGH-2345.')} autoComplete="off" autoCapitalize="characters" spellCheck={false} required minLength={12} maxLength={20} value={code} disabled={busy} onChange={(e) => {setCode(e.target.value); setStatus(undefined);setMore('');setSent(false);}} /><Wrong>{error}</Wrong><div><Button type="submit" disabled={busy}>{t('Ver o estado')}</Button></div></Stack></form>
    <div role="status">{more && !said && !busy && <Text kind="muted">{t('O texto que ainda não enviaste continua nesta página. Volta a verificar o estado para continuar.')}</Text>}{said && <div {...stylex.props(s.urgent)}><Text kind="strong">{said.state === 'aberta' ? t('Em análise') : said.acted ? t('Analisada: tomámos medidas') : t('Analisada: não aplicámos uma medida')}</Text><Text kind="muted">{t(REASON[said.reason as Why])}, {t('enviada a {date}', { date: shortDay(said.at) })}{said.closed && `, ${t('decidida a {date}', { date: shortDay(said.closed) })}`}</Text>{said.why && <Text>{said.why}</Text>}{said.appeal && <Text>{said.appeal.state==='aberto'?t('Recurso em análise'):said.appeal.state==='aceite'?t('Recurso aceite'):t('Recurso recusado')}{said.appeal.answer && `: ${said.appeal.answer}`}</Text>}</div>}</div>{(said?.state === 'aberta'||canAppeal) && <form onSubmit={(e) => void add(e)}><Stack gap={24}>{said.reason==='menores'&&<Text>{t(CHILD_REPORT_HINT)}</Text>}<Area label={canAppeal?t('Explica porque não concordas'):t('Juntar informação')} hint={canAppeal?t('Uma pessoa reaprecia a denúncia. Não é aplicada uma sanção automática.'):t('Uma ligação, uma data ou o que faltou dizer. Junta-se à mesma denúncia.')} required minLength={10} maxLength={1000} value={more} onChange={(e) => { setMore(e.target.value); setSent(false); }} /><Line gap={12}><Button variant="primary" type="submit" disabled={busy}>{canAppeal?t('Recorrer'):t('Juntar')}</Button><span role="status">{sent && t('Junto à denúncia.')}</span></Line></Stack></form>}</section>;
}

/** Um recibo de uma só apresentação: a cópia é voluntária e a alternativa é local. */
function Receipt({ code, another }: { code: string; another: () => void }) {
  const [copy, setCopy] = useState<'idle' | 'pending' | 'done' | 'error'>('idle'), copying = useRef(false), heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const transfer = async () => {
    if (copying.current) return;
    copying.current = true; setCopy('pending');
    try { await navigator.clipboard.writeText(code); setCopy('done'); } catch { setCopy('error'); }
    finally { copying.current = false; }
  };
  return <section aria-labelledby="recibo-denuncia"><Stack gap={16}><h2 ref={heading} id="recibo-denuncia" tabIndex={-1} {...stylex.props(s.h2)}>{t('Denúncia recebida')}</h2><Text>{t('Guarda este código: é a única forma de veres aqui o estado da denúncia, e não volta a aparecer. Não o partilhes com outras pessoas.')}</Text><input aria-label={t('Código de acompanhamento')} readOnly value={code} autoComplete="off" spellCheck={false} onFocus={(e) => e.currentTarget.select()} {...stylex.props(s.code)} /><Line gap={8} wrap><Button variant="primary" icon={Copy} disabled={copy === 'pending'} onClick={() => void transfer()}>{copy === 'done' ? t('Copiado') : t('Copiar o código')}</Button><Button onClick={another}>{t('Fazer outra denúncia')}</Button></Line><div role="status">{copy === 'pending' && t('A copiar o código…')}{copy === 'done' && t('Código copiado.')}</div><Wrong>{copy === 'error' && t('Não foi possível copiar. Seleciona o código no campo acima e copia-o manualmente.')}</Wrong></Stack></section>;
}
/** Não recolher relatos reais, códigos de seguimento nem contactos na demonstração pública: não há equipa a recebê-los. */
function DemoNotice(){return <Frame path="/denunciar" title={t('Denunciar conteúdo')} lead={t('A demonstração não recebe denúncias reais.')} facts={[t('Demonstração'),t('Sem envio')]}><div data-folhas><section><Stack gap={24}>
  <Text>{t('Não introduzas informação pessoal, ligações privadas, relatos reais ou códigos de denúncias aqui. Esta demonstração não comunica com a equipa nem permite acompanhar casos reais.')}</Text>
  <Text>{t('Se tens acesso à beta privada do Lusorae, usa Denunciar no conteúdo, ou o ')}<a href="https://lusorae.pt/denunciar">{t('formulário do serviço real')}</a>{t(' (pode exigir acesso à beta e não está disponível nesta demonstração).')}</Text>
  {USER_CONTACT&&<Text>{t('Para outras preocupações, podes contactar ')}<a href={`mailto:${USER_CONTACT}`}>{USER_CONTACT}</a>.</Text>}
  {CHILD_SAFETY_CONTACT&&<Text>{t('Para preocupações de segurança infantil no Lusorae: ')}<a href={`mailto:${CHILD_SAFETY_CONTACT}`}>{CHILD_SAFETY_CONTACT}</a>{t('. Indica apenas referências e o contexto necessário, sem anexar material suspeito.')}</Text>}
  <Text>{t(CHILD_REPORT_HINT)}</Text>
  <Text>{t('Para denunciar conteúdo ilegal na Internet, incluindo possível material de abuso sexual de menores, existe também o ')}<a href="https://www.internetsegura.pt/lis/denunciar-conteudo-ilegal">{t('formulário da Linha Internet Segura')}</a>.</Text>
  <Text>{t('A denúncia online não substitui os serviços de emergência. Em Portugal, se alguém está em perigo imediato, liga 112.')}</Text>
</Stack></section></div></Frame>;}
export default function Denounce(){return DEMO?<DemoNotice/>:<DenounceForm/>;}
function DenounceForm() {
  const submitting = useRef(false);
  const [params] = useSearchParams(), [old] = useState(() => kept.read<{ link: string; note: string; reason: Why }>('denuncia')), [f, setF] = useState({ link: params.get('ligacao') ?? old.link ?? '', reason: (Object.keys(REASON) as Why[]).find((k) => k === (params.get('motivo') ?? old.reason)), note: old.note ?? '', name: '', email: '', good: false }), set = (x: Partial<typeof f>) => { if (!submitting.current) setF((o) => ({ ...o, ...x })); }, [busy, setBusy] = useState(false), [error, setError] = useState(''), [code, setCode] = useState(''), free = f.reason === 'menores';
  // O que se escreveu aguenta uma ida às Regras. O nome e o email não se guardam. O que vem na ligação manda.
  useKeep('denuncia', code ? {} : { link: f.link, note: f.note, reason: f.reason });
  let away = false; try { away = f.link.includes('://') && new URL(f.link).host !== location.host; } catch { /* ainda a escrever */ }
  const send = async (e: FormEvent) => {
    e.preventDefault(); if (submitting.current) return; if (!f.reason) return setError(t('Escolhe um motivo.')); if (!f.good) return setError(t('Confirma que o que escreveste é verdade, tanto quanto sabes.')); submitting.current = true; setBusy(true); setError('');
    try { setCode((await auth('denounce', { link: f.link, reason: f.reason, note: f.note, good: true, ...(f.name.trim() && { name: f.name }), ...(f.email.trim() && { email: f.email }) })).code); kept.drop('denuncia'); setF({ link: '', note: '', reason: undefined, name: '', email: '', good: false }); scrollTo({ top: 0 }); } catch (x) { setError(t((x as Error).message)); } finally { submitting.current = false; setBusy(false); }
  };
  return (
    <Frame path="/denunciar" title={t('Denunciar conteúdo')} lead={t('Não precisas de ter conta. Uma pessoa da equipa analisa e responde-te.')} facts={[t('Sem conta'), t('Lido por uma pessoa')]}><div data-folhas {...stylex.props(s.text)}>
      {code ? <Receipt code={code} another={() => { setCode(''); set({ link: '', note: '', reason: undefined, name: '', email: '', good: false }); }} />
        : <section className="q-queixa"><Text>{t('Contas o que viste e uma pessoa da equipa analisa. No fim damos-te um código, para veres a resposta quando quiseres.')}</Text><form onSubmit={(e) => void send(e)}><fieldset disabled={busy} aria-label={t('Dados da denúncia')} style={{ minWidth: 0 }}><Stack gap={24}>
          <div data-urgente {...stylex.props(night, s.urgent)}><Text>{t('Se alguém está em perigo agora, liga 112. A linha 1411 é gratuita e atende a qualquer hora.')}</Text></div>
          <Field label={t('Ligação para o conteúdo')} hint={t('Abre a publicação, o perfil, a comunidade ou o encontro e copia o endereço. Se for um comentário, uma história ou uma mensagem, cola a ligação do perfil e explica em baixo.')} inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={600} value={f.link} onChange={(e) => set({ link: e.target.value })} />{away && <Text kind="small">{t('Este endereço não é do Lusorae. Só podemos agir sobre o que está aqui.')}</Text>}
          <Stack gap={12}><Text kind="strong">{t('O que se passa?')}</Text><Chips label={t('Motivo')} value={f.reason} onChange={(reason) => set({ reason })} options={(Object.keys(REASON) as Why[]).map((k) => [k, t(REASON[k])] as const)} />{f.reason === 'menores' && <Text>{t(CHILD_REPORT_HINT)}</Text>}{f.reason === 'assedio' && <Text kind="muted">{t('Se é contigo, fala com alguém: o 116 111 ajuda crianças e jovens, e a APAV, no 116 006, qualquer pessoa.')}</Text>}</Stack>
          <Area label={t('Porque achas que é ilegal ou vai contra as regras?')} hint={t('Pelo menos 20 caracteres. Quanto mais concreto, mais depressa se decide.')} required minLength={20} maxLength={2000} value={f.note} onChange={(e) => set({ note: e.target.value })} />
          <Stack gap={8}><div {...stylex.props(s.two)}><Field label={free ? t('O teu nome (opcional)') : t('O teu nome')} autoComplete="name" required={!free} minLength={2} maxLength={80} value={f.name} onChange={(e) => set({ name: e.target.value })} /><Field label={free ? t('O teu email (opcional)') : t('O teu email')} type="email" autoComplete="email" required={!free} maxLength={200} value={f.email} onChange={(e) => set({ email: e.target.value })} /></div><Text kind="muted">{free ? t('Neste motivo podes omitir o nome e o email. Evita dados que te identifiquem sem necessidade.') : t('A equipa autorizada trata o teu contacto de forma confidencial, sem o mostrar automaticamente à pessoa denunciada. Existem exceções legais estritamente necessárias. O prazo normal de conservação do contacto é de cerca de seis meses após a decisão.')}</Text></Stack>
          <CheckRow label={t('Confirmo, de boa-fé, que o que escrevi é verdade e está completo.')} checked={f.good} onChange={(good) => set({ good })} />
          <Wrong>{error}</Wrong><div><Button type="submit" variant="primary" disabled={busy}>{busy ? t('É só um instante…') : t('Enviar denúncia')}</Button></div>
        </Stack></fieldset><div role="status" style={busy ? undefined : { position: 'absolute' }}>{busy && <Text kind="muted">{t('A enviar a denúncia. Aguarda a confirmação; os campos ficam temporariamente bloqueados.')}</Text>}</div></form></section>}
      <Follow />
    </div></Frame>
  );
}
