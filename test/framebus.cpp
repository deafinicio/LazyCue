#include "../studio2/framebus.hpp"
#include <cassert>
#include <thread>
#include <atomic>
#include <cstdio>
int main(){
    FrameBus publisher,a,b;
    auto s=publisher.data;
    assert(s&&a.data&&b.data&&!s->active);
    s->latest=-1;s->epoch=7;s->height=720;s->fps=60000;
    s->heartbeat=GetTickCount64();s->active=1;
    assert(a.period()==166833);
    auto publish=[&](BYTE v){
        FrameBus::Write job(publisher,7,720);
        assert(job.pixels());
        memset(job.pixels(),v,1280*720*4);
        job.commit();
    };
    publish(1);
    std::atomic<int> ready{0};
    std::atomic<bool> done{false};
    auto read=[&](FrameBus& client){
        int count=0;
        do{
            FrameBus::Read lease(client);
            assert(lease.frame);
            if(!count++)++ready;
            const auto p=lease.frame->pixels;
            const auto marker=p[0];
            for(int i=0;i<1280*720*4;i+=1021)assert(p[i]==marker);
            assert(marker&&p[1280*720*4-1]==marker);
        }while(!done);
        assert(count>1);
    };
    std::thread one(read,std::ref(a)),two(read,std::ref(b));
    while(ready<2)Sleep(1);
    for(int i=2;i<150;i++){
        s->heartbeat=GetTickCount64();
        FrameBus::Write job(publisher,7,720);
        if(!job.pixels()){Sleep(1);--i;continue;}
        memset(job.pixels(),i,1280*720*4);
        job.commit();
    }
    done=true;
    one.join();two.join();
    assert(a.index!=b.index);
    assert(!FrameBus::Write(publisher,6,720).pixels());
    s->active=0;
    assert(!FrameBus::Read(a).frame);
    puts("FrameBus concurrent readers, stale writer rejection and stop OK");
}
