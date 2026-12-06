ALTER TABLE users
    DROP CONSTRAINT chk_users_is_locked,
    DROP COLUMN is_locked;
