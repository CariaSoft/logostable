import { useEffect, useState } from "react";
import { Check, Languages, LayoutGrid, Sliders, X } from "lucide-react";

export type NotesScratchpadLayout =
  | "single-panel"
  | "separate-panels"
  | "auto";

export type AppLanguage = "tr" | "en" | "zh_CN";

const LANGUAGE_OPTIONS: { code: AppLanguage; nativeName: string }[] = (
  [
    { code: "en", nativeName: "English" },
    { code: "tr", nativeName: "Türkçe" },
    { code: "zh_CN", nativeName: "中国人" },
  ] satisfies { code: AppLanguage; nativeName: string }[]
).sort((a, b) => a.nativeName.localeCompare(b.nativeName, "en"));

interface SettingsModalProps {
  open: boolean;
  lang: AppLanguage;
  catalogUrl: string;
  zoteroCount: number;
  pdfFolderCount: number;
  pdfFolderName: string | null;
  pdfFolderFeedback: string | null;
  libraryCount: number;
  viewLayout: NotesScratchpadLayout;
  isTauri: boolean;
  labels: {
    title: string;
    close: string;
    tabGeneral: string;
    tabAppearance: string;
    tabLanguage: string;
    languageTitle: string;
    viewLayoutTitle: string;
    layoutSingle: string;
    layoutSeparate: string;
    layoutAuto: string;
    zoteroSection: string;
    zoteroHint: string;
    importZoteroJson: string;
    loadZoteroSqlite: string;
    zoteroLoadedCount: string;
    pdfFolderSection: string;
    pdfFolderHint: string;
    selectPdfFolder: string;
    pdfFolderCount: string;
    catalogUrlLabel: string;
    catalogUrlPlaceholder: string;
    fetchCatalog: string;
    fetching: string;
    saveUrl: string;
    backupSection: string;
    exportLibraryJson: string;
  };
  onClose: () => void;
  onChangeLang: (lang: AppLanguage) => void;
  onChangeViewLayout: (layout: NotesScratchpadLayout) => void;
  onImportZoteroJsonFile: (file: File) => Promise<void>;
  onSelectPdfFolder: (files: File[]) => Promise<void>;
  onLoadZoteroSqlite: () => void;
  onSaveCatalogUrl: (url: string) => void;
  onFetchCatalogUrl: (url: string) => Promise<void>;
  onExportLibraryJson: () => void;
}

export function SettingsModal({
  open,
  lang,
  catalogUrl,
  zoteroCount,
  pdfFolderCount,
  pdfFolderName,
  pdfFolderFeedback,
  libraryCount,
  viewLayout,
  isTauri,
  labels,
  onClose,
  onChangeLang,
  onChangeViewLayout,
  onImportZoteroJsonFile,
  onSelectPdfFolder,
  onLoadZoteroSqlite,
  onSaveCatalogUrl,
  onFetchCatalogUrl,
  onExportLibraryJson,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<
    "general" | "appearance" | "language"
  >("general");
  const [urlDraft, setUrlDraft] = useState(catalogUrl);
  const [fetching, setFetching] = useState(false);
  const [indexingFolder, setIndexingFolder] = useState(false);

  useEffect(() => {
    setUrlDraft(catalogUrl);
  }, [catalogUrl, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={labels.title}
        className="flex h-[78vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-300 bg-white text-xs text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-semibold">{labels.title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={labels.close}
            title={labels.close}
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <nav className="flex w-48 shrink-0 flex-col gap-1 border-r border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/40">
            <button
              type="button"
              onClick={() => setActiveTab("general")}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-left font-medium transition-colors ${
                activeTab === "general"
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>{labels.tabGeneral}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("appearance")}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-left font-medium transition-colors ${
                activeTab === "appearance"
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>{labels.tabAppearance}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("language")}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-left font-medium transition-colors ${
                activeTab === "language"
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              <span>{labels.tabLanguage}</span>
            </button>
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {activeTab === "language" ? (
              <div className="space-y-4">
                <section className="space-y-2.5">
                  <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                    {labels.languageTitle}
                  </h3>
                  <div className="space-y-2">
                    {LANGUAGE_OPTIONS.map((option) => {
                      const active = lang === option.code;
                      return (
                        <button
                          key={option.code}
                          type="button"
                          onClick={() => onChangeLang(option.code)}
                          className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                            active
                              ? "border-slate-900 bg-slate-100 text-slate-900 dark:border-slate-100 dark:bg-slate-800 dark:text-white"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <span>{option.nativeName}</span>
                          {active && (
                            <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            ) : activeTab === "general" ? (
              <div className="space-y-5">
                <section className="space-y-2">
                  <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                    {labels.zoteroSection}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {labels.zoteroHint}
                  </p>
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {labels.zoteroLoadedCount.replace(
                      "{count}",
                      String(zoteroCount),
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <label className="cursor-pointer rounded bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200">
                      {labels.importZoteroJson}
                      <input
                        type="file"
                        accept=".json,application/json"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) void onImportZoteroJsonFile(file);
                        }}
                      />
                    </label>
                    {isTauri && (
                      <button
                        type="button"
                        onClick={onLoadZoteroSqlite}
                        className="rounded border border-slate-300 px-3 py-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        {labels.loadZoteroSqlite}
                      </button>
                    )}
                  </div>
                </section>

                <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                    {labels.pdfFolderSection}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {labels.pdfFolderHint}
                  </p>
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {labels.pdfFolderCount.replace(
                      "{count}",
                      String(pdfFolderCount),
                    )}
                  </p>
                  <label className="inline-block cursor-pointer rounded bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200">
                    {indexingFolder ? "..." : labels.selectPdfFolder}
                    <input
                      type="file"
                      multiple
                      webkitdirectory=""
                      className="sr-only"
                      disabled={indexingFolder}
                      onChange={(e) => {
                        const files = e.target.files
                          ? Array.from(e.target.files)
                          : [];
                        e.target.value = "";
                        if (files.length === 0) return;
                        setIndexingFolder(true);
                        void onSelectPdfFolder(files).finally(() =>
                          setIndexingFolder(false),
                        );
                      }}
                    />
                  </label>
                  {pdfFolderName && (
                    <p className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {pdfFolderName}
                    </p>
                  )}
                  {pdfFolderFeedback && (
                    <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      {pdfFolderFeedback}
                    </p>
                  )}
                </section>

                <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <label className="block font-semibold text-slate-700 dark:text-slate-200">
                    {labels.catalogUrlLabel}
                  </label>
                  <input
                    type="url"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    placeholder={labels.catalogUrlPlaceholder}
                    className="w-full rounded border border-slate-300 bg-transparent px-2.5 py-1.5 dark:border-slate-700"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onSaveCatalogUrl(urlDraft)}
                      className="rounded border border-slate-300 px-3 py-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      {labels.saveUrl}
                    </button>
                    <button
                      type="button"
                      disabled={!urlDraft.trim() || fetching}
                      onClick={async () => {
                        setFetching(true);
                        try {
                          onSaveCatalogUrl(urlDraft);
                          await onFetchCatalogUrl(urlDraft.trim());
                        } finally {
                          setFetching(false);
                        }
                      }}
                      className="rounded bg-slate-900 px-3 py-1 font-medium text-white disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900"
                    >
                      {fetching ? labels.fetching : labels.fetchCatalog}
                    </button>
                  </div>
                </section>

                <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                    {labels.backupSection}
                  </h3>
                  <button
                    type="button"
                    disabled={libraryCount === 0}
                    onClick={onExportLibraryJson}
                    className="rounded border border-slate-300 px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    {labels.exportLibraryJson.replace(
                      "{count}",
                      String(libraryCount),
                    )}
                  </button>
                </section>
              </div>
            ) : (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {labels.viewLayoutTitle}
                </h3>
                <div className="space-y-2.5">
                  {(
                    [
                      ["single-panel", labels.layoutSingle],
                      ["separate-panels", labels.layoutSeparate],
                      ["auto", labels.layoutAuto],
                    ] as const
                  ).map(([value, label]) => (
                    <label
                      key={value}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors ${
                        viewLayout === value
                          ? "border-slate-900 bg-slate-50 dark:border-slate-100 dark:bg-slate-800/60"
                          : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/30"
                      }`}
                    >
                      <input
                        type="radio"
                        name="view-layout"
                        checked={viewLayout === value}
                        onChange={() => onChangeViewLayout(value)}
                        className="mt-0.5"
                      />
                      <span className="leading-relaxed">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
