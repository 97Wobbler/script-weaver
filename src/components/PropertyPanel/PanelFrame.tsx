import type React from "react";
import type { PanelFrameProps } from "./types";

interface Props extends PanelFrameProps {
  children: React.ReactNode;
  className?: string;
  scroll?: boolean;
}

export default function PanelFrame({
  panelRef,
  panelWidth,
  onResizeStart,
  children,
  className = "flex flex-col relative",
  scroll = true,
}: Props) {
  return (
    <aside
      ref={panelRef}
      className={className}
      style={{
        width: `${panelWidth}px`,
        backgroundColor: "var(--sw-color-panel)",
        borderLeft: "1px solid var(--sw-color-border-subtle)",
      }}
    >
      <div
        className="absolute left-0 top-0 bottom-0 w-1 cursor-ew-resize hover:bg-blue-200 transition-colors z-10"
        onMouseDown={onResizeStart}
      />
      <div className={scroll ? "flex-1 overflow-y-auto p-4 min-h-0" : "flex-1 p-4"}>
        {children}
      </div>
    </aside>
  );
}
