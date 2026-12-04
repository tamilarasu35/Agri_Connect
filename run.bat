@echo off
title AgriConnect Server
echo ===================================================
echo   AgriConnect Farm Price System
echo ===================================================

cd /d "%~dp0FarmPriceSystem\backend"

if not exist "out" mkdir out

echo [1/2] Compiling backend sources...
"C:\Program Files\Java\jdk-17\bin\javac.exe" -d out -encoding UTF-8 Main.java ApiResponse.java CsvStore.java Auth.java Validator.java

if %ERRORLEVEL% NEQ 0 (
    echo Compilation error occurred.
    pause
    exit /b %ERRORLEVEL%
)

echo [2/2] Starting server at http://localhost:8080 ...
start http://localhost:8080

"C:\Program Files\Java\jdk-17\bin\java.exe" "-Dfile.encoding=UTF-8" -cp out Main

pause
