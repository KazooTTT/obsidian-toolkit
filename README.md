# Obsidian Toolkit

KazooTTT 的个人 Obsidian 命令合集插件。把各种零散的自用工作流命令收进一个插件，随时间慢慢加功能。

- **插件 ID**：`obsidian-toolkit`
- **仓库**：https://github.com/KazooTTT/obsidian-toolkit
- **最低版本**：Obsidian ≥ 1.5.0

## 功能

### 大纲复制（Outline Copy）

把**当前激活的 Markdown 笔记**的标题大纲复制到剪贴板，不生成任何文件，方便粘贴到笔记、Issue、聊天或 Code Review 里。

| 命令 | 效果 |
|------|------|
| `复制当前笔记大纲为 Markdown 标题 / Copy outline as Markdown headings` | 只输出 `#`/`##`… 标题行，保留原始层级 |
| `复制当前笔记大纲为 Tree / Copy outline as Tree` | 输出 `tree` 命令风格的层级树，根节点是文件名 |

Tree 输出的特点：

- 使用标准 tree 符号（`├──` `└──` `│`）
- 跳级的标题（例如 `##` 直接到 `####`）会插入 `(无标题)` 占位，方便发现层级问题
- 以文档中最浅的标题层级作为树根

示例：

```text
我的笔记.md
├── 背景
│   ├── 问题
│   └── (无标题)
│       └── 细节
└── 结论
```

行为约定：

- 数据源是 Obsidian metadata cache 的标题解析结果，不自己解析 Markdown
- 执行命令前**不会隐式保存**笔记（避免触发 sync / git / linter 副作用）
- 当前没有 Markdown 笔记、或笔记没有任何标题时，弹中文 Notice 提示，**不动剪贴板**

### 复制标题和正文（Copy Note Title and Body）

把**当前激活的 Markdown 笔记**的标题和正文复制到剪贴板，方便整篇粘贴到聊天、Issue 或其他编辑器。

| 命令 | 效果 |
|------|------|
| `复制当前笔记标题和正文 / Copy note title and body` | 输出 `# 标题` 加空行再加正文；正文为空时只输出标题 |

行为约定：

- 标题使用笔记文件名（不含 `.md`），与 Obsidian 标签页标题一致
- 编辑模式下读取当前编辑器内容，因此未保存的修改也会被复制；阅读模式下回退为读取文件内容
- 执行命令前**不会隐式保存**笔记
- 去掉开头的 YAML frontmatter，以及 frontmatter 与正文之间的空行
- 若正文已经以与标题相同的 `# 标题` 开头，不再重复插入标题
- 当前没有 Markdown 笔记时，弹中文 Notice 提示，**不动剪贴板**

### Thino Linter 保护（Thino Linter Guard）

已内置原独立插件 `thino-linter-guard` 的逻辑，用来防止 obsidian-linter 在保存时污染 Thino（obsidian-memos）的虚拟编辑器文件。原独立仓库 `thino-linter-guard` 已归档。

- 打开 Thino（激活视图为 `thino_view`）时，让 linter 的文件忽略检查直接返回 true，跳过 lint。
- 从 `thino_view` 触发保存时，临时把 `linter.isEnabled` 置为 false，保存结束后恢复。
- 普通 Markdown 笔记的 lint 与保存行为完全不受影响。

依赖 obsidian-linter；没装 linter 时补丁安静跳过，不产生任何副作用。Thino 未启用或当前不在 Thino 视图时同样没有影响。该补丁在 layout ready（所有插件加载完成）后安装，避免与 obsidian-linter 自身的加载时序冲突；补丁失败只会输出 `console.warn`，不影响大纲复制等其他功能。

内置后不再需要单独启用 `thino-linter-guard` 插件，可以把它停用或从 vault 中移除。

## 安装

### BRAT（推荐）

1. 安装 [BRAT](https://github.com/TfTHacker/obsidian42-brat)
2. 添加 Beta 插件：`KazooTTT/obsidian-toolkit`
3. 在 Obsidian「设置 → 第三方插件」中启用 **Obsidian Toolkit**

### 手动安装

从 [Releases](https://github.com/KazooTTT/obsidian-toolkit/releases) 下载 `main.js`、`manifest.json`、`styles.css`，放入：

```
<Vault>/.obsidian/plugins/obsidian-toolkit/
```

然后在 Obsidian「设置 → 第三方插件」中启用 **Obsidian Toolkit**。

### 从源码构建

```bash
npm install
npm run build
```

也可以用 `npm run deploy`：先构建，再复制产物。构建完成后，把 `main.js`、`manifest.json`、`styles.css` 放到 `<Vault>/.obsidian/plugins/obsidian-toolkit/`，再启用插件。

## 开发与发布

```bash
npm run dev        # watch 模式
npm run build      # 构建
npm test           # Vitest 单测（大纲格式化、标题正文拼接、Thino 补丁都是纯函数/纯对象，不依赖 Obsidian）
```

### 发布

```bash
npm run release:patch   # 或 release:minor / release:major
```

用 bumpp 同步升级 `package.json`、`package-lock.json`、`manifest.json` 与 `versions.json`（通过 `version` 脚本自动同步），创建不带 `v` 前缀的 SemVer tag（如 `0.3.0`）并推送后，`.github/workflows/release.yml` 会自动执行测试、生产构建、元数据与产物校验，并发布正式 GitHub Release（附带 `main.js`、`manifest.json`、`styles.css`），供 Obsidian / BRAT 安装。

### 设计要点

- 大纲格式化、标题正文拼接逻辑是纯函数（`src/outline/format*.ts`、`src/copy-note/formatNoteTitleAndBody.ts`），可以在不启动 Obsidian 的情况下测试
- Obsidian API 边界保持很薄，方便以后往这个插件里加新命令
- 详细需求见 [PRD.md](PRD.md)

## 许可证

MIT © 2026 KazooTTT
