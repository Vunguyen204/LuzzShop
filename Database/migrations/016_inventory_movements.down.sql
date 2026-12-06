DROP TABLE inventory_movements;

ALTER TABLE order_details DROP FOREIGN KEY fk_order_detail_variant_product;
ALTER TABLE order_details DROP INDEX fk_order_detail_variant_product;

ALTER TABLE product_variants
    DROP CONSTRAINT chk_variant_stock_nonnegative,
    DROP INDEX uq_variant_product,
    MODIFY stock INT NULL DEFAULT 0;
