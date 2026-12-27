// Descobre o que um ficheiro é pelo conteúdo, não pelo nome, e se traz uma etiqueta de imagem gerada por IA.
import type { MediaKind } from './types';
const has = (b: Uint8Array, at: number, s: string) => [...s].every((k, i) => b[at + i] === k.charCodeAt(0));
export function sniff(b: Uint8Array, declared = ''): { kind: MediaKind; mime: string } {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: 'foto', mime: 'image/jpeg' };
  if (b[0] === 0x89 && has(b, 1, 'PNG')) return { kind: 'foto', mime: 'image/png' };
  if (has(b, 0, 'GIF8')) return { kind: 'foto', mime: 'image/gif' };
  if (has(b, 0, 'RIFF') && has(b, 8, 'WEBP')) return { kind: 'foto', mime: 'image/webp' };
  if (has(b, 0, 'RIFF') && has(b, 8, 'WAVE')) return { kind: 'audio', mime: 'audio/wav' };
  if (has(b, 4, 'ftyp')) return has(b, 8, 'avif') ? { kind: 'foto', mime: 'image/avif' } : has(b, 8, 'M4A') || declared.startsWith('audio/') ? { kind: 'audio', mime: 'audio/mp4' } : { kind: 'video', mime: 'video/mp4' };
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

/** Os nomes originais de fotos, vídeo e áudio podem incluir dados pessoais.
 * Para anexos escolhidos como ficheiros, conserva o nome deliberadamente fornecido.
 */
export function sharedMediaName(kind:MediaKind,name?:string,mime?:string):string {
 if(kind==='ficheiro')return (name??'ficheiro').replace(/[\\/\0-\x1f"]/g,'_').slice(0,120)||'ficheiro';
 const base=kind==='foto'?'fotografia':kind==='video'?'video':'audio';
 const byMime:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/avif':'avif','video/mp4':'mp4','video/webm':'webm','audio/mp4':'m4a','audio/webm':'webm','audio/ogg':'ogg','audio/mpeg':'mp3','audio/wav':'wav'};
 const allowed=kind==='foto'?['jpg','jpeg','png','webp','gif','avif']:kind==='video'?['mp4','webm']:['m4a','webm','ogg','mp3','wav'];
 const suffix=name?.match(/\.([a-z0-9]{1,5})$/i)?.[1]?.toLowerCase(),known=Object.hasOwn(byMime,mime??'')?byMime[mime??'']:undefined,ext=known&&allowed.includes(known)?known:(suffix&&allowed.includes(suffix)?suffix:'');
 return base+(ext?'.'+ext:'');
}
