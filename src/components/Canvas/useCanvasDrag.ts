import React, { useCallback, useRef } from "react";
import { applyNodeChanges, type Node, type NodeChange } from "reactflow";
import { useEditorStore } from "../../store/editorStore";

interface UseCanvasDragOptions {
  nodes: Node[];
  selectedNodeKeys: Set<string> | string[] | undefined;
  selectionChangeSuppressedRef: React.MutableRefObject<boolean>;
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>;
}

export const useCanvasDrag = ({
  nodes,
  selectedNodeKeys,
  selectionChangeSuppressedRef,
  setNodes,
}: UseCanvasDragOptions) => {
  const { moveNode } = useEditorStore();
  const dragStartPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  const handleNodeDrag = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      const safeSelectedNodeKeys =
        selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);

      if (safeSelectedNodeKeys.size <= 1 || !safeSelectedNodeKeys.has(node.id)) {
        return;
      }

      const startPos = dragStartPositionsRef.current.get(node.id);
      if (!startPos) {
        return;
      }

      const deltaX = node.position.x - startPos.x;
      const deltaY = node.position.y - startPos.y;
      const changes: NodeChange[] = [];

      safeSelectedNodeKeys.forEach((nodeKey) => {
        if (nodeKey === node.id) {
          return;
        }

        const otherStartPos = dragStartPositionsRef.current.get(nodeKey);
        const otherNode = nodes.find((candidate) => candidate.id === nodeKey);
        if (!otherStartPos || !otherNode) {
          return;
        }

        const targetX = otherStartPos.x + deltaX;
        const targetY = otherStartPos.y + deltaY;
        if (Math.abs(otherNode.position.x - targetX) > 0.1 || Math.abs(otherNode.position.y - targetY) > 0.1) {
          changes.push({
            id: nodeKey,
            type: "position",
            position: { x: targetX, y: targetY },
            dragging: true,
          });
        }
      });

      if (changes.length > 0) {
        setNodes((currentNodes) => applyNodeChanges(changes, currentNodes));
      }
    },
    [nodes, selectedNodeKeys, setNodes]
  );

  const handleNodeDragStart = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      selectionChangeSuppressedRef.current = true;

      const safeSelectedNodeKeys =
        selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);

      if (safeSelectedNodeKeys.size <= 1 || !safeSelectedNodeKeys.has(node.id)) {
        return;
      }

      const store = useEditorStore.getState();
      dragStartPositionsRef.current.clear();
      safeSelectedNodeKeys.forEach((nodeKey) => {
        const nodeWrapper = store.nodes[nodeKey];
        if (nodeWrapper) {
          dragStartPositionsRef.current.set(nodeKey, { ...nodeWrapper.position });
        }
      });
    },
    [selectedNodeKeys, selectionChangeSuppressedRef]
  );

  const handleNodeDragStop = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      moveNode(node.id, node.position);

      const safeSelectedNodeKeys =
        selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);

      if (safeSelectedNodeKeys.size > 1 && safeSelectedNodeKeys.has(node.id)) {
        const startPos = dragStartPositionsRef.current.get(node.id);
        if (startPos) {
          const deltaX = node.position.x - startPos.x;
          const deltaY = node.position.y - startPos.y;

          safeSelectedNodeKeys.forEach((nodeKey) => {
            if (nodeKey === node.id) {
              return;
            }

            const otherStartPos = dragStartPositionsRef.current.get(nodeKey);
            if (otherStartPos) {
              moveNode(nodeKey, {
                x: otherStartPos.x + deltaX,
                y: otherStartPos.y + deltaY,
              });
            }
          });
        }

        dragStartPositionsRef.current.clear();
      }

      setTimeout(() => {
        selectionChangeSuppressedRef.current = false;
      }, 0);
    },
    [moveNode, selectedNodeKeys, selectionChangeSuppressedRef]
  );

  return {
    handleNodeDrag,
    handleNodeDragStart,
    handleNodeDragStop,
  };
};
