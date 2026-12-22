// One plan per DirectShow stream. All workers finish before the next update.
#include <vector>
#include <string.h>
#include <stdint.h>
#include <math.h>
struct AreaPlan {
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
                    spans[i]=Span{start,weights.size(),1};
                    weights.push_back(4096);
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
