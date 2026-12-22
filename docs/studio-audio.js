// Stereo-linked sample-peak protection. Delay one render quantum so even
// the first sample of a transient has a full block of attack time.
class StudioMix extends AudioWorkletProcessor {
  constructor(){
    super();
    this.gain=1;
    this.previousPeak=0;
    this.peaks=[0,0,0,0];
    this.frames=0;
    this.ceiling=10**(-2/20);
  }
  process(inputs,outputs){
    const [left,right]=outputs[0];
    const n=left.length;
    if(this.pending?.length!==2*n)this.pending=new Float32Array(2*n);
    const [a,b]=inputs;
    const al=a[0],ar=a[1]||al,bl=b[0],br=b[1]||bl;
    const peaks=this.peaks;
    let peak=0;
    for(let i=0;i<n;i++){
      const x=al?al[i]:0,y=ar?ar[i]:0,u=bl?bl[i]:0,v=br?br[i]:0;
      peaks[0]=Math.max(peaks[0],Math.abs(x),Math.abs(y));
      peaks[1]=Math.max(peaks[1],Math.abs(u),Math.abs(v));
      left[i]=x+u;right[i]=y+v;
      peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
    }
    const limit=this.ceiling/Math.max(this.ceiling,peak,this.previousPeak);
    const start=this.gain;
    const end=Math.min(limit,1-(1-start)*Math.exp(-n/(sampleRate*0.1)));
    for(let i=0;i<n;i++){
      const gain=start+(end-start)*(i+1)/n;
      const l=this.pending[i]*gain,r=this.pending[n+i]*gain;
      this.pending[i]=left[i];this.pending[n+i]=right[i];
      left[i]=l;right[i]=r;
      peaks[2]=Math.max(peaks[2],Math.abs(l),Math.abs(r));
    }
    this.previousPeak=peak;
    this.gain=end;
    peaks[3]=Math.max(peaks[3],1-end);
    this.frames+=n;
    if(this.frames>=sampleRate/10){
      this.port.postMessage(peaks);
      peaks.fill(0);
      this.frames=0;
    }
    return true;
  }
}
registerProcessor('studio-mix',StudioMix);
