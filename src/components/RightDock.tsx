import { useState } from "react";
import type { ScreenPreset, RightPanelMode } from "../presets/screen-presets";
import type { ZoteroItem } from "../lib/tauriDesk";

export interface DeskNoteItem {
  id: string;
  page: number;
  text: string;
  tags: string[];
}

interface RightDockProps {
  presets: ScreenPreset[];
  activeScreenId: number;
  drawerOpen: boolean;
  widthPx: number;
  locked: boolean;
  notes: DeskNoteItem[];
  zoteroItems: ZoteroItem[];
  detachedMode?: RightPanelMode | null;
  lang: "tr" | "en";
  labels: {
    detach: string;
    collapse: string;
    expand: string;
    switchToEnglish: string;
    switchToTurkish: string;
    notePlaceholder: string;
    addNote: string;
    noNotes: string;
    noZotero: string;
    page: string;
    loadZotero: string;
    importPackage: string;
    exportLinked: string;
    exportPackaged: string;
  };
  onSelectScreen: (preset: ScreenPreset) => void;
  onToggleDrawer: () => void;
  onToggleLanguage: () => void;
  onDetachMode: (mode: RightPanelMode) => void;
  onAddNoteText: (text: string) => Promise<boolean>;
  onLoadZotero: () => void;
  onImportPackage: () => void;
  onExport: (mode: "linked" | "packaged") => void;
}

const modeGlyphs: Record<RightPanelMode, string> = {
  scratchpad: "S",
  notes: "N",
  postit: "P",
  books: "B",
  articles: "A",
  tags: "#",
  multimedia: "M",
  calendar: "C",
  schedule: "T",
  tasks: "✓",
};

export function RightDock({
  presets,
  activeScreenId,
  drawerOpen,
  widthPx,
  locked,
  notes,
  zoteroItems,
  detachedMode = null,
  lang,
  labels,
  onSelectScreen,
  onToggleDrawer,
  onToggleLanguage,
  onDetachMode,
  onAddNoteText,
  onLoadZotero,
  onImportPackage,
  onExport,
}: RightDockProps) {
  const [draft, setDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const activePreset =
    presets.find((preset) => preset.id === activeScreenId) ?? presets[0];
  if (!activePreset) return null;

  const activeMode = detachedMode ?? activePreset.rightPanel;
  const visiblePresets = detachedMode
    ? presets.filter((preset) => preset.rightPanel === detachedMode)
    : presets;
  const showsNotes =
    activeMode === "scratchpad" ||
    activeMode === "notes" ||
    activeMode === "postit";
  const showsZotero = activeMode === "books" || activeMode === "articles";

  return (
    <aside
      style={
        detachedMode
          ? undefined
          : { width: drawerOpen ? widthPx : 44 }
      }
      className="flex min-h-0 shrink-0 overflow-hidden border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
    >
      <nav
        aria-label="Right dock modes"
        className="flex w-10 shrink-0 flex-col items-center gap-1 border-r border-slate-200 py-2 dark:border-slate-800"
      >
        {!detachedMode && (
          <button
            type="button"
            onClick={onToggleDrawer}
            className="mb-1 rounded px-2 py-1 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={drawerOpen ? labels.collapse : labels.expand}
            title={drawerOpen ? labels.collapse : labels.expand}
          >
            {drawerOpen ? "›" : "‹"}
          </button>
        )}
        {visiblePresets.map((preset) => {
          const active = detachedMode
            ? preset.rightPanel === detachedMode
            : preset.id === activePreset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectScreen(preset)}
              disabled={Boolean(detachedMode) || locked}
              aria-label={preset.rightPanel}
              aria-pressed={active}
              title={preset.rightPanel}
              className={`h-7 w-7 rounded text-[11px] font-semibold disabled:cursor-not-allowed ${
                active
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {modeGlyphs[preset.rightPanel]}
            </button>
          );
        })}
      </nav>

      {(drawerOpen || detachedMode) && (
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden p-3">
          <header className="mb-3 flex items-center justify-between gap-2">
            <h2 className="min-w-0 truncate text-xs font-semibold uppercase tracking-wider text-slate-500">
              {activeMode}
            </h2>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onToggleLanguage}
                className="rounded border border-slate-300 px-1.5 py-1 text-[10px] dark:border-slate-700"
                aria-label={lang === "tr" ? labels.switchToEnglish : labels.switchToTurkish}
              >
                {lang.toUpperCase()}
              </button>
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

          <div className="min-h-0 flex-1 overflow-y-auto">
            {showsNotes &&
              (notes.length === 0 ? (
                <p className="text-xs text-slate-500">{labels.noNotes}</p>
              ) : (
                <div className="space-y-2">
                  {notes.map((note) => (
                    <article
                      key={note.id}
                      className="rounded border border-slate-200 p-2 text-xs dark:border-slate-800"
                    >
                      <div className="mb-1 text-[10px] text-slate-500">
                        {labels.page} {note.page}
                      </div>
                      <p className="whitespace-pre-wrap">{note.text}</p>
                    </article>
                  ))}
                </div>
              ))}

            {showsZotero &&
              (zoteroItems.length === 0 ? (
                <p className="text-xs text-slate-500">{labels.noZotero}</p>
              ) : (
                <div className="space-y-2">
                  {zoteroItems.map((item) => (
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
              ))}
          </div>

          <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            {showsNotes && (
              <form
                className="space-y-2"
                onSubmit={async (event) => {
                  event.preventDefault();
                  const text = draft.trim();
                  if (!text || savingNote) return;
                  setSavingNote(true);
                  try {
                    if (await onAddNoteText(text)) setDraft("");
                  } finally {
                    setSavingNote(false);
                  }
                }}
              >
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={labels.notePlaceholder}
                  className="min-h-16 w-full resize-y rounded border border-slate-300 bg-transparent p-2 text-xs dark:border-slate-700"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || savingNote}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs disabled:opacity-50 dark:border-slate-700"
                >
                  {labels.addNote}
                </button>
              </form>
            )}
            {!detachedMode && (
              <>
                {showsZotero && (
                  <button
                    type="button"
                    onClick={onLoadZotero}
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700"
                  >
                    {labels.loadZotero}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onImportPackage}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700"
                >
                  {labels.importPackage}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onExport("linked")}
                    className="rounded border border-slate-300 px-2 py-1 text-[11px] dark:border-slate-700"
                  >
                    {labels.exportLinked}
                  </button>
                  <button
                    type="button"
                    onClick={() => onExport("packaged")}
                    className="rounded border border-slate-300 px-2 py-1 text-[11px] dark:border-slate-700"
                  >
                    {labels.exportPackaged}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
