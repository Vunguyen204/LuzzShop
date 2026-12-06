CREATE TABLE shipping_policy (
    policy_id TINYINT UNSIGNED NOT NULL,
    flat_fee DECIMAL(12,2) NOT NULL,
    free_shipping_threshold DECIMAL(12,2) NOT NULL,
    is_active TINYINT UNSIGNED NOT NULL,
    version INT UNSIGNED NOT NULL DEFAULT 1,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (policy_id),
    CONSTRAINT chk_shipping_policy_singleton CHECK (policy_id = 1),
    CONSTRAINT chk_shipping_policy_values CHECK (
        flat_fee >= 0 AND flat_fee = FLOOR(flat_fee) AND
        free_shipping_threshold >= 0 AND free_shipping_threshold = FLOOR(free_shipping_threshold) AND
        is_active IN (0, 1) AND version > 0
    )
) ENGINE=InnoDB;

INSERT INTO shipping_policy (policy_id, flat_fee, free_shipping_threshold, is_active)
VALUES (1, 30000, 3000000, 1);

ALTER TABLE orders
    ADD COLUMN subtotal DECIMAL(12,2) NULL,
    ADD COLUMN discount_amount DECIMAL(12,2) NULL,
    ADD COLUMN shipping_fee DECIMAL(12,2) NULL,
    ADD COLUMN shipping_scope CHAR(2) NULL,
    ADD COLUMN shipping_policy_version INT UNSIGNED NULL,
    ADD CONSTRAINT chk_orders_shipping_breakdown CHECK (
        (subtotal IS NULL AND discount_amount IS NULL AND shipping_fee IS NULL
            AND shipping_scope IS NULL AND shipping_policy_version IS NULL)
        OR
        (subtotal IS NOT NULL AND discount_amount IS NOT NULL AND shipping_fee IS NOT NULL
            AND shipping_scope IS NOT NULL AND shipping_policy_version IS NOT NULL
            AND subtotal >= 0 AND discount_amount BETWEEN 0 AND subtotal AND shipping_fee >= 0
            AND BINARY shipping_scope = 'VN' AND shipping_policy_version > 0
            AND total_amount = subtotal - discount_amount + shipping_fee)
    );
