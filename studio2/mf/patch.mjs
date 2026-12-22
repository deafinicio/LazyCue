// Adapt the pinned MIT-licensed Windows-Camera sample at build time.
import fs from 'node:fs';
const read=name=>fs.readFileSync(name,'utf8').replaceAll('\r','');
function patch(name,...changes){
  let body=read(name);
  for(const [from,to] of changes){
    const next=body.replace(from,to);
    if(next===body)throw Error('Media Foundation source changed: '+name+' '+from);
    body=next;
  }
  fs.writeFileSync(name,body);
}
const clsid='EFE17B07-E470-4544-9989-49A510D0FF05';
patch('VirtualCameraMediaSourceActivate.h',['7B89B92E-FE71-42D0-8A41-E137D06EA184',clsid]);
patch('VirtualCameraMediaSource.h',[/7B89B92E-FE71-42D0-8A41-E137D06EA184/g,clsid],
  [/0x7b89b92e, .*0x84/i,'0xefe17b07,0xe470,0x4544,0x99,0x89,0x49,0xa5,0x10,0xd0,0xff,0x05']);
patch('pch.h',['#include "SimpleFrameGenerator.h"','#include "link.hpp"\n#include <wil/resource.h>\n#include "SimpleFrameGenerator.h"']);
patch('SimpleFrameGenerator.h',['SimpleFrameGenerator() = default;',[
  'SimpleFrameGenerator() = default;',
  'GUID channel{};',
  'wil::unique_hfile pipe;',
  'std::unique_ptr<BYTE[]> buffer;',
  'LONGLONG deadline=0, duration=333333;'
].join('\n')]);
patch('SimpleFrameGenerator.cpp',[/\/\*:[\s\S]*$/,read(new URL('./receive.inl',import.meta.url))]);
patch('SimpleMediaStream.h',['friend struct SimpleMediaSource;',[
  'friend struct SimpleMediaSource;',
  'GUID channel{};',
  'UINT32 rows=0,cols=0,num=0,den=0;',
  'LONGLONG duration=0;'
].join('\n')]);
patch('SimpleMediaSource.cpp',['m_streamList[i] = ptr.detach();',[
  'm_streamList[i] = ptr.detach();',
  'auto stream=m_streamList[i].get();',
  'RETURN_IF_FAILED(pAttributes->GetGUID(channelKey,&stream->channel));',
  'RETURN_IF_FAILED(pAttributes->GetUINT32(rateKey,&stream->num));',
  'RETURN_IF_FAILED(pAttributes->GetUINT32(heightKey,&stream->rows));',
  'if(stream->rows!=720&&stream->rows!=1080)return E_INVALIDARG;',
  'auto n=stream->num;',
  'if(n!=25&&n!=30&&n!=50&&n!=60&&n!=30000&&n!=60000)return E_INVALIDARG;',
  'stream->cols=stream->rows*16/9;',
  'stream->den=n>60?1001:1;',
  'stream->duration=(10000000LL*stream->den+n/2)/n;'
].join('\n')]);
patch('SimpleMediaStream.cpp',['NUM_MEDIATYPES = 2','NUM_MEDIATYPES = 1'],
  [/mediaTypeList\[0\] = spMediaType\.detach\(\);[\s\S]*?mediaTypeList\[1\] = spMediaType\.detach\(\);/,[
    'spMediaType->SetUINT32(MF_MT_YUV_MATRIX,MFVideoTransferMatrix_BT709);',
    'spMediaType->SetUINT32(MF_MT_VIDEO_NOMINAL_RANGE,MFNominalRange_16_235);',
    'spMediaType->SetUINT32(MF_MT_VIDEO_PRIMARIES,MFVideoPrimaries_BT709);',
    'spMediaType->SetUINT32(MF_MT_TRANSFER_FUNCTION,MFVideoTransFunc_709);',
    'mediaTypeList[0] = spMediaType.detach();'
  ].join('\n')],
  ['#define NUM_IMAGE_ROWS 480','#define NUM_IMAGE_ROWS rows'],
  ['#define NUM_IMAGE_COLS 640','#define NUM_IMAGE_COLS cols'],
  ['MF_MT_FRAME_RATE, 30, 1','MF_MT_FRAME_RATE, num, den'],
  ['8* 30','8*num/den'],
  ['RETURN_IF_FAILED(m_spFrameGenerator->Initialize','m_spFrameGenerator->channel=channel;\n            m_spFrameGenerator->duration=duration;\n            RETURN_IF_FAILED(m_spFrameGenerator->Initialize'],
  ['RETURN_IF_FAILED(m_spFrameGenerator->CreateFrame(pbuf, bufferLength, pitch, m_rgbMask));',
    'HRESULT fill=pbuf==bufferStart?m_spFrameGenerator->CreateFrame(pbuf, bufferLength, pitch, m_rgbMask):E_INVALIDARG;'],
  ['RETURN_IF_FAILED(buffer2D->Unlock2D());','RETURN_IF_FAILED(buffer2D->Unlock2D());\n        RETURN_IF_FAILED(fill);'],
  ['SetSampleDuration(333333)','SetSampleDuration(duration)']);
