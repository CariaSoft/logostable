import { appDataDir, join } from "@tauri-apps/api/path";
import { open, save } from "@tauri-apps/plugin-dialog";

export async function pickPdfFile(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  return typeof selected === "string" ? selected : null;
}

export async function pickLtDeskArchive(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    filters: [{ name: "Logos Table Desk", extensions: ["ltdesk", "zip"] }],
  });
  return typeof selected === "string" ? selected : null;
}

export async function pickZoteroDatabase(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    filters: [
      { name: "Zotero SQLite database", extensions: ["sqlite", "sqlite3"] },
    ],
  });
  return typeof selected === "string" ? selected : null;
}

export async function pickExportTarget(
  defaultName: string,
): Promise<string | null> {
  const target = await save({
    defaultPath: defaultName,
    filters: [{ name: "Logos Table Desk", extensions: ["ltdesk"] }],
  });
  return typeof target === "string" ? target : null;
}

export async function resolveDeskStoragePaths(deskSlug: string) {
  const base = await appDataDir();
  const deskDir = await join(base, "desks", deskSlug);
  return resolveDeskStoragePathsFromDir(deskDir);
}

export async function resolveDeskStoragePathsFromDir(deskDir: string) {
  return {
    deskDir,
    backupsDir: await join(deskDir, "backups"),
    notesDir: await join(deskDir, "notes"),
    exportsDir: await join(deskDir, "exports"),
  };
}
