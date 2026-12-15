// All routes start in the local coordinate system of the physical jack.
// Route coordinates below are in decimetres on the deployed floor.
const routes={
  ib0:[[-2.19,.48,-2.17],[-2.31,.44,-.04],[-2.4,.53,1.75]],
  ib1:[[-1.93,.59,-2.12],[-2.04,.54,-.04],[-2.16,.65,1.53]],
  dac1:[[-1.64,1.17,-1.83],[.06,1.16,-1.65],[1.59,1.14,-1.46]],
  dac2:[[1.91,1.21,-2.18],[2.08,1.14,-1.83],[2.43,1.06,-1.68]],
  lan1:[[-2.31,.29,1.36],[-1.88,.45,3.25],[.55,.71,4.29],[1.21,.95,4.83]],
  lan2:[[.06,.39,-2.40],[1.37,.48,-1.08],[1.51,.59,2.13],[1.58,.82,3.83]],
  lan3:[[2.64,.63,.31],[2.37,.77,2.21],[2.21,.79,3.94],[1.82,.81,4.64]]
};
// Service loops run beside the trays. Cross the rack only at a U boundary.
function rackGuides(key,a,b){
  if(key.startsWith('ib')){
    if(a.x*b.x>0)return [[a.x,a.y-.26,4.08],[a.x,(a.y+b.y)/2,4.35],[b.x,b.y+.32,4.08]];
    const y=key==='ib0'?1.59:1.84;
    return [[a.x,y,4.28],[0,y,4.31],[b.x,y,4.28]];
  }
  if(key==='dac1')return [[2.23,1.66,4.49],[2.23,3.56,4.49],[b.x,3.61,4.49]];
  if(key==='dac2')return [[1.93,3.42,4.52],[1.73,3.85,4.52],[b.x,3.85,4.52]];
  if(key==='lan1')return [[-1.99,.55,4.71],[-2.21,2.81,4.71],[-2.21,4.75,4.71],[b.x,4.86,4.71]];
  const y=key==='lan2'?2.21:3.89;
  const x=key==='lan2'?-1.96:-1.68;
  return [[x+.23,y,4.66],[x,y+.32,4.68],[x,4.51,4.68],[b.x,4.66,4.58]];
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
    if(w.key==='dac1'){
      p.z+=(a.z+1.862)*(1-u)**2;
      p.z+=(b.z+1.378)*u;
    }
    if(w.key==='dac2'){
      p.x+=(a.x-1.862)*(1-u)**2;
      p.z+=(b.z+1.665)*u;
    }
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
    w.c.visible=enabled&&(!rear||view!=='router'&&!!mappedPort(view,w.key));
    if(!w.c.visible)continue;
    const goal=focus===w.key?1:0;
    const lift=!moving||Math.abs(goal-w.lift)<.005?goal:T.MathUtils.lerp(w.lift,goal,1-Math.exp(-16*dt));
    if(w.fold!==fold||w.lift!==lift||w.version!==patchVersion){
      routeCable(w,fold,lift);
      w.fold=fold;w.lift=lift;w.version=patchVersion;
    }
    const picked=w.key===focus,related=xray&&mappedPort(view,w.key);
    const opacity=rear&&!focus?.22:focus?(picked?1:.17):T.MathUtils.lerp(w.rate>0?1:.83,related?.64:.13,cut);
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
