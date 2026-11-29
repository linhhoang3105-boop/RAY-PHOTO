import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformSync} from 'esbuild';
const defaultRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export function buildMakeupLab({root=defaultRoot,check=false}={}){
 const source=resolve(root,'source/makeup-lab'),out=resolve(root,'dist/darkroom/makeup-lab'),read=name=>readFileSync(resolve(source,name),'utf8');
 const app=[read('lab.js'),read('document-codec.js'),read('integration.js'),read('preview.js')].join('\n');
 transformSync(app,{loader:'js',target:'es2022',format:'esm'});
 const files=[['index.html',read('index.template.html')],['lab.css',read('lab.css')],['startup.js',read('startup.js')],['app.mjs',app]];let changed=false;
 for(const [target,content]of files){let existing;try{existing=readFileSync(resolve(out,target),'utf8');}catch{}if(existing!==content){changed=true;if(check)throw new Error('Makeup Lab build drift: '+target);}}
 if(!check&&changed){mkdirSync(out,{recursive:true});for(const [target,content]of files)writeFileSync(resolve(out,target),content);}
 return{output:'dist/darkroom/makeup-lab',version:'5.90',files:files.length,source:'source/makeup-lab',offlineAssets:'dist/vendor/mediapipe',changed,checked:check};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{if(process.argv.slice(2).some(x=>x!=='--check'))throw new Error('Only --check is supported.');console.log(JSON.stringify(buildMakeupLab({check:process.argv.includes('--check')})));}catch(e){console.error(e.message);process.exitCode=1;}}
