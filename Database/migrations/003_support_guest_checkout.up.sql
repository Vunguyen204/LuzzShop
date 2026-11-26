-- Phase 4D.6A Guest Checkout Support
-- Independent from Paddle Specs migrations 001/002.
-- Existing orders remain unchanged; new guest orders may store user_id = NULL.

ALTER TABLE orders
    MODIFY COLUMN user_id INT NULL,
    ADD COLUMN checkout_token CHAR(36) NULL AFTER payment_method,
    ADD CONSTRAINT uq_orders_checkout_token UNIQUE (checkout_token);
