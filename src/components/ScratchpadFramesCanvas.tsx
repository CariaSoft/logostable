import { useEffect, useRef, useState } from "react";
import {
  Bold,
  Circle,
  Italic,
  Square,
  Trash2,
} from "lucide-react";

export type FrameShape = "rect" | "oval";
export type FrameTextCase = "none" | "uppercase" | "lowercase";

export interface ScratchpadFrameItem {
  id: string;
  shape: FrameShape;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  bgColor: string;
  textColor: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  textTransform: FrameTextCase;
  text: string;
}

const FRAME_BG_SWATCHES = [
  "#fef08a", // Sarı
  "#bae6fd", // Açık mavi
  "#bbf7d0", // Yeşil
  "#fecdd3", // Pembe
  "#e9d5ff", // Mor
  "#ffffff", // Beyaz
];

const FONT_SIZES = [11, 13, 15, 18, 22];

interface ScratchpadFramesCanvasProps {
  storageKey: string;
  pageLabel: string;
  labels: {
    rect: string;
    oval: string;
    bgColor: string;
    textColor: string;
    bold: string;
    italic: string;
    textCase: string;
    emptyHint: string;
    placeholder: string;
    clear: string;
  };
}

function loadFrames(storageKey: string): ScratchpadFrameItem[] {
  try {
    const raw = window.localStorage.getItem(`${storageKey}::frames`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScratchpadFrameItem[]) : [];
  } catch {
    return [];
  }
}

export function ScratchpadFramesCanvas({
  storageKey,
  pageLabel,
  labels,
}: ScratchpadFramesCanvasProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [frames, setFrames] = useState<ScratchpadFrameItem[]>(() =>
    loadFrames(storageKey),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Default tool settings when no frame is selected
  const [defaultShape, setDefaultShape] = useState<FrameShape>("rect");
  const [defaultBg, setDefaultBg] = useState(FRAME_BG_SWATCHES[0]);
  const [defaultTextColor, setDefaultTextColor] = useState("#0f172a");
  const [defaultFontSize, setDefaultFontSize] = useState(13);
  const [defaultBold, setDefaultBold] = useState(true);
  const [defaultItalic, setDefaultItalic] = useState(false);
  const [defaultCase, setDefaultCase] = useState<FrameTextCase>("uppercase");

  const [drawPreview, setDrawPreview] = useState<{
    xPct: number;
    yPct: number;
    wPct: number;
    hPct: number;
  } | null>(null);

  useEffect(() => {
    setFrames(loadFrames(storageKey));
    setSelectedId(null);
    setEditingId(null);
    setConfirmDelete(false);
  }, [storageKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `${storageKey}::frames`,
        JSON.stringify(frames),
      );
    } catch {
      // Ignore storage errors.
    }
  }, [frames, storageKey]);

  const selectedFrame = frames.find((f) => f.id === selectedId) ?? null;

  const activeShape = selectedFrame?.shape ?? defaultShape;
  const activeBg = selectedFrame?.bgColor ?? defaultBg;
  const activeTextColor = selectedFrame?.textColor ?? defaultTextColor;
  const activeFontSize = selectedFrame?.fontSize ?? defaultFontSize;
  const activeBold = selectedFrame?.bold ?? defaultBold;
  const activeItalic = selectedFrame?.italic ?? defaultItalic;
  const activeCase = selectedFrame?.textTransform ?? defaultCase;

  function patchSelected(patch: Partial<ScratchpadFrameItem>) {
    if (!selectedFrame) return;
    setFrames((prev) =>
      prev.map((item) =>
        item.id === selectedFrame.id ? { ...item, ...patch } : item,
      ),
    );
  }

  function handleBoardPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || e.target !== boardRef.current) return;
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    setSelectedId(null);
    setEditingId(null);
    setConfirmDelete(false);

    const startXPct = ((e.clientX - rect.left) / rect.width) * 100;
    const startYPct = ((e.clientY - rect.top) / rect.height) * 100;
    let current = { xPct: startXPct, yPct: startYPct, wPct: 0, hPct: 0 };

    const onMove = (ev: PointerEvent) => {
      const curXPct = Math.min(
        100,
        Math.max(0, ((ev.clientX - rect.left) / rect.width) * 100),
      );
      const curYPct = Math.min(
        100,
        Math.max(0, ((ev.clientY - rect.top) / rect.height) * 100),
      );
      current = {
        xPct: Math.min(startXPct, curXPct),
        yPct: Math.min(startYPct, curYPct),
        wPct: Math.abs(curXPct - startXPct),
        hPct: Math.abs(curYPct - startYPct),
      };
      setDrawPreview(current);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setDrawPreview(null);

      const isClick = current.wPct < 5 || current.hPct < 5;
      const wPct = isClick ? 58 : Math.max(14, Math.min(96, current.wPct));
      const hPct = isClick ? 24 : Math.max(12, Math.min(96, current.hPct));
      const xPct = isClick
        ? Math.min(100 - wPct, Math.max(2, startXPct - wPct / 2))
        : Math.min(100 - wPct, Math.max(0, current.xPct));
      const yPct = isClick
        ? Math.min(100 - hPct, Math.max(2, startYPct - hPct / 2))
        : Math.min(100 - hPct, Math.max(0, current.yPct));

      const id =
        typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `frame-${Date.now()}`;
      const newFrame: ScratchpadFrameItem = {
        id,
        shape: defaultShape,
        xPct,
        yPct,
        wPct,
        hPct,
        bgColor: defaultBg,
        textColor: defaultTextColor,
        fontSize: defaultFontSize,
        bold: defaultBold,
        italic: defaultItalic,
        textTransform: defaultCase,
        text: "",
      };
      setFrames((prev) => [...prev, newFrame]);
      setSelectedId(id);
      setEditingId(id);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function startDragFrame(
    e: React.PointerEvent<HTMLDivElement>,
    frame: ScratchpadFrameItem,
  ) {
    if (e.button !== 0 || editingId === frame.id) return;
    e.stopPropagation();
    setSelectedId(frame.id);
    setConfirmDelete(false);

    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = frame.xPct;
    const origY = frame.yPct;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      const nextX = Math.min(100 - frame.wPct, Math.max(0, origX + dxPct));
      const nextY = Math.min(100 - frame.hPct, Math.max(0, origY + dyPct));
      setFrames((prev) =>
        prev.map((item) =>
          item.id === frame.id
            ? { ...item, xPct: nextX, yPct: nextY }
            : item,
        ),
      );
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function startResizeFrame(
    e: React.PointerEvent<HTMLButtonElement>,
    frame: ScratchpadFrameItem,
  ) {
    e.stopPropagation();
    if (e.button !== 0) return;
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = frame.wPct;
    const origH = frame.hPct;

    const onMove = (ev: PointerEvent) => {
      const dwPct = ((ev.clientX - startX) / rect.width) * 100;
      const dhPct = ((ev.clientY - startY) / rect.height) * 100;
      const nextW = Math.min(100 - frame.xPct, Math.max(14, origW + dwPct));
      const nextH = Math.min(100 - frame.yPct, Math.max(10, origH + dhPct));
      setFrames((prev) =>
        prev.map((item) =>
          item.id === frame.id
            ? { ...item, wPct: nextW, hPct: nextH }
            : item,
        ),
      );
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function cycleCase(current: FrameTextCase): FrameTextCase {
    if (current === "none") return "uppercase";
    if (current === "uppercase") return "lowercase";
    return "none";
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] dark:border-slate-800 dark:bg-slate-900">
        <span className="font-medium text-slate-600 dark:text-slate-300">
          {pageLabel}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setDefaultShape("rect");
              patchSelected({ shape: "rect" });
            }}
            title={labels.rect}
            aria-label={labels.rect}
            className={`rounded p-1 transition-colors ${
              activeShape === "rect"
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Square className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setDefaultShape("oval");
              patchSelected({ shape: "oval" });
            }}
            title={labels.oval}
            aria-label={labels.oval}
            className={`rounded p-1 transition-colors ${
              activeShape === "oval"
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Circle className="h-3.5 w-3.5" />
          </button>
          {selectedFrame &&
            (confirmDelete ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setFrames((prev) =>
                      prev.filter((item) => item.id !== selectedFrame.id),
                    );
                    setSelectedId(null);
                    setEditingId(null);
                    setConfirmDelete(false);
                  }}
                  className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-medium text-white hover:bg-red-700"
                >
                  {labels.clear}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] hover:bg-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  ×
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title={labels.clear}
                aria-label={labels.clear}
                className="rounded p-1 text-red-600 hover:bg-red-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ))}
        </div>
      </div>

      {/* Mini TinyMCE-style toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded border border-slate-200 px-2 py-1 dark:border-slate-800">
        <div className="flex items-center gap-1" title={labels.bgColor}>
          {FRAME_BG_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => {
                setDefaultBg(hex);
                patchSelected({ bgColor: hex });
              }}
              style={{ backgroundColor: hex }}
              className={`h-3.5 w-3.5 rounded-full border ${
                activeBg.toLowerCase() === hex.toLowerCase()
                  ? "ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100"
                  : "border-slate-300 dark:border-slate-600"
              }`}
              aria-label={hex}
            />
          ))}
          <input
            type="color"
            value={activeBg}
            onChange={(e) => {
              setDefaultBg(e.target.value);
              patchSelected({ bgColor: e.target.value });
            }}
            title={labels.bgColor}
            aria-label={labels.bgColor}
            className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
          />
        </div>

        <div className="flex items-center gap-1">
          <input
            type="color"
            value={activeTextColor}
            onChange={(e) => {
              setDefaultTextColor(e.target.value);
              patchSelected({ textColor: e.target.value });
            }}
            title={labels.textColor}
            aria-label={labels.textColor}
            className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
          />
          <select
            value={activeFontSize}
            onChange={(e) => {
              const size = Number(e.target.value) || 13;
              setDefaultFontSize(size);
              patchSelected({ fontSize: size });
            }}
            className="rounded border border-slate-300 bg-transparent px-1 py-0.5 text-[10px] dark:border-slate-700"
            aria-label="Font size"
          >
            {FONT_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}px
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const next = !activeBold;
              setDefaultBold(next);
              patchSelected({ bold: next });
            }}
            title={labels.bold}
            aria-label={labels.bold}
            className={`rounded p-1 ${
              activeBold
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Bold className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !activeItalic;
              setDefaultItalic(next);
              patchSelected({ italic: next });
            }}
            title={labels.italic}
            aria-label={labels.italic}
            className={`rounded p-1 ${
              activeItalic
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Italic className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = cycleCase(activeCase);
              setDefaultCase(next);
              patchSelected({ textTransform: next });
            }}
            title={labels.textCase}
            aria-label={labels.textCase}
            className={`rounded border px-1 py-0.5 text-[10px] font-semibold ${
              activeCase !== "none"
                ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                : "border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300"
            }`}
          >
            {activeCase === "lowercase" ? "aa" : "AA"}
          </button>
        </div>
      </div>

      {/* Interactive Frames Board */}
      <div
        ref={boardRef}
        onPointerDown={handleBoardPointerDown}
        className="relative min-h-56 flex-1 cursor-crosshair overflow-hidden rounded border border-dashed border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900/40"
      >
        {frames.length === 0 && !drawPreview && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-[11px] text-slate-400">
            {labels.emptyHint}
          </span>
        )}

        {drawPreview && (
          <div
            style={{
              left: `${drawPreview.xPct}%`,
              top: `${drawPreview.yPct}%`,
              width: `${drawPreview.wPct}%`,
              height: `${drawPreview.hPct}%`,
              backgroundColor: `${defaultBg}aa`,
            }}
            className={`pointer-events-none absolute border-2 border-dashed border-slate-700 ${
              defaultShape === "oval" ? "rounded-full" : "rounded"
            }`}
          />
        )}

        {frames.map((frame) => {
          const isSelected = selectedId === frame.id;
          const isEditing = editingId === frame.id;
          return (
            <div
              key={frame.id}
              onPointerDown={(e) => startDragFrame(e, frame)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setSelectedId(frame.id);
                setEditingId(frame.id);
              }}
              style={{
                left: `${frame.xPct}%`,
                top: `${frame.yPct}%`,
                width: `${frame.wPct}%`,
                height: `${frame.hPct}%`,
                backgroundColor: frame.bgColor,
                color: frame.textColor,
                fontSize: `${frame.fontSize}px`,
                fontWeight: frame.bold ? 700 : 400,
                fontStyle: frame.italic ? "italic" : "normal",
                textTransform: frame.textTransform,
              }}
              className={`absolute flex cursor-grab items-center justify-center overflow-hidden p-2 text-center shadow-xs transition-shadow active:cursor-grabbing ${
                frame.shape === "oval" ? "rounded-full" : "rounded"
              } ${
                isSelected
                  ? "ring-2 ring-slate-900 dark:ring-slate-100"
                  : "border border-black/15"
              }`}
            >
              {isEditing ? (
                <textarea
                  autoFocus
                  value={frame.text}
                  onChange={(e) =>
                    setFrames((prev) =>
                      prev.map((item) =>
                        item.id === frame.id
                          ? { ...item, text: e.target.value }
                          : item,
                      ),
                    )
                  }
                  onBlur={() => setEditingId(null)}
                  onPointerDown={(e) => e.stopPropagation()}
                  placeholder={labels.placeholder}
                  style={{
                    color: frame.textColor,
                    fontSize: `${frame.fontSize}px`,
                    fontWeight: frame.bold ? 700 : 400,
                    fontStyle: frame.italic ? "italic" : "normal",
                    textTransform: frame.textTransform,
                  }}
                  className="h-full w-full resize-none bg-transparent text-center focus:outline-none"
                />
              ) : (
                <span className="pointer-events-none select-none whitespace-pre-wrap break-words leading-snug">
                  {frame.text || labels.placeholder}
                </span>
              )}

              {isSelected && (
                <button
                  type="button"
                  onPointerDown={(e) => startResizeFrame(e, frame)}
                  aria-label="Resize frame"
                  className="absolute bottom-0.5 right-0.5 h-3 w-3 cursor-nwse-resize rounded-xs border border-slate-700 bg-white/90"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
