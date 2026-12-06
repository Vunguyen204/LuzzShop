ALTER TABLE orders
    DROP CONSTRAINT chk_order_voucher_snapshot,
    DROP COLUMN voucher_version,
    DROP COLUMN voucher_code;

DROP TABLE voucher_redemptions;
DROP TABLE vouchers;
