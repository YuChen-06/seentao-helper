# Testing

Two layers: fast unit tests that run anywhere, and a manual browser check that needs a
logged-in account.

## Unit tests (CI)

```bash
npm ci          # no runtime deps; this only prepares node_modules metadata
npm run build
npm test        # ZIP writer, CRC32, Markdown renderers, identity parsing, naming
npm run check   # metadata, bundle shape, forbidden patterns, secret scan
```

`npm run check` fails if the bundle grows past Greasy Fork's 2 MB limit, contains
`eval`/`new Function`, or matches token/phone patterns.

## Manual browser check

Prereqs: Tampermonkey 5.x, developer mode enabled, "Allow user scripts" enabled for the
extension, and an account that can open the course.

1. Install `seentao-helper.user.js`.
2. Open a course task page (`https://edu.seentao.com/runner_web/student/task`).
3. Click the `S` button → 目录 → 读取课程结构. Expect chapter/project/task tree.
4. 导出 → 仅 Markdown. Expect a ZIP named `<course>-<date>.zip`.
5. 导出 → 导出课程 ZIP, watch the log for `✓` per file, test 取消.

## What was actually verified on 2026-12-14

Environment: Chrome for Testing 156 + Tampermonkey 5.5.1 (extension loaded from a local
copy), logged-in course profile.

| Check | Result |
|---|---|
| Script installs into Tampermonkey | yes (listed in dashboard, v0.1.0 entry) |
| Panel renders on `/runner_web/student/index` | yes |
| Identity bootstrap (`qs` + captured `classId`) | yes, 10 identity fields |
| Structure read | 5 chapters, 8 projects, 123 tasks |
| Markdown export | 16 files, 219 KB ZIP |
| Attachment export (cancelled after 45 s) | 19 files, 0 failures, 48 MB ZIP |
| ZIP integrity | `zipfile.testzip()` clean, UTF-8 names preserved |
| Console errors from the script | none (page's own errors excluded) |

Notes and caveats:

- The automated install flow in the test browser needed developer mode + "allow user
  scripts"; updating the same URL through the dashboard did not always replace the file, so
  the functional run used the freshly built file injected into the same real page with
  minimal `GM_*` shims (`GM_xmlhttpRequest` proxied to a local CORS shim because a page
  `fetch` to OSS is CORS-blocked; Tampermonkey's own API is not).
- `classId` had to be supplied for the test page because the account's `student/index`
  renders an empty course shell without a class context; on a real course page it is
  captured automatically.
- Info-ZIP `unzip` (Info-ZIP 6.0) shows UTF-8 entry names as mojibake unless run with
  `-O UTF-8`; `bsdtar` and Python `zipfile` read them correctly. The archive itself sets
  the UTF-8 flag.
