import { create, type StoreApi, type UseBoundStore } from "zustand";
import { persist } from "zustand/middleware";
import type { Dialogue, DialogueTarget, EditorNodeWrapper, EditorState, NodeWrapper } from "../types/dialogue";
import type { IEditorStore, ICoreServices } from "./types/editorTypes";
import { createCoreServices } from "./services/coreServices";
import { createHistoryDomain } from "./domains/historyDomain";
import { createProjectDomain } from "./domains/projectDomain";
import { createNodeDomain } from "./domains/nodeDomain";
import { createLayoutDomain } from "./domains/layoutDomain";
import { createNodeOperationsDomain } from "./domains/nodeOperationsDomain";
import { useLocalizationStore } from "./localizationStore";
import { normalizeOnShowChips, toStoredOnShow } from "../utils/onShowChips";

// === v3.0 기본 상태 ===
const initialState: EditorState = {
  templateName: "Untitled Project",
  selectedNodeKey: undefined,
  nodes: {},
  selectedNodeKeys: new Set(),
  // v3.0에서 deprecated되었지만 persist 타입 호환성을 위해 초기화
  sceneNodes: {},
  templateData: {},
  currentTemplate: "default",
  currentScene: "main",
};

const updateTargetKey = (
  target: DialogueTarget | undefined,
  oldKey: string,
  newKey: string
): DialogueTarget | undefined =>
  target?.targetKey === oldKey ? { ...target, targetKey: newKey } : target;

export const useEditorStore = create<IEditorStore>()(
  (persist as any)(
    (set: StoreApi<IEditorStore>["setState"], get: StoreApi<IEditorStore>["getState"]) => {
      const updateLocalizationStoreRef = () => {
        const localizationStore = useLocalizationStore.getState();
        localizationStore._setEditorStore({ getState: get });
      };

      const coreServices: ICoreServices = createCoreServices(get, set);
      const historyDomain = createHistoryDomain(get, set, coreServices, updateLocalizationStoreRef);
      const projectDomain = createProjectDomain(get, set, coreServices, updateLocalizationStoreRef, initialState);
      const nodeDomain = createNodeDomain(get, set, coreServices);
      const layoutDomain = createLayoutDomain(get, set, coreServices);
      const nodeOperationsDomain = createNodeOperationsDomain(get, set, coreServices, updateLocalizationStoreRef, nodeDomain, layoutDomain, historyDomain);

      return {
        ...initialState,

        // Undo/Redo 상태 초기화 - 초기 상태를 히스토리에 포함
        history: [
          {
            templateData: {},
            localizationData: useLocalizationStore.getState().exportLocalizationData(),
            timestamp: Date.now(),
            action: "초기 상태",
          },
        ],
        historyIndex: 0,
        isUndoRedoInProgress: false,

        // 복합 액션 그룹 관리 초기화
        currentCompoundActionId: null,
        compoundActionStartState: null,

        // 연속 드래그 감지용 상태 초기화
        lastDraggedNodeKey: null,
        lastDragActionTime: 0,

        // 다중 선택 상태 초기화
        selectedNodeKeys: new Set<string>(),

        // v3.0 필수 필드들 명시적 초기화
        sceneNodes: initialState.sceneNodes!,
        eventNodes: {},

        // 기본 설정
        setCurrentTemplate: (templateKey: string) => {
          projectDomain.setCurrentTemplate(templateKey);
        },

        setCurrentScene: (sceneKey: string) => {
          projectDomain.setCurrentScene(sceneKey);
        },

        setSelectedNode: (nodeKey: string | undefined) => {
          nodeDomain.setSelectedNode(nodeKey);
          updateLocalizationStoreRef();
        },

        // 다중 선택 액션들
        toggleNodeSelection: (nodeKey: string) => {
          nodeDomain.toggleNodeSelection(nodeKey);
        },

        clearSelection: () => {
          nodeDomain.clearSelection();
        },

        selectMultipleNodes: (nodeKeys: string[]) => {
          nodeDomain.selectMultipleNodes(nodeKeys);
        },

        // 복합 액션 그룹 관리
        startCompoundAction: (actionName: string) => {
          return historyDomain.startCompoundAction(actionName);
        },

        endCompoundAction: () => {
          coreServices.endCompoundAction();
        },

        // Undo/Redo 액션들
        pushToHistory: (action: string) => {
          coreServices.pushToHistory(action);
        },

        pushToHistoryWithTextEdit: (action: string) => {
          historyDomain.pushToHistoryWithTextEdit(action);
        },

        undo: () => {
          historyDomain.undo();
        },

        redo: () => {
          historyDomain.redo();
        },

        canUndo: () => {
          return historyDomain.canUndo();
        },

        canRedo: () => {
          return historyDomain.canRedo();
        },

        // 복사/붙여넣기
        copySelectedNodes: () => {
          nodeOperationsDomain.copySelectedNodes();
        },

        pasteNodes: (position?: { x: number; y: number }) => {
          nodeOperationsDomain.pasteNodes(position);
        },

        duplicateNode: (nodeKey: string) => {
          return nodeOperationsDomain.duplicateNode(nodeKey);
        },

        // 다중 조작 - 선택된 노드들 삭제 (리팩터링됨)
        deleteSelectedNodes: () => {
          nodeOperationsDomain.deleteSelectedNodes();
        },

        moveSelectedNodes: (deltaX: number, deltaY: number) => {
          nodeOperationsDomain.moveSelectedNodes(deltaX, deltaY);
        },

        // 노드 관리
        addNode: (node: NodeWrapper) => {
          nodeDomain.addNode(node);
          updateLocalizationStoreRef();
        },

        updateNode: (nodeKey: string, updates: Partial<NodeWrapper>) => {
          nodeDomain.updateNode(nodeKey, updates);
          updateLocalizationStoreRef();
        },

        deleteNode: (nodeKey: string) => {
          nodeDomain.deleteNode(nodeKey);
        },

        moveNode: (nodeKey: string, position: { x: number; y: number }) => {
          nodeDomain.moveNode(nodeKey, position);
        },

        // 대화 내용 수정 (실제 텍스트 기반)
        updateDialogue: (nodeKey: string, dialogue: Partial<Dialogue>) => {
          nodeDomain.updateDialogue(nodeKey, dialogue);
        },

        updateNodeText: (nodeKey: string, speakerText?: string, contentText?: string) => {
          nodeDomain.updateNodeText(nodeKey, speakerText, contentText);
          updateLocalizationStoreRef(); // 즉시 동기화
        },

        updateChoiceText: (nodeKey: string, choiceKey: string, choiceText: string) => {
          nodeDomain.updateChoiceText(nodeKey, choiceKey, choiceText);
        },

        // 노드 타입 변환
        convertNodeType: (nodeKey: string, targetType: "text" | "choice" | "input") => {
          nodeDomain.convertNodeType(nodeKey, targetType);
          updateLocalizationStoreRef();
        },

        // 자동 노드 생성 (실제 텍스트 기반)
        createTextNode: (contentText = "", speakerText = "") => {
          return nodeOperationsDomain.createTextNode(contentText, speakerText);
        },

        createChoiceNode: (contentText = "", speakerText = "") => {
          return nodeOperationsDomain.createChoiceNode(contentText, speakerText);
        },

        createInputNode: (contentText = "", speakerText = "") => {
          return nodeOperationsDomain.createInputNode(contentText, speakerText);
        },

        createConditionRouterNode: () => {
          return nodeOperationsDomain.createConditionRouterNode();
        },

        createEndNode: (label = "End", description = "") => {
          return nodeOperationsDomain.createEndNode(label, description);
        },

        // 선택지 관리 (실제 텍스트 기반)
        addChoice: (nodeKey: string, choiceKey: string, choiceText: string, nextNodeKey: string = "") => {
          nodeOperationsDomain.addChoice(nodeKey, choiceKey, choiceText, nextNodeKey);
        },

        removeChoice: (nodeKey: string, choiceKey: string) => {
          nodeOperationsDomain.removeChoice(nodeKey, choiceKey);
        },

        // 연결 관리
        connectNodes: (fromNodeKey: string, toNodeKey: string, choiceKey?: string) => {
          nodeDomain.connectNodes(fromNodeKey, toNodeKey, choiceKey);
        },

        // 연결 끊기
        disconnectNodes: (fromNodeKey: string, choiceKey?: string) => {
          nodeDomain.disconnectNodes(fromNodeKey, choiceKey);
        },

        // AC-02: 선택지별 새 노드 자동 생성 및 연결 (리팩터링됨)
        createAndConnectChoiceNode: async (fromNodeKey: string, choiceKey: string, nodeType: "text" | "choice" = "text") => {
          return await nodeOperationsDomain.createAndConnectChoiceNode(fromNodeKey, choiceKey, nodeType);
        },

        // 텍스트 노드에서 새 노드 자동 생성 및 연결
        createAndConnectTextNode: async (fromNodeKey: string, nodeType: "text" | "choice" = "text") => {
          return await nodeOperationsDomain.createAndConnectTextNode(fromNodeKey, nodeType);
        },

        // 템플릿/씬 관리
        createTemplate: (templateKey: string) => {
          projectDomain.createTemplate(templateKey);
        },

        createScene: (templateKey: string, sceneKey: string) => {
          projectDomain.createScene(templateKey, sceneKey);
        },

        // 유틸리티 - 안정적인 노드 위치 계산
        getNextNodePosition: () => {
          return layoutDomain.getNextNodePosition();
        },

        // 개선된 자식 노드 위치 계산 - 실제 동적 크기 기반 (리팩터링됨)
        calculateChildNodePosition: (parentNodeKey: string, choiceKey?: string) => {
          return layoutDomain.calculateChildNodePosition(parentNodeKey, choiceKey);
        },

        generateNodeKey: () => {
          return nodeDomain.generateNodeKey();
        },

        getCurrentNodeCount: () => {
          return nodeDomain.getCurrentNodeCount();
        },

        canCreateNewNode: () => {
          return nodeDomain.canCreateNewNode();
        },

        // 검증
        validateCurrentScene: () => {
          return projectDomain.validateCurrentScene();
        },

        validateAllData: () => {
          return projectDomain.validateAllData();
        },

        // Import/Export - LocalizationStore 연동
        exportToJSON: () => {
          return projectDomain.exportToJSON();
        },

        exportToCSV: () => {
          return projectDomain.exportToCSV();
        },

        importFromJSON: (jsonString: string) => {
          projectDomain.importFromJSON(jsonString);
        },

        // 데이터 초기화/로드/마이그레이션
        resetEditor: () => {
          projectDomain.resetEditor();
        },

        loadFromLocalStorage: () => {
          projectDomain.loadFromLocalStorage();
        },

        migrateToNewArchitecture: () => {
          projectDomain.migrateToNewArchitecture();
        },

        // 키 참조 업데이트
        updateNodeKeyReference: (nodeKey: string, keyType: "speaker" | "text", newKeyRef: string) => {
          nodeDomain.updateNodeKeyReference(nodeKey, keyType, newKeyRef);
        },

        updateChoiceKeyReference: (nodeKey: string, choiceKey: string, newKeyRef: string) => {
          nodeDomain.updateChoiceKeyReference(nodeKey, choiceKey, newKeyRef);
        },

        // 새로운 레이아웃 시스템 (즉시 배치) - 리팩터링됨
        arrangeAllNodes: async (internal = false) => {
          return await layoutDomain.arrangeAllNodes(internal);
        },

        arrangeSelectedNodeChildren: async (nodeKey: string, internal: boolean = false) => {
          return await layoutDomain.arrangeSelectedNodeChildren(nodeKey, internal);
        },

        arrangeSelectedNodeDescendants: async (nodeKey: string, internal: boolean = false) => {
          return await layoutDomain.arrangeSelectedNodeDescendants(nodeKey, internal);
        },

        // 뷰포트 동기화
        setViewport: (v: { x: number; y: number; zoom: number; width: number; height: number }) => {
          layoutDomain.setViewport(v);
        },
        getViewportCenterPosition: () => {
          return layoutDomain.getViewportCenterPosition();
        },

        // 노드 숨김 상태 업데이트 함수 추가
        updateNodeVisibility: (nodeKey: string, hidden: boolean) => {
          nodeDomain.updateNodeVisibility(nodeKey, hidden);
        },

        // 노드 위치와 숨김 상태 동시 업데이트 함수 추가
        updateNodePositionAndVisibility: (nodeKey: string, position: { x: number; y: number }, hidden: boolean) => {
          nodeDomain.updateNodePositionAndVisibility(nodeKey, position, hidden);
        },

        // ===== 씬 노드 관련 함수 =====
        createSceneNode: (sceneKey: string, description: string) => {
          // 기존 씬 노드들의 번호를 확인하여 다음 번호 생성
          const state = get();
          const existingSceneNodes = Object.values(state.nodes).filter(
            (n) => n.nodeType === "scene"
          ) as import("../types/dialogue").SceneNodeWrapper[];
          
          // scene_XX 형식의 노드 키에서 번호 추출
          const sceneNumbers: number[] = [];
          existingSceneNodes.forEach((node) => {
            const match = node.nodeKey.match(/^scene_(\d+)$/);
            if (match) {
              sceneNumbers.push(parseInt(match[1], 10));
            }
          });
          
          // 다음 번호 결정 (기존 번호가 없으면 1부터 시작)
          const nextNumber = sceneNumbers.length > 0 
            ? Math.max(...sceneNumbers) + 1 
            : 1;
          const nodeKey = `scene_${String(nextNumber).padStart(2, "0")}`;
          
          // sceneKey도 자동 생성 (전달받은 sceneKey가 비어있거나 타임스탬프 형식이면 자동 생성)
          let finalSceneKey = sceneKey;
          if (!sceneKey || sceneKey.match(/^scene_\d+$/)) {
            // 기존 scene.key 값들에서 번호 추출
            const existingSceneKeys: number[] = [];
            existingSceneNodes.forEach((node) => {
              const match = node.scene?.key?.match(/^scene_(\d+)$/);
              if (match) {
                existingSceneKeys.push(parseInt(match[1], 10));
              }
            });
            const nextSceneKeyNumber = existingSceneKeys.length > 0 
              ? Math.max(...existingSceneKeys) + 1 
              : 1;
            finalSceneKey = `scene_${String(nextSceneKeyNumber).padStart(2, "0")}`;
          }
          
          const position = layoutDomain.getNextNodePosition();

          const sceneNode: import("../types/dialogue").SceneNodeWrapper = {
            nodeKey,
            nodeType: "scene",
            scene: {
              key: finalSceneKey,
              description,
              startNodeKey: undefined,
            },
            position,
            hidden: false,
          };

          set((state: IEditorStore) => ({
            ...state,
            nodes: {
              ...state.nodes,
              [nodeKey]: sceneNode,
            },
          }));

          coreServices.pushToHistory(`씬 노드 생성: ${finalSceneKey}`);
          return nodeKey;
        },

        updateSceneNode: (nodeKey: string, sceneKey: string, description: string) => {
          set((state: IEditorStore) => {
            const node = state.nodes[nodeKey];
            if (!node || node.nodeType !== "scene") return state;

            const sceneNode = node as import("../types/dialogue").SceneNodeWrapper;
            return {
              ...state,
              nodes: {
                ...state.nodes,
                [nodeKey]: {
                  ...sceneNode,
                  scene: {
                    ...sceneNode.scene,
                    key: sceneKey,
                    description,
                  },
                },
              },
            };
          });

          coreServices.pushToHistory(`씬 노드 수정: ${sceneKey}`);
        },

        deleteSceneNode: (nodeKey: string) => {
          set((state: IEditorStore) => {
            const node = state.nodes[nodeKey];
            if (!node || node.nodeType !== "scene") return state;

            // 씬 노드만 삭제하고 연결된 대화 노드는 유지
            const newNodes = { ...state.nodes };
            delete newNodes[nodeKey];

            return {
              ...state,
              nodes: newNodes,
            };
          });

          coreServices.pushToHistory(`씬 노드 삭제: ${nodeKey}`);
        },

        connectSceneToDialogue: (sceneNodeKey: string, dialogueNodeKey: string) => {
          set((state: IEditorStore) => {
            const node = state.nodes[sceneNodeKey];
            if (!node || node.nodeType !== "scene") return state;

            const sceneNode = node as import("../types/dialogue").SceneNodeWrapper;
            return {
              ...state,
              nodes: {
                ...state.nodes,
                [sceneNodeKey]: {
                  ...sceneNode,
                  scene: {
                    ...sceneNode.scene,
                    startNodeKey: dialogueNodeKey,
                  },
                },
              },
            };
          });

          coreServices.pushToHistory(`씬 노드 연결: ${sceneNodeKey} -> ${dialogueNodeKey}`);
        },

        disconnectSceneFromDialogue: (sceneNodeKey: string) => {
          set((state: IEditorStore) => {
            const node = state.nodes[sceneNodeKey];
            if (!node || node.nodeType !== "scene") return state;

            const sceneNode = node as import("../types/dialogue").SceneNodeWrapper;
            return {
              ...state,
              nodes: {
                ...state.nodes,
                [sceneNodeKey]: {
                  ...sceneNode,
                  scene: {
                    ...sceneNode.scene,
                    startNodeKey: undefined,
                  },
                },
              },
            };
          });

          coreServices.pushToHistory(`씬 노드 연결 해제: ${sceneNodeKey}`);
        },

        // ===== 템플릿 이름 관련 함수 =====
        updateTemplateName: (templateName: string) => {
          // 유효성 검사: 영어 소문자, 언더바, 숫자만 허용, 최대 48자
          const validTemplateName = /^[a-z0-9_]{1,48}$/.test(templateName);
          if (!validTemplateName && templateName !== "") {
            throw new Error("템플릿 이름은 영어 소문자, 언더바(_), 숫자만 사용 가능하며 최대 48자까지 입력할 수 있습니다.");
          }

          const finalTemplateName = templateName || "template_key";

          set((state: IEditorStore) => ({
            ...state,
            templateName: finalTemplateName,
          }));

          coreServices.pushToHistory(`템플릿 이름 변경: ${finalTemplateName}`);
        },

        // ===== 이벤트 노드 관련 함수 =====
        createEventNode: (eventKey: string, description?: string) => {
          // 기존 이벤트 노드들의 번호를 확인하여 다음 번호 생성
          const state = get();
          const existingEventNodes = Object.values(state.nodes).filter(
            (n) => n.nodeType === "event"
          ) as import("../types/dialogue").EventNodeWrapper[];
          
          // event_XX 형식의 노드 키에서 번호 추출
          const eventNumbers: number[] = [];
          existingEventNodes.forEach((node) => {
            const match = node.nodeKey.match(/^event_(\d+)$/);
            if (match) {
              eventNumbers.push(parseInt(match[1], 10));
            }
          });
          
          // 다음 번호 결정 (기존 번호가 없으면 1부터 시작)
          const nextNumber = eventNumbers.length > 0 
            ? Math.max(...eventNumbers) + 1 
            : 1;
          const nodeKey = `event_${String(nextNumber).padStart(2, "0")}`;
          
          // eventKey도 자동 생성 (전달받은 eventKey가 비어있거나 타임스탬프 형식이면 자동 생성)
          let finalEventKey = eventKey;
          if (!eventKey || eventKey.match(/^event_\d+$/)) {
            // 기존 event.eventKey 값들에서 번호 추출
            const existingEventKeys: number[] = [];
            existingEventNodes.forEach((node) => {
              const match = node.event?.eventKey?.match(/^event_(\d+)$/);
              if (match) {
                existingEventKeys.push(parseInt(match[1], 10));
              }
            });
            const nextEventKeyNumber = existingEventKeys.length > 0 
              ? Math.max(...existingEventKeys) + 1 
              : 1;
            finalEventKey = `event_${String(nextEventKeyNumber).padStart(2, "0")}`;
          }
          
          const position = layoutDomain.getNextNodePosition();

          const eventNode: import("../types/dialogue").EventNodeWrapper = {
            nodeKey,
            nodeType: "event",
            event: {
              eventKey: finalEventKey,
              description,
            },
            position,
            hidden: false,
          };

          set((state: IEditorStore) => ({
            ...state,
            nodes: {
              ...state.nodes,
              [nodeKey]: eventNode,
            },
          }));

          coreServices.pushToHistory(`이벤트 노드 생성: ${finalEventKey}`);
          return nodeKey;
        },

        updateEventNode: (nodeKey: string, eventKey: string, description?: string) => {
          set((state: IEditorStore) => {
            const node = state.nodes[nodeKey];
            if (!node || node.nodeType !== "event") return state;

            const eventNode = node as import("../types/dialogue").EventNodeWrapper;
            return {
              ...state,
              nodes: {
                ...state.nodes,
                [nodeKey]: {
                  ...eventNode,
                  event: {
                    eventKey,
                    description,
                  },
                },
              },
            };
          });

          coreServices.pushToHistory(`이벤트 노드 수정: ${eventKey}`);
        },

        deleteEventNode: (nodeKey: string) => {
          set((state: IEditorStore) => {
            const node = state.nodes[nodeKey];
            if (!node || node.nodeType !== "event") return state;

            // 이벤트 노드만 삭제
            const newNodes = { ...state.nodes };
            delete newNodes[nodeKey];

            return {
              ...state,
              nodes: newNodes,
            };
          });

          coreServices.pushToHistory(`이벤트 노드 삭제: ${nodeKey}`);
        },

        renameCallbackKey: (oldKey: string, newKey: string) => {
          const trimmedOldKey = oldKey.trim();
          const trimmedNewKey = newKey.trim();

          if (!trimmedOldKey || !trimmedNewKey) {
            return {
              success: false,
              count: 0,
              message: "콜백 키는 비어있을 수 없습니다.",
            };
          }

          if (trimmedOldKey === trimmedNewKey) {
            return {
              success: true,
              count: 0,
              message: "변경된 콜백 키가 없습니다.",
            };
          }

          const state = get();
          const renamesEventNodeKey =
            state.nodes[trimmedOldKey]?.nodeType === "event";

          if (renamesEventNodeKey && state.nodes[trimmedNewKey]) {
            return {
              success: false,
              count: 0,
              message: "같은 노드 키가 이미 존재합니다.",
            };
          }

          let updateCount = 0;

          set((currentState: IEditorStore) => {
            const nextNodes: Record<string, NodeWrapper> = {};

            Object.entries(currentState.nodes).forEach(([nodeKey, node]) => {
              let nextNode: NodeWrapper = node;
              let nextNodeKey = nodeKey;

              if (node.nodeType === "event") {
                const eventKeyChanged = node.event.eventKey === trimmedOldKey;
                const childNodeKeyChanged =
                  renamesEventNodeKey && node.childNodeKey === trimmedOldKey;

                if (eventKeyChanged || childNodeKeyChanged) {
                  updateCount += Number(eventKeyChanged) + Number(childNodeKeyChanged);
                  nextNode = {
                    ...node,
                    event: {
                      ...node.event,
                      eventKey: eventKeyChanged ? trimmedNewKey : node.event.eventKey,
                    },
                    childNodeKey: childNodeKeyChanged ? trimmedNewKey : node.childNodeKey,
                  };
                }

                if (renamesEventNodeKey && nodeKey === trimmedOldKey) {
                  nextNodeKey = trimmedNewKey;
                  nextNode = {
                    ...nextNode,
                    nodeKey: trimmedNewKey,
                  };
                  updateCount += 1;
                }
              } else if (node.nodeType === "dialogue") {
                const dialogue = node.dialogue;
                let nextDialogue: Dialogue = dialogue;

                const onShowChips = normalizeOnShowChips(dialogue.onShow);
                const renamedOnShowChips = onShowChips.map((chip) => {
                  if (chip.eventKey !== trimmedOldKey) return chip;
                  updateCount += 1;
                  return { ...chip, eventKey: trimmedNewKey };
                });
                if (renamedOnShowChips.some((chip, index) => chip !== onShowChips[index])) {
                  nextDialogue = {
                    ...nextDialogue,
                    onShow: toStoredOnShow(renamedOnShowChips),
                  };
                }

                if (
                  renamesEventNodeKey &&
                  nextDialogue.onTrySkipTarget?.targetKey === trimmedOldKey
                ) {
                  nextDialogue = {
                    ...nextDialogue,
                    onTrySkipTarget: updateTargetKey(
                      nextDialogue.onTrySkipTarget,
                      trimmedOldKey,
                      trimmedNewKey
                    ),
                  };
                  updateCount += 1;
                }

                if (
                  nextDialogue.type === "text" &&
                  renamesEventNodeKey &&
                  nextDialogue.nextNodeKey === trimmedOldKey
                ) {
                  nextDialogue = {
                    ...nextDialogue,
                    nextNodeKey: trimmedNewKey,
                  };
                  updateCount += 1;
                }

                if (nextDialogue.type === "input" && renamesEventNodeKey) {
                  const nextTarget = updateTargetKey(
                    nextDialogue.nextTarget,
                    trimmedOldKey,
                    trimmedNewKey
                  );
                  if (nextTarget !== nextDialogue.nextTarget) {
                    nextDialogue = {
                      ...nextDialogue,
                      nextTarget,
                    };
                    updateCount += 1;
                  }
                }

                if (nextDialogue.type === "choice") {
                  const nextChoices = Object.fromEntries(
                    Object.entries(nextDialogue.choices).map(([choiceKey, choice]) => {
                      const callbackChanged =
                        choice.onSelectedCallbackKey === trimmedOldKey;
                      const nextNodeKeyChanged =
                        renamesEventNodeKey && choice.nextNodeKey === trimmedOldKey;

                      if (!callbackChanged && !nextNodeKeyChanged) {
                        return [choiceKey, choice];
                      }

                      updateCount +=
                        Number(callbackChanged) + Number(nextNodeKeyChanged);

                      return [
                        choiceKey,
                        {
                          ...choice,
                          onSelectedCallbackKey: callbackChanged
                            ? trimmedNewKey
                            : choice.onSelectedCallbackKey,
                          nextNodeKey: nextNodeKeyChanged
                            ? trimmedNewKey
                            : choice.nextNodeKey,
                        },
                      ];
                    })
                  );

                  if (nextChoices !== nextDialogue.choices) {
                    nextDialogue = {
                      ...nextDialogue,
                      choices: nextChoices,
                    };
                  }
                }

                if (nextDialogue !== dialogue) {
                  nextNode = {
                    ...node,
                    dialogue: nextDialogue,
                  };
                }
              } else if (node.nodeType === "condition-router" && renamesEventNodeKey) {
                let routerChanged = false;
                const nextConditions = Object.fromEntries(
                  Object.entries(node.router.conditions).map(
                    ([conditionKey, condition]) => {
                      const nextTarget =
                        condition.nextTarget.targetKey === trimmedOldKey
                          ? { ...condition.nextTarget, targetKey: trimmedNewKey }
                          : condition.nextTarget;

                      if (nextTarget === condition.nextTarget) {
                        return [conditionKey, condition];
                      }

                      routerChanged = true;
                      updateCount += 1;
                      return [
                        conditionKey,
                        {
                          ...condition,
                          nextTarget,
                        },
                      ];
                    }
                  )
                );
                const nextDefaultTarget = updateTargetKey(
                  node.router.defaultNextTarget,
                  trimmedOldKey,
                  trimmedNewKey
                );

                if (nextDefaultTarget !== node.router.defaultNextTarget) {
                  routerChanged = true;
                  updateCount += 1;
                }

                if (routerChanged) {
                  nextNode = {
                    ...node,
                    router: {
                      ...node.router,
                      conditions: nextConditions,
                      defaultNextTarget: nextDefaultTarget,
                    },
                  };
                }
              } else if (node.nodeType === "scene" && renamesEventNodeKey) {
                if (node.scene.startNodeKey === trimmedOldKey) {
                  nextNode = {
                    ...node,
                    scene: {
                      ...node.scene,
                      startNodeKey: trimmedNewKey,
                    },
                  };
                  updateCount += 1;
                }
              }

              nextNodes[nextNodeKey] = nextNode;
            });

            if (updateCount === 0) {
              return currentState;
            }

            const nextSelectedNodeKey =
              renamesEventNodeKey && currentState.selectedNodeKey === trimmedOldKey
                ? trimmedNewKey
                : currentState.selectedNodeKey;
            const nextSelectedNodeKeys = new Set(
              Array.from(currentState.selectedNodeKeys || []).map((selectedKey) =>
                renamesEventNodeKey && selectedKey === trimmedOldKey
                  ? trimmedNewKey
                  : selectedKey
              )
            );
            const nextEventNodes = Object.fromEntries(
              Object.values(nextNodes)
                .filter((node) => node.nodeType === "event")
                .map((node) => [node.nodeKey, node])
            );

            return {
              ...currentState,
              nodes: nextNodes,
              eventNodes: nextEventNodes,
              selectedNodeKey: nextSelectedNodeKey,
              selectedNodeKeys: nextSelectedNodeKeys,
            };
          });

          if (updateCount > 0) {
            coreServices.pushToHistory(
              `콜백 키 변경: ${trimmedOldKey} -> ${trimmedNewKey}`
            );
            updateLocalizationStoreRef();
          }

          return {
            success: updateCount > 0,
            count: updateCount,
            message:
              updateCount > 0
                ? `${updateCount}개 위치가 업데이트되었습니다.`
                : "변경할 콜백 키를 찾지 못했습니다.",
          };
        },

        deleteConditionRouterNode: (nodeKey: string) => {
          set((state: IEditorStore) => {
            const node = state.nodes[nodeKey];
            if (!node || node.nodeType !== "condition-router") return state;

            const newNodes = { ...state.nodes };
            delete newNodes[nodeKey];

            return {
              ...state,
              nodes: newNodes,
            };
          });

          coreServices.pushToHistory(`조건 노드 삭제: ${nodeKey}`);
        },

        updateEndNode: (nodeKey: string, label: string, description?: string) => {
          set((state: IEditorStore) => {
            const node = state.nodes[nodeKey];
            if (!node || node.nodeType !== "end") return state;

            const endNode = node as import("../types/dialogue").EndNodeWrapper;
            return {
              ...state,
              nodes: {
                ...state.nodes,
                [nodeKey]: {
                  ...endNode,
                  end: {
                    ...endNode.end,
                    label,
                    description,
                  },
                },
              },
            };
          });

          coreServices.pushToHistory(`종료 노드 수정: ${label}`);
        },

        deleteEndNode: (nodeKey: string) => {
          nodeDomain.deleteNode(nodeKey);
        },
      };
    },
    {
      name: "script-weaver-editor", // localStorage key
      version: 1,
      onRehydrateStorage: () => (state: IEditorStore | undefined) => {
        // LocalizationStore에 EditorStore 참조 설정
        if (state) {
          // selectedNodeKeys가 Set이 아닌 경우 안전하게 변환
          if (!(state.selectedNodeKeys instanceof Set)) {
            state.selectedNodeKeys = new Set(Array.isArray(state.selectedNodeKeys) ? state.selectedNodeKeys : []);
          }

          const localizationStore = useLocalizationStore.getState();
          localizationStore._setEditorStore({ getState: useEditorStore.getState });
        }
      },
    }
  ) as any // v3.0: persist middleware type mismatch due to optional fields (runtime OK)
);

// 초기 참조 설정
setTimeout(() => {
  const localizationStore = useLocalizationStore.getState();
  localizationStore._setEditorStore({ getState: useEditorStore.getState });
}, 0);
