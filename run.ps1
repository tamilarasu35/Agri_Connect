Write-Host "===================================================" -ForegroundColor Green
Write-Host "   AgriConnect Farm Price System                   " -ForegroundColor Green
Write-Host "===================================================" -ForegroundColor Green

$backendDir = Join-Path $PSScriptRoot "FarmPriceSystem\backend"
Set-Location $backendDir

if (-not (Test-Path "out")) {
    New-Item -ItemType Directory -Path "out" | Out-Null
}

$javac = "C:\Program Files\Java\jdk-17\bin\javac.exe"
$java = "C:\Program Files\Java\jdk-17\bin\java.exe"

if (-not (Test-Path $javac)) {
    $javac = "javac"
}
if (-not (Test-Path $java)) {
    $java = "java"
}

Write-Host "`n[1/2] Compiling backend sources..." -ForegroundColor Cyan
& $javac -d out -encoding UTF-8 Main.java ApiResponse.java CsvStore.java Auth.java Validator.java

if ($LASTEXITCODE -ne 0) {
    Write-Host "`n[ERROR] Compilation failed." -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host "`n[2/2] Launching server on http://localhost:8080 ..." -ForegroundColor Cyan
Start-Process "http://localhost:8080"
& $java "-Dfile.encoding=UTF-8" -cp out Main
