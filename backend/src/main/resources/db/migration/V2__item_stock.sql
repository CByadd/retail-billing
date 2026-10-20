-- Existing items start at 0 and must be restocked before they can be sold.
ALTER TABLE items ADD COLUMN stock INT NOT NULL DEFAULT 0;
