# 发布与维护

## 当前状态（2026-12-14）

| 项 | 值 |
|---|---|
| 仓库 | <https://github.com/YuChen-06/seentao-helper>（public） |
| 分支 | `main` = 安装文件 + 说明；`develop` = 源码、测试、文档、CI |
| 版本 | 见 `userscript.meta.json`（与 `package.json`、CHANGELOG 首行一致，`npm run check` 校验） |
| Greasy Fork | <https://greasyfork.org/zh-CN/scripts/610818> |
| GF 同步源 | `https://github.com/YuChen-06/seentao-helper/releases/latest/download/seentao-helper.user.js`，模式「自动」；已同步 0.2.6 |
| GitHub webhook | 已移除。GF 页面生成的三组 secret 逐个测试，投递均返回 `403 Invalid HTTP Response: 403` |
| CI | `ci`：develop push/PR；`release`：tag `v*` |

## 发版流程

```bash
git checkout develop
# 修改 src/**，同步 bump userscript.meta.json / package.json / CHANGELOG.md
npm run ci
git commit -am "feat: ..." && git push origin develop

git checkout main
git checkout develop -- seentao-helper.user.js CHANGELOG.md README.md
git commit -m "release: vX.Y.Z"
git tag vX.Y.Z && git push origin main --tags
```

`release` workflow 会校验：tag 与 `@version` 一致、CHANGELOG 含该版本、许可证行、
体积 < 2 MB、无 `eval`/`new Function`，并要求 tag 里的 `seentao-helper.user.js`
与 `origin/develop` 的构建产物逐字节一致，然后上传为 Release 资产。

该比较依赖「develop 的产物已经过 CI 验证并保持与 main 同步」；如果先改 main 文件再打 tag，
工作流会失败，这是有意设计。

## Greasy Fork 更新

1. 先完成上面的 GitHub Release；GF 同步源指向 `releases/latest/download/...`。
2. 打开脚本管理页 →「更新设置并立即同步」；GF 自动同步也会定期检查。
3. 校验：`https://greasyfork.org/scripts/610818.json` 的 `version`、`code_updated_at`，
   以及 `update.greasyfork.org/.../*.user.js` 内的 `@version`。

raw `main` 也可作为同步源，但 GitHub raw 有约 5–10 分钟 CDN 缓存，发版后立刻同步可能读到旧内容，
故默认使用 release 资产。

## 版本一致性

- `npm run check`：metadata / package.json / CHANGELOG 版本必须一致；updateURL、downloadURL 必须指向 `main`。
- `release` workflow：tag 去掉 `v` 必须等于 `// @version`。
- `ci`：构建后 `git diff --exit-code seentao-helper.user.js`，防止产物未提交。

## 回滚

已发布版本不删除：在老 tag 上重新构建并发布一个更高版本号即可；GF 支持从「历史版本」查看旧代码。
