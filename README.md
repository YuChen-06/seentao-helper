# Seentao Helper — 新道云学习助手

适用于新道云数智实践教学平台（`edu.seentao.com`）的**非官方**用户脚本：课程目录、资料批量下载、Markdown/ZIP 归档，以及可选的视频播放辅助。只读，不上传数据，不自动答题。

- Greasy Fork：<https://greasyfork.org/zh-CN/scripts/610818>
- GitHub 安装：<https://github.com/YuChen-06/seentao-helper/raw/main/seentao-helper.user.js>
- Releases：<https://github.com/YuChen-06/seentao-helper/releases>
- Issues：<https://github.com/YuChen-06/seentao-helper/issues>
- 源码 / CI：<https://github.com/YuChen-06/seentao-helper/tree/develop> · <https://github.com/YuChen-06/seentao-helper/actions>

## 功能

- 课程章节、项目、任务目录，按类型（文档/视频/测验/实践）与完成状态筛选
- 批量下载 PDF、PPT、Word、图片**及正文内嵌图片**，并发队列、进度、取消、失败重试、单文件大小上限
- 导出 Markdown（课程索引、章节说明、教学内容、题库）并打包为 ZIP；文件名保留原名、UTF-8、相对路径
- 题库导出：题干、选项、我的作答、平台已确认的答案；未确认的明确标注
- 可选视频辅助：队列、连续播放、断点恢复、上一个/下一个、停止（默认关闭）
- 只读：不提交作答、不进入/完成任务、不修改成绩、不获取未解锁答案

## 安装

1. 安装 [Tampermonkey](https://www.tampermonkey.net/)。
2. 打开 Greasy Fork 或 GitHub 安装链接，在扩展中确认。

**Chrome 138+ / Tampermonkey 5.3+**：需要给 Tampermonkey 执行用户脚本的权限——在扩展详情页打开「允许运行用户脚本」**或**在 `chrome://extensions` 打开「开发者模式」，二者其一即可（官方说明：<https://www.tampermonkey.net/faq.php?q=Q209>）。

## 使用

1. 打开课程页面（`https://edu.seentao.com/runner_web/...`），点右下角 `S`。
2. 「目录」→「读取课程结构」。首次使用请先进入任一课程任务页，脚本才能捕获班级上下文。
3. 「导出」→「导出课程 ZIP」（附件 + 正文图片 + Markdown）或「仅 Markdown」。
4. 「视频」→ 启用播放辅助后建立队列，可连续播放与断点恢复。
5. 「设置」：并发数、是否含视频、是否仅已完成、是否含正文图片、单文件上限。

## 视频辅助的范围

- 只操作页面里真实的 `<video>`：播放/暂停/跳转；不修改平台学习记录、不伪造观看时长。
- 断点位置保存在本地浏览器，不同步到其他设备。
- 自动切换依赖平台任务列表可点击；导航需唯一可见匹配，点击后确认任务确实切换，否则保留断点并提示。
- 后台播放受浏览器节能策略和平台播放器限制，无法保证，也不会绕过平台检测。
- 默认关闭，随时「停止」。

## 验证范围（如实说明）

| 项目 | 状态 |
|---|---|
| Tampermonkey 安装 | Chrome for Testing 156 + Tampermonkey 5.5.1，扩展面板可见脚本 |
| 功能测试 | 同一构建文件注入登录页面 + 最小 GM 兼容层：真实课程 5 章 / 8 项目 / 123 任务；完整导出 71 个平台附件 0 失败；正文内嵌图下载与本地化改写通过 |
| 视频辅助 | 合成页面（真实 `<video>`）：队列、断点跳转、`ended` 自动切换、导航失败保断点 |
| 真实课程播放器 | **未验证**：当前账号的课程 Project 在平台显示为已收回，任务/播放器页面无法打开 |

## 隐私与权限

- 本地运行，不上传课程资料，无广告、无遥测、无远程配置。
- 登录 token 只从页面自身 `localStorage.qs` 读取使用，不复制、不持久化到别处；`sessionStorage` 仅缓存 `classId`、`userId`、`userName` 等身份字段，换账号时自动失效。
- `GM_xmlhttpRequest` 仅访问 `@connect` 列出的平台与对象存储域名（`edu.seentao.com`、`api.seentao.com`、`dbe3-public.oss-cn-beijing.aliyuncs.com`、`oss-public.seentao.com`、`pbu-public.oss-cn-beijing.aliyuncs.com`）。
- 权限：`GM_xmlhttpRequest`、`GM_getValue`、`GM_setValue`、`GM_registerMenuCommand`、`unsafeWindow`（仅用于读取页面注入的班级 ID）。

## 已知限制

- 平台答案键默认锁定，脚本只输出平台已公布或由平台判定推知的答案。
- 实践/画板任务只有说明文字与参考图，交互模拟器无法归档。
- 大课程 ZIP 在内存中构建；单文件默认上限 200 MB，可在设置中调整。
- 依赖平台内部接口，改版后可能失效；失效时面板显示具体错误，不写入错误数据。

## 开发

```bash
npm run build   # src/lib.js + src/app.js -> seentao-helper.user.js（不压缩不混淆）
npm test        # node:test：ZIP/CRC32/Markdown/题库/队列/筛选/内嵌图/文件校验
npm run check   # 元数据、版本一致性、禁用模式、敏感信息
```

`develop` 保存源码、测试、文档和 CI；`main` 只保留安装文件与发布说明，由 tag 触发的 workflow 校验版本并上传 Release 资产。

## References & Acknowledgements

产品设计与工程取舍参考了以下开源项目（未复制其代码）：

- [canvas-course-downloader](https://github.com/jasp-nerd/canvas-course-downloader)（MIT）：失败可见的导出结果、下载错误清单。
- [get-class-material](https://github.com/jabir95tsai/get-class-material)（MIT）：断点续传与重复文件复用。
- [Chaoxing-PDF-Dumper](https://github.com/Fiatnorm/Chaoxing-PDF-Dumper)（MIT）：单文件脚本结构、SPA 面板去重。
- [canvas-export](https://github.com/getcanvasplus/canvas-export)（MIT）：无依赖 stored ZIP 与 UTF-8 文件名处理。

## License

MIT（代码）。归档内容版权归原课程权利人所有，不在许可证范围内。本项目与新道云平台运营方无关。
