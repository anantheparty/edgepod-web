// The monitor keeps its own selection. The spatial view and any selected
// components underneath are restored without re-running the camera flight.
function chooseDevice(id){
  if(!statsOpen||!Object.hasOwn(names,id)&&id!=='all')return;
  if(statDevice!==id){
    statDevice=id;
    if(!chartChoices(id).includes(chartIndex))chartIndex=chartChoices(id)[0];
    $('#stats').scrollTop=0;
    renderStats();
    twin?.syncModel();
  }
}
function setStats(open){
  if(open===statsOpen)return;
  if(!open&&($('#stats').contains(document.activeElement)||$('#rowLabels').contains(document.activeElement)))$('nav [data-tab=stats]').focus();
  statsOpen=open;
  document.body.classList.toggle('monitor',open);
  $('#stats').inert=!open;
  $('#rowLabels').hidden=!open;
  if(open){
    statDevice='all';
    if(!chartChoices('all').includes(chartIndex))chartIndex=2;
    $('#stats').scrollTop=0;
    renderStats();
  }
  $('nav [data-tab=stats]').setAttribute('aria-expanded',open);
  for(const b of $$('nav button'))b.setAttribute('aria-pressed',b.dataset.tab===(open?'stats':'scene'));
  soundscape.enclosure(rack&&!open);
  twin?.resizeStage();
}
function toggleLinks(show){
  $('#connections').hidden=!show;
  $('#linkPanel').setAttribute('aria-expanded',show);
  if(!show)selectedLink=null;
  else renderLinks();
  twin?.syncModel();
}
function updateView(){
  const exploded=!rack&&!xray;
  document.body.dataset.level=rack?'rack':xray?'inside':'exploded';
  $('#scanHint').hidden=!exploded;
  $('#inspector').hidden=!xray;
  $('#linkPanel').hidden=!exploded;
  toggleLinks(false);
  $('#rack span').textContent=rack?'展开':xray?'返回展开图':'收回机柜';
  $('#rack').setAttribute('aria-pressed',!rack);
  $('#heat').hidden=!xray||!view.startsWith('gpu');
  $('#parts').hidden=!xray;
  $('#title').textContent=xray?names[view]+' 透视':rack?'机柜视图':'集群互联';
  $('#subtitle').innerHTML=xray?({agent:'2U CPU · Head / Storage',router:'MikroTik CCR2004-16G-2S+'}[view]||'4U · 8 × RTX PRO 6000'):
    rack?'12U 机柜 <span></span> 已用 11U':'2 × 400G NDR <span></span> 2 × 25G DAC <span></span> 1G MGMT';
  $('#gesture').textContent=rack?'点击展开':xray?'空白返回':'点击透视';
  $$('#dock button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===(rack?'all':xray?view:lead)));
  render();twin?.focus();
}
function clearSelection(){
  selectedPort=null;view='all';xray=false;activePart=null;selectedSlot=null;selectedLink=null;
}
function resetRack(){
  if(statsOpen){setStats(false);return}
  clearSelection();rack=true;updateView();
}
function expand(id){
  clearSelection();rack=false;lead=id;updateView();
}
function selectView(id,slot=null,part=null){
  if(statsOpen){chooseDevice(id);return}
  if(id==='all'){resetRack();return}
  if(rack&&!document.body.classList.contains('flat')){expand(id);return}
  const changed=view!==id||!xray;
  selectedPort=null;rack=false;view=id;selectedSlot=slot;selectedLink=null;activePart=part;xray=true;
  if(changed)updateView();else render();
  if(changed||part)$('#detail').scrollTop=0;
  if(slot!=null&&matchMedia('(max-width:760px)').matches)$('#detail').scrollTop=$('.slots').offsetTop-8;
}
function back(){
  if(statsOpen){setStats(false);return}
  if(!$('#connections').hidden){toggleLinks(false);return}
  if(xray){expand(lead);return}
  if(!rack)resetRack();
}
function selectCable(key){
  if(statsOpen||rack)return;
  if(xray){choosePort(mappedPort(view,key));return}
  selectedLink=key===selectedLink?null:key;
  toggleLinks(true);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const {tab:mode,view:id,metric:kind,slot,link,chart,part}=b.dataset;
  if(mode)setStats(mode==='stats');
  if(id)selectView(id);
  if(slot!=null)selectView(view,+slot===selectedSlot?null:+slot);
  if(part)selectView(view,null,activePart===part?null:part);
  if(link)selectCable(link);
  if(b.dataset.port!=null)choosePort(ports[view]?.[+b.dataset.port]);
  if(chart){chartIndex=+chart;renderStats()}
  if(kind){
    metric=kind;$$('[data-metric]').forEach(el=>el.setAttribute('aria-pressed',el===b));
    $('#scale').innerHTML=metric==='temp'?'20°C <b></b> 90°C':'0% <b></b> 100%';render();
  }
});
$('#linkPanel').onclick=()=>toggleLinks($('#connections').hidden);
$('#close').onclick=()=>{const last=view;back();$('#dock [data-view="'+last+'"]').focus()};
$('#rack').onclick=()=>rack?expand(lead):back();
$('#grab').onclick=()=>setStats(false);
for(const region of [$('#metrics'),$('#grab')]){
  let y=null;
  region.addEventListener('pointerdown',e=>{
    y=e.clientY;
    (e.target.closest('button')||region).setPointerCapture(e.pointerId);
  });
  region.addEventListener('pointerup',e=>{
    if(y!=null&&(y-e.clientY)*(region.id==='grab'?-1:1)>32){
      if(region.id==='metrics')chartIndex=Math.max(2,Number(e.target.closest('button')?.id.slice(1))||2);
      setStats(region.id==='metrics');
    }
    y=null;
  });
  region.addEventListener('pointercancel',()=>y=null);
}
updateView();
