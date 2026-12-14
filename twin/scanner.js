// One-pass scan lens. Discard the covering surfaces, leaving the actual cards
// visible and pickable. The scene and raycaster share the same skin list.
const skins=new Set();
for(const m of Object.values(machines)){
  for(const obj of m.children)if(obj.userData.slot==null&&!obj.userData.interior)obj.traverse(p=>skins.add(p));
}
for(const w of wires)w.c.traverse(p=>skins.add(p));
const lens={value:new T.Vector3(-1,-1,0)},reveal={value:10};
const scanMaterials=new Map();
for(const obj of skins){
  if(!obj.isMesh||(obj.material.transparent&&!obj.material.alphaTest))continue;
  // Keep the materials on the inside of the cut separate from the outer shell.
  let surface=obj.material;
  if(internalMaterials.has(surface)){
    if(!scanMaterials.has(surface))scanMaterials.set(surface,surface.clone());
    obj.material=surface=scanMaterials.get(surface);
  }
  surface.onBeforeCompile=scanShader;
}
function scanShader(shader){
  shader.uniforms.lens=lens;shader.uniforms.reveal=reveal;
  shader.vertexShader='varying float siteY;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    siteY = dot(mvPosition.xyz, viewMatrix[1].xyz) + cameraPosition.y;
  `);
  shader.fragmentShader='varying float siteY; uniform vec3 lens; uniform float reveal;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(lens.z>0. && distance(gl_FragCoord.xy,lens.xy)<lens.z) discard;
    float h=siteY-reveal;
    if(h>0.){
      float scan=mod(siteY*23.,1.);
      if(scan>.48) discard;
      outgoingLight=vec3(.2,.17,.87)*(.65+scan)+outgoingLight*.43;
    }
    outgoingLight+=vec3(.34,.28,1.)*max(0.,1.-abs(h)*4.);
    #include <opaque_fragment>
  `);
}
const lensUI=$('#lens');
let scanning=false,mouseX,mouseY,hovered=null;
function trackLens(){
  const x=mouseX??W*.29,y=mouseY??H*.4,r=clamp(W*.11,91,201),ratio=renderer.getPixelRatio();
  lens.value.set(x*ratio,(H-y)*ratio,r*ratio);
  lensUI.style.setProperty('--r',r+'px');
  lensUI.style.transform='translate('+(x-r)+'px,'+(y-r)+'px)';
  for(const {card} of cards)card.visible=true;
  for(const board of Object.values(boards))board.visible=true;
  const found=hit({clientX:x,clientY:y+canvas.getBoundingClientRect().top});
  const g=readGpu(found?.id,found?.slot);
  const panel=lensUI.firstElementChild;
  panel.textContent=found?.part?partText(found.id,found.part):found?.id?names[found.id]+' · '+(found.slot??'')+'   '+(g?g.temp+'°C  '+g.util+'%  '+g.power+' W':'暂无遥测'):'移动指针扫描组件';
  panel.style.top=y>r+52?'-42px':'calc(100% + 12px)';
  panel.style.left=clamp(x,117,W-117)-x+r+'px';
  dirty=true;
}
function endScan(){
  lensUI.hidden=true;scanning=false;lens.value.z=0;dirty=true;
}
document.addEventListener('keydown',e=>{
  if(e.code!=='Space'||e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.target.matches?.('input,button:focus-visible')||$('#manual').open||suspended)return;
  if(xray||inRack()||statsOpen)return;
  e.preventDefault();scanning=true;hover=null;$('#tip').hidden=true;lensUI.hidden=false;trackLens();
});
document.addEventListener('keyup',e=>{if(e.code==='Space')endScan()});
window.addEventListener('blur',endScan);
document.addEventListener('visibilitychange',endScan);
const bounds={gpu1:[4.58,1.81,7.19,.89,.286],gpu2:[4.58,1.81,7.19,.89,.286],agent:[4.59,.948,6.81,.461,.143],router:[4.4,.515,2.23,.236,.04]};
const borders={};
for(const [id,m] of Object.entries(machines)){
  const [w,h,d,y,z]=bounds[id];
  const outline=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(w,h,d)),new T.LineBasicMaterial({color:0xcebcff,transparent:true,depthWrite:false}));
  outline.position.set(0,y,z);outline.visible=false;
  const skin=new T.Mesh(new T.BoxGeometry(w,h,d),new T.ShaderMaterial({
    uniforms:{clock:{value:0},strength:{value:0}},
    vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;uniform float clock;uniform float strength;
      void main(){
        float f=fract(clock*.44-p.z*.115-p.y*.09);
        float bar=pow(f,24.)*.55+pow(f,170.);
        gl_FragColor=vec4(.44,.36,1.,strength*(.16+bar));
      }`,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false
  }));
  outline.add(skin);
  outline.raycast=skin.raycast=()=>{};m.add(outline);borders[id]={outline,skin};
}
const accents=new T.Group();
scene.add(accents);
const arcGeo=new T.BufferGeometry(),arcPoints=[];
for(let j=0;j<5;j++){
  for(let i=0;i<46;i++){
    const a=j*Math.PI*.4+i*.006;
    arcPoints.push(8.745*Math.sin(a),-.532,8.745*Math.cos(a));
  }
}
arcGeo.setAttribute('position',new T.Float32BufferAttribute(arcPoints,3));
const arcs=new T.LineSegments(arcGeo,new T.LineBasicMaterial({color:0xc1b3ff}));
accents.add(arcs);
for(let j=0;j<5;j++){
  const orb=new T.Sprite(new T.SpriteMaterial({map:glowTex,transparent:true,blending:T.AdditiveBlending,opacity:.84,color:0xa681ff,depthWrite:false}));
  const a=j*Math.PI*.4;
  orb.position.set(8.745*Math.sin(a),-.54,8.745*Math.cos(a));orb.scale.set(.91,.41,1);accents.add(orb);
}
// Outline only the socket being inspected, including unused ports.
const socketFrame=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry()),
  new T.LineBasicMaterial({transparent:true,depthWrite:false,depthTest:false}));
socketFrame.visible=false;socketFrame.renderOrder=5;scene.add(socketFrame);
function drawEffects(dt,now,moving){
  const port=xray&&!statsOpen&&cut>.5&&(hover?.port||(hover?.link&&mappedPort(view,hover.link))||selectedPort);
  socketFrame.visible=!!port;
  if(port){
    const depth=port.link&&$('#wires').checked ? .4 : .08;
    socketFrame.position.copy(at(view,port.x,port.y,port.z+depth*.5));
    socketFrame.quaternion.copy(machines[view].quaternion);
    socketFrame.scale.set(port.w+.015,port.h+.015,depth);
    socketFrame.material.color.set(port.link?portTint(port.link):'#e4eaff');
  }
  const active=statsOpen?(hover?.id||statDevice):hovered||hover?.id||(!xray&&!rack?lead:null);
  for(const [id,{outline,skin}] of Object.entries(borders)){
    outline.visible=!scanning&&active===id&&hover?.slot==null&&!hover?.part&&(!xray||statsOpen);
    if(outline.visible){
      const strength=hovered||hover?.id?1:.64;
      outline.material.opacity=strength;
      skin.material.uniforms.strength.value=strength;
      skin.material.uniforms.clock.value=moving?now*.001:0;
    }
  }
  for(const w of wires){
    if(!w.c.visible)continue;
    const selected=selectedLink===w.key||hover?.link===w.key;
    const connected=xray&&mappedPort(view,w.key);
    const dim=connected?(selectedLink ? .27 : .64):.18;
    w.mat.opacity=selected?1:1-cut*(1-dim);
    w.mat.emissive.set(selected?0x8749ff:connected&&w.key.startsWith('ib')?0x383259:w.rate>0?0x191940:0x000000);
  }
  if(moving){
    accents.rotation.y-=dt*.228;
    floor.material.uniforms.clock.value+=dt;
  }
}
for(const el of $$('[data-view]')){
  el.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){hovered=el.dataset.view;dirty=true}});
  el.addEventListener('pointerleave',()=>{hovered=null;dirty=true});
}
