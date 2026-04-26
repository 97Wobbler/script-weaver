import React, { useMemo, useCallback, useRef } from "react";
import { ReactFlow, Background, Controls, MiniMap, useNodesState, useEdgesState, BackgroundVariant, type Node, type NodeChange } from "reactflow";
import "reactflow/dist/style.css";
import TextNode from "./nodes/TextNode";
import ChoiceNode from "./nodes/ChoiceNode";
import InputNode from "./nodes/InputNode";
import ConditionRouterNode from "./nodes/ConditionRouterNode";
import SceneNode from "./nodes/SceneNode";
import EventNode from "./nodes/EventNode";
import EndNode from "./nodes/EndNode";
import { useEditorStore } from "../store/editorStore";
import { convertEventChipToNode } from "../utils/dragDrop";
import { buildCanvasGraph } from "./Canvas/nodeAdapters";
import { useCanvasConnections } from "./Canvas/useCanvasConnections";
import { useCanvasContextMenu } from "./Canvas/useCanvasContextMenu";
import { useCanvasDrag } from "./Canvas/useCanvasDrag";
import { useCanvasKeyboard } from "./Canvas/useCanvasKeyboard";
import { useCanvasSelection } from "./Canvas/useCanvasSelection";
import {
  DocumentDuplicateIcon,
  TrashIcon,
  ClipboardIcon,
  Squares2X2Icon,
  ArrowsPointingOutIcon,
  PlayIcon,
} from "@heroicons/react/24/outline";

// React Flow nodeTypes는 컴포넌트 외부에서 정의하여 재생성 방지
const nodeTypes = {
  textNode: TextNode,
  choiceNode: ChoiceNode,
  inputNode: InputNode,
  conditionRouterNode: ConditionRouterNode,
  sceneNode: SceneNode,
  eventNode: EventNode,
  endNode: EndNode,
};

interface CanvasProps {
  onStartSimulation?: (nodeKey: string) => void;
}

export default function Canvas({ onStartSimulation }: CanvasProps = {}) {
  const {
    nodes: storeNodes,
    moveNode,
    selectedNodeKey,
    selectedNodeKeys,
    arrangeSelectedNodeDescendants,
  } = useEditorStore();

  const canvasRef = useRef<HTMLDivElement>(null);
  const {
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
  } = useCanvasContextMenu({ onStartSimulation });
  const { handleNodeClick, handlePaneClick, handleSelectionChange, isInternalSelectionChangeRef } =
    useCanvasSelection(closeContextMenu);
  useCanvasKeyboard();
  const handleConnect = useCanvasConnections();

  const { nodes: reactFlowNodes, edges: reactFlowEdges } = useMemo(
    () => buildCanvasGraph(storeNodes, selectedNodeKey, selectedNodeKeys),
    [storeNodes, selectedNodeKey, selectedNodeKeys]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(reactFlowNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(reactFlowEdges);

  // 노드 변경 핸들러 (위치 이동 시 스토어 업데이트)
  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      // 드래그 중인 노드 변경은 무시 (무한 루프 방지)
      const nonDraggingChanges = changes.filter(change => {
        if (change.type === "position") {
          return !change.dragging;
        }
        return true;
      });

      nonDraggingChanges.forEach((change) => {
        if (change.type === "position" && change.position) {
          moveNode(change.id, change.position);
        }
        // select 이벤트는 onNodeClick에서 처리하도록 제거
      });

      onNodesChange(changes);
    },
    [moveNode, onNodesChange]
  );

  // React Flow nodes와 edges를 실시간으로 동기화
  React.useEffect(() => {
    setNodes(reactFlowNodes);
  }, [reactFlowNodes, setNodes]);

  React.useEffect(() => {
    setEdges(reactFlowEdges);
  }, [reactFlowEdges, setEdges]);

  const { handleNodeDrag, handleNodeDragStart, handleNodeDragStop } = useCanvasDrag({
    nodes,
    selectedNodeKeys,
    selectionChangeSuppressedRef: isInternalSelectionChangeRef,
    setNodes,
  });

  // Canvas focus 관리
  const handleCanvasMouseDown = () => {
    if (canvasRef.current) {
      canvasRef.current.focus();
    }
  };

  // React Flow의 노드 더블클릭 핸들러
  const handleNodeDoubleClick = useCallback(
    async (_event: React.MouseEvent, node: Node) => {
      if (!node?.id) return;
      await arrangeSelectedNodeDescendants(node.id);
      const { showToast } = useEditorStore.getState();
      showToast?.(`후손 노드 자동 정렬 완료`, "success");
    },
    [arrangeSelectedNodeDescendants]
  );

  // 드롭 이벤트 핸들러
  const handleDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    
    try {
      const raw = event.dataTransfer.getData("application/json");
      if (!raw) {
        return;
      }
      const data = JSON.parse(raw);
      
      if (data.type === "event-chip") {
        convertEventChipToNode(data);
      }
    } catch (error) {
      console.error("드롭 처리 중 오류:", error);
    }
  }, []);

  // 드래그 오버 이벤트 핸들러
  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  return (
    <div
      ref={canvasRef}
      className="h-full w-full outline-none relative"
      tabIndex={0}
      onMouseDown={handleCanvasMouseDown}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onClick={() => {
        // 캔버스 클릭 시 컨텍스트 메뉴 닫기 (노드 클릭 등은 각각의 핸들러에서 처리)
        if (contextMenu.visible) {
          closeContextMenu();
        }
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        onNodeDoubleClick={handleNodeDoubleClick}
        onNodeDrag={handleNodeDrag}
        onNodeDragStart={handleNodeDragStart}
        onNodeDragStop={handleNodeDragStop}
        onPaneClick={handlePaneClick}
        onSelectionChange={handleSelectionChange}
        selectionOnDrag={false}
        onConnect={handleConnect}
        onNodeContextMenu={handleNodeContextMenu}
        onPaneContextMenu={handlePaneContextMenu}
        onMove={(event, viewport) => {
          const rect = canvasRef.current?.getBoundingClientRect();
          const width = rect?.width ?? 0;
          const height = rect?.height ?? 0;
          const { setViewport } = useEditorStore.getState();
          setViewport?.({
            x: viewport.x,
            y: viewport.y,
            zoom: viewport.zoom,
            width,
            height,
          });
        }}
        onInit={(instance) => {
          const rect = canvasRef.current?.getBoundingClientRect();
          const width = rect?.width ?? 0;
          const height = rect?.height ?? 0;
          const vp = instance.getViewport();
          const { setViewport } = useEditorStore.getState();
          setViewport?.({ x: vp.x, y: vp.y, zoom: vp.zoom, width, height });
        }}
        proOptions={{ hideAttribution: true }}
        multiSelectionKeyCode={null}
        nodeTypes={nodeTypes}
        fitView
        className="bg-gray-50"
        defaultViewport={{ x: 0, y: 0, zoom: 1 }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#d1d5db"/>
        <Controls />
        <MiniMap
          nodeColor={(node) => {
            switch (node.type) {
              case "textNode":
                return "#e3f2fd";
              case "choiceNode":
                return "#e8f5e8";
              case "endNode":
                return "#ffe4e6";
              default:
                return "#f5f5f5";
            }
          }}
          className="bg-white border border-gray-200 rounded-lg"
        />
      </ReactFlow>

      {/* 노드 컨텍스트 메뉴 */}
      {contextMenu.visible && contextMenu.targetNodeId && (
        <div
          className="fixed z-50 bg-white border border-gray-200 rounded-lg shadow-lg text-sm py-1 min-w-[160px]"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100"
            onClick={handleContextMenuCopy}
          >
            <DocumentDuplicateIcon className="w-4 h-4 text-gray-500" />
            복사
          </button>
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100 text-red-600"
            onClick={handleContextMenuDelete}
          >
            <TrashIcon className="w-4 h-4" />
            삭제
          </button>
          <div className="border-t border-gray-100 my-1" />
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100"
            onClick={handleContextMenuStartSimulation}
          >
            <PlayIcon className="w-4 h-4 text-gray-500" />
            여기부터 시뮬레이션 시작
          </button>
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100"
            onClick={handleContextMenuArrangeDescendants}
          >
            <ArrowsPointingOutIcon className="w-4 h-4 text-gray-500" />
            후손 정렬
          </button>
        </div>
      )}

      {/* 배경 컨텍스트 메뉴 */}
      {contextMenu.visible && !contextMenu.targetNodeId && (
        <div
          className="fixed z-50 bg-white border border-gray-200 rounded-lg shadow-lg text-sm py-1 min-w-[140px]"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100"
            onClick={handlePaneContextMenuPaste}
          >
            <ClipboardIcon className="w-4 h-4 text-gray-500" />
            붙여넣기
          </button>
          <button
            type="button"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-left hover:bg-gray-100"
            onClick={handlePaneContextMenuSelectAll}
          >
            <Squares2X2Icon className="w-4 h-4 text-gray-500" />
            전체 선택
          </button>
        </div>
      )}
    </div>
  );
}
