import type { PanelFrameProps } from "./types";
import PanelFrame from "./PanelFrame";

export default function EmptyPanel(props: PanelFrameProps) {
  return (
    <PanelFrame {...props} scroll={false}>
      <div className="h-full flex items-center justify-center">
        <div className="text-center text-gray-500">
          <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p className="text-sm">노드를 선택하면<br />속성을 편집할 수 있습니다</p>
        </div>
      </div>
    </PanelFrame>
  );
}
