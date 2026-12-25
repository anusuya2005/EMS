const { execFile } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

// Turns page 1 of a PDF into a picture with the PDF reader built into Windows,
// so no extra library is needed. The file paths are passed as variables, never
// pasted into the script.
const SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null = [Windows.Data.Pdf.PdfDocument,Windows.Data.Pdf,ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime]
$methods = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$withResult = $methods | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' } | Select-Object -First 1
$noResult = $methods | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
function Wait-Result($operation, $type) { $task = $withResult.MakeGenericMethod($type).Invoke($null, @($operation)); $task.Wait() | Out-Null; $task.Result }
$file = Wait-Result ([Windows.Storage.StorageFile]::GetFileFromPathAsync($env:PDF_IN)) ([Windows.Storage.StorageFile])
$pdf = Wait-Result ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
$page = $pdf.GetPage(0)
$options = [Windows.Data.Pdf.PdfPageRenderOptions]::new()
$options.DestinationWidth = 1000
$stream = [Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
$noResult.Invoke($null, @($page.RenderToStreamAsync($stream, $options))).Wait() | Out-Null
$reader = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream.GetInputStreamAt(0))
$out = [System.IO.File]::Create($env:PNG_OUT)
$reader.CopyTo($out)
$out.Close()
`;

// Gives the path of a temporary PNG. Fails for password-protected or broken
// files, and on computers without Windows.
const pdfToPicture = (pdfPath) => new Promise((resolve, reject) => {
    const picture = path.join(os.tmpdir(), `ems-page-${crypto.randomUUID()}.png`);
    execFile(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(SCRIPT, "utf16le").toString("base64")],
        { env: { ...process.env, PDF_IN: path.resolve(pdfPath), PNG_OUT: picture }, timeout: 60000, windowsHide: true },
        (error) => {
            if (error || !fs.existsSync(picture)) return reject(new Error("The PDF could not be opened."));
            resolve(picture);
        }
    );
});

module.exports = { pdfToPicture };
