// Independent of the scene and framework. Keep the grip outside replaceable content.
export function verticalPanel(panel,{grip,announce,limits,onMove}){
  let pointer=null,offset=0,moved=false,ratio=null;
  const controller=new AbortController(),signal=controller.signal;
  const listen=(name,fn)=>grip.addEventListener(name,fn,{signal});
  function place(top,report=false){
    if(panel.hidden)return;
    const {min,max}=limits();
    const y=Math.round(Math.max(min,Math.min(max,top)));
    ratio=(y-min)/Math.max(1,max-min);
    panel.style.setProperty('--panel-top',y+'px');
    onMove?.(y);
    if(report&&announce)announce.textContent=ratio<.25?'信息窗口已移到上方':ratio>.75?'信息窗口已移到下方':'信息窗口已移到中部';
  }
  const refresh=()=>{
    if(ratio==null||panel.hidden)return;
    const {min,max}=limits();
    place(min+(max-min)*ratio);
  };
  listen('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||pointer!=null)return;
    pointer=e.pointerId;moved=false;
    offset=e.clientY-panel.offsetTop;
    grip.setPointerCapture(pointer);
  });
  listen('pointermove',e=>{
    if(e.pointerId!==pointer)return;
    const y=e.clientY-offset;
    if(!moved&&Math.abs(panel.offsetTop-y)<3)return;
    moved=true;panel.classList.add('dragging');place(y);
  });
  const release=e=>{
    if(pointer!==e.pointerId)return;
    pointer=null;panel.classList.remove('dragging');
    if(moved)place(panel.offsetTop,true);
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(event,release);
  listen('click',e=>{
    if(moved&&e.detail){moved=false;return}
    const {min,max,initial}=limits(),y=panel.offsetTop;
    place(y<=min+3?max:y>=max-3?initial:min,true);
  });
  listen('keydown',e=>{
    const {min,max,initial}=limits();
    const map={ArrowUp:panel.offsetTop-24,ArrowDown:panel.offsetTop+24,Home:min,End:max,PageUp:initial};
    if(Object.hasOwn(map,e.key)){e.preventDefault();place(map[e.key],true)}
  });
  grip.hidden=false;
  const observer=new ResizeObserver(refresh);observer.observe(panel.parentElement);
  return {refresh,destroy(){observer.disconnect();controller.abort();grip.hidden=true;panel.style.removeProperty('--panel-top')}};
}
