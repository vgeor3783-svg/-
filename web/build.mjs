import {mkdir,copyFile,readdir,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
const out='dist-web';await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const p of ['index.html','neopozdai.html','app.html','pro.html','support.html','account.html','sw.js','_headers'])await copyFile(p,join(out,p));
for(const d of ['css','js']){await mkdir(join(out,d));for(const name of await readdir(d)){if(!/^[a-z0-9-]+\.(js|css)$/.test(name))throw Error('Unexpected public asset');await copyFile(join(d,name),join(out,d,name));}}
for(const d of ['.','css','js'])for(const name of await readdir(join(out,d),{withFileTypes:true})){if(!name.isFile())continue;const s=await readFile(join(out,d,name.name),'utf8');if(/[A-Za-z0-9_-]{40,64}\.[a-fA-F0-9]{32}/.test(s))throw Error('Possible credential in '+name.name);}
console.log('Public asset package built. No Git history, Android files or environment files included.');
