// The drawer is orthogonal to the current spatial level. Opening it never
// replaces the renderer or forgets which device, slot or link was selected.
function setStats(open){
  if(open===statsOpen)return;
  if(!open&&$('#stats').contains(document.activeElement))$('nav [data-tab=stats]').focus();
  statsOpen=open;
  document.body.classList.toggle('monitor',open);
  $('#stats').inert=!open;
  if(open)renderStats();
  const b=$('nav [data-tab=stats]');
  b.setAttribute('aria-expanded',open);
  for(const button of $$('nav button'))button.setAttribute('aria-pressed',button.dataset.tab===(open?'stats':tab));
  twin?.resizeStage();
}
function updateView(){
  document.body.dataset.tab=tab;
  document.body.dataset.level=inRack()?'rack':xray?'inside':'exploded';
  $('#scanHint').hidden=inRack()||xray||tab!=='scene';
  $('#inspector').hidden=!xray;$('#connections').hidden=tab!=='topology';
  $('#rack span').textContent=inRack()?'展开':xray?'返回展开图':'收回机柜';
  $('#rack').setAttribute('aria-pressed',!inRack());
  $('#heat').hidden=!xray||!view.startsWith('gpu');
  $('#parts').hidden=!xray;
  $('#title').textContent=tab==='topology'?'网络拓扑':xray?names[view]+' 透视':inRack()?'机柜视图':'集群展开';
  $('#subtitle').innerHTML=tab==='topology'?'2 × 400G NDR <span></span> 2 × 25G DAC <span></span> 1G MGMT':
    xray?({agent:'2U CPU · Head / Storage',router:'MikroTik CCR2004-16G-2S+'}[view]||'4U · 8 × RTX PRO 6000'):inRack()?'12U 机柜 <span></span> 已用 11U':'点击设备透视 <span></span> 点击空白返回';
  $('#gesture').textContent=inRack()?'点击展开':xray?'空白返回':'点击透视';
  $$('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab));
  $$('#dock button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===(inRack()?'all':xray?view:lead)));
  render();twin?.focus();
}
function clearSelection(){
  view='all';xray=false;activePart=null;selectedSlot=null;selectedLink=null;
}
function resetRack(){
  if(statsOpen)setStats(false);
  clearSelection();tab='scene';rack=true;updateView();
}
function expand(id){
  clearSelection();tab='scene';rack=false;lead=id;updateView();
}
function selectView(id,slot=null,part=null){
  if(statsOpen){setStats(false);return}
  if(id==='all'){resetRack();return}
  if(inRack()&&!document.body.classList.contains('flat')){expand(id);return}
  const changed=view!==id||!xray;
  tab='scene';rack=false;view=id;selectedSlot=slot;selectedLink=null;activePart=part;xray=true;
  if(changed)updateView();else render();
  if(changed||part)$('#detail').scrollTop=0;
  if(slot!=null&&matchMedia('(max-width:760px)').matches)$('#detail').scrollTop=$('.slots').offsetTop-8;
}
function back(){
  if(statsOpen){setStats(false);return}
  if(tab==='topology'){selectTab('scene');return}
  if(xray){expand(lead);return}
  if(!rack)resetRack();
}
let returnPose=null;
function selectTab(mode){
  if(mode==='stats'){setStats(!statsOpen);return}
  if(statsOpen)setStats(false);
  if(mode===tab)return;
  if(mode==='topology'){
    returnPose={rack,lead,view,xray,activePart,selectedSlot};
    clearSelection();rack=false;$('#wires').checked=true;
  }else if(returnPose){
    ({rack,lead,view,xray,activePart,selectedSlot}=returnPose);
    returnPose=null;selectedLink=null;
  }
  tab=mode;updateView();
}
function selectCable(key){
  if(statsOpen){setStats(false);return}
  if(tab!=='topology')selectTab('topology');
  selectedLink=key===selectedLink?null:key;render();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const {tab:mode,view:id,metric:kind,slot,link,chart,part}=b.dataset;
  if(mode)selectTab(mode);
  if(id){
    if(b.closest('#stats')){setStats(false);rack=false;lead=id}
    selectView(id);
  }
  if(slot!=null)selectView(view,+slot===selectedSlot?null:+slot);
  if(part)selectView(view,null,activePart===part?null:part);
  if(link)selectCable(link);
  if(chart){chartIndex=+chart;renderStats()}
  if(kind){
    metric=kind;$$('[data-metric]').forEach(el=>el.setAttribute('aria-pressed',el===b));
    $('#scale').innerHTML=metric==='temp'?'20°C <b></b> 90°C':'0% <b></b> 100%';render();
  }
});
$('#close').onclick=()=>{const last=view;back();$('#dock [data-view="'+last+'"]').focus()};
$('#rack').onclick=()=>inRack()?expand(lead):back();
$('#grab').onclick=()=>setStats(false);
for(const region of [$('#metrics'),$('#grab')]){
  let y=null;
  region.addEventListener('pointerdown',e=>{
    y=e.clientY;
    // Telemetry refreshes replace the button contents, not the button itself.
    (e.target.closest('button')||region).setPointerCapture(e.pointerId);
  });
  region.addEventListener('pointerup',e=>{
    if(y!=null&&(y-e.clientY)*(region.id==='grab'?-1:1)>32)setStats(region.id==='metrics');
    y=null;
  });
  region.addEventListener('pointercancel',()=>y=null);
}
updateView();
