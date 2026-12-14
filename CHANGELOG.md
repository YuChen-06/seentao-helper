# Changelog

All notable changes to this project are documented here. Format roughly follows
[Keep a Changelog](https://keepachangelog.com/), versions follow SemVer.

## [0.2.6] — 2026-12-14

### Fixed

- Task navigation now resolves only after the platform really switched tasks; the old
  breakpoint is kept when the click is ambiguous, unmatched or a no-op.
- Identity cache is dropped when the platform account changes; classId overrides are
  bound to the owning user; stale catalogs no longer survive a re-login.
- Removed the duplicate fetch/XHR patch and production debug globals; the page hook now
  publishes only `classId`. Test helpers load only with `seentao-helper.testMode=1`.
- Inline images in teaching text are actually downloaded, type-checked, deduplicated and
  rewritten to package-relative paths (the old `includeInlineImages` switch was inert).
  Images shared by two chapters link back with `../0N-chapter/图片/...`.
- Downloads: abort in-flight requests on cancel, stop retrying after cancel, reject HTML
  responses, validate PDF/PPTX/image magic bytes, enforce a per-file size limit.
- Release workflow also checks CHANGELOG and bundle size/no-eval; repo docs refreshed.

## [0.2.5] — 2026-12-14

### Changed

- Version bump to verify the Greasy Fork source-sync pipeline end to end.

## [0.2.4] — 2026-12-14

### Published

- Greasy Fork: https://greasyfork.org/zh-CN/scripts/610818
- GitHub release with the same `seentao-helper.user.js`.

### Changed

- Script name unified as "Seentao Helper — 新道云学习助手" for the Greasy Fork listing.

## [0.2.3] — 2026-12-14

### Added

- Tag-driven release workflow: verifies the tag equals `@version` and uploads
  `seentao-helper.user.js` to the GitHub Release.

## [0.2.2] — 2026-12-14

### Fixed (review)

- Playback persistence and seeking now require the video helper to be enabled;
  nothing seeks when the feature is off.
- Auto-advance no longer deletes the saved position before the task actually changes.
- Task navigation requires a single visible match and warns on ambiguity or no-op clicks.
- Position saving ignores tiny backward seeks, saves on pause, and binds to the video's task.
- Removed the shipped `setPosition` helper from the public API surface.
- Added a "上一个" control to match the documented behaviour.
- `check` now validates update/download URLs, package.json and CHANGELOG versions.

## [0.2.1] — 2026-12-14

### Changed

- Userscript metadata now carries `@homepageURL`, `@updateURL`, `@downloadURL`
  (raw `main`), so Tampermonkey can auto-update outside Greasy Fork.
- No behavioural change.

## [0.2.0] — 2026-12-14

### Added

- Video helper (off by default): chapter video queue, continuous playback, previous/next,
  resume from a saved position, stop.
- Task filters in the tree: type (documents/video/quiz/practice) and completion state.
- Debug helpers (`setCatalog`, `setPosition`, `debug`) used by the browser harness.

### Verified

- Synthetic browser harness with a real `<video>` element: queue start, resume seek,
  `ended` auto-advance to the next task, stop.
- Real course structure still reads 5 chapters / 8 projects / 123 tasks.

### Notes

- Video features only control the page's real `<video>`; they never alter platform
  learning records or fabricate watch time.
- Background playback cannot be guaranteed; the wording in the panel says so.

## [0.1.0] — 2026-12-14

First working build, verified on live course pages (read-only).

### Added

- Course outline: chapters → projects → tasks, with task type badges.
- Identity bootstrap: reads the page's own `qs` localStorage entry and captures
  `classId` from real API request bodies (no token copying, no network replay).
- Attachment discovery from task detail (`downloadUrl`, name, size, type).
- Download queue: configurable concurrency (1–4), retry, cancel, per-file log.
- Markdown export: course index, chapter README, teaching content, question bank.
- ZIP packaging in-browser: stored (uncompressed) entries, UTF-8 names, relative paths.
- Question bank: stem, options, my answer, platform-confirmed answer (error book or
  platform-correct verdict), analysis when the platform provides it; otherwise
  explicitly marked `未确认`.
- Settings persisted locally (concurrency, include videos, only learned tasks).
- Read-only by construction: only structure/task/quiz/detail GET/POST endpoints.

### Verified

- Structure read: 5 chapters, 8 projects, 123 tasks.
- Markdown-only export: 16 files, 219 KB.
- Attachment export (cancelled after 45 s): 19 files, 0 failures, 48 MB ZIP, integrity OK.
- Question bank generated for all 9 quizzes (279 questions).

### Hardening after review

- Build output no longer embeds a date (reproducible bundle, CI stays green).
- Login token is never placed on `window` or returned by `SeentaoHelper.identity`;
  only `classId` and non-sensitive identity fields are exposed.
- ZIP writer rejects >65,535 entries and >4 GB totals instead of wrapping offsets.
- Requests use timeouts/abort and validate HTTP status + content type.
- SPA re-renders re-mount the panel via MutationObserver; export is re-entrancy guarded.
- `project.projectVersionId || project.id`; content fields decoded explicitly.
- Duplicate ZIP paths, filename byte limits, and cancel semantics handled.

### Known limitations

- Answer keys are locked by the platform (`isUnLock = 0`); only error-book answers and
  platform-confirmed correct answers are exported.
- Practice simulators and canvas editors are not archived (text + reference images only).
- No subtitle generation; platform transcripts are empty for the tested course.
- Large courses produce large in-memory ZIPs (uncompressed).
