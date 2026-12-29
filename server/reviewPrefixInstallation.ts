import {lstatSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {REVIEW_BASE} from '../core/reviewPrefix';
export function readPrefixEntryToken(path:string){
 const info=lstatSync(path);if(!info.isFile()||info.nlink!==1||(info.mode&0o077)!==0||info.uid!==process.getuid?.())throw Error('Invalid private entry token file.');
 const token=readFileSync(path,'utf8').trim();if(!/^[a-f0-9]{64}$/.test(token))throw Error('Invalid entry token shape.');return token;
}
export function assertPrefixRelease(web:string){
 const html=readFileSync(join(web,'index.html'),'utf8');
 if(!html.includes('src="'+REVIEW_BASE+'arranque.js"')||!html.includes('name="robots" content="noindex,nofollow"')||/<link\s+rel=["']manifest["']/i.test(html))throw Error('Expected review prefix build, not ordinary release.');
}
