import { useEffect, useRef, useState } from "react";
import {
  Eraser,
  Highlighter,
  MousePointer2,
  PenTool,
  Pin,
  Plus,
  Quote,
  StickyNote,
  Strikethrough,
  Underline,
  Undo2,
} from "lucide-react";
import {
  RenderingCancelledException,
  TextLayer,
  type PDFDocumentProxy,
  type RenderTask,
} from "pdfjs-dist";
import "pdfjs-dist/web/pdf_viewer.css";
import type { DeskNoteItem, DeskNoteKind } from "./NoteCardList";
import type { DeskPostitColor, DeskPostitItem } from "./PostitPanel";

export type PdfDrawTool =
  | "cursor"
  | "underline"
  | "strike"
  | "highlight"
  | "pen"
  | "eraser"
  | "postit";

const POSTIT_PIN_STYLES: Record<DeskPostitColor, string> = {
  amber: "border-amber-500 bg-amber-200 text-amber-900 dark:bg-amber-900/90 dark:text-amber-200",
  rose: "border-rose-500 bg-rose-200 text-rose-900 dark:bg-rose-900/90 dark:text-rose-200",
  sky: "border-sky-500 bg-sky-200 text-sky-900 dark:bg-sky-900/90 dark:text-sky-200",
  emerald: "border-emerald-500 bg-emerald-200 text-emerald-900 dark:bg-emerald-900/90 dark:text-emerald-200",
  violet: "border-violet-500 bg-violet-200 text-violet-900 dark:bg-violet-900/90 dark:text-violet-200",
};

const PEN_PREFS_KEY = "logostable.pdf-pen-prefs.v1";
const PEN_COLORS_KEY = "logostable.pdf-pen-colors.v1";
const PDF_PEN_COLORS = [
  "#FFFF00", // Fosforlu Sarı
  "#39FF14", // Fosforlu Yeşil
  "#FF1493", // Fosforlu Pembe
  "#FF3131", // Fosforlu Kırmızı
  "#00FFFF", // Fosforlu Mavi
];
const PDF_PEN_WIDTHS = [2, 4, 8, 14];

function loadPenColors(): string[] {
  try {
    const raw = window.localStorage.getItem(PEN_COLORS_KEY);
    if (!raw) return PDF_PEN_COLORS;
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.every((c) => typeof c === "string")
    ) {
      return parsed;
    }
  } catch {
    // Fallback to defaults.
  }
  return PDF_PEN_COLORS;
}

function loadPenPrefs(): { color: string; lineWidth: number } {
  try {
    const raw = window.localStorage.getItem(PEN_PREFS_KEY);
    if (!raw) return { color: PDF_PEN_COLORS[0], lineWidth: 4 };
    const parsed = JSON.parse(raw) as { color?: unknown; lineWidth?: unknown };
    return {
      color: typeof parsed.color === "string" ? parsed.color : PDF_PEN_COLORS[0],
      lineWidth:
        typeof parsed.lineWidth === "number" ? parsed.lineWidth : 4,
    };
  } catch {
    return { color: PDF_PEN_COLORS[0], lineWidth: 4 };
  }
}

interface PdfPageCanvasProps {
  doc: PDFDocumentProxy;
  sourceKey: string;
  pageNumber: number | null;
  zoom: number;
  isTarget: boolean;
  pageNotes: DeskNoteItem[];
  activeNoteId: string | null;
  pagePostits: DeskPostitItem[];
  activePostitId: string | null;
  drawTool: PdfDrawTool;
  drawColor: string;
  drawWidth: number;
  undoSignal: number;
  label: string;
  pagePrefix: string;
  loadingLabel: string;
  errorLabel: string;
  onFocusPage: (pageNumber: number) => void;
  onTextSelected: (
    pageNumber: number,
    text: string,
    anchorYRatio?: number,
  ) => void;
  onHoverNote: (id: string | null) => void;
  onOpenNote?: (id: string) => void;
  onHoverPostit?: (id: string | null) => void;
  onMoveNote?: (id: string, xRatio: number, yRatio: number) => void;
  onMovePostit?: (id: string, xRatio: number, yRatio: number) => void;
  onOpenPostit?: (id: string) => void;
  onRequestPlacePostit?: (
    pageNumber: number,
    xRatio: number,
    yRatio: number,
  ) => void;
}

function PdfPageCanvas({
  doc,
  sourceKey,
  pageNumber,
  zoom,
  isTarget,
  pageNotes,
  activeNoteId,
  pagePostits,
  activePostitId,
  drawTool,
  drawColor,
  drawWidth,
  undoSignal,
  label,
  pagePrefix,
  loadingLabel,
  errorLabel,
  onFocusPage,
  onTextSelected,
  onHoverNote,
  onOpenNote,
  onHoverPostit,
  onMoveNote,
  onMovePostit,
  onOpenPostit,
  onRequestPlacePostit,
}: PdfPageCanvasProps) {
  const viewportWrapperRef = useRef<HTMLDivElement | null>(null);
  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkHistoryRef = useRef<string[]>([]);
  const inkDrawingRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    snapshot: string | null;
  }>({ active: false, startX: 0, startY: 0, snapshot: null });
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"idle" | "rendering" | "error">("idle");
  const [computedYMap, setComputedYMap] = useState<Record<string, number>>({});
  const [draggingPostit, setDraggingPostit] = useState<{
    id: string;
    xRatio: number;
    yRatio: number;
  } | null>(null);
  const [draggingNote, setDraggingNote] = useState<{
    id: string;
    xRatio: number;
    yRatio: number;
  } | null>(null);
  const justDraggedRef = useRef(false);
  const [containerSize, setContainerSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    const wrapper = viewportWrapperRef.current;
    if (!wrapper) return;

    const updateSize = () => {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize((prev) =>
          prev &&
          Math.abs(prev.width - rect.width) < 2 &&
          Math.abs(prev.height - rect.height) < 2
            ? prev
            : { width: rect.width, height: rect.height },
        );
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let renderTask: RenderTask | null = null;
    let textLayer: TextLayer | null = null;

    async function renderPage() {
      if (pageNumber === null || pageNumber < 1 || pageNumber > doc.numPages) {
        const canvas = canvasRef.current;
        const textLayerContainer = textLayerRef.current;
        const pageContainer = pageContainerRef.current;
        if (canvas) {
          canvas.width = 0;
          canvas.height = 0;
          canvas.style.width = "0px";
          canvas.style.height = "0px";
        }
        if (pageContainer) {
          pageContainer.style.width = "0px";
          pageContainer.style.height = "0px";
        }
        textLayerContainer?.replaceChildren();
        setStatus("idle");
        return;
      }
      if (!containerSize) return;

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

        const baseViewport = page.getViewport({ scale: 1 });
        const availWidth = Math.max(80, containerSize.width - 8);
        const availHeight = Math.max(80, containerSize.height - 8);
        const fitScale = Math.min(
          availWidth / baseViewport.width,
          availHeight / baseViewport.height,
        );
        const effectiveScale = Math.max(0.1, fitScale * zoom);
        const viewport = page.getViewport({ scale: effectiveScale });
        const dpr = window.devicePixelRatio || 1;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        const inkCanvas = inkCanvasRef.current;
        if (inkCanvas) {
          inkCanvas.width = Math.floor(viewport.width);
          inkCanvas.height = Math.floor(viewport.height);
          inkCanvas.style.width = `${viewport.width}px`;
          inkCanvas.style.height = `${viewport.height}px`;
          const inkCtx = inkCanvas.getContext("2d");
          if (inkCtx) {
            inkCtx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
            try {
              const savedInk = window.localStorage.getItem(
                `logostable.pdf-ink.v1::${sourceKey}::${pageNumber}`,
              );
              if (savedInk) {
                const img = new Image();
                img.onload = () => {
                  if (!cancelled) {
                    inkCtx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
                    inkCtx.drawImage(img, 0, 0, inkCanvas.width, inkCanvas.height);
                  }
                };
                img.src = savedInk;
              }
            } catch {
              // Ignore storage errors.
            }
          }
        }
        pageContainer.style.width = `${viewport.width}px`;
        pageContainer.style.height = `${viewport.height}px`;
        textLayerContainer.style.width = `${viewport.width}px`;
        textLayerContainer.style.height = `${viewport.height}px`;
        textLayerContainer.style.setProperty(
          "--total-scale-factor",
          `${viewport.scale}`,
        );
        textLayerContainer.replaceChildren();

        renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        const textContent = await page.getTextContent();
        if (cancelled) return;

        textLayer = new TextLayer({
          textContentSource: textContent,
          container: textLayerContainer,
          viewport,
        });
        await Promise.all([renderTask.promise, textLayer.render()]);
        if (!cancelled) {
          setStatus("idle");
          // Measure exact line Y positions from rendered textLayer spans for quotes.
          const pageRect = pageContainer.getBoundingClientRect();
          if (pageRect.height > 0) {
            const spans = Array.from(
              textLayerContainer.querySelectorAll("span"),
            );
            const norm = (s: string) =>
              s
                .toLocaleLowerCase("tr")
                .replace(/\s+/g, "")
                .trim();
            let joined = "";
            const spanOffsets: Array<{ start: number; end: number; el: HTMLSpanElement }> = [];
            for (const span of spans) {
              const t = norm(span.textContent ?? "");
              if (!t) continue;
              const start = joined.length;
              joined += t;
              spanOffsets.push({ start, end: joined.length, el: span });
            }
            const nextMap: Record<string, number> = {};
            for (const note of pageNotes) {
              const qText = note.quoteText ?? "";
              if (!qText) continue;
              const needle = norm(qText).slice(0, 36);
              if (needle.length < 4) continue;
              const matchIdx = joined.indexOf(needle);
              if (matchIdx !== -1) {
                const targetSpan = spanOffsets.find(
                  (entry) => entry.end > matchIdx,
                );
                if (targetSpan) {
                  const spanRect = targetSpan.el.getBoundingClientRect();
                  const yRatio =
                    (spanRect.top + spanRect.height / 2 - pageRect.top) /
                    pageRect.height;
                  nextMap[note.id] = Math.min(0.96, Math.max(0.02, yRatio));
                }
              }
            }
            setComputedYMap(nextMap);
          }
        }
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
  }, [doc, pageNumber, zoom, containerSize, sourceKey]);

  useEffect(() => {
    if (!isTarget || undoSignal === 0 || pageNumber === null) return;
    const inkCanvas = inkCanvasRef.current;
    const inkCtx = inkCanvas?.getContext("2d");
    const prev = inkHistoryRef.current.pop();
    if (!inkCanvas || !inkCtx || !prev) return;
    const img = new Image();
    img.onload = () => {
      inkCtx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
      inkCtx.drawImage(img, 0, 0, inkCanvas.width, inkCanvas.height);
      try {
        window.localStorage.setItem(
          `logostable.pdf-ink.v1::${sourceKey}::${pageNumber}`,
          prev,
        );
      } catch {
        // Ignore storage errors.
      }
    };
    img.src = prev;
  }, [undoSignal, isTarget, pageNumber, sourceKey]);

  function getInkPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = inkCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  }

  function handleInkPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (drawTool === "cursor" || pageNumber === null) return;
    const canvas = inkCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    event.stopPropagation();
    onFocusPage(pageNumber);
    const snapshot = canvas.toDataURL("image/png");
    inkHistoryRef.current.push(snapshot);
    if (inkHistoryRef.current.length > 20) inkHistoryRef.current.shift();

    const { x, y } = getInkPoint(event);
    inkDrawingRef.current = { active: true, startX: x, startY: y, snapshot };
    canvas.setPointerCapture(event.pointerId);

    if (drawTool === "pen" || drawTool === "eraser") {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = drawTool === "eraser" ? drawWidth * 3 : drawWidth;
      ctx.globalCompositeOperation =
        drawTool === "eraser" ? "destination-out" : "source-over";
      ctx.strokeStyle = drawColor;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.01, y + 0.01);
      ctx.stroke();
      ctx.restore();
    }
  }

  function handleInkPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!inkDrawingRef.current.active || drawTool === "cursor") return;
    const canvas = inkCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const { x, y } = getInkPoint(event);
    if (drawTool === "pen" || drawTool === "eraser") {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = drawTool === "eraser" ? drawWidth * 3 : drawWidth;
      ctx.globalCompositeOperation =
        drawTool === "eraser" ? "destination-out" : "source-over";
      ctx.strokeStyle = drawColor;
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const snap = inkDrawingRef.current.snapshot;
    if (!snap) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = drawColor;
      if (drawTool === "highlight") {
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = Math.max(10, drawWidth * 2.5);
      } else {
        ctx.lineWidth = Math.max(1.5, drawWidth * 0.65);
      }
      ctx.beginPath();
      ctx.moveTo(inkDrawingRef.current.startX, inkDrawingRef.current.startY);
      ctx.lineTo(
        x,
        drawTool === "underline" || drawTool === "strike" || drawTool === "highlight"
          ? inkDrawingRef.current.startY
          : y,
      );
      ctx.stroke();
      ctx.restore();
    };
    img.src = snap;
  }

  function handleInkPointerUp() {
    if (!inkDrawingRef.current.active || pageNumber === null) return;
    inkDrawingRef.current.active = false;
    const canvas = inkCanvasRef.current;
    if (!canvas) return;
    try {
      window.localStorage.setItem(
        `logostable.pdf-ink.v1::${sourceKey}::${pageNumber}`,
        canvas.toDataURL("image/png"),
      );
    } catch {
      // Ignore storage errors.
    }
  }

  const isZoomedIn = zoom > 1;
  const isEmptyPage = pageNumber === null || pageNumber < 1 || pageNumber > doc.numPages;

  return (
    <section
      onMouseDown={() => {
        if (!isEmptyPage && pageNumber !== null) onFocusPage(pageNumber);
      }}
      onMouseUp={() => {
        if (isEmptyPage || pageNumber === null) return;
        const selection = window.getSelection();
        const selected = selection?.toString().trim() ?? "";
        if (selected.length === 0) return;

        if (
          drawTool === "underline" ||
          drawTool === "strike" ||
          drawTool === "highlight"
        ) {
          const inkCanvas = inkCanvasRef.current;
          const ctx = inkCanvas?.getContext("2d");
          const pageRect = pageContainerRef.current?.getBoundingClientRect();
          const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
          if (!inkCanvas || !ctx || !pageRect || !range || pageRect.width <= 0) {
            return;
          }

          const rawRects = Array.from(range.getClientRects()).filter(
            (r) => r.width > 1 && r.height > 1,
          );
          if (rawRects.length === 0) return;

          // Merge rects on the same visual line into one clean segment per line.
          const lineBoxes: Array<{
            left: number;
            top: number;
            right: number;
            bottom: number;
          }> = [];
          for (const r of rawRects) {
            const existing = lineBoxes.find(
              (box) => Math.abs(box.top - r.top) < Math.max(4, r.height * 0.4),
            );
            if (existing) {
              existing.left = Math.min(existing.left, r.left);
              existing.top = Math.min(existing.top, r.top);
              existing.right = Math.max(existing.right, r.right);
              existing.bottom = Math.max(existing.bottom, r.bottom);
            } else {
              lineBoxes.push({
                left: r.left,
                top: r.top,
                right: r.right,
                bottom: r.bottom,
              });
            }
          }

          inkHistoryRef.current.push(inkCanvas.toDataURL("image/png"));
          if (inkHistoryRef.current.length > 20) inkHistoryRef.current.shift();

          const scaleX = inkCanvas.width / pageRect.width;
          const scaleY = inkCanvas.height / pageRect.height;

          ctx.save();
          for (const box of lineBoxes) {
            const x = (box.left - pageRect.left) * scaleX;
            const y = (box.top - pageRect.top) * scaleY;
            const w = (box.right - box.left) * scaleX;
            const h = (box.bottom - box.top) * scaleY;

            if (drawTool === "highlight") {
              ctx.globalAlpha = 0.34;
              ctx.fillStyle = drawColor;
              ctx.fillRect(x, y - 1, w, h + 2);
            } else if (drawTool === "underline") {
              ctx.globalAlpha = 0.95;
              ctx.strokeStyle = drawColor;
              ctx.lineCap = "round";
              ctx.lineWidth = Math.max(1.5, drawWidth * 0.45);
              ctx.beginPath();
              ctx.moveTo(x, y + h - 1);
              ctx.lineTo(x + w, y + h - 1);
              ctx.stroke();
            } else {
              ctx.globalAlpha = 0.95;
              ctx.strokeStyle = drawColor;
              ctx.lineCap = "round";
              ctx.lineWidth = Math.max(1.5, drawWidth * 0.45);
              ctx.beginPath();
              ctx.moveTo(x, y + h * 0.52);
              ctx.lineTo(x + w, y + h * 0.52);
              ctx.stroke();
            }
          }
          ctx.restore();

          try {
            window.localStorage.setItem(
              `logostable.pdf-ink.v1::${sourceKey}::${pageNumber}`,
              inkCanvas.toDataURL("image/png"),
            );
          } catch {
            // Ignore storage errors.
          }
          selection?.removeAllRanges();
          return;
        }

        let anchorYRatio: number | undefined;
        try {
          const pageRect = pageContainerRef.current?.getBoundingClientRect();
          const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
          const rangeRect = range
            ? (range.getClientRects()[0] ?? range.getBoundingClientRect())
            : null;
          if (pageRect && rangeRect && pageRect.height > 0) {
            anchorYRatio = Math.min(
              0.96,
              Math.max(
                0.02,
                (rangeRect.top + rangeRect.height / 2 - pageRect.top) /
                  pageRect.height,
              ),
            );
          }
        } catch {
          // Optional anchor ratio.
        }
        onTextSelected(pageNumber, selected, anchorYRatio);
      }}
      className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded border transition-colors ${
        isEmptyPage
          ? "border-slate-300 bg-slate-100/70 dark:border-slate-700 dark:bg-slate-900/40"
          : isTarget
            ? "border-slate-900 bg-white ring-1 ring-slate-900/20 dark:border-slate-400 dark:bg-slate-950 dark:ring-slate-400/20"
            : "border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950"
      }`}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-2.5 py-1 text-[11px] text-slate-500 dark:border-slate-800">
        <span>{label}</span>
        <span>
          {!isEmptyPage ? `${pagePrefix} ${pageNumber}` : "\u2014"}
        </span>
      </div>
      <div
        ref={viewportWrapperRef}
        className={`flex min-h-0 min-w-0 flex-1 justify-center p-1 ${
          isZoomedIn
            ? "items-start overflow-auto"
            : "items-center overflow-hidden"
        }`}
      >
        {!isEmptyPage && (
          <div
            ref={pageContainerRef}
            onClick={(e) => {
              if (
                drawTool !== "postit" ||
                isEmptyPage ||
                pageNumber === null ||
                !onRequestPlacePostit
              ) {
                return;
              }
              const rect = pageContainerRef.current?.getBoundingClientRect();
              if (!rect || rect.width <= 0 || rect.height <= 0) return;
              const xRatio = Math.min(
                0.96,
                Math.max(0.04, (e.clientX - rect.left) / rect.width),
              );
              const yRatio = Math.min(
                0.96,
                Math.max(0.04, (e.clientY - rect.top) / rect.height),
              );
              onRequestPlacePostit(pageNumber, xRatio, yRatio);
            }}
            className={`relative shrink-0 shadow-sm ${
              drawTool === "postit" ? "cursor-crosshair" : ""
            }`}
          >
            <canvas ref={canvasRef} className="block" />
            <div ref={textLayerRef} className="textLayer" />
            <canvas
              ref={inkCanvasRef}
              onPointerDown={handleInkPointerDown}
              onPointerMove={handleInkPointerMove}
              onPointerUp={handleInkPointerUp}
              onPointerCancel={handleInkPointerUp}
              className={`absolute inset-0 z-10 ${
                drawTool === "pen" || drawTool === "eraser"
                  ? "pointer-events-auto cursor-crosshair touch-none"
                  : "pointer-events-none"
              }`}
            />
            {pageNotes.map((note, idx) => {
              const isDragging = draggingNote?.id === note.id;
              const isActive = activeNoteId === note.id;
              const isQuote = note.kind === "quote";
              const hasSeparateComment =
                isQuote &&
                Boolean(note.quoteText) &&
                note.text.trim() !== note.quoteText?.trim();
              const baseYRatio =
                note.anchorYRatio ??
                computedYMap[note.id] ??
                Math.min(0.9, 0.08 + idx * 0.06);
              const xRatio = isDragging
                ? draggingNote.xRatio
                : note.anchorXRatio;
              const yRatio = isDragging ? draggingNote.yRatio : baseYRatio;
              const topPct = yRatio * 100;
              return (
                <button
                  key={note.id}
                  type="button"
                  onMouseEnter={() => onHoverNote(note.id)}
                  onMouseLeave={() => onHoverNote(null)}
                  onFocus={() => onHoverNote(note.id)}
                  onBlur={() => onHoverNote(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (justDraggedRef.current) {
                      justDraggedRef.current = false;
                      return;
                    }
                    onOpenNote?.(note.id);
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0 || !onMoveNote) return;
                    e.stopPropagation();
                    const rect = pageContainerRef.current?.getBoundingClientRect();
                    if (!rect || rect.width <= 0 || rect.height <= 0) return;
                    const startX = e.clientX;
                    const startY = e.clientY;
                    let moved = false;
                    let latestX = xRatio ?? 0.03;
                    let latestY = yRatio;

                    const onMove = (ev: PointerEvent) => {
                      if (
                        !moved &&
                        Math.hypot(ev.clientX - startX, ev.clientY - startY) > 3
                      ) {
                        moved = true;
                      }
                      if (!moved) return;
                      latestX = Math.min(
                        0.96,
                        Math.max(0.03, (ev.clientX - rect.left) / rect.width),
                      );
                      latestY = Math.min(
                        0.96,
                        Math.max(0.04, (ev.clientY - rect.top) / rect.height),
                      );
                      setDraggingNote({
                        id: note.id,
                        xRatio: latestX,
                        yRatio: latestY,
                      });
                    };

                    const onUp = () => {
                      window.removeEventListener("pointermove", onMove);
                      window.removeEventListener("pointerup", onUp);
                      setDraggingNote(null);
                      if (moved) {
                        justDraggedRef.current = true;
                        onMoveNote(note.id, latestX, latestY);
                      }
                    };

                    window.addEventListener("pointermove", onMove);
                    window.addEventListener("pointerup", onUp);
                  }}
                  style={
                    typeof xRatio === "number"
                      ? { left: `${xRatio * 100}%`, top: `${topPct}%` }
                      : { top: `${topPct}%` }
                  }
                  title={note.quoteText ?? note.text}
                  aria-label={note.quoteText ?? note.text}
                  className={`absolute z-20 flex h-5 cursor-grab items-center justify-center gap-0.5 rounded-full border px-1.5 shadow-sm transition-transform active:cursor-grabbing ${
                    typeof xRatio === "number"
                      ? "-translate-x-1/2 -translate-y-1/2"
                      : "left-1 -translate-y-1/2"
                  } ${
                    isActive
                      ? "animate-pulse scale-125 border-amber-300 bg-amber-500 text-white ring-4 ring-amber-400/50"
                      : isQuote
                        ? "border-amber-500/60 bg-amber-100/95 text-amber-700 hover:scale-110 dark:bg-amber-950/90 dark:text-amber-300"
                        : "border-slate-400/60 bg-white/95 text-slate-700 hover:scale-110 dark:bg-slate-900/90 dark:text-slate-300"
                  }`}
                >
                  {isQuote ? (
                    <>
                      <Quote className="h-2.5 w-2.5" />
                      {hasSeparateComment && (
                        <StickyNote className="h-2.5 w-2.5" />
                      )}
                    </>
                  ) : (
                    <StickyNote className="h-2.5 w-2.5" />
                  )}
                </button>
              );
            })}
            {pagePostits.map((postit, idx) => {
              const isDragging = draggingPostit?.id === postit.id;
              const isActive = activePostitId === postit.id;
              const xRatio = isDragging
                ? draggingPostit.xRatio
                : (postit.anchorXRatio ?? 0.88);
              const yRatio = isDragging
                ? draggingPostit.yRatio
                : (postit.anchorYRatio ?? Math.min(0.9, 0.14 + idx * 0.08));
              const pinStyle =
                POSTIT_PIN_STYLES[postit.color] ?? POSTIT_PIN_STYLES.amber;
              return (
                <button
                  key={postit.id}
                  type="button"
                  onMouseEnter={() => onHoverPostit?.(postit.id)}
                  onMouseLeave={() => onHoverPostit?.(null)}
                  onFocus={() => onHoverPostit?.(postit.id)}
                  onBlur={() => onHoverPostit?.(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (justDraggedRef.current) {
                      justDraggedRef.current = false;
                      return;
                    }
                    onOpenPostit?.(postit.id);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onOpenPostit?.(postit.id);
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.stopPropagation();
                    const rect = pageContainerRef.current?.getBoundingClientRect();
                    if (!rect || rect.width <= 0 || rect.height <= 0) return;
                    const startX = e.clientX;
                    const startY = e.clientY;
                    let moved = false;
                    let latestX = xRatio;
                    let latestY = yRatio;

                    const onMove = (ev: PointerEvent) => {
                      if (
                        !moved &&
                        Math.hypot(ev.clientX - startX, ev.clientY - startY) > 3
                      ) {
                        moved = true;
                      }
                      if (!moved) return;
                      latestX = Math.min(
                        0.96,
                        Math.max(0.04, (ev.clientX - rect.left) / rect.width),
                      );
                      latestY = Math.min(
                        0.96,
                        Math.max(0.04, (ev.clientY - rect.top) / rect.height),
                      );
                      setDraggingPostit({
                        id: postit.id,
                        xRatio: latestX,
                        yRatio: latestY,
                      });
                    };

                    const onUp = () => {
                      window.removeEventListener("pointermove", onMove);
                      window.removeEventListener("pointerup", onUp);
                      setDraggingPostit(null);
                      if (moved) {
                        justDraggedRef.current = true;
                        onMovePostit?.(postit.id, latestX, latestY);
                      }
                    };

                    window.addEventListener("pointermove", onMove);
                    window.addEventListener("pointerup", onUp);
                  }}
                  style={{
                    left: `${xRatio * 100}%`,
                    top: `${yRatio * 100}%`,
                  }}
                  title={postit.text}
                  aria-label={postit.text}
                  className={`absolute z-30 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-md border shadow-md transition-transform active:cursor-grabbing ${pinStyle} ${
                    isActive
                      ? "animate-pulse scale-125 ring-4 ring-amber-400/50"
                      : "hover:scale-110"
                  }`}
                >
                  <StickyNote className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>
        )}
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

export interface DualSaveNotePayload {
  pageNumber: number;
  text: string;
  kind: DeskNoteKind;
  quoteText?: string;
  anchorYRatio?: number;
}

interface PdfSpreadViewerProps {
  doc: PDFDocumentProxy;
  sourceKey?: string;
  page: number;
  spreadMode: "single" | "double";
  zoom?: number;
  notes?: DeskNoteItem[];
  activeNoteId?: string | null;
  postits?: DeskPostitItem[];
  activePostitId?: string | null;
  onHoverNote?: (id: string | null) => void;
  onOpenNote?: (id: string) => void;
  onHoverPostit?: (id: string | null) => void;
  onMoveNote?: (id: string, xRatio: number, yRatio: number) => void;
  onMovePostit?: (id: string, xRatio: number, yRatio: number) => void;
  onOpenPostit?: (id: string) => void;
  onAddPostitAt?: (payload: {
    page: number;
    anchorXRatio: number;
    anchorYRatio: number;
    text: string;
    color: DeskPostitColor;
  }) => void;
  onChangePage: (nextPage: number) => void;
  onDualSaveNote: (payload: DualSaveNotePayload) => Promise<void> | void;
  onDownloadAnnotatedPdf?: () => void;
  labels: {
    leftPage: string;
    rightPage: string;
    leftShort: string;
    rightShort: string;
    pagePrefix: string;
    previousPage: string;
    nextPage: string;
    loading: string;
    renderError: string;
    notePlaceholder: string;
    commentPlaceholder: string;
    kindNote: string;
    kindQuote: string;
    saveQuote: string;
    quotePlusNote: string;
    saveNote: string;
    saving: string;
    saveError: string;
    memoryOnly: string;
    toolCursor: string;
    toolUnderline: string;
    toolStrike: string;
    toolHighlight: string;
    toolPen: string;
    toolEraser: string;
    toolPin: string;
    toolUndo: string;
    toolPostit?: string;
    postitPlaceholder?: string;
    postitAdd?: string;
    saveToDisk?: string;
  };
}

export function PdfSpreadViewer({
  doc,
  sourceKey = "document",
  page,
  spreadMode,
  zoom = 1,
  notes = [],
  activeNoteId = null,
  postits = [],
  activePostitId = null,
  onHoverNote,
  onOpenNote,
  onHoverPostit,
  onMoveNote,
  onMovePostit,
  onOpenPostit,
  onAddPostitAt,
  onChangePage,
  onDualSaveNote,
  onDownloadAnnotatedPdf,
  labels,
}: PdfSpreadViewerProps) {
  const [initialPrefs] = useState(loadPenPrefs);
  const [drawTool, setDrawTool] = useState<PdfDrawTool>("cursor");
  const [paletteColors, setPaletteColors] = useState<string[]>(loadPenColors);
  const [drawColor, setDrawColor] = useState(initialPrefs.color);
  const [drawWidth, setDrawWidth] = useState(initialPrefs.lineWidth);
  const [pinnedFeedback, setPinnedFeedback] = useState(false);
  const [undoSignal, setUndoSignal] = useState(0);
  const [noteText, setNoteText] = useState("");
  const [noteKind, setNoteKind] = useState<DeskNoteKind>("note");
  const [targetSide, setTargetSide] = useState<"left" | "right">("left");
  const [selectionPrompt, setSelectionPrompt] = useState<{
    pageNumber: number;
    text: string;
    anchorYRatio?: number;
  } | null>(null);
  const [pendingQuote, setPendingQuote] = useState<{
    pageNumber: number;
    text: string;
    anchorYRatio?: number;
  } | null>(null);
  const [pendingPostit, setPendingPostit] = useState<{
    pageNumber: number;
    xRatio: number;
    yRatio: number;
  } | null>(null);
  const [pendingPostitText, setPendingPostitText] = useState("");
  const [pendingPostitColor, setPendingPostitColor] =
    useState<DeskPostitColor>("amber");
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const isDouble = spreadMode === "double";
  const leftPageNumber: number | null = isDouble
    ? page <= 1
      ? null
      : page % 2 === 1
        ? page - 1
        : page
    : page;
  const rightPageNumber: number | null = isDouble
    ? page <= 1
      ? 1
      : leftPageNumber !== null && leftPageNumber + 1 <= doc.numPages
        ? leftPageNumber + 1
        : null
    : null;

  const canGoPrev = isDouble ? page > 1 : page > 1;
  const prevTarget = isDouble
    ? page <= 1
      ? 1
      : leftPageNumber === 2
        ? 1
        : Math.max(1, (leftPageNumber ?? 2) - 2)
    : Math.max(1, page - 1);

  const canGoNext = isDouble
    ? page <= 1
      ? doc.numPages > 1
      : (leftPageNumber ?? 2) + 2 <= doc.numPages
    : page < doc.numPages;
  const nextTarget = isDouble
    ? page <= 1
      ? Math.min(doc.numPages, 2)
      : Math.min(doc.numPages, (leftPageNumber ?? 2) + 2)
    : Math.min(doc.numPages, page + 1);

  const pageRangeLabel = isDouble
    ? leftPageNumber === null
      ? "1"
      : rightPageNumber !== null
        ? `${leftPageNumber}-${rightPageNumber}`
        : `${leftPageNumber}`
    : `${page}`;

  const activeTargetPage =
    pendingQuote?.pageNumber ??
    (isDouble
      ? targetSide === "right" && rightPageNumber !== null
        ? rightPageNumber
        : leftPageNumber ?? rightPageNumber ?? page
      : page);

  async function savePayload(payload: DualSaveNotePayload) {
    if (saving) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await onDualSaveNote(payload);
      setNoteText("");
      setPendingQuote(null);
      setSelectionPrompt(null);
    } catch (error) {
      console.error("Could not save the PDF note.", error);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveNote() {
    const trimmed = noteText.trim();
    if (pendingQuote) {
      await savePayload({
        pageNumber: pendingQuote.pageNumber,
        kind: "quote",
        quoteText: pendingQuote.text,
        text: trimmed || pendingQuote.text,
        anchorYRatio: pendingQuote.anchorYRatio,
      });
      return;
    }
    if (!trimmed) return;
    await savePayload({
      pageNumber: activeTargetPage,
      kind: noteKind,
      quoteText: noteKind === "quote" ? trimmed : undefined,
      text: trimmed,
    });
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden bg-slate-50 p-1.5 dark:bg-slate-900/50">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => onChangePage(prevTarget)}
            className="rounded border border-slate-300 px-2 py-0.5 disabled:opacity-40 dark:border-slate-700"
            aria-label={labels.previousPage}
          >
            ◀
          </button>
          <span>
            {pageRangeLabel} / {doc.numPages}
          </span>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => onChangePage(nextTarget)}
            className="rounded border border-slate-300 px-2 py-0.5 disabled:opacity-40 dark:border-slate-700"
            aria-label={labels.nextPage}
          >
            ▶
          </button>

          <div className="ml-2 flex flex-wrap items-center gap-1 border-l border-slate-200 pl-2 dark:border-slate-700">
            {(
              [
                ["cursor", MousePointer2, labels.toolCursor],
                ["underline", Underline, labels.toolUnderline],
                ["strike", Strikethrough, labels.toolStrike],
                ["highlight", Highlighter, labels.toolHighlight],
                ["pen", PenTool, labels.toolPen],
                ["eraser", Eraser, labels.toolEraser],
                ["postit", StickyNote, labels.toolPostit ?? "Post-it"],
              ] as const
            ).map(([toolKey, Icon, title]) => (
              <button
                key={toolKey}
                type="button"
                onClick={() => setDrawTool(toolKey)}
                title={title}
                aria-label={title}
                className={`rounded p-1 transition-colors ${
                  drawTool === toolKey
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}

            <div className="mx-1 flex items-center gap-1">
              {paletteColors.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setDrawColor(swatch)}
                  style={{ backgroundColor: swatch }}
                  className={`h-3.5 w-3.5 rounded-full border ${
                    drawColor.toLowerCase() === swatch.toLowerCase()
                      ? "ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100"
                      : "border-slate-300 dark:border-slate-600"
                  }`}
                  aria-label={swatch}
                  title={swatch}
                />
              ))}
              <input
                type="color"
                value={drawColor}
                onChange={(e) => setDrawColor(e.target.value)}
                className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                aria-label="Color"
              />
              {!paletteColors.some(
                (c) => c.toLowerCase() === drawColor.toLowerCase(),
              ) && (
                <button
                  type="button"
                  onClick={() => {
                    const next = [...paletteColors, drawColor];
                    setPaletteColors(next);
                    try {
                      window.localStorage.setItem(
                        PEN_COLORS_KEY,
                        JSON.stringify(next),
                      );
                    } catch {
                      // Ignore storage errors.
                    }
                  }}
                  title="+"
                  aria-label="Add color"
                  className="flex h-4 w-4 items-center justify-center rounded border border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Plus className="h-2.5 w-2.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              {PDF_PEN_WIDTHS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setDrawWidth(w)}
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    drawWidth === w
                      ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                  title={`${w}px`}
                >
                  <span
                    className="rounded-full bg-current"
                    style={{
                      width: Math.min(10, Math.max(3, w)),
                      height: Math.min(10, Math.max(3, w)),
                    }}
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                try {
                  window.localStorage.setItem(
                    PEN_PREFS_KEY,
                    JSON.stringify({ color: drawColor, lineWidth: drawWidth }),
                  );
                  setPinnedFeedback(true);
                  window.setTimeout(() => setPinnedFeedback(false), 1200);
                } catch {
                  // Ignore storage errors.
                }
              }}
              title={labels.toolPin}
              aria-label={labels.toolPin}
              className={`rounded p-1 transition-colors ${
                pinnedFeedback
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setUndoSignal((n) => n + 1)}
              title={labels.toolUndo}
              aria-label={labels.toolUndo}
              className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5">
          {isDouble && leftPageNumber !== null && rightPageNumber !== null && (
            <div className="flex items-center overflow-hidden rounded border border-slate-300 text-[11px] dark:border-slate-700">
              <button
                type="button"
                onClick={() => setTargetSide("left")}
                className={`px-2 py-0.5 ${
                  activeTargetPage === leftPageNumber
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {labels.leftShort} · {labels.pagePrefix}
                {leftPageNumber}
              </button>
              <button
                type="button"
                onClick={() => setTargetSide("right")}
                className={`border-l border-slate-300 px-2 py-0.5 dark:border-slate-700 ${
                  activeTargetPage === rightPageNumber
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {labels.rightShort} · {labels.pagePrefix}
                {rightPageNumber}
              </button>
            </div>
          )}

          <div className="flex items-center overflow-hidden rounded border border-slate-300 text-[11px] dark:border-slate-700">
            <button
              type="button"
              onClick={() => setNoteKind("note")}
              className={`flex items-center gap-1 px-2 py-0.5 ${
                noteKind === "note" && !pendingQuote
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <StickyNote className="h-3 w-3" />
              {labels.kindNote}
            </button>
            <button
              type="button"
              onClick={() => setNoteKind("quote")}
              className={`flex items-center gap-1 border-l border-slate-300 px-2 py-0.5 dark:border-slate-700 ${
                noteKind === "quote" || pendingQuote
                  ? "bg-amber-600 text-white"
                  : "hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Quote className="h-3 w-3" />
              {labels.kindQuote}
            </button>
          </div>

          <input
            type="text"
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void handleSaveNote();
              }
            }}
            placeholder={
              pendingQuote
                ? labels.commentPlaceholder
                : labels.notePlaceholder.replace(
                    "{page}",
                    String(activeTargetPage),
                  )
            }
            className="w-56 max-w-full rounded border border-slate-300 bg-transparent px-2 py-0.5 dark:border-slate-700"
            aria-label={labels.notePlaceholder.replace(
              "{page}",
              String(activeTargetPage),
            )}
          />
          <button
            type="button"
            disabled={saving || (!noteText.trim() && !pendingQuote)}
            onClick={() => void handleSaveNote()}
            className="shrink-0 rounded bg-slate-900 px-2.5 py-0.5 text-white disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900"
          >
            {saving ? labels.saving : labels.saveNote}
          </button>
        </div>
        {pendingQuote && (
          <div className="flex w-full items-center justify-between gap-2 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px]">
            <span className="truncate italic">
              {labels.kindQuote} ({labels.pagePrefix}
              {pendingQuote.pageNumber}): “{pendingQuote.text}”
            </span>
            <button
              type="button"
              onClick={() => setPendingQuote(null)}
              className="shrink-0 px-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              ×
            </button>
          </div>
        )}
        {selectionPrompt && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded border border-amber-500/50 bg-amber-50 px-2.5 py-1.5 text-[11px] dark:bg-amber-950/30">
            <span className="min-w-0 flex-1 truncate italic text-slate-700 dark:text-slate-200">
              {labels.pagePrefix}
              {selectionPrompt.pageNumber}: “{selectionPrompt.text}”
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void savePayload({
                    pageNumber: selectionPrompt.pageNumber,
                    kind: "quote",
                    quoteText: selectionPrompt.text,
                    text: selectionPrompt.text,
                    anchorYRatio: selectionPrompt.anchorYRatio,
                  })
                }
                className="rounded bg-amber-600 px-2 py-0.5 font-medium text-white hover:bg-amber-700 disabled:opacity-40"
              >
                {labels.saveQuote}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingQuote(selectionPrompt);
                  setNoteKind("quote");
                  setSelectionPrompt(null);
                }}
                className="rounded border border-amber-600/50 px-2 py-0.5 text-amber-800 hover:bg-amber-500/10 dark:text-amber-300"
              >
                {labels.quotePlusNote}
              </button>
              <button
                type="button"
                onClick={() => setSelectionPrompt(null)}
                className="px-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                ×
              </button>
            </div>
          </div>
        )}
        {pendingPostit && (
          <form
            className="flex w-full flex-wrap items-center gap-2 rounded border border-amber-500/60 bg-amber-50 px-2.5 py-1.5 text-[11px] dark:bg-amber-950/40"
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = pendingPostitText.trim();
              if (!trimmed || !onAddPostitAt) return;
              onAddPostitAt({
                page: pendingPostit.pageNumber,
                anchorXRatio: pendingPostit.xRatio,
                anchorYRatio: pendingPostit.yRatio,
                text: trimmed,
                color: pendingPostitColor,
              });
              setPendingPostit(null);
              setPendingPostitText("");
              setDrawTool("cursor");
            }}
          >
            <span className="shrink-0 font-medium text-amber-800 dark:text-amber-300">
              Post-it ({labels.pagePrefix}
              {pendingPostit.pageNumber} · {Math.round(pendingPostit.xRatio * 100)}%,{" "}
              {Math.round(pendingPostit.yRatio * 100)}%):
            </span>
            <input
              type="text"
              autoFocus
              value={pendingPostitText}
              onChange={(e) => setPendingPostitText(e.target.value)}
              placeholder={labels.postitPlaceholder ?? "Post-it..."}
              className="min-w-44 flex-1 rounded border border-amber-400/60 bg-white px-2 py-0.5 text-xs dark:bg-slate-900"
            />
            <div className="flex items-center gap-1">
              {(
                [
                  ["amber", "bg-amber-400"],
                  ["rose", "bg-rose-400"],
                  ["sky", "bg-sky-400"],
                  ["emerald", "bg-emerald-400"],
                  ["violet", "bg-violet-400"],
                ] as const
              ).map(([cKey, bgClass]) => (
                <button
                  key={cKey}
                  type="button"
                  onClick={() => setPendingPostitColor(cKey)}
                  aria-label={cKey}
                  className={`h-3.5 w-3.5 rounded-full border border-black/20 ${bgClass} ${
                    pendingPostitColor === cKey
                      ? "ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100"
                      : "opacity-70"
                  }`}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={!pendingPostitText.trim()}
              className="rounded bg-amber-600 px-2 py-0.5 font-medium text-white disabled:opacity-40"
            >
              {labels.postitAdd ?? "Post-it"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingPostit(null);
                setPendingPostitText("");
              }}
              className="px-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              ×
            </button>
          </form>
        )}
        {saveFailed && (
          <span role="alert" className="w-full text-right text-red-600">
            {labels.saveError}
          </span>
        )}
        <div className="flex w-full items-center justify-end gap-2 text-[11px] text-slate-500">
          <span>{labels.memoryOnly}</span>
          {onDownloadAnnotatedPdf && labels.saveToDisk && (
            <button
              type="button"
              onClick={onDownloadAnnotatedPdf}
              className="rounded border border-slate-300 px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {labels.saveToDisk}
            </button>
          )}
        </div>
      </div>

      <div
        className={`grid min-h-0 min-w-0 flex-1 gap-1.5 overflow-hidden ${
          isDouble ? "grid-cols-2" : "grid-cols-1"
        }`}
      >
        <PdfPageCanvas
          doc={doc}
          sourceKey={sourceKey}
          pageNumber={leftPageNumber}
          zoom={zoom}
          isTarget={
            leftPageNumber !== null && activeTargetPage === leftPageNumber
          }
          pageNotes={
            leftPageNumber !== null
              ? notes.filter((n) => n.page === leftPageNumber)
              : []
          }
          activeNoteId={activeNoteId}
          pagePostits={
            leftPageNumber !== null
              ? postits.filter((p) => p.page === leftPageNumber)
              : []
          }
          activePostitId={activePostitId}
          drawTool={drawTool}
          drawColor={drawColor}
          drawWidth={drawWidth}
          undoSignal={undoSignal}
          label={labels.leftPage}
          pagePrefix={labels.pagePrefix}
          loadingLabel={labels.loading}
          errorLabel={labels.renderError}
          onFocusPage={() => setTargetSide("left")}
          onTextSelected={(pageNum, text, anchorYRatio) => {
            setTargetSide("left");
            setSelectionPrompt({ pageNumber: pageNum, text, anchorYRatio });
          }}
          onHoverNote={(id) => onHoverNote?.(id)}
          onOpenNote={onOpenNote}
          onHoverPostit={(id) => onHoverPostit?.(id)}
          onMoveNote={onMoveNote}
          onMovePostit={onMovePostit}
          onOpenPostit={onOpenPostit}
          onRequestPlacePostit={(pageNum, xRatio, yRatio) => {
            setTargetSide("left");
            setPendingPostit({ pageNumber: pageNum, xRatio, yRatio });
          }}
        />
        {isDouble && (
          <PdfPageCanvas
            doc={doc}
            sourceKey={sourceKey}
            pageNumber={rightPageNumber}
            zoom={zoom}
            isTarget={
              rightPageNumber !== null && activeTargetPage === rightPageNumber
            }
            pageNotes={
              rightPageNumber !== null
                ? notes.filter((n) => n.page === rightPageNumber)
                : []
            }
            activeNoteId={activeNoteId}
            pagePostits={
              rightPageNumber !== null
                ? postits.filter((p) => p.page === rightPageNumber)
                : []
            }
            activePostitId={activePostitId}
            drawTool={drawTool}
            drawColor={drawColor}
            drawWidth={drawWidth}
            undoSignal={undoSignal}
            label={labels.rightPage}
            pagePrefix={labels.pagePrefix}
            loadingLabel={labels.loading}
            errorLabel={labels.renderError}
            onFocusPage={() => setTargetSide("right")}
            onTextSelected={(pageNum, text, anchorYRatio) => {
              setTargetSide("right");
              setSelectionPrompt({ pageNumber: pageNum, text, anchorYRatio });
            }}
            onHoverNote={(id) => onHoverNote?.(id)}
            onMovePostit={onMovePostit}
            onOpenPostit={onOpenPostit}
            onRequestPlacePostit={(pageNum, xRatio, yRatio) => {
              setTargetSide("right");
              setPendingPostit({ pageNumber: pageNum, xRatio, yRatio });
            }}
          />
        )}
      </div>
    </main>
  );
}
