const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const icons={
  mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 6q6 6 0 12',
  cube:'M12 2 2.8 7v10l9.2 5 9.2-5V7z M3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
  activity:'M2 12h5l3-9 4 18 3-9h5',
  network:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.25 2.73Q12 12.3 12 14m0 3v.1',
  full:'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5',
  scan:'M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3M8 21H5q-2 0-2-2v-3M2 12h20M8 9V7h8v2M8 15v2h8v-2',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  spin:'M9 5C5 5.5 2 7.8 2 11s4 6 10 6 10-2.5 10-6c0-2.4-1.9-4.4-5-5.4M9 13l4 4-4 4',
  focus:'M3 8V4h5m8 0h5v4m0 8v4h-5M8 20H3v-4m13-4a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  close:'M5 5l14 14M19 5 5 19',next:'M9 6l6 6-6 6',
  mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',
  panorama:'M2 7a20 20 0 0 1 20 0v11q-10-4-20 0zM7 6v10M17 6v10',
  server:'M4 3h16q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V4q0-1 1-1zM4 14h16q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1zM7 6.5h.01m-.01 11h.01M14 6.5h3m-3 11h3',
  cpu:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  router:'M2 10h20v9H2zM5 10V4m14 6V4M6 14.5h.01m3 0h.01M14 14.5h4',
  gpu:'M2 5h19v13H2zM6 18v2h10v-2M12 11.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M16 9v5',
  bolt:'M14 2 3 14h8l-1 8 11-13h-8z',
  memory:'M2 5h20v12H2zM6 9v4m4-4v4m4-4v4m4-4v4M6 17v2m4-2v2m4-2v2m4-2v2',
  temp:'M9 13V5a3 3 0 0 1 6 0v8a5 5 0 1 1-6 0M12 10v7m0 0h.01M18 5h2m-2 4h2'
};
const icon=name=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>';
$$('[data-icon]').forEach(e=>e.outerHTML=icon(e.dataset.icon));
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const esc=s=>String(s??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const names={gpu1:'GPU-1',gpu2:'GPU-2',agent:'Agent',router:'CCR2004'};
const time=t=>new Date(t).toLocaleTimeString('zh-CN',{hour12:false});
const clock=()=>$('#clock').textContent=time(Date.now());clock();setInterval(clock,1000);
const circleOrder=['gpu1','gpu2','agent','router'];
const angleOf=id=>[0,Math.PI/2,Math.PI,-Math.PI/2][circleOrder.indexOf(id)];
let rack=true,lead='gpu2',statsOpen=false,activePart=null;
const inRack=()=>rack&&tab==='scene';
let snapshot=null,stale=true,twin=null,tab='scene',view='all',xray=false,metric='temp',selectedSlot=null,selectedLink=null,chartIndex=2;
const soundscape=createSoundscape();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
$('#motion').checked=!reduced.matches;
const animate=()=>$('#motion').checked;
const readNode=id=>id==='router'?snapshot?.router:snapshot?.nodes.find(n=>n.id===id);
const readGpu=(id,idx)=>!stale&&readNode(id)?.online?readNode(id).gpus?.find(g=>g.idx===idx):null;
const waiting=node=>node?.misses>0&&node.misses<3&&(node.online||!node.updated_at);
function statusText(node){
  if(stale||!node)return '待更新';
  if(waiting(node))return '重试中';
  if(node.online)return '在线';
  if(node.bmc_note?.includes('Power is off'))return '已关机';
  if(node.bmc_note?.includes('Power is on'))return '通电待采集';
  return node.last_attempt?'采集不可达':'连接中';
}
const tone=node=>stale||!node||!node.last_attempt?'':waiting(node)?'retry':node.online?true:'away';
function hostLoad(id){
  const n=readNode(id);
  if(!n?.online||stale)return {};
  if(id==='router'){
    const free=parseFloat(n.free_mem),total=parseFloat(n.total_mem);
    return {cpu:parseFloat(n.cpu_load),ram:total>0?Math.round((1-free/total)*1000)/10:null};
  }
  return {cpu:n.cpu_pct,ram:n.mem_pct};
}
function partText(id,part){
  return (part==='cpu'?'CPU':'内存')+' · '+unit(hostLoad(id)[part],'%');
}
function linkData(){
  const nic=(id,dev)=>readNode(id)?.nics?.find(n=>n.dev===dev);
  const active=id=>!stale&&readNode(id)?.online&&!waiting(readNode(id));
  const link=(key,from,to,title,dev,nic2,check=true)=>{
    const n=nic(from,dev),on=!!(active(from)&&active(to)&&n?.state==='up'&&check&&(!nic2||nic(to,nic2)?.state==='up'));
    return {key,title,from,to,on,dev,rate:on?n.rx_mbps+n.tx_mbps:0,n};
  };
  const ib=i=>['gpu1','gpu2'].every(id=>/ACTIVE\b/.test(readNode(id)?.ib?.[i]?.state));
  return [
    link('ib0','gpu2','gpu1','400G NDR · 01','ibs100','ibs100',ib(0)),
    link('ib1','gpu2','gpu1','400G NDR · 02','ibs108','ibs108',ib(1)),
    link('dac1','gpu1','agent','25G DAC','ens9f1np1','ens9f0np0'),
    link('dac2','gpu2','agent','25G DAC','ens9f1np1','ens9f1np1'),
    link('lan1','gpu1','router','1G 管理网','ens31f0'),
    link('lan2','gpu2','router','1G 管理网','ens31f0'),
    link('lan3','agent','router','1G 管理网','ens17f0')
  ];
}
const gauges=[
  ['server','在线节点','#5ce4bf','online_nodes','total_nodes'],
  ['gpu','在线 GPU','#a98aff','online_gpus','total_gpus'],
  ['activity','GPU 利用率','#ac8eff','avg_gpu_util','%','gpu_util'],
  ['memory','显存占用','#64d5fb','vram_used_gib','GiB','vram_gib'],
  ['bolt','GPU 功耗','#ffbd6d','gpu_power_w','W','power_w'],
  ['temp','最高温度','#ff897d','max_temp_c','°C','max_temp']
];
function graph(idx,large=false){
  const [,,color,,,field]=gauges[idx],history=snapshot?.history||[];
  const samples=history.filter(d=>d.gpu_count>0);
  if(!samples.length)return '<div class="segs"></div>';
  const W=large?960:180,H=large?170:20,pad=large?8:2,points=samples.map(d=>d[field]);
  let low=Math.min(...points),high=Math.max(...points);
  if(high-low<1){low=Math.max(0,low-.5);high=low+1}
  const id=(large?'lg':'sm')+idx;
  let path='',area='',lastX;
  const end=history.at(-1).ts;
  for(const d of history){
    if(!d.gpu_count){if(lastX!=null)area+='L'+lastX+' '+H+'Z';lastX=null;continue}
    const x=+(W*(1-(end-d.ts)/Math.max(600,end-history[0].ts))).toFixed(2);
    const y=+(H-pad-(d[field]-low)/(high-low)*(H-pad*2)).toFixed(2);
    path+=(lastX==null?'M':'L')+x+' '+y;area+=(lastX==null?'M'+x+' '+H:'')+'L'+x+' '+y;lastX=x;
  }
  if(lastX!=null)area+='L'+lastX+' '+H+'Z';
  return `<svg class="${large?'history':'mini'}" aria-hidden="true" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".34"/><stop offset="1" stop-color="${color}" stop-opacity=".015"/></linearGradient></defs>
    <path d="${area}" fill="url(#${id})"/><path d="${path}" stroke="${color}" stroke-width="1.6" vector-effect="non-scaling-stroke" fill="none" stroke-linejoin="round"/></svg>`;
}
function renderMetrics(){
  const s=snapshot?.summary;
  gauges.forEach(([glyph,label,tint,key,unit],i)=>{
    let b=$('#m'+i);
    if(!b){
      b=document.createElement('button');b.id='m'+i;b.className='kpi';b.style.setProperty('--tint',tint);
      b.onclick=()=>{chartIndex=i<2?2:i;setStats(true)};$('#metrics').append(b);
    }
    const valid=s&&!stale&&(i<2||s.online_gpus);
    const value=valid?s[key]:'—';
    const suffix=i<2?'/ '+(s?.[unit]??'—'):unit;
    const segments=Array.from({length:s?.[unit]||0},(_,j)=>'<b class="'+(j<value?'lit':'')+'"></b>').join('');
    b.innerHTML=`<div><span class="label">${icon(glyph)}${label}</span><span class="value">${value}<small>${suffix}</small></span>${i<2?'<span class="segs">'+segments+'</span>':graph(i)}</div>`;
  });
}
function render(){
  renderMetrics();twin?.syncModel();
  if(view!=='all')renderInspector();
  if(tab==='topology')renderLinks();
  if(statsOpen&&!$('#sample')?.matches(':active'))renderStats();
  soundscape.sample();
  if(document.body.classList.contains('flat'))renderFallback();
}
let busy=false,lastFresh=0,missedRequests=0;
async function refresh(){
  if(busy||document.hidden)return;
  busy=true;
  try{
    const res=await fetch('/api/status',{cache:'no-store',signal:AbortSignal.timeout(9000)});
    if(!res.ok)throw Error(res.status);
    const data=await res.json();
    if(!data.summary||!Array.isArray(data.nodes)||!Array.isArray(data.history)||!Number.isFinite(data.ts))throw Error('Invalid snapshot');
    if(snapshot?.ts===data.ts&&Date.now()-lastFresh>12000)throw Error('Unchanged snapshot');
    if(snapshot?.ts!==data.ts)lastFresh=Date.now();
    snapshot=data;missedRequests=0;stale=false;
  }catch{
    missedRequests++;
    stale=!snapshot||missedRequests>=3||Date.now()-lastFresh>30000;
  }finally{busy=false}
  const sync=$('#sync');
  sync.dataset.online=missedRequests?'retry':'true';
  const label=missedRequests?(stale?'正在重连':'同步延迟'):snapshot?.demo?'演示数据':'实时同步';
  if(sync.textContent!==label)sync.textContent=label;
  render();
}
renderMetrics();refresh();setInterval(refresh,5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();soundscape.visibility()});
createTwin().then(t=>{twin=t}).catch(e=>{console.error(e);fallback()});

const badge=n=>`<span class="state" data-online="${tone(n)}">${statusText(n)}</span>`;
const line=(a,b)=>`<div class="line"><span>${esc(a)}</span><strong>${esc(b)}</strong></div>`;
const unit=(n,u='')=>Number.isFinite(n)?n+u:'—';
const duration=s=>Math.floor(s/86400)+' 天 '+Math.floor(s%86400/3600)+' 时 '+Math.floor(s%3600/60)+' 分';
function meter(name,value,label,tint='var(--accent)'){
  return line(name,label)+`<div class="meter"><b style="--fill:${clamp(Number(value)||0,0,100)}%;--tint:${tint}"></b></div>`;
}
function replaceContent(box,markup){
  const prev=box.contains(document.activeElement)?document.activeElement.dataset.key:null,top=box.scrollTop;
  box.innerHTML=markup;
  if(prev)box.querySelector('[data-key="'+prev+'"]')?.focus({preventScroll:true});
  box.scrollTop=top;
}
function gpuPanel(n){
  const slots=Array.from({length:8},(_,idx)=>{
    const g=readGpu(view,idx);
    const label=g?(metric==='temp'?g.temp+'°C':metric==='util'?g.util+'%':(100*g.mem_used/g.mem_total).toFixed(1)+'%'):'—';
    return `<button data-slot="${idx}" data-key="slot${idx}" aria-pressed="${idx===selectedSlot}"><small>GPU ${idx}</small><b>${label}</b></button>`;
  }).join('');
  let content=`<h3>RTX PRO 6000 <small>${n.online&&!stale?n.gpus.length:'—'} / 8</small></h3><div class="slots">${slots}</div>`;
  if(selectedSlot==null)return content;
  const g=readGpu(view,selectedSlot);
  content+='<h3>GPU '+selectedSlot+' <small>'+esc(g?.bus||'')+'</small></h3>';
  if(!g)return content+'<p class="note">此卡位暂无遥测。</p>';
  return content+line('型号',g.name)+meter('GPU 负载',g.util,unit(g.util,'%'))+
    meter('显存',100*g.mem_used/g.mem_total,g.mem_used+' / '+g.mem_total+' MiB','#64d5fb')+
    meter('功耗',100*g.power/g.power_cap,g.power+' / '+g.power_cap+' W','#ffbd6d')+
    line('核心温度',unit(g.temp,' °C'))+line('显存控制器利用率',unit(g.mem_util,'%'))+line('SM 时钟',unit(g.sm_mhz,' MHz'))+
    line('风扇',unit(g.fan,'%'))+line('性能状态',g.pstate);
}
function renderInspector(){
  const n=readNode(view),box=$('#detail');
  $('#device').innerHTML=names[view]+badge(n);
  if(!n){box.textContent='等待采样…';return}
  let html='<p class="sub">'+(view==='router'?'MikroTik CCR2004-16G-2S+':esc(n.name+'  /  '+n.role))+'</p>';
  if(stale)html+='<p class="note">正在重新同步遥测。</p>';
  else if(waiting(n)||missedRequests)html+='<p class="note">重试中 · '+(n.updated_at?'上次读数 '+time(n.updated_at*1000):'等待首次采样')+'</p>';
  else if(!n.online){
    const message=n.bmc_note?.includes('Power is on')?'BMC 已确认通电，等待主机遥测。':n.bmc_note?.includes('Power is off')?'BMC 已确认关机。':n.last_attempt?'设备采集不可达。':'等待首次采样。';
    html+='<p class="note">'+message+(n.bmc_note?'<br>BMC · '+esc(n.bmc_note):'')+'</p>';
  }
  const live=n.online&&!stale;
  const load=hostLoad(view);
  for(const b of $$('#parts button')){
    b.querySelector('b').textContent=unit(load[b.dataset.part],'%');
    b.setAttribute('aria-pressed',activePart===b.dataset.part);
  }
  if(activePart){
    const cpu=activePart==='cpu';
    html+='<div class="partDetail"><small>整机 · '+(cpu?'CPU':'内存')+'</small>'+
      meter(cpu?'处理器负载':'内存占用',load[activePart],unit(load[activePart],'%'),cpu?'#ac92ff':'#50dfef');
    if(view!=='router')html+=cpu?line('型号',n.cpu_model):live?line('已用 / 容量',n.mem_used_gib+' / '+n.mem_total_gib+' GiB'):'';
    else if(!cpu&&live)html+=line('可用 / 容量',n.free_mem+' / '+n.total_mem);
    html+='</div>';
  }
  if(view==='router'){
    if(live)html+=line('RouterOS',n.version)+line('CPU 负载',n.cpu_load)+line('可用内存',n.free_mem)+line('总内存',n.total_mem)+line('运行时间',n.uptime);
    html+=line('端口','16 × RJ45 / 2 × SFP+');
  }else{
    if(n.has_gpu)html+=gpuPanel(n);
    html+='<h3>主机</h3>'+line('处理器',n.cpu_model);
    if(live){
      html+=meter('CPU 负载',n.cpu_pct,n.cpu_pct+'%')+meter('内存',n.mem_pct,n.mem_used_gib+' / '+n.mem_total_gib+' GiB','#64d5fb')+
        line('系统负载',n.load.join(' · '))+line('运行时间',duration(n.uptime_s))+line('NUMA 节点',n.numa_nodes)+
        line('EDAC · CE / UE',n.edac.ce+' / '+n.edac.ue)+line('内核',n.kernel)+line('BIOS',n.bios);
      html+=line('风扇声依据',powerSignal(n).description);
      if(n.has_gpu)html+=line('PeerMem',n.peermem?'已加载':'未加载');
      html+='<h3>存储</h3>'+n.disks.map(d=>meter(d.mount,d.pct,d.used_tb+' / '+d.total_tb+' TB · '+d.pct+'%')).join('');
      html+='<h3>网卡 <small>接收 / 发送 · Mbps</small></h3>'+n.nics.map(k=>line(k.dev+' · '+k.state,k.state==='up'?k.rx_mbps+' / '+k.tx_mbps:'—')).join('');
      if(n.ib.length)html+='<h3>InfiniBand</h3>'+n.ib.map(p=>line(p.ca,p.state)+line(p.phys,p.rate)).join('');
    }
    if(n.sn&&n.sn!=='—')html+=line('S/N',n.sn);
  }
  if(live)html+=line('采集耗时',unit(n.rtt_ms,' ms'));
  if(n.updated_at)html+=line('上次采样',time(n.updated_at*1000));
  replaceContent(box,html);
}
function renderLinks(){
  const links=linkData(),summary=snapshot?.summary;
  replaceContent($('#connections'),'<h2>互联链路</h2><p class="sub">IB 活跃端口　'+(stale?'—':summary.ib_active+' / '+summary.ib_total)+'</p>'+
    links.map(l=>{
      const unknown=stale||[l.from,l.to].some(id=>!readNode(id)?.online||waiting(readNode(id)));
      const active=l.key===selectedLink;
      const text=unknown?'不可测':l.on?l.rate.toFixed(2)+' Mbps':'未连接';
      const extra=active?'<small>'+names[l.from]+' · '+esc(l.dev)+(l.on?'<br>接收 '+l.n.rx_mbps+' / 发送 '+l.n.tx_mbps+' Mbps':'')+'</small>':'';
      return `<button data-link="${l.key}" data-key="${l.key}" aria-pressed="${active}"><span><b>${l.title}</b><small>${names[l.from]} ↔ ${names[l.to]}</small></span><span class="state" data-online="${unknown?'':l.on}">${text}</span>${extra}</button>`;
    }).join('')+
    '<p class="sub">线缆接法与端口配对为示意。流量取自左列设备对应网卡，显示收发合计。</p>');
}
function renderStats(){
  const val=snapshot?.summary,box=$('#statContent');
  const history=snapshot?.history||[],g=gauges[chartIndex];
  const vals=history.filter(h=>h.gpu_count>0).map(h=>h[g[5]]);
  const max=vals.length?Math.max(...vals):'—',min=vals.length?Math.min(...vals):'—';
  const content=Object.entries(names).map(([id,name])=>{
    const n=readNode(id),ok=n?.online&&!stale;
    const sub=id==='router'?'MikroTik CCR2004':n?.cpu_model;
    return `<button class="summary glass" data-view="${id}" data-key="${id}"><strong>${name}${badge(n)}</strong><small>${esc(sub)}</small>${ok?id==='router'?line('CPU',n.cpu_load)+line('可用内存',n.free_mem):
      meter('CPU',n.cpu_pct,n.cpu_pct+'%')+meter('内存',n.mem_pct,n.mem_used_gib+' / '+n.mem_total_gib+' GiB','#64d5fb'):
      '<span class="note">'+esc(!stale&&n?.bmc_note||'暂无读数')+'</span>'}<span class="more">检视设备 ${icon('next')}</span></button>`;
  }).join('');
  const slider=box.querySelector('#sample');
  const pinned=slider&&+slider.value<+slider.max?Number(slider.dataset.ts):null;
  const prevIdx=pinned?Math.max(0,history.findIndex(h=>h.ts>=pinned)):history.length-1;
  replaceContent(box,`<div class="statsbody">
    <h2>性能监控 <small>最近 10 分钟 · 每 5 秒采样</small></h2>
    <div class="statgrid"><section class="glass charts">
    <div class="choose">${gauges.slice(2).map((item,i)=>`<button aria-pressed="${chartIndex===i+2}" data-chart="${i+2}" data-key="chart${i}">${icon(item[0])}${item[1]}</button>`).join('')}</div>
    <div class="line"><strong class="statnow">${!stale&&val?.online_gpus?val[g[3]]:'—'} ${g[4]}</strong><small>最低 ${min}　最高 ${max} ${g[4]}</small></div>
    <figure><div class="plot" style="--tint:${g[2]}">${graph(chartIndex,true)}<i></i>
    <input id="sample" data-key="sample" type="range" min="0" max="${Math.max(0,history.length-1)}" value="${prevIdx}" aria-label="历史采样点"></div>
    <figcaption><span>−10 min</span><output for="sample"></output><span>最新</span></figcaption></figure>
    </section>

    <div class="summaries">${content}</div></div>
    </div>`);
  const range=$('#sample'),plot=$('.plot');
  range.style.width=Math.min(100,100*(history.at(-1)?.ts-history[0]?.ts)/600)+'%';
  function inspect(){
    const point=history[+range.value];range.dataset.ts=point?.ts||0;
    const title=point?time(point.ts*1000)+'　'+(point.gpu_count?point[g[5]]+' '+g[4]+' · '+point.gpu_count+' GPU'+(point.delayed?' · 复用上次采样':''):'无遥测'):'等待历史采样';
    $('figcaption output').textContent=title;range.setAttribute('aria-valuetext',title);
    plot.style.setProperty('--cursor',(point?100*(history.at(-1).ts-point.ts)/Math.max(600,history.at(-1).ts-history[0].ts):0)+'%');
  }
  range.oninput=inspect;inspect();
}
function renderFallback(){
  $('#fallback').innerHTML='<p>当前环境无法显示 WebGL 2，已切换至设备列表。</p>'+Object.entries(names).map(([id,name])=>'<button data-view="'+id+'" class="glass">'+name+badge(readNode(id))+'</button>').join('');
}
function fallback(){
  $('#loader').hidden=true;$('#fallback').hidden=false;document.body.classList.add('flat');renderFallback();
}
{{navigation.js}}
if(!('commandForElement' in HTMLButtonElement.prototype))import('/vendor/invokers-polyfill/invoker.min.js');
if(!('popover' in HTMLElement.prototype))import('/vendor/@oddbird/popover-polyfill/dist/popover.min.js');
$('#home').onclick=()=>twin?.focus();$('#spin').onclick=()=>twin?.spin();
$('#closer').onclick=()=>twin?.zoom(.82);$('#farther').onclick=()=>twin?.zoom(1/.82);
$('#settings').onchange=()=>{if(!animate())twin?.stop();twin?.syncModel()};
reduced.onchange=e=>{$('#motion').checked=!e.matches;$('#settings').onchange()};
if(!document.fullscreenEnabled)$('#full').hidden=true;
$('#full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();
  }catch{$('#full').hidden=true}
};
document.onfullscreenchange=()=>{
  const label=document.fullscreenElement?'退出全屏':'全屏';
  $('#full').dataset.tip=label;$('#full').setAttribute('aria-label',label);
};
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||(e.target.matches?.('input')&&e.key!=='Escape')||$('#manual').open||$('#settings').matches(':is(:popover-open,.\\:popover-open)'))return;
  if(e.key==='Escape')back();
  if(e.key.toLowerCase()==='r')$('#rack').click();
  if(e.key==='0')resetRack();
  if(/^[1-4]$/.test(e.key))selectView(circleOrder[+e.key-1]);
});
