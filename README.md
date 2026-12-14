# Seentao Helper — 新道云学习助手

新道云数智实践教学平台（`edu.seentao.com`）的非官方用户脚本。把课程目录、教学附件和习题整理到本地，方便离线阅读和复习；可选视频播放辅助。只读，不上传数据。

## 功能

- **课程目录**：章节、项目、任务一览，可按类型和完成状态筛选
- **资料下载**：PDF、PPT、Word、图片以及正文内嵌图，带进度、取消和失败重试
- **题库导出**：题干、选项、我的作答、平台已确认的答案；未确认的明确标注
- **Markdown / ZIP**：按章节生成可离线阅读的资料包，文件名保留原名
- **视频辅助**（默认关闭）：队列连续播放、断点恢复、上一个/下一个

## 安装

推荐从 [Greasy Fork](https://greasyfork.org/zh-CN/scripts/610818) 安装；也可以手动安装 [GitHub 上的脚本](https://github.com/YuChen-06/seentao-helper/raw/main/seentao-helper.user.js)。

先装好 [Tampermonkey](https://www.tampermonkey.net/)。Chrome 138+ 需要在扩展详情页打开「允许运行用户脚本」，或在 `chrome://extensions` 打开「开发者模式」，二者其一即可（[官方说明](https://www.tampermonkey.net/faq.php?q=Q209)）。

## 使用

1. 打开课程页面，点右下角 `S`。
2. 「目录」→「读取课程结构」。首次请先进入任意课程任务页，脚本需要从页面请求里拿到班级上下文。
3. 「导出」→「导出课程 ZIP」或「仅 Markdown」。
4. 「视频」→ 启用播放辅助后建立队列。
5. 「设置」里可调并发数、是否包含视频/正文图片、单文件大小上限。

## 归档结构

```text
区块链基础/
├── 00-课程总索引.md
├── 01-区块链入门/
│   ├── README.md
│   ├── 教学内容.md
│   ├── 章节题库.md
│   ├── PPT/
│   └── 图片/
├── 04-区块链架构解析和环境搭建/
│   ├── PDF/
│   └── ...
└── ...
```

每章一个目录，`教学内容.md` 含平台正文与附件文字，`章节题库.md` 为本章题目；附件按类型放入 `PDF/`、`PPT/`、`图片/`、`其他附件/`。全部使用相对路径，解压后可独立阅读。

## 注意事项

- 平台默认锁定答案，脚本只输出平台已公布或由平台判定推知的答案，其余标注「未确认」。
- 实践、画板类任务只有说明文字和参考图，交互模拟器无法归档。
- 视频辅助只控制页面里真实的 `<video>`：不伪造观看时长、不修改学习记录、不自动提交答案、不绕过权限。后台播放受浏览器和平台限制，无法保证。
- 视频功能在合成页面验证过；当前账号的课程在平台显示为已收回，真实播放器页尚未验证。
- 大课程 ZIP 在内存中构建，低内存设备可能失败。

## 开发与反馈

源码、测试和文档在 [`develop`](https://github.com/YuChen-06/seentao-helper/tree/develop) 分支；`main` 只保留安装文件。构建与测试：

```bash
npm run build   # src/lib.js + src/app.js -> seentao-helper.user.js
npm test
npm run check
```

遇到问题或有建议，请到 [Issues](https://github.com/YuChen-06/seentao-helper/issues) 反馈。也欢迎直接提交 PR。

## 致谢

产品设计与工程取舍参考了这些开源项目（仅参考，未复制代码）：

- [Chaoxing-PDF-Dumper](https://github.com/Fiatnorm/Chaoxing-PDF-Dumper)（MIT）
- [canvas-course-downloader](https://github.com/jasp-nerd/canvas-course-downloader)（MIT）
- [get-class-material](https://github.com/jabir95tsai/get-class-material)（MIT）
- [canvas-export](https://github.com/getcanvasplus/canvas-export)（MIT）

## License

MIT。课程资料版权归原权利人所有，不在本许可证范围内；本项目与新道云平台运营方无关。
