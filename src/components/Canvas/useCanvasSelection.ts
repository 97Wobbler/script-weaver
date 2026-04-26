import React, { useCallback, useRef } from "react";
import type { Node } from "reactflow";
import { useEditorStore } from "../../store/editorStore";

export const useCanvasSelection = (closeContextMenu: () => void) => {
  const {
    selectedNodeKeys,
    setSelectedNode,
    toggleNodeSelection,
    clearSelection,
    selectMultipleNodes,
  } = useEditorStore();

  const isInternalSelectionChangeRef = useRef(false);

  const resetInternalSelectionChange = () => {
    setTimeout(() => {
      isInternalSelectionChangeRef.current = false;
    }, 0);
  };

  const handleNodeClick = useCallback(
    (event: React.MouseEvent, node: Node) => {
      isInternalSelectionChangeRef.current = true;

      if (event.ctrlKey || event.metaKey) {
        toggleNodeSelection(node.id);
      } else {
        clearSelection();
        setSelectedNode(node.id);
      }

      resetInternalSelectionChange();
    },
    [clearSelection, setSelectedNode, toggleNodeSelection]
  );

  const handlePaneClick = useCallback(() => {
    isInternalSelectionChangeRef.current = true;

    setSelectedNode(undefined);
    clearSelection();
    closeContextMenu();

    resetInternalSelectionChange();
  }, [clearSelection, closeContextMenu, setSelectedNode]);

  const handleSelectionChange = useCallback(
    (params: { nodes: Node[] }) => {
      if (isInternalSelectionChangeRef.current) {
        return;
      }

      const safeSelectedNodeKeys =
        selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
      const newSelectedKeys = new Set(params.nodes.map((node) => node.id));

      const hasChanged =
        newSelectedKeys.size !== safeSelectedNodeKeys.size ||
        Array.from(newSelectedKeys).some((key) => !safeSelectedNodeKeys.has(key)) ||
        Array.from(safeSelectedNodeKeys).some((key) => !newSelectedKeys.has(key));

      if (!hasChanged) {
        return;
      }

      isInternalSelectionChangeRef.current = true;

      if (newSelectedKeys.size > 0) {
        selectMultipleNodes(Array.from(newSelectedKeys));
      } else {
        clearSelection();
      }

      resetInternalSelectionChange();
    },
    [clearSelection, selectMultipleNodes, selectedNodeKeys]
  );

  return {
    isInternalSelectionChangeRef,
    handleNodeClick,
    handlePaneClick,
    handleSelectionChange,
  };
};
