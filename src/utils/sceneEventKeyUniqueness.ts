import type { EventNodeWrapper, NodeWrapper, SceneNodeWrapper } from "../types/dialogue";

export interface SceneEventKeyUniquenessResult {
  nodes: { [nodeKey: string]: NodeWrapper };
  warnings: string[];
}

type SemanticKeyKind = "scene" | "event";

const getSemanticKey = (node: NodeWrapper): { kind: SemanticKeyKind; key: string } | null => {
  if (node.nodeType === "scene") {
    return { kind: "scene", key: node.scene.key };
  }

  if (node.nodeType === "event") {
    return { kind: "event", key: node.event.eventKey };
  }

  return null;
};

const createUniqueSemanticKey = (
  baseKey: string,
  usedKeys: Set<string>,
  fallbackBase: SemanticKeyKind
): string => {
  const base = baseKey.trim() || fallbackBase;
  if (!usedKeys.has(base)) {
    usedKeys.add(base);
    return base;
  }

  let index = 1;
  let candidate = `${base}_copy`;
  while (usedKeys.has(candidate)) {
    index += 1;
    candidate = `${base}_copy_${index}`;
  }

  usedKeys.add(candidate);
  return candidate;
};

const collectUsedKeys = (
  nodes: { [nodeKey: string]: NodeWrapper },
  kind: SemanticKeyKind
): Set<string> => {
  const usedKeys = new Set<string>();

  Object.values(nodes).forEach((node) => {
    const semanticKey = getSemanticKey(node);
    if (semanticKey?.kind === kind && semanticKey.key.trim()) {
      usedKeys.add(semanticKey.key);
    }
  });

  return usedKeys;
};

export const findSceneEventKeyDuplicateWarnings = (
  nodes: { [nodeKey: string]: NodeWrapper }
): string[] => {
  const seen = {
    scene: new Map<string, string>(),
    event: new Map<string, string>(),
  };
  const warnings: string[] = [];

  Object.values(nodes).forEach((node) => {
    const semanticKey = getSemanticKey(node);
    if (!semanticKey || !semanticKey.key.trim()) return;

    const previousNodeKey = seen[semanticKey.kind].get(semanticKey.key);
    if (previousNodeKey) {
      warnings.push(
        `${semanticKey.kind} key "${semanticKey.key}" is duplicated by ${previousNodeKey} and ${node.nodeKey}.`
      );
      return;
    }

    seen[semanticKey.kind].set(semanticKey.key, node.nodeKey);
  });

  return warnings;
};

export const ensureUniqueSceneEventKeys = (
  nodes: { [nodeKey: string]: NodeWrapper },
  existingNodes: { [nodeKey: string]: NodeWrapper } = {}
): SceneEventKeyUniquenessResult => {
  const usedSceneKeys = collectUsedKeys(existingNodes, "scene");
  const usedEventKeys = collectUsedKeys(existingNodes, "event");
  const updatedNodes: { [nodeKey: string]: NodeWrapper } = {};
  const warnings: string[] = [];

  Object.entries(nodes).forEach(([nodeKey, node]) => {
    if (node.nodeType === "scene") {
      const sceneNode = node as SceneNodeWrapper;
      const originalKey = sceneNode.scene.key;
      const uniqueKey = createUniqueSemanticKey(originalKey, usedSceneKeys, "scene");

      updatedNodes[nodeKey] =
        uniqueKey === originalKey
          ? sceneNode
          : {
              ...sceneNode,
              scene: {
                ...sceneNode.scene,
                key: uniqueKey,
              },
            };

      if (uniqueKey !== originalKey) {
        warnings.push(`scene key "${originalKey}" was renamed to "${uniqueKey}".`);
      }
      return;
    }

    if (node.nodeType === "event") {
      const eventNode = node as EventNodeWrapper;
      const originalKey = eventNode.event.eventKey;
      const uniqueKey = createUniqueSemanticKey(originalKey, usedEventKeys, "event");

      updatedNodes[nodeKey] =
        uniqueKey === originalKey
          ? eventNode
          : {
              ...eventNode,
              event: {
                ...eventNode.event,
                eventKey: uniqueKey,
              },
            };

      if (uniqueKey !== originalKey) {
        warnings.push(`event key "${originalKey}" was renamed to "${uniqueKey}".`);
      }
      return;
    }

    updatedNodes[nodeKey] = node;
  });

  return { nodes: updatedNodes, warnings };
};

export const warnSceneEventKeyDuplicates = (
  nodes: { [nodeKey: string]: NodeWrapper },
  source: string
): string[] => {
  const warnings = findSceneEventKeyDuplicateWarnings(nodes);
  warnings.forEach((warning) => {
    console.warn(`[ScriptWeaver:${source}] ${warning}`);
  });
  return warnings;
};
