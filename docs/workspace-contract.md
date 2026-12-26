# Workspace & Package Contract (v1)

## Layout Persistence (Photoshop / InDesign Habit)
- **Global Default:** Active layout profile persists across app restarts and desk switches unless explicitly overridden.
- **Locked Layout (`locked: true`):** Prevents accidental panel resizing or auto-closing; manual toggle/reset still works.
- **Monitor Profiles:** Window bounds and display IDs are stored per setup (e.g., `single-laptop`, `dual-monitor`) and can be exported/imported as JSON.

## Dual-Save PDF Annotations
- Every highlight/note writes to (1) desk storage (`notes/*.md` + index) and (2) standard PDF annotations inside the original file.
- Before the first write to a PDF, create a single backup/snapshot in `backups/` and verify file integrity.

## Export Modes
- **Linked (Lightweight):** Stores paths, notes, locked layout, and a Zotero metadata snapshot; keeps source files in place.
- **Packaged (Portable Archive):** Bundles `manifest.json`, `workspace.layout.json`, `notes/`, `citations/zotero-snapshot.json`, and copies of selected sources (with an option to preserve embedded PDF annotations).

