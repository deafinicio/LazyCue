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
int main(){check<3>();check<4>();}
