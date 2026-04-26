import { useCallback } from "react";
import type { Connection } from "reactflow";
import { useEditorStore } from "../../store/editorStore";
import type { ConditionRouterNodeWrapper, DialogueTarget, EditorNodeWrapper, EventNodeWrapper, NodeWrapper } from "../../types/dialogue";

const getTargetType = (node: NodeWrapper): DialogueTarget["targetType"] | null => {
  if (node.nodeType === "dialogue" || node.nodeType === "event" || node.nodeType === "condition-router" || node.nodeType === "end") {
    return node.nodeType === "condition-router" ? "condition-router" : node.nodeType;
  }

  return null;
};

export const useCanvasConnections = () => {
  const { connectNodes, pushToHistory } = useEditorStore();

  return useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) {
        return;
      }

      if (connection.sourceHandle === "scene-output") {
        const { connectSceneToDialogue } = useEditorStore.getState();
        connectSceneToDialogue(connection.source, connection.target);
        return;
      }

      if (connection.sourceHandle?.startsWith("choice-")) {
        const choiceKey = connection.sourceHandle.replace("choice-", "");
        connectNodes(connection.source, connection.target, choiceKey);
        pushToHistory(`노드 연결 생성: ${connection.source} → ${connection.target} (선택지: ${choiceKey})`);
      } else if (connection.sourceHandle === "text-output") {
        connectNodes(connection.source, connection.target);
        pushToHistory(`노드 연결 생성: ${connection.source} → ${connection.target}`);
      } else if (connection.sourceHandle === "input-output") {
        const state = useEditorStore.getState();
        const sourceNode = state.nodes[connection.source];
        const targetNode = state.nodes[connection.target];

        if (!sourceNode || sourceNode.nodeType !== "dialogue") return;
        if (!targetNode) return;

        const sourceWrapper = sourceNode as EditorNodeWrapper;
        if (sourceWrapper.dialogue.type !== "input") return;

        const targetType = getTargetType(targetNode);
        if (!targetType) {
          return;
        }

        const updated = {
          ...sourceWrapper.dialogue,
          nextTarget: {
            targetType,
            targetKey: connection.target,
          },
        } as EditorNodeWrapper["dialogue"];
        state.updateDialogue(connection.source, updated);
        state.pushToHistory(`입력 노드 연결: ${connection.source} → ${connection.target}`);
        return;
      } else if (connection.sourceHandle === "onTrySkip") {
        const state = useEditorStore.getState();
        const sourceNode = state.nodes[connection.source];
        if (!sourceNode || sourceNode.nodeType !== "dialogue") return;
        const sourceWrapper = sourceNode as EditorNodeWrapper;

        const targetNode = state.nodes[connection.target];
        if (!targetNode) return;

        const targetType = getTargetType(targetNode);
        if (!targetType || targetType === "condition-router") return;
        const updated = {
          ...sourceWrapper.dialogue,
          onTrySkipTarget: {
            targetType,
            targetKey: connection.target,
          },
        } as EditorNodeWrapper["dialogue"];
        state.updateDialogue(connection.source, updated);
        state.pushToHistory(`onTrySkip 연결: ${connection.source} → ${connection.target}`);
        return;
      } else if (connection.sourceHandle?.startsWith("condition-") || connection.sourceHandle === "default-next-target") {
        const state = useEditorStore.getState();
        const sourceNode = state.nodes[connection.source];
        const targetNode = state.nodes[connection.target];

        if (!sourceNode || sourceNode.nodeType !== "condition-router") {
          return;
        }
        if (!targetNode) {
          return;
        }

        if (targetNode.nodeType === "condition-router") {
          state.showToast?.("ConditionRouter → ConditionRouter 연결은 허용되지 않습니다.", "warning");
          return;
        }

        const routerNode = sourceNode as ConditionRouterNodeWrapper;
        const targetType = getTargetType(targetNode);
        if (!targetType || targetType === "condition-router") {
          return;
        }
        let updatedRouter = routerNode.router;

        if (connection.sourceHandle === "default-next-target") {
          updatedRouter = {
            ...updatedRouter,
            defaultNextTarget: {
              ...(updatedRouter.defaultNextTarget || {}),
              targetType,
              targetKey: connection.target,
            },
          };
        } else {
          const conditionKey = connection.sourceHandle!.replace("condition-", "");
          const condition = updatedRouter.conditions[conditionKey];
          if (!condition) {
            return;
          }

          updatedRouter = {
            ...updatedRouter,
            conditions: {
              ...updatedRouter.conditions,
              [conditionKey]: {
                ...condition,
                nextTarget: {
                  ...(condition.nextTarget || { targetType, targetKey: "" }),
                  targetType,
                  targetKey: connection.target,
                },
              },
            },
          };
        }

        const updatedNode: ConditionRouterNodeWrapper = {
          ...routerNode,
          router: updatedRouter,
        };

        useEditorStore.setState((state) => ({
          ...state,
          nodes: {
            ...state.nodes,
            [connection.source as string]: updatedNode,
          },
        }));

        state.pushToHistory?.(`ConditionRouter 연결: ${connection.source} → ${connection.target}`);
        return;
      } else if (connection.sourceHandle === "event-output") {
        const state = useEditorStore.getState();
        const sourceKey = connection.source;
        const targetKey = connection.target;
        const sourceNode = state.nodes[sourceKey];
        const targetNode = state.nodes[targetKey];

        if (!sourceNode || sourceNode.nodeType !== "event") {
          return;
        }
        if (!targetNode || (targetNode.nodeType !== "dialogue" && targetNode.nodeType !== "end")) {
          return;
        }

        const eventNode = sourceNode as EventNodeWrapper;
        useEditorStore.setState((currentState) => ({
          ...currentState,
          nodes: {
            ...currentState.nodes,
            [sourceKey]: {
              ...eventNode,
              childNodeKey: targetKey,
            },
          },
          eventNodes: {
            ...(currentState.eventNodes || {}),
            [sourceKey]: {
              ...(currentState.eventNodes?.[sourceKey] || eventNode),
              childNodeKey: targetKey,
            },
          },
        }));
        state.pushToHistory(`이벤트 노드 연결: ${sourceKey} → ${targetKey}`);
        return;
      } else {
        connectNodes(connection.source, connection.target);
        pushToHistory(`노드 연결 생성: ${connection.source} → ${connection.target}`);
      }
    },
    [connectNodes, pushToHistory]
  );
};
