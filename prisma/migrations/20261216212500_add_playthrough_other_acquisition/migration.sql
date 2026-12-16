-- CreateEnum
CREATE TYPE "OtherAcquisitionType" AS ENUM ('DOWNLOADED', 'BORROWED');

-- AlterTable
ALTER TABLE "Playthrough" ADD COLUMN     "otherAcquisition" "OtherAcquisitionType";
