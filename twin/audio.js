// Normalize measured energy sources and expose the fallback in the inspector.
function powerSignal(n){
  if(!n?.online||stale)return {load:null,description:'等待功率采样'};
  const gpuW=n.gpus.reduce((sum,g)=>sum+g.power,0);
  const cap=n.gpus.reduce((sum,g)=>sum+g.power_cap,0);
  const cpu=clamp(n.cpu_pct/100,0,1);
  if(n.system_power_w>0)return {load:clamp(n.system_power_w/(cap+750),0,1),description:'整机 '+n.system_power_w+' W'};
  if(n.package_w>0)return {load:clamp((gpuW+n.package_w)/(cap+600),0,1),description:(cap?'GPU + CPU ':'CPU ')+(gpuW+n.package_w).toFixed(1)+' W'};
  if(cap)return {load:clamp(gpuW/cap*.93+cpu*.07,0,1),description:'GPU '+gpuW.toFixed(1)+' W + CPU 负载'};
  return {load:cpu,description:'按 CPU 负载估算'};
}

function createSoundscape(){
  let ctx,master,muffle,enabled=false,closed=null,pauseTimer;
  const voices=new Map();
  const button=$('#audio'),volume=$('#volume'),info=$('#audioInfo');
  function ramp(param,value,seconds=.38){
    param.setTargetAtTime(value,ctx.currentTime,seconds);
  }
  function build(){
    ctx=new AudioContext();
    master=ctx.createGain();master.gain.value=0;
    muffle=ctx.createBiquadFilter();muffle.type='lowpass';muffle.Q.value=-2;
    muffle.frequency.value=1050;
    const limit=ctx.createDynamicsCompressor();
    limit.threshold.value=-15;limit.ratio.value=6;
    muffle.connect(master).connect(limit).connect(ctx.destination);
    for(const [i,id] of ['gpu1','gpu2','agent'].entries()){
      const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
      const air=ctx.createBiquadFilter(),rumble=ctx.createBiquadFilter();
      air.type='lowpass';air.Q.value=-3;rumble.type='highpass';rumble.frequency.value=62;
      const buffer=ctx.createBuffer(1,ctx.sampleRate*(4+i),ctx.sampleRate);
      const samples=buffer.getChannelData(0);
      for(let k=0;k<samples.length;k++)samples[k]=Math.random()*2-1;
      src.buffer=buffer;src.loop=true;
      src.connect(rumble).connect(air).connect(gain);
      // A quiet motor tone under the bandwidth-limited airflow.
      const motor=ctx.createOscillator(),hum=ctx.createGain();
      motor.type='sine';hum.gain.value=.022;
      motor.connect(hum).connect(gain);
      gain.gain.value=0;gain.connect(pan).connect(muffle);
      voices.set(id,{gain,pan,air,motor,src,i,x:NaN});
      src.start();motor.start();
    }
  }
  function sample(){
    if(!ctx||!enabled)return;
    for(const [id,v] of voices){
      const {load}=powerSignal(readNode(id)),speed=Math.sqrt(load||0);
      ramp(v.gain.gain,load==null?0:(.14+speed*.49)*(id==='agent'?.65:1),.83);
      ramp(v.air.frequency,1060+4100*speed,.72);
      ramp(v.src.playbackRate,.75+speed*.57,.83);
      ramp(v.motor.frequency,92+7*v.i+speed*138,1.1);
    }
    enclosure(inRack()&&!statsOpen);
  }
  function enclosure(isClosed){
    if(!ctx||closed===isClosed)return;
    closed=isClosed;ramp(muffle.frequency,closed?1020:6400,.23);
  }
  function position(id,x){
    const voice=voices.get(id);
    if(!voice||!enabled||!Number.isFinite(x))return;
    x=clamp(x,-.94,.94);
    if(Math.abs(x-voice.x)<.018)return;
    voice.x=x;ramp(voice.pan.pan,x,.077);
  }
  function visibility(){
    if(!ctx)return;
    clearTimeout(pauseTimer);
    const playing=enabled&&!document.hidden;
    if(playing&&ctx.state==='suspended')ctx.resume().catch(()=>{});
    ramp(master.gain,playing ? .58*(+volume.value/100)**1.35:0,.095);
    if(!playing)pauseTimer=setTimeout(()=>ctx.suspend().catch(()=>{}),600);
  }
  async function toggle(){
    try{
      if(!ctx)build();
      if(ctx.state!=='running')await ctx.resume();
      enabled=!enabled;sample();visibility();twin?.syncModel();
      button.setAttribute('aria-pressed',enabled);
      const label=enabled?'关闭立体声风扇':'开启立体声风扇';
      button.setAttribute('aria-label',label);button.dataset.tip=label;
      button.innerHTML=icon(enabled?'sound':'mute');
      info.textContent=enabled?'风扇声随负载和视角变化':'点击顶部扬声器试听';
    }catch{
      enabled=false;visibility();button.dataset.tip='浏览器未允许播放音频';
      info.textContent=button.dataset.tip;
    }
  }
  button.onclick=toggle;
  volume.oninput=visibility;
  if(!window.AudioContext)button.hidden=true;
  return {sample,visibility,position,enclosure};
}
