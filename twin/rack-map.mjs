// Standalone DOM component. The caller supplies status text and navigation.
// Keep all targets mounted so telemetry updates do not steal keyboard focus.
export function mountRackMap(container,rack,onDevice){
  const host=document.createElement('section');
  host.className='rackMap';
  host.setAttribute('aria-label',rack.id+' 机柜 U 位');
  const label=document.createElement('strong');
  label.textContent=rack.id+'  /  '+rack.capacity+'U';
  host.append(label);
  const grid=document.createElement('div');
  grid.style.gridTemplateRows='repeat('+rack.capacity+',1fr)';
  const indicators=new Map();
  for(let u=rack.capacity;u>0;u--){
    const number=document.createElement('small');
    number.textContent='U'+String(u).padStart(2,'0');
    number.style.gridArea=(rack.capacity-u+1)+' / 1';
    grid.append(number);
    if(!rack.units[u]){
      const empty=document.createElement('span');
      empty.textContent='空闲';
      empty.style.gridArea=(rack.capacity-u+1)+' / 2';
      grid.append(empty);
    }
  }
  for(const d of rack.contents){
    const key=document.createElement('button');
    key.type='button';key.dataset.machine=d.id;
    key.style.gridArea=(rack.capacity-d.u-d.height+2)+' / 2 / span '+d.height;
    const name=document.createElement('b'),state=document.createElement('span');
    name.textContent=d.name||d.id;
    key.append(name,state);
    key.addEventListener('click',()=>onDevice(d));
    grid.append(key);
    indicators.set(d.id,state);
  }
  host.append(grid);container.append(host);
  return {
    update(id,text,tone){
      const state=indicators.get(id);
      if(!state)return;
      state.textContent=text;state.dataset.online=tone;
      state.parentElement.title=state.parentElement.firstChild.textContent+' · '+text;
    },
    destroy(){host.remove();indicators.clear()}
  };
}
