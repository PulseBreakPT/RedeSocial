// O disco nunca pode encher por causa de vídeos: se enchesse, a base de dados parava e com ela o site inteiro.
import { existsSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { Fault } from '../core/schema';
import type { Config } from './config';

/** 75% avisa o operador, 85% põe em pausa vídeos, áudios e ficheiros, 95% põe em pausa tudo o que se envia. Ler e escrever texto nunca pára por isto. */
export const ESPACO = { aviso: 0.75, pesados: 0.85, tudo: 0.95 } as const;
/** As pastas onde crescem os ficheiros e a base. De uma base noutra máquina não se sabe o espaço. */
export function pastas(cfg: Pick<Config, 'database' | 'mediaInDb' | 'dir' | 'media'>): string[] {
  let local = false; if (cfg.database) try { local = ['localhost', '127.0.0.1', '[::1]', ''].includes(new URL(cfg.database).hostname); } catch { /* ligação noutro formato */ }
  const base = cfg.database ? (local ? [['/var/lib/postgresql', '/'].find((p) => existsSync(p))!] : []) : [cfg.dir]; return [...new Set([...base, ...(cfg.mediaInDb ? [] : [cfg.media])])];
}
/** A parte ocupada do disco mais cheio, de 0 a 1. Conta como o `df`: o que só o administrador pode usar não está livre. */
export function disco(dirs: string[], measure = async (dir: string) => { const s = await statfs(dir); const used = s.blocks - s.bfree; return used / Math.max(1, used + s.bavail); }) {
  let at = 0, last: number | undefined;
  return async (now = Date.now()) => { if (now - at > 30_000) { at = now; const all = (await Promise.all(dirs.map((d) => measure(d).catch(() => undefined)))).filter((n): n is number => n !== undefined); last = all.length ? Math.max(...all) : undefined; } return last; };
}
export function cabe(used: number | undefined, heavy: boolean) {
  if (used === undefined) return;
  if (used >= ESPACO.tudo) throw new Fault('Os envios estão em pausa por falta de espaço no servidor. O resto continua a funcionar.', 'limite');
  if (heavy && used >= ESPACO.pesados) throw new Fault('Os vídeos, os áudios e os ficheiros estão em pausa por falta de espaço no servidor. Podes continuar a escrever e a enviar fotografias.', 'limite');
}
