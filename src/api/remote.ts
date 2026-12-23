import { Fault } from '../../core/schema';
import type { Live, MediaRow } from '../../core/index';
import type { Backend } from './backend';

type Body = { error?: string; code?: Fault['code'] };
const fail = (b: Body, status: number) => new Fault(b.error ?? (status === 0 ? 'Sem ligação à internet.' : 'Algo correu mal. Tenta outra vez.'), b.code ?? 'invalido');
async function post(path: string, body: unknown): Promise<unknown> {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? null) }).catch(() => { throw Object.assign(fail({}, 0), { offline: true }); });
  const j = await r.json().catch(() => ({})) as Body; if (!r.ok) throw fail(j, r.status); return j;
}
export const remote = (): Backend => ({
  rpc: (name, input) => post(`/api/rpc/${name}`, input), auth: (name, input) => post(`/api/auth/${name}`, input), url: (id) => `/media/${id}`,
  pay: async (cents) => (await post('/api/pagar', { cents }) as { url: string }).url,
  // XMLHttpRequest porque o fetch ainda não diz quanto já subiu.
  upload: (file, { onProgress, asFile, ai, ...info }) => new Promise<MediaRow>((ok, no) => {
    const q = new URLSearchParams(Object.entries(info).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])); if (asFile) q.set('ficheiro', '1'); if (ai) q.set('ai', '1');
    const r = new XMLHttpRequest(); r.open('POST', `/api/media?${q}`); r.responseType = 'json'; if (file.type) r.setRequestHeader('content-type', file.type); r.upload.onprogress = (e) => onProgress?.(e.loaded / e.total);
    r.onload = () => (r.status === 200 ? ok(r.response as MediaRow) : no(fail((r.response ?? {}) as Body, r.status))); r.onerror = () => no(fail({}, 0)); r.send(file);
  }),
  listen(on, connected) {
    let ws: WebSocket | undefined, wait = 500, timer = 0, over = false;
    const open = () => {
      ws = new WebSocket(`${location.origin.replace('http', 'ws')}/api/vivo`);
      ws.onopen = () => { wait = 500; connected(true); }; ws.onmessage = (e) => on(JSON.parse(String(e.data)) as Live);
      ws.onclose = (e) => { if (over) return; connected(false); if (e.code === 4001) { on({ t: 'saiu' }); return; } timer = window.setTimeout(open, wait * (0.7 + Math.random() * 0.6)); wait = Math.min(wait * 2, 20_000); };
    };
    const now = () => { if (ws?.readyState === WebSocket.CLOSED) { clearTimeout(timer); wait = 500; open(); } }; addEventListener('online', now); document.addEventListener('visibilitychange', now); open();
    return () => { over = true; clearTimeout(timer); removeEventListener('online', now); document.removeEventListener('visibilitychange', now); ws?.close(); };
  },
});
