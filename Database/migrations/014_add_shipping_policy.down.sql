ALTER TABLE orders
    DROP CONSTRAINT chk_orders_shipping_breakdown,
    DROP COLUMN shipping_policy_version,
    DROP COLUMN shipping_scope,
    DROP COLUMN shipping_fee,
    DROP COLUMN discount_amount,
    DROP COLUMN subtotal;

DROP TABLE shipping_policy;
