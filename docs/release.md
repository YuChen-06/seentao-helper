# Release checklist（Greasy Fork）

## 当前状态

| 项 | 状态 |
|---|---|
| 远程仓库 | `https://github.com/YuChen-06/seentao-helper`（**private**） |
| 分支 | `main` = 可安装脚本 + README/LICENSE/CHANGELOG；`develop` = 源码、测试、文档、CI |
| CI | `ci` workflow 在 develop 通过（build → 差异检查 → 静态检查 → 单测 → 敏感信息扫描） |
| 版本 | `0.1.0`（`userscript.meta.json`，构建时写入头部） |
| 脚本体积 | 约 47 KB，未压缩、未混淆，符合 Greasy Fork 2 MB 限制 |
| 元数据 | `@name`、`@name:zh-CN`、`@namespace`、`@version`、`@description(:zh-CN)`、`@author`、`@license MIT`、`@match`、`@grant`、`@connect`、`@run-at`、`@supportURL` |
| 隐私 | 无遥测、无上传；token 只在页面 `sessionStorage` |

## 公开前的最后一步（需要人工确认）

1. 把仓库从 private 改为 public：
   ```bash
   gh repo edit YuChen-06/seentao-helper --visibility public --accept-visibility-change-consequences
   ```
2. 确认 `git log` 与 Release 中没有课程数据、真实姓名或手机号（已在本地扫描，公开前再跑一次）：
   ```bash
   git grep -nE "userToken=|1[3-9][0-9]{9}|孟"
   ```
3. 在 Greasy Fork 提交脚本：
   - 方式 A：直接粘贴 `main` 分支的 `seentao-helper.user.js`。
   - 方式 B：填写 GitHub 原始文件 URL（`raw.githubusercontent.com/.../main/seentao-helper.user.js`），
     让 GF 托管并从仓库更新。
4. GF 发布页需要人工确认：脚本名、简介、分类、许可证、`@match` 范围。
5. 发布后可配置 GitHub webhook（GF 用户设置页 → Webhook）以便 push 自动触发更新检查；
   GF 没有公开的自动发布 API，因此每次发版仍需在站内点一次更新（或由 webhook 触发检查）。

## 发版流程

```bash
git checkout develop
# 修改 src/**，更新 userscript.meta.json 的 version 与 CHANGELOG.md
npm run ci
git commit -am "feat: ..."
git push origin develop

# 同步可安装文件到 main
git checkout main
git checkout develop -- seentao-helper.user.js README.md CHANGELOG.md
git commit -m "release: vX.Y.Z"
git tag vX.Y.Z && git push origin main --tags
```

## 已知限制（发布说明中如实写明）

- 平台答案键默认锁定；只导出错题本公布或平台判定正确的答案。
- 实践/画板只有文字与参考图。
- 大型课程 ZIP 在内存构建。
- 需要先进入课程页面以获得 `classId`；首页空壳课程需手动设置 `seentao-helper.classId`。
