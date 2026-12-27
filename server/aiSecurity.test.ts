import { expect, it } from 'vitest';
import { brain } from './services';
import { config } from './config';

it('não cria adaptador de IA faturável com configuração legada de modelo', () => {
  expect(brain({...config,ai:{model:'synthetic-model-unused'}})).toBeUndefined();
});
