# File Type Enabler

File Type Enabler 让 HTML、EPUB 和 XMind 文件出现在 Obsidian 的文件浏览器、关系图谱和局部关系图中。笔记引用其中一个文件时，图谱会将笔记与文件连起来。三个格式开关默认开启，设置保存在当前 Vault。

| 格式 | 扩展名 |
| --- | --- |
| HTML | `.html`、`.htm` |
| EPUB | `.epub` |
| XMind | `.xmind` |

扩展名匹配不区分大小写。Vault 根目录和子目录中的同名文件按完整路径区分。文件的打开方式沿用 Obsidian、系统应用或已安装的阅读器。

## 安装

最低客户端版本为 Obsidian 桌面版 **1.10.6**。

1. 在 [dist](dist/) 中选择版本 ZIP，将其中的 `obsidian-file-type-enabler` 文件夹解压到 `<Vault>/.obsidian/plugins/`。也可直接复制 `dist/obsidian-file-type-enabler/` 整个文件夹到该位置。
2. 打开 Obsidian 的 **设置 → 第三方插件**。如果列表里还没有 File Type Enabler，刷新已安装插件列表或重新打开 Vault。
3. 在已安装插件中启用 **File Type Enabler**。

从旧版升级时，先停用插件，将新版的 `main.js`、`manifest.json`、`styles.css` 覆盖到原插件目录，再启用。保留目录内的 `data.json` 即可沿用原来的三个开关。

## 使用与设置

在 **设置 → File Type Enabler** 中切换 **HTML**、**EPUB** 或 **XMind**。HTML 开关同时控制 `.html` 和 `.htm`。更改会立即应用到文件浏览器以及已打开的全局、局部图谱。

### 在图谱中查看文件和连线

1. 例如，把一本书放在仓库的 `资料/参考书.epub`。打开核心插件 **关系图谱**，即可看到这本书。要查看尚未被引用的文件，请开启图谱的 **筛选 → 孤立文件**。
2. 在笔记中写下 `[[资料/参考书.epub]]`。图谱会在笔记和这本书之间画一条线。从这篇笔记打开 **局部关系图** 也能看到它。HTML 和 XMind 同样使用带扩展名的内部链接，例如 `[[网页/索引.htm]]`、`[[项目/规划.xmind]]`。
3. 在图谱的搜索框输入 `file:.epub` 可以筛选文件名含 `.epub` 的节点。图谱的 **附件** 开关继续控制图片、PDF 等其他附件。插件已开启的格式在“附件”关闭时也可见，单独关闭某个格式便会隐藏它的现有文件节点及连线。

连线来自 Obsidian 已解析的内部链接，包括 Wikilink、Markdown 链接和嵌入。文件本身的网页超链接、电子书章节和思维导图分支不参与建图。局部图的范围随当前文件、深度和链接方向变化。[内部链接帮助](https://obsidian.md/zh/help/links) · [关系图谱帮助](https://obsidian.md/zh/help/plugins/graph)

![Windows Obsidian 1.15.1 的实测图谱，索引笔记连接 HTML、HTM、EPUB 和 XMind，下方是没有被引用的 EPUB 文件](docs/images/graph-view.png)

## 实现和已知限制

- **Vault 识别** · 已验证的客户端会将普通目录中的这四种扩展名载入 Vault，即使 Obsidian 的 **显示所有文件类型** 已关闭。插件直接使用现有文件条目，磁盘上的原始文件由 Obsidian 和用户管理。[Vault 开发文档](https://docs.obsidian.md/Plugins/Vault)
- **目录显示** · 公开接口 `registerExtensions()` 用于关联扩展名与打开视图。插件在每个文件浏览器实例上筛选条目，由原生目录负责排序和标签渲染。[Obsidian API 类型定义](https://github.com/obsidianmd/obsidian-api/blob/master/obsidian.d.ts)
- **图谱显示** · 在已验证的客户端中，文件和笔记链接已由 Vault 与元数据缓存索引。插件在原生图谱计算节点与边时按扩展名筛选附件，使用真实的 Vault 路径，遵循图谱搜索、忽略文件和孤立文件设置。增删、移动或重命名文件后，已打开的图谱会刷新。[关系图谱帮助](https://obsidian.md/zh/help/plugins/graph)
- **兼容范围** · 已在 Windows 的 Obsidian 1.10.6 和 1.15.1 验证。目录和图谱的逐格式显示依赖客户端内部接口，Obsidian 升级后需要复测。macOS 和 Linux 桌面版尚未实测。

## 常见问题

**列表里找不到文件怎么办？**

确认已启用核心插件 **文件浏览器** 和第三方插件 **File Type Enabler**，对应格式已开启，然后展开文件所在目录。若 Obsidian 更新后显示兼容性提示，可以先停用 File Type Enabler，使用 **设置 → 文件与链接 → 显示所有文件类型** 查看这些文件。该全局开关会同时显示其他扩展名。

**怎样阅读或编辑文件？**

通过文件的右键菜单在系统文件管理器中定位，再用相应的应用打开。Obsidian 内已有的文件打开方式仍按原生设置和已安装的视图插件处理。

**图谱里只有一个点，没有连线怎么办？**

在笔记中添加一个带真实文件名和扩展名的内部链接。重名时写出仓库内的路径。如果全局图可见而局部图缺少目标，请从引用它的笔记打开局部图，并检查深度、出链和搜索条件。[关系图谱帮助](https://obsidian.md/zh/help/plugins/graph)

**切换开关会删除文件吗？**

文件和笔记里的链接都会保留。开关改变目录和图谱显示，通过 Obsidian 的 `loadData()` 和 `saveData()` 保存设置。

## 工程结构

| 位置 | 内容 |
| --- | --- |
| `src/` | 插件的 TypeScript 源码 |
| `manifest.json`、`styles.css` | 插件元数据和样式源文件 |
| `scripts/`、`esbuild.config.mjs` | 发布脚本和构建入口 |
| `dist/obsidian-file-type-enabler/` | 最新版本的解压安装目录 |
| `dist/obsidian-file-type-enabler-v<版本>.zip` | 按版本管理的安装包 |
| `prompt/` | 项目原始需求 |
| `wiki_memory/` | 工程记忆和交接索引 |

## 开发与发布

使用 Node.js 18 或更高版本和 npm。在项目目录执行以下命令。

```sh
npm ci
npm test
npm run build
```

`npm test` 检查图谱适配器的筛选、选项恢复和异常回退。`npm run build` 先执行类型检查，再同时更新解压目录和当前版本 ZIP。每个 ZIP 内含可直接安装的插件目录，保存已发布版本的 ZIP 即可回装对应版本。

`npm run dev` 监听 TypeScript 源码并输出到 `.dev/obsidian-file-type-enabler/`。每次启动时复制插件元数据和样式，修改这两项后重启开发构建即可同步到开发目录。

发布新版本时，用 `npm version <版本> --no-git-tag-version` 更新 npm 版本和锁文件，并同步修改根目录 `manifest.json` 的 `version`。运行 `npm run build`，核对解压目录和版本 ZIP，再将代码与两份产物一同提交并推送。工程内的交接和日常维护流程见 [工程记忆](wiki_memory/README.md)。

客户端回归使用独立测试 Vault。v0.2.0 的验证覆盖全局和局部图的实际节点与边、文件筛选与深度、三个格式独立切换、未引用文件的增删移动、更改笔记链接、多个图谱窗格、从 v0.1.0 升级和重载恢复。
