/*
  Warnings:

  - The values [REFUNDED] on the enum `OrderStatus` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `displayOrder` on the `categories` table. All the data in the column will be lost.
  - You are about to drop the column `imageUrl` on the `categories` table. All the data in the column will be lost.
  - You are about to drop the column `isVisible` on the `categories` table. All the data in the column will be lost.
  - You are about to drop the column `metaDescription` on the `categories` table. All the data in the column will be lost.
  - You are about to drop the column `metaTitle` on the `categories` table. All the data in the column will be lost.
  - You are about to drop the column `slug` on the `categories` table. All the data in the column will be lost.
  - You are about to drop the column `displayOrder` on the `menu_item_option_choices` table. All the data in the column will be lost.
  - You are about to drop the column `priceAdjustment` on the `menu_item_option_choices` table. All the data in the column will be lost.
  - You are about to drop the column `displayOrder` on the `menu_item_options` table. All the data in the column will be lost.
  - You are about to drop the column `isRequired` on the `menu_item_options` table. All the data in the column will be lost.
  - You are about to drop the column `calories` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `carbs` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `currentPrice` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `displayOrder` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `fat` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `fiber` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `hasInventory` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `imageUrl` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `images` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `lowStockAlert` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `metaDescription` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `metaTitle` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `protein` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `slug` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `sodium` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `spiceLevel` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `stockQuantity` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `sugar` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `menuItemId` on the `order_items` table. All the data in the column will be lost.
  - You are about to drop the column `preparedAt` on the `order_items` table. All the data in the column will be lost.
  - You are about to drop the column `selectedVariant` on the `order_items` table. All the data in the column will be lost.
  - You are about to drop the column `status` on the `order_items` table. All the data in the column will be lost.
  - You are about to drop the column `unitPrice` on the `order_items` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `order_items` table. All the data in the column will be lost.
  - You are about to drop the column `completedAt` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `customerEmail` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `customerId` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `customerName` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `customerPhone` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `deliveryAddress` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `deliveryLat` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `deliveryLng` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `deliveryNotes` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `discountAmount` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `estimatedReadyTime` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `kitchenNotes` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `orderNumber` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `orderType` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `servedAt` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `serviceCharge` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `taxAmount` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `tipAmount` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `totalAmount` on the `orders` table. All the data in the column will be lost.
  - You are about to drop the column `acceptsOnlineOrders` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `acceptsRemoteOrders` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `addressLine1` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `addressLine2` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `autoConfirmOrders` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `city` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `country` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `isPublished` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `postalCode` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `primaryColor` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `requiresPrepayment` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `secondaryColor` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `serviceChargeRate` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `slug` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `state` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `timezone` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `website` on the `restaurants` table. All the data in the column will be lost.
  - You are about to drop the column `height` on the `tables` table. All the data in the column will be lost.
  - You are about to drop the column `isOccupied` on the `tables` table. All the data in the column will be lost.
  - You are about to drop the column `qrCodeUrl` on the `tables` table. All the data in the column will be lost.
  - You are about to drop the column `shape` on the `tables` table. All the data in the column will be lost.
  - You are about to drop the column `width` on the `tables` table. All the data in the column will be lost.
  - You are about to drop the `menu_item_tags` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `menu_item_variants` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `order_payments` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `restaurant_payment_methods` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `restaurant_settings` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `restaurant_users` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `user_sessions` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `users` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `price` to the `menu_item_option_choices` table without a default value. This is not possible if the table is not empty.
  - Added the required column `price` to the `menu_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `itemId` to the `order_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `name` to the `order_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `price` to the `order_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tax` to the `orders` table without a default value. This is not possible if the table is not empty.
  - Added the required column `total` to the `orders` table without a default value. This is not possible if the table is not empty.
  - Added the required column `address` to the `restaurants` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "OrderStatus_new" AS ENUM ('PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'CANCELLED');
ALTER TABLE "orders" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "orders" ALTER COLUMN "status" TYPE "OrderStatus_new" USING ("status"::text::"OrderStatus_new");
ALTER TYPE "OrderStatus" RENAME TO "OrderStatus_old";
ALTER TYPE "OrderStatus_new" RENAME TO "OrderStatus";
DROP TYPE "OrderStatus_old";
ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;

-- DropForeignKey
ALTER TABLE "menu_item_tags" DROP CONSTRAINT "menu_item_tags_menuItemId_fkey";

-- DropForeignKey
ALTER TABLE "menu_item_variants" DROP CONSTRAINT "menu_item_variants_menuItemId_fkey";

-- DropForeignKey
ALTER TABLE "order_items" DROP CONSTRAINT "order_items_menuItemId_fkey";

-- DropForeignKey
ALTER TABLE "order_payments" DROP CONSTRAINT "order_payments_orderId_fkey";

-- DropForeignKey
ALTER TABLE "orders" DROP CONSTRAINT "orders_customerId_fkey";

-- DropForeignKey
ALTER TABLE "restaurant_payment_methods" DROP CONSTRAINT "restaurant_payment_methods_restaurantId_fkey";

-- DropForeignKey
ALTER TABLE "restaurant_settings" DROP CONSTRAINT "restaurant_settings_restaurantId_fkey";

-- DropForeignKey
ALTER TABLE "restaurant_users" DROP CONSTRAINT "restaurant_users_restaurantId_fkey";

-- DropForeignKey
ALTER TABLE "restaurant_users" DROP CONSTRAINT "restaurant_users_userId_fkey";

-- DropForeignKey
ALTER TABLE "user_sessions" DROP CONSTRAINT "user_sessions_userId_fkey";

-- DropIndex
DROP INDEX "categories_restaurantId_slug_key";

-- DropIndex
DROP INDEX "menu_items_restaurantId_slug_key";

-- DropIndex
DROP INDEX "orders_orderNumber_key";

-- DropIndex
DROP INDEX "restaurants_slug_key";

-- AlterTable
ALTER TABLE "categories" DROP COLUMN "displayOrder",
DROP COLUMN "imageUrl",
DROP COLUMN "isVisible",
DROP COLUMN "metaDescription",
DROP COLUMN "metaTitle",
DROP COLUMN "slug",
ADD COLUMN     "order" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "menu_item_option_choices" DROP COLUMN "displayOrder",
DROP COLUMN "priceAdjustment",
ADD COLUMN     "description" TEXT,
ADD COLUMN     "isAvailable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "price" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "pricingType" TEXT NOT NULL DEFAULT 'base_price';

-- AlterTable
ALTER TABLE "menu_item_options" DROP COLUMN "displayOrder",
DROP COLUMN "isRequired",
ADD COLUMN     "requirement" TEXT NOT NULL DEFAULT 'optional',
ALTER COLUMN "type" SET DEFAULT 'single_choice';

-- AlterTable
ALTER TABLE "menu_items" DROP COLUMN "calories",
DROP COLUMN "carbs",
DROP COLUMN "currentPrice",
DROP COLUMN "displayOrder",
DROP COLUMN "fat",
DROP COLUMN "fiber",
DROP COLUMN "hasInventory",
DROP COLUMN "imageUrl",
DROP COLUMN "images",
DROP COLUMN "lowStockAlert",
DROP COLUMN "metaDescription",
DROP COLUMN "metaTitle",
DROP COLUMN "protein",
DROP COLUMN "slug",
DROP COLUMN "sodium",
DROP COLUMN "spiceLevel",
DROP COLUMN "stockQuantity",
DROP COLUMN "sugar",
ADD COLUMN     "image" TEXT,
ADD COLUMN     "order" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "price" DECIMAL(10,2) NOT NULL,
ALTER COLUMN "basePrice" DROP NOT NULL;

-- AlterTable
ALTER TABLE "order_items" DROP COLUMN "menuItemId",
DROP COLUMN "preparedAt",
DROP COLUMN "selectedVariant",
DROP COLUMN "status",
DROP COLUMN "unitPrice",
DROP COLUMN "updatedAt",
ADD COLUMN     "itemId" TEXT NOT NULL,
ADD COLUMN     "name" TEXT NOT NULL,
ADD COLUMN     "price" DECIMAL(10,2) NOT NULL,
ALTER COLUMN "selectedOptions" SET DEFAULT '[]';

-- AlterTable
ALTER TABLE "orders" DROP COLUMN "completedAt",
DROP COLUMN "customerEmail",
DROP COLUMN "customerId",
DROP COLUMN "customerName",
DROP COLUMN "customerPhone",
DROP COLUMN "deliveryAddress",
DROP COLUMN "deliveryLat",
DROP COLUMN "deliveryLng",
DROP COLUMN "deliveryNotes",
DROP COLUMN "discountAmount",
DROP COLUMN "estimatedReadyTime",
DROP COLUMN "kitchenNotes",
DROP COLUMN "orderNumber",
DROP COLUMN "orderType",
DROP COLUMN "servedAt",
DROP COLUMN "serviceCharge",
DROP COLUMN "taxAmount",
DROP COLUMN "tipAmount",
DROP COLUMN "totalAmount",
ADD COLUMN     "servedTime" TIMESTAMP(3),
ADD COLUMN     "tableNumber" TEXT,
ADD COLUMN     "tax" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "total" DECIMAL(10,2) NOT NULL;

-- AlterTable
ALTER TABLE "restaurants" DROP COLUMN "acceptsOnlineOrders",
DROP COLUMN "acceptsRemoteOrders",
DROP COLUMN "addressLine1",
DROP COLUMN "addressLine2",
DROP COLUMN "autoConfirmOrders",
DROP COLUMN "city",
DROP COLUMN "country",
DROP COLUMN "isPublished",
DROP COLUMN "postalCode",
DROP COLUMN "primaryColor",
DROP COLUMN "requiresPrepayment",
DROP COLUMN "secondaryColor",
DROP COLUMN "serviceChargeRate",
DROP COLUMN "slug",
DROP COLUMN "state",
DROP COLUMN "timezone",
DROP COLUMN "website",
ADD COLUMN     "acceptOrders" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "acceptedPaymentMethods" TEXT[] DEFAULT ARRAY['cash', 'card']::TEXT[],
ADD COLUMN     "address" TEXT NOT NULL,
ADD COLUMN     "autoCompleteOrders" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "formattedAddress" TEXT,
ADD COLUMN     "logoName" TEXT,
ADD COLUMN     "logoPath" TEXT,
ADD COLUMN     "logoSize" INTEGER,
ADD COLUMN     "logoType" TEXT,
ADD COLUMN     "orderTimeout" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "paymentTiming" TEXT NOT NULL DEFAULT 'after',
ADD COLUMN     "receiptPrintSize" TEXT NOT NULL DEFAULT 'standard',
ADD COLUMN     "requirePrepayment" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "serviceCharge" DECIMAL(5,4) NOT NULL DEFAULT 0.1;

-- AlterTable
ALTER TABLE "tables" DROP COLUMN "height",
DROP COLUMN "isOccupied",
DROP COLUMN "qrCodeUrl",
DROP COLUMN "shape",
DROP COLUMN "width";

-- DropTable
DROP TABLE "menu_item_tags";

-- DropTable
DROP TABLE "menu_item_variants";

-- DropTable
DROP TABLE "order_payments";

-- DropTable
DROP TABLE "restaurant_payment_methods";

-- DropTable
DROP TABLE "restaurant_settings";

-- DropTable
DROP TABLE "restaurant_users";

-- DropTable
DROP TABLE "user_sessions";

-- DropTable
DROP TABLE "users";

-- DropEnum
DROP TYPE "OrderItemStatus";

-- DropEnum
DROP TYPE "OrderType";

-- DropEnum
DROP TYPE "PaymentMethod";

-- DropEnum
DROP TYPE "PaymentStatus";

-- DropEnum
DROP TYPE "UserRole";

-- CreateTable
CREATE TABLE "restaurant_notifications" (
    "id" TEXT NOT NULL,
    "newOrderSound" BOOLEAN NOT NULL DEFAULT true,
    "orderStatusSound" BOOLEAN NOT NULL DEFAULT true,
    "paymentSound" BOOLEAN NOT NULL DEFAULT true,
    "soundVolume" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "customSoundFile" TEXT NOT NULL DEFAULT '/notification-sound.mp3',
    "enableDesktopNotifications" BOOLEAN NOT NULL DEFAULT true,
    "enableEmailNotifications" BOOLEAN NOT NULL DEFAULT false,
    "emailAddress" TEXT,
    "notificationFrequency" TEXT NOT NULL DEFAULT 'immediate',
    "quietHoursEnabled" BOOLEAN NOT NULL DEFAULT false,
    "quietHoursStartTime" TEXT DEFAULT '22:00',
    "quietHoursEndTime" TEXT DEFAULT '08:00',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "restaurantId" TEXT NOT NULL,

    CONSTRAINT "restaurant_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_wifi_access" (
    "id" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "allowedIPRanges" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "accessDeniedMessage" TEXT NOT NULL DEFAULT 'Please connect to our restaurant WiFi to access the menu.',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "restaurantId" TEXT NOT NULL,

    CONSTRAINT "restaurant_wifi_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_customizations" (
    "id" TEXT NOT NULL,
    "restaurantName" TEXT,
    "headerSubtitle" TEXT,
    "headerDescription" TEXT,
    "welcomeMessage" TEXT,
    "categoryDescription" TEXT,
    "headerIcon" TEXT,
    "categoryEmojis" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "searchPlaceholder" TEXT,
    "showLogo" BOOLEAN NOT NULL DEFAULT true,
    "logoPosition" TEXT NOT NULL DEFAULT 'center',
    "primaryColor" TEXT NOT NULL DEFAULT '#7C3AED',
    "secondaryColor" TEXT NOT NULL DEFAULT '#DB2777',
    "backgroundColor" TEXT NOT NULL DEFAULT '#FAF5FF',
    "textColor" TEXT NOT NULL DEFAULT '#111827',
    "accentColor" TEXT NOT NULL DEFAULT '#F97316',
    "cardBackgroundColor" TEXT NOT NULL DEFAULT '#FFFFFF',
    "borderColor" TEXT NOT NULL DEFAULT '#E5E7EB',
    "priceColor" TEXT NOT NULL DEFAULT '#059669',
    "buttonColor" TEXT NOT NULL DEFAULT '#4F46E5',
    "buttonHoverColor" TEXT NOT NULL DEFAULT '#3730A3',
    "gradientEnabled" BOOLEAN NOT NULL DEFAULT true,
    "gradientDirection" TEXT NOT NULL DEFAULT 'to right',
    "fontFamily" TEXT NOT NULL DEFAULT 'Inter',
    "headerFontSize" TEXT NOT NULL DEFAULT 'text-3xl',
    "itemNameFontSize" TEXT NOT NULL DEFAULT 'text-lg',
    "priceFontSize" TEXT NOT NULL DEFAULT 'text-lg',
    "descriptionFontSize" TEXT NOT NULL DEFAULT 'text-sm',
    "layout" TEXT NOT NULL DEFAULT 'grid',
    "itemsPerRow" INTEGER NOT NULL DEFAULT 2,
    "cardStyle" TEXT NOT NULL DEFAULT 'elevated',
    "spacing" TEXT NOT NULL DEFAULT 'normal',
    "borderRadius" TEXT NOT NULL DEFAULT 'rounded-lg',
    "menuStyle" TEXT NOT NULL DEFAULT 'professional',
    "showPrices" BOOLEAN NOT NULL DEFAULT true,
    "showImages" BOOLEAN NOT NULL DEFAULT true,
    "showDescriptions" BOOLEAN NOT NULL DEFAULT true,
    "showDietaryTags" BOOLEAN NOT NULL DEFAULT true,
    "showCategoryTabs" BOOLEAN NOT NULL DEFAULT true,
    "showSearchBar" BOOLEAN NOT NULL DEFAULT true,
    "pricePosition" TEXT NOT NULL DEFAULT 'bottom-right',
    "priceStyle" TEXT NOT NULL DEFAULT 'bold',
    "currencySymbol" TEXT NOT NULL DEFAULT '$',
    "showCurrency" BOOLEAN NOT NULL DEFAULT true,
    "imageStyle" TEXT NOT NULL DEFAULT 'cover',
    "imageHeight" TEXT NOT NULL DEFAULT 'h-48',
    "showImagePlaceholder" BOOLEAN NOT NULL DEFAULT true,
    "buttonStyle" TEXT NOT NULL DEFAULT 'filled',
    "hoverEffect" TEXT NOT NULL DEFAULT 'scale',
    "showFooter" BOOLEAN NOT NULL DEFAULT true,
    "footerText" TEXT NOT NULL DEFAULT 'Thank you for dining with us!',
    "showContactInfo" BOOLEAN NOT NULL DEFAULT true,
    "customCSS" TEXT,
    "enableAnimations" BOOLEAN NOT NULL DEFAULT true,
    "darkModeSupport" BOOLEAN NOT NULL DEFAULT false,
    "interfaceStyle" TEXT NOT NULL DEFAULT 'modern',
    "scrollingTabs" BOOLEAN NOT NULL DEFAULT true,
    "categoryIcons" BOOLEAN NOT NULL DEFAULT true,
    "popularBadges" BOOLEAN NOT NULL DEFAULT true,
    "likeButton" BOOLEAN NOT NULL DEFAULT true,
    "ratingDisplay" BOOLEAN NOT NULL DEFAULT true,
    "prepTimeDisplay" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "restaurantId" TEXT NOT NULL,

    CONSTRAINT "restaurant_customizations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_notifications_restaurantId_key" ON "restaurant_notifications"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_wifi_access_restaurantId_key" ON "restaurant_wifi_access"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_customizations_restaurantId_key" ON "restaurant_customizations"("restaurantId");

-- AddForeignKey
ALTER TABLE "restaurant_notifications" ADD CONSTRAINT "restaurant_notifications_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_wifi_access" ADD CONSTRAINT "restaurant_wifi_access_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "menu_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_customizations" ADD CONSTRAINT "restaurant_customizations_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
