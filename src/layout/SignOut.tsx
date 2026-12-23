import * as stylex from '@stylexjs/stylex';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { reset } from '../api/server';
import { q } from '../api/queries';
import { c } from '../theme/tokens.stylex';
import { Button } from '../ui/controls';
import { Dialog } from '../ui/Dialog';
import { toast } from '../ui/toast';

const s = stylex.create({ text: { color: c.second, marginBottom: 20, textWrap: 'pretty' }, row: { display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 } });

export function SignOut({ onClose }: { onClose: () => void }) {
  const client = useQueryClient(), navigate = useNavigate();
  const leave = async () => {
    try {
      await reset();
      await navigate('/entrar');
      client.clear();
      client.setQueryData(q.me.queryKey, null);
    } catch (e) { toast((e as Error).message); }
  };
  return (
    <Dialog title="Sair e apagar tudo?" onClose={onClose}>
      <p {...stylex.props(s.text)}>Esta demonstração não tem servidor: o teu perfil, as publicações e as mensagens existem só neste navegador. Ao sair são apagados e os exemplos voltam ao início.</p>
      <div {...stylex.props(s.row)}><Button onClick={onClose}>Ficar</Button><Button variant="danger" onClick={leave}>Sair e apagar</Button></div>
    </Dialog>
  );
}
