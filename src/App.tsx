import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { join } from "@tauri-apps/api/path";
import type { PDFDocumentProxy } from "pdfjs-dist";
import defaultWorkspace from "./workspaces/default-spread.workspace.json";
import { buildDeskManifestJson } from "./lib/manifestBuilder";
import {
  exportDeskPackage,
  getDeskStorageDir,
  importDeskPackage,
  openModeWindow,
  readPdfFile,
  readWorkspaceLayout,
  readZoteroItems,
  readZoteroSnapshot,
  savePdfWithBackup,
  writeWorkspaceLayout,
  writeZoteroSnapshot,
  writeDeskNoteMd,
  type ZoteroItem,
} from "./lib/tauriDesk";
import {
  pickExportTarget,
  pickLtDeskArchive,
  pickPdfFile,
  pickZoteroDatabase,
  resolveDeskStoragePaths,
  resolveDeskStoragePathsFromDir,
} from "./lib/tauriFiles";
import { RightDock, type DeskNoteItem } from "./components/RightDock";
import { SCREEN_PRESETS, type RightPanelMode } from "./presets/screen-presets";
import trLocale from "./locales/tr.json";
import enLocale from "./locales/en.json";
import { TopBar } from "./components/TopBar";
import { BottomScrubber } from "./components/BottomScrubber";

const PdfSpreadViewer = lazy(() =>
  import("./components/PdfSpreadViewer").then((module) => ({
    default: module.PdfSpreadViewer,
  })),
);

const STORAGE_KEY = "logostable.workspace.v1";
const NOTES_STORAGE_KEY = "logostable.notes.v1";
const PDF_PATH_STORAGE_KEY = "logostable.pdf-path.v1";
const ACTIVE_DESK_DIR_STORAGE_KEY = "logostable.active-desk-dir.v1";
const DESK_NAME = "Tarih Felsefesi";
const DESK_SLUG = "tarih-felsefesi";

type WorkspaceState = typeof defaultWorkspace;

const isTauriRuntime = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDeskNote(value: unknown): value is DeskNoteItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.page === "number" &&
    typeof value.text === "string" &&
    Array.isArray(value.tags) &&
    value.tags.every((tag) => typeof tag === "string")
  );
}

function isZoteroItem(value: unknown): value is ZoteroItem {
  return (
    isRecord(value) &&
    typeof value.item_id === "number" &&
    typeof value.key === "string" &&
    typeof value.item_type === "string" &&
    typeof value.title === "string" &&
    typeof value.creators === "string" &&
    (typeof value.year === "string" || value.year === null) &&
    Array.isArray(value.tags) &&
    value.tags.every((tag) => typeof tag === "string")
  );
}

function loadDeskNotes(): DeskNoteItem[] {
  try {
    const saved = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (saved === null) return [];
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isDeskNote)) {
      throw new TypeError("Saved desk notes have an invalid structure.");
    }
    return parsed;
  } catch (error) {
    console.error("Could not restore saved desk notes.", error);
    return [];
  }
}

function parseDetachedMode(): RightPanelMode | null {
  if (typeof window === "undefined") return null;
  const requestedMode = new URLSearchParams(window.location.search).get("detached");
  return (
    SCREEN_PRESETS.find((preset) => preset.rightPanel === requestedMode)
      ?.rightPanel ?? null
  );
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function hasBooleanFields(
  value: unknown,
  fields: string[],
): value is Record<string, unknown> {
  return (
    isRecord(value) && fields.every((field) => typeof value[field] === "boolean")
  );
}

function isWorkspaceState(value: unknown): value is WorkspaceState {
  if (!isRecord(value) || !isRecord(value.panels)) return false;

  const { topBar, left, right, bottom } = value.panels;
  const validLeft =
    hasBooleanFields(left, ["visible", "autoHide"]) &&
    typeof left.widthPx === "number" &&
    Number.isFinite(left.widthPx) &&
    left.widthPx > 0;
  const validRight =
    hasBooleanFields(right, ["visible", "autoHide"]) &&
    typeof right.widthPx === "number" &&
    Number.isFinite(right.widthPx) &&
    right.widthPx > 0;
  const validBottom =
    hasBooleanFields(bottom, ["visible", "autoHideOnHover"]) &&
    typeof bottom.heightPx === "number" &&
    Number.isFinite(bottom.heightPx) &&
    bottom.heightPx > 0;

  return (
    value.schemaVersion === defaultWorkspace.schemaVersion &&
    typeof value.profileName === "string" &&
    value.scope === defaultWorkspace.scope &&
    typeof value.locked === "boolean" &&
    (value.theme === "light" || value.theme === "dark") &&
    (value.spreadMode === "single" || value.spreadMode === "double") &&
    typeof value.activeScreenId === "number" &&
    SCREEN_PRESETS.some((preset) => preset.id === value.activeScreenId) &&
    hasBooleanFields(topBar, ["visible", "autoHide"]) &&
    validLeft &&
    validRight &&
    validBottom &&
    Array.isArray(value.detachedWindows)
  );
}

function loadWorkspace(): { workspace: WorkspaceState; failed: boolean } {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === null) return { workspace: defaultWorkspace, failed: false };

    const parsed: unknown = JSON.parse(saved);
    if (!isWorkspaceState(parsed)) {
      throw new TypeError("Saved workspace has an invalid structure.");
    }

    return { workspace: parsed, failed: false };
  } catch (error) {
    console.error("Could not restore the saved workspace.", error);
    return { workspace: defaultWorkspace, failed: true };
  }
}

export function App() {
  const [lang, setLang] = useState<"tr" | "en">("tr");
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [pdfPath, setPdfPath] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(PDF_PATH_STORAGE_KEY);
    } catch (error) {
      console.error("Could not restore the last PDF path.", error);
      return null;
    }
  });
  const [deskDir, setDeskDir] = useState<string | null>(null);
  const [deskPaths, setDeskPaths] = useState<Awaited<
    ReturnType<typeof resolveDeskStoragePaths>
  > | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);
  const [notes, setNotes] = useState<DeskNoteItem[]>(loadDeskNotes);
  const [zoteroItems, setZoteroItems] = useState<ZoteroItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const loadedPdfPathRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [initialState] = useState(loadWorkspace);
  const [workspace, setWorkspace] = useState<WorkspaceState>(
    initialState.workspace,
  );
  const [storageFailed, setStorageFailed] = useState(initialState.failed);
  const [layoutStorageState, setLayoutStorageState] = useState<
    "loading" | "ready" | "failed"
  >("loading");
  const layoutReadRef = useRef(false);
  const detachedMode = useMemo(parseDetachedMode, []);

  const dict = lang === "tr" ? trLocale : enLocale;
  const activePreset = useMemo(
    () =>
      SCREEN_PRESETS.find((preset) => preset.id === workspace.activeScreenId) ??
      SCREEN_PRESETS[0],
    [workspace.activeScreenId],
  );

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let active = true;
    void (async () => {
      const defaultPaths = await resolveDeskStoragePaths(DESK_SLUG);
      const ensuredDeskDir = await getDeskStorageDir(DESK_SLUG);
      const savedDeskDir = window.localStorage.getItem(
        ACTIVE_DESK_DIR_STORAGE_KEY,
      );
      const paths = savedDeskDir
        ? await resolveDeskStoragePathsFromDir(savedDeskDir)
        : ensuredDeskDir === defaultPaths.deskDir
          ? defaultPaths
          : await resolveDeskStoragePathsFromDir(ensuredDeskDir);
      if (active) {
        setDeskPaths(paths);
        setDeskDir(paths.deskDir);
      }
    })().catch((error: unknown) => {
      console.error("Could not initialize desk storage.", error);
      if (active) setStatusError(getErrorMessage(error));
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isTauriRuntime() || !deskDir || layoutReadRef.current) return;
    let active = true;
    layoutReadRef.current = true;
    void readWorkspaceLayout(deskDir)
      .then((layoutJson) => {
        if (layoutJson !== null) {
          const parsed: unknown = JSON.parse(layoutJson);
          if (!isWorkspaceState(parsed)) {
            throw new TypeError("Saved workspace layout has an invalid structure.");
          }
          setWorkspace(parsed);
        }
        if (active) setLayoutStorageState("ready");
      })
      .catch((error: unknown) => {
        console.error("Could not restore the desk layout.", error);
        if (active) {
          setStatusError(getErrorMessage(error));
          setLayoutStorageState("failed");
        }
      });
    return () => {
      active = false;
    };
  }, [deskDir]);

  useEffect(() => {
    if (
      !isTauriRuntime() ||
      !deskDir ||
      layoutStorageState !== "ready"
    ) {
      return;
    }
    void writeWorkspaceLayout(deskDir, JSON.stringify(workspace, null, 2)).catch(
      (error: unknown) => {
        console.error("Could not persist the desk layout.", error);
        setStatusError(getErrorMessage(error));
      },
    );
  }, [deskDir, layoutStorageState, workspace]);

  useEffect(() => {
    if (!isTauriRuntime() || !deskDir || zoteroItems.length > 0) return;
    let active = true;
    void readZoteroSnapshot(deskDir)
      .then((snapshotJson) => {
        if (!active || snapshotJson === null) return;
        const parsed: unknown = JSON.parse(snapshotJson);
        if (!Array.isArray(parsed) || !parsed.every(isZoteroItem)) {
          throw new TypeError("Saved Zotero snapshot has an invalid structure.");
        }
        setZoteroItems(parsed);
      })
      .catch((error: unknown) => {
        console.error("Could not restore the Zotero snapshot.", error);
        if (active) setStatusError(getErrorMessage(error));
      });
    return () => {
      active = false;
    };
  }, [deskDir, zoteroItems.length]);

  function replacePdfDocument(nextDocument: PDFDocumentProxy) {
    const previousDocument = pdfDocRef.current;
    pdfDocRef.current = nextDocument;
    setPdfDoc(nextDocument);
    if (previousDocument && previousDocument !== nextDocument) {
      void import("./lib/pdfDualEngine")
        .then(({ destroyPdfDocument }) => destroyPdfDocument(previousDocument))
        .catch((error: unknown) =>
          console.error("Could not close the previous PDF document.", error),
        );
    }
  }

  useEffect(
    () => () => {
      const currentDocument = pdfDocRef.current;
      pdfDocRef.current = null;
      if (currentDocument) {
        void import("./lib/pdfDualEngine")
          .then(({ destroyPdfDocument }) => destroyPdfDocument(currentDocument))
          .catch((error: unknown) =>
            console.error("Could not close the PDF document.", error),
          );
      }
    },
    [],
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", workspace.theme === "dark");

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
      setStorageFailed(false);
    } catch (error) {
      console.error("Could not save the workspace.", error);
      setStorageFailed(true);
    }
  }, [workspace]);

  useEffect(() => {
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    } catch (error) {
      console.error("Could not save desk notes.", error);
      setStorageFailed(true);
    }
  }, [notes]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== NOTES_STORAGE_KEY || event.newValue === null) return;
      try {
        const parsed: unknown = JSON.parse(event.newValue);
        if (!Array.isArray(parsed) || !parsed.every(isDeskNote)) {
          throw new TypeError("Shared desk notes have an invalid structure.");
        }
        setNotes(parsed);
      } catch (error) {
        console.error("Could not synchronize desk notes.", error);
        setStatusError(getErrorMessage(error));
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(() => {
    if (!isTauriRuntime() || !pdfPath || loadedPdfPathRef.current === pdfPath) {
      return;
    }
    let active = true;
    loadedPdfPathRef.current = pdfPath;
    setPdfLoading(true);
    void readPdfFile(pdfPath)
      .then(async (encoded) => {
        const bytes = decodeBase64(encoded);
        const { loadPdfDocument } = await import("./lib/pdfDualEngine");
        const document = await loadPdfDocument(bytes);
        if (!active) return;
        setPdfBytes(bytes);
        setPdfFileName(pdfPath.split(/[\\/]/).pop() ?? "document.pdf");
        setCurrentPage(1);
        replacePdfDocument(document);
      })
      .catch((error: unknown) => {
        console.error("Could not restore the last PDF.", error);
        if (active) {
          setPdfFailed(true);
          setStatusError(getErrorMessage(error));
          loadedPdfPathRef.current = null;
        }
      })
      .finally(() => {
        if (active) setPdfLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pdfPath]);

  const setScreen = (id: number) => {
    setWorkspace((previous) =>
      previous.locked ? previous : { ...previous, activeScreenId: id },
    );
  };

  async function activatePdf(
    bytes: Uint8Array,
    fileName: string,
    path: string | null,
  ) {
    const { loadPdfDocument } = await import("./lib/pdfDualEngine");
    const document = await loadPdfDocument(bytes);
    setPdfBytes(bytes);
    setPdfFileName(fileName);
    setCurrentPage(1);
    setPdfFailed(false);
    replacePdfDocument(document);
    loadedPdfPathRef.current = path;
    setPdfPath(path);
    try {
      if (path) {
        window.localStorage.setItem(PDF_PATH_STORAGE_KEY, path);
      } else {
        window.localStorage.removeItem(PDF_PATH_STORAGE_KEY);
      }
    } catch (error) {
      console.error("Could not persist the PDF path.", error);
      setStorageFailed(true);
    }
  }

  async function handleSelectPdf(file: File) {
    setPdfLoading(true);
    setPdfFailed(false);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      await activatePdf(bytes, file.name, null);
    } catch (error) {
      console.error("Could not open the selected PDF.", error);
      setPdfFailed(true);
      setStatusError(getErrorMessage(error));
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleOpenPdf() {
    if (!isTauriRuntime()) {
      fileInputRef.current?.click();
      return;
    }
    setPdfLoading(true);
    setPdfFailed(false);
    setStatusError(null);
    try {
      const selection = await pickPdfFile();
      if (selection === null) return;
      const encoded = await readPdfFile(selection);
      await activatePdf(
        decodeBase64(encoded),
        selection.split(/[\\/]/).pop() ?? "document.pdf",
        selection,
      );
    } catch (error) {
      console.error("Could not open the selected PDF.", error);
      setPdfFailed(true);
      setStatusError(String(error));
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleDualSaveNote(pageNumber: number, text: string) {
    if (!pdfBytes) {
      throw new Error("No PDF is loaded.");
    }

    const { appendPdfTextAnnotation, loadPdfDocument } = await import(
      "./lib/pdfDualEngine"
    );
    const updatedBytes = await appendPdfTextAnnotation(pdfBytes, {
      pageNumber,
      text,
      author: "Logos Table",
    });
    const noteId =
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `note-${Date.now()}`;
    if (isTauriRuntime()) {
      if (!pdfPath || !deskDir) {
        throw new Error("PDF path or desk storage is not available.");
      }
      const docStem =
        pdfFileName?.replace(/\.pdf$/i, "") ?? "document";
      await writeDeskNoteMd({
        deskDir,
        noteId,
        docStem,
        page: pageNumber,
        text,
        tags: [],
      });
      const backupDir =
        deskPaths?.deskDir === deskDir
          ? deskPaths.backupsDir
          : await join(deskDir, "backups");
      const result = await savePdfWithBackup({
          pdfPath,
          backupDir,
          updatedBytes,
        }).catch((error: unknown) => {
        console.error("Could not save the annotated PDF.", error);
        setStatusError(
          `${dict["pdf.save_locked"].replace("{backupDir}", backupDir)} ${getErrorMessage(error)}`,
        );
        throw error;
      });
      setStatusMessage(
        `${dict["pdf.disk_saved"]} ${result.saved_path}`,
      );
      setStatusError(null);
    }
    const reloadedDocument = await loadPdfDocument(updatedBytes);
    setPdfBytes(updatedBytes);
    setNotes((previous) => [
      {
        id: noteId,
        page: pageNumber,
        text,
        tags: [],
      },
      ...previous,
    ]);
    replacePdfDocument(reloadedDocument);
  }

  function reportActionError(error: unknown, action: string) {
    console.error(`${action} failed.`, error);
    setStatusError(getErrorMessage(error));
  }

  async function handleDockAddNote(text: string): Promise<boolean> {
    try {
      await handleDualSaveNote(currentPage, text);
      return true;
    } catch (error) {
      reportActionError(error, "Adding a desk note");
      return false;
    }
  }

  async function handleDetachMode(mode: RightPanelMode) {
    if (!isTauriRuntime()) return;
    try {
      await openModeWindow(mode, DESK_NAME);
      setStatusError(null);
    } catch (error) {
      reportActionError(error, "Opening detached mode");
    }
  }

  async function handleLoadZotero() {
    if (!isTauriRuntime() || !deskDir) {
      setStatusError("Zotero import is available only in the desktop app.");
      return;
    }

    try {
      const databasePath = await pickZoteroDatabase();
      if (databasePath === null) return;

      let items: ZoteroItem[];
      try {
        items = await readZoteroItems(databasePath);
      } catch (databaseError) {
        console.error("Could not read the selected Zotero database.", databaseError);
        const snapshotJson = await readZoteroSnapshot(deskDir);
        if (snapshotJson === null) {
          setStatusError(
            `${dict["zotero.read_error"]} ${getErrorMessage(databaseError)}`,
          );
          return;
        }
        const snapshot: unknown = JSON.parse(snapshotJson);
        if (!Array.isArray(snapshot) || !snapshot.every(isZoteroItem)) {
          throw new TypeError("The saved Zotero snapshot is invalid.");
        }
        setZoteroItems(snapshot);
        setStatusMessage(dict["zotero.snapshot_fallback"]);
        setStatusError(null);
        return;
      }

      setZoteroItems(items);
      await writeZoteroSnapshot(deskDir, JSON.stringify(items, null, 2));
      setStatusMessage(
        dict["zotero.items_loaded"].replace("{count}", String(items.length)),
      );
      setStatusError(null);
    } catch (error) {
      reportActionError(error, "Loading Zotero items");
    }
  }

  async function handleExport(mode: "linked" | "packaged") {
    if (!isTauriRuntime() || !deskDir) {
      setStatusError("Native export is available only in the desktop app.");
      return;
    }
    try {
      const defaultPath = await join(
        deskPaths?.deskDir === deskDir ? deskPaths.exportsDir : deskDir,
        `${DESK_NAME}-${mode}.ltdesk`,
      );
      const outputPath = await pickExportTarget(defaultPath);
      if (outputPath === null) return;

      const manifestJson = buildDeskManifestJson({
        deskName: DESK_NAME,
        mode,
        activeScreenId: workspace.activeScreenId,
        locked: workspace.locked,
        sourceCount: pdfPath ? 1 : 0,
        noteCount: notes.length,
        zoteroItemCount: zoteroItems.length,
      });
      const notesDir =
        deskPaths?.deskDir === deskDir
          ? deskPaths.notesDir
          : await join(deskDir, "notes");
      const result = await exportDeskPackage({
        deskName: DESK_NAME,
        mode,
        outputPath,
        manifestJson,
        layoutJson: JSON.stringify(workspace, null, 2),
        zoteroSnapshotJson: JSON.stringify(zoteroItems, null, 2),
        notesDir,
        sourcePaths: pdfPath ? [pdfPath] : [],
      });
      setStatusMessage(
        `${dict["dock.exported"]}: ${result.output_path} (${result.packaged_sources})`,
      );
      setStatusError(null);
    } catch (error) {
      reportActionError(error, "Exporting desk package");
    }
  }

  async function handleImportPackage() {
    if (!isTauriRuntime() || !deskDir) {
      setStatusError("Native import is available only in the desktop app.");
      return;
    }
    try {
      const archivePath = await pickLtDeskArchive();
      if (archivePath === null) return;

      const targetDeskDir = await join(
        deskDir,
        "imports",
        `import-${Date.now()}`,
      );
      const imported = await importDeskPackage({
        archivePath,
        targetDeskDir,
      });
      const manifest: unknown = JSON.parse(imported.manifest_json);
      if (!isRecord(manifest) || manifest.schemaVersion !== 1) {
        throw new TypeError("Unsupported desk manifest schema version.");
      }

      let restoredWorkspace: WorkspaceState | null = null;
      if (imported.layout_json !== null) {
        const layout: unknown = JSON.parse(imported.layout_json);
        if (!isWorkspaceState(layout)) {
          throw new TypeError("Imported workspace layout is invalid.");
        }
        restoredWorkspace = layout;
      }
      let restoredZotero: ZoteroItem[] | null = null;
      if (imported.zotero_snapshot_json !== null) {
        const snapshot: unknown = JSON.parse(imported.zotero_snapshot_json);
        if (!Array.isArray(snapshot) || !snapshot.every(isZoteroItem)) {
          throw new TypeError("Imported Zotero snapshot is invalid.");
        }
        restoredZotero = snapshot;
      }

      if (restoredWorkspace) {
        const workspaceToRestore = restoredWorkspace;
        setWorkspace((current) =>
          current.locked ? current : workspaceToRestore,
        );
      }
      if (restoredZotero && zoteroItems.length === 0) {
        setZoteroItems(restoredZotero);
        if (imported.zotero_snapshot_json !== null) {
          await writeZoteroSnapshot(
            imported.desk_dir,
            imported.zotero_snapshot_json,
          );
        }
      }
      setDeskDir(imported.desk_dir);
      setDeskPaths(await resolveDeskStoragePathsFromDir(imported.desk_dir));
      setLayoutStorageState("ready");
      window.localStorage.setItem(
        ACTIVE_DESK_DIR_STORAGE_KEY,
        imported.desk_dir,
      );

      if (imported.extracted_sources > 0 && imported.first_pdf_path) {
        const encoded = await readPdfFile(imported.first_pdf_path);
        await activatePdf(
          decodeBase64(encoded),
          imported.first_pdf_path.split(/[\\/]/).pop() ?? "document.pdf",
          imported.first_pdf_path,
        );
      }
      setStatusMessage(
        `${dict["dock.imported"]}: ${imported.extracted_notes} notes, ${imported.extracted_sources} sources`,
      );
      setStatusError(null);
    } catch (error) {
      reportActionError(error, "Importing desk package");
    }
  }

  const dockLabels = {
    detach: dict["dock.detach"],
    collapse: dict["dock.collapse"],
    expand: dict["dock.expand"],
    switchToEnglish: dict["dock.switch_to_english"],
    switchToTurkish: dict["dock.switch_to_turkish"],
    notePlaceholder: dict["dock.note_placeholder"],
    addNote: dict["dock.add_note"],
    noNotes: dict["dock.no_notes"],
    noZotero: dict["dock.no_zotero"],
    page: dict["notes.page"],
    loadZotero: dict["dock.load_zotero"],
    importPackage: dict["dock.import_package"],
    exportLinked: dict["dock.export_linked"],
    exportPackaged: dict["dock.export_packaged"],
  };

  if (detachedMode) {
    return (
      <div className="flex h-screen flex-col bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {statusMessage && (
          <div role="status" className="border-b border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs">
            {statusMessage}
          </div>
        )}
        {statusError && (
          <div role="alert" className="border-b border-red-500/30 bg-red-500/10 px-3 py-1 text-xs text-red-700 dark:text-red-300">
            {statusError}
          </div>
        )}
        <div className="flex min-h-0 flex-1">
          <RightDock
            presets={SCREEN_PRESETS}
            activeScreenId={workspace.activeScreenId}
            drawerOpen
            widthPx={workspace.panels.right.widthPx}
            locked={workspace.locked}
            notes={notes}
            zoteroItems={zoteroItems}
            detachedMode={detachedMode}
            lang={lang}
            labels={dockLabels}
            onSelectScreen={(preset) => {
              setScreen(preset.id);
              setDrawerOpen(true);
            }}
            onToggleDrawer={() => setDrawerOpen((open) => !open)}
            onToggleLanguage={() =>
              setLang((current) => (current === "tr" ? "en" : "tr"))
            }
            onDetachMode={(mode) => void handleDetachMode(mode)}
            onAddNoteText={handleDockAddNote}
            onLoadZotero={() => void handleLoadZotero()}
            onImportPackage={() => void handleImportPackage()}
            onExport={(mode) => void handleExport(mode)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        deskName={DESK_NAME}
        spreadMode={workspace.spreadMode === "single" ? "single" : "double"}
        darkMode={workspace.theme === "dark"}
        locked={workspace.locked}
        labels={{
          addBook: dict["topbar.add_book"],
          addBookTitle: dict["topbar.add_book_title"],
          addArticle: dict["topbar.add_article"],
          addArticleTitle: dict["topbar.add_article_title"],
          lock: dict["workspace.lock"],
          unlock: dict["workspace.unlock"],
          singlePage: dict["topbar.single_page"],
          doubleSpread: dict["topbar.double_spread"],
          lightTheme: dict["topbar.light_theme"],
          darkTheme: dict["topbar.dark_theme"],
        }}
        onAddBook={() => setScreen(4)}
        onAddArticle={() => setScreen(5)}
        onToggleSpread={() =>
          setWorkspace((previous) =>
            previous.locked
              ? previous
              : {
                  ...previous,
                  spreadMode:
                    previous.spreadMode === "double" ? "single" : "double",
                },
          )
        }
        onToggleTheme={() =>
          setWorkspace((previous) => ({
            ...previous,
            theme: previous.theme === "dark" ? "light" : "dark",
          }))
        }
        onToggleLock={() =>
          setWorkspace((previous) => ({ ...previous, locked: !previous.locked }))
        }
      />

      {statusMessage && (
        <div role="status" className="border-b border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs">
          {statusMessage}
        </div>
      )}
      {statusError && (
        <div role="alert" className="border-b border-red-500/30 bg-red-500/10 px-3 py-1 text-xs text-red-700 dark:text-red-300">
          {statusError}
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {workspace.panels.left.visible && (
          <aside
            style={{ width: workspace.panels.left.widthPx }}
            className="shrink-0 overflow-y-auto border-r border-slate-200 p-3 dark:border-slate-800"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {activePreset.leftPanel}
            </div>
            <div className="mt-3 space-y-2">
              {notes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {dict["notes.empty"]}
                </p>
              ) : (
                notes.map((note) => (
                  <article
                    key={note.id}
                    className="rounded border border-slate-200 p-2 text-xs dark:border-slate-800"
                  >
                    <div className="mb-1 text-[10px] text-slate-500">
                      {dict["notes.page"]} {note.page}
                    </div>
                    <p className="whitespace-pre-wrap">{note.text}</p>
                  </article>
                ))
              )}
            </div>
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-100 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => void handleOpenPdf()}
              disabled={pdfLoading}
              className="rounded border border-slate-300 px-2.5 py-1 hover:bg-slate-200 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {dict["pdf.select"]}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              disabled={pdfLoading}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void handleSelectPdf(file);
              }}
            />
            {pdfFileName && (
              <span className="max-w-64 truncate text-slate-500" title={pdfFileName}>
                {pdfFileName}
              </span>
            )}
            {pdfLoading && (
              <span role="status" className="text-slate-500">
                {dict["pdf.loading"]}
              </span>
            )}
            {pdfFailed && (
              <span role="alert" className="text-red-700 dark:text-red-300">
                {dict["pdf.file_load_error"]}
              </span>
            )}
          </div>

          {pdfDoc ? (
            <Suspense
              fallback={
                <div role="status" className="flex flex-1 items-center justify-center">
                  {dict["pdf.loading"]}
                </div>
              }
            >
              <PdfSpreadViewer
                doc={pdfDoc}
                page={currentPage}
                spreadMode={
                  workspace.spreadMode === "single" ? "single" : "double"
                }
                onChangePage={setCurrentPage}
                onDualSaveNote={handleDualSaveNote}
                labels={{
                  leftPage: dict["pdf.left_page"],
                  rightPage: dict["pdf.right_page"],
                  pagePrefix: dict["pdf.page_prefix"],
                  previousPage: dict["pdf.previous_page"],
                  nextPage: dict["pdf.next_page"],
                  loading: dict["pdf.loading"],
                  renderError: dict["pdf.render_error"],
                  notePlaceholder: dict["pdf.note_placeholder"],
                  saveNote: dict["pdf.save_note"],
                  saving: dict["pdf.saving"],
                  saveError: dict["pdf.save_error"],
                  memoryOnly:
                    isTauriRuntime() && pdfPath
                      ? dict["pdf.disk_saved"]
                      : dict["pdf.memory_only"],
                }}
              />
            </Suspense>
          ) : (
            <main className="flex min-h-0 flex-1 items-center justify-center bg-slate-50 p-4 dark:bg-slate-900/50">
              <section className="flex min-h-48 w-full items-center justify-center rounded border border-dashed border-slate-300 dark:border-slate-700">
                {dict["pdf.no_document"]}
              </section>
            </main>
          )}
        </div>

        {workspace.panels.right.visible && (
          <RightDock
            presets={SCREEN_PRESETS}
            activeScreenId={workspace.activeScreenId}
            drawerOpen={drawerOpen}
            widthPx={workspace.panels.right.widthPx}
            locked={workspace.locked}
            notes={notes}
            zoteroItems={zoteroItems}
            lang={lang}
            labels={dockLabels}
            onSelectScreen={(preset) => {
              setScreen(preset.id);
              setDrawerOpen(true);
            }}
            onToggleDrawer={() => setDrawerOpen((open) => !open)}
            onToggleLanguage={() =>
              setLang((current) => (current === "tr" ? "en" : "tr"))
            }
            onDetachMode={(mode) => void handleDetachMode(mode)}
            onAddNoteText={handleDockAddNote}
            onLoadZotero={() => void handleLoadZotero()}
            onImportPackage={() => void handleImportPackage()}
            onExport={(mode) => void handleExport(mode)}
          />
        )}
      </div>

      {storageFailed && (
        <div role="alert" className="px-3 py-1 text-xs text-red-700 dark:text-red-300">
          {dict["workspace.storage_error"]}
        </div>
      )}
      {workspace.panels.bottom.visible && (
        <BottomScrubber
          currentPage={currentPage}
          totalPages={pdfDoc?.numPages ?? 11}
          spreadMode={workspace.spreadMode === "single" ? "single" : "double"}
          windowSize={activePreset.bottomBar.windowSize}
          autoHideOnHover={workspace.panels.bottom.autoHideOnHover}
          locked={workspace.locked}
          onSelectPage={setCurrentPage}
          onToggleAutoHide={() =>
            setWorkspace((previous) => ({
              ...previous,
              panels: {
                ...previous.panels,
                bottom: {
                  ...previous.panels.bottom,
                  autoHideOnHover: !previous.panels.bottom.autoHideOnHover,
                },
              },
            }))
          }
          labels={{
            firstPage: dict["scrubber.first_page"],
            previousPage: dict["scrubber.previous_page"],
            nextPage: dict["scrubber.next_page"],
            lastPage: dict["scrubber.last_page"],
            scrubber: dict["scrubber.label"],
            showScrubber: dict["scrubber.show"],
            pinScrubber: dict["scrubber.pin"],
            autoHideScrubber: dict["scrubber.auto_hide"],
            layoutLocked: dict["workspace.locked"],
          }}
        />
      )}
    </div>
  );
}

export default App;
