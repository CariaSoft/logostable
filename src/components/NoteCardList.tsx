import { useEffect, useRef, useState } from "react";
import { Pencil, Quote, StickyNote, Trash2 } from "lucide-react";
import type { DeskTagDef } from "./TagsPanel";
import { normalizeTagName } from "../lib/tagFormat";

function AutoSizedTextarea({
  value,
  onChange,
  placeholder,
  splitHalf,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  splitHalf?: boolean;
  className: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const resize = () => {
      el.style.height = "auto";
      const ratio = splitHalf ? 0.36 : 0.72;
      const maxHeight = Math.max(96, Math.floor(window.innerHeight * ratio));
      const nextHeight = Math.min(el.scrollHeight, maxHeight);
      el.style.height = `${nextHeight}px`;
      el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [value, splitHalf]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={className}
    />
  );
}

export type DeskNoteKind = "note" | "quote";

export interface DeskNoteItem {
  id: string;
  page: number;
  text: string;
  kind?: DeskNoteKind;
  quoteText?: string;
  sourceName?: string;
  anchorXRatio?: number;
  anchorYRatio?: number;
  tags: string[];
}

interface NoteCardListProps {
  notes: DeskNoteItem[];
  highlightedNoteId?: string | null;
  availableTags?: DeskTagDef[];
  labels: {
    empty: string;
    page: string;
    kindNote: string;
    kindQuote: string;
    kindQuoteNote: string;
    filterAll: string;
    filterQuotes: string;
    filterNotes: string;
    edit: string;
    delete: string;
    save: string;
    cancel: string;
    commentPlaceholder: string;
  };
  onJumpToPage?: (page: number) => void;
  onJumpToSourcePage?: (
    sourceName: string | undefined,
    page: number,
    noteId?: string,
  ) => void;
  onEditChange?: (id: string | null) => void;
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
  onDeleteNote: (id: string) => void;
}

export function NoteCardList({
  notes,
  highlightedNoteId = null,
  availableTags = [],
  labels,
  onJumpToPage,
  onJumpToSourcePage,
  onEditChange,
  onUpdateNote,
  onDeleteNote,
}: NoteCardListProps) {
  const [filter, setFilter] = useState<"all" | DeskNoteKind>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editKind, setEditKind] = useState<DeskNoteKind>("note");
  const [editPage, setEditPage] = useState<number>(1);
  const [editQuote, setEditQuote] = useState("");
  const [editText, setEditText] = useState("");
  const [editTags, setEditTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());

  useEffect(() => {
    if (!highlightedNoteId) return;
    const el = cardRefs.current.get(highlightedNoteId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [highlightedNoteId]);

  const quoteCount = notes.filter((n) => n.kind === "quote").length;
  const noteCount = notes.filter(
    (n) =>
      n.kind !== "quote" ||
      (Boolean(n.quoteText) && n.text.trim() !== n.quoteText?.trim()),
  ).length;
  const filtered = notes.filter((item) => {
    if (filter === "all") return true;
    const isQuote = item.kind === "quote";
    const hasNote =
      !isQuote ||
      (Boolean(item.quoteText) && item.text.trim() !== item.quoteText?.trim());
    return filter === "quote" ? isQuote : hasNote;
  });

  function startEdit(note: DeskNoteItem) {
    const isQuote = note.kind === "quote";
    const quoteVal = note.quoteText ?? "";
    const hasSeparateComment =
      isQuote && quoteVal.trim().length > 0 && note.text.trim() !== quoteVal.trim();
    setEditingId(note.id);
    onEditChange?.(note.id);
    onJumpToPage?.(note.page);
    setEditKind(isQuote ? "quote" : "note");
    setEditPage(note.page);
    setEditQuote(quoteVal);
    setEditText(hasSeparateComment ? note.text : isQuote ? "" : note.text);
    setEditTags(note.tags ?? []);
    setTagDraft("");
  }

  return (
    <div className="space-y-2">
      {notes.length > 0 && (
        <div className="flex flex-wrap gap-1 text-[10px]">
          {(
            [
              ["all", `${labels.filterAll} (${notes.length})`],
              ["quote", `${labels.filterQuotes} (${quoteCount})`],
              ["note", `${labels.filterNotes} (${noteCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded border px-2 py-0.5 transition-colors ${
                filter === key
                  ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                  : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="text-xs text-slate-500">{labels.empty}</p>
      ) : (
        filtered.map((note) => {
          const isQuote = note.kind === "quote";
          const isEditing = editingId === note.id;

          if (isEditing) {
            return (
              <form
                key={note.id}
                className="space-y-2 rounded border border-slate-300 bg-slate-50 p-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                onSubmit={(event) => {
                  event.preventDefault();
                  const trimmedText = editText.trim();
                  const trimmedQuote = editQuote.trim();
                  if (!trimmedText && !trimmedQuote) return;
                  const pendingTag = normalizeTagName(tagDraft.replace(/,/g, ""));
                  const nextTags =
                    pendingTag &&
                    !editTags.some(
                      (t) =>
                        normalizeTagName(t).toLocaleLowerCase("tr") ===
                        pendingTag.toLocaleLowerCase("tr"),
                    )
                      ? [...editTags, pendingTag]
                      : editTags;
                  onUpdateNote(note.id, {
                    page: Math.max(1, Math.floor(editPage) || note.page),
                    kind: editKind,
                    quoteText:
                      editKind === "quote"
                        ? trimmedQuote || trimmedText
                        : undefined,
                    text: trimmedText || trimmedQuote,
                    tags: nextTags,
                  });
                  setEditingId(null);
                  onEditChange?.(null);
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditKind("note")}
                      className={`rounded border px-2 py-0.5 text-[10px] ${
                        editKind === "note"
                          ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                          : "border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      {labels.kindNote}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditKind("quote")}
                      className={`rounded border px-2 py-0.5 text-[10px] ${
                        editKind === "quote"
                          ? "border-amber-600 bg-amber-600 text-white"
                          : "border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      {labels.kindQuote}
                    </button>
                  </div>
                  <label className="flex items-center gap-1 text-[10px] text-slate-500">
                    <span>{labels.page}</span>
                    <input
                      type="number"
                      min={1}
                      value={editPage}
                      onChange={(e) =>
                        setEditPage(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-14 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                </div>

                {editKind === "quote" && (
                  <AutoSizedTextarea
                    value={editQuote}
                    onChange={setEditQuote}
                    splitHalf
                    className="w-full resize-none rounded border border-amber-500/40 bg-white p-1.5 text-xs italic dark:bg-slate-950"
                  />
                )}

                <AutoSizedTextarea
                  value={editText}
                  onChange={setEditText}
                  splitHalf={editKind === "quote"}
                  placeholder={
                    editKind === "quote" ? labels.commentPlaceholder : undefined
                  }
                  className="w-full resize-none rounded border border-slate-300 bg-white p-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />

                <div className="space-y-1">
                  <div className="flex flex-wrap gap-1">
                    {editTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setEditTags((prev) => prev.filter((t) => t !== tag))
                        }
                        className="inline-flex items-center gap-1 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] dark:bg-slate-800"
                      >
                        <span>{tag}</span>
                        <span>×</span>
                      </button>
                    ))}
                    {availableTags
                      .filter(
                        (def) =>
                          !editTags.some(
                            (t) =>
                              t.toLocaleLowerCase("tr") ===
                              def.name.toLocaleLowerCase("tr"),
                          ),
                      )
                      .slice(0, 8)
                      .map((def) => (
                        <button
                          key={def.name}
                          type="button"
                          onClick={() =>
                            setEditTags((prev) => [...prev, def.name])
                          }
                          className="inline-flex items-center gap-1 rounded border border-dashed border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          {def.color && (
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: def.color }}
                            />
                          )}
                          <span>+ {def.name}</span>
                        </button>
                      ))}
                  </div>
                  <div className="flex gap-1">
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
                          const next = normalizeTagName(tagDraft.replace(/,/g, ""));
                          if (
                            next &&
                            !editTags.some(
                              (t) =>
                                normalizeTagName(t).toLocaleLowerCase("tr") ===
                                next.toLocaleLowerCase("tr"),
                            )
                          ) {
                            setEditTags((prev) => [...prev, next]);
                          }
                          setTagDraft("");
                        }
                      }}
                      placeholder="etiket..."
                      className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="submit"
                    className="flex-1 rounded bg-slate-900 px-2 py-1 font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                  >
                    {labels.save}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      onEditChange?.(null);
                    }}
                    className="rounded border border-slate-300 px-2 py-1 dark:border-slate-700"
                  >
                    {labels.cancel}
                  </button>
                </div>
              </form>
            );
          }

          const hasSeparateComment =
            isQuote &&
            Boolean(note.quoteText) &&
            note.text.trim() !== note.quoteText?.trim();

          const isHighlighted = highlightedNoteId === note.id;

          return (
            <article
              key={note.id}
              ref={(el) => {
                if (el) cardRefs.current.set(note.id, el);
                else cardRefs.current.delete(note.id);
              }}
              className={`group rounded p-2 text-xs transition-all ${
                isHighlighted
                  ? isQuote
                    ? "border-2 border-amber-500 ring-2 ring-amber-500/40 bg-amber-50/40 dark:bg-amber-950/15"
                    : "border-2 border-slate-400 ring-2 ring-slate-400/40 dark:border-slate-500"
                  : isQuote
                    ? "border border-amber-500/40 border-l-4 border-l-amber-500 bg-amber-50/40 dark:bg-amber-950/15"
                    : "border border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-1 text-[10px] text-slate-500">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-semibold ${
                      isQuote
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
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
                    {isQuote
                      ? hasSeparateComment
                        ? labels.kindQuoteNote
                        : labels.kindQuote
                      : labels.kindNote}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onJumpToSourcePage
                        ? onJumpToSourcePage(note.sourceName, note.page, note.id)
                        : onJumpToPage?.(note.page)
                    }
                    className="rounded px-1 py-0.5 font-medium hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                    title={
                      note.sourceName
                        ? `${note.sourceName} · ${labels.page} ${note.page}`
                        : `${labels.page} ${note.page}`
                    }
                  >
                    {labels.page} {note.page}
                  </button>
                  {note.sourceName && (
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToSourcePage
                          ? onJumpToSourcePage(note.sourceName, note.page, note.id)
                          : onJumpToPage?.(note.page)
                      }
                      className="truncate text-[9px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      title={note.sourceName}
                    >
                      · {note.sourceName.replace(/\.pdf$/i, "")}
                    </button>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                  {confirmDeleteId === note.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteNote(note.id);
                        }}
                        className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-medium text-white hover:bg-red-700"
                      >
                        {labels.delete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] hover:bg-slate-200/80 dark:border-slate-700 dark:hover:bg-slate-800"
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
                          startEdit(note);
                        }}
                        className="rounded p-1 hover:bg-slate-200/80 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                        title={labels.edit}
                        aria-label={labels.edit}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(note.id)}
                        className="rounded p-1 hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400"
                        title={labels.delete}
                        aria-label={labels.delete}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isQuote && note.quoteText ? (
                <>
                  <blockquote className="whitespace-pre-wrap text-slate-700 italic dark:text-slate-200">
                    “{note.quoteText}”
                  </blockquote>
                  {hasSeparateComment && (
                    <p className="mt-1.5 whitespace-pre-wrap border-t border-amber-500/20 pt-1.5 text-slate-900 dark:text-slate-100">
                      {note.text}
                    </p>
                  )}
                </>
              ) : (
                <p className="whitespace-pre-wrap">{note.text}</p>
              )}
              {note.tags.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {note.tags.map((tag) => {
                    const color = availableTags.find(
                      (d) =>
                        d.name.toLocaleLowerCase("tr") ===
                        tag.toLocaleLowerCase("tr"),
                    )?.color;
                    return (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {color && (
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                        )}
                        <span>{tag}</span>
                      </span>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}
