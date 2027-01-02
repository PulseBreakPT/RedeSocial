import { expect, it } from 'vitest';
import { tomDoAviso } from './aviso-tom';

it('um aviso diz-se pelo desenho certo, e um erro é sempre um erro', () => {
  const says = { 'Guardado.': 'guardado', 'Está guardado.': 'guardado', 'Não foi possível guardar.': 'erro', 'Não deu para enviar.': 'erro', 'Ligação copiada.': 'copiado', 'Enviado a 3 pessoas.': 'enviado', 'Publicação apagada.': 'tirado', 'Chamada desmarcada. Fica para outro dia.': 'tirado', 'Encontro marcado. Ana já tem o convite.': 'marcado', 'Fica para depois. Volto a lembrar-te daqui a 4 horas.': 'tempo', 'Essa hora já lá vai. Escolhe outra.': 'erro', 'Olá': 'nota' } as const;
  for (const [text, tom] of Object.entries(says)) expect(tomDoAviso(text), text).toBe(tom);
});
