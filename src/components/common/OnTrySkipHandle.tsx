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
  if (!visible || top === null) return null;

  return (
    <Handle
      type="source"
      position={Position.Right}
      id="onTrySkip"
      className="cursor-pointer"
      data-connected={isConnected ? "true" : "false"}
      data-disconnectable={isConnected ? "true" : "false"}
      style={{ right: "-20px", top }}
      onClick={onClick}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
    />
  );
}


