// ==UserScript==
// @name         Seentao Helper — 新道云学习助手
// @name:zh-CN   Seentao Helper — 新道云学习助手
// @namespace    https://github.com/YuChen-06/seentao-helper
// @version      0.2.6
// @description  Read-only helper for edu.seentao.com: course outline, material download, Markdown/ZIP export, video queue. No auto-answers, no progress faking.
// @description:zh-CN 新道云教学平台非官方辅助：课程目录、资料批量下载、Markdown/ZIP 归档、视频队列。只读，不自动答题、不伪造进度。
// @author       YuChen-06
// @license      MIT
// @match        https://edu.seentao.com/runner_web/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      edu.seentao.com
// @connect      api.seentao.com
// @connect      dbe3-public.oss-cn-beijing.aliyuncs.com
// @connect      oss-public.seentao.com
// @connect      pbu-public.oss-cn-beijing.aliyuncs.com
// @run-at       document-start
// @homepageURL  https://github.com/YuChen-06/seentao-helper
// @updateURL    https://raw.githubusercontent.com/YuChen-06/seentao-helper/main/seentao-helper.user.js
// @downloadURL  https://github.com/YuChen-06/seentao-helper/raw/main/seentao-helper.user.js
// @supportURL   https://github.com/YuChen-06/seentao-helper/issues
// ==/UserScript==

/* Generated from src/lib.js + src/app.js by scripts/build.mjs; do not edit here. */

/*
 * Seentao Helper — pure helpers (no DOM, no GM APIs).
 *
 * These functions are unit-tested with node:test and concatenated into
 * seentao-helper.user.js by scripts/build.mjs. Keep them dependency-free.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.SeentaoLib = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ILLEGAL = /[<>:"/\\|?*\u0000-\u001f]/g;

  function safeName(name, fallback = "file", limitBytes = 200) {
    let cleaned = String(name || "")
      .replace(ILLEGAL, "_")
      .replace(/\s+/g, " ")
      .replace(/^[.\s]+|[.\s]+$/g, "");
    if (!cleaned) cleaned = fallback;
    if (utf8(cleaned).length <= limitBytes) return cleaned;
    // Trim by Unicode code points so surrogate pairs are never split.
    const chars = Array.from(cleaned);
    while (chars.length && utf8(chars.join("")).length > limitBytes) chars.pop();
    return chars.join("") || fallback;
  }

  function slug(text, limit = 60) {
    const cleaned = String(text || "")
      .replace(ILLEGAL, "-")
      .replace(/\s+/g, "-")
      .replace(/^[-.]+|[-.]+$/g, "");
    return (cleaned || "untitled").slice(0, limit);
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function typeLabel(code) {
    return (
      {
        1: "视频",
        2: "文档",
        5: "随堂测验",
        6: "团队成果",
        7: "画板",
        11: "实践",
      }[code] || "其他"
    );
  }

  /* ------------------------------------------------------------------ *
   * ZIP (store only) — enough for a course package, no dependencies.
   * ------------------------------------------------------------------ */

  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i += 1) {
      let c = i;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function utf8(text) {
    return new TextEncoder().encode(text);
  }

  function dosDateTime(date) {
    const year = Math.max(1980, date.getFullYear());
    return {
      time: ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) | ((date.getSeconds() / 2) & 31),
      date: (((year - 1980) & 127) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31),
    };
  }

  const MAX_ENTRIES = 0xffff;
  const MAX_TOTAL = 0xffffffff;

  function makeZip(files, when = new Date()) {
    if (files.length > MAX_ENTRIES) {
      throw new Error(`ZIP 条目过多（${files.length}），单个 ZIP 最多 ${MAX_ENTRIES} 个文件`);
    }
    let planned = 0;
    for (const file of files) {
      const data = file.data instanceof Uint8Array ? file.data : utf8(String(file.data ?? ""));
      planned += data.length + 30 + utf8(file.path).length + 46 + utf8(file.path).length;
    }
    if (planned > MAX_TOTAL) {
      throw new Error("ZIP 超过 4 GB，请取消视频或分章节导出");
    }
    const stamp = dosDateTime(when);
    const chunks = [];
    const central = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = utf8(file.path);
      const data = file.data instanceof Uint8Array ? file.data : utf8(String(file.data ?? ""));
      const crc = crc32(data);

      const local = new Uint8Array(30 + nameBytes.length);
      const view = new DataView(local.buffer);
      view.setUint32(0, 0x04034b50, true);
      view.setUint16(4, 20, true); // version needed
      view.setUint16(6, 0x0800, true); // UTF-8 flag
      view.setUint16(8, 0, true); // store
      view.setUint16(10, stamp.time, true);
      view.setUint16(12, stamp.date, true);
      view.setUint32(14, crc, true);
      view.setUint32(18, data.length, true);
      view.setUint32(22, data.length, true);
      view.setUint16(26, nameBytes.length, true);
      view.setUint16(28, 0, true);
      local.set(nameBytes, 30);

      chunks.push(local, data);

      const header = new Uint8Array(46 + nameBytes.length);
      const hv = new DataView(header.buffer);
      hv.setUint32(0, 0x02014b50, true);
      hv.setUint16(4, 20, true);
      hv.setUint16(6, 20, true);
      hv.setUint16(8, 0x0800, true);
      hv.setUint16(10, 0, true);
      hv.setUint16(12, stamp.time, true);
      hv.setUint16(14, stamp.date, true);
      hv.setUint32(16, crc, true);
      hv.setUint32(20, data.length, true);
      hv.setUint32(24, data.length, true);
      hv.setUint16(28, nameBytes.length, true);
      hv.setUint32(42, offset, true);
      header.set(nameBytes, 46);
      central.push(header);

      offset += local.length + data.length;
    }

    const centralSize = central.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    const total = offset + centralSize + end.length;
    const out = new Uint8Array(total);
    let cursor = 0;
    for (const part of chunks) {
      out.set(part, cursor);
      cursor += part.length;
    }
    for (const part of central) {
      out.set(part, cursor);
      cursor += part.length;
    }
    out.set(end, cursor);
    return out;
  }

  /* ------------------------------------------------------------------ *
   * Markdown rendering
   * ------------------------------------------------------------------ */

  function ymld(value) {
    return "'" + String(value ?? "").replace(/\r?\n/g, " ").replace(/'/g, "''") + "'";
  }

  function frontMatter(data) {
    const lines = ["---"];
    for (const [key, value] of Object.entries(data)) {
      if (value === null || value === undefined || value === "") continue;
      lines.push(`${key}: ${typeof value === "number" || typeof value === "boolean" ? value : ymld(value)}`);
    }
    lines.push("---");
    return lines.join("\n");
  }

  function optionsOf(question) {
    return (question.options || []).map((option) => ({
      id: String(option.optionId ?? option.id ?? ""),
      text: String(option.optionName ?? option.text ?? ""),
    }));
  }

  function answerLabels(ids, options) {
    const map = new Map(options.map((option) => [option.id, option.text]));
    return String(ids || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
      .map((id) => map.get(id) || id);
  }

  function renderQuestion(question, index) {
    const options = optionsOf(question);
    const my = answerLabels(question.stuOptionIds ?? question.my_answer, options);
    const correctIds = question.correctOptionIds ?? question.correct_answer ?? "";
    const correct = answerLabels(correctIds, options);
    const source =
      question.answer_source ||
      (correctIds ? (question.fromErrorBook ? "platform" : "derived") : "");
    const lines = [`### ${index}. ${question.questionName ?? question.stem ?? ""}`, ""];
    options.forEach((option, position) => lines.push(`${position + 1}. ${option.text}`));
    if (options.length) lines.push("");
    lines.push(`- 题型：${String(question.questionType ?? question.qtype ?? "未知").toLowerCase()}`);
    lines.push(`- 我的作答：${my.length ? my.join("、") : "未作答"}`);
    if (correct.length) {
      const tag = source === "platform" ? "平台已知" : "由平台判定推得";
      lines.push(`- 正确答案（${tag}）：${correct.join("、")}`);
    } else {
      lines.push("- 正确答案：未确认");
    }
    lines.push(`- 解析：${question.analysis || "平台未提供解析"}`);
    lines.push("");
    return lines.join("\n");
  }

  function renderQuestionBank(chapterName, quizzes) {
    const lines = [
      frontMatter({ title: `${chapterName} · 章节题库`, generator: "seentao-helper" }),
      `# ${chapterName} · 章节题库`,
      "",
      "答案只保留可确认来源：平台错题本公布，或平台判定作答正确后据此确定；其余标注未确认。",
      "",
    ];
    for (const quiz of quizzes) {
      lines.push(`## ${quiz.projectName} · ${quiz.taskName}`, "");
      lines.push(`- 题数：${quiz.questionNum ?? quiz.questions.length}`);
      if (quiz.score !== undefined && quiz.score !== null) lines.push(`- 得分：${quiz.score}`);
      lines.push("");
      quiz.questions.forEach((question, index) => lines.push(renderQuestion(question, index + 1)));
    }
    return lines.join("\n");
  }

  function renderTeaching(chapterName, projects, attachmentsFor) {
    const lines = [
      frontMatter({ title: `${chapterName} · 教学内容`, generator: "seentao-helper" }),
      `# ${chapterName} · 教学内容`,
      "",
    ];
    projects.forEach((project, pIndex) => {
      lines.push(`## ${pIndex + 1}. ${project.projectName || project.name || ""}`, "");
      if (project.projectDesc) lines.push(project.projectDesc.trim(), "");
      (project.tasks || []).forEach((task, tIndex) => {
        lines.push(`### ${pIndex + 1}.${tIndex + 1} ${task.name || task.taskName || ""}（${typeLabel(task.taskType)}）`, "");
        const text = (task.content || task.content_md || "").trim();
        lines.push(text || "（该任务无平台正文，见附件。）", "");
        const files = attachmentsFor(task) || [];
        if (files.length) {
          lines.push("**附件**", "");
          files.forEach((file) => lines.push(`- ${file.name}（${file.kind || "文件"}）`));
          lines.push("");
        }
      });
    });
    return lines.join("\n");
  }

  function renderChapterReadme(chapter) {
    const lines = [
      frontMatter({ title: chapter.name, generator: "seentao-helper" }),
      `# ${chapter.name}`,
      "",
      "## 目录",
      "",
      "- [教学内容.md](教学内容.md)",
    ];
    if (chapter.quizzes && chapter.quizzes.length) lines.push("- [章节题库.md](章节题库.md)");
    lines.push("", "| Project | Task 数 |", "|---|---|");
    (chapter.projects || []).forEach((project) => {
      lines.push(`| ${project.projectName || project.name} | ${(project.tasks || []).length} |`);
    });
    lines.push("");
    return lines.join("\n");
  }

  function renderIndex(courseName, chapters) {
    const tasks = chapters.reduce(
      (sum, chapter) =>
        sum +
        (chapter.projects || []).reduce((inner, project) => inner + (project.tasks || []).length, 0),
      0,
    );
    const questions = chapters.reduce(
      (sum, chapter) =>
        sum + (chapter.quizzes || []).reduce((inner, quiz) => inner + (quiz.questions || []).length, 0),
      0,
    );
    const lines = [
      frontMatter({ title: `${courseName} · 课程索引`, generator: "seentao-helper" }),
      `# ${courseName}`,
      "",
      `- 章节：${chapters.length}`,
      `- 任务：${tasks}`,
      `- 题目：${questions}`,
      "",
      "## 章节",
      "",
    ];
    chapters.forEach((chapter, index) => {
      lines.push(
        `- [${chapter.name}](${pad2(index + 1)}-${slug(chapter.name)}/README.md)` +
          (chapter.quizzes && chapter.quizzes.length ? `　[题库](${pad2(index + 1)}-${slug(chapter.name)}/章节题库.md)` : ""),
      );
    });
    lines.push("", "## 说明", "", "- 视频未纳入归档。", "- 附件保持平台原始文件名。", "- 所有链接为相对路径。");
    return lines.join("\n");
  }

  function fmtTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
    const total = Math.floor(seconds);
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  }

  function nextVideoTask(tasks, currentTaskId) {
    if (!Array.isArray(tasks) || !tasks.length) return null;
    const index = tasks.findIndex((task) => String(task.taskId) === String(currentTaskId));
    if (index < 0) return tasks[0] || null;
    return tasks[index + 1] || null;
  }

  function resumeSeconds(saved, duration) {
    const value = Number(saved);
    const total = Number(duration);
    if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0) return null;
    if (value < 3 || value > total - 3) return null;
    return value;
  }

  function shouldSeek(enabled, taskId, lastTaskId, saved, duration) {
    if (!enabled) return null;
    if (!taskId || taskId === lastTaskId) return null;
    return resumeSeconds(saved, duration);
  }

  function filterTasks(tasks, filters) {
    return (tasks || []).filter((task) => {
      const type = (filters && filters.type) || "all";
      if (type === "video" && task.taskType !== 1) return false;
      if (type === "quiz" && task.taskType !== 5) return false;
      if (type === "practice" && !(task.taskType === 11 || task.taskType === 7)) return false;
      if (type === "doc" && !(task.taskType === 2 || task.attachment)) return false;
      const wanted = (filters && filters.state) || "all";
      if (wanted === "done" && task.learnState !== "HAVE_LEARNED") return false;
      if (wanted === "todo" && task.learnState === "HAVE_LEARNED") return false;
      return true;
    });
  }

  const MEDIA_URL = /https?:\/\/(?:api\.seentao\.com\/dbe3\/res\/download\/|dbe3-public\.oss-cn-beijing\.aliyuncs\.com\/)[^\s)"'<>]+/g;
  const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp)(?:$|\?)/i;
  const VIDEO_EXT = /\.(mp4|mov|webm|m3u8|avi|mkv)(?:$|\?)/i;

  function inlineImageUrls(content) {
    if (!content) return [];
    const found = new Set();
    for (const match of content.match(MEDIA_URL) || []) {
      if (VIDEO_EXT.test(match)) continue;
      if (!IMAGE_EXT.test(match) && !/\/res\/download\/\d+/.test(match)) continue;
      found.add(match);
    }
    return [...found];
  }

  function sniffExt(bytes) {
    if (!bytes || bytes.length < 12) return "";
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return ".png";
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return ".jpg";
    if (bytes[0] === 0x47 && bytes[1] === 0x49) return ".gif";
    if (bytes[0] === 0x25 && bytes[1] === 0x50) return ".pdf";
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) return ".zip";
    if (bytes[0] === 0x52 && bytes[8] === 0x57) return ".webp";
    return "";
  }

  function looksLikeHtml(bytes) {
    if (!bytes || bytes.length < 16) return false;
    const head = String.fromCharCode.apply(null, Array.from(bytes.slice(0, 64))).toLowerCase();
    return head.includes("<!doctype html") || head.includes("<html");
  }

  function validateDownload(bytes, expectedExt) {
    if (!bytes || !bytes.length) throw new Error("空响应");
    if (looksLikeHtml(bytes)) throw new Error("返回 HTML，登录可能已失效");
    const sniffed = sniffExt(bytes);
    if (expectedExt === ".pdf" && sniffed !== ".pdf") throw new Error("内容不是 PDF");
    if ((expectedExt === ".pptx" || expectedExt === ".docx") && sniffed !== ".zip") throw new Error("内容不是 ZIP 容器");
    if ([".png", ".jpg", ".jpeg", ".gif", ".webp"].includes(expectedExt) && !sniffed) throw new Error("内容不是图片");
    return sniffed;
  }

  /* ------------------------------------------------------------------ *
   * Identity capture helper
   * ------------------------------------------------------------------ */

  const IDENTITY_KEYS = [
    "classId",
    "userId",
    "userName",
    "userToken",
    "userType",
    "memberId",
    "orgType",
    "orgId",
    "schoolId",
    "memberType",
  ];

  function parseIdentity(body) {
    if (!body) return null;
    let params;
    if (typeof body === "string") params = new URLSearchParams(body);
    else if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) params = body;
    else if (typeof body === "object" && typeof body.toString === "function") {
      const text = body.toString();
      if (!/classId=/.test(text)) return null;
      params = new URLSearchParams(text);
    } else return null;
    const found = {};
    for (const key of IDENTITY_KEYS) {
      const value = params.get(key);
      if (value) found[key] = value;
    }
    return found.userToken && found.classId ? found : null;
  }

  function parseIdentityFromUrl(url) {
    if (!url || typeof url !== "string") return null;
    const query = url.split("?")[1];
    if (!query) return null;
    return parseIdentity(query);
  }

  return {
    safeName,
    slug,
    pad2,
    typeLabel,
    crc32,
    makeZip,
    utf8,
    frontMatter,
    renderQuestion,
    renderQuestionBank,
    renderTeaching,
    renderChapterReadme,
    renderIndex,
    parseIdentity,
    parseIdentityFromUrl,
    fmtTime,
    nextVideoTask,
    resumeSeconds,
    shouldSeek,
    filterTasks,
    inlineImageUrls,
    sniffExt,
    looksLikeHtml,
    validateDownload,
    IDENTITY_KEYS,
  };
});


/*
 * Seentao Helper — application layer (DOM, network, GM APIs).
 *
 * Loaded after lib.js by scripts/build.mjs. Everything here runs only on
 * https://edu.seentao.com/runner_web/* and only after the user opens the panel.
 */
(function () {
  "use strict";

  const L = globalThis.SeentaoLib;
  if (!L) return;

  const VERSION = "0.2.6";
  const PANEL_ID = "seentao-helper-panel";
  const FAB_ID = "seentao-helper-fab";
  const SETTINGS_KEY = "seentao-helper-settings";
  const IDENTITY_KEY = "seentao-helper-identity";

  const DEFAULT_SETTINGS = {
    open: false,
    concurrency: 2,
    includeVideos: false,
    includeInlineImages: true,
    onlyLearned: false,
  };

  const state = {
    settings: loadSettings(),
    identity: loadIdentity(),
    catalog: null,
    busy: false,
    cancelled: false,
    log: [],
    progress: { done: 0, total: 0, label: "" },
    filters: { type: "all", state: "all" },
    video: {
      enabled: false,
      autoNext: true,
      resume: true,
      queue: [],
      index: -1,
      positions: loadPositions(),
      current: null,
      lastError: "",
    },
  };

  /* ------------------------------------------------------------------ *
   * Settings & identity
   * ------------------------------------------------------------------ */
  function loadSettings() {
    try {
      const stored = typeof GM_getValue === "function" ? GM_getValue(SETTINGS_KEY, null) : null;
      const raw = stored || localStorage.getItem(SETTINGS_KEY);
      return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
    } catch (error) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    const raw = JSON.stringify(state.settings);
    try {
      if (typeof GM_setValue === "function") GM_setValue(SETTINGS_KEY, raw);
      else localStorage.setItem(SETTINGS_KEY, raw);
    } catch (error) {
      /* storage unavailable: settings stay in memory */
    }
  }

  function loadIdentity() {
    try {
      const raw = sessionStorage.getItem(IDENTITY_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  const IDENTITY_OWNER_KEY = "seentao-helper.identityOwner";

  function rememberIdentity(identity) {
    const { userToken, ...rest } = identity || {};
    if (rest.userId) {
      try {
        sessionStorage.setItem(IDENTITY_OWNER_KEY, String(rest.userId));
        const overrideRaw = localStorage.getItem("seentao-helper.classId");
        if (overrideRaw && !overrideRaw.startsWith("{")) {
          localStorage.setItem("seentao-helper.classId", JSON.stringify({ owner: String(rest.userId), classId: overrideRaw }));
        }
      } catch (error) {
        /* ignore */
      }
    }
    state.identity = rest;
    try {
      sessionStorage.setItem(IDENTITY_KEY, JSON.stringify(rest));
    } catch (error) {
      /* ignore */
    }
  }

  function resetIdentityState(reason) {
    state.identity = null;
    state.catalog = null;
    state.catalogError = "";
    state.video.queue = [];
    state.video.index = -1;
    try {
      sessionStorage.removeItem(IDENTITY_KEY);
      const raw = localStorage.getItem("seentao-helper.classId");
      if (raw && raw.trim().startsWith("{")) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.owner && parsed.owner !== currentUserId()) localStorage.removeItem("seentao-helper.classId");
      }
    } catch (error) {
      /* ignore */
    }
    if (reason) log(reason);
  }

  const PAGE_HOOK = `
(function () {
  if (window.__seentaoHelperHookInstalled) return;
  window.__seentaoHelperHookInstalled = true;
  var KEYS = ["classId","userId","userName","userToken","userType","memberId","orgType","orgId","schoolId","memberType"];
  function grab(body) {
    try {
      if (!body) return null;
      var text = typeof body === "string" ? body : (body instanceof URLSearchParams ? body.toString() : null);
      if (!text || text.indexOf("userToken=") === -1) return null;
      var p = new URLSearchParams(text), out = {};
      for (var i = 0; i < KEYS.length; i++) { var v = p.get(KEYS[i]); if (v) out[KEYS[i]] = v; }
      if (out.userToken && out.classId) {
        window.__seentaoClassId = out.classId;
        return out;
      }
    } catch (e) {}
    return null;
  }
  var of = window.fetch;
  if (of) {
    window.fetch = function (input, init) {
      try { grab(init && init.body); } catch (e) {}
      try { if (typeof input === "string" && input.indexOf("userToken=") !== -1) grab(input.split("?")[1]); } catch (e) {}
      return of.apply(this, arguments);
    };
  }
  var os = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (body) {
    try { grab(body); } catch (e) {}
    return os.apply(this, arguments);
  };
})();
`;

  function injectPageHook() {
    try {
      if (document.documentElement.querySelector("script[data-seentao-helper]")) return;
      const script = document.createElement("script");
      script.dataset.seentaoHelper = "1";
      script.textContent = PAGE_HOOK;
      (document.head || document.documentElement).appendChild(script);
      script.remove();
    } catch (error) {
      /* CSP or sandbox restrictions: direct patch below still applies */
    }
  }

  /* The SPA keeps the base identity in localStorage["qs"]; classId only appears
     in request bodies once a class context is open. Merge every source we have. */
  function readQsIdentity() {
    try {
      const raw = localStorage.getItem("qs");
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data.userToken) return null;
      const identity = {
        userId: data.userId,
        userName: data.userName,
        userToken: data.userToken,
        memberId: data.memberId,
        schoolId: data.schoolId,
        orgId: data.orgId,
        memberType: data.memberType,
        userType: "PLATFORM",
        orgType: "SCHOOL",
      };
      rememberIdentity(identity);
      return identity;
    } catch (error) {
      return null;
    }
  }

  function currentUserId() {
    const base = readQsIdentity();
    return base && base.userId ? String(base.userId) : "";
  }

  function readClassId() {
    const owner = currentUserId();
    try {
      const raw = localStorage.getItem("seentao-helper.classId");
      if (raw) {
        if (raw.trim().startsWith("{")) {
          const parsed = JSON.parse(raw);
          if (!parsed || !parsed.classId) return "";
          if (parsed.owner && owner && String(parsed.owner) !== owner) {
            localStorage.removeItem("seentao-helper.classId");
            return "";
          }
          return String(parsed.classId);
        }
        // Legacy plain value: bind it to the current account (if known) before use.
        if (owner) localStorage.setItem("seentao-helper.classId", JSON.stringify({ owner, classId: raw.trim() }));
        return raw.trim();
      }
    } catch (error) {
      /* ignore */
    }
    if (state.identity && state.identity.classId) return state.identity.classId;
    try {
      const pageWindow = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
      const liveClassId = pageWindow.__seentaoClassId;
      if (liveClassId) return String(liveClassId);
    } catch (error) {
      /* ignore */
    }
    return "";
  }

  function liveIdentity() {
    const base = readQsIdentity();
    if (!base) {
      if (state.identity) resetIdentityState("登录状态已失效，已清除本地缓存。");
      return null;
    }
    const cached = state.identity || {};
    if (cached.userId && String(cached.userId) !== String(base.userId)) {
      resetIdentityState("检测到账号切换，已清除旧账号的课程缓存。");
    }
    const merged = { ...base, ...(state.identity || {}) };
    const classId = readClassId();
    if (classId) merged.classId = classId;
    return merged;
  }

  function loadPositions() {
    try {
      const raw = typeof GM_getValue === "function" ? GM_getValue("seentao-helper-positions", null) : null;
      return raw ? JSON.parse(raw) : {};
    } catch (error) {
      return {};
    }
  }

  function savePositions() {
    try {
      const raw = JSON.stringify(state.video.positions);
      if (typeof GM_setValue === "function") GM_setValue("seentao-helper-positions", raw);
      else localStorage.setItem("seentao-helper-positions", raw);
    } catch (error) {
      /* ignore */
    }
  }

  /* ------------------------------------------------------------------ *
   * Video helper (opt-in). It never fabricates watch time: it only
   * seeks, plays, pauses and clicks the task the platform itself shows.
   * ------------------------------------------------------------------ */
  function videoTasks() {
    if (!state.catalog) return [];
    const out = [];
    state.catalog.chapters.forEach((chapter, chapterIndex) => {
      chapter.projects.forEach((project) => {
        project.tasks.forEach((task) => {
          if (task.taskType === 1) {
            out.push({ ...task, chapterName: chapter.name, chapterIndex, projectName: project.projectName });
          }
        });
      });
    });
    return out;
  }

  function currentTaskId() {
    try {
      const raw = sessionStorage.getItem("student_task");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.id) return String(parsed.id);
      }
    } catch (error) {
      /* ignore */
    }
    return "";
  }

  function pageVideo() {
    const list = [...document.querySelectorAll("video")].filter((video) => video.readyState >= 0);
    if (!list.length) return null;
    return list.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
  }

  const fmtTime = L.fmtTime;

  function attachVideo(video) {
    if (!video || video.__seentaoBound) return;
    video.__seentaoBound = true;
    video.addEventListener("loadedmetadata", () => {
      const taskId = currentTaskId();
      const saved = state.video.positions[taskId];
      const resumeAt = state.video.enabled && state.video.resume ? L.resumeSeconds(saved, video.duration) : null;
      if (resumeAt !== null) {
        video.currentTime = resumeAt;
        log(`已恢复播放位置 ${fmtTime(resumeAt)}`);
      }
      if (taskId) attachVideo._task = taskId;
      state.video.current = { taskId, duration: video.duration };
      renderPanel();
    });
    const persist = () => {
      if (!state.video.enabled) return;
      const taskId = attachVideo._task || currentTaskId();
      if (!taskId || !Number.isFinite(video.currentTime) || video.currentTime < 3) return;
      const previous = state.video.positions[taskId] || 0;
      if (video.currentTime + 2 < previous && previous < video.duration - 3) return;
      const now = Date.now();
      if (now - (attachVideo._lastSave || 0) < 5000) return;
      attachVideo._lastSave = now;
      state.video.positions[taskId] = Math.floor(video.currentTime);
      savePositions();
    };
    video.addEventListener("timeupdate", persist);
    video.addEventListener("pause", persist);
    video.addEventListener("ended", async () => {
      if (video !== pageVideo()) return;
      const taskId = currentTaskId();
      if (!state.video.enabled || !state.video.autoNext) return;
      const queue = state.video.queue.length ? state.video.queue : videoTasks();
      const next = L.nextVideoTask(queue, taskId);
      if (!next) {
        log("视频队列已结束。");
        return;
      }
      log(`切换到下一个视频：${next.name}`);
      const switched = await navigateToTask(next);
      if (!switched) {
        log("自动切换未确认，保留当前任务的断点。");
        return;
      }
      if (taskId) {
        delete state.video.positions[taskId];
        savePositions();
      }
      attachVideo._taskForResume = "";
    });
    video.addEventListener("pause", () => renderPanel());
    video.addEventListener("play", () => renderPanel());
  }

  function startVideoWatcher() {
    const scan = () => {
      const video = pageVideo();
      if (video) attachVideo(video);
    };
    scan();
    const observer = new MutationObserver(scan);
    observer.observe(document.body, { childList: true, subtree: true });

    // The platform swaps the <video> source or reuses the element when the user
    // opens another task; re-apply the saved position when the task id changes.
    attachVideo._timer = setInterval(() => {
      if (!state.video.enabled) return;
      const video = pageVideo();
      if (!video) return;
      const taskId = currentTaskId();
      const resumeAt = L.shouldSeek(state.video.enabled, taskId, attachVideo._taskForResume, state.video.positions[taskId], video.duration);
      attachVideo._taskForResume = taskId;
      if (resumeAt !== null) {
        video.currentTime = resumeAt;
        log(`已恢复「${taskId}」的播放位置 ${fmtTime(resumeAt)}`);
      }
    }, 1500);
    document.addEventListener("visibilitychange", () => {
      const video = pageVideo();
      if (!video) return;
      if (document.hidden) log("标签页已切到后台；平台或浏览器可能暂停媒体，本脚本不伪造播放状态。");
      else if (!video.paused) renderPanel();
    });
  }

  function navigateToTask(task, timeoutMs = 4000) {
    return new Promise((resolve) => {
    const before = currentTaskId();
    const candidates = [...document.querySelectorAll("span,div,a,li")]
      .filter((node) => node.textContent && node.textContent.trim() === task.name)
      .filter((node) => {
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && getComputedStyle(node).visibility !== "hidden";
      });
    if (candidates.length !== 1) {
      state.video.lastError =
        candidates.length === 0
          ? `未在当前页面找到任务「${task.name}」，请手动打开后继续。`
          : `任务「${task.name}」在当前页面匹配到 ${candidates.length} 处，为避免点错已取消。`;
      log(state.video.lastError);
      renderPanel();
      resolve(false);
      return;
    }
    const clickable = candidates[0].closest("a,li,[role=button],[class*=task],[class*=Task]") || candidates[0];
    clickable.click();
    state.video.lastError = "";
    const deadline = Date.now() + timeoutMs;
    const check = () => {
      const now = currentTaskId();
      if (now && now !== before) {
        resolve(true);
        return;
      }
      if (Date.now() > deadline) {
        state.video.lastError = `已点击「${task.name}」，但页面任务未变化，已取消自动切换。`;
        log(state.video.lastError);
        renderPanel();
        resolve(false);
        return;
      }
      setTimeout(check, 300);
    };
    setTimeout(check, 300);
    });
  }

  /* ------------------------------------------------------------------ *
   * API
   * ------------------------------------------------------------------ */
  function mergedBody(extra) {
    return { ...(liveIdentity() || {}), ...(extra || {}) };
  }

  function withTimeout(ms) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), ms) : null;
    return { signal: controller ? controller.signal : undefined, clear: () => timer && clearTimeout(timer) };
  }

  async function parseJson(response) {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const type = response.headers.get("content-type") || "";
    if (!type.includes("json")) throw new Error(`接口返回 ${type || "非 JSON"}，登录可能已失效`);
    return response.json();
  }

  async function apiPost(path, payload) {
    if (!liveIdentity()) throw new Error("尚未捕获登录参数，请先在本站正常打开任意课程页面。");
    const body = new URLSearchParams();
    for (const [key, value] of Object.entries(mergedBody(payload))) {
      if (value === undefined || value === null) continue;
      body.append(key, String(value));
    }
    const guard = withTimeout(45000);
    let response;
    try {
      response = await fetch(path, {
        method: "POST",
        credentials: "include",
        signal: guard.signal,
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          Accept: "application/json, text/plain, */*",
        },
        body: body.toString(),
      });
    } finally {
      guard.clear();
    }
    const data = await parseJson(response);
    if (String(data.code) !== "200") throw new Error(data.msg || `接口返回 ${data.code}`);
    return data;
  }

  async function apiGet(path, params) {
    if (!liveIdentity()) throw new Error("尚未捕获登录参数，请先在本站正常打开任意课程页面。");
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(mergedBody(params))) {
      if (value === undefined || value === null) continue;
      query.append(key, String(value));
    }
    const guard = withTimeout(45000);
    let response;
    try {
      response = await fetch(`${path}?${query.toString()}`, { credentials: "include", signal: guard.signal });
    } finally {
      guard.clear();
    }
    const data = await parseJson(response);
    if (String(data.code) !== "200") throw new Error(data.msg || `接口返回 ${data.code}`);
    return data;
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /* ------------------------------------------------------------------ *
   * Catalog
   * ------------------------------------------------------------------ */
  function decodeMaybeBase64(text) {
    if (typeof text !== "string" || text.length < 24) return "";
    if (!/^[A-Za-z0-9+/=_\-\s]+$/.test(text)) return "";
    try {
      const normalized = text.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
      const decoded = decodeURIComponent(
        Array.from(atob(normalized))
          .map((char) => "%" + char.charCodeAt(0).toString(16).padStart(2, "0"))
          .join(""),
      );
      return /[\u4e00-\u9fa5A-Za-z]/.test(decoded) ? decoded : "";
    } catch (error) {
      return "";
    }
  }

  const CONTENT_FIELDS = ["taskGuide", "taskRequire", "paintTaskRequire", "guide", "content", "requirement"];

  function taskContent(extend) {
    if (!extend || typeof extend !== "object") return "";
    const sources = [extend, extend.dbeProjectTrain, extend.bizInfo].filter((item) => item && typeof item === "object");
    for (const field of CONTENT_FIELDS) {
      for (const source of sources) {
        const decoded = decodeMaybeBase64(source[field]);
        if (decoded && decoded.length > 40) return decoded;
      }
    }
    if (typeof extend.note === "string" && extend.note.trim()) return extend.note.trim();
    // Reference answers are only used when they are the sole authored text.
    for (const source of sources) {
      const decoded = decodeMaybeBase64(source.referenceAnswer);
      if (decoded && decoded.length > 40) return decoded;
    }
    return "";
  }

  function attachmentOf(extend, task) {
    if (!extend || typeof extend !== "object") return null;
    if (!extend.downloadUrl) return null;
    const suffix = String(extend.suffixName || extend.downloadUrl.split("?")[0].split(".").pop() || "").toLowerCase();
    const kindMap = {
      pdf: "pdf",
      ppt: "ppt",
      pptx: "ppt",
      doc: "doc",
      docx: "doc",
      png: "image",
      jpg: "image",
      jpeg: "image",
      gif: "image",
      webp: "image",
      mp4: "video",
      mov: "video",
      webm: "video",
    };
    return {
      name: extend.attachmentName || `${task.name}.${suffix}`,
      url: extend.downloadUrl,
      size: extend.attachmentSize || 0,
      kind: kindMap[suffix] || (task.taskType === 1 ? "video" : "other"),
    };
  }

  async function loadCatalog(onStep) {
    const step = onStep || (() => {});
    if (!liveIdentity() || !liveIdentity().classId) {
      throw new Error(
        "缺少班级上下文（classId）：请先在课程中打开任意项目/任务页面再读取，或在 localStorage 设置 seentao-helper.classId。",
      );
    }
    step("读取课程信息…");
    const course = await apiPost("/api/runner/class/teach/class/course/get", { id: liveIdentity().classId });
    const courseVersionId = course.data.courseVersionId || liveIdentity().classId;
    step("读取章节与项目…");
    const structure = await apiPost("/api/runner/class/teach/class/stu/project/list", { courseVersionId });
    const chapters = [];

    for (const [chapterIndex, chapter] of (structure.data || []).entries()) {
      const chapterOut = { name: chapter.name, projects: [], quizzes: [] };
      for (const [projectIndex, project] of (chapter.projectList || []).entries()) {
        step(`读取项目 ${chapterIndex + 1}/${structure.data.length} · ${project.projectName}`);
        const projectVersionId = project.projectVersionId || project.id;
        const details = await apiPost("/api/runner/project/details", { projectVersionId });
        const subitems = (details.data && details.data.subitemList) || [];
        const projectOut = {
          projectName: project.projectName,
          projectDesc: (details.data && details.data.project && details.data.project.projectDesc) || project.projectDesc || "",
          projectVersionId,
          tasks: [],
        };
        for (const subitem of subitems) {
          for (const task of subitem.child || []) {
            const taskOut = {
              taskId: String(task.id),
              name: task.name,
              taskType: task.taskType,
              taskTypeName: task.taskTypeName,
              learnState: task.learnState,
              content: "",
              attachment: null,
            };
            try {
              const detail = await apiPost("/api/runner/tc/project/project/task/get", {
                projectVersionId,
                taskId: taskOut.taskId,
              });
              const data = (detail.data || {}) || {};
              const extend = data.extendInfo || {};
              taskOut.content = taskContent(extend);
              taskOut.attachment = attachmentOf(extend, taskOut);
            } catch (error) {
              taskOut.error = String(error.message || error);
            }
            if (task.taskType === 5) {
              try {
                const quiz = await apiGet("/api/runner/classstudy/student/testDetail/get", {
                  projectVersionId,
                  taskId: taskOut.taskId,
                  testId: taskOut.taskId,
                });
                const quizData = quiz.data || {};
                const errorBook = await apiGet("/api/runner/classstudy/student/errorbook/list", {
                  projectVersionId,
                  taskId: taskOut.taskId,
                  testId: taskOut.taskId,
                }).catch(() => ({ data: {} }));
                const errorMap = new Map(
                  ((errorBook.data && errorBook.data.errorQuestions) || []).map((item) => [String(item.questionId), item]),
                );
                chapterOut.quizzes.push({
                  projectName: projectOut.projectName,
                  taskName: taskOut.name,
                  taskId: taskOut.taskId,
                  questionNum: quizData.questionNum,
                  score: quizData.score,
                  isUnlock: quizData.isUnLock,
                  questions: (quizData.questionOptions || []).map((question) => {
                    const error = errorMap.get(String(question.questionId));
                    return {
                      ...question,
                      correctOptionIds: error ? error.correctOptionIds : "",
                      fromErrorBook: Boolean(error),
                      answer_source: error
                        ? "platform"
                        : question.isCorrect === 1 && question.stuOptionIds
                          ? "derived"
                          : "",
                    };
                  }),
                });
              } catch (error) {
                taskOut.error = `测验读取失败：${error.message || error}`;
              }
            }
            projectOut.tasks.push(taskOut);
            await sleep(120);
          }
        }
        chapterOut.projects.push(projectOut);
        await sleep(200);
      }
      chapters.push(chapterOut);
    }

    return {
      courseName: course.data.courseName || "课程",
      courseVersionId,
      chapters,
      ownerId: liveIdentity() ? String(liveIdentity().userId || "") : "",
      classId: courseVersionId,
    };
  }

  /* ------------------------------------------------------------------ *
   * Download helpers
   * ------------------------------------------------------------------ */
  const activeRequests = new Set();

  function abortDownloads() {
    for (const entry of activeRequests) {
      try {
        if (entry.abort) entry.abort();
      } catch (error) {
        /* ignore */
      }
    }
    activeRequests.clear();
  }

  function fetchBytes(url, onProgress) {
    return new Promise((resolve, reject) => {
      if (state.cancelled) {
        reject(new Cancelled("cancelled"));
        return;
      }
      const guard = withTimeout(120000);
      let entry = null;
      const finish = (fn, value) => {
        guard.clear();
        if (entry) activeRequests.delete(entry);
        fn(value);
      };
      if (typeof GM_xmlhttpRequest === "function") {
        const request = {
          method: "GET",
          url,
          responseType: "arraybuffer",
          timeout: 120000,
          onload: (response) => {
            if (response.status >= 200 && response.status < 300) finish(resolve, new Uint8Array(response.response));
            else finish(reject, new Error(`HTTP ${response.status}`));
          },
          onerror: () => finish(reject, new Error("网络错误")),
          ontimeout: () => finish(reject, new Error("超时")),
          onabort: () => finish(reject, new Cancelled("cancelled")),
        };
        if (onProgress) request.onprogress = onProgress;
        const handle = GM_xmlhttpRequest(request);
        entry = { abort: () => (handle && handle.abort ? handle.abort() : undefined) };
        activeRequests.add(entry);
      } else {
        const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
        entry = { abort: () => (controller ? controller.abort() : undefined) };
        activeRequests.add(entry);
        fetch(url, { credentials: "omit", signal: controller ? controller.signal : guard.signal })
          .then((response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.arrayBuffer();
          })
          .then((buffer) => finish(resolve, new Uint8Array(buffer)))
          .catch((error) => finish(reject, state.cancelled ? new Cancelled("cancelled") : error));
      }
    });
  }

  async function withRetry(fn, attempts = 2, shouldStop = () => false) {
    let lastError;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      if (shouldStop()) throw new Cancelled("cancelled");
      try {
        return await fn();
      } catch (error) {
        if (error instanceof Cancelled) throw error;
        lastError = error;
        await sleep(600 * (attempt + 1));
      }
    }
    throw lastError;
  }

  function saveBlob(bytes, filename, mime) {
    const blob = new Blob([bytes], { type: mime || "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* ------------------------------------------------------------------ *
   * Package builder
   * ------------------------------------------------------------------ */
  function collectDownloads(catalog) {
    const items = [];
    const seenUrls = new Set();
    catalog.chapters.forEach((chapter, chapterIndex) => {
      chapter.projects.forEach((project, projectIndex) => {
        project.tasks.forEach((task, taskIndex) => {
          const includeTask = !state.settings.onlyLearned || task.learnState === "HAVE_LEARNED";
          if (!includeTask) return;
          if (task.attachment) {
            if (!(task.attachment.kind === "video" && !state.settings.includeVideos)) {
              items.push({ chapter, chapterIndex, project, projectIndex, task, taskIndex, attachment: task.attachment });
            }
          }
          if (state.settings.includeInlineImages) {
            for (const url of L.inlineImageUrls(task.content)) {
              if (seenUrls.has(url)) continue;
              seenUrls.add(url);
              items.push({
                chapter,
                chapterIndex,
                project,
                projectIndex,
                task,
                taskIndex,
                attachment: { name: `${task.name}-${url.split("/").pop()}`, url, kind: "inline-image", size: 0 },
              });
            }
          }
        });
      });
    });
    return items;
  }

  function packagePath(item, chapterDir) {
    const kind = item.attachment.kind;
    const folder = kind === "pdf" ? "PDF" : kind === "ppt" ? "PPT" : kind === "image" || kind === "inline-image" ? "图片" : "其他附件";
    const prefix = `${item.projectIndex + 1}.${item.taskIndex + 1}-`;
    const name = item.finalName || L.safeName(prefix + item.attachment.name);
    return { folder, name, path: `${chapterDir}/${folder}/${name}` };
  }

  function buildMarkdownFiles(catalog, urlMap) {
    const files = [];
    const chaptersMeta = catalog.chapters.map((chapter, index) => ({
      ...chapter,
      dir: `${L.pad2(index + 1)}-${L.slug(chapter.name)}`,
    }));
    files.push({ path: "00-课程总索引.md", text: L.renderIndex(catalog.courseName, chaptersMeta) });
    for (const chapter of chaptersMeta) {
      const projects = chapter.projects.map((project) => ({
        ...project,
        tasks: project.tasks.map((task) => {
          let content = task.content || "";
          const ordered = [...urlMap.entries()].sort((a, b) => b[0].length - a[0].length);
          for (const [url, info] of ordered) {
            const target = info.chapterDir === chapter.dir ? `图片/${info.name}` : `../${info.chapterDir}/图片/${info.name}`;
            content = content.split(url).join(target);
          }
          return { ...task, content };
        }),
      }));
      files.push({ path: `${chapter.dir}/README.md`, text: L.renderChapterReadme(chapter) });
      files.push({
        path: `${chapter.dir}/教学内容.md`,
        text: L.renderTeaching(chapter.name, projects, (task) =>
          task.attachment && task.attachment.kind !== "video" && task.attachment.kind !== "inline-image"
            ? [task.attachment]
            : [],
        ),
      });
      if (chapter.quizzes.length) {
        files.push({ path: `${chapter.dir}/章节题库.md`, text: L.renderQuestionBank(chapter.name, chapter.quizzes) });
      }
    }
    return { files, chaptersMeta };
  }

  class Cancelled extends Error {}

  function ensureActive() {
    if (state.cancelled) throw new Cancelled("cancelled");
  }

  async function buildPackage(markdownOnly) {
    if (state.busy) throw new Error("已有导出任务在运行，请先取消或等待完成。");
    if (!state.catalog) {
      log("先读取课程结构…");
      state.catalog = await loadCatalog(log);
    }
    const identity = liveIdentity();
    if (!identity) throw new Error("登录状态已失效，请刷新页面后重试。");
    if (state.catalog.ownerId && state.catalog.ownerId !== String(identity.userId || "")) {
      log("检测到账号变化，重新读取课程结构…");
      state.catalog = await loadCatalog(log);
    }
    const catalog = state.catalog;
    const prefix = L.safeName(catalog.courseName);
    state.cancelled = false;
    state.busy = true;
    state.progress = { done: 0, total: 0, label: "准备" };
    const failures = [];
    const zipFiles = [];
    const urlMap = new Map();

    try {
      const items = markdownOnly ? [] : collectDownloads(catalog);
      const inlineItems = items.filter((item) => item.attachment.kind === "inline-image");
      const fileItems = items.filter((item) => item.attachment.kind !== "inline-image");

      // Inline images come first: their names (and extensions) shape the Markdown.
      if (inlineItems.length) {
        state.progress = { done: 0, total: inlineItems.length, label: "下载正文图片" };
        renderPanel();
        for (const item of inlineItems) {
          ensureActive();
          const chapter = catalog.chapters[item.chapterIndex];
          const chapterDir = `${L.pad2(item.chapterIndex + 1)}-${L.slug(chapter.name)}`;
          const base = L.safeName(`${item.projectIndex + 1}.${item.taskIndex + 1}-${item.task.name}-${item.attachment.url.split("/").pop()}`);
          try {
            const bytes = await withRetry(() => fetchBytes(item.attachment.url), 2, ensureActive);
            const sniffed = L.validateDownload(bytes, "");
            if (!sniffed) throw new Error("无法识别的图片格式，已跳过");
            const ext = sniffed;
            let name = base + ext;
            const used = [...urlMap.values()].filter((value) => value.chapterDir === chapterDir).map((value) => value.name);
            let counter = 2;
            while (used.includes(name)) {
              name = `${base}-${counter}${ext}`;
              counter += 1;
            }
            urlMap.set(item.attachment.url, { chapterDir, name });
            zipFiles.push({ path: `${prefix}/${chapterDir}/图片/${name}`, data: bytes });
            state.progress.done += 1;
          } catch (error) {
            if (error instanceof Cancelled) break;
            failures.push({ name: item.attachment.name, error: String(error.message || error) });
          }
          renderPanel();
        }
      }

      const { files } = buildMarkdownFiles(catalog, urlMap);
      for (const file of files) zipFiles.push({ path: `${prefix}/${file.path}`, data: L.utf8(file.text) });

      if (fileItems.length) {
        state.progress = { done: 0, total: fileItems.length, label: "下载附件" };
        renderPanel();
        let cursor = 0;
        const worker = async () => {
          while (cursor < fileItems.length && !state.cancelled) {
            const item = fileItems[cursor];
            cursor += 1;
            const chapterDir = `${L.pad2(item.chapterIndex + 1)}-${L.slug(item.chapter.name)}`;
            const target = packagePath(item, chapterDir);
            const limitMb = Number(state.settings.maxFileMB) || 200;
            try {
              ensureActive();
              if (item.attachment.size && item.attachment.size > limitMb * 1048576) {
                throw new Error(`超过单文件上限 ${limitMb} MB`);
              }
              const bytes = await withRetry(() => fetchBytes(item.attachment.url), 2, ensureActive);
              if (bytes.length > limitMb * 1048576) throw new Error(`超过单文件上限 ${limitMb} MB`);
              L.validateDownload(bytes, (item.attachment.name.match(/\.[a-z0-9]+$/i) || [""])[0].toLowerCase());
              zipFiles.push({ path: `${prefix}/${target.path}`, data: bytes });
              state.progress.done += 1;
              log(`✓ ${target.name}`);
            } catch (error) {
              if (error instanceof Cancelled) break;
              failures.push({ name: target.name, error: String(error.message || error) });
              log(`✗ ${target.name}：${error.message || error}`);
            }
            renderPanel();
          }
        };
        await Promise.all(
          Array.from({ length: Math.max(1, Math.min(4, Number(state.settings.concurrency) || 2)) }, () => worker()),
        );
      }

      if (state.cancelled) log("已取消，保留已完成的部分。");
      if (failures.length) {
        log(`完成：${state.progress.done}，失败 ${failures.length} 个。`);
        for (const item of failures.slice(0, 5)) log(`  ✗ ${item.name}：${item.error}`);
      } else if (state.progress.total) {
        log(`完成 ${state.progress.done}/${state.progress.total}。`);
      }

      const seen = new Set();
      for (const file of zipFiles) {
        let candidate = file.path;
        let counter = 2;
        while (seen.has(candidate)) {
          const dot = candidate.lastIndexOf(".");
          candidate = dot > 0 ? `${candidate.slice(0, dot)}-${counter}${candidate.slice(dot)}` : `${candidate}-${counter}`;
          counter += 1;
        }
        seen.add(candidate);
        file.path = candidate;
      }
      const totalBytes = zipFiles.reduce((sum, file) => sum + (file.data ? file.data.length : 0), 0);
      if (totalBytes > 300 * 1024 * 1024) {
        log(`提示：本次内容约 ${(totalBytes / 1048576).toFixed(0)} MB，ZIP 在内存中构建。`);
      }
      const zip = L.makeZip(zipFiles);
      const stamp = new Date().toISOString().slice(0, 10);
      saveBlob(zip, `${prefix}-${stamp}.zip`, "application/zip");
      log(`已生成 ZIP：${zipFiles.length} 个文件，${(zip.length / 1048576).toFixed(1)} MB`);
    } finally {
      state.busy = false;
      renderPanel();
    }
  }

  /* ------------------------------------------------------------------ *
   * UI
   * ------------------------------------------------------------------ */
  function log(message) {
    const line = `${new Date().toLocaleTimeString()} ${message}`;
    state.log.push(line);
    if (state.log.length > 80) state.log.shift();
    const box = document.getElementById("sh-log");
    if (box) {
      box.textContent = state.log.join("\n");
      box.scrollTop = box.scrollHeight;
    }
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.assign(node, attrs || {});
    (children || []).forEach((child) => node.append(child));
    return node;
  }

  const css = `
  #${FAB_ID}{position:fixed;right:18px;bottom:96px;z-index:2147483000;width:42px;height:42px;border-radius:50%;
    background:#1f6feb;color:#fff;border:none;font-size:15px;font-weight:600;cursor:pointer;
    box-shadow:0 4px 14px rgba(0,0,0,.25);font-family:system-ui,sans-serif}
  #${PANEL_ID}{position:fixed;right:18px;bottom:148px;z-index:2147483001;width:380px;max-height:70vh;display:none;
    flex-direction:column;background:#fff;color:#111;border:1px solid #d0d7de;border-radius:12px;
    box-shadow:0 12px 40px rgba(0,0,0,.22);font:13px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;overflow:hidden}
  #${PANEL_ID}.open{display:flex}
  #${PANEL_ID} header{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;
    background:#1f6feb;color:#fff;font-weight:600}
  #${PANEL_ID} header button{background:transparent;border:none;color:#fff;font-size:16px;cursor:pointer}
  #${PANEL_ID} .tabs{display:flex;gap:6px;padding:8px 10px;border-bottom:1px solid #e6e8eb}
  #${PANEL_ID} .tabs button{flex:1;padding:6px;border:1px solid #d0d7de;border-radius:8px;background:#f6f8fa;cursor:pointer}
  #${PANEL_ID} .tabs button.active{background:#1f6feb;color:#fff;border-color:#1f6feb}
  #${PANEL_ID} .body{padding:10px 12px;overflow:auto}
  #${PANEL_ID} .row{display:flex;gap:8px;align-items:center;margin:6px 0}
  #${PANEL_ID} .grow{flex:1}
  #${PANEL_ID} button.act{padding:6px 10px;border-radius:8px;border:1px solid #d0d7de;background:#f6f8fa;cursor:pointer}
  #${PANEL_ID} button.act.primary{background:#1f6feb;border-color:#1f6feb;color:#fff}
  #${PANEL_ID} button.act:disabled{opacity:.5;cursor:not-allowed}
  #${PANEL_ID} .tree{max-height:220px;overflow:auto;border:1px solid #e6e8eb;border-radius:8px;padding:6px 8px}
  #${PANEL_ID} .tree h4{margin:6px 0 2px;font-size:12px;color:#57606a}
  #${PANEL_ID} .tree li{list-style:none;margin:2px 0}
  #${PANEL_ID} .badge{display:inline-block;padding:0 6px;border-radius:999px;background:#eef2f7;color:#57606a;font-size:11px}
  #${PANEL_ID} pre#sh-log{white-space:pre-wrap;margin:8px 0 0;max-height:150px;overflow:auto;background:#0d1117;
    color:#c9d1d9;border-radius:8px;padding:8px;font:11px/1.45 ui-monospace,monospace}
  #${PANEL_ID} .bar{height:6px;background:#e6e8eb;border-radius:999px;overflow:hidden}
  #${PANEL_ID} .bar>i{display:block;height:100%;background:#1f6feb;width:0}
  #${PANEL_ID} label{display:flex;gap:8px;align-items:center;margin:6px 0}
  `;

  function styleOnce() {
    if (document.getElementById("seentao-helper-style")) return;
    const tag = document.createElement("style");
    tag.id = "seentao-helper-style";
    tag.textContent = css;
    document.head.append(tag);
  }

  let activeTab = "tree";

  function renderPanel() {
    const panel = document.getElementById(PANEL_ID);
    if (!panel) return;
    panel.replaceChildren();

    const header = el("header", {}, [
      el("span", { textContent: `Seentao Helper ${VERSION}` }),
      el("button", { textContent: "×", title: "关闭", onclick: () => togglePanel(false) }),
    ]);

    const tabs = el("div", { className: "tabs" });
    [
      ["tree", "目录"],
      ["video", "视频"],
      ["export", "导出"],
      ["settings", "设置"],
    ].forEach(([key, label]) => {
      const button = el("button", { textContent: label, className: activeTab === key ? "active" : "" });
      button.onclick = () => {
        activeTab = key;
        renderPanel();
      };
      tabs.append(button);
    });

    const body = el("div", { className: "body" });
    if (activeTab === "tree") body.append(renderTree());
    if (activeTab === "video") body.append(renderVideo());
    if (activeTab === "export") body.append(renderExport());
    if (activeTab === "settings") body.append(renderSettings());

    panel.append(header, tabs, body);
  }

  function renderTree() {
    const wrap = el("div");
    wrap.append(
      el("div", { className: "row" }, [
        el("button", {
          className: "act",
          textContent: state.catalog ? "重新读取" : "读取课程结构",
          onclick: async (event) => {
            event.target.disabled = true;
            try {
              state.catalog = await loadCatalog(log);
              state.catalogError = "";
              log(`已读取：${state.catalog.chapters.length} 章`);
            } catch (error) {
              state.catalogError = String(error.message || error);
              log(`读取失败：${state.catalogError}`);
            }
            renderPanel();
          },
        }),
        el("span", {
          className: "badge",
          textContent: liveIdentity()
            ? liveIdentity().classId
              ? "已识别课程上下文"
              : "已识别登录，但缺少班级上下文"
            : "未识别登录参数",
        }),
      ]),
    );

    if (state.catalogError && !state.catalog) {
      const box = el("p", { textContent: "读取失败：" + state.catalogError });
      box.style.color = "#b42318";
      wrap.append(box);
      return wrap;
    }
    if (!state.catalog) {
      wrap.append(el("p", { textContent: "点击上方按钮读取当前账号的课程结构（只读）。" }));
      return wrap;
    }

    const filterRow = el("div", { className: "row" });
    const typeSelect = el("select");
    [
      ["all", "全部类型"],
      ["doc", "文档/PPT/PDF"],
      ["video", "视频"],
      ["quiz", "测验"],
      ["practice", "实践/画板"],
    ].forEach(([value, label]) => {
      const option = el("option", { value, textContent: label });
      if (state.filters.type === value) option.selected = true;
      typeSelect.append(option);
    });
    typeSelect.onchange = () => {
      state.filters.type = typeSelect.value;
      renderPanel();
    };
    const stateSelect = el("select");
    [
      ["all", "全部状态"],
      ["done", "已完成"],
      ["todo", "未完成"],
    ].forEach(([value, label]) => {
      const option = el("option", { value, textContent: label });
      if (state.filters.state === value) option.selected = true;
      stateSelect.append(option);
    });
    stateSelect.onchange = () => {
      state.filters.state = stateSelect.value;
      renderPanel();
    };
    filterRow.append(typeSelect, stateSelect);
    wrap.append(filterRow);

    const tree = el("div", { className: "tree" });
    state.catalog.chapters.forEach((chapter, chapterIndex) => {
      tree.append(el("h4", { textContent: `${chapterIndex + 1}. ${chapter.name}` }));
      const list = el("ul");
      chapter.projects.forEach((project) => {
        list.append(
          el("li", {}, [
            el("strong", { textContent: project.projectName }),
            el("span", { className: "badge", textContent: `${project.tasks.length} 任务` }),
          ]),
        );
        const sub = el("ul");
        L.filterTasks(project.tasks, state.filters)
          .forEach((task) => {
            sub.append(
              el("li", {}, [
                document.createTextNode(`${task.name} `),
                el("span", { className: "badge", textContent: L.typeLabel(task.taskType) }),
              ]),
            );
          });
        list.append(sub);
      });
      tree.append(list);
    });
    wrap.append(tree);
    return wrap;
  }

  function renderVideo() {
    const wrap = el("div");
    const video = state.video;
    const enable = el("input", { type: "checkbox", checked: video.enabled });
    enable.onchange = () => {
      video.enabled = enable.checked;
      if (!video.enabled) {
        video.queue = [];
        video.index = -1;
      }
      renderPanel();
    };
    const auto = el("input", { type: "checkbox", checked: video.autoNext });
    auto.onchange = () => {
      video.autoNext = auto.checked;
    };
    const resume = el("input", { type: "checkbox", checked: video.resume });
    resume.onchange = () => {
      video.resume = resume.checked;
      savePositions();
    };

    wrap.append(
      el("label", {}, [enable, document.createTextNode("启用播放辅助（默认关闭）")]),
      el("label", {}, [auto, document.createTextNode("视频结束后切换到下一任务")]),
      el("label", {}, [resume, document.createTextNode("记住并恢复播放位置")]),
      el("p", {
        textContent:
          "只控制页面里真实的 <video> 元素，不修改平台学习记录。后台播放取决于浏览器与平台策略，无法保证。",
      }),
    );

    const tasks = videoTasks();
    if (!tasks.length) {
      wrap.append(el("p", { textContent: "先读取课程结构，或本课程没有视频任务。" }));
      const status = el("pre", { id: "sh-log", textContent: state.log.join("\n") });
      wrap.append(status);
      return wrap;
    }

    const buttons = el("div", { className: "row" }, [
      el("button", {
        className: "act",
        textContent: "从当前任务开始",
        onclick: () => {
          const current = currentTaskId();
          const position = tasks.findIndex((task) => task.taskId === current);
          state.video.queue = tasks;
          state.video.index = position >= 0 ? position : 0;
          log(`视频队列已建立：${tasks.length} 个视频，当前第 ${state.video.index + 1} 个。`);
          renderPanel();
        },
      }),
      el("button", {
        className: "act",
        textContent: "播放/暂停",
        onclick: () => {
          const element = pageVideo();
          if (!element) {
            log("当前页面没有视频元素。");
            renderPanel();
            return;
          }
          if (element.paused) element.play().catch((error) => log(`播放失败：${error.message}`));
          else element.pause();
        },
      }),
      el("button", {
        className: "act",
        textContent: "上一个",
        onclick: () => {
          const queue = state.video.queue.length ? state.video.queue : tasks;
          const current = currentTaskId();
          const index = queue.findIndex((task) => task.taskId === current);
          const previous = index > 0 ? queue[index - 1] : null;
          if (previous) navigateToTask(previous).then(() => renderPanel());
          else log("已经是第一个视频。");
          renderPanel();
        },
      }),
      el("button", {
        className: "act",
        textContent: "下一个",
        onclick: () => {
          const queue = state.video.queue.length ? state.video.queue : tasks;
          const next = L.nextVideoTask(queue, currentTaskId());
          if (next) navigateToTask(next).then(() => renderPanel());
          else log("已经是最后一个视频。");
          renderPanel();
        },
      }),
      el("button", {
        className: "act",
        textContent: "停止",
        onclick: () => {
          state.video.enabled = false;
          state.video.queue = [];
          attachVideo._taskForResume = "";
          const element = pageVideo();
          if (element) element.pause();
          log("已停止播放辅助。");
          renderPanel();
        },
      }),
    ]);
    wrap.append(buttons);

    const element = pageVideo();
    if (element) {
      wrap.append(
        el("p", {
          textContent: `当前视频：${fmtTime(element.currentTime)} / ${fmtTime(element.duration)} · ${
            element.paused ? "已暂停" : "播放中"
          }`,
        }),
      );
    } else {
      wrap.append(el("p", { textContent: "当前页面未检测到视频元素。" }));
    }
    if (video.lastError) {
      const box = el("p", { textContent: video.lastError });
      box.style.color = "#b42318";
      wrap.append(box);
    }

    const list = el("div", { className: "tree" });
    tasks.forEach((task, index) => {
      const button = el("button", {
        className: "act",
        textContent: `${index + 1}. ${task.chapterName} · ${task.name}`,
        onclick: () => {
          state.video.queue = tasks;
          state.video.index = index;
          navigateToTask(task).then(() => renderPanel());
          renderPanel();
        },
      });
      list.append(el("div", { className: "row" }, [button]));
    });
    wrap.append(list);
    wrap.append(el("pre", { id: "sh-log", textContent: state.log.join("\n") }));
    return wrap;
  }

  function renderExport() {
    const wrap = el("div");
    const progress = el("div", {}, [
      el("div", { className: "row" }, [
        el("span", { className: "grow", textContent: state.progress.label || "空闲" }),
        el("span", { textContent: `${state.progress.done}/${state.progress.total}` }),
      ]),
      el("div", { className: "bar" }, [
        el("i", {
          style: `width:${state.progress.total ? (100 * state.progress.done) / state.progress.total : 0}%`,
        }),
      ]),
    ]);

    const buttons = el("div", { className: "row" }, [
      el("button", {
        className: "act primary",
        textContent: "导出课程 ZIP",
        disabled: state.busy,
        onclick: async (event) => {
          event.target.disabled = true;
          try {
            await buildPackage(false);
          } catch (error) {
            log(`导出失败：${error.message || error}`);
          }
          state.busy = false;
          renderPanel();
        },
      }),
      el("button", {
        className: "act",
        textContent: "仅 Markdown",
        disabled: state.busy,
        onclick: async (event) => {
          event.target.disabled = true;
          try {
            await buildPackage(true);
          } catch (error) {
            log(`导出失败：${error.message || error}`);
          }
          state.busy = false;
          renderPanel();
        },
      }),
      el("button", {
        className: "act",
        textContent: "取消",
        disabled: !state.busy,
        onclick: () => {
          state.cancelled = true;
          abortDownloads();
          log("正在取消…");
        },
      }),
    ]);

    wrap.append(
      el("p", {
        textContent: "导出内容：章节 Markdown、题库、PDF/PPT/图片附件。视频默认不包含。",
      }),
      buttons,
      progress,
    );
    const logBox = el("pre", { id: "sh-log", textContent: state.log.join("\n") });
    wrap.append(logBox);
    return wrap;
  }

  function renderSettings() {
    const wrap = el("div");
    const number = el("input", { type: "number", min: "1", max: "4", value: state.settings.concurrency });
    number.onchange = () => {
      state.settings.concurrency = Math.max(1, Math.min(4, Number(number.value) || 2));
      saveSettings();
    };
    const videos = el("input", { type: "checkbox", checked: state.settings.includeVideos });
    videos.onchange = () => {
      state.settings.includeVideos = videos.checked;
      saveSettings();
    };
    const learned = el("input", { type: "checkbox", checked: state.settings.onlyLearned });
    learned.onchange = () => {
      state.settings.onlyLearned = learned.checked;
      saveSettings();
    };
    const inline = el("input", { type: "checkbox", checked: state.settings.includeInlineImages !== false });
    inline.onchange = () => {
      state.settings.includeInlineImages = inline.checked;
      saveSettings();
    };
    const limit = el("input", { type: "number", min: "10", max: "1024", value: state.settings.maxFileMB || 200 });
    limit.onchange = () => {
      state.settings.maxFileMB = Math.max(10, Math.min(1024, Number(limit.value) || 200));
      saveSettings();
    };
    wrap.append(
      el("label", {}, [document.createTextNode("并发下载数"), number]),
      el("label", {}, [videos, document.createTextNode("包含视频（体积大，默认关闭）")]),
      el("label", {}, [learned, document.createTextNode("仅导出已完成任务")]),
      el("label", {}, [inline, document.createTextNode("包含正文内嵌图片")]),
      el("label", {}, [document.createTextNode("单文件上限（MB）"), limit]),
      el("p", { textContent: "设置保存在浏览器本地，不上传。" }),
    );
    return wrap;
  }

  function togglePanel(force) {
    const panel = document.getElementById(PANEL_ID);
    if (!panel) return;
    const open = typeof force === "boolean" ? force : !panel.classList.contains("open");
    panel.classList.toggle("open", open);
    state.settings.open = open;
    saveSettings();
    if (open) renderPanel();
  }

  function mount() {
    styleOnce();
    if (!document.getElementById(FAB_ID)) {
      const fab = el("button", { id: FAB_ID, textContent: "S", title: "Seentao Helper" });
      fab.onclick = () => togglePanel();
      document.body.append(fab);
    }
    if (!document.getElementById(PANEL_ID)) {
      const panel = el("div", { id: PANEL_ID });
      document.body.append(panel);
      renderPanel();
      if (state.settings.open) panel.classList.add("open");
    }
  }

  /* ------------------------------------------------------------------ */
  injectPageHook();

  function boot() {
    if (!/\/runner_web\//.test(location.pathname)) return;
    mount();
    startVideoWatcher();
    const observer = new MutationObserver(() => {
      if (!document.getElementById(PANEL_ID) || !document.getElementById(FAB_ID)) mount();
    });
    observer.observe(document.body, { childList: true, subtree: false });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  const TEST_MODE = (() => {
    try {
      return localStorage.getItem("seentao-helper.testMode") === "1";
    } catch (error) {
      return false;
    }
  })();

  globalThis.SeentaoHelper = {
    version: VERSION,
    open: () => togglePanel(true),
    refresh: async () => {
      state.catalog = await loadCatalog(log);
      return state.catalog;
    },
    ...(TEST_MODE
      ? {
          get identity() {
            const { userToken, ...safe } = liveIdentity() || {};
            return safe;
          },
          get catalog() {
            return state.catalog;
          },
          setCatalog: (catalog) => {
            state.catalog = catalog;
            renderPanel();
          },
          debug: () => ({
            positions: state.video.positions,
            queue: state.video.queue.map((task) => task.taskId),
            task: currentTaskId(),
            enabled: state.video.enabled,
          }),
        }
      : {}),
  };
})();
