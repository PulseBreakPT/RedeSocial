import * as stylex from '@stylexjs/stylex';
import { MessageCircleQuestion, Pencil } from 'lucide-react';
import { useGet } from '../api/queries';
import { t } from '../lib/i18n';
import { openComposer } from '../layout/composer-state';
import { bp, c, font } from '../theme/tokens.stylex';
import { Avatar, Button, Card, Go, GoButton, Icon } from '../ui/controls';
import { With } from './people';
import { topicWord } from './topic';

const s = stylex.create({
  box: {
    display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16,
    padding: { default: 24, [bp.phone]: 16 }, color: c.ink, backgroundColor: c.paper,
    backgroundImage: `linear-gradient(110deg, transparent, color-mix(in srgb, ${c.soft} 70%, transparent))`,
    '--tinta': c.link, '--luz': 'radial-gradient(50% 95% at 100% 0%, #000, transparent)',
  },
  head: { display: 'grid', gap: 6 },
  label: { display: 'flex', alignItems: 'center', gap: 6, color: c.link, fontSize: 13, fontWeight: 700 },
  title: {
    fontFamily: font.big, fontSize: { default: 27, [bp.phone]: 22 }, fontWeight: 700,
    lineHeight: 1.22, letterSpacing: '-.035em', textWrap: 'balance',
  },
  link: {
    textDecorationLine: { default: 'none', ':hover': 'underline' }, textUnderlineOffset: '0.14em',
    outlineWidth: { default: 0, ':focus-visible': 2 }, outlineStyle: 'solid', outlineColor: c.link, outlineOffset: 4, borderRadius: 4,
  },
  foot: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  status: { color: c.muted, fontSize: 14, fontWeight: 500 },
  acts: { display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginInlineStart: 'auto' },
  reply: { backgroundColor: { default: c.solid, ':hover:not(:disabled)': c.solidHover }, color: c.onSolid, borderRadius: 24, paddingInline: 16 },
  list: { display: 'grid', gap: 12 },
  said: { display: 'flex', alignItems: 'flex-start', gap: 10 },
  words: { paddingBlock: 8, paddingInline: 12, borderRadius: '6px 16px 16px', backgroundColor: c.inset, fontSize: 15, lineHeight: 1.4, overflowWrap: 'anywhere' },
  text: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
});

export const answer = (text: string) => openComposer('texto', { daily: text });

/** A pergunta que toda a gente recebe no mesmo dia, com as caras de quem já respondeu. */
export function Daily() {
  const { data } = useGet('getDaily');
  if (!data) return null;
  const { text, count, people, said, mine } = data;
  return <Card label={t('Pergunta do dia')}>
    <div data-mar {...stylex.props(s.box)}>
      <div {...stylex.props(s.head)}>
        <span {...stylex.props(s.label)}><Icon as={MessageCircleQuestion} size={18} />{t('Pergunta do dia')}</span>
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
        {count > said.length && <With who={people} of={count} say={count === 1 ? t('respondeu') : t('responderam')} />}
        <div {...stylex.props(s.acts)}>
          {(count > 0 || mine) && <GoButton small variant="text" to="/pergunta">{t('Ver respostas')}</GoButton>}
          {!mine && <Button small variant="primary" icon={Pencil} style={s.reply} onClick={() => answer(text)}>{t('Responder')}</Button>}
        </div>
      </div>
    </div>
  </Card>;
}
