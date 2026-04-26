import React, { useEffect, useRef, useState } from "react";
import { useEditorStore } from "../store/editorStore";
import type {
  ConditionRouterNodeWrapper,
  Dialogue,
  EditorNodeWrapper,
  EndNodeWrapper,
  EventNodeWrapper,
  SceneNodeWrapper,
} from "../types/dialogue";
import PanelFrame from "./PropertyPanel/PanelFrame";
import EmptyPanel from "./PropertyPanel/EmptyPanel";
import UnsupportedPanel from "./PropertyPanel/UnsupportedPanel";
import ScenePanel from "./PropertyPanel/ScenePanel";
import EventPanel from "./PropertyPanel/EventPanel";
import ConditionRouterPanel from "./PropertyPanel/ConditionRouterPanel";
import EndPanel from "./PropertyPanel/EndPanel";
import DialoguePanel from "./PropertyPanel/DialoguePanel";
import type {
  CompositionState,
  DialogueSpeedOption,
  DialogueTypeOption,
  LocalTextState,
  PanelFrameProps,
} from "./PropertyPanel/types";

export default function PropertyPanel() {
  const panelRef = useRef<HTMLElement>(null);
  const [panelWidth, setPanelWidth] = useState(320);
  const [isResizing, setIsResizing] = useState(false);
  const [localTextState, setLocalTextState] = useState<LocalTextState>({
    speakerText: "",
    contentText: "",
    choiceTexts: {},
  });
  const [isComposing, setIsComposing] = useState<CompositionState>({
    speaker: false,
    content: false,
    choices: {},
  });

  const {
    selectedNodeKey,
    nodes,
    updateNodeText,
    updateChoiceText,
    addChoice,
    removeChoice,
    updateDialogue,
    pushToHistoryWithTextEdit,
    convertNodeType,
    updateSceneNode,
    updateEventNode,
    updateEndNode,
  } = useEditorStore();

  const selectedNode = selectedNodeKey ? nodes[selectedNodeKey] : undefined;
  const isDialogueNode = selectedNode?.nodeType === "dialogue";

  const handleResizeStart = (event: React.MouseEvent) => {
    event.preventDefault();
    setIsResizing(true);
  };

  const handleResizeMove = React.useCallback((event: MouseEvent) => {
    if (!isResizing || !panelRef.current) return;
    const newWidth = window.innerWidth - event.clientX;
    const clampedWidth = Math.max(320, Math.min(640, newWidth));
    setPanelWidth(clampedWidth);
  }, [isResizing]);

  const handleResizeEnd = () => {
    setIsResizing(false);
  };

  useEffect(() => {
    if (!isResizing) return undefined;

    document.addEventListener("mousemove", handleResizeMove);
    document.addEventListener("mouseup", handleResizeEnd);
    return () => {
      document.removeEventListener("mousemove", handleResizeMove);
      document.removeEventListener("mouseup", handleResizeEnd);
    };
  }, [isResizing, handleResizeMove]);

  useEffect(() => {
    if (selectedNode && isDialogueNode) {
      setLocalTextState({
        speakerText: selectedNode.dialogue.speakerText || "",
        contentText: selectedNode.dialogue.contentText || "",
        choiceTexts:
          selectedNode.dialogue.type === "choice"
            ? Object.fromEntries(
                Object.entries(selectedNode.dialogue.choices).map(([key, choice]) => [
                  key,
                  choice.choiceText,
                ])
              )
            : {},
      });
      return;
    }

    setLocalTextState({ speakerText: "", contentText: "", choiceTexts: {} });
  }, [selectedNode, isDialogueNode]);

  const panelFrameProps: PanelFrameProps = {
    panelRef,
    panelWidth,
    onResizeStart: handleResizeStart,
  };

  const handleLocalSpeakerChange = (value: string) => {
    setLocalTextState((prev) => ({ ...prev, speakerText: value }));
  };

  const handleLocalContentTextChange = (value: string) => {
    setLocalTextState((prev) => ({ ...prev, contentText: value }));
  };

  const handleLocalChoiceTextChange = (choiceKey: string, choiceText: string) => {
    setLocalTextState((prev) => ({
      ...prev,
      choiceTexts: { ...prev.choiceTexts, [choiceKey]: choiceText },
    }));
  };

  const handleAddEventChip = () => {
    if (!selectedNodeKey || !selectedNode || selectedNode.nodeType !== "dialogue") return;
    const chipId = `chip_${Date.now()}`;
    const eventKey = `event_${Date.now()}`;
    updateDialogue(selectedNodeKey, {
      ...selectedNode.dialogue,
      onShow: { chipId, eventKey },
    });
    pushToHistoryWithTextEdit(`onShow 이벤트 칩 추가: ${eventKey}`);
  };

  const handleRemoveEventChip = () => {
    if (!selectedNodeKey || !selectedNode || selectedNode.nodeType !== "dialogue") return;
    updateDialogue(selectedNodeKey, { ...selectedNode.dialogue, onShow: undefined });
    pushToHistoryWithTextEdit("onShow 이벤트 칩 삭제");
  };

  const handleEventKeyChange = (eventKey: string) => {
    if (!selectedNodeKey || !selectedNode || selectedNode.nodeType !== "dialogue") return;
    if (!selectedNode.dialogue.onShow) return;
    updateDialogue(selectedNodeKey, {
      ...selectedNode.dialogue,
      onShow: { ...selectedNode.dialogue.onShow, eventKey },
    });
  };

  const commitSpeakerText = () => {
    if (!selectedNodeKey || isComposing.speaker) return;
    const trimmedText = localTextState.speakerText.trim();
    const dialogueNode = selectedNode?.nodeType === "dialogue" ? selectedNode : null;
    const currentSpeakerText = dialogueNode?.dialogue.speakerText || "";
    if (trimmedText === currentSpeakerText) return;
    updateNodeText(selectedNodeKey, trimmedText, undefined);
    pushToHistoryWithTextEdit(`화자 텍스트 수정: "${trimmedText}"`);
  };

  const commitContentText = () => {
    if (!selectedNodeKey || isComposing.content) return;
    const trimmedText = localTextState.contentText.trim();
    const dialogueNode = selectedNode?.nodeType === "dialogue" ? selectedNode : null;
    const currentContentText = dialogueNode?.dialogue.contentText || "";
    if (trimmedText === currentContentText) return;
    updateNodeText(selectedNodeKey, undefined, trimmedText);
    pushToHistoryWithTextEdit(`대사 텍스트 수정: "${trimmedText}"`);
  };

  const commitChoiceText = (choiceKey: string) => {
    if (!selectedNodeKey || isComposing.choices[choiceKey]) return;
    const trimmedText = localTextState.choiceTexts[choiceKey]?.trim() || "";
    const dialogueNode = selectedNode?.nodeType === "dialogue" ? selectedNode : null;
    const currentChoice =
      dialogueNode?.dialogue.type === "choice"
        ? dialogueNode.dialogue.choices[choiceKey]
        : null;
    const currentChoiceText = currentChoice?.choiceText || "";
    if (trimmedText === currentChoiceText) return;
    updateChoiceText(selectedNodeKey, choiceKey, trimmedText);
    pushToHistoryWithTextEdit(`선택지 텍스트 수정: "${trimmedText}"`);
  };

  const handleSpeakerCompositionStart = () => setIsComposing((prev) => ({ ...prev, speaker: true }));
  const handleSpeakerCompositionEnd = () => setIsComposing((prev) => ({ ...prev, speaker: false }));
  const handleContentCompositionStart = () => setIsComposing((prev) => ({ ...prev, content: true }));
  const handleContentCompositionEnd = () => setIsComposing((prev) => ({ ...prev, content: false }));
  const handleChoiceCompositionStart = (choiceKey: string) => () =>
    setIsComposing((prev) => ({ ...prev, choices: { ...prev.choices, [choiceKey]: true } }));
  const handleChoiceCompositionEnd = (choiceKey: string) => () =>
    setIsComposing((prev) => ({ ...prev, choices: { ...prev.choices, [choiceKey]: false } }));

  const handleSpeakerKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || isComposing.speaker) return;
    event.preventDefault();
    commitSpeakerText();
    (event.target as HTMLInputElement).blur();
  };

  const handleContentKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey || isComposing.content) return;
    event.preventDefault();
    commitContentText();
    (event.target as HTMLTextAreaElement).blur();
  };

  const handleChoiceKeyDown = (choiceKey: string) => (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || isComposing.choices[choiceKey]) return;
    event.preventDefault();
    commitChoiceText(choiceKey);
    (event.target as HTMLInputElement).blur();
  };

  const handleSpeedChange = (value: DialogueSpeedOption) => {
    if (!selectedNodeKey) return;
    updateDialogue(selectedNodeKey, { speed: value });
  };

  const handleAddChoice = () => {
    if (!selectedNodeKey || !selectedNode || selectedNode.nodeType !== "dialogue") return;
    if (selectedNode.dialogue.type !== "choice") return;
    addChoice(selectedNodeKey, `choice_${Date.now()}`, "", "");
  };

  const handleRemoveChoice = (choiceKey: string) => {
    if (!selectedNodeKey || !selectedNode || selectedNode.nodeType !== "dialogue") return;
    if (selectedNode.dialogue.type !== "choice") return;
    removeChoice(selectedNodeKey, choiceKey);
  };

  const handleConditionRouterUpdate = (nodeKey: string, node: ConditionRouterNodeWrapper) => {
    useEditorStore.getState().updateNode(nodeKey, node);
  };

  const handleUpdateDialogue = (nodeKey: string, dialogue: Partial<Dialogue>) => {
    updateDialogue(nodeKey, dialogue);
  };

  if (!selectedNode) {
    return <EmptyPanel {...panelFrameProps} />;
  }

  if (selectedNode.nodeType === "scene") {
    return (
      <PanelFrame {...panelFrameProps}>
        <ScenePanel node={selectedNode as SceneNodeWrapper} onUpdate={updateSceneNode} />
      </PanelFrame>
    );
  }

  if (selectedNode.nodeType === "event") {
    return (
      <PanelFrame {...panelFrameProps}>
        <EventPanel node={selectedNode as EventNodeWrapper} onUpdate={updateEventNode} />
      </PanelFrame>
    );
  }

  if (selectedNode.nodeType === "condition-router") {
    return (
      <PanelFrame {...panelFrameProps}>
        <ConditionRouterPanel
          node={selectedNode as ConditionRouterNodeWrapper}
          onUpdate={handleConditionRouterUpdate}
        />
      </PanelFrame>
    );
  }

  if (selectedNode.nodeType === "end") {
    return (
      <PanelFrame {...panelFrameProps}>
        <EndPanel node={selectedNode as EndNodeWrapper} onUpdate={updateEndNode} />
      </PanelFrame>
    );
  }

  if (selectedNode.nodeType !== "dialogue") {
    return <UnsupportedPanel {...panelFrameProps} />;
  }

  return (
    <PanelFrame {...panelFrameProps}>
      <DialoguePanel
        node={selectedNode as EditorNodeWrapper}
        localTextState={localTextState}
        onTypeChange={(nodeKey: string, targetType: DialogueTypeOption) => convertNodeType(nodeKey, targetType)}
        onSpeakerTextChange={handleLocalSpeakerChange}
        onContentTextChange={handleLocalContentTextChange}
        onCommitSpeakerText={commitSpeakerText}
        onCommitContentText={commitContentText}
        onSpeakerKeyDown={handleSpeakerKeyDown}
        onContentKeyDown={handleContentKeyDown}
        onSpeakerCompositionStart={handleSpeakerCompositionStart}
        onSpeakerCompositionEnd={handleSpeakerCompositionEnd}
        onContentCompositionStart={handleContentCompositionStart}
        onContentCompositionEnd={handleContentCompositionEnd}
        onSpeedChange={handleSpeedChange}
        onAddEventChip={handleAddEventChip}
        onRemoveEventChip={handleRemoveEventChip}
        onEventKeyChange={handleEventKeyChange}
        onAddChoice={handleAddChoice}
        onRemoveChoice={handleRemoveChoice}
        onChoiceTextChange={handleLocalChoiceTextChange}
        onCommitChoiceText={commitChoiceText}
        onChoiceKeyDown={handleChoiceKeyDown}
        onChoiceCompositionStart={handleChoiceCompositionStart}
        onChoiceCompositionEnd={handleChoiceCompositionEnd}
        onUpdateDialogue={handleUpdateDialogue}
      />
    </PanelFrame>
  );
}
