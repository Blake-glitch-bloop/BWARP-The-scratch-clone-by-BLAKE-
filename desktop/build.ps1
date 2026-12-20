$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Get-Location).Path
$build = Join-Path $root ('build\'+[Guid]::NewGuid().ToString('N'))
$app = Join-Path $build 'app'
$editor = Join-Path $app 'editor'
New-Item -ItemType Directory -Path $editor -Force | Out-Null
$package = Join-Path $root 'webview.nupkg'
if (!(Test-Path $package)) {
    Invoke-WebRequest -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg' -OutFile $package
}
if ((Get-FileHash $package).Hash -ne 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74') {throw 'Unexpected WebView2 SDK package'}
$zip = [IO.Compression.ZipFile]::OpenRead($package)
foreach ($entry in @('lib/net462/Microsoft.Web.WebView2.Core.dll','lib/net462/Microsoft.Web.WebView2.WinForms.dll','runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt','NOTICE.txt')) {
    $item = $zip.GetEntry($entry)
    [IO.Compression.ZipFileExtensions]::ExtractToFile($item,(Join-Path $app $item.Name))
}
$zip.Dispose()
Copy-Item -Path 'public\*' -Destination $editor -Exclude 'home.*','examples.js'
$js = [IO.File]::ReadAllText("$editor\app.js")
$js = $js.Substring(0,$js.IndexOf('let user'))
$js = $js.Replace('Save and share','Save a project').Replace('Edits save on this browser. Use File to download a copy or Share to sign in and publish a snapshot.','Edits save on this computer. Use File to export a project or sprite.')
$js = $js.Replace('on this browser','on this computer').Replace('Browser storage','App storage')
$html = [IO.File]::ReadAllText("$editor\index.html")
$html = $html.Replace('href="/" aria-label="Bwarp home"','aria-label="Bwarp"')
$html = $html.Substring(0,$html.IndexOf('<button id="share">'))+'<div class="actions">Bwarp Desktop</div>'+$html.Substring($html.IndexOf('</header>'))
$html = $html.Replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src &apos;self&apos;; img-src &apos;self&apos; data: blob:; style-src &apos;self&apos; &apos;unsafe-inline&apos;; object-src &apos;none&apos;">')
if($js.Contains('/api/') -or $html.Contains('id="share"')){throw 'Online features still enabled'}
[IO.File]::WriteAllText("$editor\app.js",$js)
[IO.File]::WriteAllText("$editor\index.html",$html)
[IO.Compression.ZipFile]::CreateFromDirectory($app,"$build\editor.zip")

# ICO frames use PNG compression. Only the exterior white margin is masked.
$source = [Drawing.Bitmap]::new("$root\desktop\Bwarp.png")
$frames = @()
$sizes = @(16,24,32,48,64,128,256)
foreach ($size in $sizes){
    $img = [Drawing.Bitmap]::new($size,$size)
    $g = [Drawing.Graphics]::FromImage($img)
    $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([Drawing.Color]::White)
    $g.DrawImage($source,0,0,$size,$size)
    $g.Dispose()
    for ($y=0; $y -lt $size; $y++) {
        foreach ($step in @(1,-1)) {
            $x = if ($step -eq 1) {0} else {$size-1}
            while ($x -ge 0 -and $x -lt $size -and $img.GetPixel($x,$y).R -gt 216) {
                $img.SetPixel($x,$y,[Drawing.Color]::Transparent)
                $x += $step
            }
        }
    }
    $stream=[IO.MemoryStream]::new()
    $img.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
    $frames+= ,$stream.ToArray()
    if($size -eq 256){$img.Save("$root\desktop\Icon.png",[Drawing.Imaging.ImageFormat]::Png)}
    $stream.Dispose()
    $img.Dispose()
}
$source.Dispose()
$writer=[IO.BinaryWriter]::new([IO.File]::Create("$root\desktop\Bwarp.ico"))
$writer.Write([uint16]0)
$writer.Write([uint16]1)
$writer.Write([uint16]$sizes.Length)
$offset = 6+16*$sizes.Length
for($i=0;$i -lt $sizes.Length;$i++){
    $n=[byte]($sizes[$i]%256)
    $writer.Write([byte[]]@($n,$n,0,0))
    $writer.Write([uint16]1)
    $writer.Write([uint16]32)
    $writer.Write([int]$frames[$i].Length)
    $writer.Write([int]$offset)
    $offset+=$frames[$i].Length
}
foreach($frame in $frames){$writer.Write([byte[]]$frame)}
$writer.Dispose()
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize /out:Bwarp.exe /win32icon:desktop\Bwarp.ico "/resource:$build\editor.zip,Editor.zip" /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll "/reference:$app\Microsoft.Web.WebView2.Core.dll" "/reference:$app\Microsoft.Web.WebView2.WinForms.dll" desktop\Bwarp.cs
if ($LASTEXITCODE) {throw 'Windows app build failed'}
Get-Item Bwarp.exe | Select-Object FullName,Length
