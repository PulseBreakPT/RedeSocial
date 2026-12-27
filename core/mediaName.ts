import type {MediaKind} from './types';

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
