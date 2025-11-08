/*
  Warnings:

  - You are about to drop the column `image` on the `categories` table. All the data in the column will be lost.
  - You are about to drop the column `order` on the `categories` table. All the data in the column will be lost.
  - You are about to drop the column `image` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `nutritionalInfo` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `options` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `order` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `price` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `variants` on the `menu_items` table. All the data in the column will be lost.
  - You are about to alter the column `basePrice` on the `menu_items` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(10,2)`.
  - You are about to drop the column `notes` on the `order_items` table. All the data in the column will be lost.
  - You are about to drop the column `options` on the `order_items` table. All the data in the column will be lost.
  - You are about to alter the column `unitPrice` on the `order_items` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(10,2)`.
  - You are about to alter the column `totalPrice` on the `order_items` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(10,2)`.
  - You are about to drop the column `customerIP` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `customerLocation` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `deliveryInstructions` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `instructions` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `paidAt` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `paymentMethod` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `paymentStatus` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `servedTime` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `tax` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `tip` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `total` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `transactionId` on the `orders` table. All the data in the column will be lost.
  - You are about to alter the column `subtotal` on the `orders` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(10,2)`.
  - You are about to alter the column `serviceCharge` on the `orders` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(10,2)`.
  - You are about to drop the column `acceptedPaymentMethods` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `address` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `autoCompleteOrders` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `coordinates` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `customization` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `defaultLanguage` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `logo` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `notifications` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `ownerId` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `paymentTiming` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `receiptPrintSize` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `requirePrepayment` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `serviceCharge` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `settings` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `supportedLanguages` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `wifiAccessControl` on the `restaurants` table. All the data in the column will be lost.
  - You are about to alter the column `taxRate` on the `restaurants` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(5,4)`.
  - You are about to drop the column `address` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `permissions` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `restaurantId` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `role` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `uid` on the `users` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[restaurantId,slug]` on the table `categories` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[restaurantId,slug]` on the table `menu_items` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[slug]` on the table `restaurants` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `currentPrice` to the `menu_items` table without a default value. This is not possible if the table is not empty.
  - Made the column `basePrice` on table `menu_items` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `updatedAt` to the `order_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `totalAmount` to the `orders` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "OrderItemStatus" AS ENUM ('PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'CARD', 'MOBILE', 'BANK_TRANSFER', 'CRYPTO', 'OTHER');

-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'REFUNDED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OrderType" ADD VALUE 'TAKEOUT';
ALTER TYPE "OrderType" ADD VALUE 'DELIVERY';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PaymentStatus" ADD VALUE 'PROCESSING';
ALTER TYPE "PaymentStatus" ADD VALUE 'CANCELLED';

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_restaurantId_fkey";

-- DropIndex
DROP INDEX "users_uid_key";

-- AlterTable
ALTER TABLE "categories" DROP COLUMN "image",
DROP COLUMN "order",
ADD COLUMN     "displayOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "metaDescription" TEXT,
ADD COLUMN     "metaTitle" TEXT,
ADD COLUMN     "slug" TEXT;

-- AlterTable
ALTER TABLE "menu_items" DROP COLUMN "image",
DROP COLUMN "nutritionalInfo",
DROP COLUMN "options",
DROP COLUMN "order",
DROP COLUMN "price",
DROP COLUMN "variants",
ADD COLUMN     "calories" INTEGER,
ADD COLUMN     "carbs" DECIMAL(5,2),
ADD COLUMN     "currentPrice" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "displayOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "fat" DECIMAL(5,2),
ADD COLUMN     "fiber" DECIMAL(5,2),
ADD COLUMN     "hasInventory" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "lowStockAlert" INTEGER DEFAULT 5,
ADD COLUMN     "metaDescription" TEXT,
ADD COLUMN     "metaTitle" TEXT,
ADD COLUMN     "protein" DECIMAL(5,2),
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "sodium" DECIMAL(8,2),
ADD COLUMN     "spiceLevel" INTEGER DEFAULT 0,
ADD COLUMN     "stockQuantity" INTEGER DEFAULT 0,
ADD COLUMN     "sugar" DECIMAL(5,2),
ALTER COLUMN "basePrice" SET NOT NULL,
ALTER COLUMN "basePrice" SET DATA TYPE DECIMAL(10,2);

-- AlterTable
ALTER TABLE "order_items" DROP COLUMN "notes",
DROP COLUMN "options",
ADD COLUMN     "preparedAt" TIMESTAMP(3),
ADD COLUMN     "selectedOptions" JSONB DEFAULT '{}',
ADD COLUMN     "selectedVariant" TEXT,
ADD COLUMN     "specialInstructions" TEXT,
ADD COLUMN     "status" "OrderItemStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "unitPrice" SET DATA TYPE DECIMAL(10,2),
ALTER COLUMN "totalPrice" SET DATA TYPE DECIMAL(10,2);

-- AlterTable
ALTER TABLE "orders" DROP COLUMN "customerIP",
DROP COLUMN "customerLocation",
DROP COLUMN "deliveryInstructions",
DROP COLUMN "instructions",
DROP COLUMN "paidAt",
DROP COLUMN "paymentMethod",
DROP COLUMN "paymentStatus",
DROP COLUMN "servedTime",
DROP COLUMN "tax",
DROP COLUMN "tip",
DROP COLUMN "total",
DROP COLUMN "transactionId",
ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "customerId" TEXT,
ADD COLUMN     "deliveryAddress" TEXT,
ADD COLUMN     "deliveryLat" DOUBLE PRECISION,
ADD COLUMN     "deliveryLng" DOUBLE PRECISION,
ADD COLUMN     "deliveryNotes" TEXT,
ADD COLUMN     "discountAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "kitchenNotes" TEXT,
ADD COLUMN     "servedAt" TIMESTAMP(3),
ADD COLUMN     "specialInstructions" TEXT,
ADD COLUMN     "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "tipAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "totalAmount" DECIMAL(10,2) NOT NULL,
ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(10,2),
ALTER COLUMN "serviceCharge" SET DATA TYPE DECIMAL(10,2);

-- AlterTable
ALTER TABLE "restaurants" DROP COLUMN "acceptedPaymentMethods",
DROP COLUMN "address",
DROP COLUMN "autoCompleteOrders",
DROP COLUMN "coordinates",
DROP COLUMN "customization",
DROP COLUMN "defaultLanguage",
DROP COLUMN "logo",
DROP COLUMN "notifications",
DROP COLUMN "ownerId",
DROP COLUMN "paymentTiming",
DROP COLUMN "receiptPrintSize",
DROP COLUMN "requirePrepayment",
DROP COLUMN "serviceCharge",
DROP COLUMN "settings",
DROP COLUMN "supportedLanguages",
DROP COLUMN "wifiAccessControl",
ADD COLUMN     "acceptsOnlineOrders" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "acceptsRemoteOrders" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "addressLine1" TEXT,
ADD COLUMN     "addressLine2" TEXT,
ADD COLUMN     "autoConfirmOrders" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "country" TEXT NOT NULL DEFAULT 'US',
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'USD',
ADD COLUMN     "isPublished" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "logoUrl" TEXT,
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "postalCode" TEXT,
ADD COLUMN     "primaryColor" TEXT NOT NULL DEFAULT '#3B82F6',
ADD COLUMN     "requiresPrepayment" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "secondaryColor" TEXT NOT NULL DEFAULT '#1F2937',
ADD COLUMN     "serviceChargeRate" DECIMAL(5,4) NOT NULL DEFAULT 0.10,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "state" TEXT,
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'UTC',
ADD COLUMN     "website" TEXT,
ALTER COLUMN "taxRate" SET DATA TYPE DECIMAL(5,4);

-- AlterTable
ALTER TABLE "tables" ADD COLUMN     "height" DOUBLE PRECISION,
ADD COLUMN     "isOccupied" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "qrCodeUrl" TEXT,
ADD COLUMN     "shape" TEXT DEFAULT 'square',
ADD COLUMN     "width" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "users" DROP COLUMN "address",
DROP COLUMN "permissions",
DROP COLUMN "restaurantId",
DROP COLUMN "role",
DROP COLUMN "uid",
ADD COLUMN     "avatar" TEXT;

-- CreateTable
CREATE TABLE "restaurant_users" (
    "id" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'STAFF',
    "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "position" TEXT,
    "hireDate" TIMESTAMP(3),
    "salary" DECIMAL(10,2),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,

    CONSTRAINT "restaurant_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_settings" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'string',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "restaurantId" TEXT NOT NULL,

    CONSTRAINT "restaurant_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_payment_methods" (
    "id" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "config" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "restaurantId" TEXT NOT NULL,

    CONSTRAINT "restaurant_payment_methods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_item_options" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL DEFAULT 'single',
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "menuItemId" TEXT NOT NULL,

    CONSTRAINT "menu_item_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_item_option_choices" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priceAdjustment" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "optionId" TEXT NOT NULL,

    CONSTRAINT "menu_item_option_choices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_item_variants" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "menuItemId" TEXT NOT NULL,

    CONSTRAINT "menu_item_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_item_tags" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#3B82F6',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "menuItemId" TEXT NOT NULL,

    CONSTRAINT "menu_item_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_payments" (
    "id" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL DEFAULT 'CASH',
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "transactionId" TEXT,
    "processorResponse" JSONB DEFAULT '{}',
    "processedAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "orderId" TEXT NOT NULL,

    CONSTRAINT "order_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_users_userId_restaurantId_key" ON "restaurant_users"("userId", "restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_token_key" ON "user_sessions"("token");

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_settings_restaurantId_key_key" ON "restaurant_settings"("restaurantId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_payment_methods_restaurantId_method_key" ON "restaurant_payment_methods"("restaurantId", "method");

-- CreateIndex
CREATE UNIQUE INDEX "menu_item_tags_menuItemId_name_key" ON "menu_item_tags"("menuItemId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "categories_restaurantId_slug_key" ON "categories"("restaurantId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "menu_items_restaurantId_slug_key" ON "menu_items"("restaurantId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "restaurants_slug_key" ON "restaurants"("slug");

-- AddForeignKey
ALTER TABLE "restaurant_users" ADD CONSTRAINT "restaurant_users_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_users" ADD CONSTRAINT "restaurant_users_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_settings" ADD CONSTRAINT "restaurant_settings_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_payment_methods" ADD CONSTRAINT "restaurant_payment_methods_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_options" ADD CONSTRAINT "menu_item_options_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_option_choices" ADD CONSTRAINT "menu_item_option_choices_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "menu_item_options"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_variants" ADD CONSTRAINT "menu_item_variants_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_item_tags" ADD CONSTRAINT "menu_item_tags_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
