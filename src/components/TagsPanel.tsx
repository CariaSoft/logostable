import { useMemo, useState } from "react";
import { FileText, PenTool, Plus, Quote, StickyNote } from "lucide-react";
import type { DeskNoteItem } from "./NoteCardList";
import type { DeskPostitItem } from "./PostitPanel";
import { normalizeTagName } from "../lib/tagFormat";

export interface DeskTagDef {
  name: string;
  color?: string;
}

export type TagCategoryFilter = "all" | "quote" | "note" | "postit" | "scratchpad";

export const SPECIAL_TAG_COLORS = [
  "#84cc16", // Yeşil (Okundu)
  "#818cf8", // İndigo
  "#c084fc", // Mor
  "#38bdf8", // Mavi
  "#ef4444", // Kırmızı (OKUNACAK)
  "#f59e0b", // Turuncu
];

interface TagsPanelProps {
  side: "left" | "right";
  notes: DeskNoteItem[];
  postits?: DeskPostitItem[];
  tagDefs: DeskTagDef[];
  scratchpadTags: Record<string, string[]>;
  showSourceName?: boolean;
  labels: {
    quotes: string;
    notes: string;
    postits: string;
    scratchpad: string;
    searchPlaceholder: string;
    newTagPlaceholder: string;
    addTag: string;
    noColor: string;
    emptyTags: string;
    noResults: string;
    tryAllWorks: string;
    page: string;
  };
  onSaveTagDef: (tag: DeskTagDef) => void;
  onJumpToPage?: (page: number) => void;
  onJumpToSourcePage?: (
    sourceName: string | undefined,
    page: number,
    noteId?: string,
    postitId?: string,
    targetPanel?: "notes" | "postit" | "scratchpad",
  ) => void;
  onSwitchToAllWorks?: () => void;
}

export function TagsPanel({
  side,
  notes,
  postits = [],
  tagDefs,
  scratchpadTags,
  showSourceName = false,
  labels,
  onSaveTagDef,
  onJumpToPage,
  onJumpToSourcePage,
  onSwitchToAllWorks,
}: TagsPanelProps) {
  const [category, setCategory] = useState<TagCategoryFilter>("all");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState<string | undefined>(undefined);

  const colorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const def of tagDefs) {
      if (def.color) map.set(def.name.toLocaleLowerCase("tr"), def.color);
    }
    return map;
  }, [tagDefs]);

  const allTags = useMemo(() => {
    const names = new Map<string, string>();
    const addName = (raw: string) => {
      const normalized = normalizeTagName(raw);
      if (!normalized) return;
      const key = normalized.toLocaleLowerCase("tr");
      if (!names.has(key)) names.set(key, normalized);
    };

    if (category === "all") {
      for (const def of tagDefs) addName(def.name);
    }
    if (category === "all" || category === "quote") {
      for (const n of notes) {
        if (n.kind === "quote") n.tags.forEach(addName);
      }
    }
    if (category === "all" || category === "note") {
      for (const n of notes) {
        if (n.kind !== "quote" || (n.quoteText && n.text.trim() !== n.quoteText.trim())) {
          n.tags.forEach(addName);
        }
      }
    }
    if (category === "all" || category === "postit") {
      for (const p of postits) {
        p.tags.forEach(addName);
      }
    }
    if (category === "all" || category === "scratchpad") {
      for (const tags of Object.values(scratchpadTags)) {
        tags.forEach(addName);
      }
    }

    const q = query.trim().toLocaleLowerCase("tr");
    return Array.from(names.entries())
      .map(([key, display]) => ({
        key,
        name: display,
        color: colorMap.get(key),
      }))
      .filter((t) => !q || t.key.includes(q))
      .sort((a, b) => {
        if (Boolean(a.color) !== Boolean(b.color)) return a.color ? -1 : 1;
        return a.name.localeCompare(b.name, "tr");
      });
  }, [category, colorMap, notes, postits, query, scratchpadTags, tagDefs]);

  const normalizeTag = (raw: string) =>
    raw.trim().replace(/^#+/, "").trim().toLocaleLowerCase("tr");

  const matchingOnlyNotes = useMemo(() => {
    if (!selectedTag) return [];
    if (category !== "all" && category !== "note") return [];
    const target = normalizeTag(selectedTag);
    return notes.filter((n) => {
      const hasTag = n.tags.some((t) => normalizeTag(t) === target);
      if (!hasTag) return false;
      return (
        n.kind !== "quote" ||
        (Boolean(n.quoteText) && n.text.trim() !== n.quoteText?.trim())
      );
    });
  }, [category, notes, selectedTag]);

  const matchingQuotes = useMemo(() => {
    if (!selectedTag) return [];
    if (category !== "all" && category !== "quote") return [];
    const target = normalizeTag(selectedTag);
    return notes.filter(
      (n) =>
        n.kind === "quote" &&
        n.tags.some((t) => normalizeTag(t) === target),
    );
  }, [category, notes, selectedTag]);

  const matchingPostits = useMemo(() => {
    if (!selectedTag) return [];
    if (category !== "all" && category !== "postit") return [];
    const target = normalizeTag(selectedTag);
    return postits.filter((p) =>
      p.tags.some((t) => normalizeTag(t) === target),
    );
  }, [category, postits, selectedTag]);

  const matchingScratchpads = useMemo(() => {
    if (!selectedTag) return [];
    if (category !== "all" && category !== "scratchpad") return [];
    const target = normalizeTag(selectedTag);
    const results: { key: string; sourceKey: string; page: number }[] = [];
    for (const [key, tags] of Object.entries(scratchpadTags)) {
      if (!tags.some((t) => normalizeTag(t) === target)) continue;
      const sep = key.lastIndexOf("::");
      if (sep <= 0) continue;
      const sourceKey = key.slice(0, sep);
      const page = Number(key.slice(sep + 2));
      if (!Number.isFinite(page) || page < 1) continue;
      results.push({ key, sourceKey, page });
    }
    return results.sort((a, b) => a.page - b.page);
  }, [category, scratchpadTags, selectedTag]);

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
          ["quote", Quote, labels.quotes],
          ["note", FileText, labels.notes],
          ["postit", StickyNote, labels.postits],
          ["scratchpad", PenTool, labels.scratchpad],
        ] as const
      ).map(([key, Icon, title]) => {
        const active = category === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => setCategory(active ? "all" : key)}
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
      className={`flex min-h-0 flex-1 gap-2 ${
        side === "left" ? "flex-row" : "flex-row-reverse"
      }`}
    >
      {subRail}

      <div className="flex min-w-0 flex-1 flex-col gap-2.5 overflow-y-auto">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={labels.searchPlaceholder}
          className="w-full rounded border border-slate-300 bg-transparent px-2 py-1 text-xs dark:border-slate-700"
        />

        <form
          className="space-y-1.5 rounded border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-900/50"
          onSubmit={(e) => {
            e.preventDefault();
            const normalized = normalizeTagName(newTagName);
            if (!normalized) return;
            onSaveTagDef({ name: normalized, color: newTagColor });
            setNewTagName("");
            setNewTagColor(undefined);
          }}
        >
          <div className="flex gap-1">
            <input
              type="text"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder={labels.newTagPlaceholder}
              className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={!newTagName.trim()}
              className="flex shrink-0 items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[11px] font-medium text-white disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900"
              title={labels.addTag}
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNewTagColor(undefined)}
              className={`rounded border px-1.5 py-0.5 text-[10px] ${
                !newTagColor
                  ? "border-slate-900 bg-slate-200 font-medium dark:border-slate-100 dark:bg-slate-700"
                  : "border-slate-300 text-slate-500 dark:border-slate-700"
              }`}
            >
              {labels.noColor}
            </button>
            {SPECIAL_TAG_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setNewTagColor(hex)}
                style={{ backgroundColor: hex }}
                className={`h-3.5 w-3.5 rounded-full border ${
                  newTagColor === hex
                    ? "ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100"
                    : "border-slate-300 dark:border-slate-600"
                }`}
                aria-label={hex}
              />
            ))}
          </div>
        </form>

        {allTags.length === 0 ? (
          <p className="text-xs text-slate-500">{labels.emptyTags}</p>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs">
            {allTags.map((tag) => {
              const isSelected = selectedTag === tag.key;
              return (
                <button
                  key={tag.key}
                  type="button"
                  onClick={() => setSelectedTag(isSelected ? null : tag.key)}
                  style={
                    isSelected
                      ? {
                          backgroundColor: tag.color ?? "#0f172a",
                          color: "#ffffff",
                        }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-left transition-colors ${
                    isSelected
                      ? "font-semibold shadow-xs"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {tag.color && (
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: isSelected ? "transparent" : tag.color,
                        border: isSelected
                          ? "1.5px solid #ffffff"
                          : undefined,
                      }}
                    />
                  )}
                  <span>{tag.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {selectedTag && (
          <div className="space-y-3 border-t border-slate-200 pt-2 dark:border-slate-800">
            {matchingOnlyNotes.length === 0 &&
              matchingQuotes.length === 0 &&
              matchingPostits.length === 0 &&
              matchingScratchpads.length === 0 && (
                <div className="space-y-1.5 text-xs text-slate-500">
                  <p>{labels.noResults}</p>
                  {!showSourceName && onSwitchToAllWorks && (
                    <button
                      type="button"
                      onClick={onSwitchToAllWorks}
                      className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {labels.tryAllWorks}
                    </button>
                  )}
                </div>
              )}

            {matchingOnlyNotes.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {labels.notes} ({matchingOnlyNotes.length})
                </h3>
                {matchingOnlyNotes.map((note, idx) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() =>
                      onJumpToSourcePage
                        ? onJumpToSourcePage(
                            note.sourceName,
                            note.page,
                            note.id,
                            undefined,
                            "notes",
                          )
                        : onJumpToPage?.(note.page)
                    }
                    className="block w-full rounded border border-slate-200 p-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                  >
                    <div className="mb-0.5 flex items-center gap-1 text-[10px] font-medium text-slate-500">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {idx + 1}.
                      </span>
                      {showSourceName && note.sourceName && (
                        <span className="truncate font-semibold text-slate-700 dark:text-slate-300">
                          {note.sourceName.replace(/\.pdf$/i, "")} ·
                        </span>
                      )}
                      <span className="shrink-0">
                        {labels.page} {note.page}
                      </span>
                    </div>
                    <p className="line-clamp-2">{note.text}</p>
                  </button>
                ))}
              </section>
            )}

            {matchingQuotes.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  {labels.quotes} ({matchingQuotes.length})
                </h3>
                {matchingQuotes.map((note, idx) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() =>
                      onJumpToSourcePage
                        ? onJumpToSourcePage(
                            note.sourceName,
                            note.page,
                            note.id,
                            undefined,
                            "notes",
                          )
                        : onJumpToPage?.(note.page)
                    }
                    className="block w-full rounded border border-amber-500/40 bg-amber-50/40 p-2 text-left text-xs hover:bg-amber-50 dark:bg-amber-950/15 dark:hover:bg-amber-950/30"
                  >
                    <div className="mb-0.5 flex items-center gap-1 text-[10px] font-medium text-slate-500">
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        {idx + 1}.
                      </span>
                      {showSourceName && note.sourceName && (
                        <span className="truncate font-semibold text-slate-700 dark:text-slate-300">
                          {note.sourceName.replace(/\.pdf$/i, "")} ·
                        </span>
                      )}
                      <span className="shrink-0">
                        {labels.page} {note.page}
                      </span>
                    </div>
                    <p className="line-clamp-2 italic">
                      {note.quoteText ?? note.text}
                    </p>
                  </button>
                ))}
              </section>
            )}

            {matchingPostits.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                  {labels.postits} ({matchingPostits.length})
                </h3>
                {matchingPostits.map((postit, idx) => (
                  <button
                    key={postit.id}
                    type="button"
                    onClick={() =>
                      onJumpToSourcePage
                        ? onJumpToSourcePage(
                            postit.sourceName,
                            postit.page,
                            undefined,
                            postit.id,
                            "postit",
                          )
                        : onJumpToPage?.(postit.page)
                    }
                    className="block w-full rounded border border-amber-300/70 bg-amber-50/70 p-2 text-left text-xs hover:bg-amber-100/70 dark:border-amber-700/60 dark:bg-amber-950/30 dark:hover:bg-amber-950/50"
                  >
                    <div className="mb-0.5 flex items-center gap-1 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                      <span className="font-semibold">{idx + 1}.</span>
                      <StickyNote className="h-2.5 w-2.5 shrink-0" />
                      {showSourceName && postit.sourceName && (
                        <span className="truncate font-semibold">
                          {postit.sourceName.replace(/\.pdf$/i, "")} ·
                        </span>
                      )}
                      <span className="shrink-0">
                        {labels.page} {postit.page}
                      </span>
                    </div>
                    <p className="line-clamp-2">{postit.text}</p>
                  </button>
                ))}
              </section>
            )}

            {matchingScratchpads.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {labels.scratchpad} ({matchingScratchpads.length})
                </h3>
                {matchingScratchpads.map((item, idx) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      onJumpToSourcePage
                        ? onJumpToSourcePage(
                            item.sourceKey === "document"
                              ? undefined
                              : item.sourceKey,
                            item.page,
                            undefined,
                            undefined,
                            "scratchpad",
                          )
                        : onJumpToPage?.(item.page)
                    }
                    className="block w-full rounded border border-blue-200 bg-blue-50/40 p-2 text-left text-xs hover:bg-blue-50 dark:border-blue-900/60 dark:bg-blue-950/20 dark:hover:bg-blue-950/40"
                  >
                    <div className="flex items-center gap-1 text-[10px] font-medium text-blue-700 dark:text-blue-300">
                      <span className="font-semibold">{idx + 1}.</span>
                      <PenTool className="h-2.5 w-2.5 shrink-0" />
                      {showSourceName && item.sourceKey !== "document" && (
                        <span className="truncate font-semibold">
                          {item.sourceKey.replace(/\.pdf$/i, "")} ·
                        </span>
                      )}
                      <span className="shrink-0">
                        {labels.page} {item.page}
                      </span>
                    </div>
                  </button>
                ))}
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
