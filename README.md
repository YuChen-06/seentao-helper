# Seentao Helper

Seentao / 新道云 数智实践教学平台（`edu.seentao.com`）的**只读**增强用户脚本。

提供课程目录、资料批量下载、Markdown / ZIP 归档。不做自动答题、不伪造学习进度、不修改成绩、不绕过任何访问控制。

> 非官方项目，与平台运营方无关。仅在你本人有权访问的课程页面内工作。

## 功能

| 功能 | 说明 |
|---|---|
| 课程目录 | 读取当前账号所在课程的章节 / 项目 / 任务树，标注任务类型 |
| 资料发现 | 从任务详情中识别 PDF、PPT、Word、图片等附件 |
| 批量下载 | 并发受限的下载队列，支持取消、失败提示与重试 |
| Markdown 导出 | 生成课程索引、章节说明、教学内容（含平台正文与附件文本说明）、章节题库 |
| ZIP 归档 | 在浏览器内打包为 ZIP，按章节分目录，文件名保留原始名称 |
| 题库导出 | 题干、选项、我的作答、平台已确认的正确答案；未确认的明确标注 |
| 设置持久化 | 并发数、是否包含视频、是否仅导出已完成任务；仅保存在本地 |

不包含：视频自动播放、挂机、自动提交、隐藏答案获取、任何形式的进度伪造。

## 安装

1. 安装 [Tampermonkey](https://www.tampermonkey.net/)（Chrome / Edge / Firefox）。
2. 打开 `seentao-helper.user.js`，在 Tampermonkey 中确认安装。
3. 打开平台课程页面（`https://edu.seentao.com/runner_web/...`），右下角出现 `S` 按钮。

Chrome 138+ 需要在 `chrome://extensions` 里为 Tampermonkey 打开 **开发者模式** 与 **允许运行用户脚本**，否则用户脚本不会执行。

## 使用

1. 点击右下角 `S`，面板打开。
2. 「目录」→「读取课程结构」。首次读取需要页面已正常加载课程（脚本会从页面自身的请求中取得登录参数）。
3. 「导出」→「导出课程 ZIP」或「仅 Markdown」。ZIP 会在浏览器内生成并触发下载。
4. 「设置」可调整并发数（1–4）、是否包含视频、是否只导出已完成任务。

说明：

- 视频默认不打包；开启后体积会显著增大。
- 附件文本（PDF/PPT）不在脚本内解析；教学内容中列出附件名称与类型，ZIP 内含原始文件。
- 题库答案只有两种来源：平台错题本公布，或平台判定该作答正确后据此确定；其余标注「未确认」。

## 兼容性

- Chrome / Edge（Tampermonkey 5.x）、Firefox（Tampermonkey / Violentmonkey）理论可用，实际验证环境为 Chromium + Tampermonkey 5.5.1。
- 依赖平台的内部 JSON 接口；平台改版后可能需要更新选择器或接口路径。

## 隐私

- 不上传任何数据，不含统计、遥测或远程配置。
- 登录 token 只从页面自身的 `localStorage.qs` 读取使用，脚本不会复制到别处；脚本只缓存非敏感字段（classId 等）在 `sessionStorage`，关闭标签页即失效，浏览器若开启会话恢复可能保留该缓存。
- 设置保存在 `GM_setValue`（或 localStorage），仅本地。
- 网络请求只发往 `@connect` 中列出的平台与对象存储域名（`edu.seentao.com`、`api.seentao.com`、`dbe3-public.oss-cn-beijing.aliyuncs.com`、`oss-public.seentao.com`、`pbu-public.oss-cn-beijing.aliyuncs.com`）。

## 已知限制

- 平台的答案键默认未解锁（`isUnLock = 0`），脚本不会尝试绕过。
- 实践/画板类任务只有说明文字与参考图，交互模拟器无法归档。
- 视频字幕依赖平台提供，平台未提供时不会生成。
- 大体积课程 ZIP（>200 MB）在内存中构建，低内存设备可能失败。

## 开发

源码、测试、文档与 CI 位于 `develop` 分支；`main` 只保留可直接安装的 `seentao-helper.user.js` 与发布文件。

```bash
npm run build   # src/lib.js + src/app.js -> seentao-helper.user.js
npm test        # node:test 单元测试（ZIP/CRC32/Markdown/身份解析）
npm run check   # 元数据、体积、禁用模式、敏感信息扫描
```

源码拆分为纯函数 `src/lib.js` 与界面/网络层 `src/app.js`，由 `scripts/build.mjs` 拼接为单文件，**不压缩不混淆**，符合 Greasy Fork 规范。

## 许可证

MIT。归档内容版权归原课程方所有，不在本许可证范围内。
