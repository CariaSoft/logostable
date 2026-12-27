English | [Türkçe](./README.tr.md) | [简体中文](./README.zh-CN.md) *(UI `.po` coming soon)*

# LogosTable

> **Local-first multi-source reading, annotation, and multi-monitor study desk**

LogosTable is a desktop and web study workspace built with **Tauri + React + TypeScript + Tailwind CSS**. It brings together PDF books, Zotero articles, freehand & structured scratchpads, sticky Post-its, and Zotero-style cross-work tagging in a customizable multi-panel, multi-monitor layout.

![LogosTable Workspace](./public/screenshots/screenshot.jpg)

![LogosTable Multi-Panel View](./public/screenshots/screenshot2.jpg)

---

## Key Features

### 1. Dual-Page PDF Reader & In-Page Annotations
- **Single & Double Spread Views:** Read in single-page or book-style dual-page spread (`PDF LEFT / PDF RIGHT`) with zoom controls, a bottom page scrubber, and multi-tab PDF switching.
- **PDF Drawing & Markup Toolbar:** Underline, strikethrough, highlight, freehand pen, eraser, custom color swatches, undo, and a **Post-it** placement tool.
- **Draggable Page Icons:** Quote, Note, and Post-it icons appear directly on the PDF page at their saved `(X%, Y%)` coordinates, can be repositioned via drag-and-drop, and clicking an icon opens and highlights the corresponding item in its panel.
- **Dual-Saved Notes:** Save annotations both to your workspace and into the PDF (with backup protection in the desktop app).

### 2. Modular Docks & Multi-Monitor Support
- **Flexible Left & Right Docks:** Drag panel icons between the left and right docks, resize panels, or collapse them to maximize reading space.
- **Detachable Windows (`↗`):** Tear off any panel (e.g., Scratchpad on your left monitor, PDFs on your center monitor, Tags or Post-its on your right monitor) into independent windows with live cross-window sync (`BroadcastChannel` + `localStorage`).
- **Resolution-Aware Sizing:** Panel widths automatically adapt to your screen resolution (laptop, `1920×1080`, `2560×1440`, etc.).

### 3. Study & Research Panels
- **Scratchpad (`Karalama`):**
  - **Freehand Drawing:** Per-work, per-page canvas with pen, eraser, color presets, line widths, undo, and confirmation-protected clear.
  - **Frames (`Çerçeveler`):** Draw, move, and resize rectangles/squares and circles/ovals; edit text inline with a mini rich-text toolbar (background color, text color, font size, bold, italic, upper/lowercase toggle) and confirmation-protected delete.
  - Supports `#tags` per page and an **All Works** visual gallery.
- **Notes & Quotes (`Notlar`):** Filter by All / Quotes / Notes, edit inline, tag items, and jump directly to the exact work and page.
- **Post-its (`Post-it`):** Color-coded sticky notes (`amber`, `rose`, `sky`, `emerald`, `violet`) with `#tags`, page & `(X%, Y%)` coordinates, PDF pin sync, and delete confirmation.
- **Tags (`Etiketler`):**
  - Zotero-style tag cloud with special color indicators and normalized tag formatting (strips leading `#`, converts multi-word tags to sentence case).
  - Category filter rail (**Quotes**, **Notes**, **Post-its**, **Scratchpad**).
  - Clicking a tag lists numbered results grouped under **Notes**, **Quotes**, **Post-its**, and **Scratchpad**; clicking any result opens the target work, page, and panel.
- **Multi-Work Scope (`In work` / `All works`):** Switch any of Scratchpad, Notes, Post-it, or Tags between the active PDF and all works in your workspace.
- **Books & Articles + Zotero:** Cover-art book shelf, article cards, local PDF folder indexing, and Zotero CSL-JSON / SQLite import.

### 4. Classic Menu Bar, Themes & Workspace Packaging
- **Light & Dark Mode:** Instant switching between Light and Dark themes from the top toolbar (`Sun / Moon`), persisted across sessions.
- **Classic Top Menu (`File | Insert | View | About`):** Icon-led dropdowns for saving/creating desks, importing/exporting packages, adding books/articles, toggling panels, switching `TR / EN`, viewing version info, and opening settings.
- **Export & Packaging:** Open `.ltdesk` archives or export as **Linked** (lightweight) or **Packaged** (self-contained portable archive).
- **Localization:** `.po`-based Turkish and English translations (`locales/tr.po`, `locales/en.po`).

---

## Multi-Language Support (`.po` Translations)
LogosTable uses standard GNU gettext `.po` files for localization (`locales/tr.po`, `locales/en.po`), compiled via `npm run locales:build`.
- **Want LogosTable in your language?**
  1. Copy `locales/en.po` to `locales/<your-lang>.po` (e.g. `de.po`, `fr.po`, `es.po`, `ar.po`).
  2. Translate the `msgstr` entries in your language.
  3. Open a Pull Request — once reviewed, we will include it as built-in default language support across all releases!

---

## Plugins & Third-Party Integrations (Mendeley, EndNote, BookOrbit, etc.)
LogosTable currently includes built-in **Zotero** integration, and we want to expand the ecosystem with community plugins and integrations (for example **Mendeley**, **EndNote**, **BookOrbit**, **Calibre**, **Obsidian**, or other reference and book platforms).
- **Suggest an integration:** Open an Issue describing the workflow and features you need so we can plan and build it.
- **Contribute a plugin:** Implement the integration and submit a Pull Request. Every submission goes through a security and code-quality review before being merged and published.

---

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **PDF Engine:** `pdfjs-dist` + `pdf-lib`
- **Desktop Runtime:** Tauri v2 (Rust)

---

## Quick Start (Development)

```bash
git clone https://github.com/CariaSoft/logostable.git
cd logostable
npm install
npm run dev
```

### Build & Desktop Commands
```bash
# Compile .po locales, type-check, and build web bundle
npm run build

# Run Tauri desktop app in development
npm run tauri:dev

# Build Tauri desktop binary
npm run tauri:build
```

> **Windows PowerShell note:** If `npm.ps1` is blocked by execution policy, use `npm.cmd` (e.g., `npm.cmd run build`).

---

## License
See [LICENSE](./LICENSE).

---

## Keywords
**English:** Research, Researcher, Author, Writer, Thesis, Dissertation, PhD, PhD Student, Master, Master Student, Editor, Editorial, Academic Reading, PDF Annotation, Zotero  
**Türkçe:** Araştırma, Araştırmacı, Yazar, Tez, Doktora, Doktora Öğrencisi, Master, Yüksek Lisans, Master Öğrencisi, Editör, Editoryal  
**中文:** 研究, 研究人员, 作者, 作家, 论文, 学位论文, 博士, 博士生, 硕士, 硕士生, 编辑, 学术编辑
