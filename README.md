# LogosTable

> **Your Research. Your Ideas. Your Workspace.**  
> A unified digital study desk for researchers, writers, academics, students, and editors.

**LogosTable** is a customizable, multi-panel research and reading workspace that brings PDF books, academic articles, notes, quotations, annotations, visual sketches, and tags together in one environment.

**English** · [Türkçe](README.tr.md) · [简体中文](README.zh-CN.md)

![LogosTable Workspace](./public/screenshots/screenshot.jpg)

![LogosTable Multi-Panel View](./public/screenshots/screenshot2.jpg)

---

## Why LogosTable?

We live in a world overflowing with information. The challenge is no longer just finding information; it is bringing scattered materials together and making meaningful connections between them.

Books live in one folder, academic papers in another application, notes in separate documents, photographs and screenshots somewhere else, references in Zotero, and tasks in calendars or planning tools. Reconnecting a note with the book it came from, finding a quotation, or bringing together ideas about the same concept from different sources can take far too much time.

**LogosTable grew out of this very problem.**

I wanted to create a digital workspace where the materials and activities involved in researching, reading, thinking, note-taking, and writing could come together. A place where books and articles sit alongside notes and annotations; where ideas can be captured, tagged, revisited, and connected across sources.

LogosTable is my attempt to build that workspace.

It is designed for people who do more than simply read: people who question, investigate, compare, take notes, develop ideas, write, edit, and create.

## Core Features

### 1. Dual-Page PDF Reading and In-Page Annotations

- **Single- and double-page views:** Read PDFs as single pages or as a book-style spread (`PDF LEFT / PDF RIGHT`).
- **Reading controls:** Use zoom controls, the bottom page scrubber, and multiple PDF tabs to move between documents.
- **PDF drawing and markup tools:** Underline, strikethrough, highlight, draw freehand, erase, choose custom colors, and undo.
- **On-page markers:** Quote, Note, and Post-it icons appear at their saved positions on PDF pages. Drag markers to reposition them or click to open the corresponding item in its panel.
- **Dual-saved annotations:** Save annotations both in the workspace and in the PDF file. The desktop application includes backup protection.

### 2. Modular Panels and Multi-Monitor Support

- **Flexible left and right docks:** Move panel icons between docks, resize panels, or collapse them to make more room for reading.
- **Detachable windows:** Open any panel in its own independent window.
- **Multi-monitor layouts:** For example, keep PDFs on one display, the Scratchpad on another, and Tags or Post-its on a third.
- **Live cross-window synchronization:** Workspace panels remain synchronized across separate windows.
- **Resolution-aware sizing:** Panel widths adapt to different window sizes and screen resolutions.

### 3. Research and Workspace Panels

#### Scratchpad

- A separate freehand canvas for each work and page.
- Pen, eraser, color presets, line widths, and undo.
- Draw, move, and resize rectangles, squares, circles, and ovals.
- Add and edit text inside frames, with background and text colors, font size, bold, italic, and case controls.
- Page-level tags and an all-works visual gallery.

#### Notes and Quotes

- Filter all items, quotes only, or notes only.
- Edit notes and quotations inline.
- Add tags to items.
- Jump directly to the source work and exact page.

#### Post-it Notes

- Color-coded sticky notes in amber, rose, sky, emerald, and violet.
- Associate each Post-it with a PDF page and a position on that page.
- Add tags and synchronize notes with their PDF page markers.
- Confirmation before deletion.

#### Tags

- A Zotero-style tag cloud with custom color indicators.
- Tag normalization, including removal of leading `#` characters and formatting of multi-word tags.
- Category filters for Quotes, Notes, Post-its, and Scratchpad.
- Click a tag to see its related items, grouped and numbered by category.
- Open the relevant work, page, and panel directly from a result.

#### Work Scope: In This Work / All Works

In Scratchpad, Notes, Post-its, and Tags, switch between viewing content from the active work and viewing content across the entire workspace.

### 4. Books, Articles, and Zotero

- A bookshelf view with book cover artwork.
- Separate cards for academic articles.
- Local PDF folder indexing and document matching.
- Import Zotero references from CSL-JSON and SQLite formats.

### 5. Menus, Themes, and Workspace Packages

- **Light and dark themes:** Switch themes from the top toolbar; the preference is retained between sessions.
- **Classic menu bar:** Use File, Insert, View, and About menus to manage desks, add books and articles, toggle panels, and access settings.
- **Create and save workspaces:** Create, save, and reopen your study desks.
- **`.ltdesk` packages:** Open and export workspace archives.
- **Linked export:** Create a lightweight workspace package that keeps materials separate.
- **Packaged export:** Create a portable archive containing the required materials.
- **Language and application settings:** Switch between supported interface languages and configure the application.

### 6. Multilingual Support

LogosTable is designed for multilingual use and community contributions.

This documentation is available in three languages:

- Turkish
- English
- Simplified Chinese

For the current status of interface translations and language files, check the repository's `locales` directory and the application settings. Contributions for additional languages can be submitted through a Pull Request.

### 7. Integrations and Extensibility

**Current built-in integration:**
- Zotero

**Potential integrations to explore in the future:**
- Reference managers such as Mendeley and EndNote.
- Book and e-book library tools such as BookOrbit and Calibre.
- Personal knowledge management and note-taking tools such as Obsidian.

These are ideas for future integrations, not features currently provided as built-in integrations. If you need a particular connection, open a GitHub Issue and describe your workflow.

## Ideas for the Future

LogosTable is open to improvement through real-world needs and community contributions. One possible direction is bringing video references into the research workspace.

- **Save YouTube links:** Add a video URL as a research resource and associate it with a title, description, and personal notes.
- **Embed YouTube videos:** Where technically and legally appropriate, view an embedded video inside the workspace.
- **Video notes:** Connect notes about a video with related research materials and sources.

These are future development ideas, not currently implemented features.

## Open Source and Contributions

LogosTable began as a personal response to a practical need, but it is an open project that can grow through the contributions of others.

The interface can be improved, new features can be developed, and additional research workflows can be supported. Suggestions, bug reports, translations, and code contributions are welcome.

- **Suggest an improvement or report a bug:** Open a GitHub Issue.
- **Contribute code:** Submit a Pull Request.
- **Help with translations:** Contribute new language files or improve existing translations.
- **Suggest an integration:** Describe the tool and workflow you would like to connect.

If you think you can build something better, the code is here. Explore it, modify it, extend it, or use it as inspiration for an entirely new project. My only request is that you acknowledge the original project and its inspiration.

**Let's make research a little less scattered and knowledge a little more connected.**

**Logos...**

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **PDF engine:** `pdfjs-dist` and `pdf-lib`
- **Desktop runtime:** Tauri v2 (Rust)

## Quick Start (Development)

```bash
git clone https://github.com/CariaSoft/logostable.git
cd logostable
npm install
npm run dev
```

### Build and Desktop Commands

```bash
# Compile locale files, type-check, and build the web bundle
npm run build

# Run the Tauri desktop app in development mode
npm run tauri:dev

# Build the Tauri desktop application
npm run tauri:build
```

> **Windows PowerShell note:** If `npm.ps1` is blocked by the execution policy, use `npm.cmd` instead (for example, `npm.cmd run build`).

## License

See the repository's `LICENSE` file for license terms.

## Keywords

**English:** Research, Researcher, Research Workspace, Research Desk, Academic Research, Academic Writing, Academic Reading, Scholar, Author, Writer, Thesis, Dissertation, PhD, PhD Student, Doctoral Student, Graduate Student, Master's Student, Master Student, University Student, Professor, Academic, Editor, Editorial, Copy Editor, Proofreader, Proofreading, Translator, Translation, Manuscript, Publishing, Book Editing, Literature Review, Knowledge Management, Personal Knowledge Management, Note Taking, Digital Notebook, PDF Reader, PDF Annotation, PDF Markup, PDF Notes, Zotero, Reference Management, Citation Management, Visual Thinking, Sticky Notes, Scratchpad.

**Türkçe:** Araştırma, Araştırmacı, Araştırma Masası, Akademik Araştırma, Akademik Yazım, Akademik Okuma, Bilim İnsanı, Akademisyen, Yazar, Kitap Yazarı, Makale Yazarı, Tez, Tez Yazımı, Doktora, Doktora Öğrencisi, Yüksek Lisans, Yüksek Lisans Öğrencisi, Master, Master Öğrencisi, Üniversite Öğrencisi, Öğretim Üyesi, Editör, Editoryal, Editörlük, Redaksiyon, Son Okuma, Düzeltmen, Yayıncılık, Kitap Düzenleme, Metin Düzenleme, Çevirmen, Çeviri, Literatür Taraması, Kaynakça Yönetimi, Atıf Yönetimi, Bilgi Yönetimi, Kişisel Bilgi Yönetimi, Not Alma, Dijital Defter, PDF Okuyucu, PDF İşaretleme, PDF Notları, Zotero, Görsel Düşünme, Post-it, Etiketleme.

**简体中文:** 研究, 研究人员, 研究者, 研究工作空间, 学术研究, 学术阅读, 学术写作, 学者, 作者, 作家, 论文, 学位论文, 博士, 博士生, 博士研究生, 硕士, 硕士生, 研究生, 大学生, 教授, 学术人员, 编辑, 学术编辑, 文字编辑, 校对, 出版, 图书编辑, 翻译, 译者, 文献综述, 知识管理, 个人知识管理, 笔记管理, 数字笔记本, 学习工作空间, PDF阅读器, PDF批注, PDF标注, PDF笔记, 文档管理, Zotero, 参考文献管理, 引文管理, 视觉思维, 便利贴, 草稿板, 标签管理。
