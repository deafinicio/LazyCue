// No device or file access in the Frame Server component. Only open the
// random local endpoint supplied by the session-scoped camera activator.
HRESULT SimpleFrameGenerator::CreateFrame(BYTE* pBuf,DWORD len,LONG pitch,ULONG){
    if(!pBuf||m_subType!=MFVideoFormat_NV12||pitch<LONG(m_width)||
       size_t(pitch)*m_height*3/2>len||m_height>1080||m_width>1920)return E_INVALIDARG;
    const DWORD size=m_width*m_height*3/2;
    auto now=MFGetSystemTime();
    if(deadline>now)Sleep(DWORD((deadline-now)/10000));
    if(!deadline||now>deadline+duration)deadline=now;
    deadline+=duration;
    if(!buffer)buffer.reset(new(std::nothrow) BYTE[size]);
    if(!buffer)return E_OUTOFMEMORY;
    if(!pipe){
        pipe.reset(CreateFileW(channelName(channel).c_str(),GENERIC_READ|GENERIC_WRITE,0,nullptr,
            OPEN_EXISTING,FILE_FLAG_OVERLAPPED|SECURITY_SQOS_PRESENT|SECURITY_IDENTIFICATION,nullptr));
        DWORD mode=PIPE_READMODE_MESSAGE;
        if(pipe&&!SetNamedPipeHandleState(pipe.get(),&mode,nullptr,nullptr))pipe.reset();
    }
    BYTE request=1;
    if(!pipe||!transfer(pipe.get(),&request,1,true,100)||!transfer(pipe.get(),buffer.get(),size,false,300)){
        pipe.reset();
        memset(buffer.get(),16,m_width*m_height);
        memset(buffer.get()+m_width*m_height,128,m_width*m_height/2);
    }
    for(UINT row=0;row<m_height*3/2;row++)
        memcpy(pBuf+size_t(row)*pitch,buffer.get()+size_t(row)*m_width,m_width);
    return S_OK;
}
