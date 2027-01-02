// Descobre o que um ficheiro é pelo conteúdo, não pelo nome, e se traz uma etiqueta de imagem gerada por IA.
import type { MediaKind } from './types';
const has = (b: Uint8Array, at: number, s: string) => [...s].every((k, i) => b[at + i] === k.charCodeAt(0));
export function sniff(b: Uint8Array, declared = ''): { kind: MediaKind; mime: string } {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: 'foto', mime: 'image/jpeg' };
  if (b[0] === 0x89 && has(b, 1, 'PNG')) return { kind: 'foto', mime: 'image/png' };
  if (has(b, 0, 'GIF8')) return { kind: 'foto', mime: 'image/gif' };
  if (has(b, 0, 'RIFF') && has(b, 8, 'WEBP')) return { kind: 'foto', mime: 'image/webp' };
  if (has(b, 0, 'RIFF') && has(b, 8, 'WAVE')) return { kind: 'audio', mime: 'audio/wav' };
  if (has(b, 4, 'ftyp')) return has(b, 8, 'avif') || has(b, 8, 'avis') ? { kind: 'foto', mime: 'image/avif' } : ['heic', 'heix', 'hevc', 'heim', 'heis', 'mif1', 'msf1'].some((k) => has(b, 8, k)) ? { kind: 'foto', mime: 'image/heic' } : has(b, 8, 'M4A') || declared.startsWith('audio/') ? { kind: 'audio', mime: 'audio/mp4' } : { kind: 'video', mime: 'video/mp4' };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return declared.startsWith('audio/') ? { kind: 'audio', mime: 'audio/webm' } : { kind: 'video', mime: 'video/webm' };
  if (has(b, 0, 'OggS')) return { kind: 'audio', mime: 'audio/ogg' };
  if (has(b, 0, 'ID3') || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0)) return { kind: 'audio', mime: 'audio/mpeg' };
  if (has(b, 0, '%PDF')) return { kind: 'ficheiro', mime: 'application/pdf' };
  return { kind: 'ficheiro', mime: 'application/octet-stream' };
}
/** As etiquetas C2PA e IPTC dizem em texto simples quando a origem é um modelo generativo. */
export function madeByAi(b: Uint8Array): boolean {
  const n = Math.min(b.length, 4_000_000); let s = ''; for (let i = 0; i < n; i += 32768) s += String.fromCharCode(...b.subarray(i, Math.min(n, i + 32768)));
  return /trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|c2pa\.created[\s\S]{0,400}(DALL|Midjourney|Firefly|Imagen|Stable Diffusion)/i.test(s);
}
