// v231: the file goes to the phone in pieces of 768 KB (a multiple of 3, so every piece is whole base64), the next one being
// read while the last is written. Turning a long video into one text used to need about four times its size in memory.
export const PIECE=786432;
const toBase64=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(new Error('Chưa đọc được tệp để lưu.'));reader.readAsDataURL(blob);});
export async function writePieces(files,blob,path,directory){
 let next=toBase64(blob.slice(0,PIECE)),uri='';
 for(let at=0;at===0||at<blob.size;at+=PIECE){
  const data=await next;next=at+PIECE<blob.size?toBase64(blob.slice(at+PIECE,at+2*PIECE)):null;next?.catch(()=>{});
  if(at===0)uri=(await files.writeFile({path,data,directory,recursive:true})).uri;else await files.appendFile({path,data,directory});
 }
 return uri;
}
