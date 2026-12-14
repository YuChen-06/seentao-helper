# Greasy Fork 发布文案（发布时使用）

- 名称：`Seentao Helper — 新道云学习助手`
- 命名空间：`https://github.com/YuChen-06/seentao-helper`
- 版本：自动取自 `seentao-helper.user.js` 的 `@version`（不要在文案里写死）
- 许可证：MIT
- 适用站点：`https://edu.seentao.com/runner_web/*`
- 语言：中文（简体）

## 简介（短）

新道云教学平台（edu.seentao.com）非官方辅助：课程目录、资料批量下载、Markdown/ZIP 归档、视频队列与断点恢复。只读，不上传数据。

## 详细说明

适用于新道云数智实践教学平台（edu.seentao.com）的非官方用户脚本，提供课程资源管理、资料归档及学习体验增强功能。

主要功能：

- 课程章节、项目及任务目录整理，按类型与完成状态筛选
- PDF、PPT、文档、图片及正文内嵌图批量下载，并发队列、进度、取消、失败重试
- 教学内容与已完成习题导出为 Markdown
- 按章节生成课程 ZIP（浏览器内打包，UTF-8 文件名，相对路径）
- 视频任务队列：连续播放、断点恢复、上一个/下一个（默认关闭）
- 只读：不提交作答、不完成任务、不修改成绩、不获取未解锁答案

隐私：脚本在浏览器本地运行，不上传课程资料，不收集账号凭证，不含广告或遥测。登录 token 只在页面内使用，不复制到别处。

已知限制：

- 平台答案键默认锁定，只导出平台已公布或由平台判定推知的答案
- 实践/画板任务只有文字与参考图
- 大课程 ZIP 在内存构建；单文件默认上限 200 MB
- 视频后台播放取决于浏览器与平台策略，无法保证

源码与反馈：https://github.com/YuChen-06/seentao-helper

本项目采用 MIT License，与新道云平台运营方无关。课程资料版权归原权利人所有。

## 标签

education, course, markdown, downloader, tampermonkey
