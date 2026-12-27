# LogosTable

> **您的研究 · 您的灵感 · 您的工作空间**  
> 面向研究人员、学者、作者、学生和编辑的一体化数字研究工作台。

**LogosTable** 是一个可定制的多面板阅读与研究工作空间，旨在将 PDF 图书、学术论文、笔记、引文、批注、视觉草图和标签整合到同一个工作环境中。

[English](README.md) · [Türkçe](README.tr.md) · **简体中文**

![LogosTable 工作台](./public/screenshots/screenshot.jpg)

![LogosTable 多面板视图](./public/screenshots/screenshot2.jpg)

---

## 为什么创建 LogosTable？

我们生活在一个信息极其丰富的时代。如今的挑战不只是获取信息，更重要的是如何把分散在不同地方的资料整合起来，并从中建立有意义的联系。

书籍保存在一个文件夹里，学术论文放在另一个应用中，笔记散落在不同文档里，照片和截图存放在其他位置，参考文献由 Zotero 管理，任务和计划又分布在日历及其他工具中。重新找到某条笔记对应的书籍、定位一段引文，或汇总不同资料中关于同一概念的想法，往往需要花费大量时间。

**LogosTable 正是为了解决这种资料分散的问题而诞生的。**

我希望创建一个数字工作空间，让研究、阅读、思考、记录和写作过程中使用的资料尽可能集中在同一张工作台上。在这里，书籍和论文可以与笔记及批注并排显示；想法可以随时记录、添加标签、再次查找，并与不同来源的资料建立联系。

LogosTable 是我为实现这一目标所做的尝试。

它不仅面向阅读者，也面向那些喜欢提问、调查、比较、记录、构思、写作、编辑和创造的人。

## 核心功能

### 1. 双页 PDF 阅读与页面批注

- **单页与双页视图：** 支持单页阅读，也支持书籍式双页展开阅读（`PDF LEFT / PDF RIGHT`）。
- **阅读控制：** 使用缩放工具、底部页面定位条和多个 PDF 标签页，在不同文档之间切换。
- **PDF 绘图与标记工具：** 支持下划线、删除线、高亮、自由绘图、橡皮擦、自定义颜色和撤销。
- **页面标记图标：** 引文、笔记和 Post-it 图标显示在 PDF 页面已保存的位置。可以拖动图标调整位置，也可以点击图标，在相应面板中打开对应内容。
- **批注双重保存：** 批注既可以保存到工作空间，也可以写入 PDF 文件。桌面应用提供备份保护。

### 2. 模块化面板与多显示器支持

- **灵活的左右停靠面板：** 在左右面板之间移动功能图标，调整面板宽度，或折叠面板以扩大阅读区域。
- **独立窗口：** 将任意面板从主工作空间中分离，并在独立窗口中打开。
- **多显示器布局：** 例如，在一个显示器上阅读 PDF，在另一个显示器上使用草稿板，在第三个显示器上查看标签或 Post-it。
- **跨窗口实时同步：** 不同窗口中的工作空间面板保持同步。
- **自适应尺寸：** 面板宽度可根据窗口大小和屏幕分辨率自动调整。

### 3. 研究与工作面板

#### 草稿板（Scratchpad）

- 每篇资料、每个页面都可以拥有独立的自由绘图画布。
- 支持画笔、橡皮擦、预设颜色、线条宽度和撤销。
- 绘制、移动和调整矩形、正方形、圆形及椭圆形框架。
- 在框架中添加和编辑文字，支持背景色、文字颜色、字号、加粗、斜体和大小写转换。
- 支持页面标签以及汇总所有资料的可视化画廊。

#### 笔记与引文（Notes & Quotes）

- 可筛选全部内容、仅查看引文或仅查看笔记。
- 直接编辑笔记和引文。
- 为内容添加标签。
- 直接跳转到来源资料及对应页码。

#### Post-it 便利贴

- 提供琥珀色、玫瑰色、天蓝色、翡翠绿和紫色便利贴。
- 将便利贴关联到 PDF 页面及页面中的具体位置。
- 添加标签，并与 PDF 页面标记同步。
- 删除前提供确认操作。

#### 标签系统（Tags）

- Zotero 风格的标签云和自定义颜色标记。
- 规范化标签格式，包括移除开头的 `#` 符号及整理多词标签。
- 为引文、笔记、Post-it 和草稿板提供分类筛选。
- 点击标签后，按类别分组并编号显示相关内容。
- 从结果直接打开对应资料、页码和面板。

#### 工作范围：当前资料 / 全部资料

在草稿板、笔记、Post-it 和标签面板中，可以选择只查看当前资料，也可以查看整个工作空间中的所有相关内容。

### 4. 图书、论文与 Zotero

- 带封面图片的书架视图。
- 学术论文独立卡片视图。
- 本地 PDF 文件夹索引及文档匹配。
- 支持从 CSL-JSON 和 SQLite 格式导入 Zotero 参考文献。

### 5. 菜单、主题与工作空间打包

- **浅色与深色主题：** 在顶部工具栏切换主题，应用会保留用户的主题偏好。
- **经典菜单栏：** 通过“文件、插入、视图、关于”等菜单管理工作台、添加书籍和论文、显示或隐藏面板以及访问设置。
- **创建和保存工作空间：** 创建、保存并重新打开自己的研究工作台。
- **`.ltdesk` 工作空间包：** 打开和导出工作空间归档文件。
- **关联式导出（Linked）：** 创建较轻量的工作空间包，资料仍保存在独立位置。
- **完整打包导出（Packaged）：** 创建包含所需资料的便携式归档包。
- **语言和应用设置：** 在支持的界面语言之间切换，并配置应用选项。

### 6. 多语言支持

LogosTable 面向多语言使用场景，并欢迎社区参与翻译和本地化工作。

本项目文档提供以下三种语言：

- 土耳其语
- 英语
- 简体中文

有关应用界面翻译和语言文件的最新状态，请查看代码仓库中的 `locales` 目录及应用设置。欢迎通过 Pull Request 贡献新的语言翻译。

### 7. 集成与扩展

**当前内置集成：**
- Zotero

**未来可考虑的集成方向：**
- Mendeley、EndNote 等参考文献管理工具。
- BookOrbit、Calibre 等图书及电子书管理工具。
- Obsidian 等个人知识管理和笔记工具。

以上内容属于未来集成方向，并非目前已经内置的功能。如果您希望支持某种工具，请通过 GitHub Issue 描述具体的使用场景。

## 未来功能构想

LogosTable 将根据实际需求和社区贡献持续改进。一个值得探索的方向，是将视频资料也纳入研究工作空间。

- **保存 YouTube 链接：** 将视频 URL 添加为研究资料，并关联标题、描述和个人笔记。
- **嵌入 YouTube 视频：** 在技术条件和相关使用规则允许的情况下，直接在工作空间中播放嵌入式视频。
- **视频笔记：** 将视频相关笔记与其他研究资料和来源联系起来。

以上均为未来开发构想，目前尚未实现。

## 开源与社区贡献

LogosTable 源于一个实际的个人需求，但它是一个欢迎更多人参与、共同改进的开放项目。

界面可以继续优化，功能可以不断扩展，也可以支持更多不同的研究工作流程。我们欢迎功能建议、问题反馈、翻译和代码贡献。

- **提出建议或报告问题：** 请创建 GitHub Issue。
- **贡献代码：** 请提交 Pull Request。
- **参与翻译：** 欢迎新增语言文件或改进现有翻译。
- **建议集成：** 请说明您希望连接的工具及其使用场景。

如果您认为自己可以做得更好，所有代码都在这里。欢迎查看、修改、扩展，或以此为灵感创建全新的项目。我唯一的请求是：请适当注明原项目及其创作初衷。

**让研究不再那么零散，让知识之间建立更多联系。**

**Logos...**

---

## 技术栈

- **前端：** React 19、TypeScript、Vite、Tailwind CSS v4、Lucide Icons
- **PDF 引擎：** `pdfjs-dist` 和 `pdf-lib`
- **桌面运行环境：** Tauri v2（Rust）

## 开发环境快速开始

```bash
git clone https://github.com/CariaSoft/logostable.git
cd logostable
npm install
npm run dev
```

### 构建与桌面端命令

```bash
# 编译语言文件、执行类型检查并构建 Web 版本
npm run build

# 以开发模式运行 Tauri 桌面应用
npm run tauri:dev

# 构建 Tauri 桌面应用
npm run tauri:build
```

> **Windows PowerShell 提示：** 如果执行策略阻止运行 `npm.ps1`，请改用 `npm.cmd`（例如 `npm.cmd run build`）。

## 许可证

许可证条款请参阅代码仓库中的 `LICENSE` 文件。

## 关键词

**简体中文：** 研究, 研究人员, 研究者, 研究工作空间, 学术研究, 学术阅读, 学术写作, 学者, 作者, 作家, 论文, 学位论文, 博士, 博士生, 博士研究生, 硕士, 硕士生, 研究生, 大学生, 教授, 学术人员, 编辑, 学术编辑, 文字编辑, 校对, 出版, 图书编辑, 翻译, 译者, 文献综述, 知识管理, 个人知识管理, 笔记管理, 数字笔记本, 学习工作空间, PDF阅读器, PDF批注, PDF标注, PDF笔记, 文档管理, Zotero, 参考文献管理, 引文管理, 视觉思维, 便利贴, 草稿板, 标签管理。

**English:** Research, Researcher, Research Workspace, Research Desk, Academic Research, Academic Writing, Academic Reading, Scholar, Author, Writer, Thesis, Dissertation, PhD, PhD Student, Doctoral Student, Graduate Student, Master's Student, Master Student, University Student, Professor, Academic, Editor, Editorial, Copy Editor, Proofreader, Proofreading, Translator, Translation, Manuscript, Publishing, Book Editing, Literature Review, Knowledge Management, Personal Knowledge Management, Note Taking, Digital Notebook, PDF Reader, PDF Annotation, PDF Markup, PDF Notes, Zotero, Reference Management, Citation Management, Visual Thinking, Sticky Notes, Scratchpad.

**Türkçe:** Araştırma, Araştırmacı, Araştırma Masası, Akademik Araştırma, Akademik Yazım, Akademik Okuma, Bilim İnsanı, Akademisyen, Yazar, Kitap Yazarı, Makale Yazarı, Tez, Tez Yazımı, Doktora, Doktora Öğrencisi, Yüksek Lisans, Yüksek Lisans Öğrencisi, Master, Master Öğrencisi, Üniversite Öğrencisi, Öğretim Üyesi, Editör, Editoryal, Editörlük, Redaksiyon, Son Okuma, Düzeltmen, Yayıncılık, Kitap Düzenleme, Metin Düzenleme, Çevirmen, Çeviri, Literatür Taraması, Kaynakça Yönetimi, Atıf Yönetimi, Bilgi Yönetimi, Kişisel Bilgi Yönetimi, Not Alma, Dijital Defter, PDF Okuyucu, PDF İşaretleme, PDF Notları, Zotero, Görsel Düşünme, Post-it, Etiketleme.
