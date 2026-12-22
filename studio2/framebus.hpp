#pragma once
#include <windows.h>
#include <stdint.h>
#include <string.h>
#include <wchar.h>

// Versioned layout. A pin protects one client, never a whole slot.
// Each client holds its own recoverable mutex while using the frame.
struct FrameBus {
    enum { capacity=16 };
    struct Slot {
        LONG height;
        LONG64 serial, stamp;
        BYTE pixels[1920*1080*4];
    };
    struct Client {
        volatile LONG pin, id, width, height, interval, requested, format;
        volatile LONG64 seen, reads, repeats, missed, black, age, jitter, cost, previous;
    };
    struct State {
        volatile LONG active, fps, height, latest, epoch, nextId, phase, yuv;
        volatile LONG64 heartbeat, reader, reads, repeats, missed, serial;
        volatile LONG clientWidth, clientHeight, interval;
        Client clients[capacity];
        Slot slots[3];
    };
    HANDLE mapping=nullptr, writer=nullptr, locks[capacity]={};
    State* data=nullptr;
    int index=-1, id=0, coldRate=30, coldHeight=1080;
    static bool validRate(int r){return r==25||r==30||r==50||r==60||r==30000||r==60000;}
    static int width(int h){return h==1080?1920:h==720?1280:0;}
    static LONG64 now(){
        LARGE_INTEGER ticks,hz;
        QueryPerformanceCounter(&ticks);
        QueryPerformanceFrequency(&hz);
        return ticks.QuadPart/hz.QuadPart*10000000+(ticks.QuadPart%hz.QuadPart)*10000000/hz.QuadPart;
    }
    void preferences(){
        wchar_t path[1024];
        DWORD n=ExpandEnvironmentStringsW(L"%LOCALAPPDATA%\\LazyCueStudio3Alpha\\Data\\video-profile.txt",path,1024);
        if(!n||n>1024)return;
        HANDLE f=CreateFileW(path,GENERIC_READ,FILE_SHARE_READ|FILE_SHARE_DELETE,NULL,OPEN_EXISTING,0,NULL);
        if(f==INVALID_HANDLE_VALUE)return;
        char b[32]={};DWORD size=0;
        bool ok=ReadFile(f,b,31,&size,NULL)!=FALSE;
        CloseHandle(f);
        if(!ok||size<6||size>=31)return;
        int h=!strncmp(b,"720p",4)?720:!strncmp(b,"1080p",5)?1080:0;
        if(!h)return;
        const char* r=b+(h==720?4:5);
        int rate=!strcmp(r,"29.97")?30000:!strcmp(r,"59.94")?60000:
            !strcmp(r,"25")?25:!strcmp(r,"30")?30:!strcmp(r,"50")?50:!strcmp(r,"60")?60:0;
        if(rate){coldRate=rate;coldHeight=h;}
    }
    FrameBus(){
        mapping=CreateFileMappingW(INVALID_HANDLE_VALUE,NULL,PAGE_READWRITE,0,sizeof(State),L"Local\\LazyCue.FrameBus.v3");
        writer=CreateMutexW(NULL,FALSE,L"Local\\LazyCue.FrameBus.v3.write");
        if(!mapping||!writer)return;
        wchar_t name[]=L"Local\\LazyCue.FrameBus.v3.reader.A";
        for(int i=0;i<capacity;i++){
            name[_countof(name)-2]=wchar_t(L'A'+i);
            if(!(locks[i]=CreateMutexW(NULL,FALSE,name)))return;
        }
        data=(State*)MapViewOfFile(mapping,FILE_MAP_ALL_ACCESS,0,0,sizeof(State));
        preferences();
    }
    FrameBus(const FrameBus&)=delete;
    ~FrameBus(){
        if(data)UnmapViewOfFile(data);
        for(HANDLE h:locks)if(h)CloseHandle(h);
        if(writer)CloseHandle(writer);
        if(mapping)CloseHandle(mapping);
    }
    static bool take(HANDLE h){
        DWORD status=WaitForSingleObject(h,0);
        return status==WAIT_OBJECT_0||status==WAIT_ABANDONED;
    }
    bool live() const {
        return data&&data->active&&LONG64(GetTickCount64())-data->heartbeat<2000;
    }
    int rate() const {
        int r=live()?data->fps:coldRate;
        return validRate(r)?r:30;
    }
    static LONG64 units(int rate){return rate>=30000?10010000000LL:10000000LL;}
    LONG period() const {int r=rate();return LONG((units(r)+r/2)/r);}
    int height() const {return live()?data->height:coldHeight;}

    struct Write {
        FrameBus& bus;
        int slot=-1;
        bool locked=false;
        Write(FrameBus& b,LONG epoch,int h):bus(b){
            auto s=b.data;
            if(!s||!(locked=take(b.writer))||!s->active||epoch!=s->epoch||h!=s->height||!width(h))return;
            int current=s->latest;
            if(current<0||current>2)current=2;
            for(int offset=1;offset<=2;++offset){
                int i=(current+offset)%3;
                bool busy=false;
                for(int j=0;j<capacity;++j){
                    auto& c=s->clients[j];
                    if(c.pin!=i+1)continue;
                    if(!take(b.locks[j])){busy=true;break;}
                    InterlockedExchange(&c.pin,0); // abandoned owner
                    ReleaseMutex(b.locks[j]);
                }
                if(!busy){slot=i;break;}
            }
        }
        ~Write(){if(locked)ReleaseMutex(bus.writer);}
        BYTE* pixels(){return slot<0?nullptr:bus.data->slots[slot].pixels;}
        void commit(){
            auto s=bus.data;
            auto& frame=s->slots[slot];
            frame.height=s->height;
            frame.stamp=now();
            frame.serial=InterlockedIncrement64(&s->serial);
            InterlockedExchange(&s->latest,slot);
        }
    };
    Client* claim(){
        const LONG64 tick=GetTickCount64();
        if(index>=0&&take(locks[index])){
            auto& c=data->clients[index];
            if(c.id==id){c.seen=tick;return &c;}
            ReleaseMutex(locks[index]);
        }
        for(int i=0;i<capacity;++i){
            if(!take(locks[i]))continue;
            auto& c=data->clients[i];
            if(!c.id||tick-c.seen>2500){
                ZeroMemory(&c,sizeof(c));
                index=i;
                c.id=id=InterlockedIncrement(&data->nextId);
                c.seen=tick;
                return &c;
            }
            ReleaseMutex(locks[i]);
        }
        return nullptr;
    }
    struct Read {
        FrameBus& bus;
        Client* client=nullptr;
        Slot* frame=nullptr;
        explicit Read(FrameBus& b):bus(b){
            if(!b.live()||!(client=b.claim()))return;
            auto s=b.data;
            for(int n=0;n<8;++n){
                int i=s->latest;
                if(i<0||i>2)break;
                InterlockedExchange(&client->pin,i+1);
                if(s->latest==i&&s->active&&width(s->slots[i].height)){
                    frame=&s->slots[i];break;
                }
            }
        }
        ~Read(){
            if(!client)return;
            InterlockedExchange(&client->pin,0);
            ReleaseMutex(bus.locks[bus.index]);
        }
    };
};
