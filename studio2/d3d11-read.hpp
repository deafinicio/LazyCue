#pragma once
#include <d3d11_1.h>
#include <dxgi1_4.h>
#include <wrl/client.h>
#include <stdint.h>
#include <cstring>

// One instance per readback worker. Keep the staging allocation across
// paints. The renderer, monitor and UI thread never wait for Map().
namespace lazycue {
using Microsoft::WRL::ComPtr;
struct Readback {
    ComPtr<ID3D11Device1> device;
    ComPtr<ID3D11DeviceContext> context;
    ComPtr<ID3D11Texture2D> staging;
    UINT width=0, height=0;
    DXGI_FORMAT format=DXGI_FORMAT_UNKNOWN;

    bool open(HANDLE handle) {
        ComPtr<IDXGIFactory4> factory;
        ComPtr<IDXGIAdapter> adapter;
        LUID luid;
        if(FAILED(CreateDXGIFactory1(IID_PPV_ARGS(&factory))) ||
           FAILED(factory->GetSharedResourceAdapterLuid(handle,&luid)) ||
           FAILED(factory->EnumAdapterByLuid(luid,IID_PPV_ARGS(&adapter)))) return false;
        ComPtr<ID3D11Device> base;
        if(FAILED(D3D11CreateDevice(adapter.Get(),D3D_DRIVER_TYPE_UNKNOWN,nullptr,
            D3D11_CREATE_DEVICE_BGRA_SUPPORT,nullptr,0,D3D11_SDK_VERSION,&base,nullptr,&context))) return false;
        return SUCCEEDED(base.As(&device));
    }
    bool read(HANDLE handle,UINT w,UINT h,uint8_t* dst,size_t size) {
        if(!handle||(!device&&!open(handle)))return false;
        ComPtr<ID3D11Texture2D> src;
        if(FAILED(device->OpenSharedResource1(handle,IID_PPV_ARGS(&src))))return false;
        return copy(src.Get(),w,h,dst,size);
    }
    bool copy(ID3D11Texture2D* src,UINT w,UINT h,uint8_t* dst,size_t size){
        D3D11_TEXTURE2D_DESC d={};
        src->GetDesc(&d);
        if(!dst||!w||!h||w>1920||h>1080||size!=size_t(w)*h*4||
           d.Width!=w||d.Height!=h||d.SampleDesc.Count!=1||d.ArraySize!=1||d.MipLevels!=1||
           (d.MiscFlags&D3D11_RESOURCE_MISC_SHARED_KEYEDMUTEX))return false;
        const bool rgba=d.Format==DXGI_FORMAT_R8G8B8A8_UNORM;
        if(!rgba&&d.Format!=DXGI_FORMAT_B8G8R8A8_UNORM)return false;
        if(!staging||width!=w||height!=h||format!=d.Format){
            d.Usage=D3D11_USAGE_STAGING;
            d.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
            d.BindFlags=d.MiscFlags=0;
            staging.Reset();
            if(FAILED(device->CreateTexture2D(&d,nullptr,&staging)))return false;
            width=w;height=h;format=d.Format;
        }
        context->CopyResource(staging.Get(),src);
        D3D11_MAPPED_SUBRESOURCE m={};
        if(FAILED(context->Map(staging.Get(),0,D3D11_MAP_READ,0,&m)))return false;
        for(UINT y=0;y<h;++y,dst+=w*4){
            auto row=static_cast<const uint8_t*>(m.pData)+size_t(y)*m.RowPitch;
            if(!rgba) memcpy(dst,row,w*4);
            else for(UINT x=0;x<w*4;x+=4){
                dst[x]=row[x+2];dst[x+1]=row[x+1];dst[x+2]=row[x];dst[x+3]=row[x+3];
            }
        }
        context->Unmap(staging.Get(),0);
        return true;
    }
};
}
