// 2–5 are common to the cluster and GPU hosts. Other readings are specific
// to a server or the router. Missing samples leave gaps in the chart.
function chartChoices(id){
  if(id==='all')return [2,3,4,5];
  if(id==='agent')return [6,7,8,9];
  if(id==='router')return [6,7,10,11];
  return [2,3,4,5,6,7,8,9];
}
function chartValue(v){
  return Number.isFinite(v)?v.toLocaleString('zh-CN',{maximumFractionDigits:2}):'—';
}
function selectionHistory(id){
  const points=snapshot?.history||[];
  if(id==='all')return points;
  return points.map(p=>({ts:p.ts,...p.devices?.[id]}));
}
function clusterSummaries(){
  return '<div class="summaries">'+circleOrder.map(id=>{
    const n=readNode(id),live=n?.online&&!stale;
    const model=id==='router'?'MikroTik CCR2004':n?.cpu_model;
    const {cpu,ram}=hostLoad(id);
    const values=live?meter('CPU',cpu,unit(cpu,'%'))+meter('内存',ram,unit(ram,'%'),'#64d5fb'):
      '<span class="note">'+(stale?'等待采样':n?.bmc_note?.includes('Power is off')?'BMC 已确认关机':'等待设备遥测')+'</span>';
    return '<button class="summary glass" data-view="'+id+'" data-key="'+id+'"><strong>'+names[id]+badge(n)+'</strong><small>'+esc(model)+'</small>'+values+'</button>';
  }).join('')+'</div>';
}
function metricTiles(choices,history,live){
  return '<div class="tiles'+(choices.length>4?' dense':'')+'">'+choices.map(i=>{
    const [symbol,label,tint,,suffix,key]=gauges[i];
    const value=live?history.at(-1)?.[key]:null;
    return '<button data-chart="'+i+'" class="glass tile" data-key="tile'+i+'" aria-pressed="'+(chartIndex===i)+'" style="--tint:'+tint+'">'+
      '<span>'+icon(symbol)+label+'</span><strong>'+chartValue(value)+' <small>'+suffix+'</small></strong>'+
      graph(i,false,history,'tile')+'</button>';
  }).join('')+'</div>';
}
function renderStats(){
  const id=statDevice,all=id==='all',node=readNode(id);
  const box=$('#statContent'),history=selectionHistory(id),choices=chartChoices(id);
  const [symbol,label,tint,key,suffix,field]=gauges[chartIndex];
  const live=!stale&&(all?snapshot?.summary?.online_gpus:node?.online);
  const value=live?(all?snapshot.summary[key]:history.at(-1)?.[field]):null;
  const samples=history.filter(h=>Number.isFinite(h[field])&&(chartIndex>5||h.gpu_count));
  const vals=samples.map(h=>h[field]);
  const min=vals.length?Math.min(...vals):null,max=vals.length?Math.max(...vals):null;
  const avg=vals.length?vals.reduce((sum,v)=>sum+v,0)/vals.length:null;
  for(const device of circleOrder){
    let b=$('#rowLabels [data-view="'+device+'"]');
    if(!b){
      b=document.createElement('button');
      b.dataset.view=device;b.setAttribute('aria-controls','statContent');
      $('#rowLabels').append(b);
    }
    b.innerHTML='<b>'+names[device]+'</b>'+badge(readNode(device));
    b.setAttribute('aria-pressed',device===id);
  }
  const slider=box.querySelector('#sample');
  const pinned=slider&&+slider.value<+slider.max?Number(slider.dataset.ts):null;
  const prevIdx=pinned?Math.max(0,history.findIndex(h=>h.ts>=pinned)):history.length-1;
  const title=all?'集群总览':names[id];
  const extra=all?'':id==='router'?'MikroTik CCR2004-16G-2S+':node?.role;
  const description=extra;
  const picker=all?'<div class="choose">'+choices.map(i=>'<button data-chart="'+i+'" data-key="chart'+i+'" aria-pressed="'+(chartIndex===i)+'">'+icon(gauges[i][0])+gauges[i][1]+'</button>').join('')+'</div>':
    '<div class="chartLabel">'+icon(symbol)+label+'<small>'+esc(description)+'</small></div>';
  box.dataset.device=id;
  replaceContent(box,`<div class="statsbody">
    <div class="statHeading">
      <h2>${all?'':'<button class="allStats" data-view="all" data-key="all">'+icon('panorama')+'集群总览</button>'+icon('next')}
      ${title}${all?'':badge(node)}</h2>
      <small><span class="statHint">点上方设备切换 · 点空白返回</span>最近 10 分钟 · 每 5 秒采样</small>
    </div>
    <div class="statgrid">
      <section class="glass charts" style="--tint:${tint}" aria-label="${title} ${label}">
        ${picker}
        <div class="readout"><strong>${chartValue(value)} <small>${suffix}</small></strong>
        <span>最低 <b>${chartValue(min)}</b>均值 <b>${chartValue(avg)}</b>最高 <b>${chartValue(max)}</b></span></div>
        <figure><div class="plot">${graph(chartIndex,true,history)}<i></i>
        <input id="sample" data-key="sample" type="range" min="0" max="${Math.max(0,history.length-1)}" value="${Math.max(0,prevIdx)}" aria-label="${title} ${label} 历史采样点"></div>
        <figcaption><span>−10 min</span><output for="sample"></output><span>最新</span></figcaption></figure>
      </section>
      ${all?clusterSummaries():metricTiles(choices,history,live)}
    </div></div>`);
  const range=$('#sample'),plot=$('.plot');
  const span=history.length?history.at(-1).ts-history[0].ts:0;
  range.style.width=Math.min(100,100*span/600)+'%';
  function inspect(){
    const point=history[+range.value];range.dataset.ts=point?.ts||0;
    const ok=Number.isFinite(point?.[field])&&(chartIndex>5||point.gpu_count);
    const reading=ok?chartValue(point[field])+' '+suffix+(chartIndex<=5?' · '+point.gpu_count+' GPU':'')+(point.delayed?' · 上次读数':''):'无遥测';
    const text=point?time(point.ts*1000)+'　'+reading:'等待历史采样';
    $('figcaption output').textContent=text;range.setAttribute('aria-valuetext',text);
    plot.style.setProperty('--cursor',(point?100*(history.at(-1).ts-point.ts)/Math.max(600,span):0)+'%');
  }
  range.oninput=inspect;inspect();
}
