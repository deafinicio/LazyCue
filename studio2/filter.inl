    FrameBus bus;
    AreaPlan areaPlan;
    std::vector<BYTE> scaled;
    const bool allowYuv=bus.live()&&bus.data->yuv;
    static constexpr DWORD nv=0x3231564e, yuy=0x32595559;
    static DWORD imageSize(const BITMAPINFOHEADER& b){
        if(b.biCompression==nv)return b.biWidth*b.biHeight*3/2;
        if(b.biCompression==yuy)return b.biWidth*b.biHeight*2;
        return DIBSIZE(b);
    }
    struct Clock {
        HANDLE timer=CreateWaitableTimerExW(NULL,NULL,2,TIMER_ALL_ACCESS);
        LARGE_INTEGER frequency;
        LONGLONG base=0, deadline=0, remainder=0, adjust=0;
        Clock() {
            QueryPerformanceFrequency(&frequency);
            if(!timer) timer=CreateWaitableTimerW(NULL,FALSE,NULL);
        }
        ~Clock() { if(timer) CloseHandle(timer); }
        LONGLONG now() const {
            LARGE_INTEGER ticks;
            QueryPerformanceCounter(&ticks);
            return ticks.QuadPart/frequency.QuadPart*10000000 +
                (ticks.QuadPart%frequency.QuadPart)*10000000/frequency.QuadPart;
        }
        LONGLONG wait(LONGLONG& period,LONGLONG& missed,int rate) {
            LONGLONG t=now();
            if(!deadline){base=deadline=t;remainder=adjust=0;}
            if(rate){
                remainder+=FrameBus::units(rate);
                period=remainder/rate;
                remainder%=rate;
            }else remainder=0;
            if(t<deadline) {
                LARGE_INTEGER due;
                due.QuadPart=t-deadline;
                if(timer && SetWaitableTimer(timer,&due,0,NULL,NULL,FALSE))
                    WaitForSingleObject(timer,INFINITE);
                else Sleep(DWORD((deadline-t+9999)/10000));
                t=now();
            }
            missed=(t-deadline)/period;
            // Rebase after a stall. Do not deliver a burst of outdated samples.
            if(t-deadline>period/2) deadline=t;
            LONGLONG stamp=deadline-base;
            deadline+=period+adjust;adjust=0;
            return stamp;
        }
    } pace;
    LONGLONG previousSerial=0;

    HRESULT FillBuffer(IMediaSample *sample) override {
        auto& bmi=((VIDEOINFO*)m_mt.Format())->bmiHeader;
        const int w=bmi.biWidth,h=bmi.biHeight,n=bmi.biBitCount/8;
        const bool nv12=bmi.biCompression==nv,yuv=nv12||bmi.biCompression==yuy;
        if(w<=0||h<=0||w>3840||h>2160)return E_INVALIDARG;
        if(yuv?((w|h)&1):((n!=3&&n!=4)||(w*n)%4))return E_INVALIDARG;
        const LONG bytes=LONG(imageSize(bmi));
        if(sample->GetSize()<bytes)return E_INVALIDARG;
        BYTE* dst=nullptr;
        HRESULT hr=sample->GetPointer(&dst);
        if(FAILED(hr))return hr;
        const LONGLONG target=bus.period();
        LONGLONG period=m_avgTimePerFrame>target+1&&m_avgTimePerFrame<=10000000?m_avgTimePerFrame:target;
        LONGLONG missed;
        REFERENCE_TIME start=pace.wait(period,missed,period==target?bus.rate():0),end=start+period;
        LONGLONG frame=m_llFrame++,next=frame+1;
        if(FAILED(hr=sample->SetActualDataLength(bytes)))return hr;
        if(FAILED(hr=sample->SetTime(&start,&end)))return hr;
        if(FAILED(hr=sample->SetMediaTime(&frame,&next)))return hr;
        sample->SetSyncPoint(TRUE);
        auto s=bus.data;
        FrameBus::Read read(bus);
        auto c=read.client;
        auto slot=read.frame;
        const LONG64 t=FrameBus::now();
        if(c){
            InterlockedExchange64(&s->reader,GetTickCount64());
            c->width=s->clientWidth=w;c->height=s->clientHeight=h;c->interval=s->interval=LONG(period);
            c->format=bmi.biBitCount;
            c->requested=LONG(m_avgTimePerFrame);
            c->missed+=missed;
            if(missed>0)InterlockedExchangeAdd64(&s->missed,missed);
            const LONG64 delta=c->previous?t-c->previous-period:0;
            c->jitter=delta<0?-delta:delta;
            c->previous=t;
        }
        if(!slot){
            if(c)c->black++;
            if(nv12){memset(dst,16,w*h);memset(dst+w*h,128,w*h/2);}
            else if(yuv){for(int k=0;k<bytes;k+=2){dst[k]=16;dst[k+1]=128;}}
            else ZeroMemory(dst,bytes);
            return S_OK;
        }
        const int sh=slot->height,sw=FrameBus::width(sh);
        c->age=t-slot->stamp;
        if(previousSerial==slot->serial){
            ++c->repeats;InterlockedIncrement64(&s->repeats);
        }else if(s->phase&&c->age>0&&c->age<period&&period<=target+1){
            // Bound the optional phase servo to 0.25 ms per fresh sample.
            // Read a third of a period after publication. A 2 ms goal sits on the
            // edge: ordinary publish jitter turns it into repeats and skips.
            LONG64 error=target/3-c->age;
            if(error<-period/2)error+=period;
            pace.adjust=error>2500?2500:error<-2500?-2500:error;
        }
        previousSerial=slot->serial;
        const BYTE* pixels=slot->pixels;
        if(!yuv||sw!=w||sh!=h){
            areaPlan.prepare(sw,sh,w,h);
            if(yuv)scaled.resize(size_t(w)*h*4);
            ProcessJob job={};
            job.Type=yuv?ProcessJob::JOB_TOP:n==4?ProcessJob::JOB_BGRA_RESIZE_LINEAR:ProcessJob::JOB_BGR_RESIZE_LINEAR;
            job.BufIn=pixels;job.BufOut=yuv?scaled.data():dst;job.Plan=&areaPlan;
            job.Width=w;job.RowEnd=h;
            m_ProcessWorkers.StartNewJob(job);
            if(yuv)pixels=scaled.data();
        }
        if(yuv)yuv709(pixels,dst,w,h,nv12);
        c->cost=FrameBus::now()-t;
        c->reads++;
        InterlockedIncrement64(&s->reads);
        return S_OK;
    }
