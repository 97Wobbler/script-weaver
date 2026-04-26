import type { PanelFrameProps } from "./types";
import PanelFrame from "./PanelFrame";

export default function UnsupportedPanel(props: PanelFrameProps) {
  return (
    <PanelFrame {...props} scroll={false}>
      <div className="h-full flex items-center justify-center">
        <div className="text-center text-gray-500">
          <p className="text-sm">이 노드 타입은<br />PropertyPanel에서 지원하지 않습니다</p>
        </div>
      </div>
    </PanelFrame>
  );
}
