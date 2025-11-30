/**
 * STORY-002: dialogue.html iframe 래퍼
 */

import React, { forwardRef } from "react";

interface DialogueIframeProps {
  // 추가 props가 필요하면 여기에 추가
}

const DialogueIframe = forwardRef<HTMLIFrameElement, DialogueIframeProps>((props, ref) => {
  const [isLoaded, setIsLoaded] = React.useState(false);

  return (
    <iframe
      ref={ref}
      src="/script-weaver/widgets/dialogue.html"
      className="w-full h-full border-0"
      style={{ zIndex: 1000 }}
      title="Dialogue Simulator"
      onLoad={() => {
        console.log("[시뮬레이션] dialogue.html 로드 완료");
        setIsLoaded(true);
      }}
      onError={(e) => {
        console.error("[시뮬레이션] dialogue.html 로드 실패:", e);
      }}
    />
  );
});

DialogueIframe.displayName = "DialogueIframe";

export default DialogueIframe;

