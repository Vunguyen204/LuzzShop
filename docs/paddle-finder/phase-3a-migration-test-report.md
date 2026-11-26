# LuzzShop Paddle Finder — Phase 3A Migration Test Report

Test date: 2026-11-18 (Asia/Saigon)
Result: **PASS after one MariaDB compatibility correction**
Production migration status: **not executed**

## 1. Databases used

The configured main database was identified as `luzzshop` on MariaDB 11.5.2. It was used only as a read source for schema/data cloning and before/after row-count checks.

Disposable schemas used during rehearsal:

- `luzzshop_migration_test_20261118154936` — first run, stopped on DDL compatibility error, then removed.
- `luzzshop_migration_test_20261118154959` — corrected UP/DOWN rehearsal, then removed.
- `luzzshop_migration_test_20261118155035` — expanded invalidation tests, then removed.
- `luzzshop_migration_test_20261118155059` — final test run, then removed.

Each connection executed `SELECT DATABASE()` and proceeded only when the value exactly matched its generated test schema and was not `luzzshop`. A final `information_schema` query confirmed no disposable schema and no new paddle tables remained.

## 2. Verified environment

- Server: MariaDB 11.5.2.
- Engine: InnoDB.
- Character set: `utf8mb4`.
- Collation: `utf8mb4_uca1400_ai_ci`.
- Main schema: 15 original tables.
- Available native tools: MariaDB client and `mariadb-dump` 11.5.2.
- Migration parser executed statements individually and handled `DELIMITER` blocks for triggers.

## 3. Compatibility issue found and fixed

The first UP rehearsal failed while creating `paddle_specs`:

> Function or expression `reviewed_by_user_id` cannot be used in CHECK clause `chk_paddle_specs_review_state`.

Cause: MariaDB does not permit the CHECK to depend on a foreign-key column configured with `ON DELETE SET NULL`. The same conflict would have affected `paddle_spec_sources.verified_by_user_id`.

Correction:

- `reviewed_by_user_id` now uses `ON DELETE RESTRICT`.
- `verified_by_user_id` now uses `ON DELETE RESTRICT`.
- Creator/updater references retain `ON DELETE SET NULL` because no state CHECK depends on them.

This is also the safer governance behavior: an approved record cannot silently lose the identity of its reviewer. A reviewer/verifier must be reassigned or the governed records returned from verified state before that user can be deleted.

## 4. Stale verification issue found and fixed

The original Phase 2 DDL validated entry into `VERIFIED`, but a later edit to facts, scores or sources could leave the old approval active.

Four database safety triggers were added:

1. Before update of a verified `paddle_specs` row, a governed-content change moves it to `IN_REVIEW`.
2. Inserting a source invalidates a verified parent.
3. Changing governed source content/status invalidates a verified parent.
4. Deleting a source invalidates a verified parent.

Invalidation clears reviewer/time and resets cached completeness to `0.00`. The future service must mirror this rule and recompute completeness transactionally. A verified row whose governed content changes cannot be re-verified in the same UPDATE; it must first enter review and then pass a separate verification operation. This is intentional.

Dynamic product status, budget and live variant stock remain Finder query conditions; they do not change data verification state.

## 5. Final test matrix

Final clone: `luzzshop_migration_test_20261118155059`.

| # | Test | Result |
|---:|---|---|
| 1 | Test connection identifies isolated schema | PASS |
| 2 | UP creates exactly two new tables | PASS |
| 3 | Sparse all-NULL technical draft accepted | PASS |
| 4 | One-to-one product UNIQUE enforced | PASS |
| 5 | Unknown product FK rejected | PASS |
| 6 | Score above 100 rejected | PASS |
| 7 | Reversed weight range rejected | PASS |
| 8 | Handle length greater than paddle length rejected | PASS |
| 9 | Invalid shape vocabulary rejected | PASS |
| 10 | Completeness above 100 rejected | PASS |
| 11 | Non-object score rationale JSON rejected | PASS |
| 12 | Spec VERIFIED without reviewer/time rejected | PASS |
| 13 | Editing a verified fact invalidates approval | PASS |
| 14 | Source insert invalidates verified parent | PASS |
| 15 | Duplicate source fingerprint rejected | PASS |
| 16 | Non-array `supported_fields` JSON rejected | PASS |
| 17 | Source VERIFIED without verifier/time rejected | PASS |
| 18 | Vietnamese utf8mb4 source title round-trips | PASS |
| 19 | Source update invalidates verified parent | PASS |
| 20 | Source delete invalidates verified parent | PASS |
| 21 | Four invalidation triggers installed | PASS |
| 22 | Product deletion restricted while spec exists | PASS |
| 23 | Workflow query uses `idx_paddle_specs_workflow` | PASS |
| 24 | DOWN removes both new tables | PASS |
| 25 | DOWN removes all invalidation triggers | PASS |
| 26 | Main row counts unchanged across all 15 tables | PASS |

Note: this MariaDB/mysql2 combination reports some CHECK violations with the misleading symbolic code `ER_INNODB_AUTOEXTEND_SIZE_OUT_OF_RANGE`. The statements were rejected as intended. Tests must assert rejection and, when presenting API errors later, map database failures to application validation messages rather than expose driver codes.

## 6. VERIFIED versus Finder-ready

Database-enforced VERIFIED requirements:

- Allowed workflow status.
- Reviewer and review time for `VERIFIED`/`REJECTED`.
- Submitted time for every non-draft state.
- Valid field domains, cross-field relations and JSON container types.
- Verified-source reviewer/time consistency.
- Automatic invalidation after governed changes.

Service-enforced Finder-ready requirements:

- Product is active and belongs to the paddle category.
- At least one active variant has positive current stock.
- Spec status is `VERIFIED`.
- Completeness is at least 75.
- All six scores are present.
- Rubric version is present and supported.
- Rationale has exactly the six expected axes; each has non-empty reason and valid source references.
- At least one referenced source is `VERIFIED`.
- Every populated fact/score is covered by an approved source according to the completeness policy.
- `INTERNAL_REVIEW` evidence includes an evidence note and documented method; the service applies the approved evidence policy.

These semantic cross-row/JSON-reference rules should remain in the service. Implementing them as SQL CHECK constraints is not practical because CHECK cannot query source rows and JSON schema requirements will evolve with rubric versions.

## 7. Exact backup and clone procedure for approval

Use a timestamped directory outside the Git repository. Never put production dumps in source control.

### Backup

1. Confirm identity with a read-only command:

```powershell
mariadb -h <host> -P <port> -u <user> -p -e "SELECT DATABASE(), VERSION();" luzzshop
```

2. Create a consistent full logical backup. `--result-file` avoids PowerShell redirection encoding issues:

```powershell
mariadb-dump -h <host> -P <port> -u <user> -p --single-transaction --quick --routines --triggers --events --hex-blob --default-character-set=utf8mb4 --result-file="D:\secure-backups\luzzshop-YYYYMMDD-HHMMSS.sql" luzzshop
```

3. Create a schema-only companion:

```powershell
mariadb-dump -h <host> -P <port> -u <user> -p --no-data --routines --triggers --events --default-character-set=utf8mb4 --result-file="D:\secure-backups\luzzshop-schema-YYYYMMDD-HHMMSS.sql" luzzshop
```

4. Verify both files are non-empty, hash them with `Get-FileHash -Algorithm SHA256`, and test restoration to a disposable schema before migration approval.

### Clone and restore

1. Choose an explicit disposable name such as `luzzshop_migration_stage_YYYYMMDDHHMMSS`.
2. Verify the name manually and create it with the same charset/collation.
3. Restore the full dump into the clone, not into `luzzshop`:

```powershell
mariadb -h <host> -P <port> -u <user> -p luzzshop_migration_stage_YYYYMMDDHHMMSS --execute="SOURCE D:/secure-backups/luzzshop-YYYYMMDD-HHMMSS.sql"
```

4. Connect explicitly to the clone and run `SELECT DATABASE()` before executing UP.
5. Compare table counts and representative checksums between source and clone.
6. Run UP, constraint tests and application smoke tests on the clone.
7. Export the new tables if testing rollback recovery, run DOWN, then verify all 15 original tables/counts.
8. Drop only the fully resolved clone name after verification. Never construct a DROP target from an unchecked environment variable.

The current automated harness follows the same identity checks and strict schema-name allowlist. It cloned all 15 tables, ran UP/tests/DOWN and removed only its generated clone.

## 8. Migration checklist before production approval

- [ ] Review and approve the two FK policy changes for reviewer/verifier users.
- [ ] Review and approve the four invalidation triggers.
- [ ] Confirm application/service implementation will mirror invalidation and calculate completeness.
- [ ] Confirm Finder-ready query checks live product status and active positive stock.
- [ ] Capture full and schema-only backups outside the repository.
- [ ] Record SHA-256 hashes and prove restore to a new clone.
- [ ] Run the final harness against the same server/version used for deployment.
- [ ] Record pre-migration `SHOW CREATE TABLE` and row counts for all 15 tables.
- [ ] Confirm neither new table nor trigger name already exists.
- [ ] Schedule a short maintenance window because MariaDB DDL implicitly commits.
- [ ] Run UP statement-by-statement and inspect tables, constraints, indexes and triggers.
- [ ] Do not seed real paddle facts until source review is complete.
- [ ] Run read-only regression checks for product listing, detail, stock and checkout queries.
- [ ] Keep DOWN available, but export new-table data before using it because DOWN is destructive.
- [ ] Reconfirm no Backend/Frontend deployment is bundled into the schema-only change.

## 9. Files changed in Phase 3A

- Migration UP: added invalidation triggers and changed two reviewer/verifier FK delete policies.
- Migration DOWN: drops triggers before tables.
- Phase 2 design: documented invalidation and corrected reviewer deletion behavior.
- Test harness: isolated clone, UP/DOWN and constraint/invalidation tests.
- This report.

No Backend or Frontend runtime file was modified. No production table was created, altered, dropped or seeded.
