/* Bộ màu gọn (v125): 90 màu RAY được dựng trên bảng màu chuẩn, đo khoảng cách OKLab từng cặp và gom
   các màu na ná nhau (gom chặt: mọi cặp trong nhóm cách nhau ≤ 0,02). Mỗi nhóm lấy màu đại diện nhất
   (base) rồi chỉnh sắc nét, đậm đà: tương phản +0,08, độ rực +0,08, nhiệt màu/tông/tách tông ×1,25,
   đen bạc ×0,55, quầng ×0,6, bóng ×0,5, hạt ×0,4, bụi ×0,3, vệt sáng ×0,6, lệch màu ×0,5, bỏ Mềm chi tiết,
   Chi tiết 0,22. Chỉ dùng khi RAY_FILTER_SET = 'curated' (bản Gọn màu); bộ 90 màu gốc không đổi.
   v190 — màu phim: mỗi màu (trừ Thu Nhật, Nắng Phố đã có máy màu riêng) thêm một "cuộn phim" dựng trong OKLab và chạy
   bằng bộ máy bảng tra 3D của RayFilmLooks (lưu ở P.rayMatch/P.rayMatchLook như công thức màu ảnh mẫu, nên lưu phiên,
   công thức, lớp và thanh độ đậm dùng được ngay): đường tông có vùng sáng cuộn mềm (không cháy bệt) và vùng tối mở
   chi tiết như độ dung sai của phim, độ rực giảm ở đen sâu/trắng sáng, sắc riêng theo dải màu (lá ngả olive hoặc
   lục lam, trời lục lam, hồng sen bớt chói), ám màu vùng tối/vùng sáng (crossover) và giữ da. Bản 90 màu không đổi.
   v204 — rõ nét phim: tự cứu sáng, tự cứu nét, chất phim mới (xem cuối tệp). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayPresetCurated=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const items=[
  {id:'gon-trongveo',g:'Trong & dịu',name:'Trong veo',dot:'#C4623C',base:'chauau',from:["trongveo","dongco","chauau","trungquoc"],description:"Gộp 4 màu: Trong veo, Đồng cỏ, Châu Âu, Trung Quốc. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.05,tint:-.025,split:.1,contrast:.22,sat:.24,lift:0,halation:.024,grain:.008,vignette:.04,leak:0,dust:0,ca:.01,flash:0,frame:"none",sharp:.2,detail:.22}},
  {id:'gon-trungtinh',g:'Trong & dịu',name:'Phim trung tính',dot:'#8CB89A',base:'xanhbaha',from:["nhatban3","xanhbaha","okinh","mamiya7","thap90","rosang","ngotngao"],description:"Gộp 7 màu: Nhật Bản 3, Xanh bạc hà, Ống kính chuẩn, Khoảng trời, Thập niên 90, Rò sáng, Ngọt ngào. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:-.025,tint:-.1,split:.05,contrast:.1,sat:.14,lift:.022,halation:.048,grain:.008,vignette:.02,leak:0,dust:0,ca:.01,flash:0,frame:"none",glow:.075,sharp:.1,detail:.22}},
  {id:'gon-portra',g:'Trong & dịu',name:'Portra ấm',dot:'#D9A97F',base:'ae1',from:["ngocdiep","ngonang","tanhoc","ae1","portra400","colorplus200","industar50","moao","studioam","phim80s","am","srt101"],description:"Gộp 12 màu: Ngọc Diệp, Ngõ nắng, Tan Học, Hiên nhà, Hồng mơ, Ngày vàng, Rêu nắng, Mờ ảo, Studio ấm, Phim 80s, Ấm, Mơ chiều. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.25,tint:.05,split:.125,contrast:.12,sat:.08,lift:.088,halation:.288,grain:.112,vignette:.22,leak:.048,dust:.015,ca:.05,flash:0,frame:"none",detail:.22}},
  {id:'gon-dienanh',g:'Nóng – lạnh',name:'Điện ảnh rực',dot:'#D8B23C',base:'ae',from:["trongxanh","fujicam","phim36","ae","fxs","vuonnang","tealcam","dienanh","phodem"],description:"Gộp 9 màu: Trong xanh, Vườn sau mưa, Phim 36, Nắng lụa, Hồng sương, Vườn nắng, Teal & Orange, Điện ảnh, Phố đêm mưa. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.1,tint:-.025,split:.025,contrast:.38,sat:.3,lift:0,halation:.06,grain:.04,vignette:.1,leak:0,dust:.003,ca:.05,flash:0,frame:"none",detail:.22}},
  {id:'gon-cinestill',g:'Nóng – lạnh',name:'Cinestill lạnh',dot:'#7FA8B0',base:'cw503',from:["cw503","cinestill"],description:"Gộp 2 màu: Sương lam, Phố lên đèn. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:-.225,tint:.075,split:.05,contrast:.3,sat:0,lift:.011,halation:.048,grain:.056,vignette:.12,leak:0,dust:.006,ca:.08,flash:0,frame:"none",detail:.22}},
  {id:'gon-lamtroi',g:'Nóng – lạnh',name:'Lam trời',dot:'#1050A0',base:'blue2',from:["troixanh","blue2","amlam"],description:"Gộp 3 màu: Trời xanh, Blue 2, Ám lam. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:-.325,tint:-.025,split:.125,contrast:.28,sat:.32,lift:0,halation:.036,grain:.016,vignette:.08,leak:0,dust:.003,ca:.01,flash:0,frame:"none",detail:.22}},
  {id:'gon-vang',g:'Nóng – lạnh',name:'Vàng hoài cổ',dot:'#C9974A',base:'spotmatic',from:["phimvang","chieu","spotmatic","nanghanh"],description:"Gộp 4 màu: Phim vàng, Chiều muộn, Nắng cũ, Nắng hanh. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.475,tint:-.05,split:.075,contrast:.18,sat:.12,lift:.11,halation:.312,grain:.12,vignette:.26,leak:.036,dust:.018,ca:.06,flash:0,frame:"none",detail:.22}},
  {id:'gon-thunhat',g:'Nóng – lạnh',name:'Thu Nhật',dot:'#c6a65e',base:'thunhat',from:["thunhat"],description:"Giữ màu riêng Thu Nhật. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{rayThuNhat:1,frame:"none",leak:0,sat:.04,detail:.22}},
  {id:'gon-fujiluc',g:'Xanh & đất',name:'Fuji lục',dot:'#5E9E6E',base:'fx400',from:["fujicam3","fx400","fm2","hethan"],description:"Gộp 4 màu: Bóng lá, Lá non, Gió sớm, Phim hết hạn. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:-.15,tint:-.325,split:.2,contrast:.32,sat:.24,lift:.072,halation:.216,grain:.184,vignette:.22,leak:0,dust:.021,ca:.06,flash:0,frame:"none",detail:.22}},
  {id:'gon-caphe',g:'Xanh & đất',name:'Nâu cà phê',dot:'#5A3820',base:'cacao',from:["nangxuyenla","fujicam2","cacao","nangcuaso","gold200","cafe"],description:"Gộp 6 màu: Nắng xuyên lá, Chiều nghiêng, Cacao, Nắng cửa sổ, Nắng mật, Cà phê. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.25,tint:.1,split:.125,contrast:.26,sat:.18,lift:.033,halation:.06,grain:.056,vignette:.2,leak:0,dust:.006,ca:.02,flash:0,frame:"none",detail:.22}},
  {id:'gon-suonglanh',g:'Pastel & sương',name:'Sương lạnh',dot:'#93A6A0',base:'suong',from:["nhatban","nhatban2","suong","h400","phomua","amu","bienxam"],description:"Gộp 7 màu: Nhật Bản, Nhật Bản 2, Sương sớm, Mây ngọc, Phố mưa, Ngày âm u, Biển xám. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:-.175,tint:-.1,split:.225,contrast:-.026,sat:-.16,lift:.143,halation:.276,grain:.096,vignette:.14,leak:.048,dust:.012,ca:.05,flash:0,frame:"none",detail:.22}},
  {id:'gon-pastel',g:'Pastel & sương',name:'Pastel hồng',dot:'#E0B49C',base:'p400',from:["p400","biennang","kyuc","sococu","hanquoc","jelly","tiectung","hongphan"],description:"Gộp 8 màu: Lụa hồng, Biển nắng, Miền ký ức, Máy số cũ, Hàn Quốc, Jelly, Tiệc tùng, Hồng phấn. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.225,tint:.125,split:.125,contrast:-.034,sat:-.04,lift:.11,halation:.24,grain:.088,vignette:.16,leak:.024,dust:.012,ca:.04,flash:0,frame:"none",detail:.22}},
  {id:'gon-anhrua',g:'Pastel & sương',name:'Ảnh rửa tiệm',dot:'#EFE3CF',base:'anhrua',from:["anhrua","haitruong","anhrua2"],description:"Gộp 3 màu: Ảnh rửa tiệm, Hậu trường, Ảnh rửa tiệm 2. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.075,tint:.025,split:.05,contrast:.14,sat:.1,lift:.033,halation:.036,grain:.04,vignette:.08,leak:0,dust:.003,ca:.01,flash:.2,frame:"none",glow:.075,paper:.6,gloss:.5,ptex:.35,detail:.22}},
  {id:'gon-polaroid',g:'Pastel & sương',name:'Mảnh nhớ',dot:'#D9C7B0',base:'polaroid',from:["polaroid"],description:"Giữ màu riêng Mảnh nhớ. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.2,tint:.15,split:-.075,contrast:-.066,sat:-.08,lift:.165,halation:.204,grain:.072,vignette:.2,leak:.06,dust:.015,ca:.04,flash:.12,frame:"none",detail:.22}},
  {id:'gon-gr',g:'Trầm & sâu',name:'Tương phản GR',dot:'#E0956B',base:'toyd',from:["toyd","grx","ocua"],description:"Gộp 3 màu: Kẹo nắng, Phố lặng, Ô cửa. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.125,tint:-.125,split:.15,contrast:.5,sat:-.02,lift:.044,halation:.12,grain:.12,vignette:.62,leak:.036,dust:.03,ca:.1,flash:0,frame:"none",detail:.22}},
  {id:'gon-hk',g:'Trầm & sâu',name:'HK điện ảnh',dot:'#B8642A',base:'hkdienanh',from:["hkdienanh","nang98"],description:"Gộp 2 màu: HK điện ảnh, Nắng 98. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.375,tint:-.175,split:.425,contrast:.42,sat:.3,lift:.044,halation:.3,grain:.152,vignette:.44,leak:.06,dust:.024,ca:.06,flash:0,frame:"none",detail:.22}},
  {id:'gon-e100',g:'Trầm & sâu',name:'Ráng hạ',dot:'#C4453C',base:'e100',from:["e100"],description:"Giữ màu riêng Ráng hạ. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:-.075,tint:.1,split:.175,contrast:.44,sat:.42,lift:.022,halation:.132,grain:.048,vignette:.24,leak:0,dust:.009,ca:.03,flash:0,frame:"none",detail:.22}},
  {id:'gon-ccd',g:'Trầm & sâu',name:'Ngày trong',dot:'#6FA8B8',base:'ccd',from:["ccd"],description:"Giữ màu riêng Ngày trong. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:-.1,tint:.15,split:.125,contrast:.42,sat:.26,lift:.055,halation:.18,grain:.08,vignette:.14,leak:0,dust:.015,ca:.13,flash:.22,frame:"none",detail:.22}},
  {id:'gon-nangpho',g:'Trầm & sâu',name:'Nắng Phố',dot:'#6b4a3a',base:'nangpho',from:["nangpho"],description:"Giữ màu riêng Nắng Phố. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{rayNangPho:1,detail:.24,frame:"none",leak:0,contrast:.08,sat:.08}},
  {id:'gon-nguocnang',g:'Ánh sáng',name:'Ngược nắng HK',dot:'#D98F86',base:'hkcu',from:["hkcu","nguocnang"],description:"Gộp 2 màu: HK phim cũ, Ngược nắng. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.4,tint:-.1,split:.125,contrast:-.01,sat:.04,lift:.143,halation:.36,grain:.12,vignette:.26,leak:.096,dust:.036,ca:.05,flash:0,frame:"none",detail:.22}},
  {id:'gon-demflash',g:'Ánh sáng',name:'Đêm flash',dot:'#D9A548',base:'tiecdem',from:["moao2","tiecdem","demflash"],description:"Gộp 3 màu: Mờ ảo 2, Tiệc đêm, Đêm flash. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.175,tint:-.075,split:.05,contrast:.38,sat:.18,lift:.011,halation:.06,grain:.12,vignette:.4,leak:0,dust:.009,ca:.05,flash:.55,frame:"none",detail:.22}},
  {id:'gon-flash',g:'Ánh sáng',name:'Flash trắng',dot:'#FFE8B0',base:'demflash2',from:["demflash2","flashtrang"],description:"Gộp 2 màu: Đêm flash 2, Flash trắng. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.2,tint:-.175,split:.175,contrast:.54,sat:.04,lift:.006,halation:.3,grain:.2,vignette:.52,leak:0,dust:.03,ca:.1,flash:.85,frame:"none",detail:.22}},
  {id:'gon-hkdem',g:'Ánh sáng',name:'HK đêm',dot:'#E0479B',base:'hkdem',from:["hkdem"],description:"Giữ màu riêng HK đêm. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.075,tint:.225,split:.275,contrast:.5,sat:.38,lift:.028,halation:.468,grain:.136,vignette:.42,leak:.072,dust:.015,ca:.15,flash:.1,frame:"none",detail:.22}},
  {id:'gon-denrang',g:'Đơn sắc',name:'Đen trắng',dot:'#C8C2B4',base:'denrang',from:["denrang"],description:"Giữ màu riêng Đen trắng. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:0,tint:0,split:0,contrast:.54,sat:-1,lift:.066,halation:.096,grain:.264,vignette:.34,leak:0,dust:.066,ca:0,flash:0,frame:"none",detail:.22}},
  {id:'gon-sepia',g:'Đơn sắc',name:'Sepia',dot:'#C9B896',base:'sepia',from:["sepia"],description:"Giữ màu riêng Sepia. Sắc nét, đậm đà: tương phản và độ rực cao hơn, đen ít bạc, ít quầng/hạt, thêm Chi tiết.",p:{temp:.625,tint:.125,split:0,contrast:-.09,sat:-.75,lift:.22,halation:.09,grain:.048,vignette:.08,leak:0,dust:.009,ca:.01,flash:0,frame:"none",detail:.22}}
 ];
 /* ---------- v190: cuộn phim cho từng màu ----------
    Hue OKLab: đỏ≈29 · cam/da≈55-70 · vàng≈110 · lục≈142 · lục lam≈195 · trời≈230 · lam≈264 · hồng sen≈330-355.
    tone: contrast (cong S), shoulder (cuộn vùng sáng), toe (>0 đen đặc, <0 mở vùng tối), black (đen bạc), gamma.
    chromaL: độ rực theo độ sáng [[L,hệ số]]. hues: [tâm hue, độ rộng, quay hue (độ), ±độ rực, ±độ sáng].
    shadow/high: ám màu [a (lục−/hồng+), b (lam−/vàng+)] ở vùng tối/vùng sáng. skin: mức giữ da. */
 const FILM={
  'gon-trongveo':{tone:{contrast:.06,shoulder:.28,toe:-.04},chromaL:[[0,.9],[.25,1],[.6,1.04],[.9,.9],[1,.82]],hues:[[142,30,-6,-.04],[230,30,-4,.06,-.012],[340,25,0,-.12]],shadow:[-.002,-.006],high:[.002,.008],skin:.6},
  'gon-trungtinh':{tone:{contrast:.04,shoulder:.32,black:.008,toe:-.06},chromaL:[[0,.85],[.5,1],[.9,.88],[1,.8]],hues:[[130,35,12,-.06],[210,30,-6,.04],[340,25,-4,-.14],[60,20,0,-.04,.006]],shadow:[-.006,-.004],high:[.001,.004],skin:.7},
  'gon-portra':{tone:{contrast:-.02,shoulder:.4,black:.012,gamma:.97,toe:-.08},chromaL:[[0,.82],[.3,.95],[.6,1],[.85,.86],[1,.75]],hues:[[130,40,-10,-.14],[215,35,-10,-.04],[350,30,4,-.16],[60,22,0,.02,.01]],shadow:[-.004,-.008],high:[.004,.014],skin:.75},
  'gon-dienanh':{tone:{contrast:.1,shoulder:.3,toe:0},chromaL:[[0,.95],[.5,1.05],[.85,.92],[1,.84]],hues:[[140,40,18,-.1],[230,40,-14,.04],[300,30,-10,-.2],[345,25,10,-.12],[60,22,0,.04,.008]],shadow:[-.012,-.014],high:[.004,.012],skin:.7},
  'gon-cinestill':{tone:{contrast:.06,shoulder:.34,toe:-.02},chromaL:[[0,.92],[.5,1],[.9,.9],[1,.8]],hues:[[29,25,-4,.08],[140,35,16,-.12],[230,35,-6,.04],[330,25,-6,-.12]],shadow:[-.008,-.016],high:[0,-.002],skin:.65},
  'gon-lamtroi':{tone:{contrast:.06,shoulder:.3,toe:-.03},chromaL:[[0,.92],[.5,1.04],[.9,.92],[1,.84]],hues:[[230,40,-8,.12,-.02],[195,25,6,.04],[142,35,8,.04],[340,25,0,-.12]],shadow:[-.004,-.012],high:[0,.002],skin:.65},
  'gon-vang':{tone:{contrast:.02,shoulder:.36,black:.01,toe:-.06},chromaL:[[0,.88],[.5,1.02],[.85,.9],[1,.8]],hues:[[110,30,-8,.08,.01],[142,35,-10,-.08],[220,35,-8,-.1],[340,25,6,-.14],[70,22,0,.06]],shadow:[0,-.004],high:[.002,.018],skin:.7},
  'gon-fujiluc':{tone:{contrast:.06,shoulder:.32,toe:-.03},chromaL:[[0,.9],[.5,1.03],[.9,.9],[1,.82]],hues:[[142,35,14,.08],[110,25,10,-.06],[220,30,-10,.06],[340,25,-6,-.16],[60,20,0,-.04]],shadow:[-.012,-.004],high:[.004,.002],skin:.7},
  'gon-caphe':{tone:{contrast:.06,shoulder:.32,toe:0},chromaL:[[0,.92],[.5,1],[.9,.86],[1,.78]],hues:[[60,30,-4,.06,-.01],[142,40,-20,-.3],[230,40,-10,-.3],[340,30,8,-.24]],shadow:[.004,.006],high:[.004,.012],skin:.6},
  'gon-suonglanh':{tone:{contrast:-.06,shoulder:.4,black:.03,gamma:.95,toe:-.06},chromaL:[[0,.7],[.5,.9],[.9,.8],[1,.7]],hues:[[142,40,16,-.16],[230,40,-6,-.04],[340,30,-6,-.2],[60,25,0,-.06]],shadow:[-.006,-.014],high:[-.002,-.004],skin:.6},
  'gon-pastel':{tone:{contrast:-.08,shoulder:.44,black:.025,gamma:.94,toe:-.08},chromaL:[[0,.78],[.5,.92],[.9,.85],[1,.74]],hues:[[142,40,22,-.2],[230,40,-10,-.12],[340,30,-6,-.14],[60,25,-2,0,.01]],shadow:[.002,-.006],high:[.008,.008],skin:.75},
  'gon-anhrua':{tone:{contrast:.06,shoulder:.3,toe:-.04},chromaL:[[0,.9],[.5,1.04],[.9,.92],[1,.84]],hues:[[142,35,10,.04],[220,30,-12,.08],[340,25,-4,-.12],[60,22,0,.02,.006]],shadow:[-.008,-.006],high:[.004,.008],skin:.7},
  'gon-polaroid':{tone:{contrast:-.08,shoulder:.44,black:.035,gamma:.96,toe:-.06},chromaL:[[0,.8],[.5,.94],[.9,.86],[1,.76]],hues:[[142,40,16,-.18],[230,40,-14,-.14],[340,30,6,-.16]],shadow:[-.008,-.004],high:[.006,.014],skin:.6},
  'gon-gr':{tone:{contrast:.12,shoulder:.26,toe:.04},chromaL:[[0,.8],[.5,.95],[.9,.85],[1,.75]],hues:[[29,25,1,.14],[142,40,10,-.22],[230,40,-6,-.18],[340,25,0,-.14]],shadow:[-.006,-.004],high:[0,.004],skin:.6},
  'gon-hk':{tone:{contrast:.06,shoulder:.32,toe:-.02},chromaL:[[0,.95],[.5,1.04],[.9,.9],[1,.82]],hues:[[142,40,22,-.06],[110,25,-6,.06],[29,25,2,.1],[230,35,-6,-.08],[330,30,-10,-.16]],shadow:[-.016,-.004],high:[.004,.012],skin:.7},
  'gon-e100':{tone:{contrast:.1,shoulder:.24,toe:.05},chromaL:[[0,.95],[.5,1.08],[.9,.95],[1,.86]],hues:[[264,35,-6,.12,-.02],[230,30,-4,.08,-.01],[142,35,-4,.06],[340,25,-4,-.12]],shadow:[0,-.008],high:[0,0],skin:.7},
  'gon-ccd':{tone:{contrast:.08,shoulder:.22,toe:-.02},chromaL:[[0,.92],[.5,1.04],[.9,.95],[1,.88]],hues:[[230,40,6,.1],[29,25,-1.5,.08],[142,35,10,-.06],[340,25,0,-.1]],shadow:[.002,-.012],high:[.002,-.006],skin:.65},
  'gon-nguocnang':{tone:{contrast:-.04,shoulder:.42,black:.015,gamma:.97,toe:-.1},chromaL:[[0,.82],[.5,.98],[.9,.86],[1,.76]],hues:[[142,40,-12,-.12],[220,35,-10,-.1],[340,25,6,-.16],[70,25,0,.06,.008]],shadow:[-.002,-.006],high:[.004,.02],skin:.75},
  'gon-demflash':{tone:{contrast:.08,shoulder:.36,toe:0},chromaL:[[0,.9],[.5,1.02],[.9,.9],[1,.82]],hues:[[142,35,14,-.08],[340,25,-4,-.14],[60,22,0,0,.008]],shadow:[-.008,-.004],high:[.002,.008],skin:.75},
  'gon-flash':{tone:{contrast:.08,shoulder:.4,toe:.03},chromaL:[[0,.86],[.5,.98],[.9,.86],[1,.76]],hues:[[142,35,16,-.14],[340,25,-4,-.16],[230,35,-6,-.06]],shadow:[-.006,-.008],high:[0,-.004],skin:.75},
  'gon-hkdem':{tone:{contrast:.08,shoulder:.32,toe:0},chromaL:[[0,.98],[.5,1.06],[.9,.92],[1,.84]],hues:[[142,40,16,0],[330,30,-6,.04],[230,35,-14,.06],[29,25,4,.08]],shadow:[-.014,-.008],high:[.006,.006],skin:.65},
  // Đơn sắc: sắc màu trước khi bỏ màu đóng vai kính lọc (trời tối hơn như kính vàng, da sáng hơn).
  'gon-denrang':{tone:{contrast:.06,shoulder:.32,toe:0},chromaL:[[0,1],[1,1]],hues:[[230,40,0,0,-.05],[264,30,0,0,-.04],[60,25,0,0,.02],[142,35,0,0,.01],[29,20,0,0,-.01]],skin:0},
  'gon-sepia':{tone:{contrast:-.02,shoulder:.4,black:.02,toe:-.04},chromaL:[[0,1],[1,1]],hues:[[230,40,0,0,-.04],[60,25,0,0,.02]],skin:0}
 };
 const FILM_NOTES={
  'gon-trongveo':'vùng sáng cuộn mềm, trời lam sâu, hồng/đỏ rực bớt chói',
  'gon-trungtinh':'lá ngả bạc hà, vùng tối hơi lục lam, da sáng trong',
  'gon-portra':'da ấm màu kem, lá ngả olive, trời lục lam nhạt, vùng sáng mềm',
  'gon-dienanh':'vùng tối xanh két, da cam ấm, lá và trời ngả lục lam',
  'gon-cinestill':'vùng tối lam lạnh, đỏ ấm nổi, lá ngả lục lam',
  'gon-lamtroi':'trời lam sâu và trong, lá tươi, vùng tối lạnh nhẹ',
  'gon-vang':'vùng sáng vàng nắng, lá ngả vàng úa, trời bớt gắt',
  'gon-fujiluc':'lá xanh ngọc, vùng tối ám lục, hồng/tím dịu lại',
  'gon-caphe':'cam ngả nâu, lá và trời dịu màu, vùng tối ấm',
  'gon-suonglanh':'đen nhạt như sương, vùng tối lam lạnh, màu dịu',
  'gon-pastel':'tương phản mềm, vùng sáng hồng ấm, lá bạc hà nhạt',
  'gon-anhrua':'trời lục lam, lá tươi, vùng tối ám lục nhẹ, da ấm',
  'gon-polaroid':'đen bạc, vùng tối lục lam, vùng sáng vàng ấm, màu phai',
  'gon-gr':'đỏ nổi, lá và trời bạc màu, vùng tối đặc',
  'gon-hk':'vùng tối xanh két, vùng sáng vàng đỏ, lá ngả lục lam',
  'gon-e100':'trời lam đậm, màu sạch và rực, đen đặc',
  'gon-ccd':'trời lam tươi, đỏ nổi, vùng sáng hơi lạnh',
  'gon-nguocnang':'vùng sáng vàng ấm cuộn mềm, vùng tối mở, lá ngả olive',
  'gon-demflash':'da sáng ấm, nền tối ám lục, vùng sáng không cháy',
  'gon-flash':'vùng sáng trong lạnh, nền tối đặc, lá ngả lục lam',
  'gon-hkdem':'vùng tối xanh két, đèn đỏ ấm, lá ngả lục lam',
  'gon-denrang':'trời tối hơn như kính lọc vàng, da sáng, vùng sáng cuộn mềm',
  'gon-sepia':'vùng sáng cuộn mềm, trời tối hơn, đen hơi bạc'
 };
 // Dựng mảng số v2 của RayColorMatchCore (105 số): đường tông 11 mốc, độ rực theo độ sáng 11, 12 dải hue × (quay, độ rực,
 // độ sáng), ám màu a/b 11 mốc, giữ da, cổng dải màu (da nhận một phần) và cổng độ sáng (0: chỉ theo dải màu).
 const X=Array.from({length:11},(_,i)=>i/10),K=Array.from({length:12},(_,i)=>i*30),CROSS=2.5,HUE=1.7;
 const sm=t=>t*t*(3-2*t),clamp=(x,a,b)=>x<a?a:x>b?b:x,round=(v,d)=>Math.round(v*d)/d;
 const bump=(h,c,w)=>{const d=((h-c+540)%360)-180;return Math.exp(-.5*(d/w)*(d/w));};
 function tone({black=0,contrast=0,shoulder=0,gamma=1,toe=-.06}){
  return X.map(x=>{let t=Math.pow(x,gamma);t+=contrast*(sm(t)-t);
   if(toe)t-=toe*t*Math.pow(1-t,3)*3;
   if(t>.72)t=.72+(t-.72)*(1-shoulder*((t-.72)/.28)*.5);
   return black+(1-black)*t;});
 }
 const byL=points=>X.map(x=>{if(x<=points[0][0])return points[0][1];for(let i=1;i<points.length;i++)if(x<=points[i][0]){const [a,va]=points[i-1],[b,vb]=points[i];return va+(vb-va)*(x-a)/(b-a);}return points[points.length-1][1];});
 function film(s){
  const rot=K.map(()=>0),chromaH=K.map(()=>1),lightH=K.map(()=>0);
  for(const [c,w,r=0,ch=0,li=0]of s.hues||[])K.forEach((h,i)=>{const k=bump(h,c,w);rot[i]+=r*k*HUE;chromaH[i]+=ch*k*HUE;lightH[i]+=li*k;});
  // Cổng màu (v148): da (hue ≈ 30–90) chỉ nhận một phần ám màu vùng tối/sáng và độ rực theo độ sáng; màu gần xám nhận đủ.
  const sh=s.shadow||[0,0],hi=s.high||[0,0],skinGate=s.skin?.6:0;
  const cross=j=>X.map(x=>(sh[j]*Math.pow(1-sm(clamp(x/.48,0,1)),1.3)+hi[j]*sm(clamp((x-.45)/.5,0,1)))*CROSS);
  const toneY=tone(s.tone||{}).map(v=>round(clamp(v,0,1),1000));for(let i=1;i<toneY.length;i++)if(toneY[i]<toneY[i-1])toneY[i]=toneY[i-1];
  return[2,...toneY,...byL(s.chromaL||[[0,1],[1,1]]).map(v=>round(clamp(v,0,2),1000)),...rot.map(v=>round(clamp(v,-30,30),10)),...chromaH.map(v=>round(clamp(v,0,2),1000)),...lightH.map(v=>round(clamp(v,-.1,.1),1000)),...cross(0).map(v=>round(clamp(v,-.1,.1),10000)),...cross(1).map(v=>round(clamp(v,-.1,.1),10000)),round(clamp(s.skin??.6,0,1),100),...K.map(h=>round(1-skinGate*bump(h,50,22),100)),...X.map(()=>0)];
 }
 for(const r of items){const s=FILM[r.id];if(!s)continue;Object.assign(r.p,{rayMatch:1,rayMatchLook:Object.freeze(film(s))});r.description+=' Màu phim: '+FILM_NOTES[r.id]+'.';}
 /* ---------- v204: rõ nét phim, tự cứu sáng và cứu nét ----------
    Mỗi màu tự đo ảnh: nâng sáng ảnh tối/ngược sáng và giải chập ảnh mờ trước khi lên màu (film-rescue.js). Chất phim mới
    (film-texture.js) thay hạt nhiễu và quầng nhòe: hạt mịn hai cỡ theo tông trung, quầng đỏ chỉ sát mép vùng rất sáng;
    độ đậm theo hạt cũ của từng màu (màu nhiều hạt như Đen trắng, HK điện ảnh giữ chất hạt rõ hơn). Những thứ làm ảnh mềm
    hoặc đục được bớt: quầng sáng nhòe ×0,35, lệch màu viền ×0,3, đen bạc ×0,65, tối góc tối đa 0,45. Chữ ký màu từng
    cuộn phim (sắc theo dải màu, ám màu vùng tối/sáng) đậm hơn v190 (HUE 1,4 → 1,7; CROSS 2 → 2,5); HK điện ảnh bớt vàng
    vùng sáng (0,016 → 0,012) để da giữ sắc. v206: HK điện ảnh xoay dải lam −18 → −6 (áo trắng trong bóng hơi lam vì
    ánh trời bị xoay thành lục lam); vùng tối vẫn xanh két, lá vẫn ngả lục lam. */
 // v208: đo dải chi tiết 1–3 px của từng màu so với ảnh gốc trên bốn ảnh nét: bảy màu dịu làm chi tiết yếu đi 6–20% (tông phẳng
 // kéo theo vân da, sợi tóc). Tăng "Chi tiết" riêng cho chúng để chi tiết ngang ảnh gốc; đường tông và màu giữ nguyên.
 const CRISP={'gon-flash':.7,'gon-polaroid':.68,'gon-pastel':.54,'gon-demflash':.5,'gon-nguocnang':.42,'gon-suonglanh':.4,'gon-sepia':.36,'gon-portra':.32,'gon-vang':.28};
 const r3=v=>round(v,1000);
 for(const r of items){
  if(CRISP[r.id])r.p.detail=Math.max(r.p.detail||0,CRISP[r.id]);
  const p=r.p,grain=p.grain||0;
  Object.assign(p,{rescueLight:1,rescueSharp:1,filmTex:r3(clamp(.35+grain*2.2,.35,.85))});
  if(p.halation)p.halation=r3(p.halation*.35);if(p.grain)p.grain=0;if(p.ca)p.ca=r3(p.ca*.3);if(p.lift)p.lift=r3(p.lift*.65);if(p.vignette>.45)p.vignette=.45;
  r.description+=' Tự cứu sáng và cứu nét theo từng ảnh; hạt phim mịn, quầng đỏ sát mép sáng.';
 }
 return{VERSION:2,items,FILM,film};
});
