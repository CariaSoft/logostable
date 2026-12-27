import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CheckCircle2 } from "lucide-react";
import { join } from "@tauri-apps/api/path";
import type { PDFDocumentProxy } from "pdfjs-dist";
import defaultWorkspace from "./workspaces/default-spread.workspace.json";
import { buildDeskManifestJson } from "./lib/manifestBuilder";
import {
  deleteLibraryItem,
  listLibraryItems,
  loadBrowserPdf,
  loadLibraryItemBytes,
  saveBrowserPdf,
  saveBrowserPdfPage,
  saveLibraryItem,
  updateLibraryItemMeta,
  type LibraryItemKind,
  type LibraryItemMeta,
} from "./lib/browserPdfStorage";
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
import {
  RightDock,
  type DeskNoteItem,
  type DeskPostitColor,
  type DeskPostitItem,
  type PanelScope,
} from "./components/RightDock";
import type { DeskNoteKind } from "./components/NoteCardList";
import type { DeskTagDef } from "./components/TagsPanel";
import type { DualSaveNotePayload } from "./components/PdfSpreadViewer";
import { SCREEN_PRESETS, type RightPanelMode } from "./presets/screen-presets";
import { normalizeTagList, normalizeTagName } from "./lib/tagFormat";
import trLocale from "./locales/tr.json";
import enLocale from "./locales/en.json";
import zhCNLocale from "./locales/zh_CN.json";
import {
  findMatchingPdfFile,
  indexPdfFileList,
  loadSavedCatalogUrl,
  loadSavedZoteroCatalog,
  parseZoteroJson,
  saveCatalogUrl,
  saveZoteroCatalog,
  type IndexedPdfFile,
} from "./lib/zoteroJson";
import {
  SettingsModal,
  type AppLanguage,
  type NotesScratchpadLayout,
} from "./components/SettingsModal";
import { TopBar } from "./components/TopBar";
import { BottomScrubber } from "./components/BottomScrubber";

const PdfSpreadViewer = lazy(() =>
  import("./components/PdfSpreadViewer").then((module) => ({
    default: module.PdfSpreadViewer,
  })),
);

const STORAGE_KEY = "logostable.workspace.v1";
const DESK_NAME_STORAGE_KEY = "logostable.desk-name.v1";
const PANEL_PLACEMENT_STORAGE_KEY = "logostable.panel-placement.v1";
const VIEW_LAYOUT_STORAGE_KEY = "logostable.view-layout.v1";
const TAGS_STORAGE_KEY = "logostable.tags.v1";
const NOTES_STORAGE_KEY = "logostable.notes.v1";
const POSTITS_STORAGE_KEY = "logostable.postits.v1";
const SCRATCHPAD_TAGS_STORAGE_KEY = "logostable.scratchpad-tags.v1";
const TAGS_RESET_KEY = "logostable.tags-reset-20261227.v1";
const PANEL_SCOPE_STORAGE_KEY = "logostable.panel-scope.v1";
const LANG_STORAGE_KEY = "logostable.lang.v1";

function resetAllStoredTagsOnce() {
  try {
    if (window.localStorage.getItem(TAGS_RESET_KEY) === "1") return;
    window.localStorage.removeItem(TAGS_STORAGE_KEY);
    window.localStorage.removeItem(SCRATCHPAD_TAGS_STORAGE_KEY);
    const rawNotes = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (rawNotes) {
      const parsed = JSON.parse(rawNotes);
      if (Array.isArray(parsed)) {
        window.localStorage.setItem(
          NOTES_STORAGE_KEY,
          JSON.stringify(parsed.map((item) => ({ ...item, tags: [] }))),
        );
      }
    }
    const rawPostits = window.localStorage.getItem(POSTITS_STORAGE_KEY);
    if (rawPostits) {
      const parsed = JSON.parse(rawPostits);
      if (Array.isArray(parsed)) {
        window.localStorage.setItem(
          POSTITS_STORAGE_KEY,
          JSON.stringify(parsed.map((item) => ({ ...item, tags: [] }))),
        );
      }
    }
    window.localStorage.setItem(TAGS_RESET_KEY, "1");
  } catch {
    // Ignore storage errors.
  }
}

resetAllStoredTagsOnce();
const PDF_PATH_STORAGE_KEY = "logostable.pdf-path.v1";
const ACTIVE_DESK_DIR_STORAGE_KEY = "logostable.active-desk-dir.v1";
const DESK_NAME = "Tarih Felsefesi";
const DESK_SLUG = "tarih-felsefesi";

type DockSide = "left" | "right";
type PanelPlacementMap = Record<RightPanelMode, DockSide>;

const DEFAULT_PANEL_PLACEMENT: PanelPlacementMap = {
  scratchpad: "left",
  notes: "right",
  postit: "right",
  books: "right",
  articles: "right",
  tags: "right",
  multimedia: "right",
  calendar: "right",
  schedule: "right",
  tasks: "right",
};

function loadPanelPlacement(): PanelPlacementMap {
  try {
    const raw = window.localStorage.getItem(PANEL_PLACEMENT_STORAGE_KEY);
    if (!raw) return DEFAULT_PANEL_PLACEMENT;
    const parsed = JSON.parse(raw) as Partial<Record<RightPanelMode, unknown>>;
    const next: PanelPlacementMap = { ...DEFAULT_PANEL_PLACEMENT };
    for (const key of Object.keys(DEFAULT_PANEL_PLACEMENT) as RightPanelMode[]) {
      if (parsed[key] === "left" || parsed[key] === "right") {
        next[key] = parsed[key];
      }
    }
    return next;
  } catch {
    return DEFAULT_PANEL_PLACEMENT;
  }
}

interface OpenPdfTab {
  id: string;
  fileName: string;
  bytes: Uint8Array;
  path: string | null;
  page: number;
}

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

    if (
      parsed.panels.left.widthPx === 280 &&
      parsed.panels.right.widthPx === 340
    ) {
      return {
        workspace: {
          ...parsed,
          panels: {
            ...parsed.panels,
            left: { ...parsed.panels.left, widthPx: 340 },
            right: { ...parsed.panels.right, widthPx: 400 },
          },
        },
        failed: false,
      };
    }

    return { workspace: parsed, failed: false };
  } catch (error) {
    console.error("Could not restore the saved workspace.", error);
    return { workspace: defaultWorkspace, failed: true };
  }
}

export function App() {
  const [lang, setLang] = useState<AppLanguage>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "en" || saved === "zh_CN") return saved;
      return "tr";
    } catch {
      return "tr";
    }
  });
  const [deskName, setDeskName] = useState<string>(() => {
    try {
      return window.localStorage.getItem(DESK_NAME_STORAGE_KEY) || DESK_NAME;
    } catch {
      return DESK_NAME;
    }
  });
  const [openTabs, setOpenTabs] = useState<OpenPdfTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pdfZoom, setPdfZoom] = useState(1);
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
  const [postits, setPostits] = useState<DeskPostitItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(POSTITS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as DeskPostitItem[]) : [];
    } catch {
      return [];
    }
  });
  const [scratchpadTags, setScratchpadTags] = useState<
    Record<string, string[]>
  >(() => {
    try {
      const raw = window.localStorage.getItem(SCRATCHPAD_TAGS_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object"
        ? (parsed as Record<string, string[]>)
        : {};
    } catch {
      return {};
    }
  });
  const [panelScope, setPanelScope] = useState<PanelScope>(() => {
    try {
      const raw = window.localStorage.getItem(PANEL_SCOPE_STORAGE_KEY);
      return raw === "all" ? "all" : "work";
    } catch {
      return "work";
    }
  });
  const [tagDefs, setTagDefs] = useState<DeskTagDef[]>(() => {
    try {
      const raw = window.localStorage.getItem(TAGS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as DeskTagDef[]) : [];
    } catch {
      return [];
    }
  });
  const deskDirtyRef = useRef(false);
  const deskHydratedRef = useRef(false);
  const [zoteroItems, setZoteroItems] = useState<ZoteroItem[]>(() =>
    isTauriRuntime() ? [] : loadSavedZoteroCatalog(),
  );
  const [catalogUrl, setCatalogUrl] = useState<string>(() =>
    loadSavedCatalogUrl(),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [viewLayout, setViewLayout] = useState<NotesScratchpadLayout>(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_LAYOUT_STORAGE_KEY);
      if (
        saved === "single-panel" ||
        saved === "separate-panels" ||
        saved === "auto"
      ) {
        return saved;
      }
    } catch {
      // Ignore storage errors.
    }
    return "separate-panels";
  });
  const [highlightedNoteId, setHighlightedNoteId] = useState<string | null>(
    null,
  );
  const [highlightedPostitId, setHighlightedPostitId] = useState<string | null>(
    null,
  );
  const flashNoteTimerRef = useRef<number | null>(null);
  const flashPostitTimerRef = useRef<number | null>(null);

  function flashNote(id: string) {
    if (flashNoteTimerRef.current !== null) {
      window.clearTimeout(flashNoteTimerRef.current);
    }
    setHighlightedNoteId(id);
    flashNoteTimerRef.current = window.setTimeout(() => {
      setHighlightedNoteId((curr) => (curr === id ? null : curr));
      flashNoteTimerRef.current = null;
    }, 1800);
  }

  function flashPostit(id: string) {
    if (flashPostitTimerRef.current !== null) {
      window.clearTimeout(flashPostitTimerRef.current);
    }
    setHighlightedPostitId(id);
    flashPostitTimerRef.current = window.setTimeout(() => {
      setHighlightedPostitId((curr) => (curr === id ? null : curr));
      flashPostitTimerRef.current = null;
    }, 1800);
  }
  const [pdfFolderCount, setPdfFolderCount] = useState(0);
  const [pdfFolderName, setPdfFolderName] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem("logostable.pdf-folder-name.v1");
    } catch {
      return null;
    }
  });
  const [pdfFolderFeedback, setPdfFolderFeedback] = useState<string | null>(
    null,
  );
  const pdfFolderFilesRef = useRef<IndexedPdfFile[]>([]);
  const [libraryItems, setLibraryItems] = useState<LibraryItemMeta[]>([]);
  const [activeLibraryItemId, setActiveLibraryItemId] = useState<string | null>(null);
  const [panelPlacement, setPanelPlacement] =
    useState<PanelPlacementMap>(loadPanelPlacement);
  const [leftScreenId, setLeftScreenId] = useState<number>(1);
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const loadedPdfPathRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const attachPdfInputRef = useRef<HTMLInputElement | null>(null);
  const pendingAttachItemIdRef = useRef<string | null>(null);
  const pendingLibraryKindRef = useRef<LibraryItemKind>("book");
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

  const dict =
    lang === "en"
      ? enLocale
      : lang === "zh_CN"
        ? { ...enLocale, ...zhCNLocale }
        : trLocale;
  const activePreset = useMemo(
    () =>
      SCREEN_PRESETS.find((preset) => preset.id === workspace.activeScreenId) ??
      SCREEN_PRESETS[0],
    [workspace.activeScreenId],
  );

  useEffect(() => {
    if (!deskHydratedRef.current) {
      deskHydratedRef.current = true;
      return;
    }
    deskDirtyRef.current = true;
  }, [deskName, workspace, notes, panelPlacement, viewLayout, currentPage]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (!deskDirtyRef.current) return;
      try {
        window.localStorage.setItem(DESK_NAME_STORAGE_KEY, deskName);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
        window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
        window.localStorage.setItem(
          PANEL_PLACEMENT_STORAGE_KEY,
          JSON.stringify(panelPlacement),
        );
        window.localStorage.setItem(VIEW_LAYOUT_STORAGE_KEY, viewLayout);
        deskDirtyRef.current = false;
      } catch {
        setStorageFailed(true);
      }
      if (isTauriRuntime() && deskDir) {
        void writeWorkspaceLayout(
          deskDir,
          JSON.stringify(workspace, null, 2),
        ).catch((error: unknown) => setStatusError(getErrorMessage(error)));
      }
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, [deskName, workspace, notes, panelPlacement, viewLayout, deskDir]);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => {
      setStatusMessage(null);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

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
    try {
      window.localStorage.setItem(POSTITS_STORAGE_KEY, JSON.stringify(postits));
    } catch {
      // Ignore storage errors.
    }
  }, [postits]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SCRATCHPAD_TAGS_STORAGE_KEY,
        JSON.stringify(scratchpadTags),
      );
    } catch {
      // Ignore storage errors.
    }
  }, [scratchpadTags]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PANEL_SCOPE_STORAGE_KEY, panelScope);
    } catch {
      // Ignore storage errors.
    }
  }, [panelScope]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors.
    }
  }, [lang]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.newValue === null) return;
      if (event.key === NOTES_STORAGE_KEY) {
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
      } else if (event.key === POSTITS_STORAGE_KEY) {
        try {
          const parsed = JSON.parse(event.newValue);
          if (Array.isArray(parsed)) setPostits(parsed as DeskPostitItem[]);
        } catch {
          // Ignore sync errors.
        }
      } else if (event.key === TAGS_STORAGE_KEY) {
        try {
          const parsed = JSON.parse(event.newValue);
          if (Array.isArray(parsed)) setTagDefs(parsed as DeskTagDef[]);
        } catch {
          // Ignore sync errors.
        }
      } else if (event.key === SCRATCHPAD_TAGS_STORAGE_KEY) {
        try {
          const parsed = JSON.parse(event.newValue);
          if (parsed && typeof parsed === "object") {
            setScratchpadTags(parsed as Record<string, string[]>);
          }
        } catch {
          // Ignore sync errors.
        }
      } else if (event.key === PANEL_SCOPE_STORAGE_KEY) {
        if (event.newValue === "work" || event.newValue === "all") {
          setPanelScope(event.newValue);
        }
      } else if (event.key === LANG_STORAGE_KEY) {
        if (
          event.newValue === "tr" ||
          event.newValue === "en" ||
          event.newValue === "zh_CN"
        ) {
          setLang(event.newValue);
        }
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const syncChannelRef = useRef<BroadcastChannel | null>(null);
  const contextRef = useRef<{ pdfFileName: string | null; currentPage: number }>({
    pdfFileName: null,
    currentPage: 1,
  });
  contextRef.current = { pdfFileName, currentPage };
  const jumpHandlerRef = useRef<
    | ((
        sourceName: string | undefined,
        page: number,
        noteId?: string,
        postitId?: string,
        targetPanel?: "notes" | "postit" | "scratchpad",
      ) => Promise<void>)
    | null
  >(null);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("logostable.sync.v1");
    syncChannelRef.current = channel;
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as
        | {
            type: "context";
            pdfFileName: string | null;
            currentPage: number;
          }
        | {
            type: "request-context";
          }
        | {
            type: "jump";
            sourceName?: string;
            page: number;
            noteId?: string;
            postitId?: string;
            targetPanel?: "notes" | "postit" | "scratchpad";
          }
        | undefined;
      if (!data) return;
      if (detachedMode && data.type === "context") {
        setPdfFileName(data.pdfFileName);
        setCurrentPage(data.currentPage);
      } else if (!detachedMode && data.type === "request-context") {
        channel.postMessage({
          type: "context",
          pdfFileName: contextRef.current.pdfFileName,
          currentPage: contextRef.current.currentPage,
        });
      } else if (!detachedMode && data.type === "jump") {
        void jumpHandlerRef.current?.(
          data.sourceName,
          data.page,
          data.noteId,
          data.postitId,
          data.targetPanel,
        );
      }
    };
    if (detachedMode) {
      channel.postMessage({ type: "request-context" });
    }
    return () => {
      channel.close();
      syncChannelRef.current = null;
    };
  }, [detachedMode]);

  useEffect(() => {
    if (detachedMode || !syncChannelRef.current) return;
    syncChannelRef.current.postMessage({
      type: "context",
      pdfFileName,
      currentPage,
    });
  }, [detachedMode, pdfFileName, currentPage]);

  useEffect(() => {
    if (detachedMode) return;
    function applyResponsivePanelWidths() {
      const vw = window.innerWidth;
      if (!vw || vw < 600) return;
      let nextLeft = 300;
      let nextRight = 340;
      if (vw >= 2048) {
        nextLeft = Math.min(620, Math.round(vw * 0.2));
        nextRight = Math.min(680, Math.round(vw * 0.23));
      } else if (vw >= 1440) {
        nextLeft = Math.round(vw * 0.19);
        nextRight = Math.round(vw * 0.22);
      }
      setWorkspace((prev) => {
        if (
          prev.panels.left.widthPx === nextLeft &&
          prev.panels.right.widthPx === nextRight
        ) {
          return prev;
        }
        return {
          ...prev,
          panels: {
            ...prev.panels,
            left: { ...prev.panels.left, widthPx: nextLeft },
            right: { ...prev.panels.right, widthPx: nextRight },
          },
        };
      });
    }
    applyResponsivePanelWidths();
    window.addEventListener("resize", applyResponsivePanelWidths);
    return () => window.removeEventListener("resize", applyResponsivePanelWidths);
  }, [detachedMode]);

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

  useEffect(() => {
    if (isTauriRuntime() || detachedMode) return;
    let active = true;
    setPdfLoading(true);
    void loadBrowserPdf()
      .then(async (stored) => {
        if (!active || !stored) return;
        const { loadPdfDocument } = await import("./lib/pdfDualEngine");
        const document = await loadPdfDocument(new Uint8Array(stored.bytes));
        if (!active) {
          void import("./lib/pdfDualEngine").then(({ destroyPdfDocument }) =>
            destroyPdfDocument(document),
          );
          return;
        }
        setPdfBytes(stored.bytes);
        setPdfFileName(stored.fileName);
        setCurrentPage(Math.min(Math.max(1, stored.page), document.numPages));
        setPdfFailed(false);
        replacePdfDocument(document);
      })
      .catch((error: unknown) => {
        console.error("Could not restore the browser PDF.", error);
      })
      .finally(() => {
        if (active) setPdfLoading(false);
      });
    return () => {
      active = false;
    };
  }, [detachedMode]);

  useEffect(() => {
    if (isTauriRuntime() || !pdfDoc) return;
    saveBrowserPdfPage(currentPage);
  }, [currentPage, pdfDoc]);

  useEffect(() => {
    if (!activeTabId) return;
    setOpenTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTabId && tab.page !== currentPage
          ? { ...tab, page: currentPage }
          : tab,
      ),
    );
  }, [activeTabId, currentPage]);

  useEffect(() => {
    if (isTauriRuntime()) return;
    let active = true;
    void listLibraryItems()
      .then(async (items) => {
        if (!active) return;
        setLibraryItems(items);

        const missingCovers = items.filter(
          (item) => item.kind === "book" && !item.coverDataUrl,
        );
        if (missingCovers.length === 0) return;

        const { extractPdfCoverAndMetadata } = await import("./lib/pdfCover");
        for (const item of missingCovers) {
          if (!active) break;
          try {
            const loaded = await loadLibraryItemBytes(item.id);
            if (!loaded || !loaded.bytes || !active) continue;
            const extracted = await extractPdfCoverAndMetadata(loaded.bytes);
            if (!active || !extracted.coverDataUrl) continue;
            const updated = await updateLibraryItemMeta(item.id, {
              coverDataUrl: extracted.coverDataUrl,
              coverAspect: extracted.coverAspect,
              author: item.author ?? extracted.pdfAuthor,
            });
            if (updated && active) {
              setLibraryItems((prev) =>
                prev.map((entry) => (entry.id === item.id ? updated : entry)),
              );
            }
          } catch (error) {
            console.error(`Could not backfill cover for ${item.fileName}.`, error);
          }
        }
      })
      .catch((error: unknown) => {
        console.error("Could not load desk library items.", error);
      });
    return () => {
      active = false;
    };
  }, []);

  const leftPresets = useMemo(
    () =>
      SCREEN_PRESETS.filter(
        (preset) => panelPlacement[preset.rightPanel] === "left",
      ),
    [panelPlacement],
  );
  const rightPresets = useMemo(
    () =>
      SCREEN_PRESETS.filter(
        (preset) => panelPlacement[preset.rightPanel] === "right",
      ),
    [panelPlacement],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PANEL_PLACEMENT_STORAGE_KEY,
        JSON.stringify(panelPlacement),
      );
    } catch {
      // Ignore localStorage errors.
    }
  }, [panelPlacement]);

  const setScreen = (id: number) => {
    const preset = SCREEN_PRESETS.find((item) => item.id === id);
    if (preset && panelPlacement[preset.rightPanel] === "left") {
      setLeftScreenId(id);
      setLeftDrawerOpen(true);
      return;
    }
    setWorkspace((previous) => ({ ...previous, activeScreenId: id }));
    setDrawerOpen(true);
  };

  function handleMovePanelSide(mode: RightPanelMode, targetSide: DockSide) {
    const movedPreset = SCREEN_PRESETS.find((p) => p.rightPanel === mode);
    if (!movedPreset) return;

    setPanelPlacement((prev) => {
      if (prev[mode] === targetSide) return prev;
      const next = { ...prev, [mode]: targetSide };
      const remainingLeft = SCREEN_PRESETS.filter(
        (p) => next[p.rightPanel] === "left",
      );
      const remainingRight = SCREEN_PRESETS.filter(
        (p) => next[p.rightPanel] === "right",
      );

      if (targetSide === "left") {
        setLeftScreenId(movedPreset.id);
        setLeftDrawerOpen(true);
        if (workspace.activeScreenId === movedPreset.id) {
          if (remainingRight[0]) {
            setWorkspace((w) => ({
              ...w,
              activeScreenId: remainingRight[0].id,
            }));
          } else {
            setDrawerOpen(false);
          }
        }
      } else {
        setWorkspace((w) => ({ ...w, activeScreenId: movedPreset.id }));
        setDrawerOpen(true);
        if (leftScreenId === movedPreset.id) {
          if (remainingLeft[0]) {
            setLeftScreenId(remainingLeft[0].id);
          } else {
            setLeftDrawerOpen(false);
          }
        }
      }
      return next;
    });
  }

  function startPanelResize(side: "left" | "right", startX: number) {
    const startWidth =
      side === "left"
        ? workspace.panels.left.widthPx
        : workspace.panels.right.widthPx;

    function handleMove(event: MouseEvent) {
      const delta = event.clientX - startX;
      const nextWidth =
        side === "left"
          ? Math.min(560, Math.max(200, startWidth + delta))
          : Math.min(640, Math.max(240, startWidth - delta));
      setWorkspace((previous) => ({
        ...previous,
        panels: {
          ...previous.panels,
          [side]: {
            ...previous.panels[side],
            widthPx: nextWidth,
          },
        },
      }));
    }

    function handleUp() {
      document.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseup", handleUp);
    }

    document.addEventListener("mousemove", handleMove);
    document.addEventListener("mouseup", handleUp);
  }

  function handleRequestAddLibrary(kind: LibraryItemKind) {
    setScreen(kind === "book" ? 4 : 5);
    setDrawerOpen(true);
    pendingLibraryKindRef.current = kind;
    libraryInputRef.current?.click();
  }

  async function handleSelectLibraryFiles(
    fileList: FileList,
    kind: LibraryItemKind,
  ) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setPdfLoading(true);
    setPdfFailed(false);
    setStatusError(null);
    try {
      const added: LibraryItemMeta[] = [];
      let firstLoaded: { meta: LibraryItemMeta; bytes: Uint8Array } | null =
        null;

      const { extractPdfCoverAndMetadata } = await import("./lib/pdfCover");
      for (const file of files) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const extracted = await extractPdfCoverAndMetadata(bytes).catch(
          () => ({}) as {
            coverDataUrl?: string;
            coverAspect?: number;
            pdfTitle?: string;
            pdfAuthor?: string;
          },
        );
        const id =
          typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const meta: LibraryItemMeta = {
          id,
          kind,
          title: extracted.pdfTitle || file.name.replace(/\.pdf$/i, ""),
          author: extracted.pdfAuthor,
          coverDataUrl: extracted.coverDataUrl,
          coverAspect: extracted.coverAspect,
          fileName: file.name,
          sizeBytes: bytes.byteLength,
          addedAt: new Date().toISOString(),
          lastPage: 1,
        };
        await saveLibraryItem(meta, bytes);
        added.push(meta);
        if (!firstLoaded) {
          firstLoaded = { meta, bytes };
        }
      }

      setLibraryItems((previous) => [...added.reverse(), ...previous]);
      if (firstLoaded) {
        setActiveLibraryItemId(firstLoaded.meta.id);
        await activatePdf(
          firstLoaded.bytes,
          firstLoaded.meta.fileName,
          null,
        );
      }
    } catch (error) {
      console.error("Could not add library PDFs.", error);
      setPdfFailed(true);
      setStatusError(getErrorMessage(error));
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleOpenLibraryItem(id: string) {
    setPdfLoading(true);
    setPdfFailed(false);
    setStatusError(null);
    try {
      const loaded = await loadLibraryItemBytes(id);
      if (!loaded || !loaded.bytes) {
        if (loaded) handleRequestAttachPdf(id);
        return;
      }
      setActiveLibraryItemId(loaded.meta.id);
      await activatePdf(loaded.bytes, loaded.meta.fileName, null);
    } catch (error) {
      console.error("Could not open library item.", error);
      setPdfFailed(true);
      setStatusError(getErrorMessage(error));
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleUpdateLibraryItem(
    id: string,
    patch: Partial<LibraryItemMeta>,
  ) {
    const updated = await updateLibraryItemMeta(id, patch);
    if (updated) {
      setLibraryItems((previous) =>
        previous.map((item) => (item.id === id ? updated : item)),
      );
    }
  }

  async function handleDeleteLibraryItem(id: string) {
    try {
      await deleteLibraryItem(id);
      setLibraryItems((previous) => previous.filter((item) => item.id !== id));
      if (activeLibraryItemId === id) {
        setActiveLibraryItemId(null);
      }
    } catch (error) {
      reportActionError(error, "Removing library item");
    }
  }

  function handleRequestAttachPdf(id: string) {
    pendingAttachItemIdRef.current = id;
    attachPdfInputRef.current?.click();
  }

  async function handleAttachPdfFile(id: string, file: File) {
    setPdfLoading(true);
    setPdfFailed(false);
    setStatusError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const existing = libraryItems.find((item) => item.id === id);
      if (!existing) return;
      const updatedMeta: LibraryItemMeta = {
        ...existing,
        fileName: file.name,
        sizeBytes: bytes.byteLength,
      };
      await saveLibraryItem(updatedMeta, bytes);
      setLibraryItems((prev) =>
        prev.map((item) => (item.id === id ? updatedMeta : item)),
      );
      setActiveLibraryItemId(id);
      await activatePdf(bytes, file.name, null);
    } catch (error) {
      reportActionError(error, "Attaching PDF");
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleAddZoteroArticle(zItem: ZoteroItem) {
    const id = `zotero-${zItem.key || zItem.item_id}`;
    const matched = findMatchingPdfFile(
      { key: zItem.key, title: zItem.title, author: zItem.creators },
      pdfFolderFilesRef.current,
    );
    const bytes = matched
      ? new Uint8Array(await matched.file.arrayBuffer())
      : null;

    const meta: LibraryItemMeta = {
      id,
      kind: "article",
      title: zItem.title,
      author: zItem.creators || undefined,
      subtitle: zItem.year ?? undefined,
      publisher: zItem.tags[0] || undefined,
      fileName: matched ? matched.file.name : "",
      sizeBytes: bytes ? bytes.byteLength : 0,
      addedAt: new Date().toISOString(),
      lastPage: 1,
    };
    await saveLibraryItem(meta, bytes);
    setLibraryItems((prev) => {
      const withoutDup = prev.filter((entry) => entry.id !== id);
      return [meta, ...withoutDup];
    });
  }

  async function handleSelectPdfFolder(fileList: File[]) {
    const firstRel = (
      fileList[0] as (File & { webkitRelativePath?: string }) | undefined
    )?.webkitRelativePath;
    const rootFolderName = firstRel ? firstRel.split("/")[0] : "PDF Klasörü";
    const indexed = indexPdfFileList(fileList);
    pdfFolderFilesRef.current = indexed;
    setPdfFolderCount(indexed.length);
    const displayLabel = `${rootFolderName} (${indexed.length} PDF)`;
    setPdfFolderName(displayLabel);
    try {
      window.localStorage.setItem("logostable.pdf-folder-name.v1", displayLabel);
    } catch {
      // Ignore localStorage errors.
    }

    let attachedCount = 0;
    const updatedMap = new Map<string, LibraryItemMeta>();
    for (const item of libraryItems) {
      if (item.kind !== "article" || item.sizeBytes > 0) continue;
      const matched = findMatchingPdfFile(
        {
          key: item.id.replace(/^zotero-/, ""),
          title: item.title,
          author: item.author,
        },
        indexed,
      );
      if (!matched) continue;
      const bytes = new Uint8Array(await matched.file.arrayBuffer());
      const updatedMeta: LibraryItemMeta = {
        ...item,
        fileName: matched.file.name,
        sizeBytes: bytes.byteLength,
      };
      await saveLibraryItem(updatedMeta, bytes);
      updatedMap.set(item.id, updatedMeta);
      attachedCount += 1;
    }

    if (updatedMap.size > 0) {
      setLibraryItems((prev) =>
        prev.map((item) => updatedMap.get(item.id) ?? item),
      );
    }
    const feedback =
      indexed.length === 0
        ? dict["settings.pdf_folder_empty"]
        : dict["settings.pdf_folder_done"]
            .replace("{indexed}", String(indexed.length))
            .replace("{attached}", String(attachedCount));
    setPdfFolderFeedback(feedback);
    setStatusMessage(feedback);
    setStatusError(null);
  }

  async function handleImportZoteroJsonFile(file: File) {
    try {
      const rawText = await file.text();
      const parsed = parseZoteroJson(rawText);
      setZoteroItems(parsed);
      saveZoteroCatalog(parsed);
      setStatusMessage(
        dict["zotero.items_loaded"].replace("{count}", String(parsed.length)),
      );
      setStatusError(null);
      setScreen(5);
      setDrawerOpen(true);
    } catch (error) {
      reportActionError(error, "Importing Zotero JSON");
    }
  }

  async function handleFetchCatalogUrl(url: string) {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const rawText = await response.text();
      const parsed = parseZoteroJson(rawText);
      setZoteroItems(parsed);
      saveZoteroCatalog(parsed);
      setStatusMessage(
        dict["zotero.items_loaded"].replace("{count}", String(parsed.length)),
      );
      setStatusError(null);
    } catch (error) {
      reportActionError(error, "Fetching catalog URL");
    }
  }

  function handleExportLibraryJson() {
    const exportPayload = libraryItems.map(({ coverDataUrl: _c, ...rest }) => rest);
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `logostable-library-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function activatePdf(
    bytes: Uint8Array,
    fileName: string,
    path: string | null,
    initialPage = 1,
  ) {
    const { extractPdfAnnotations, loadPdfDocument } = await import(
      "./lib/pdfDualEngine"
    );
    const document = await loadPdfDocument(new Uint8Array(bytes));
    void extractPdfAnnotations(document)
      .then((extracted) => {
        if (extracted.length === 0) return;
        setNotes((prev) => {
          const seen = new Set(
            prev.map((n) => `${n.page}::${(n.quoteText ?? n.text).trim()}`),
          );
          const additions: DeskNoteItem[] = [];
          extracted.forEach((ann, idx) => {
            const key = `${ann.page}::${ann.text}`;
            if (seen.has(key)) return;
            seen.add(key);
            additions.push({
              id: `pdf-annot-${ann.page}-${idx}-${Date.now()}`,
              page: ann.page,
              text: ann.text,
              kind:
                ann.subtype === "Highlight" || ann.subtype === "Underline"
                  ? "quote"
                  : "note",
              quoteText:
                ann.subtype === "Highlight" || ann.subtype === "Underline"
                  ? ann.text
                  : undefined,
              sourceName: fileName,
              anchorYRatio: ann.anchorYRatio,
              tags: [],
            });
          });
          return additions.length > 0 ? [...additions, ...prev] : prev;
        });
      })
      .catch(() => undefined);
    const tabId = `${fileName}::${bytes.byteLength}`;
    setOpenTabs((prev) => {
      const existing = prev.find((tab) => tab.id === tabId);
      if (existing) {
        return prev.map((tab) =>
          tab.id === tabId ? { ...tab, bytes, path } : tab,
        );
      }
      return [
        ...prev,
        { id: tabId, fileName, bytes, path, page: initialPage },
      ];
    });
    setActiveTabId(tabId);
    setPdfBytes(bytes);
    setPdfFileName(fileName);
    setCurrentPage(initialPage);
    setPdfFailed(false);
    replacePdfDocument(document);
    loadedPdfPathRef.current = path;
    setPdfPath(path);
    if (!isTauriRuntime()) {
      void saveBrowserPdf(bytes, fileName, initialPage).catch((error: unknown) => {
        console.error("Could not persist the PDF in browser storage.", error);
      });
    }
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

  async function handleDownloadAnnotatedPdf() {
    if (!pdfBytes) return;
    const name = pdfFileName ?? "document.pdf";
    const picker = (
      window as Window & {
        showSaveFilePicker?: (opts?: unknown) => Promise<{
          createWritable: () => Promise<{
            write: (data: BlobPart) => Promise<void>;
            close: () => Promise<void>;
          }>;
        }>;
      }
    ).showSaveFilePicker;

    if (picker) {
      try {
        const handle = await picker({
          suggestedName: name,
          types: [
            {
              description: "PDF",
              accept: { "application/pdf": [".pdf"] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }));
        await writable.close();
        setStatusMessage(dict["topbar.desk_saved"]);
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
      }
    }

    const blob = new Blob([new Uint8Array(pdfBytes)], {
      type: "application/pdf",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleSelectPdfTab(tabId: string) {
    const target = openTabs.find((tab) => tab.id === tabId);
    if (!target || target.id === activeTabId) return;
    setPdfLoading(true);
    try {
      await activatePdf(
        target.bytes,
        target.fileName,
        target.path,
        target.page,
      );
    } catch (error) {
      reportActionError(error, "Switching PDF tab");
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleClosePdfTab(tabId: string) {
    const idx = openTabs.findIndex((tab) => tab.id === tabId);
    if (idx === -1) return;
    const nextTabs = openTabs.filter((tab) => tab.id !== tabId);
    setOpenTabs(nextTabs);
    if (activeTabId !== tabId) return;

    const fallback = nextTabs[idx] ?? nextTabs[idx - 1] ?? null;
    if (fallback) {
      await activatePdf(
        fallback.bytes,
        fallback.fileName,
        fallback.path,
        fallback.page,
      );
      return;
    }

    const previousDoc = pdfDocRef.current;
    pdfDocRef.current = null;
    setActiveTabId(null);
    setPdfDoc(null);
    setPdfBytes(null);
    setPdfFileName(null);
    setPdfPath(null);
    setCurrentPage(1);
    if (previousDoc) {
      void import("./lib/pdfDualEngine")
        .then(({ destroyPdfDocument }) => destroyPdfDocument(previousDoc))
        .catch(() => undefined);
    }
  }

  function handleSaveDesk() {
    try {
      window.localStorage.setItem(DESK_NAME_STORAGE_KEY, deskName);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
      deskDirtyRef.current = false;
    } catch {
      setStorageFailed(true);
    }
    if (isTauriRuntime() && deskDir) {
      void writeWorkspaceLayout(deskDir, JSON.stringify(workspace, null, 2)).catch(
        (error: unknown) => setStatusError(getErrorMessage(error)),
      );
    }
    setStatusMessage(dict["topbar.desk_saved"]);
    setStatusError(null);
  }

  function handleCreateDesk(name: string) {
    setDeskName(name);
    try {
      window.localStorage.setItem(DESK_NAME_STORAGE_KEY, name);
    } catch {
      setStorageFailed(true);
    }
    setStatusMessage(`${name} — ${dict["topbar.desk_saved"]}`);
    setStatusError(null);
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

  async function handleDualSaveNote(payload: DualSaveNotePayload) {
    const { pageNumber, text, kind, quoteText, anchorYRatio } = payload;
    if (!pdfBytes) {
      throw new Error("No PDF is loaded.");
    }

    const annotationText =
      kind === "quote" && quoteText && quoteText !== text
        ? `"${quoteText}" — ${text}`
        : kind === "quote"
          ? `"${quoteText ?? text}"`
          : text;

    const { appendPdfTextAnnotation, loadPdfDocument } = await import(
      "./lib/pdfDualEngine"
    );
    const updatedBytes = await appendPdfTextAnnotation(pdfBytes, {
      pageNumber,
      text: annotationText,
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
        text: annotationText,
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
    const reloadedDocument = await loadPdfDocument(new Uint8Array(updatedBytes));
    setPdfBytes(updatedBytes);
    if (!isTauriRuntime() && pdfFileName) {
      void saveBrowserPdf(updatedBytes, pdfFileName, currentPage).catch(
        (error: unknown) => {
          console.error(
            "Could not update the annotated PDF in browser storage.",
            error,
          );
        },
      );
    }
    setNotes((previous) => [
      {
        id: noteId,
        page: pageNumber,
        text,
        kind,
        quoteText,
        sourceName: pdfFileName ?? undefined,
        anchorYRatio,
        tags: [],
      },
      ...previous,
    ]);
    replacePdfDocument(reloadedDocument);
  }

  function handleSaveTagDef(tag: DeskTagDef) {
    const normalizedName = normalizeTagName(tag.name);
    if (!normalizedName) return;
    const normalizedTag: DeskTagDef = { ...tag, name: normalizedName };
    setTagDefs((prev) => {
      const key = normalizedName.toLocaleLowerCase("tr");
      const filtered = prev.filter(
        (entry) => entry.name.toLocaleLowerCase("tr") !== key,
      );
      const next = [normalizedTag, ...filtered];
      try {
        window.localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }

  function handleUpdateNote(
    id: string,
    patch: {
      page: number;
      text: string;
      kind: DeskNoteKind;
      quoteText?: string;
      tags?: string[];
    },
  ) {
    const normalizedTags = patch.tags ? normalizeTagList(patch.tags) : undefined;
    if (normalizedTags) {
      for (const t of normalizedTags) {
        if (!tagDefs.some((d) => d.name.toLocaleLowerCase("tr") === t.toLocaleLowerCase("tr"))) {
          handleSaveTagDef({ name: t });
        }
      }
    }
    setNotes((previous) =>
      previous.map((note) =>
        note.id === id
          ? { ...note, ...patch, ...(normalizedTags ? { tags: normalizedTags } : {}) }
          : note,
      ),
    );
  }

  function handleDeleteNote(id: string) {
    setNotes((previous) => previous.filter((note) => note.id !== id));
  }

  function handleMoveNote(
    id: string,
    anchorXRatio: number,
    anchorYRatio: number,
  ) {
    setNotes((previous) =>
      previous.map((note) =>
        note.id === id ? { ...note, anchorXRatio, anchorYRatio } : note,
      ),
    );
  }

  function handleAddPostit(payload: {
    text: string;
    color: DeskPostitColor;
    tags: string[];
    page?: number;
    anchorXRatio?: number;
    anchorYRatio?: number;
  }) {
    const normalizedTags = normalizeTagList(payload.tags);
    for (const t of normalizedTags) {
      if (
        !tagDefs.some(
          (d) => d.name.toLocaleLowerCase("tr") === t.toLocaleLowerCase("tr"),
        )
      ) {
        handleSaveTagDef({ name: t });
      }
    }
    const id =
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `postit-${Date.now()}`;
    const targetPage = payload.page ?? currentPage;
    setPostits((prev) => [
      {
        id,
        text: payload.text,
        color: payload.color,
        page: targetPage,
        sourceName: pdfFileName ?? undefined,
        anchorXRatio: payload.anchorXRatio ?? 0.88,
        anchorYRatio:
          payload.anchorYRatio ??
          Math.min(0.9, 0.14 + (prev.filter((p) => p.page === targetPage).length % 7) * 0.1),
        tags: normalizedTags,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    flashPostit(id);
  }

  function handleUpdatePostit(
    id: string,
    patch: {
      text: string;
      color: DeskPostitColor;
      page: number;
      anchorXRatio?: number;
      anchorYRatio?: number;
      tags: string[];
    },
  ) {
    const normalizedTags = normalizeTagList(patch.tags);
    for (const t of normalizedTags) {
      if (
        !tagDefs.some(
          (d) => d.name.toLocaleLowerCase("tr") === t.toLocaleLowerCase("tr"),
        )
      ) {
        handleSaveTagDef({ name: t });
      }
    }
    setPostits((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, ...patch, tags: normalizedTags } : item,
      ),
    );
  }

  function handleMovePostit(
    id: string,
    anchorXRatio: number,
    anchorYRatio: number,
  ) {
    setPostits((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, anchorXRatio, anchorYRatio } : item,
      ),
    );
  }

  function openDockPanel(mode: RightPanelMode) {
    const preset = SCREEN_PRESETS.find((p) => p.rightPanel === mode);
    if (!preset) return;
    if (panelPlacement[mode] === "left") {
      setLeftScreenId(preset.id);
      setLeftDrawerOpen(true);
    } else {
      setScreen(preset.id);
      setDrawerOpen(true);
    }
  }

  function handleOpenPostitFromPdf(id: string) {
    openDockPanel("postit");
    flashPostit(id);
  }

  function handleOpenNoteFromPdf(id: string) {
    openDockPanel("notes");
    flashNote(id);
  }

  function handleDeletePostit(id: string) {
    setPostits((prev) => prev.filter((item) => item.id !== id));
  }

  function handleUpdateScratchpadTags(key: string, nextTags: string[]) {
    const normalizedTags = normalizeTagList(nextTags);
    for (const t of normalizedTags) {
      if (
        !tagDefs.some(
          (d) => d.name.toLocaleLowerCase("tr") === t.toLocaleLowerCase("tr"),
        )
      ) {
        handleSaveTagDef({ name: t });
      }
    }
    setScratchpadTags((prev) => {
      const next = { ...prev };
      if (normalizedTags.length === 0) {
        delete next[key];
      } else {
        next[key] = normalizedTags;
      }
      return next;
    });
  }

  async function handleJumpToSourcePage(
    sourceName: string | undefined,
    page: number,
    noteId?: string,
    postitId?: string,
    targetPanel?: "notes" | "postit" | "scratchpad",
  ) {
    if (detachedMode) {
      syncChannelRef.current?.postMessage({
        type: "jump",
        sourceName,
        page,
        noteId,
        postitId,
        targetPanel,
      });
      return;
    }
    if (targetPanel) {
      openDockPanel(targetPanel);
    }
    if (!sourceName || sourceName === pdfFileName) {
      setCurrentPage(page);
      if (noteId) flashNote(noteId);
      if (postitId) flashPostit(postitId);
      return;
    }

    const matchingTab = openTabs.find((tab) => tab.fileName === sourceName);
    if (matchingTab) {
      await activatePdf(
        matchingTab.bytes,
        matchingTab.fileName,
        matchingTab.path,
        page,
      );
      if (noteId) flashNote(noteId);
      if (postitId) flashPostit(postitId);
      return;
    }

    const matchingItem = libraryItems.find(
      (item) => item.fileName === sourceName || item.title === sourceName,
    );
    if (matchingItem) {
      const loaded = await loadLibraryItemBytes(matchingItem.id);
      if (loaded?.bytes) {
        setActiveLibraryItemId(loaded.meta.id);
        await activatePdf(loaded.bytes, loaded.meta.fileName, null, page);
        if (noteId) flashNote(noteId);
        if (postitId) flashPostit(postitId);
        return;
      }
    }

    setCurrentPage(page);
    if (noteId) flashNote(noteId);
    if (postitId) flashPostit(postitId);
  }

  jumpHandlerRef.current = handleJumpToSourcePage;

  function reportActionError(error: unknown, action: string) {
    console.error(`${action} failed.`, error);
    setStatusError(getErrorMessage(error));
  }

  async function handleDockAddNote(text: string): Promise<boolean> {
    try {
      await handleDualSaveNote({ pageNumber: currentPage, text, kind: "note" });
      return true;
    } catch (error) {
      reportActionError(error, "Adding a desk note");
      return false;
    }
  }

  async function handleDetachMode(mode: RightPanelMode) {
    if (isTauriRuntime()) {
      try {
        await openModeWindow(mode, DESK_NAME);
        setStatusError(null);
      } catch (error) {
        reportActionError(error, "Opening detached mode");
      }
      return;
    }

    try {
      const url = new URL(window.location.href);
      url.searchParams.set("detached", mode);
      const width = Math.min(640, Math.max(400, Math.round(window.screen.availWidth * 0.28)));
      const height = Math.min(960, Math.max(640, Math.round(window.screen.availHeight * 0.85)));
      const left = Math.max(0, Math.round((window.screen.availWidth - width) / 2));
      const top = Math.max(0, Math.round((window.screen.availHeight - height) / 2));
      const popup = window.open(
        url.toString(),
        `logostable-${mode}`,
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`,
      );
      if (!popup) {
        setStatusError(
          lang === "tr"
            ? "Tarayıcı yeni pencere açılmasını engelledi. Açılır pencerelere izin verin."
            : "Browser blocked opening a new window. Please allow popups.",
        );
        return;
      }
      popup.focus();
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
    moveLeft: dict["dock.move_left"],
    moveRight: dict["dock.move_right"],
    switchToEnglish: dict["dock.switch_to_english"],
    switchToTurkish: dict["dock.switch_to_turkish"],
    notePlaceholder: dict["dock.note_placeholder"],
    addNote: dict["dock.add_note"],
    noNotes: dict["dock.no_notes"],
    noZotero: dict["dock.no_zotero"],
    addBooks: dict["library.add_books"],
    addArticles: dict["library.add_articles"],
    emptyBooks: dict["library.empty_books"],
    emptyArticles: dict["library.empty_articles"],
    removeItem: dict["library.remove"],
    editItem: dict["library.edit"],
    superTitle: dict["library.super_title"],
    bookTitle: dict["library.title"],
    subtitle: dict["library.subtitle"],
    author: dict["library.author"],
    publisher: dict["library.publisher"],
    changeCover: dict["library.change_cover"],
    save: dict["library.save"],
    cancel: dict["library.cancel"],
    zoteroSearchPlaceholder: dict["zotero.search_placeholder"],
    addToDesk: dict["zotero.add_to_desk"],
    addedToDesk: dict["zotero.added"],
    attachPdf: dict["zotero.attach_pdf"],
    openSettings: dict["topbar.settings"],
    page: dict["notes.page"],
    kindNote: dict["notes.kind_note"],
    kindQuote: dict["notes.kind_quote"],
    kindQuoteNote: dict["notes.kind_quote_note"],
    filterAll: dict["notes.filter_all"],
    filterQuotes: dict["notes.filter_quotes"],
    filterNotes: dict["notes.filter_notes"],
    editNote: dict["notes.edit"],
    deleteNote: dict["notes.delete"],
    commentPlaceholder: dict["notes.comment_placeholder"],
    loadZotero: dict["dock.load_zotero"],
    importPackage: dict["dock.import_package"],
    exportLinked: dict["dock.export_linked"],
    exportPackaged: dict["dock.export_packaged"],
    scratchpadPen: dict["scratchpad.pen"],
    scratchpadEraser: dict["scratchpad.eraser"],
    scratchpadUndo: dict["scratchpad.undo"],
    scratchpadClear: dict["scratchpad.clear"],
    scratchpadEmptyHint: dict["scratchpad.empty_hint"],
    scratchpadAllEmpty: dict["scratchpad.all_empty"],
    scratchpadFreehand: dict["scratchpad.freehand"],
    scratchpadFrames: dict["scratchpad.frames"],
    frameRect: dict["frames.rect"],
    frameOval: dict["frames.oval"],
    frameBgColor: dict["frames.bg_color"],
    frameTextColor: dict["frames.text_color"],
    frameBold: dict["frames.bold"],
    frameItalic: dict["frames.italic"],
    frameCase: dict["frames.case"],
    frameEmptyHint: dict["frames.empty_hint"],
    framePlaceholder: dict["frames.placeholder"],
    tagsSearchPlaceholder: dict["tags.search_placeholder"],
    tagsNewPlaceholder: dict["tags.new_placeholder"],
    tagsAdd: dict["tags.add"],
    tagsNoColor: dict["tags.no_color"],
    tagsEmpty: dict["tags.empty"],
    tagsPostits: dict["tags.postits"],
    tagsNoResults: dict["tags.no_results"],
    tagsTryAllWorks: dict["tags.try_all_works"],
    scopeInWork: dict["scope.in_work"],
    scopeAllWorks: dict["scope.all_works"],
    postitPlaceholder: dict["postit.placeholder"],
    postitAdd: dict["postit.add"],
    postitEmpty: dict["postit.empty"],
    postitEdit: dict["postit.edit"],
    postitDelete: dict["postit.delete"],
    modes: {
      scratchpad: dict["mode.scratchpad"],
      notes: dict["mode.notes"],
      postit: dict["mode.postit"],
      books: dict["mode.books"],
      articles: dict["mode.articles"],
      tags: dict["mode.tags"],
      multimedia: dict["mode.multimedia"],
      calendar: dict["mode.calendar"],
      schedule: dict["mode.schedule"],
      tasks: dict["mode.tasks"],
    },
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
            postits={postits}
            panelScope={panelScope}
            highlightedNoteId={highlightedNoteId}
            highlightedPostitId={highlightedPostitId}
            tagDefs={tagDefs}
            scratchpadTags={scratchpadTags}
            scratchpadPage={currentPage}
            scratchpadSourceKey={pdfFileName ?? "document"}
            zoteroItems={zoteroItems}
            libraryItems={libraryItems}
            activeLibraryItemId={activeLibraryItemId}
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
            onChangePanelScope={setPanelScope}
            onAddNoteText={handleDockAddNote}
            onJumpToPage={setCurrentPage}
            onJumpToSourcePage={(
              sourceName,
              page,
              noteId,
              postitId,
              targetPanel,
            ) =>
              void handleJumpToSourcePage(
                sourceName,
                page,
                noteId,
                postitId,
                targetPanel,
              )
            }
            onAddPostit={handleAddPostit}
            onUpdatePostit={handleUpdatePostit}
            onDeletePostit={handleDeletePostit}
            onUpdateNote={handleUpdateNote}
            onSaveTagDef={handleSaveTagDef}
            onUpdateScratchpadTags={handleUpdateScratchpadTags}
            onDeleteNote={handleDeleteNote}
            onAddLibraryFiles={handleRequestAddLibrary}
            onOpenLibraryItem={(id) => void handleOpenLibraryItem(id)}
            onUpdateLibraryItem={handleUpdateLibraryItem}
            onDeleteLibraryItem={(id) => void handleDeleteLibraryItem(id)}
            onAddZoteroArticle={(item) => void handleAddZoteroArticle(item)}
            onAttachPdfToItem={handleRequestAttachPdf}
            onOpenSettings={() => setSettingsOpen(true)}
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
        deskName={deskName}
        spreadMode={workspace.spreadMode === "single" ? "single" : "double"}
        darkMode={workspace.theme === "dark"}
        locked={workspace.locked}
        zoom={pdfZoom}
        leftDrawerOpen={leftDrawerOpen && leftPresets.length > 0}
        rightDrawerOpen={drawerOpen && rightPresets.length > 0}
        version="0.1.0"
        labels={{
          saveDesk: dict["topbar.save_desk"],
          newDesk: dict["topbar.new_desk"],
          newDeskPlaceholder: dict["topbar.new_desk_placeholder"],
          create: dict["topbar.create"],
          addBook: dict["topbar.add_book"],
          addBookTitle: dict["topbar.add_book_title"],
          addArticle: dict["topbar.add_article"],
          addArticleTitle: dict["topbar.add_article_title"],
          importPackage: dict["dock.import_package"],
          exportLinked: dict["dock.export_linked"],
          exportPackaged: dict["dock.export_packaged"],
          menuFile: dict["menu.file"],
          menuInsert: dict["menu.insert"],
          menuView: dict["menu.view"],
          menuAbout: dict["menu.about"],
          menuPanels: dict["menu.panels"],
          menuLeftPanel: dict["menu.left_panel"],
          menuRightPanel: dict["menu.right_panel"],
          menuVersion: dict["menu.version"],
          zoom: dict["topbar.zoom"],
          zoomIn: dict["topbar.zoom_in"],
          zoomOut: dict["topbar.zoom_out"],
          zoomReset: dict["topbar.zoom_reset"],
          lock: dict["workspace.lock"],
          unlock: dict["workspace.unlock"],
          singlePage: dict["topbar.single_page"],
          doubleSpread: dict["topbar.double_spread"],
          lightTheme: dict["topbar.light_theme"],
          darkTheme: dict["topbar.dark_theme"],
          settings: dict["topbar.settings"],
        }}
        onSaveDesk={handleSaveDesk}
        onCreateDesk={handleCreateDesk}
        onImportPackage={() => void handleImportPackage()}
        onExport={(mode) => void handleExport(mode)}
        onAddBook={() => handleRequestAddLibrary("book")}
        onAddArticle={() => handleRequestAddLibrary("article")}
        onToggleLeftPanel={() => setLeftDrawerOpen((open) => !open)}
        onToggleRightPanel={() => setDrawerOpen((open) => !open)}
        onZoomIn={() =>
          setPdfZoom((current) => Math.min(3, Math.round((current + 0.25) * 100) / 100))
        }
        onZoomOut={() =>
          setPdfZoom((current) => Math.max(0.5, Math.round((current - 0.25) * 100) / 100))
        }
        onZoomReset={() => setPdfZoom(1)}
        onToggleSpread={() =>
          setWorkspace((previous) => ({
            ...previous,
            spreadMode:
              previous.spreadMode === "double" ? "single" : "double",
          }))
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
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-14 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900 shadow-lg dark:border-emerald-500/40 dark:bg-emerald-950/95 dark:text-emerald-100"
        >
          <CheckCircle2
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
          />
          <span>{statusMessage}</span>
        </div>
      )}
      {statusError && (
        <div role="alert" className="border-b border-red-500/30 bg-red-500/10 px-3 py-1 text-xs text-red-700 dark:text-red-300">
          {statusError}
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {workspace.panels.left.visible && (
          <>
            <RightDock
              side="left"
              presets={leftPresets}
              activeScreenId={leftScreenId}
              drawerOpen={leftDrawerOpen && leftPresets.length > 0}
              widthPx={workspace.panels.left.widthPx}
              locked={workspace.locked}
              notes={notes}
              postits={postits}
              panelScope={panelScope}
              highlightedNoteId={highlightedNoteId}
              highlightedPostitId={highlightedPostitId}
              tagDefs={tagDefs}
              scratchpadTags={scratchpadTags}
              scratchpadPage={
                workspace.spreadMode === "double"
                  ? currentPage <= 1
                    ? 1
                    : currentPage % 2 === 1
                      ? currentPage - 1
                      : currentPage
                  : currentPage
              }
              scratchpadSourceKey={pdfFileName ?? "document"}
              combinedNotesAndScratchpad={
                viewLayout === "single-panel" ||
                (viewLayout === "auto" && workspace.spreadMode === "single")
              }
              zoteroItems={zoteroItems}
              libraryItems={libraryItems}
              activeLibraryItemId={activeLibraryItemId}
              lang={lang}
              labels={{
                ...dockLabels,
                collapse: dict["dock.collapse_left"],
                expand: dict["dock.expand_left"],
              }}
              onSelectScreen={(preset) => {
                setLeftScreenId(preset.id);
                setLeftDrawerOpen(true);
              }}
              onToggleDrawer={() => setLeftDrawerOpen((open) => !open)}
              onMovePanelSide={handleMovePanelSide}
              onToggleLanguage={() =>
                setLang((current) => (current === "tr" ? "en" : "tr"))
              }
              onDetachMode={(mode) => void handleDetachMode(mode)}
              onChangePanelScope={setPanelScope}
              onAddNoteText={handleDockAddNote}
              onJumpToPage={setCurrentPage}
              onJumpToSourcePage={(
                sourceName,
                page,
                noteId,
                postitId,
                targetPanel,
              ) =>
                void handleJumpToSourcePage(
                  sourceName,
                  page,
                  noteId,
                  postitId,
                  targetPanel,
                )
              }
              onAddPostit={handleAddPostit}
              onEditPostitChange={setHighlightedPostitId}
              onUpdatePostit={handleUpdatePostit}
              onDeletePostit={handleDeletePostit}
              onEditNoteChange={setHighlightedNoteId}
              onUpdateNote={handleUpdateNote}
              onSaveTagDef={handleSaveTagDef}
              onUpdateScratchpadTags={handleUpdateScratchpadTags}
              onDeleteNote={handleDeleteNote}
              onAddLibraryFiles={handleRequestAddLibrary}
              onOpenLibraryItem={(id) => void handleOpenLibraryItem(id)}
              onUpdateLibraryItem={handleUpdateLibraryItem}
              onDeleteLibraryItem={(id) => void handleDeleteLibraryItem(id)}
              onAddZoteroArticle={(item) => void handleAddZoteroArticle(item)}
              onAttachPdfToItem={handleRequestAttachPdf}
              onOpenSettings={() => setSettingsOpen(true)}
              onLoadZotero={() => void handleLoadZotero()}
              onImportPackage={() => void handleImportPackage()}
              onExport={(mode) => void handleExport(mode)}
            />
            {leftDrawerOpen && leftPresets.length > 0 && (
              <div
                role="separator"
                aria-orientation="vertical"
                onMouseDown={(event) => startPanelResize("left", event.clientX)}
                className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-slate-300 dark:hover:bg-slate-700"
              />
            )}
          </>
        )}

        <div
          className="flex min-w-0 flex-1 flex-col overflow-hidden"
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
          }}
          onDrop={(event) => {
            event.preventDefault();
            const itemId = event.dataTransfer.getData(
              "application/x-logostable-item",
            );
            if (itemId) {
              void handleOpenLibraryItem(itemId);
              return;
            }
            const droppedFile = event.dataTransfer.files?.[0];
            if (droppedFile && droppedFile.name.toLowerCase().endsWith(".pdf")) {
              void handleSelectPdf(droppedFile);
            }
          }}
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 bg-slate-100 px-2 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              {openTabs.map((tab) => {
                const isActive = tab.id === activeTabId;
                return (
                  <div
                    key={tab.id}
                    className={`group flex max-w-48 shrink-0 items-center gap-1.5 rounded border px-2 py-1 transition-colors ${
                      isActive
                        ? "border-slate-300 bg-white font-medium text-slate-900 shadow-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        : "border-transparent bg-slate-200/60 text-slate-600 hover:bg-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleSelectPdfTab(tab.id)}
                      className="min-w-0 truncate text-left"
                      title={tab.fileName}
                    >
                      {tab.fileName.replace(/\.pdf$/i, "")}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleClosePdfTab(tab.id);
                      }}
                      className="shrink-0 rounded px-1 text-[11px] leading-none text-slate-400 hover:bg-slate-300/60 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-white"
                      title={dict["pdf.close_tab"]}
                      aria-label={dict["pdf.close_tab"]}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
              {pdfLoading && (
                <span role="status" className="shrink-0 px-2 text-slate-500">
                  {dict["pdf.loading"]}
                </span>
              )}
              {pdfFailed && (
                <span role="alert" className="shrink-0 px-2 text-red-700 dark:text-red-300">
                  {dict["pdf.file_load_error"]}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleOpenPdf()}
              disabled={pdfLoading}
              className="ml-auto shrink-0 rounded border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-200 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:hover:bg-slate-800"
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
            <input
              ref={libraryInputRef}
              type="file"
              multiple
              accept="application/pdf,.pdf"
              className="sr-only"
              disabled={pdfLoading}
              onChange={(event) => {
                const files = event.currentTarget.files;
                if (files && files.length > 0) {
                  void handleSelectLibraryFiles(
                    files,
                    pendingLibraryKindRef.current,
                  );
                }
                event.currentTarget.value = "";
              }}
            />
            <input
              ref={attachPdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              disabled={pdfLoading}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                const targetId = pendingAttachItemIdRef.current;
                pendingAttachItemIdRef.current = null;
                event.currentTarget.value = "";
                if (file && targetId) void handleAttachPdfFile(targetId, file);
              }}
            />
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
                sourceKey={pdfFileName ?? "document"}
                page={currentPage}
                spreadMode={
                  workspace.spreadMode === "single" ? "single" : "double"
                }
                zoom={pdfZoom}
                notes={notes}
                activeNoteId={highlightedNoteId}
                postits={
                  pdfFileName
                    ? postits.filter(
                        (p) => !p.sourceName || p.sourceName === pdfFileName,
                      )
                    : postits
                }
                activePostitId={highlightedPostitId}
                onHoverNote={setHighlightedNoteId}
                onOpenNote={handleOpenNoteFromPdf}
                onHoverPostit={setHighlightedPostitId}
                onMoveNote={handleMoveNote}
                onMovePostit={handleMovePostit}
                onOpenPostit={handleOpenPostitFromPdf}
                onAddPostitAt={(payload) =>
                  handleAddPostit({ ...payload, tags: [] })
                }
                onChangePage={setCurrentPage}
                onDualSaveNote={handleDualSaveNote}
                onDownloadAnnotatedPdf={
                  !isTauriRuntime() ? () => void handleDownloadAnnotatedPdf() : undefined
                }
                labels={{
                  leftPage: dict["pdf.left_page"],
                  rightPage: dict["pdf.right_page"],
                  leftShort: dict["pdf.left_short"],
                  rightShort: dict["pdf.right_short"],
                  pagePrefix: dict["pdf.page_prefix"],
                  previousPage: dict["pdf.previous_page"],
                  nextPage: dict["pdf.next_page"],
                  loading: dict["pdf.loading"],
                  renderError: dict["pdf.render_error"],
                  notePlaceholder: dict["pdf.note_placeholder"],
                  commentPlaceholder: dict["notes.comment_placeholder"],
                  kindNote: dict["notes.kind_note"],
                  kindQuote: dict["notes.kind_quote"],
                  saveQuote: dict["pdf.save_quote"],
                  quotePlusNote: dict["pdf.quote_plus_note"],
                  saveNote: dict["pdf.save_note"],
                  saving: dict["pdf.saving"],
                  saveError: dict["pdf.save_error"],
                  memoryOnly:
                    isTauriRuntime() && pdfPath
                      ? dict["pdf.disk_saved"]
                      : dict["pdf.memory_only"],
                  toolCursor: dict["pdf.tool_cursor"],
                  toolUnderline: dict["pdf.tool_underline"],
                  toolStrike: dict["pdf.tool_strike"],
                  toolHighlight: dict["pdf.tool_highlight"],
                  toolPen: dict["pdf.tool_pen"],
                  toolEraser: dict["scratchpad.eraser"],
                  toolPin: dict["pdf.tool_pin"],
                  toolUndo: dict["pdf.tool_undo"],
                  toolPostit: dict["mode.postit"],
                  postitPlaceholder: dict["postit.placeholder"],
                  postitAdd: dict["postit.add"],
                  saveToDisk: dict["pdf.save_to_disk"],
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
          <>
            {drawerOpen && (
              <div
                role="separator"
                aria-orientation="vertical"
                onMouseDown={(event) => startPanelResize("right", event.clientX)}
                className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-slate-300 dark:hover:bg-slate-700"
              />
            )}
              <RightDock
              side="right"
              presets={rightPresets}
              activeScreenId={workspace.activeScreenId}
              drawerOpen={drawerOpen && rightPresets.length > 0}
              widthPx={workspace.panels.right.widthPx}
              locked={workspace.locked}
              notes={notes}
              postits={postits}
              panelScope={panelScope}
              highlightedNoteId={highlightedNoteId}
              highlightedPostitId={highlightedPostitId}
              tagDefs={tagDefs}
              scratchpadTags={scratchpadTags}
              scratchpadPage={
                workspace.spreadMode === "double"
                  ? currentPage <= 1
                    ? 1
                    : currentPage % 2 === 1
                      ? currentPage
                      : currentPage + 1
                  : currentPage
              }
              scratchpadSourceKey={pdfFileName ?? "document"}
              combinedNotesAndScratchpad={
                viewLayout === "single-panel" ||
                (viewLayout === "auto" && workspace.spreadMode === "single")
              }
              zoteroItems={zoteroItems}
              libraryItems={libraryItems}
              activeLibraryItemId={activeLibraryItemId}
              lang={lang}
              labels={dockLabels}
              onSelectScreen={(preset) => {
                setScreen(preset.id);
                setDrawerOpen(true);
              }}
              onToggleDrawer={() => setDrawerOpen((open) => !open)}
              onMovePanelSide={handleMovePanelSide}
              onToggleLanguage={() =>
                setLang((current) => (current === "tr" ? "en" : "tr"))
              }
              onDetachMode={(mode) => void handleDetachMode(mode)}
              onChangePanelScope={setPanelScope}
              onAddNoteText={handleDockAddNote}
              onJumpToPage={setCurrentPage}
              onJumpToSourcePage={(
                sourceName,
                page,
                noteId,
                postitId,
                targetPanel,
              ) =>
                void handleJumpToSourcePage(
                  sourceName,
                  page,
                  noteId,
                  postitId,
                  targetPanel,
                )
              }
              onAddPostit={handleAddPostit}
              onEditPostitChange={setHighlightedPostitId}
              onUpdatePostit={handleUpdatePostit}
              onDeletePostit={handleDeletePostit}
              onEditNoteChange={setHighlightedNoteId}
            onUpdateNote={handleUpdateNote}
            onUpdateScratchpadTags={handleUpdateScratchpadTags}
            onDeleteNote={handleDeleteNote}
            onAddLibraryFiles={handleRequestAddLibrary}
            onOpenLibraryItem={(id) => void handleOpenLibraryItem(id)}
            onUpdateLibraryItem={handleUpdateLibraryItem}
            onDeleteLibraryItem={(id) => void handleDeleteLibraryItem(id)}
            onAddZoteroArticle={(item) => void handleAddZoteroArticle(item)}
            onAttachPdfToItem={handleRequestAttachPdf}
            onOpenSettings={() => setSettingsOpen(true)}
            onLoadZotero={() => void handleLoadZotero()}
            onImportPackage={() => void handleImportPackage()}
            onExport={(mode) => void handleExport(mode)}
          />
          </>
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
      <SettingsModal
        open={settingsOpen}
        lang={lang}
        catalogUrl={catalogUrl}
        zoteroCount={zoteroItems.length}
        pdfFolderCount={pdfFolderCount}
        pdfFolderName={pdfFolderName}
        pdfFolderFeedback={pdfFolderFeedback}
        libraryCount={libraryItems.length}
        viewLayout={viewLayout}
        isTauri={isTauriRuntime()}
        labels={{
          title: dict["settings.title"],
          close: dict["settings.close"],
          tabGeneral: dict["settings.tab_general"],
          tabAppearance: dict["settings.tab_appearance"],
          tabLanguage: dict["menu.language"],
          languageTitle: dict["menu.language"],
          viewLayoutTitle: dict["settings.view_layout_title"],
          layoutSingle: dict["settings.layout_single"],
          layoutSeparate: dict["settings.layout_separate"],
          layoutAuto: dict["settings.layout_auto"],
          zoteroSection: dict["settings.zotero_section"],
          zoteroHint: dict["settings.zotero_hint"],
          importZoteroJson: dict["settings.import_zotero_json"],
          loadZoteroSqlite: dict["settings.load_zotero_sqlite"],
          zoteroLoadedCount: dict["settings.zotero_loaded_count"],
          pdfFolderSection: dict["settings.pdf_folder_section"],
          pdfFolderHint: dict["settings.pdf_folder_hint"],
          selectPdfFolder: dict["settings.select_pdf_folder"],
          pdfFolderCount: dict["settings.pdf_folder_count"],
          catalogUrlLabel: dict["settings.catalog_url_label"],
          catalogUrlPlaceholder: dict["settings.catalog_url_placeholder"],
          fetchCatalog: dict["settings.fetch_catalog"],
          fetching: dict["settings.fetching"],
          saveUrl: dict["settings.save_url"],
          backupSection: dict["settings.backup_section"],
          exportLibraryJson: dict["settings.export_library_json"],
        }}
        onClose={() => setSettingsOpen(false)}
        onChangeLang={setLang}
        onChangeViewLayout={(nextLayout) => {
          setViewLayout(nextLayout);
          try {
            window.localStorage.setItem(VIEW_LAYOUT_STORAGE_KEY, nextLayout);
          } catch {
            // Ignore storage errors.
          }
        }}
        onImportZoteroJsonFile={handleImportZoteroJsonFile}
        onSelectPdfFolder={handleSelectPdfFolder}
        onLoadZoteroSqlite={() => void handleLoadZotero()}
        onSaveCatalogUrl={(url) => {
          setCatalogUrl(url);
          saveCatalogUrl(url);
        }}
        onFetchCatalogUrl={handleFetchCatalogUrl}
        onExportLibraryJson={handleExportLibraryJson}
      />
    </div>
  );
}

export default App;
