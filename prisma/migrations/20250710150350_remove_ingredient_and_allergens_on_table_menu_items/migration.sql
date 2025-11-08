/*
  Warnings:

  - You are about to drop the column `allergens` on the `menu_items` table. All the data in the column will be lost.
  - You are about to drop the column `ingredients` on the `menu_items` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "menu_items" DROP COLUMN "allergens",
DROP COLUMN "ingredients";
