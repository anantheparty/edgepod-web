import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assembleRoom,assetReading,connectionIndex,movePlug} from './inventory.mjs';
import {edgePlan,edgeProfiles} from './profiles.mjs';

const make=()=>assembleRoom(edgePlan,edgeProfiles);
test('all modeled data ports terminate in known adapters and links have two endpoints',()=>{
  const {racks:[rack],devices,assets}=make();
  assert.equal(rack.used,11);
  assert.equal(rack.units[9],'agent');
  assert.equal(Object.values(assets).length,218);
  assert.equal(assets['ROOM-01/A01/gpu2/cx4/sfp2'],devices.gpu2.ports[4]);
  const links=new Map();
  for(const d of Object.values(devices)){
    for(const p of d.ports.filter(p=>p.link))links.set(p.link,(links.get(p.link)||0)+1);
    for(const psu of d.modules.filter(m=>m.type==='psu'))assert.equal(d.byKey[psu.lead].parent,psu.key);
  }
  assert.equal(links.size,7);
  for(const count of links.values())assert.equal(count,2);
  devices.gpu1.ports[4].link=null;
  assert.equal(make().devices.gpu1.ports[4].link,'dac1');
});

test('two cabinets with an unrelated one-unit host and a shared template',()=>{
  const template={height:1,modules:[{key:'nic',type:'pcie'}],ports:[{key:'port1',parent:'nic',dev:'en0'}]};
  const plan={id:'lab',racks:['A','B'].map(id=>({id,capacity:42,devices:[{id:'nas'+id,u:42,profile:'storage'}]}))};
  const r=assembleRoom(plan,{storage:()=>template});
  assert.equal(r.assets['lab/B/nasB/nic/port1'].dev,'en0');
  assert.equal(r.devices.nasA.ports[0].path,'lab/A/nasA/nic/port1');
  assert.equal(r.racks[1].units[42],'nasB');
  assert.equal(template.modules[0].path,undefined);
  assert.equal(template.ports[0].id,undefined);
});

test('detect bad rack positions and broken relationships before rendering',()=>{
  const invalid=(patch,pattern)=>{
    const plan=structuredClone(edgePlan);
    Object.assign(plan.racks[0].devices[1],patch);
    assert.throws(()=>assembleRoom(plan,edgeProfiles),pattern);
  };
  invalid({u:4},/Occupied/);
  invalid({u:10},/range/);
  invalid({id:'agent/psu1'},/Invalid ID/);
  invalid({ports:[{key:'p',parent:'missing'}]},/port owner/);
  invalid({modules:[{key:'loop',parent:'loop'}],ports:[]},/Cyclic/);
  invalid({modules:[{key:'a'},{key:'a'}],ports:[]},/Duplicate/);
});
test('unknown, empty, installed and live readings stay distinct',()=>{
  const d=make().devices.gpu1;
  const n={online:true,id:d.id,layout:{dimm_mib:[[0,65536]]},gpus:[{idx:5,power:137}],nics:[{dev:'ibs100',rx_mbps:0}]};
  const get=key=>assetReading(d.byKey[key],n);
  assert.equal(get('cpu1.dimm1').installed,false);
  assert.equal(get('cpu1.dimm2').mib,65536);
  assert.equal(get('cpu2.dimm2'),null);
  assert.equal(get('gpu5').power,137);
  assert.equal(get('psu3'),null);
  assert.equal(assetReading(d.ports[0],n).rx_mbps,0);
  assert.equal(assetReading(d.ports[0],{...n,id:'other'}),null);
  n.online=false;
  assert.equal(get('gpu5'),null);
});

test('cables follow adapters across edits and retain distinct socket paths',()=>{
  const {devices}=make();
  const old=connectionIndex(devices).get('dac1').get('agent');
  assert.equal(movePlug(devices.agent,'dac1','ens17f0'),false);
  assert.ok(movePlug(devices.agent,'dac1','ens9f0np0'));
  const next=connectionIndex(devices);
  assert.equal(next.get('dac2').get('agent'),old);
  assert.notEqual(old.path,next.get('dac1').get('agent').path);
  devices.gpu1.ports[7].link='dac2';
  assert.throws(()=>connectionIndex(devices),/Ambiguous link/);
});
