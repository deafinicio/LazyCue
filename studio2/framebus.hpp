#pragma once
#include <windows.h>
#include <stdint.h>

// One publisher, independent readers in the same Windows session. Only publish
// a slot after the whole BGRA frame is in place. Never queue behind a reader.
struct FrameBus {
    struct Slot {
        LONG height;
        LONG64 serial;
        BYTE pixels[1920*1080*4];
    };
    struct State {
        volatile LONG active, fps, height, latest;
        volatile LONG64 heartbeat, reader, reads, repeats, missed;
        volatile LONG clientWidth, clientHeight, interval;
        Slot slots[3];
    };
    HANDLE mapping = NULL, locks[3] = {};
    State* data = nullptr;
    FrameBus() {
        mapping=CreateFileMappingW(INVALID_HANDLE_VALUE,NULL,PAGE_READWRITE,0,sizeof(State),L"Local\\LazyCue.FrameBus.v1");
        if (!mapping) return;
        wchar_t name[]=L"Local\\LazyCue.FrameBus.v1.0";
        for (int i=0;i<3;i++) {
            name[_countof(name)-2]=L'0'+i;
            if (!(locks[i]=CreateMutexW(NULL,FALSE,name))) return;
        }
        data=(State*)MapViewOfFile(mapping,FILE_MAP_ALL_ACCESS,0,0,sizeof(State));
    }
    FrameBus(const FrameBus&)=delete;
    ~FrameBus() {
        if (data) UnmapViewOfFile(data);
        for (HANDLE h:locks) if(h) CloseHandle(h);
        if(mapping) CloseHandle(mapping);
    }
    bool lock(int i) {
        DWORD status=WaitForSingleObject(locks[i],0);
        return status==WAIT_OBJECT_0 || status==WAIT_ABANDONED;
    }
    bool live() const {
        return data && data->active && GetTickCount64()-data->heartbeat<1500;
    }
    int fps() const {
        LONG f=live()?data->fps:30;
        return f==25||f==50||f==60?f:30;
    }
    static int width(int h) { return h==1080?1920:h==720?1280:0; }
};
