// One plan per DirectShow stream. All workers finish before the next update.
#include <vector>
#include <string.h>
#include <stdint.h>
#include <math.h>
#if defined(_M_X64)
#include <intrin.h>
#include <tmmintrin.h>
#endif
struct AreaPlan {
    static void bgr(const uint8_t* p,uint8_t* dst,size_t w){
        size_t i=0;
#if defined(_M_X64)
        static const bool supported=[](){int cpu[4];__cpuid(cpu,1);return (cpu[2]&512)!=0;}();
        if(supported){
            const auto mask=_mm_setr_epi8(0,1,2,4,5,6,8,9,10,12,13,14,-1,-1,-1,-1);
            for(;i+4<=w;i+=4){
                auto v=_mm_shuffle_epi8(_mm_loadu_si128((const __m128i*)(p+4*i)),mask);
                memcpy(dst+3*i,&v,12);
            }
        }
#endif
        for(;i<w;++i)memcpy(dst+3*i,p+4*i,3);
    }
    struct Span { size_t first, offset, count; };
    struct Axis {
        std::vector<Span> spans;
        std::vector<unsigned> weights;
        void build(size_t src, size_t dst, double scale) {
            const double pad = (dst - src / scale) / 2;
            spans.assign(dst, Span{0,0,0});
            weights.clear();
            for (size_t i=0; i<dst; ++i) {
                double a=(i-pad)*scale, b=(i+1-pad)*scale;
                if (a<0) a=0;
                if (b>src) b=(double)src;
                if (b<=a || b-a<1e-8) continue;
                const size_t start=(size_t)a, end=(size_t)ceil(b);
                if (scale<=1) {
                    double center=(i+.5-pad)*scale-.5;
                    if(center<0)center=0;
                    if(center>src-1)center=double(src-1);
                    size_t left=size_t(center);
                    unsigned right=unsigned((center-left)*4096+.5);
                    spans[i]=Span{left,weights.size(),size_t(right?2:1)};
                    weights.push_back(4096-right);
                    if(right)weights.push_back(right);
                    continue;
                }
                spans[i]=Span{start,weights.size(),end-start};
                // Quantize cumulative coverage so each span sums to 4096.
                unsigned previous=0;
                for(size_t j=start;j<end;++j) {
                    unsigned next=j+1==end ? 4096 : (unsigned)(((j+1)-a)*4096/(b-a)+0.5);
                    weights.push_back(next-previous);
                    previous=next;
                }
            }
        }
    } x,y;
    size_t sw=0,sh=0,dw=0,dh=0;
    void prepare(size_t w,size_t h,size_t width,size_t height) {
        if(sw==w && sh==h && dw==width && dh==height) return;
        sw=w; sh=h; dw=width; dh=height;
        double sx=(double)w/width, sy=(double)h/height, scale=sx>sy?sx:sy;
        x.build(w,width,scale);
        y.build(h,height,scale);
    }
    template<int N,int Input=N,bool Flip=false>
    void rows(const void* input,void* output,size_t begin,size_t end) const {
        const uint8_t* src=(const uint8_t*)input;
        uint8_t* dst=(uint8_t*)output+begin*dw*N;
        static_assert(Input>=N,"Unexpected source format");
        if(sw==dw && sh==dh) {
            for(size_t r=begin;r<end;++r) {
                const uint8_t* p=src+(Flip?sh-1-r:r)*sw*Input;
                if(Input==N) memcpy(dst,p,dw*N);
                else if(Input==4&&N==3)bgr(p,dst,dw);
                else for(size_t i=0;i<dw;++i) memcpy(dst+i*N,p+i*Input,N);
                dst+=dw*N;
            }
            return;
        }
        for(size_t r=begin;r<end;++r) {
            const Span& v=y.spans[r];
            for(size_t c=0;c<dw;++c,dst+=N) {
                const Span& u=x.spans[c];
                uint32_t sum[N]={};
                for(size_t j=0;j<v.count && u.count;++j) {
                    const uint8_t* p=src+((Flip?sh-1-v.first-j:v.first+j)*sw+u.first)*Input;
                    const unsigned wy=y.weights[v.offset+j];
                    for(size_t k=0;k<u.count;++k,p+=Input) {
                        const unsigned weight=wy*x.weights[u.offset+k];
                        for(int i=0;i<N;++i) sum[i]+=weight*p[i];
                    }
                }
                // 255 * 4096^2 plus rounding fits in uint32_t. Empty spans are black.
                for(int i=0;i<N;++i) dst[i]=(uint8_t)((sum[i]+(1u<<23))>>24);
            }
        }
    }
};

// SDR BT.709 limited range, top-down. Chroma averages cover 2x1 (YUY2)
// or 2x2 (NV12) blocks; callers guarantee even width and height.
inline void yuv709(const uint8_t* bgra,uint8_t* out,int w,int h,bool nv12){
    auto luma=[](const uint8_t* p){return uint8_t(16+((2991*p[2]+10064*p[1]+1016*p[0]+8192)>>14));};
    for(int y=0;y<h;y+=nv12?2:1){
        for(int x=0;x<w;x+=2){
            const int i=y*w+x;
            auto p=bgra+4*i;
            int r=p[2]+p[6],g=p[1]+p[5],b=p[0]+p[4];
            if(nv12){
                auto q=p+4*w;
                r+=q[2]+q[6];g+=q[1]+q[5];b+=q[0]+q[4];
                out[i]=luma(p);out[i+1]=luma(p+4);
                out[i+w]=luma(q);out[i+w+1]=luma(q+4);
            }else{
                out[2*i]=luma(p);out[2*i+2]=luma(p+4);
            }
            const int scale=nv12?65536:32768;
            int u=(128*scale+scale/2-1649*r-5547*g+7196*b)/scale;
            int v=(128*scale+scale/2+7196*r-6536*g-660*b)/scale;
            int pos=nv12?w*h+y/2*w+x:2*i+1;
            out[pos]=uint8_t(u);out[pos+(nv12?1:2)]=uint8_t(v);
        }
    }
}
