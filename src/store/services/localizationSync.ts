import type { TemplateDialogues, EditorNodeWrapper } from "../../types/dialogue";

export interface LocalizationSyncInput {
  templateData: TemplateDialogues;
  sceneNodes?: Record<string, { nodeKey?: string; scene?: { key?: string; startNodeKey?: string } }>;
  templateName?: string;
  currentTemplate: string;
  currentScene: string;
}

export interface LocalizationSyncResult {
  localizationData: Record<string, string>;
}

const normalizeKeySegment = (value: string | undefined): string | undefined => {
  const normalized = (value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s./-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");

  return normalized || undefined;
};

export function runLocalizationSync(input: LocalizationSyncInput): LocalizationSyncResult {
  const { templateData, sceneNodes = {}, templateName } = input;

  const textToKey = new Map<string, string>();
  const next: Record<string, string> = {};

  const speakerIdByTemplate: Record<string, number> = {};
  const lineIdByScene: Record<string, Record<string, number>> = {};
  const choiceIdByScene: Record<string, Record<string, number>> = {};

  const getTemplatePrefix = (templateKey: string): string => {
    return normalizeKeySegment(templateName) || normalizeKeySegment(templateKey) || "default";
  };

  const getSpeakerKey = (templatePrefix: string): string => {
    const nextId = (speakerIdByTemplate[templatePrefix] || 0) + 1;
    speakerIdByTemplate[templatePrefix] = nextId;
    return `${templatePrefix}_npc_${nextId}`;
  };

  const getLineKey = (templatePrefix: string, scenePrefix: string): string => {
    lineIdByScene[templatePrefix] = lineIdByScene[templatePrefix] || {};
    const nextId = (lineIdByScene[templatePrefix][scenePrefix] || 0) + 1;
    lineIdByScene[templatePrefix][scenePrefix] = nextId;
    return `${templatePrefix}_${scenePrefix}_line_${nextId}`;
  };

  const getChoiceKey = (templatePrefix: string, scenePrefix: string): string => {
    choiceIdByScene[templatePrefix] = choiceIdByScene[templatePrefix] || {};
    const nextId = (choiceIdByScene[templatePrefix][scenePrefix] || 0) + 1;
    choiceIdByScene[templatePrefix][scenePrefix] = nextId;
    return `${templatePrefix}_${scenePrefix}_choice_${nextId}`;
  };

  const assign = (text: string | undefined, factory: () => string) => {
    const t = (text || "").trim();
    if (!t) return;
    const reuse = textToKey.get(t);
    if (reuse) return;
    const k = factory();
    textToKey.set(t, k);
    next[k] = t;
  };

  // 전역 노드 인덱스: nodeKey -> EditorNodeWrapper
  const globalNodeIndex = new Map<string, EditorNodeWrapper>();
  Object.values(templateData).forEach((scenes) => {
    Object.values(scenes).forEach((sc) => {
      Object.entries(sc).forEach(([nodeKey, wrap]) => {
        if (wrap) globalNodeIndex.set(nodeKey, wrap);
      });
    });
  });

  const traverseScene = (templateKey: string, sceneKey: string, scene: Record<string, EditorNodeWrapper>) => {
    const templatePrefix = getTemplatePrefix(templateKey);
    // 씬 노드 매칭: 우선 scene.key로, 실패 시 nodeKey로도 시도 (일부 프로젝트에서 sceneKey를 노드키로 사용)
    let matchedSceneNode = Object.values(sceneNodes || {}).find((sn) => sn?.scene?.key === sceneKey);
    if (!matchedSceneNode) {
      matchedSceneNode = Object.values(sceneNodes || {}).find((sn) => sn?.nodeKey === sceneKey);
    }
    const scenePrefixByNode = matchedSceneNode?.scene?.key;
    const startNodeKey = matchedSceneNode?.scene?.startNodeKey;

    // 폴백 제거: 각 씬은 자신의 데이터만 처리한다.


    let roots: string[] = [];
    if (startNodeKey) {
      const sceneHas = !!scene[startNodeKey];
      const globalHas = globalNodeIndex.has(startNodeKey);
      if (sceneHas || globalHas) {
        roots = [startNodeKey];
      }
    } else {
      const allKeys = Object.keys(scene);
      const hasIncoming = new Set<string>();
      allKeys.forEach((k) => {
        const d = scene[k]?.dialogue;
        if (!d) return;
        if (d.type === "text" && d.nextNodeKey && scene[d.nextNodeKey]) {
          hasIncoming.add(d.nextNodeKey);
        }
        if (d.type === "choice" && d.choices) {
          Object.values(d.choices).forEach((c) => {
            if (c?.nextNodeKey && scene[c.nextNodeKey]) hasIncoming.add(c.nextNodeKey);
          });
        }
      });
      roots = allKeys.filter((k) => !hasIncoming.has(k));
    }
    if (!roots.length) {
      console.warn(`씬 "${sceneKey}"에 대사 노드가 없습니다. 씬 노드가 다른 씬의 노드를 가리키는지 확인해주세요.`);
      return;
    }

    const visited = new Set<string>();
    const queue = [...roots];
    while (queue.length) {
      const cur = queue.shift()!;
      if (visited.has(cur)) continue;
      visited.add(cur);
      let wrap = scene[cur];
      if (!wrap) {
        // 현재 씬에 없으면 전역 인덱스에서 조회 (크로스-씬 참조 지원)
        const maybeWrap = globalNodeIndex.get(cur);
        if (!maybeWrap) continue;
        wrap = maybeWrap;
      }
      const d = wrap.dialogue;
      // 씬 키 예외 처리: scenePrefixByNode가 있으면 사용, 없으면 sceneKey 사용, 둘 다 없으면 "main" 사용
      const scenePrefix =
        normalizeKeySegment(scenePrefixByNode) ||
        normalizeKeySegment(sceneKey) ||
        "main";
      
      if (d.speakerText) {
        const speakerKey = getSpeakerKey(templatePrefix);
        assign(d.speakerText, () => speakerKey);
      }
      if (d.contentText) {
        const lineKey = getLineKey(templatePrefix, scenePrefix);
        assign(d.contentText, () => lineKey);
      }
      if (d.type === "choice" && d.choices) {
        Object.values(d.choices).forEach((c) => {
          if (c?.choiceText) {
            const choiceKey = getChoiceKey(templatePrefix, scenePrefix);
            assign(c.choiceText, () => choiceKey);
          }
        });
      }

      if (d.type === "text" && d.nextNodeKey) {
        if (scene[d.nextNodeKey] || globalNodeIndex.has(d.nextNodeKey)) queue.push(d.nextNodeKey);
      }
      if (d.type === "choice" && d.choices) {
        Object.values(d.choices).forEach((c) => {
          if (c?.nextNodeKey) {
            if (scene[c.nextNodeKey] || globalNodeIndex.has(c.nextNodeKey)) queue.push(c.nextNodeKey);
          }
        });
      }
    }
  };

  Object.entries(templateData).forEach(([templateKey, scenes]) => {
    Object.entries(scenes).forEach(([sceneKey, scene]) => {
      traverseScene(templateKey, sceneKey, scene);
    });
  });

  return { localizationData: next };
}
