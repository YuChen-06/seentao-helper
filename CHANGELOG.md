# Changelog

All notable changes to this project are documented here. Format roughly follows
[Keep a Changelog](https://keepachangelog.com/), versions follow SemVer.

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
