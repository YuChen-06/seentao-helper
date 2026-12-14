# 测试与验证

## 自动化（CI）

```bash
npm run build
npm test        # node:test：ZIP/CRC32/Markdown/题库/队列/筛选/内嵌图/文件校验
npm run check   # 元数据、URL、版本一致性、禁用模式、敏感信息
```

`tests/lib.test.mjs` 共 22 项，覆盖：命名与截断、CRC32、ZIP 条目上限、身份解析、Markdown 渲染、
答案来源、视频队列/断点门槛、任务筛选、内嵌图片提取、文件类型嗅探与 HTML 误响应拒绝。

## 浏览器验证矩阵

| 场景 | 方式 | 结果 |
|---|---|---|
| Tampermonkey 安装 | Chrome for Testing 156 + TM 5.5.1，本地扩展 + 开发者模式 | 脚本出现在扩展面板 |
| 真实课程结构 | 构建文件注入登录页 + GM 兼容层 | 5 章 / 8 项目 / 123 任务 |
| 完整导出（v0.2.6） | 同上，3 并发，不取消 | 71 个平台附件 + 239 张正文图片，0 失败；ZIP 328 条目、320,856,452 B、`testzip` 通过 |
| 正文内嵌图 | 合成 catalog + 本地 CORS 代理 | 图片落到 `图片/`，Markdown 改成相对路径，远端 URL 消失 |
| 取消/失败 | 手动取消；代理 502 注入 | 取消后停止重试、保留已完成项；失败逐条列出 |
| 视频辅助 | 合成页面（真实 `<video>`） | 队列启动、断点跳转、`ended` 后自动切下一任务、导航失败保留断点 |
| 真实课程播放器 | 平台当前把 Project 显示为已收回，任务页打不开 | **未验证** |
| GF 安装 | `update.greasyfork.org` 取脚本 | 版本与 Release 一致 |

## 本机复现

见仓库 `docs/release.md` 与 `scripts/`；浏览器 harness 使用 Playwright 连接本地 CDP，
GM 兼容层仅实现 `GM_xmlhttpRequest`（经本地 CORS 代理）与 `GM_getValue/SetValue`。
生产脚本包含一个显式的测试开关：`SeentaoHelper.setCatalog` / `identity` / `debug`
仅在 `localStorage["seentao-helper.testMode"] === "1"` 时挂载，正常用户不会看到；
其余功能没有测试专用分支。
