import { useEffect, useRef, useState } from "react";
import {
  BadgeInfo,
  BookOpen,
  Check,
  Columns2,
  Eye,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Info,
  Languages,
  Link2,
  Lock,
  Moon,
  Package,
  PanelLeft,
  PanelRight,
  PlusCircle,
  RectangleVertical,
  Save,
  Search,
  Settings,
  Sun,
  Unlock,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

type TopMenuKey = "file" | "insert" | "view" | "about" | null;

interface TopBarProps {
  deskName: string;
  spreadMode: "single" | "double";
  darkMode: boolean;
  locked: boolean;
  zoom: number;
  lang: "tr" | "en";
  leftDrawerOpen: boolean;
  rightDrawerOpen: boolean;
  version?: string;
  labels: {
    saveDesk: string;
    newDesk: string;
    newDeskPlaceholder: string;
    create: string;
    addBook: string;
    addBookTitle: string;
    addArticle: string;
    addArticleTitle: string;
    importPackage: string;
    exportLinked: string;
    exportPackaged: string;
    menuFile: string;
    menuInsert: string;
    menuView: string;
    menuAbout: string;
    menuPanels: string;
    menuLeftPanel: string;
    menuRightPanel: string;
    menuLanguage: string;
    menuVersion: string;
    zoom: string;
    zoomIn: string;
    zoomOut: string;
    zoomReset: string;
    lock: string;
    unlock: string;
    singlePage: string;
    doubleSpread: string;
    lightTheme: string;
    darkTheme: string;
    settings: string;
  };
  onSaveDesk: () => void;
  onCreateDesk: (name: string) => void;
  onImportPackage: () => void;
  onExport: (mode: "linked" | "packaged") => void;
  onAddBook: () => void;
  onAddArticle: () => void;
  onToggleLeftPanel: () => void;
  onToggleRightPanel: () => void;
  onToggleLanguage: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onToggleSpread: () => void;
  onToggleTheme: () => void;
  onToggleLock: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  deskName,
  spreadMode,
  darkMode,
  locked,
  zoom,
  lang,
  leftDrawerOpen,
  rightDrawerOpen,
  version = "0.1.0",
  labels,
  onSaveDesk,
  onCreateDesk,
  onImportPackage,
  onExport,
  onAddBook,
  onAddArticle,
  onToggleLeftPanel,
  onToggleRightPanel,
  onToggleLanguage,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onToggleSpread,
  onToggleTheme,
  onToggleLock,
  onOpenSettings,
}: TopBarProps) {
  const [openMenu, setOpenMenu] = useState<TopMenuKey>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [newDeskFormOpen, setNewDeskFormOpen] = useState(false);
  const [newDeskName, setNewDeskName] = useState("");
  const menuBarRef = useRef<HTMLDivElement | null>(null);
  const zoomMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!zoomOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        zoomMenuRef.current &&
        !zoomMenuRef.current.contains(event.target as Node)
      ) {
        setZoomOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setZoomOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [zoomOpen]);

  useEffect(() => {
    if (!openMenu) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        menuBarRef.current &&
        !menuBarRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
        setNewDeskFormOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setNewDeskFormOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [openMenu]);

  const menuBtnClass = (active: boolean) =>
    `flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors ${
      active
        ? "bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-white"
        : "text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
    }`;

  const menuItemClass =
    "flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white";

  return (
    <header className="flex h-11 shrink-0 items-center justify-between border-b border-slate-300/70 bg-slate-100 px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <div ref={menuBarRef} className="flex min-w-0 items-center gap-1">
        <span className="truncate font-semibold tracking-tight">
          {deskName}
        </span>
        <span
          aria-hidden="true"
          className="mx-1.5 h-4 w-px bg-slate-300 dark:bg-slate-700"
        />

        {/* Dosya */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpenMenu((prev) => (prev === "file" ? null : "file"));
              setNewDeskFormOpen(false);
            }}
            aria-expanded={openMenu === "file"}
            className={menuBtnClass(openMenu === "file")}
          >
            <Folder aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{labels.menuFile}</span>
          </button>
          {openMenu === "file" && (
            <div className="absolute left-0 top-full z-40 mt-1 w-60 rounded-md border border-slate-300 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => {
                  onSaveDesk();
                  setOpenMenu(null);
                }}
                className={menuItemClass}
              >
                <Save aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.saveDesk}</span>
              </button>
              <button
                type="button"
                onClick={() => setNewDeskFormOpen((prev) => !prev)}
                className={menuItemClass}
              >
                <FolderPlus aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.newDesk}</span>
              </button>
              {newDeskFormOpen && (
                <form
                  className="mx-1 my-1 flex items-center gap-1 rounded border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const trimmed = newDeskName.trim();
                    if (!trimmed) return;
                    onCreateDesk(trimmed);
                    setNewDeskName("");
                    setNewDeskFormOpen(false);
                    setOpenMenu(null);
                  }}
                >
                  <input
                    type="text"
                    autoFocus
                    value={newDeskName}
                    onChange={(e) => setNewDeskName(e.target.value)}
                    placeholder={labels.newDeskPlaceholder}
                    className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={!newDeskName.trim()}
                    className="shrink-0 rounded bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900"
                  >
                    {labels.create}
                  </button>
                </form>
              )}

              <div className="mx-2 my-1 border-t border-slate-200 dark:border-slate-700" />

              <button
                type="button"
                onClick={() => {
                  onImportPackage();
                  setOpenMenu(null);
                }}
                className={menuItemClass}
              >
                <FolderOpen aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.importPackage}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onExport("linked");
                  setOpenMenu(null);
                }}
                className={menuItemClass}
              >
                <Link2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.exportLinked}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onExport("packaged");
                  setOpenMenu(null);
                }}
                className={menuItemClass}
              >
                <Package aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.exportPackaged}</span>
              </button>
            </div>
          )}
        </div>

        {/* Ekle */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu((prev) => (prev === "insert" ? null : "insert"))
            }
            aria-expanded={openMenu === "insert"}
            className={menuBtnClass(openMenu === "insert")}
          >
            <PlusCircle aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{labels.menuInsert}</span>
          </button>
          {openMenu === "insert" && (
            <div className="absolute left-0 top-full z-40 mt-1 w-48 rounded-md border border-slate-300 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => {
                  onAddBook();
                  setOpenMenu(null);
                }}
                className={menuItemClass}
              >
                <BookOpen aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.addBookTitle}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddArticle();
                  setOpenMenu(null);
                }}
                className={menuItemClass}
              >
                <FileText aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.addArticleTitle}</span>
              </button>
            </div>
          )}
        </div>

        {/* Görünüm */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu((prev) => (prev === "view" ? null : "view"))
            }
            aria-expanded={openMenu === "view"}
            className={menuBtnClass(openMenu === "view")}
          >
            <Eye aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{labels.menuView}</span>
          </button>
          {openMenu === "view" && (
            <div className="absolute left-0 top-full z-40 mt-1 w-56 rounded-md border border-slate-300 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {labels.menuPanels}
              </div>
              <button
                type="button"
                onClick={onToggleLeftPanel}
                className={menuItemClass}
              >
                <PanelLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span className="flex-1">{labels.menuLeftPanel}</span>
                {leftDrawerOpen && (
                  <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600" />
                )}
              </button>
              <button
                type="button"
                onClick={onToggleRightPanel}
                className={menuItemClass}
              >
                <PanelRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span className="flex-1">{labels.menuRightPanel}</span>
                {rightDrawerOpen && (
                  <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600" />
                )}
              </button>
              <div className="mx-2 my-1 border-t border-slate-200 dark:border-slate-700" />
              <button
                type="button"
                onClick={() => {
                  onToggleLanguage();
                  setOpenMenu(null);
                }}
                className={menuItemClass}
              >
                <Languages aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span className="flex-1">{labels.menuLanguage}</span>
                <span className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold dark:border-slate-600">
                  {lang === "tr" ? "TR → EN" : "EN → TR"}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Hakkında */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu((prev) => (prev === "about" ? null : "about"))
            }
            aria-expanded={openMenu === "about"}
            className={menuBtnClass(openMenu === "about")}
          >
            <Info aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{labels.menuAbout}</span>
          </button>
          {openMenu === "about" && (
            <div className="absolute left-0 top-full z-40 mt-1 w-52 rounded-md border border-slate-300 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-2">
                  <BadgeInfo aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span>{labels.menuVersion}</span>
                </span>
                <span className="font-mono text-[11px] font-semibold">
                  v{version}
                </span>
              </div>
              <div className="mx-2 my-1 border-t border-slate-200 dark:border-slate-700" />
              <button
                type="button"
                onClick={() => {
                  onOpenSettings();
                  setOpenMenu(null);
                }}
                className={menuItemClass}
              >
                <Settings aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.settings}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sağ ikon araç çubuğu */}
      <div className="flex items-center gap-1.5">
        <div ref={zoomMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setZoomOpen((open) => !open)}
            className="flex items-center gap-1 rounded border border-slate-300 p-1.5 hover:bg-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
            title={labels.zoom}
            aria-label={labels.zoom}
            aria-expanded={zoomOpen}
          >
            <Search aria-hidden="true" className="h-3.5 w-3.5" />
          </button>

          {zoomOpen && (
            <div className="absolute right-0 top-full z-30 mt-1 flex items-center gap-1 rounded border border-slate-300 bg-white p-1 shadow-md dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={onZoomOut}
                disabled={zoom <= 0.5}
                className="rounded p-1 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800"
                title={labels.zoomOut}
                aria-label={labels.zoomOut}
              >
                <ZoomOut aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onZoomReset}
                className="min-w-11 rounded px-1.5 py-0.5 text-center text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                title={labels.zoomReset}
                aria-label={labels.zoomReset}
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={onZoomIn}
                disabled={zoom >= 3}
                className="rounded p-1 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800"
                title={labels.zoomIn}
                aria-label={labels.zoomIn}
              >
                <ZoomIn aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleSpread}
          className="rounded border border-slate-300 p-1.5 hover:bg-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
          title={
            spreadMode === "double" ? labels.singlePage : labels.doubleSpread
          }
          aria-label={
            spreadMode === "double" ? labels.singlePage : labels.doubleSpread
          }
        >
          {spreadMode === "double" ? (
            <RectangleVertical aria-hidden="true" className="h-3.5 w-3.5" />
          ) : (
            <Columns2 aria-hidden="true" className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleLock}
          className="rounded border border-slate-300 p-1.5 hover:bg-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
          title={locked ? labels.unlock : labels.lock}
          aria-label={locked ? labels.unlock : labels.lock}
          aria-pressed={locked}
        >
          {locked ? (
            <Lock aria-hidden="true" className="h-3.5 w-3.5" />
          ) : (
            <Unlock aria-hidden="true" className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="rounded border border-slate-300 p-1.5 hover:bg-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
          title={darkMode ? labels.lightTheme : labels.darkTheme}
          aria-label={darkMode ? labels.lightTheme : labels.darkTheme}
        >
          {darkMode ? (
            <Sun aria-hidden="true" className="h-3.5 w-3.5" />
          ) : (
            <Moon aria-hidden="true" className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="rounded border border-slate-300 p-1.5 hover:bg-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
          title={labels.settings}
          aria-label={labels.settings}
        >
          <Settings aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
