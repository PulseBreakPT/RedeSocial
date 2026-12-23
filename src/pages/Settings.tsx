import * as stylex from '@stylexjs/stylex';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useMe } from '../api/queries';
import { Page } from '../layout/Page';
import { SignOut } from '../layout/SignOut';
import { setTheme, useThemeChoice } from '../lib/theme';
import { bp, c } from '../theme/tokens.stylex';
import { Button, Card, GoButton, Heading, Segments } from '../ui/controls';

const s = stylex.create({
  box: { maxWidth: 780, width: '100%', marginInline: 'auto' },
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px 24px', padding: { default: 24, [bp.phone]: 16 }, borderTopWidth: { default: 1, ':first-child': 0 }, borderTopStyle: 'solid', borderTopColor: c.rule },
  text: { flexGrow: 1, flexBasis: 260 },
  sub: { color: c.muted, fontSize: 14, textWrap: 'pretty', maxWidth: '52ch' },
});

export default function Settings() {
  const theme = useThemeChoice(), me = useMe(), [leaving, setLeaving] = useState(false);
  return (
    <Page title="Definições">
      <Card style={s.box}>
        <div {...stylex.props(s.row)}><div {...stylex.props(s.text)}><Heading>Tema</Heading><p {...stylex.props(s.sub)}>Automático segue o que está escolhido no teu dispositivo.</p></div>
          <Segments label="Tema" value={theme} onChange={setTheme} options={[['auto', 'Automático', Monitor], ['light', 'Claro', Sun], ['dark', 'Escuro', Moon]]} /></div>
        <div {...stylex.props(s.row)}><div {...stylex.props(s.text)}><Heading>Perfil</Heading><p {...stylex.props(s.sub)}>Nome, fotografia, cidade e o texto que os outros veem.</p></div><GoButton to={`/perfil/${me.id}`}>Abrir perfil</GoButton></div>
        <div {...stylex.props(s.row)}><div {...stylex.props(s.text)}><Heading>Dados desta demonstração</Heading><p {...stylex.props(s.sub)}>Não há servidor: tudo o que fazes fica só neste navegador, e as outras pessoas são fictícias. Sair apaga tudo.</p></div><Button variant="danger" onClick={() => setLeaving(true)}>Sair e apagar</Button></div>
      </Card>
      {leaving && <SignOut onClose={() => setLeaving(false)} />}
    </Page>
  );
}
