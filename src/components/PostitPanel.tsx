import { useEffect, useRef, useState } from "react";
import { MapPin, Pencil, Plus, StickyNote, Trash2 } from "lucide-react";
import type { DeskTagDef } from "./TagsPanel";
import { normalizeTagName } from "../lib/tagFormat";

export type DeskPostitColor = "amber" | "rose" | "sky" | "emerald" | "violet";

export interface DeskPostitItem {
  id: string;
  text: string;
  color: DeskPostitColor;
  page: number;
  sourceName?: string;
  anchorXRatio?: number;
  anchorYRatio?: number;
  tags: string[];
  createdAt: number;
}

const POSTIT_COLORS: Record<
  DeskPostitColor,
  { card: string; dot: string; border: string }
> = {
  amber: {
    card: "bg-amber-100/90 text-amber-950 dark:bg-amber-950/50 dark:text-amber-100",
    border: "border-amber-300 dark:border-amber-700/70",
    dot: "bg-amber-400",
  },
  rose: {
    card: "bg-rose-100/90 text-rose-950 dark:bg-rose-950/50 dark:text-rose-100",
    border: "border-rose-300 dark:border-rose-700/70",
    dot: "bg-rose-400",
  },
  sky: {
    card: "bg-sky-100/90 text-sky-950 dark:bg-sky-950/50 dark:text-sky-100",
    border: "border-sky-300 dark:border-sky-700/70",
    dot: "bg-sky-400",
  },
  emerald: {
    card: "bg-emerald-100/90 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100",
    border: "border-emerald-300 dark:border-emerald-700/70",
    dot: "bg-emerald-400",
  },
  violet: {
    card: "bg-violet-100/90 text-violet-950 dark:bg-violet-950/50 dark:text-violet-100",
    border: "border-violet-300 dark:border-violet-700/70",
    dot: "bg-violet-400",
  },
};

const COLOR_KEYS: DeskPostitColor[] = [
  "amber",
  "rose",
  "sky",
  "emerald",
  "violet",
];

interface PostitPanelProps {
  postits: DeskPostitItem[];
  highlightedPostitId?: string | null;
  availableTags?: DeskTagDef[];
  showSourceName?: boolean;
  labels: {
    placeholder: string;
    add: string;
    empty: string;
    page: string;
    edit: string;
    delete: string;
    save: string;
    cancel: string;
  };
  onAddPostit: (payload: {
    text: string;
    color: DeskPostitColor;
    tags: string[];
  }) => void;
  onUpdatePostit: (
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
  onDeletePostit: (id: string) => void;
  onEditChange?: (id: string | null) => void;
  onJumpToSourcePage?: (sourceName: string | undefined, page: number) => void;
}

export function PostitPanel({
  postits,
  highlightedPostitId = null,
  availableTags = [],
  showSourceName = false,
  labels,
  onAddPostit,
  onUpdatePostit,
  onDeletePostit,
  onEditChange,
  onJumpToSourcePage,
}: PostitPanelProps) {
  const [draft, setDraft] = useState("");
  const [draftColor, setDraftColor] = useState<DeskPostitColor>("amber");
  const [draftTagInput, setDraftTagInput] = useState("");
  const [draftTags, setDraftTags] = useState<string[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editColor, setEditColor] = useState<DeskPostitColor>("amber");
  const [editPage, setEditPage] = useState(1);
  const [editTags, setEditTags] = useState<string[]>([]);
  const [editTagInput, setEditTagInput] = useState("");
  const [editXRatio, setEditXRatio] = useState<number>(0.85);
  const [editYRatio, setEditYRatio] = useState<number>(0.2);
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());

  useEffect(() => {
    if (!highlightedPostitId) return;
    const el = cardRefs.current.get(highlightedPostitId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [highlightedPostitId]);

  function resolveTagColor(tagName: string): string | undefined {
    const lower = tagName.toLocaleLowerCase("tr");
    return availableTags.find(
      (t) => t.name.toLocaleLowerCase("tr") === lower,
    )?.color;
  }

  function parseTagTokens(raw: string): string[] {
    return raw
      .split(",")
      .map((part) => normalizeTagName(part))
      .filter(Boolean);
  }

  function mergeTags(existing: string[], raw: string): string[] {
    const next = [...existing];
    for (const token of parseTagTokens(raw)) {
      if (
        !next.some(
          (t) => t.toLocaleLowerCase("tr") === token.toLocaleLowerCase("tr"),
        )
      ) {
        next.push(token);
      }
    }
    return next;
  }

  function addTagToList(
    raw: string,
    list: string[],
    setList: (next: string[]) => void,
    clearInput: () => void,
  ) {
    const next = mergeTags(list, raw);
    if (next.length !== list.length) {
      setList(next);
    }
    clearInput();
  }

  function startEdit(item: DeskPostitItem) {
    setEditingId(item.id);
    onEditChange?.(item.id);
    setEditText(item.text);
    setEditColor(item.color);
    setEditPage(item.page);
    setEditXRatio(item.anchorXRatio ?? 0.85);
    setEditYRatio(item.anchorYRatio ?? 0.2);
    setEditTags(item.tags ?? []);
    setEditTagInput("");
  }

  return (
    <div className="space-y-3">
      <form
        className={`space-y-2 rounded-md border p-2.5 shadow-xs ${POSTIT_COLORS[draftColor].border} ${POSTIT_COLORS[draftColor].card}`}
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = draft.trim();
          if (!trimmed) return;
          onAddPostit({
            text: trimmed,
            color: draftColor,
            tags: mergeTags(draftTags, draftTagInput),
          });
          setDraft("");
          setDraftTags([]);
          setDraftTagInput("");
        }}
      >
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={labels.placeholder}
          rows={2}
          className="w-full resize-y rounded border border-black/10 bg-white/60 p-1.5 text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none dark:border-white/10 dark:bg-black/25 dark:text-slate-100 dark:placeholder:text-slate-400"
        />

        <div className="flex flex-wrap items-center gap-1">
          {draftTags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded bg-black/10 px-1.5 py-0.5 text-[10px] dark:bg-white/15"
            >
              <span>#{tag}</span>
              <button
                type="button"
                onClick={() =>
                  setDraftTags((prev) => prev.filter((t) => t !== tag))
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
            value={draftTagInput}
            onChange={(e) => setDraftTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addTagToList(draftTagInput, draftTags, setDraftTags, () =>
                  setDraftTagInput(""),
                );
              }
            }}
            placeholder="#etiket..."
            className="min-w-20 flex-1 rounded border border-black/10 bg-white/50 px-1.5 py-0.5 text-[10px] focus:outline-none dark:border-white/10 dark:bg-black/20"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {COLOR_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setDraftColor(key)}
                aria-label={key}
                className={`h-4 w-4 rounded-full border border-black/20 transition-transform ${POSTIT_COLORS[key].dot} ${
                  draftColor === key
                    ? "scale-110 ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100"
                    : "opacity-75 hover:opacity-100"
                }`}
              />
            ))}
          </div>
          <button
            type="submit"
            disabled={!draft.trim()}
            className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white disabled:opacity-45 dark:bg-slate-100 dark:text-slate-900"
          >
            <Plus className="h-3 w-3" />
            <span>{labels.add}</span>
          </button>
        </div>
      </form>

      {postits.length === 0 ? (
        <div className="flex flex-col items-center gap-1.5 py-6 text-center text-xs text-slate-500">
          <StickyNote className="h-5 w-5 opacity-50" />
          <p>{labels.empty}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5">
          {postits.map((item) => {
            const palette = POSTIT_COLORS[item.color] ?? POSTIT_COLORS.amber;
            const isEditing = editingId === item.id;

            if (isEditing) {
              return (
                <form
                  key={item.id}
                  className={`space-y-2 rounded-md border p-2.5 text-xs shadow-sm ${palette.border} ${palette.card}`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = editText.trim();
                    if (!trimmed) return;
                    onUpdatePostit(item.id, {
                      text: trimmed,
                      color: editColor,
                      page: Math.max(1, Math.floor(editPage) || item.page),
                      anchorXRatio: Math.min(0.96, Math.max(0.04, editXRatio)),
                      anchorYRatio: Math.min(0.96, Math.max(0.04, editYRatio)),
                      tags: mergeTags(editTags, editTagInput),
                    });
                    setEditTagInput("");
                    setEditingId(null);
                    onEditChange?.(null);
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {COLOR_KEYS.map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setEditColor(key)}
                          aria-label={key}
                          className={`h-3.5 w-3.5 rounded-full border border-black/20 ${POSTIT_COLORS[key].dot} ${
                            editColor === key
                              ? "ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100"
                              : "opacity-70"
                          }`}
                        />
                      ))}
                    </div>
                    <label className="flex items-center gap-1 text-[10px]">
                      <span>{labels.page}</span>
                      <input
                        type="number"
                        min={1}
                        value={editPage}
                        onChange={(e) =>
                          setEditPage(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-12 rounded border border-black/15 bg-white/70 px-1 py-0.5 text-xs dark:border-white/15 dark:bg-black/30"
                      />
                    </label>
                  </div>
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    rows={3}
                    className="w-full resize-y rounded border border-black/15 bg-white/70 p-1.5 text-xs dark:border-white/15 dark:bg-black/30"
                  />
                  <div className="flex flex-wrap items-center gap-1">
                    {editTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded bg-black/10 px-1.5 py-0.5 text-[10px] dark:bg-white/15"
                      >
                        <span>#{tag}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditTags((prev) => prev.filter((t) => t !== tag))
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
                      value={editTagInput}
                      onChange={(e) => setEditTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                          e.preventDefault();
                          addTagToList(editTagInput, editTags, setEditTags, () =>
                            setEditTagInput(""),
                          );
                        }
                      }}
                      placeholder="#etiket..."
                      className="min-w-20 flex-1 rounded border border-black/10 bg-white/50 px-1.5 py-0.5 text-[10px] dark:border-white/10 dark:bg-black/20"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px]">
                    <label className="flex items-center gap-1">
                      <span>X%</span>
                      <input
                        type="number"
                        min={4}
                        max={96}
                        value={Math.round(editXRatio * 100)}
                        onChange={(e) =>
                          setEditXRatio(
                            Math.min(0.96, Math.max(0.04, (Number(e.target.value) || 50) / 100)),
                          )
                        }
                        className="w-12 rounded border border-black/15 bg-white/70 px-1 py-0.5 text-xs dark:border-white/15 dark:bg-black/30"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      <span>Y%</span>
                      <input
                        type="number"
                        min={4}
                        max={96}
                        value={Math.round(editYRatio * 100)}
                        onChange={(e) =>
                          setEditYRatio(
                            Math.min(0.96, Math.max(0.04, (Number(e.target.value) || 20) / 100)),
                          )
                        }
                        className="w-12 rounded border border-black/15 bg-white/70 px-1 py-0.5 text-xs dark:border-white/15 dark:bg-black/30"
                      />
                    </label>
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        onEditChange?.(null);
                      }}
                      className="rounded border border-black/20 px-2 py-0.5 text-[11px] dark:border-white/20"
                    >
                      {labels.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={!editText.trim()}
                      className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                    >
                      {labels.save}
                    </button>
                  </div>
                </form>
              );
            }

            const isHighlighted = highlightedPostitId === item.id;

            return (
              <article
                key={item.id}
                ref={(el) => {
                  if (el) cardRefs.current.set(item.id, el);
                  else cardRefs.current.delete(item.id);
                }}
                className={`group relative rounded-md border p-2.5 text-xs shadow-sm transition-shadow hover:shadow-md ${palette.border} ${palette.card} ${
                  isHighlighted
                    ? "ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100"
                    : ""
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px]">
                  <button
                    type="button"
                    onClick={() =>
                      onJumpToSourcePage?.(item.sourceName, item.page)
                    }
                    className="inline-flex min-w-0 items-center gap-1 rounded bg-black/10 px-1.5 py-0.5 font-medium hover:bg-black/15 dark:bg-white/15 dark:hover:bg-white/20"
                    title={
                      item.sourceName
                        ? `${item.sourceName} · ${labels.page} ${item.page}`
                        : `${labels.page} ${item.page}`
                    }
                  >
                    <MapPin className="h-2.5 w-2.5 shrink-0 opacity-75" />
                    {showSourceName && item.sourceName && (
                      <span className="max-w-36 truncate">
                        {item.sourceName.replace(/\.pdf$/i, "")} ·
                      </span>
                    )}
                    <span className="shrink-0">
                      {labels.page} {item.page}
                    </span>
                    {typeof item.anchorXRatio === "number" &&
                      typeof item.anchorYRatio === "number" && (
                        <span className="shrink-0 opacity-65">
                          ({Math.round(item.anchorXRatio * 100)}%,{" "}
                          {Math.round(item.anchorYRatio * 100)}%)
                        </span>
                      )}
                  </button>

                  <div className="flex shrink-0 items-center gap-1 opacity-75 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                    {confirmDeleteId === item.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeletePostit(item.id);
                          }}
                          className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-medium text-white hover:bg-red-700"
                        >
                          {labels.delete}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded border border-black/20 px-1.5 py-0.5 text-[10px] hover:bg-black/10 dark:border-white/20 dark:hover:bg-white/15"
                        >
                          {labels.cancel}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            startEdit(item);
                          }}
                          className="rounded p-1 hover:bg-black/10 dark:hover:bg-white/15"
                          title={labels.edit}
                          aria-label={labels.edit}
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="rounded p-1 hover:bg-red-500/20 hover:text-red-700 dark:hover:text-red-300"
                          title={labels.delete}
                          aria-label={labels.delete}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <p className="whitespace-pre-wrap leading-relaxed">
                  {item.text}
                </p>

                {item.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.tags.map((tag) => {
                      const tagColor = resolveTagColor(tag);
                      return (
                        <span
                          key={tag}
                          style={
                            tagColor
                              ? {
                                  backgroundColor: `${tagColor}22`,
                                  borderColor: tagColor,
                                }
                              : undefined
                          }
                          className="rounded border border-black/15 bg-black/5 px-1.5 py-0.5 text-[10px] dark:border-white/15 dark:bg-white/10"
                        >
                          #{tag}
                        </span>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
