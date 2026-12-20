using System;
using System.IO;
using System.Drawing;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Bwarp")]
[assembly: AssemblyProduct("Bwarp")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Program {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    static readonly string Root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Bwarp");
    static readonly string Payload = Path.Combine(Root, typeof(Program).Module.ModuleVersionId.ToString("N"));

    [STAThread]
    static void Main() {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try {
            Directory.CreateDirectory(Payload);
            using (var zip = new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("Editor.zip"))) {
                foreach(var entry in zip.Entries) {
                    if(entry.Name.Length==0)continue;
                    var target = Path.GetFullPath(Path.Combine(Payload,entry.FullName));
                    if(!target.StartsWith(Payload+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
                    Directory.CreateDirectory(Path.GetDirectoryName(target));
                    if(!File.Exists(target)) {
                        var temp=target+"."+Guid.NewGuid().ToString("N");
                        entry.ExtractToFile(temp);
                        File.Move(temp,target);
                    }
                }
            }
            AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs e) {
                var name = new AssemblyName(e.Name).Name;
                if(name!="Microsoft.Web.WebView2.Core" && name!="Microsoft.Web.WebView2.WinForms")return null;
                return Assembly.LoadFrom(Path.Combine(Payload,name+".dll"));
            };
            Launch();
        } catch(Exception e) {MessageBox.Show(e.Message,"Bwarp");}
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Launch(){
        CoreWebView2Environment.SetLoaderDllFolderPath(Payload);
        var form = new Form {
            Text="Bwarp", Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),
            StartPosition=FormStartPosition.CenterScreen, Size=new Size(1280,820),
            MinimumSize=new Size(800,680), WindowState=FormWindowState.Maximized
        };
        var view=new WebView2 {Dock=DockStyle.Fill};
        form.Controls.Add(view);
        form.Shown+=async delegate {
            try {
                var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Root,"Profile"));
                await view.EnsureCoreWebView2Async(env);
                var web=view.CoreWebView2;
                web.SetVirtualHostNameToFolderMapping("bwarp.local",Path.Combine(Payload,"editor"),CoreWebView2HostResourceAccessKind.DenyCors);
                web.NewWindowRequested+=(s,e)=>e.Handled=true;
                web.NavigationStarting+=(s,e)=>{
                    var uri=new Uri(e.Uri);
                    if(uri.Scheme!="https" || uri.Host!="bwarp.local")e.Cancel=true;
                };
                web.DocumentTitleChanged+=(s,e)=>form.Text=web.DocumentTitle+" Desktop";
                web.Navigate("https://bwarp.local/index.html");
            }catch(Exception e){
                MessageBox.Show("Bwarp needs the Microsoft Edge WebView2 Runtime.\n"+e.Message,"Bwarp");
                form.Close();
            }
        };
        Application.Run(form);
    }
}
