import React from "react";

interface EventChipProps {
  chipId: string;
  eventKey: string;
  isSelected?: boolean;
  onSelect?: (chipId: string) => void;
  onEdit?: (chipId: string) => void;
  onDragStart?: (e: React.DragEvent, chipId: string) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  sourceNodeKey?: string;
  sourceOnShowIndex?: number;
  className?: string;
}

export default function EventChip({
  chipId,
  eventKey,
  isSelected = false,
  onSelect,
  onEdit,
  onDragStart,
  onDragEnd,
  sourceNodeKey,
  sourceOnShowIndex,
  className = "",
}: EventChipProps) {
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect?.(chipId);
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onEdit?.(chipId);
  };

  // React Flow 노드 드래그/팬과의 충돌 방지: 버블만 차단 (기본 dragstart는 유지)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
  };

   const handleDragStart = (e: React.DragEvent) => {
    // 노드 드래그로 전파되지 않도록 방지
    e.stopPropagation();
    e.dataTransfer.setData("text/plain", chipId);
    e.dataTransfer.setData("application/json", JSON.stringify({
      type: "event-chip",
      chipId,
      eventKey,
      sourceNodeKey:
        sourceNodeKey ||
        (e.target as HTMLElement).closest('[data-node-key]')?.getAttribute('data-node-key') ||
        undefined,
      sourceOnShowIndex,
    }));
    e.dataTransfer.effectAllowed = "move";
    onDragStart?.(e, chipId);
  };
  
  const handleDragEndInternal = (e: React.DragEvent) => {
    onDragEnd?.(e);
  };

  return (
    <div
      className={`
        inline-flex items-center px-3 py-1 rounded-full
        bg-gray-100 border border-gray-300 text-gray-700
        cursor-pointer select-none
        hover:bg-gray-200 hover:border-gray-400
        transition-colors duration-150
        min-w-[60px] max-w-[80%]
        nodrag nowheel nopan
        ${isSelected ? "ring-2 ring-blue-500 bg-blue-50" : ""}
        ${className}
      `}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onPointerDown={handlePointerDown}
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEndInternal}
      title={`이벤트 칩: ${eventKey}`}
    >
      <span className="text-xs font-medium truncate">
        {eventKey || "(이벤트 키 없음)"}
      </span>
    </div>
  );
}
