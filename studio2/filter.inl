    FrameBus bus;
    AreaPlan areaPlan;
    struct Clock {
        HANDLE timer=CreateWaitableTimerExW(NULL,NULL,2,TIMER_ALL_ACCESS);
        LARGE_INTEGER frequency;
        LONGLONG base=0, deadline=0;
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
        LONGLONG wait(LONGLONG period,LONGLONG& missed) {
            LONGLONG t=now();
            if(!deadline) base=deadline=t;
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
            deadline+=period;
            return stamp;
        }
    } pace;
    LONGLONG previousSerial=0;

    HRESULT FillBuffer(IMediaSample *sample) override {
        auto& bmi=((VIDEOINFO*)m_mt.Format())->bmiHeader;
        const int w=bmi.biWidth,h=bmi.biHeight,n=bmi.biBitCount/8;
        if(w<=0||h<=0||w>3840||h>2160||(n!=3&&n!=4)||(w*n)%4 ||
           sample->GetSize()<w*h*n) return E_INVALIDARG;
        BYTE* dst=nullptr;
        HRESULT hr=sample->GetPointer(&dst);
        if(FAILED(hr)) return hr;
        const LONGLONG target=10000000/bus.fps();
        const LONGLONG period=m_avgTimePerFrame>target && m_avgTimePerFrame<=10000000
            ?m_avgTimePerFrame:target;
        LONGLONG missed;
        REFERENCE_TIME start=pace.wait(period,missed),end=start+period;
        LONGLONG frame=m_llFrame++,next=frame+1;
        if(FAILED(hr=sample->SetActualDataLength(w*h*n))) return hr;
        if(FAILED(hr=sample->SetTime(&start,&end))) return hr;
        if(FAILED(hr=sample->SetMediaTime(&frame,&next))) return hr;
        sample->SetSyncPoint(TRUE);
        auto s=bus.data;
        if(bus.live()) {
            InterlockedExchange64(&s->reader,GetTickCount64());
            s->clientWidth=w; s->clientHeight=h; s->interval=LONG(period);
            if(missed>0) InterlockedExchangeAdd64(&s->missed,missed);
            for(int attempt=0;attempt<3;attempt++) {
                int i=s->latest;
                if(i<0||i>2||!bus.lock(i)) continue;
                auto& slot=s->slots[i];
                const int sh=slot.height,sw=FrameBus::width(sh);
                if(i!=s->latest||!sw||!s->active) {
                    ReleaseMutex(bus.locks[i]);
                    continue;
                }
                areaPlan.prepare(sw,sh,w,h);
                ProcessJob job={};
                job.Type=n==4?ProcessJob::JOB_BGRA_RESIZE_LINEAR:ProcessJob::JOB_BGR_RESIZE_LINEAR;
                job.BufIn=slot.pixels; job.BufOut=dst; job.Plan=&areaPlan;
                job.Width=w; job.RowEnd=h;
                m_ProcessWorkers.StartNewJob(job);
                if(previousSerial==slot.serial) InterlockedIncrement64(&s->repeats);
                previousSerial=slot.serial;
                ReleaseMutex(bus.locks[i]);
                InterlockedIncrement64(&s->reads);
                return S_OK;
            }
        }
        ZeroMemory(dst,w*h*n);
        return S_OK;
    }
