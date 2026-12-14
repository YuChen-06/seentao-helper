# Seentao Helper — 新道云学习助手

适用于新道云数智实践教学平台（`edu.seentao.com`）的非官方开源用户脚本，提供课程资源管理、资料归档及学习体验增强功能。

- 安装（GitHub）：<https://github.com/YuChen-06/seentao-helper/raw/main/seentao-helper.user.js>
- Greasy Fork 脚本主页：<https://greasyfork.org/zh-CN/scripts/610818-seentao-helper-%E6%96%B0%E9%81%93%E4%BA%91%E5%AD%A6%E4%B9%A0%E5%8A%A9%E6%89%8B>
- 安装（Greasy Fork）：https://greasyfork.org/zh-CN/scripts/610818-seentao-helper-%E6%96%B0%E9%81%93%E4%BA%91%E5%AD%A6%E4%B9%A0%E5%8A%A9%E6%89%8B
- 问题反馈：<https://github.com/YuChen-06/seentao-helper/issues>
- 更新记录：<https://github.com/YuChen-06/seentao-helper/blob/main/CHANGELOG.md>
- Releases：<https://github.com/YuChen-06/seentao-helper/releases>

## 主要功能

- 课程章节、项目及任务目录整理，支持按类型与完成状态筛选
- PDF、PPT、文档和图片批量下载，带并发队列、进度、取消与失败重试
- 课程教学内容及已完成习题导出
- Markdown 格式整理，方便本地阅读和 AI 辅助复习
- 按章节生成完整课程 ZIP 归档（浏览器内打包，UTF-8 文件名、相对路径）
- 视频任务队列：连续播放、播放位置记录与恢复、上一个/下一个（默认关闭）
- 任务快捷导航及学习状态筛选

## 安装

1. 安装 [Tampermonkey](https://www.tampermonkey.net/)（Chrome / Edge / Firefox）。
2. 打开上面的安装链接，在扩展中确认安装。
3. 进入平台课程页面，右下角出现 `S` 按钮。

**Chrome 138+ 注意事项**：浏览器要求先在 `chrome://extensions` 打开右上角「开发者模式」，再进入 Tampermonkey 详情页打开「允许运行用户脚本」，否则用户脚本不会执行。这是 Chrome 的权限变化，与本脚本无关。

## 使用

1. 打开课程页面（`/runner_web/...`），点击右下角 `S`。
2. 「目录」→「读取课程结构」。脚本从页面自身请求中取得登录参数，不复制、不上传。
3. 「导出」→「导出课程 ZIP」或「仅 Markdown」。
4. 「视频」→ 启用播放辅助，建立队列后可连续播放与断点恢复。
5. 「设置」调整并发数（1–4）、是否包含视频、是否只导出已完成任务。

## 视频辅助说明与限制

- 只对页面里真实的 `<video>` 元素执行播放/暂停/跳转，不修改平台学习记录、不伪造观看时长。
- 断点位置保存在本地浏览器；换设备不会同步。
- 连续播放依赖平台页面上的任务列表可点击；找不到时会提示手动打开。
- 后台播放取决于浏览器节能策略与平台播放器；脚本不保证后台不被暂停，也不会绕过平台检测。
- 该功能默认关闭，可随时点「停止」。

## 隐私说明

- 脚本在浏览器本地运行，不上传课程资料，不收集账号凭证，不含广告或遥测。
- 登录 token 只从页面自身 `localStorage.qs` 读取使用，不复制到其它位置；仅在 `sessionStorage` 缓存 `classId`、`userId`、`userName` 等身份字段，关闭标签页即失效。
- 网络请求只发往 `@connect` 列出的平台与对象存储域名。
- 仅用于管理本人有权访问的课程资源。

## 已知限制

- 平台答案键默认锁定，脚本只导出平台已公布或由平台判定推知的答案，其余标注未确认。
- 实践/画板任务只有说明文字与参考图，交互模拟器无法归档。
- 大课程 ZIP 在内存中构建，低内存设备可能失败。
- 依赖平台内部接口，改版后可能失效；失效时面板会显示错误，不会写入错误数据。

## 兼容性

- 安装验证：Chrome for Testing 156 + Tampermonkey 5.5.1（扩展面板可见脚本、可加载）。
- 功能验证：内置构建文件注入同一登录页面，配最小 GM 兼容层运行；真实课程读取 5 章/8 项目/123 任务，完整导出 71 个附件 0 失败。
- 视频辅助在合成页面（真实 `<video>`）验证；该账号当前平台 UI 显示项目已收回，任务播放器页面无法打开，因此真实播放器行为未验证。
- Firefox / Edge 使用 Tampermonkey 理论可用，未实测。

## 开发

```bash
npm run build   # src/lib.js + src/app.js -> seentao-helper.user.js
npm test        # 单元测试（ZIP/CRC32/Markdown/题库/队列/筛选）
npm run check   # 元数据、体积、禁用模式、敏感信息扫描
```

源码、测试、文档与 CI 位于 `develop` 分支；`main` 只保留安装文件与发布说明。构建产物不压缩、不混淆，符合 Greasy Fork 规则。

## 开源与反馈

本项目采用 MIT License，与新道云平台运营方无关。课程资料的版权归原权利人所有，请勿再分发。

问题反馈：<https://github.com/YuChen-06/seentao-helper/issues>
