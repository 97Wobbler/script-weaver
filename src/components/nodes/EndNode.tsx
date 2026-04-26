import { Handle, Position, type NodeProps } from "reactflow";
import { StopCircleIcon } from "@heroicons/react/24/outline";

interface EndNodeData {
  nodeKey: string;
  label?: string;
  description?: string;
}

export default function EndNode({ data, selected }: NodeProps<EndNodeData>) {
  return (
    <div
      data-node-key={data.nodeKey}
      className={`
        sw-node-card min-w-[180px] max-w-[260px]
        ${selected ? "sw-node-card--selected" : ""}
      `}
    >
      <div className="sw-node-card__header bg-rose-50 text-rose-900 border-b border-rose-100">
        <div className="flex items-center gap-1.5">
          <StopCircleIcon className="w-3.5 h-3.5" />
          <span className="text-xs font-medium">종료</span>
        </div>
      </div>

      <div className="p-3 space-y-2">
        <div>
          <span className="text-xs text-gray-500 uppercase tracking-wide">라벨</span>
          <p className="text-sm font-medium text-gray-900 sw-select-text">{data.label || "End"}</p>
        </div>
        {data.description && (
          <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-wrap sw-select-text">{data.description}</p>
        )}
      </div>

      <Handle type="target" position={Position.Left} style={{ left: "-20px" }} />
    </div>
  );
}
