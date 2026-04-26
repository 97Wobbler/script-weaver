import type React from "react";
import { DialogueSpeed, type Dialogue, type EditorNodeWrapper } from "../../types/dialogue";
import { normalizeOnShowChips } from "../../utils/onShowChips";
import EventChip from "../EventChip";
import ChoiceListEditor from "./ChoiceListEditor";
import MetadataEditor from "./MetadataEditor";
import type { DialogueSpeedOption, DialogueTypeOption, LocalTextState } from "./types";

interface DialoguePanelProps {
  node: EditorNodeWrapper;
  localTextState: LocalTextState;
  onTypeChange: (nodeKey: string, targetType: DialogueTypeOption) => void;
  onSpeakerTextChange: (value: string) => void;
  onContentTextChange: (value: string) => void;
  onCommitSpeakerText: () => void;
  onCommitContentText: () => void;
  onSpeakerKeyDown: (event: React.KeyboardEvent) => void;
  onContentKeyDown: (event: React.KeyboardEvent) => void;
  onSpeakerCompositionStart: () => void;
  onSpeakerCompositionEnd: () => void;
  onContentCompositionStart: () => void;
  onContentCompositionEnd: () => void;
  onSpeedChange: (value: DialogueSpeedOption) => void;
  onAddEventChip: () => void;
  onRemoveEventChip: (chipId: string) => void;
  onEventKeyChange: (chipId: string, eventKey: string) => void;
  onOnShowDrop: (event: React.DragEvent, targetIndex?: number) => void;
  onAddChoice: () => void;
  onRemoveChoice: (choiceKey: string) => void;
  onChoiceTextChange: (choiceKey: string, choiceText: string) => void;
  onCommitChoiceText: (choiceKey: string) => void;
  onChoiceKeyDown: (choiceKey: string) => (event: React.KeyboardEvent) => void;
  onChoiceCompositionStart: (choiceKey: string) => () => void;
  onChoiceCompositionEnd: (choiceKey: string) => () => void;
  onUpdateDialogue: (nodeKey: string, dialogue: Partial<Dialogue>) => void;
}

export default function DialoguePanel({
  node,
  localTextState,
  onTypeChange,
  onSpeakerTextChange,
  onContentTextChange,
  onCommitSpeakerText,
  onCommitContentText,
  onSpeakerKeyDown,
  onContentKeyDown,
  onSpeakerCompositionStart,
  onSpeakerCompositionEnd,
  onContentCompositionStart,
  onContentCompositionEnd,
  onSpeedChange,
  onAddEventChip,
  onRemoveEventChip,
  onEventKeyChange,
  onOnShowDrop,
  onAddChoice,
  onRemoveChoice,
  onChoiceTextChange,
  onCommitChoiceText,
  onChoiceKeyDown,
  onChoiceCompositionStart,
  onChoiceCompositionEnd,
  onUpdateDialogue,
}: DialoguePanelProps) {
  const currentSpeed = node.dialogue.speed || "NORMAL";
  const onShowChips = normalizeOnShowChips(node.dialogue.onShow);
  const handleOnShowDragOver = (event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">노드 속성</h3>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">노드 타입</label>
        <select
          value={node.dialogue.type}
          onChange={(event) => onTypeChange(node.nodeKey, event.target.value as DialogueTypeOption)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="text">텍스트 노드</option>
          <option value="choice">선택지 노드</option>
          <option value="input">입력 노드</option>
        </select>
        <p className="mt-1 text-xs text-gray-500">노드 타입을 변경하면 일부 정보가 손실될 수 있습니다</p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">화자 (Speaker)</label>
          <input
            type="text"
            value={localTextState.speakerText}
            onChange={(event) => onSpeakerTextChange(event.target.value)}
            onBlur={onCommitSpeakerText}
            onKeyDown={onSpeakerKeyDown}
            onCompositionStart={onSpeakerCompositionStart}
            onCompositionEnd={onSpeakerCompositionEnd}
            placeholder="화자명을 입력하세요"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">대사</label>
          <textarea
            value={localTextState.contentText}
            onChange={(event) => onContentTextChange(event.target.value)}
            onBlur={onCommitContentText}
            onKeyDown={onContentKeyDown}
            onCompositionStart={onContentCompositionStart}
            onCompositionEnd={onContentCompositionEnd}
            placeholder="대사를 입력하세요"
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">출력 속도</label>
          <select
            value={currentSpeed}
            onChange={(event) => onSpeedChange(event.target.value as DialogueSpeedOption)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value={DialogueSpeed.SLOW}>느림</option>
            <option value={DialogueSpeed.NORMAL}>보통</option>
            <option value={DialogueSpeed.FAST}>빠름</option>
          </select>
        </div>

        <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">onShow 이벤트</label>
            <div
              className="space-y-2 rounded-md border border-dashed border-gray-300 bg-gray-50 p-3"
              data-testid="onshow-drop-zone"
              onDrop={(event) => onOnShowDrop(event)}
              onDragOver={handleOnShowDragOver}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-gray-500">이벤트 칩을 여기에 드롭</span>
                <button onClick={onAddEventChip} className="px-2 py-1 text-xs bg-white text-gray-700 border border-gray-300 rounded hover:bg-gray-100 transition-colors">추가</button>
              </div>
              {onShowChips.map((chip, index) => (
                <div
                  key={chip.chipId}
                  className="p-2 border border-gray-200 rounded-md bg-white"
                  onDrop={(event) => onOnShowDrop(event, index)}
                  onDragOver={handleOnShowDragOver}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <EventChip
                      chipId={chip.chipId}
                      eventKey={chip.eventKey}
                      sourceNodeKey={node.nodeKey}
                      sourceOnShowIndex={index}
                    />
                    <button onClick={() => onRemoveEventChip(chip.chipId)} className="px-2 py-1 text-xs bg-red-50 text-red-600 border border-red-200 rounded hover:bg-red-100">삭제</button>
                  </div>
                  <label className="block text-xs text-gray-600 mb-1">이벤트 키</label>
                  <input
                    type="text"
                    value={chip.eventKey}
                    onChange={(event) => onEventKeyChange(chip.chipId, event.target.value)}
                    placeholder="이벤트 키를 입력하세요"
                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              ))}
              {onShowChips.length === 0 && (
                <div className="py-3 text-center text-xs text-gray-500">등록된 onShow 이벤트가 없습니다</div>
              )}
            </div>
          </div>
      </div>

      {node.dialogue.type === "choice" && (
        <ChoiceListEditor
          dialogue={node.dialogue}
          localTextState={localTextState}
          onAddChoice={onAddChoice}
          onRemoveChoice={onRemoveChoice}
          onChoiceTextChange={onChoiceTextChange}
          onCommitChoiceText={onCommitChoiceText}
          onChoiceKeyDown={onChoiceKeyDown}
          onChoiceCompositionStart={onChoiceCompositionStart}
          onChoiceCompositionEnd={onChoiceCompositionEnd}
        />
      )}

      <MetadataEditor
        metadata={node.dialogue.metadata}
        onChange={(metadata) => onUpdateDialogue(node.nodeKey, { metadata })}
      />

      {node.dialogue.type === "input" && (
        <div className="space-y-4 pt-4 border-t border-gray-200">
          <h4 className="text-md font-medium text-gray-900">입력 필드 속성</h4>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Placeholder</label>
            <input
              type="text"
              value={node.dialogue.placeholder || ""}
              onChange={(event) => {
                onUpdateDialogue(node.nodeKey, {
                  placeholder: event.target.value || undefined,
                });
              }}
              placeholder="입력 필드 placeholder 텍스트"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">최대 입력 길이 (MaxLength)</label>
            <input
              type="number"
              min="1"
              value={node.dialogue.maxLength || ""}
              onChange={(event) => {
                const value = event.target.value ? parseInt(event.target.value, 10) : undefined;
                onUpdateDialogue(node.nodeKey, {
                  maxLength: value && value > 0 ? value : undefined,
                });
              }}
              placeholder="최대 입력 길이"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">정규식 패턴 (Pattern)</label>
            <input
              type="text"
              value={node.dialogue.pattern || ""}
              onChange={(event) => {
                const pattern = event.target.value || undefined;
                if (pattern) {
                  try {
                    new RegExp(pattern);
                  } catch {
                    console.warn("유효하지 않은 정규식 패턴:", pattern);
                  }
                }
                onUpdateDialogue(node.nodeKey, { pattern });
              }}
              placeholder="예: ^[A-Za-z]+$"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-mono text-sm"
            />
            {node.dialogue.pattern && (() => {
              try {
                new RegExp(node.dialogue.pattern);
                return <p className="mt-1 text-xs text-green-600">✓ 유효한 정규식 패턴입니다</p>;
              } catch {
                return <p className="mt-1 text-xs text-red-600">✗ 유효하지 않은 정규식 패턴입니다</p>;
              }
            })()}
            <p className="mt-1 text-xs text-gray-500">정규식 패턴을 입력하세요. 예: ^[0-9]+$ (숫자만 허용)</p>
          </div>
        </div>
      )}
    </div>
  );
}
