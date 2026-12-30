ALTER TABLE "order_items"
ADD COLUMN "categoryIdSnapshot" TEXT;

UPDATE "order_items" AS order_item
SET "categoryIdSnapshot" = product."categoryId"
FROM "products" AS product
WHERE order_item."productId" = product."id";

ALTER TABLE "order_items"
ALTER COLUMN "categoryIdSnapshot" SET NOT NULL;
