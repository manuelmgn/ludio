<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Workflow Rules

- **Always commit when finishing a task**: After completing and verifying any change, always create a clean conventional commit in git before finishing your response. Never leave completed work uncommitted.

## Code Quality, Reuse & Resource Optimization

Write clean, minimal, reusable code on the first pass — never duplicate logic or markup and never leave dead exports, unused helpers, or overfetching queries behind:

- **Search & reuse before creating**: Before writing any new UI block, hook, Server Action pattern, or Prisma query, check the shared modules below and reuse or generalize them.
- **Extract on repetition**: Whenever a non-trivial UI pattern or backend helper appears in 2+ places, extract it into a focused shared component, hook, or `src/lib/` module right away.
- **Zero dead code**: Remove unused exports, obsolete components, and redundant branches as part of the task.
- **Optimize queries & resources**:
  - Always use minimal Prisma `select` projections (never fetch `summary`, `storyline`, `screenshots`, `artworks`, or full relations when only card/header fields are needed).
  - Run independent DB/API reads in parallel with `Promise.all(...)`.
  - Keep request-scoped lookups memoized with React `cache()` (e.g. `getAuthenticatedUser()`).
  - Never expose `passwordHash` or internal DB errors to clients; apply `rateLimit()` to auth, uploads, external API calls, and heavy exports; validate all inputs and file magic bytes server-side.

## Shared Building Blocks (Reuse These First)

- **UI primitives (`src/components/ui/`)**: `Button`, `Input`, `PasswordInput`, `Select` (supports `variant="compact"`), `FileInput`, `AlertBanner`, `BrandLogo`, `GameCover`, `GameCard`, `GlassPanel`, `ImageLightbox`, `Modal`, `PageShell` (`PageContainer`, `EmptyState`), `PageLoadingShell`, `Skeleton`, `StarRating`, `StatusBadge`, `Toast`.
- **Game & PWA composites (`src/components/game/`, `src/components/pwa/`)**: `GameSubpageHeader`, `NotInLibraryState`, `PlaythroughAcquisitionFields`, `IosInstallSteps`.
- **Hooks (`src/hooks/`)**: `useTransientMessage` (auto-clearing status/error messages with timer cleanup).
- **Server Action & revalidation helpers (`src/lib/`)**:
  - `src/lib/action-helpers.ts`: `UNAUTHENTICATED_ERROR`, `requireActionUser()`, `verifyOwnedLibraryEntry()`, `rateLimitError()`.
  - `src/lib/revalidate.ts`: `revalidateLibraryGame()`, `revalidateGameSubpage()`, `revalidateSettingsPaths()`.
  - `src/lib/rate-limit.ts`: `rateLimit(scope, limit, windowMs)` (bounded in-memory sliding window).
  - `src/lib/storage.ts`: `uploadImage()` (magic-byte + size validated, UUID filename), `uploadImportMedia()` (image/MP4/MOV/WebM validation) and `deleteLocalUpload()`.
- **Queries, selects & domain utils (`src/lib/`)**:
  - `src/lib/queries/user-catalog.ts`: `getUserCatalogOptions(userId)` (parallel custom platforms, stores, plans).
  - `src/lib/prisma-selects.ts`: `GAME_CARD_SELECT`, `GAME_SUBPAGE_SELECT`, `LATEST_PLAYTHROUGH_SELECT`.
  - `src/lib/igdb-format.ts`: `GAME_METADATA_STALE_MS`, `isGameMetadataStale()`, `formatIGDBImageUrl()`, `formatIGDBImageList()`, `extractUniqueNames()`, `parseIGDBCoreFields()`.
  - `src/lib/validation.ts`: `isValidEmail`, `isValidUsername`, `parsePrivacyLevel`, `parseOptionalPrice`, `isValidDateRange`, `normalizeTextInput`, `normalizeRating`, `normalizePrice`, `normalizePartialDateString`.
  - `src/lib/prisma.ts`: `prisma`, `isPrismaUniqueConstraintError()`.
  - `src/lib/game-utils.ts`: `STATUS_META`, `PRIVACY_I18N_KEY`, `PRIVACY_OPTIONS`, currency/date/platform formatters, alphabetical sorters.

## Unified Page Transitions & Loading Convention

All existing and future pages automatically inherit unified transitions and loading states:

- **Automatic page transitions**: `src/app/layout.tsx` wraps all routes in `<PageTransitionShell>` (`src/components/layout/PageTransitionShell.tsx`), keyed by `pathname`, using React 19 `<ViewTransition>` with a CSS fallback for unsupported browsers and full `prefers-reduced-motion` support. Do **not** add per-page entrance animations or nested `template.tsx` transition wrappers.
- **Directional navigation**: Use `<Link transitionTypes={["nav-forward"]}>` when drilling deeper into a detail/sub-view, and `<Link transitionTypes={["nav-back"]}>` on back/breadcrumb links. Peer navigation links (`Navbar`, `BottomNav`) should omit `transitionTypes` so they use the default cross-fade + subtle lift.
- **Unified loading states**: Route `loading.tsx` files render `<PageLoadingShell variant="..." label="..." />` from `src/components/ui/PageLoadingShell.tsx`. The root fallback uses `variant="home"`; routes with a distinct layout use their matching variant (including `import`), and generic routes use `variant="generic"`. Build decorative geometry with the shared `Skeleton` primitive so shimmer, reduced-motion behavior, accessibility and Suspense handoffs stay consistent.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
