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
