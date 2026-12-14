# Platform notes (sanitised)

What the userscript relies on. No account identifiers, no signed URLs, no tokens.

## Session model

- The SPA never exposes the session in `document.cookie`; only the WAF cookie `acw_tc`
  is present.
- Base identity lives in `localStorage["qs"]` as JSON:
  `userId, userToken, userName, memberId, schoolId, memberType, orgId`.
- `classId` (the teaching class) is **not** in storage. It appears only in request bodies
  once a class context is open, so the script captures it from real requests.
- Observed on the tested account: the script stores the owning `userId` next to any cached
  `classId`; when `qs.userId` changes (account switch) the cached context and catalog are
  discarded. Other accounts may expose different storage keys.
- Every API call sends the same identity fields as form data (`userType=PLATFORM`,
  `orgType=SCHOOL` are constants in practice), plus endpoint-specific parameters.

## Read-only endpoints used

| Purpose | Method | Path | Extra params |
|---|---|---|---|
| course metadata | POST | `/api/runner/class/teach/class/course/get` | `id = classId` |
| chapters + projects | POST | `/api/runner/class/teach/class/stu/project/list` | `courseVersionId` |
| project + task list | POST | `/api/runner/project/details` | `projectVersionId` |
| task detail / attachments | POST | `/api/runner/tc/project/project/task/get` | `projectVersionId, taskId` |
| quiz detail | GET | `/api/runner/classstudy/student/testDetail/get` | `projectVersionId, taskId, testId` |
| wrong-answer book (published keys) | GET | `/api/runner/classstudy/student/errorbook/list` | same |

`testId` equals `taskId` for task-level quizzes.

## Data shapes

- `project/list` → `[{ id, name, sort, introduction, projectList: [{ id, projectName, projectDesc, projectVersionId, taskNum }] }]`
- `project/details` → `{ project: {...}, subitemList: [{ child: [task...] }] }`
- task → `{ id, name, taskType, taskTypeName, learnState, materialId }`
- `task/get` → `{ extendInfo: { attachmentName, attachmentSize, downloadUrl, suffixName, dbeProjectTrain: { taskGuide, referenceAnswer, ... } } }`
- `testDetail/get` → `{ quizName, questionNum, score, isUnLock, isSubmitQuiz, questionOptions: [{ questionId, questionName, questionType, options: [{ optionId, optionName }], stuOptionIds, isCorrect }] }`
- `errorbook/list` → `{ errorQuestions: [{ questionId, correctOptionIds, ... }] }`

Task types: `1` video, `2` document, `5` quiz, `6` team deliverable, `7` canvas, `11` practice.

## Content encoding

Some authored fields (`taskGuide`, `paintTaskRequire`, `referenceAnswer`) are Base64
encoded Markdown/HTML. The userscript decodes them best-effort for teaching text; the
original attachment remains authoritative.

## Things the script deliberately does not do

- No call to `task/enter`, `task/complete`, `quiz/submit`, score endpoints or anything
  that mutates learning state.
- No attempt to unlock answers. The script reads `isUnLock` only to display answer status; it
  never renders a key the platform did not return.
- Video helper only touches the page's real `<video>` element (opt-in); it never fakes watch
  time or completion, and never calls playback-related platform APIs.

## Stability risks

- `classId` discovery depends on opening a course page at least once; the script caches it
  in `localStorage["seentao-helper.classId"]` only as a user-visible override.
- API paths and field names can change with platform releases; the script fails loudly
  (error in the panel log) instead of writing partial metadata.
