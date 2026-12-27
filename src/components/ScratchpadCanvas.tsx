import { useEffect, useRef, useState } from "react";
import { Eraser, PenTool, Square, Trash2, Undo2 } from "lucide-react";
import { normalizeTagName } from "../lib/tagFormat";
import { ScratchpadFramesCanvas } from "./ScratchpadFramesCanvas";

interface ScratchpadCanvasProps {
  side?: "left" | "right";
  storageKey: string;
  pageLabel: string;
  tags?: string[];
  onChangeTags?: (tags: string[]) => void;
  labels: {
    pen: string;
    eraser: string;
    undo: string;
    clear: string;
    emptyHint: string;
    freehand?: string;
    frames?: string;
    frameRect?: string;
    frameOval?: string;
    frameBgColor?: string;
    frameTextColor?: string;
    frameBold?: string;
    frameItalic?: string;
    frameCase?: string;
    frameEmptyHint?: string;
    framePlaceholder?: string;
  };
}

const PRESET_COLORS = ["#0f172a", "#dc2626", "#2563eb", "#16a34a", "#d97706"];
const LINE_WIDTHS = [2, 4, 7, 12];

export function ScratchpadCanvas({
  side = "left",
  storageKey,
  pageLabel,
  tags = [],
  onChangeTags,
  labels,
}: ScratchpadCanvasProps) {
  const [subMode, setSubMode] = useState<"freehand" | "frames">("freehand");
  const [confirmClear, setConfirmClear] = useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef(false);
  const historyRef = useRef<string[]>([]);
  const [tool, setTool] = useState<"pen" | "eraser">("pen");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [lineWidth, setLineWidth] = useState(LINE_WIDTHS[1]);
  const [hasInk, setHasInk] = useState(false);

  // Restore saved drawing whenever storageKey (book/page) or subMode changes.
  useEffect(() => {
    if (subMode !== "freehand") return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const width = Math.max(220, Math.floor(rect.width));
    const height = Math.max(260, Math.floor(rect.height));
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    historyRef.current = [];

    try {
      const saved = window.localStorage.getItem(storageKey);
      if (!saved) {
        setHasInk(false);
        return;
      }
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setHasInk(true);
      };
      img.src = saved;
    } catch {
      setHasInk(false);
    }
  }, [storageKey, subMode]);

  function persistCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      window.localStorage.setItem(storageKey, canvas.toDataURL("image/png"));
    } catch {
      // Ignore localStorage quota errors.
    }
  }

  function pushSnapshot() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    historyRef.current.push(canvas.toDataURL("image/png"));
    if (historyRef.current.length > 20) historyRef.current.shift();
  }

  function getPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    pushSnapshot();
    drawingRef.current = true;
    canvas.setPointerCapture(event.pointerId);
    const { x, y } = getPoint(event);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = tool === "eraser" ? lineWidth * 3 : lineWidth;
    ctx.globalCompositeOperation =
      tool === "eraser" ? "destination-out" : "source-over";
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y + 0.01);
    ctx.stroke();
    ctx.restore();
    setHasInk(true);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const { x, y } = getPoint(event);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = tool === "eraser" ? lineWidth * 3 : lineWidth;
    ctx.globalCompositeOperation =
      tool === "eraser" ? "destination-out" : "source-over";
    ctx.strokeStyle = color;
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
  }

  function handlePointerUp() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    persistCanvas();
  }

  function handleUndo() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const prev = historyRef.current.pop();
    if (!canvas || !ctx || !prev) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      persistCanvas();
    };
    img.src = prev;
  }

  function handleClear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    pushSnapshot();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors.
    }
  }

  const subRail = (
    <div
      className={`flex w-8 shrink-0 flex-col items-center gap-1.5 py-1 ${
        side === "left"
          ? "border-r border-slate-200 pr-1.5 dark:border-slate-800"
          : "border-l border-slate-200 pl-1.5 dark:border-slate-800"
      }`}
    >
      {(
        [
          ["freehand", PenTool, labels.freehand ?? "Serbest Çizim"],
          ["frames", Square, labels.frames ?? "Çerçeveler"],
        ] as const
      ).map(([key, Icon, title]) => {
        const active = subMode === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => setSubMode(key)}
            title={title}
            aria-label={title}
            aria-pressed={active}
            className={`flex h-7 w-7 items-center justify-center rounded transition-colors ${
              active
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className={`flex h-full min-h-0 flex-1 gap-2 ${
        side === "left" ? "flex-row" : "flex-row-reverse"
      }`}
    >
      {subRail}

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {subMode === "frames" ? (
          <ScratchpadFramesCanvas
            storageKey={storageKey}
            pageLabel={pageLabel}
            labels={{
              rect: labels.frameRect ?? "Dikdörtgen / Kare",
              oval: labels.frameOval ?? "Daire / Oval",
              bgColor: labels.frameBgColor ?? "Arka plan rengi",
              textColor: labels.frameTextColor ?? "Yazı rengi",
              bold: labels.frameBold ?? "Kalın",
              italic: labels.frameItalic ?? "İtalik",
              textCase: labels.frameCase ?? "Büyük / Küçük harf",
              emptyHint:
                labels.frameEmptyHint ??
                "Çerçeve çizmek için sürükleyin veya tıklayın...",
              placeholder: labels.framePlaceholder ?? "Metin yaz...",
              clear: labels.clear,
            }}
          />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] dark:border-slate-800 dark:bg-slate-900">
        <span className="font-semibold text-slate-600 dark:text-slate-300">
          {pageLabel}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTool("pen")}
            className={`rounded p-1 ${
              tool === "pen"
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "hover:bg-slate-200 dark:hover:bg-slate-800"
            }`}
            title={labels.pen}
            aria-label={labels.pen}
          >
            <PenTool className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setTool("eraser")}
            className={`rounded p-1 ${
              tool === "eraser"
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "hover:bg-slate-200 dark:hover:bg-slate-800"
            }`}
            title={labels.eraser}
            aria-label={labels.eraser}
          >
            <Eraser className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={handleUndo}
            className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800"
            title={labels.undo}
            aria-label={labels.undo}
          >
            <Undo2 className="h-3 w-3" />
          </button>
          {confirmClear ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(false);
                  handleClear();
                }}
                className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-medium text-white hover:bg-red-700"
              >
                {labels.clear}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] hover:bg-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                ×
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="rounded p-1 hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400"
              title={labels.clear}
              aria-label={labels.clear}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
        <div className="flex items-center gap-1">
          {PRESET_COLORS.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => {
                setColor(swatch);
                setTool("pen");
              }}
              style={{ backgroundColor: swatch }}
              className={`h-4 w-4 rounded-full border ${
                color === swatch && tool === "pen"
                  ? "ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100"
                  : "border-slate-300 dark:border-slate-600"
              }`}
              aria-label={swatch}
            />
          ))}
        </div>
        <div className="flex items-center gap-1">
          {LINE_WIDTHS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setLineWidth(w)}
              className={`rounded border px-1.5 py-0.5 text-[10px] ${
                lineWidth === w
                  ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                  : "border-slate-300 dark:border-slate-700"
              }`}
            >
              {w}px
            </button>
          ))}
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative min-h-56 flex-1 overflow-hidden rounded border border-dashed border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900/40"
      >
        {!hasInk && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-[11px] text-slate-400">
            {labels.emptyHint}
          </span>
        )}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="h-full w-full touch-none cursor-crosshair"
        />
      </div>
          </div>
        )}

      {onChangeTags && (
        <div className="flex flex-wrap items-center gap-1 rounded border border-slate-200 bg-slate-50/70 px-2 py-1 dark:border-slate-800 dark:bg-slate-900/50">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] text-slate-800 dark:bg-slate-800 dark:text-slate-200"
            >
              <span>#{tag}</span>
              <button
                type="button"
                onClick={() =>
                  onChangeTags(tags.filter((t) => t !== tag))
                }
                className="leading-none opacity-70 hover:opacity-100"
              >
                ×
              </button>
            </span>
          ))}
          <input
            type="text"
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                const cleaned = normalizeTagName(tagDraft);
                if (
                  cleaned &&
                  !tags.some(
                    (t) =>
                      normalizeTagName(t).toLocaleLowerCase("tr") ===
                      cleaned.toLocaleLowerCase("tr"),
                  )
                ) {
                  onChangeTags([...tags, cleaned]);
                }
                setTagDraft("");
              }
            }}
            placeholder="#etiket..."
            className="min-w-20 flex-1 bg-transparent px-1 py-0.5 text-[10px] focus:outline-none"
          />
        </div>
      )}
      </div>
    </div>
  );
}

interface ScratchpadEntry {
  storageKey: string;
  sourceKey: string;
  page: number;
  dataUrl: string;
}

export function ScratchpadAllWorksGallery({
  pageLabel,
  emptyLabel,
  onSelectEntry,
}: {
  pageLabel: string;
  emptyLabel: string;
  onSelectEntry: (sourceKey: string, page: number) => void;
}) {
  const entries: ScratchpadEntry[] = [];
  const prefix = "logostable.scratchpad.v1::";
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const rest = key.slice(prefix.length);
      const sep = rest.lastIndexOf("::");
      if (sep <= 0) continue;
      const sourceKey = rest.slice(0, sep);
      const page = Number(rest.slice(sep + 2));
      const dataUrl = window.localStorage.getItem(key);
      if (!dataUrl || !Number.isFinite(page) || page < 1) continue;
      entries.push({ storageKey: key, sourceKey, page, dataUrl });
    }
  } catch {
    // Ignore storage errors.
  }

  entries.sort((a, b) => {
    const cmp = a.sourceKey.localeCompare(b.sourceKey, "tr");
    return cmp !== 0 ? cmp : a.page - b.page;
  });

  if (entries.length === 0) {
    return <p className="text-xs text-slate-500">{emptyLabel}</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-2.5">
      {entries.map((entry) => (
        <button
          key={entry.storageKey}
          type="button"
          onClick={() => onSelectEntry(entry.sourceKey, entry.page)}
          className="group overflow-hidden rounded border border-slate-200 bg-white text-left transition-shadow hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            <span className="truncate">
              {entry.sourceKey.replace(/\.pdf$/i, "")}
            </span>
            <span className="shrink-0">
              {pageLabel} {entry.page}
            </span>
          </div>
          <img
            src={entry.dataUrl}
            alt={`${entry.sourceKey} ${entry.page}`}
            className="h-28 w-full object-contain bg-white dark:bg-slate-900/60"
          />
        </button>
      ))}
    </div>
  );
}
