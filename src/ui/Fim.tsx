// O fim de uma tarefa a sério: cinco pontos que se juntam num visto. Só aparece a quem a acabou agora.
import { Check, X } from 'lucide-react';
import type { CSSProperties } from 'react';
import { t } from '../lib/i18n';
import { c } from '../theme/tokens.stylex';
import { Icon, IconButton } from './controls';
import { Text } from './kit';
import './fim.css';

export const Fim = ({ title, children, onClose }: { title: string; children?: string; onClose?: () => void }) => <div className="ini-fim" style={{ '--act': c.act, '--on-act': c.onAct } as CSSProperties} role="status"><span aria-hidden="true">{[-2, -1, 0, 1, 2].map((n) => <i key={n} style={{ '--n': n } as CSSProperties} />)}<Icon as={Check} size={28} /></span><div><Text as="span" kind="strong">{title}</Text>{children && <Text as="span" kind="muted">{children}</Text>}</div>{onClose && <IconButton label={t('Fechar')} icon={X} size={18} onClick={onClose} />}</div>;
