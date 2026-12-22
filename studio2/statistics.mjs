// Sample distributions, not end-to-end delay. QPC times arrive in 100 ns.
export function distribution(samples){
  if(!samples.length)return null;
  const values=samples.slice().sort((a,b)=>a-b);
  const percentile=q=>Math.round(values[Math.ceil(q*values.length)-1]*100)/100;
  return {n:values.length,p50:percentile(.5),p95:percentile(.95),max:percentile(1)};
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
