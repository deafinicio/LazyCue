// Dedicated per-session producer. No cross-session writable shared memory.
#include "link.hpp"
#include "compute.hpp"
#include <mfapi.h>
#include <mfidl.h>
#include <mfvirtualcamera.h>
#include <sddl.h>
#include <wrl/client.h>
#include <thread>
#include <vector>
#include <cstdio>
#include "../framebus.hpp"
#include "../resize-area.inl"
using Microsoft::WRL::ComPtr;

static bool connectClient(HANDLE pipe,HANDLE stop){
    OVERLAPPED ov={};
    ov.hEvent=CreateEventW(nullptr,TRUE,FALSE,nullptr);
    if(!ov.hEvent)return false;
    BOOL ok=ConnectNamedPipe(pipe,&ov);
    if(!ok){
        DWORD err=GetLastError();
        if(err==ERROR_PIPE_CONNECTED)ok=TRUE;
        if(err==ERROR_IO_PENDING){
            HANDLE events[]={stop,ov.hEvent};
            if(WaitForMultipleObjects(2,events,FALSE,INFINITE)!=WAIT_OBJECT_0)CancelIoEx(pipe,&ov);
            DWORD count;
            ok=GetOverlappedResult(pipe,&ov,&count,TRUE);
        }
    }
    CloseHandle(ov.hEvent);
    return !!ok;
}

static void serve(HANDLE pipe,HANDLE stop,int h,LONG epoch){
    FrameBus bus;
    int w=FrameBus::width(h);
    std::vector<BYTE> yuv(w*h*3/2);
    lazycue::Converter converter;
    bool accelerated=converter.open(w,h);
    std::vector<BYTE> compare(accelerated?yuv.size():0);
    LONG64 last=-1;
    int remaining=3;
    LONG64 gpuTime=0,cpuTime=0;
    while(WaitForSingleObject(stop,0)==WAIT_TIMEOUT&&connectClient(pipe,stop)){
        BYTE request;
        while(WaitForSingleObject(stop,0)==WAIT_TIMEOUT&&transfer(pipe,&request,1,false,500)&&request==1){
            if(!bus.live()||bus.data->epoch!=epoch)break;
            {
                FrameBus::Read r(bus);
                if(!r.client)break;
                auto c=r.client;
                InterlockedExchange64(&bus.data->reader,GetTickCount64());
                c->width=w;c->height=h;c->format=112;
                c->interval=c->requested=bus.period();
                auto t=FrameBus::now();
                if(!r.frame||r.frame->height!=h){
                    memset(yuv.data(),16,w*h);
                    memset(yuv.data()+w*h,128,w*h/2);
                    c->black++;last=-1;
                }else{
                    if(last!=r.frame->serial){
                        const auto pixels=r.frame->pixels;
                        if(accelerated&&remaining){
                            const auto start=FrameBus::now();
                            accelerated=converter.convert(pixels,compare.data());
                            const auto mid=FrameBus::now();
                            yuv709(pixels,yuv.data(),w,h,true);
                            const auto end=FrameBus::now();
                            if(remaining<3){gpuTime+=mid-start;cpuTime+=end-mid;}
                            if(compare!=yuv||(--remaining==0&&gpuTime>=cpuTime))accelerated=false;
                        }else{
                            if(accelerated)accelerated=converter.convert(pixels,yuv.data());
                            if(!accelerated)yuv709(pixels,yuv.data(),w,h,true);
                        }
                    }
                    else ++c->repeats;
                    c->age=t-r.frame->stamp;
                    last=r.frame->serial;
                    c->cost=FrameBus::now()-t;
                    ++c->reads;
                }
            }
            if(!transfer(pipe,yuv.data(),DWORD(yuv.size()),true,500))break;
        }
        DisconnectNamedPipe(pipe);
    }
}
static int start(){
    FrameBus bus;
    GUID channel;
    if(!bus.live()||FAILED(CoCreateGuid(&channel)))return 2;
    const int h=bus.height(),rate=bus.rate();
    if(!FrameBus::width(h))return 3;
    ComPtr<IMFVirtualCamera> cam;
    HRESULT hr=MFCreateVirtualCamera(MFVirtualCameraType_SoftwareCameraSource,
        MFVirtualCameraLifetime_Session,MFVirtualCameraAccess_CurrentUser,L"LazyCue Virtual Camera 3 Alpha MF",
        L"{EFE17B07-E470-4544-9989-49A510D0FF05}",nullptr,0,&cam);
    if(FAILED(hr))return 4;
    if(FAILED(cam->SetGUID(channelKey,channel))||FAILED(cam->SetUINT32(heightKey,h))||
       FAILED(cam->SetUINT32(rateKey,rate)))return 5;
    PSECURITY_DESCRIPTOR acl=nullptr;
    if(!ConvertStringSecurityDescriptorToSecurityDescriptorW(
        L"D:P(A;;GA;;;SY)(A;;GRGW;;;LS)(A;;GA;;;OW)",SDDL_REVISION_1,&acl,nullptr))return 6;
    SECURITY_ATTRIBUTES sa={sizeof(sa),acl,FALSE};
    HANDLE pipe=CreateNamedPipeW(channelName(channel).c_str(),
        PIPE_ACCESS_DUPLEX|FILE_FLAG_OVERLAPPED|FILE_FLAG_FIRST_PIPE_INSTANCE,
        PIPE_TYPE_MESSAGE|PIPE_READMODE_MESSAGE|PIPE_REJECT_REMOTE_CLIENTS,1,65536,16,500,&sa);
    LocalFree(acl);
    if(pipe==INVALID_HANDLE_VALUE)return 7;
    HANDLE stop=CreateEventW(nullptr,TRUE,FALSE,nullptr);
    if(!stop){CloseHandle(pipe);return 8;}
    std::thread writer(serve,pipe,stop,h,bus.data->epoch);
    hr=cam->Start(nullptr);
    if(SUCCEEDED(hr)){
        puts("ready");fflush(stdout);
        getchar(); // EOF on desktop shutdown or parent crash.
        cam->Stop();
    }else fprintf(stderr,"MF 0x%08lX\n",static_cast<unsigned long>(hr));
    SetEvent(stop);
    writer.join();
    cam->Shutdown();
    CloseHandle(stop);CloseHandle(pipe);
    return FAILED(hr)?9:0;
}
int main(){
    if(FAILED(CoInitializeEx(nullptr,COINIT_MULTITHREADED)))return 1;
    if(FAILED(MFStartup(MF_VERSION)))return 1;
    int result=start();
    MFShutdown();
    CoUninitialize();
    return result;
}
