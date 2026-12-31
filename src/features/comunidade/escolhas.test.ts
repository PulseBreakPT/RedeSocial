import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DEFAULTS } from '../../../core/ctx';
import type { Me } from '../../../core/types';
import { START } from '../../lib/prefs';
import { efeito, ESCOLHAS, ESTADO, procurar } from './escolhas';
const me = (x: Partial<typeof DEFAULTS> = {}) => ({ minor: false, settings: { ...DEFAULTS, ...x } }) as unknown as Me;
const find = (name: string) => ESCOLHAS.find((k) => k.name === name)!;
it('cada escolha do mapa existe na página com o mesmo nome, para a procura não levar a lado nenhum', () => {
  const page = readFileSync('src/pages/Settings.tsx', 'utf8');
  expect(ESCOLHAS.filter((k) => !page.includes(`t('${k.name}')`) && !page.includes(`'${k.name}'`)).map((k) => k.name)).toEqual([]);
  expect(ESCOLHAS.filter((k) => !page.includes(`['${k.sec}', t('`)).map((k) => k.sec)).toEqual([]);
});
it('encontra pela palavra de todos os dias, sem acentos, e põe primeiro a que a tem no nome', () => {
  expect(procurar('visto').map((k) => k.name)).toEqual(['Confirmações de leitura']);
  expect(procurar('silencio')[0]!.name).toBe('Horas de silêncio');
  expect(procurar('aniversário').some((k) => k.sec === 'privacidade')).toBe(true);
  expect(procurar('')).toEqual([]); expect(procurar('xilofone')).toEqual([]);
});
it('diz como cada escolha está agora', () => {
  expect(find('Conta privada').now!(me({ privado: true }), START)).toBe('Ligado');
  expect(find('Escrever-te diretamente').now!(me({ mensagens: 'amigos' }), START)).toBe('Amigos');
  expect(find('Horas de silêncio').now!(me({ silencio: { de: 22, ate: 8 } }), START)).toBe('Das 22h às 8h');
  expect(ESTADO.privacidade!(me({ privado: false }), START)).toBe('Conta aberta');
});
it('tudo o que abre uma proteção continua a ser perguntado antes; o que fecha não', () => {
  for (const x of [{ privado: false }, { lidas: true }, { autoplay: true }, { esconderGostos: false }, { mensagens: 'todos' }, { pedidos: 'todos' }, { sensivel: true }] as const) expect(efeito(x)?.title, JSON.stringify(x)).toBeTruthy();
  for (const x of [{ privado: true }, { lidas: false }, { autoplay: false }, { esconderGostos: true }, { mensagens: 'amigos' }, { pedidos: 'ninguem' }, { sensivel: false }, { som: true }] as const) expect(efeito(x), JSON.stringify(x)).toBeUndefined();
});
