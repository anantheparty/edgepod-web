// 600 mm enclosure. The 19-inch uprights, removable skin and doors move
// independently of the four chassis and never intercept device raycasts.
function buildEnclosure(){
  const body=group(scene),cage=group(body),cap=group(body),base=group(body);
  const graphite=paint(0x292e3c,34,0x333444),edge=paint(0x454a58,50,0x434455);
  const rubber=paint(0x090b12,18,0x13151a);
  const rear=5.4,front=-5.3,mid=(front+rear)/2,depth=rear-front;
  const sides=[],doors=[];
  const boltGeo=new T.CylinderGeometry(.054,.054,.045,8);
  function bolt(p,x,y,z){
    mesh(p,boltGeo,steelGray,x,y,z).rotation.x=Math.PI/2;
    box(p,dark,x,y,z+.024,.058,.012,.003).rotation.z=(x+y)*2;
  }
  // Tile a pair of staggered hexagonal perforations. Mipmaps keep the fine
  // mesh stable while orbiting and allow the equipment to show through.
  function grille(color,spacing,width,height,opacity=1){
    const map=texture(148,256,(c,w,h)=>{
      c.fillStyle=color;c.fillRect(0,0,w,h);
      c.globalCompositeOperation='destination-out';
      for(let j=0;j<=2;j++)for(let i=0;i<=1;i++){
        c.beginPath();
        for(let k=0;k<6;k++){
          const a=Math.PI*(k+.5)/3;
          c.lineTo((i+(j%2)*.5)*w+Math.cos(a)*73,j*h/2+Math.sin(a)*73);
        }
        c.closePath();c.fill();
      }
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.set(width/spacing,height/(spacing*Math.sqrt(3)));
    const mat=new T.MeshPhongMaterial({map,side:T.DoubleSide,transparent:true,depthWrite:false,opacity,shininess:18,specular:0x232634});
    mat.forceSinglePass=true;
    return mat;
  }
  const meshDoor=grille('#191d26',.102,5.16,5.26,.9);
  const meshSide=grille('#5e6575',.089,7.51,.36);
  const grillePlate=grille('#606675',.081,4.63,3.84);
  const etched=decal(texture(640,160,(c,w,h)=>{
    c.drawImage($('.brand'),12,20,116,122);
    c.fillStyle='#c9cfdd';c.font='bold 94px sans-serif';c.fillText('EdgePod',151,112);
  }),true);
  const ruler=decal(texture(72,1728,(c,w,h)=>{
    c.fillStyle='#444959';c.fillRect(0,0,w,h);
    for(let i=0;i<12;i++){
      const y=i*144;
      c.fillStyle='#b5b7c4';c.fillRect(0,y,w,3);
      c.font='bold 33px monospace';c.fillText(String(12-i),4,y+83);
      for(const off of [21,72,123]){
        c.fillStyle='#999da9';c.fillRect(44,y+off-10,24,24);
        c.fillStyle='#090b16';c.fillRect(44,y+off-13,24,24);
      }
    }
  }));
  for(const s of [-1,1]){
    // Inner steel frame, telescopic slides and numbered cage-nut rails.
    for(const z of [-4.73,3.53]){
      box(cage,rim,s*2.404,2.7,z,.27,5.53,.162);
      box(cage,edge,s*2.535,2.7,z-.079,.065,5.48,.28);
      const rail=panel(cage,ruler,s*2.404,2.7,z+Math.sign(z)*.083,.243,5.4);
      if(z<0)rail.rotation.y=Math.PI;
      for(const y of [.068,1.737,1.873,3.531,3.663,4.435,4.561,4.889]){
        bolt(cage,s*2.41,y,z+.112);
      }
    }
    for(const y of [.06,1.838,3.622,4.529]){
      box(cage,rim,s*2.347,y,-.6,.149,.139,8.36);
      box(cage,steelGray,s*2.445,y,-.6,.05,.061,8.06);
    }
    for(const y of [.03,5.47])box(cage,graphite,s*2.563,y,mid,.18,.15,depth-.23);
    for(const [z,d] of [[rear-.215,1],[front+.215,-1]]){
      box(cage,graphite,s*2.765,2.71,z,.25,5.63,.29,.035);
      box(cage,rim,s*2.612,2.71,z,.079,5.63,.28);
      box(cage,purple,s*2.57,2.71,z+.142*d,.028,5.51,.023);
      box(cage,rubber,s*2.704,2.71,z+.156*d,.196,5.57,.036);
    }
    // Powder-coated removable side panel with recessed key catches and vents.
    const skin=group(body,s*2.925,2.71,mid);
    sides.push({s,skin});skin.rotation.y=s*Math.PI/2;
    box(skin,rubber,0,0,0,depth-.12,5.67,.093,.041);
    box(skin,graphite,0,0,.061,depth-.25,5.55,.064,.031);
    box(skin,dark,0,0,.097,depth-.74,5.14,.027,.012);
    box(skin,graphite,0,0,.113,depth-.82,5.06,.036,.017);
    const brushed=decal(texture(1360,810,(c,w,h)=>{
      const fill=c.createLinearGradient(0,0,w*.65,h*1.2);
      ['#383d49','#242935','#303543','#1e212c','#303646'].forEach((v,i)=>fill.addColorStop(i/4,v));
      c.fillStyle=fill;c.fillRect(0,0,w,h);
      for(let i=0;i<18000;i++){
        c.fillStyle=i%2?'#ffffff0b':'#00000013';
        c.fillRect(Math.random()*w-12,Math.random()*h,Math.random()*18,.8);
      }
    }));
    panel(skin,brushed,0,0,.132,depth-.87,5.01);
    for(const k of [-1,1]){
      const y=k*2.108;
      box(skin,rubber,0,y,.14,7.66,.447,.035,.017);
      panel(skin,meshSide,0,y,.16,7.51,.366);
      box(skin,rim,0,y-.227,.14,7.603,.013,.025);
      box(skin,rubber,k*3.24,1.42,.146,.731,.358,.07,.034);
      box(skin,edge,k*3.24,1.426,.188,.516,.205,.051,.025);
      box(skin,dark,k*3.24,1.471,.217,.449,.074,.026);
      for(const v of [-1,1])bolt(skin,k*4.45,v*2.62,.102);
    }
    panel(skin,etched,0,.05,.136,2.56,.64);
    batch(skin);
    for(const z of [front+.41,rear-.41]){
      box(base,rim,s*2.62,-.345,z,.293,.19,.293);
      box(base,rubber,s*2.62,-.492,z,.425,.184,.425,.066);
    }
  }
  for(const [p,y] of [[cap,5.658],[base,-.181]]){
    box(p,graphite,0,y,mid,6.155,.29,depth+.207,.061);
    box(p,rubber,0,y-.062,mid,6.18,.102,depth+.233,.048);
    for(const s of [-1,1]){
      box(p,rim,s*3.081,y+.047,mid,.014,.024,depth-.06);
      box(p,purple,s*3.097,y-.059,mid,.016,.023,depth-.48);
      box(p,purple,0,y-.059,mid+s*(depth*.5+.122),5.62,.027,.013);
      box(p,ice,2.376*s,y-.06,rear+.131,.48,.022,.007);
    }
  }
  // The roof has a recessed four-fan tray and two cable brush entries.
  box(cap,dark,0,5.812,mid,4.91,.047,4.12,.022);
  box(cap,rubber,0,5.836,mid,4.66,.02,3.87);
  for(const s of [-1,1]){
    for(const v of [-1,1]){
      const p=group(cap,s*1.115,5.847,mid+v*.93);
      p.rotation.x=-Math.PI/2;
      disc(p,rim,0,0,0,.84);disc(p,black,0,0,.008,.779);
      panel(p,fan,0,0,.019,1.49,1.49);
      disc(p,graphite,0,0,.022,.236);
      for(let j=0;j<4;j++)box(p,edge,0,0,.03,1.7,.024,.018).rotation.z=j*Math.PI/4;
      batch(p);
    }
    box(cap,dark,0,5.815,mid+s*3.46,4.67,.045,.72,.022);
    box(cap,rubber,0,5.846,mid+s*3.46,4.49,.02,.419);
    for(let i=-24;i<=24;i++)box(cap,graphite,i*.09,5.858,mid+s*3.46,.032,.012,.391);
  }
  panel(cap,grillePlate,0,5.894,mid,4.63,3.84,true);
  for(const [z,d] of [[rear,1],[front,-1]]){
    const pivot=group(body,d*2.897,2.711,z);
    const door=group(pivot,-2.897);doors.push(pivot);
    if(d<0)pivot.rotation.y=Math.PI;
    for(const s of [-1,1]){
      box(door,graphite,s*2.747,0,0,.346,5.55,.145,.045);
      box(door,graphite,0,s*2.69,0,5.54,.187,.14,.035);
      box(door,rim,s*2.568,0,.035,.036,5.279,.061);
      box(door,rim,0,s*2.598,.044,5.144,.032,.046);
      box(door,edge,s*2.895,0,.046,.025,5.4,.04);
      box(door,rubber,2.91,s*1.8,.084,.121,.561,.112,.04);
      box(door,rim,2.911,s*1.8,.143,.084,.468,.037);
      bolt(door,s*2.73,2.684,.07);bolt(door,s*2.73,-2.684,.07);
    }
    panel(door,meshDoor,0,0,.013,5.16,5.23);
    box(door,rubber,-2.74,0,.103,.328,1.715,.108,.05);
    box(door,rim,-2.74,.149,.164,.211,1.161,.099,.043);
    box(door,dark,-2.74,.149,.219,.169,1.077,.042,.021);
    disc(door,steelGray,-2.74,-.64,.168,.086);
    box(door,black,-2.74,-.64,.179,.028,.108,.014);
    box(door,rubber,0,2.659,.093,1.22,.281,.07,.034);
    panel(door,etched,0,2.66,.133,.95,.235);
    batch(door);
  }
  // 11 occupied U and a one-unit ventilated blank at the top.
  box(cage,graphite,0,5.241,3.41,4.6,.405,.154);
  panel(cage,grillePlate,0,5.242,3.491,4.404,.321);
  panel(base,violetGlow,0,-.563,mid,12,16,true);
  batch(base);batch(cap);batch(cage);
  // A vertical scan takes away the shell, leaving the trays at full scale.
  // Clone the finishes so shared chassis materials remain untouched.
  const sweep={value:10},finishes=new Map();
  function shellShader(shader){
    shader.uniforms.edgeHeight=sweep;
    shader.vertexShader='varying float rackY;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      rackY=dot(mvPosition.xyz,viewMatrix[1].xyz)+cameraPosition.y;
    `);
    shader.fragmentShader='varying float rackY; uniform float edgeHeight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float y=edgeHeight-rackY;
      if(y<0.)discard;
      outgoingLight+=vec3(.47,.4,1.)*exp(-y*7.);
      #include <opaque_fragment>
    `);
  }
  body.traverse(obj=>{
    if(!obj.isMesh)return;
    const src=obj.material;
    if(!finishes.has(src)){
      const mat=src.clone();mat.onBeforeCompile=shellShader;
      finishes.set(src,mat);
    }
    obj.material=finishes.get(src);
  });
  let peek=0;
  function separate(u){

    body.visible=u<.33;
    if(!body.visible)return;
    const open=Math.max(peek,T.MathUtils.smoothstep(u,0,.144));
    const depart=T.MathUtils.smoothstep(u,.08,.33);
    doors[0].rotation.y=open*1.68;
    doors[1].rotation.y=Math.PI+T.MathUtils.smoothstep(u,.01,.15)*1.51;
    for(const {s,skin} of sides)skin.position.x=s*(2.925+depart*3.1);
    cap.position.y=depart*3.55;
    base.position.y=-depart*1.6;
    sweep.value=6.5-depart*9;
  }
  return {
    separate,
    swing(value,u){
      peek=value;
      separate(u);
    }
  };
}
