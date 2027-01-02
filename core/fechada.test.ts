import { expect, it } from 'vitest';
import { world } from './mundo';

it('quem fecha a conta sai da linha do tempo dos amigos, e dela só fica o nome nas conversas', async () => {
  const w = world(); await w.befriend('ana', 'rui'); await w.as('rui', 'updateProfile', { bio: 'Toco bombo', work: 'Padeiro', city: 'Tomar' } as never);
  const chat = await w.as('ana', 'openChat', { who: 'rui' }); await w.as('rui', 'sendMessage', { chat: chat.id, text: 'até logo' });
  expect(JSON.stringify(await w.as('ana', 'getTimeline', {}))).toContain('Toco bombo');
  await w.as('rui', 'deactivate', undefined);
  const line = JSON.stringify(await w.as('ana', 'getTimeline', {})), talk = JSON.stringify(await w.as('ana', 'getChat', { id: chat.id }));
  expect(line).not.toContain('Rui'); expect(line).not.toContain('Toco bombo');
  expect(talk).toContain('Rui'); for (const t of ['Toco bombo', 'Padeiro', 'Tomar']) expect(talk).not.toContain(t);
});
