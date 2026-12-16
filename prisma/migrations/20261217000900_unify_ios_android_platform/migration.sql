-- Unify legacy "iOS" and "Android" platform values into "iOS / Android"
UPDATE "Playthrough"
SET "platform" = 'iOS / Android'
WHERE LOWER(TRIM("platform")) IN ('ios', 'android', 'ios/android');

UPDATE "LibraryEntry"
SET "reviewPlatform" = 'iOS / Android'
WHERE "reviewPlatform" IS NOT NULL
  AND LOWER(TRIM("reviewPlatform")) IN ('ios', 'android', 'ios/android');

DELETE FROM "CustomPlatform"
WHERE LOWER(TRIM("name")) IN ('ios', 'android', 'ios / android', 'ios/android');

UPDATE "User"
SET "defaultLibraryView" = jsonb_set("defaultLibraryView", '{platform}', '"iOS / Android"'::jsonb)
WHERE "defaultLibraryView" IS NOT NULL
  AND LOWER(TRIM(COALESCE("defaultLibraryView"->>'platform', ''))) IN ('ios', 'android', 'ios/android');
