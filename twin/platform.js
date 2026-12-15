// Eagle Stream. The covers move with the lid to reveal both CPU sockets.
// Normalized rear datum +3.22 dm keeps the existing port locations fixed.
const pcbGreen=paint(0x16674b,19),plastic=paint(0x15181d,21),aluminium=paint(0xaeb3bb,54,0x78716b);
const bronze=paint(0xc3a072,42,0x78633a),blue=paint(0x244ec6),cream=paint(0xe6dfbf);
const trace=decal(texture(768,1080,(c,w,h)=>{
  c.fillStyle='#176046';c.fillRect(0,0,w,h);
  for(let j=0;j<23;j++)for(let i=0;i<16;i++){
    const x=i*48,y=j*47;
    c.strokeStyle='#62a47677';c.lineWidth=1;
    for(let k=0;k<4;k++){
      c.beginPath();c.moveTo(x+3*k,y);c.lineTo(x+3*k,y+12);
      c.lineTo(x+15+3*k,y+27);c.lineTo(x+15+3*k,y+47);c.stroke();
    }
    c.fillStyle='#d4d6aa';
    for(let k=0;k<6;k++)c.fillRect(x+34+(k%2)*6,y+7+k*5,3,3);
    if((3*j+i)%7===0){
      c.fillStyle='#152b26';c.fillRect(x+3,y+2,29,28);
      c.fillStyle='#22272b';c.fillRect(x+6,y+5,23,22);
      c.fillStyle='#abb8a6';c.fillRect(x+9,y+9,12,1);
    }
  }
}));
const fins=decal(texture(256,512,(c,w,h)=>{
  c.fillStyle='#968875';c.fillRect(0,0,w,h);
  for(let i=0;i<w;i+=6){
    c.fillStyle='#443e3a';c.fillRect(i,0,2,h);
    c.fillStyle='#ede9d9';c.fillRect(i+2,0,3,h);
  }
}));
const heatLabel=decal(texture(384,272,(c,w,h)=>{
  c.fillStyle='#efefe8';c.fillRect(0,0,w,h);
  c.fillStyle='#191c25';c.font='bold 37px monospace';c.fillText('△   CAUTION',28,52);
  c.font='21px monospace';c.fillText('HOT SURFACE',28,95);
  c.fillText('TIGHTEN IN SEQUENCE',28,132);
  c.fillText('1   →   2   →   3   →   4',28,172);
  for(let j=0;j<4;j++){screw(c,54+86*j,222,13)}
}));
const driveTray=decal(texture(896,226,(c,w,h)=>{
  steel(c,w,h);
  for(let i=0;i<4;i++){
    sticker(c,34+i*213,47);
    for(let j=0;j<5;j++)for(let k=0;k<23;k++){
      c.fillStyle='#505464';c.fillRect(19+i*217+k*9,143+j*9,6,5);
    }
    screw(c,38+i*216,112,6);
  }
}));
const riser=decal(texture(256,672,(c,w,h)=>{
  steel(c,w,h);
  for(let j=0;j<2;j++){
    c.fillStyle='#4d6184';c.beginPath();c.roundRect(72,42+j*331,93,133,44);c.fill();
    c.fillStyle='#101724';c.beginPath();c.roundRect(79,49+j*331,79,119,39);c.fill();
  }
  for(let i=0;i<10;i++)for(let j=0;j<4;j++){
    c.fillStyle='#30333b';c.fillRect(16+i*23,545+j*21,15,15);
  }
  screw(c,24,21,8);screw(c,231,642,8);
}));
const fanLids=Array.from({length:4},(_,i)=>decal(texture(256,150,(c,w,h)=>{
  c.fillStyle='#242632';c.fillRect(0,0,w,h);
  c.fillStyle='#595f6c';c.fillRect(20,16,35,10);c.fillRect(202,16,35,10);
  c.font='bold 20px monospace';c.fillStyle='#aaaeb9';c.textAlign='center';c.fillText('AIR FLOW',128,62);c.fillText('▼',128,85);
  c.fillStyle='#eff1f7';c.fillText((2*i+1)+'  ✣  '+(2*i+2),128,132);
})));
function harness(g,points,radius,color){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
  return mesh(g,new T.TubeGeometry(path,16,radius,6,false),color,0,0,0);
}
function mainboard(g,id,start,end){
  const pcb=boards[id]=group(g);pcb.userData.interior=true;
  const z=(start+end)/2;
  box(pcb,pcbGreen,0,.183,z,4.29,.065,end-start);
  panel(pcb,trace,0,.218,z,4.25,end-start,true);
  for(const x of [-2.02,2.02])for(let j=0;j<10;j++){
    box(pcb,j%3?rim:cream,x,.268,start+.15+j*.18,.1,.083,.107);
    box(pcb,aluminium,x,.315,start+.15+j*.18,.078,.02,.079);
  }
  return pcb;
}
function fanWall(pcb,id,z,tall){
  const height=tall?1.545:.64;
  box(pcb,rim,0,.195,z,4.29,.09,.65);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*1.016;
    box(pcb,plastic,x,.16+height/2,z,.98,height-.06,.59,.034);
    box(pcb,tall?aluminium:black,x,.16+height-.029,z,.976,.047,.618);
    if(tall)panel(pcb,fanLids[i],x,1.705,z,.915,.569,true);
    else for(const side of [-1,1]){
      box(pcb,blue,x+side*.312,.81,z,.202,.046,.282,.045);
      box(pcb,black,x+side*.312,.833,z,.143,.02,.198,.028);
    }
    for(let layer=0;layer<(tall?2:1);layer++){
      const y=tall?.501+.792*layer:.449,d=tall?.766:.556;
      disc(pcb,rim,x,y,z+.3,d*.53);disc(pcb,black,x,y,z+.309,d*.50);
      const blades=panel(pcb,fan,x,y,z+.321,d,d);
      blades.userData.movable=true;rotors.push({id,blades});
      disc(pcb,plastic,x,y,z+.332,d*.147);
      for(const s of [-1,1])box(pcb,black,x,y,z+.339,d,.018,.017).rotation.z=s*.785;
    }
  }
}
// Reuse five draw calls per socket for the populated DIMMs, even when a new
// sample changes the number installed. The slot order is logical EDAC order.
function memoryBank(parent,memory,id,socket){
  const specs=[[pcbGreen,.036,.327,1.34,.206,0],[memory,.03,.021,1.31,.377,0],
    [black,.052,.174,1.21,.175,0],[cream,.056,.185,.036,.12,-.679],[cream,.056,.185,.036,.12,.679]];
  const chunks=specs.map(([mat,w,h,d,y,z])=>{
    const inst=new T.InstancedMesh(new T.BoxGeometry(w,h,d),mat,16);
    parent.add(inst);inst.count=0;
    return {inst,y,z};
  });
  const xs=[],logical=[];
  const marker=box(parent,light(0xffed9d),0,.402,0,.054,.027,1.374);
  marker.userData.movable=true;marker.visible=false;
  for(const {inst} of chunks)inst.userData.dimmIndices=logical;
  for(let j=0;j<16;j++){
    const x=(j<8?-1:1)*(.484+(j%8)*.078);
    xs.push(x);
    const start=parent.children.length;
    box(parent,j%2?black:blue,x,.046,0,.066,.085,1.403);
    box(parent,rim,x,.092,0,.021,.008,1.34);
    for(const side of [-1,1])box(parent,cream,x,.068,side*.706,.064,.095,.051);
    for(const obj of parent.children.slice(start))obj.userData.dimm=j;
  }
  batch(parent);
  let last='';
  const update=row=>{
    marker.visible=id===view&&activePart==='ram'&&activeSocket===socket&&activeDimm!=null;
    if(marker.visible)marker.position.x=xs[activeDimm];
    const mask=row?.map(v=>+!!v).join('')||'1010101010101010';
    if(mask===last)return;
    last=mask;
    logical.length=0;
    for(let i=0;i<xs.length;i++)if(mask[i]==='1')logical.push(i);
    const m=new T.Matrix4();
    for(const {inst,y,z} of chunks){
      inst.count=0;
      for(const [j,x] of xs.entries())if(mask[j]==='1')inst.setMatrixAt(inst.count++,m.makeTranslation(x,y,z));
      inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();
    }
  };
  update();
  return update;
}
function xeon(pcb,id,index,z){
  const x=index?1.07:-1.07;
  const bank=group(pcb,x,.225,z),cpu=group(bank),ram=group(bank);
  cpu.userData={id,part:'cpu',socket:index};ram.userData={id,part:'ram',socket:index};
  const core=light(0xab8bff),memory=light(0x48eaff);
  parts.push({id,core,memory,index,update:memoryBank(ram,memory,id,index)});
  box(cpu,black,0,.047,0,.882,.089,1.39);
  box(cpu,bronze,0,.107,0,.84,.049,1.34);
  box(cpu,aluminium,0,.252,0,.771,.26,1.28);
  box(cpu,rim,0,.348,0,.719,.134,1.295);
  for(let i=-10;i<=10;i++)box(cpu,aluminium,i*.035,.287,0,.017,.255,1.33);
  panel(cpu,fins,0,.42,0,.74,1.27,true);
  box(cpu,aluminium,0,.438,-.27,.793,.053,.325);
  box(cpu,aluminium,0,.436,-.488,.409,.046,.236);
  for(const [px,pz] of [[0,-.51],[-.302,-.278],[0,-.278],[.302,-.278]]){
    const stud=disc(cpu,bronze,px,.471,pz,.049);stud.rotation.x=-Math.PI/2;
  }
  panel(cpu,heatLabel,0,.448,.221,.689,.484,true);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    box(cpu,bronze,sx*.377,.296,sz*.517,.074,.223,.085);
    box(cpu,dark,sx*.377,.419,sz*.517,.037,.02,.039);
  }
  box(cpu,core,0,.458,.548,.693,.022,.041);
  batch(cpu);
}
function tray(pcb,z,h,d){
  box(pcb,steelGray,0,h/2,z,4.304,h-.03,d,.025);
  panel(pcb,driveTray,0,h,z,4.25,d-.035,true);
  box(pcb,rim,0,h-.07,z+d/2,4.29,.115,.024);
}
const passiveSink=decal(texture(170,1024,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,w,0);
  for(const [i,v] of ['#6b6153','#e2ceaa','#f4e1bd','#c8b28d','#968568'].entries())g.addColorStop(i/4,v);
  c.fillStyle='#161922';c.fillRect(0,0,w,h);
  for(let i=0;i<h;i+=6){
    const cut=42-28*Math.exp(-((i-177)**2)/10076);
    c.fillStyle=g;c.fillRect(cut,i,w-cut-11,5);
    c.fillStyle='#312923';c.fillRect(cut,i,w-cut-11,1);
  }
  c.save();c.translate(16,923);c.rotate(-Math.PI/2);
  c.fillStyle='#e2ceaa';c.font='bold 17px monospace';c.fillText('RTX PRO 6000',0,0);c.restore();
}));
// A removable black air baffle sits between the lid and the sockets.
// In the scan lens it is a skin, so it cannot obscure a selected part.
function baffle(g,id,z){
  const frame=ducts[id]=group(g,0,0,z);
  const mat=paint(0x161821,18).clone();
  mat.transparent=true;
  frame.userData.finish=mat;
  const height=id==='agent'?.755:1.39;
  for(const x of [-1.07,1.07]){
    box(frame,mat,x,height,0,2.09,.06,1.736,.027);
    for(const side of [-1,1]){
      box(frame,mat,x+side*.697,height+.047,0,.09,.041,1.604);
      box(frame,mat,x+side*.942,height-.13,0,.038,.282,1.726);
    }
    box(frame,mat,x,height+.054,-.38,.935,.09,.58,.033);
    box(frame,mat,x,height+.039,.578,.34,.083,.208,.022);
  }
  batch(frame);
  frame.traverse(obj=>obj.raycast=()=>{});
}
function gpuTray(g,id){
  baffle(g,id,-1.57);
  const pcb=mainboard(g,id,-3.18,3.11);
  tray(pcb,-3.856,1.659,1.16);
  fanWall(pcb,id,-2.896,true);
  for(let k=0;k<2;k++)xeon(pcb,id,k,-1.57);
  for(const side of [-1,1]){
    for(let k=0;k<3;k++){
      const x=side*(2.055+.046*k);
      harness(pcb,[[x,.34,-.66],[x,.43,-.41],[x,.44,.02],[x,.42,2.7],[x,.32,2.99]],.035,plastic);
    }
    box(pcb,rim,side*2.012,.308,-.441,.31,.16,.27);
  }
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.423;
    const card=group(g,x,.33,1.476);card.userData={id,slot:i};card.scale.x=.888;
    const band=light(0x444654);
    box(card,plastic,0,.567,0,.46,1.112,2.971,.048);
    box(card,black,0,1.117,0,.464,.046,2.941);
    panel(card,passiveSink,0,1.15,0,.447,2.903,true);
    for(const s of [-1,1])box(card,band,s*.217,1.158,0,.028,.021,2.806);
    for(const s of [-1,1])box(card,rim,0,.644,s*1.478,.422,.864,.032);
    const flag=light(0xffffff);
    flag.map=texture(96,96,(c,w,h)=>{
      c.fillStyle='#0e1220';c.fillRect(0,0,w,h);c.fillStyle='white';c.font='bold 69px sans-serif';
      c.textAlign='center';c.fillText(i,48,73);
    });
    box(card,band,0,1.16,-.892,.327,.027,.369);
    panel(card,flag,0,1.178,-.892,.29,.313,true);
    const halo=panel(card,aura(0x805aff,.3),0,1.185,-.854,.74,1.48,true);
    halo.raycast=()=>{};
    cards.push({card,band,halo,id,slot:i});
    batch(card);
    box(pcb,black,x,1.176,-.062,.265,.164,.158);
    for(let k=-1;k<=1;k++){
      const px=x+k*.046;
      harness(pcb,[[px,1.19,-.083],[px,1.23,-.23],[px,.951,-.444],[px,.54,-.45],[px,.411,-.585]],
        .026,k===0?0xe4b838:0x17181e);
    }
    box(pcb,rim,x,.594,-.473,.182,.064,.1);
  }
  // The transverse retainer slides towards the back before the card lifts.
  const bar=group(pcb,0,1.583,1.55);
  box(bar,aluminium,0,0,0,4.36,.085,.315,.021);
  for(const s of [-1,1]){
    box(bar,steelGray,0,.048,s*.128,4.348,.026,.026);
    box(bar,rim,s*2.13,.053,0,.055,.028,.062);
  }
  bar.traverse(obj=>obj.raycast=()=>{});
  braces[id]=bar;
  box(pcb,steelGray,0,.438,-.422,4.15,.071,.061);
  for(const side of [-1,1])box(pcb,rim,side*2.13,.922,1.493,.064,.068,3.043);
  batch(pcb);
}
function agentTray(g){
  baffle(g,'agent',-.708);
  const pcb=mainboard(g,'agent',-2.56,3.079);
  tray(pcb,-3.35,.776,1.83);
  fanWall(pcb,'agent',-1.956,false);
  for(let k=0;k<2;k++)xeon(pcb,'agent',k,-.708);
  for(const x of [-1.298,.032]){
    box(pcb,aluminium,x,.507,2.085,.55,.495,1.969,.026);
    box(pcb,rim,x-.26,.489,2.085,.051,.386,1.867);
    box(pcb,steelGray,x+.222,.746,2.747,.935,.045,.633);
    panel(pcb,riser,x,.764,2.086,.541,1.973,true);
    panel(pcb,vent,x+.611,.776,2.754,.275,.449,true);
  }
  // Dual PSU enclosure on the right, M.2 socket, CMOS cell and braided cables.
  box(pcb,aluminium,1.49,.491,1.944,1.231,.52,2.125,.028);
  panel(pcb,sideMetal,1.49,.756,1.944,1.204,2.083,true);
  box(pcb,black,.555,.28,1.481,.238,.086,1.012);
  box(pcb,cream,.555,.334,1.349,.167,.025,.372);
  disc(pcb,aluminium,-.573,.285,2.125,.108).rotation.x=-Math.PI/2;
  for(let j=0;j<4;j++){
    const z=.124+j*.072;
    harness(pcb,[[-2.14,.53,-1.752],[-2.134,.668,-.34],[-2.098,.654,z],
      [-1.796,.633,z+.18],[-.726,.412,z+.216],[-.574,.317,z+.30]],.036,j%2?0x185b76:0x222637);
    box(pcb,black,-.542,.302,z+.301,.146,.091,.084);
  }
  for(let i=0;i<3;i++){
    harness(pcb,[[1.531+i*.05,.289,.984],[1.583+i*.079,.343,.694],[1.323+i*.059,.426,.343]],.025,i?black:0xffce38);
  }
  for(let j=0;j<9;j++)box(pcb,dark,-1.96+j*.043,.34,2.226,.026,.194,.566);
  batch(pcb);
}
