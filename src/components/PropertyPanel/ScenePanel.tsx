import type { SceneNodeWrapper } from "../../types/dialogue";

interface ScenePanelProps {
  node: SceneNodeWrapper;
  onUpdate: (nodeKey: string, sceneKey: string, description: string) => void;
}

export default function ScenePanel({ node, onUpdate }: ScenePanelProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">씬 노드</h3>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">씬 이름 (Scene Key)</label>
        <input
          type="text"
          value={node.scene.key}
          onChange={(event) => onUpdate(node.nodeKey, event.target.value, node.scene.description || "")}
          placeholder="씬 이름을 입력하세요"
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">씬 설명</label>
        <textarea
          value={node.scene.description || ""}
          onChange={(event) => onUpdate(node.nodeKey, node.scene.key, event.target.value)}
          placeholder="씬 설명을 입력하세요"
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
        />
      </div>
    </div>
  );
}
