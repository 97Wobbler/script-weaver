/**
 * STORY-001: onEnter/onExit 이벤트 계산 유틸리티
 * 
 * 대화 노드의 onEnter/onExit 이벤트를 플로우 차트 연결 관계를 기반으로 계산합니다.
 */

import type { EditorNodeWrapper, EventNodeWrapper, NodeWrapper } from "../types/dialogue";

/**
 * 이벤트 노드 맵 타입
 */
type EventNodeMap = Map<string, EventNodeWrapper>;

/**
 * 씬별 노드 그룹화 정보
 */
interface SceneToNodesMap {
  [sceneKey: string]: EditorNodeWrapper[];
}

/**
 * 이벤트 키 생성 함수 타입
 */
type EventKeyGenerator = (sceneKey: string, eventIndex: number) => string;

/**
 * onEnter 계산 결과 (Export용)
 */
export interface OnEnterResult {
  eventKey: string;
}

/**
 * onEnter 계산 결과 (PropertyPanel용 - 이벤트 노드 키 포함)
 */
export interface OnEnterResultWithNodeKey {
  eventKey: string;
  eventNodeKey: string;
}

/**
 * onExit 계산 결과 (Export용)
 */
export interface OnExitResult {
  eventKey: string;
}

/**
 * onExit 계산 결과 (PropertyPanel용 - 이벤트 노드 키 포함)
 */
export interface OnExitResultWithNodeKey {
  eventKey: string;
  eventNodeKey: string;
}

/**
 * onEnter 이벤트를 계산합니다.
 * 
 * 규칙: 대화 노드 앞에 이벤트 노드가 직접 연결되어 있으면, 그 이벤트가 해당 대화의 onEnter
 * 
 * @param dialogueNode - 계산할 대화 노드
 * @param allNodes - 모든 노드 맵
 * @param eventNodeMap - 이벤트 노드 맵 (빠른 조회용)
 * @param sceneToNodes - 씬별 노드 그룹화 정보 (자동 생성용)
 * @param generateEventKey - 이벤트 키 생성 함수
 * @param sceneEventIndices - 씬별 이벤트 인덱스 추적
 * @returns 이벤트 키 (없으면 undefined)
 */
export function calculateOnEnterKey(
  dialogueNode: EditorNodeWrapper,
  allNodes: { [nodeKey: string]: NodeWrapper },
  eventNodeMap: EventNodeMap,
  sceneToNodes: SceneToNodesMap,
  generateEventKey: EventKeyGenerator,
  sceneEventIndices: Record<string, number>
): string | undefined {
  // 수동 입력 우선
  if (dialogueNode.dialogue.onEnterCallbackKey) {
    return dialogueNode.dialogue.onEnterCallbackKey;
  }

  // 이벤트 노드의 childNodeKey가 이 대화 노드를 가리키는 경우
  for (const eventNode of eventNodeMap.values()) {
    if (eventNode.childNodeKey === dialogueNode.nodeKey) {
      // 이벤트 키 반환 (수동 입력이 있으면 그것을, 없으면 자동 생성)
      if (eventNode.event.eventKey) {
        return eventNode.event.eventKey;
      }
      // 자동 생성: 씬 키 찾기
      const sceneKey = Object.entries(sceneToNodes).find(([, sceneNodes]) =>
        sceneNodes.includes(dialogueNode)
      )?.[0] || "main";
      if (!sceneEventIndices[sceneKey]) {
        sceneEventIndices[sceneKey] = 0;
      }
      sceneEventIndices[sceneKey]++;
      return generateEventKey(sceneKey, sceneEventIndices[sceneKey]);
    }
  }
  return undefined;
}

/**
 * onExit 이벤트를 계산합니다.
 * 
 * 규칙: 대화 흐름이 끝나고 마지막에 이벤트 노드가 있고, 그 이벤트에 자식이 없으면 그 이벤트가 마지막 대사의 onExit
 * 
 * @param dialogueNode - 계산할 대화 노드
 * @param allNodes - 모든 노드 맵
 * @param sceneToNodes - 씬별 노드 그룹화 정보 (자동 생성용)
 * @param generateEventKey - 이벤트 키 생성 함수
 * @param sceneEventIndices - 씬별 이벤트 인덱스 추적
 * @returns 이벤트 키 (없으면 undefined)
 */
export function calculateOnExitKey(
  dialogueNode: EditorNodeWrapper,
  allNodes: { [nodeKey: string]: NodeWrapper },
  sceneToNodes: SceneToNodesMap,
  generateEventKey: EventKeyGenerator,
  sceneEventIndices: Record<string, number>
): string | undefined {
  // 수동 입력 우선
  if (dialogueNode.dialogue.onExitCallbackKey) {
    return dialogueNode.dialogue.onExitCallbackKey;
  }

  // TextDialogue의 경우
  if (dialogueNode.dialogue.type === "text" && dialogueNode.dialogue.nextNodeKey) {
    const nextNode = allNodes[dialogueNode.dialogue.nextNodeKey];
    if (nextNode?.nodeType === "event") {
      const eventNode = nextNode as EventNodeWrapper;
      // 이벤트 노드에 자식이 없으면 onExit
      if (!eventNode.childNodeKey) {
        if (eventNode.event.eventKey) {
          return eventNode.event.eventKey;
        }
        // 자동 생성
        const sceneKey = Object.entries(sceneToNodes).find(([, sceneNodes]) =>
          sceneNodes.includes(dialogueNode)
        )?.[0] || "main";
        if (!sceneEventIndices[sceneKey]) {
          sceneEventIndices[sceneKey] = 0;
        }
        sceneEventIndices[sceneKey]++;
        return generateEventKey(sceneKey, sceneEventIndices[sceneKey]);
      }
    }
  }

  // ChoiceDialogue의 경우: 모든 선택지가 이벤트 노드로 끝나고 그 이벤트에 자식이 없으면 onExit
  if (dialogueNode.dialogue.type === "choice" && dialogueNode.dialogue.choices) {
    // 모든 선택지가 같은 이벤트 노드로 끝나는지 확인 (단순화: 첫 번째 선택지만 확인)
    const firstChoice = Object.values(dialogueNode.dialogue.choices)[0];
    if (firstChoice?.nextNodeKey) {
      const nextNode = allNodes[firstChoice.nextNodeKey];
      if (nextNode?.nodeType === "event") {
        const eventNode = nextNode as EventNodeWrapper;
        if (!eventNode.childNodeKey) {
          if (eventNode.event.eventKey) {
            return eventNode.event.eventKey;
          }
          // 자동 생성
          const sceneKey = Object.entries(sceneToNodes).find(([, sceneNodes]) =>
            sceneNodes.includes(dialogueNode)
          )?.[0] || "main";
          if (!sceneEventIndices[sceneKey]) {
            sceneEventIndices[sceneKey] = 0;
          }
          sceneEventIndices[sceneKey]++;
          return generateEventKey(sceneKey, sceneEventIndices[sceneKey]);
        }
      }
    }
  }

  return undefined;
}

/**
 * PropertyPanel용 onEnter 계산 (이벤트 노드 키 포함)
 */
export function calculateOnEnterForUI(
  dialogueNode: EditorNodeWrapper,
  allNodes: { [nodeKey: string]: NodeWrapper }
): OnEnterResultWithNodeKey | null {
  // 수동 입력 우선
  if (dialogueNode.dialogue.onEnterCallbackKey) {
    // 수동 입력된 키에 해당하는 이벤트 노드 찾기
    const eventNode = Object.values(allNodes || {}).find(
      (n) => n.nodeType === "event" && (n as EventNodeWrapper).event?.eventKey === dialogueNode.dialogue.onEnterCallbackKey
    ) as EventNodeWrapper | undefined;
    if (eventNode) {
      return { eventKey: dialogueNode.dialogue.onEnterCallbackKey, eventNodeKey: eventNode.nodeKey };
    }
    return { eventKey: dialogueNode.dialogue.onEnterCallbackKey, eventNodeKey: "" };
  }

  // 자동 계산: 이벤트 노드의 childNodeKey가 이 대화 노드를 가리키는 경우
  for (const node of Object.values(allNodes || {})) {
    if (node.nodeType === "event") {
      const eventNode = node as EventNodeWrapper;
      if (eventNode.childNodeKey === dialogueNode.nodeKey) {
        return {
          eventKey: eventNode.event?.eventKey || "(이벤트 키 없음)",
          eventNodeKey: eventNode.nodeKey,
        };
      }
    }
  }
  return null;
}

/**
 * PropertyPanel용 onExit 계산 (이벤트 노드 키 포함)
 */
export function calculateOnExitForUI(
  dialogueNode: EditorNodeWrapper,
  allNodes: { [nodeKey: string]: NodeWrapper }
): OnExitResultWithNodeKey | null {
  // 수동 입력 우선
  if (dialogueNode.dialogue.onExitCallbackKey) {
    // 수동 입력된 키에 해당하는 이벤트 노드 찾기
    const eventNode = Object.values(allNodes || {}).find(
      (n) => n.nodeType === "event" && (n as EventNodeWrapper).event?.eventKey === dialogueNode.dialogue.onExitCallbackKey
    ) as EventNodeWrapper | undefined;
    if (eventNode) {
      return { eventKey: dialogueNode.dialogue.onExitCallbackKey, eventNodeKey: eventNode.nodeKey };
    }
    return { eventKey: dialogueNode.dialogue.onExitCallbackKey, eventNodeKey: "" };
  }

  // 자동 계산: 대화 노드의 nextNodeKey가 이벤트 노드를 가리키고, 그 이벤트에 자식이 없는 경우
  if (dialogueNode.dialogue.type === "text" && dialogueNode.dialogue.nextNodeKey) {
    const nextNode = allNodes[dialogueNode.dialogue.nextNodeKey];
    if (nextNode?.nodeType === "event") {
      const eventNode = nextNode as EventNodeWrapper;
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
      const nextNode = allNodes[firstChoice.nextNodeKey];
      if (nextNode?.nodeType === "event") {
        const eventNode = nextNode as EventNodeWrapper;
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
}

