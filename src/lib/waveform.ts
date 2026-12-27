// Descodificação opcional de ondas: carrega apenas quando uma gravação é apresentada.
const drawn = new Map<string, Promise<number[] | undefined>>();
/** A forma do som, em 28 barras. Sem ela, quem mostra usa uma inventada. */
export function peaks(id: string, src: string): Promise<number[] | undefined> {
  let job = drawn.get(id); if (job) return job;
  job = (async () => { try { const data = await (await fetch(src)).arrayBuffer(); if (data.byteLength > 6e6) return; const wave = (await new OfflineAudioContext(1, 1, 16_000).decodeAudioData(data)).getChannelData(0), n = 28, step = Math.floor(wave.length / n); if (!step) return; const list = Array.from({ length: n }, (_, i) => { let sum = 0; for (let k = i * step; k < (i + 1) * step; k += 8) sum += wave[k]! ** 2; return Math.sqrt(sum / (step / 8)); }), top = Math.max(...list, 0.01); return list.map((x) => 14 + (x / top) * 86); } catch { return undefined; } })();
  drawn.set(id, job); return job;
}

