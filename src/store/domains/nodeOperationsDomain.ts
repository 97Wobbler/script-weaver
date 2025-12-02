import type { EditorNodeWrapper, Dialogue, Scene, TemplateDialogues, TextDialogue, ChoiceDialogue, InputDialogue, ConditionRouterNodeWrapper, ConditionRouterNode, NodeWrapper, SceneNodeWrapper, EventNodeWrapper } from "../../types/dialogue";
import type { ICoreServices, ExtendedClipboardData, ConnectionInfo, DomainGetState, DomainSetState, INodeDomain, ILayoutDomain, IHistoryDomain } from "../types/editorTypes";
import { useLocalizationStore } from "../localizationStore";
import { cleanupUnusedKeysAfterDeletion } from "../../utils/keyCleanup";

// 확장된 클립보드 데이터 (모듈 레벨)
let clipboardData: ExtendedClipboardData = { nodes: [], connections: [] };

/**
 * Node Operations Domain - 노드 복합 연산 관리
 *
 * ## 📋 주요 책임
 * - **노드 생성**: 텍스트/선택지 노드 생성 및 로컬라이제이션 설정
 * - **자동 연결**: 노드 생성과 동시에 부모-자식 관계 설정
 * - **복사/붙여넣기**: 클립보드 기반 노드 복제 및 배치
 * - **다중 작업**: 선택된 여러 노드의 일괄 삭제/이동
 * - **선택지 관리**: 동적 선택지 추가/제거
 * - **복합 액션**: 여러 단계 작업을 하나의 히스토리로 그룹화
 *
 * ## 🔄 의존성 관리
 * - **Core Services**: 키 생성, 제한 검증, 복합 액션 관리
 * - **Node Core**: 기본 CRUD 연산 위임
 * - **Layout Domain**: 자동 정렬 및 위치 계산
 * - **History Domain**: 복합 액션 시작/종료
 * - **LocalizationStore**: 텍스트 키 생성 및 정리
 *
 * ## 🎯 핵심 특징
 * - **감춤→정렬→표시**: 자연스러운 UX를 위한 노드 생성 순서
 * - **로컬라이제이션 통합**: 노드 생성 시 자동 텍스트 키 생성
 * - **클립보드 관리**: 모듈 레벨 클립보드로 복사/붙여넣기 지원
 * - **일괄 처리**: 다중 노드 작업의 효율적 처리
 * - **키 정리**: 노드 삭제 시 미사용 로컬라이제이션 키 자동 정리
 *
 * @description 11개 public 메서드 + 15개 private 헬퍼 메서드
 */
export class NodeOperationsDomain {
  constructor(
    private getState: DomainGetState,
    private setState: DomainSetState,
    private coreServices: ICoreServices,
    private updateLocalizationStoreRef: () => void,
    private nodeDomain: INodeDomain, // NODE CORE DOMAIN 의존성
    private layoutDomain: ILayoutDomain, // LAYOUT DOMAIN 의존성
    private historyDomain: IHistoryDomain // HISTORY DOMAIN 의존성
  ) {}

  // === 노드 생성 (2개) ===

  /**
   * 텍스트 노드 생성
   */
  createTextNode(contentText: string = "", speakerText: string = ""): string {
    const validationResult = this.coreServices.validateNodeCountLimit();
    if (!validationResult.isValid) {
      return "";
    }

    const nodeKey = this.coreServices.generateNodeKey();
    const position = this.layoutDomain.getNextNodePosition();

    // 로컬라이제이션 키 생성
    const localizationStore = useLocalizationStore.getState();
    let textKeyRef: string | undefined;
    let speakerKeyRef: string | undefined;

    if (contentText) {
      const result = localizationStore.generateTextKey(contentText);
      localizationStore.setText(result.key, contentText);
      textKeyRef = result.key;
    }

    if (speakerText) {
      const result = localizationStore.generateSpeakerKey(speakerText);
      localizationStore.setText(result.key, speakerText);
      speakerKeyRef = result.key;
    }

    const dialogue: TextDialogue = {
      type: "text",
      speakerText,
      contentText,
      speakerKeyRef,
      textKeyRef,
    };

    const node: EditorNodeWrapper = {
      nodeKey,
      nodeType: "dialogue",
      dialogue,
      position,
      hidden: false,
    };

    this.nodeDomain.addNode(node);
    return nodeKey;
  }

  /**
   * 선택지 노드 생성
   */
  createChoiceNode(contentText: string = "", speakerText: string = ""): string {
    const validationResult = this.coreServices.validateNodeCountLimit();
    if (!validationResult.isValid) {
      return "";
    }

    const nodeKey = this.coreServices.generateNodeKey();
    const position = this.layoutDomain.getNextNodePosition();

    // 로컬라이제이션 키 생성
    const localizationStore = useLocalizationStore.getState();
    let textKeyRef: string | undefined;
    let speakerKeyRef: string | undefined;

    if (contentText) {
      const result = localizationStore.generateTextKey(contentText);
      localizationStore.setText(result.key, contentText);
      textKeyRef = result.key;
    }

    if (speakerText) {
      const result = localizationStore.generateSpeakerKey(speakerText);
      localizationStore.setText(result.key, speakerText);
      speakerKeyRef = result.key;
    }

    // 기본 선택지 생성
    const defaultChoices = this.coreServices.createDefaultChoices();

    const dialogue: ChoiceDialogue = {
      type: "choice",
      speakerText,
      contentText,
      speakerKeyRef,
      textKeyRef,
      choices: defaultChoices,
    };

    const node: EditorNodeWrapper = {
      nodeKey,
      nodeType: "dialogue",
      dialogue,
      position,
      hidden: false,
    };

    this.nodeDomain.addNode(node);
    return nodeKey;
  }

  /**
   * 입력 노드 생성 (v3.0)
   */
  createInputNode(contentText: string = "", speakerText: string = ""): string {
    const validationResult = this.coreServices.validateNodeCountLimit();
    if (!validationResult.isValid) {
      return "";
    }

    const nodeKey = this.coreServices.generateNodeKey();
    const position = this.layoutDomain.getNextNodePosition();

    // 로컬라이제이션 키 생성
    const localizationStore = useLocalizationStore.getState();
    let textKeyRef: string | undefined;
    let speakerKeyRef: string | undefined;

    if (contentText) {
      const result = localizationStore.generateTextKey(contentText);
      localizationStore.setText(result.key, contentText);
      textKeyRef = result.key;
    }

    if (speakerText) {
      const result = localizationStore.generateSpeakerKey(speakerText);
      localizationStore.setText(result.key, speakerText);
      speakerKeyRef = result.key;
    }

    const dialogue: InputDialogue = {
      type: "input",
      speakerText,
      contentText,
      speakerKeyRef,
      textKeyRef,
    };

    const node: EditorNodeWrapper = {
      nodeKey,
      nodeType: "dialogue",
      dialogue,
      position,
      hidden: false,
    };

    this.nodeDomain.addNode(node);
    return nodeKey;
  }

  /**
   * ConditionRouterNode 노드 생성 (v3.0)
   */
  createConditionRouterNode(): string {
    const validationResult = this.coreServices.validateNodeCountLimit();
    if (!validationResult.isValid) {
      return "";
    }

    const nodeKey = this.coreServices.generateNodeKey();
    const position = this.layoutDomain.getNextNodePosition();

    // 기본 조건 2개 생성
    const timestamp = Date.now();
    const condition1Key = `condition_${timestamp}_1`;
    const condition2Key = `condition_${timestamp + 1}_2`;

    const router: ConditionRouterNode = {
      type: "condition-router",
      conditions: {
        [condition1Key]: {
          description: "",
          nextTarget: {
            targetType: "dialogue",
            targetKey: "",
          },
        },
        [condition2Key]: {
          description: "",
          nextTarget: {
            targetType: "dialogue",
            targetKey: "",
          },
        },
      },
      position,
    };

    const node: ConditionRouterNodeWrapper = {
      nodeKey,
      nodeType: "condition-router",
      router,
      position,
      hidden: false,
    };

    this.nodeDomain.addNode(node);
    return nodeKey;
  }

  // === 자동 생성/연결 (2개) ===

  /**
   * 선택지 노드 생성 및 연결
   */
  async createAndConnectChoiceNode(fromNodeKey: string, choiceKey: string, nodeType: "text" | "choice" = "text"): Promise<string> {
    const validation = this._validateChoiceNodeCreation(fromNodeKey, choiceKey);
    if (!validation.isValid || !validation.fromNode || !validation.choice || !validation.currentScene) {
      return "";
    }

    const { newNodeKey, newNode, tempPosition } = this._createNewChoiceChild(validation.fromNode, fromNodeKey, choiceKey, nodeType);

    this._connectAndUpdateChoiceNode(validation.fromNode, fromNodeKey, choiceKey, validation.choice, newNodeKey, newNode, tempPosition);

    await this._finalizeChoiceNodeCreation(fromNodeKey, newNodeKey);

    return newNodeKey;
  }

  /**
   * 텍스트 노드 생성 및 연결
   */
  async createAndConnectTextNode(fromNodeKey: string, nodeType: "text" | "choice" = "text"): Promise<string> {
    const validation = this._validateTextNodeCreation(fromNodeKey);
    if (!validation.isValid || !validation.fromNode || !validation.currentScene) {
      return "";
    }

    const { newNodeKey, newNode, tempPosition } = this._createNewTextChild(validation.fromNode, fromNodeKey, nodeType);

    this._connectAndUpdateTextNode(validation.fromNode, fromNodeKey, newNodeKey, newNode, tempPosition);

    await this._finalizeTextNodeCreation(fromNodeKey, newNodeKey);

    return newNodeKey;
  }

  // === 복사/붙여넣기 (3개) ===

  /**
   * 선택된 노드들 복사 (내부 연결 관계 포함)
   * 모든 노드 타입 지원: dialogue, scene, event, condition-router
   */
  copySelectedNodes(): void {
    const state = this.getState();
    // v3.0: 모든 노드 타입 지원
    const allNodesMap = state.nodes;

    // 선택된 노드가 있으면 선택된 노드들을, 없으면 현재 선택된 단일 노드를 복사
    const targetKeys = state.selectedNodeKeys.size > 0 ? Array.from(state.selectedNodeKeys) : state.selectedNodeKey ? [state.selectedNodeKey] : [];

    const nodesToCopy: NodeWrapper[] = [];
    targetKeys.forEach((nodeKey: string) => {
      const node = allNodesMap[nodeKey];
      if (node) {
        nodesToCopy.push(JSON.parse(JSON.stringify(node)));
      }
    });

    // 선택된 노드들 간의 내부 연결 관계 추출 (dialogue 노드 간 연결만 추출)
    const dialogueNodesMap = Object.values(state.nodes)
      .filter(n => n.nodeType === "dialogue")
      .reduce((acc, n) => ({ ...acc, [n.nodeKey]: n as EditorNodeWrapper }), {} as Record<string, EditorNodeWrapper>);
    const connections = this._extractInternalConnections(targetKeys, dialogueNodesMap);

    clipboardData = {
      nodes: nodesToCopy,
      connections: connections,
    };

    if (state.showToast && nodesToCopy.length > 0) {
      const connectionCount = connections.length;
      const message = connectionCount > 0 ? `${nodesToCopy.length}개 노드와 ${connectionCount}개 연결을 복사했습니다.` : `${nodesToCopy.length}개 노드를 복사했습니다.`;
      state.showToast(message, "success");
    }
  }

  /**
   * 노드 붙여넣기 (내부 연결 관계 복원)
   */
  pasteNodes(position?: { x: number; y: number }): void {
    if (clipboardData.nodes.length === 0) return;

    const state = this.getState();
    const nodesToPaste = clipboardData.nodes.length;

    // 1. 붙여넣기 작업 검증
    if (!this._validatePasteOperation(nodesToPaste)) {
      return;
    }

    // 2. 붙여넣기 위치 계산: 뷰포트 중앙을 기준으로 시작
    const center = (this.layoutDomain as unknown as { getViewportCenterPosition: () => { x: number; y: number } }).getViewportCenterPosition();
    const startX = position?.x ?? center.x;
    const startY = position?.y ?? center.y;

    // 3. 새 노드들 생성 및 ID 매핑 테이블 생성
    const { newNodes, newNodeKeys, nodeIdMapping } = this._createPastedNodesWithMapping(startX, startY);

    // 4. 모든 노드를 한 번에 추가 (v3.0: 통합 nodes 맵 사용)
    this.setState((currentState) => {
      const updatedNodes = { ...currentState.nodes };

      newNodes.forEach((node) => {
        updatedNodes[node.nodeKey] = node;
      });

      return {
        nodes: updatedNodes,
        selectedNodeKey: newNodes.length > 0 ? newNodes[newNodes.length - 1].nodeKey : currentState.selectedNodeKey,
        selectedNodeKeys: new Set(newNodeKeys),
      };
    });

    // 5. 연결 관계 복원
    const restoredConnections = this._restoreConnections(nodeIdMapping);

    // 6. 상태 변경 후에 히스토리에 추가
    this.coreServices.pushToHistory("노드 붙여넣기");
    this.updateLocalizationStoreRef();

    if (state.showToast) {
      const message =
        restoredConnections > 0
          ? `${clipboardData.nodes.length}개 노드와 ${restoredConnections}개 연결을 붙여넣었습니다.`
          : `${clipboardData.nodes.length}개 노드를 붙여넣었습니다.`;
      state.showToast(message, "success");
    }
  }

  /**
   * 노드 복제
   */
  duplicateNode(nodeKey: string): string {
    const state = this.getState();
    // v3.0: nodes 맵에서 직접 조회
    const nodeWrapper = state.nodes[nodeKey];
    if (!nodeWrapper || nodeWrapper.nodeType !== "dialogue") return "";

    const originalNode = nodeWrapper as EditorNodeWrapper;

    // 임시로 클립보드에 저장하고 붙여넣기 (단일 노드는 연결 없음)
    const originalClipboard = { ...clipboardData };
    clipboardData = {
      nodes: [originalNode],
      connections: [],
    };

    this.pasteNodes({
      x: originalNode.position.x + 50,
      y: originalNode.position.y + 50,
    });

    // 클립보드 복원
    clipboardData = originalClipboard;

    return state.selectedNodeKeys.size > 0 ? (Array.from(state.selectedNodeKeys)[0] as string) : "";
  }

  // === 다중 작업 (2개) ===

  /**
   * 선택된 노드들 삭제
   */
  deleteSelectedNodes(): void {
    const { targetKeys, currentScene } = this._getNodesForDeletion();
    if (targetKeys.length === 0 || !currentScene) {
      return;
    }

    // 새로운 방식: 삭제 후 전체 스캔하여 키 정리
    this._performNodesDeletion(targetKeys);

    // 삭제 후 현재 씬 상태를 가져와서 키 정리
    const updatedState = this.getState();
    // v3.0: nodes 맵에서 dialogue 노드만 추출
    const updatedDialogueNodesMap = Object.values(updatedState.nodes)
      .filter(n => n.nodeType === "dialogue")
      .reduce((acc, n) => ({ ...acc, [n.nodeKey]: n as EditorNodeWrapper }), {} as Record<string, EditorNodeWrapper>);
    cleanupUnusedKeysAfterDeletion(updatedDialogueNodesMap);

    this._finalizeNodesDeletion(targetKeys);
  }

  /**
   * 선택된 노드들 이동
   * 모든 노드 타입 지원: dialogue, scene, event, condition-router
   */
  moveSelectedNodes(deltaX: number, deltaY: number): void {
    const state = this.getState();
    const targetKeys = state.selectedNodeKeys.size > 0 ? Array.from(state.selectedNodeKeys) : state.selectedNodeKey ? [state.selectedNodeKey] : [];

    targetKeys.forEach((nodeKey: string) => {
      // v3.0: 모든 노드 타입 지원
      const nodeWrapper = state.nodes[nodeKey];
      if (!nodeWrapper) return;

      this.nodeDomain.moveNode(nodeKey, {
        x: nodeWrapper.position.x + deltaX,
        y: nodeWrapper.position.y + deltaY,
      });
    });
  }

  // === 선택지 관리 (2개) ===

  /**
   * 선택지 추가
   */
  addChoice(nodeKey: string, choiceKey: string, choiceText: string, nextNodeKey: string = ""): void {
    const state = this.getState();
    // v3.0: nodes 맵에서 직접 조회
    const nodeWrapper = state.nodes[nodeKey];
    if (!nodeWrapper || nodeWrapper.nodeType !== "dialogue") return;

    const node = nodeWrapper as EditorNodeWrapper;
    if (node.dialogue.type !== "choice") return;

    // 로컬라이제이션 키 생성
    const localizationStore = useLocalizationStore.getState();
    const result = localizationStore.generateChoiceKey(choiceText);
    localizationStore.setText(result.key, choiceText);

    const updatedChoices = {
      ...node.dialogue.choices,
      [choiceKey]: {
        choiceText,
        textKeyRef: result.key,
        nextNodeKey,
      },
    };

    this.nodeDomain.updateNode(nodeKey, {
      dialogue: {
        ...node.dialogue,
        choices: updatedChoices,
      },
    });
  }

  /**
   * 선택지 제거
   */
  removeChoice(nodeKey: string, choiceKey: string): void {
    const state = this.getState();
    // v3.0: nodes 맵에서 직접 조회
    const nodeWrapper = state.nodes[nodeKey];
    if (!nodeWrapper || nodeWrapper.nodeType !== "dialogue") return;

    const node = nodeWrapper as EditorNodeWrapper;
    if (node.dialogue.type !== "choice") return;

    const choice = node.dialogue.choices?.[choiceKey];
    if (!choice) return;

    // 로컬라이제이션 키 정리
    const localizationStore = useLocalizationStore.getState();
    if (choice.textKeyRef) {
      localizationStore.deleteKey(choice.textKeyRef);
    }

    const updatedChoices = { ...node.dialogue.choices };
    delete updatedChoices[choiceKey];

    this.nodeDomain.updateNode(nodeKey, {
      dialogue: {
        ...node.dialogue,
        choices: updatedChoices,
      },
    });
  }

  // === 헬퍼 메서드들 ===

  // 붙여넣기 관련 헬퍼들
  private _validatePasteOperation(nodesToPaste: number): boolean {
    const state = this.getState();
    const currentNodeCount = this.nodeDomain.getCurrentNodeCount();
    const totalAfterPaste = currentNodeCount + nodesToPaste;

    if (totalAfterPaste > 100) {
      if (state.showToast) {
        state.showToast(`노드 개수 제한 초과: 현재 ${currentNodeCount}개 + 붙여넣기 ${nodesToPaste}개 = ${totalAfterPaste}개 (최대 100개)`, "warning");
      }
      return false;
    }
    return true;
  }

  private _setupPastedNodeLocalization(newNode: EditorNodeWrapper): void {
    const localizationStore = useLocalizationStore.getState();

    if (newNode.dialogue.type === "text" || newNode.dialogue.type === "choice") {
      // 화자 텍스트가 있으면 새 키 생성
      if (newNode.dialogue.speakerText) {
        const result = localizationStore.generateSpeakerKey(newNode.dialogue.speakerText);
        localizationStore.setText(result.key, newNode.dialogue.speakerText);
        newNode.dialogue.speakerKeyRef = result.key;
      }

      // 내용 텍스트가 있으면 새 키 생성
      if (newNode.dialogue.contentText) {
        const result = localizationStore.generateTextKey(newNode.dialogue.contentText);
        localizationStore.setText(result.key, newNode.dialogue.contentText);
        newNode.dialogue.textKeyRef = result.key;
      }
    }

    // 선택지 텍스트들도 새 키 생성
    if (newNode.dialogue.type === "choice" && newNode.dialogue.choices) {
      Object.entries(newNode.dialogue.choices).forEach(([, choice]) => {
        if (choice.choiceText) {
          const result = localizationStore.generateChoiceKey(choice.choiceText);
          localizationStore.setText(result.key, choice.choiceText);
          choice.textKeyRef = result.key;
        }
        // 연결된 노드 참조는 제거 (복사된 노드는 연결 없음)
        choice.nextNodeKey = "";
      });
    }

    // 텍스트 노드의 연결도 제거
    if (newNode.dialogue.type === "text") {
      newNode.dialogue.nextNodeKey = undefined;
    }
  }

  /**
   * 붙여넣기용 노드들을 생성하고 ID 매핑을 생성합니다.
   * 모든 노드 타입 지원: dialogue, scene, event, condition-router
   */
  private _createPastedNodesWithMapping(
    startX: number,
    startY: number
  ): {
    newNodes: NodeWrapper[];
    newNodeKeys: string[];
    nodeIdMapping: Map<string, string>;
  } {
    const newNodeKeys: string[] = [];
    const newNodes: NodeWrapper[] = [];
    const nodeIdMapping = new Map<string, string>(); // 기존 노드 ID → 새 노드 ID

    // 원본 노드들의 경계 박스 계산 (상대적 위치 보존을 위해)
    const originalPositions = clipboardData.nodes.map((node) => node.position);
    const minX = Math.min(...originalPositions.map((pos) => pos.x));
    const minY = Math.min(...originalPositions.map((pos) => pos.y));

    // 새 노드들을 준비 (상대적 위치 보존)
    clipboardData.nodes.forEach((originalNode) => {
      const newNodeKey = this.coreServices.generateNodeKey();

      // 상대적 위치 계산: 원본의 상대 위치를 유지하면서 새 시작점으로 이동
      const relativeX = originalNode.position.x - minX;
      const relativeY = originalNode.position.y - minY;
      const newPosition = {
        x: startX + relativeX,
        y: startY + relativeY,
      };

      const newNode: NodeWrapper = {
        ...JSON.parse(JSON.stringify(originalNode)),
        nodeKey: newNodeKey,
        position: newPosition,
      };

      // ID 매핑 저장
      nodeIdMapping.set(originalNode.nodeKey, newNodeKey);

      // dialogue 노드인 경우에만 로컬라이제이션 설정 (연결 제거는 하지 않음 - 나중에 복원할 예정)
      if (newNode.nodeType === "dialogue") {
        this._setupPastedNodeLocalizationWithoutConnectionCleanup(newNode as EditorNodeWrapper);
      }

      // STORY-014: 씬 노드와 이벤트 노드의 키 중복 방지 및 자동 재명명
      if (newNode.nodeType === "scene") {
        const sceneNode = newNode as SceneNodeWrapper;
        const originalSceneKey = sceneNode.scene?.key || "";
        const uniqueSceneKey = this._generateUniqueSceneKey(originalSceneKey, newNodes);
        sceneNode.scene = {
          ...sceneNode.scene,
          key: uniqueSceneKey,
        };
      } else if (newNode.nodeType === "event") {
        const eventNode = newNode as EventNodeWrapper;
        const originalEventKey = eventNode.event?.eventKey || "";
        const uniqueEventKey = this._generateUniqueEventKey(originalEventKey, newNodes);
        eventNode.event = {
          ...eventNode.event,
          eventKey: uniqueEventKey,
        };
      }

      newNodes.push(newNode);
      newNodeKeys.push(newNodeKey);
    });
    return { newNodes, newNodeKeys, nodeIdMapping };
  }

  // 삭제 관련 헬퍼들
  private _getNodesForDeletion(): { targetKeys: string[]; currentScene: Scene | null } {
    const state = this.getState();
    const targetKeys = state.selectedNodeKeys.size > 0 ? Array.from(state.selectedNodeKeys) : state.selectedNodeKey ? [state.selectedNodeKey] : [];
    // v3.0: nodes 맵에서 dialogue 노드만 추출 (레거시 Scene 타입으로 변환)
    const currentScene = Object.values(state.nodes)
      .filter(n => n.nodeType === "dialogue")
      .reduce((acc, n) => ({ ...acc, [n.nodeKey]: n as EditorNodeWrapper }), {} as Record<string, EditorNodeWrapper>);

    return { targetKeys, currentScene: Object.keys(currentScene).length > 0 ? currentScene : null };
  }

  private _performNodesDeletion(targetKeys: string[]): void {
    targetKeys.forEach((nodeKey) => {
      this.nodeDomain.deleteNode(nodeKey, { recordHistory: false, skipKeyCleanup: true }); // 키 정리는 마지막에 일괄 처리
    });
  }

  private _finalizeNodesDeletion(targetKeys: string[]): void {
    // 선택 상태 정리
    this.nodeDomain.clearSelection();

    // 히스토리 추가 (통합 히스토리)
    this.coreServices.pushToHistory(`${targetKeys.length}개 노드 삭제`);
    this.updateLocalizationStoreRef();
  }

  // STORY-014: 씬/이벤트 노드 키 중복 방지 헬퍼 메서드

  /**
   * 유일한 sceneKey를 생성합니다.
   * 기존 노드와 붙여넣을 노드 목록에서 중복을 체크하고, 필요시 숫자 suffix를 추가합니다.
   * 
   * 규칙:
   * - 원본 키가 유일하면 그대로 사용
   * - 중복이 있으면 `originalKey_1`, `originalKey_2` 형식으로 재명명
   * - 원본 키가 비어있으면 `scene_01`, `scene_02` 형식으로 생성
   */
  private _generateUniqueSceneKey(originalKey: string, pastedNodes: NodeWrapper[]): string {
    const state = this.getState();
    
    // 기존 노드들에서 sceneKey 목록 수집
    const existingSceneKeys = new Set<string>();
    Object.values(state.nodes).forEach((node) => {
      if (node.nodeType === "scene") {
        const sceneNode = node as SceneNodeWrapper;
        if (sceneNode.scene?.key) {
          existingSceneKeys.add(sceneNode.scene.key);
        }
      }
    });

    // 붙여넣을 노드들에서도 sceneKey 수집 (현재 노드 제외)
    pastedNodes.forEach((node) => {
      if (node.nodeType === "scene") {
        const sceneNode = node as SceneNodeWrapper;
        if (sceneNode.scene?.key && sceneNode.scene.key !== originalKey) {
          existingSceneKeys.add(sceneNode.scene.key);
        }
      }
    });

    // 원본 키가 비어있거나 scene_XX 형식이면 자동 생성
    if (!originalKey || originalKey.match(/^scene_\d+$/)) {
      const sceneNumbers: number[] = [];
      existingSceneKeys.forEach((key) => {
        const match = key.match(/^scene_(\d+)$/);
        if (match) {
          sceneNumbers.push(parseInt(match[1], 10));
        }
      });
      const nextNumber = sceneNumbers.length > 0 ? Math.max(...sceneNumbers) + 1 : 1;
      return `scene_${String(nextNumber).padStart(2, "0")}`;
    }

    // 원본 키가 유일하면 그대로 사용
    if (!existingSceneKeys.has(originalKey)) {
      return originalKey;
    }

    // 중복이 있으면 숫자 suffix 추가
    let suffix = 1;
    let candidateKey = `${originalKey}_${suffix}`;
    while (existingSceneKeys.has(candidateKey)) {
      suffix++;
      candidateKey = `${originalKey}_${suffix}`;
    }

    return candidateKey;
  }

  /**
   * 유일한 eventKey를 생성합니다.
   * 기존 노드와 붙여넣을 노드 목록에서 중복을 체크하고, 필요시 숫자 suffix를 추가합니다.
   * 
   * 규칙:
   * - 원본 키가 유일하면 그대로 사용
   * - 중복이 있으면 `originalKey_1`, `originalKey_2` 형식으로 재명명
   * - 원본 키가 비어있으면 `event_01`, `event_02` 형식으로 생성
   */
  private _generateUniqueEventKey(originalKey: string, pastedNodes: NodeWrapper[]): string {
    const state = this.getState();
    
    // 기존 노드들에서 eventKey 목록 수집
    const existingEventKeys = new Set<string>();
    Object.values(state.nodes).forEach((node) => {
      if (node.nodeType === "event") {
        const eventNode = node as EventNodeWrapper;
        if (eventNode.event?.eventKey) {
          existingEventKeys.add(eventNode.event.eventKey);
        }
      }
    });

    // 붙여넣을 노드들에서도 eventKey 수집 (현재 노드 제외)
    pastedNodes.forEach((node) => {
      if (node.nodeType === "event") {
        const eventNode = node as EventNodeWrapper;
        if (eventNode.event?.eventKey && eventNode.event.eventKey !== originalKey) {
          existingEventKeys.add(eventNode.event.eventKey);
        }
      }
    });

    // 원본 키가 비어있거나 event_XX 형식이면 자동 생성
    if (!originalKey || originalKey.match(/^event_\d+$/)) {
      const eventNumbers: number[] = [];
      existingEventKeys.forEach((key) => {
        const match = key.match(/^event_(\d+)$/);
        if (match) {
          eventNumbers.push(parseInt(match[1], 10));
        }
      });
      const nextNumber = eventNumbers.length > 0 ? Math.max(...eventNumbers) + 1 : 1;
      return `event_${String(nextNumber).padStart(2, "0")}`;
    }

    // 원본 키가 유일하면 그대로 사용
    if (!existingEventKeys.has(originalKey)) {
      return originalKey;
    }

    // 중복이 있으면 숫자 suffix 추가
    let suffix = 1;
    let candidateKey = `${originalKey}_${suffix}`;
    while (existingEventKeys.has(candidateKey)) {
      suffix++;
      candidateKey = `${originalKey}_${suffix}`;
    }

    return candidateKey;
  }

  // 유틸리티 헬퍼들
  private _ensureSceneExists(templateData: TemplateDialogues, templateKey: string, sceneKey: string): TemplateDialogues {
    if (!templateData[templateKey]) {
      templateData = {
        ...templateData,
        [templateKey]: {},
      };
    }

    if (!templateData[templateKey][sceneKey]) {
      templateData = {
        ...templateData,
        [templateKey]: {
          ...templateData[templateKey],
          [sceneKey]: {},
        },
      };
    }

    return templateData;
  }

  private _createBaseTextDialogue(speakerText: string = "", contentText: string = "", speakerKeyRef?: string, textKeyRef?: string, nextNodeKey?: string): TextDialogue {
    return {
      type: "text",
      speakerText,
      contentText,
      speakerKeyRef,
      textKeyRef,
      nextNodeKey,
    };
  }

  private _createBaseChoiceDialogue(
    speakerText: string = "",
    contentText: string = "",
    speakerKeyRef?: string,
    textKeyRef?: string,
    choices: ChoiceDialogue["choices"] = {}
  ): ChoiceDialogue {
    const defaultChoices =
      choices && Object.keys(choices).length > 0
        ? choices
        : this.coreServices.createDefaultChoices();

    return {
      type: "choice",
      speakerText,
      contentText,
      speakerKeyRef,
      textKeyRef,
      choices: defaultChoices,
    };
  }

  // 노드 생성/연결 헬퍼들
  private _validateChoiceNodeCreation(
    fromNodeKey: string,
    choiceKey: string
  ): {
    isValid: boolean;
    fromNode: EditorNodeWrapper | null;
    choice: { [key: string]: unknown } | null;
    currentScene: Scene | null;
  } {
    this.historyDomain.startCompoundAction(`선택지에서 새 노드 생성: ${fromNodeKey} -> ${choiceKey}`);

    const validationResult = this.coreServices.validateNodeCountLimit({ endCompoundAction: true });
    if (!validationResult.isValid) {
      return { isValid: false, fromNode: null, choice: null, currentScene: null };
    }

    const state = this.getState();
    // v3.0: nodes 맵에서 dialogue 노드만 추출 (레거시 Scene 타입으로 변환)
    const currentScene = Object.values(state.nodes)
      .filter(n => n.nodeType === "dialogue")
      .reduce((acc, n) => ({ ...acc, [n.nodeKey]: n as EditorNodeWrapper }), {} as Record<string, EditorNodeWrapper>);

    if (Object.keys(currentScene).length === 0) {
      this.coreServices.endCompoundAction();
      return { isValid: false, fromNode: null, choice: null, currentScene: null };
    }

    const fromNodeWrapper = state.nodes[fromNodeKey];
    if (!fromNodeWrapper || fromNodeWrapper.nodeType !== "dialogue") {
      this.coreServices.endCompoundAction();
      return { isValid: false, fromNode: null, choice: null, currentScene: null };
    }

    const fromNode = fromNodeWrapper as EditorNodeWrapper;
    if (fromNode.dialogue.type !== "choice") {
      this.coreServices.endCompoundAction();
      return { isValid: false, fromNode: null, choice: null, currentScene: null };
    }

    const choice = fromNode.dialogue.choices?.[choiceKey];
    if (!choice) {
      this.coreServices.endCompoundAction();
      return { isValid: false, fromNode: null, choice: null, currentScene: null };
    }

    return { isValid: true, fromNode, choice, currentScene };
  }

  private _createNewChoiceChild(
    fromNode: EditorNodeWrapper,
    fromNodeKey: string,
    choiceKey: string,
    nodeType: "text" | "choice"
  ): { newNodeKey: string; newNode: EditorNodeWrapper; tempPosition: { x: number; y: number } } {
    const newNodeKey = this.coreServices.generateNodeKey();
    const tempPosition = this.layoutDomain.calculateChildNodePosition(fromNodeKey, choiceKey);

    // 부모 노드의 화자 정보 복사
    const speakerText = fromNode.dialogue.speakerText || "";
    const speakerKeyRef = fromNode.dialogue.speakerKeyRef;

    let dialogue: Dialogue;
    switch (nodeType) {
      case "choice":
        dialogue = this._createBaseChoiceDialogue(speakerText, "", speakerKeyRef);
        break;
      case "text":
        dialogue = this._createBaseTextDialogue(speakerText, "", speakerKeyRef);
        break;
    }

    const newNode: EditorNodeWrapper = {
      nodeKey: newNodeKey,
      nodeType: "dialogue",
      dialogue,
      position: tempPosition,
      hidden: true, // 감춰진 상태로 생성
    };

    return { newNodeKey, newNode, tempPosition };
  }

  private _connectAndUpdateChoiceNode(
    fromNode: EditorNodeWrapper,
    fromNodeKey: string,
    choiceKey: string,
    choice: { [key: string]: unknown },
    newNodeKey: string,
    newNode: EditorNodeWrapper,
    _tempPosition: { x: number; y: number }
  ): void {
    // _tempPosition은 향후 위치 조정 기능을 위해 보관
    void _tempPosition;
    // 새 노드 추가
    this.nodeDomain.addNode(newNode);

    // 선택지 연결 업데이트
    const updatedChoice = { ...choice, nextNodeKey: newNodeKey } as any;
    const updatedChoices = { ...(fromNode.dialogue as ChoiceDialogue).choices, [choiceKey]: updatedChoice };

    this.nodeDomain.updateNode(fromNodeKey, {
      dialogue: {
        ...fromNode.dialogue,
        choices: updatedChoices,
      } as any,
    } as any);
  }

  private async _finalizeChoiceNodeCreation(fromNodeKey: string, newNodeKey: string): Promise<void> {
    // 선택 노드를 새로 생성된 노드로 변경
    this.nodeDomain.setSelectedNode(newNodeKey);

    // 자식 노드들 정렬 (위치 조정)
    await this.layoutDomain.arrangeSelectedNodeChildren(fromNodeKey, true);

    // 정렬 완료 후 새 노드 나타내기
    this.nodeDomain.updateNodeVisibility(newNodeKey, false);

    this.coreServices.endCompoundAction();
  }

  private _validateTextNodeCreation(fromNodeKey: string): {
    isValid: boolean;
    fromNode: EditorNodeWrapper | null;
    currentScene: Scene | null;
  } {
    this.historyDomain.startCompoundAction(`텍스트 노드에서 새 노드 생성: ${fromNodeKey}`);

    const validationResult = this.coreServices.validateNodeCountLimit({ endCompoundAction: true });
    if (!validationResult.isValid) {
      return { isValid: false, fromNode: null, currentScene: null };
    }

    const state = this.getState();
    // v3.0: nodes 맵에서 dialogue 노드만 추출 (레거시 Scene 타입으로 변환)
    const currentScene = Object.values(state.nodes)
      .filter(n => n.nodeType === "dialogue")
      .reduce((acc, n) => ({ ...acc, [n.nodeKey]: n as EditorNodeWrapper }), {} as Record<string, EditorNodeWrapper>);

    if (Object.keys(currentScene).length === 0) {
      this.coreServices.endCompoundAction();
      return { isValid: false, fromNode: null, currentScene: null };
    }

    const fromNode = this.coreServices.getNode(currentScene, fromNodeKey);
    if (!fromNode || fromNode.dialogue.type !== "text") {
      this.coreServices.endCompoundAction();
      return { isValid: false, fromNode: null, currentScene: null };
    }

    return { isValid: true, fromNode, currentScene };
  }

  private _createNewTextChild(
    fromNode: EditorNodeWrapper,
    fromNodeKey: string,
    nodeType: "text" | "choice"
  ): { newNodeKey: string; newNode: EditorNodeWrapper; tempPosition: { x: number; y: number } } {
    const newNodeKey = this.coreServices.generateNodeKey();
    const tempPosition = this.layoutDomain.calculateChildNodePosition(fromNodeKey);

    // 부모 노드의 화자 정보 복사
    const speakerText = fromNode.dialogue.speakerText || "";
    const speakerKeyRef = fromNode.dialogue.speakerKeyRef;

    let dialogue: Dialogue;
    if (nodeType === "choice") {
      dialogue = this._createBaseChoiceDialogue(speakerText, "", speakerKeyRef);
    } else {
      dialogue = this._createBaseTextDialogue(speakerText, "", speakerKeyRef);
    }

    const newNode: EditorNodeWrapper = {
      nodeKey: newNodeKey,
      nodeType: "dialogue",
      dialogue,
      position: tempPosition,
      hidden: true, // 감춰진 상태로 생성
    };

    return { newNodeKey, newNode, tempPosition };
  }

  private _connectAndUpdateTextNode(
    fromNode: EditorNodeWrapper,
    fromNodeKey: string,
    newNodeKey: string,
    newNode: EditorNodeWrapper,
    _tempPosition: { x: number; y: number }
  ): void {
    // _tempPosition은 향후 위치 조정 기능을 위해 보관
    void _tempPosition;
    // 새 노드 추가
    this.nodeDomain.addNode(newNode);

    // 텍스트 노드 연결 업데이트
    this.nodeDomain.updateNode(fromNodeKey, {
      dialogue: {
        ...fromNode.dialogue,
        nextNodeKey: newNodeKey,
      } as any,
    } as any);
  }

  private async _finalizeTextNodeCreation(fromNodeKey: string, newNodeKey: string): Promise<void> {
    // 선택 노드를 새로 생성된 노드로 변경
    this.nodeDomain.setSelectedNode(newNodeKey);

    // 자식 노드들 정렬 (위치 조정)
    await this.layoutDomain.arrangeSelectedNodeChildren(fromNodeKey, true);

    // 정렬 완료 후 새 노드 나타내기
    this.nodeDomain.updateNodeVisibility(newNodeKey, false);

    this.coreServices.endCompoundAction();
  }

  // === 복사/붙여넣기 고도화 헬퍼 메서드들 ===

  /**
   * 선택된 노드들 간의 내부 연결 관계를 추출합니다.
   */
  private _extractInternalConnections(selectedNodeKeys: string[], currentScene: Scene): ConnectionInfo[] {
    const connections: ConnectionInfo[] = [];
    const selectedKeySet = new Set(selectedNodeKeys);

    selectedNodeKeys.forEach((nodeKey) => {
      const node = this.coreServices.getNode(currentScene, nodeKey);
      if (!node) return;

      // 텍스트 노드의 nextNodeKey 체크
      if (node.dialogue.type === "text" && node.dialogue.nextNodeKey) {
        const targetKey = node.dialogue.nextNodeKey;
        const isInternal = selectedKeySet.has(targetKey);

        if (isInternal) {
          connections.push({
            sourceNodeKey: nodeKey,
            targetNodeKey: targetKey,
            connectionType: "text",
          });
        }
      }

      // 선택지 노드의 각 선택지 nextNodeKey 체크
      if (node.dialogue.type === "choice" && node.dialogue.choices) {
        const choiceDialogue = node.dialogue as ChoiceDialogue;
        Object.entries(choiceDialogue.choices).forEach(([choiceKey, choice]) => {
          if (choice.nextNodeKey) {
            const isInternal = selectedKeySet.has(choice.nextNodeKey);

            if (isInternal) {
              connections.push({
                sourceNodeKey: nodeKey,
                targetNodeKey: choice.nextNodeKey,
                connectionType: "choice",
                choiceKey: choiceKey,
              });
            }
          }
        });
      }
    });
    return connections;
  }

  /**
   * 붙여넣기 시 연결 관계를 복원합니다.
   */
  private _restoreConnections(nodeIdMapping: Map<string, string>): number {
    const state = this.getState();
    let restoredCount = 0;

    // v3.0: 노드별로 연결을 그룹화하여 한 번에 업데이트
    const nodeUpdates = new Map<string, Partial<EditorNodeWrapper>>();

    clipboardData.connections.forEach((connection) => {
      const newSourceKey = nodeIdMapping.get(connection.sourceNodeKey);
      const newTargetKey = nodeIdMapping.get(connection.targetNodeKey);

      if (!newSourceKey || !newTargetKey) {
        return;
      }

      const node = state.nodes[newSourceKey];
      if (!node || node.nodeType !== "dialogue") {
        return;
      }

      const sourceNode = node as EditorNodeWrapper;

      if (connection.connectionType === "text" && sourceNode.dialogue.type === "text") {
        // 텍스트 노드 연결 복원
        nodeUpdates.set(newSourceKey, {
          dialogue: {
            ...sourceNode.dialogue,
            nextNodeKey: newTargetKey,
          } as any,
        });
        restoredCount++;
      } else if (connection.connectionType === "choice" && connection.choiceKey && sourceNode.dialogue.type === "choice") {
        // 선택지 노드 연결 복원 - 기존 업데이트와 병합
        const choiceDialogue = sourceNode.dialogue as ChoiceDialogue;
        const choice = choiceDialogue.choices[connection.choiceKey];

        if (choice) {
          // 기존 업데이트가 있는지 확인하고 병합
          const existingUpdate = nodeUpdates.get(newSourceKey);
          const baseChoices = (existingUpdate?.dialogue as any)?.choices || choiceDialogue.choices;

          const updatedChoices = {
            ...baseChoices,
            [connection.choiceKey]: {
              ...choice,
              nextNodeKey: newTargetKey,
            },
          };

          nodeUpdates.set(newSourceKey, {
            dialogue: {
              ...sourceNode.dialogue,
              choices: updatedChoices,
            } as any,
          });

          restoredCount++;
        }
      }
    });

    // 한 번에 모든 노드 업데이트 실행
    nodeUpdates.forEach((update, nodeKey) => {
      this.nodeDomain.updateNode(nodeKey, update);
    });

    return restoredCount;
  }

  /**
   * 연결 제거 없이 로컬라이제이션을 설정합니다.
   */
  private _setupPastedNodeLocalizationWithoutConnectionCleanup(newNode: EditorNodeWrapper): void {
    const localizationStore = useLocalizationStore.getState();

    if (newNode.dialogue.type === "text" || newNode.dialogue.type === "choice") {
      // 화자 텍스트가 있으면 새 키 생성
      if (newNode.dialogue.speakerText) {
        const result = localizationStore.generateSpeakerKey(newNode.dialogue.speakerText);
        localizationStore.setText(result.key, newNode.dialogue.speakerText);
        newNode.dialogue.speakerKeyRef = result.key;
      }

      // 내용 텍스트가 있으면 새 키 생성
      if (newNode.dialogue.contentText) {
        const result = localizationStore.generateTextKey(newNode.dialogue.contentText);
        localizationStore.setText(result.key, newNode.dialogue.contentText);
        newNode.dialogue.textKeyRef = result.key;
      }
    }

    // 선택지 텍스트들도 새 키 생성 (연결은 그대로 유지)
    if (newNode.dialogue.type === "choice" && newNode.dialogue.choices) {
      const choiceDialogue = newNode.dialogue as ChoiceDialogue;
      Object.entries(choiceDialogue.choices).forEach(([, choice]) => {
        if (choice.choiceText) {
          const result = localizationStore.generateChoiceKey(choice.choiceText);
          localizationStore.setText(result.key, choice.choiceText);
          choice.textKeyRef = result.key;
        }
        // nextNodeKey는 그대로 유지 (나중에 매핑을 통해 업데이트)
      });
    }

    // 텍스트 노드의 nextNodeKey도 그대로 유지 (나중에 매핑을 통해 업데이트)
  }
}

/**
 * Node Operations Domain 팩토리 함수
 */
export function createNodeOperationsDomain(
  getState: DomainGetState,
  setState: DomainSetState,
  coreServices: ICoreServices,
  updateLocalizationStoreRef: () => void,
  nodeDomain: INodeDomain,
  layoutDomain: ILayoutDomain,
  historyDomain: IHistoryDomain
): NodeOperationsDomain {
  return new NodeOperationsDomain(getState, setState, coreServices, updateLocalizationStoreRef, nodeDomain, layoutDomain, historyDomain);
}
