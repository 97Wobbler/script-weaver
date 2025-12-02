/**
 * STORY-002: 조건 선택 UI 컴포넌트
 * 
 * ConditionRouterNode에서 조건을 선택하는 UI를 제공합니다.
 * EventSnackbar와 유사한 스타일로 통일성을 유지합니다.
 */

import React from "react";

interface ConditionOption {
  key: string;
  description: string;
  nextTarget: import("../../types/dialogue").DialogueTarget;
}

interface ConditionSelectorProps {
  conditionOptions: ConditionOption[];
  hasDefaultTarget: boolean;
  onSelect: (selectedIndex: number) => void;
  onCancel?: () => void;
}

export default function ConditionSelector({
  conditionOptions,
  hasDefaultTarget,
  onSelect,
  onCancel,
}: ConditionSelectorProps) {
  return (
    <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50">
      <div className="bg-gray-800 text-white px-6 py-4 rounded-lg shadow-xl min-w-[400px] max-w-[600px]">
        <div className="mb-4">
          <div className="text-sm font-medium text-gray-300 mb-2">조건 선택 (시뮬레이션)</div>
          <div className="text-xs text-gray-400">
            실제 게임에서는 개발자가 구현한 로직으로 판별합니다.
          </div>
        </div>
        
        <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
          {conditionOptions.map((option, index) => (
            <button
              key={option.key}
              onClick={() => onSelect(index)}
              className="w-full text-left px-4 py-3 bg-gray-700 hover:bg-gray-600 rounded-md transition-colors flex items-start space-x-3"
            >
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-sm font-semibold">
                {index + 1}
              </span>
              <div className="flex-1">
                <div className="text-sm text-gray-300">
                  {option.description || `조건 ${index + 1}`}
                </div>
              </div>
            </button>
          ))}
          
          {hasDefaultTarget && (
            <button
              onClick={() => onSelect(conditionOptions.length)}
              className="w-full text-left px-4 py-3 bg-gray-700 hover:bg-gray-600 rounded-md transition-colors flex items-start space-x-3"
            >
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-gray-500 flex items-center justify-center text-sm font-semibold">
                {conditionOptions.length + 1}
              </span>
              <div className="flex-1">
                <div className="text-sm text-gray-300">
                  기본 연결 (모든 조건 불일치)
                </div>
              </div>
            </button>
          )}
        </div>
        
        {onCancel && (
          <div className="flex justify-end">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-sm text-gray-300 hover:text-white transition-colors"
            >
              취소
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
