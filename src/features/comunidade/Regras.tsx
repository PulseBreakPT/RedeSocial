// Regras que juntam condições: «se for o primeiro dia e levar ligação, espera pela equipa».
import { Plus, Trash2, X } from 'lucide-react';
import type { In } from '../../api/backend';
import { t } from '../../lib/i18n';
import { Button, Field, IconButton } from '../../ui/controls';
import { Line, Select, Stack, Text } from '../../ui/kit';
import { INK } from '../ink';
import './gestao.css';

type Combo = NonNullable<In<'updateGroup'>['combos']>[number]; type Cond = Combo['when'][number]; type Kind = Cond['k'];
const KINDS: [Kind, string, number?, string?][] = [['membro', 'Entrou na comunidade há menos de', 7, 'Dias'], ['conta', 'Conta criada há menos de', 7, 'Dias'], ['primeira', 'Ainda não publicou aqui'], ['vezes', 'Já publicou aqui, em 24 horas', 3, 'Vezes'], ['palavra', 'Usa uma expressão'], ['ligacao', 'Leva uma ligação'], ['imagem', 'Leva fotografia ou vídeo'], ['semImagem', 'Não leva fotografia nem vídeo'], ['curta', 'Tem menos de', 20, 'Letras']];
const of = (k: Kind) => KINDS.find(([x]) => x === k)!, fresh = (k: Kind): Cond => ({ k, ...(of(k)[2] && { n: of(k)[2] }) });
export function Regras({ value, onChange }: { value: Combo[]; onChange: (v: Combo[]) => void }) {
  const set = (i: number, x: Partial<Combo>) => onChange(value.map((r, k) => (k === i ? { ...r, ...x } : r)));
  return <Stack gap={12}><Text kind="strong">{t('Regras com condições')}</Text><Text kind="small">{t('Cada regra só atua quando se cumpre tudo o que lá puseres. Quem modera fica de fora.')}</Text>
    {value.map((r, i) => { const when = (j: number, c: Cond) => set(i, { when: r.when.map((o, k) => (k === j ? c : o)) }), left = KINDS.filter(([k]) => !r.when.some((c) => c.k === k)); return <fieldset key={r.id ?? i} className="g-regra" style={INK}><legend>{t('Regra {n}', { n: i + 1 })}</legend>
      <Select label={t('Em que se aplica')} value={r.on} onChange={(on) => set(i, { on, ...(on !== 'publicacao' && r.then === 'espera' && { then: 'avisa' as const }) })} options={[['publicacao', t('Publicações')], ['comentario', t('Comentários')], ['tudo', t('Publicações e comentários')]]} />
      {r.when.map((c, j) => { const [, , n, unit] = of(c.k); return <div key={c.k} className="g-cond"><Select label={j ? t('e') : t('Se')} value={c.k} onChange={(k) => when(j, fresh(k))} options={KINDS.filter(([k]) => k === c.k || left.some(([x]) => x === k)).map(([k, name]) => [k, t(name)] as const)} />{n !== undefined && <Field label={t(unit!)} type="number" min={1} max={365} required value={c.n || ''} onChange={(e) => when(j, { k: c.k, n: Number(e.target.value) })} />}{c.k === 'palavra' && <Field label={t('Expressões, com vírgulas')} required maxLength={200} value={c.t ?? ''} onChange={(e) => when(j, { k: c.k, t: e.target.value })} />}{r.when.length > 1 && <IconButton label={t('Tirar condição')} icon={X} onClick={() => set(i, { when: r.when.filter((_, k) => k !== j) })} />}</div>; })}
      {r.when.length < 5 && left.length > 0 && <div><Button small variant="text" icon={Plus} onClick={() => set(i, { when: [...r.when, fresh(left[0]![0])] })}>{t('Juntar condição')}</Button></div>}
      <Select label={t('Então')} value={r.then} onChange={(then) => set(i, { then })} options={[...(r.on === 'publicacao' ? [['espera', t('Espera pela equipa')] as const] : []), ['avisa', t('Sai, e a equipa recebe um aviso')], ['recusa', t('Não deixa publicar')]]} />
      {r.then === 'recusa' && <Field label={t('O que dizemos à pessoa (opcional)')} maxLength={160} value={r.say ?? ''} onChange={(e) => set(i, { say: e.target.value })} />}
      <Line end><Button small variant="text" icon={Trash2} onClick={() => onChange(value.filter((_, k) => k !== i))}>{t('Tirar a regra')}</Button></Line>
    </fieldset>; })}
    {value.length < 10 && <div><Button small icon={Plus} onClick={() => onChange([...value, { on: 'publicacao', when: [fresh('membro'), fresh('ligacao')], then: 'espera' }])}>{t('Nova regra')}</Button></div>}
  </Stack>;
}
