export type RightPanelMode =
  | "scratchpad"
  | "notes"
  | "postit"
  | "books"
  | "articles"
  | "tags"
  | "multimedia"
  | "calendar"
  | "schedule"
  | "tasks";

export interface ScreenPreset {
  id: number; // 1..10
  key: string;
  leftPanel: "scratchpad";
  centerPanel: "pdf-spread";
  rightPanel: RightPanelMode;
  bottomBar: {
    visible: boolean;
    autoHideOnHover: boolean;
    windowSize: number; // e.g. 11
  };
}

export const SCREEN_PRESETS: ScreenPreset[] = [
  { id: 1, key: "scratchpad-dual", leftPanel: "scratchpad", centerPanel: "pdf-spread", rightPanel: "scratchpad", bottomBar: { visible: true, autoHideOnHover: true, windowSize: 11 } },
  { id: 2, key: "notes", leftPanel: "scratchpad", centerPanel: "pdf-spread", rightPanel: "notes", bottomBar: { visible: true, autoHideOnHover: true, windowSize: 11 } },
  { id: 3, key: "postit", leftPanel: "scratchpad", centerPanel: "pdf-spread", rightPanel: "postit", bottomBar: { visible: true, autoHideOnHover: true, windowSize: 11 } },
  { id: 4, key: "books", leftPanel: "scratchpad", centerPanel: "pdf-spread", rightPanel: "books", bottomBar: { visible: true, autoHideOnHover: true, windowSize: 11 } },
  { id: 5, key: "articles", leftPanel: "scratchpad", centerPanel: "pdf-spread", rightPanel: "articles", bottomBar: { visible: true, autoHideOnHover: true, windowSize: 11 } },
  { id: 6, key: "tags", leftPanel: "scratchpad", centerPanel: "pdf-spread", rightPanel: "tags", bottomBar: { visible: true, autoHideOnHover: true, windowSize: 11 } },
  { id: 7, key: "multimedia", leftPanel: "scratchpad", centerPanel: "pdf-spread", rightPanel: "multimedia", bottomBar: { visible: true, autoHideOnHover: true, windowSize: 11 } },
  { id: 8, key: "calendar", leftPanel: "scratchpad", centerPanel: "pdf-spread", rightPanel: "calendar", bottomBar: { visible: true, autoHideOnHover: true, windowSize: 11 } },
  { id: 9, key: "schedule", leftPanel: "scratchpad", centerPanel: "pdf-spread", rightPanel: "schedule", bottomBar: { visible: true, autoHideOnHover: true, windowSize: 11 } },
  { id: 10, key: "tasks", leftPanel: "scratchpad", centerPanel: "pdf-spread", rightPanel: "tasks", bottomBar: { visible: true, autoHideOnHover: true, windowSize: 11 } },
];
