-- Preserve nullable identifiers and existing column collations.
ALTER TABLE products
    ADD CONSTRAINT uq_products_sku UNIQUE (sku),
    ADD CONSTRAINT uq_products_slug UNIQUE (slug);
