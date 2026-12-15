// Portable inventory. Geometry is in decimetres, Y points up, +Z is the I/O face.
// Profiles return fresh objects because port assignments can change at runtime.
export function assembleRoom(plan, profiles){
  const devices={},assets={},racks=[];
  const store=(key,value)=>{
    if(Object.hasOwn(assets,key))throw Error('Duplicate inventory path '+key);
    assets[key]=value;value.path=key;
  };
  const check=id=>{
    if(typeof id!=='string'||!/^[a-z0-9][a-z0-9_.-]*$/i.test(id))throw Error('Invalid ID '+id);
  };
  check(plan.id);
  for(const spec of plan.racks){
    check(spec.id);
    if(!Number.isInteger(spec.capacity)||spec.capacity<1)throw Error('Invalid capacity '+spec.id);
    const cabinet={...spec,units:[],used:0,contents:[]};
    store(plan.id+'/'+spec.id,cabinet);
    racks.push(cabinet);
    for(const row of spec.devices){
      check(row.id);
      if(Object.hasOwn(devices,row.id)||!Object.hasOwn(profiles,row.profile))throw Error('Check device '+row.id);
      const item={modules:[],ports:[],...profiles[row.profile](row),...row};
      const {id,u,height}=item;
      item.modules=item.modules.map(m=>({...m}));
      item.ports=item.ports.map(p=>({...p}));
      if(!Number.isInteger(u)||u<1||!Number.isInteger(height)||height<1||u+height-1>spec.capacity)
        throw Error('U range outside rack for '+id);
      for(let j=u;j<u+height;j++){
        if(cabinet.units[j])throw Error('Occupied U'+j+' in '+spec.id);
        cabinet.units[j]=id;
      }
      cabinet.used+=height;
      item.location=spec.id+' / U'+u+(height>1?'–'+(u+height-1):'');
      item.position=[(u-1)*.45+(item.offsetY||0),item.offsetZ||0];
      store(cabinet.path+'/'+id,item);
      devices[id]=item;cabinet.contents.push(item);
      item.byKey={};
      for(const m of item.modules){
        check(m.key);
        store(item.path+'/'+m.key,m);m.id=id;
        item.byKey[m.key]=m;
      }
      item.ports.forEach((p,index)=>{
        check(p.key);
        if(p.parent&&!Object.hasOwn(item.byKey,p.parent))throw Error('Unknown port owner '+p.parent);
        store((p.parent?item.byKey[p.parent]:item).path+'/'+p.key,p);
        Object.assign(p,{id,index});
      });
      for(const m of item.modules){
        const seen=new Set([m.key]);
        for(let key=m.parent;key;key=item.byKey[key].parent){
          if(!Object.hasOwn(item.byKey,key))throw Error('Unknown module owner '+key);
          if(seen.has(key))throw Error('Cyclic module owner '+key);
          seen.add(key);
        }
      }
    }
  }
  return {id:plan.id,racks,devices,assets};
}

export function dimmReading(asset,slots){
  if(asset?.type!=='dimm')return null;
  const mib=slots?.[asset.socket]?.[asset.slot];
  return Number.isFinite(mib)&&mib>=0?{mib,installed:mib>0}:null;
}

// A missing or stale sample is unknown. A reported zero is a real observation.
// Host-wide CPU and memory metrics never become per-socket statistics.
export function assetReading(asset,node){
  if(!node?.online||!asset||(node.id!=null&&asset.id!==node.id))return null;
  if(asset.type==='dimm')return dimmReading(asset,node.layout?.dimm_mib);
  if(asset.type==='gpu')return node.gpus?.find(g=>g.idx===asset.slot)??null;
  if(asset.dev)return node.nics?.find(n=>n.dev===asset.dev)??null;
  return null;
}

// Resolve both ends by socket identity, regardless of port order. Missing ends
// stay unpaired. A duplicate cable label cannot be an unambiguous connection.
export function connectionIndex(devices){
  const index=new Map();
  for(const device of Object.values(devices))for(const port of device.ports){
    if(!port.link)continue;
    if(!index.has(port.link))index.set(port.link,new Map());
    const ends=index.get(port.link);
    if(ends.size===2||ends.has(device.id))throw Error('Ambiguous link '+port.link);
    ends.set(device.id,port);
  }
  return index;
}

// Swap only jacks on the same adapter. A slot keeps its path and selection.
export function movePlug(device,link,dev){
  const from=device.ports.find(p=>p.link===link);
  if(!from)return false;
  const to=device.ports.find(p=>p.parent===from.parent&&p.dev===dev);
  if(!to||to===from)return false;
  [from.link,to.link]=[to.link,from.link];
  return true;
}
