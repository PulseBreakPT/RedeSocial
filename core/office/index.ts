import type { Ctx } from '../ctx';
import { DAY, HOUR } from '../text';
import { conteudo, sweepProofs } from './conteudo';
import { plataforma, sendDue } from './plataforma';
import { trabalho, vigiar } from './trabalho';
import { vida } from './vida';

export const office = { ...trabalho, ...conteudo, ...plataforma, ...vida };

/** O que se faz sozinho, de cinco em cinco minutos: alertas, comunicados com hora, provas fora do prazo, contas da hora e a cópia do dia. Nada disto decide sobre pessoas. */
export async function ronda(x: Ctx) {
  for (const job of [vigiar, sendDue, sweepProofs, beat]) try { job(x); } catch (e) { console.error('ronda', job.name, e); }
  if (x.env.copies && x.env.status?.().kind === 'servidor') { const last = (await x.env.copies.list()).find((c) => c.auto); if (!last || last.at < x.now - DAY) await x.env.copies.make(true); }
}
function beat(x: Ctx) {
  const m = x.env.status?.().minutes; if (!m) return; const h = Math.floor(x.now / HOUR), id = `h${h}`, into = Math.floor((x.now % HOUR) / 6e4) + 1, l = m.slice(-into), n = l.reduce((t, k) => t + k.n, 0); if (!n) return; const old = x.db.beats.get(id); if (old && old.n > n) return;
  x.db.beats.put({ id, at: h * HOUR, n, bad: l.reduce((t, k) => t + k.bad, 0), ms: Math.round(l.reduce((t, k) => t + k.ms * k.n, 0) / n), p95: Math.max(0, ...l.map((k) => k.ms)) }); for (const b of x.db.beats.all()) if (b.at < x.now - 62 * DAY) x.db.beats.del(b.id);
}
