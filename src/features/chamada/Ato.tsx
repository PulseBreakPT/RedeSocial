import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon } from '../../ui/controls';

/** Um comando da chamada: redondo, grande e com o nome por baixo. `say` é a palavra que se vê; `label` é a frase inteira. */
export function Ato({ icon, label, say, tom, tecla, small, children, ...rest }: { icon: LucideIcon; label: string; say: string; /** Verde atende e entra, vermelho desliga e recusa. */ tom?: 'sim' | 'nao' | undefined; /** O atalho do teclado, que a dica mostra. */ tecla?: string | undefined; small?: boolean | undefined; children?: ReactNode } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style' | 'className'>) {
  return <button data-ui-chrome type="button" className="ch-ato" data-tom={tom} data-pequeno={small ? '' : undefined} data-dica={label === say ? undefined : label} data-tecla={tecla} aria-label={label} aria-keyshortcuts={tecla && tecla.length === 1 ? tecla : undefined} {...rest}><i><Icon as={icon} size={small ? 20 : 24} />{children}</i><span aria-hidden>{say}</span></button>;
}
