#include "../studio2/mf/compute.hpp"
#include "../studio2/resize-area.inl"
#include <cassert>
#include <cstdio>
int main(){
    for(int w:{1280,1920}){
        int h=w*9/16;
        lazycue::Converter gpu;
        assert(gpu.open(w,h,D3D_DRIVER_TYPE_WARP));
        std::vector<BYTE> input(w*h*4),reference(w*h*3/2),result(reference.size());
        for(int n=1;n<=5;n++){
            for(size_t i=0;i<input.size();i++)input[i]=BYTE(i*n+i/301+n*94);
            yuv709(input.data(),reference.data(),w,h,true);
            assert(gpu.convert(input.data(),result.data()));
            assert(result==reference);
        }
    }
    puts("D3D11 compute NV12 vs CPU BT.709 byte equality OK");
}
