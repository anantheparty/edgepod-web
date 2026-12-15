// UI adapter for the independent inventory, kept separate from WebGL picking.
let selectedUnit=null,rear=false,roomOpen=false;
const unitTint=m=>m.type==='ac'||m.type==='psu'?'#ffcc73':m.type==='fan'?'#84e8bb':'#69dcff';
const cardUnits=m=>['pcie','ocp'].includes(m.type);
const ownerOf=p=>p?.parent?devices[p.id].byKey[p.parent]:null;
function modulePanel(){
  const d=devices[view];
  const buttons=list=>'<div class="portGrid unitGrid">'+list.map(m=>
    '<button data-unit="'+m.key+'" data-key="'+m.key+'" style="--port:'+unitTint(m)+'" aria-pressed="'+(selectedUnit===m)+'">'+m.name+'</button>').join('')+'</div>';
  const io=d.modules.filter(cardUnits),fan=d.modules.filter(m=>m.type==='fan');
  return (io.length?'<h3>PCIe 与扩展卡<small>'+io.length+' 个模块</small></h3>'+buttons(io):'')+
    '<h3>供电与散热<small>按背板位置编号</small></h3>'+['psu','ac'].map(t=>buttons(d.modules.filter(m=>m.type===t))).join('')+
    (fan.length?buttons(fan):'');
}
function unitPanel(m){
  const d=devices[view],n=readNode(view),ready=n?.online&&!stale;
  let body='',related='';
  const jump=item=>'<button data-unit="'+item.key+'">'+item.name+' '+icon('next')+'</button>';
  if(cardUnits(m)){
    const jacks=d.ports.filter(p=>p.parent===m.key);
    body=line('适配器',m.model)+line('PCI 地址 · 清单',m.bus)+line('接口',jacks.length+' × '+jacks[0].type);
    related=jacks.map(p=>{
      const nic=ready&&assetReading(p,n);
      return '<button data-port="'+p.index+'">'+p.name+' · '+(nic?(nic.state==='up'?'已激活':'未激活'):'无读数')+icon('next')+'</button>';
    }).join('');
  }else if(m.type==='fan'){
    body=line('位置','后置风扇墙 · '+m.name)+line('单扇转速','未采集')+'<p>旋转动效跟随主机负载，未接入单扇转速计。</p>';
  }else{
    const cord=m.type==='ac',psu=cord?d.byKey[m.parent]:m;
    body=line('组件',cord?'交流电源线':view==='router'?'内置电源':'热插拔电源模块')+
      line('同机电源',d.psus.length+' 路')+line('单路状态','未采集');
    if(view!=='router')body+=line('整机功率',ready?unit(n.system_power_w,' W'):'—');
    body+='<p>电源线画至理线口，走向为示意。未核实上游供电和实际插接状态。</p>';
    related=jump(cord?psu:d.byKey[psu.lead]);
  }
  return '<section class="portDetail" style="--port:'+unitTint(m)+'"><strong>'+icon(cardUnits(m)?'network':m.type==='fan'?'spin':'bolt')+m.name+'</strong>'+
    body+'<div class="jump">'+related+'</div><small class="assetPath">'+esc(m.path)+'</small></section>';
}
function changeFace(face){
  rear=face;
  $('#rear').setAttribute('aria-pressed',rear);
  $('#rear span').textContent=rear?'俯视':'背板';
  $('#heat').hidden=!xray||rear||!view.startsWith('gpu');
  document.body.classList.toggle('rear',rear);
}
function chooseUnit(m){
  if(!m||statsOpen||!xray||m.id!==view)return;
  selectedUnit=m===selectedUnit?null:m;
  selectedPort=selectedSlot=selectedLink=activePart=null;
  render();$('#detail').scrollTop=0;
}
function setRoom(open){
  clearSelection();roomOpen=open;rack=true;updateView();
}
{{floating.mjs}}
function panelMotion(id,handle){
  const panel=$(id);
  return verticalPanel(panel,{
    grip:$(handle),announce:$('#panelNotice'),
    limits(){
      const h=panel.parentElement.clientHeight,small=matchMedia('(max-width:760px)').matches;
      const min=Math.min(h*.34,small?103:7);
      return {min,max:Math.max(min,h-(small?86:114)),initial:id==='#connections'?80:small?h*.58-10:22};
    },
    onMove(top){
      if(id==='#inspector'){
        $('#viewport').style.setProperty('--panel-y',top+'px');
        twin?.sheet();
      }
    }
  });
}
const devicePanel=panelMotion('#inspector','#moveInfo');
const chainPanel=panelMotion('#connections','#moveLinks');

function socketDetail(device,node,cpu){
  const banks=device.modules.filter(m=>m.type==='cpu');
  if(!banks.length)return '';
  const selected=banks[activeSocket??0];
  const path=asset=>'<small class="assetPath">'+esc(asset.path)+'</small>';
  let html='<div class="bankRow">'+banks.map(m=>
    '<button data-socket="'+m.socket+'" data-key="'+m.key+'" aria-pressed="'+(m===selected)+'">'+m.name+'</button>').join('')+'</div>';
  if(cpu)return html+path(selected);
  const last=!node||waiting(node);
  const saved=readNode(device.id)?.layout?.dimm_mib;
  const slotReading=m=>last?dimmReading(m,saved):assetReading(m,node);
  const slots=device.modules.filter(m=>m.type==='dimm'&&m.parent===selected.key);
  html+='<div class="dimmGrid">'+slots.map(m=>{
    const r=slotReading(m);
    return '<button data-dimm="'+m.slot+'" data-key="'+m.key+'" data-fill="'+(r?r.installed:'unknown')+
      '" aria-label="逻辑槽 '+(m.slot+1)+' · '+(r?r.installed?r.mib+' MiB':'空槽':'无读数')+
      '" aria-pressed="'+(m.slot===activeDimm)+'">'+(m.slot+1)+'</button>';
  }).join('')+'</div>';
  const m=slots[activeDimm],r=slotReading(m);
  if(m)html+=line((last&&r?'上次识别 · ':'')+'逻辑槽 '+(m.slot+1),r?r.installed?r.mib/1024+' GiB':'空槽':'无读数')+path(m);
  return html+'<p>'+(last&&saved?'上次识别 · ':'')+'按 EDAC 逻辑顺序排列，实物槽序为示意。</p>';
}
