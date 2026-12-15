// Site-specific templates. Unpatched profiles have no default peers.
export const edgePlan={id:'ROOM-01',racks:[
  {id:'A01',capacity:12,x:0,z:0,devices:[
    {id:'gpu1',name:'GPU-1',profile:'t3dmg',u:1,links:{management:'lan1',sfp2:'dac1',ndr1:'ib0',ndr2:'ib1'}},
    {id:'gpu2',name:'GPU-2',profile:'t3dmg',u:5,links:{management:'lan2',sfp2:'dac2',ndr1:'ib0',ndr2:'ib1'},offsetY:.01},
    {id:'agent',name:'Agent',profile:'t3dm',u:9,links:{management:'lan3',sfp1:'dac2',sfp2:'dac1'},offsetZ:-.24},
    {id:'router',name:'CCR2004',profile:'ccr',u:11,links:{1:'lan2',2:'lan3',5:'lan1'},offsetY:.027,offsetZ:1.84}
  ]}
]};
export function serverProfile(row){
  const gpu=row.profile==='t3dmg',modules=[],ports=[];
  const links=row.links||{};
  for(let socket=0;socket<2;socket++){
    const key='cpu'+(socket+1);
    modules.push({type:'cpu',key,socket,name:'CPU '+(socket+1)});
    for(let slot=0;slot<16;slot++)modules.push({type:'dimm',key:key+'.dimm'+(slot+1),
      parent:key,socket,slot,name:'DIMM '+(slot+1)});
  }
  if(gpu)for(let slot=0;slot<8;slot++)modules.push({key:'gpu'+slot,name:'GPU '+slot,type:'gpu',slot});
  const adapter=(key,name,model,bus,xyz,type='pcie')=>modules.push({key,name,model,bus,xyz,type});
  const port=(key,name,parent,dev,x,y,w,h,link=null,type='RJ45')=>
    ports.push({key,name,parent,dev,x,y,z:3.288,w,h,link,type});
  const management=gpu?'ens31f':'ens17f';
  const portX=gpu?0:-.06;
  const ocp=j=>port('rj'+(j+1),j?'LAN '+(j+1):'管理网','ocp',management+j,
    portX+(j-1.5)*.145,.117,.143,.124,j?null:links.management);
  const dac=(i,x,y,w,h)=>port('sfp'+(i+1),'25G · '+(i+1),'cx4','ens9f'+i+'np'+i,x,y,w,h,
    links['sfp'+(i+1)],'SFP28');
  if(gpu){
    for(let j=0;j<2;j++){
      const x=-2.068+j*.205;
      adapter('cx7'+j,'NDR '+(j+1),'ConnectX-7',j?'AA:00.0':'9C:00.0',[x,1.02,2.55]);
      port('ndr'+(j+1),'NDR '+(j+1),'cx7'+j,j?'ibs108':'ibs100',x,.97,.169,.311,links['ndr'+(j+1)],'NDR');
      port('lan'+(j+1),'1G · '+(j+1),'i350',null,2.077,.879+j*.168,.146,.159);
    }
    adapter('cx4','双口 25G','ConnectX-4 Lx','38:00.0–1',[1.862,1.02,2.55]);
    adapter('i350','双口 1G','Intel I350','2C:00.0–1',[2.077,1.02,2.55]);
    dac(1,1.862,1.122,.159,.209);dac(0,1.862,.901,.159,.209);
    for(let i=0;i<4;i++)ocp(i);
    for(let i=0;i<4;i++)modules.push({key:'fan'+(i+1),type:'fan',name:'风扇 '+(i+1),xyz:[(i-1.5)*.866,1.024,3.525]});
  }else{
    for(let i=0;i<4;i++)ocp(i);
    adapter('cx4','双口 25G','ConnectX-4 Lx','27:00.0–1',[-1.435,.594,2.46]);
    adapter('i350','双口 1G','Intel I350','28:00.0–1',[-.12,.594,2.46]);
    for(let i=0;i<2;i++)dac(i,-1.665+i*.287,.623,.265,.145);
    for(let i=0;i<2;i++)port('lan'+(i+1),'1G · '+(i+1),'i350',null,-.304+i*.19,.623,.179,.162);
  }
  adapter('ocp','四口 1G','Intel I350',gpu?'B8:00.0–3':'38:00.0–3',[portX,.12,3.209],'ocp');
  port('mgmt','BMC',null,null,.15,.317,.162,.132);
  return {height:gpu?4:2,modules,ports,psus:gpu?
    [-1.797,-.985,.985,1.797].map(x=>[x,.226,3.27]):
    [[1.608,.231,3.27],[1.608,.63,3.27]]};
}

export function routerProfile(spec){
  const ports=[];
  for(let i=0;i<8;i++)for(let row=0;row<2;row++){
    const num=2*i+(2-row);
    ports.push({key:'ether'+num,name:'RJ45 · '+num,x:-1.789+i*.243+(i>3?.062:0),y:.154+row*.182,
      z:1.055,w:.232,h:.173,link:spec.links?.[num],type:'RJ45'});
  }
  for(let i=0;i<2;i++)ports.push({key:'sfp'+(i+1),name:'SFP+ · '+(i+1),x:.484+i*.331,y:.238,z:1.046,w:.295,h:.212,type:'SFP+'});
  ports.push({key:'console',name:'Console',x:1.805,y:.236,z:1.055,w:.203,h:.17,type:'RJ45 · 串口'});
  return {height:1,ports,modules:[],psus:[[-1.49,.244,-1.07],[1.49,.244,-1.07]]};
}
export function withPower(profile){
  return row=>{
    const model=profile(row);
    model.psus.forEach((xyz,i)=>{
      const key='psu'+(i+1),lead='ac'+(i+1);
      model.modules.push({key,type:'psu',name:'PSU '+(i+1),xyz,lead});
      model.modules.push({key:lead,type:'ac',name:'AC '+(i+1),xyz,parent:key});
    });
    return model;
  };
}
export const edgeProfiles={t3dmg:withPower(serverProfile),t3dm:withPower(serverProfile),ccr:withPower(routerProfile)};

export const edgeLinks=[
  {key:'ib0',from:'gpu2',to:'gpu1',title:'400G NDR · 01',fabric:0},
  {key:'ib1',from:'gpu2',to:'gpu1',title:'400G NDR · 02',fabric:1},
  {key:'dac1',from:'gpu1',to:'agent',title:'25G DAC',dynamic:true},
  {key:'dac2',from:'gpu2',to:'agent',title:'25G DAC',dynamic:true},
  {key:'lan1',from:'gpu1',to:'router',title:'1G 管理网'},
  {key:'lan2',from:'gpu2',to:'router',title:'1G 管理网'},
  {key:'lan3',from:'agent',to:'router',title:'1G 管理网'}
];
