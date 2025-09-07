import React from "react";
import { Handle, Position } from "reactflow";
import type { NodeProps } from "reactflow";
import { useEditorStore } from "../../store/editorStore";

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
  const eventNodes = useEditorStore((s) => (s as unknown as { eventNodes?: Record<string, EventNodeStateEntry> }).eventNodes);
  const [isHovering, setIsHovering] = React.useState(false);
  const hasChild = Boolean(eventNodes?.[nodeKey]?.childNodeKey);

  const handleDisconnect = (e: React.MouseEvent) => {
    e.stopPropagation();
    const current = eventNodes?.[nodeKey];
    if (!current || !current.childNodeKey) return;
    useEditorStore.setState((state: { eventNodes: Record<string, EventNodeStateEntry> }) => ({
      ...state,
      eventNodes: {
        ...state.eventNodes,
        [nodeKey]: {
          ...state.eventNodes[nodeKey],
          childNodeKey: undefined,
        },
      },
    }));
    pushToHistory?.(`이벤트 노드 연결 해제: ${nodeKey}`);
  };

  return (
    <div
      className={`
        bg-white border-2 rounded-lg shadow-sm min-w-[200px] max-w-[300px]
        ${selected ? "border-gray-500 shadow-md" : "border-gray-300 hover:border-gray-400"}
      `}>
      {/* Header */}
      <div className={`px-3 py-2 border-b border-gray-200 rounded-t-lg bg-gray-50 text-gray-700`}>
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide">event</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-3 space-y-2">
        <div>
          <span className="text-xs text-gray-500 uppercase tracking-wide">이벤트 키</span>
          <p className="text-sm font-medium text-gray-900">{eventKey || "(없음)"}</p>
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
          ${hasChild ? (isHovering ? "!bg-red-500" : "!bg-blue-500") : isHovering ? "!bg-blue-500" : "!bg-gray-300"}
        `}
        style={{ right: "-20px" }}
        onClick={hasChild ? handleDisconnect : undefined}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      />
    </div>
  );
}
