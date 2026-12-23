// Sample distributions, not end-to-end delay. QPC times arrive in 100 ns.
export function distribution(samples){
  if(!samples.length)return null;
  const values=samples.slice().sort((a,b)=>a-b);
  const percentile=q=>Math.round(values[Math.ceil(q*values.length)-1]*100)/100;
  return {n:values.length,p50:percentile(.5),p95:percentile(.95),max:percentile(1)};
}
const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:0;
// One rate can feed another evenly when their ratio is close to a whole number.
export function even(a,b){
  const ratio=Math.max(a,b)/Math.min(a,b),whole=Math.round(ratio);
  return a>0&&b>0&&Math.abs(ratio-whole)<=whole*0.02;
}
// Plain answer for the operator: does the call client receive a steady stream
// of new frames? Averages about ten seconds, since one second is too noisy.
export function assess(history,fps){
  const now=history.at(-1);
  if(!now)return {state:'wait',reason:'measure'};
  const recent=history.slice(-10).filter(s=>s.profile===now.profile);
  const source=now.inputs?.find(i=>i.kind==='video');
  if(!source)return {state:'idle',reason:'source'};
  const samples=recent.filter(s=>s.inputs?.some(i=>i.kind==='video'));
  if(samples.length<5)return {state:'wait',reason:'measure'};
  const input=mean(samples.map(s=>s.inputs.find(i=>i.kind==='video').observedFps||0));
  const round=n=>Math.round(n*10)/10;
  if(!even(input,fps))return {state:'bad',reason:'rate',from:round(input),to:round(fps)};
  if(!now.clients?.length)return {state:'wait',reason:'client',from:round(input)};
  let result;
  for(const client of now.clients){
    const rows=samples.map(s=>s.clients?.find(c=>c.id===client.id)).filter(Boolean).slice(1);
    if(rows.length<4)return {state:'wait',reason:'measure'};
    const unique=mean(rows.map(c=>c.unique)),goal=Math.min(client.limit||30,30);
    const item={state:'ok',fps:round(unique),goal:round(goal)};
    if(!even(fps,client.limit))Object.assign(item,{state:'bad',reason:'client-rate',from:round(fps),to:round(client.limit)});
    else if(unique<goal*0.98)Object.assign(item,{state:'bad',
      reason:input<goal*0.98?'input':mean(samples.map(s=>s.renderFps||0))<goal*0.98?'render':'camera'});
    if(!result||item.state==='bad'&&result.state==='ok'||item.state===result.state&&item.fps<result.fps)result=item;
  }
  return result;
}
const frequency=period=>period>0?Number((1e7/period).toFixed(2)):0;
export class ClientSamples {
  #active=new Map();
  update(rows,now=performance.now()){
    const next=new Map();
    for(const [id,width,height,period,requested,reads,repeats,missed,black,age,jitter,cost,bits] of rows){
      const sample=this.#active.get(id)||{start:now,reads,repeats,ages:[],jitter:[],cost:[]};
      if(reads!==sample.last&&reads>0&&sample.ages.length<120){
        sample.ages.push(age/1e4);
        sample.jitter.push(jitter/1e4);
        sample.cost.push(cost/1e4);
      }
      sample.last=reads;
      sample.current={id,width,height,limit:frequency(period),requested:frequency(requested),
        reads,repeats,missed,black,format:({112:'MF NV12',12:'NV12',16:'YUY2',24:'RGB24',32:'RGB32'})[bits]};
      next.set(id,sample);
    }
    this.#active=next;
  }
  stats(now=performance.now()){
    return Array.from(this.#active.values(),s=>{
      const current=s.current,dt=Math.max(1,now-s.start);
      const rate=n=>Math.max(0,Math.round(10000*n/dt)/10);
      const diff=current.reads-s.reads;
      const result={...current,fps:rate(diff),unique:rate(diff-current.repeats+s.repeats),
        age:distribution(s.ages),jitter:distribution(s.jitter),cost:distribution(s.cost)};
      s.start=now;s.reads=current.reads;s.repeats=current.repeats;
      s.ages=[];s.jitter=[];s.cost=[];
      return result;
    });
  }
}
