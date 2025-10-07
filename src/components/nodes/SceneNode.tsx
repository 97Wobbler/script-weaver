import React, { useState } from "react";
import { Handle, Position } from "reactflow";
import type { NodeProps } from "reactflow";
import { useEditorStore } from "../../store/editorStore";

interface SceneNodeData {
  sceneKey: string;
  description: string;
  startNodeKey?: string;
  nodeKey: string;
}

export default function SceneNode({ data, selected }: NodeProps<SceneNodeData>) {
  const { sceneKey, description, startNodeKey, nodeKey } = data;
  const canCreateNewNode = useEditorStore((s) => s.canCreateNewNode);
  const showToast = useEditorStore((s) => s.showToast);
  const disconnectSceneFromDialogue = useEditorStore((s) => s.disconnectSceneFromDialogue);
  const createTextNode = useEditorStore((s) => s.createTextNode);
  const connectSceneToDialogue = useEditorStore((s) => s.connectSceneToDialogue);
  const setSelectedNode = useEditorStore((s) => s.setSelectedNode);
  const arrangeSelectedNodeDescendants = useEditorStore((s) => s.arrangeSelectedNodeDescendants);
  const updateNodeVisibility = useEditorStore((s) => s.updateNodeVisibility);
  const [isHovering, setIsHovering] = useState(false);

  const handleDisconnect = (e: React.MouseEvent) => {
    e.stopPropagation();
    disconnectSceneFromDialogue(nodeKey);
  };

  const handleCreateTextNode = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (startNodeKey) return;
    if (!canCreateNewNode()) {
      showToast?.(`노드 개수가 최대 100개 제한에 도달했습니다.`, "warning");
      return;
    }
    try {
      // 씬 노드에서는 전용 자동 연결 로직이 없으므로 직접 생성 후 연결 + 레이아웃 수행
      const newNodeKey = createTextNode("", "");
      if (!newNodeKey) return;
      // 레이아웃 전 잠시 숨김 처리로 깜빡임 최소화
      updateNodeVisibility(newNodeKey, true);
      connectSceneToDialogue(nodeKey, newNodeKey);
      // 씬 노드는 자식 정렬 대신 후손 정렬을 사용해 우측에 배치
      await arrangeSelectedNodeDescendants(nodeKey, true);
      updateNodeVisibility(newNodeKey, false);
      setSelectedNode(newNodeKey);
    } catch (error) {
      console.error("노드 생성 중 오류:", error);
      showToast?.("노드 생성 중 오류가 발생했습니다.", "warning");
    }
  };

  return (
    <div
      className={`
      bg-white border-2 rounded-lg shadow-sm min-w-[200px] max-w-[300px]
      ${selected ? "border-orange-500 shadow-md" : "border-gray-300 hover:border-gray-400"}
    `}>
      {/* Header */}
      <div className="bg-orange-50 px-3 py-2 border-b border-gray-200 rounded-t-lg">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-orange-700">씬 노드</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-3 space-y-2">
        {/* Scene Key */}
        <div>
          <span className="text-xs text-gray-500 uppercase tracking-wide">씬 키</span>
          <p className="text-sm font-medium text-gray-900">{sceneKey || "(없음)"}</p>
        </div>

        {/* Description */}
        <div>
          <span className="text-xs text-gray-500 uppercase tracking-wide">설명</span>
          <p className="text-sm text-gray-700 leading-relaxed line-clamp-3 whitespace-pre-wrap">{description || "(설명 없음)"}</p>
        </div>
      </div>

      {/* Connection handles */}
      {/* 씬 노드는 들어오는 엣지가 없음 (루트 노드) */}
      
      {/* Source Handle - 우측에 위치 */}
      <Handle
        type="source"
        position={Position.Right}
        id="scene-output"
        className={`
          !w-4 !h-4 !border-2 !border-white !cursor-pointer
          ${startNodeKey ? (isHovering ? "!bg-red-500" : "!bg-orange-500") : isHovering ? "!bg-orange-500" : "!bg-gray-300"}
        `}
        style={{ right: "-20px" }}
        onClick={startNodeKey ? handleDisconnect : handleCreateTextNode}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      />
    </div>
  );
}
