-- Indexes for foreign keys used in frequent lookups
CREATE INDEX IF NOT EXISTS "Playthrough_libraryEntryId_idx" ON "Playthrough"("libraryEntryId");
CREATE INDEX IF NOT EXISTS "PlaythroughJournalEntry_playthroughId_idx" ON "PlaythroughJournalEntry"("playthroughId");
CREATE INDEX IF NOT EXISTS "JournalImage_journalEntryId_idx" ON "JournalImage"("journalEntryId");
CREATE INDEX IF NOT EXISTS "CanvasImage_canvasId_idx" ON "CanvasImage"("canvasId");
CREATE INDEX IF NOT EXISTS "ListItem_listId_idx" ON "ListItem"("listId");
CREATE INDEX IF NOT EXISTS "CustomPlatform_userId_idx" ON "CustomPlatform"("userId");
CREATE INDEX IF NOT EXISTS "Store_userId_idx" ON "Store"("userId");
CREATE INDEX IF NOT EXISTS "Plan_userId_idx" ON "Plan"("userId");

-- Prevent duplicate store/plan names per user (case-sensitive race protection;
-- the application-level check is case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS "Store_name_userId_key" ON "Store"("name", "userId");
CREATE UNIQUE INDEX IF NOT EXISTS "Plan_name_userId_key" ON "Plan"("name", "userId");
