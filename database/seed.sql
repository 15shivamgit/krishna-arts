-- Sample data for development only. Change the admin password after first login.
-- Admin login: admin@krishnaarts.com / Admin@12345
INSERT INTO users (name, email, phone, password_hash, role)
VALUES ('Admin', 'admin@krishnaarts.com', '9999999999', '$2b$10$FuzDyPvYBJBCDRYtDgr5du/uEiMwvD45ytkboARk/Z5r3LFUKNDoa', 'admin');

INSERT INTO categories (id, name_en, name_hi, slug) VALUES
  (1, 'Radha Krishna', 'राधा कृष्ण', 'radha-krishna'),
  (2, 'Peacock', 'मोर', 'peacock');

INSERT INTO paintings (slug, title_en, title_hi, description_en, category_id, price, size, material, stock, is_featured, is_published, updated_at) VALUES
  ('radha-krishna-gold-foil', 'Radha Krishna Gold Foil', 'राधा कृष्ण गोल्ड फॉइल', 'Handmade gold foil painting of Radha and Krishna.', 1, 8500.00, '18x24 in', 'Canvas, gold foil', 1, true, true, NOW()),
  ('peacock-feather-art', 'Peacock Feather Art', 'मोर पंख कला', 'Gold foil peacock feather on canvas.', 2, 4500.00, '12x16 in', 'Canvas, gold foil', 1, true, true, NOW()),
  ('golden-peacock-pair', 'Golden Peacock Pair', 'सुनहरा मोर जोड़ा', 'A pair of peacocks in gold foil.', 2, 6500.00, '16x20 in', 'Canvas, gold foil', 1, false, true, NOW());
