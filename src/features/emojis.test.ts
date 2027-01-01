import { expect, it } from 'vitest';
import { EMOJI } from '../../core/chats';
import { everyEmoji } from './Emojis';
it('todos os emojis da lista servem para reagir e nenhum está repetido', () => {
  expect(everyEmoji.length).toBeGreaterThan(350); expect(everyEmoji.filter((e) => !EMOJI.test(e))).toEqual([]);
  expect(everyEmoji.filter((e, i) => everyEmoji.indexOf(e) !== i)).toEqual([]);
});
