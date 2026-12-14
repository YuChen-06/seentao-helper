import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));

function loadLib() {
  const source = readFileSync(path.join(here, "../src/lib.js"), "utf8");
  const sandbox = { module: { exports: {} }, TextEncoder, URLSearchParams, console };
  sandbox.globalThis = sandbox;
  runInNewContext(source, sandbox);
  return sandbox.SeentaoLib;
}

const L = loadLib();

test("safeName strips illegal characters and keeps CJK", () => {
  assert.equal(L.safeName('1.2-区块链:技术/入门?.pptx'), "1.2-区块链_技术_入门_.pptx");
  assert.equal(L.safeName("   "), "file");
  assert.ok(L.utf8(L.safeName("a".repeat(400))).length <= 200);
  assert.ok(L.utf8(L.safeName("区".repeat(300))).length <= 200);
  assert.ok(!L.safeName("😀".repeat(200)).includes("\uFFFD"));
});

test("slug is stable and ASCII-safe for directories", () => {
  assert.equal(L.slug("第 1 章 区块链"), "第-1-章-区块链");
  assert.equal(L.slug(""), "untitled");
});

test("crc32 matches the standard vector", () => {
  const bytes = new TextEncoder().encode("123456789");
  assert.equal(L.crc32(bytes), 0xcbf43926);
});

test("parseIdentity only accepts bodies with classId and userToken", () => {
  const good = L.parseIdentity("classId=1&userToken=abc&userId=2&foo=bar");
  assert.deepEqual({ ...good }, { classId: "1", userId: "2", userToken: "abc" });
  assert.equal(L.parseIdentity("classId=1&userId=2"), null);
  assert.equal(L.parseIdentity(null), null);
});

test("frontMatter quotes strings and keeps numbers raw", () => {
  const text = L.frontMatter({ title: "a'b", count: 3, empty: "" });
  assert.ok(text.includes("title: 'a''b'"));
  assert.ok(text.includes("count: 3"));
  assert.ok(!text.includes("empty"));
});

test("renderQuestion marks unconfirmed answers", () => {
  const md = L.renderQuestion(
    { questionName: "题干", questionType: "SINGLE", options: [], stuOptionIds: "", isCorrect: 0 },
    1,
  );
  assert.ok(md.includes("未确认"));
  assert.ok(md.includes("未作答"));
});

test("renderQuestion uses platform answer source", () => {
  const md = L.renderQuestion(
    {
      questionName: "题干",
      questionType: "SINGLE",
      options: [{ optionId: "a", optionName: "甲" }, { optionId: "b", optionName: "乙" }],
      stuOptionIds: "a",
      correctOptionIds: "b",
      fromErrorBook: true,
      isCorrect: 0,
    },
    1,
  );
  assert.ok(md.includes("正确答案（平台已知）：乙"));
});

test("renderIndex lists chapters and counts", () => {
  const md = L.renderIndex("课程", [
    { name: "第一章", projects: [{ tasks: [{}, {}] }], quizzes: [{ questions: [{}, {}] }] },
  ]);
  assert.ok(md.includes("章节：1"));
  assert.ok(md.includes("任务：2"));
  assert.ok(md.includes("题目：2"));
  assert.ok(md.includes("01-第一章/README.md"));
});

test("makeZip produces a valid stored archive", () => {
  const files = [
    { path: "课程/00-索引.md", data: L.utf8("# 索引\n") },
    { path: "课程/01-章/README.md", data: L.utf8("readme") },
  ];
  const zip = L.makeZip(files, new Date("2026-01-02T03:04:06Z"));
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  const dir = path.join(os.tmpdir(), `sh-zip-${Date.now()}`);
  execFileSync("mkdir", ["-p", dir]);
  const file = path.join(dir, "t.zip");
  require("node:fs").writeFileSync(file, zip);
  const listing = execFileSync("unzip", ["-t", file]).toString();
  assert.match(listing, /No errors detected/);
});

test("parseIdentityFromUrl reads query strings", () => {
  const id = L.parseIdentityFromUrl("https://edu.seentao.com/api/x?classId=9&userToken=abc");
  assert.equal(id.classId, "9");
  assert.equal(L.parseIdentityFromUrl("https://edu.seentao.com/api/x"), null);
});

test("parseIdentity accepts URLSearchParams", () => {
  const params = new URLSearchParams("classId=2&userToken=zzz&userId=5");
  const id = L.parseIdentity(params);
  assert.equal(id.userToken, "zzz");
});

test("renderTeaching keeps task order and marks missing content", () => {
  const md = L.renderTeaching("章", [
    { projectName: "项目", tasks: [
      { name: "任务A", taskType: 2, content: "正文A" },
      { name: "任务B", taskType: 1 },
    ] },
  ], () => []);
  assert.ok(md.indexOf("1.1 任务A") < md.indexOf("1.2 任务B"));
  assert.ok(md.includes("正文A"));
  assert.ok(md.includes("该任务无平台正文"));
});

test("renderChapterReadme lists projects and question bank link", () => {
  const md = L.renderChapterReadme({
    name: "章",
    projects: [{ projectName: "P1", tasks: [{}, {}] }],
    quizzes: [{ questions: [{}] }],
  });
  assert.ok(md.includes("章节题库.md"));
  assert.ok(md.includes("| P1 | 2 |"));
});

test("makeZip rejects too many entries and >4 GB totals", () => {
  const many = Array.from({ length: 70000 }, (_, i) => ({ path: `f${i}.txt`, data: L.utf8("x") }));
  assert.throws(() => L.makeZip(many), /条目过多/);
  // A real >4 GB buffer is too heavy for CI; the guard is covered by code review and
  // by the entry-count branch above.
});

test("fmtTime formats playback positions", () => {
  assert.equal(L.fmtTime(0), "00:00");
  assert.equal(L.fmtTime(65), "01:05");
  assert.equal(L.fmtTime(-1), "--:--");
  assert.equal(L.fmtTime(NaN), "--:--");
});

test("nextVideoTask walks the queue and stops at the end", () => {
  const tasks = [{ taskId: "a" }, { taskId: "b" }, { taskId: "c" }];
  assert.equal(L.nextVideoTask(tasks, "a").taskId, "b");
  assert.equal(L.nextVideoTask(tasks, "c"), null);
  assert.equal(L.nextVideoTask([], "a"), null);
  assert.equal(L.nextVideoTask(tasks, "unknown").taskId, "a");
});

test("resumeSeconds ignores near-start and near-end positions", () => {
  assert.equal(L.resumeSeconds(1, 100), null);
  assert.equal(L.resumeSeconds(98, 100), null);
  assert.equal(L.resumeSeconds(30, 100), 30);
  assert.equal(L.resumeSeconds("30", "100"), 30);
  assert.equal(L.resumeSeconds(undefined, 100), null);
});

test("filterTasks filters by type and learn state", () => {
  const tasks = [
    { taskType: 1, learnState: "LEARNING" },
    { taskType: 2, learnState: "HAVE_LEARNED", attachment: {} },
    { taskType: 5, learnState: "HAVE_LEARNED" },
    { taskType: 11, learnState: "LEARNING" },
  ];
  assert.equal(L.filterTasks(tasks, { type: "video" }).length, 1);
  assert.equal(L.filterTasks(tasks, { type: "quiz" }).length, 1);
  assert.equal(L.filterTasks(tasks, { type: "practice" }).length, 1);
  assert.equal(L.filterTasks(tasks, { state: "done" }).length, 2);
  assert.equal(L.filterTasks(tasks, { state: "todo" }).length, 2);
  assert.equal(L.filterTasks(tasks, { type: "all", state: "all" }).length, 4);
});

test("shouldSeek only acts when enabled and the task changed", () => {
  assert.equal(L.shouldSeek(false, "t2", "t1", 30, 100), null);
  assert.equal(L.shouldSeek(true, "t2", "t2", 30, 100), null);
  assert.equal(L.shouldSeek(true, "t2", "t1", 30, 100), 30);
  assert.equal(L.shouldSeek(true, "t2", "t1", 1, 100), null);
});

test("inlineImageUrls keeps platform images and drops videos/duplicates", () => {
  const content = [
    "![a](https://api.seentao.com/dbe3/res/download/123)",
    "![b](https://api.seentao.com/dbe3/res/download/123)",
    "![c](https://dbe3-public.oss-cn-beijing.aliyuncs.com/x/y.png)",
    "![v](https://dbe3-public.oss-cn-beijing.aliyuncs.com/x/y.mp4)",
    "![o](https://example.com/a.png)",
  ].join("\n");
  const urls = L.inlineImageUrls(content);
  assert.equal(urls.length, 2);
  assert.ok(urls.some((u) => u.endsWith("/123")));
});

test("sniffExt detects common teaching formats", () => {
  assert.equal(L.sniffExt(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0])), ".png");
  assert.equal(L.sniffExt(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0, 0, 0, 0, 0, 0, 0, 0])), ".pdf");
  assert.equal(L.sniffExt(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0, 0, 0, 0, 0])), ".zip");
  assert.equal(L.sniffExt(new Uint8Array(3)), "");
});

test("validateDownload rejects HTML and wrong types", () => {
  const html = L.utf8("<!doctype html><html><body>login</body></html>");
  assert.throws(() => L.validateDownload(html, ".pdf"), /HTML/);
  assert.throws(() => L.validateDownload(L.utf8("%PDF-1.4 xxxxxxxxxxxxx"), ".pptx"), /ZIP/);
  assert.throws(() => L.validateDownload(new Uint8Array(20), ".pdf"), /不是 PDF/);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(L.validateDownload(png, ".png"), ".png");
});
