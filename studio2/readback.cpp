#define NAPI_VERSION 8
#include <node_api.h>
#include "d3d11-read.hpp"
#include "framebus.hpp"

static decltype(&napi_get_cb_info) args;
static decltype(&napi_get_value_uint32) number;
static decltype(&napi_get_buffer_info) buffer;
static napi_value readFrame(napi_env env,napi_callback_info info){
    size_t count=4,bytes=0,len=0;
    napi_value argv[4];
    uint32_t width,height;
    void *raw=nullptr,*dst=nullptr;
    if(args(env,info,&count,argv,nullptr,nullptr)!=napi_ok||count!=4||
       buffer(env,argv[0],&raw,&len)!=napi_ok||len!=sizeof(HANDLE)||
       number(env,argv[1],&width)!=napi_ok||number(env,argv[2],&height)!=napi_ok)return nullptr;
    HANDLE handle;
    memcpy(&handle,raw,sizeof(handle));
    static thread_local lazycue::Readback reader;
    uint32_t epoch;
    if(number(env,argv[3],&epoch)==napi_ok){
        static thread_local FrameBus bus;
        if(!epoch||!bus.live()||width!=FrameBus::width(height))return nullptr;
        FrameBus::Write job(bus,epoch,height);
        if(!job.pixels()||!reader.read(handle,width,height,job.pixels(),size_t(width)*height*4))return nullptr;
        job.commit();
        return argv[1];
    }
    if(buffer(env,argv[3],&dst,&bytes)!=napi_ok)return nullptr;
    return reader.read(handle,width,height,(uint8_t*)dst,bytes)?argv[1]:nullptr;
}
NAPI_MODULE_INIT(){
    HMODULE host=GetModuleHandleW(nullptr);
    auto make=(decltype(&napi_create_function))GetProcAddress(host,"napi_create_function");
    args=(decltype(args))GetProcAddress(host,"napi_get_cb_info");
    number=(decltype(number))GetProcAddress(host,"napi_get_value_uint32");
    buffer=(decltype(buffer))GetProcAddress(host,"napi_get_buffer_info");
    napi_value fn;
    if(!make||!args||!number||!buffer)return exports;
    return make(env,"readFrame",NAPI_AUTO_LENGTH,readFrame,nullptr,&fn)==napi_ok?fn:exports;
}
