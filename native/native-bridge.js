import {Capacitor,registerPlugin,SystemBars,SystemBarsStyle} from '@capacitor/core';
import {Filesystem,Directory} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {App} from '@capacitor/app';
import {Haptics,ImpactStyle} from '@capacitor/haptics';
import {writePieces} from './write-pieces.mjs';
import {closeTopDialog} from './back-button.mjs';
const Gallery=registerPlugin('BuongToiMedia');
const isNative=Capacitor.isNativePlatform();
const FOLDER='buong-toi';
async function localFile(file){const blob=file.blob||file,name=String(file.name||('ray-photo-'+Date.now()+'.jpg')).replace(/[^\p{L}\p{N}._-]/gu,'-'),path=FOLDER+'/'+Date.now()+'-'+name;try{return{uri:await writePieces(Filesystem,blob,path,Directory.Cache),mime:blob.type,name};}catch(error){Filesystem.deleteFile({path,directory:Directory.Cache}).catch(()=>{});throw error;}}
// Files handed to the share sheet stay until the next start: the other app may still be reading them.
async function sweep(){try{const {files}=await Filesystem.readdir({path:FOLDER,directory:Directory.Cache});for(const f of files)await Filesystem.deleteFile({path:FOLDER+'/'+f.name,directory:Directory.Cache}).catch(()=>{});}catch{}}
window.BuongToiNative={
 isNative,
 async tap(){if(isNative)try{await Haptics.impact({style:ImpactStyle.Light});}catch{}},
 async saveFile(file){if(!isNative)throw new Error('Lưu trực tiếp cần bản app.');const local=await localFile(file);try{return await Gallery.save({path:local.uri,mimeType:local.mime,name:local.name});}finally{try{await Filesystem.deleteFile({path:local.uri});}catch{}}},
 async shareFiles(files){if(!isNative)throw new Error('Chia sẻ native cần bản app.');const paths=[];for(const file of files)paths.push((await localFile(file)).uri);await Share.share({title:'RAY PHOTO',files:paths,dialogTitle:'Lưu hoặc chia sẻ kỷ niệm'});},
};
if(isNative){
 sweep();
 SystemBars.setStyle({style:SystemBarsStyle.Dark}).catch(()=>{});
 App.addListener('appStateChange',({isActive})=>{if(!isActive)document.getElementById('boothFrame')?.contentWindow?.PhoCangBridge?.deactivate();});
 App.addListener('backButton',()=>{if(closeTopDialog(window))return;if(location.hash&&location.hash!=='#home'){window.BuongToiHost?.showView('home');return;}App.minimizeApp();});
}
