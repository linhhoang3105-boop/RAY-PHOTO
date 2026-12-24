import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformSync} from 'esbuild';
const defaultRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..');
// source/exposure-guard/* là bản gốc để sửa; ba tệp trong dist được chép ra từ đó.
export const FILES=[['core.js','exposure-guard-core.js'],['guard.js','exposure-guard.js'],['guard.css','exposure-guard.css']];
export function buildExposureGuard({root=defaultRoot,check=false}={}){
 const from=resolve(root,'source/exposure-guard'),out=resolve(root,'dist/darkroom');let changed=false;
 for(const [name,target]of FILES){
  const content=readFileSync(resolve(from,name),'utf8');if(name.endsWith('.js'))transformSync(content,{loader:'js',target:'es2022'});
  let existing;try{existing=readFileSync(resolve(out,target),'utf8');}catch{}if(existing===content)continue;changed=true;if(check)throw new Error('Exposure guard build drift: '+target);mkdirSync(out,{recursive:true});writeFileSync(resolve(out,target),content);
 }
 return{source:'source/exposure-guard',output:FILES.map(f=>'dist/darkroom/'+f[1]),changed,checked:check};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{if(process.argv.slice(2).some(x=>x!=='--check'))throw new Error('Only --check is supported.');console.log(JSON.stringify(buildExposureGuard({check:process.argv.includes('--check')})));}catch(e){console.error(e.message);process.exitCode=1;}}
