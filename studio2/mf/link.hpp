#pragma once
#include <windows.h>
#include <objbase.h>
#include <string>

// MF attributes are copied to the media source activator by Frame Server.
inline constexpr GUID channelKey={0xcf317869,0xff9b,0x4069,{0xbd,0xc0,0xc9,0xe6,0x45,0xff,0xec,0x2d}};
inline constexpr GUID rateKey={0x16af8612,0xfb72,0x4bc9,{0x81,0xdb,0x0e,0xe2,0x15,0x87,0x2e,0x39}};
inline constexpr GUID heightKey={0x8cc661ed,0x245f,0x4c17,{0x95,0x72,0x95,0x68,0x7a,0x53,0xa2,0x42}};
inline std::wstring channelName(GUID id){
    wchar_t s[40]={};
    StringFromGUID2(id,s,40);
    return std::wstring(L"\\\\.\\pipe\\LazyCue.MF.")+s;
}
inline bool transfer(HANDLE pipe,void* bytes,DWORD length,bool writing,DWORD timeout){
    OVERLAPPED ov={};
    ov.hEvent=CreateEventW(NULL,TRUE,FALSE,NULL);
    if(!ov.hEvent)return false;
    DWORD count=0;
    BOOL ok=writing?WriteFile(pipe,bytes,length,&count,&ov):ReadFile(pipe,bytes,length,&count,&ov);
    if(!ok&&GetLastError()==ERROR_IO_PENDING){
        if(WaitForSingleObject(ov.hEvent,timeout)!=WAIT_OBJECT_0)CancelIoEx(pipe,&ov);
        ok=GetOverlappedResult(pipe,&ov,&count,TRUE);
    }
    CloseHandle(ov.hEvent);
    return ok&&count==length;
}
