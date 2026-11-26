# LuzzShop Paddle Finder — Phase 3B Readiness Report

Date: 2026-11-18 (Asia/Saigon)
Status: **SUPERSEDED by the successful Phase 3B.1 retest**
Production migration: **not executed**

## Selected backup

- File: `D:\Hoc\DoAnTotNghiep\backup\LuzzShop\luzzshop_2026-18-11_22-56-53.sql`
- Size: 37,341 bytes
- Modified: 2026-11-18 22:56:53 +07:00
- SHA-256: `EAA71EC96F0FB6F4788F0AE01B6F28353E927179B308D775EF81FF3C73D6ADC5`
- Header: MySQL dump 8.0.39 client; source server reports MariaDB 11.5.2.

The original file was opened read-only and was not modified, replaced or deleted.

## Static backup checks

| Check | Result |
|---|---|
| Header identifies database `luzzshop` | PASS |
| Header identifies source server MariaDB 11.5.2 | PASS |
| Contains 15 `CREATE TABLE` statements | PASS |
| Contains data INSERT statements | PASS — 9 INSERT statements covering non-empty tables |
| Contains `CREATE DATABASE` | PASS — absent |
| Contains `USE` statement | PASS — absent |
| Contains `DROP DATABASE` | PASS — absent |
| File hash calculated | PASS |

The dump contains `DROP TABLE IF EXISTS` statements, which is expected for a logical backup. It was supplied only to a newly generated clone connection.

## Main database preflight

- Connected database: `luzzshop`.
- Server: MariaDB 11.5.2.
- Charset/collation: `utf8mb4` / `utf8mb4_uca1400_ai_ci`.
- Existing base tables: 15.
- `paddle_specs`: absent.
- `paddle_spec_sources`: absent.
- Planned trigger names: absent.

## Restore attempt

Disposable database:

`luzzshop_backup_restore_test_20261118155920`

Safety checks passed before restore:

- Clone name matched the strict allowlist `^luzzshop_backup_restore_test_\d{14}$`.
- Clone name was not `luzzshop`.
- `SELECT DATABASE()` returned the exact clone name.

The restore client failed before the dump could be applied:

```text
ERROR 2026 (HY000): TLS/SSL error: no credentials.
Error 0x8009030E (SEC_E_NO_CREDENTIALS)
```

The Windows MariaDB CLI also reported that SSL server-certificate verification was disabled for the passwordless login. The Node/mysql2 database connection itself remained valid; the failure is specific to the native CLI restore connection/TLS configuration.

Per the Phase 3B safety rule, no alternative restore attempt was made after this failure.

## Cleanup and production safety confirmation

- The failed clone was removed by the harness.
- A read-only follow-up confirmed `clone_exists = 0`.
- Main database still has exactly 15 tables.
- Main database still has zero paddle tables.
- No migration or seed was executed on `luzzshop`.
- No existing table was dropped, altered or deleted.
- No Backend or Frontend runtime file was modified.

## Blocking conclusion

The backup passes static inspection but cannot yet be declared restorable. Phase 3B readiness therefore fails, and the production migration must not be approved or executed.

Update: Phase 3B.1 identified the Windows MariaDB CLI TLS-default mismatch and successfully restored the unchanged backup over explicit local TCP with client-side TLS disabled for the loopback test. See `phase-3b1-cli-restore-report.md`. This earlier report is retained as failure history.

Before retrying, explicitly approve a separate troubleshooting run for the MariaDB CLI TLS/authentication configuration. Likely options to evaluate on a new clone are:

1. Use the same authentication/TLS mode as the working mysql2 connection.
2. Test the client with an explicit local connection mode and a read-only identity query first.
3. If policy permits for localhost only, test the correct MariaDB client SSL option without placing credentials on the command line.
4. Alternatively restore through a vetted streaming database driver while preserving statement order and delimiter handling.

After connection troubleshooting, the full restore must be rerun from the unchanged backup, followed by table list, row count, column, FK/CHECK/UNIQUE, index, trigger/routine/event and main-database immutability comparisons.
