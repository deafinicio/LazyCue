// Install before app.ready. Basic adapter information may be available
// before Chromium publishes the feature flags for the active GPU process.
export function watchGPU(app){
  let updates=0;
  app.on('gpu-info-update',()=>{updates++});
  const current=()=>updates?(app.getGPUFeatureStatus().gpu_compositing||'unknown'):'pending';
  async function waitForCompositing(timeout=2500){
    const initial=current(),started=performance.now();
    if(!initial.startsWith('enabled')){
      await new Promise(resolve=>{
        function check(){
          if(current().startsWith('enabled'))finish();
        }
        function finish(){
          clearTimeout(deadline);
          clearInterval(poll);
          app.off('gpu-info-update',check);
          resolve();
        }
        const deadline=setTimeout(finish,timeout);
        const poll=setInterval(check,100);
        app.on('gpu-info-update',check);
        // Do not block startup indefinitely on driver enumeration.
        void app.getGPUInfo('basic').then(check,check);
        check();
      });
    }
    return {initial,decision:current(),waitMs:Math.round(performance.now()-started),updates};
  }
  return {current,waitForCompositing};
}
