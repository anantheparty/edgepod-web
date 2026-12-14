// Shared geometry and interaction metadata. Port positions and patching are
// illustrative. Only mapped NICs report a link or traffic measurement.
const ports={gpu1:[],gpu2:[],agent:[],router:[]};
function socket(id,name,x,y,z,w,h,link=null){
  const port={id,name,x,y,z,w,h,link,index:ports[id].length};
  ports[id].push(port);
}
for(const id of ['gpu1','gpu2']){
  const side=id==='gpu1'?-1:1;
  for(let i=0;i<3;i++){
    const nx=2*side;
    socket(id,i===2?'25G DAC':'NDR '+(i+1),nx,.25+i*.26,3.27,.334,.22,i===2?'dac'+id.at(-1):'ib'+i);
    socket(id,'端口 '+(i+1),-nx,.25+i*.26,3.27,.334,.22);
  }
  socket(id,'管理网',side*2,1.234,3.302,.318,.219,'lan'+id.at(-1));
}
for(let i=0;i<4;i++)socket('agent',i===1?'管理网':'网口 '+(i+1),1.171+i*.272,.34,3.29,.246,.236,i===1?'lan3':null);
for(let i=0;i<2;i++)socket('agent','25G · '+(i+1),1.5+i*.402,.61,3.29,.37,.19,'dac'+(2-i));
for(let i=0;i<8;i++)for(let row=0;row<2;row++){
  const num=2*i+(2-row);
  socket('router','RJ45 · '+num,-1.789+i*.243+(i>3?.062:0),.154+row*.182,1.055,.232,.173,({1:'lan2',2:'lan1',5:'lan3'})[num]);
}
for(let i=0;i<2;i++)socket('router','SFP+ · '+(i+1),.484+i*.331,.238,1.046,.295,.212);
let selectedPort=null;
const mappedPort=(id,key)=>ports[id]?.find(p=>p.link===key);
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
  if(!l)return html+'<p>此端口未映射到采集接口，暂无链路或流量数据。</p></section>';
  const local=view===l.from?l.dev:l.nic2;
  const peer=view===l.from?l.to:l.from;
  const source=local?view:l.from;
  const n=readNode(source),nic=n?.nics?.find(item=>item.dev===(local||l.dev));
  const available=!stale&&n?.online&&nic;
  const unknown=stale||[l.from,l.to].some(id=>!readNode(id)?.online||waiting(readNode(id)));
  html+=line('对端',names[peer]+' · '+mappedPort(peer,l.key).name)+line('链路',l.title)+
    line('端到端状态',unknown?'不可测':l.on?'已连接':'未连接')+
    line('采样端',names[source]+' · '+(local||l.dev));
  if(available&&nic.state==='up'){
    html+='<div class="portRates"><span>↓ 接收 <b>'+unit(nic.rx_mbps)+'</b></span><span>↑ 发送 <b>'+unit(nic.tx_mbps)+'</b></span></div><small>单位 Mbps · '+(source===view?'本机接口':'对端接口')+'收发方向</small>';
  }else html+='<p>'+(available?'采样端未报告活动连接':'当前没有可用的接口读数')+'</p>';
  return html+'</section>';
}
function choosePort(p){
  if(!xray||statsOpen||!p||p.id!==view)return;
  selectedPort=selectedPort===p?null:p;
  selectedLink=selectedPort?.link??null;
  selectedSlot=null;activePart=null;
  render();
  if(selectedPort)$('#detail').scrollTop=0;
}
