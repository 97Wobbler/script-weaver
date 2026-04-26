import type { EventNodeWrapper } from "../../types/dialogue";

interface EventPanelProps {
  node: EventNodeWrapper;
  onUpdate: (nodeKey: string, eventKey: string, description?: string) => void;
}

export default function EventPanel({ node, onUpdate }: EventPanelProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">이벤트 노드</h3>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">이벤트 키 (Event Key)</label>
        <input
          type="text"
          value={node.event.eventKey}
          onChange={(event) => onUpdate(node.nodeKey, event.target.value, node.event.description)}
          placeholder="이벤트 키를 입력하세요"
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">이벤트 설명</label>
        <textarea
          value={node.event.description || ""}
          onChange={(event) => onUpdate(node.nodeKey, node.event.eventKey, event.target.value)}
          placeholder="기획자용 이벤트 설명 (주석)"
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
        />
        <p className="mt-1 text-xs text-gray-500">
          이벤트 타입(onEnter/onShow/onTrySkip/onExit)은 노드 연결에 따라 자동 결정됩니다.
        </p>
      </div>
    </div>
  );
}
