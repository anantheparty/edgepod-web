const canvas=$('#world');
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
if(!gl)throw Error('WebGL 2 unavailable');
const [T,{OrbitControls},{RoundedBoxGeometry}]=await Promise.all([import('three'),import('three/addons/controls/OrbitControls.js'),import('three/addons/geometries/RoundedBoxGeometry.js')]);
const V=(...a)=>new T.Vector3(...a);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(27,1,.12,135);
const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
const controls=new OrbitControls(camera,canvas);
controls.minPolarAngle=.045;controls.maxPolarAngle=1.536;
controls.minDistance=3;controls.maxDistance=62;controls.maxTargetRadius=13;
controls.enableDamping=true;controls.dampingFactor=.175;controls.rotateSpeed=.67;controls.autoRotateSpeed=.65;
scene.add(new T.HemisphereLight(0xe4edff,0x6860c9,1.04));
function lamp(c,i,x,y,z){
  const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l);
}
lamp(0xfff6ed,1.54,5,8,5);
lamp(0xd9e6ff,.93,-6,3,6);
lamp(0x845dff,2.97,-4,2,-6);
lamp(0x6f67ef,1.31,6,.4,-3);
const cards=[],rotors=[],lids={},boards={},parts=[],wires=[];
const {arrange,swing,machines,ledMats,glowTex,group,box,paint,light}=buildHardware();

// A perspective grid, concentric instrument marks and a sparse particle field.
const floor=new T.Mesh(new T.PlaneGeometry(150,150),new T.ShaderMaterial({
  uniforms:{row:{value:0},clock:{value:0},expanded:{value:0}},transparent:true,depthWrite:false,vertexShader:`
    varying vec2 uvWorld;
    void main(){uvWorld=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,fragmentShader:`
    varying vec2 uvWorld;
    uniform float clock,expanded,row;
    float line(float v, float w){return 1.-smoothstep(0.,w,abs(v)/max(fwidth(v),.0001));}
    float grid(vec2 p){
      vec2 f=abs(fract(p-.5)-.5)/fwidth(p);
      return 1.-smoothstep(.0,1.,min(f.x,f.y));
    }
    void main(){
      vec2 p=uvWorld;
      float r=length(p),a=atan(p.y,p.x);
      float intensity=.115*grid(p*1.25)+.067*grid(p/3.2);
      vec2 q=abs(fract(p/1.6-.5)-.5)*1.6;
      intensity+=.66*line(min(q.x,q.y),1.2)*(1.-smoothstep(.036,.065,max(q.x,q.y)));
      intensity+=.35*line(r-8.7,1.4)+.19*line(r-9.12,1.)+.22*line(r-6.82,1.);
      intensity+=line(r-8.83,2.)*.63*step(.16,sin(a*10.));
      intensity+=line(sin(a*144.),1.)*step(8.88,r)*step(r,9.05)*.82;
      intensity+=line(r-9.24,1.)*step(.96,cos(a*8.))*.7;
      float fade=(1.-smoothstep(8.,27.,r))*(1.-smoothstep(6.,18.,-p.y));
      float wave=abs(r-mod(clock*2.5,16.));
      float pulse=max(0.,1.-wave*.7);
      float energy=.32*pulse*intensity+.16*exp(-wave*2.)+.23*exp(-abs(r-8.83)*8.);
      float gap=min(abs(p.x),abs(p.y));
      float circuit=(line(r-1.27,2.)+line(r-1.53,1.2)*step(.4,sin(a*24.+clock))+
        (line(gap-.081,1.35)+line(gap,1.6))*smoothstep(1.24,1.29,r)*(1.-smoothstep(3.3,5.6,r)));
      float hub=expanded*(circuit*.84+.53*exp(-r*1.1));
      gl_FragColor=vec4(mix(vec3(.485,.417,1.),vec3(.62,.83,1.),min(hub,1.)),min(.97,intensity+energy+hub)*fade*(1.-row));
    }`
}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.59;scene.add(floor);
const stars=new T.BufferGeometry(),points=[];
for(let i=0;i<1700;i++)points.push((Math.random()-.5)*48,Math.random()*12-1,Math.random()*24-18);
stars.setAttribute('position',new T.Float32BufferAttribute(points,3));
const dust=new T.Points(stars,new T.PointsMaterial({size:.097,map:glowTex,transparent:true,opacity:.8,color:0xb7afff,depthWrite:false,blending:T.AdditiveBlending}));
scene.add(dust);

const mark=document.createElement('canvas');
mark.width=160;mark.height=168;
mark.getContext('2d').drawImage($('.brand'),0,0,mark.width,mark.height);
const hubIcon=new T.CanvasTexture(mark);
hubIcon.colorSpace=T.SRGBColorSpace;
const hub=new T.Mesh(new T.PlaneGeometry(1.32,1.4),new T.MeshBasicMaterial({map:hubIcon,transparent:true,depthWrite:false}));
hub.rotation.order='YXZ';hub.rotation.x=-Math.PI/2;hub.position.y=.35;scene.add(hub);
const at=(id,x,y,z)=>machines[id].localToWorld(V(x,y,z));
let packed=false;
function cable(key,bend,sag,depth,radius,color){
  const link=linkData().find(l=>l.key===key);
  const [from,to]=[link.from,link.to].map(id=>{
    const p=mappedPort(id,key);
    return [id,p.x,p.y,p.z+.06];
  });
  const [a,b]=[from,to].map(s=>at(...s));
  const out=(id,n)=>V(0,0,n).applyQuaternion(machines[id].getWorldQuaternion(new T.Quaternion()));
  const c=group(scene);c.userData.link=key;
  for(const [port,p] of [[from,a],[to,b]]){
    const end=group(c);end.position.copy(p);end.quaternion.copy(machines[port[0]].getWorldQuaternion(new T.Quaternion()));
    end.userData.port=mappedPort(port[0],key);
    box(end,0x161628,0,0,.13,.18,.127,.26,.019);
    box(end,paint(color),0,0,.28,radius*2.55,radius*2.4,.17,.023);
  }
  let path;
  if(packed){
    const outA=a.clone().add(out(from[0],.99)),outB=b.clone().add(out(to[0],1.12));
    depth=4.34+(depth-4.5)*.53;
    const y=Math.max(.34,Math.min(a.y,b.y)-.42+(depth-4.45)*.45);
    path=[a,a.clone().add(out(from[0],.4)),outA,V(outA.x*.78,y+.04,depth+.23),
      V((a.x+b.x)*.51+bend*.39,y-.19,depth+.28),V(outB.x*.8,y+.13,depth+.22),outB,b.clone().add(out(to[0],.4)),b];
    if(Math.abs(a.x-b.x)<1.5)path=[a,outA,V(a.x*.83,(a.y+b.y)*.5,depth),V(b.x*.83,b.y-.19,depth+.17),outB,b];
  }else{
    // Every deployed tray faces the cable hub.
    const plugA=a.clone().add(out(from[0],.67)),plugB=b.clone().add(out(to[0],.67));
    const mid=plugA.clone().lerp(plugB,.5).multiplyScalar(.44);
    mid.y=.25+sag*.47;mid.x+=bend;mid.z+=depth-5;
    // Leave enough strain relief at the socket, then fan adjacent cables out.
    const slack=([id,x,y,z])=>{
      const lanes={gpu1:{ib0:.94,ib1:.35,lan1:-.94,dac1:-.3},
        gpu2:{ib0:-.94,ib1:-.35,dac2:.3,lan2:.94},
        agent:{lan3:-.61,dac2:.02,dac1:.54},router:{lan1:-.51,lan2:.07,lan3:.4}};
      return at(id,x+lanes[id][key],y*.8,z+1.72);
    };
    path=[a,plugA,slack(from),mid,slack(to),plugB,b];
  }
  const curve=new T.CatmullRomCurve3(path);
  const mat=paint(color,42,0x696477).clone();
  if(!packed){mat.transparent=true;mat.depthWrite=false}
  if(key.startsWith('ib')){
    const tex=document.createElement('canvas');tex.width=64;tex.height=64;
    const ctx=tex.getContext('2d');ctx.fillStyle='#161722';ctx.fillRect(0,0,64,64);
    for(let i=-64;i<128;i+=16)for(const s of [-1,1]){
      ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+s*64,64);ctx.lineWidth=5;ctx.strokeStyle='#474654';ctx.stroke();
    }
    const braid=new T.CanvasTexture(tex);braid.wrapS=braid.wrapT=T.RepeatWrapping;
    braid.repeat.set(28,2);braid.colorSpace=T.SRGBColorSpace;mat.color.set(0xffffff);mat.map=braid;
  }
  const tube=new T.Mesh(new T.TubeGeometry(curve,72,radius,10,false),mat);c.add(tube);
  const photon=group(c);
  const bead=new T.Mesh(new T.SphereGeometry(radius*1.24,10,8),light(0xf6fdff));photon.add(bead);
  const halo=new T.Sprite(new T.SpriteMaterial({color:0x4ffff0,map:glowTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  halo.scale.setScalar(.53);photon.add(halo);
  wires.push({key,c,curve,photon,mat,tube,packed,t:Math.random(),rate:0});
}
for(packed of [false,true]){
arrange(+packed);scene.updateMatrixWorld();
const white=0xe1e2ed;
for(let i=0;i<2;i++)cable('ib'+i,.064-i*.07,-.45+i*.23,5.42-i*.38,.089,0x151524);
cable('dac2',-.4,-.07,5.43,.049,white);
cable('dac1',.094,.18,5.57,.046,white);
cable('lan2',-.08,.5,4.88,.038,0xffbf28);
cable('lan1',.318,.16,5.22,.033,white);
cable('lan3',.01,.91,4.52,.037,0xffc64a);
}
arrange(1);scene.updateMatrixWorld();
let fold=1,first=true,opened=null;
let W,H,head=0,side=0,cut=0,last=0,flight=null,dirty=true,suspended=false,hover=null,down=null,mobile=false;
const ray=new T.Raycaster(),pointer=new T.Vector2();
const anchors=Object.keys(machines).map(id=>{
  const path=document.createElementNS('http://www.w3.org/2000/svg','g');
  path.innerHTML='<path/><circle class="halo" r="7"/><circle r="3"/>';
  $('#leads').append(path);
  const tag=document.createElement('button');tag.dataset.view=id;
  tag.innerHTML=names[id]+'<span class="state"></span>'+icon('next');
  $('#anchors').append(tag);
  return {id,path,tag};
});
const internalMaterials=new Set();
for(const obj of [...Object.values(boards),...cards.map(o=>o.card)])obj.traverse(o=>internalMaterials.add(o.material));
{{scanner.js}}
// Separate touch targets for adjacent plugs. The projected point follows the
// physical connector, while the label stays clear of the neighbouring labels.
const pinLayer=$('#portPins');
let pinDevice='',pins=[];
function placePins(){
  pinLayer.hidden=!xray||statsOpen||drawer>.03||suspended||flight||!$('#labels').checked||!$('#wires').checked;
  if(pinLayer.hidden)return;
  if(pinDevice!==view){
    pinDevice=view;
    const lines=document.createElementNS('http://www.w3.org/2000/svg','svg');
    lines.setAttribute('aria-hidden','true');pinLayer.replaceChildren(lines);
    const links=linkData();
    pins=ports[view].filter(p=>p.link).map(p=>{
      const path=document.createElementNS(lines.namespaceURI,'g');
      path.innerHTML='<path/><circle r="2.6"/>';
      const label=document.createElement('button');
      label.dataset.port=p.index;
      label.addEventListener('pointerenter',e=>{
        if(e.pointerType!=='touch'){hover={port:p,link:p.link};dirty=true}
      });
      label.addEventListener('pointerleave',()=>{if(hover?.port===p){hover=null;dirty=true}});
      const l=links.find(l=>l.key===p.link),peer=l.from===view?l.to:l.from;
      label.innerHTML=p.name+'<small>'+names[peer]+'</small>';
      for(const el of [label,path])el.style.setProperty('--port',portTint(p.link));
      lines.append(path);pinLayer.append(label);
      return {p,path,label};
    });
  }
  const m=machines[view],face=V(0,0,1).applyQuaternion(m.quaternion);
  const facing=face.dot(camera.position.clone().sub(m.position))>0;
  const maxX=W-side,center=at(view,0,0,0).project(camera);
  const start=head+(mobile?100:145);
  const bottom=mobile?head+$('#inspector').offsetTop-55:H-108;
  const step=mobile?35:39,band=mobile?61:124;
  for(const sign of [-1,1]){
    const items=[];
    for(const pin of pins){
      const {p,path,label}=pin;
      const point=at(view,p.x,p.y,p.z+.33).project(camera);
      if((point.x<center.x?-1:1)!==sign)continue;
      const x=(1+point.x)*W/2,y=(1-point.y)*H/2;
      const hide=!facing||x<0||x>maxX||y<head||y>H||point.z>1||point.z<0;
      label.hidden=hide;path.style.display=hide?'none':'';
      if(!hide)items.push({...pin,x,y});
    }
    if(!items.length)continue;
    items.sort((a,b)=>a.y-b.y);
    const height=(items.length-1)*step;
    if(height>bottom-start||maxX<290){
      for(const item of items){item.label.hidden=true;item.path.style.display='none'}
      continue;
    }
    const y0=clamp(items.reduce((sum,a)=>sum+a.y,0)/items.length-height/2,start,bottom-height);
    const outer=sign>0?Math.max(...items.map(a=>a.x)):Math.min(...items.map(a=>a.x));
    const left=clamp(outer+sign*(mobile?29:82)-(sign<0?band:0),mobile?7:18,maxX-band-(mobile?7:26));
    for(const [i,{p,path,label,x,y}] of items.entries()){
      const py=y0+i*step,end=left+(sign>0?0:band);
      label.style.transform='translate('+Math.round(left)+'px,'+Math.round(py)+'px) translateY(-50%)';
      label.setAttribute('aria-pressed',selectedPort===p);
      path.firstChild.setAttribute('d','M'+x+' '+y+' L'+(end-sign*(mobile?6:17))+' '+py+' H'+end);
      path.lastChild.setAttribute('cx',x);path.lastChild.setAttribute('cy',y);
    }
  }
}
function placeLabels(){
  placePins();
  const visible=$('#labels').checked&&view==='all'&&!statsOpen&&drawer<.06&&!suspended&&(!flight||(!first&&flight.startFold===fold));
  $('#anchors').hidden=!visible;
  if(!visible)return;
  const cabinet=inRack();
  const poses=anchors.map(({id})=>{
    const l=['gpu2','agent'].includes(id)?-1:1;
    const a=cabinet?at(id,l*(id==='router'?1.25:1.01),id==='router'?.21:id==='agent'?.43:.86,id==='router'?1.116:3.39):
      at(id,0,id==='agent'?.9:id==='router'?.49:1.78,0);
    const low=cabinet?id.startsWith('gpu'):a.clone().project(camera).y<-.105;
    a.project(camera);
    return {x:(a.x+1)*W/2,y:(1-a.y)*H/2,z:a.z,low};
  });
  const used=[];
  for(let i=0;i<anchors.length;i++){
    const {path,tag,id}=anchors[i],{x,y,z,low}=poses[i];
    const skip=(xray&&!id.startsWith('gpu'))||z>1||z<0||x<0||x>W||y<0||y>H;
    tag.hidden=skip;path.style.display=skip?'none':'';if(skip)continue;
    const s=cabinet?(['gpu2','agent'].includes(id)?-1:1):x>(W-side)*.5?1:-1;
    const w=tag.offsetWidth,h=tag.offsetHeight,dir=low?1:-1;
    const border=mobile?10:24;
    const offset=cabinet?(mobile?47:s<0?W*.23:Math.min(174,W*.13)):mobile?21:Math.min((W-side)*.136,203);
    const px=clamp(x+s*offset-(s<0?w:0),border,W-w-border-side);
    const lift=cabinet?(mobile?48:H*.084):mobile?50:Math.min(H*.093,71);
    let py=clamp(y+dir*lift-h/2,head+(!mobile&&px<340?100:mobile?66:20),H-h-(mobile?110:82));
    if(!mobile&&px>W-side-w-86&&py+h>H-197)py=H-199-h;
    if(!mobile&&px>W-side-w-240&&py<head+85)py=head+85;
    if(used.some(([a,b])=>Math.abs(px-a)<w+9&&Math.abs(py-b)<h+8)){
      tag.hidden=true;path.style.display='none';continue;
    }
    used.push([px,py]);
    tag.style.transform='translate('+Math.round(px)+'px,'+Math.round(py)+'px)';
    const end=px+(s<0?w*.78:w*.22),ey=py+(dir>0?0:h);
    path.firstChild.setAttribute('d','M'+x+' '+y+' L'+end+' '+(ey-dir*13)+' V'+ey);
    for(const dot of path.querySelectorAll('circle')){dot.setAttribute('cx',x);dot.setAttribute('cy',y)}
  }
}
const blend=T.MathUtils.lerp;
function focus(instant=false){
  if(flight?.opening&&!instant)first=false;
  endScan();hovered=null;labelsDirty=true;pinLayer.hidden=true;
  const gpu=view.startsWith('gpu'),packed=inRack();
  const w=packed?(mobile?12.62:14):xray?(view==='router'?6.4:8.1):mobile?23.5:24.5;
  const h=packed?12.92:xray?(view==='router'?5.32:11.64):mobile?19.4:20.4;
  const roomY=H-head-(mobile?(xray?$('#inspector').offsetHeight:0):0);
  const distance=Math.max(w/(W-side),h/Math.max(160,roomY))*H/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5)));
  controls.maxDistance=Math.max(62,distance*1.5);
  const yaw=packed?-.37:xray?outletYaw(view)-.174:-.39;
  const pitch=packed?12:xray?(gpu?64:55):mobile?43:45;
  arrange(+packed);
  const target=packed?V(0,2.45,.91):xray?at(view,0,gpu?1.04:.33,view==='router'?.29:.66):V(0,mobile?.27:-.74,0);
  arrange(fold);
  const opening=first&&animate()&&!document.hidden;
  if(first){
    controls.target.copy(target);
    camera.position.setFromSphericalCoords(distance*1.22,1.14,yaw-.59).add(target);
  }
  const orbit=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  const rotation=Math.atan2(Math.sin(yaw-orbit.theta),Math.cos(yaw-orbit.theta));
  const duration=opening?1250:Math.abs(fold-Number(packed))>.05?1250:800;
  if(view!=='all'&&view!==opened){opened=view;cut=0}
  flight={startX:offsetX,startY:offsetY,start:performance.now(),duration:!animate()||instant&&!opening?0:duration,
    orbit,distance,rotation,polar:Math.PI/2-T.MathUtils.degToRad(pitch),aim:controls.target.clone(),target,
    startCut:cut,startFold:fold,endFold:+packed,opening};
  dirty=true;$('#tip').hidden=true;hover=null;
}
let offsetX=0,offsetY=0,desiredX=0,desiredY=0,labelsDirty=true;
let ratio=1,quality=1;
function updateOffset(f=1){
  offsetX=flight?T.MathUtils.lerp(flight.startX,desiredX,f):desiredX;
  offsetY=flight?T.MathUtils.lerp(flight.startY,desiredY,f):desiredY;
  frameStage();
}
// Position the original models in a single camera-relative row while the
// monitor is open. OrbitControls keeps its exact target, roll and distance.
let drawer=0,drawerFrom=0,drawerTime=0,rowWidth=0,band=0;
function frameStage(){
  camera.setViewOffset(W,H,offsetX*(1-drawer),offsetY*(1-drawer)-head*.5,W,H);
}
function measureRow(){
  rowWidth=$('#rowLabels').offsetWidth;
  band=$('main').clientHeight-$('#stats').offsetHeight;
}
function resizeStage(){
  drawerFrom=drawer;drawerTime=performance.now();
  if(statsOpen){measureRow();setSpin(false)}
  controls.enabled=!statsOpen;
  hover=null;hovered=null;$('#tip').hidden=true;
  endScan();dirty=true;labelsDirty=true;
}
function lineUp(){
  const distance=camera.position.distanceTo(controls.target);
  const unit=2*distance*Math.tan(T.MathUtils.degToRad(camera.fov*.5))/H;
  const spacing=rowWidth/4;
  const availableH=Math.max(24,band-(mobile?42:53));
  const scale=unit*Math.min(spacing/8.9,availableH/6.7);
  const y=(H-head-availableH)*.5*unit;
  for(const [i,id] of circleOrder.entries()){
    const obj=machines[id],x=(i-1.5)*spacing*unit;
    const size=scale*(id==='router'?1.12:1);
    const angle=new T.Euler(.41+Math.atan2(y,distance),.35-Math.atan2(x,distance),0,'YXZ');
    const orientation=camera.quaternion.clone().multiply(new T.Quaternion().setFromEuler(angle));
    const [,,,height,z]=bounds[id];
    const origin=camera.localToWorld(V(x,y,-distance)).sub(V(0,height,z).multiplyScalar(size).applyQuaternion(orientation));
    obj.position.lerp(origin,drawer);
    obj.quaternion.slerp(orientation,drawer);
    obj.scale.setScalar(blend(1,size,drawer));
  }
}
function measure(instant=true){
  const nextHead=$('header').offsetHeight;
  if(instant&&W===canvas.clientWidth&&H===canvas.clientHeight&&head===nextHead)return;
  head=nextHead;
  if(statsOpen)measureRow();
  W=canvas.clientWidth;H=canvas.clientHeight;if(!W||!H)return;
  mobile=matchMedia('(max-width:760px)').matches;
  side=parseFloat(getComputedStyle($('#viewport')).getPropertyValue('--side'))||0;
  if(!mobile&&xray)side=$('#inspector').offsetWidth+20;
  const lower=mobile?(view!=='all'?$('#inspector').offsetHeight:0):0;
  ratio=Math.min(window.devicePixelRatio,1.75,Math.sqrt(3200000/W/H));
  if(renderer.getPixelRatio()!==ratio*quality)renderer.setPixelRatio(ratio*quality);
  if(canvas.width!==Math.floor(W*ratio*quality)||canvas.height!==Math.floor(H*ratio*quality))renderer.setSize(W,H,false);
  desiredX=side*.5;desiredY=lower*.5+(mobile?view!=='all'?-12:12:8);
  if(instant)updateOffset();
  focus(instant);
}
function syncModel(){
  labelsDirty=true;
  const links=linkData();
  for(const {id,tag} of anchors){
    const node=readNode(id),online=tone(node);
    const state=tag.querySelector('.state');
    state.dataset.online=online;state.textContent=statusText(node);
    ledMats[id].color.set(online===true?0x5affbb:online==='retry'?0xffce83:0x59627a);
  }
  for(const {id,core,memory} of parts){
    const {cpu,ram}=hostLoad(id);
    for(const [mat,load,color,key] of [[core,cpu,0xb68bff,'cpu'],[memory,ram,0x49eaf0,'ram']]){
      if(!Number.isFinite(load))mat.color.set(0x5c617a);
      else mat.color.set(color).lerp(new T.Color(0xff694c),load/100);
      if(view===id&&activePart===key)mat.color.set(0xfff3be);
    }
  }
  if(scanning)trackLens();
  for(const {id,card,slot,band,halo} of cards){
    const g=readGpu(id,slot);
    const value=g?clamp(metric==='temp'?(g.temp-20)/70:metric==='util'?g.util/100:g.mem_used/g.mem_total,0,1):0;
    const colors=[0x32eaff,0x9970ff,0xffab42,0xff4646],k=Math.min(2,Math.floor(value*3));
    if(g&&Number.isFinite(k))band.color.set(colors[k]).lerp(new T.Color(colors[k+1]),3*value-k);
    else band.color.set(0x555769);
    halo.visible=!!g;halo.material.color.copy(band.color);halo.material.opacity=.4+.6*value;

  }
  for(const w of wires){
    const data=links.find(d=>d.key===w.key);
    w.rate=data?.on?data.rate:0;
  }
  for(const rotor of rotors){
    const g=readGpu(rotor.id,rotor.slot??0),n=readNode(rotor.id);
    rotor.speed=(!stale&&n?.online)?(g?1.7+g.power/Math.max(g.power_cap,1)*24:rotor.id==='agent'?2+n.cpu_pct*.15:0):0;
  }
  dirty=true;
}
function hit(e){
  const rect=canvas.getBoundingClientRect();pointer.set(2*(e.clientX-rect.left)/W-1,1-2*(e.clientY-rect.top)/H);
  ray.setFromCamera(pointer,camera);
  const targets=scanning?[...cards.map(c=>c.card),...Object.values(boards)]:Object.values(machines);
  if(!scanning&&!statsOpen&&!rack){
    for(const w of wires)if(w.c.visible&&(!xray||mappedPort(view,w.key)))targets.push(w.c);
  }
  for(const h of ray.intersectObjects(targets,true)){
    if(scanning&&skins.has(h.object))continue;
    let selected=null,shown=true;
    for(let p=h.object;p;p=p.parent){
      if(!p.visible){shown=false;break}
      const port=p.userData.port||p.userData.portInstances?.[h.instanceId];
      if(xray&&!statsOpen&&port?.id===view)selected={id:view,port,link:port.link};
      if(!selected&&(p.userData.id||p.userData.link))selected=p.userData;
    }
    if(shown&&selected)return selected;
  }
}
controls.addEventListener('change',()=>{dirty=true;labelsDirty=true});
function interrupt(){
  if(flight){
    labelsDirty=true;fold=flight.endFold;arrange(fold);first=false;flight=null;updateOffset();
  }
}
controls.addEventListener('start',()=>{setSpin(false);dirty=true});
canvas.addEventListener('wheel',interrupt,{passive:true,capture:true});
canvas.addEventListener('pointerdown',e=>{down=e.isPrimary?[e.clientX,e.clientY]:null;$('#tip').hidden=true});
canvas.addEventListener('pointercancel',()=>{down=null});
canvas.addEventListener('pointerup',e=>{
  const start=down;down=null;
  if(e.button||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return;
  const found=hit(e);
  if(statsOpen){
    if(found?.id)chooseDevice(found.id);
    else setStats(false);
    return;
  }
  if(found?.port)choosePort(found.port);
  else if(found?.link)selectCable(found.link);
  else if(found?.id)selectView(found.id,found.slot??null,found.part??null);
  else back();
});
let lastPick=0;
canvas.addEventListener('pointermove',e=>{
  if(e.buttons&&flight&&(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5))interrupt();
  mouseX=e.offsetX;mouseY=e.offsetY;
  if(scanning){trackLens();return}
  if(e.buttons||e.pointerType==='touch'||performance.now()-lastPick<42)return;
  lastPick=performance.now();hover=hit(e);dirty=true;
  const tip=$('#tip');tip.hidden=!hover;canvas.style.cursor=hover?'pointer':'grab';
  if(!hover)return;
  const {id,link,slot,part,port}=hover,g=readGpu(id,slot);
  const n=readNode(id),l=link&&linkData().find(item=>item.key===link);
  const info=!stale&&n?.online?(id==='router'?' · CPU '+n.cpu_load:n.has_gpu?' · '+n.gpus.length+' GPU · '+n.gpus.reduce((p,k)=>p+k.power,0).toFixed(1)+' W':' · CPU '+n.cpu_pct+'% · '+n.mem_used_gib+' GiB'):'';
  tip.textContent=statsOpen?names[id]+' · 查看性能曲线':part?partText(id,part):port&&!link?port.name+' · 未映射':link?(xray?mappedPort(view,link).name+' → '+names[view===l.from?l.to:l.from]+' · ':'')+l?.title+(l?.on?' · '+l.rate.toFixed(2)+' Mbps':''):names[id]+(slot==null?' · '+statusText(n)+info:' / GPU '+slot+' · '+(g?g.temp+'°C · '+g.util+'% · '+g.power+' W':'无遥测'));
  tip.style.left=clamp(e.offsetX+14,8,W-tip.offsetWidth-8)+'px';tip.style.top=Math.max(4,e.offsetY-44-head)+'px';
});
canvas.addEventListener('pointerleave',()=>{$('#tip').hidden=true;down=null;hover=null;dirty=true;endScan()});
function setSpin(active){
  controls.autoRotate=active;$('#spin').setAttribute('aria-pressed',active);dirty=true;
}
function zoom(factor){
  interrupt();
  const v=camera.position.clone().sub(controls.target);
  camera.position.copy(controls.target).add(v.multiplyScalar(factor));controls.update();dirty=true;
}
// Keep at most one queued frame. On slow GPUs reduce pixel cost during gestures
// instead of queuing stale pointer positions behind a backlog of WebGL work.
let pendingFrame=null,pressure=0,hadToWait=false;
let door=0,overSince=0,releaseAt=0;
function animateDoor(now,moving,dt){
  if(drawer>0){if(door)swing(0,Math.max(1-fold,drawer));door=overSince=releaseAt=0;return}
  if(fold<.65){
    if(door)swing(0,1-fold);
    door=overSince=releaseAt=0;
    return;
  }
  const point=moving&&!flight&&inRack()&&!statsOpen&&!down&&(hover?.id||hovered&&hovered!=='all');
  if(!point)overSince=0;
  else{
    if(!overSince)overSince=now;
    if(now-overSince>265)releaseAt=now+320;
  }
  if(flight&&!inRack())return;
  const target=+(moving&&!flight&&now<releaseAt&&!statsOpen);
  if(door===target)return;
  const step=moving?Math.min(1,dt/.48):1;
  door=clamp(door+Math.sign(target-door)*step,0,1);
  swing(door*door*(3-2*door),1-fold);
}

function readyToPaint(){
  if(!pendingFrame)return true;
  const state=gl.clientWaitSync(pendingFrame,0,0);
  if(state===gl.TIMEOUT_EXPIRED){hadToWait=true;return false}
  gl.deleteSync(pendingFrame);pendingFrame=null;
  pressure=clamp(pressure+(hadToWait?4:-1),0,40);
  hadToWait=false;
  const interactive=flight?.duration||scanning||down||controls.autoRotate||drawer!==+statsOpen;
  const scale=interactive&&pressure>16?Math.min(1,Math.max(.58,.75/ratio)):1;
  if(scale!==quality){
    quality=scale;renderer.setPixelRatio(ratio*quality);
    if(scanning)trackLens();
  }
  return true;
}
function draw(now){
  if(document.hidden||suspended)return;
  const moving=animate();
  if(!$('#loader').hidden&&pendingFrame&&gl.clientWaitSync(pendingFrame,0,0)!==gl.TIMEOUT_EXPIRED)$('#loader').hidden=true;
  if(!dirty&&!moving&&!controls.autoRotate&&!flight&&quality===1&&drawer===+statsOpen)return;
  if(!flight&&now-last<30&&!dirty)return;
  if(!readyToPaint())return;
  const dt=Math.min(.06,(now-last)*.001);last=now;dirty=false;
  reveal.value=1e4;
  if(drawer!==+statsOpen){
    const progress=moving?clamp((now-drawerTime)/380,0,1):1;
    drawer=blend(drawerFrom,+statsOpen,1-(1-progress)**3);
    if(progress===1)drawer=+statsOpen;
    frameStage();labelsDirty=true;
  }
  if(flight){
    const t=flight.duration?clamp((now-flight.start)/flight.duration,0,1):1;
    const f=flight.opening?1-(1-t)**4:t*t*(3-2*t);
    updateOffset(f);labelsDirty=true;
    if(flight.opening&&!statsOpen)reveal.value=-.5+(inRack()?7:4.3)*t;
    controls.target.lerpVectors(flight.aim,flight.target,f);
    const o=flight.orbit;
    camera.position.setFromSphericalCoords(blend(o.radius,flight.distance,f),
      blend(o.phi,flight.polar,f),o.theta+flight.rotation*f).add(controls.target);
    cut=T.MathUtils.lerp(flight.startCut,+xray,f);
    fold=T.MathUtils.lerp(flight.startFold,flight.endFold,f);

    if(t===1){flight=null;first=false}
  }else cut=+xray;
  animateDoor(now,moving,dt);
  controls.update(dt);camera.updateMatrixWorld();
  arrange(fold,drawer);
  if(drawer>0)lineUp();
  const open=(1-fold)*(1-cut)*(1-drawer);
  floor.visible=drawer<.99;floor.material.uniforms.row.value=drawer;
  accents.visible=drawer<.15;
  floor.material.uniforms.expanded.value=open;
  hub.visible=open>.01;hub.material.opacity=open;hub.rotation.y=controls.getAzimuthalAngle();
  for(const [id,lid] of Object.entries(lids)){
    const lift=id===opened?cut*(1-drawer):0;
    lid.position.y=lift*3.7;lid.visible=lift<.46;
    boards[id].visible=lift>.01||scanning;
    if(id!=='router'){
      const projected=at(id,id==='agent'?-1.2:id==='gpu1'?-.7:.7,.5,2.9).project(camera);
      soundscape.position(id,(projected.x+2*offsetX/W*(1-drawer))*(fold>.8?1.45:1.22));
    }
  }
  for(const w of wires){
    w.c.visible=$('#wires').checked&&drawer<.025&&(w.packed?fold>.81:fold<.012);
    w.photon.visible=w.c.visible&&w.rate>0&&moving;
    if(w.photon.visible){
      w.t=(w.t+dt*(.17+.109*Math.log10(1+w.rate)))%1;
      w.photon.position.copy(w.curve.getPointAt(w.t));
    }
  }
  for(const {card,id,slot} of cards){
    card.visible=(id===opened&&cut>.005&&drawer<.94)||scanning;
    if(!card.visible)continue;
    const y=.33+(xray&&view===id&&slot===selectedSlot?.69:xray&&hover?.id===id&&hover.slot===slot?.18:0);
    card.position.y+=moving?(y-card.position.y)*(1-Math.exp(-17*dt)):y-card.position.y;
  }
  drawEffects(dt,now,moving);
  if(moving){
    for(const {blades,speed} of rotors){
      if(blades.rotation.x)blades.rotation.z-=dt*speed;else blades.rotation.z+=dt*speed;
    }
    dust.rotation.y+=dt*.003;
  }
  renderer.render(scene,camera);
  pendingFrame=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!pendingFrame)$('#loader').hidden=true;
  if(labelsDirty){placeLabels();labelsDirty=false}
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();suspended=true;pendingFrame=null;fallback()});
canvas.addEventListener('webglcontextrestored',()=>{suspended=false;$('#fallback').hidden=true;document.body.classList.remove('flat');measure();syncModel()});
if(gl.getExtension('KHR_parallel_shader_compile'))await renderer.compileAsync(scene,camera);
else renderer.compile(scene,camera);
const observer=new ResizeObserver(()=>measure());
observer.observe(canvas);observer.observe($('header'));
syncModel();measure();if(statsOpen)resizeStage();draw(performance.now());renderer.setAnimationLoop(draw);
return {syncModel,resizeStage,focus:()=>{setSpin(false);measure(false)},zoom,spin:()=>setSpin(!controls.autoRotate),stop:()=>setSpin(false)};
