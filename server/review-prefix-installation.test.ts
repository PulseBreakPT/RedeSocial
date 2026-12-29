// @vitest-environment node
import {it,expect} from 'vitest';
import {mkdtempSync,writeFileSync,rmSync,chmodSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {assertPrefixRelease,readPrefixEntryToken} from './reviewPrefixInstallation';
it('explicit prefix release and private broker entry token are mandatory',()=>{
 const dir=mkdtempSync(join(tmpdir(),'lusorae-prefix-installation-'));
 try{
 const p=join(dir,'token'),token=randomBytes(32).toString('hex');writeFileSync(p,token+'\n',{mode:0o600});expect(readPrefixEntryToken(p)).toBe(token);
 chmodSync(p,0o644);expect(()=>readPrefixEntryToken(p)).toThrow();chmodSync(p,0o600);
 symlinkSync(p,join(dir,'link'));expect(()=>readPrefixEntryToken(join(dir,'link'))).toThrow();
 writeFileSync(p,'invalid');expect(()=>readPrefixEntryToken(p)).toThrow();
 const html=join(dir,'index.html');writeFileSync(html,'<script src="/arranque.js"></script>');expect(()=>assertPrefixRelease(dir)).toThrow();
 writeFileSync(html,'<meta name="robots" content="noindex,nofollow" /><script src="/__lusorae_review/app/arranque.js"></script>');expect(()=>assertPrefixRelease(dir)).not.toThrow();
 writeFileSync(html,'<meta name="robots" content="noindex,nofollow" /><link rel="manifest"/><script src="/__lusorae_review/app/arranque.js"></script>');expect(()=>assertPrefixRelease(dir)).toThrow();
 }finally{rmSync(dir,{recursive:true,force:true});}
});
