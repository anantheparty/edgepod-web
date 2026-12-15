// All routes start in the local coordinate system of the physical jack.
// Route coordinates below are in decimetres on the deployed floor.
const routes={
  ib0:[[-2.53,.18,-1.96],[-2.11,.17,-2.11],[-1.96,.18,-2.53]],
  ib1:[[-2.61,.38,-2.22],[-2.36,.38,-2.36],[-2.22,.38,-2.61]],
  dac1:[[-1.74,.86,2.00],[-.04,.90,2.13],[1.81,.99,1.98]],
  dac2:[[2.05,1.01,-1.48],[2.10,1.01,.28],[2.37,1.02,1.18]],
  lan1:[[-2.04,1.03,2.83],[-.99,1.07,3.78],[.67,1.06,3.97],[1.26,1.09,4.56]],
  lan2:[[1.53,1.52,-1.63],[1.29,1.56,-.52],[1.29,1.56,2.20],[1.77,1.45,3.74]],
  lan3:[[2.58,.70,1.64],[2.36,.77,2.62],[2.15,.79,3.94],[1.82,.81,4.64]]
};
// Service loops run beside the trays. Cross the rack only at a U boundary.
function rackGuides(key,a,b){
  if(key.startsWith('ib')){
    const y=key==='ib0'?1.59:1.84;
    return [[a.x,y,4.28],[0,y,4.31],[b.x,y,4.28]];
  }
  if(key==='dac1')return [[a.x,3.34,4.46],[0,3.51,4.47],[b.x,3.62,4.46]];
  if(key==='dac2')return [[a.x,2.86,4.52],[1.85,3.31,4.52],[b.x,3.88,4.52]];
  if(key==='lan1')return [[-2.18,1.65,4.71],[-2.21,2.81,4.71],[-2.21,4.16,4.71],[b.x,4.69,4.71]];
  const y=key==='lan2'?4.29:4.55;
  const x=key==='lan2'?2.17:1.81;
  return [[x,y-.22,4.78],[x*.71,y,4.86],[-.98,y,4.86],[b.x,y+.09,4.78]];
}
const loom=[
  ['ib0',.089,0x1d1f2d],['ib1',.089,0x1d1f2d],
  ['dac1',.052,0xe9efff],['dac2',.052,0xe9efff],
  ['lan1',.037,0xffc44b],['lan2',.037,0xffc44b],['lan3',.037,0xffc44b]
];
function makeCable(key,radius,color){
  const {from,to}=linkData().find(item=>item.key===key);
  const c=group(scene);c.userData.link=key;
  const ends=[from,to].map(id=>{
    const plug=group(c),accent=light(color);
    box(plug,0x101221,0,0,.13,.18,.127,.26,.019);
    box(plug,paint(color),0,0,.28,radius*2.5,radius*2.3,.17,.023);
    box(plug,accent,0,0,.207,.19,.139,.044);
    const beacon=new T.Sprite(new T.SpriteMaterial({color:portTint(key),map:glowTex,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false,depthTest:false}));
    beacon.position.z=.25;beacon.scale.setScalar(.58);beacon.renderOrder=5;
    beacon.raycast=()=>{};plug.add(beacon);
    return {id,plug,accent,beacon};
  });
  const mat=paint(color,42,0x696477).clone();
  mat.transparent=true;mat.depthWrite=false;
  if(key.startsWith('ib')){
    const tex=document.createElement('canvas');tex.width=64;tex.height=64;
    const ctx=tex.getContext('2d');ctx.fillStyle='#161722';ctx.fillRect(0,0,64,64);
    for(let i=-64;i<128;i+=16)for(const s of [-1,1]){
      ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+s*64,64);ctx.lineWidth=5;ctx.strokeStyle='#474654';ctx.stroke();
    }
    const braid=new T.CanvasTexture(tex);braid.wrapS=braid.wrapT=T.RepeatWrapping;
    braid.repeat.set(28,2);braid.colorSpace=T.SRGBColorSpace;mat.color.set(0xffffff);mat.map=braid;
  }
  const waypoints=routes[key].map(v=>V(...v));
  const curve=new T.CatmullRomCurve3([V(),V(),...waypoints.map(p=>p.clone()),V(),V()]);
  const tube=new T.Mesh(makeSleeve(radius),mat);c.add(tube);
  const photon=group(c);
  const bead=new T.Mesh(new T.SphereGeometry(radius*1.24,10,8),light(0xf6fdff));photon.add(bead);
  const halo=new T.Sprite(new T.SpriteMaterial({color:portTint(key),map:glowTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  halo.scale.setScalar(.53);photon.add(halo);
  photon.traverse(obj=>obj.raycast=()=>{});
  wires.push({key,c,curve,photon,mat,tube,ends,waypoints,radius,lift:0,t:Math.random(),rate:0});
}
// Keep one indexed tube per cable. Rewrite positions and normals only while
// the equipment or the selected strand moves. No per-frame geometry rebuilds.
const rings=56,sides=8;
function makeSleeve(radius){
  const geo=new T.TubeGeometry(new T.LineCurve3(V(),V(0,0,1)),rings,radius,sides,false);
  for(const name of ['position','normal'])geo.attributes[name].setUsage(T.DynamicDrawUsage);
  return geo;
}
const samples=Array.from({length:rings+1},()=>V());
const axis=V(),normal=V(),binormal=V(),up=V(0,1,0),radial=V(),rail=V(),base=V();
function sweep(w){
  const geo=w.tube.geometry,{position,normal:norm}=geo.attributes;
  for(let i=0;i<=rings;i++)w.curve.getPoint(i/rings,samples[i]);
  normal.copy(up);
  for(let i=0;i<=rings;i++){
    axis.subVectors(samples[Math.min(rings,i+1)],samples[Math.max(0,i-1)]).normalize();
    binormal.crossVectors(axis,normal).normalize();
    normal.crossVectors(binormal,axis).normalize();
    for(let j=0;j<=sides;j++){
      const a=j*2*Math.PI/sides,k=i*(sides+1)+j;
      radial.copy(normal).multiplyScalar(-Math.cos(a)).addScaledVector(binormal,Math.sin(a));
      norm.setXYZ(k,radial.x,radial.y,radial.z);
      radial.multiplyScalar(w.radius).add(samples[i]);
      position.setXYZ(k,radial.x,radial.y,radial.z);
    }
  }
  position.needsUpdate=norm.needsUpdate=true;
  geo.computeBoundingSphere();
  w.curve.needsUpdate=true;
}
function routeCable(w,fold,lift){
  const pts=w.curve.points;
  for(const [i,{id,plug}] of w.ends.entries()){
    const p=mappedPort(id,w.key),m=machines[id];
    plug.userData.port=p;
    plug.quaternion.copy(m.quaternion);
    plug.position.copy(at(id,p.x,p.y,p.z+.06));
    pts[i?pts.length-1:0].copy(plug.position);
    pts[i?pts.length-2:1].set(0,0,.61).applyQuaternion(m.quaternion).add(plug.position);
  }
  const a=pts[1],b=pts.at(-2),pack=Math.min(1,fold/.81);
  const guides=rackGuides(w.key,a,b);
  for(let j=0;j<w.waypoints.length;j++){
    const u=(j+1)/(w.waypoints.length+1),p=pts[j+2];
    base.lerpVectors(a,b,u);
    rail.set(...guides[j]);
    p.copy(w.waypoints[j]);
    // A confirmed 25G cable may be plugged into the opposite GPU riser.
    if(w.key==='dac1')p.z+=(a.z-2)*(1-u)**2;
    if(w.key==='dac2')p.x+=(a.x-2)*(1-u)**2;
    p.lerp(rail,pack);
    // Keep both plugs attached through the corkscrew, even on interrupted flights.
    const transit=Math.sin(Math.PI*pack)**2;
    base.y+=.54*Math.sin(Math.PI*u);
    p.lerp(base,transit);
    p.y+=lift*.21*Math.sin(Math.PI*u);
  }
  sweep(w);
}
for(const spec of loom)makeCable(...spec);
function poseWires(dt,moving){
  const enabled=$('#wires').checked&&drawer===0;
  const focus=hover?.link||selectedLink;
  for(const w of wires){
    w.c.visible=enabled;
    if(!enabled)continue;
    const goal=focus===w.key?1:0;
    const lift=!moving||Math.abs(goal-w.lift)<.005?goal:T.MathUtils.lerp(w.lift,goal,1-Math.exp(-16*dt));
    if(w.fold!==fold||w.lift!==lift||w.version!==patchVersion){
      routeCable(w,fold,lift);
      w.fold=fold;w.lift=lift;w.version=patchVersion;
    }
    const picked=w.key===focus,related=xray&&mappedPort(view,w.key);
    const opacity=focus?(picked?1:.17):T.MathUtils.lerp(w.rate>0?1:.83,related?.64:.13,cut);
    w.mat.opacity=opacity;w.tube.renderOrder=picked?4:1;
    w.mat.emissive.set(picked?portTint(w.key):related&&w.key.startsWith('ib')?0x373259:w.rate>0?0x17142e:0x000000);
    for(const {accent,beacon} of w.ends){
      accent.color.set(picked?0xffffff:portTint(w.key));
      beacon.visible=picked;
    }
    w.photon.visible=w.rate>0&&moving&&opacity>.3;
    if(w.photon.visible){
      w.t=(w.t+dt*(.17+.109*Math.log10(1+w.rate)))%1;
      w.curve.getPointAt(w.t,w.photon.position);
    }
  }
}

// The lifted strand remains selectable under the original pointer. Test in
// CSS pixels so thin cables are usable on high-DPI touch screens as well.
function nearbyWire(e){
  const v=V(),a=new T.Vector2(),b=new T.Vector2(),d=new T.Vector2();
  const mouse=new T.Vector2(pointer.x*W/2,pointer.y*H/2);
  let best=(e.pointerType==='touch'?11:6)**2,pick=null;
  for(const w of wires){
    if(!w.c.visible||xray&&!mappedPort(view,w.key))continue;
    for(let i=0;i<=28;i++){
      w.curve.getPoint(i/28,v).project(camera);
      b.set(v.x*W/2,v.y*H/2);
      if(i&&v.z>=0&&v.z<1){
        d.subVectors(b,a);
        const u=clamp(((mouse.x-a.x)*d.x+(mouse.y-a.y)*d.y)/(d.lengthSq()||1),0,1);
        const dist=a.addScaledVector(d,u).distanceToSquared(mouse);
        if(dist<best){best=dist;pick={link:w.key}}
      }
      a.copy(b);
    }
  }
  return pick;
}
