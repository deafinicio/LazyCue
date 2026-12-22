#include "../studio2/d3d11-read.hpp"
#include <cassert>
#include <cstdio>
#include <vector>

int main(){
    using namespace lazycue;
    Readback reader;
    ComPtr<ID3D11Device> base;
    // WARP lets a GPU-less Windows runner exercise the D3D11 staging path.
    assert(SUCCEEDED(D3D11CreateDevice(nullptr,D3D_DRIVER_TYPE_WARP,nullptr,
        D3D11_CREATE_DEVICE_BGRA_SUPPORT,nullptr,0,D3D11_SDK_VERSION,&base,nullptr,&reader.context)));
    assert(SUCCEEDED(base.As(&reader.device)));
    bool sharedTest=false;
    for(UINT w:{639u,1280u,1920u}){
        const UINT h=w*9/16;
        for(bool rgba:{false,true}){
            std::vector<uint8_t> input(w*h*4),out(input.size());
            for(size_t i=0;i<input.size();++i)input[i]=uint8_t(i%251);
            D3D11_TEXTURE2D_DESC d={};
            d.Width=w;d.Height=h;d.ArraySize=d.MipLevels=d.SampleDesc.Count=1;
            d.Format=rgba?DXGI_FORMAT_R8G8B8A8_UNORM:DXGI_FORMAT_B8G8R8A8_UNORM;
            d.Usage=D3D11_USAGE_DEFAULT;d.BindFlags=D3D11_BIND_SHADER_RESOURCE;
            D3D11_SUBRESOURCE_DATA data={input.data(),w*4,0};
            ComPtr<ID3D11Texture2D> src;
            assert(SUCCEEDED(base->CreateTexture2D(&d,&data,&src)));
            assert(!reader.copy(src.Get(),w,h,out.data(),out.size()-1));
            assert(reader.copy(src.Get(),w,h,out.data(),out.size()));
            for(size_t i=0;i<input.size();++i)
                assert(out[i]==input[rgba&&!(i%2)?(i^2):i]);
            // Some WARP versions do not export NT handles. Where available,
            // verify that a second device can import the handle on its LUID.
            if(w==1280&&!rgba){
                d.MiscFlags=D3D11_RESOURCE_MISC_SHARED_NTHANDLE|D3D11_RESOURCE_MISC_SHARED;
                ComPtr<ID3D11Texture2D> external;
                ComPtr<IDXGIResource1> resource;
                HANDLE handle=nullptr;
                if(SUCCEEDED(base->CreateTexture2D(&d,&data,&external))&&
                   SUCCEEDED(external.As(&resource))&&
                   SUCCEEDED(resource->CreateSharedHandle(nullptr,DXGI_SHARED_RESOURCE_READ,nullptr,&handle))){
                    reader.context->Flush();
                    Readback other;
                    std::fill(out.begin(),out.end(),0);
                    assert(other.read(handle,w,h,out.data(),out.size()));
                    assert(out==input);
                    CloseHandle(handle);
                    sharedTest=true;
                }
            }
        }
    }
    puts(sharedTest?"D3D11 shared NT handle read OK":"WARP shared NT handle unavailable");
    puts("D3D11 WARP BGRA/RGBA, pitch, bounds and profile changes OK");
}
