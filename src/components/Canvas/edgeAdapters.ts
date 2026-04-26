import type { Edge } from "reactflow";
import type {
  ConditionRouterNodeWrapper,
  EditorNodeWrapper,
  EventNodeWrapper,
  SceneNodeWrapper,
} from "../../types/dialogue";

export const generateConditionRouterEdges = (conditionRouterWrappers: ConditionRouterNodeWrapper[]): Edge[] => {
  const edges: Edge[] = [];

  conditionRouterWrappers.forEach((wrapper) => {
    const { router, nodeKey } = wrapper;

    Object.entries(router.conditions).forEach(([conditionKey, condition]) => {
      if (condition.nextTarget) {
        edges.push({
          id: `${nodeKey}-condition-${conditionKey}-to-${condition.nextTarget.targetKey}`,
          source: nodeKey,
          target: condition.nextTarget.targetKey,
          sourceHandle: `condition-${conditionKey}`,
          style: { stroke: "#6b7280", strokeWidth: 2 },
        });
      }
    });

    if (router.defaultNextTarget) {
      edges.push({
        id: `${nodeKey}-default-to-${router.defaultNextTarget.targetKey}`,
        source: nodeKey,
        target: router.defaultNextTarget.targetKey,
        sourceHandle: "default-next-target",
        style: { stroke: "#9ca3af", strokeWidth: 2, strokeDasharray: "4 2" },
      });
    }
  });

  return edges;
};

export const generateDialogueEdges = (nodeWrappers: EditorNodeWrapper[]): Edge[] => {
  const edges: Edge[] = [];

  nodeWrappers.forEach((wrapper) => {
    const { dialogue, nodeKey } = wrapper;

    if (dialogue.type === "text" && dialogue.nextNodeKey) {
      edges.push({
        id: `${nodeKey}-to-${dialogue.nextNodeKey}`,
        source: nodeKey,
        target: dialogue.nextNodeKey,
        sourceHandle: "text-output",
        style: { stroke: "#6b7280", strokeWidth: 2 },
      });
    }

    if (dialogue.onTrySkipTarget) {
      const target = dialogue.onTrySkipTarget;
      edges.push({
        id: `${nodeKey}-trySkip-to-${target.targetKey}`,
        source: nodeKey,
        target: target.targetKey,
        sourceHandle: "onTrySkip",
        style: { stroke: "#9ca3af", strokeDasharray: "4 2", strokeWidth: 2 },
      });
    }

    if (dialogue.type === "choice") {
      Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
        if (choice.nextNodeKey) {
          edges.push({
            id: `${nodeKey}-${choiceKey}-to-${choice.nextNodeKey}`,
            source: nodeKey,
            target: choice.nextNodeKey,
            sourceHandle: `choice-${choiceKey}`,
            style: { stroke: "#6b7280", strokeWidth: 2 },
          });
        }
      });
    }

    if (dialogue.type === "input" && dialogue.nextTarget) {
      edges.push({
        id: `${nodeKey}-to-${dialogue.nextTarget.targetKey}`,
        source: nodeKey,
        target: dialogue.nextTarget.targetKey,
        sourceHandle: "input-output",
        style: { stroke: "#6b7280", strokeWidth: 2 },
      });
    }
  });

  return edges;
};

export const generateSceneEdges = (sceneWrappers: SceneNodeWrapper[]): Edge[] => {
  const edges: Edge[] = [];

  sceneWrappers.forEach((wrapper) => {
    const { nodeKey, scene } = wrapper;

    if (scene.startNodeKey) {
      edges.push({
        id: `${nodeKey}-to-${scene.startNodeKey}`,
        source: nodeKey,
        target: scene.startNodeKey,
        sourceHandle: "scene-output",
        style: { stroke: "#6b7280", strokeWidth: 2 },
      });
    }
  });

  return edges;
};

export const generateEventEdges = (eventWrappers: EventNodeWrapper[]): Edge[] => {
  const edges: Edge[] = [];

  eventWrappers.forEach((wrapper) => {
    if (wrapper.childNodeKey) {
      edges.push({
        id: `${wrapper.nodeKey}-to-${wrapper.childNodeKey}`,
        source: wrapper.nodeKey,
        target: wrapper.childNodeKey,
        sourceHandle: "event-output",
        style: { stroke: "#9ca3af", strokeWidth: 2 },
      });
    }
  });

  return edges;
};
