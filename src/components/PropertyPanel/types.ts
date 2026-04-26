import type React from "react";
import type { DialogueSpeed } from "../../types/dialogue";

export interface LocalTextState {
  speakerText: string;
  contentText: string;
  choiceTexts: Record<string, string>;
}

export interface CompositionState {
  speaker: boolean;
  content: boolean;
  choices: Record<string, boolean>;
}

export interface PanelFrameProps {
  panelRef: React.RefObject<HTMLElement | null>;
  panelWidth: number;
  onResizeStart: (event: React.MouseEvent) => void;
}

export type DialogueTypeOption = "text" | "choice" | "input";
export type DialogueSpeedOption = keyof typeof DialogueSpeed;
