-- CreateIndex
CREATE INDEX "categories_restaurantId_isActive_idx" ON "categories"("restaurantId", "isActive");

-- CreateIndex
CREATE INDEX "categories_restaurantId_order_idx" ON "categories"("restaurantId", "order");

-- CreateIndex
CREATE INDEX "menu_items_restaurantId_categoryId_idx" ON "menu_items"("restaurantId", "categoryId");

-- CreateIndex
CREATE INDEX "menu_items_restaurantId_isAvailable_isActive_idx" ON "menu_items"("restaurantId", "isAvailable", "isActive");

-- CreateIndex
CREATE INDEX "menu_items_categoryId_order_idx" ON "menu_items"("categoryId", "order");

-- CreateIndex
CREATE INDEX "orders_restaurantId_status_createdAt_idx" ON "orders"("restaurantId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "orders_restaurantId_createdAt_idx" ON "orders"("restaurantId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "orders_tableId_status_idx" ON "orders"("tableId", "status");

-- CreateIndex
CREATE INDEX "orders_status_createdAt_idx" ON "orders"("status", "createdAt");
