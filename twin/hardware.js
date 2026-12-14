// All chassis dimensions are expressed in decimetres. +Z faces the cable side.
function buildHardware() {
  const boxes=new Map(), paints=new Map(), group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
  };
  function paint(color,shininess=32,shine=0x333338) {
    if(typeof color==='object')return color;
    const key=[color,shininess,shine].join('-');
    if(!paints.has(key))paints.set(key,new T.MeshPhongMaterial({color,shininess,specular:shine}));
    return paints.get(key);
  }
  function light(color){return new T.MeshBasicMaterial({color})}
  function mesh(parent,geo,mat,x,y,z) {
    const obj=new T.Mesh(geo,paint(mat));obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  function box(parent,mat,x,y,z,w,h,d,r=0) {
    const key=r?[w,h,d,r].join():'unit';
    if(!boxes.has(key))boxes.set(key,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry());
    const obj=mesh(parent,boxes.get(key),mat,x,y,z);
    if(!r)obj.scale.set(w,h,d);
    return obj;
  }
  // Batch repeated pieces in local space, keeping the movable parts separate.
  function batch(parent) {
    const sets=new Map();
    for(const obj of parent.children){
      if(!obj.isMesh||obj.userData.movable)continue;
      const k=obj.material.uuid+obj.geometry.uuid;
      if(!sets.has(k))sets.set(k,[]);
      sets.get(k).push(obj);
    }
    for(const list of sets.values()){
      if(list.length<2)continue;
      const inst=new T.InstancedMesh(list[0].geometry,list[0].material,list.length);
      list.forEach((obj,i)=>{obj.updateMatrix();inst.setMatrixAt(i,obj.matrix);obj.removeFromParent()});
      inst.computeBoundingSphere();parent.add(inst);
    }
  }
  const plane=new T.PlaneGeometry(),circle=new T.CircleGeometry(1,44);
  function panel(parent,mat,x,y,z,w,h,top=false){
    const p=mesh(parent,plane,mat,x,y,z);p.scale.set(w,h,1);if(top)p.rotation.x=-Math.PI/2;return p;
  }
  function disc(parent,mat,x,y,z,r){
    const p=mesh(parent,circle,mat,x,y,z);p.scale.setScalar(r);return p;
  }
  // Procedural decals: printed legends, brushed grain and fine perforations.
  function texture(w,h,draw) {
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
  }
  const decal=(map,transparent=false)=>new T.MeshPhongMaterial({map,transparent,alphaTest:transparent?.25:0,shininess:16,specular:0x181820});
  function screw(c,x,y,r=5){
    c.fillStyle='#535a69';c.beginPath();c.arc(x,y,r,0,7);c.fill();
    c.lineWidth=1.5;c.strokeStyle='#f6f7ff';c.stroke();
    c.fillStyle='#b1b5c1';c.fillRect(x-r*.7,y-1,r*1.4,2);c.fillRect(x-1,y-r*.7,2,r*1.4);
  }
  function steel(c,w,h){
    const g=c.createLinearGradient(0,0,w,h*.4);
    ['#9196a2','#d3d5dd','#b2b6c1','#e8ebee','#aeb5c4','#d2d5dd'].forEach((v,i)=>g.addColorStop(i/5,v));
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<8000;i++){
      c.fillStyle=i%2?'#ffffff19':'#28263310';c.fillRect(Math.random()*w-80,Math.random()*h,Math.random()*200,.7);
    }
  }
  function sticker(c,x,y){
    c.fillStyle='#f8f8ef';c.fillRect(x,y,174,44);
    c.fillStyle='#282938';
    for(let j=0;j<132;j+=3)c.fillRect(x+6+j,y+5,j%5===0?3:1,22);
    c.font='8px monospace';c.fillText('EDGEPOD   |   BLACKWELL',x+6,y+38);
    c.fillStyle='#ffcd35';c.fillRect(x+142,y+6,27,32);
    c.fillStyle='#191923';c.font='bold 24px sans-serif';c.fillText('!',x+152,y+31);
  }
  const topMetal=decal(texture(1024,1460,(c,w,h)=>{
    steel(c,w,h);c.fillStyle='#515461';
    for(const y of [48,1120,1342])for(let x=54;x<w-42;x+=10)
      for(let b=0;b<6;b++)c.fillRect(x+(b%2)*3,y+9*b,6,5);
    for(const y of [28,220,620,1050,1428])for(const x of [23,w-23])screw(c,x,y,6);
    for(const y of [185,1079,1200]){
      c.fillStyle='#707688';c.fillRect(0,y,w,2);c.fillStyle='#eee';c.fillRect(0,y+3,w,3);
    }
    for(const x of [90,870]){
      c.fillStyle='#0002';c.fillRect(x,270,48,708);c.fillStyle='#fff7';c.fillRect(x+3,273,45,705);c.fillStyle='#abb1bd';c.fillRect(x+4,277,44,697);
    }
    sticker(c,776,1258);sticker(c,58,120);
  }));
  const sideMetal=decal(texture(1400,372,(c,w,h)=>{
    steel(c,w,h);
    for(const y of [14,58,302,352]){
      c.fillStyle='#62687a';c.fillRect(0,y,w,2);c.fillStyle='#eee';c.fillRect(0,y+3,w,2);
      for(let x=26;x<w;x+=140)screw(c,x,y+11,5);
    }
    for(const x of [110,1080]){
      c.fillStyle='#60687a';c.fillRect(x,108,184,67);c.fillStyle='#171c28';c.fillRect(x+8,115,167,52);
      c.fillStyle='#a9adba';c.fillRect(x+14,116,155,15);
    }
    c.fillStyle='#404654';for(let i=0;i<16;i++)for(let j=0;j<9;j++)c.fillRect(490+i*25,115+12*j,18,6);
    sticker(c,920,228);
  }));
  const grill=decal(texture(384,384,(c,w,h)=>{
    c.translate(192,192);c.lineWidth=6;c.strokeStyle='#555860';
    for(let r=59;r<190;r+=19){c.beginPath();c.arc(0,0,r,0,7);c.stroke()}
    c.rotate(Math.PI/4);for(let i=0;i<4;i++){c.fillStyle='#454550';c.fillRect(-6,43,12,205);c.rotate(Math.PI/2)}
    c.rotate(-Math.PI/4);c.fillStyle='#25252b';c.beginPath();c.arc(0,0,61,0,7);c.fill();
    c.fillStyle='#efc94c';c.fillRect(-70,-23,140,46);c.fillStyle='#29211f';c.font='bold 24px sans-serif';c.fillText('⚠  12 V',-56,10);
    for(const x of [-168,168])for(const y of [-168,168])screw(c,x,y,10);
  }),true);
  const fan=decal(texture(256,256,c=>{
    c.translate(128,128);
    for(let i=0;i<9;i++){c.rotate(Math.PI*2/9);c.fillStyle='#383b45';c.beginPath();c.moveTo(-5,20);c.quadraticCurveTo(-64,56,-51,110);c.lineTo(-4,124);c.quadraticCurveTo(-24,47,15,22);c.fill()}
  }),true);
  const vent=decal(texture(256,256,c=>{
    c.fillStyle='#686c7a';c.fillRect(0,0,256,256);c.fillStyle='#191c26';
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){c.beginPath();c.arc(x*16+(y%2?4:12),y*16+8,6.7,0,7);c.fill()}
  }));
  const routerLid=decal(texture(1024,496,(c,w,h)=>{
    c.fillStyle='#f5f6f9';c.fillRect(0,0,w,h);
    for(let i=0;i<4;i++)for(let x=0;x<21;x++){
      c.fillStyle='#454959';c.beginPath();const a=750+x*10,b=86+i*69;
      c.moveTo(a,b);c.lineTo(a+6,b);c.lineTo(a-23,b+51);c.lineTo(a-29,b+51);c.fill();
    }
    c.fillStyle='#676877';c.font='italic bold 37px sans-serif';c.fillText('MikroTik',60,406);
    c.font='18px sans-serif';c.fillText('Cloud Core Router',64,434);
    for(const x of [16,w-16])for(const y of [16,h-16])screw(c,x,y);
  }));
  const steelGray=paint(0xa3abba,35,0x535362),dark=paint(0x161923),black=paint(0x080914),rim=paint(0x474d60);
  const red=paint(0x8b2038,24,0x703443),gold=paint(0xf5bf55),purple=light(0x9674ff),ice=light(0xe4d7ff);
  const glowTex=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fff');g.addColorStop(.25,'#ffffff88');g.addColorStop(.6,'#ffffff27');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const aura=(color,opacity)=>new T.MeshBasicMaterial({map:glowTex,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity});
  const violetGlow=aura(0x713eff,.52);
  function foundation(parent){
    const g=group(parent);
    for(const [y,w,d,h,m] of [[-.32,4.85,6.84,.12,dark],[-.226,4.97,6.98,.075,purple],[-.125,5.03,7.02,.16,rim],[-.04,4.96,6.94,.05,dark]]){
      box(g,m,0,y,0,w,h,d,.055);
    }
    for(const s of [-1,1]){
      box(g,ice,s*1.89,-.13,3.52,.82,.022,.016);
      box(g,purple,s*2.521,-.145,0,.016,.028,5.98);
      for(let i=0;i<5;i++)box(g,ice,s*(.8+i*.091),-.115,3.52,.04,.052,.006).rotation.z=-.41;
      panel(g,violetGlow,s*2.42,-.573,0,2.8,10,true);
    }
    panel(g,violetGlow,0,-.572,3.44,9,2.4,true);
    panel(g,violetGlow,0,-.572,-3.44,9,2.4,true);
    batch(g);
  }
  function port(g,x,y,z,w,h,led){
    box(g,steelGray,x,y,z,w,h,.065);
    box(g,black,x,y,z+.035,w*.84,h*.77,.025);
    for(let i=-2;i<=2;i++)box(g,gold,x+i*w*.105,y-h*.21,z+.05,.009,h*.16,.008);
    box(g,led,x+w*.35,y+h*.38,z+.046,.032,.017,.012);
  }
  function chassis(g,h,led){
    box(g,dark,0,.075,0,4.51,.14,6.43,.025);
    for(const s of [-1,1]){
      box(g,steelGray,s*2.225,h/2,0,.073,h-.02,6.45,.02);
      panel(g,sideMetal,s*2.264,h/2,0,6.43,h-.038).rotation.y=s*Math.PI/2;
      box(g,steelGray,s*2.3,h/2,-3.2,.16,h,.13,.024);
      box(g,dark,s*2.31,h/2,-3.272,.08,h*.6,.02);
    }
    box(g,rim,0,h/2,-3.2,4.43,h-.03,.08);
    // Opposite face with hot-swap drive sleds.
    for(let i=0;i<12;i++){
      const x=(i-5.5)*.341;
      box(g,black,x,h/2,-3.25,.32,h-.14,.09,.025);
      panel(g,vent,x,h*.55,-3.301,.246,h*.54).rotation.y=Math.PI;
      box(g,rim,x,.12,-3.33,.27,.065,.064);box(g,led,x,.22,-3.33,.08,.026,.034);
    }
  }
  function cover(g,h){
    box(g,steelGray,0,h-.044,0,4.527,.088,6.48,.02);
    panel(g,topMetal,0,h+.003,0,4.5,6.44,true);
  }
  function power(g,x,y,z,size,led,id){
    box(g,steelGray,x,y,z-.25,.86*size,1.22*size,.52,.034);
    box(g,black,x,y,z+.028,.856*size,1.14*size,.09,.036);
    const fy=y-.104*size;
    disc(g,rim,x,fy,z+.082,.409*size);disc(g,black,x,fy,z+.09,.38*size);
    const blades=panel(g,fan,x,fy,z+.096,.75*size,.75*size);
    blades.userData.movable=true;rotors.push({id,blades});
    panel(g,grill,x,fy,z+.105,.804*size,.804*size);
    box(g,red,x,y+.462*size,z+.116,.815*size,.18*size,.10,.049);
    box(g,black,x,y+.465*size,z+.17,.47*size,.079*size,.01,.014);
    box(g,led,x+.32*size,y+.29*size,z+.09,.081*size,.035,.024);
    box(g,rim,x,y-.553*size,z+.076,.8*size,.044,.02);
  }
  const ledMats={},cudaBoard=paint(0x1d3136),cardCases=paint(0x242637),cardBand=paint(0x756c54);
  // Component colors use the node's real aggregate readings. A DIMM bank is
  // illustrative: the collector has no per-socket / per-DIMM utilization.
  function processorBank(parent,id,x,z,base,scale) {
    const bank=group(parent,x,base,z);bank.scale.setScalar(scale);
    const cpu=group(bank),ram=group(bank);
    cpu.userData={id,part:'cpu'};ram.userData={id,part:'ram'};
    const core=light(0xab8bff),memory=light(0x48eaff);
    parts.push({id,cpu,ram,core,memory});
    box(cpu,black,0,.045,0,1.12,.09,1.03);
    box(cpu,gold,0,.11,0,.998,.06,.96);
    box(cpu,core,0,.165,0,1.02,.065,.97);
    box(cpu,steelGray,0,.262,0,.93,.16,.88,.027);
    for(let j=-6;j<=6;j++)box(cpu,rim,j*.067,.39,0,.032,.11,.86);
    const cap=light(0xffffff);
    cap.map=texture(180,104,(c,w,h)=>{
      c.fillStyle='#131934';c.fillRect(0,0,w,h);
      c.fillStyle='#edeaff';c.font='bold 53px sans-serif';c.textAlign='center';c.fillText('CPU',90,71);
    });
    box(cpu,core,0,.457,0,.76,.025,.454);
    panel(cpu,cap,0,.473,0,.695,.39,true);
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        const px=side*(.621+j*.109);
        box(ram,black,px,.04,0,.092,.078,1.013);
        box(ram,cudaBoard,px,.202,0,.073,.32,.967);
        box(ram,memory,px,.374,0,.056,.038,.897);
        for(const end of [-1,1])box(ram,steelGray,px,.135,end*.482,.075,.2,.048);
      }
    }
    batch(cpu);batch(ram);
  }
  function board(g,id,y,depth){
    const pcb=group(g);pcb.userData.interior=true;boards[id]=pcb;
    box(pcb,cudaBoard,0,y,0,4.23,.085,depth);
    for(let j=0;j<36;j++){
      const x=(j-17.5)*.11;
      box(pcb,j%3===0?gold:rim,x,y+.045,0,.012,.005,depth-.2);
    }
    for(let j=0;j<18;j++){
      const x=(j-8.5)*.211;
      box(pcb,dark,x,y+.09,-depth*.48,.161,.105,.119);
    }
    return pcb;
  }
  function gpu(g,id) {
    const led=ledMats[id]=light(0x59ffd9);
    const body=group(g),lid=group(g);lids[id]=lid;
    chassis(body,1.75,led);cover(lid,1.75);
    box(body,steelGray,0,.843,3.14,4.46,1.68,.16);
    panel(body,vent,0,1.46,3.225,4.36,.34);
    box(body,dark,0,.84,3.286,3.565,1.35,.18,.026);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.878;
      power(body,x,.85,3.78,1,led,id);
      box(body,rim,x,.123,3.245,.84,.095,.06);
      for(let j=-3;j<4;j++)box(body,black,x+j*.11,.123,3.284,.073,.041,.018);
      for(const s of [-1,1])box(body,rim,x+s*.305,1.466,3.56,.04,.006,.04);
    }
    for(const s of [-1,1]){
      panel(body,vent,s*2,.99,3.232,.399,1.23);
      for(let i=0;i<3;i++)port(body,s*2,.25+i*.26,3.27,.334,.22,led);
      box(body,dark,s*2,1.265,3.25,.253,.53,.082);
      for(let i=0;i<8;i++)box(body,rim,s*2,1.058+.06*i,3.3,.211,.021,.024);
      for(let j=0;j<3;j++)box(body,led,s*2,1.5-j*.061,3.31,.07,.029,.022);
    }
    const pcb=board(g,id,.263,6.09);
    for(const side of [-1,1])processorBank(pcb,id,side*1.01,-2.467,.91,.98);
    for(const side of [-1,1])box(pcb,rim,side*1.01,.61,-2.46,1.03,.62,.96);
    batch(pcb);
    for(let i=0;i<8;i++){
      const x=(i-3.5)*.531;
      const card=group(g,x,.33,.84);card.userData={id,slot:i};
      const band=light(0x444654);
      box(card,black,0,.55,0,.455,1.12,3.88,.049);
      box(card,cardCases,0,.66,0,.466,1.09,3.78,.04);
      box(card,cardBand,0,1.176,0,.48,.08,3.81,.024);
      box(card,black,0,1.205,0,.445,.045,3.76);
      for(const s of [-1,1])box(card,band,s*.194,1.24,0,.045,.028,3.55);
      for(let a=0;a<17;a++)box(card,rim,0,1.233,.48+a*.07,.29,.03,.025);
      box(card,band,0,1.238,-.674,.26,.023,1.6);
      const flag=light(0xffffff);
      flag.map=texture(96,120,(c,w,h)=>{c.fillStyle='#161422';c.fillRect(0,0,w,h);c.fillStyle='white';c.font='bold 70px sans-serif';c.textAlign='center';c.fillText(i,w/2,84)});
      panel(card,flag,0,1.262,.041,.345,.436,true);
      const halo=panel(card,aura(0x805aff,.54),0,1.28,0,.97,4.9,true);
      cards.push({card,band,halo,id,slot:i});
      batch(card);
      box(body,black,x,.8,-1.572,.51,1.11,.64);
      const blades=panel(body,fan,x,1.38,-1.572,.49,.49,true);
      blades.userData.movable=true;rotors.push({id,blades,slot:i});
    }
    batch(body);batch(lid);
  }
  function agent(g){
    const led=ledMats.agent=light(0x59ffd9);
    const lid=lids.agent=group(g);
    chassis(g,.887,led);cover(lid,.887);
    const pcb=board(g,'agent',.183,6.1);
    for(const side of [-1,1])processorBank(pcb,'agent',side*1.014,-.09,.254,1.019);
    for(let j=0;j<6;j++){
      const x=(j-2.5)*.677;
      box(pcb,black,x,.392,-1.237,.633,.36,.633,.036);
      const blades=panel(pcb,fan,x,.58,-1.237,.61,.61,true);
      blades.userData.movable=true;rotors.push({id:'agent',blades});
      box(pcb,rim,x,.35,-2.309,.57,.203,1.174,.029);
      box(pcb,steelGray,x,.459,-2.319,.451,.037,.854);
      box(pcb,led,x,.481,-2.624,.27,.023,.052);
    }
    for(let j=0;j<8;j++){
      const x=(j-3.5)*.473;
      box(pcb,dark,x,.329,1.843,.378,.158,1.95);
      for(let k=0;k<3;k++)box(pcb,rim,x,.456,1.19+k*.57,.317,.119,.421);
      box(pcb,gold,x,.43,2.688,.297,.055,.12);
    }
    batch(pcb);
    box(g,steelGray,0,.43,3.18,4.48,.79,.102);
    for(const x of [-1.807,-1.234])power(g,x,.435,3.37,.641,led,'agent');
    for(const x of [-.479,.471]){
      panel(g,vent,x,.455,3.243,.88,.67);
      for(let i=-1;i<2;i++)box(g,steelGray,x,.463+i*.19,3.27,.819,.117,.075);
    }
    box(g,0x414fb5,.51,.237,3.33,.41,.154,.092);
    panel(g,vent,1.58,.453,3.25,1.27,.69);
    for(let i=0;i<4;i++)port(g,1.171+i*.272,.34,3.29,.246,.236,led);
    for(let i=0;i<2;i++)port(g,1.5+i*.402,.61,3.29,.37,.19,led);
    batch(g);
  }
  function router(g){
    const led=ledMats.router=light(0x59ffd9);
    const white=paint(0xe4e5ea,12,0x121219);
    const lid=lids.router=group(g);
    box(g,white,0,.062,0,4.32,.088,2.09,.013);
    for(const s of [-1,1]){
      box(g,white,s*2.126,.235,0,.068,.383,2.09);
      box(g,white,0,.235,s*1.011,4.3,.383,.068);
    }
    box(lid,white,0,.444,0,4.32,.059,2.09,.018);
    panel(lid,routerLid,0,.475,0,4.279,2.072,true);
    const pcb=board(g,'router',.137,1.94);
    processorBank(pcb,'router',.407,-.187,.196,.48);
    for(let j=0;j<9;j++){
      box(pcb,rim,-1.821+j*.293,.298,.705,.269,.209,.463);
      box(pcb,black,-1.82+j*.293,.25,-.647,.215,.122,.26);
    }
    for(const x of [-1.342,1.47]){
      box(pcb,black,x,.25,-.11,.882,.139,.691);
      for(let i=0;i<9;i++)box(pcb,steelGray,x+(i-4)*.093,.349,-.11,.044,.1,.661);
    }
    batch(pcb);
    for(let i=0;i<8;i++)for(let row=0;row<2;row++)port(g,-1.789+i*.243+(i>3?.062:0),.154+row*.182,1.055,.232,.173,led);
    for(let i=0;i<2;i++)port(g,.484+i*.331,.238,1.046,.295,.212,led);
    for(let i=0;i<18;i++)box(g,rim,1.055+i*.057,.352,1.046,.018,.095,.013).rotation.z=-.65;
    for(const s of [-1,1])for(let i=0;i<27;i++)box(g,rim,s*2.165,.29,-.81+i*.056,.012,.141,.02).rotation.x=.67;
    for(let i=0;i<3;i++)box(g,led,-2.033,.169+i*.069,1.054,.066,.031,.02);
    batch(g);
  }
  const machines={},platforms=[];
  {{rack.js}}
  const {separate,swing}=buildEnclosure();
  const rackPose={gpu1:[0,0],gpu2:[1.81,0],agent:[3.6,-.24],router:[4.527,1.84]};
  for(const [i,id] of circleOrder.entries()){
    const g=machines[id]=group(scene);g.userData.id=id;
    if(id==='agent')agent(g);else if(id==='router')router(g);else gpu(g,id);
    const platform=platforms[i]=group(scene);foundation(platform);
    if(id==='router')platform.scale.z=.36;
  }
  // Four independent trays. They clear the rails vertically, corkscrew out
  // around the hub and settle at exact quarter turns. Reverse on return.
  function arrange(t,row=0){
    separate(Math.max(1-t,row));
    // Let the door swing away before the servers start their spiral.
    t=Math.min(t/.81,1);
    const u=1-t;
    for(const [i,id] of circleOrder.entries()){
      const g=machines[id],p=platforms[i],[y,z]=rackPose[id];
      const a=outletYaw(id),phase=a-2.44*t;
      const travel=u*u*(3-2*u),r=-6.93*travel;
      const lift=Math.sin(Math.PI*u)**2*(i+1)*1.03;
      g.position.set(r*Math.sin(phase),y*t+lift+i*.21*u,z*t+r*Math.cos(phase));
      g.rotation.set(0,travel*a-1.32*Math.sin(Math.PI*u),0);g.scale.setScalar(1);
      p.position.copy(g.position);p.rotation.y=g.rotation.y;
      p.visible=u>.77&&row<.03;p.scale.y=Math.max(.001,(u-.77)/.23);
    }
  }
  arrange(1);scene.updateMatrixWorld();
  return {arrange,swing,machines,ledMats,glowTex,group,box,paint,light};
}
