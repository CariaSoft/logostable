import type { DeskExportMode } from "./tauriDesk";

export interface DeskManifestInput {
  deskName: string;
  mode: DeskExportMode;
  activeScreenId: number;
  locked: boolean;
  sourceCount: number;
  noteCount: number;
  zoteroItemCount: number;
}

export function buildDeskManifestJson(input: DeskManifestInput): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      app: "Logos Table",
      releaseStage: "v1.0.0-alpha",
      createdAt: new Date().toISOString(),
      deskName: input.deskName,
      exportMode: input.mode,
      workspace: {
        activeScreenId: input.activeScreenId,
        locked: input.locked,
      },
      counts: {
        sources: input.sourceCount,
        notes: input.noteCount,
        zoteroItems: input.zoteroItemCount,
      },
    },
    null,
    2,
  );
}
