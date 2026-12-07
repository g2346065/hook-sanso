# あそびかたのPDF（pdf/hook-sanso-asobikata.pdf）を、元のページ pdf/asobikata-a4.html から作り直す。
# 「はじめよう」の説明書（start.html）の文や見た目を変えたら、asobikata-a4.html も直してから実行する。
# 使い方：サイトを http://127.0.0.1:8000 で開いた状態で（例：python -m http.server 8000 --bind 127.0.0.1）
#   powershell -ExecutionPolicy Bypass -File tools/make-start-pdf.ps1
#   （別のアドレスで開いているときは -Base http://localhost:8080 のように指定）
param([string]$Base = 'http://127.0.0.1:8000')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'pdf\hook-sanso-asobikata.pdf'
$edge = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Edge か Chrome が見つかりません' }
$profileDir = Join-Path $env:TEMP 'hook-sanso-pdf-profile'
& $edge --headless --disable-gpu --no-pdf-header-footer --user-data-dir="$profileDir" `
  --virtual-time-budget=10000 --print-to-pdf="$out" "$Base/pdf/asobikata-a4.html" | Out-Null
Start-Sleep -Seconds 2
if (-not (Test-Path $out)) { throw 'PDFが作れませんでした' }
$pages = ([regex]::Matches([IO.File]::ReadAllText($out, [Text.Encoding]::GetEncoding(28591)), '/Type\s*/Page[^s]')).Count
if ($pages -ne 1) { Write-Warning "PDFが $pages ページになりました。asobikata-a4.html の --z（縮小率）を小さくしてください" }
Write-Output "作りました: $out"
