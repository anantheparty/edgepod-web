// Reusable, local-coordinate backplane builders. Tags survive mesh batching.
const metal=paint(0xa9abb1,50),nickel=paint(0x777d89,65),oxide=paint(0x0e1119,22);
const fuse=paint(0x292b34,44),wine=paint(0x581f30,65,0x996677);
const wireSkin=paint(0x171922,38,0x777988);
const crpsGrill=decal(texture(192,192,c=>{
  c.translate(96,96);c.strokeStyle='#b8bbc8';c.lineWidth=7;
  for(const r of [61,84]){c.beginPath();c.arc(0,0,r,0,7);c.stroke()}
  for(const s of [-1,1]){c.beginPath();c.moveTo(-84,84*s);c.lineTo(84,-84*s);c.stroke()}
  for(const x of [-80,80])for(const y of [-80,80])screw(c,x,y,11);
}),true);
const fanLabel=decal(texture(384,384,c=>{
  c.translate(192,192);
  c.strokeStyle='#343442';c.lineWidth=8;
  for(let j=0;j<8;j++){
    c.beginPath();c.moveTo(-39,-85);c.quadraticCurveTo(-134,-73,-179,38);c.stroke();
    c.rotate(Math.PI/4);
  }
  c.beginPath();c.arc(0,0,89,0,7);c.fillStyle='#18181e';c.fill();
  c.fillStyle='#eab840';c.fillRect(-70,-23,140,46);
  c.fillStyle='#171719';c.font='bold 18px sans-serif';c.textAlign='center';c.fillText('⚠ WARNING',0,-3);
  c.font='10px sans-serif';c.fillText('MOVING FAN BLADES',0,12);
}),true);
const meshPlate=decal(texture(512,128,c=>{
  c.fillStyle='#a9aab0';c.fillRect(0,0,512,128);
  for(let i=0;i<40;i++)for(let j=0;j<10;j++){c.fillStyle='#26272e';c.fillRect(2+i*13,2+j*13,9,9)}
}));
function tagSection(parent,m,build){
  const mark=parent.children.length;
  build();
  for(let i=mark;i<parent.children.length;i++)parent.children[i].userData.unit=m;
}
function partOutline(m,parent,x,y,z,w,h,d){
  const frame=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(w,h,d)),
    new T.LineBasicMaterial({color:unitTint(m),transparent:true,depthTest:false,depthWrite:false}));
  frame.position.set(x,y,z);frame.visible=false;frame.renderOrder=7;
  frame.raycast=()=>{};parent.add(frame);unitMarks.push({m,frame});
}
function rearFan(body,m){
  const [x,y,z]=m.xyz;
  tagSection(body,m,()=>{
    box(body,metal,x,y+.025,z,.854,1.166,.58,.028);
    box(body,oxide,x,y,z+.113,.849,1.127,.441,.047);
    box(body,wine,x,y+.472,z+.339,.824,.22,.073,.054);
    box(body,oxide,x,y+.49,z+.379,.485,.132,.02,.022);
    box(body,wine,x,y+.557,z+.397,.55,.066,.072,.021);
    const fy=y-.1;
    box(body,fuse,x,fy,z+.339,.82,.824,.036,.036);
    disc(body,black,x,fy,z+.364,.399);
    const blades=panel(body,fan,x,fy,z+.371,.788,.788);
    blades.userData.movable=true;rotors.push({id:m.id,blades});
    panel(body,fanLabel,x,fy,z+.381,.79,.79);
    for(const s of [-1,1])box(body,black,x+s*.414,y-.064,z+.376,.023,.977,.035);
  });
  partOutline(m,body,x,y,z+.238,.855,1.153,.365);
}
function mains(parent,psu,router){
  const {id,xyz:[x,y]}=psu;
  const wire=devices[id].byKey[psu.lead],px=x+(router?0:.132);
  const socket=group(parent,px,y,router?-1.08:3.337);
  if(router)socket.rotation.y=Math.PI;
  socket.userData.unit=wire;
  const jacket=wireSkin.clone(),groove=paint(0x262836);
  const sleeve=new T.CylinderGeometry(.074,.066,.169,12);
  box(socket,oxide,0,0,.072,.214,.178,.182,.032);
  mesh(socket,sleeve,jacket,0,0,.203).rotation.x=Math.PI/2;
  for(let i=0;i<4;i++)disc(socket,groove,0,0,.143+.039*i,.077);
  const sign=Math.sign(px)*(router?-1:1),end=sign*(router?2.05:2.245)-(router?-px:px);
  const lane=router?.619:1.095+(Math.abs(x)>1.4?.105:0);
  const points=[[0,0,.22],[0,0,.378],[sign*.082,-.092,.552],
    [end*.49,-y-.061,lane*.84],[end*.90,-y-.162,lane],[end,-y-.162,lane]];
  const lead=harness(socket,points,.044,jacket);
  // End the visible run in an insulated cable guide. No PDU is inferred.
  box(socket,fuse,end,-y-.162,lane,.181,.212,.187,.037);
  box(socket,black,end-sign*.052,-y-.162,lane,.168,.139,.139,.017);
  box(socket,nickel,end,-y-.067,lane,.138,.031,.15,.012);
  for(const s of [-1,1])box(socket,nickel,end,-y-.151,lane+s*.084,.143,.171,.023);
  batch(socket);
  powerLeads.push({wire,psu,socket,jacket,lead});
}
function supply(body,m){
  const [x,y,z]=m.xyz,router=m.id==='router',wide=m.id==='agent';
  const w=router?.487:wide?1.075:.779;
  tagSection(body,m,()=>{
    if(router){
      box(body,metal,x,y,z,w,.31,.057,.018);
      box(body,black,x,y,z-.029,.327,.232,.08,.028);
      panel(body,vent,x*.46,y,z-.013,.641,.257).rotation.y=Math.PI;
      return;
    }
    box(body,metal,x,y,z-.056,w,.365,.177,.024);
    box(body,nickel,x,y,z+.033,w-.039,.338,.039);
    box(body,oxide,x+.121,y,z+.064,.318,.269,.041,.019);
    const fx=x-(wide?.318:.203);
    disc(body,black,fx,y,z+.064,.159);
    const blades=panel(body,fan,fx,y,z+.073,.298,.298);
    blades.userData.movable=true;rotors.push({id:m.id,blades});
    disc(body,metal,fx,y,z+.084,.066);
    panel(body,crpsGrill,fx,y,z+.089,.336,.336);
    box(body,blue,x+w*.405,y-.028,z+.083,.059,.155,.09,.01);
    box(body,rim,x+w*.399,y+.102,z+.066,.056,.046,.024);
    box(body,metal,x,y+.178,z+.065,w-.01,.012,.016);
  });
  partOutline(m,body,x,y,z,w,.368,.21);
  mains(body,m,router);
}
function adapters(body,pcb,id){
  const gpu=devices[id].height===4;
  for(const m of devices[id].modules.filter(cardUnits)){
    const [x,y,z]=m.xyz,ocp=m.type==='ocp';
    const upright=gpu&&!ocp,w=ocp?.684:upright?.185:1.125,h=ocp?.165:upright?.955:.303;
    tagSection(body,m,()=>{
      box(body,nickel,x,y,3.241,w,h,.067,.012);
      panel(body,meshPlate,x,y,3.279,w-.019,h-.024);
      for(const sign of [-1,1])disc(body,metal,x+(upright?0:sign*w*.46),y+(upright?sign*.452:0),3.28,.023);
    });
    partOutline(m,body,x,y,3.266,w+.012,h,.128);
    if(ocp)continue;
    tagSection(pcb,m,()=>{
      if(upright){
        box(pcb,pcbGreen,x-.055,1.023,z,.031,.934,1.218);
        box(pcb,bronze,x-.047,.558,z,.04,.089,.921);
        box(pcb,metal,x,1.288,2.831,.146,.352,.619,.012);
        box(pcb,metal,x,1.411,2.281,.132,.156,.422,.012);
        for(let j=0;j<8;j++)box(pcb,rim,x,1.497,2.067+j*.044,.144,.068,.022);
        box(pcb,black,x,.531,z,.158,.127,.97);
      }else{
        box(pcb,pcbGreen,x,.451,2.295,1.026,.038,1.51);
        box(pcb,metal,x,.585,2.806,.615,.212,.615);
        box(pcb,black,x,.465,2.067,.501,.062,.325);
      }
    });
    partOutline(m,pcb,x,upright?1.028:.572,z,upright?.182:1.119,upright?1.019:.426,1.254);
  }
}
function rearAssembly(body,pcb,id){
  const gpu=devices[id].height===4,h=gpu?1.75:.887;
  box(body,metal,0,h/2,3.141,4.435,h-.028,.162);
  if(gpu){
    for(let s of [-1,1])panel(body,meshPlate,s*1.966,1.036,3.229,.471,1.159);
    for(let j=0;j<4;j++)panel(body,meshPlate,(j-1.5)*1.078,1.682,3.229,1.078,.069);
  }else{
    for(let x of [-1.475,-.14])panel(body,meshPlate,x,.628,3.226,1.34,.411);
    for(const x of [-1.47, .735])panel(body,meshPlate,x,.203,3.226,x<0?1.576:.521,.359);
  }
  adapters(body,pcb,id);
  for(const m of devices[id].modules){
    if(m.type==='fan')rearFan(body,m);
    if(m.type==='psu')supply(body,m);
  }
  for(const p of ports[id])port(body,p,ledMats[id]);
  for(const s of [-1,1])panel(body,meshPlate,s*.504,.143,3.232,.123,.164);
  for(let i=0;i<2;i++){
    box(body,rim,-.382,.283+i*.074,3.259,.141,.063,.052);
    box(body,black,-.382,.283+i*.074,3.287,.116,.047,.018);
  }
  for(const [x,c] of [[-.124,blue],[.388,black]]){
    box(body,metal,x,.312,3.24,.232,.127,.067,.015);
    box(body,c,x,.312,3.293,.168,.093,.045,.012);
    for(const s of [-1,1])disc(body,nickel,x+s*.104,.312,3.279,.019);
    for(let j=0;j<5;j++)box(body,gold,x+(j-2)*.029,.319,3.318,.01,.011,.009);
  }
  batch(pcb);
}
