import { useState } from "react";
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Pin,
  PinOff,
} from "lucide-react";
import { computePageWindow } from "../lib/pageWindow";

interface BottomScrubberProps {
  currentPage: number;
  totalPages: number;
  spreadMode: "single" | "double";
  windowSize?: number;
  autoHideOnHover: boolean;
  locked: boolean;
  onSelectPage: (page: number) => void;
  onToggleAutoHide: () => void;
  labels: {
    firstPage: string;
    previousPage: string;
    nextPage: string;
    lastPage: string;
    scrubber: string;
    showScrubber: string;
    pinScrubber: string;
    autoHideScrubber: string;
    layoutLocked: string;
  };
}

export function BottomScrubber({
  currentPage,
  totalPages,
  spreadMode,
  windowSize = 11,
  autoHideOnHover,
  locked,
  onSelectPage,
  onToggleAutoHide,
  labels,
}: BottomScrubberProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const safeTotal = Number.isFinite(totalPages)
    ? Math.max(1, Math.floor(totalPages))
    : 1;
  const safeCurrentPage = Number.isFinite(currentPage)
    ? Math.max(1, Math.min(Math.floor(currentPage), safeTotal))
    : 1;
  const step = spreadMode === "double" ? 2 : 1;
  const isExpanded = !autoHideOnHover || hovered || focused;
  const { pages, showLeadingEllipsis, showTrailingEllipsis } = computePageWindow(
    safeCurrentPage,
    safeTotal,
    windowSize,
  );
  const isPageActive = (page: number) =>
    spreadMode === "double"
      ? page === safeCurrentPage || page === safeCurrentPage + 1
      : page === safeCurrentPage;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          setFocused(false);
        }
      }}
      className="relative z-20 shrink-0 border-t border-slate-200 bg-slate-100/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95"
    >
      {autoHideOnHover && (
        <button
          type="button"
          tabIndex={isExpanded ? -1 : 0}
          className={`flex w-full items-center justify-center transition-all ${
            isExpanded
              ? "pointer-events-none absolute inset-x-0 top-0 h-0 opacity-0"
              : "h-2.5 cursor-pointer"
          }`}
          aria-label={labels.showScrubber}
        >
          <span className="h-1 w-14 rounded-full bg-slate-400/70 dark:bg-slate-600" />
        </button>
      )}

      <footer
        aria-label={labels.scrubber}
        aria-hidden={!isExpanded}
        inert={!isExpanded}
        className={`flex items-center justify-between gap-2 px-3 transition-all duration-150 ${
          isExpanded
            ? "h-12 opacity-100"
            : "pointer-events-none h-0 overflow-hidden opacity-0"
        }`}
      >
        <div className="flex items-center gap-1 text-xs text-slate-500">
          <button
            type="button"
            disabled={safeCurrentPage <= 1}
            onClick={() => onSelectPage(1)}
            className="rounded p-1 hover:bg-slate-200 disabled:opacity-35 dark:hover:bg-slate-800"
            title={labels.firstPage}
            aria-label={labels.firstPage}
          >
            <ChevronFirst aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={safeCurrentPage <= 1}
            onClick={() => onSelectPage(Math.max(1, safeCurrentPage - step))}
            className="rounded p-1 hover:bg-slate-200 disabled:opacity-35 dark:hover:bg-slate-800"
            title={labels.previousPage}
            aria-label={labels.previousPage}
          >
            <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>

        <nav
          aria-label={labels.scrubber}
          className="flex items-center gap-1 overflow-x-auto text-xs"
        >
          {pages[0] > 1 && (
            <button
              type="button"
              onClick={() => onSelectPage(1)}
              className="rounded px-1.5 py-0.5 text-slate-600 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              1
            </button>
          )}
          {showLeadingEllipsis && (
            <span className="px-1 text-slate-400" aria-hidden="true">
              …
            </span>
          )}

          {pages.map((page) => (
            <button
              key={page}
              type="button"
              onClick={() => onSelectPage(page)}
              aria-current={isPageActive(page) ? "page" : undefined}
              className={`min-w-7 rounded px-1.5 py-0.5 tabular-nums transition-colors ${
                isPageActive(page)
                  ? "bg-slate-900 font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-700 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {page}
            </button>
          ))}

          {showTrailingEllipsis && (
            <span className="px-1 text-slate-400" aria-hidden="true">
              …
            </span>
          )}
          {pages[pages.length - 1] < safeTotal && (
            <button
              type="button"
              onClick={() => onSelectPage(safeTotal)}
              className="rounded px-1.5 py-0.5 text-slate-600 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              {safeTotal}
            </button>
          )}
        </nav>

        <div className="flex items-center gap-1 text-xs text-slate-500">
          <button
            type="button"
            disabled={
              safeCurrentPage + (spreadMode === "double" ? 1 : 0) >= safeTotal
            }
            onClick={() => onSelectPage(Math.min(safeTotal, safeCurrentPage + step))}
            className="rounded p-1 hover:bg-slate-200 disabled:opacity-35 dark:hover:bg-slate-800"
            title={labels.nextPage}
            aria-label={labels.nextPage}
          >
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={safeCurrentPage >= safeTotal}
            onClick={() => onSelectPage(safeTotal)}
            className="rounded p-1 hover:bg-slate-200 disabled:opacity-35 dark:hover:bg-slate-800"
            title={labels.lastPage}
            aria-label={labels.lastPage}
          >
            <ChevronLast aria-hidden="true" className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={locked}
            onClick={onToggleAutoHide}
            className="ml-1 rounded border border-slate-300 p-1 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
            title={
              locked
                ? labels.layoutLocked
                : autoHideOnHover
                  ? labels.pinScrubber
                  : labels.autoHideScrubber
            }
            aria-label={
              locked
                ? labels.layoutLocked
                : autoHideOnHover
                  ? labels.pinScrubber
                  : labels.autoHideScrubber
            }
            aria-pressed={!autoHideOnHover}
          >
            {autoHideOnHover ? (
              <PinOff aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <Pin aria-hidden="true" className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
