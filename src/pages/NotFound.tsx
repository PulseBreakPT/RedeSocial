import { SearchX } from 'lucide-react';
import { Page } from '../layout/Page';
import { Card, Empty, GoButton } from '../ui/controls';

export default function NotFound() {
  return <Page title="Página não encontrada"><Card><Empty icon={SearchX} title="Este endereço não existe" action={<GoButton to="/" variant="primary">Ir para o início</GoButton>}>Pode ter sido apagado ou escrito com um engano.</Empty></Card></Page>;
}
