/** Com TURN nosso, a chamada passa sempre por ele: ninguém fica a ver o endereço IP de ninguém. */
export const rtcConfig = (ice: RTCIceServer[]): RTCConfiguration => ({ iceServers: ice, ...(ice.some((s) => [s.urls].flat().some((u) => /^turns?:/.test(u))) && { iceTransportPolicy: 'relay' as const }) });
