# LuzzShop Paddle Finder — Phase 3B.1 CLI and Backup Restore Report

Date: 2026-11-18 (Asia/Saigon)
Result: **PASS**
Production migration: **not executed**

## 1. Client inventory

All command aliases resolve to the MariaDB 11.5 installation:

| Command | Path | Version |
|---|---|---|
| `mariadb.exe` | `C:\Program Files\MariaDB 11.5\bin\mariadb.exe` | 11.5.2, client 15.2 |
| `mariadb-dump.exe` | `C:\Program Files\MariaDB 11.5\bin\mariadb-dump.exe` | 11.5.2, client 10.19 |
| `mysql.exe` | `C:\Program Files\MariaDB 11.5\bin\mysql.exe` | 11.5.2 alias |
| `mysqldump.exe` | `C:\Program Files\MariaDB 11.5\bin\mysqldump.exe` | 11.5.2 alias |

Server: MariaDB 11.5.2 on port 3306, server SSL library WolfSSL 5.7.2.

## 2. Root cause of SEC_E_NO_CREDENTIALS

The Windows MariaDB CLI reports these defaults:

- `ssl = TRUE`
- `ssl-verify-server-cert = TRUE`
- Supported controls include `--ssl`, `--skip-ssl`, CA/certificate/key, certificate fingerprint and TLS version.

The application/mysql2 and available MCP connection are currently non-TLS sessions (`Ssl_cipher` is empty). The previous CLI invocation used its automatic TLS default and entered the Windows credential/certificate path without a configured client credential/CA context. Windows Schannel returned:

```text
SEC_E_NO_CREDENTIALS
ERROR 2026 (HY000): TLS/SSL error: no credentials
```

This happened before SQL restore execution and was not caused by the backup contents.

## 3. Verified local-only fix

For this localhost restore test only:

- Host was made explicit as `127.0.0.1`.
- Port: 3306.
- Protocol: TCP.
- Client option: `--skip-ssl`.
- Server TLS configuration was not changed.
- Password was not placed in the command line, output or report.
- Credentials were supplied through a generated option file in the OS temporary directory.
- The option file was deleted in the test harness cleanup and its absence was verified.

Before restore, the exact CLI connection ran a read-only identity query and returned:

```text
luzzshop    11.5.2-MariaDB    vunguyen    3306
```

This fix is acceptable only for a local loopback test. A remote/deployed environment should configure verified TLS with the correct CA/server identity rather than disable TLS.

## 4. Backup tested

- Path: `D:\Hoc\DoAnTotNghiep\backup\LuzzShop\luzzshop_2026-18-11_22-56-53.sql`
- Size: 37,341 bytes.
- Modified: 2026-11-18 22:56:53 +07:00.
- SHA-256: `EAA71EC96F0FB6F4788F0AE01B6F28353E927179B308D775EF81FF3C73D6ADC5`.
- Source header: database `luzzshop`, server MariaDB 11.5.2.
- Static content: 15 table definitions and 9 INSERT statements for non-empty tables.
- No `CREATE DATABASE`, `DROP DATABASE` or `USE` statement.

The source backup file was not modified, replaced or deleted.

## 5. Restore test

Clone created by this run:

`luzzshop_backup_restore_test_20261118160219`

Safety controls:

1. Clone name matched `^luzzshop_backup_restore_test_\d{14}$`.
2. Clone name was not `luzzshop`.
3. `SELECT DATABASE()` returned the exact clone name before restore.
4. Restore client was explicitly connected to the clone.
5. Cleanup dropped only the verified clone name.

Restore result: **PASS**.

## 6. Backup versus current database

| Comparison | Result |
|---|---|
| Table list | PASS — 15/15 |
| Column definitions and defaults | PASS |
| Constraints and foreign keys | PASS |
| Index definitions | PASS |
| Triggers/routines/events | PASS — zero in both current schemas |
| Row count for every table | PASS |
| Main row counts unchanged during test | PASS |
| MariaDB 11.5.2 compatibility | PASS |

Restored row counts:

| Table | Rows |
|---|---:|
| brands | 7 |
| carts | 0 |
| cart_items | 0 |
| categories | 6 |
| menus | 6 |
| news | 0 |
| orders | 10 |
| order_details | 13 |
| payments | 0 |
| products | 22 |
| product_images | 0 |
| product_variants | 84 |
| roles | 2 |
| users | 4 |
| wishlists | 0 |

There is no row-count or schema evidence that the selected backup is older than the current database. The restore copy matches the current database exactly under the tested comparisons, so no new backup was created.

## 7. Final safety state

- Clone was deleted successfully.
- Final read-only verification returned `clone_exists = 0`.
- Main database remains `luzzshop` with 15 tables.
- `paddle_specs` and `paddle_spec_sources` remain absent.
- Paddle migration and seed were not executed.
- Server SSL/TLS settings and permissions were not changed.
- Backend and Frontend runtime files were not modified.

## 8. Production migration readiness

Backup and restore readiness: **PASS**.

The database is technically ready to proceed to the separately approved Paddle migration step, subject to explicit user approval. The production action must still:

1. Reconfirm database identity and absence of the two tables/four triggers.
2. Reconfirm the backup hash and file availability.
3. Run only the reviewed UP migration statement-by-statement.
4. Verify two tables, four triggers, FK/CHECK/UNIQUE/index definitions and empty initial row counts.
5. Recheck all 15 original tables and row counts.
6. Not seed paddle facts or deploy Backend/Frontend changes.
