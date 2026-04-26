import type React from "react";
import type { ChoiceDialogue } from "../../types/dialogue";
import type { LocalTextState } from "./types";

interface ChoiceListEditorProps {
  dialogue: ChoiceDialogue;
  localTextState: LocalTextState;
  onAddChoice: () => void;
  onRemoveChoice: (choiceKey: string) => void;
  onChoiceTextChange: (choiceKey: string, choiceText: string) => void;
  onCommitChoiceText: (choiceKey: string) => void;
  onChoiceKeyDown: (choiceKey: string) => (event: React.KeyboardEvent) => void;
  onChoiceCompositionStart: (choiceKey: string) => () => void;
  onChoiceCompositionEnd: (choiceKey: string) => () => void;
}

export default function ChoiceListEditor({
  dialogue,
  localTextState,
  onAddChoice,
  onRemoveChoice,
  onChoiceTextChange,
  onCommitChoiceText,
  onChoiceKeyDown,
  onChoiceCompositionStart,
  onChoiceCompositionEnd,
}: ChoiceListEditorProps) {
  return (
    <div className="space-y-4 pt-4 border-t border-gray-200">
      <div className="flex items-center justify-between">
        <h4 className="text-md font-medium text-gray-900">선택지</h4>
        <button
          onClick={onAddChoice}
          className="px-3 py-1 text-sm bg-[var(--sw-color-primary)] text-white rounded-md hover:bg-[var(--sw-color-primary-strong)] transition-colors"
        >
          + 선택지 추가
        </button>
      </div>

      {Object.keys(dialogue.choices).length === 0 ? (
        <p className="text-sm text-gray-400 italic">선택지가 없습니다. 선택지를 추가하세요.</p>
      ) : (
        <div className="space-y-3">
          {Object.entries(dialogue.choices).map(([choiceKey], index) => (
            <div key={choiceKey} className="p-3 border border-gray-200 rounded-md bg-gray-50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">선택지 {index + 1}</span>
                <button
                  onClick={() => onRemoveChoice(choiceKey)}
                  className="px-2 py-1 text-xs text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors"
                >
                  삭제
                </button>
              </div>

              <div>
                <label className="block text-xs text-gray-600 mb-1">선택지 텍스트</label>
                <input
                  type="text"
                  value={localTextState.choiceTexts[choiceKey] || ""}
                  onChange={(event) => onChoiceTextChange(choiceKey, event.target.value)}
                  onBlur={() => onCommitChoiceText(choiceKey)}
                  onKeyDown={onChoiceKeyDown(choiceKey)}
                  onCompositionStart={onChoiceCompositionStart(choiceKey)}
                  onCompositionEnd={onChoiceCompositionEnd(choiceKey)}
                  placeholder="선택지 텍스트를 입력하세요"
                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[var(--sw-color-primary)]"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
