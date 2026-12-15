// Room geometry is illustrative. Only cabinets present in the inventory are
// represented as equipment. The empty neighbouring bays have no telemetry.
function buildFacility(){
  const deck=group(scene),flooring=paint(0x1a1e35),edge=paint(0x454964);
  const strip=light(0x997dff),cool=light(0x65d4ef);
  const tile=decal(texture(384,384,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,'#292d4a');grad.addColorStop(1,'#181b32');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    c.strokeStyle='#575975';c.lineWidth=3;c.strokeRect(3,3,378,378);
    for(const x of [18,366])for(const y of [18,366])screw(c,x,y,3.5);
  }));
  box(deck,dark,0,-1.325,0,31.06,1.03,24.81,.164);
  box(deck,strip,0,-1.03,0,31.15,.047,24.88);
  for(let i=-2;i<=2;i++)for(let j=0;j<4;j++){
    const x=i*6.08,z=(j-1.5)*6.08;
    box(deck,flooring,x,-.731,z,6.039,.18,6.039);
    panel(deck,tile,x,-.632,z,6.035,6.035,true);
    if(j===0||j===3){
      box(deck,black,x,-.625,z,4.18,.031,2.07);
      for(let k=-7;k<=7;k++)box(deck,edge,x,-.58,z+.127*k,4.10,.036,.068);
      box(deck,j===3?cool:strip,x,-.59,z+1.17,4.09,.04,.038);
    }
  }
  for(const d of [-1,1]){
    for(let i=-2;i<=2;i++){
      box(deck,edge,i*6.08,-.523,d*12.195,6.03,.41,.177);
      box(deck,strip,i*6.08,-.306,d*12.195,5.21,.019,.052);
    }
    box(deck,edge,d*15.276,-.518,0,.187,.427,24.516);
    for(let k=-1;k<=1;k++){
      const x=k*7.5;
      box(deck,edge,x,-.556,d*5.763,6.773,.066,.146);
      for(const s of [-1,1]){
        box(deck,k===0?strip:edge,x+s*3.33,-.501,d*5.064,.064,.052,1.502);
        box(deck,k===0?strip:edge,x+s*2.59,-.501,d*5.765,1.538,.052,.064);
      }
    }
    const gantry=group(deck,d*13.74,0,-.40);
    for(let i=-1;i<2;i++){
      const z=i*5.89;
      box(gantry,flooring,0,.648,z,1.32,2.515,5.785,.111);
      box(gantry,edge,0,1.922,z,1.39,.101,5.779);
      for(let j=-8;j<=8;j++)box(gantry,black,0,1.981,z+j*.28,.93,.045,.16);
      box(gantry,cool,-d*.679,1.74,z,.057,.073,4.934);
      for(let j=0;j<6;j++)box(gantry,edge,-d*.671,.101+j*.227,z,.044,.098,4.92);
    }
    batch(gantry);
  }
  // Separate network and mains trays along the service aisle.
  for(const z of [-10.96,-9.56]){
    box(deck,dark,0,3.178,z,27.48,.169,1.01);
    for(const s of [-1,1])box(deck,edge,0,3.317,z+s*.503,27.51,.439,.071);
    for(let i=-2;i<=2;i++)box(deck,z<-10?strip:cool,0,3.308,z+i*.178,27.46,.079,.077);
    for(let i=-11;i<=11;i++)box(deck,nickel,i*1.139,3.477,z,.061,.053,1.022);
  }
  for(const x of [-13.65,-6.14,6.14,13.65])box(deck,edge,x,1.29,-10.28,.21,3.71,1.18);
  const plate=decal(texture(768,160,c=>{
    c.fillStyle='#12152a';c.fillRect(0,0,768,160);
    c.fillStyle='#dfdcff';c.font='bold 78px monospace';c.textAlign='center';
    c.fillText(cabinet.id+'  /  '+cabinet.capacity+'U',384,108);
  }));
  panel(deck,plate,0,-.506,6.983,5.68,1.193,true);
  batch(deck);deck.visible=false;
  return deck;
}
