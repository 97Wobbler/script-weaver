import React, { useCallback, useState } from "react";
import type { Node } from "reactflow";
import { useEditorStore } from "../../store/editorStore";

export type ContextMenuState = {
  visible: boolean;
  x: number;
  y: number;
  targetNodeId: string | null;
};

interface UseCanvasContextMenuOptions {
  onStartSimulation?: (nodeKey: string) => void;
}

export const useCanvasContextMenu = ({ onStartSimulation }: UseCanvasContextMenuOptions) => {
  const {
    clearSelection,
    setSelectedNode,
    copySelectedNodes,
    pasteNodes,
    selectMultipleNodes,
    arrangeSelectedNodeDescendants,
  } = useEditorStore();

  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    targetNodeId: null,
  });

  const closeContextMenu = useCallback(() => {
    setContextMenu((prev) =>
      prev.visible
        ? {
            ...prev,
            visible: false,
            targetNodeId: null,
          }
        : prev
    );
  }, []);

  const handleNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: Node) => {
      event.preventDefault();
      event.stopPropagation();

      clearSelection();
      setSelectedNode(node.id);

      setContextMenu({
        visible: true,
        x: event.clientX,
        y: event.clientY,
        targetNodeId: node.id,
      });
    },
    [clearSelection, setSelectedNode]
  );

  const handleContextMenuCopy = useCallback(() => {
    if (!contextMenu.targetNodeId) return;

    clearSelection();
    setSelectedNode(contextMenu.targetNodeId);
    copySelectedNodes();
    closeContextMenu();
  }, [clearSelection, closeContextMenu, contextMenu.targetNodeId, copySelectedNodes, setSelectedNode]);

  const handleContextMenuDelete = useCallback(() => {
    if (!contextMenu.targetNodeId) {
      return;
    }

    const store = useEditorStore.getState();
    const node = store.nodes[contextMenu.targetNodeId];
    if (!node) {
      closeContextMenu();
      return;
    }

    if (node.nodeType === "scene") {
      store.deleteSceneNode(contextMenu.targetNodeId);
    } else if (node.nodeType === "event") {
      store.deleteEventNode(contextMenu.targetNodeId);
    } else if (node.nodeType === "condition-router") {
      store.deleteConditionRouterNode(contextMenu.targetNodeId);
    } else if (node.nodeType === "dialogue") {
      store.deleteNode(contextMenu.targetNodeId);
    } else if (node.nodeType === "end") {
      store.deleteEndNode(contextMenu.targetNodeId);
    }

    closeContextMenu();
  }, [closeContextMenu, contextMenu.targetNodeId]);

  const handleContextMenuStartSimulation = useCallback(() => {
    if (!contextMenu.targetNodeId) return;
    onStartSimulation?.(contextMenu.targetNodeId);
    closeContextMenu();
  }, [closeContextMenu, contextMenu.targetNodeId, onStartSimulation]);

  const handleContextMenuArrangeDescendants = useCallback(() => {
    const nodeKey = contextMenu.targetNodeId;
    if (nodeKey) {
      arrangeSelectedNodeDescendants(nodeKey, true);
    }
    closeContextMenu();
  }, [arrangeSelectedNodeDescendants, closeContextMenu, contextMenu.targetNodeId]);

  const handlePaneContextMenu = useCallback((event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    setContextMenu({
      visible: true,
      x: event.clientX,
      y: event.clientY,
      targetNodeId: null,
    });
  }, []);

  const handlePaneContextMenuPaste = useCallback(() => {
    pasteNodes();
    closeContextMenu();
  }, [closeContextMenu, pasteNodes]);

  const handlePaneContextMenuSelectAll = useCallback(() => {
    const state = useEditorStore.getState();
    const allNodeKeys = Object.keys(state.nodes);
    if (allNodeKeys.length > 0) {
      selectMultipleNodes(allNodeKeys);
      setSelectedNode(allNodeKeys[0]);
    }
    closeContextMenu();
  }, [closeContextMenu, selectMultipleNodes, setSelectedNode]);

  return {
    contextMenu,
    closeContextMenu,
    handleNodeContextMenu,
    handleContextMenuCopy,
    handleContextMenuDelete,
    handleContextMenuStartSimulation,
    handleContextMenuArrangeDescendants,
    handlePaneContextMenu,
    handlePaneContextMenuPaste,
    handlePaneContextMenuSelectAll,
  };
};
