#include "../studio2/resize-area.inl"
#include <cassert>
#include <thread>
template<int N> void check() {
    AreaPlan p;
    std::vector<uint8_t> src(1920*1080*N),dst(1280*720*N),parallel(dst.size());
    for(int w:{1280,640}){
        int h=w*9/16;
        p.prepare(1920,1080,w,h);
        for(int line:{1000,1001,1002,1919}){
            std::fill(src.begin(),src.end(),0);
            for(int y=0;y<1080;y++)src[(1920*y+line)*N]=255;
            p.rows<N>(src.data(),dst.data(),0,h);
            std::thread t[4];
            for(int k=0;k<4;k++)t[k]=std::thread([&,k]{p.rows<N>(src.data(),parallel.data(),k*h/4,(k+1)*h/4);});
            for(auto& worker:t)worker.join();
            assert(dst==parallel);
            for(int y=0;y<h;y++){
                int total=0;
                for(int x=0;x<w;x++)total+=dst[(y*w+x)*N];
                assert(total==(w==1280?170:85));
            }
        }
    }
    std::fill(src.begin(),src.end(),127);
    p.prepare(1440,1080,1280,720);
    p.rows<N>(src.data(),dst.data(),0,720);
    for(int i=0;i<1280*720*N;i++){
        int x=(i/N)%1280;
        assert(dst[i]==(x>=160&&x<1120?127:0));
    }
}
int main(){
    check<3>();check<4>();
    AreaPlan p;
    uint8_t src[]={11,22,33,255,44,55,66,255,77,88,99,255,112,124,136,255},out[16]={};
    p.prepare(2,2,2,2);
    p.rows<3,4,true>(src,out,0,2);
    assert(out[0]==77 && out[3]==112 && out[6]==11 && out[11]==66);
    p.rows<4,4,true>(src,out,0,2);
    assert(!memcmp(out,src+8,8) && !memcmp(out+8,src,8));
    p.prepare(2,2,1,1);
    p.rows<3,4,true>(src,out,0,1);
    assert(out[0]==61 && out[1]==72 && out[2]==84);
    uint8_t ramp[]={0,0,0,255,255,255,255,255},up[32];
    p.prepare(2,1,4,2);
    p.rows<4>(ramp,up,0,2);
    assert(up[0]==0&&up[4]==64&&up[8]==191&&up[12]==255);
    uint8_t red[]={0,0,255,255,0,0,255,255,0,0,255,255,0,0,255,255};
    yuv709(red,out,2,2,true);
    assert(out[0]==63&&out[4]==102&&out[5]==240);
    yuv709(red,out,2,2,false);
    assert(out[0]==63&&out[1]==102&&out[2]==63&&out[3]==240);
    memset(red,255,16);
    yuv709(red,out,2,2,true);
    assert(out[0]==235&&out[4]==128&&out[5]==128);
    memset(red,0,16);
    yuv709(red,out,2,2,true);
    assert(out[0]==16&&out[4]==128&&out[5]==128);
    AreaPlan::bgr(src,out,4);
    for(int i=0;i<4;i++)assert(!memcmp(src+4*i,out+3*i,3));
}
