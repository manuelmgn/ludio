-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PlaythroughStatus" ADD VALUE 'NOT_STARTED';
ALTER TYPE "PlaythroughStatus" ADD VALUE 'CASUAL';
ALTER TYPE "PlaythroughStatus" ADD VALUE 'INFINITE';

-- AlterTable
ALTER TABLE "LibraryEntry" ADD COLUMN     "isFavorite" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "quickNotes" TEXT;

-- AlterTable
ALTER TABLE "PlaythroughJournalEntry" ADD COLUMN     "isReview" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "title" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "displayName" TEXT;

-- CreateIndex
CREATE INDEX "LibraryEntry_userId_isFavorite_idx" ON "LibraryEntry"("userId", "isFavorite");

-- Backfill: GameCanvas (text + images) -> LibraryEntry.quickNotes
UPDATE "LibraryEntry" le
SET "quickNotes" = NULLIF(TRIM(BOTH E'\n' FROM CONCAT_WS(E'\n\n',
  NULLIF(gc."content", ''),
  (SELECT STRING_AGG('![](' || ci."url" || ')', E'\n' ORDER BY ci."createdAt")
     FROM "CanvasImage" ci WHERE ci."canvasId" = gc."id")
)), '')
FROM "GameCanvas" gc
WHERE gc."libraryEntryId" = le."id" AND le."quickNotes" IS NULL;

-- Backfill: legacy game-level JournalEntry (text + images) appended to quickNotes
UPDATE "LibraryEntry" le
SET "quickNotes" = NULLIF(TRIM(BOTH E'\n' FROM CONCAT_WS(E'\n\n---\n\n',
  NULLIF(le."quickNotes", ''),
  NULLIF(CONCAT_WS(E'\n\n',
    NULLIF(je."content", ''),
    (SELECT STRING_AGG('![](' || ji."localUrl" || ')', E'\n' ORDER BY ji."createdAt")
       FROM "JournalImage" ji WHERE ji."journalEntryId" = je."id")
  ), '')
)), '')
FROM "JournalEntry" je
WHERE je."libraryEntryId" = le."id";

-- Backfill: keep legacy game-level rating on the latest playthrough when none has one
UPDATE "Playthrough" p
SET "rating" = le."rating"
FROM "LibraryEntry" le
WHERE p."libraryEntryId" = le."id"
  AND le."rating" IS NOT NULL
  AND p."id" = (SELECT p2."id" FROM "Playthrough" p2 WHERE p2."libraryEntryId" = le."id" ORDER BY p2."updatedAt" DESC LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM "Playthrough" p3 WHERE p3."libraryEntryId" = le."id" AND p3."rating" IS NOT NULL);
