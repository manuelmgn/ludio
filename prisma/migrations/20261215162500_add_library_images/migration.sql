-- CreateTable
CREATE TABLE "LibraryImage" (
    "id" TEXT NOT NULL,
    "libraryEntryId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "caption" TEXT,
    "privacyLevel" "PrivacyLevel" NOT NULL DEFAULT 'PRIVATE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LibraryImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LibraryImage_libraryEntryId_idx" ON "LibraryImage"("libraryEntryId");

-- AddForeignKey
ALTER TABLE "LibraryImage" ADD CONSTRAINT "LibraryImage_libraryEntryId_fkey" FOREIGN KEY ("libraryEntryId") REFERENCES "LibraryEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
