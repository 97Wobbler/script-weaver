import type { Edge, Node } from "reactflow";
import type {
  ConditionRouterNodeWrapper,
  EndNodeWrapper,
  EditorNodeWrapper,
  EventNodeWrapper,
  NodeWrapper,
  SceneNodeWrapper,
} from "../../types/dialogue";
import {
  generateConditionRouterEdges,
  generateDialogueEdges,
  generateEventEdges,
  generateSceneEdges,
} from "./edgeAdapters";

const hiddenNodeStyle = {
  opacity: 0,
  pointerEvents: "none",
} as const;

export const convertDialogueNodeToReactFlowNode = (wrapper: EditorNodeWrapper, selectedKey?: string): Node => {
  let nodeType: string;
  if (wrapper.dialogue.type === "text") {
    nodeType = "textNode";
  } else if (wrapper.dialogue.type === "choice") {
    nodeType = "choiceNode";
  } else if (wrapper.dialogue.type === "input") {
    nodeType = "inputNode";
  } else {
    nodeType = "textNode";
  }

  return {
    id: wrapper.nodeKey,
    type: nodeType,
    position: wrapper.position,
    selected: wrapper.nodeKey === selectedKey,
    className: "sw-node-animated",
    data: {
      nodeKey: wrapper.nodeKey,
      dialogue: wrapper.dialogue,
    },
  };
};

export const convertSceneNodeToReactFlowNode = (wrapper: SceneNodeWrapper, selectedKey?: string): Node => ({
  id: wrapper.nodeKey,
  type: "sceneNode",
  position: wrapper.position,
  selected: wrapper.nodeKey === selectedKey,
  className: "sw-node-animated",
  data: {
    nodeKey: wrapper.nodeKey,
    sceneKey: wrapper.scene.key,
    description: wrapper.scene.description,
    startNodeKey: wrapper.scene.startNodeKey,
  },
});

export const convertConditionRouterNodeToReactFlowNode = (
  wrapper: ConditionRouterNodeWrapper,
  selectedKey?: string
): Node => ({
  id: wrapper.nodeKey,
  type: "conditionRouterNode",
  position: wrapper.position,
  selected: wrapper.nodeKey === selectedKey,
  className: "sw-node-animated",
  data: {
    nodeKey: wrapper.nodeKey,
    router: wrapper.router,
  },
});

export const convertEventNodeToReactFlowNode = (wrapper: EventNodeWrapper, selectedKey?: string): Node => ({
  id: wrapper.nodeKey,
  type: "eventNode",
  position: wrapper.position,
  selected: wrapper.nodeKey === selectedKey,
  className: "sw-node-animated",
  data: {
    nodeKey: wrapper.nodeKey,
    eventKey: wrapper.event.eventKey,
    description: wrapper.event.description,
  },
});

export const convertEndNodeToReactFlowNode = (wrapper: EndNodeWrapper, selectedKey?: string): Node => ({
  id: wrapper.nodeKey,
  type: "endNode",
  position: wrapper.position,
  selected: wrapper.nodeKey === selectedKey,
  className: "sw-node-animated",
  data: {
    nodeKey: wrapper.nodeKey,
    label: wrapper.end.label,
    description: wrapper.end.description,
  },
});

const withSelectionAndVisibility = (
  node: Node,
  wrapper: NodeWrapper,
  selectedNodeKey: string | undefined,
  selectedNodeKeys: Set<string>
): Node => {
  const isSelected = selectedNodeKeys.size > 0 ? selectedNodeKeys.has(wrapper.nodeKey) : wrapper.nodeKey === selectedNodeKey;
  const nextNode = {
    ...node,
    selected: isSelected,
  };

  if (wrapper.hidden) {
    nextNode.style = {
      ...nextNode.style,
      ...hiddenNodeStyle,
    };
  }

  return nextNode;
};

export const buildCanvasGraph = (
  storeNodes: Record<string, NodeWrapper>,
  selectedNodeKey: string | undefined,
  selectedNodeKeys: Set<string> | string[] | undefined
): { nodes: Node[]; edges: Edge[] } => {
  const safeSelectedNodeKeys =
    selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);

  const wrappers = Object.values(storeNodes);
  const nodeWrappers = wrappers.filter((node): node is EditorNodeWrapper => node.nodeType === "dialogue");
  const sceneWrappers = wrappers.filter((node): node is SceneNodeWrapper => node.nodeType === "scene");
  const eventWrappers = wrappers.filter((node): node is EventNodeWrapper => node.nodeType === "event");
  const conditionRouterWrappers = wrappers.filter(
    (node): node is ConditionRouterNodeWrapper => node.nodeType === "condition-router"
  );
  const endWrappers = wrappers.filter((node): node is EndNodeWrapper => node.nodeType === "end");

  const dialogueNodes = nodeWrappers.map((wrapper) =>
    withSelectionAndVisibility(convertDialogueNodeToReactFlowNode(wrapper, selectedNodeKey), wrapper, selectedNodeKey, safeSelectedNodeKeys)
  );
  const sceneNodes = sceneWrappers.map((wrapper) =>
    withSelectionAndVisibility(convertSceneNodeToReactFlowNode(wrapper, selectedNodeKey), wrapper, selectedNodeKey, safeSelectedNodeKeys)
  );
  const eventNodes = eventWrappers.map((wrapper) =>
    withSelectionAndVisibility(convertEventNodeToReactFlowNode(wrapper, selectedNodeKey), wrapper, selectedNodeKey, safeSelectedNodeKeys)
  );
  const conditionRouterNodes = conditionRouterWrappers.map((wrapper) =>
    withSelectionAndVisibility(
      convertConditionRouterNodeToReactFlowNode(wrapper, selectedNodeKey),
      wrapper,
      selectedNodeKey,
      safeSelectedNodeKeys
    )
  );
  const endNodes = endWrappers.map((wrapper) =>
    withSelectionAndVisibility(convertEndNodeToReactFlowNode(wrapper, selectedNodeKey), wrapper, selectedNodeKey, safeSelectedNodeKeys)
  );

  const allNodes = [...dialogueNodes, ...sceneNodes, ...eventNodes, ...conditionRouterNodes, ...endNodes];
  const allEdges = [
    ...generateDialogueEdges(nodeWrappers),
    ...generateSceneEdges(sceneWrappers),
    ...generateEventEdges(eventWrappers),
    ...generateConditionRouterEdges(conditionRouterWrappers),
  ];

  const visibleNodeKeys = new Set(wrappers.filter((wrapper) => !wrapper.hidden).map((wrapper) => wrapper.nodeKey));
  const edges = allEdges.filter((edge) => visibleNodeKeys.has(edge.source) && visibleNodeKeys.has(edge.target));

  return { nodes: allNodes, edges };
};
