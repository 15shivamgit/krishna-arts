-- Database-level guards that Prisma cannot express in schema.prisma (MySQL 8.0.16+ enforces CHECK).
-- They back up the service rules: no negative stock, sane prices and amounts (docs/specs/03-data-model.md).

ALTER TABLE `paintings`
  ADD CONSTRAINT `chk_paintings_stock` CHECK (`stock` >= 0),
  ADD CONSTRAINT `chk_paintings_price` CHECK (`price` > 0),
  ADD CONSTRAINT `chk_paintings_size` CHECK (`widthCm` > 0 AND `heightCm` > 0),
  ADD CONSTRAINT `chk_paintings_weight` CHECK (`weightGrams` IS NULL OR `weightGrams` > 0),
  ADD CONSTRAINT `chk_paintings_dispatch` CHECK (`dispatchDays` BETWEEN 0 AND 120);

ALTER TABLE `stock_movements`
  ADD CONSTRAINT `chk_stock_movements_change` CHECK (`change` <> 0);

ALTER TABLE `cart_items`
  ADD CONSTRAINT `chk_cart_items_quantity` CHECK (`quantity` > 0);

ALTER TABLE `orders`
  ADD CONSTRAINT `chk_orders_amounts` CHECK (
    `subtotal` >= 0 AND `shippingCharge` >= 0 AND `total` >= 0
    AND `total` = `subtotal` + `shippingCharge`
  );

ALTER TABLE `order_items`
  ADD CONSTRAINT `chk_order_items_quantity` CHECK (`quantity` > 0),
  ADD CONSTRAINT `chk_order_items_price` CHECK (`unitPrice` >= 0);

-- "Exactly one of orderId / customRequestId" cannot be a CHECK: MySQL refuses CHECKs on columns used
-- by a cascading foreign key (error 3823). The payment services enforce it instead (tested).
ALTER TABLE `payments`
  ADD CONSTRAINT `chk_payments_amount` CHECK (`amount` >= 0);

ALTER TABLE `custom_requests`
  ADD CONSTRAINT `chk_custom_requests_budget` CHECK (
    (`budgetMin` IS NULL OR `budgetMin` >= 0)
    AND (`budgetMax` IS NULL OR `budgetMax` >= 0)
    AND (`budgetMin` IS NULL OR `budgetMax` IS NULL OR `budgetMin` <= `budgetMax`)
  ),
  ADD CONSTRAINT `chk_custom_requests_quote` CHECK (`quotedPrice` IS NULL OR `quotedPrice` > 0),
  ADD CONSTRAINT `chk_custom_requests_advance` CHECK (`advancePercent` IS NULL OR `advancePercent` BETWEEN 0 AND 100),
  ADD CONSTRAINT `chk_custom_requests_days` CHECK (`estimatedDays` IS NULL OR `estimatedDays` > 0);

ALTER TABLE `sequence_counters`
  ADD CONSTRAINT `chk_sequence_counters_last` CHECK (`lastNumber` >= 0);
