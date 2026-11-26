[CmdletBinding()]
param(
    [switch]$Execute,
    [switch]$MaintenanceConfirmed,
    [switch]$BackupRestoreVerified,
    [string]$Confirmation = '',
    [string]$ExpectedReleaseCommit = '',
    [string]$BackupSql = '',
    [string]$RestoreAttestationJson = '',
    [string]$RepositoryRoot = '',
    [string]$MariaDbExe = 'C:\Program Files\MariaDB 11.5\bin\mariadb.exe',
    [string]$ClientOptionFile = 'D:\Hoc\DoAnTotNghiep\backup\config\mariadb-backup.cnf',
    [string]$MigrationFile = '',
    [string]$LogDirectory = 'D:\Hoc\DoAnTotNghiep\backup\LuzzShop\deployment-logs'
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

if ([string]::IsNullOrWhiteSpace($RepositoryRoot)) {
    $RepositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
}
if ([string]::IsNullOrWhiteSpace($MigrationFile)) {
    $MigrationFile = Join-Path $PSScriptRoot '..\migrations\002_separate_technical_radar_invalidation.up.sql'
}

$ExpectedConfirmation = 'APPLY MIGRATION 002 TO LUZZSHOP'
$ExpectedMigrationHash = 'C0BB1A9196DB37B206D8C03C589749092376F55F70C89E37AC4439281E8C87B0'
$PreflightScript = Join-Path $PSScriptRoot 'phase-4d6a-readonly-preflight.js'

function Stop-Deployment([string]$Message) {
    throw "DEPLOYMENT STOPPED: $Message"
}

function Get-Preflight {
    $raw = & node $PreflightScript
    if ($LASTEXITCODE -ne 0) { Stop-Deployment "read-only database preflight failed" }
    return ($raw | ConvertFrom-Json)
}

if (-not $Execute) {
    Write-Output 'PLAN ONLY: no database command executed.'
    Write-Output 'This script requires -Execute, both approval switches, an exact confirmation phrase, a verified backup/restore attestation, and migration 001 preflight.'
    exit 0
}

if (-not $MaintenanceConfirmed) { Stop-Deployment 'maintenance/write freeze is not confirmed' }
if (-not $BackupRestoreVerified) { Stop-Deployment 'backup restore verification is not confirmed' }
if ($Confirmation -cne $ExpectedConfirmation) { Stop-Deployment 'confirmation phrase mismatch' }
if (-not (Test-Path -LiteralPath $MariaDbExe -PathType Leaf)) { Stop-Deployment 'mariadb.exe not found' }
if (-not (Test-Path -LiteralPath $ClientOptionFile -PathType Leaf)) { Stop-Deployment 'client option file not found' }
if (-not (Test-Path -LiteralPath $MigrationFile -PathType Leaf)) { Stop-Deployment 'migration file not found' }
if (-not (Test-Path -LiteralPath $BackupSql -PathType Leaf)) { Stop-Deployment 'backup SQL not found' }
if (-not (Test-Path -LiteralPath $RestoreAttestationJson -PathType Leaf)) { Stop-Deployment 'restore attestation not found' }

$actualCommit = (& git -C $RepositoryRoot rev-parse HEAD).Trim()
if ($LASTEXITCODE -ne 0 -or $actualCommit -cne $ExpectedReleaseCommit) { Stop-Deployment 'release commit mismatch' }
$releaseChanges = @(& git -C $RepositoryRoot status --porcelain -- Backend Frontend Database/migrations)
if ($LASTEXITCODE -ne 0 -or $releaseChanges.Count -ne 0) { Stop-Deployment 'release code or migration worktree is not clean' }

$migrationHash = (Get-FileHash -LiteralPath $MigrationFile -Algorithm SHA256).Hash
if ($migrationHash -cne $ExpectedMigrationHash) { Stop-Deployment 'migration 002 hash mismatch' }

$backupHash = (Get-FileHash -LiteralPath $BackupSql -Algorithm SHA256).Hash
$attestation = Get-Content -LiteralPath $RestoreAttestationJson -Raw | ConvertFrom-Json
if ($attestation.backupSha256 -cne $backupHash) { Stop-Deployment 'backup hash does not match restore attestation' }
if ($attestation.restorePassed -ne $true) { Stop-Deployment 'restore attestation is not PASS' }
if ([int]$attestation.tableCount -ne 17 -or [int]$attestation.triggerCount -ne 4) { Stop-Deployment 'restored object counts are not 17 tables / 4 triggers' }
if ($attestation.rowCountsMatch -ne $true -or $attestation.schemaMatches -ne $true) { Stop-Deployment 'restored schema or row counts do not match production cutoff' }
if ($attestation.triggerPolicy -cne 'MIGRATION_001') { Stop-Deployment 'backup does not attest migration 001 trigger policy' }

$before = Get-Preflight
if ($before.identity.current_database -cne 'luzzshop') { Stop-Deployment 'database identity is not luzzshop' }
if ($before.identity.server_version -notlike '11.5.2-MariaDB*') { Stop-Deployment 'MariaDB version mismatch' }
if ([int]$before.tableCount -ne 17 -or $before.triggerPolicy -cne 'MIGRATION_001') { Stop-Deployment 'production is not in the expected migration 001 state' }

New-Item -ItemType Directory -Path $LogDirectory -Force | Out-Null
$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$stdoutPath = Join-Path $LogDirectory "migration-002_$stamp.stdout.log"
$stderrPath = Join-Path $LogDirectory "migration-002_$stamp.stderr.log"
$beforePath = Join-Path $LogDirectory "migration-002_$stamp.before.json"
$afterPath = Join-Path $LogDirectory "migration-002_$stamp.after.json"
$before | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $beforePath -Encoding UTF8

$arguments = @(
    "--defaults-extra-file=$ClientOptionFile",
    '--host=127.0.0.1',
    '--port=3306',
    '--protocol=TCP',
    '--skip-ssl',
    '--database=luzzshop',
    '--show-warnings'
)

$process = Start-Process -FilePath $MariaDbExe -ArgumentList $arguments -NoNewWindow -Wait -PassThru `
    -RedirectStandardInput $MigrationFile -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath

if ($process.ExitCode -ne 0) {
    Stop-Deployment "migration CLI exited $($process.ExitCode); inspect actual trigger state; no automatic rollback was attempted"
}

$after = Get-Preflight
$after | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $afterPath -Encoding UTF8
if ($after.triggerPolicy -cne 'MIGRATION_002') { Stop-Deployment 'postflight trigger policy is not migration 002' }
if ([int]$after.tableCount -ne 17) { Stop-Deployment 'postflight table count changed' }

$beforeCounts = $before.counts | ConvertTo-Json -Compress
$afterCounts = $after.counts | ConvertTo-Json -Compress
if ($beforeCounts -cne $afterCounts) { Stop-Deployment 'row counts changed during migration' }
if (($before.paddleTableDdlSha256 | ConvertTo-Json -Compress) -cne ($after.paddleTableDdlSha256 | ConvertTo-Json -Compress)) {
    Stop-Deployment 'Paddle table DDL changed unexpectedly'
}

Write-Output 'MIGRATION 002 DATABASE STEP PASS. Keep maintenance mode enabled; deploy Backend v1.1 and Frontend 4D.4 next.'
Write-Output "Preflight: $beforePath"
Write-Output "Postflight: $afterPath"
exit 0
