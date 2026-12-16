using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

class Studio : Form {
    readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    readonly string data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"OverlayStudio","Data");
    readonly Color ink=Color.FromArgb(240,244,250), muted=Color.FromArgb(173,187,205), lime=Color.FromArgb(176,239,116);
    readonly Label status=new Label(), info=new Label();
    readonly Button start=new Button(), stop=new Button(), restart=new Button(), open=new Button(), copy=new Button(), code=new Button(), obs=new Button();
    readonly ComboBox ips=new ComboBox();
    readonly NumericUpDown port=new NumericUpDown();
    Process child;
    string token, overlay, address;
    bool busy, quitting, smoke;
    int result=1;

    [STAThread] static int Main(string[] args){
        bool first;using(var gate=new Mutex(true,@"Local\OverlayStudioManager",out first)){
            if(!first){MessageBox.Show("Вікно налаштувань уже відкрите.");return 1;}
            Application.EnableVisualStyles();
            var app=new Studio(args.Contains("--smoke"));
            Application.Run(app);
            return app.smoke?app.result:0;
        }
    }
    void Place(Control c,int x,int y,int width,int height){
        c.SetBounds(x,y,width,height);
        Controls.Add(c);
    }
    void Caption(Label label,string value,int y,float size,bool bold){
        label.Text=value;
        label.AutoSize=false;
        label.ForeColor=bold?ink:muted;
        label.Font=new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular);
        Place(label,28,y,616,34);
    }
    void ActionButton(Button b,string title,int x,int y,int width,Action action,bool primary=false){
        b.Text=title;b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=0;
        b.BackColor=primary?lime:Color.FromArgb(47,57,71);
        b.ForeColor=primary?Color.FromArgb(16,22,28):ink;
        b.Click+=(s,e)=>action();Place(b,x,y,width,42);
    }
    void CopyText(string value){
        try{ Clipboard.SetText(value);info.Text="Скопійовано в буфер обміну."; }
        catch{info.Text="Буфер обміну зайнятий. Спробуйте ще раз.";}
    }
    Studio(bool test){
        smoke=test;
        Directory.CreateDirectory(data);
        Text="Overlay Studio  |  Налаштування сервера";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        Font=new Font("Segoe UI",10);
        AutoScaleMode=AutoScaleMode.Dpi;
        AutoScaleDimensions=new SizeF(96,96);
        ClientSize=new Size(672,540);
        FormBorderStyle=FormBorderStyle.FixedSingle; MaximizeBox=false;
        BackColor=Color.FromArgb(19,24,31);ForeColor=ink;
        Caption(new Label(),"OVERLAY STUDIO    /    WINDOWS",22,10,false);
        Caption(new Label(),"Налаштування сервера",49,20,true);
        Caption(status,"",102,12,true);
        Caption(new Label(),"Порт",146,10,false);
        port.Minimum=1024;port.Maximum=65535;port.Value=3000;
        string config=Path.Combine(data,"port.txt");
        int saved;
        if(!smoke&&File.Exists(config)&&int.TryParse(File.ReadAllText(config),out saved)&&saved>=1024&&saved<=65535)port.Value=saved;
        Place(port,28,175,93,35);
        ActionButton(start,"Запустити",138,165,153,()=>Run("start"));
        ActionButton(stop,"Зупинити",302,165,154,()=>Run("stop"));
        ActionButton(restart,"Перезапустити",467,165,177,()=>Run("restart"));
        Caption(new Label(),"Поточна IPv4-адреса цього ПК  ·  посилання для оператора",238,11,true);
        ips.DropDownStyle=ComboBoxStyle.DropDownList;
        Place(ips,28,282,411,35);
        ips.SelectedIndexChanged+=(s,e)=>UpdateControls();
        ActionButton(copy,"Копіювати адресу",451,275,193,()=>CopyText(ips.Text));
        ActionButton(code,"Копіювати код оператора",28,333,295,()=>CopyText(token));
        ActionButton(obs,"Копіювати URL для OBS",337,333,307,()=>CopyText(address+"/overlay?key="+overlay));
        ActionButton(open,"Відкрити студію в браузері   ↗",28,405,616,()=>{
            try{Process.Start(new ProcessStartInfo(address+"/control#token="+token){UseShellExecute=true});}
            catch{info.Text="Відкрийте "+address+"/control у браузері.";}
        },true);
        Caption(info,"",465,10,false);info.Height=64;
        ShowIPs(CurrentIPs()); UpdateControls();
        var refresh=new System.Windows.Forms.Timer{Interval=5000};
        refresh.Tick+=(s,e)=>{if(child==null&&!busy)ShowIPs(CurrentIPs());};
        refresh.Start();
        Shown+=async(s,e)=>{if(smoke)await Check();else Run("start");};
        FormClosing+=(s,e)=>{
            if(quitting)return;
            if(busy){e.Cancel=true;return;}
            if(child!=null&&!smoke&&MessageBox.Show("Закриття вікна зупинить сервер. Продовжити?","Overlay Studio",MessageBoxButtons.YesNo)!=DialogResult.Yes){e.Cancel=true;return;}
            quitting=true;refresh.Stop();Halt();
        };
    }
    string CurrentIPs(){
        try{return string.Join(",",NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up).SelectMany(n=>n.GetIPProperties().UnicastAddresses).Select(a=>a.Address).Where(a=>a.AddressFamily==System.Net.Sockets.AddressFamily.InterNetwork&&!IPAddress.IsLoopback(a)).Distinct());}
        catch{return "";}
    }
    void ShowIPs(string list){
        string selected=ips.Text;
        var urls=list.Split(',').Where(x=>x.Length>0).Select(x=>"http://"+x+":"+port.Value+"/control").ToArray();
        if(urls.Length>0&&ips.Items.Cast<string>().SequenceEqual(urls))return;
        ips.Items.Clear();ips.Items.AddRange(urls);
        if(urls.Length==0)ips.Items.Add("Немає підключення до локальної мережі");
        ips.SelectedIndex=Math.Max(0,Array.IndexOf(urls,selected));
    }
    void UpdateControls(){
        bool running=child!=null&&token!=null;
        port.Enabled=start.Enabled=!busy&&!running;
        open.Enabled=code.Enabled=obs.Enabled=restart.Enabled=stop.Enabled=!busy&&running;
        copy.Enabled=running&&!busy&&ips.Text.StartsWith("http://");
        if(!busy){
            status.Text=running?"●  Сервер працює    "+address:"○  Сервер зупинено";
            status.ForeColor=running?lime:muted;
        }
    }

    async void Run(string command){
        if(busy)return;
        busy=true;UpdateControls();status.Text="Зачекайте…";
        try{
            Halt();
            if(command=="stop"){info.Text="Щоб відновити роботу, натисніть «Запустити».";return;}
            address="http://127.0.0.1:"+port.Value;
            var si=new ProcessStartInfo(Path.Combine(root,"runtime","node.exe"),"windows/host.mjs \""+data+"\" "+port.Value){
                WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true
            };
            si.EnvironmentVariables.Remove("PUBLIC_URL");
            si.EnvironmentVariables.Remove("NODE_OPTIONS");
            var proc=Process.Start(si);child=proc;
            var ready=proc.StandardOutput.ReadLineAsync();
            if(await Task.WhenAny(ready,Task.Delay(10000))!=ready)throw new Exception("Час запуску вичерпано.");
            var line=await ready;
            if(line=="error EADDRINUSE")throw new Exception("Порт зайнятий. Виберіть інший і натисніть «Запустити».");
            if(line==null||!line.StartsWith("ready "))throw new Exception("Помилка запуску сервера. Перевірте файли застосунку й порт.");
            token=line.Split(' ')[1];overlay=line.Split(' ')[2];
            File.WriteAllText(Path.Combine(data,"port.txt"),port.Value.ToString());
            info.Text="Залиште вікно відкритим під час трансляції. Після перезапуску сервера знову відкрийте студію.";
            Watch(proc);
        }catch(Exception error){Halt();info.Text=error.Message;}
        finally{busy=false;UpdateControls();}
    }
    async void Watch(Process proc){
        try{
            while(child==proc){
                var message=await proc.StandardOutput.ReadLineAsync();
                if(child!=proc)return;
                if(message==null)break;
                if(message.StartsWith("lan "))ShowIPs(message.Substring(4));
            }
        }catch(IOException){}catch(ObjectDisposedException){}
        if(child==proc){Halt();info.Text="Сервер завершив роботу.";UpdateControls();}
    }
    void Halt(){
        var proc=child;child=null;token=null;overlay=null;
        if(proc==null)return;
        try{proc.StandardInput.WriteLine("stop");proc.StandardInput.Close();}catch{}
        try{if(!proc.WaitForExit(3000))proc.Kill();}catch{}
        proc.Dispose();
    }
    async Task WaitReady(){
        for(int i=0;i<150&&busy;i++)await Task.Delay(100);
        if(!open.Enabled)throw new Exception("Startup failed: "+info.Text);
        using(var web=new WebClient()){
            web.Proxy=null;
            if(!web.DownloadString(address+"/control").Contains("proof-frame"))throw new Exception("No control");
            if(!web.DownloadString(address+"/overlay?key="+overlay).Contains("effect-layer"))throw new Exception("No overlay");
        }
    }
    async Task Check(){
        try{
            start.PerformClick();await WaitReady();
            var original=token;
            restart.PerformClick();await WaitReady();
            if(original!=token||ips.Items.Count==0)throw new Exception("Settings not retained");
            stop.PerformClick();
            if(!start.Enabled||child!=null)throw new Exception("Stop failed");
            using(var web=new WebClient()){
                web.Proxy=null;
                try{web.DownloadString(address+"/control");throw new Exception("Port still open");}catch(WebException){}
            }
            result=0;
        }catch(Exception error){File.WriteAllText(Path.Combine(Path.GetTempPath(),"studio-check.log"),error.ToString());}
        Close();
    }
}

