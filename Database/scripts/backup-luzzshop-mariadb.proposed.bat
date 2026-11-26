@echo off
setlocal EnableExtensions DisableDelayedExpansion

rem PROPOSED ONLY - do not point Task Scheduler here until approved and tested.
set "DUMP_EXE=C:\Program Files\MariaDB 11.5\bin\mariadb-dump.exe"
set "CLIENT_CONFIG=D:\Hoc\DoAnTotNghiep\backup\config\mariadb-backup.cnf"
set "BACKUP_DIR=D:\Hoc\DoAnTotNghiep\backup\LuzzShop"
set "DB_NAME=luzzshop"
set "LOG_FILE=%BACKUP_DIR%\backup.log"
set "LOCK_DIR=%BACKUP_DIR%\.backup-luzzshop.lock"
set "MIN_TABLES=17"
set "MIN_TRIGGER_TOKENS=4"

if not exist "%BACKUP_DIR%" exit /b 10

2>nul mkdir "%LOCK_DIR%"
if errorlevel 1 (
  call :log "SKIP another backup is running or lock is stale"
  exit /b 20
)
set "LOCK_HELD=1"

if not exist "%DUMP_EXE%" (
  call :log "FAIL mariadb-dump executable not found"
  set "EXIT_CODE=11"
  goto :finish
)
if not exist "%CLIENT_CONFIG%" (
  call :log "FAIL client option file not found"
  set "EXIT_CODE=12"
  goto :finish
)

for /f %%I in ('powershell.exe -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH-mm-ss"') do set "STAMP=%%I"
if not defined STAMP (
  call :log "FAIL unable to generate timestamp"
  set "EXIT_CODE=13"
  goto :finish
)

set "FINAL_FILE=%BACKUP_DIR%\%DB_NAME%_%STAMP%.sql"
set "PARTIAL_FILE=%FINAL_FILE%.partial"
set "FAILED_FILE=%FINAL_FILE%.failed"
set "RUN_LOG=%BACKUP_DIR%\%DB_NAME%_%STAMP%.dump.log.partial"
set "FAILED_LOG=%BACKUP_DIR%\%DB_NAME%_%STAMP%.dump.failed.log"
set "WARNING_LOG=%BACKUP_DIR%\%DB_NAME%_%STAMP%.dump.warnings.log"

if exist "%FINAL_FILE%" (
  call :log "FAIL target filename already exists"
  set "EXIT_CODE=14"
  goto :finish
)
if exist "%PARTIAL_FILE%" (
  call :log "FAIL partial filename already exists"
  set "EXIT_CODE=15"
  goto :finish
)

call :log "START database=%DB_NAME%"

"%DUMP_EXE%" --defaults-extra-file="%CLIENT_CONFIG%" ^
  --host=127.0.0.1 --port=3306 --protocol=tcp --skip-ssl ^
  --single-transaction --quick --triggers --routines --events ^
  --hex-blob --default-character-set=utf8mb4 ^
  --result-file="%PARTIAL_FILE%" "%DB_NAME%" 2>"%RUN_LOG%"

set "DUMP_RC=%ERRORLEVEL%"
if not "%DUMP_RC%"=="0" (
  call :preserve_failure
  call :log "FAIL mariadb-dump exit=%DUMP_RC%"
  set "EXIT_CODE=%DUMP_RC%"
  goto :finish
)

powershell.exe -NoProfile -Command ^
  "$p=$env:PARTIAL_FILE; if (-not (Test-Path -LiteralPath $p)) { exit 31 }; $f=Get-Item -LiteralPath $p; if ($f.Length -lt 1024) { exit 32 }; $s=[IO.File]::ReadAllText($p); if ([regex]::Matches($s,'(?m)^CREATE TABLE `').Count -lt [int]$env:MIN_TABLES) { exit 33 }; if ($s -notmatch 'Dump completed on') { exit 34 }; if ([regex]::Matches($s,'(?i)\bTRIGGER\b').Count -lt [int]$env:MIN_TRIGGER_TOKENS) { exit 35 }; exit 0"

set "VALIDATE_RC=%ERRORLEVEL%"
if not "%VALIDATE_RC%"=="0" (
  call :preserve_failure
  call :log "FAIL basic validation exit=%VALIDATE_RC%"
  set "EXIT_CODE=%VALIDATE_RC%"
  goto :finish
)

move "%PARTIAL_FILE%" "%FINAL_FILE%" >nul
if errorlevel 1 (
  call :preserve_failure
  call :log "FAIL cannot finalize SQL file"
  set "EXIT_CODE=40"
  goto :finish
)

for %%F in ("%RUN_LOG%") do set "RUN_LOG_SIZE=%%~zF"
if defined RUN_LOG_SIZE if not "%RUN_LOG_SIZE%"=="0" move "%RUN_LOG%" "%WARNING_LOG%" >nul
if exist "%RUN_LOG%" del /q "%RUN_LOG%" >nul 2>&1

for %%F in ("%FINAL_FILE%") do call :log "OK file=%%~nxF bytes=%%~zF"
set "EXIT_CODE=0"
goto :finish

:preserve_failure
if exist "%PARTIAL_FILE%" move "%PARTIAL_FILE%" "%FAILED_FILE%" >nul
if exist "%RUN_LOG%" move "%RUN_LOG%" "%FAILED_LOG%" >nul
exit /b 0

:log
for /f %%I in ('powershell.exe -NoProfile -Command "Get-Date -Format yyyy-MM-ddTHH:mm:ssK"') do set "LOG_STAMP=%%I"
>>"%LOG_FILE%" echo [%LOG_STAMP%] %~1
exit /b 0

:finish
if defined LOCK_HELD 2>nul rmdir "%LOCK_DIR%"
exit /b %EXIT_CODE%
