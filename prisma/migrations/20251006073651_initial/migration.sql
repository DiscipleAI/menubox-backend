-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'PAID';

-- AlterTable
ALTER TABLE "payment_transactions" ADD COLUMN     "approvalCode" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "bankRef" TEXT,
ADD COLUMN     "cardSource" TEXT,
ADD COLUMN     "customerEmail" TEXT,
ADD COLUMN     "customerFirstName" TEXT,
ADD COLUMN     "customerLastName" TEXT,
ADD COLUMN     "customerPhone" TEXT,
ADD COLUMN     "detailsData" TEXT,
ADD COLUMN     "discountAmount" DECIMAL(10,2),
ADD COLUMN     "originalAmount" DECIMAL(10,2),
ADD COLUMN     "originalCurrency" TEXT,
ADD COLUMN     "payerAccount" TEXT,
ADD COLUMN     "paymentAmount" DECIMAL(10,2),
ADD COLUMN     "paymentCurrency" TEXT,
ADD COLUMN     "paymentStatusCode" INTEGER,
ADD COLUMN     "paymentType" TEXT,
ADD COLUMN     "refundAmount" DECIMAL(10,2),
ADD COLUMN     "totalAmount" DECIMAL(10,2),
ADD COLUMN     "transactionDate" TEXT,
ADD COLUMN     "transactionOperations" TEXT;

-- AlterTable
ALTER TABLE "restaurant_notifications" ADD COLUMN     "newOrderSoundFile" TEXT NOT NULL DEFAULT '/notification-sound.mp3',
ADD COLUMN     "newOrderVolume" DOUBLE PRECISION NOT NULL DEFAULT 0.6,
ADD COLUMN     "orderReadySound" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "orderReadySoundFile" TEXT NOT NULL DEFAULT '/order-ready-sound.mp3',
ADD COLUMN     "orderReadyVolume" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
ADD COLUMN     "orderStatusSoundFile" TEXT NOT NULL DEFAULT '/notification-sound.mp3',
ADD COLUMN     "orderStatusVolume" DOUBLE PRECISION NOT NULL DEFAULT 0.4,
ADD COLUMN     "paymentSoundFile" TEXT NOT NULL DEFAULT '/notification-sound.mp3',
ADD COLUMN     "paymentVolume" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
ALTER COLUMN "soundVolume" SET DEFAULT 0.7;

-- AlterTable
ALTER TABLE "restaurants" ADD COLUMN     "abaApiKey" TEXT,
ADD COLUMN     "abaMerchantId" TEXT,
ADD COLUMN     "enableRemoteOrdering" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "acceptedPaymentMethods" SET DEFAULT ARRAY['cash']::TEXT[];
