// Resolve the stable Node-API from the running Electron executable. This
// avoids a node.exe import or a dependency on a specific Electron ABI.
#define NAPI_VERSION 8
#include <node_api.h>
#include <cstdio>
#include "framebus.hpp"

static FrameBus* bus;
static int height;
static LONG64 serial;
static decltype(&napi_get_cb_info) args;
static decltype(&napi_get_value_int32) integer;
static decltype(&napi_get_buffer_info) buffer;
static decltype(&napi_create_string_utf8) stringValue;

static void stop() {
    if (bus && bus->data) InterlockedExchange(&bus->data->active,0);
    delete bus;
    bus=nullptr;
}

static bool publish(const void* src,size_t size) {
    if (!src || size!=size_t(FrameBus::width(height))*height*4) return false;
    auto s=bus->data;
    int current=s->latest;
    if(current<0 || current>2) current=2;
    for(int offset=1;offset<=2;offset++) {
        int i=(current+offset)%3;
        if(!bus->lock(i)) continue;
        auto& slot=s->slots[i];
        memcpy(slot.pixels,src,size);
        slot.height=height;
        slot.serial=++serial;
        ReleaseMutex(bus->locks[i]);
        InterlockedExchange(&s->latest,i);
        return true;
    }
    return false;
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
           !FrameBus::width(h) || !(fps==25 || fps==30 || fps==50 || fps==60)) return nullptr;
        stop();
        bus=new FrameBus();
        auto s=bus->data;
        if(!s) { stop(); return nullptr; }
        InterlockedExchange(&s->active,0);
        height=h;
        s->height=h; s->fps=fps; s->latest=-1;
        s->reads=s->repeats=s->missed=s->reader=0;
        InterlockedExchange64(&s->heartbeat,GetTickCount64());
        InterlockedExchange(&s->active,1);
    }
    if(!bus) return nullptr;
    auto s=bus->data;
    if(op==2) {
        void* src=nullptr;
        size_t size=0;
        if(count!=2 || buffer(env,argv[1],&src,&size)!=napi_ok || !publish(src,size)) return nullptr;
        return argv[0];
    }
    const LONG64 now=GetTickCount64();
    InterlockedExchange64(&s->heartbeat,now);
    const LONG64 reader=s->reader;
    char status[192];
    snprintf(status,sizeof(status),"[%d,%lld,%lld,%lld,%ld,%ld,%ld]",
        int(reader && now-reader<300),s->reads,s->repeats,s->missed,
        s->clientWidth,s->clientHeight,s->interval);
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
