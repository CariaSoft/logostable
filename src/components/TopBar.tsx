import {
  BookOpen,
  Columns2,
  FileText,
  Lock,
  Moon,
  RectangleVertical,
  Sun,
  Unlock,
} from "lucide-react";

interface TopBarProps {
  deskName: string;
  spreadMode: "single" | "double";
  darkMode: boolean;
  locked: boolean;
  labels: {
    addBook: string;
    addBookTitle: string;
    addArticle: string;
    addArticleTitle: string;
    lock: string;
    unlock: string;
    singlePage: string;
    doubleSpread: string;
    lightTheme: string;
    darkTheme: string;
  };
  onAddBook: () => void;
  onAddArticle: () => void;
  onToggleSpread: () => void;
  onToggleTheme: () => void;
  onToggleLock: () => void;
}

export function TopBar({
  deskName,
  spreadMode,
  darkMode,
  locked,
  labels,
  onAddBook,
  onAddArticle,
  onToggleSpread,
  onToggleTheme,
  onToggleLock,
}: TopBarProps) {
  const layoutActionTitle = locked ? labels.unlock : undefined;

  return (
    <header className="flex h-11 shrink-0 items-center justify-between border-b border-slate-300/70 bg-slate-100 px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <div className="flex items-center gap-2 font-semibold tracking-tight">
        <span>{deskName}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onAddBook}
          disabled={locked}
          className="flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          title={layoutActionTitle ?? labels.addBookTitle}
          aria-label={labels.addBookTitle}
        >
          <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
          <span>{labels.addBook}</span>
        </button>

        <button
          type="button"
          onClick={onAddArticle}
          disabled={locked}
          className="flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          title={layoutActionTitle ?? labels.addArticleTitle}
          aria-label={labels.addArticleTitle}
        >
          <FileText aria-hidden="true" className="h-3.5 w-3.5" />
          <span>{labels.addArticle}</span>
        </button>

        <button
          type="button"
          onClick={onToggleSpread}
          disabled={locked}
          className="rounded border border-slate-300 p-1.5 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          title={
            spreadMode === "double" ? labels.singlePage : labels.doubleSpread
          }
          aria-label={
            spreadMode === "double" ? labels.singlePage : labels.doubleSpread
          }
        >
          {spreadMode === "double" ? (
            <Columns2 aria-hidden="true" className="h-3.5 w-3.5" />
          ) : (
            <RectangleVertical aria-hidden="true" className="h-3.5 w-3.5" />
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
      </div>
    </header>
  );
}
