[CmdletBinding()]
param(
    [switch]$Execute,
    [switch]$MaintenanceConfirmed,
    [switch]$BackupRestoreVerified,
    [string]$Confirmation = '',
    [string]$BackupSql = 'D:\Hoc\DoAnTotNghiep\backup\LuzzShop\luzzshop_2026-11-25_02-17-58.sql',
    [string]$ClientOptionFile = 'D:\Hoc\DoAnTotNghiep\backup\config\mariadb-backup.cnf',
    [string]$MariaDbExe = 'C:\Program Files\MariaDB 11.5\bin\mariadb.exe'
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$ExpectedConfirmation = 'APPLY 002 AND 003 TO LUZZSHOP'
$ExpectedBackupHash = '8D9657BE73529D2AD12A1ED7262E385500CDF0E556F5D5ED237A36E71B135007'
$Expected002Hash = 'C0BB1A9196DB37B206D8C03C589749092376F55F70C89E37AC4439281E8C87B0'
$Expected003Hash = 'BA8782BC3F43F699F3EE1F6EACB9FB0DADE22E6470899A548A5CF971D53AEDE7'
$ExpectedReleaseFingerprint = '36ED7E9DA7CC419EF8407D030331EA5AD039423EA47AE553A92E40BD9799E9E5'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Migration002 = Join-Path $Root 'Database\migrations\002_separate_technical_radar_invalidation.up.sql'
$Migration003 = Join-Path $Root 'Database\migrations\003_support_guest_checkout.up.sql'
$Preflight = Join-Path $Root 'Database\scripts\phase-4d6a-readonly-preflight.js'
$BaselineScript = Join-Path $Root 'Database\scripts\phase-4d6b-production-baseline.js'

function Stop-Deploy([string]$Message) { throw "DEPLOYMENT STOPPED: $Message" }
function Hash([string]$Path) { (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash }
function Read-Preflight {
    $raw = & node $Preflight
    if ($LASTEXITCODE -ne 0) { Stop-Deploy 'database preflight failed' }
    $raw | ConvertFrom-Json
}
function Read-Baseline {
    $raw = & node $BaselineScript luzzshop
    if ($LASTEXITCODE -ne 0) { Stop-Deploy 'production baseline failed' }
    $raw | ConvertFrom-Json
}
function Release-Fingerprint {
    $files = @()
    $files += Get-ChildItem (Join-Path $Root 'Backend') -Recurse -File | Where-Object { $_.FullName -notmatch '\\node_modules\\' }
    $files += Get-ChildItem (Join-Path $Root 'Frontend\src') -Recurse -File
    $files += Get-Item (Join-Path $Root 'Frontend\package.json'),(Join-Path $Root 'Frontend\package-lock.json'),(Join-Path $Root 'Frontend\vite.config.js'),(Join-Path $Root 'Frontend\eslint.config.js')
    $files += Get-ChildItem (Join-Path $Root 'Database\migrations') -File
    $lines = $files | Sort-Object FullName | ForEach-Object {
        $relative = $_.FullName.Substring($Root.Length + 1).Replace('\','/')
        "$relative $((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash)"
    }
    $bytes = [Text.Encoding]::UTF8.GetBytes(($lines -join "`n"))
    $sha = [Security.Cryptography.SHA256]::Create()
    ([BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-','')
}
function Run-Migration([string]$Path,[string]$Label) {
    $args = @("--defaults-extra-file=$ClientOptionFile",'--host=127.0.0.1','--port=3306','--protocol=TCP','--skip-ssl','--database=luzzshop','--show-warnings')
    $process = Start-Process -FilePath $MariaDbExe -ArgumentList $args -NoNewWindow -Wait -PassThru -RedirectStandardInput $Path
    if ($process.ExitCode -ne 0) { Stop-Deploy "$Label exited $($process.ExitCode); inspect actual schema; no rollback attempted" }
}

if (-not $Execute) {
    Write-Output 'PLAN ONLY: no database command executed.'
    Write-Output 'The runner stops between migration 002 and 003 for postcondition checks and never runs DOWN/restore automatically.'
    exit 0
}

if (-not $MaintenanceConfirmed -or -not $BackupRestoreVerified) { Stop-Deploy 'maintenance and restore verification gates are required' }
if ($Confirmation -cne $ExpectedConfirmation) { Stop-Deploy 'confirmation token mismatch' }
foreach ($file in @($BackupSql,$ClientOptionFile,$MariaDbExe,$Migration002,$Migration003)) { if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { Stop-Deploy "missing required file: $file" } }
if ((Hash $BackupSql) -cne $ExpectedBackupHash) { Stop-Deploy 'backup hash mismatch' }
if ((Hash $Migration002) -cne $Expected002Hash -or (Hash $Migration003) -cne $Expected003Hash) { Stop-Deploy 'migration hash mismatch' }
if ((Release-Fingerprint) -cne $ExpectedReleaseFingerprint) { Stop-Deploy 'release source fingerprint mismatch' }

$before = Read-Preflight
if ($before.identity.current_database -cne 'luzzshop' -or $before.identity.server_version -notlike '11.5.2-MariaDB*') { Stop-Deploy 'database identity/version mismatch' }
if ([int]$before.tableCount -ne 17 -or $before.triggerPolicy -cne 'MIGRATION_001') { Stop-Deploy 'production is not at expected migration 001 state' }
$schemaBefore = Read-Baseline
if ($schemaBefore.orderUserId.IS_NULLABLE -cne 'NO' -or $null -ne $schemaBefore.checkoutToken) { Stop-Deploy 'unexpected pre-existing migration 003 state' }

Run-Migration $Migration002 'migration 002'
$after002 = Read-Preflight
if ($after002.triggerPolicy -cne 'MIGRATION_002') { Stop-Deploy 'migration 002 postcondition failed; migration 003 was not attempted' }
if (($before.counts | ConvertTo-Json -Compress) -cne ($after002.counts | ConvertTo-Json -Compress)) { Stop-Deploy 'row counts changed after migration 002; migration 003 was not attempted' }

Run-Migration $Migration003 'migration 003'
$after003 = Read-Preflight
if ($after003.triggerPolicy -cne 'MIGRATION_002' -or [int]$after003.tableCount -ne 17) { Stop-Deploy 'migration 003 postcondition failed' }
if (($before.counts | ConvertTo-Json -Compress) -cne ($after003.counts | ConvertTo-Json -Compress)) { Stop-Deploy 'row counts changed after migration 003' }
$schemaAfter = Read-Baseline
if ($schemaAfter.orderUserId.IS_NULLABLE -cne 'YES' -or $schemaAfter.checkoutToken.COLUMN_KEY -cne 'UNI') { Stop-Deploy 'migration 003 schema postcondition failed' }

Write-Output 'DATABASE MIGRATIONS 002 + 003 PASS. Keep maintenance mode enabled for synchronized Backend/Frontend release and smoke tests.'
