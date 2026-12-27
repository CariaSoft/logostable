import type { ZoteroItem } from "./tauriDesk";

const ZOTERO_CATALOG_STORAGE_KEY = "logostable.zotero.catalog.v1";
const CATALOG_URL_STORAGE_KEY = "logostable.catalog.url.v1";

interface CslAuthor {
  family?: string;
  given?: string;
  literal?: string;
}

interface CslItem {
  id?: string | number;
  type?: string;
  title?: string;
  author?: CslAuthor[];
  editor?: CslAuthor[];
  issued?: { "date-parts"?: Array<Array<number | string>> };
  "container-title"?: string;
  publisher?: string;
  keyword?: string;
}

function formatCslCreators(authors?: CslAuthor[]): string {
  if (!Array.isArray(authors) || authors.length === 0) return "";
  return authors
    .map((a) => {
      if (typeof a.literal === "string" && a.literal.trim()) {
        return a.literal.trim();
      }
      const parts = [a.given, a.family]
        .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
        .map((p) => p.trim());
      return parts.join(" ");
    })
    .filter(Boolean)
    .join(", ");
}

function extractCslYear(issued?: CslItem["issued"]): string | null {
  const first = issued?.["date-parts"]?.[0]?.[0];
  if (typeof first === "number" || typeof first === "string") {
    const str = String(first).trim();
    return str || null;
  }
  return null;
}

export function parseZoteroJson(rawText: string): ZoteroItem[] {
  const parsed: unknown = JSON.parse(rawText);
  const list: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === "object" &&
        "items" in parsed &&
        Array.isArray((parsed as { items?: unknown }).items)
      ? (parsed as { items: unknown[] }).items
      : [];

  const items: ZoteroItem[] = [];
  list.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return;
    const obj = entry as Record<string, unknown>;

    // Already in ZoteroItem shape
    if (
      typeof obj.title === "string" &&
      typeof obj.creators === "string" &&
      typeof obj.key === "string"
    ) {
      items.push({
        item_id: typeof obj.item_id === "number" ? obj.item_id : index + 1,
        key: obj.key,
        item_type:
          typeof obj.item_type === "string" ? obj.item_type : "journalArticle",
        title: obj.title,
        creators: obj.creators,
        year: typeof obj.year === "string" ? obj.year : null,
        tags: Array.isArray(obj.tags)
          ? obj.tags.filter((t): t is string => typeof t === "string")
          : [],
      });
      return;
    }

    // Standard Zotero CSL-JSON shape
    const csl = entry as CslItem;
    const title = typeof csl.title === "string" ? csl.title.trim() : "";
    if (!title) return;

    const creators =
      formatCslCreators(csl.author) || formatCslCreators(csl.editor);
    const tags: string[] = [];
    if (typeof csl["container-title"] === "string" && csl["container-title"].trim()) {
      tags.push(csl["container-title"].trim());
    }
    if (typeof csl.keyword === "string" && csl.keyword.trim()) {
      for (const kw of csl.keyword.split(",")) {
        const trimmed = kw.trim();
        if (trimmed) tags.push(trimmed);
      }
    }

    items.push({
      item_id: index + 1,
      key: csl.id !== undefined ? String(csl.id) : `csl-${index + 1}`,
      item_type: typeof csl.type === "string" ? csl.type : "article-journal",
      title,
      creators,
      year: extractCslYear(csl.issued),
      tags,
    });
  });

  return items;
}

export function loadSavedZoteroCatalog(): ZoteroItem[] {
  try {
    const raw = window.localStorage.getItem(ZOTERO_CATALOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ZoteroItem[]) : [];
  } catch {
    return [];
  }
}

export function saveZoteroCatalog(items: ZoteroItem[]): void {
  try {
    window.localStorage.setItem(
      ZOTERO_CATALOG_STORAGE_KEY,
      JSON.stringify(items),
    );
  } catch {
    // Ignore localStorage quota errors.
  }
}

export function loadSavedCatalogUrl(): string {
  try {
    return window.localStorage.getItem(CATALOG_URL_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveCatalogUrl(url: string): void {
  try {
    if (url.trim()) {
      window.localStorage.setItem(CATALOG_URL_STORAGE_KEY, url.trim());
    } else {
      window.localStorage.removeItem(CATALOG_URL_STORAGE_KEY);
    }
  } catch {
    // Ignore localStorage errors.
  }
}

export interface IndexedPdfFile {
  file: File;
  relativePath: string;
  normName: string;
  normPath: string;
}

export function normalizeMatchText(text: string): string {
  return text
    .toLocaleLowerCase("tr")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function indexPdfFileList(fileList: File[] | FileList): IndexedPdfFile[] {
  const indexed: IndexedPdfFile[] = [];
  for (const file of Array.from(fileList)) {
    if (!file.name.toLowerCase().endsWith(".pdf")) continue;
    const relativePath =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
      file.name;
    indexed.push({
      file,
      relativePath,
      normName: normalizeMatchText(file.name.replace(/\.pdf$/i, "")),
      normPath: normalizeMatchText(relativePath),
    });
  }
  return indexed;
}

export function findMatchingPdfFile(
  query: { key?: string; title: string; author?: string },
  indexedFiles: IndexedPdfFile[],
): IndexedPdfFile | null {
  if (indexedFiles.length === 0) return null;

  // 1. Exact Zotero attachment key in folder path (Zotero/storage/<KEY>/file.pdf)
  if (query.key) {
    const normKey = normalizeMatchText(query.key);
    if (normKey.length >= 6) {
      const byKey = indexedFiles.find((entry) =>
        entry.normPath.includes(normKey),
      );
      if (byKey) return byKey;
    }
  }

  // 2. Title word overlap against PDF filename
  const titleWords = normalizeMatchText(query.title)
    .split(" ")
    .filter((w) => w.length >= 3);
  if (titleWords.length === 0) return null;

  let best: IndexedPdfFile | null = null;
  let bestScore = 0;

  for (const entry of indexedFiles) {
    const nameTokens = new Set(entry.normName.split(" ").filter(Boolean));
    let matches = 0;
    for (const word of titleWords) {
      if (nameTokens.has(word) || entry.normName.includes(word)) {
        matches += 1;
      }
    }
    const ratio = matches / titleWords.length;
    if (matches >= 2 && ratio >= 0.5 && ratio > bestScore) {
      bestScore = ratio;
      best = entry;
    }
  }

  return best;
}

