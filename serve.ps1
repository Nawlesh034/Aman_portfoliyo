<#
.SYNOPSIS
  Zero-dependency local preview server for Overall Studio Portfolio.
  Supports HTTP Range requests (206 Partial Content) for smooth MP4 streaming & seeking.
#>
param(
  [int]$Port = 8080
)

$Root = (Resolve-Path $PSScriptRoot).Path
$Prefix = "http://localhost:$Port/"

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".webp" = "image/webp"
  ".mp4"  = "video/mp4"
  ".webm" = "video/webm"
  ".ico"  = "image/x-icon"
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "Overall Studio preview server running at $Prefix"
Write-Host "Serving directory: $Root"
Write-Host "Press Ctrl+C to stop."

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Req = $Context.Request
    $Res = $Context.Response

    try {
      $RawPath = [System.Uri]::UnescapeDataString($Req.Url.AbsolutePath)
      if ($RawPath -eq "/") { $RawPath = "/index.html" }

      $RelPath = $RawPath.TrimStart("/").Replace("/", [System.IO.Path]::DirectorySeparatorChar)
      $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $RelPath))

      if (-not $FullPath.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $FullPath -PathType Leaf)) {
        $Res.StatusCode = 404
        $Buf = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        $Res.OutputStream.Write($Buf, 0, $Buf.Length)
        $Res.Close()
        continue
      }

      $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
      $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
      $Res.ContentType = $ContentType
      $Res.Headers.Add("Accept-Ranges", "bytes")
      $Res.Headers.Add("Cache-Control", "no-cache")

      $FileInfo = Get-Item $FullPath
      $TotalLen = $FileInfo.Length
      $Start = 0L
      $End = $TotalLen - 1L

      $RangeHeader = $Req.Headers["Range"]
      if ($RangeHeader -and $RangeHeader -match "bytes=(\d*)-(\d*)") {
        if ($Matches[1] -ne "") { $Start = [long]$Matches[1] }
        if ($Matches[2] -ne "") { $End = [long]$Matches[2] }
        if ($End -ge $TotalLen) { $End = $TotalLen - 1L }
        if ($Start -gt $End -or $Start -lt 0) {
          $Res.StatusCode = 416
          $Res.Headers.Add("Content-Range", "bytes */$TotalLen")
          $Res.Close()
          continue
        }
        $Res.StatusCode = 206
        $Res.Headers.Add("Content-Range", "bytes $Start-$End/$TotalLen")
      } else {
        $Res.StatusCode = 200
      }

      $ChunkLen = ($End - $Start) + 1L
      $Res.ContentLength64 = $ChunkLen

      $Fs = [System.IO.File]::Open($FullPath, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
      try {
        $Fs.Seek($Start, [System.IO.SeekOrigin]::Begin) | Out-Null
        $Buffer = New-Object byte[] 65536
        $Remaining = $ChunkLen
        while ($Remaining -gt 0) {
          $ToRead = [int][Math]::Min($Buffer.Length, $Remaining)
          $Read = $Fs.Read($Buffer, 0, $ToRead)
          if ($Read -le 0) { break }
          $Res.OutputStream.Write($Buffer, 0, $Read)
          $Remaining -= $Read
        }
      } finally {
        $Fs.Dispose()
      }
      $Res.Close()
    } catch {
      try { $Res.Abort() } catch {}
    }
  }
} finally {
  $Listener.Stop()
  $Listener.Close()
}
