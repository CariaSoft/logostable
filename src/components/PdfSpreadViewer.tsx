import { useEffect, useRef, useState } from "react";
import {
  RenderingCancelledException,
  TextLayer,
  type PDFDocumentProxy,
  type RenderTask,
} from "pdfjs-dist";
import "pdfjs-dist/web/pdf_viewer.css";

interface PdfPageCanvasProps {
  doc: PDFDocumentProxy;
  pageNumber: number;
  label: string;
  pagePrefix: string;
  loadingLabel: string;
  errorLabel: string;
}

function PdfPageCanvas({
  doc,
  pageNumber,
  label,
  pagePrefix,
  loadingLabel,
  errorLabel,
}: PdfPageCanvasProps) {
  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"idle" | "rendering" | "error">("idle");

  useEffect(() => {
    let cancelled = false;
    let renderTask: RenderTask | null = null;
    let textLayer: TextLayer | null = null;

    async function renderPage() {
      if (pageNumber < 1 || pageNumber > doc.numPages) {
        setStatus("idle");
        return;
      }

      setStatus("rendering");
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;

        const pageContainer = pageContainerRef.current;
        const canvas = canvasRef.current;
        const textLayerContainer = textLayerRef.current;
        const context = canvas?.getContext("2d");
        if (!pageContainer || !canvas || !textLayerContainer || !context) {
          throw new Error("Could not initialize the PDF page canvas.");
        }

        const viewport = page.getViewport({ scale: 1.25 });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        pageContainer.style.width = `${viewport.width}px`;
        pageContainer.style.height = `${viewport.height}px`;
        textLayerContainer.style.width = `${viewport.width}px`;
        textLayerContainer.style.height = `${viewport.height}px`;
        textLayerContainer.style.setProperty(
          "--total-scale-factor",
          `${viewport.scale}`,
        );
        textLayerContainer.replaceChildren();

        renderTask = page.render({ canvas, canvasContext: context, viewport });
        const textContent = await page.getTextContent();
        if (cancelled) return;

        textLayer = new TextLayer({
          textContentSource: textContent,
          container: textLayerContainer,
          viewport,
        });
        await Promise.all([renderTask.promise, textLayer.render()]);
        if (!cancelled) setStatus("idle");
      } catch (error) {
        if (cancelled || error instanceof RenderingCancelledException) return;
        console.error(`Could not render PDF page ${pageNumber}.`, error);
        setStatus("error");
      }
    }

    void renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
      textLayer?.cancel();
    };
  }, [doc, pageNumber]);

  return (
    <section className="flex min-h-0 flex-col rounded border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-200 px-2.5 py-1 text-[11px] text-slate-500 dark:border-slate-800">
        <span>{label}</span>
        <span>
          {pageNumber <= doc.numPages
            ? `${pagePrefix} ${pageNumber}`
            : "\u2014"}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 items-start justify-center overflow-auto p-2">
        <div ref={pageContainerRef} className="relative shrink-0 shadow-sm">
          <canvas ref={canvasRef} className="block" />
          <div ref={textLayerRef} className="textLayer" />
        </div>
        {status === "rendering" && (
          <span role="status" className="sr-only">
            {loadingLabel}
          </span>
        )}
        {status === "error" && (
          <span role="alert" className="text-xs text-red-500">
            {errorLabel}
          </span>
        )}
      </div>
    </section>
  );
}

interface PdfSpreadViewerProps {
  doc: PDFDocumentProxy;
  page: number;
  spreadMode: "single" | "double";
  onChangePage: (nextPage: number) => void;
  onDualSaveNote: (pageNumber: number, text: string) => Promise<void> | void;
  labels: {
    leftPage: string;
    rightPage: string;
    pagePrefix: string;
    previousPage: string;
    nextPage: string;
    loading: string;
    renderError: string;
    notePlaceholder: string;
    saveNote: string;
    saving: string;
    saveError: string;
    memoryOnly: string;
  };
}

export function PdfSpreadViewer({
  doc,
  page,
  spreadMode,
  onChangePage,
  onDualSaveNote,
  labels,
}: PdfSpreadViewerProps) {
  const [noteText, setNoteText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const step = spreadMode === "double" ? 2 : 1;
  const rightPage = page + 1;

  async function handleSaveNote() {
    const text = noteText.trim();
    if (!text || saving) return;

    setSaving(true);
    setSaveFailed(false);
    try {
      await onDualSaveNote(page, text);
      setNoteText("");
    } catch (error) {
      console.error("Could not save the PDF note.", error);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden bg-slate-50 p-3 dark:bg-slate-900/50">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onChangePage(Math.max(1, page - step))}
            className="rounded border border-slate-300 px-2 py-0.5 disabled:opacity-40 dark:border-slate-700"
            aria-label={labels.previousPage}
          >
            ◀
          </button>
          <span>
            {page} / {doc.numPages}
          </span>
          <button
            type="button"
            disabled={
              page + (spreadMode === "double" ? 1 : 0) >= doc.numPages
            }
            onClick={() => onChangePage(Math.min(doc.numPages, page + step))}
            className="rounded border border-slate-300 px-2 py-0.5 disabled:opacity-40 dark:border-slate-700"
            aria-label={labels.nextPage}
          >
            ▶
          </button>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
          <input
            type="text"
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            placeholder={labels.notePlaceholder.replace(
              "{page}",
              String(page),
            )}
            className="w-60 max-w-full rounded border border-slate-300 bg-transparent px-2 py-0.5 dark:border-slate-700"
            aria-label={labels.notePlaceholder.replace(
              "{page}",
              String(page),
            )}
          />
          <button
            type="button"
            disabled={saving || !noteText.trim()}
            onClick={() => void handleSaveNote()}
            className="shrink-0 rounded bg-slate-900 px-2.5 py-0.5 text-white disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900"
          >
            {saving ? labels.saving : labels.saveNote}
          </button>
        </div>
        {saveFailed && (
          <span role="alert" className="w-full text-right text-red-600">
            {labels.saveError}
          </span>
        )}
        <span className="w-full text-right text-[11px] text-slate-500">
          {labels.memoryOnly}
        </span>
      </div>

      <div
        className={`grid min-h-0 flex-1 gap-3 ${
          spreadMode === "double" ? "grid-cols-2" : "grid-cols-1"
        }`}
      >
        <PdfPageCanvas
          doc={doc}
          pageNumber={page}
          label={labels.leftPage}
          pagePrefix={labels.pagePrefix}
          loadingLabel={labels.loading}
          errorLabel={labels.renderError}
        />
        {spreadMode === "double" && rightPage <= doc.numPages && (
          <PdfPageCanvas
            doc={doc}
            pageNumber={rightPage}
            label={labels.rightPage}
            pagePrefix={labels.pagePrefix}
            loadingLabel={labels.loading}
            errorLabel={labels.renderError}
          />
        )}
      </div>
    </main>
  );
}
