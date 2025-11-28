import type { TemplateDialogues, DialogueCSVRow, LocalizationCSVRow, ValidationResult, NodeWrapper, EditorNodeWrapper, SceneNodeWrapper, EventNodeWrapper } from "../types/dialogue";
import type { LocalizationData } from "../store/localizationStore";
import { TemplateDialoguesSchema, FlexibleTemplateDialoguesSchema } from "../schemas/dialogue";

// STORY-000: 새로운 Export 형식 타입 정의
// 게임 엔진에서 사용하는 Dialogue 형식 (로컬라이징 키 사용)
export interface GameDialogue {
  type: "text" | "choice" | "input";
  speakerKey?: string;  // Export 시에는 speakerKeyRef → speakerKey
  textKey?: string;     // Export 시에는 textKeyRef → textKey
  characterImages?: {
    left?: { imageUrl: string };
    right?: { imageUrl: string };
  };
  nextNodeKey?: string;
  choices?: Record<string, {
    textKey: string;
    nextNodeKey?: string;
    onSelectCallbackKey?: string;
    params?: any[];
  }>;
  onSubmitCallbackKey?: string;  // InputDialogue용
  isSkippable?: boolean;
  onEnterCallbackKey?: string;
  onExitCallbackKey?: string;
  speed?: "slow" | "normal" | "fast";
  shuffle?: boolean;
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
    throw new Error(`JSON 내보내기 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
  }
};

// v2.0 레거시 JSON Export 함수
/** @deprecated v3.0에서는 exportToJSONV3 사용 권장 */
export const exportToJSON = (templateData: TemplateDialogues, localizationData?: LocalizationData): string => {
  try {
    // 노드 수 계산
    const totalNodes = Object.values(templateData).reduce((sum, template) => sum + Object.values(template).reduce((sceneSum, scene) => sceneSum + Object.keys(scene).length, 0), 0);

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
    throw new Error(`JSON 내보내기 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
  }
};

// STORY-000: 게임에서 사용할 최종 JSON 형식 생성 (새 구조: scenes/nodes 분리)
export const exportToGameJSON = (
  nodes: { [nodeKey: string]: NodeWrapper },
  localizationData?: LocalizationData
): string => {
  try {
    // 1. 씬 노드와 대화 노드 분리
    const sceneNodes: SceneNodeWrapper[] = [];
    const dialogueNodes: EditorNodeWrapper[] = [];
    const eventNodes: EventNodeWrapper[] = [];

    Object.values(nodes).forEach((node) => {
      if (node.nodeType === "scene") {
        sceneNodes.push(node as SceneNodeWrapper);
      } else if (node.nodeType === "dialogue") {
        dialogueNodes.push(node as EditorNodeWrapper);
      } else if (node.nodeType === "event") {
        eventNodes.push(node as EventNodeWrapper);
      }
    });

    // 2. 씬별 노드 그룹화 및 ID 변환 맵 생성
    const nodeIdMapping: NodeIdMapping = {};
    const sceneToNodes: Record<string, EditorNodeWrapper[]> = {};

    // 각 씬에 속한 노드 찾기 (startNodeKey부터 BFS로 탐색)
    sceneNodes.forEach((sceneNode) => {
      const sceneKey = sceneNode.scene.key;
      const startNodeKey = sceneNode.scene.startNodeKey;
      
      if (!startNodeKey) return;

      const sceneDialogueNodes: EditorNodeWrapper[] = [];
      const visited = new Set<string>();
      const queue: string[] = [startNodeKey];

      // BFS로 씬에 속한 모든 대화 노드 찾기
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

    // 3. scenes 객체 생성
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

    // onEnter 계산 함수: 대화 노드 앞에 이벤트 노드가 직접 연결되어 있으면 그 이벤트가 onEnter
    const calculateOnEnter = (dialogueNode: EditorNodeWrapper): string | undefined => {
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
    };

    // onExit 계산 함수: 대화 흐름이 끝나고 마지막에 이벤트 노드가 있고, 그 이벤트에 자식이 없으면 그 이벤트가 마지막 대사의 onExit
    const calculateOnExit = (dialogueNode: EditorNodeWrapper): string | undefined => {
      // 수동 입력 우선
      if (dialogueNode.dialogue.onExitCallbackKey) {
        return dialogueNode.dialogue.onExitCallbackKey;
      }

      // TextDialogue의 경우
      if (dialogueNode.dialogue.type === "text" && dialogueNode.dialogue.nextNodeKey) {
        const nextNode = nodes[dialogueNode.dialogue.nextNodeKey];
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
          const nextNode = nodes[firstChoice.nextNodeKey];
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
    };

    // 4. nodes 객체 생성 (ID 변환 및 데이터 변환)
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
        nodeData.nextNodeKey = nodeIdMapping[dialogue.nextNodeKey] || dialogue.nextNodeKey;
      }

      // 선택지 처리
      if (dialogue.type === "choice" && dialogue.choices) {
        const choices: Record<string, {
          textKey: string;
          nextNodeKey?: string;
          onSelectCallbackKey?: string;
          params?: any[];
        }> = {};
        Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
          const choiceObj: {
            textKey: string;
            nextNodeKey?: string;
            onSelectCallbackKey?: string;
            params?: any[];
          } = {
            textKey: choice.textKeyRef || "", // textKeyRef가 없으면 빈 문자열
          };
          
          if (choice.textKeyRef && localizationData?.[choice.textKeyRef]) {
            choiceObj.textKey = choice.textKeyRef;
          }
          
          if (choice.nextNodeKey) {
            choiceObj.nextNodeKey = nodeIdMapping[choice.nextNodeKey] || choice.nextNodeKey;
          }
          
          if (choice.onSelectedCallbackKey) {
            choiceObj.onSelectCallbackKey = choice.onSelectedCallbackKey;
          }
          
          if ((choice as any).params) {
            choiceObj.params = (choice as any).params;
          }
          
          choices[choiceKey] = choiceObj;
        });
        nodeData.choices = choices;
      }

      // InputDialogue 처리
      if (dialogue.type === "input") {
        if (dialogue.onSuccessCallbackKey) {
          // InputDialogue는 onSubmitCallbackKey를 사용하지만, 현재 타입에는 onSuccessCallbackKey가 있음
          // 실제 게임 엔진 예시를 보면 onSubmitCallbackKey를 사용하므로 확인 필요
          (nodeData as any).onSubmitCallbackKey = dialogue.onSuccessCallbackKey;
        }
      }

      // 기타 속성들
      if (dialogue.isSkippable !== undefined) {
        nodeData.isSkippable = dialogue.isSkippable;
      }

      // STORY-001: onEnter/onExit 계산 (수동 입력 우선, 없으면 자동 계산)
      const onEnterKey = calculateOnEnter(nodeWrapper);
      if (onEnterKey) {
        nodeData.onEnterCallbackKey = onEnterKey;
      }

      const onExitKey = calculateOnExit(nodeWrapper);
      if (onExitKey) {
        nodeData.onExitCallbackKey = onExitKey;
      }

      // speed는 TextDialogue와 ChoiceDialogue에만 있음
      if ((dialogue.type === "text" || dialogue.type === "choice") && "speed" in dialogue && dialogue.speed) {
        // DialogueSpeed enum을 문자열로 변환
        const speedValue = dialogue.speed as string;
        if (speedValue === "SLOW" || speedValue === "NORMAL" || speedValue === "FAST") {
          nodeData.speed = speedValue.toLowerCase() as "slow" | "normal" | "fast";
        } else {
          nodeData.speed = speedValue as "slow" | "normal" | "fast";
        }
      }

      if (dialogue.type === "choice" && "shuffle" in dialogue && dialogue.shuffle !== undefined) {
        nodeData.shuffle = dialogue.shuffle;
      }

      exportNodes[exportId] = nodeData;
    });

    // 5. 최종 Export 구조 생성
    const gameData: GameDialogueExport = {
      scenes,
      nodes: exportNodes,
    };

    return JSON.stringify(gameData, null, 2);
  } catch (error) {
    throw new Error(`게임 JSON 내보내기 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
  }
};

// 레거시 호환성을 위한 오버로드 (기존 코드 호환)
export function exportToGameJSONLegacy(templateData: TemplateDialogues, localizationData?: LocalizationData): string {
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
      return {
        templateData: {}, // v3.0은 templateData 사용 안함
        localizationData: parsed.localizationData || {},
        nodes: parsed.nodes,
        templateName: parsed.templateName || "Untitled Project",
        needsMigration: false,
      };
    }

    // v2.0 형식 확인 (version과 localizationData 존재)
    if (parsed.version && parsed.templateData && parsed.localizationData !== undefined) {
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
    throw new Error(`JSON 가져오기 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
  }
};

// CSV Export 함수 - 새로운 데이터 구조 지원
// v3.0 CSV Export 함수 (templateKey/sceneKey 제거)
export const exportToCSVV3 = (
  nodes: { [nodeKey: string]: NodeWrapper },
  localizationData: LocalizationData = {}
): { dialogue: string; localization: string } => {
  const dialogueRows: DialogueCSVRow[] = [];
  const localizationRows: LocalizationCSVRow[] = [];

  // 역인덱스(텍스트 -> 키) 구성
  const textToKey = new Map<string, string>();
  Object.entries(localizationData).forEach(([key, text]) => {
    if (text && !textToKey.has(text)) textToKey.set(text, key);
  });

  // 대화 노드만 필터링하여 CSV 행 생성
  Object.values(nodes)
    .filter((node): node is import("../types/dialogue").EditorNodeWrapper => node.nodeType === "dialogue")
    .forEach((nodeWrapper) => {
      const { dialogue, nodeKey } = nodeWrapper;

      // Dialogue CSV 행 생성
      const dialogueRow: DialogueCSVRow = {
        nodeKey,
        textKey: (dialogue.contentText && textToKey.get(dialogue.contentText)) || "",
        speakerKey: (dialogue.speakerText && textToKey.get(dialogue.speakerText)) || "",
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
        const choiceTexts = Object.values(choices).map((choice) => choice.choiceText || "");
        const textKeys = Object.values(choices).map((choice) => (choice.choiceText ? textToKey.get(choice.choiceText) || "" : ""));
        const nextKeys = Object.values(choices).map((choice) => choice.nextNodeKey);

        dialogueRow.choices_textKeys = textKeys.join(";");
        dialogueRow.choices_texts = choiceTexts.join(";");
        dialogueRow.choices_nextKeys = nextKeys.join(";");
      }

      dialogueRows.push(dialogueRow);
    });

  // LocalizationData를 LocalizationCSVRow로 변환
  Object.entries(localizationData).forEach(([key, text]) => {
    localizationRows.push({
      key,
      ko: text,
    });
  });

  // CSV 문자열 생성 (templateKey/sceneKey 제거됨)
  const dialogueCSV = convertToCSVString(dialogueRows as any, [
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

  const localizationCSV = convertToCSVString(localizationRows as any, ["key", "ko"]);

  return {
    dialogue: dialogueCSV,
    localization: localizationCSV,
  };
};

// v2.0 레거시 CSV Export 함수
/** @deprecated v3.0에서는 exportToCSVV3 사용 권장 */
export const exportToCSV = (templateData: TemplateDialogues, localizationData: LocalizationData = {}): { dialogue: string; localization: string } => {
  const dialogueRows: DialogueCSVRow[] = [];
  const localizationRows: LocalizationCSVRow[] = [];

  // 역인덱스(텍스트 -> 키) 구성
  const textToKey = new Map<string, string>();
  Object.entries(localizationData).forEach(([key, text]) => {
    if (text && !textToKey.has(text)) textToKey.set(text, key);
  });

  // 모든 노드를 순회하여 CSV 행 생성
  Object.entries(templateData).forEach(([templateKey, scenes]) => {
    Object.entries(scenes).forEach(([sceneKey, scene]) => {
      Object.entries(scene).forEach(([nodeKey, nodeWrapper]) => {
        const { dialogue } = nodeWrapper;

        // Dialogue CSV 행 생성 (v3.0: templateKey, sceneKey 제거)
        const dialogueRow: DialogueCSVRow = {
          nodeKey,
          textKey: (dialogue.contentText && textToKey.get(dialogue.contentText)) || "",
          speakerKey: (dialogue.speakerText && textToKey.get(dialogue.speakerText)) || "",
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
          const choiceTexts = Object.values(choices).map((choice) => choice.choiceText || "");
          const textKeys = Object.values(choices).map((choice) => (choice.choiceText ? textToKey.get(choice.choiceText) || "" : ""));
          const nextKeys = Object.values(choices).map((choice) => choice.nextNodeKey);

          dialogueRow.choices_textKeys = textKeys.join(";");
          dialogueRow.choices_texts = choiceTexts.join(";");
          dialogueRow.choices_nextKeys = nextKeys.join(";");
        }

        dialogueRows.push(dialogueRow);
      });
    });
  });

  // LocalizationData를 LocalizationCSVRow로 변환
  Object.entries(localizationData).forEach(([key, text]) => {
    localizationRows.push({
      key,
      ko: text,
    });
  });

  // CSV 문자열 생성
  const dialogueCSV = convertToCSVString(dialogueRows as any, [
    "templateKey",
    "sceneKey",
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

  const localizationCSV = convertToCSVString(localizationRows as any, ["key", "ko"]);

  return {
    dialogue: dialogueCSV,
    localization: localizationCSV,
  };
};

// CSV 문자열 변환 헬퍼
const convertToCSVString = <T extends Record<string, unknown>>(data: T[], headers: (keyof T)[]): string => {
  const headerRow = headers.join(",");
  const dataRows = data.map((row) =>
    headers
      .map((header) => {
        const value = row[header];
        const stringValue = value !== undefined && value !== null ? String(value) : "";
        // CSV 이스케이프 처리 (쉼표, 줄바꿈, 인용부호 포함 시 인용부호로 감싸기)
        if (stringValue.includes(",") || stringValue.includes("\n") || stringValue.includes('"')) {
          return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
      })
      .join(",")
  );

  return [headerRow, ...dataRows].join("\n");
};

// CSV Import 함수 (기본 구현)
export const importFromCSV = (
  _dialogueCSV: string,
  _localizationCSV: string
): {
  templateData: TemplateDialogues;
  localizationData: LocalizationData;
} => {
  // TODO: CSV 파싱 로직 구현
  // 현재는 기본 구조만 반환
  // _dialogueCSV와 _localizationCSV는 향후 구현에서 사용될 예정
  void _dialogueCSV;
  void _localizationCSV;
  throw new Error("CSV 가져오기 기능은 아직 구현되지 않았습니다.");
};

// 검증 함수 - 새로운 데이터 구조 지원
export const validateTemplateData = (templateData: TemplateDialogues): ValidationResult => {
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
          const targetExists = Object.values(templateData).some((template) => Object.values(template).some((s) => s[dialogue.nextNodeKey!]));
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
            Object.entries(dialogue.choices || {}).forEach(([choiceKey, choice]) => {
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
                const targetExists = Object.values(templateData).some((template) => Object.values(template).some((s) => s[choice.nextNodeKey]));
                if (!targetExists) {
                  errors.push({
                    nodeKey,
                    field: `choices.${choiceKey}.nextNodeKey`,
                    message: `참조하는 노드 '${choice.nextNodeKey}'를 찾을 수 없습니다.`,
                  });
                }
              }
            });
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
export const downloadFile = (content: string, filename: string, mimeType: string = "text/plain") => {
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
