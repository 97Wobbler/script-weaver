/**
 * STORY-002: 이벤트 스낵바 컴포넌트
 * 
 * onEnter/onExit/onTrySkip 이벤트를 표시하고 확인 버튼을 제공합니다.
 */

import React from "react";

interface EventSnackbarProps {
  eventType: "onEnter" | "onExit" | "onTrySkip" | "onSubmit";
  eventKey: string;
  onConfirm: () => void;
}

export default function EventSnackbar({ eventType, eventKey, onConfirm }: EventSnackbarProps) {
  const getEventLabel = () => {
    switch (eventType) {
      case "onEnter":
        return "onEnter 이벤트";
      case "onExit":
        return "onExit 이벤트";
      case "onTrySkip":
        return "onTrySkip 이벤트";
      case "onSubmit":
        return "onSubmit 이벤트";
    }
  };

  const getButtonLabel = () => {
    switch (eventType) {
      case "onEnter":
        return "다음";
      case "onExit":
        return "종료";
      case "onTrySkip":
        return "확인";
      case "onSubmit":
        return "확인";
    }
  };

  return (
    <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50">
      <div className="bg-gray-800 text-white px-6 py-4 rounded-lg shadow-xl flex items-center space-x-4 min-w-[300px]">
        <div className="flex-1">
          <div className="text-sm font-medium text-gray-300">{getEventLabel()}</div>
          <div className="text-lg font-semibold mt-1">{eventKey}</div>
        </div>
        <button
          onClick={onConfirm}
          className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white font-medium rounded-md transition-colors">
          {getButtonLabel()}
        </button>
      </div>
    </div>
  );
}

