INSERT INTO materials (material_name, category, unit, unit_price, price_updated_at)
VALUES
    ('Bricks', 'Masonry', 'piece', NULL, NULL),
    ('Cement', 'Masonry', 'bag', NULL, NULL),
    ('Sand', 'Aggregate', 'cubic_ft', NULL, NULL),
    ('Crush', 'Aggregate', 'cubic_ft', NULL, NULL),
    ('Steel', 'Structural', 'kg', NULL, NULL),
    ('Labour', 'Labour', 'day', NULL, NULL),
    ('Paint', 'Finishing', 'liter', NULL, NULL),
    ('Tiles', 'Finishing', 'sq_ft', NULL, NULL),
    ('Electrical Wiring', 'Electrical', 'meter', NULL, NULL),
    ('Plumbing Pipes', 'Plumbing', 'meter', NULL, NULL)
ON CONFLICT (material_name) DO NOTHING;