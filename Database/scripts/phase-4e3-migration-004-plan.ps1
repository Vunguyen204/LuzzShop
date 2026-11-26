param(
    [string]$BackupPath = 'D:\Hoc\DoAnTotNghiep\backup\LuzzShop\luzzshop_2026-11-25_14-52-18.sql',
    [string]$ExpectedBackupSha256 = '36C53F6050C7B043126B42AA53E13AAF5677F3FB7FB1DC34508AD47181F144D0',
    [string]$ExpectedMigrationSha256 = '921C023A7FF460AAF1138C074B920FC5CBAA985E1C3B31F60EBB05319FAC3FC3'
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$migration = Join-Path $repoRoot 'Database\migrations\004_support_average_paddle_weight.up.sql'

if (-not (Test-Path -LiteralPath $BackupPath -PathType Leaf)) { throw 'NO-GO: approved backup is missing.' }
if (-not (Test-Path -LiteralPath $migration -PathType Leaf)) { throw 'NO-GO: migration 004 UP is missing.' }

$backupHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $BackupPath).Hash
$migrationHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $migration).Hash
if ($backupHash -ne $ExpectedBackupSha256) { throw 'NO-GO: backup SHA-256 changed.' }
if ($migrationHash -ne $ExpectedMigrationSha256) { throw 'NO-GO: migration 004 SHA-256 changed.' }

Push-Location $repoRoot
try {
    $baselineJson = node 'Database\scripts\phase-4d6b-production-baseline.js' luzzshop
    if ($LASTEXITCODE -ne 0) { throw 'NO-GO: production baseline failed.' }
    $baseline = $baselineJson | ConvertFrom-Json
} finally {
    Pop-Location
}

if ($baseline.identity.current_database -ne 'luzzshop') { throw 'NO-GO: target is not luzzshop.' }
if ($baseline.identity.server_version -notlike '11.5.2-MariaDB*') { throw 'NO-GO: unexpected MariaDB version.' }
if ($baseline.tableCount -ne 17 -or $baseline.triggerCount -ne 4) { throw 'NO-GO: unexpected table or trigger count.' }
if ($baseline.activeInnoDbTransactions -ne 0) { throw 'NO-GO: active InnoDB transaction detected.' }

[pscustomobject]@{
    Mode = 'PLAN ONLY'
    ProductionMutationPerformed = $false
    Target = $baseline.identity.current_database
    Server = $baseline.identity.server_version
    Tables = $baseline.tableCount
    Triggers = $baseline.triggerCount
    OtherDatabaseConnections = $baseline.otherDatabaseConnections
    BackupPath = $BackupPath
    BackupSha256 = $backupHash
    MigrationPath = $migration
    MigrationSha256 = $migrationHash
    NextRequiredGate = 'Establish and verify write-freeze, then re-run preflight after explicit deployment approval.'
} | ConvertTo-Json -Depth 6
