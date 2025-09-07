import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { EditorState, Scene, TemplateDialogues, SceneNodeWrapper, EventNodeWrapper } from "../types/dialogue";
import type { IEditorStore, ICoreServices } from "./types/editorTypes";
import { createCoreServices } from "./services/coreServices";
import { createHistoryDomain } from "./domains/historyDomain";
import { createProjectDomain } from "./domains/projectDomain";
import { createNodeDomain } from "./domains/nodeDomain";
import { createLayoutDomain } from "./domains/layoutDomain";
import { createNodeOperationsDomain } from "./domains/nodeOperationsDomain";
import { useLocalizationStore } from "./localizationStore";

// 타입 안전한 헬퍼 함수들
const createEmptyScene = (): Scene => ({});

const createEmptyTemplate = (): TemplateDialogues => ({
  default: {
    main: createEmptyScene(),
  },
});

// === 기본 상태 (도메인별 그룹화) ===
const initialState: EditorState = {
  // PROJECT DOMAIN
  currentTemplate: "default",
  templateData: createEmptyTemplate(),
  currentScene: "main",
  templateName: "template_key",

  // NODE DOMAIN
  selectedNodeKey: undefined,

  // LAYOUT DOMAIN
  lastNodePosition: { x: 250, y: 100 },

  // SCENE NODES
  sceneNodes: {},
  
  // EVENT NODES
  eventNodes: {},
};

export const useEditorStore = create<IEditorStore>()(
  persist(
    (set, get) => {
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
            templateData: JSON.parse(JSON.stringify(initialState.templateData)),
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

        // 기본 설정
        setCurrentTemplate: (templateKey) => {
          projectDomain.setCurrentTemplate(templateKey);
        },

        setCurrentScene: (sceneKey) => {
          projectDomain.setCurrentScene(sceneKey);
        },

        setSelectedNode: (nodeKey) => {
          nodeDomain.setSelectedNode(nodeKey);
          updateLocalizationStoreRef();
        },

        // 다중 선택 액션들
        toggleNodeSelection: (nodeKey) => {
          nodeDomain.toggleNodeSelection(nodeKey);
        },

        clearSelection: () => {
          nodeDomain.clearSelection();
        },

        selectMultipleNodes: (nodeKeys) => {
          nodeDomain.selectMultipleNodes(nodeKeys);
        },

        // 복합 액션 그룹 관리
        startCompoundAction: (actionName) => {
          return historyDomain.startCompoundAction(actionName);
        },

        endCompoundAction: () => {
          coreServices.endCompoundAction();
        },

        // Undo/Redo 액션들
        pushToHistory: (action) => {
          coreServices.pushToHistory(action);
        },

        pushToHistoryWithTextEdit: (action) => {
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

        pasteNodes: (position) => {
          nodeOperationsDomain.pasteNodes(position);
        },

        duplicateNode: (nodeKey) => {
          return nodeOperationsDomain.duplicateNode(nodeKey);
        },

        // 다중 조작 - 선택된 노드들 삭제 (리팩터링됨)
        deleteSelectedNodes: () => {
          nodeOperationsDomain.deleteSelectedNodes();
        },

        moveSelectedNodes: (deltaX, deltaY) => {
          nodeOperationsDomain.moveSelectedNodes(deltaX, deltaY);
        },

        // 노드 관리
        addNode: (node) => {
          nodeDomain.addNode(node);
          updateLocalizationStoreRef();
        },

        updateNode: (nodeKey, updates) => {
          nodeDomain.updateNode(nodeKey, updates);
          updateLocalizationStoreRef();
        },

        deleteNode: (nodeKey) => {
          nodeDomain.deleteNode(nodeKey);
        },

        moveNode: (nodeKey, position) => {
          nodeDomain.moveNode(nodeKey, position);
        },

        // 대화 내용 수정 (실제 텍스트 기반)
        updateDialogue: (nodeKey, dialogue) => {
          nodeDomain.updateDialogue(nodeKey, dialogue);
        },

        updateNodeText: (nodeKey, speakerText, contentText) => {
          nodeDomain.updateNodeText(nodeKey, speakerText, contentText);
          updateLocalizationStoreRef(); // 즉시 동기화
        },

        updateChoiceText: (nodeKey, choiceKey, choiceText) => {
          nodeDomain.updateChoiceText(nodeKey, choiceKey, choiceText);
        },

        // 노드 타입 변환
        convertNodeType: (nodeKey, targetType) => {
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

        // 선택지 관리 (실제 텍스트 기반)
        addChoice: (nodeKey, choiceKey, choiceText, nextNodeKey = "") => {
          nodeOperationsDomain.addChoice(nodeKey, choiceKey, choiceText, nextNodeKey);
        },

        removeChoice: (nodeKey, choiceKey) => {
          nodeOperationsDomain.removeChoice(nodeKey, choiceKey);
        },

        // 연결 관리
        connectNodes: (fromNodeKey, toNodeKey, choiceKey) => {
          nodeDomain.connectNodes(fromNodeKey, toNodeKey, choiceKey);
        },

        // 연결 끊기
        disconnectNodes: (fromNodeKey, choiceKey) => {
          nodeDomain.disconnectNodes(fromNodeKey, choiceKey);
        },

        // AC-02: 선택지별 새 노드 자동 생성 및 연결 (리팩터링됨)
        createAndConnectChoiceNode: async (fromNodeKey, choiceKey, nodeType = "text") => {
          return await nodeOperationsDomain.createAndConnectChoiceNode(fromNodeKey, choiceKey, nodeType);
        },

        // 텍스트 노드에서 새 노드 자동 생성 및 연결
        createAndConnectTextNode: async (fromNodeKey, nodeType = "text") => {
          return await nodeOperationsDomain.createAndConnectTextNode(fromNodeKey, nodeType);
        },

        // 템플릿/씬 관리
        createTemplate: (templateKey) => {
          projectDomain.createTemplate(templateKey);
        },

        createScene: (templateKey, sceneKey) => {
          projectDomain.createScene(templateKey, sceneKey);
        },

        // 유틸리티 - 안정적인 노드 위치 계산
        getNextNodePosition: () => {
          return layoutDomain.getNextNodePosition();
        },

        // 개선된 자식 노드 위치 계산 - 실제 동적 크기 기반 (리팩터링됨)
        calculateChildNodePosition: (parentNodeKey, choiceKey) => {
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
        updateNodeKeyReference: (nodeKey, keyType, newKeyRef) => {
          nodeDomain.updateNodeKeyReference(nodeKey, keyType, newKeyRef);
        },

        updateChoiceKeyReference: (nodeKey, choiceKey, newKeyRef) => {
          nodeDomain.updateChoiceKeyReference(nodeKey, choiceKey, newKeyRef);
        },

        // 새로운 레이아웃 시스템 (즉시 배치) - 리팩터링됨
        arrangeAllNodes: async (internal = false) => {
          return await layoutDomain.arrangeAllNodes(internal);
        },

        arrangeSelectedNodeChildren: async (nodeKey, internal = false) => {
          return await layoutDomain.arrangeSelectedNodeChildren(nodeKey, internal);
        },

        arrangeSelectedNodeDescendants: async (nodeKey, internal = false) => {
          return await layoutDomain.arrangeSelectedNodeDescendants(nodeKey, internal);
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
          const state = get();
          const nodeKey = `scene_${Date.now()}`;
          const position = state.lastNodePosition;
          
          const sceneNode: SceneNodeWrapper = {
            nodeKey,
            nodeType: "scene",
            scene: {
              key: sceneKey,
              description,
              startNodeKey: undefined,
            },
            position,
            hidden: false,
          };

          // templateData에 새로운 씬 추가
          const updatedTemplateData = {
            ...state.templateData,
            [state.currentTemplate]: {
              ...state.templateData[state.currentTemplate],
              [sceneKey]: createEmptyScene(),
            },
          };

          set((state) => ({
            ...state,
            templateData: updatedTemplateData,
            sceneNodes: {
              ...(state as { sceneNodes?: Record<string, unknown> }).sceneNodes,
              [nodeKey]: sceneNode,
            },
            lastNodePosition: { x: position.x + 50, y: position.y + 50 },
          }));

          coreServices.pushToHistory(`씬 노드 생성: ${sceneKey}`);
          return nodeKey;
        },

        updateSceneNode: (nodeKey: string, sceneKey: string, description: string) => {
          set((state) => {
            const sceneNode = (state as { sceneNodes?: Record<string, unknown> }).sceneNodes[nodeKey];
            if (!sceneNode) return state;

            return {
              ...state,
              sceneNodes: {
                ...(state as { sceneNodes?: Record<string, unknown> }).sceneNodes,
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
          set((state) => {
            const sceneNode = (state as { sceneNodes?: Record<string, unknown> }).sceneNodes[nodeKey];
            if (!sceneNode) return state;

            // 씬 노드만 삭제하고 연결된 대화 노드는 유지
            const newSceneNodes = { ...(state as { sceneNodes?: Record<string, unknown> }).sceneNodes };
            delete newSceneNodes[nodeKey];

            return {
              ...state,
              sceneNodes: newSceneNodes,
            };
          });

          coreServices.pushToHistory(`씬 노드 삭제: ${nodeKey}`);
        },

        connectSceneToDialogue: (sceneNodeKey: string, dialogueNodeKey: string) => {
          set((prev) => {
            const state = prev as unknown as EditorState;
            const sceneNode = (state as unknown as { sceneNodes: Record<string, SceneNodeWrapper> }).sceneNodes[sceneNodeKey];
            if (!sceneNode) return prev;

            const templateKey = state.currentTemplate;
            const targetSceneKey = sceneNode.scene.key;
            const template = state.templateData[templateKey] || {};

            // 대상 노드가 어느 씬에 있는지 찾기
            let sourceSceneKey: string | null = null;
            for (const [sk, sc] of Object.entries(template)) {
              if (dialogueNodeKey in sc) {
                sourceSceneKey = sk;
                break;
              }
            }

            let updatedTemplateData = { ...state.templateData } as TemplateDialogues;

            if (sourceSceneKey && sourceSceneKey !== targetSceneKey) {
              const nodeWrapper = updatedTemplateData[templateKey][sourceSceneKey][dialogueNodeKey];
              if (nodeWrapper) {
                // 소스 씬에서 제거
                const { [dialogueNodeKey]: _removed, ...restSource } = updatedTemplateData[templateKey][sourceSceneKey];
                // 타겟 씬 보장 및 추가
                const targetScene = updatedTemplateData[templateKey][targetSceneKey] || {};
                updatedTemplateData = {
                  ...updatedTemplateData,
                  [templateKey]: {
                    ...updatedTemplateData[templateKey],
                    [sourceSceneKey]: restSource,
                    [targetSceneKey]: {
                      ...targetScene,
                      [dialogueNodeKey]: nodeWrapper,
                    },
                  },
                };
              }
            }

            return {
              ...(prev as Record<string, unknown>),
              templateData: updatedTemplateData,
              currentScene: targetSceneKey, // 다른 씬으로 마이그레이션 시 현재 씬도 전환하여 사용자에게 사라져 보이지 않도록 처리
              sceneNodes: {
                ...(state as unknown as { sceneNodes: Record<string, SceneNodeWrapper> }).sceneNodes,
                [sceneNodeKey]: {
                  ...sceneNode,
                  scene: {
                    ...sceneNode.scene,
                    startNodeKey: dialogueNodeKey,
                  },
                },
              },
            } as unknown as EditorState;
          });

          coreServices.pushToHistory(`씬 노드 연결: ${sceneNodeKey} -> ${dialogueNodeKey}`);
        },

        disconnectSceneFromDialogue: (sceneNodeKey: string) => {
          set((state) => {
            const sceneNode = (state as { sceneNodes?: Record<string, unknown> }).sceneNodes[sceneNodeKey];
            if (!sceneNode) return state;

            return {
              ...state,
              sceneNodes: {
                ...(state as { sceneNodes?: Record<string, unknown> }).sceneNodes,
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

          set((state) => ({
            ...state,
            templateName: finalTemplateName,
          }));

          coreServices.pushToHistory(`템플릿 이름 변경: ${finalTemplateName}`);
        },

        // ===== 이벤트 노드 관련 함수 =====
        createEventNode: (eventKey: string, eventType: "onEnter" | "onShow" | "onTrySkip" | "onExit") => {
          const state = get();
          const nodeKey = `event_${Date.now()}`;
          const position = state.lastNodePosition;
          
          const eventNode: EventNodeWrapper = {
            nodeKey,
            nodeType: "event",
            event: {
              eventKey,
              eventType,
            },
            position,
            hidden: false,
          };

          set((state) => ({
            ...state,
            eventNodes: {
              ...(state as { eventNodes?: Record<string, unknown> }).eventNodes,
              [nodeKey]: eventNode,
            },
            lastNodePosition: { x: position.x + 50, y: position.y + 50 },
          }));

          coreServices.pushToHistory(`이벤트 노드 생성: ${eventKey}`);
          return nodeKey;
        },

        updateEventNode: (nodeKey: string, eventKey: string, eventType: "onEnter" | "onShow" | "onTrySkip" | "onExit") => {
          set((state) => {
            const eventNode = (state as { eventNodes?: Record<string, unknown> }).eventNodes[nodeKey];
            if (!eventNode) return state;

            return {
              ...state,
              eventNodes: {
                ...(state as { eventNodes?: Record<string, unknown> }).eventNodes,
                [nodeKey]: {
                  ...eventNode,
                  event: {
                    eventKey,
                    eventType,
                  },
                },
              },
            };
          });

          coreServices.pushToHistory(`이벤트 노드 수정: ${eventKey}`);
        },

        deleteEventNode: (nodeKey: string) => {
          set((state) => {
            const eventNode = (state as { eventNodes?: Record<string, unknown> }).eventNodes[nodeKey];
            if (!eventNode) return state;

            // 이벤트 노드만 삭제
            const newEventNodes = { ...(state as { eventNodes?: Record<string, unknown> }).eventNodes };
            delete newEventNodes[nodeKey];

            return {
              ...state,
              eventNodes: newEventNodes,
            };
          });

          coreServices.pushToHistory(`이벤트 노드 삭제: ${nodeKey}`);
        },
      };
    },
    {
      name: "script-weaver-editor", // localStorage key
      version: 1,
      onRehydrateStorage: () => (state) => {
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
  )
);

// 초기 참조 설정
setTimeout(() => {
  const localizationStore = useLocalizationStore.getState();
  localizationStore._setEditorStore({ getState: useEditorStore.getState });
}, 0);
