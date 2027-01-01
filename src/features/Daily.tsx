import * as stylex from '@stylexjs/stylex';
import { CircleQuestionMark, Lock, Pencil } from 'lucide-react';
import { fire, useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { firstName } from '../lib/util';
import { openComposer } from '../layout/composer-state';
import { bp, c, font } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Go, GoButton, Icon } from '../ui/controls';
import { With } from './people';
import { topicWord } from './topic';

const s = stylex.create({
  box: {
    display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12,
    padding: { default: 16, [bp.phone]: 16 }, color: c.link, backgroundColor: c.paper,
  },
  head: { display: 'grid', gap: 8 },
  label: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700 },
  title: {
    color: c.ink, fontFamily: font.big, fontSize: { default: 25, [bp.phone]: 20 }, fontWeight: 700,
    lineHeight: 1.2, letterSpacing: '-.035em', textWrap: 'balance',
  },
  link: {
    textDecorationLine: { default: 'none', ':hover': 'underline' },
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 4, borderRadius: 6,
  },
  foot: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  lock: { display: 'flex', alignItems: 'center', gap: 8, flexBasis: '100%', color: c.second, fontSize: 14, fontWeight: 600 }, thin: { display: 'flex', alignItems: 'center', gap: 8, paddingBlock: 8 },
  status: { color: c.muted, fontSize: 14, fontWeight: 500 },
  acts: { display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginInlineStart: 'auto' },
  reply: { borderRadius: 99, paddingInline: 16 },
  list: { display: 'grid', gap: 8, color: c.ink },
  said: { display: 'flex', alignItems: 'flex-start', gap: 8 },
  words: { paddingBlock: 8, paddingInline: 12, borderRadius: 16, backgroundColor: c.inset, fontSize: 16, lineHeight: 1.4, overflowWrap: 'anywhere' },
  asks: { color: c.ink, backgroundColor: c.paper }, ask: { display: 'flex', alignItems: 'center', gap: 12, paddingBlock: 12, paddingInline: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: c.edge },
  askText: { display: 'grid', flexGrow: 1, flexBasis: 0, minWidth: 0, fontSize: 16, fontWeight: 600, lineHeight: 1.35, overflowWrap: 'anywhere' },
  text: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
});

export const answer = (text: string) => openComposer('texto', { daily: text });

/** A pergunta que toda a gente recebe no mesmo dia, com as caras de quem já respondeu. */
export function Daily() {
  const { data } = useGet('getDaily');
  if (!data) return null;
  const { text, count, people, said, mine, pass, by, asks } = data, shut = !mine && count > 0, skip = (on: boolean) => fire('passDaily', { on });
  if (pass && !mine) return <Card label={t('Pergunta do dia')}><div {...stylex.props(s.box, s.thin)}><span {...stylex.props(s.status)}>{t('Hoje passaste a pergunta do dia')}</span><div {...stylex.props(s.acts)}><Button small variant="text" onClick={() => skip(false)}>{t('Afinal respondo')}</Button></div></div></Card>;
  return <Card label={t('Pergunta do dia')}>
    <div {...stylex.props(s.box)}>
      <div {...stylex.props(s.head)}>
        <span {...stylex.props(s.label)}><Icon as={CircleQuestionMark} size={18} />{t('Pergunta do dia')}{by && <span {...stylex.props(s.status)}>{t('por {name}', { name: by.name })}</span>}</span>
        <h2 {...stylex.props(s.title)}><Go to="/pergunta" style={s.link}>{t(text)}</Go></h2>
      </div>
      {said.length > 0 && <ul {...stylex.props(s.list)}>
        {said.map((k) => <li key={k.id}>
          <Go to={`/p/${k.id}`} style={s.said}>
            <Avatar who={k.person} size={32} />
            <span {...stylex.props(s.words)}>
              <strong>{k.person.name}</strong>
              {k.common && <span {...stylex.props(s.status)}>, {t('também gosta de {topic}', { topic: topicWord(k.common) })}</span>}
              <span {...stylex.props(s.text)}>{k.text}</span>
            </span>
          </Go>
        </li>)}
      </ul>}
      <div {...stylex.props(s.foot)}>
        {count === 0 && <span {...stylex.props(s.status)}>{mine ? t('Já respondeste') : t('Ainda sem respostas')}</span>}
        {shut && <span {...stylex.props(s.lock)}><Icon as={Lock} size={16} />{t('Responde para veres as respostas')}</span>}
        {count > said.length && <With who={people} of={count} say={count === 1 ? t('respondeu') : t('responderam')} />}
        <div {...stylex.props(s.acts)}>
          {!mine && <Button small variant="text" onClick={() => skip(true)}>{t('Hoje passo')}</Button>}
          {mine && <GoButton small variant="text" to="/pergunta">{t('Ver respostas')}</GoButton>}
          {!mine && <Button small variant="primary" icon={Pencil} style={s.reply} onClick={() => answer(text)}>{t('Responder')}</Button>}
        </div>
      </div>
    </div>
    {asks.length > 0 && <ul {...stylex.props(s.asks)}>{asks.map((q) => <li key={q.id} {...stylex.props(s.ask)}><Avatar who={q.by} size={32} /><span {...stylex.props(s.askText)}><small {...stylex.props(s.status)}>{t('{name} pergunta', { name: firstName(q.by.name) })}</small><Go to={`/pergunta?feita=${q.id}`} style={s.link}>{q.text}</Go></span><Button small onClick={() => openComposer('texto', { asked: { id: q.id, text: q.text } })}>{t('Responder')}</Button></li>)}</ul>}
  </Card>;
}
