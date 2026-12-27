import { TERMS } from '../core/terms';
// @vitest-environment node
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { start } from './app';
import { config } from './config';

const dir = mkdtempSync(join(tmpdir(), 'largo-media-auth-')), origin = 'http://rede.test';
const cfg = { ...config, port: 0, url: origin, dir, media: join(dir, 'media'), web: join(dir, 'web'), database: undefined, mediaInDb: false, limits: false, allowFirstAdmin: true };
let app: Awaited<ReturnType<typeof start>>;
function browser() {
  let cookie = '';
  async function send(path: string, init: RequestInit = {}) {
    const r = await fetch(`http://127.0.0.1:${app.port}${path}`, { ...init, headers: { origin, cookie, ...init.headers } });
    for (const c of r.headers.getSetCookie()) cookie = c.split(';')[0]!;
    return r;
  }
  async function rpc(n: string, body?: unknown, auth = false) {
    const r = await send(`/api/${auth ? 'auth' : 'rpc'}/${n}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? null) });
    const data = await r.json(); if (!r.ok) throw Object.assign(new Error(data.error), { status: r.status }); return data;
  }
  const upload = async () => {
    const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMQTFv1HwADzgIhJrqDlAAAAABJRU5ErkJggg==','base64');
    const r = await send('/api/media?name=test.png', { method: 'POST', body: new Uint8Array(bytes), headers: { 'content-type': 'image/png' } });
    expect(r.status).toBe(200); return (await r.json()).id as string;
  };
  return { send, rpc, upload };
}
const account = async (handle: string) => {
  const b = browser(); await b.rpc('register', { termsVersion:TERMS, name: 'Pessoa ' + handle, handle, birth: '1990-01-01', contact: handle + '@mail.pt', password: 'Teste seguro ' + handle }, true);
  return { ...b, id: (await b.rpc('state', undefined, true)).me as string };
};
beforeAll(async () => { mkdirSync(cfg.web); app = await start(cfg, { deliver: async () => {} }); });
afterAll(async () => { await app?.stop(); rmSync(dir, { recursive: true, force: true }); });
// One HTTP integration covers real cookies and byte ranges, not just model helpers.
it('checks current audience, staff and unauthenticated access before returning any bytes', async () => {
  const admin = await account('admseg'), a = await account('autorseg'), b = await account('amigoseg'), c = await account('estranseg'), id = await a.upload(), path = '/media/' + id;
  expect((await admin.rpc('getMe')).role).toBe('admin');
  expect((await a.send(path)).status).toBe(200);
  expect((await b.send(path)).status).toBe(404);
  expect((await admin.send(path)).status).toBe(404);
  expect((await browser().send(path, { method: 'HEAD' })).status).toBe(404);
  await a.rpc('setFriend', { who: b.id, on: true }); await b.rpc('setFriend', { who: a.id, on: true });
  const post = await a.rpc('publish', { text: 'Amigos', audience: 'amigos', media: [{ id, kind: 'foto' }] });
  const response = await b.send(path, { headers: { range: 'bytes=1-3' } });
  expect(response.status).toBe(206); expect(await response.text()).toBe('PNG'); expect(response.headers.get('cache-control')).toContain('no-store');
  expect((await c.send(path, { headers: { range: 'bytes=1-3' } })).status).toBe(404);
  expect((await admin.send(path, { method: 'HEAD' })).status).toBe(404);
  app.db.posts.patch(post.id, { audience: 'eu' });
  expect((await b.send(path)).status).toBe(404);
  app.db.posts.patch(post.id, { audience: 'publico' });
  expect((await c.send(path)).status).toBe(404);
  await a.rpc('updateSettings', { privado: false });
  expect((await c.send(path)).status).toBe(200);
  await a.rpc('block', { who: c.id, on: true });
  expect((await c.send(path)).status).toBe(404);
});
it('does not expose one-time messages until opened by an active recipient and expires the viewing lease', async () => {
  const a = await account('chatseg'), b = await account('recseg'), stranger = await account('foraseg');
  await a.rpc('setFriend', { who: b.id, on: true }); await b.rpc('setFriend', { who: a.id, on: true });
  const { id: chat } = await a.rpc('openChat', { who: b.id }), file = await a.upload(), path = '/media/' + file;
  const { id } = await a.rpc('sendMessage', { chat, text: '', media: [{ id: file, kind: 'foto' }], once: true });
  expect((await b.send(path)).status).toBe(404);
  expect((await stranger.send(path)).status).toBe(404);
  await expect(stranger.rpc('openOnce', { id })).rejects.toMatchObject({ status: 403 });
  const opened = await b.rpc('openOnce', { id }); expect(opened.id).toBe(file);
  expect((await b.send(path)).status).toBe(200);
  await expect(b.rpc('openOnce', { id })).rejects.toMatchObject({ status: 403 });
  app.db.messages.patch(id, { openedAt: { [b.id]: Date.now() - 61_000 } });
  expect((await b.send(path)).status).toBe(404);
});

it('retira EXIF/XMP WebP no servidor antes de devolver os bytes',async()=>{
 const a=await account('webpseg'),simple=Buffer.from('UklGRjgAAABXRUJQVlA4ICwAAADQAQCdASoBAAEAAgA0JaACdLoB+AADsAD+7/3D/yz5/DZ1Of/MEjdV++AAAA==','base64');
 const chunk=(tag:string,body:Buffer)=>{const b=Buffer.alloc(8+body.length+(body.length&1));b.write(tag);b.writeUInt32LE(body.length,4);body.copy(b,8);return b;},extended=chunk('VP8X',Buffer.from([12,0,0,0,0,0,0,0,0,0])),exif=chunk('EXIF',Buffer.from('gps sintético')),xmp=chunk('XMP ',Buffer.from('local sintético')),raw=Buffer.concat([simple.subarray(0,12),extended,simple.subarray(12),exif,xmp]);raw.writeUInt32LE(raw.length-8,4);
 const post=await a.send('/api/media?name=test.webp',{method:'POST',body:new Uint8Array(raw),headers:{'content-type':'image/webp'}});expect(post.status).toBe(200);const row=await post.json(),result=Buffer.from(await (await a.send('/media/'+row.id)).arrayBuffer());expect(row.size).toBe(simple.length+extended.length);expect(result[20]).toBe(0);expect(result.subarray(30)).toEqual(simple.subarray(12));expect(result.toString('latin1')).not.toContain('gps sint');
});

it('recusa JPEG direto com EXIF antes de persistir, aceita cópia limpa e anexo deliberado',async()=>{
 const a=await account('jpegseg'),clean=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAACAAIDAREAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAAB//EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAI/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8ACiAH9//Z','base64'),data=Buffer.from('Exif\0\0GPS sintético'),seg=Buffer.alloc(data.length+4);seg[0]=255;seg[1]=225;seg.writeUInt16BE(data.length+2,2);data.copy(seg,4);const raw=Buffer.concat([clean.subarray(0,2),seg,clean.subarray(2)]),before=app.db.media.by('owner',a.id).length;
 const upload=(b:Buffer,original=false)=>a.send('/api/media?name=test.jpg'+(original?'&ficheiro=1':''),{method:'POST',body:new Uint8Array(b),headers:{'content-type':'image/jpeg'}});
 const rejected=await upload(raw);expect(rejected.status).toBe(400);expect(app.db.media.by('owner',a.id)).toHaveLength(before);
 const good=await upload(clean);expect(good.status).toBe(200);const row=await good.json();expect(row.name).toBe('fotografia.jpg');expect(Buffer.from(await (await a.send('/media/'+row.id)).arrayBuffer())).toEqual(clean);
 const file=await upload(raw,true);expect(file.status).toBe(200);const original=await file.json();expect(original.kind).toBe('ficheiro');expect(original.name).toBe('test.jpg');expect(Buffer.from(await (await a.send('/media/'+original.id)).arrayBuffer())).toEqual(raw);
});

it('retira comentários GIF antes de persistir sem alterar a imagem',async()=>{
 const a=await account('gifseg'),gif=Buffer.from('R0lGODlhAQABAPAAABFmqgAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==','base64'),data=Buffer.from('coordenadas sinteticas'),raw=Buffer.concat([gif.subarray(0,-1),Buffer.from([33,254,data.length]),data,Buffer.from([0]),gif.subarray(-1)]);
 const response=await a.send('/api/media?name=test.gif',{method:'POST',body:new Uint8Array(raw),headers:{'content-type':'image/gif'}});expect(response.status).toBe(200);const row=await response.json();expect(row.name).toBe('fotografia.gif');expect(Buffer.from(await (await a.send('/media/'+row.id)).arrayBuffer())).toEqual(gif);
});
