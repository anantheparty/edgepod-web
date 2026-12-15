const ports=Object.fromEntries(circleOrder.map(id=>[id,devices[id].ports]));
// The logical port can move between the two DAC sockets on each host.
// Retain the last observed layout during a transient loss of peer evidence.
let selectedPort=null,patchVersion=0,connections=connectionIndex(devices);
function updatePatch(){
  const evidence=snapshot?.dac_peers;
  if(!evidence)return;
  let changed=false;
  const pairs=edgeLinks.filter(l=>l.dynamic&&evidence[l.from]);
  if(new Set(pairs.map(l=>evidence[l.from].agent)).size!==pairs.length)return;
  for(const {key,from,to} of pairs){
    const {dev,agent}=evidence[from];
    if(![ports[from].find(p=>p.dev===dev),ports[to].find(p=>p.dev===agent)]
      .every(p=>p?.type==='SFP28'))continue;
    if(movePlug(devices[to],key,agent))changed=true;
    if(movePlug(devices[from],key,dev))changed=true;
  }
  if(!changed)return;
  connections=connectionIndex(devices);
  patchVersion++;
  if(selectedPort)selectedLink=selectedPort.link;
}
function boardSummary(n){
  const layout=n?.layout;
  if(!layout?.board)return n?.id&&n.id!=='router'?line('内存槽位','示意布局'):'';
  const rows=layout.dimm_mib;
  const board=line(stale||!n.online||waiting(n)?'上次识别主板':'Eagle Stream',[layout.board,layout.revision].filter(Boolean).join(' '));
  if(!rows)return board+line('内存槽位','示意布局');
  const counts=rows.map(row=>row.filter(Boolean).length);
  const gib=rows.flat().reduce((a,b)=>a+b,0)/1024;
  return board+line(stale||!n.online||waiting(n)?'内存条 · 上次识别':'内存条 · 系统识别',counts[0]+counts[1]+' / 32 · '+gib+' GiB')+
    line('CPU 1 / CPU 2',counts.join(' / ')+' 条');
}
const mappedPort=(id,key)=>connections.get(key)?.get(id);
const portTint=key=>!key?'#8f96ae':key.startsWith('ib')?'#baa1ff':key.startsWith('dac')?'#60e7f2':'#ffca69';
function portButtons(){
  const router=view==='router';
  const collection=ports[view].slice();
  if(router)collection.sort((a,b)=>(a.index<16?a.index^1:a.index)-(b.index<16?b.index^1:b.index));
  else collection.sort((a,b)=>Number(!!b.link)-Number(!!a.link));
  const links=linkData();
  return '<h3>网络端口 <small>布局示意</small></h3><div class="portGrid'+(router?' routerPorts':'')+'">'+collection.map(p=>{
    const title=p.name+(p.link?' · '+links.find(l=>l.key===p.link).title:' · 未映射');
    const text=router&&p.index<16?p.name.split(' · ')[1]:p.name;
    return '<button style="--port:'+portTint(p.link)+'" data-port="'+p.index+'" data-key="port'+p.index+'" aria-label="'+title+'" aria-pressed="'+(selectedPort===p)+'">'+text+'</button>';
  }).join('')+'</div>';
}
function portDetail(p){
  const l=linkData().find(item=>item.key===p.link);
  let html='<section class="portDetail" style="--port:'+portTint(p.link)+'"><strong>'+icon('network')+p.name+'</strong>';
  const parent=ownerOf(p);
  const more=(parent?'<div class="jump"><button data-unit="'+parent.key+'">'+parent.model+icon('next')+'</button></div>':'')+
    '<small class="assetPath">'+esc(p.path)+'</small></section>';
  if(!l){
    const n=readNode(view),nic=!stale&&assetReading(p,n);
    html+=line('类型',p.type)+line('链路','未映射');
    if(nic){
      html+=line('采样端',p.dev)+line('本地接口',nic.state==='up'?'已激活':'未激活');
      if(nic.state==='up')html+=line('接收 / 发送',nic.rx_mbps+' / '+nic.tx_mbps+' Mbps');
    }
    return html+more;
  }
  const local=view===l.from?l.dev:l.nic2;
  const peer=view===l.from?l.to:l.from;
  const source=local?view:l.from;
  const n=readNode(source),nic=n?.nics?.find(item=>item.dev===(local||l.dev));
  const available=!stale&&n?.online&&nic;
  const unknown=stale||[l.from,l.to].some(id=>!readNode(id)?.online||waiting(readNode(id)));
  html+=line('对端',names[peer]+' · '+mappedPort(peer,l.key).name)+line('链路',l.title)+
    line('配对依据',l.evidence)+line('接口状态',unknown?'不可测':l.on?'已激活':'未激活')+
    line('采样端',names[source]+' · '+(local||l.dev));
  if(available&&nic.state==='up'){
    html+='<div class="portRates"><span>↓ 接收 <b>'+unit(nic.rx_mbps)+'</b></span><span>↑ 发送 <b>'+unit(nic.tx_mbps)+'</b></span></div><small>单位 Mbps · '+(source===view?'本机接口':'对端接口')+'收发方向</small>';
  }else html+='<p>'+(available?'采样端未报告活动连接':'当前没有可用的接口读数')+'</p>';
  html+='<div class="jump"><button data-peer="'+peer+'" data-plug="'+l.key+'">追踪至 '+names[peer]+icon('next')+'</button></div>';
  return html+more;
}
function choosePort(p){
  if(!xray||statsOpen||!p||p.id!==view)return;
  selectedPort=selectedPort===p?null:p;
  selectedLink=selectedPort?.link??null;
  selectedSlot=null;activePart=null;selectedUnit=null;
  render();
  if(selectedPort)$('#detail').scrollTop=0;
}
