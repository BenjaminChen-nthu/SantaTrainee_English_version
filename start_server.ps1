param(
    [int]$Port = 8000,
    [string]$Root = $PSScriptRoot
)

$ErrorActionPreference = "Stop"
$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
} catch {
    $Port = 8080
    $prefix = "http://localhost:$Port/"
    $listener = New-Object System.Net.HttpListener
    $listener.Prefixes.Add($prefix)
    $listener.Start()
}

Write-Host "======================================================" -ForegroundColor Cyan
Write-Host "  Santa Trainee Local Preview Server Running!" -ForegroundColor Green
Write-Host "  URL: http://localhost:$Port/" -ForegroundColor Yellow
Write-Host "  Keep this window open while testing. Close to stop." -ForegroundColor Gray
Write-Host "======================================================" -ForegroundColor Cyan

Start-Process "http://localhost:$Port/"

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".webp" = "image/webp"
    ".mp3"  = "audio/mpeg"
    ".wav"  = "audio/wav"
    ".mp4"  = "video/mp4"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
}

$bufferSize = 65536

try {
    while ($listener.IsListening) {
        $context = $null
        try {
            $context = $listener.GetContext()
        } catch {
            break
        }

        $req = $context.Request
        $res = $context.Response
        $fs = $null
        try {
            $relPath = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath.TrimStart('/'))
            if ([string]::IsNullOrEmpty($relPath)) { $relPath = "index.html" }
            $fullPath = Join-Path $Root ($relPath -replace '/', '\')

            if ((Test-Path $fullPath) -and -not (Get-Item $fullPath).PSIsContainer) {
                $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
                $res.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
                $res.Headers.Add("Accept-Ranges", "bytes")
                if ($ext -in @(".html", ".js", ".json", ".css", ".png", ".jpg", ".jpeg", ".webp")) {
                    $res.Headers.Add("Cache-Control", "no-store, no-cache, must-revalidate")
                } else {
                    $res.Headers.Add("Cache-Control", "public, max-age=3600")
                }

                $fileInfo = Get-Item $fullPath
                $totalLen = [int64]$fileInfo.Length
                $start = [int64]0
                $end = $totalLen - 1
                $isPartial = $false

                $rangeHeader = $req.Headers["Range"]
                if ($rangeHeader -and $rangeHeader -match '^bytes=(\d*)-(\d*)$') {
                    $isPartial = $true
                    if ($Matches[1] -ne "") {
                        $start = [int64]$Matches[1]
                        if ($Matches[2] -ne "") {
                            $end = [int64]$Matches[2]
                        }
                    } elseif ($Matches[2] -ne "") {
                        $suffixLen = [int64]$Matches[2]
                        $start = [Math]::Max([int64]0, $totalLen - $suffixLen)
                    }
                    if ($end -ge $totalLen) { $end = $totalLen - 1 }
                }

                if ($start -gt $end -or $start -ge $totalLen) {
                    $res.StatusCode = 416
                    $res.Headers.Add("Content-Range", "bytes */$totalLen")
                } else {
                    $sendLen = ($end - $start) + 1
                    if ($isPartial) {
                        $res.StatusCode = 206
                        $res.Headers.Add("Content-Range", "bytes $start-$end/$totalLen")
                    } else {
                        $res.StatusCode = 200
                    }
                    $res.ContentLength64 = $sendLen

                    if ($req.HttpMethod -ne "HEAD") {
                        $fs = [System.IO.File]::Open($fullPath, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
                        $fs.Seek($start, [System.IO.SeekOrigin]::Begin) | Out-Null
                        $buf = New-Object byte[] $bufferSize
                        $remaining = $sendLen
                        while ($remaining -gt 0) {
                            $toRead = [int][Math]::Min($bufferSize, $remaining)
                            $read = $fs.Read($buf, 0, $toRead)
                            if ($read -le 0) { break }
                            $res.OutputStream.Write($buf, 0, $read)
                            $remaining -= $read
                        }
                    }
                }
            } else {
                $res.StatusCode = 404
                $msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $relPath")
                $res.ContentLength64 = $msg.Length
                $res.OutputStream.Write($msg, 0, $msg.Length)
            }
        } catch {
            # Client aborted mid-stream (normal for HTML5 video/audio range probing); ignore and keep server alive
        } finally {
            if ($fs) { try { $fs.Close(); $fs.Dispose() } catch {} }
            try { $res.OutputStream.Close() } catch {}
            try { $res.Close() } catch {}
        }
    }
} finally {
    try { $listener.Stop() } catch {}
}
