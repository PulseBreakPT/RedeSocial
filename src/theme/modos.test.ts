import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (f: string) => readFileSync(`src/${f}`, 'utf8');
const all = (dir: string): string[] => readdirSync(`src/${dir}`, { withFileTypes: true }).flatMap((f) => f.isDirectory() ? all(`${dir}${f.name}/`) : [dir + f.name]);

// De dia a moldura, os menus e as janelas são claros; à noite são escuros. Já foram pretos nos dois e quase não se notava a diferença.
describe('os dois temas são mesmo dois', () => {
  const css = read('theme/global.css');
  it('a moldura, o que flutua e o destaque mudam com o tema', () => {
    for (const name of ['--m', '--t', '--t2', '--peca', '--realce', '--mesa']) expect(css, name).toMatch(new RegExp(`${name}: light-dark\\(`));
  });
  it('nenhuma regra obriga a moldura a ser escura', () => {
    for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (/color-scheme: dark/.test(body!)) expect(sel).not.toMatch(/data-moldura|data-conversas|data-compacta|data-abas/);
  });
  it('à noite, o que está mais perto é mais claro', () => {
    const dark = (name: string) => parseInt(css.match(new RegExp(`${name}: light-dark\\(#\\w+, #(\\w{6})\\)`))![1]!.slice(0, 2), 16);
    expect(dark('--mesa')).toBeLessThan(dark('--m')); expect(dark('--m')).toBeLessThan(dark('--peca'));
  });
  it('as peças da moldura usam as cores do tema, e não um preto escrito à mão', () => {
    const frame = ['pages/social.css', 'pages/inbox.css', 'ui/liquido.css', 'ui/menu.css', 'layout/paleta.css', 'features/desk.css', 'features/ChatHead.tsx', 'features/ChatDock.tsx', 'layout/Shell.tsx', 'layout/Page.tsx', 'layout/Toasts.tsx', 'ui/Dialog.tsx'];
    const solid = /background(-color|Color)?: ?'?#(0f1117|14171f|171a21)(f0)?\b/;
    expect(frame.filter((f) => read(f).split('\n').some((l) => solid.test(l) && !l.includes('.i-atras')))).toEqual([]);
  });
  it('quem força o escuro tem uma imagem por trás', () => {
    const forced = all('').filter((f) => f.endsWith('.tsx') && /import \{[^}]*\bnight\b[^}]*\} from '[^']*theme\/themes'/.test(read(f))).sort();
    expect(forced).toEqual(['features/Albums.tsx', 'features/Calls.tsx', 'features/MediaEditor.tsx', 'features/PhotoBar.tsx', 'features/WeatherMore.tsx', 'features/admin/kit.tsx', 'features/story/Studio.tsx', 'features/story/Viewer.tsx', 'layout/Shell.tsx', 'pages/Denounce.tsx', 'pages/Live.tsx', 'pages/Videos.tsx']);
  });
});

it('o cimo da moldura tem uma luz para cada hora, nos dois temas', () => {
  const css = readFileSync('src/theme/global.css', 'utf8');
  for (const hora of ['aurora', 'poente', 'noite']) expect(css).toMatch(new RegExp(`data-hora=${hora}\\] \\{ --alvor: light-dark\\(#\\w{6}, #\\w{6}\\)`));
});

it('o que é meu na conversa é azul, e não preto', () => {
  for (const f of ['src/features/Bubble.tsx', 'src/features/Thread.tsx', 'src/features/conversa/envios.css']) expect(readFileSync(f, 'utf8')).toContain('var(--minha, light-dark(#2a5cea');
});
