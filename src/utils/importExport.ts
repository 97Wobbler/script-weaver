import type {
  TemplateDialogues,
  DialogueCSVRow,
  LocalizationCSVRow,
  ValidationResult,
  NodeWrapper,
  EditorNodeWrapper,
  SceneNodeWrapper,
  EventNodeWrapper,
  ConditionRouterNodeWrapper,
  EndNodeWrapper,
  DialogueMetadataEntry,
} from "../types/dialogue";
import type { LocalizationData } from "../store/localizationStore";
import {
  TemplateDialoguesSchema,
  FlexibleTemplateDialoguesSchema,
  ScriptWeaverExportV3Schema,
} from "../schemas/dialogue";
import { calculateOnEnterKey, calculateOnExitKey } from "./eventCalculations";
import {
  ensureUniqueSceneEventKeys,
  warnSceneEventKeyDuplicates,
} from "./sceneEventKeyUniqueness";

// STORY-000: 새로운 Export 형식 타입 정의
// 게임 엔진에서 사용하는 Dialogue 형식 (로컬라이징 키 사용)
export interface GameDialogue {
  type: "text" | "choice" | "input" | "condition-router" | "end";
  label?: string;
  description?: string;
  speakerKey?: string; // Export 시에는 speakerKeyRef → speakerKey
  textKey?: string; // Export 시에는 textKeyRef → textKey
  characterImages?: {
    left?: { imageUrl: string };
    right?: { imageUrl: string };
  };
  nextNodeKey?: string;
  choices?: Record<
    string,
    {
      textKey: string;
      nextNodeKey?: string;
      onSelectCallbackKey?: string;
      params?: unknown[];
    }
  >;
  onSubmitCallbackKey?: string; // InputDialogue용
  placeholder?: string;
  maxLength?: number;
  pattern?: string;
  isSkippable?: boolean;
  onEnterCallbackKey?: string;
  onExitCallbackKey?: string;
  speed?: "slow" | "normal" | "fast";
  shuffle?: boolean;
  metadata?: DialogueMetadataEntry[];
  // ConditionRouterNode용 (v3.0)
  conditions?: Record<
    string,
    {
      description: string;
      nextNodeKey?: string;
      callbackKey?: string;
    }
  >;
  defaultNextNodeKey?: string;
  defaultCallbackKey?: string;
}

export interface GameDialogueExport {
  scenes: {
    [sceneKey: string]: {
      startNodeKey: string;
    };
  };
  nodes: {
    [nodeKey: string]: GameDialogue;
  };
}

export interface ZepQuizLegacyChoice {
  textKey: string;
  nextNodeKey?: string;
  onSelectCallbackKey?: string;
  params?: unknown[];
}

export interface ZepQuizLegacyDialogue {
  type: "text" | "choice" | "input";
  speakerKey?: string;
  textKey?: string;
  characterImages?: {
    left?: { imageUrl: string };
    right?: { imageUrl: string };
  };
  nextNodeKey?: string;
  choices?: Record<string, ZepQuizLegacyChoice>;
  onSubmitCallbackKey?: string;
  onEnterCallbackKey?: string;
  onExitCallbackKey?: string;
  onSkipCallbackKey?: string;
  isSkippable?: boolean;
  speed?: "slow" | "normal" | "fast";
  shuffle?: boolean;
}

export interface ZepQuizLegacyJSON {
  content: Record<string, Record<string, ZepQuizLegacyDialogue>>;
  metadata: {
    localizeKeys: string[];
  };
}

export interface ZepQuizLegacyExportWarning {
  nodeKey: string;
  field?: string;
  message: string;
}

export interface ZepQuizLegacyExportOptions {
  onWarning?: (warning: ZepQuizLegacyExportWarning) => void;
}

// 노드 ID 변환 맵 (내부 ID → Export ID)
interface NodeIdMapping {
  [internalId: string]: string;
}

// v3.0 통합 내보내기 형식 (평탄한 구조)
export interface ScriptWeaverExportV3 {
  version: string;
  templateName: string;
  nodes: { [nodeKey: string]: NodeWrapper };
  localizationData: LocalizationData;
  metadata: {
    exportedAt: string;
    totalNodes: number;
    totalKeys: number;
  };
}

// v2.0 레거시 형식 (하위 호환성)
/** @deprecated v3.0에서 제거됨 */
export interface ScriptWeaverExport {
  version: string;
  templateData: TemplateDialogues;
  localizationData: LocalizationData;
  metadata: {
    exportedAt: string;
    totalNodes: number;
    totalKeys: number;
  };
}

// v3.0 JSON Export 함수
export const exportToJSONV3 = (
  templateName: string,
  nodes: { [nodeKey: string]: NodeWrapper },
  localizationData?: LocalizationData
): string => {
  try {
    warnSceneEventKeyDuplicates(nodes, "export");

    const totalNodes = Object.keys(nodes).length;

    const exportData: ScriptWeaverExportV3 = {
      version: "3.0.0",
      templateName,
      nodes,
      localizationData: localizationData || {},
      metadata: {
        exportedAt: new Date().toISOString(),
        totalNodes,
        totalKeys: Object.keys(localizationData || {}).length,
      },
    };

    return JSON.stringify(exportData, null, 2);
  } catch (error) {
    throw new Error(
      `JSON 내보내기 실패: ${
        error instanceof Error ? error.message : "알 수 없는 오류"
      }`
    );
  }
};

// v2.0 레거시 JSON Export 함수
/** @deprecated v3.0에서는 exportToJSONV3 사용 권장 */
export const exportToJSON = (
  templateData: TemplateDialogues,
  localizationData?: LocalizationData
): string => {
  try {
    // 노드 수 계산
    const totalNodes = Object.values(templateData).reduce(
      (sum, template) =>
        sum +
        Object.values(template).reduce(
          (sceneSum, scene) => sceneSum + Object.keys(scene).length,
          0
        ),
      0
    );

    const exportData: ScriptWeaverExport = {
      version: "2.0.0", // 컨텐츠-키 분리 아키텍처 버전
      templateData,
      localizationData: localizationData || {},
      metadata: {
        exportedAt: new Date().toISOString(),
        totalNodes,
        totalKeys: Object.keys(localizationData || {}).length,
      },
    };

    return JSON.stringify(exportData, null, 2);
  } catch (error) {
    throw new Error(
      `JSON 내보내기 실패: ${
        error instanceof Error ? error.message : "알 수 없는 오류"
      }`
    );
  }
};

/**
 * 노드를 타입별로 분리합니다.
 */
function separateNodesByType(nodes: { [nodeKey: string]: NodeWrapper }): {
  sceneNodes: SceneNodeWrapper[];
  dialogueNodes: EditorNodeWrapper[];
  eventNodes: EventNodeWrapper[];
  conditionRouterNodes: ConditionRouterNodeWrapper[];
  endNodes: EndNodeWrapper[];
} {
  const sceneNodes: SceneNodeWrapper[] = [];
  const dialogueNodes: EditorNodeWrapper[] = [];
  const eventNodes: EventNodeWrapper[] = [];
  const conditionRouterNodes: ConditionRouterNodeWrapper[] = [];
  const endNodes: EndNodeWrapper[] = [];

  Object.values(nodes).forEach((node) => {
    if (node.nodeType === "scene") {
      sceneNodes.push(node as SceneNodeWrapper);
    } else if (node.nodeType === "dialogue") {
      dialogueNodes.push(node as EditorNodeWrapper);
    } else if (node.nodeType === "event") {
      eventNodes.push(node as EventNodeWrapper);
    } else if (node.nodeType === "condition-router") {
      conditionRouterNodes.push(node as ConditionRouterNodeWrapper);
    } else if (node.nodeType === "end") {
      endNodes.push(node as EndNodeWrapper);
    }
  });

  return { sceneNodes, dialogueNodes, eventNodes, conditionRouterNodes, endNodes };
}

/**
 * BFS로 씬에 속한 모든 대화 노드를 찾습니다.
 */
function findSceneDialogueNodes(
  startNodeKey: string,
  nodes: { [nodeKey: string]: NodeWrapper }
): EditorNodeWrapper[] {
  const sceneDialogueNodes: EditorNodeWrapper[] = [];
  const visited = new Set<string>();
  const queue: string[] = [startNodeKey];

  while (queue.length > 0) {
    const currentNodeKey = queue.shift()!;
    if (visited.has(currentNodeKey)) continue;
    visited.add(currentNodeKey);

    const node = nodes[currentNodeKey] as EditorNodeWrapper | undefined;
    if (!node || node.nodeType !== "dialogue") continue;

    sceneDialogueNodes.push(node);

    // 다음 노드들 추가
    const dialogue = node.dialogue;
    if (dialogue.type === "text" && dialogue.nextNodeKey) {
      queue.push(dialogue.nextNodeKey);
    } else if (dialogue.type === "choice" && dialogue.choices) {
      Object.values(dialogue.choices).forEach((choice) => {
        if (choice.nextNodeKey) {
          queue.push(choice.nextNodeKey);
        }
      });
    }
  }

  return sceneDialogueNodes;
}

/**
 * 씬별 노드 그룹화 및 ID 변환 맵을 생성합니다.
 */
function buildNodeIdMapping(
  sceneNodes: SceneNodeWrapper[],
  dialogueNodes: EditorNodeWrapper[],
  nodes: { [nodeKey: string]: NodeWrapper }
): {
  nodeIdMapping: NodeIdMapping;
  sceneToNodes: Record<string, EditorNodeWrapper[]>;
  unassignedNodes: EditorNodeWrapper[];
} {
  const nodeIdMapping: NodeIdMapping = {};
  const sceneToNodes: Record<string, EditorNodeWrapper[]> = {};

  Object.values(nodes).forEach((node) => {
    if (node.nodeType === "end") {
      nodeIdMapping[node.nodeKey] = node.nodeKey;
    }
  });

  // 각 씬에 속한 노드 찾기 (startNodeKey부터 BFS로 탐색)
  sceneNodes.forEach((sceneNode) => {
    const sceneKey = sceneNode.scene.key;
    const startNodeKey = sceneNode.scene.startNodeKey;

    if (!startNodeKey) return;

    const sceneDialogueNodes = findSceneDialogueNodes(startNodeKey, nodes);
    sceneToNodes[sceneKey] = sceneDialogueNodes;

    // 씬별로 순번 부여하여 ID 변환 맵 생성
    sceneDialogueNodes.forEach((node, index) => {
      const exportId = `${sceneKey}_${index}`;
      nodeIdMapping[node.nodeKey] = exportId;
    });
  });

  // 씬에 속하지 않은 노드 처리 (기본 씬으로 그룹화)
  const unassignedNodes = dialogueNodes.filter(
    (node) => !Object.values(sceneToNodes).flat().includes(node)
  );
  if (unassignedNodes.length > 0) {
    const defaultSceneKey = "main";
    sceneToNodes[defaultSceneKey] = unassignedNodes;
    unassignedNodes.forEach((node, index) => {
      const exportId = `${defaultSceneKey}_${index}`;
      nodeIdMapping[node.nodeKey] = exportId;
    });
  }

  return { nodeIdMapping, sceneToNodes, unassignedNodes };
}

/**
 * scenes 객체를 생성합니다.
 */
function buildScenesObject(
  sceneNodes: SceneNodeWrapper[],
  nodeIdMapping: NodeIdMapping,
  unassignedNodes: EditorNodeWrapper[]
): GameDialogueExport["scenes"] {
  const scenes: GameDialogueExport["scenes"] = {};

  sceneNodes.forEach((sceneNode) => {
    const sceneKey = sceneNode.scene.key;
    const startNodeKey = sceneNode.scene.startNodeKey;
    if (startNodeKey && nodeIdMapping[startNodeKey]) {
      scenes[sceneKey] = {
        startNodeKey: nodeIdMapping[startNodeKey],
      };
    }
  });

  // 씬에 속하지 않은 노드가 있으면 기본 씬 추가
  if (unassignedNodes.length > 0 && !scenes["main"]) {
    scenes["main"] = {
      startNodeKey: nodeIdMapping[unassignedNodes[0].nodeKey] || "main_0",
    };
  }

  return scenes;
}

/**
 * Export용 노드 데이터를 생성합니다.
 */
function buildExportNodes(
  dialogueNodes: EditorNodeWrapper[],
  nodeIdMapping: NodeIdMapping,
  allNodes: { [nodeKey: string]: NodeWrapper },
  eventNodeMap: Map<string, EventNodeWrapper>,
  sceneToNodes: Record<string, EditorNodeWrapper[]>,
  generateEventKey: (sceneKey: string, eventIndex: number) => string,
  sceneEventIndices: Record<string, number>,
  localizationData?: LocalizationData
): GameDialogueExport["nodes"] {
  const exportNodes: GameDialogueExport["nodes"] = {};

  dialogueNodes.forEach((nodeWrapper) => {
    const internalId = nodeWrapper.nodeKey;
    const exportId = nodeIdMapping[internalId] || internalId; // 매핑이 없으면 원본 ID 사용
    const dialogue = nodeWrapper.dialogue;

    const nodeData: GameDialogue = {
      type: dialogue.type,
    };

    // 화자 키 처리 (speakerKeyRef → speakerKey)
    if (dialogue.speakerKeyRef && localizationData?.[dialogue.speakerKeyRef]) {
      nodeData.speakerKey = dialogue.speakerKeyRef;
    }

    // 텍스트 키 처리 (textKeyRef → textKey)
    if (dialogue.textKeyRef && localizationData?.[dialogue.textKeyRef]) {
      nodeData.textKey = dialogue.textKeyRef;
    }

    // 캐릭터 이미지 처리 (BaseDialogue에 있지만 타입 가드 필요)
    if ("characterImages" in dialogue && dialogue.characterImages) {
      nodeData.characterImages = dialogue.characterImages;
    }

    // 다음 노드 키 변환
    if (dialogue.type === "text" && dialogue.nextNodeKey) {
      nodeData.nextNodeKey =
        nodeIdMapping[dialogue.nextNodeKey] || dialogue.nextNodeKey;
    }

    // 선택지 처리
    if (dialogue.type === "choice" && dialogue.choices) {
      const choices: Record<
        string,
        {
          textKey: string;
          nextNodeKey?: string;
          onSelectCallbackKey?: string;
          params?: unknown[];
        }
      > = {};
      Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
        const choiceObj: {
          textKey: string;
          nextNodeKey?: string;
          onSelectCallbackKey?: string;
          params?: unknown[];
        } = {
          textKey: choice.textKeyRef || "", // textKeyRef가 없으면 빈 문자열
        };

        if (choice.textKeyRef && localizationData?.[choice.textKeyRef]) {
          choiceObj.textKey = choice.textKeyRef;
        }

        if (choice.nextNodeKey) {
          choiceObj.nextNodeKey =
            nodeIdMapping[choice.nextNodeKey] || choice.nextNodeKey;
        }

        if (choice.onSelectedCallbackKey) {
          choiceObj.onSelectCallbackKey = choice.onSelectedCallbackKey;
        }

        const choiceWithParams = choice as typeof choice & { params?: unknown[] };
        if (choiceWithParams.params) {
          choiceObj.params = choiceWithParams.params;
        }

        choices[choiceKey] = choiceObj;
      });
      nodeData.choices = choices;
    }

    // InputDialogue 처리 (v3.0)
    if (dialogue.type === "input") {
      // 입력 필드 속성
      if (dialogue.placeholder) {
        nodeData.placeholder = dialogue.placeholder;
      }
      if (dialogue.maxLength) {
        nodeData.maxLength = dialogue.maxLength;
      }
      if (dialogue.pattern) {
        nodeData.pattern = dialogue.pattern;
      }

      // v3.0: nextTarget → Export JSON 변환
      if (dialogue.nextTarget) {
        const target = dialogue.nextTarget;
        if (target.targetType === "dialogue" || target.targetType === "end") {
          // 대화 노드로 연결 → nextNodeKey로 변환
          nodeData.nextNodeKey = nodeIdMapping[target.targetKey] || target.targetKey;
        } else if (target.targetType === "event") {
          // 이벤트 노드로 연결 → 이벤트의 childNodeKey 확인
          const eventNode = eventNodeMap.get(target.targetKey);
          if (eventNode?.childNodeKey) {
            // 이벤트 뒤에 대화가 있으면 → 그 대화의 onEnterCallbackKey로 설정
            // (이미 onEnterKey 계산에서 처리됨)
          } else {
            // 이벤트만 있으면 → onSubmitCallbackKey로 설정 (게임 엔진에서 처리)
            nodeData.onSubmitCallbackKey = target.targetKey;
          }
        } else if (target.targetType === "condition-router") {
          // 조건 라우터 → 게임 엔진에서 처리하므로 nextNodeKey로 설정 (임시)
          // TODO: ConditionRouterNode가 구현되면 별도 처리 필요
          nodeData.nextNodeKey = nodeIdMapping[target.targetKey] || target.targetKey;
        }
      }
    }

    // 기타 속성들
    if (dialogue.isSkippable !== undefined) {
      nodeData.isSkippable = dialogue.isSkippable;
    }

    // STORY-001: onEnter/onExit 계산 (수동 입력 우선, 없으면 자동 계산)
    const onEnterKey = calculateOnEnterKey(
      nodeWrapper,
      allNodes,
      eventNodeMap,
      sceneToNodes,
      generateEventKey,
      sceneEventIndices
    );
    if (onEnterKey) {
      nodeData.onEnterCallbackKey = onEnterKey;
    }

    const onExitKey = calculateOnExitKey(
      nodeWrapper,
      allNodes,
      sceneToNodes,
      generateEventKey,
      sceneEventIndices
    );
    if (onExitKey) {
      nodeData.onExitCallbackKey = onExitKey;
    }

    // speed는 모든 노드에서 사용 가능 (v3.0: BaseDialogue로 이동)
    if ("speed" in dialogue && dialogue.speed) {
      // DialogueSpeed enum을 문자열로 변환
      const speedValue = dialogue.speed as string;
      if (
        speedValue === "SLOW" ||
        speedValue === "NORMAL" ||
        speedValue === "FAST"
      ) {
        nodeData.speed = speedValue.toLowerCase() as "slow" | "normal" | "fast";
      } else {
        nodeData.speed = speedValue as "slow" | "normal" | "fast";
      }
    }

    if (
      dialogue.type === "choice" &&
      "shuffle" in dialogue &&
      dialogue.shuffle !== undefined
    ) {
      nodeData.shuffle = dialogue.shuffle;
    }

    if (dialogue.metadata && dialogue.metadata.length > 0) {
      nodeData.metadata = dialogue.metadata.map((entry) => ({
        type: entry.type,
        key: entry.key,
        ...(entry.params ? { params: entry.params } : {}),
      }));
    }

    exportNodes[exportId] = nodeData;
  });

  return exportNodes;
}

/**
 * ConditionRouterNode Export 처리 (v3.0)
 */
function buildConditionRouterExportNodes(
  conditionRouterNodes: ConditionRouterNodeWrapper[],
  nodeIdMapping: NodeIdMapping,
  allNodes: { [nodeKey: string]: NodeWrapper },
  eventNodeMap: Map<string, EventNodeWrapper>
): GameDialogueExport["nodes"] {
  const exportNodes: GameDialogueExport["nodes"] = {};

  conditionRouterNodes.forEach((nodeWrapper) => {
    const internalId = nodeWrapper.nodeKey;
    const exportId = nodeIdMapping[internalId] || internalId;
    const router = nodeWrapper.router;

    const nodeData: GameDialogue = {
      type: "condition-router",
    };

    // conditions 변환
    const conditions: Record<
      string,
      {
        description: string;
        nextNodeKey?: string;
        callbackKey?: string;
      }
    > = {};

    Object.entries(router.conditions).forEach(([conditionKey, condition]) => {
      const conditionData: {
        description: string;
        nextNodeKey?: string;
        callbackKey?: string;
      } = {
        description: condition.description,
      };

      // nextTarget → Export JSON 변환
      if (condition.nextTarget) {
        const target = condition.nextTarget;
        if (target.targetType === "dialogue" || target.targetType === "end") {
          // 대화 노드로 연결 → nextNodeKey로 변환
          conditionData.nextNodeKey = nodeIdMapping[target.targetKey] || target.targetKey;
        } else if (target.targetType === "event") {
          // 이벤트 노드로 연결 → 이벤트의 childNodeKey 확인
          const eventNode = eventNodeMap.get(target.targetKey);
          if (eventNode?.childNodeKey) {
            // 이벤트 뒤에 대화가 있으면 → 그 대화의 키로 변환
            conditionData.nextNodeKey = nodeIdMapping[eventNode.childNodeKey] || eventNode.childNodeKey;
          } else {
            // 이벤트만 있으면 → callbackKey로 설정 (게임 엔진에서 처리)
            conditionData.callbackKey = target.targetKey;
          }
        } else if (target.targetType === "condition-router") {
          // 조건 라우터 → 게임 엔진에서 처리하므로 nextNodeKey로 설정
          conditionData.nextNodeKey = nodeIdMapping[target.targetKey] || target.targetKey;
        }
      }

      conditions[conditionKey] = conditionData;
    });

    if (Object.keys(conditions).length > 0) {
      nodeData.conditions = conditions;
    }

    // defaultNextTarget 변환
    if (router.defaultNextTarget) {
      const target = router.defaultNextTarget;
      if (target.targetType === "dialogue" || target.targetType === "end") {
        // 대화 노드로 연결 → defaultNextNodeKey로 변환
        nodeData.defaultNextNodeKey = nodeIdMapping[target.targetKey] || target.targetKey;
      } else if (target.targetType === "event") {
        // 이벤트 노드로 연결 → 이벤트의 childNodeKey 확인
        const eventNode = eventNodeMap.get(target.targetKey);
        if (eventNode?.childNodeKey) {
          // 이벤트 뒤에 대화가 있으면 → 그 대화의 키로 변환
          nodeData.defaultNextNodeKey = nodeIdMapping[eventNode.childNodeKey] || eventNode.childNodeKey;
        } else {
          // 이벤트만 있으면 → defaultCallbackKey로 설정 (게임 엔진에서 처리)
          nodeData.defaultCallbackKey = target.targetKey;
        }
      } else if (target.targetType === "condition-router") {
        // 조건 라우터 → 게임 엔진에서 처리하므로 defaultNextNodeKey로 설정
        nodeData.defaultNextNodeKey = nodeIdMapping[target.targetKey] || target.targetKey;
      }
    }

    exportNodes[exportId] = nodeData;
  });

  return exportNodes;
}

function buildEndExportNodes(
  endNodes: EndNodeWrapper[],
  nodeIdMapping: NodeIdMapping
): GameDialogueExport["nodes"] {
  const exportNodes: GameDialogueExport["nodes"] = {};

  endNodes.forEach((nodeWrapper) => {
    const exportId = nodeIdMapping[nodeWrapper.nodeKey] || nodeWrapper.nodeKey;
    exportNodes[exportId] = {
      type: "end",
      label: nodeWrapper.end.label || "End",
      description: nodeWrapper.end.description || undefined,
    };
  });

  return exportNodes;
}

// STORY-000: 게임에서 사용할 최종 JSON 형식 생성 (새 구조: scenes/nodes 분리)
export const exportToGameJSON = (
  nodes: { [nodeKey: string]: NodeWrapper },
  localizationData?: LocalizationData
): string => {
  try {
    // 1. 노드 타입별 분리
    const { sceneNodes, dialogueNodes, eventNodes, conditionRouterNodes, endNodes } =
      separateNodesByType(nodes);

    // 2. 씬별 노드 그룹화 및 ID 변환 맵 생성
    const { nodeIdMapping, sceneToNodes, unassignedNodes } = buildNodeIdMapping(
      sceneNodes,
      dialogueNodes,
      nodes
    );

    // 3. scenes 객체 생성
    const scenes = buildScenesObject(
      sceneNodes,
      nodeIdMapping,
      unassignedNodes
    );

    // STORY-001: onEnter/onExit 계산을 위한 이벤트 노드 맵 생성
    const eventNodeMap = new Map<string, EventNodeWrapper>();
    eventNodes.forEach((eventNode) => {
      eventNodeMap.set(eventNode.nodeKey, eventNode);
    });

    // 이벤트 키 생성 함수 (씬 키 + 순번 기반)
    const generateEventKey = (sceneKey: string, eventIndex: number): string => {
      return `scene_${sceneKey}_event_${String(eventIndex).padStart(3, "0")}`;
    };

    // 씬별 이벤트 인덱스 추적
    const sceneEventIndices: Record<string, number> = {};

    // 4. nodes 객체 생성 (ID 변환 및 데이터 변환)
    const dialogueExportNodes = buildExportNodes(
      dialogueNodes,
      nodeIdMapping,
      nodes,
      eventNodeMap,
      sceneToNodes,
      generateEventKey,
      sceneEventIndices,
      localizationData
    );

    // 4-1. ConditionRouterNode Export (v3.0)
    const conditionRouterExportNodes = buildConditionRouterExportNodes(
      conditionRouterNodes,
      nodeIdMapping,
      nodes,
      eventNodeMap
    );
    const endExportNodes = buildEndExportNodes(endNodes, nodeIdMapping);

    // 5. 최종 Export 구조 생성 (dialogue + conditionRouter + end 병합)
    const allExportNodes = { ...dialogueExportNodes, ...conditionRouterExportNodes, ...endExportNodes };
    const gameData: GameDialogueExport = {
      scenes,
      nodes: allExportNodes,
    };

    return JSON.stringify(gameData, null, 2);
  } catch (error) {
    throw new Error(
      `게임 JSON 내보내기 실패: ${
        error instanceof Error ? error.message : "알 수 없는 오류"
      }`
    );
  }
};

// 레거시 호환성을 위한 오버로드 (기존 코드 호환)
export function exportToGameJSONLegacy(
  templateData: TemplateDialogues,
  localizationData?: LocalizationData
): string {
  // templateData를 nodes 형식으로 변환 (임시 호환성 레이어)
  const nodes: { [nodeKey: string]: NodeWrapper } = {};

  Object.values(templateData).forEach((template) => {
    Object.values(template).forEach((scene) => {
      Object.entries(scene).forEach(([nodeKey, nodeWrapper]) => {
        nodes[nodeKey] = nodeWrapper;
      });
    });
  });

  return exportToGameJSON(nodes, localizationData);
}

const emitZepQuizLegacyWarning = (
  options: ZepQuizLegacyExportOptions | undefined,
  warning: ZepQuizLegacyExportWarning
) => {
  if (options?.onWarning) {
    options.onWarning(warning);
    return;
  }

  console.warn(`[ZepQuizLegacyExport] ${warning.nodeKey}${warning.field ? `.${warning.field}` : ""}: ${warning.message}`);
};

const getEventKey = (eventNode: EventNodeWrapper): string => eventNode.event.eventKey || eventNode.nodeKey;

const isLegacySupportedDialogueTarget = (node: NodeWrapper | undefined): node is EditorNodeWrapper =>
  Boolean(node && node.nodeType === "dialogue");

const getCharacterImages = (
  dialogue: EditorNodeWrapper["dialogue"]
): ZepQuizLegacyDialogue["characterImages"] | undefined => {
  const candidate = dialogue as EditorNodeWrapper["dialogue"] & {
    characterImages?: ZepQuizLegacyDialogue["characterImages"];
  };
  return candidate.characterImages;
};

const getLegacySpeed = (speed: EditorNodeWrapper["dialogue"]["speed"]): "slow" | "normal" | "fast" | undefined => {
  if (!speed) return undefined;
  const speedValue = String(speed).toLowerCase();
  if (speedValue === "slow" || speedValue === "normal" || speedValue === "fast") {
    return speedValue;
  }
  return undefined;
};

const createLegacySceneEventKeyGenerator = () => {
  const sceneEventIndices: Record<string, number> = {};
  return {
    sceneEventIndices,
    generateEventKey: (sceneKey: string, eventIndex: number): string =>
      `scene_${sceneKey}_event_${String(eventIndex).padStart(3, "0")}`,
  };
};

const warnUnsupportedLegacyTarget = (
  nodeKey: string,
  field: string,
  targetKey: string,
  targetNode: NodeWrapper | undefined,
  options?: ZepQuizLegacyExportOptions
) => {
  emitZepQuizLegacyWarning(options, {
    nodeKey,
    field,
    message: targetNode
      ? `Legacy ZEP Quiz export does not support target node type "${targetNode.nodeType}" (${targetKey}).`
      : `Legacy ZEP Quiz export target "${targetKey}" was not found.`,
  });
};

const resolveLegacyNextNodeKey = (
  ownerNodeKey: string,
  field: string,
  targetKey: string | undefined,
  nodes: { [nodeKey: string]: NodeWrapper },
  options?: ZepQuizLegacyExportOptions
): string | undefined => {
  if (!targetKey) return undefined;

  const targetNode = nodes[targetKey];
  if (isLegacySupportedDialogueTarget(targetNode)) {
    return targetNode.nodeKey;
  }

  if (targetNode?.nodeType === "event") {
    if (targetNode.childNodeKey && isLegacySupportedDialogueTarget(nodes[targetNode.childNodeKey])) {
      return targetNode.childNodeKey;
    }

    emitZepQuizLegacyWarning(options, {
      nodeKey: ownerNodeKey,
      field,
      message: `Event target "${targetKey}" has no dialogue child, so no nextNodeKey can be emitted.`,
    });
    return undefined;
  }

  warnUnsupportedLegacyTarget(ownerNodeKey, field, targetKey, targetNode, options);
  return undefined;
};

const collectReachableDialogueNodes = (
  startNodeKey: string,
  nodes: { [nodeKey: string]: NodeWrapper },
  options?: ZepQuizLegacyExportOptions
): EditorNodeWrapper[] => {
  const result: EditorNodeWrapper[] = [];
  const visited = new Set<string>();
  const queue: string[] = [startNodeKey];

  const enqueueTarget = (ownerNodeKey: string, field: string, targetKey: string | undefined) => {
    if (!targetKey) return;

    const targetNode = nodes[targetKey];
    if (isLegacySupportedDialogueTarget(targetNode)) {
      queue.push(targetNode.nodeKey);
      return;
    }

    if (targetNode?.nodeType === "event") {
      if (targetNode.childNodeKey) {
        queue.push(targetNode.childNodeKey);
      }
      return;
    }

    warnUnsupportedLegacyTarget(ownerNodeKey, field, targetKey, targetNode, options);
  };

  while (queue.length > 0) {
    const currentNodeKey = queue.shift()!;
    if (visited.has(currentNodeKey)) continue;
    visited.add(currentNodeKey);

    const node = nodes[currentNodeKey];
    if (node?.nodeType === "event") {
      if (node.childNodeKey) {
        queue.push(node.childNodeKey);
      }
      continue;
    }

    if (!isLegacySupportedDialogueTarget(node)) {
      warnUnsupportedLegacyTarget(startNodeKey, "startNodeKey", currentNodeKey, node, options);
      continue;
    }

    result.push(node);

    const { dialogue } = node;
    if (dialogue.type === "text") {
      enqueueTarget(node.nodeKey, "nextNodeKey", dialogue.nextNodeKey);
    } else if (dialogue.type === "choice") {
      Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
        enqueueTarget(node.nodeKey, `choices.${choiceKey}.nextNodeKey`, choice.nextNodeKey);
      });
    } else if (dialogue.type === "input" && dialogue.nextTarget) {
      enqueueTarget(node.nodeKey, "nextTarget", dialogue.nextTarget.targetKey);
    }
  }

  return result;
};

const buildZepQuizLegacySceneMap = (
  nodes: { [nodeKey: string]: NodeWrapper },
  options?: ZepQuizLegacyExportOptions
): Record<string, EditorNodeWrapper[]> => {
  const sceneNodes = Object.values(nodes).filter((node): node is SceneNodeWrapper => node.nodeType === "scene");
  const dialogueNodes = Object.values(nodes).filter((node): node is EditorNodeWrapper => node.nodeType === "dialogue");
  const sceneMap: Record<string, EditorNodeWrapper[]> = {};
  const assignedDialogueKeys = new Set<string>();

  sceneNodes.forEach((sceneNode) => {
    const sceneKey = sceneNode.scene.key;
    const startNodeKey = sceneNode.scene.startNodeKey;

    if (!startNodeKey) {
      emitZepQuizLegacyWarning(options, {
        nodeKey: sceneNode.nodeKey,
        field: "scene.startNodeKey",
        message: `Scene "${sceneKey}" has no start node and will be exported as an empty scene.`,
      });
      sceneMap[sceneKey] = [];
      return;
    }

    const sceneDialogueNodes = collectReachableDialogueNodes(startNodeKey, nodes, options);
    sceneMap[sceneKey] = sceneDialogueNodes;
    sceneDialogueNodes.forEach((dialogueNode) => assignedDialogueKeys.add(dialogueNode.nodeKey));
  });

  const unassignedNodes = dialogueNodes.filter((node) => !assignedDialogueKeys.has(node.nodeKey));
  if (unassignedNodes.length > 0 || sceneNodes.length === 0) {
    sceneMap.main = unassignedNodes.length > 0 ? unassignedNodes : dialogueNodes;
  }

  return sceneMap;
};

const collectLegacyLocalizeKeys = (content: ZepQuizLegacyJSON["content"]): string[] => {
  const keys = new Set<string>();

  Object.values(content).forEach((scene) => {
    Object.values(scene).forEach((node) => {
      if (node.speakerKey?.trim()) {
        keys.add(node.speakerKey);
      }
      if (node.textKey?.trim()) {
        keys.add(node.textKey);
      }
      Object.values(node.choices || {}).forEach((choice) => {
        if (choice.textKey?.trim()) {
          keys.add(choice.textKey);
        }
      });
    });
  });

  return Array.from(keys).sort();
};

const warnUnsupportedDialogueFields = (
  nodeWrapper: EditorNodeWrapper,
  options?: ZepQuizLegacyExportOptions
) => {
  const { dialogue } = nodeWrapper;

  if (dialogue.onShow?.length) {
    emitZepQuizLegacyWarning(options, {
      nodeKey: nodeWrapper.nodeKey,
      field: "onShow",
      message: "Legacy ZEP Quiz runtime does not support onShow chips.",
    });
  }

  if (dialogue.metadata?.length) {
    emitZepQuizLegacyWarning(options, {
      nodeKey: nodeWrapper.nodeKey,
      field: "metadata",
      message: "Legacy ZEP Quiz runtime does not support dialogue metadata cues.",
    });
  }

  if (dialogue.type === "input") {
    if (dialogue.placeholder) {
      emitZepQuizLegacyWarning(options, {
        nodeKey: nodeWrapper.nodeKey,
        field: "placeholder",
        message: "Legacy ZEP Quiz input nodes ignore placeholder text.",
      });
    }
    if (dialogue.maxLength) {
      emitZepQuizLegacyWarning(options, {
        nodeKey: nodeWrapper.nodeKey,
        field: "maxLength",
        message: "Legacy ZEP Quiz input nodes ignore maxLength.",
      });
    }
    if (dialogue.pattern) {
      emitZepQuizLegacyWarning(options, {
        nodeKey: nodeWrapper.nodeKey,
        field: "pattern",
        message: "Legacy ZEP Quiz input nodes ignore pattern validation.",
      });
    }
  }
};

const buildZepQuizLegacyDialogue = (
  nodeWrapper: EditorNodeWrapper,
  nodes: { [nodeKey: string]: NodeWrapper },
  eventNodeMap: Map<string, EventNodeWrapper>,
  sceneToNodes: Record<string, EditorNodeWrapper[]>,
  generateEventKey: (sceneKey: string, eventIndex: number) => string,
  sceneEventIndices: Record<string, number>,
  options?: ZepQuizLegacyExportOptions
): ZepQuizLegacyDialogue => {
  const { dialogue } = nodeWrapper;
  const legacyDialogue: ZepQuizLegacyDialogue = {
    type: dialogue.type,
  };

  if (dialogue.speakerKeyRef !== undefined) {
    legacyDialogue.speakerKey = dialogue.speakerKeyRef;
  }
  if (dialogue.textKeyRef !== undefined) {
    legacyDialogue.textKey = dialogue.textKeyRef;
  }

  const characterImages = getCharacterImages(dialogue);
  if (characterImages) {
    legacyDialogue.characterImages = characterImages;
  }

  if (dialogue.isSkippable !== undefined) {
    legacyDialogue.isSkippable = dialogue.isSkippable;
  }

  const speed = getLegacySpeed(dialogue.speed);
  if (speed && (dialogue.type === "text" || dialogue.type === "choice")) {
    legacyDialogue.speed = speed;
  }

  if (dialogue.onTrySkipTarget?.targetType === "event") {
    const eventNode = eventNodeMap.get(dialogue.onTrySkipTarget.targetKey);
    legacyDialogue.onSkipCallbackKey = eventNode ? getEventKey(eventNode) : dialogue.onTrySkipTarget.targetKey;
  } else if (dialogue.onTrySkipTarget) {
    warnUnsupportedLegacyTarget(
      nodeWrapper.nodeKey,
      "onTrySkipTarget",
      dialogue.onTrySkipTarget.targetKey,
      nodes[dialogue.onTrySkipTarget.targetKey],
      options
    );
  }

  const onEnterKey = calculateOnEnterKey(
    nodeWrapper,
    nodes,
    eventNodeMap,
    sceneToNodes,
    generateEventKey,
    sceneEventIndices
  );
  if (onEnterKey) {
    legacyDialogue.onEnterCallbackKey = onEnterKey;
  }

  const onExitKey = calculateOnExitKey(
    nodeWrapper,
    nodes,
    sceneToNodes,
    generateEventKey,
    sceneEventIndices
  );
  if (onExitKey) {
    legacyDialogue.onExitCallbackKey = onExitKey;
  }

  if (dialogue.type === "text") {
    const nextNodeKey = resolveLegacyNextNodeKey(
      nodeWrapper.nodeKey,
      "nextNodeKey",
      dialogue.nextNodeKey,
      nodes,
      options
    );
    if (nextNodeKey) {
      legacyDialogue.nextNodeKey = nextNodeKey;
    }
  }

  if (dialogue.type === "choice") {
    legacyDialogue.choices = {};
    Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
      const legacyChoice: ZepQuizLegacyChoice = {
        textKey: choice.textKeyRef || "",
      };
      const targetNode = nodes[choice.nextNodeKey];

      if (targetNode?.nodeType === "event") {
        legacyChoice.onSelectCallbackKey = choice.onSelectedCallbackKey || getEventKey(targetNode);
        if (targetNode.childNodeKey && isLegacySupportedDialogueTarget(nodes[targetNode.childNodeKey])) {
          legacyChoice.nextNodeKey = targetNode.childNodeKey;
        } else {
          emitZepQuizLegacyWarning(options, {
            nodeKey: nodeWrapper.nodeKey,
            field: `choices.${choiceKey}.nextNodeKey`,
            message: `Event target "${choice.nextNodeKey}" has no dialogue child, so this choice will not emit nextNodeKey.`,
          });
        }
      } else {
        const nextNodeKey = resolveLegacyNextNodeKey(
          nodeWrapper.nodeKey,
          `choices.${choiceKey}.nextNodeKey`,
          choice.nextNodeKey,
          nodes,
          options
        );
        if (nextNodeKey) {
          legacyChoice.nextNodeKey = nextNodeKey;
        }
        if (choice.onSelectedCallbackKey) {
          legacyChoice.onSelectCallbackKey = choice.onSelectedCallbackKey;
        }
      }

      const choiceWithParams = choice as typeof choice & { params?: unknown[] };
      if (choiceWithParams.params) {
        legacyChoice.params = choiceWithParams.params;
      }

      legacyDialogue.choices![choiceKey] = legacyChoice;
    });

    if (dialogue.shuffle !== undefined) {
      legacyDialogue.shuffle = dialogue.shuffle;
    }
  }

  if (dialogue.type === "input") {
    const legacySubmitCallback = (dialogue as typeof dialogue & { onSubmitCallbackKey?: string }).onSubmitCallbackKey;
    if (legacySubmitCallback) {
      legacyDialogue.onSubmitCallbackKey = legacySubmitCallback;
    } else if (dialogue.nextTarget?.targetType === "event") {
      const eventNode = eventNodeMap.get(dialogue.nextTarget.targetKey);
      legacyDialogue.onSubmitCallbackKey = eventNode ? getEventKey(eventNode) : dialogue.nextTarget.targetKey;
    } else if (dialogue.nextTarget) {
      warnUnsupportedLegacyTarget(
        nodeWrapper.nodeKey,
        "nextTarget",
        dialogue.nextTarget.targetKey,
        nodes[dialogue.nextTarget.targetKey],
        options
      );
    }
  }

  warnUnsupportedDialogueFields(nodeWrapper, options);

  return legacyDialogue;
};

// ZEP Quiz 현재 런타임이 읽는 CDN JSON 계약 생성: { content, metadata: { localizeKeys } }.
export const exportToZepQuizLegacyJSON = (
  nodes: { [nodeKey: string]: NodeWrapper },
  _localizationData?: LocalizationData,
  options?: ZepQuizLegacyExportOptions
): ZepQuizLegacyJSON => {
  const sceneToNodes = buildZepQuizLegacySceneMap(nodes, options);
  const eventNodeMap = new Map<string, EventNodeWrapper>();
  Object.values(nodes).forEach((node) => {
    if (node.nodeType === "event") {
      eventNodeMap.set(node.nodeKey, node);
    } else if (node.nodeType === "condition-router") {
      emitZepQuizLegacyWarning(options, {
        nodeKey: node.nodeKey,
        message: "Legacy ZEP Quiz runtime does not support condition-router nodes.",
      });
    } else if (node.nodeType === "end") {
      emitZepQuizLegacyWarning(options, {
        nodeKey: node.nodeKey,
        message: "Legacy ZEP Quiz runtime does not support explicit end nodes.",
      });
    }
  });

  const content: ZepQuizLegacyJSON["content"] = {};
  const { generateEventKey, sceneEventIndices } = createLegacySceneEventKeyGenerator();
  Object.entries(sceneToNodes).forEach(([sceneKey, sceneDialogueNodes]) => {
    content[sceneKey] = {};
    sceneDialogueNodes.forEach((nodeWrapper) => {
      content[sceneKey][nodeWrapper.nodeKey] = buildZepQuizLegacyDialogue(
        nodeWrapper,
        nodes,
        eventNodeMap,
        sceneToNodes,
        generateEventKey,
        sceneEventIndices,
        options
      );
    });
  });

  return {
    content,
    metadata: {
      localizeKeys: collectLegacyLocalizeKeys(content),
    },
  };
};

// JSON Import 함수 - v3.0, v2.0, 레거시 형식 모두 지원
export const importFromJSON = (
  jsonString: string
): {
  templateData: TemplateDialogues;
  localizationData: LocalizationData;
  nodes?: { [nodeKey: string]: NodeWrapper };
  templateName?: string;
  needsMigration: boolean;
} => {
  try {
    const parsed = JSON.parse(jsonString);

    // v3.0 형식 확인 (nodes 기반)
    if (parsed.version === "3.0.0" && parsed.nodes) {
      const validated = ScriptWeaverExportV3Schema.parse(parsed);
      const uniquenessResult = ensureUniqueSceneEventKeys(
        validated.nodes as { [nodeKey: string]: NodeWrapper }
      );
      uniquenessResult.warnings.forEach((warning) => {
        console.warn(`[ScriptWeaver:import] ${warning}`);
      });

      return {
        templateData: {}, // v3.0은 templateData 사용 안함
        localizationData: validated.localizationData || {},
        nodes: uniquenessResult.nodes,
        templateName: validated.templateName || "Untitled Project",
        needsMigration: false,
      };
    }

    // v2.0 형식 확인 (version과 localizationData 존재)
    if (
      parsed.version &&
      parsed.templateData &&
      parsed.localizationData !== undefined
    ) {
      return {
        templateData: parsed.templateData,
        localizationData: parsed.localizationData,
        needsMigration: false,
      };
    }

    // 레거시 형식 처리
    try {
      const validated = TemplateDialoguesSchema.parse(parsed);
      return {
        templateData: validated as unknown as TemplateDialogues,
        localizationData: {},
        needsMigration: true,
      };
    } catch {
      const flexibleValidated = FlexibleTemplateDialoguesSchema.parse(parsed);
      return {
        templateData: flexibleValidated as unknown as TemplateDialogues,
        localizationData: {},
        needsMigration: true,
      };
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("올바르지 않은 JSON 형식입니다.");
    }
    console.error("JSON Import 상세 오류:", error);
    throw new Error(
      `JSON 가져오기 실패: ${
        error instanceof Error ? error.message : "알 수 없는 오류"
      }`
    );
  }
};

// CSV Export 함수 - 새로운 데이터 구조 지원
// v3.0 CSV Export 함수 (templateKey/sceneKey 제거)
export const exportToCSVV3 = (
  nodes: { [nodeKey: string]: NodeWrapper },
  localizationData: LocalizationData = {}
): { dialogue: string; localization: string } => {
  const dialogueRows: DialogueCSVRow[] = [];

  // 역인덱스(텍스트 -> 키) 구성
  const textToKey = new Map<string, string>();
  Object.entries(localizationData).forEach(([key, text]) => {
    if (text && !textToKey.has(text)) textToKey.set(text, key);
  });

  // 대화 노드만 필터링하여 CSV 행 생성
  Object.values(nodes)
    .filter(
      (node): node is import("../types/dialogue").EditorNodeWrapper =>
        node.nodeType === "dialogue"
    )
    .forEach((nodeWrapper) => {
      const { dialogue, nodeKey } = nodeWrapper;

      // Dialogue CSV 행 생성
      const dialogueRow: DialogueCSVRow = {
        nodeKey,
        textKey:
          (dialogue.contentText && textToKey.get(dialogue.contentText)) || "",
        speakerKey:
          (dialogue.speakerText && textToKey.get(dialogue.speakerText)) || "",
        speakerText: dialogue.speakerText || "",
        contentText: dialogue.contentText || "",
        type: dialogue.type,
        choices_textKeys: "",
        choices_texts: "",
        choices_nextKeys: "",
      };

      // 선택지 정보 추가
      if (dialogue.type === "choice") {
        const choices = dialogue.choices || {};
        const choiceTexts = Object.values(choices).map(
          (choice) => choice.choiceText || ""
        );
        const textKeys = Object.values(choices).map((choice) =>
          choice.choiceText ? textToKey.get(choice.choiceText) || "" : ""
        );
        const nextKeys = Object.values(choices).map(
          (choice) => choice.nextNodeKey
        );

        dialogueRow.choices_textKeys = textKeys.join(";");
        dialogueRow.choices_texts = choiceTexts.join(";");
        dialogueRow.choices_nextKeys = nextKeys.join(";");
      }

      dialogueRows.push(dialogueRow);
    });

  // CSV 문자열 생성 (templateKey/sceneKey 제거됨)
  const dialogueCSV = convertToCSVString(dialogueRows, [
    "nodeKey",
    "textKey",
    "speakerKey",
    "speakerText",
    "contentText",
    "type",
    "choices_textKeys",
    "choices_texts",
    "choices_nextKeys",
  ]);

  const localizationCSV = exportLocalizationCSV(localizationData);

  return {
    dialogue: dialogueCSV,
    localization: localizationCSV,
  };
};

// v2.0 레거시 CSV Export 함수
/** @deprecated v3.0에서는 exportToCSVV3 사용 권장 */
export const exportToCSV = (
  templateData: TemplateDialogues,
  localizationData: LocalizationData = {}
): { dialogue: string; localization: string } => {
  const dialogueRows: DialogueCSVRow[] = [];

  // 역인덱스(텍스트 -> 키) 구성
  const textToKey = new Map<string, string>();
  Object.entries(localizationData).forEach(([key, text]) => {
    if (text && !textToKey.has(text)) textToKey.set(text, key);
  });

  // 모든 노드를 순회하여 CSV 행 생성
  Object.values(templateData).forEach((scenes) => {
    Object.values(scenes).forEach((scene) => {
      Object.entries(scene).forEach(([nodeKey, nodeWrapper]) => {
        const { dialogue } = nodeWrapper;

        // Dialogue CSV 행 생성 (v3.0: templateKey, sceneKey 제거)
        const dialogueRow: DialogueCSVRow = {
          nodeKey,
          textKey:
            (dialogue.contentText && textToKey.get(dialogue.contentText)) || "",
          speakerKey:
            (dialogue.speakerText && textToKey.get(dialogue.speakerText)) || "",
          // 실제 텍스트 필드 추가
          speakerText: dialogue.speakerText || "",
          contentText: dialogue.contentText || "",
          type: dialogue.type,
          choices_textKeys: "",
          choices_texts: "", // 실제 선택지 텍스트
          choices_nextKeys: "",
        };

        // 선택지 정보 추가 (ChoiceDialogue인 경우)
        if (dialogue.type === "choice") {
          const choices = dialogue.choices || {};
          const choiceTexts = Object.values(choices).map(
            (choice) => choice.choiceText || ""
          );
          const textKeys = Object.values(choices).map((choice) =>
            choice.choiceText ? textToKey.get(choice.choiceText) || "" : ""
          );
          const nextKeys = Object.values(choices).map(
            (choice) => choice.nextNodeKey
          );

          dialogueRow.choices_textKeys = textKeys.join(";");
          dialogueRow.choices_texts = choiceTexts.join(";");
          dialogueRow.choices_nextKeys = nextKeys.join(";");
        }

        dialogueRows.push(dialogueRow);
      });
    });
  });

  // CSV 문자열 생성
  const dialogueCSV = convertToCSVString(dialogueRows, [
    "nodeKey",
    "textKey",
    "speakerKey",
    "speakerText",
    "contentText",
    "type",
    "choices_textKeys",
    "choices_texts",
    "choices_nextKeys",
  ]);

  const localizationCSV = exportLocalizationCSV(localizationData);

  return {
    dialogue: dialogueCSV,
    localization: localizationCSV,
  };
};

// CSV 문자열 변환 헬퍼
const convertToCSVString = <T extends object>(
  data: T[],
  headers: string[]
): string => {
  const headerRow = headers.join(",");
  const dataRows = data.map((row) =>
    headers
      .map((header) => {
        const value = (row as Record<string, unknown>)[header];
        const stringValue =
          value !== undefined && value !== null ? String(value) : "";
        // CSV 이스케이프 처리 (쉼표, 줄바꿈, 인용부호 포함 시 인용부호로 감싸기)
        if (
          stringValue.includes(",") ||
          stringValue.includes("\n") ||
          stringValue.includes('"')
        ) {
          return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
      })
      .join(",")
  );

  return [headerRow, ...dataRows].join("\n");
};

export const exportLocalizationCSV = (
  localizationData: LocalizationData,
  keys?: string[]
): string => {
  const selectedKeys = keys || Object.keys(localizationData);
  const rows: LocalizationCSVRow[] = selectedKeys
    .filter((key) => Object.prototype.hasOwnProperty.call(localizationData, key))
    .map((key) => ({
      key,
      ko: localizationData[key],
    }));

  return convertToCSVString(rows, [
    "key",
    "ko",
  ]);
};

const parseCSVRows = (csv: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let inQuotes = false;

  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index];
    const nextChar = csv[index + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        value += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(value);
      value = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && nextChar === "\n") {
        index += 1;
      }
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
      continue;
    }

    value += char;
  }

  row.push(value);
  rows.push(row);

  return rows.filter((csvRow) => csvRow.some((cell) => cell.length > 0));
};

export const importLocalizationCSV = (csv: string): LocalizationData => {
  const rows = parseCSVRows(csv);
  if (rows.length === 0) return {};

  const [headers, ...dataRows] = rows;
  const keyIndex = headers.indexOf("key");
  const valueIndex = headers.indexOf("ko");

  if (keyIndex === -1 || valueIndex === -1) {
    throw new Error("Localization CSV는 key, ko 헤더가 필요합니다.");
  }

  return dataRows.reduce<LocalizationData>((result, row) => {
    const key = row[keyIndex]?.trim();
    if (!key) return result;

    result[key] = row[valueIndex] || "";
    return result;
  }, {});
};

// CSV Import 함수 (기본 구현)
export const importFromCSV = (
  _dialogueCSV: string,
  localizationCSV: string
): {
  templateData: TemplateDialogues;
  localizationData: LocalizationData;
} => {
  void _dialogueCSV;

  return {
    templateData: {},
    localizationData: importLocalizationCSV(localizationCSV),
  };
};

// 검증 함수 - 새로운 데이터 구조 지원
export const validateTemplateData = (
  templateData: TemplateDialogues
): ValidationResult => {
  const errors: ValidationResult["errors"] = [];
  const warnings: ValidationResult["warnings"] = [];

  Object.entries(templateData).forEach(([, scenes]) => {
    Object.entries(scenes).forEach(([, scene]) => {
      Object.entries(scene).forEach(([nodeKey, nodeWrapper]) => {
        const { dialogue } = nodeWrapper;

        // 실제 텍스트 또는 키 참조 검증
        if (!dialogue.contentText && !dialogue.textKeyRef) {
          errors.push({
            nodeKey,
            field: "contentText",
            message: "실제 텍스트 또는 키 참조가 필요합니다.",
          });
        }

        // nextNodeKey 댕글링 참조 검증
        if (dialogue.type === "text" && dialogue.nextNodeKey) {
          const targetExists = Object.values(templateData).some((template) =>
            Object.values(template).some((s) => s[dialogue.nextNodeKey!])
          );
          if (!targetExists) {
            errors.push({
              nodeKey,
              field: "nextNodeKey",
              message: `참조하는 노드 '${dialogue.nextNodeKey}'를 찾을 수 없습니다.`,
            });
          }
        }

        // 선택지 검증
        if (dialogue.type === "choice") {
          if (!dialogue.choices || Object.keys(dialogue.choices).length === 0) {
            errors.push({
              nodeKey,
              field: "choices",
              message: "선택지가 하나도 정의되지 않았습니다.",
            });
          } else {
            Object.entries(dialogue.choices || {}).forEach(
              ([choiceKey, choice]) => {
                // 선택지 텍스트 검증
                if (!choice.choiceText && !choice.textKeyRef) {
                  errors.push({
                    nodeKey,
                    field: `choices.${choiceKey}.choiceText`,
                    message: "선택지 텍스트 또는 키 참조가 필요합니다.",
                  });
                }

                // 선택지 nextNodeKey 검증
                if (!choice.nextNodeKey) {
                  warnings.push({
                    nodeKey,
                    field: `choices.${choiceKey}.nextNodeKey`,
                    message: "선택지의 다음 노드가 설정되지 않았습니다.",
                  });
                } else {
                  const targetExists = Object.values(templateData).some(
                    (template) =>
                      Object.values(template).some((s) => s[choice.nextNodeKey])
                  );
                  if (!targetExists) {
                    errors.push({
                      nodeKey,
                      field: `choices.${choiceKey}.nextNodeKey`,
                      message: `참조하는 노드 '${choice.nextNodeKey}'를 찾을 수 없습니다.`,
                    });
                  }
                }
              }
            );
          }
        }
      });
    });
  });

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
};

// 파일 다운로드 헬퍼
export const downloadFile = (
  content: string,
  filename: string,
  mimeType: string = "text/plain"
) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// 파일 업로드 헬퍼
export const uploadFile = (): Promise<string> => {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,.csv";

    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) {
        reject(new Error("파일이 선택되지 않았습니다."));
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        resolve(content);
      };
      reader.onerror = () => reject(new Error("파일 읽기 실패"));
      reader.readAsText(file);
    };

    input.click();
  });
};
