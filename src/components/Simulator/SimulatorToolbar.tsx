/**
 * STORY-002: 시뮬레이터 툴바
 * 
 * 플레이 모드 상단에 표시되는 툴바입니다.
 */

import React from "react";

interface SimulatorToolbarProps {
  currentNodeKey: string | null;
  onClose: () => void;
}

export default function SimulatorToolbar({ currentNodeKey, onClose }: SimulatorToolbarProps) {
  return (
    <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between z-50">
      <div className="flex items-center space-x-4">
        <h2 className="text-lg font-semibold text-gray-900">시뮬레이션 모드</h2>
        {currentNodeKey && (
          <span className="text-sm text-gray-600">
            현재 노드: <span className="font-mono">{currentNodeKey}</span>
          </span>
        )}
      </div>
      <button
        onClick={onClose}
        className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white font-medium rounded-md transition-colors">
        시뮬레이션 종료
      </button>
    </div>
  );
}

