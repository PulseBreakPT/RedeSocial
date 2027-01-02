import { expect, it } from 'vitest';
import { rtcConfig } from './ice';

it('com servidor nosso, ninguém vê o IP de ninguém; sem ele, a ligação é direta', () => {
  const stun = { urls: 'stun:turn.lusorae.pt:3478' }, turn = { urls: ['turn:turn.lusorae.pt:3478'], username: 'u', credential: 'c' };
  expect(rtcConfig([stun, turn])).toEqual({ iceServers: [stun, turn], iceTransportPolicy: 'relay' });
  expect(rtcConfig([stun])).toEqual({ iceServers: [stun] }); expect(rtcConfig([])).toEqual({ iceServers: [] });
});
