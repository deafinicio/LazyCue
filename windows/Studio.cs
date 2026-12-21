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

[assembly: System.Reflection.AssemblyProduct("LazyCue")]
[assembly: System.Reflection.AssemblyTitle("LazyCue")]
[assembly: System.Reflection.AssemblyDescription("LazyCue live graphics for OBS Studio and ATEM control")]
[assembly: System.Reflection.AssemblyVersion("1.7.0.0")]
[assembly: System.Reflection.AssemblyFileVersion("1.7.0.0")]

class Studio : Form {
    readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    readonly string data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"OverlayStudio","Data");
    readonly Color ink=Color.FromArgb(240,244,250), muted=Color.FromArgb(173,187,205), lime=Color.FromArgb(176,239,116);
    readonly Label status=new Label(), info=new Label();
    readonly Button details=new Button(),resetLinks=new Button();
    readonly Button network=new Button(), firewall=new Button();
    readonly Button start=new Button(), stop=new Button(), restart=new Button(), open=new Button(), copy=new Button(), code=new Button(), obs=new Button();
    readonly ComboBox ips=new ComboBox(), language=new ComboBox();
    readonly Label heading=new Label(), portCaption=new Label(), lanCaption=new Label();
    string Lang { get { return language.SelectedIndex==1?"en":"uk"; } }
    string L(string uk,string en) { return Lang=="en"?en:uk; }
    string ControlPath { get { return "/control?lang="+Lang; } }
    string OverlayUrl { get { return address+"/overlay?key="+overlay+"&lang="+Lang; } }

    readonly Button serverChoice=new Button(), clientChoice=new Button(), back=new Button(), scan=new Button(), copyClient=new Button(), join=new Button();
    readonly Label roleHint=new Label(), endpointLabel=new Label(), secretLabel=new Label(), resultLabel=new Label();
    readonly ComboBox endpoint=new ComboBox();
    readonly TextBox secret=new TextBox();
    readonly CheckBox simple=new CheckBox();
    Control[] serverItems, clientItems;
    int mode;
    void Role(int next){
        if(child!=null||busy)return;
        mode=next;
        AcceptButton=mode==2?join:null;
        if(mode==2&&!smoke&&endpoint.Text=="")try{endpoint.Text=ParseEndpoint(File.ReadAllText(RecentFile));}catch{}
        foreach(Control c in serverItems)c.Visible=mode==1;
        foreach(Control c in clientItems)c.Visible=mode==2;
        serverChoice.Visible=clientChoice.Visible=roleHint.Visible=mode==0;
        back.Visible=mode!=0;
        if(mode!=2)secret.Clear();
        if(mode!=1)simple.Checked=false;
        ApplyLanguage();
        if(mode==2){join.BringToFront();endpoint.Focus();EndpointChanged();}
    }
    void RoleLabels(){
        heading.Text=mode==1?L("Сервер","Server"):mode==2?L("Клієнт","Client"):L("Оберіть режим","Choose a mode");
        Text="LazyCue 1.7.0  ·  @deafinicio  |  "+heading.Text;
        serverChoice.Text=L("Сервер   ·   ПК з OBS","Server   ·   OBS PC");
        clientChoice.Text=L("Клієнт   ·   пульт оператора","Client   ·   Operator");
        back.Text=L("‹  Змінити режим","‹  Change mode");
        simple.Text=L("Без коду  ·  усі в локальній підмережі отримають керування","No code  ·  everyone on the local subnet can control this server");
        roleHint.Text=L("На ПК із OBS виберіть сервер. На іншому комп’ютері виберіть клієнт, щоб підключитися до студії.","Choose Server on the OBS PC. Choose Client on another computer to join the studio.");
        endpointLabel.Text=L("Адреса сервера з портом або вибір зі списку","Server address with port or choose from list");
        secretLabel.Text=L("Код оператора  ·  можна ввести згодом у браузері","Operator code  ·  you can also enter it in the browser");
        scan.Text=L("Пошук у LAN","Find in LAN");
        join.Text=L("Підключитися","Connect");
        copyClient.Text=L("Копіювати посилання","Copy studio link");
        resultLabel.Text=L("Приклад   192.168.0.104:3000","Example   192.168.0.104:3000");
    }
    System.Collections.Generic.Dictionary<string,string> modes=new System.Collections.Generic.Dictionary<string,string>();
    void EndpointChanged(){
        secret.Clear();
        string access;
        bool known=modes.TryGetValue(endpoint.Text,out access);
        secret.Enabled=!(known && access=="open");
        if(!known)resultLabel.Text=L("Вставте посилання або IP:порт, наприклад 192.168.0.104:3000. Натисніть Enter, щоб відкрити студію у браузері.","Paste a URL or IP:port such as 192.168.0.104:3000. Press Enter to open the studio in your browser.");
        if(known)resultLabel.Text=secret.Enabled?L("Потрібен код оператора","Operator code required"):L("Сервер без коду","No code required");
    }
    const int DiscoveryPort=49315;
    string RecentFile { get { return Path.Combine(data,"last-server.txt"); } }
    static string ParseEndpoint(string input){
        string host=input.Trim();
        Uri uri; IPAddress ip;
        if(!Uri.TryCreate(host.Contains("://")?host:"http://"+host,UriKind.Absolute,out uri)
           ||uri.Scheme!="http"||uri.UserInfo!=""||!IPAddress.TryParse(uri.Host,out ip)
           ||ip.AddressFamily!=System.Net.Sockets.AddressFamily.InterNetwork||uri.Port<1)
            throw new FormatException();
        return ip+":"+(uri.IsDefaultPort?3000:uri.Port);
    }
    string ClientUrl(){
        var url="http://"+ParseEndpoint(endpoint.Text)+ControlPath;
        if(secret.Enabled&&secret.Text.Trim()!="")url+="#token="+Uri.EscapeDataString(secret.Text.Trim());
        return url;
    }
    static IPAddress Broadcast(IPAddress address,IPAddress mask){
        var bytes=address.GetAddressBytes();var bits=mask.GetAddressBytes();
        for(int i=0;i<4;i++)bytes[i]=(byte)(bytes[i]|(255-bits[i]));
        return new IPAddress(bytes);
    }
    static System.Collections.Generic.Dictionary<string,string> Probe(IPAddress local,IPAddress target){
        var list=new System.Collections.Generic.Dictionary<string,string>();
        string nonce=Guid.NewGuid().ToString("N");
        try{
            using(var udp=new System.Net.Sockets.UdpClient(new IPEndPoint(local,0))){
                udp.EnableBroadcast=true;udp.Client.ReceiveTimeout=150;
                byte[] msg=System.Text.Encoding.ASCII.GetBytes("LAZYCUE_FIND "+nonce);
                byte[] legacy=System.Text.Encoding.ASCII.GetBytes("OVERLAZY_FIND "+nonce);
                var clock=Stopwatch.StartNew();int next=0;
                while(clock.ElapsedMilliseconds<2400){
                    if(clock.ElapsedMilliseconds>=next){
                        var dest=new IPEndPoint(target,DiscoveryPort);
                        udp.Send(msg,msg.Length,dest);
                        if(next>0)udp.Send(legacy,legacy.Length,dest);
                        next+=750;
                    }
                    var peer=new IPEndPoint(IPAddress.Any,0);
                    try{
                        var parts=System.Text.Encoding.ASCII.GetString(udp.Receive(ref peer)).Split(' ');
                        int n;
                        if(peer.Port==DiscoveryPort&&parts.Length==4&&(parts[0]=="LAZYCUE"||parts[0]=="OVERLAZY")&&parts[1]==nonce
                           &&int.TryParse(parts[2],out n)&&n>0&&n<=65535&&(parts[3]=="open"||parts[3]=="code"))
                            list[peer.Address+":"+n]=parts[3];
                    }catch(System.Net.Sockets.SocketException){ }
                }
            }
        }catch(System.Net.Sockets.SocketException){}
        return list;
    }
    static string CheckAddress(string host){
        try{
            string url="http://"+ParseEndpoint(host)+"/api/access?client=lazycue";
            var request=(HttpWebRequest)WebRequest.Create(url);
            request.Proxy=null;request.AllowAutoRedirect=false;request.Timeout=1800;request.ReadWriteTimeout=1800;
            using(var response=request.GetResponse())
            using(var stream=new StreamReader(response.GetResponseStream())){
                char[] buf=new char[256];int size=stream.ReadBlock(buf,0,buf.Length);
                var s=new string(buf,0,size);
                if(s=="{\"app\":\"LazyCue\",\"easy\":true}"||s=="{\"app\":\"Overlazy\",\"easy\":true}")return "open";
                if(s=="{\"app\":\"LazyCue\",\"easy\":false}"||s=="{\"app\":\"Overlazy\",\"easy\":false}")return "code";
            }
        }catch(Exception){}
        return null;
    }
    async void Discover(){
        if(!scan.Enabled)return;
        string typed=endpoint.Text;
        scan.Enabled=false;
        resultLabel.Text=L("Пошук через активні мережеві адаптери…","Searching active network adapters…");
        try{
            var checks=new System.Collections.Generic.List<Task<System.Collections.Generic.Dictionary<string,string>>>();
            checks.Add(Task.Run(()=>Probe(IPAddress.Any,IPAddress.Broadcast)));
            foreach(var adapter in NetworkInterface.GetAllNetworkInterfaces()){
                if(adapter.OperationalStatus!=OperationalStatus.Up||adapter.NetworkInterfaceType==NetworkInterfaceType.Loopback)continue;
                foreach(var item in adapter.GetIPProperties().UnicastAddresses){
                    if(item.Address.AddressFamily!=System.Net.Sockets.AddressFamily.InterNetwork||item.IPv4Mask==null)continue;
                    var addr=item.Address;var dest=Broadcast(addr,item.IPv4Mask);
                    if(!dest.Equals(addr))checks.Add(Task.Run(()=>Probe(addr,dest)));
                }
            }
            var direct=Task.Run(()=>CheckAddress(typed));
            var found=new System.Collections.Generic.Dictionary<string,string>();
            foreach(var batch in await Task.WhenAll(checks))foreach(var pair in batch)found[pair.Key]=pair.Value;
            string access=await direct;
            if(IsDisposed||mode!=2||endpoint.Text!=typed)return;
            if(access!=null)found[ParseEndpoint(typed)]=access;
            if(found.Count==0){
                resultLabel.Text=L("Немає відповіді. Введіть IP:порт і натисніть «Підключитися». На сервері перевірте дозвіл UDP 49315 у приватній мережі.","No response. Enter IP:port and click Connect. Check Private network UDP 49315 on the server.");
                return;
            }
            modes=found;
            endpoint.Items.Clear();endpoint.Items.AddRange(found.Keys.ToArray());
            endpoint.SelectedItem=access!=null?ParseEndpoint(typed):found.Keys.First();
            EndpointChanged();
            if(found.Count>1)endpoint.DroppedDown=true;
        }catch{if(!IsDisposed)resultLabel.Text=L("Пошук недоступний. Введіть IP і порт.","Discovery unavailable. Enter IP and port.");}
        finally{if(!IsDisposed)scan.Enabled=true;}
    }
    async void Join(){
        string url,host;
        try{url=ClientUrl();host=ParseEndpoint(endpoint.Text);}
        catch{resultLabel.Text=L("Введіть IPv4 і порт, наприклад 192.168.0.104:3000, або вставте посилання з сервера.","Enter IPv4 and port, e.g. 192.168.0.104:3000, or paste the server link.");endpoint.Focus();return;}
        try{
            Process.Start(new ProcessStartInfo(url){UseShellExecute=true});secret.Clear();
        }catch{resultLabel.Text=L("Не вдалося відкрити браузер. Скопіюйте адресу нижче.","Browser launch failed. Copy the address below.");return;}
        resultLabel.Text=L("Відкрито в браузері · ","Opened in browser · ")+host;
        var access=await Task.Run(()=>CheckAddress(host));
        if(access!=null&&!smoke)try{File.WriteAllText(RecentFile,host);}catch{}
    }
    void ApplyLanguage(){
        Text="LazyCue 1.7.0  ·  @deafinicio  |  "+L("Налаштування сервера","Server settings");
        details.Text=L("Показати подробиці","Show Details");
        resetLinks.Text=L("Скинути підключення","Reset connection settings");
        network.Text=L("Діагностика LAN","LAN diagnostics");
        firewall.Text=L("Дозволити у приватній мережі","Allow on private network");
        heading.Text=L("Налаштування сервера","Server settings");
        portCaption.Text=L("Порт","Port");
        lanCaption.Text=L("Поточна IPv4-адреса цього ПК  ·  посилання для оператора","Local IPv4 address  ·  operator link");
        start.Text=L("Запустити","Start");
        stop.Text=L("Зупинити","Stop");
        restart.Text=L("Перезапустити","Restart");
        copy.Text=L("Копіювати адресу","Copy address");
        code.Text=L("Копіювати код оператора","Copy operator code");
        obs.Text=L("Копіювати URL для OBS","Copy OBS URL");
        open.Text=L("Відкрити студію в браузері   ↗","Open studio in browser   ↗");
        info.Text=child==null?"":RunningHint();
        RoleLabels();ShowIPs(CurrentIPs());
        UpdateControls();
    }
    string RunningHint(){
        return L("Залиште вікно відкритим під час трансляції. Після перезапуску сервера знову відкрийте студію.",
                 "Keep this window open during the stream. Reopen the studio after restarting the server.");
    }
    readonly NumericUpDown port=new NumericUpDown();
    Process child;
    string token, overlay, address;
    bool busy, quitting, smoke;
    int result=1;

    [STAThread] static int Main(string[] args){
        bool first;using(var gate=new Mutex(true,@"Local\OverlayStudioManager",out first)){
            if(!first){MessageBox.Show("LazyCue is already open.\nВікно LazyCue уже відкрите.");return 1;}
            Application.EnableVisualStyles();
            var app=new Studio(args.Contains("--smoke"));
            Application.Run(app);
            if(app.smoke)try{Directory.Delete(app.data,true);}catch{}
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
        b.TextAlign=ContentAlignment.MiddleCenter;b.Text=title;b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=0;
        b.BackColor=primary?lime:Color.FromArgb(47,57,71);
        b.ForeColor=primary?Color.FromArgb(16,22,28):ink;
        b.Click+=(s,e)=>action();Place(b,x,y,width,42);
    }
    void CopyText(string value){
        try{ Clipboard.SetText(value);info.Text=L("Скопійовано в буфер обміну.","Copied to clipboard."); }
        catch{info.Text=L("Буфер обміну зайнятий. Спробуйте ще раз.","Clipboard busy. Please retry.");}
    }
    Studio(bool test){
        smoke=test;
        if(smoke)data=Path.Combine(Path.GetTempPath(),"LazyCue-smoke-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(data);
        language.DropDownStyle=ComboBoxStyle.DropDownList;
        language.Items.AddRange(new object[]{"Українська","English"});
        string langFile=Path.Combine(data,"language.txt");
        language.SelectedIndex=!smoke && File.Exists(langFile) && File.ReadAllText(langFile)=="en"?1:0;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;
        Font=new Font("Segoe UI",10);
        AutoScaleMode=AutoScaleMode.Dpi;
        AutoScaleDimensions=new SizeF(96,96);
        ClientSize=new Size(672,580);
        FormBorderStyle=FormBorderStyle.FixedSingle; MaximizeBox=false;
        BackColor=Color.FromArgb(19,24,31);ForeColor=ink;
        ActionButton(back,"",28,8,210,()=>Role(0));
        var logo=new Label();Caption(logo,"LAZYCUE    /    WINDOWS",22,10,false);
        Caption(heading,"",49,20,true);
        Caption(status,"",102,12,true);
        Caption(portCaption,"",140,10,false);
        portCaption.Width=98;portCaption.Height=28;
        port.Minimum=1024;port.Maximum=65535;port.Value=3000;
        string config=Path.Combine(data,"port.txt");
        int saved;
        if(!smoke&&File.Exists(config)&&int.TryParse(File.ReadAllText(config),out saved)&&saved>=1024&&saved<=65535)port.Value=saved;
        Place(port,28,175,93,35);
        heading.Width=455;
        ActionButton(start,"",138,165,153,()=>Run("start"));
        ActionButton(stop,"",302,165,154,()=>Run("stop"));
        ActionButton(restart,"",467,165,177,()=>Run("restart"));
        Caption(lanCaption,"",238,11,true);
        ips.DropDownStyle=ComboBoxStyle.DropDownList;
        Place(ips,28,282,411,35);
        ips.SelectedIndexChanged+=(s,e)=>UpdateControls();
        ActionButton(copy,"",451,275,193,()=>CopyText(ips.Text));
        ActionButton(code,"",28,333,295,()=>CopyText(token));
        ActionButton(obs,"",337,333,307,()=>CopyText(OverlayUrl));
        ActionButton(network,"",28,384,295,()=>Network(false));
        ActionButton(firewall,"",337,384,307,()=>Network(true));
        ActionButton(open,"",28,435,616,()=>{
            try{Process.Start(new ProcessStartInfo(address+ControlPath+"#token="+token){UseShellExecute=true});}
            catch{info.Text=L("Відкрийте в браузері ","Open in your browser ")+address+ControlPath;}
        },true);
        Caption(info,"",484,9,false);info.Height=50;
        ActionButton(details,"",28,532,295,ShowDetails);
        ActionButton(resetLinks,"",337,532,307,ResetLinks);
        Place(language,493,24,151,32);
        language.BringToFront();
        language.SelectedIndexChanged+=(s,e)=>{
            ApplyLanguage();
            if(!smoke)try{File.WriteAllText(langFile,Lang);}
            catch(Exception){info.Text=L("Не вдалося зберегти мову.","Language preference could not be saved.");}
        };
        Place(simple,28,209,616,28);
        serverItems=new Control[]{details,resetLinks,status,portCaption,port,start,stop,restart,lanCaption,ips,copy,code,obs,network,firewall,open,info,simple};
        Caption(roleHint,"",112,11,false);roleHint.Height=75;
        ActionButton(serverChoice,"",28,202,616,()=>Role(1),true);
        ActionButton(clientChoice,"",28,263,616,()=>Role(2));
        Caption(endpointLabel,"",92,11,true);
        Place(endpoint,28,132,400,32);endpoint.TextChanged+=(s,e)=>EndpointChanged();
        ActionButton(scan,"",440,124,204,()=>Discover());
        Caption(resultLabel,"",330,10,false);resultLabel.Height=74;
        Caption(secretLabel,"",180,10,false);Place(secret,28,216,616,32);secret.UseSystemPasswordChar=true;
        ActionButton(join,"",28,262,388,()=>Join(),true);
        join.Font=new Font("Segoe UI",11,FontStyle.Bold);join.Height=50;
        ActionButton(copyClient,"",430,262,214,()=>{
            try{Clipboard.SetText("http://"+ParseEndpoint(endpoint.Text)+ControlPath);resultLabel.Text=L("Посилання скопійовано без коду.","Studio link copied without code.");}
            catch{resultLabel.Text=L("Перевірте адресу та буфер обміну.","Check address and clipboard.");}
        });copyClient.Height=50;
        clientItems=new Control[]{endpointLabel,endpoint,scan,resultLabel,secretLabel,secret,join,copyClient};
        logo.Visible=false;
        Role(0);
        var refresh=new System.Windows.Forms.Timer{Interval=5000};
        refresh.Tick+=(s,e)=>{if(child==null&&!busy)ShowIPs(CurrentIPs());};
        refresh.Start();
        Shown+=async(s,e)=>{if(smoke){
                if(child!=null||mode!=0){Close();return;}
                Role(2);modes["192.168.0.104:3000"]="open";endpoint.Text="192.168.0.104:3000";
                if(secret.Enabled||child!=null||!join.Visible||!join.Enabled||AcceptButton!=join||join.Text!="Підключитися"||!ClientRectangle.Contains(join.Bounds)){Close();return;}
                endpoint.Text="http://192.168.0.104:3000/control?lang=en";
                if(ClientUrl()!="http://192.168.0.104:3000/control?lang=uk"){Close();return;}
                endpoint.Text="192.168.0.104:3123";secret.Text="test";
                if(ClientUrl()!="http://192.168.0.104:3123/control?lang=uk#token=test"){Close();return;}
                Role(1);await Check();
            }};
        FormClosing+=(s,e)=>{
            if(quitting)return;
            if(busy){e.Cancel=true;return;}
            if(child!=null&&!smoke&&MessageBox.Show(L("Закриття вікна зупинить сервер. Продовжити?","Closing this window stops the server. Continue?"),"LazyCue",MessageBoxButtons.YesNo)!=DialogResult.Yes){e.Cancel=true;return;}
            quitting=true;refresh.Stop();Halt();
        };
    }
    string CurrentIPs(){
        try{return string.Join(",",NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up).SelectMany(n=>n.GetIPProperties().UnicastAddresses).Select(a=>a.Address).Where(a=>a.AddressFamily==System.Net.Sockets.AddressFamily.InterNetwork&&!IPAddress.IsLoopback(a)).Distinct());}
        catch{return "";}
    }
    void ShowIPs(string list){
        string selected=ips.Text.Split('?')[0]+"?lang="+Lang;
        var urls=list.Split(',').Where(x=>x.Length>0).Select(x=>"http://"+x+":"+port.Value+ControlPath).ToArray();
        if(urls.Length>0&&ips.Items.Cast<string>().SequenceEqual(urls))return;
        ips.Items.Clear();ips.Items.AddRange(urls);
        if(urls.Length==0)ips.Items.Add(L("Немає підключення до локальної мережі","No local network connection"));
        ips.SelectedIndex=Math.Max(0,Array.IndexOf(urls,selected));
    }
    void ShowDetails(){
        string file=Path.Combine(data,"diagnostics.log");
        try{
            string[] lines=File.Exists(file)?File.ReadAllLines(file):new string[0];
            MessageBox.Show(info.Text+Environment.NewLine+file+Environment.NewLine+
                string.Join(Environment.NewLine,lines.Skip(Math.Max(0,lines.Length-15))),"LazyCue");
        }catch(IOException){MessageBox.Show(file,"LazyCue");}
        catch(UnauthorizedAccessException){MessageBox.Show(file,"LazyCue");}
    }
    void ResetLinks(){
        if(child!=null||busy)return;
        if(!smoke&&MessageBox.Show(L("Скинути лише підключення OBS, ATEM і RØDE? Проєкти, медіа та пресети залишаться.",
            "Reset only OBS, ATEM and RØDE connections? Projects, media and presets will stay intact."),
            "LazyCue",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
        try{
            string file=Path.Combine(data,"connections.json");
            File.Delete(Path.Combine(data,"obs.dpapi"));
            if(File.Exists(file))File.Move(file,file+"."+DateTime.UtcNow.Ticks+".bak");
            info.Text=L("Підключення скинуто. Запустіть сервер.","Connections reset. Start the server.");
        }catch(Exception error){info.Text=error.Message;}
    }
    void UpdateControls(){
        resetLinks.Enabled=child==null&&!busy;
        bool running=child!=null&&token!=null;
        back.Enabled=simple.Enabled=!running&&!busy;language.Enabled=!busy;
        port.Enabled=start.Enabled=!busy&&!running;
        open.Enabled=code.Enabled=obs.Enabled=restart.Enabled=stop.Enabled=!busy&&running;
        network.Enabled=firewall.Enabled=copy.Enabled=running&&!busy&&ips.Text.StartsWith("http://");
        if(simple.Checked)code.Enabled=false;
        if(!busy){
            status.Text=running?L("●  Сервер працює    ","●  Server running    ")+address:L("○  Сервер зупинено","○  Server stopped");
            status.ForeColor=running?lime:muted;
        }
    }

    async void Network(bool allow){
        if(busy||!ips.Text.StartsWith("http://"))return;
        string host=new Uri(ips.Text).Host;
        IPAddress ip;
        if(!IPAddress.TryParse(host,out ip)||ip.AddressFamily!=System.Net.Sockets.AddressFamily.InterNetwork)return;
        string p=port.Value.ToString("0",System.Globalization.CultureInfo.InvariantCulture);
        if(allow && MessageBox.Show(L("Дозволити LazyCue у приватній мережі для локальної підмережі? Порт ","Allow LazyCue for the local subnet on private networks? Port ")+p+" TCP + 49315 UDP · "+ip,"LazyCue",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
        string rule="LazyCue-LAN-"+ip+"-"+p;
        string exe=Path.Combine(root,"runtime","node.exe").Replace("'","''");
        string script="$ErrorActionPreference='Stop';try {";
        if(allow){
            script+="if(Get-NetFirewallRule -Name '"+rule+"' -ErrorAction SilentlyContinue){Enable-NetFirewallRule -Name '"+rule+"'} else {New-NetFirewallRule -Name '"+rule+"' -DisplayName '"+rule+"' -Direction Inbound -Action Allow -Protocol TCP -LocalPort "+p+" -Program '"+exe+"' -LocalAddress "+ip+" -RemoteAddress LocalSubnet -Profile Private};";
            string discovery="LazyCue-Discovery-"+ip;
            script+="if(Get-NetFirewallRule -Name '"+discovery+"' -ErrorAction SilentlyContinue){Enable-NetFirewallRule -Name '"+discovery+"'}else{New-NetFirewallRule -Name '"+discovery+"' -DisplayName '"+discovery+"' -Direction Inbound -Action Allow -Protocol UDP -LocalPort 49315 -Program '"+exe+"' -RemoteAddress LocalSubnet -Profile Private};";
        }else{
            script+="Get-NetIPAddress -IPAddress "+ip+" | ForEach-Object { Get-NetConnectionProfile -InterfaceIndex $_.InterfaceIndex | Select-Object NetworkCategory }; Get-NetTCPConnection -LocalPort "+p+" -State Listen | Select-Object LocalAddress,LocalPort,OwningProcess | Format-List; $r=Get-NetFirewallRule -Name '"+rule+"' -ErrorAction SilentlyContinue; if($r){$r|Format-List DisplayName,Enabled,Profile,Action}else{'LazyCue LAN rule: -'}; 'UDP 49315'; Get-NetUDPEndpoint -LocalPort 49315 -ErrorAction SilentlyContinue | Format-List LocalAddress,LocalPort,OwningProcess;Get-NetFirewallRule -Name 'LazyCue-Discovery-"+ip+"' -ErrorAction SilentlyContinue | Format-List DisplayName,Enabled,Profile,Action;";
        }
        script+="exit 0}catch{exit 1}";
        try{
            var si=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe"),"-NoProfile -NonInteractive -Command \""+script+"\""){
                UseShellExecute=allow,CreateNoWindow=!allow,RedirectStandardOutput=!allow,WindowStyle=ProcessWindowStyle.Hidden};
            if(allow)si.Verb="runas";
            using(var process=Process.Start(si)){
                string output=allow?"":await process.StandardOutput.ReadToEndAsync();
                await Task.Run(()=>process.WaitForExit());
                if(process.ExitCode!=0)throw new Exception();
                MessageBox.Show(allow?L("Правило створено для профілю Private. ","Private profile rule enabled. ")+rule:ip+" · "+p+Environment.NewLine+output,"LazyCue");
            }
        }catch{MessageBox.Show(L("Дію скасовано або бракує прав Windows.","Operation cancelled or Windows permissions missing."),"LazyCue");}
    }

    async void Run(string command){
        if(busy)return;
        if(command!="stop"&&simple.Checked&&!smoke&&MessageBox.Show(L("Усі в локальній підмережі зможуть керувати ефіром, включно з підключеним ATEM. Використовувати лише в довіреній мережі. Продовжити?","Anyone on your subnet can control output, including connected ATEM. Use trusted networks only. Continue?"),"LazyCue",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
        busy=true;UpdateControls();status.Text=L("Зачекайте…","Please wait…");
        try{
            Halt();
            if(command=="stop"){info.Text=L("Щоб відновити роботу, натисніть «Запустити».","Select Start to resume.");return;}
            address="http://127.0.0.1:"+port.Value;
            var si=new ProcessStartInfo(Path.Combine(root,"runtime","node.exe"),"windows/host.mjs \""+data+"\" "+port.Value+(simple.Checked?" easy":"")){
                WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true
            };
            si.EnvironmentVariables.Remove("PUBLIC_URL");
            si.EnvironmentVariables.Remove("NODE_OPTIONS");
            var proc=Process.Start(si);child=proc;
            var ready=proc.StandardOutput.ReadLineAsync();
            if(await Task.WhenAny(ready,Task.Delay(10000))!=ready)throw new Exception(L("Час запуску вичерпано.","Server startup timed out."));
            var line=await ready;
            if(line=="error EADDRINUSE")throw new Exception(L("Порт зайнятий. Виберіть інший і натисніть «Запустити».","Port in use. Choose another port and select Start."));
            if(line==null||!line.StartsWith("ready "))throw new Exception(L("Помилка запуску сервера. Перевірте файли застосунку й порт.","Server failed to start. Check the application files and port."));
            token=line.Split(' ')[1];overlay=line.Split(' ')[2];
            File.WriteAllText(Path.Combine(data,"port.txt"),port.Value.ToString());
            info.Text=RunningHint();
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
                if(message.StartsWith("udp-error"))info.Text=L("Пошук недоступний. Перевірте UDP 49315 або передайте посилання вручну.","Discovery unavailable. Check UDP 49315 or share a manual link.");
                if(message.StartsWith("lan "))ShowIPs(message.Substring(4));
            }
        }catch(IOException){}catch(ObjectDisposedException){}
        if(child==proc){Halt();info.Text=L("Сервер завершив роботу.","Server exited.");UpdateControls();}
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
            string connections=Path.Combine(data,"connections.json");
            File.WriteAllText(connections,"{");
            start.PerformClick();await WaitReady();
            if(resetLinks.Enabled||!details.Enabled||!ClientRectangle.Contains(resetLinks.Bounds))
                throw new Exception("Connection recovery controls");
            if(!File.Exists(Path.Combine(data,"diagnostics.log")))throw new Exception("Diagnostics missing");
            if(portCaption.Bounds.IntersectsWith(start.Bounds)||portCaption.Bounds.IntersectsWith(port.Bounds))
                throw new Exception("Port caption overlaps controls");
            if(Broadcast(IPAddress.Parse("192.168.0.100"),IPAddress.Parse("255.255.255.0")).ToString()!="192.168.0.255")throw new Exception("Broadcast");
            if(await Task.Run(()=>CheckAddress(address))!="code")throw new Exception("Direct discovery");
            var detected=await Task.Run(()=>Probe(IPAddress.Loopback,IPAddress.Loopback));
            if(!detected.ContainsKey("127.0.0.1:"+port.Value))throw new Exception("UDP discovery");
            var original=token;
            var pid=child.Id;
            language.SelectedIndex=1;
            if(start.Text!="Start"||!OverlayUrl.EndsWith("lang=en")||child.Id!=pid)throw new Exception("English UI failed");
            language.SelectedIndex=0;
            if(start.Text!="Запустити"||!OverlayUrl.EndsWith("lang=uk")||child.Id!=pid)throw new Exception("Ukrainian UI failed");
            restart.PerformClick();await WaitReady();
            if(original!=token||ips.Items.Count==0)throw new Exception("Settings not retained");
            stop.PerformClick();
            if(!start.Enabled||child!=null)throw new Exception("Stop failed");
            string secrets=File.ReadAllText(Path.Combine(data,"secrets.json"));
            resetLinks.PerformClick();
            if(File.Exists(connections)||File.ReadAllText(Path.Combine(data,"secrets.json"))!=secrets)
                throw new Exception("Connection reset failed");
            using(var web=new WebClient()){
                web.Proxy=null;
                try{web.DownloadString(address+"/control");throw new Exception("Port still open");}catch(WebException){}
            }
            result=0;
        }catch(Exception error){File.WriteAllText(Path.Combine(Path.GetTempPath(),"studio-check.log"),error.ToString());}
        Close();
    }
}

