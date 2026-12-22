// Apply only to the pinned UnityCapture revision checked in camera.ps1.
import fs from 'node:fs';
const read=name=>fs.readFileSync(name,'utf8').replaceAll('\r\n','\n');
let source=read('UnityCaptureFilter.cpp');
function replace(before,after){
  if(!source.includes(before))throw Error('Missing camera hook '+before);
  source=source.replaceAll(before,after);
}
function section(start,end,body){
  const a=source.indexOf(start),b=source.indexOf(end,a);
  if(a<0||b<=a)throw Error('Missing camera section '+start);
  source=source.slice(0,a)+body+'\n'+source.slice(b);
}
replace('0x5c2cd55c, 0x92ad, 0x4999','0x96948bd4, 0x640c, 0x4a80');
replace('Unity Video Capture','LazyCue Virtual Camera');
replace('#include <math.h>', '#include "resize-area.inl"\n#include "framebus.hpp"');
replace('m_avgTimePerFrame = 10000000 / 30;', 'm_avgTimePerFrame = 10000000 / bus.fps();');
replace('m_pReceiver = new SharedImageMemory(CapNum);','');
replace('delete m_pReceiver;','');
replace('SharedImageMemory* m_pReceiver;','');
replace('m_llFrameMissMax = 5;', 'm_llFrameMissMax = 5; pace.deadline = previousSerial = 0;');
replace('GetLatency(REFERENCE_TIME *prtLatency) override { return NOERROR; }',
  'GetLatency(REFERENCE_TIME *prtLatency) override { if(!prtLatency) return E_POINTER; *prtLatency=10000000/bus.fps(); return S_OK; }');
replace('pCaps->MaxFrameInterval = 10000000 / 30;', 'pCaps->MaxFrameInterval = 10000000 / 5;');
replace('pCaps->MinFrameInterval = 10000000 / 120;', 'pCaps->MinFrameInterval = 10000000 / bus.fps();');
replace('UCASSERT(_media[iMedia].width', 'if (iMedia<2 && bus.live() && bus.data->height==720) iMedia=1-iMedia;\n\t\tUCASSERT(_media[iMedia].width');
section('HRESULT FillBuffer(IMediaSample *pSamp) override','struct ProcessJob',read(new URL('filter.inl',import.meta.url)));
section('static void ProcessImage(', 'static void FillErrorPattern(', '');
section('struct ProcessJob','struct ProcessWorkers',`struct ProcessJob {
    enum { JOB_BGR_RESIZE_LINEAR, JOB_BGRA_RESIZE_LINEAR } Type;
    const void *BufIn;
    void *BufOut;
    const AreaPlan *Plan;
    size_t Width,RowStart,RowEnd;
    void Execute() {
        if(Type==JOB_BGRA_RESIZE_LINEAR) Plan->rows<4,4,true>(BufIn,BufOut,RowStart,RowEnd);
        else Plan->rows<3,4,true>(BufIn,BufOut,RowStart,RowEnd);
    }
};`);
fs.writeFileSync('UnityCaptureFilter.cpp',source);
fs.writeFileSync('shared.inl',read('shared.inl').replaceAll('UnityCapture_', 'LazyCueStudio2_'));
