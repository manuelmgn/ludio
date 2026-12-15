-- CreateTable
CREATE TABLE "Companion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Companion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlaythroughCompanion" (
    "playthroughId" TEXT NOT NULL,
    "companionId" TEXT NOT NULL,

    CONSTRAINT "PlaythroughCompanion_pkey" PRIMARY KEY ("playthroughId","companionId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Companion_userId_normalizedName_key" ON "Companion"("userId", "normalizedName");

-- CreateIndex
CREATE INDEX "Companion_userId_name_idx" ON "Companion"("userId", "name");

-- CreateIndex
CREATE INDEX "PlaythroughCompanion_companionId_idx" ON "PlaythroughCompanion"("companionId");

-- AddForeignKey
ALTER TABLE "Companion" ADD CONSTRAINT "Companion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaythroughCompanion" ADD CONSTRAINT "PlaythroughCompanion_playthroughId_fkey" FOREIGN KEY ("playthroughId") REFERENCES "Playthrough"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaythroughCompanion" ADD CONSTRAINT "PlaythroughCompanion_companionId_fkey" FOREIGN KEY ("companionId") REFERENCES "Companion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
