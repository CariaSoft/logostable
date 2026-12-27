[English](./README.md) | [Türkçe](./README.tr.md) | 简体中文

# LogosTable

> **本地优先的多源阅读、批注与多显示器桌面工作台**

> *中文界面翻译（`.po`）正在准备中，即将上线。*

LogosTable 是基于 **Tauri + React + TypeScript + Tailwind CSS** 构建的桌面与网页端学术研究工作台。它将 PDF 书籍、Zotero 文献、自由涂鸦与结构化方框笔记、带坐标的便利贴（Post-it）以及 Zotero 风格的跨文献标签系统整合到一个支持多面板、多显示器的可定制界面中。

![LogosTable 工作台](./public/screenshots/screenshot.jpg)

![LogosTable 多面板视图](./public/screenshots/screenshot2.jpg)

---

## 核心功能

### 1. 双页 PDF 阅读器与页内批注
- **单页与双页展开视图：** 支持书籍式双页对开阅读（`PDF 左 / PDF 右`）与单页模式，配备缩放控制、底部页面快速定位条与多 PDF 标签页切换。
- **PDF 绘图与标记工具栏：** 下划线、删除线、荧光高亮、自由画笔、橡皮擦、自定义调色板、撤销以及 **Post-it** 放置工具。
- **可拖拽的页面图标：** 引文、笔记与便利贴图标直接显示在 PDF 页面对应的 `(X%, Y%)` 坐标处，支持拖拽调整位置；点击图标即可打开并高亮面板中的对应条目。
- **双向保存批注：** 笔记与高亮同时保存至工作台和 PDF 文件内部（桌面端支持备份保护）。

### 2. 模块化侧边栏与多显示器支持
- **灵活的左右停靠栏：** 可在左右面板之间拖拽移动功能图标、自由调整面板宽度，或折叠面板以获得更大的阅读空间。
- **独立窗口分离（`↗`）：** 可将任意面板（例如左屏放草稿板、中屏看 PDF、右屏看标签或便利贴）分离为独立窗口，并在多个显示器之间通过 `BroadcastChannel` 与 `localStorage` 实时同步。
- **分辨率自适应：** 面板宽度会根据屏幕分辨率（笔记本、`1920×1080`、`2560×1440` 等）自动调节。

### 3. 研究与写作面板
- **草稿板（`Karalama / Scratchpad`）：**
  - **自由绘图：** 按文献与页码保存的画布，支持画笔、橡皮擦、颜色、线宽、撤销以及带确认提示的清空操作。
  - **方框编辑器（`Frames`）：** 拖拽绘制矩形/正方形或圆形/椭圆形文本框，支持移动、缩放以及迷你富文本工具栏（背景色、文字颜色、字号、加粗、斜体、大小写转换）和删除确认。
  - 支持每页 `#标签` 以及**全部文献**缩略图画廊。
- **笔记与引文（`Notes & Quotes`）：** 支持全部 / 引文 / 笔记筛选、行内编辑、标签管理，并可直接跳转至对应文献与页码。
- **便利贴（`Post-it`）：** 彩色便利贴（黄、粉、蓝、绿、紫），支持 `#标签`、PDF 页码与 `(X%, Y%)` 坐标定位、与 PDF 页面图标双向同步及删除确认。
- **标签系统（`Tags`）：**
  - Zotero 风格标签云，支持重要标签彩色圆点标记与自动格式规范化。
  - 侧边分类筛选栏（**引文**、**笔记**、**便利贴**、**草稿板**）。
  - 点击标签后，结果按 **笔记**、**引文**、**便利贴**、**草稿板** 分组编号（`1., 2., 3...`）展示；点击任意结果即可直达对应文献、页码与面板。
- **多文献范围切换（`当前文献` / `全部文献`）：** 可在草稿板、笔记、便利贴和标签面板顶部一键切换仅看当前 PDF 或跨全部文献检索。
- **书籍、论文与 Zotero 集成：** 带封面的书架视图、论文卡片、本地 PDF 文件夹索引匹配以及 Zotero CSL-JSON / SQLite 导入。

### 4. 经典菜单栏、主题与打包导出
- **浅色与深色模式：** 顶部工具栏一键切换**浅色 / 深色模式**（自动记忆设置）。
- **经典顶部菜单（`文件 | 插入 | 视图 | 关于`）：** 带图标的下拉菜单，支持保存/新建工作台、导入导出 `.ltdesk` 包、添加书籍/论文、面板开关、语言切换、版本查看与设置。
- **导出与打包：** 打开 `.ltdesk` 归档包，或导出为**链接模式**（轻量）与**完整打包模式**（便携归档）。
- **多语言架构：** 基于 `.po` 的本地化支持（`locales/tr.po`、`locales/en.po`）。

---

## 多语言支持（`.po` 翻译贡献）
LogosTable 使用标准的 GNU gettext `.po` 文件进行多语言管理，并通过 `npm run locales:build` 编译。
- **希望为 LogosTable 添加您的语言吗？**
  1. 将 `locales/en.po` 复制为 `locales/<语言代码>.po`（例如 `zh_CN.po`、`de.po`、`fr.po`）。
  2. 翻译其中的 `msgstr` 条目。
  3. 提交 Pull Request——审核通过后，我们将在所有版本中作为默认内置语言发布！

---

## 插件与第三方集成（Mendeley、EndNote、BookOrbit 等）
LogosTable 目前内置 **Zotero** 集成，我们欢迎社区为 **Mendeley**、**EndNote**、**BookOrbit**、**Calibre**、**Obsidian** 等文献与图书平台开发扩展或集成。
- **提出需求：** 通过 Issue 描述您需要的功能与工作流。
- **贡献插件：** 开发集成并提交 Pull Request，经过代码质量与安全性审查后即可合并发布。

---

## 技术栈与快速开始

```bash
git clone https://github.com/CariaSoft/logostable.git
cd logostable
npm install
npm run dev
```

```bash
# 编译 .po 语言文件、类型检查并构建网页端
npm run build

# 启动 Tauri 桌面端开发模式
npm run tauri:dev

# 构建 Tauri 桌面端安装包
npm run tauri:build
```

---

## 关键词 / Keywords
研究 · 研究人员 · 作者 · 作家 · 论文 · 学位论文 · 博士 · 博士生 · 硕士 · 硕士生 · 编辑 · 学术编辑 · 学术阅读 · PDF批注 · Zotero  
Research · Researcher · Author · Writer · Thesis · Dissertation · PhD · PhD Student · Master · Master Student · Editor · Editorial · Academic Reading · PDF Annotation
