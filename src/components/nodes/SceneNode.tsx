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

interface EditorSceneActions {
  createAndConnectTextNode: (sceneNodeKey: string, type: "text") => Promise<void>;
  canCreateNewNode: () => boolean;
  showToast?: (message: string, type: "success" | "info" | "warning") => void;
  disconnectSceneFromDialogue: (sceneNodeKey: string) => void;
}

export default function SceneNode({ data, selected }: NodeProps<SceneNodeData>) {
  const { sceneKey, description, startNodeKey, nodeKey } = data;
  const createAndConnectTextNode = useEditorStore((s) => (s as unknown as EditorSceneActions).createAndConnectTextNode);
  const canCreateNewNode = useEditorStore((s) => (s as unknown as EditorSceneActions).canCreateNewNode);
  const showToast = useEditorStore((s) => (s as unknown as EditorSceneActions).showToast);
  const disconnectSceneFromDialogue = useEditorStore((s) => (s as unknown as EditorSceneActions).disconnectSceneFromDialogue);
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
      await createAndConnectTextNode(nodeKey, "text");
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
