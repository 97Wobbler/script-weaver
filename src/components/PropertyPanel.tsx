import React, { useState, useEffect, useRef } from "react";
import { useEditorStore } from "../store/editorStore";
import { DialogueSpeed } from "../types/dialogue";

interface LocalTextState {
  speakerText: string;
  contentText: string;
  choiceTexts: Record<string, string>;
}

export default function PropertyPanel() {
  const panelRef = useRef<HTMLElement>(null);
  const [panelWidth, setPanelWidth] = useState(320);
  const [isResizing, setIsResizing] = useState(false);

  const {
    selectedNodeKey,
    // selectedNodeKeys,
    nodes,
    updateNodeText,
    updateChoiceText,
    addChoice,
    removeChoice,
    updateDialogue,
    pushToHistoryWithTextEdit,
    convertNodeType,
    updateSceneNode,
    setSelectedNode,
  } = useEditorStore();


  const [localTextState, setLocalTextState] = useState<LocalTextState>({
    speakerText: "",
    contentText: "",
    choiceTexts: {},
  });

  const [isComposing, setIsComposing] = useState({
    speaker: false,
    content: false,
    choices: {} as Record<string, boolean>,
  });

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  const handleResizeMove = React.useCallback((e: MouseEvent) => {
    if (!isResizing || !panelRef.current) return;
    const newWidth = window.innerWidth - e.clientX;
    const clampedWidth = Math.max(320, Math.min(640, newWidth));
    setPanelWidth(clampedWidth);
  }, [isResizing]);

  const handleResizeEnd = () => {
    setIsResizing(false);
  };

  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleResizeMove);
      document.addEventListener('mouseup', handleResizeEnd);
      return () => {
        document.removeEventListener('mousemove', handleResizeMove);
        document.removeEventListener('mouseup', handleResizeEnd);
      };
    }
  }, [isResizing, handleResizeMove]);

  // v3.0: nodes 통합 구조 사용 (templateData는 deprecated)
  const selectedNode = selectedNodeKey ? nodes[selectedNodeKey] : undefined;

  // 다중 선택 처리는 현재 패널에서 사용하지 않음
  // PropertyPanel은 dialogue 노드만 지원 (scene, event 노드는 별도 패널에서 처리)
  const isDialogueNode = selectedNode?.nodeType === 'dialogue';

  useEffect(() => {
    if (selectedNode && isDialogueNode && 'dialogue' in selectedNode) {
      const newLocalState = {
        speakerText: selectedNode.dialogue.speakerText || "",
        contentText: selectedNode.dialogue.contentText || "",
        choiceTexts:
          selectedNode.dialogue.type === "choice" ? Object.fromEntries(Object.entries(selectedNode.dialogue.choices).map(([key, choice]) => [key, (choice as any).choiceText])) : {},
      };
      setLocalTextState(newLocalState);
    } else {
      setLocalTextState({ speakerText: "", contentText: "", choiceTexts: {} });
    }
  }, [selectedNode, isDialogueNode]);

  const handleLocalSpeakerChange = (value: string) => {
    setLocalTextState((prev) => ({ ...prev, speakerText: value }));
  };

  const handleLocalContentTextChange = (value: string) => {
    setLocalTextState((prev) => ({ ...prev, contentText: value }));
  };

  const handleLocalChoiceTextChange = (choiceKey: string, choiceText: string) => {
    setLocalTextState((prev) => ({ ...prev, choiceTexts: { ...prev.choiceTexts, [choiceKey]: choiceText } }));
  };

  const handleAddEventChip = () => {
    if (!selectedNodeKey || !selectedNode || selectedNode.nodeType !== 'dialogue') return;
    const node = selectedNode as import('../types/dialogue').EditorNodeWrapper;
    const chipId = `chip_${Date.now()}`;
    const eventKey = `event_${Date.now()}`;
    const updatedDialogue = { ...node.dialogue, onShow: { chipId, eventKey } };
    updateDialogue(selectedNodeKey, updatedDialogue);
    pushToHistoryWithTextEdit(`onShow 이벤트 칩 추가: ${eventKey}`);
  };

  const handleRemoveEventChip = () => {
    if (!selectedNodeKey || !selectedNode || selectedNode.nodeType !== 'dialogue') return;
    const node = selectedNode as import('../types/dialogue').EditorNodeWrapper;
    const updatedDialogue = { ...node.dialogue, onShow: undefined };
    updateDialogue(selectedNodeKey, updatedDialogue);
    pushToHistoryWithTextEdit("onShow 이벤트 칩 삭제");
  };

  const handleEventKeyChange = (eventKey: string) => {
    if (!selectedNodeKey || !selectedNode || selectedNode.nodeType !== 'dialogue') return;
    const node = selectedNode as import('../types/dialogue').EditorNodeWrapper;
    if (!node.dialogue.onShow) return;
    const updatedDialogue = { ...node.dialogue, onShow: { ...node.dialogue.onShow, eventKey } };
    updateDialogue(selectedNodeKey, updatedDialogue);
  };

  const commitSpeakerText = () => {
    if (!selectedNodeKey || isComposing.speaker) return;
    const trimmedText = localTextState.speakerText.trim();
    const node = selectedNode?.nodeType === 'dialogue' ? selectedNode as import('../types/dialogue').EditorNodeWrapper : null;
    const currentSpeakerText = node?.dialogue.speakerText || "";
    if (trimmedText === currentSpeakerText) return;
    updateNodeText(selectedNodeKey, trimmedText, undefined);
    pushToHistoryWithTextEdit(`화자 텍스트 수정: "${trimmedText}"`);
  };

  const commitContentText = () => {
    if (!selectedNodeKey || isComposing.content) return;
    const trimmedText = localTextState.contentText.trim();
    const node = selectedNode?.nodeType === 'dialogue' ? selectedNode as import('../types/dialogue').EditorNodeWrapper : null;
    const currentContentText = node?.dialogue.contentText || "";
    if (trimmedText === currentContentText) return;
    updateNodeText(selectedNodeKey, undefined, trimmedText);
    pushToHistoryWithTextEdit(`대사 텍스트 수정: "${trimmedText}"`);
  };

  const commitChoiceText = (choiceKey: string) => {
    if (!selectedNodeKey || isComposing.choices[choiceKey]) return;
    const trimmedText = localTextState.choiceTexts[choiceKey]?.trim() || "";
    const node = selectedNode?.nodeType === 'dialogue' ? selectedNode as import('../types/dialogue').EditorNodeWrapper : null;
    const currentChoice = node?.dialogue.type === "choice" ? node.dialogue.choices[choiceKey] : null;
    const currentChoiceText = currentChoice?.choiceText || "";
    if (trimmedText === currentChoiceText) return;
    updateChoiceText(selectedNodeKey, choiceKey, trimmedText);
    pushToHistoryWithTextEdit(`선택지 텍스트 수정: "${trimmedText}"`);
  };

  const handleSpeakerCompositionStart = () => setIsComposing((prev) => ({ ...prev, speaker: true }));
  const handleSpeakerCompositionEnd = () => setIsComposing((prev) => ({ ...prev, speaker: false }));
  const handleContentCompositionStart = () => setIsComposing((prev) => ({ ...prev, content: true }));
  const handleContentCompositionEnd = () => setIsComposing((prev) => ({ ...prev, content: false }));
  const handleChoiceCompositionStart = (choiceKey: string) => () => setIsComposing((prev) => ({ ...prev, choices: { ...prev.choices, [choiceKey]: true } }));
  const handleChoiceCompositionEnd = (choiceKey: string) => () => setIsComposing((prev) => ({ ...prev, choices: { ...prev.choices, [choiceKey]: false } }));

  const handleSpeakerKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !isComposing.speaker) {
      e.preventDefault();
      commitSpeakerText();
      (e.target as HTMLInputElement).blur();
    }
  };

  const handleContentKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !isComposing.content) {
      e.preventDefault();
      commitContentText();
      (e.target as HTMLTextAreaElement).blur();
    }
  };

  const handleChoiceKeyDown = (choiceKey: string) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !isComposing.choices[choiceKey]) {
      e.preventDefault();
      commitChoiceText(choiceKey);
      (e.target as HTMLInputElement).blur();
    }
  };

  const handleSpeedChange = (value: keyof typeof DialogueSpeed) => {
    if (!selectedNodeKey) return;
    updateDialogue(selectedNodeKey, { speed: value });
  };

  const handleAddChoice = () => {
    if (!selectedNodeKey || !selectedNode || selectedNode.nodeType !== 'dialogue') return;
    const node = selectedNode as import('../types/dialogue').EditorNodeWrapper;
    if (node.dialogue.type !== "choice") return;
    const choiceKey = `choice_${Date.now()}`;
    addChoice(selectedNodeKey, choiceKey, "", "");
  };

  const handleRemoveChoice = (choiceKey: string) => {
    if (!selectedNodeKey || !selectedNode || selectedNode.nodeType !== 'dialogue') return;
    const node = selectedNode as import('../types/dialogue').EditorNodeWrapper;
    if (node.dialogue.type !== "choice") return;
    removeChoice(selectedNodeKey, choiceKey);
  };

  const sceneNode = selectedNodeKey ? (useEditorStore.getState() as { sceneNodes?: Record<string, { scene: { key: string; description: string } }> }).sceneNodes?.[selectedNodeKey] : null;
  if (sceneNode) {
    if (!selectedNodeKey) return <></>;
    return (
      <aside ref={panelRef} className="bg-white border-l border-gray-200 flex flex-col relative" style={{ width: `${panelWidth}px` }}>
        <div className="absolute left-0 top-0 bottom-0 w-1 cursor-ew-resize hover:bg-blue-200 transition-colors z-10" onMouseDown={handleResizeStart} />
        <div className="flex-1 p-4 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">씬 노드 편집</h3>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">씬 키</label>
            <input type="text" value={sceneNode.scene.key} onChange={(e) => updateSceneNode(selectedNodeKey!, e.target.value, sceneNode.scene.description)} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent" placeholder="씬 키를 입력하세요" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
            <textarea value={sceneNode.scene.description} onChange={(e) => updateSceneNode(selectedNodeKey!, sceneNode.scene.key, e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent resize-none" placeholder="씬 설명을 입력하세요" rows={3} />
          </div>
          <div className="pt-4 border-t border-gray-200">
            <p className="text-xs text-gray-500">씬 노드는 대화의 시작점을 나타냅니다.</p>
          </div>
        </div>
      </aside>
    );
  }

  if (!selectedNode) {
    return (
      <aside ref={panelRef} className="bg-white border-l border-gray-200 flex flex-col relative" style={{ width: `${panelWidth}px` }}>
        <div className="absolute left-0 top-0 bottom-0 w-1 cursor-ew-resize hover:bg-blue-200 transition-colors z-10" onMouseDown={handleResizeStart} />
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center text-gray-500">
            <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-sm">노드를 선택하면<br />속성을 편집할 수 있습니다</p>
          </div>
        </div>
      </aside>
    );
  }

  // 씬 노드 렌더링
  if (selectedNode.nodeType === 'scene' && 'scene' in selectedNode) {
    const sceneNode = selectedNode as import('../types/dialogue').SceneNodeWrapper;
    return (
      <aside ref={panelRef} className="bg-white border-l border-gray-200 flex flex-col relative" style={{ width: `${panelWidth}px` }}>
        <div className="absolute left-0 top-0 bottom-0 w-1 cursor-ew-resize hover:bg-blue-200 transition-colors z-10" onMouseDown={handleResizeStart} />
        <div className="flex-1 overflow-y-auto p-4 min-h-0">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">씬 노드</h3>
              <div className="text-sm text-gray-600 space-y-1">
                <p>노드 ID: {selectedNode.nodeKey}</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">씬 이름 (Scene Key)</label>
              <input
                type="text"
                value={sceneNode.scene.key}
                onChange={(e) => updateSceneNode(selectedNode.nodeKey, e.target.value, sceneNode.scene.description || '')}
                placeholder="씬 이름을 입력하세요"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">씬 설명</label>
              <textarea
                value={sceneNode.scene.description || ''}
                onChange={(e) => updateSceneNode(selectedNode.nodeKey, sceneNode.scene.key, e.target.value)}
                placeholder="씬 설명을 입력하세요"
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              />
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // 이벤트 노드 렌더링
  if (selectedNode.nodeType === 'event' && 'event' in selectedNode) {
    const eventNode = selectedNode as import('../types/dialogue').EventNodeWrapper;
    return (
      <aside ref={panelRef} className="bg-white border-l border-gray-200 flex flex-col relative" style={{ width: `${panelWidth}px` }}>
        <div className="absolute left-0 top-0 bottom-0 w-1 cursor-ew-resize hover:bg-blue-200 transition-colors z-10" onMouseDown={handleResizeStart} />
        <div className="flex-1 overflow-y-auto p-4 min-h-0">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">이벤트 노드</h3>
              <div className="text-sm text-gray-600 space-y-1">
                <p>노드 ID: {selectedNode.nodeKey}</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이벤트 키 (Event Key)</label>
              <input
                type="text"
                value={eventNode.event.eventKey}
                onChange={(e) => {
                  const updatedNode = {
                    ...eventNode,
                    event: {
                      ...eventNode.event,
                      eventKey: e.target.value,
                    },
                  };
                  updateDialogue(selectedNode.nodeKey, updatedNode as any);
                }}
                placeholder="이벤트 키를 입력하세요"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이벤트 설명</label>
              <textarea
                value={eventNode.event.description || ''}
                onChange={(e) => {
                  const updatedNode = {
                    ...eventNode,
                    event: {
                      ...eventNode.event,
                      description: e.target.value,
                    },
                  };
                  updateDialogue(selectedNode.nodeKey, updatedNode as any);
                }}
                placeholder="기획자용 이벤트 설명 (주석)"
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              />
              <p className="mt-1 text-xs text-gray-500">
                이벤트 타입(onEnter/onShow/onTrySkip/onExit)은 노드 연결에 따라 자동 결정됩니다.
              </p>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // dialogue 노드가 아니면 지원 안함 메시지
  if (selectedNode.nodeType !== 'dialogue' || !('dialogue' in selectedNode)) {
    return (
      <aside ref={panelRef} className="bg-white border-l border-gray-200 flex flex-col relative" style={{ width: `${panelWidth}px` }}>
        <div className="absolute left-0 top-0 bottom-0 w-1 cursor-ew-resize hover:bg-blue-200 transition-colors z-10" onMouseDown={handleResizeStart} />
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center text-gray-500">
            <p className="text-sm">이 노드 타입은<br />PropertyPanel에서 지원하지 않습니다</p>
          </div>
        </div>
      </aside>
    );
  }

  // TypeScript 타입 좁히기: 이 시점부터 selectedNode는 EditorNodeWrapper
  const dialogueNode = selectedNode as import('../types/dialogue').EditorNodeWrapper;
  const currentSpeed = dialogueNode.dialogue.type === "text" || dialogueNode.dialogue.type === "choice" ? dialogueNode.dialogue.speed || "NORMAL" : "NORMAL";

  // STORY-001: onEnter/onExit 계산
  const calculateOnEnter = (): { eventKey: string; eventNodeKey: string } | null => {
    // 수동 입력 우선
    if (dialogueNode.dialogue.onEnterCallbackKey) {
      // 수동 입력된 키에 해당하는 이벤트 노드 찾기
      const eventNode = Object.values(nodes || {}).find(
        (n) => n.nodeType === "event" && (n as import('../types/dialogue').EventNodeWrapper).event?.eventKey === dialogueNode.dialogue.onEnterCallbackKey
      ) as import('../types/dialogue').EventNodeWrapper | undefined;
      if (eventNode) {
        return { eventKey: dialogueNode.dialogue.onEnterCallbackKey, eventNodeKey: eventNode.nodeKey };
      }
      return { eventKey: dialogueNode.dialogue.onEnterCallbackKey, eventNodeKey: "" };
    }

    // 자동 계산: 이벤트 노드의 childNodeKey가 이 대화 노드를 가리키는 경우
    // eventNodes는 별도로 관리되지만, nodes에서도 이벤트 노드를 찾을 수 있음
    for (const node of Object.values(nodes || {})) {
      if (node.nodeType === "event") {
        const eventNode = node as import('../types/dialogue').EventNodeWrapper;
        if (eventNode.childNodeKey === dialogueNode.nodeKey) {
          return {
            eventKey: eventNode.event?.eventKey || "(이벤트 키 없음)",
            eventNodeKey: eventNode.nodeKey,
          };
        }
      }
    }
    return null;
  };

  const calculateOnExit = (): { eventKey: string; eventNodeKey: string } | null => {
    // 수동 입력 우선
    if (dialogueNode.dialogue.onExitCallbackKey) {
      // 수동 입력된 키에 해당하는 이벤트 노드 찾기
      const eventNode = Object.values(nodes || {}).find(
        (n) => n.nodeType === "event" && (n as import('../types/dialogue').EventNodeWrapper).event?.eventKey === dialogueNode.dialogue.onExitCallbackKey
      ) as import('../types/dialogue').EventNodeWrapper | undefined;
      if (eventNode) {
        return { eventKey: dialogueNode.dialogue.onExitCallbackKey, eventNodeKey: eventNode.nodeKey };
      }
      return { eventKey: dialogueNode.dialogue.onExitCallbackKey, eventNodeKey: "" };
    }

    // 자동 계산: 대화 노드의 nextNodeKey가 이벤트 노드를 가리키고, 그 이벤트에 자식이 없는 경우
    if (dialogueNode.dialogue.type === "text" && dialogueNode.dialogue.nextNodeKey) {
      const nextNode = nodes[dialogueNode.dialogue.nextNodeKey];
      if (nextNode?.nodeType === "event") {
        const eventNode = nextNode as import('../types/dialogue').EventNodeWrapper;
        if (!eventNode.childNodeKey) {
          return {
            eventKey: eventNode.event?.eventKey || "(이벤트 키 없음)",
            eventNodeKey: eventNode.nodeKey,
          };
        }
      }
    }

    // ChoiceDialogue의 경우: 첫 번째 선택지만 확인 (단순화)
    if (dialogueNode.dialogue.type === "choice" && dialogueNode.dialogue.choices) {
      const firstChoice = Object.values(dialogueNode.dialogue.choices)[0];
      if (firstChoice?.nextNodeKey) {
        const nextNode = nodes[firstChoice.nextNodeKey];
        if (nextNode?.nodeType === "event") {
          const eventNode = nextNode as import('../types/dialogue').EventNodeWrapper;
          if (!eventNode.childNodeKey) {
            return {
              eventKey: eventNode.event?.eventKey || "(이벤트 키 없음)",
              eventNodeKey: eventNode.nodeKey,
            };
          }
        }
      }
    }

    return null;
  };

  const onEnterInfo = calculateOnEnter();
  const onExitInfo = calculateOnExit();

  const handleOnEnterClick = () => {
    if (onEnterInfo?.eventNodeKey) {
      setSelectedNode(onEnterInfo.eventNodeKey);
    }
  };

  const handleOnExitClick = () => {
    if (onExitInfo?.eventNodeKey) {
      setSelectedNode(onExitInfo.eventNodeKey);
    }
  };

  return (
    <aside ref={panelRef} className="bg-white border-l border-gray-200 flex flex-col relative" style={{ width: `${panelWidth}px` }}>
      <div className="absolute left-0 top-0 bottom-0 w-1 cursor-ew-resize hover:bg-blue-200 transition-colors z-10" onMouseDown={handleResizeStart} />
      <div className="flex-1 overflow-y-auto p-4 min-h-0">
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">노드 속성</h3>
            <div className="text-sm text-gray-600 space-y-1">
              <p>노드 ID: {selectedNode.nodeKey}</p>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">노드 타입</label>
            <select value={dialogueNode.dialogue.type} onChange={(e) => convertNodeType(selectedNode.nodeKey, e.target.value as "text" | "choice")} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              <option value="text">텍스트 노드</option>
              <option value="choice">선택지 노드</option>
            </select>
            <p className="mt-1 text-xs text-gray-500">노드 타입을 변경하면 일부 정보가 손실될 수 있습니다</p>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">화자 (Speaker)</label>
              <input type="text" value={localTextState.speakerText} onChange={(e) => handleLocalSpeakerChange(e.target.value)} onBlur={commitSpeakerText} onKeyDown={handleSpeakerKeyDown} onCompositionStart={handleSpeakerCompositionStart} onCompositionEnd={handleSpeakerCompositionEnd} placeholder="화자명을 입력하세요" className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
            </div>
            <div>
              <label className="block text sm font-medium text-gray-700 mb-1">{dialogueNode.dialogue.type === "choice" ? "선택지 질문" : "대화 내용"}</label>
              <textarea value={localTextState.contentText} onChange={(e) => handleLocalContentTextChange(e.target.value)} onBlur={commitContentText} onKeyDown={handleContentKeyDown} onCompositionStart={handleContentCompositionStart} onCompositionEnd={handleContentCompositionEnd} placeholder={dialogueNode.dialogue.type === "choice" ? "선택지 질문을 입력하세요" : "대화 내용을 입력하세요"} rows={3} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">출력 속도</label>
              <select value={currentSpeed} onChange={(e) => handleSpeedChange(e.target.value as keyof typeof DialogueSpeed)} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                <option value="SLOW">느림</option>
                <option value="NORMAL">보통</option>
                <option value="FAST">빠름</option>
              </select>
            </div>
            {(dialogueNode.dialogue.type === "text" || dialogueNode.dialogue.type === "choice") && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">onShow 이벤트</label>
                <div className="space-y-2">
                  {dialogueNode.dialogue.onShow ? (
                    <div className="p-3 border border-gray-200 rounded-md bg-gray-50">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-700">이벤트 칩</span>
                        <button onClick={handleRemoveEventChip} className="px-2 py-1 text-xs bg-red-50 text-red-600 border border-red-200 rounded hover:bg-red-100">삭제</button>
                      </div>
                      <div className="space-y-2">
                        <div>
                          <label className="block text-xs text-gray-600 mb-1">이벤트 키</label>
                          <input type="text" value={dialogueNode.dialogue.onShow.eventKey} onChange={(e) => handleEventKeyChange(e.target.value)} placeholder="이벤트 키를 입력하세요" className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500" />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button onClick={handleAddEventChip} className="w-full px-3 py-2 text-sm bg-gray-50 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-100 transition-colors">+ onShow 이벤트 칩 추가</button>
                  )}
                </div>
              </div>
            )}
            {/* STORY-001: onEnter/onExit 표시 섹션 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">onEnter / onExit</label>
              <div className="space-y-2">
                <div className="p-3 border border-gray-200 rounded-md bg-gray-50">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">onEnter (수동 입력)</label>
                      <input
                        type="text"
                        value={dialogueNode.dialogue.onEnterCallbackKey || ""}
                        onChange={(e) => {
                          updateDialogue(selectedNode.nodeKey, {
                            onEnterCallbackKey: e.target.value || undefined,
                          });
                        }}
                        placeholder="수동으로 이벤트 키 입력 (우선순위 높음)"
                        className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <div className="mt-1">
                        <label className="block text-xs text-gray-500 mb-1">자동 계산 결과</label>
                        {onEnterInfo && !dialogueNode.dialogue.onEnterCallbackKey ? (
                          <div
                            onClick={onEnterInfo.eventNodeKey ? handleOnEnterClick : undefined}
                            className={`text-sm ${onEnterInfo.eventNodeKey ? "text-blue-600 cursor-pointer hover:underline" : "text-gray-700"}`}
                          >
                            {onEnterInfo.eventKey}
                          </div>
                        ) : (
                          <div className="text-sm text-gray-400">없음</div>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">onExit (수동 입력)</label>
                      <input
                        type="text"
                        value={dialogueNode.dialogue.onExitCallbackKey || ""}
                        onChange={(e) => {
                          updateDialogue(selectedNode.nodeKey, {
                            onExitCallbackKey: e.target.value || undefined,
                          });
                        }}
                        placeholder="수동으로 이벤트 키 입력 (우선순위 높음)"
                        className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <div className="mt-1">
                        <label className="block text-xs text-gray-500 mb-1">자동 계산 결과</label>
                        {onExitInfo && !dialogueNode.dialogue.onExitCallbackKey ? (
                          <div
                            onClick={onExitInfo.eventNodeKey ? handleOnExitClick : undefined}
                            className={`text-sm ${onExitInfo.eventNodeKey ? "text-blue-600 cursor-pointer hover:underline" : "text-gray-700"}`}
                          >
                            {onExitInfo.eventKey}
                          </div>
                        ) : (
                          <div className="text-sm text-gray-400">없음</div>
                        )}
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    수동 입력이 있으면 우선 사용되고, 없으면 플로우 차트 연결 관계에 따라 자동 계산됩니다. 이벤트 키를 클릭하면 해당 이벤트 노드가 선택됩니다.
                  </p>
                </div>
              </div>
            </div>
          </div>
          {dialogueNode.dialogue.type === "choice" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-md font-medium text-gray-900">선택지</h4>
                <button onClick={handleAddChoice} className="px-3 py-1 text-sm bg-green-50 text-green-700 border border-green-200 rounded-md hover:bg-green-100 transition-colors">+ 추가</button>
              </div>
              <div className="space-y-3">
                {Object.entries(dialogueNode.dialogue.choices).map(([choiceKey, choice]) => (
                  <div key={choiceKey} className="p-3 border border-gray-200 rounded-md">
                    <div className="flex justify_between items-start mb-2">
                      <span className="text-sm font-medium text-gray-700">{choiceKey}</span>
                      <button onClick={() => handleRemoveChoice(choiceKey)} className="text-red-500 hover:text-red-700 text-sm">삭제</button>
                    </div>
                    <input type="text" value={localTextState.choiceTexts[choiceKey] || ""} onChange={(e) => handleLocalChoiceTextChange(choiceKey, e.target.value)} onBlur={() => commitChoiceText(choiceKey)} onKeyDown={handleChoiceKeyDown(choiceKey)} onCompositionStart={handleChoiceCompositionStart(choiceKey)} onCompositionEnd={handleChoiceCompositionEnd(choiceKey)} placeholder="선택지 텍스트" className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500" />
                    <div className="mt-2 text-xs text-gray-500">다음 노드: {(choice as any).nextNodeKey || "미연결"}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="pt-4 border-t border-gray-200">
            <div className="flex items-center justify-center text-sm text-gray-500">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span>변경사항이 실시간으로 저장됩니다</span>
              </div>
            </div>
            <div className="mt-2 text-xs text-gray-400 text-center">키는 자동으로 생성되며 로컬라이제이션에서 관리됩니다</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
