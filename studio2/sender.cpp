// Resolve the stable Node-API from the running Electron executable. This
// avoids a node.exe import or a dependency on a specific Electron ABI.
#define NAPI_VERSION 8
#include <node_api.h>
#include <cstdio>
#include "framebus.hpp"

static FrameBus* bus;
static int height;
static LONG generation=LONG(GetTickCount64()&0x3fffffff);
static HANDLE shutdownEvent,worker;
static DWORD WINAPI heartbeat(void*) {
    while(WaitForSingleObject(shutdownEvent,100)==WAIT_TIMEOUT)
        InterlockedExchange64(&bus->data->heartbeat,GetTickCount64());
    return 0;
}
static decltype(&napi_get_cb_info) args;
static decltype(&napi_get_value_int32) integer;
static decltype(&napi_get_buffer_info) buffer;
static decltype(&napi_create_string_utf8) stringValue;

static void stop() {
    if(worker){
        SetEvent(shutdownEvent);
        WaitForSingleObject(worker,INFINITE);
        CloseHandle(worker);worker=nullptr;
    }
    if(shutdownEvent){CloseHandle(shutdownEvent);shutdownEvent=nullptr;}
    if(bus&&bus->data){
        WaitForSingleObject(bus->writer,INFINITE);
        InterlockedExchange(&bus->data->active,0);
        ReleaseMutex(bus->writer);
    }
    delete bus;
    bus=nullptr;
}

static bool publish(const void* src,size_t size) {
    if(!src||size!=size_t(FrameBus::width(height))*height*4)return false;
    FrameBus::Write write(*bus,bus->data->epoch,height);
    if(!write.pixels())return false;
    memcpy(write.pixels(),src,size);
    write.commit();
    return true;
}

static napi_value dispatch(napi_env env,napi_callback_info info) {
    napi_value argv[3],result;
    size_t count=3;
    int32_t op;
    if(args(env,info,&count,argv,nullptr,nullptr)!=napi_ok || count<1 ||
       integer(env,argv[0],&op)!=napi_ok) return nullptr;
    if(op==0) { stop(); return nullptr; }
    if(op==1) {
        int32_t fps,h;
        if(count!=3 || integer(env,argv[1],&fps)!=napi_ok || integer(env,argv[2],&h)!=napi_ok ||
           !FrameBus::width(h) || !FrameBus::validRate(fps)) return nullptr;
        stop();
        bus=new FrameBus();
        auto s=bus->data;
        if(!s) { stop(); return nullptr; }
        InterlockedExchange(&s->active,0);
        WaitForSingleObject(bus->writer,INFINITE);
        height=h;
        s->phase=s->yuv=0;
        s->epoch=++generation;
        if(!s->epoch)s->epoch=1;
        s->height=h; s->fps=fps; s->latest=-1;
        s->reads=s->repeats=s->missed=s->reader=0;
        InterlockedExchange64(&s->heartbeat,GetTickCount64());
        InterlockedExchange(&s->active,1);
        ReleaseMutex(bus->writer);
        shutdownEvent=CreateEventW(nullptr,TRUE,FALSE,nullptr);
        if(shutdownEvent)worker=CreateThread(nullptr,0,heartbeat,nullptr,0,nullptr);
        if(!worker){stop();return nullptr;}
    }
    if(!bus) return nullptr;
    auto s=bus->data;
    if(op==4){
        int32_t flags;
        if(count!=2||integer(env,argv[1],&flags)!=napi_ok)return nullptr;
        s->phase=flags&1;s->yuv=flags&2;
        return argv[0];
    }
    if(op==2) {
        void* src=nullptr;
        size_t size=0;
        if(count!=2 || buffer(env,argv[1],&src,&size)!=napi_ok || !publish(src,size)) return nullptr;
        return argv[0];
    }
    const LONG64 now=GetTickCount64();
    InterlockedExchange64(&s->heartbeat,now);
    const LONG64 reader=s->reader;
    char status[8192];
    int n=snprintf(status,sizeof(status),"[%d,%lld,%lld,%lld,%ld,%ld,%ld,%ld,[",
        int(reader&&now-reader<400),s->reads,s->repeats,s->missed,
        s->clientWidth,s->clientHeight,s->interval,s->epoch);
    bool first=true;
    for(auto& c:s->clients){
        if(!c.id||now-c.seen>1100)continue;
        n+=snprintf(status+n,sizeof(status)-n,"%s[%ld,%ld,%ld,%ld,%ld,%lld,%lld,%lld,%lld,%lld,%lld,%lld,%ld]",
            first?"":",",c.id,c.width,c.height,c.interval,c.requested,c.reads,c.repeats,c.missed,c.black,
            c.age,c.jitter,c.cost,c.format);
        first=false;
    }
    snprintf(status+n,sizeof(status)-n,"]]");
    return stringValue(env,status,NAPI_AUTO_LENGTH,&result)==napi_ok?result:nullptr;
}

NAPI_MODULE_INIT() {
    HMODULE host=GetModuleHandleW(NULL);
    auto make=(decltype(&napi_create_function))GetProcAddress(host,"napi_create_function");
    args=(decltype(args))GetProcAddress(host,"napi_get_cb_info");
    integer=(decltype(integer))GetProcAddress(host,"napi_get_value_int32");
    buffer=(decltype(buffer))GetProcAddress(host,"napi_get_buffer_info");
    stringValue=(decltype(stringValue))GetProcAddress(host,"napi_create_string_utf8");
    napi_value fn;
    if(!make||!args||!integer||!buffer||!stringValue) return exports;
    return make(env,"publisher",NAPI_AUTO_LENGTH,dispatch,nullptr,&fn)==napi_ok?fn:exports;
}
