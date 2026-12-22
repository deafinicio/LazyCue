#pragma once
#include <d3d11.h>
#include <d3dcompiler.h>
#include <wrl/client.h>
#include <cstring>
#pragma comment(lib,"d3d11.lib")
#pragma comment(lib,"d3dcompiler.lib")

// Optional per-session acceleration. Compare the whole first result with
// the reference and keep the GPU path only when the round trip is faster.
namespace lazycue {
using Microsoft::WRL::ComPtr;
struct Converter {
    ComPtr<ID3D11Device> device;
    ComPtr<ID3D11DeviceContext> context;
    ComPtr<ID3D11Buffer> source,output,stage;
    ComPtr<ID3D11ShaderResourceView> srv;
    ComPtr<ID3D11UnorderedAccessView> uav;
    ComPtr<ID3D11ComputeShader> shader;
    UINT width=0,height=0;
    bool open(UINT w,UINT h,D3D_DRIVER_TYPE type=D3D_DRIVER_TYPE_HARDWARE){
        if(!((w==1280&&h==720)||(w==1920&&h==1080)))return false;
        width=w;height=h;
        if(FAILED(D3D11CreateDevice(nullptr,type,nullptr,0,nullptr,0,D3D11_SDK_VERSION,
            &device,nullptr,&context)))return false;
        static const char code[]=R"(
Buffer<uint> src : register(t0);
RWBuffer<uint> dst : register(u0);
int3 rgb(uint p){return int3((p>>16)&255,(p>>8)&255,p&255);}
uint y(int3 p){return 16+((2991*p.x+10064*p.y+1016*p.z+8192)>>14);}
uint uv(int3 p){
    uint a=(128*65536+32768-1649*p.x-5547*p.y+7196*p.z)/65536;
    uint b=(128*65536+32768+7196*p.x-6536*p.y-660*p.z)/65536;
    return a|(b<<8);
}
[numthreads(8,8,1)]
void main(uint3 pos:SV_DispatchThreadID){
    uint w=WIDTH,h=HEIGHT;
    if(pos.x*4>=w||pos.y*2>=h)return;
    uint i=pos.y*2*w+pos.x*4;
    int3 a=rgb(src[i]),b=rgb(src[i+1]),c=rgb(src[i+2]),d=rgb(src[i+3]);
    int3 e=rgb(src[i+w]),f=rgb(src[i+w+1]),g=rgb(src[i+w+2]),j=rgb(src[i+w+3]);
    dst[i/4]=y(a)|(y(b)<<8)|(y(c)<<16)|(y(d)<<24);
    dst[(i+w)/4]=y(e)|(y(f)<<8)|(y(g)<<16)|(y(j)<<24);
    dst[(w*h+pos.y*w)/4+pos.x]=uv(a+b+e+f)|(uv(c+d+g+j)<<16);
})";
        D3D_SHADER_MACRO constants[]={{"WIDTH",w==1280?"1280":"1920"},{"HEIGHT",h==720?"720":"1080"},{nullptr,nullptr}};
        ComPtr<ID3DBlob> binary;
        if(FAILED(D3DCompile(code,sizeof(code)-1,nullptr,constants,nullptr,"main","cs_5_0",0,0,&binary,nullptr))||
           FAILED(device->CreateComputeShader(binary->GetBufferPointer(),binary->GetBufferSize(),nullptr,&shader)))return false;
        D3D11_BUFFER_DESC b={};
        b.ByteWidth=w*h*4;b.BindFlags=D3D11_BIND_SHADER_RESOURCE;
        if(FAILED(device->CreateBuffer(&b,nullptr,&source)))return false;
        D3D11_SHADER_RESOURCE_VIEW_DESC view={};
        view.Format=DXGI_FORMAT_R32_UINT;view.ViewDimension=D3D11_SRV_DIMENSION_BUFFER;
        view.Buffer.NumElements=w*h;
        if(FAILED(device->CreateShaderResourceView(source.Get(),&view,&srv)))return false;
        b.ByteWidth=w*h*3/2;b.BindFlags=D3D11_BIND_UNORDERED_ACCESS;
        if(FAILED(device->CreateBuffer(&b,nullptr,&output)))return false;
        D3D11_UNORDERED_ACCESS_VIEW_DESC result={};
        result.Format=DXGI_FORMAT_R32_UINT;result.ViewDimension=D3D11_UAV_DIMENSION_BUFFER;
        result.Buffer.NumElements=b.ByteWidth/4;
        if(FAILED(device->CreateUnorderedAccessView(output.Get(),&result,&uav)))return false;
        b.Usage=D3D11_USAGE_STAGING;b.BindFlags=0;b.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
        if(FAILED(device->CreateBuffer(&b,nullptr,&stage)))return false;
        context->CSSetShader(shader.Get(),nullptr,0);
        context->CSSetShaderResources(0,1,srv.GetAddressOf());
        context->CSSetUnorderedAccessViews(0,1,uav.GetAddressOf(),nullptr);
        return true;
    }
    bool convert(const BYTE* pixels,BYTE* nv12){
        context->UpdateSubresource(source.Get(),0,nullptr,pixels,0,0);
        context->Dispatch((width+31)/32,(height+15)/16,1);
        context->CopyResource(stage.Get(),output.Get());
        D3D11_MAPPED_SUBRESOURCE m={};
        if(FAILED(context->Map(stage.Get(),0,D3D11_MAP_READ,0,&m)))return false;
        memcpy(nv12,m.pData,size_t(width)*height*3/2);
        context->Unmap(stage.Get(),0);
        return true;
    }
};
}
