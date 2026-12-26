import { invoke } from "@tauri-apps/api/core";

export type DeskExportMode = "linked" | "packaged";

export interface ExportDeskResponse {
  output_path: string;
  packaged_sources: number;
}

export interface ImportDeskResponse {
  desk_dir: string;
  manifest_json: string;
  layout_json: string | null;
  zotero_snapshot_json: string | null;
  extracted_notes: number;
  extracted_sources: number;
  first_pdf_path: string | null;
}

export interface SavePdfBackupResponse {
  backup_created: boolean;
  backup_path: string | null;
  saved_path: string;
}

export interface ZoteroItem {
  item_id: number;
  key: string;
  item_type: string;
  title: string;
  creators: string;
  year: string | null;
  tags: string[];
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function getDeskStorageDir(deskSlug: string): Promise<string> {
  return invoke<string>("get_desk_storage_dir", { deskSlug });
}

export async function readWorkspaceLayout(deskDir: string): Promise<string | null> {
  return invoke<string | null>("read_workspace_layout", { deskDir });
}

export async function writeWorkspaceLayout(
  deskDir: string,
  layoutJson: string,
): Promise<void> {
  return invoke("write_workspace_layout", { deskDir, layoutJson });
}

export async function readZoteroSnapshot(
  deskDir: string,
): Promise<string | null> {
  return invoke<string | null>("read_zotero_snapshot", { deskDir });
}

export async function writeZoteroSnapshot(
  deskDir: string,
  snapshotJson: string,
): Promise<void> {
  return invoke("write_zotero_snapshot", { deskDir, snapshotJson });
}

export async function readPdfFile(pdfPath: string): Promise<string> {
  return invoke<string>("read_pdf_file", { pdfPath });
}

export async function savePdfWithBackup(params: {
  pdfPath: string;
  backupDir: string;
  updatedBytes: Uint8Array;
}): Promise<SavePdfBackupResponse> {
  return invoke<SavePdfBackupResponse>("save_pdf_with_backup", {
    args: {
      pdf_path: params.pdfPath,
      backup_dir: params.backupDir,
      updated_pdf_base64: bytesToBase64(params.updatedBytes),
    },
  });
}

export async function readZoteroItems(
  zoteroSqlitePath: string,
  limit = 200,
): Promise<ZoteroItem[]> {
  return invoke<ZoteroItem[]>("read_zotero_items", {
    zoteroSqlitePath,
    limit,
  });
}

export async function openModeWindow(
  mode: string,
  deskName: string,
): Promise<string> {
  return invoke<string>("open_mode_window", { mode, deskName });
}

export async function writeDeskNoteMd(params: {
  deskDir: string;
  noteId: string;
  docStem: string;
  page: number;
  text: string;
  tags: string[];
}): Promise<string> {
  return invoke<string>("write_desk_note_md", {
    args: {
      desk_dir: params.deskDir,
      note_id: params.noteId,
      doc_stem: params.docStem,
      page: params.page,
      text: params.text,
      tags: params.tags,
    },
  });
}

export async function exportDeskPackage(params: {
  deskName: string;
  mode: DeskExportMode;
  outputPath: string;
  manifestJson: string;
  layoutJson: string;
  zoteroSnapshotJson: string;
  notesDir: string;
  sourcePaths: string[];
}): Promise<ExportDeskResponse> {
  return invoke<ExportDeskResponse>("export_desk_package", {
    args: {
      desk_name: params.deskName,
      mode: params.mode,
      output_path: params.outputPath,
      manifest_json: params.manifestJson,
      layout_json: params.layoutJson,
      zotero_snapshot_json: params.zoteroSnapshotJson,
      notes_dir: params.notesDir,
      source_paths: params.sourcePaths,
    },
  });
}

export async function importDeskPackage(params: {
  archivePath: string;
  targetDeskDir: string;
  overwriteExisting?: boolean;
}): Promise<ImportDeskResponse> {
  return invoke<ImportDeskResponse>("import_desk_package", {
    args: {
      archive_path: params.archivePath,
      target_desk_dir: params.targetDeskDir,
      overwrite_existing: params.overwriteExisting ?? false,
    },
  });
}
