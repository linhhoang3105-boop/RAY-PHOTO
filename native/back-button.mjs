/* Nút quay lại của Android: đóng hộp thoại đang mở trên cùng, kể cả trong khung chỉnh ảnh và khung trang điểm.
   Hộp thoại nào chặn sự kiện cancel (ví dụ đang lưu ảnh) thì giữ nguyên. Trả về true khi đã có hộp thoại nhận nút này. */
const shown=element=>{const box=element.getBoundingClientRect();return box.width>0&&box.height>0;};
function dismiss(dialog,win){
 const event=new win.Event('cancel',{cancelable:true});
 if(dialog.dispatchEvent(event)&&dialog.open)dialog.close();
}
export function closeTopDialog(win){
 let doc;try{doc=win.document;}catch{return false;}
 // Hộp thoại của trang ngoài luôn nằm trên các khung bên trong; mở sau thì nằm trên.
 const open=[...doc.querySelectorAll('dialog[open]')].filter(shown);if(open.length){dismiss(open.find(d=>doc.activeElement&&d.contains(doc.activeElement)&&!open.some(other=>other!==d&&d.contains(other)))||open.at(-1),win);return true;}
 for(const frame of [...doc.querySelectorAll('iframe')].filter(shown))if(frame.contentWindow&&closeTopDialog(frame.contentWindow))return true;
 return false;
}
