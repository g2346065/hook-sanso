# 「はじめよう」ページ（start.html）から、あそびかたのPDF（pdf/hook-sanso-asobikata.pdf）を作り直す。
# start.html や css/style.css の、はじめようページ部分を変えたら実行する。
# 使い方：サイトを http://127.0.0.1:8000 で開いた状態で（例：python -m http.server 8000）
#   powershell -ExecutionPolicy Bypass -File tools/make-start-pdf.ps1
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
  --virtual-time-budget=10000 --print-to-pdf="$out" 'http://127.0.0.1:8000/start.html' | Out-Null
Start-Sleep -Seconds 2
if (-not (Test-Path $out)) { throw 'PDFが作れませんでした' }
Write-Output "作りました: $out"
