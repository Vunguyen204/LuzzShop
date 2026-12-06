ALTER TABLE users
    ADD COLUMN is_locked TINYINT UNSIGNED NOT NULL DEFAULT 0,
    ADD CONSTRAINT chk_users_is_locked CHECK (is_locked IN (0, 1));
