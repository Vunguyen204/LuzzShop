CREATE TABLE vouchers (
    voucher_id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
    discount_type ENUM('percentage','fixed') NOT NULL,
    discount_value DECIMAL(12,2) NOT NULL,
    minimum_subtotal DECIMAL(12,2) NOT NULL,
    maximum_discount DECIMAL(12,2) NULL,
    starts_at DATETIME(3) NOT NULL,
    ends_at DATETIME(3) NOT NULL,
    is_active TINYINT UNSIGNED NOT NULL,
    total_limit INT UNSIGNED NULL,
    per_customer_limit INT UNSIGNED NULL,
    version INT UNSIGNED NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    CONSTRAINT chk_voucher_code CHECK (code REGEXP '^[A-Z0-9-]{3,32}$'),
    CONSTRAINT chk_voucher_rules CHECK (
        discount_value > 0 AND discount_value = FLOOR(discount_value)
        AND (discount_type = 'fixed' OR discount_value <= 100)
        AND minimum_subtotal >= 0 AND minimum_subtotal = FLOOR(minimum_subtotal)
        AND (maximum_discount IS NULL OR (discount_type = 'percentage' AND maximum_discount > 0
            AND maximum_discount = FLOOR(maximum_discount)))
        AND starts_at < ends_at AND is_active IN (0,1) AND version > 0
        AND (total_limit IS NULL OR total_limit > 0)
        AND (per_customer_limit IS NULL OR per_customer_limit > 0)
    )
) ENGINE=InnoDB;

CREATE TABLE voucher_redemptions (
    order_id INT NOT NULL PRIMARY KEY,
    voucher_id INT UNSIGNED NOT NULL,
    user_id INT NOT NULL,
    used_at DATETIME(3) NOT NULL,
    INDEX idx_voucher_customer (voucher_id, user_id),
    CONSTRAINT fk_redemption_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE RESTRICT,
    CONSTRAINT fk_redemption_voucher FOREIGN KEY (voucher_id) REFERENCES vouchers(voucher_id) ON DELETE RESTRICT,
    CONSTRAINT fk_redemption_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

ALTER TABLE orders
    ADD COLUMN voucher_code VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD COLUMN voucher_version INT UNSIGNED NULL,
    ADD CONSTRAINT chk_order_voucher_snapshot CHECK (
        (voucher_code IS NULL AND voucher_version IS NULL)
        OR (voucher_code IS NOT NULL AND voucher_code REGEXP '^[A-Z0-9-]{3,32}$'
            AND voucher_version IS NOT NULL AND voucher_version > 0
            AND discount_amount IS NOT NULL)
    );
