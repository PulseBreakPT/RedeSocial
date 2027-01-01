// Descodificação opcional de ondas: carrega apenas quando uma gravação é apresentada.
const drawn = new Map<string, Promise<number[] | undefined>>();
/** Quão alto soa cada parte, de 0 a 100. Só para o que já está no aparelho ou é pequeno; sem som, não devolve nada. */
export async function loudness(from: Blob | string, n: number): Promise<number[] | undefined> {
  try {
    let file = from as Blob; if (typeof from === 'string') { const r = await fetch(from); if (!r.ok || Number(r.headers.get('content-length')) > 2e7) return void r.body?.cancel(); file = await r.blob(); } if (file.size > 6e7) return;
    // A 8 kHz chega para ver onde se fala, e três minutos ocupam pouca memória.
    const wave = (await new OfflineAudioContext(1, 1, 8_000).decodeAudioData(await file.arrayBuffer())).getChannelData(0), step = Math.floor(wave.length / n); if (!step) return;
    const list = Array.from({ length: n }, (_, i) => { let sum = 0; for (let k = i * step; k < (i + 1) * step; k += 4) sum += wave[k]! ** 2; return Math.sqrt(sum / (step / 4)); }), top = Math.max(...list);
    return top < 0.002 ? undefined : list.map((x) => Math.round((x / top) * 100));
  } catch { return; }
}
/** A forma do som, em 28 barras. Sem ela, quem mostra usa uma inventada. */
export function peaks(id: string, src: string): Promise<number[] | undefined> {
  let job = drawn.get(id); if (job) return job;
  job = (async () => { try { const data = await (await fetch(src)).arrayBuffer(); if (data.byteLength > 6e6) return; const wave = (await new OfflineAudioContext(1, 1, 16_000).decodeAudioData(data)).getChannelData(0), n = 28, step = Math.floor(wave.length / n); if (!step) return; const list = Array.from({ length: n }, (_, i) => { let sum = 0; for (let k = i * step; k < (i + 1) * step; k += 8) sum += wave[k]! ** 2; return Math.sqrt(sum / (step / 8)); }), top = Math.max(...list, 0.01); return list.map((x) => 14 + (x / top) * 86); } catch { return undefined; } })();
  drawn.set(id, job); return job;
}

