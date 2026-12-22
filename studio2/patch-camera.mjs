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
replace('0x5c2cd55c, 0x92ad, 0x4999','0x94576a49, 0xb520, 0x44e3');
replace('Unity Video Capture','LazyCue Virtual Camera 3 Alpha');
replace('#include <math.h>', '#include "resize-area.inl"\n#include "framebus.hpp"');
replace('m_avgTimePerFrame = 10000000 / 30;', 'm_avgTimePerFrame = bus.period();');
replace('m_pReceiver = new SharedImageMemory(CapNum);','');
replace('delete m_pReceiver;','');
replace('SharedImageMemory* m_pReceiver;','');
replace('m_llFrameMissMax = 5;', 'm_llFrameMissMax = 5; pace.deadline = previousSerial = 0;');
replace('GetLatency(REFERENCE_TIME *prtLatency) override { return NOERROR; }',
  'GetLatency(REFERENCE_TIME *prtLatency) override { if(!prtLatency) return E_POINTER; *prtLatency=bus.period(); return S_OK; }');
replace('pCaps->MaxFrameInterval = 10000000 / 30;', 'pCaps->MaxFrameInterval = 10000000 / 5;');
replace('pCaps->MinFrameInterval = 10000000 / 120;', 'pCaps->MinFrameInterval = bus.period();');
replace('UCASSERT(_media[iMedia].width', 'if (iMedia<2 && bus.height()==720) iMedia=1-iMedia;\n\t\tUCASSERT(_media[iMedia].width');
replace('sizeof(_media)/sizeof(_media[0])*2','sizeof(_media)/sizeof(_media[0])*2+(allowYuv?4:0)');
replace('UCASSERT(_media[iMedia].width',`const int extra=iPos-int(sizeof(_media)/sizeof(_media[0])*2);
        if(extra>=0)iMedia=(extra%2)^(bus.height()==720?1:0);
        UCASSERT(_media[iMedia].width`);
replace('pvi->bmiHeader.biSizeImage = DIBSIZE(pvi->bmiHeader);',`if(extra>=0){
            pBmi->biCompression=extra<2?nv:yuy;
            pBmi->biBitCount=extra<2?12:16;
        }
        pvi->bmiHeader.biSizeImage=imageSize(*pBmi);`);
replace('pMediaType->SetSampleSize(pvi->bmiHeader.biSizeImage);',`if(extra>=0){
            GUID subtype=MEDIASUBTYPE_YUY2;
            subtype.Data1=pBmi->biCompression;
            pMediaType->SetSubtype(&subtype);
        }
        pMediaType->SetSampleSize(pvi->bmiHeader.biSizeImage);`);
section('bool HasStrideBytes =','DebugLog("[SetFormat] WIDTH:',`const auto& b=pvi->bmiHeader;
        if(pmt->formattype!=FORMAT_VideoInfo||pmt->cbFormat<sizeof(VIDEOINFOHEADER)||
           b.biWidth<=0||b.biHeight<=0||b.biWidth>3840||b.biHeight>2160)return E_INVALIDARG;
        if(b.biCompression==nv||b.biCompression==yuy){
            if(!allowYuv||((b.biWidth|b.biHeight)&1)||b.biBitCount!=(b.biCompression==nv?12:16)
                ||pmt->subtype.Data1!=b.biCompression)return E_INVALIDARG;
        }else if(b.biCompression!=BI_RGB||(b.biBitCount!=24&&b.biBitCount!=32)||
            (b.biWidth*(b.biBitCount/8))%4)return E_INVALIDARG;`);
replace('= DIBSIZE(((VIDEOINFO*)m_mt.pbFormat)->bmiHeader);','= imageSize(((VIDEOINFO*)m_mt.pbFormat)->bmiHeader);');
section('HRESULT FillBuffer(IMediaSample *pSamp) override','struct ProcessJob',read(new URL('filter.inl',import.meta.url)));
section('static void ProcessImage(', 'static void FillErrorPattern(', '');
section('struct ProcessJob','struct ProcessWorkers',`struct ProcessJob {
    enum { JOB_BGR_RESIZE_LINEAR, JOB_BGRA_RESIZE_LINEAR, JOB_TOP } Type;
    const void *BufIn;
    void *BufOut;
    const AreaPlan *Plan;
    size_t Width,RowStart,RowEnd;
    void Execute() {
        if(Type==JOB_TOP) Plan->rows<4,4,false>(BufIn,BufOut,RowStart,RowEnd);
        else if(Type==JOB_BGRA_RESIZE_LINEAR) Plan->rows<4,4,true>(BufIn,BufOut,RowStart,RowEnd);
        else Plan->rows<3,4,true>(BufIn,BufOut,RowStart,RowEnd);
    }
};`);
fs.writeFileSync('UnityCaptureFilter.cpp',source);
fs.writeFileSync('shared.inl',read('shared.inl').replaceAll('UnityCapture_', 'LazyCueStudio3Alpha_'));
