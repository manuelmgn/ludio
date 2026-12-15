-- CreateEnum
CREATE TYPE "OwnershipStatus" AS ENUM ('OWNED', 'DOWNLOADED', 'BORROWED', 'GIFTED', 'SOLD', 'SUBSCRIPTION');

-- AlterTable
ALTER TABLE "LibraryEntry" ADD COLUMN     "ownership" "OwnershipStatus";
