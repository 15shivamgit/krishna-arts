# Data Model (MySQL)

- **users:** id, name, email, phone, password_hash, role (customer/admin), created_at
- **addresses:** id, user_id, full_name, phone, line1, line2, city, state, pincode, country, is_default
- **password_resets:** id, user_id, token_hash, expires_at, used_at
- **categories:** id, name_en, name_hi, slug
- **paintings:** id, slug, title_en, title_hi, description_en, description_hi, category_id, price, size, material, stock, is_featured, is_published, is_sold, created_at, updated_at
- **painting_images:** id, painting_id, image_url, sort_order
- **cart_items:** id, user_id, painting_id, quantity
- **orders:** id, order_number, user_id, address_snapshot (JSON), subtotal, shipping_charge, total, payment_status (pending/paid/failed/refunded), order_status (placed/packed/shipped/delivered/cancelled), shipping_zone, courier_name, tracking_number, created_at
- **order_items:** id, order_id, painting_id, title_snapshot, price_snapshot, quantity
- **payments:** id, order_id (nullable), custom_request_id (nullable), amount, kind (full/advance/balance), status, razorpay_order_id, razorpay_payment_id, created_at
- **custom_requests:** id, user_id, description, size, colors, budget, needed_by, status, quoted_price, advance_percent, estimated_days, admin_message, courier_name, tracking_number, created_at
- **custom_request_images:** id, request_id, image_url
- **contact_messages:** id, name, email, phone, message, created_at
- **media_items:** id, type (news/mela/visit), title_en, title_hi, url, date
- **settings:** key, value (whatsapp, phone, email, shipping rates, social links, banner)

Notes: store money as integer paise or DECIMAL(10,2), never float. Unique index on users.email, paintings.slug, orders.order_number, payments.razorpay_payment_id. snapshot title/price in order_items so old orders never change. Add indexes on foreign keys and on paintings(category_id, is_published).
