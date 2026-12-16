-- AlterTable
ALTER TABLE "Playthrough" ADD COLUMN     "purchaseGifted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "saleGifted" BOOLEAN NOT NULL DEFAULT false;
