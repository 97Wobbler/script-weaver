import type { EndNodeWrapper } from "../../types/dialogue";

interface EndPanelProps {
  node: EndNodeWrapper;
  onUpdate: (nodeKey: string, label: string, description?: string) => void;
}

export default function EndPanel({ node, onUpdate }: EndPanelProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">종료 노드</h3>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">라벨</label>
        <input
          type="text"
          value={node.end.label || ""}
          onChange={(event) => onUpdate(node.nodeKey, event.target.value, node.end.description)}
          placeholder="End"
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
        <textarea
          value={node.end.description || ""}
          onChange={(event) => onUpdate(node.nodeKey, node.end.label || "End", event.target.value)}
          placeholder="이 종료 지점의 의미를 입력하세요"
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
        />
      </div>
    </div>
  );
}
