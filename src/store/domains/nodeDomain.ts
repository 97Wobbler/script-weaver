import { useLocalizationStore } from "../localizationStore";
import type { EditorNodeWrapper, NodeWrapper, Dialogue, Scene, TextDialogue, ChoiceDialogue, InputDialogue, ConditionRouterNodeWrapper, SceneNodeWrapper, EventNodeWrapper } from "../../types/dialogue";
import type { ICoreServices, INodeDomain, NodeDeletionOptions, DomainGetState, DomainSetState } from "../types/editorTypes";
import { cleanupUnusedKeysAfterDeletion } from "../../utils/keyCleanup";

/**
 * Node Domain - 노드 핵심 CRUD 관리
 *
 * ## 📋 주요 책임
 * - **선택 관리**: 단일/다중 노드 선택 상태 관리
 * - **기본 CRUD**: 노드 생성, 조회, 수정, 삭제의 핵심 연산
 * - **내용 수정**: 노드 텍스트, 화자명, 선택지 텍스트 편집
 * - **연결 관리**: 노드 간 관계 설정 및 해제
 * - **위치 관리**: 노드 이동 및 가시성 제어
 * - **참조 관리**: 로컬라이제이션 키 참조 업데이트
 *
 * ## 🔄 의존성 관리
 * - **Core Services**: 히스토리 기록, 노드 키 생성
 * - **LocalizationStore**: 텍스트 데이터 동기화 및 키 관리
 * - **독립성**: 다른 도메인과 순환 의존성 없음
 *
 * ## 🎯 핵심 특징
 * - **연속 드래그 감지**: 마지막 드래그 시간 기반 히스토리 최적화
 * - **다중 선택 지원**: PropertyPanel 표시를 위한 대표 노드 선택
 * - **텍스트 동기화**: 실시간 로컬라이제이션 키 생성 및 업데이트
 * - **참조 무결성**: 노드 삭제 시 관련 참조 자동 정리
 *
 * @description 20개 public 메서드 + 15개 private 헬퍼 메서드
 */
export class NodeDomain implements Omit<INodeDomain, "lastDraggedNodeKey" | "lastDragActionTime" | "selectedNodeKeys"> {
  constructor(private getState: DomainGetState, private setState: DomainSetState, private coreServices: ICoreServices) {}

  // ===== 선택 관리 (4개) =====

  /**
   * 단일 노드를 선택합니다.
   */
  setSelectedNode(nodeKey?: string): void {
    const state = this.getState();

    // 다중 선택이 있는 경우, selectedNodeKey만 변경하고 selectedNodeKeys는 유지
    const currentSelectedKeys = state.selectedNodeKeys instanceof Set ? state.selectedNodeKeys : new Set();

    if (currentSelectedKeys.size > 1) {
      this.setState({
        selectedNodeKey: nodeKey,
      });
    } else {
      this.setState({
        selectedNodeKey: nodeKey,
        selectedNodeKeys: nodeKey ? new Set([nodeKey]) : new Set(),
      });
    }
  }

  /**
   * 노드 선택을 토글합니다.
   */
  toggleNodeSelection(nodeKey: string): void {
    const state = this.getState();
    const newSelectedKeys = new Set(state.selectedNodeKeys);

    if (newSelectedKeys.has(nodeKey)) {
      newSelectedKeys.delete(nodeKey);
    } else {
      newSelectedKeys.add(nodeKey);
    }

    // 다중 선택 시 PropertyPanel 표시를 위한 selectedNodeKey 설정
    let selectedNodeKey: string | undefined;
    if (newSelectedKeys.size === 0) {
      selectedNodeKey = undefined;
    } else if (newSelectedKeys.size === 1) {
      const firstKey = Array.from(newSelectedKeys)[0];
      selectedNodeKey = typeof firstKey === "string" ? firstKey : undefined;
    } else {
      // 다중 선택 시: 방금 추가된 노드를 대표로 선택
      // 만약 노드가 제거되었다면 첫 번째 노드를 선택
      const state = this.getState();
      const wasSelected = state.selectedNodeKeys instanceof Set && state.selectedNodeKeys.has(nodeKey);

      if (!wasSelected) {
        // 노드가 새로 추가됨 - 해당 노드를 대표로 선택
        selectedNodeKey = nodeKey;
      } else {
        // 노드가 제거됨 - 첫 번째 남은 노드를 선택
        const firstKey = Array.from(newSelectedKeys)[0];
        selectedNodeKey = typeof firstKey === "string" ? firstKey : undefined;
      }
    }

    const newState = {
      selectedNodeKeys: newSelectedKeys,
      selectedNodeKey: selectedNodeKey,
    };

    this.setState(newState);
  }

  /**
   * 모든 선택을 해제합니다.
   */
  clearSelection(): void {
    this.setState({
      selectedNodeKey: undefined,
      selectedNodeKeys: new Set(),
    });
  }

  /**
   * 여러 노드를 한번에 선택합니다.
   */
  selectMultipleNodes(nodeKeys: string[]): void {
    const newSelectedKeys = new Set(nodeKeys);

    this.setState({
      selectedNodeKeys: newSelectedKeys,
      selectedNodeKey: newSelectedKeys.size === 1 ? Array.from(newSelectedKeys)[0] : undefined,
    });
  }

  // ===== 기본 CRUD (4개) =====

  /**
   * 새 노드를 추가합니다.
   * v3.0: NodeWrapper를 받아 모든 노드 타입 지원
   */
  addNode(node: NodeWrapper): void {
    this.setState((state) => ({
      nodes: {
        ...state.nodes,
        [node.nodeKey]: node,
      },
      selectedNodeKey: node.nodeKey,
    }));

    this.coreServices.pushToHistory("노드 추가");
  }

  /**
   * 기존 노드를 업데이트합니다.
   */
  updateNode(nodeKey: string, updates: Partial<NodeWrapper>): void {
    this.setState((state) => {
      const node = state.nodes[nodeKey];
      if (!node) return state;

      // v3.0: 모든 노드 타입 지원 (dialogue, scene, event)
      const updatedNode = { ...node, ...updates } as NodeWrapper;
      return {
        nodes: {
          ...state.nodes,
          [nodeKey]: updatedNode,
        },
      };
    });
  }

  /**
   * 노드를 삭제합니다.
   */
  deleteNode(nodeKey: string, options: NodeDeletionOptions = {}): void {
    const { recordHistory = true, skipKeyCleanup = false } = options;

    const state = this.getState();
    const node = state.nodes[nodeKey];

    if (!node || node.nodeType !== "dialogue") {
      return;
    }

    // 1. 실제 노드 삭제 수행
    this._performNodeDeletion(nodeKey);

    // 2. 단일 삭제에서만 키 정리 수행
    if (recordHistory && !skipKeyCleanup) {
      const updatedState = this.getState();
      const dialogueNodes = Object.values(updatedState.nodes)
        .filter((n): n is EditorNodeWrapper => n.nodeType === "dialogue");

      // v3.0: EditorNodeWrapper 배열을 Scene 형식으로 변환
      const sceneForCleanup: Scene = {};
      dialogueNodes.forEach(node => {
        sceneForCleanup[node.nodeKey] = node;
      });

      cleanupUnusedKeysAfterDeletion(sceneForCleanup);
      this.coreServices.pushToHistory("노드 삭제");
    }
  }

  /**
   * 노드를 이동합니다.
   */
  moveNode(nodeKey: string, position: { x: number; y: number }): void {
    const currentTime = Date.now();

    // 1. 노드 및 위치 변경 유효성 검사
    const validation = this._validateNodeMovement(nodeKey, position);
    if (!validation.isValid || !validation.hasPositionChanged) return;

    // 2. 연속 드래그 체크
    const isContinuousDrag = this._checkContinuousDrag(nodeKey, currentTime);

    // 3. 실제 노드 위치 업데이트
    this._performNodeMove(nodeKey, position, currentTime);

    // 4. 연속 드래그 처리
    if (isContinuousDrag) {
      this._handleContinuousDrag(nodeKey, currentTime);
    } else {
      this._addMoveHistory(nodeKey);
    }
  }

  // ===== 내용 수정 (3개) =====

  /**
   * 노드의 대화 데이터를 업데이트합니다.
   */
  updateDialogue(nodeKey: string, dialogue: Partial<Dialogue>): void {
    const state = this.getState();
    const node = state.nodes[nodeKey];

    if (!node || node.nodeType !== "dialogue") {
      return;
    }

    const existingNode = node as EditorNodeWrapper;

    const updatedNode: EditorNodeWrapper = {
      ...existingNode,
      dialogue: {
        ...existingNode.dialogue,
        ...dialogue,
      } as Dialogue,
    };

    // v3.0: 통합 nodes 맵에서 직접 업데이트
    this.setState({
      nodes: {
        ...state.nodes,
        [nodeKey]: updatedNode,
      },
    });
  }

  /**
   * 노드의 텍스트를 업데이트합니다.
   */
  updateNodeText(nodeKey: string, speakerText?: string, contentText?: string): void {
    const updates: Partial<Dialogue> = {};
    const localizationStore = useLocalizationStore.getState();

    // 화자 텍스트 업데이트 및 키 생성
    if (speakerText !== undefined) {
      updates.speakerText = speakerText;

      if (speakerText.trim()) {
        // 기존 키가 있고 한 곳에서만 사용되는 경우 기존 키 재사용
        // v3.0: nodes 맵에서 직접 조회
        const node = this.getState().nodes[nodeKey];
        const currentSpeakerKey = node && node.nodeType === "dialogue" ? (node as EditorNodeWrapper).dialogue.speakerKeyRef : undefined;
        if (currentSpeakerKey) {
          const usageCount = localizationStore.getKeyUsageCount(currentSpeakerKey);
          if (usageCount === 1) {
            // 한 곳에서만 사용되는 경우 기존 키의 텍스트만 업데이트
            localizationStore.setText(currentSpeakerKey, speakerText);
            updates.speakerKeyRef = currentSpeakerKey;
          } else {
            // 여러 곳에서 사용되는 경우 새 키 생성
            const result = localizationStore.generateSpeakerKey(speakerText);
            localizationStore.setText(result.key, speakerText);
            updates.speakerKeyRef = result.key;
          }
        } else {
          // 기존 키가 없는 경우 새 키 생성
          const result = localizationStore.generateSpeakerKey(speakerText);
          localizationStore.setText(result.key, speakerText);
          updates.speakerKeyRef = result.key;
        }
      } else {
        // 빈 텍스트인 경우 키 참조 제거 및 키 삭제
        // v3.0: nodes 맵에서 직접 조회
        const node = this.getState().nodes[nodeKey];
        const currentSpeakerKey = node && node.nodeType === "dialogue" ? (node as EditorNodeWrapper).dialogue.speakerKeyRef : undefined;
        if (currentSpeakerKey) {
          const usageCount = localizationStore.getKeyUsageCount(currentSpeakerKey);
          if (usageCount === 1) {
            // 한 곳에서만 사용되는 경우 키 완전 삭제
            localizationStore.deleteKey(currentSpeakerKey);
          }
        }
        updates.speakerKeyRef = undefined;
      }
    }

    // 내용 텍스트 업데이트 및 키 생성
    if (contentText !== undefined) {
      updates.contentText = contentText;

      if (contentText.trim()) {
        // 기존 키가 있고 한 곳에서만 사용되는 경우 기존 키 재사용
        // v3.0: nodes 맵에서 직접 조회
        const node = this.getState().nodes[nodeKey];
        const currentTextKey = node && node.nodeType === "dialogue" ? (node as EditorNodeWrapper).dialogue.textKeyRef : undefined;
        if (currentTextKey) {
          const usageCount = localizationStore.getKeyUsageCount(currentTextKey);
          if (usageCount === 1) {
            // 한 곳에서만 사용되는 경우 기존 키의 텍스트만 업데이트
            localizationStore.setText(currentTextKey, contentText);
            updates.textKeyRef = currentTextKey;
          } else {
            // 여러 곳에서 사용되는 경우 새 키 생성
            const result = localizationStore.generateTextKey(contentText);
            localizationStore.setText(result.key, contentText);
            updates.textKeyRef = result.key;
          }
        } else {
          // 기존 키가 없는 경우 새 키 생성
          const result = localizationStore.generateTextKey(contentText);
          localizationStore.setText(result.key, contentText);
          updates.textKeyRef = result.key;
        }
      } else {
        // 빈 텍스트인 경우 키 참조 제거 및 키 삭제
        // v3.0: nodes 맵에서 직접 조회
        const node = this.getState().nodes[nodeKey];
        const currentTextKey = node && node.nodeType === "dialogue" ? (node as EditorNodeWrapper).dialogue.textKeyRef : undefined;
        if (currentTextKey) {
          const usageCount = localizationStore.getKeyUsageCount(currentTextKey);
          if (usageCount === 1) {
            // 한 곳에서만 사용되는 경우 키 완전 삭제
            localizationStore.deleteKey(currentTextKey);
          }
        }
        updates.textKeyRef = undefined;
      }
    }

    this.updateDialogue(nodeKey, updates);
  }

  /**
   * 선택지 텍스트를 업데이트합니다.
   */
  updateChoiceText(nodeKey: string, choiceKey: string, choiceText: string): void {
    const state = this.getState();
    // v3.0: nodes 맵에서 직접 조회
    const nodeWrapper = state.nodes[nodeKey];

    if (!nodeWrapper || nodeWrapper.nodeType !== "dialogue") {
      return;
    }

    const node = nodeWrapper as EditorNodeWrapper;
    if (node.dialogue.type !== "choice") {
      return;
    }

    const dialogue = node.dialogue as ChoiceDialogue;
    const localizationStore = useLocalizationStore.getState();

    // 키 생성 및 설정 로직 추가
    let textKeyRef: string | undefined;

    if (choiceText.trim()) {
      // 기존 키가 있고 한 곳에서만 사용되는 경우 기존 키 재사용
      const currentChoiceKey = dialogue.choices[choiceKey]?.textKeyRef;
      if (currentChoiceKey) {
        const usageCount = localizationStore.getKeyUsageCount(currentChoiceKey);
        if (usageCount === 1) {
          // 한 곳에서만 사용되는 경우 기존 키의 텍스트만 업데이트
          localizationStore.setText(currentChoiceKey, choiceText);
          textKeyRef = currentChoiceKey;
        } else {
          // 여러 곳에서 사용되는 경우 새 키 생성
          const result = localizationStore.generateChoiceKey(choiceText);
          localizationStore.setText(result.key, choiceText);
          textKeyRef = result.key;
        }
      } else {
        // 기존 키가 없는 경우 새 키 생성
        const result = localizationStore.generateChoiceKey(choiceText);
        localizationStore.setText(result.key, choiceText);
        textKeyRef = result.key;
      }
    } else {
      // 빈 텍스트인 경우 키 참조 제거 및 키 삭제
      const currentChoiceKey = dialogue.choices[choiceKey]?.textKeyRef;
      if (currentChoiceKey) {
        const usageCount = localizationStore.getKeyUsageCount(currentChoiceKey);
        if (usageCount === 1) {
          // 한 곳에서만 사용되는 경우 키 완전 삭제
          localizationStore.deleteKey(currentChoiceKey);
        }
      }
      textKeyRef = undefined;
    }

    const updatedChoices = {
      ...dialogue.choices,
      [choiceKey]: {
        ...dialogue.choices[choiceKey],
        choiceText,
        textKeyRef,
      },
    };

    this.updateDialogue(nodeKey, { choices: updatedChoices });
  }

  // ===== 연결 관리 (2개) =====

  /**
   * 두 노드를 연결합니다.
   */
  connectNodes(fromNodeKey: string, toNodeKey: string, choiceKey?: string): void {
    const state = this.getState();
    // v3.0: nodes 맵에서 직접 조회
    const fromNodeWrapper = state.nodes[fromNodeKey];

    if (!fromNodeWrapper || fromNodeWrapper.nodeType !== "dialogue") {
      return;
    }

    const fromNode = fromNodeWrapper as EditorNodeWrapper;

    if (fromNode.dialogue.type === "text") {
      // 텍스트 노드의 경우 nextNodeKey 설정
      this.updateDialogue(fromNodeKey, { nextNodeKey: toNodeKey });
    } else if (fromNode.dialogue.type === "choice" && choiceKey) {
      // 선택지 노드의 경우 특정 선택지의 nextNodeKey 설정
      const dialogue = fromNode.dialogue as ChoiceDialogue;
      const updatedChoices = {
        ...dialogue.choices,
        [choiceKey]: {
          ...dialogue.choices[choiceKey],
          nextNodeKey: toNodeKey,
        },
      };
      this.updateDialogue(fromNodeKey, { choices: updatedChoices });
    }
  }

  /**
   * 노드 연결을 끊습니다.
   */
  disconnectNodes(fromNodeKey: string, choiceKey?: string): void {
    const state = this.getState();
    // v3.0: nodes 맵에서 직접 조회
    const fromNodeWrapper = state.nodes[fromNodeKey];

    if (!fromNodeWrapper || fromNodeWrapper.nodeType !== "dialogue") {
      return;
    }

    const fromNode = fromNodeWrapper as EditorNodeWrapper;

    if (fromNode.dialogue.type === "text") {
      // 텍스트 노드의 경우 nextNodeKey 제거
      const textDialogue = fromNode.dialogue as TextDialogue;
      const updatedDialogue: Partial<TextDialogue> = {
        ...textDialogue,
        nextNodeKey: "",
      };
      this.updateDialogue(fromNodeKey, updatedDialogue);
    } else if (fromNode.dialogue.type === "choice" && choiceKey) {
      // 선택지 노드의 경우 특정 선택지의 nextNodeKey 제거
      const dialogue = fromNode.dialogue as ChoiceDialogue;
      const currentChoice = dialogue.choices[choiceKey];
      if (currentChoice) {
        const updatedChoice = {
          ...currentChoice,
          nextNodeKey: "",
        };
        const updatedChoices = {
          ...dialogue.choices,
          [choiceKey]: updatedChoice,
        };
        this.updateDialogue(fromNodeKey, { choices: updatedChoices });
      }
    } else if (fromNode.dialogue.type === "input") {
      // 입력 노드의 경우 nextTarget 제거
      const inputDialogue = fromNode.dialogue as InputDialogue;
      const updatedDialogue: Partial<InputDialogue> = {
        ...inputDialogue,
        nextTarget: undefined,
      };
      this.updateDialogue(fromNodeKey, updatedDialogue);
    }
  }

  // ===== 유틸리티 (3개) =====

  /**
   * 고유한 노드 키를 생성합니다.
   */
  generateNodeKey(): string {
    return this.coreServices.generateNodeKey();
  }

  /**
   * 현재 노드 개수를 반환합니다.
   */
  getCurrentNodeCount(): number {
    const state = this.getState();
    // v3.0: nodes 맵에서 dialogue 노드만 카운트
    const dialogueNodes = Object.values(state.nodes).filter(n => n.nodeType === "dialogue");
    return dialogueNodes.length;
  }

  /**
   * 새 노드 생성 가능 여부를 확인합니다.
   */
  canCreateNewNode(): boolean {
    return this.getCurrentNodeCount() < 100;
  }

  // ===== 참조/상태 업데이트 (4개) =====

  /**
   * 노드의 키 참조를 업데이트합니다.
   */
  updateNodeKeyReference(nodeKey: string, keyType: "speaker" | "text", newKeyRef: string): void {
    const updates: Partial<Dialogue> = {};

    if (keyType === "speaker") {
      updates.speakerKeyRef = newKeyRef;
    } else if (keyType === "text") {
      updates.textKeyRef = newKeyRef;
    }

    this.updateDialogue(nodeKey, updates);
  }

  /**
   * 선택지의 키 참조를 업데이트합니다.
   */
  updateChoiceKeyReference(nodeKey: string, choiceKey: string, newKeyRef: string): void {
    const state = this.getState();
    // v3.0: nodes 맵에서 직접 조회
    const nodeWrapper = state.nodes[nodeKey];

    if (!nodeWrapper || nodeWrapper.nodeType !== "dialogue") {
      return;
    }

    const node = nodeWrapper as EditorNodeWrapper;
    if (node.dialogue.type !== "choice") {
      return;
    }

    const dialogue = node.dialogue as ChoiceDialogue;
    const updatedChoices = {
      ...dialogue.choices,
      [choiceKey]: {
        ...dialogue.choices[choiceKey],
        textKeyRef: newKeyRef,
      },
    };

    this.updateDialogue(nodeKey, { choices: updatedChoices });
  }

  /**
   * 노드의 가시성을 업데이트합니다.
   */
  updateNodeVisibility(nodeKey: string, hidden: boolean): void {
    this.updateNode(nodeKey, { hidden });
  }

  /**
   * 노드의 위치와 가시성을 함께 업데이트합니다.
   */
  updateNodePositionAndVisibility(nodeKey: string, position: { x: number; y: number }, hidden: boolean): void {
    this.updateNode(nodeKey, { position, hidden });
  }

  /**
   * 노드 타입을 변환합니다 (TextNode ↔ ChoiceNode ↔ InputNode).
   * 공통 필드 (speakerText, contentText, speakerKeyRef, textKeyRef, speed)는 보존됩니다.
   */
  convertNodeType(nodeKey: string, targetType: "text" | "choice" | "input"): void {
    const state = this.getState();
    // v3.0: nodes 맵에서 직접 조회
    const nodeWrapper = state.nodes[nodeKey];

    if (!nodeWrapper || nodeWrapper.nodeType !== "dialogue") {
      state.showToast?.("변환할 노드를 찾을 수 없습니다.", "warning");
      return;
    }

    const currentNode = nodeWrapper as EditorNodeWrapper;
    const currentDialogue = currentNode.dialogue;

    // 이미 같은 타입이면 변환하지 않음
    if (currentDialogue.type === targetType) {
      return;
    }

    // 공통 필드 추출 (BaseDialogue 필드들)
    const commonFields = {
      speakerText: currentDialogue.speakerText,
      contentText: currentDialogue.contentText,
      speakerKeyRef: currentDialogue.speakerKeyRef,
      textKeyRef: currentDialogue.textKeyRef,
      speed: currentDialogue.speed,
      isSkippable: currentDialogue.isSkippable,
      onTrySkipTarget: currentDialogue.onTrySkipTarget,
      onShow: currentDialogue.onShow,
    };

    let newDialogue: Dialogue;

    // 현재 타입에서 연결 정보 추출
    const extractNextNodeKey = (): string => {
      if (currentDialogue.type === "text") {
        return (currentDialogue as TextDialogue).nextNodeKey || "";
      } else if (currentDialogue.type === "choice") {
        const choices = (currentDialogue as ChoiceDialogue).choices;
        const firstChoiceKey = Object.keys(choices)[0];
        return firstChoiceKey ? choices[firstChoiceKey].nextNodeKey : "";
      } else if (currentDialogue.type === "input") {
        const nextTarget = (currentDialogue as InputDialogue).nextTarget;
        return nextTarget?.targetType === "dialogue" ? nextTarget.targetKey : "";
      }
      return "";
    };

    if (targetType === "text") {
      // → TextNode 변환
      newDialogue = {
        ...commonFields,
        type: "text",
        nextNodeKey: extractNextNodeKey(),
      } as TextDialogue;

    } else if (targetType === "choice") {
      // → ChoiceNode 변환
      const defaultChoices = this.coreServices.createDefaultChoices();
      const nextNodeKey = extractNextNodeKey();
      
      // 첫 번째 선택지에 기존 연결 정보 연결
      if (nextNodeKey) {
        defaultChoices.choice_1.nextNodeKey = nextNodeKey;
      }

      newDialogue = {
        ...commonFields,
        type: "choice",
        choices: defaultChoices,
        shuffle: false,
      } as ChoiceDialogue;

    } else {
      // → InputNode 변환
      const nextNodeKey = extractNextNodeKey();
      
      newDialogue = {
        ...commonFields,
        type: "input",
        placeholder: "",
        maxLength: 100,
        nextTarget: nextNodeKey 
          ? { targetType: "dialogue", targetKey: nextNodeKey }
          : undefined,
      } as InputDialogue;
    }

    // 노드 업데이트
    this.updateNode(nodeKey, { dialogue: newDialogue });
    
    // 히스토리 기록
    const typeTextMap = {
      text: "텍스트 노드",
      choice: "선택지 노드",
      input: "입력 노드",
    };
    const typeText = typeTextMap[targetType];
    this.coreServices.pushToHistory(`노드를 ${typeText}로 변환`);

    state.showToast?.(`노드가 ${typeText}로 변환되었습니다.`, "success");
  }

  // ===== Private 헬퍼 메서드들 (15개) =====

  /**
   * 노드 삭제 시 정리할 로컬라이제이션 키들을 수집합니다.
   */
  private _collectNodeKeysForCleanup(nodeToDelete: EditorNodeWrapper): string[] {
    return this._collectLocalizationKeys([nodeToDelete]);
  }

  /**
   * 노드들의 로컬라이제이션 키들을 수집합니다.
   */
  private _collectLocalizationKeys(nodes: EditorNodeWrapper[]): string[] {
    const keysToCleanup: string[] = [];
    const localizationStore = useLocalizationStore.getState();

    for (const node of nodes) {
      const dialogue = node.dialogue;

      // 화자 키 정리
      if (dialogue.speakerKeyRef) {
        const nodesUsingKey = localizationStore.findNodesUsingKey(dialogue.speakerKeyRef);
        if (nodesUsingKey.length <= 1) {
          keysToCleanup.push(dialogue.speakerKeyRef);
        }
      }

      // 내용 키 정리
      if (dialogue.textKeyRef) {
        const nodesUsingKey = localizationStore.findNodesUsingKey(dialogue.textKeyRef);
        if (nodesUsingKey.length <= 1) {
          keysToCleanup.push(dialogue.textKeyRef);
        }
      }

      // 선택지 키 정리
      if (dialogue.type === "choice") {
        const choiceDialogue = dialogue as ChoiceDialogue;
        for (const choice of Object.values(choiceDialogue.choices)) {
          if (choice.textKeyRef) {
            const nodesUsingKey = localizationStore.findNodesUsingKey(choice.textKeyRef);
            if (nodesUsingKey.length <= 1) {
              keysToCleanup.push(choice.textKeyRef);
            }
          }
        }
      }
    }

    return keysToCleanup;
  }

  /**
   * 특정 노드를 참조하는 다른 노드들을 찾습니다.
   */
  private _findReferencingNodes(dialogueNodes: EditorNodeWrapper[], nodeKey: string): string[] {
    const referencingNodes: string[] = [];

    for (const node of dialogueNodes) {
      if (node.nodeKey === nodeKey) continue;

      const dialogue = node.dialogue;

      // 텍스트 노드의 nextNodeKey 체크
      if (dialogue.type === "text" && dialogue.nextNodeKey === nodeKey) {
        referencingNodes.push(`${node.nodeKey} (텍스트 노드)`);
      }

      // 선택지 노드의 각 선택지 nextNodeKey 체크
      if (dialogue.type === "choice") {
        const choiceDialogue = dialogue as ChoiceDialogue;
        for (const [choiceKey, choice] of Object.entries(choiceDialogue.choices)) {
          if (choice.nextNodeKey === nodeKey) {
            referencingNodes.push(`${node.nodeKey} > ${choiceKey}`);
          }
        }
      }
    }

    return referencingNodes;
  }

  /**
   * 실제 노드 삭제를 수행합니다.
   */
  private _performNodeDeletion(nodeKey: string): void {
    const state = this.getState();
    const dialogueNodes = Object.values(state.nodes)
      .filter((n): n is EditorNodeWrapper => n.nodeType === "dialogue");

    // 삭제할 노드를 참조하는 다른 노드들 찾기
    const referencingNodes = this._findReferencingNodes(dialogueNodes, nodeKey);

    // v3.0: 통합 nodes 맵에서 참조 정리와 노드 삭제를 하나의 업데이트로 처리
    const finalNodes = { ...state.nodes };
    let hasReferences = referencingNodes.length > 0;

    // 대화 노드 간 연결 정리
    if (referencingNodes.length > 0) {
      const message = `다음 노드들이 삭제 대상을 참조하고 있습니다:\n${referencingNodes.join(", ")}\n\n참조를 제거하고 삭제를 진행합니다.`;
      state.showToast?.(message, "warning");

      for (const [key, node] of Object.entries(finalNodes)) {
        if (key === nodeKey || node.nodeType !== "dialogue") continue;

        const dialogueNode = node as EditorNodeWrapper;
        const dialogue = dialogueNode.dialogue;

        // 텍스트 노드의 nextNodeKey 정리
        if (dialogue.type === "text" && dialogue.nextNodeKey === nodeKey) {
          const textDialogue = dialogue as TextDialogue;
          finalNodes[key] = {
            ...dialogueNode,
            dialogue: {
              ...textDialogue,
              nextNodeKey: undefined,
            },
          };
        }

        // 선택지 노드의 choices 정리
        if (dialogue.type === "choice") {
          const choiceDialogue = dialogue as ChoiceDialogue;
          const updatedChoices = { ...choiceDialogue.choices };
          let choicesUpdated = false;

          for (const [choiceKey, choice] of Object.entries(updatedChoices)) {
            if (choice.nextNodeKey === nodeKey) {
              updatedChoices[choiceKey] = {
                ...choice,
                nextNodeKey: "",
              };
              choicesUpdated = true;
            }
          }

          if (choicesUpdated) {
            finalNodes[key] = {
              ...dialogueNode,
              dialogue: {
                ...choiceDialogue,
                choices: updatedChoices,
              },
            };
          }
        }

        // Input 노드의 nextTarget 정리
        if (dialogue.type === "input" && dialogue.nextTarget?.targetKey === nodeKey) {
          const inputDialogue = dialogue as InputDialogue;
          finalNodes[key] = {
            ...dialogueNode,
            dialogue: {
              ...inputDialogue,
              nextTarget: undefined,
            },
          };
          hasReferences = true;
        }

        // 모든 노드의 onTrySkipTarget 정리
        if (dialogue.onTrySkipTarget?.targetKey === nodeKey) {
          finalNodes[key] = {
            ...dialogueNode,
            dialogue: {
              ...dialogue,
              onTrySkipTarget: undefined,
            },
          };
          hasReferences = true;
        }
      }
    }

    // 씬 노드의 startNodeKey 정리
    for (const [key, node] of Object.entries(finalNodes)) {
      if (key === nodeKey) continue;
      
      if (node.nodeType === "scene") {
        const sceneNode = node as SceneNodeWrapper;
        if (sceneNode.scene.startNodeKey === nodeKey) {
          finalNodes[key] = {
            ...sceneNode,
            scene: {
              ...sceneNode.scene,
              startNodeKey: undefined,
            },
          };
          hasReferences = true;
        }
      }
    }

    // 이벤트 노드의 childNodeKey 정리
    for (const [key, node] of Object.entries(finalNodes)) {
      if (key === nodeKey) continue;
      
      if (node.nodeType === "event") {
        const eventNode = node as EventNodeWrapper;
        if (eventNode.childNodeKey === nodeKey) {
          finalNodes[key] = {
            ...eventNode,
            childNodeKey: undefined,
          };
          hasReferences = true;
        }
      }
    }

    // 조건 노드의 nextTarget 정리 (defaultNextTarget과 각 condition의 nextTarget)
    for (const [key, node] of Object.entries(finalNodes)) {
      if (key === nodeKey) continue;
      
      if (node.nodeType === "condition-router") {
        const conditionNode = node as ConditionRouterNodeWrapper;
        let needsUpdate = false;
        let updatedRouter = { ...conditionNode.router };

        // defaultNextTarget 정리
        if (updatedRouter.defaultNextTarget?.targetKey === nodeKey) {
          updatedRouter = {
            ...updatedRouter,
            defaultNextTarget: undefined,
          };
          needsUpdate = true;
        }

        // 각 condition의 nextTarget 정리
        const updatedConditions = { ...updatedRouter.conditions };
        for (const [conditionKey, condition] of Object.entries(updatedConditions)) {
          if (condition.nextTarget?.targetKey === nodeKey) {
            updatedConditions[conditionKey] = {
              ...condition,
              nextTarget: undefined,
            };
            needsUpdate = true;
          }
        }

        if (needsUpdate) {
          finalNodes[key] = {
            ...conditionNode,
            router: {
              ...updatedRouter,
              conditions: updatedConditions,
            },
          };
          hasReferences = true;
        }
      }
    }

    // 실제 노드 삭제 수행 (참조 정리된 nodes에서)
    const { [nodeKey]: _deletedNode, ...remainingNodes } = finalNodes;
    void _deletedNode;

    // 한 번의 setState로 참조 정리와 노드 삭제를 동시에 처리
    this.setState({
      nodes: remainingNodes,
      selectedNodeKey: state.selectedNodeKey === nodeKey ? undefined : state.selectedNodeKey,
    });
  }

  /**
   * 노드 이동 유효성을 검사합니다.
   */
  private _validateNodeMovement(
    nodeKey: string,
    position: { x: number; y: number }
  ): {
    isValid: boolean;
    currentNode: NodeWrapper | null;
    hasPositionChanged: boolean;
  } {
    const state = this.getState();
    // v3.0: nodes 맵에서 직접 조회 (모든 노드 타입 지원)
    const nodeWrapper = state.nodes[nodeKey];

    if (!nodeWrapper) {
      return { isValid: false, currentNode: null, hasPositionChanged: false };
    }

    const hasPositionChanged = nodeWrapper.position.x !== position.x || nodeWrapper.position.y !== position.y;

    return { isValid: true, currentNode: nodeWrapper, hasPositionChanged };
  }

  /**
   * 연속 드래그 여부를 확인합니다.
   */
  private _checkContinuousDrag(nodeKey: string, currentTime: number): boolean {
    const state = this.getState();
    return state.lastDraggedNodeKey === nodeKey && currentTime - state.lastDragActionTime < 1000;
  }

  /**
   * 실제 노드 위치 업데이트를 수행합니다.
   */
  private _performNodeMove(nodeKey: string, position: { x: number; y: number }, currentTime: number): void {
    // 노드 위치 업데이트
    this.updateNode(nodeKey, { position });

    // 드래그 상태 업데이트
    this.setState({
      lastDraggedNodeKey: nodeKey,
      lastDragActionTime: currentTime,
    });
  }

  /**
   * 연속 드래그를 처리합니다.
   */
  private _handleContinuousDrag(nodeKey: string, currentTime: number): void {
    const state = this.getState();

    // 마지막 히스토리가 같은 노드의 이동이고 2초 이내라면 새 히스토리를 추가하지 않음
    const lastHistory = state.history[state.historyIndex];
    if (lastHistory && lastHistory.action === `노드 이동 (${nodeKey})` && currentTime - lastHistory.timestamp < 2000) {
      return;
    }

    this._addMoveHistory(nodeKey);
  }

  /**
   * 노드 이동 히스토리를 추가합니다.
   */
  private _addMoveHistory(nodeKey: string): void {
    this.coreServices.pushToHistory(`노드 이동 (${nodeKey})`);
  }
}

/**
 * NodeDomain 인스턴스를 생성합니다.
 */
export const createNodeDomain = (getState: DomainGetState, setState: DomainSetState, coreServices: ICoreServices): NodeDomain => {
  return new NodeDomain(getState, setState, coreServices);
};
