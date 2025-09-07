import React from "react";
import { Handle, Position } from "reactflow";

interface OnTrySkipHandleProps {
  visible: boolean;
  top: number | null;
  isConnected: boolean;
  onClick: (e: React.MouseEvent) => void;
  onHoverChange?: (hover: boolean) => void;
}

export default function OnTrySkipHandle({ visible, top, isConnected, onClick, onHoverChange }: OnTrySkipHandleProps) {
  const [hover, setHover] = React.useState(false);

  if (!visible || top === null) return null;

  return (
    <Handle
      type="source"
      position={Position.Right}
      id="onTrySkip"
      className={`
        !w-4 !h-4 !border-2 !border-white !cursor-pointer
        ${isConnected ? (hover ? "!bg-red-500" : "!bg-yellow-400") : hover ? "!bg-yellow-400" : "!bg-gray-300"}
      `}
      style={{ right: "-20px", top }}
      onClick={onClick}
      onMouseEnter={() => { setHover(true); onHoverChange?.(true); }}
      onMouseLeave={() => { setHover(false); onHoverChange?.(false); }}
    />
  );
}


