ALTER TABLE product_variants
    MODIFY stock INT NOT NULL DEFAULT 0,
    ADD CONSTRAINT chk_variant_stock_nonnegative CHECK (stock >= 0),
    ADD UNIQUE KEY uq_variant_product (variant_id, product_id);

ALTER TABLE order_details
    ADD CONSTRAINT fk_order_detail_variant_product FOREIGN KEY (variant_id, product_id)
        REFERENCES product_variants (variant_id, product_id) ON DELETE RESTRICT ON UPDATE RESTRICT;

CREATE TABLE inventory_movements (
    movement_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    variant_id INT NOT NULL,
    order_id INT NULL,
    actor_user_id INT NULL,
    movement_type ENUM('checkout','cancellation','adjustment','opening','import') NOT NULL,
    stock_before INT NOT NULL,
    stock_after INT NOT NULL,
    quantity_delta INT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    adjustment_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL UNIQUE,
    created_at DATETIME(3) NOT NULL,
    INDEX idx_movement_variant (variant_id, movement_id),
    UNIQUE KEY uq_movement_order_variant (order_id, variant_id, movement_type),
    CONSTRAINT fk_movement_variant FOREIGN KEY (variant_id) REFERENCES product_variants (variant_id) ON DELETE RESTRICT,
    CONSTRAINT fk_movement_order FOREIGN KEY (order_id) REFERENCES orders (order_id) ON DELETE RESTRICT,
    CONSTRAINT fk_movement_actor FOREIGN KEY (actor_user_id) REFERENCES users (user_id) ON DELETE SET NULL,
    CONSTRAINT chk_movement_amounts CHECK (stock_before >= 0 AND stock_after >= 0 AND quantity_delta <> 0
        AND stock_after = stock_before + quantity_delta),
    CONSTRAINT chk_movement_reference CHECK (
        ((movement_type IN ('checkout','cancellation') AND order_id IS NOT NULL)
            OR (movement_type IN ('adjustment','opening','import') AND order_id IS NULL))
        AND ((movement_type = 'adjustment' AND adjustment_key IS NOT NULL)
            OR (movement_type <> 'adjustment' AND adjustment_key IS NULL))
        AND (movement_type <> 'checkout' OR quantity_delta < 0)
        AND (movement_type NOT IN ('cancellation','opening','import') OR quantity_delta > 0)
    )
) ENGINE=InnoDB;
