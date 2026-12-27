import { useState } from "react";
import {
  ArrowLeftToLine,
  ArrowRightToLine,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckSquare,
  Film,
  NotebookPen,
  PanelLeft,
  PanelRight,
  PenLine,
  Pencil,
  ScrollText,
  StickyNote,
  Tag,
} from "lucide-react";
import type { ScreenPreset, RightPanelMode } from "../presets/screen-presets";
import type { ZoteroItem } from "../lib/tauriDesk";
import type {
  LibraryItemKind,
  LibraryItemMeta,
} from "../lib/browserPdfStorage";
import {
  NoteCardList,
  type DeskNoteItem,
  type DeskNoteKind,
} from "./NoteCardList";
import {
  ScratchpadAllWorksGallery,
  ScratchpadCanvas,
} from "./ScratchpadCanvas";
import { TagsPanel, type DeskTagDef } from "./TagsPanel";
import {
  PostitPanel,
  type DeskPostitColor,
  type DeskPostitItem,
} from "./PostitPanel";

export type { DeskNoteItem, DeskNoteKind, DeskPostitColor, DeskPostitItem };
export type PanelScope = "work" | "all";

interface RightDockProps {
  side?: "left" | "right";
  presets: ScreenPreset[];
  activeScreenId: number;
  drawerOpen: boolean;
  widthPx: number;
  locked: boolean;
  notes: DeskNoteItem[];
  postits?: DeskPostitItem[];
  panelScope?: PanelScope;
  highlightedNoteId?: string | null;
  highlightedPostitId?: string | null;
  tagDefs?: DeskTagDef[];
  scratchpadTags?: Record<string, string[]>;
  scratchpadPage?: number;
  scratchpadSourceKey?: string;
  combinedNotesAndScratchpad?: boolean;
  zoteroItems: ZoteroItem[];
  libraryItems: LibraryItemMeta[];
  activeLibraryItemId: string | null;
  detachedMode?: RightPanelMode | null;
  lang: "tr" | "en" | "zh_CN";
  labels: {
    detach: string;
    collapse: string;
    expand: string;
    moveLeft: string;
    moveRight: string;
    switchToEnglish: string;
    switchToTurkish: string;
    notePlaceholder: string;
    addNote: string;
    noNotes: string;
    noZotero: string;
    addBooks: string;
    addArticles: string;
    emptyBooks: string;
    emptyArticles: string;
    removeItem: string;
    editItem: string;
    superTitle: string;
    bookTitle: string;
    subtitle: string;
    author: string;
    publisher: string;
    changeCover: string;
    save: string;
    cancel: string;
    zoteroSearchPlaceholder: string;
    addToDesk: string;
    addedToDesk: string;
    attachPdf: string;
    openSettings: string;
    page: string;
    kindNote: string;
    kindQuote: string;
    kindQuoteNote: string;
    filterAll: string;
    filterQuotes: string;
    filterNotes: string;
    editNote: string;
    deleteNote: string;
    commentPlaceholder: string;
    loadZotero: string;
    importPackage: string;
    exportLinked: string;
    exportPackaged: string;
    scratchpadPen: string;
    scratchpadEraser: string;
    scratchpadUndo: string;
    scratchpadClear: string;
    scratchpadEmptyHint: string;
    scratchpadAllEmpty: string;
    scratchpadFreehand?: string;
    scratchpadFrames?: string;
    frameRect?: string;
    frameOval?: string;
    frameBgColor?: string;
    frameTextColor?: string;
    frameBold?: string;
    frameItalic?: string;
    frameCase?: string;
    frameEmptyHint?: string;
    framePlaceholder?: string;
    tagsSearchPlaceholder: string;
    tagsNewPlaceholder: string;
    tagsAdd: string;
    tagsNoColor: string;
    tagsEmpty: string;
    tagsPostits: string;
    tagsNoResults: string;
    tagsTryAllWorks: string;
    scopeInWork: string;
    scopeAllWorks: string;
    postitPlaceholder: string;
    postitAdd: string;
    postitEmpty: string;
    postitEdit: string;
    postitDelete: string;
    modes: Record<RightPanelMode, string>;
  };
  onSelectScreen: (preset: ScreenPreset) => void;
  onToggleDrawer: () => void;
  onMovePanelSide?: (mode: RightPanelMode, targetSide: "left" | "right") => void;
  onToggleLanguage: () => void;
  onDetachMode: (mode: RightPanelMode) => void;
  onChangePanelScope?: (scope: PanelScope) => void;
  onAddNoteText: (text: string) => Promise<boolean>;
  onJumpToPage?: (page: number) => void;
  onJumpToSourcePage?: (
    sourceName: string | undefined,
    page: number,
    noteId?: string,
    postitId?: string,
    targetPanel?: "notes" | "postit" | "scratchpad",
  ) => void;
  onAddPostit?: (payload: {
    text: string;
    color: DeskPostitColor;
    tags: string[];
  }) => void;
  onEditPostitChange?: (id: string | null) => void;
  onUpdatePostit?: (
    id: string,
    patch: {
      text: string;
      color: DeskPostitColor;
      page: number;
      anchorXRatio?: number;
      anchorYRatio?: number;
      tags: string[];
    },
  ) => void;
  onDeletePostit?: (id: string) => void;
  onEditNoteChange?: (id: string | null) => void;
  onUpdateNote: (
    id: string,
    patch: {
      page: number;
      text: string;
      kind: DeskNoteKind;
      quoteText?: string;
      tags?: string[];
    },
  ) => void;
  onSaveTagDef?: (tag: DeskTagDef) => void;
  onUpdateScratchpadTags?: (key: string, tags: string[]) => void;
  onDeleteNote: (id: string) => void;
  onAddLibraryFiles: (kind: LibraryItemKind) => void;
  onOpenLibraryItem: (id: string) => void;
  onUpdateLibraryItem: (
    id: string,
    patch: Partial<LibraryItemMeta>,
  ) => Promise<void>;
  onDeleteLibraryItem: (id: string) => void;
  onAddZoteroArticle: (item: ZoteroItem) => void;
  onAttachPdfToItem: (id: string) => void;
  onOpenSettings: () => void;
  onLoadZotero: () => void;
  onImportPackage: () => void;
  onExport: (mode: "linked" | "packaged") => void;
}

const modeIcons: Record<
  RightPanelMode,
  { Icon: typeof PenLine; colorClass: string }
> = {
  scratchpad: { Icon: PenLine, colorClass: "text-blue-600 dark:text-blue-400" },
  notes: { Icon: NotebookPen, colorClass: "text-sky-600 dark:text-sky-400" },
  postit: { Icon: StickyNote, colorClass: "text-amber-500 dark:text-amber-400" },
  books: { Icon: BookOpen, colorClass: "text-teal-600 dark:text-teal-400" },
  articles: { Icon: ScrollText, colorClass: "text-cyan-600 dark:text-cyan-400" },
  tags: { Icon: Tag, colorClass: "text-orange-500 dark:text-orange-400" },
  multimedia: { Icon: Film, colorClass: "text-emerald-600 dark:text-emerald-400" },
  calendar: { Icon: Calendar, colorClass: "text-rose-500 dark:text-rose-400" },
  schedule: { Icon: CalendarClock, colorClass: "text-violet-600 dark:text-violet-400" },
  tasks: { Icon: CheckSquare, colorClass: "text-indigo-600 dark:text-indigo-400" },
};

export function RightDock({
  side = "right",
  presets,
  activeScreenId,
  drawerOpen,
  widthPx,
  locked: _locked,
  notes,
  postits = [],
  panelScope = "work",
  highlightedNoteId = null,
  highlightedPostitId = null,
  tagDefs = [],
  scratchpadTags = {},
  scratchpadPage = 1,
  scratchpadSourceKey = "document",
  combinedNotesAndScratchpad = false,
  zoteroItems,
  libraryItems,
  activeLibraryItemId,
  detachedMode = null,
  lang,
  labels,
  onSelectScreen,
  onToggleDrawer,
  onMovePanelSide,
  onToggleLanguage: _onToggleLanguage,
  onDetachMode,
  onChangePanelScope,
  onAddNoteText: _onAddNoteText,
  onJumpToPage,
  onJumpToSourcePage,
  onAddPostit,
  onEditPostitChange,
  onUpdatePostit,
  onDeletePostit,
  onEditNoteChange,
  onUpdateNote,
  onSaveTagDef,
  onUpdateScratchpadTags,
  onDeleteNote,
  onAddLibraryFiles,
  onOpenLibraryItem,
  onUpdateLibraryItem,
  onDeleteLibraryItem,
  onAddZoteroArticle,
  onAttachPdfToItem,
  onOpenSettings,
  onLoadZotero,
  onImportPackage: _onImportPackage,
  onExport: _onExport,
}: RightDockProps) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    superTitle: "",
    title: "",
    subtitle: "",
    author: "",
    publisher: "",
    coverDataUrl: "",
    coverAspect: 2 / 3,
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [zoteroQuery, setZoteroQuery] = useState("");
  const activePreset =
    presets.find((preset) => preset.id === activeScreenId) ?? presets[0];

  const activeMode = detachedMode ?? activePreset?.rightPanel ?? null;
  const visiblePresets = detachedMode
    ? presets.filter((preset) => preset.rightPanel === detachedMode)
    : presets;
  const isDrawerVisible = Boolean(activeMode) && (drawerOpen || Boolean(detachedMode));
  const showsScratchpad =
    activeMode === "scratchpad" ||
    (combinedNotesAndScratchpad && activeMode === "notes");
  const showsNotes =
    activeMode === "notes" ||
    (combinedNotesAndScratchpad && activeMode === "scratchpad");
  const showsPostit = activeMode === "postit";
  const showsZotero = activeMode === "books" || activeMode === "articles";
  const scopedScratchpadTags =
    panelScope === "all" || scratchpadSourceKey === "document"
      ? scratchpadTags
      : Object.fromEntries(
          Object.entries(scratchpadTags).filter(([key]) =>
            key.startsWith(`${scratchpadSourceKey}::`),
          ),
        );
  const currentScratchpadKey = `${scratchpadSourceKey}::${scratchpadPage}`;
  const supportsScope =
    activeMode === "scratchpad" ||
    activeMode === "notes" ||
    activeMode === "tags" ||
    activeMode === "postit";

  const scopedNotes =
    panelScope === "all" || scratchpadSourceKey === "document"
      ? notes
      : notes.filter(
          (note) => !note.sourceName || note.sourceName === scratchpadSourceKey,
        );
  const scopedPostits =
    panelScope === "all" || scratchpadSourceKey === "document"
      ? postits
      : postits.filter(
          (item) => !item.sourceName || item.sourceName === scratchpadSourceKey,
        );

  return (
    <aside
      style={
        detachedMode
          ? undefined
          : { width: isDrawerVisible ? widthPx : 44 }
      }
      className={`flex min-h-0 overflow-hidden bg-white dark:bg-slate-950 ${
        detachedMode ? "w-full flex-1" : "shrink-0"
      } ${
        side === "left"
          ? "flex-row-reverse border-r border-slate-200 dark:border-slate-800"
          : "border-l border-slate-200 dark:border-slate-800"
      }`}
    >
      {isDrawerVisible && activeMode && (
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden p-3">
          <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <h2 className="min-w-0 truncate text-xs font-semibold tracking-wider text-slate-500">
                {labels.modes[activeMode].toLocaleUpperCase(lang.replace("_", "-"))}
              </h2>
              {supportsScope && onChangePanelScope && (
                <div className="inline-flex items-center rounded border border-slate-200 bg-slate-50 p-0.5 text-[10px] dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => onChangePanelScope("work")}
                    aria-pressed={panelScope === "work"}
                    className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                      panelScope === "work"
                        ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    }`}
                  >
                    {labels.scopeInWork}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangePanelScope("all")}
                    aria-pressed={panelScope === "all"}
                    className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                      panelScope === "all"
                        ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    }`}
                  >
                    {labels.scopeAllWorks}
                  </button>
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!detachedMode && onMovePanelSide && (
                <button
                  type="button"
                  onClick={() =>
                    onMovePanelSide(
                      activeMode,
                      side === "right" ? "left" : "right",
                    )
                  }
                  className="rounded border border-slate-300 p-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  title={side === "right" ? labels.moveLeft : labels.moveRight}
                  aria-label={side === "right" ? labels.moveLeft : labels.moveRight}
                >
                  {side === "right" ? (
                    <ArrowLeftToLine className="h-3 w-3" />
                  ) : (
                    <ArrowRightToLine className="h-3 w-3" />
                  )}
                </button>
              )}
              {!detachedMode && (
                <button
                  type="button"
                  onClick={() => onDetachMode(activeMode)}
                  className="rounded border border-slate-300 px-2 py-1 text-[11px] hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  title={labels.detach}
                  aria-label={labels.detach}
                >
                  ↗
                </button>
              )}
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            {showsScratchpad && (
              <div className={showsNotes ? "h-64 shrink-0" : "min-h-0 flex-1"}>
                {panelScope === "all" && activeMode === "scratchpad" ? (
                  <ScratchpadAllWorksGallery
                    pageLabel={labels.page}
                    emptyLabel={labels.scratchpadAllEmpty}
                    onSelectEntry={(sourceKey, page) => {
                      onJumpToSourcePage?.(
                        sourceKey === "document" ? undefined : sourceKey,
                        page,
                      );
                    }}
                  />
                ) : (
                  <ScratchpadCanvas
                    side={side}
                    storageKey={`logostable.scratchpad.v1::${scratchpadSourceKey}::${scratchpadPage}`}
                    pageLabel={`${labels.page} ${scratchpadPage}`}
                    tags={scratchpadTags[currentScratchpadKey] ?? []}
                    onChangeTags={
                      onUpdateScratchpadTags
                        ? (nextTags) =>
                            onUpdateScratchpadTags(currentScratchpadKey, nextTags)
                        : undefined
                    }
                    labels={{
                      pen: labels.scratchpadPen,
                      eraser: labels.scratchpadEraser,
                      undo: labels.scratchpadUndo,
                      clear: labels.scratchpadClear,
                      emptyHint: labels.scratchpadEmptyHint,
                      freehand: labels.scratchpadFreehand,
                      frames: labels.scratchpadFrames,
                      frameRect: labels.frameRect,
                      frameOval: labels.frameOval,
                      frameBgColor: labels.frameBgColor,
                      frameTextColor: labels.frameTextColor,
                      frameBold: labels.frameBold,
                      frameItalic: labels.frameItalic,
                      frameCase: labels.frameCase,
                      frameEmptyHint: labels.frameEmptyHint,
                      framePlaceholder: labels.framePlaceholder,
                    }}
                  />
                )}
              </div>
            )}
            {showsNotes && (
              <NoteCardList
                notes={scopedNotes}
                highlightedNoteId={highlightedNoteId}
                availableTags={tagDefs}
                labels={{
                  empty: labels.noNotes,
                  page: labels.page,
                  kindNote: labels.kindNote,
                  kindQuote: labels.kindQuote,
                  kindQuoteNote: labels.kindQuoteNote,
                  filterAll: labels.filterAll,
                  filterQuotes: labels.filterQuotes,
                  filterNotes: labels.filterNotes,
                  edit: labels.editNote,
                  delete: labels.deleteNote,
                  save: labels.save,
                  cancel: labels.cancel,
                  commentPlaceholder: labels.commentPlaceholder,
                }}
                onJumpToPage={onJumpToPage}
                onJumpToSourcePage={onJumpToSourcePage}
                onEditChange={onEditNoteChange}
                onUpdateNote={onUpdateNote}
                onDeleteNote={onDeleteNote}
              />
            )}

            {showsPostit && (
              <PostitPanel
                postits={scopedPostits}
                highlightedPostitId={highlightedPostitId}
                availableTags={tagDefs}
                showSourceName={panelScope === "all"}
                labels={{
                  placeholder: labels.postitPlaceholder,
                  add: labels.postitAdd,
                  empty: labels.postitEmpty,
                  page: labels.page,
                  edit: labels.postitEdit,
                  delete: labels.postitDelete,
                  save: labels.save,
                  cancel: labels.cancel,
                }}
                onAddPostit={(payload) => onAddPostit?.(payload)}
                onEditChange={onEditPostitChange}
                onUpdatePostit={(id, patch) => onUpdatePostit?.(id, patch)}
                onDeletePostit={(id) => onDeletePostit?.(id)}
                onJumpToSourcePage={(sourceName, page) =>
                  onJumpToSourcePage
                    ? onJumpToSourcePage(sourceName, page)
                    : onJumpToPage?.(page)
                }
              />
            )}

            {activeMode === "tags" && (
              <TagsPanel
                side={side}
                notes={scopedNotes}
                postits={scopedPostits}
                tagDefs={tagDefs}
                scratchpadTags={scopedScratchpadTags}
                showSourceName={panelScope === "all"}
                labels={{
                  quotes: labels.filterQuotes,
                  notes: labels.filterNotes,
                  postits: labels.tagsPostits,
                  scratchpad: labels.modes.scratchpad,
                  searchPlaceholder: labels.tagsSearchPlaceholder,
                  newTagPlaceholder: labels.tagsNewPlaceholder,
                  addTag: labels.tagsAdd,
                  noColor: labels.tagsNoColor,
                  emptyTags: labels.tagsEmpty,
                  noResults: labels.tagsNoResults,
                  tryAllWorks: labels.tagsTryAllWorks,
                  page: labels.page,
                }}
                onSaveTagDef={(tag) => onSaveTagDef?.(tag)}
                onJumpToPage={onJumpToPage}
                onJumpToSourcePage={onJumpToSourcePage}
                onSwitchToAllWorks={
                  onChangePanelScope
                    ? () => onChangePanelScope("all")
                    : undefined
                }
              />
            )}

            {showsZotero && (() => {
              const kind: LibraryItemKind =
                activeMode === "books" ? "book" : "article";
              const filteredLibrary = libraryItems.filter(
                (item) => item.kind === kind,
              );

              function startEditing(item: LibraryItemMeta) {
                setEditingItemId(item.id);
                setEditForm({
                  superTitle: item.superTitle ?? "",
                  title: item.title,
                  subtitle: item.subtitle ?? "",
                  author: item.author ?? "",
                  publisher: item.publisher ?? "",
                  coverDataUrl: item.coverDataUrl ?? "",
                  coverAspect: item.coverAspect ?? 2 / 3,
                });
              }

              async function handleCoverFileChange(file: File) {
                const dataUrl = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(String(reader.result ?? ""));
                  reader.onerror = () =>
                    reject(reader.error ?? new Error("Failed to read cover."));
                  reader.readAsDataURL(file);
                });
                const aspect = await new Promise<number>((resolve) => {
                  const img = new Image();
                  img.onload = () =>
                    resolve(
                      img.naturalHeight > 0
                        ? img.naturalWidth / img.naturalHeight
                        : 2 / 3,
                    );
                  img.onerror = () => resolve(2 / 3);
                  img.src = dataUrl;
                });
                setEditForm((prev) => ({
                  ...prev,
                  coverDataUrl: dataUrl,
                  coverAspect: aspect,
                }));
              }

              return (
                <div className="space-y-3">
                  {editingItemId && kind === "book" && (
                    <form
                      className="space-y-2 rounded border border-slate-300 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      onSubmit={async (event) => {
                        event.preventDefault();
                        if (!editForm.title.trim() || savingEdit) return;
                        setSavingEdit(true);
                        try {
                          await onUpdateLibraryItem(editingItemId, {
                            superTitle: editForm.superTitle.trim() || undefined,
                            title: editForm.title.trim(),
                            subtitle: editForm.subtitle.trim() || undefined,
                            author: editForm.author.trim() || undefined,
                            publisher: editForm.publisher.trim() || undefined,
                            coverDataUrl: editForm.coverDataUrl || undefined,
                            coverAspect: editForm.coverAspect,
                          });
                          setEditingItemId(null);
                        } finally {
                          setSavingEdit(false);
                        }
                      }}
                    >
                      <input
                        type="text"
                        value={editForm.superTitle}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, superTitle: e.target.value }))
                        }
                        placeholder={labels.superTitle}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        required
                        value={editForm.title}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, title: e.target.value }))
                        }
                        placeholder={labels.bookTitle}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-medium dark:border-slate-700 dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        value={editForm.subtitle}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, subtitle: e.target.value }))
                        }
                        placeholder={labels.subtitle}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        value={editForm.author}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, author: e.target.value }))
                        }
                        placeholder={labels.author}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        value={editForm.publisher}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, publisher: e.target.value }))
                        }
                        placeholder={labels.publisher}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                      />
                      <label className="block cursor-pointer rounded border border-dashed border-slate-300 px-2 py-1 text-center text-[11px] text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                        {labels.changeCover}
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (file) void handleCoverFileChange(file);
                          }}
                        />
                      </label>
                      <div className="flex gap-1.5">
                        <button
                          type="submit"
                          disabled={savingEdit || !editForm.title.trim()}
                          className="flex-1 rounded bg-slate-900 px-2 py-1 font-medium text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
                        >
                          {labels.save}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingItemId(null)}
                          className="rounded border border-slate-300 px-2 py-1 dark:border-slate-700"
                        >
                          {labels.cancel}
                        </button>
                      </div>
                    </form>
                  )}

                  {filteredLibrary.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {kind === "book"
                        ? labels.emptyBooks
                        : labels.emptyArticles}
                    </p>
                  ) : kind === "book" ? (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(108px,1fr))] items-end gap-2.5">
                      {filteredLibrary.map((item) => {
                        const isActive = item.id === activeLibraryItemId;
                        return (
                          <div
                            key={item.id}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                "application/x-logostable-item",
                                item.id,
                              );
                              e.dataTransfer.effectAllowed = "copy";
                            }}
                            className="group relative flex flex-col"
                          >
                            <button
                              type="button"
                              onClick={() => onOpenLibraryItem(item.id)}
                              style={{
                                aspectRatio: item.coverAspect
                                  ? String(item.coverAspect)
                                  : "2 / 3",
                              }}
                              className={`relative w-full overflow-hidden rounded border bg-slate-100 shadow-sm transition-transform group-hover:scale-[1.02] dark:bg-slate-900 ${
                                isActive
                                  ? "border-slate-900 ring-2 ring-slate-900/30 dark:border-slate-100 dark:ring-slate-100/30"
                                  : "border-slate-300 dark:border-slate-700"
                              }`}
                            >
                              {item.coverDataUrl ? (
                                <img
                                  src={item.coverDataUrl}
                                  alt={item.title}
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center p-1.5 text-center text-[10px] font-medium leading-tight text-slate-600 dark:text-slate-300">
                                  <span className="line-clamp-4">
                                    {item.title}
                                  </span>
                                </div>
                              )}
                            </button>

                            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center rounded border border-slate-700 bg-slate-900/95 p-2.5 text-center text-[11px] leading-snug text-slate-100 opacity-0 shadow-lg transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                              <div className="absolute right-1 top-1 flex gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    startEditing(item);
                                  }}
                                  className="rounded bg-white/10 p-1 text-slate-300 hover:bg-white/20 hover:text-white"
                                  title={labels.editItem}
                                  aria-label={labels.editItem}
                                >
                                  <Pencil className="h-2.5 w-2.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteLibraryItem(item.id);
                                  }}
                                  className="rounded bg-white/10 px-1.5 py-0.5 leading-none text-slate-300 hover:bg-red-500/80 hover:text-white"
                                  title={labels.removeItem}
                                  aria-label={labels.removeItem}
                                >
                                  ×
                                </button>
                              </div>
                              <div
                                onClick={() => onOpenLibraryItem(item.id)}
                                className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 px-1 pt-2"
                              >
                                <p className="line-clamp-3 font-bold text-white">
                                  {item.title}
                                </p>
                                {item.subtitle && (
                                  <p className="line-clamp-2 text-[10px] text-slate-300">
                                    {item.subtitle}
                                  </p>
                                )}
                                {item.superTitle && (
                                  <p className="line-clamp-1 text-[10px] text-slate-400">
                                    {item.superTitle}
                                  </p>
                                )}
                                {item.author && (
                                  <p className="line-clamp-2 text-[11px] text-slate-200">
                                    {item.author}
                                  </p>
                                )}
                                {item.publisher && (
                                  <p className="line-clamp-1 text-[9px] text-slate-400">
                                    {item.publisher}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2">
                      {filteredLibrary.map((item) => {
                        const isActive = item.id === activeLibraryItemId;
                        const hasPdf = item.sizeBytes > 0;
                        return (
                          <div
                            key={item.id}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                "application/x-logostable-item",
                                item.id,
                              );
                              e.dataTransfer.effectAllowed = "copy";
                            }}
                            className={`group relative flex min-h-32 flex-col items-center justify-center rounded border p-2.5 text-center text-[11px] leading-snug transition-colors ${
                              isActive
                                ? "border-slate-900 bg-slate-900 text-white ring-2 ring-slate-900/30 dark:border-slate-100 dark:bg-slate-800 dark:ring-slate-100/30"
                                : "border-slate-700 bg-slate-900/90 text-slate-100 hover:bg-slate-900 dark:border-slate-700 dark:bg-slate-900"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onDeleteLibraryItem(item.id)}
                              className="absolute right-1 top-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] leading-none text-slate-300 opacity-0 transition-opacity hover:bg-red-500/80 hover:text-white group-hover:opacity-100"
                              title={labels.removeItem}
                              aria-label={labels.removeItem}
                            >
                              ×
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                hasPdf
                                  ? onOpenLibraryItem(item.id)
                                  : onAttachPdfToItem(item.id)
                              }
                              className="flex w-full flex-1 flex-col items-center justify-center gap-1.5 px-1 pt-2 text-center"
                              title={item.fileName || item.title}
                            >
                              <p className="line-clamp-3 font-bold text-white">
                                {item.title}
                              </p>
                              {item.author && (
                                <p className="line-clamp-2 text-[10px] text-slate-300">
                                  {item.author}
                                </p>
                              )}
                              {item.subtitle && (
                                <p className="line-clamp-1 text-[9px] text-slate-400">
                                  {item.subtitle}
                                </p>
                              )}
                            </button>
                            {!hasPdf && (
                              <button
                                type="button"
                                onClick={() => onAttachPdfToItem(item.id)}
                                className="mt-1.5 rounded border border-slate-600 px-2 py-0.5 text-[9px] text-slate-300 hover:bg-slate-800"
                              >
                                {labels.attachPdf}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {activeMode === "articles" && zoteroItems.length > 0 && (
                    <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <input
                        type="search"
                        value={zoteroQuery}
                        onChange={(e) => setZoteroQuery(e.target.value)}
                        placeholder={labels.zoteroSearchPlaceholder}
                        className="w-full rounded border border-slate-300 bg-transparent px-2 py-1 text-xs dark:border-slate-700"
                      />
                      <div className="space-y-1.5">
                        {zoteroItems
                          .filter((item) => {
                            const q = zoteroQuery.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              item.title.toLowerCase().includes(q) ||
                              item.creators.toLowerCase().includes(q) ||
                              (item.year ?? "").includes(q)
                            );
                          })
                          .slice(0, 200)
                          .map((item) => {
                            const alreadyOnDesk = filteredLibrary.some(
                              (entry) =>
                                entry.title.toLowerCase() ===
                                item.title.toLowerCase(),
                            );
                            return (
                              <article
                                key={item.key || item.item_id}
                                className="flex items-start justify-between gap-2 rounded border border-slate-200 p-2 text-xs dark:border-slate-800"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="line-clamp-2 font-semibold">
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 truncate text-[10px] text-slate-500">
                                    {item.creators}
                                    {item.year ? ` · ${item.year}` : ""}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={alreadyOnDesk}
                                  onClick={() => onAddZoteroArticle(item)}
                                  className="shrink-0 rounded border border-slate-300 px-2 py-1 text-[10px] font-medium hover:bg-slate-100 disabled:opacity-45 dark:border-slate-700 dark:hover:bg-slate-800"
                                >
                                  {alreadyOnDesk
                                    ? labels.addedToDesk
                                    : labels.addToDesk}
                                </button>
                              </article>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {activeMode === "books" && zoteroItems.length > 0 && (
                    <div className="space-y-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                      {zoteroItems.slice(0, 20).map((item) => (
                        <article
                          key={item.item_id}
                          className="rounded border border-slate-200 p-2 text-xs dark:border-slate-800"
                        >
                          <p className="font-medium">{item.title}</p>
                          <p className="mt-1 text-[10px] text-slate-500">
                            {item.creators}
                            {item.year ? ` · ${item.year}` : ""}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {!detachedMode && showsZotero && (
            <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() =>
                  onAddLibraryFiles(
                    activeMode === "books" ? "book" : "article",
                  )
                }
                className="w-full rounded bg-slate-900 px-2 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
              >
                {activeMode === "books" ? labels.addBooks : labels.addArticles}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="rounded border border-slate-300 px-2 py-1 text-[11px] dark:border-slate-700"
                >
                  {labels.openSettings}
                </button>
                <button
                  type="button"
                  onClick={onLoadZotero}
                  className="rounded border border-slate-300 px-2 py-1 text-[11px] dark:border-slate-700"
                >
                  {labels.loadZotero}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <nav
        aria-label={side === "left" ? "Left dock modes" : "Right dock modes"}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("application/x-logostable-panel")) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
          }
        }}
        onDrop={(event) => {
          const movedMode = event.dataTransfer.getData(
            "application/x-logostable-panel",
          ) as RightPanelMode | "";
          if (movedMode && onMovePanelSide) {
            event.preventDefault();
            onMovePanelSide(movedMode, side);
          }
        }}
        className={`flex w-11 shrink-0 flex-col items-center gap-1.5 bg-slate-50/70 py-2 dark:bg-slate-900/50 ${
          side === "left"
            ? "border-r border-slate-200 dark:border-slate-800"
            : "border-l border-slate-200 dark:border-slate-800"
        }`}
      >
        {!detachedMode && (
          <button
            type="button"
            onClick={onToggleDrawer}
            className="mb-1 flex h-8 w-8 items-center justify-center rounded text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={drawerOpen ? labels.collapse : labels.expand}
            title={drawerOpen ? labels.collapse : labels.expand}
          >
            {side === "left" ? (
              <PanelLeft aria-hidden="true" className="h-4 w-4" />
            ) : (
              <PanelRight aria-hidden="true" className="h-4 w-4" />
            )}
          </button>
        )}
        {!detachedMode && (
          <div className="mb-0.5 h-px w-6 bg-slate-200 dark:bg-slate-800" />
        )}
        {visiblePresets.map((preset) => {
          const active = detachedMode
            ? preset.rightPanel === detachedMode
            : activePreset && preset.id === activePreset.id && drawerOpen;
          const { Icon, colorClass } = modeIcons[preset.rightPanel];
          return (
            <button
              key={preset.id}
              type="button"
              draggable={!detachedMode && Boolean(onMovePanelSide)}
              onDragStart={(event) => {
                event.dataTransfer.setData(
                  "application/x-logostable-panel",
                  preset.rightPanel,
                );
                event.dataTransfer.effectAllowed = "move";
              }}
              onClick={() => {
                if (active && !detachedMode) {
                  onToggleDrawer();
                } else {
                  onSelectScreen(preset);
                }
              }}
              disabled={Boolean(detachedMode)}
              aria-label={labels.modes[preset.rightPanel]}
              aria-pressed={active}
              title={labels.modes[preset.rightPanel]}
              className={`flex h-8 w-8 items-center justify-center rounded transition-colors disabled:cursor-not-allowed ${
                active
                  ? "bg-slate-200/90 ring-1 ring-slate-300 dark:bg-slate-800 dark:ring-slate-700"
                  : "hover:bg-slate-200/60 dark:hover:bg-slate-800/70"
              }`}
            >
              <Icon aria-hidden="true" className={`h-4 w-4 ${colorClass}`} />
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
