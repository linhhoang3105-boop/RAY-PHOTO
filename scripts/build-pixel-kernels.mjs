/* Compile source/pixel-kernels/ray-pixels.c to WebAssembly and place it in dist/darkroom/pixel-kernels.js.
   Needs clang with the wasm32 target only when the C source changes; --check compares sources without compiling. */
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),dir=path.join(root,'source/pixel-kernels'),out=path.join(root,'dist/darkroom/pixel-kernels.js');
const c=readFileSync(path.join(dir,'ray-pixels.c')),js=readFileSync(path.join(dir,'pixel-kernels.js'),'utf8'),hash=createHash('sha256').update(c).digest('hex').slice(0,16);
const fill=code=>js.replace('@@SOURCE@@',hash).replace('@@CODE@@',code);
let current='';try{current=readFileSync(out,'utf8');}catch{}
const code=current.match(/CODE='([A-Za-z0-9+/=]+)'/)?.[1]||'',same=current.includes("SOURCE='"+hash+"'")&&code;
if(process.argv.includes('--check')){if(!same||current!==fill(code)){console.error('dist/darkroom/pixel-kernels.js is out of date: npm run kernels:build');process.exit(1);}console.log('Pixel kernels OK.');}
else{
 let next=code;
 if(!same||process.argv.includes('--force')){const tmp=mkdtempSync(path.join(tmpdir(),'ray-pixels-'));try{const file=path.join(tmp,'k.wasm');execFileSync('clang',['--target=wasm32','-O3','-msimd128','-mbulk-memory','-ffp-contract=off','-fno-math-errno','-nostdlib','-Wl,--no-entry','-Wl,--import-memory','-Wl,--export=__heap_base','-Wl,-z,stack-size=16384','-Wl,--strip-all','-o',file,path.join(dir,'ray-pixels.c')],{stdio:'inherit'});next=readFileSync(file).toString('base64');}finally{rmSync(tmp,{recursive:true,force:true});}}
 writeFileSync(out,fill(next));console.log('Wrote dist/darkroom/pixel-kernels.js ('+Math.round(next.length/1024)+' KB).');
}
