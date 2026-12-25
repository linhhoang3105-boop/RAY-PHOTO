'use strict';
// v243: rà giao diện — nút trên ảnh bấm được khi xóa/vẽ, bảng Vẽ không bị cắt, chọn phông mới là tự tách người.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const css=['app.css','refinements.css','workspace-dock.css','person-brush.css','remove-clean.css'].filter(f=>fs.existsSync(path.join(__dirname,'../dist/darkroom',f))).map(f=>read('dist/darkroom/'+f)).join('\n');

test('nút hoàn tác, So sánh, Lớp nằm trên các mặt nhận chạm khi xóa người và khi vẽ',()=>{
 const layer=id=>Math.max(0,...[...css.matchAll(new RegExp('([^{}]*'+id+'[^{}]*)\\{([^}]*z-index:(\\d+)[^}]*)\\}','g'))].filter(m=>!/session-toolbar/.test(m[1])).map(m=>Number(m[3])));
 const raised=/body\[data-editor-tool="remove"\] \.session-toolbar,\.ray-doodle-building \.session-toolbar\{z-index:(\d+)\}/.exec(css);assert.ok(raised);
 for(const id of ['#rayDoodleSurface','remove-surface','person-brush-surface'])assert.ok(Number(raised[1])>layer(id),id+' '+layer(id));
 assert.ok(layer('#rayDoodleSurface')>0);
});

test('bảng Vẽ: ô chọn nét trống không hiện, các hàng tự xuống dòng',()=>{
 const js=read('dist/darkroom/doodle-ui.js');assert.match(js,/picker\.hidden=picker\.disabled=!state\.strokes\.length/);assert.match(js,/classList\.add\('ray-doodle-modes'\)/);
 assert.match(css,/\.ray-doodle-dock select\[hidden\]\{display:none\}/);assert.match(css,/\.ray-doodle-dock \.ray-doodle-row\{flex-wrap:wrap/);
});

function ground({mask=null,strokes=[],finds=true}={}){
 const text=read('dist/darkroom/compose-editor.js'),line=/ let missed=null;async function cutForGround\(\)\{.*\n/.exec(text);assert.ok(line);
 const h={source:{},busy:false,editMode:'move',calls:0,state:{background:{mask,strokes}}};h.$=id=>{assert.equal(id,'removeBackground');return{onclick:async()=>{h.calls++;if(finds)h.state={background:{mask:{},strokes:[]}};}};};
 vm.createContext(h);vm.runInContext(line[0]+';this.go=cutForGround;',h);return h;
}
test('chọn màu nền hay ảnh nền khi chưa tách người thì AI tách luôn, đã tách rồi thì thôi',async()=>{
 const h=ground();await h.go();assert.equal(h.calls,1);await h.go();assert.equal(h.calls,1);
 const own=ground({strokes:[{}]});await own.go();assert.equal(own.calls,0,'người dùng đang tự tách bằng bút');const pen=ground();pen.editMode='erase';await pen.go();assert.equal(pen.calls,0);
 const text=read('dist/darkroom/compose-editor.js');assert.match(text,/mode:'color',color,enabled:true\}\)\);cutForGround\(\);/);assert.match(text,/record\('Chọn ảnh làm nền'\);cutForGround\(\);/);assert.match(text,/\$\('backgroundColor'\)\.addEventListener\('change',cutForGround\)/);
});
test('ảnh AI không thấy người thì không tự thử lại mãi; mở ảnh khác thì thử',async()=>{
 const h=ground({finds:false});await h.go();await h.go();await h.go();assert.equal(h.calls,1);h.source={};await h.go();assert.equal(h.calls,2);
 h.busy=true;h.source={};await h.go();assert.equal(h.calls,2);h.busy=false;h.source=null;await h.go();assert.equal(h.calls,2);
});
