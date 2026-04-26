import type {
  ConditionRouterNodeWrapper,
  EditorNodeWrapper,
  EventNodeWrapper,
  NodeWrapper,
  SceneNodeWrapper,
} from "../../types/dialogue";

export const collectAllDescendantNodeKeys = (
  nodesMap: Record<string, NodeWrapper>,
  rootKeys: string[]
): Set<string> => {
  const visited = new Set<string>();
  const result = new Set<string>();
  const queue: string[] = [...rootKeys];

  const enqueue = (key: string | undefined | null) => {
    if (!key) return;
    if (!nodesMap[key]) return;
    if (visited.has(key)) return;
    queue.push(key);
  };

  while (queue.length > 0) {
    const currentKey = queue.shift() as string;
    if (visited.has(currentKey)) continue;
    visited.add(currentKey);
    result.add(currentKey);

    const node = nodesMap[currentKey];
    if (!node) continue;

    if (node.nodeType === "dialogue") {
      const wrapper = node as EditorNodeWrapper;
      const dialogue = wrapper.dialogue;

      if (dialogue.type === "text" && dialogue.nextNodeKey) {
        enqueue(dialogue.nextNodeKey);
      } else if (dialogue.type === "choice") {
        Object.values(dialogue.choices || {}).forEach((choice) => {
          if (choice.nextNodeKey) {
            enqueue(choice.nextNodeKey);
          }
        });
      } else if (dialogue.type === "input" && dialogue.nextTarget?.targetKey) {
        enqueue(dialogue.nextTarget.targetKey);
      }

      if (dialogue.onTrySkipTarget?.targetKey) {
        enqueue(dialogue.onTrySkipTarget.targetKey);
      }
    } else if (node.nodeType === "scene") {
      const sceneNode = node as SceneNodeWrapper;
      enqueue(sceneNode.scene.startNodeKey);
    } else if (node.nodeType === "event") {
      const eventNode = node as EventNodeWrapper;
      enqueue(eventNode.childNodeKey);
    } else if (node.nodeType === "condition-router") {
      const conditionNode = node as ConditionRouterNodeWrapper;
      const router = conditionNode.router;

      if (router.defaultNextTarget?.targetKey) {
        enqueue(router.defaultNextTarget.targetKey);
      }

      Object.values(router.conditions || {}).forEach((condition) => {
        if (condition.nextTarget?.targetKey) {
          enqueue(condition.nextTarget.targetKey);
        }
      });
    }
  }

  return result;
};
