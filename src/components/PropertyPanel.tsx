import React, { useState, useEffect, useRef } from "react";
import { useEditorStore } from "../store/editorStore";
import { DialogueSpeed } from "../types/dialogue";
import { calculateOnEnterForUI, calculateOnExitForUI } from "../utils/eventCalculations";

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

  // ConditionRouterNode 렌더링 (v3.0)
  if (selectedNode.nodeType === 'condition-router' && 'router' in selectedNode) {
    const routerNode = selectedNode as import('../types/dialogue').ConditionRouterNodeWrapper;
    const conditionKeys = Object.keys(routerNode.router.conditions);

    const handleAddCondition = () => {
      if (!selectedNodeKey) return;
      const newConditionKey = `condition_${Date.now()}`;
      const updatedRouter = {
        ...routerNode.router,
        conditions: {
          ...routerNode.router.conditions,
          [newConditionKey]: {
            description: "",
            nextTarget: {
              targetType: "dialogue" as const,
              targetKey: "",
            },
          },
        },
      };
      const updatedNode = {
        ...routerNode,
        router: updatedRouter,
      };
      useEditorStore.getState().updateNode(selectedNodeKey, updatedNode);
    };

    const handleRemoveCondition = (conditionKey: string) => {
      if (!selectedNodeKey) return;
      const updatedConditions = { ...routerNode.router.conditions };
      delete updatedConditions[conditionKey];
      const updatedRouter = {
        ...routerNode.router,
        conditions: updatedConditions,
      };
      const updatedNode = {
        ...routerNode,
        router: updatedRouter,
      };
      useEditorStore.getState().updateNode(selectedNodeKey, updatedNode);
    };

    const handleUpdateConditionDescription = (conditionKey: string, description: string) => {
      if (!selectedNodeKey) return;
      const updatedRouter = {
        ...routerNode.router,
        conditions: {
          ...routerNode.router.conditions,
          [conditionKey]: {
            ...routerNode.router.conditions[conditionKey],
            description,
          },
        },
      };
      const updatedNode = {
        ...routerNode,
        router: updatedRouter,
      };
      useEditorStore.getState().updateNode(selectedNodeKey, updatedNode);
    };

    const handleUpdateConditionNextTarget = (conditionKey: string, nextTarget: import('../types/dialogue').DialogueTarget) => {
      if (!selectedNodeKey) return;
      const updatedRouter = {
        ...routerNode.router,
        conditions: {
          ...routerNode.router.conditions,
          [conditionKey]: {
            ...routerNode.router.conditions[conditionKey],
            nextTarget,
          },
        },
      };
      const updatedNode = {
        ...routerNode,
        router: updatedRouter,
      };
      useEditorStore.getState().updateNode(selectedNodeKey, updatedNode);
    };

    const handleUpdateDefaultNextTarget = (defaultNextTarget?: import('../types/dialogue').DialogueTarget) => {
      if (!selectedNodeKey) return;
      const updatedRouter = {
        ...routerNode.router,
        defaultNextTarget,
      };
      const updatedNode = {
        ...routerNode,
        router: updatedRouter,
      };
      useEditorStore.getState().updateNode(selectedNodeKey, updatedNode);
    };

    // 사용 가능한 노드 키 목록 생성 (연결 대상 선택용)
    const availableNodeKeys = Object.keys(nodes).filter(key => {
      const node = nodes[key];
      // ConditionRouterNode → ConditionRouterNode 연결 금지
      return node.nodeType !== 'condition-router';
    });

    return (
      <aside ref={panelRef} className="bg-white border-l border-gray-200 flex flex-col relative" style={{ width: `${panelWidth}px` }}>
        <div className="absolute left-0 top-0 bottom-0 w-1 cursor-ew-resize hover:bg-blue-200 transition-colors z-10" onMouseDown={handleResizeStart} />
        <div className="flex-1 overflow-y-auto p-4 min-h-0">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">조건 라우터 노드</h3>
              <div className="text-sm text-gray-600 space-y-1">
                <p>노드 ID: {selectedNode.nodeKey}</p>
              </div>
            </div>

            {/* Conditions 관리 */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-md font-medium text-gray-900">조건</h4>
                <button
                  onClick={handleAddCondition}
                  className="px-3 py-1 text-sm bg-orange-500 text-white rounded-md hover:bg-orange-600 transition-colors"
                >
                  + 조건 추가
                </button>
              </div>

              {conditionKeys.length === 0 ? (
                <p className="text-sm text-gray-400 italic">조건이 없습니다. 조건을 추가하세요.</p>
              ) : (
                <div className="space-y-3">
                  {conditionKeys.map((conditionKey, index) => {
                    const condition = routerNode.router.conditions[conditionKey];
                    return (
                      <div key={conditionKey} className="p-3 border border-gray-200 rounded-md bg-gray-50">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-gray-700">조건 {index + 1}</span>
                          <button
                            onClick={() => handleRemoveCondition(conditionKey)}
                            className="px-2 py-1 text-xs text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors"
                          >
                            삭제
                          </button>
                        </div>

                        {/* Description 입력 */}
                        <div className="mb-2">
                          <label className="block text-xs text-gray-600 mb-1">설명 (기획자용 메모)</label>
                          <textarea
                            value={condition.description}
                            onChange={(e) => handleUpdateConditionDescription(conditionKey, e.target.value)}
                            placeholder="예: 입력값이 '정답'과 일치하면, player.level > 10이면"
                            rows={2}
                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 resize-none"
                          />
                        </div>

                        {/* nextTarget 연결 UI */}
                        <div>
                          <label className="block text-xs text-gray-600 mb-1">연결 대상</label>
                          <div className="space-y-2">
                            <select
                              value={condition.nextTarget.targetType}
                              onChange={(e) => {
                                handleUpdateConditionNextTarget(conditionKey, {
                                  ...condition.nextTarget,
                                  targetType: e.target.value as "event" | "dialogue" | "condition-router",
                                });
                              }}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500"
                            >
                              <option value="dialogue">대화</option>
                              <option value="event">이벤트</option>
                              <option value="condition-router" disabled>조건 라우터 (금지)</option>
                            </select>
                            <select
                              value={condition.nextTarget.targetKey}
                              onChange={(e) => {
                                handleUpdateConditionNextTarget(conditionKey, {
                                  ...condition.nextTarget,
                                  targetKey: e.target.value,
                                });
                              }}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500"
                            >
                              <option value="">선택하세요</option>
                              {availableNodeKeys
                                .filter(key => {
                                  const node = nodes[key];
                                  if (condition.nextTarget.targetType === "dialogue") {
                                    return node.nodeType === "dialogue";
                                  } else if (condition.nextTarget.targetType === "event") {
                                    return node.nodeType === "event";
                                  }
                                  return false;
                                })
                                .map(key => (
                                  <option key={key} value={key}>
                                    {key} ({nodes[key].nodeType})
                                  </option>
                                ))}
                            </select>
                            {condition.nextTarget.description && (
                              <input
                                type="text"
                                value={condition.nextTarget.description}
                                onChange={(e) => {
                                  handleUpdateConditionNextTarget(conditionKey, {
                                    ...condition.nextTarget,
                                    description: e.target.value,
                                  });
                                }}
                                placeholder="연결 설명 (선택적)"
                                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Default Next Target */}
            <div className="pt-4 border-t border-gray-200">
              <h4 className="text-md font-medium text-gray-900 mb-2">기본 연결 (defaultNextTarget)</h4>
              <p className="text-xs text-gray-500 mb-2">모든 조건이 불일치할 때 이동할 대상 (선택적)</p>
              {routerNode.router.defaultNextTarget ? (
                <div className="space-y-2">
                  <select
                    value={routerNode.router.defaultNextTarget.targetType}
                    onChange={(e) => {
                      handleUpdateDefaultNextTarget({
                        ...routerNode.router.defaultNextTarget!,
                        targetType: e.target.value as "event" | "dialogue" | "condition-router",
                      });
                    }}
                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500"
                  >
                    <option value="dialogue">대화</option>
                    <option value="event">이벤트</option>
                    <option value="condition-router" disabled>조건 라우터 (금지)</option>
                  </select>
                  <select
                    value={routerNode.router.defaultNextTarget.targetKey}
                    onChange={(e) => {
                      handleUpdateDefaultNextTarget({
                        ...routerNode.router.defaultNextTarget!,
                        targetKey: e.target.value,
                      });
                    }}
                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500"
                  >
                    <option value="">선택하세요</option>
                    {availableNodeKeys
                      .filter(key => {
                        const node = nodes[key];
                        if (routerNode.router.defaultNextTarget?.targetType === "dialogue") {
                          return node.nodeType === "dialogue";
                        } else if (routerNode.router.defaultNextTarget?.targetType === "event") {
                          return node.nodeType === "event";
                        }
                        return false;
                      })
                      .map(key => (
                        <option key={key} value={key}>
                          {key} ({nodes[key].nodeType})
                        </option>
                      ))}
                  </select>
                  <input
                    type="text"
                    value={routerNode.router.defaultNextTarget.description || ""}
                    onChange={(e) => {
                      handleUpdateDefaultNextTarget({
                        ...routerNode.router.defaultNextTarget!,
                        description: e.target.value,
                      });
                    }}
                    placeholder="연결 설명 (선택적)"
                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                  <button
                    onClick={() => handleUpdateDefaultNextTarget(undefined)}
                    className="w-full px-2 py-1 text-xs text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors"
                  >
                    기본 연결 제거
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    handleUpdateDefaultNextTarget({
                      targetType: "dialogue",
                      targetKey: "",
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                >
                  기본 연결 추가
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-gray-200">
              <p className="text-xs text-gray-500">
                조건 라우터 노드는 입력값 또는 플레이어 상태를 기반으로 조건부 분기를 수행합니다.
                기획자는 각 조건에 메모만 작성하고, 실제 조건 판별 로직은 개발자가 구현합니다.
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
  const currentSpeed = dialogueNode.dialogue.speed || "NORMAL";

  // STORY-001: onEnter/onExit 계산 (공통 유틸리티 사용)
  const onEnterInfo = calculateOnEnterForUI(dialogueNode, nodes);
  const onExitInfo = calculateOnExitForUI(dialogueNode, nodes);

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
            <select value={dialogueNode.dialogue.type} onChange={(e) => convertNodeType(selectedNode.nodeKey, e.target.value as "text" | "choice" | "input")} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent">
              <option value="text">텍스트 노드</option>
              <option value="choice">선택지 노드</option>
              <option value="input">입력 노드</option>
            </select>
            <p className="mt-1 text-xs text-gray-500">노드 타입을 변경하면 일부 정보가 손실될 수 있습니다</p>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">화자 (Speaker)</label>
              <input type="text" value={localTextState.speakerText} onChange={(e) => handleLocalSpeakerChange(e.target.value)} onBlur={commitSpeakerText} onKeyDown={handleSpeakerKeyDown} onCompositionStart={handleSpeakerCompositionStart} onCompositionEnd={handleSpeakerCompositionEnd} placeholder="화자명을 입력하세요" className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
            </div>
            <div>
              <label className="block text sm font-medium text-gray-700 mb-1">{dialogueNode.dialogue.type === "choice" ? "선택지 질문" : dialogueNode.dialogue.type === "input" ? "입력 안내 문구" : "대화 내용"}</label>
              <textarea value={localTextState.contentText} onChange={(e) => handleLocalContentTextChange(e.target.value)} onBlur={commitContentText} onKeyDown={handleContentKeyDown} onCompositionStart={handleContentCompositionStart} onCompositionEnd={handleContentCompositionEnd} placeholder={dialogueNode.dialogue.type === "choice" ? "선택지 질문을 입력하세요" : dialogueNode.dialogue.type === "input" ? "입력 안내 문구를 입력하세요" : "대화 내용을 입력하세요"} rows={3} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none" />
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
          {dialogueNode.dialogue.type === "input" && (
            <div className="space-y-4 pt-4 border-t border-gray-200">
              <h4 className="text-md font-medium text-gray-900">입력 필드 속성</h4>
              
              {/* Placeholder */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Placeholder</label>
                <input
                  type="text"
                  value={dialogueNode.dialogue.placeholder || ""}
                  onChange={(e) => {
                    updateDialogue(selectedNode.nodeKey, {
                      placeholder: e.target.value || undefined,
                    } as any);
                  }}
                  placeholder="입력 필드 placeholder 텍스트"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>

              {/* MaxLength */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">최대 입력 길이 (MaxLength)</label>
                <input
                  type="number"
                  min="1"
                  value={dialogueNode.dialogue.maxLength || ""}
                  onChange={(e) => {
                    const value = e.target.value ? parseInt(e.target.value, 10) : undefined;
                    updateDialogue(selectedNode.nodeKey, {
                      maxLength: value && value > 0 ? value : undefined,
                    } as any);
                  }}
                  placeholder="최대 입력 길이"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>

              {/* Pattern (정규식) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">정규식 패턴 (Pattern)</label>
                <input
                  type="text"
                  value={dialogueNode.dialogue.pattern || ""}
                  onChange={(e) => {
                    const pattern = e.target.value || undefined;
                    // 정규식 패턴 실시간 검증
                    if (pattern) {
                      try {
                        new RegExp(pattern);
                      } catch {
                        // 유효하지 않은 정규식이지만 사용자가 입력 중일 수 있으므로 경고만 표시
                        console.warn("유효하지 않은 정규식 패턴:", pattern);
                      }
                    }
                    updateDialogue(selectedNode.nodeKey, {
                      pattern,
                    } as any);
                  }}
                  placeholder="예: ^[A-Za-z]+$"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-mono text-sm"
                />
                {dialogueNode.dialogue.pattern && (() => {
                  try {
                    new RegExp(dialogueNode.dialogue.pattern!);
                    return <p className="mt-1 text-xs text-green-600">✓ 유효한 정규식 패턴입니다</p>;
                  } catch {
                    return <p className="mt-1 text-xs text-red-600">✗ 유효하지 않은 정규식 패턴입니다</p>;
                  }
                })()}
                <p className="mt-1 text-xs text-gray-500">정규식 패턴을 입력하세요. 예: ^[0-9]+$ (숫자만 허용)</p>
              </div>

              {/* nextTarget 연결 UI */}
              <div className="pt-4 border-t border-gray-200">
                <h4 className="text-md font-medium text-gray-900 mb-2">연결 대상 (nextTarget)</h4>
                {dialogueNode.dialogue.nextTarget ? (
                  <div className="p-3 border border-gray-200 rounded-md bg-gray-50">
                    <div className="space-y-2">
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">타입</label>
                        <select
                          value={dialogueNode.dialogue.nextTarget.targetType}
                          onChange={(e) => {
                            updateDialogue(selectedNode.nodeKey, {
                              nextTarget: {
                                ...dialogueNode.dialogue.nextTarget!,
                                targetType: e.target.value as "event" | "dialogue" | "condition-router",
                              },
                            } as any);
                          }}
                          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500"
                        >
                          <option value="event">이벤트</option>
                          <option value="dialogue">대화</option>
                          <option value="condition-router">조건 라우터</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">대상 키</label>
                        <input
                          type="text"
                          value={dialogueNode.dialogue.nextTarget.targetKey}
                          onChange={(e) => {
                            updateDialogue(selectedNode.nodeKey, {
                              nextTarget: {
                                ...dialogueNode.dialogue.nextTarget!,
                                targetKey: e.target.value,
                              },
                            } as any);
                          }}
                          placeholder="대상 노드 키"
                          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">설명 (선택적)</label>
                        <input
                          type="text"
                          value={dialogueNode.dialogue.nextTarget.description || ""}
                          onChange={(e) => {
                            updateDialogue(selectedNode.nodeKey, {
                              nextTarget: {
                                ...dialogueNode.dialogue.nextTarget!,
                                description: e.target.value || undefined,
                              },
                            } as any);
                          }}
                          placeholder="기획자용 메모"
                          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500"
                        />
                      </div>
                      <button
                        onClick={() => {
                          updateDialogue(selectedNode.nodeKey, {
                            nextTarget: undefined,
                          } as any);
                        }}
                        className="w-full px-2 py-1 text-xs bg-red-50 text-red-600 border border-red-200 rounded hover:bg-red-100"
                      >
                        연결 제거
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 border border-gray-200 rounded-md bg-gray-50">
                    <p className="text-sm text-gray-600 mb-2">연결 대상이 설정되지 않았습니다.</p>
                    <button
                      onClick={() => {
                        updateDialogue(selectedNode.nodeKey, {
                          nextTarget: {
                            targetType: "condition-router",
                            targetKey: "",
                            description: "",
                          },
                        } as any);
                      }}
                      className="w-full px-3 py-2 text-sm bg-purple-50 text-purple-700 border border-purple-200 rounded-md hover:bg-purple-100 transition-colors"
                    >
                      + nextTarget 연결 추가
                    </button>
                    <p className="mt-2 text-xs text-gray-500">
                      일반적으로 ConditionRouterNode로 연결됩니다. 캔버스에서 핸들을 드래그하여 연결할 수도 있습니다.
                    </p>
                  </div>
                )}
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
