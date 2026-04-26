import { useCallback, useEffect } from "react";
import { useEditorStore } from "../../store/editorStore";
import { collectAllDescendantNodeKeys } from "./descendants";

const isTextInputActive = () => {
  const activeElement = document.activeElement;
  return (
    activeElement &&
    (activeElement.tagName === "INPUT" ||
      activeElement.tagName === "TEXTAREA" ||
      (activeElement as HTMLElement).contentEditable === "true")
  );
};

export const useCanvasKeyboard = () => {
  const {
    selectedNodeKey,
    selectedNodeKeys,
    deleteSelectedNodes,
    setSelectedNode,
    clearSelection,
    undo,
    redo,
    canUndo,
    canRedo,
    copySelectedNodes,
    pasteNodes,
    duplicateNode,
    selectMultipleNodes,
  } = useEditorStore();

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const isInputting = isTextInputActive();
      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
      const cmdKey = isMac ? event.metaKey : event.ctrlKey;

      if (cmdKey && event.key === "z" && !event.shiftKey) {
        if (!isInputting) {
          event.preventDefault();
          if (canUndo()) {
            undo();
          }
        }
        return;
      }

      if (cmdKey && (event.key === "y" || (event.key === "z" && event.shiftKey))) {
        if (!isInputting) {
          event.preventDefault();
          if (canRedo()) {
            redo();
          }
        }
        return;
      }

      if (cmdKey && event.key === "a") {
        if (!isInputting) {
          event.preventDefault();
          const state = useEditorStore.getState();
          const allNodeKeys = Object.keys(state.nodes);
          if (allNodeKeys.length > 0) {
            selectMultipleNodes(allNodeKeys);
            setSelectedNode(allNodeKeys[0]);
          }
        }
        return;
      }

      if (event.key === "Escape") {
        if (!isInputting) {
          event.preventDefault();
          setSelectedNode(undefined);
          clearSelection();
        }
        return;
      }

      if ((event.key === "Delete" || event.key === "Backspace") && (event.ctrlKey || event.metaKey)) {
        if (!isInputting) {
          event.preventDefault();
          const safeSelectedNodeKeys =
            selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
          const targetKeys = safeSelectedNodeKeys.size > 0 ? Array.from(safeSelectedNodeKeys) : selectedNodeKey ? [selectedNodeKey] : [];
          if (targetKeys.length === 0) {
            return;
          }

          const state = useEditorStore.getState();
          const nodesMap = state.nodes || {};
          const allKeysToDelete = collectAllDescendantNodeKeys(nodesMap, targetKeys);

          if (allKeysToDelete.size === 0) {
            return;
          }

          const keysArray = Array.from(allKeysToDelete);
          const sceneKeysToDelete = keysArray.filter((key) => nodesMap[key]?.nodeType === "scene");
          const eventKeysToDelete = keysArray.filter((key) => nodesMap[key]?.nodeType === "event");
          const conditionRouterKeysToDelete = keysArray.filter((key) => nodesMap[key]?.nodeType === "condition-router");
          const endKeysToDelete = keysArray.filter((key) => nodesMap[key]?.nodeType === "end");
          const dialogueKeysToDelete = keysArray.filter((key) => nodesMap[key]?.nodeType === "dialogue");

          sceneKeysToDelete.forEach((key) => state.deleteSceneNode(key));
          eventKeysToDelete.forEach((key) => state.deleteEventNode(key));
          conditionRouterKeysToDelete.forEach((key) => state.deleteConditionRouterNode(key));
          endKeysToDelete.forEach((key) => state.deleteEndNode(key));

          if (dialogueKeysToDelete.length > 0) {
            selectMultipleNodes(dialogueKeysToDelete);
            deleteSelectedNodes();
          }

          state.showToast?.(`${allKeysToDelete.size}개 노드(후손 포함)가 삭제되었습니다`, "success");
        }
        return;
      }

      if ((event.key === "Delete" || event.key === "Backspace") && !(event.ctrlKey || event.metaKey)) {
        if (!isInputting) {
          event.preventDefault();
          const safeSelectedNodeKeys =
            selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
          const targetKeys = safeSelectedNodeKeys.size > 0 ? Array.from(safeSelectedNodeKeys) : selectedNodeKey ? [selectedNodeKey] : [];
          if (targetKeys.length === 0) {
            return;
          }

          const store = useEditorStore.getState();
          const nodesMap = store.nodes || {};
          const sceneKeysToDelete = targetKeys.filter((key) => nodesMap[key]?.nodeType === "scene");
          const eventKeysToDelete = targetKeys.filter((key) => nodesMap[key]?.nodeType === "event");
          const conditionRouterKeysToDelete = targetKeys.filter((key) => nodesMap[key]?.nodeType === "condition-router");
          const endKeysToDelete = targetKeys.filter((key) => nodesMap[key]?.nodeType === "end");
          const dialogueKeysToDelete = targetKeys.filter((key) => nodesMap[key]?.nodeType === "dialogue");

          sceneKeysToDelete.forEach((key) => store.deleteSceneNode(key));
          eventKeysToDelete.forEach((key) => store.deleteEventNode(key));
          conditionRouterKeysToDelete.forEach((key) => store.deleteConditionRouterNode(key));
          endKeysToDelete.forEach((key) => store.deleteEndNode(key));

          if (dialogueKeysToDelete.length > 0) {
            selectMultipleNodes(dialogueKeysToDelete);
            deleteSelectedNodes();
          }

          const totalDeleted =
            sceneKeysToDelete.length + eventKeysToDelete.length + conditionRouterKeysToDelete.length + endKeysToDelete.length + dialogueKeysToDelete.length;
          if (store.showToast && totalDeleted > 0) {
            store.showToast(
              `삭제됨 — 씬: ${sceneKeysToDelete.length}, 이벤트: ${eventKeysToDelete.length}, 조건: ${conditionRouterKeysToDelete.length}, 종료: ${endKeysToDelete.length}, 대화: ${dialogueKeysToDelete.length}`,
              "success"
            );
          }
        }
        return;
      }

      if (cmdKey && event.key === "c") {
        if (!isInputting) {
          event.preventDefault();
          const safeSelectedNodeKeys =
            selectedNodeKeys instanceof Set ? selectedNodeKeys : new Set(Array.isArray(selectedNodeKeys) ? selectedNodeKeys : []);
          const hasSelection = safeSelectedNodeKeys.size > 0 || selectedNodeKey;
          if (hasSelection) {
            copySelectedNodes();
          }
        }
        return;
      }

      if (cmdKey && event.key === "v") {
        if (!isInputting) {
          event.preventDefault();
          pasteNodes();
        }
        return;
      }

      if (cmdKey && event.key === "d") {
        if (!isInputting) {
          event.preventDefault();
          if (selectedNodeKey) {
            duplicateNode(selectedNodeKey);
          }
        }
      }
    },
    [
      canRedo,
      canUndo,
      clearSelection,
      copySelectedNodes,
      deleteSelectedNodes,
      duplicateNode,
      pasteNodes,
      redo,
      selectMultipleNodes,
      selectedNodeKey,
      selectedNodeKeys,
      setSelectedNode,
      undo,
    ]
  );

  useEffect(() => {
    const wrappedHandler = (event: KeyboardEvent) => {
      if ((event.key === "Delete" || event.key === "Backspace") && !event.ctrlKey && !event.metaKey) {
        const isInputting = isTextInputActive();
        if (!isInputting) {
          event.preventDefault();
          event.stopPropagation();
        }
      }
      handleKeyDown(event);
    };

    document.addEventListener("keydown", wrappedHandler, true);
    return () => {
      document.removeEventListener("keydown", wrappedHandler, true);
    };
  }, [handleKeyDown]);
};
