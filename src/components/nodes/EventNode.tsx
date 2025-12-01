import React from "react";
import { Handle, Position } from "reactflow";
import type { NodeProps } from "reactflow";
import { useEditorStore } from "../../store/editorStore";
import { BoltIcon } from "@heroicons/react/24/outline";

interface EventNodeData {
  nodeKey: string;
  eventKey: string;
  eventType?: "onEnter" | "onShow" | "onTrySkip" | "onExit";
}

interface EventNodeStateEntry {
  childNodeKey?: string;
}

export default function EventNode({ data, selected }: NodeProps<EventNodeData>) {
  const { eventKey, nodeKey } = data;
  const pushToHistory = useEditorStore((s) => s.pushToHistory);
  const nodes = useEditorStore((s) => s.nodes);
  const canCreateNewNode = useEditorStore((s) => s.canCreateNewNode);
  const createTextNode = useEditorStore((s) => s.createTextNode);
  const setSelectedNode = useEditorStore((s) => s.setSelectedNode);
  const arrangeSelectedNodeDescendants = useEditorStore((s) => s.arrangeSelectedNodeDescendants);
  const updateNodeVisibility = useEditorStore((s) => s.updateNodeVisibility);
  const showToast = useEditorStore((s) => s.showToast);
  const [isHovering, setIsHovering] = React.useState(false);
  
  // v3.0: nodes에서 이벤트 노드 정보 가져오기
  const eventNode = nodes[nodeKey] as import('../../types/dialogue').EventNodeWrapper | undefined;
  const hasChild = Boolean(eventNode?.childNodeKey);

  const handleDisconnect = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!eventNode || !eventNode.childNodeKey) return;
    
    // v3.0: nodes와 eventNodes 모두 업데이트
    useEditorStore.setState((state) => ({
      nodes: {
        ...state.nodes,
        [nodeKey]: {
          ...eventNode,
          childNodeKey: undefined,
        },
      },
      // 레거시 eventNodes도 동기화 (하위 호환성)
      eventNodes: {
        ...state.eventNodes,
        [nodeKey]: {
          ...state.eventNodes[nodeKey],
          childNodeKey: undefined,
        },
      },
    } as any));
    pushToHistory?.(`이벤트 노드 연결 해제: ${nodeKey}`);
  };

  const handleCreateChild = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasChild) return;
    if (!canCreateNewNode()) {
      showToast?.(`노드 개수가 최대 100개 제한에 도달했습니다.`, "warning");
      return;
    }
    try {
      const newNodeKey = createTextNode("", "");
      if (!newNodeKey) return;
      // 레이아웃 전 숨김으로 깜빡임 최소화
      updateNodeVisibility(newNodeKey, true);
      // 이벤트 노드 → 새 텍스트 노드 연결 (Canvas의 로직과 동일한 상태 업데이트)
      const currentEventNode = nodes[nodeKey] as import('../../types/dialogue').EventNodeWrapper | undefined;
      if (!currentEventNode) return;
      
      useEditorStore.setState((s) => ({
        ...s,
        nodes: {
          ...s.nodes,
          [nodeKey]: {
            ...currentEventNode,
            childNodeKey: newNodeKey,
          },
        },
        // 레거시 eventNodes도 동기화 (하위 호환성)
        eventNodes: {
          ...s.eventNodes,
          [nodeKey]: {
            ...s.eventNodes[nodeKey],
            childNodeKey: newNodeKey,
          },
        },
      }));
      // 후손 정렬로 우측에 배치
      await arrangeSelectedNodeDescendants(nodeKey, true);
      updateNodeVisibility(newNodeKey, false);
      setSelectedNode(newNodeKey);
      pushToHistory?.(`이벤트 노드 연결: ${nodeKey} → ${newNodeKey}`);
    } catch (error) {
      console.error("이벤트 노드 자식 생성 중 오류:", error);
      showToast?.("노드 생성 중 오류가 발생했습니다.", "warning");
    }
  };

  return (
    <div
      className={`
        sw-node-card min-w-[200px] max-w-[300px]
        ${selected ? "sw-node-card--selected" : ""}
      `}>
      {/* Header */}
      <div className="sw-node-card__header sw-node-card__header--event">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <BoltIcon className="w-3.5 h-3.5" />
            <span className="text-xs font-medium">이벤트</span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-3 space-y-2">
        <div>
          <span className="text-xs text-gray-500 uppercase tracking-wide">이벤트 키</span>
          <p className="text-sm font-medium text-gray-900 sw-select-text">{eventKey || "(없음)"}</p>
        </div>
      </div>

      {/* Connection handles */}
      <Handle type="target" position={Position.Left} className="!w-4 !h-4 !bg-gray-400 !border-2 !border-white" style={{ left: "-20px" }} />
      <Handle
        type="source"
        position={Position.Right}
        id="event-output"
        className={`
          !w-4 !h-4 !border-2 !border-white !cursor-pointer
          ${hasChild ? (isHovering ? "!bg-red-500" : "!bg-gray-600") : isHovering ? "!bg-gray-600" : "!bg-gray-400"}
        `}
        style={{ right: "-20px" }}
        onClick={hasChild ? handleDisconnect : handleCreateChild}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      />
    </div>
  );
}
