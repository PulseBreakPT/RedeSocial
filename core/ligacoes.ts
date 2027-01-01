// Endereços que parecem outros, ou que escondem para onde vão. À parte, porque se verifica em qualquer página ao tocar numa ligação.
/** Sítios por quem mais se tentam fazer passar. */
const KNOWN = ['lusorae.pt', 'cgd.pt', 'millenniumbcp.pt', 'santander.pt', 'novobanco.pt', 'bancobpi.pt', 'montepio.pt', 'portaldasfinancas.gov.pt', 'seg-social.pt', 'autenticacao.gov.pt', 'ctt.pt', 'mbway.pt', 'sns24.gov.pt', 'edp.pt', 'google.com', 'facebook.com', 'instagram.com', 'whatsapp.com', 'netflix.com', 'paypal.com', 'youtube.com', 'apple.com', 'microsoft.com', 'spotify.com', 'tiktok.com'];
const like = (h: string) => h.replace(/0/g, 'o').replace(/[1i|]/g, 'l').replace(/5/g, 's').replace(/3/g, 'e').replace(/rn/g, 'm').replace(/vv/g, 'w');
export type Trick = { why: 'escondida' | 'numeros' | 'letras' | 'parecida'; /** Para onde vai de verdade. */ host: string; as?: string };
/** Um endereço que parece outro, ou que esconde para onde vai. Nada, se não houver razão para desconfiar. */
export function trick(url: string): Trick | undefined {
  let u: URL; try { u = new URL(url); } catch { return; } const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (u.username) return { why: 'escondida', host }; if (/^\d+(\.\d+){3}$/.test(host) || host.startsWith('[')) return { why: 'numeros', host }; if (host.split('.').some((k) => k.startsWith('xn--'))) return { why: 'letras', host };
  if (KNOWN.some((k) => host === k || host.endsWith(`.${k}`))) return;
  const parts = host.split('.'), bits = new Set(parts.flatMap((k) => [k, ...k.split('-')])), base = parts.at(-2) ?? host;
  for (const k of KNOWN) {
    const [name] = k.split('.') as [string], twin = name.length > 4 && like(base) === like(name) && base !== name, wears = (bits.has(name) && base !== name) || host.startsWith(`${k}.`);
    if (twin || wears) return { why: 'parecida', host, as: k };
  }
}
