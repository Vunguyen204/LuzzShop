-- Safe rollback guard: DOWN is allowed only before any order uses v1 guest/idempotency data.
-- The first ALTER fails atomically when such rows exist; it never rewrites or deletes them.

ALTER TABLE orders
    ADD CONSTRAINT chk_orders_003_down_safe
    CHECK (user_id IS NOT NULL AND checkout_token IS NULL);

ALTER TABLE orders
    DROP CONSTRAINT chk_orders_003_down_safe,
    DROP INDEX uq_orders_checkout_token,
    DROP COLUMN checkout_token,
    MODIFY COLUMN user_id INT NOT NULL;
