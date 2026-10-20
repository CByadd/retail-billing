-- Barcode / short code for scanner and keyboard billing (optional, unique when set).
ALTER TABLE items ADD COLUMN code VARCHAR(64);
CREATE UNIQUE INDEX ux_items_code ON items (code);

-- Walk-in customers: phone is optional.
ALTER TABLE orders ALTER COLUMN phone DROP NOT NULL;
