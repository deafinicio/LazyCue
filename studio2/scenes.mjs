// Accept only scene data. No URLs, CSS strings or renderer instructions.
function check(ok){if(!ok)throw Error('Invalid video scene')}
function number(value,min,max){
  check(Number.isFinite(value)&&value>=min&&value<=max);
  return value;
}
function text(value,max){
  check(typeof value==='string'&&value.length<=max);
  return value.trim();
}
export function validateScene(scene){
  check(scene&&Array.isArray(scene.layers)&&scene.layers.length>0);
  check(['cut','fade','wipe'].includes(scene.transition));
  const name=text(scene.name,80);
  check(name);
  const layers=scene.layers.map(l=>{
    check(['bars','black','chart','motion','video','display'].includes(l.kind));
    const id=text(l.id,512);
    if(l.kind==='display')check(/^(window|screen):/.test(id));
    if(l.kind==='video')check(id);
    const layer={kind:l.kind,id,label:text(l.label,512),group:text(l.group,40),
      hidden:!!l.hidden,locked:!!l.locked,fit:l.fit==='stretch'?'stretch':'contain'};
    for(const [k,min,max] of [
      ['x',-5760,5760],['y',-3240,3240],['w',8,5760],['h',8,3240],['angle',-180,180],
      ['left',0,99],['right',0,99],['top',0,99],['bottom',0,99],
      ['opacity',0,100],['brightness',0,200],['contrast',0,200],['saturation',0,200],['blur',0,30]
    ])layer[k]=number(l[k],min,max);
    check(layer.left+layer.right<100&&layer.top+layer.bottom<100);
    return layer;
  });
  return {name,layers,transition:scene.transition,duration:number(scene.duration,100,3000)};
}
