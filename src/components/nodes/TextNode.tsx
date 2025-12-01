import React, { useLayoutEffect, useRef, useState } from "react";
import { Handle, Position } from "reactflow";
import type { NodeProps } from "reactflow";
import type { TextDialogue } from "../../types/dialogue";
import { useEditorStore } from "../../store/editorStore";
import OnShowChipSection from "../common/OnShowChipSection";
import OnTrySkipHandle from "../common/OnTrySkipHandle";
import { useSkippable } from "../../hooks/useSkippable";
import { ChatBubbleLeftIcon } from "@heroicons/react/24/outline";

interface TextNodeData {
	dialogue: TextDialogue;
	nodeKey: string;
}

export default function TextNode({ data, selected }: NodeProps<TextNodeData>) {
	const { dialogue, nodeKey } = data;
	// 필요한 액션은 getState로 직접 접근하여 린트 경고를 줄임
	const { toggleSkippable, clearOnTrySkipTarget } = useSkippable();
	const [isHovering, setIsHovering] = useState(false);
	// 외부에서 소비하지 않는 hover 상태는 제거
	const trySkipRef = useRef<HTMLDivElement | null>(null);
	const containerRef = useRef<HTMLDivElement | null>(null);
	const [trySkipHandleTop, setTrySkipHandleTop] = useState<number | null>(null);

	useLayoutEffect(() => {
		const recalc = () => {
			if (!dialogue.isSkippable) {
				setTrySkipHandleTop(null);
				return;
			}
			const container = containerRef.current as HTMLElement | null;
			const row = trySkipRef.current as HTMLElement | null;
			if (container && row) {
				const middle = row.offsetTop + row.offsetHeight / 2;
				setTrySkipHandleTop(middle);
			}
		};
		recalc();

		// 크기 변화에 반응
		const ro = new ResizeObserver(recalc);
		if (containerRef.current) ro.observe(containerRef.current);
		if (trySkipRef.current) ro.observe(trySkipRef.current);
		return () => ro.disconnect();
	}, [dialogue.isSkippable, dialogue.onTrySkipTarget]);

	// onTrySkip 핸들 클릭 시 연결 해제
	const handleTrySkipHandleClick = (e: React.MouseEvent) => {
		e.stopPropagation();
		clearOnTrySkipTarget(nodeKey, dialogue);
	};

	// 연결 제거 핸들러
	const handleDisconnect = (e: React.MouseEvent) => {
		e.stopPropagation();
		useEditorStore.getState().disconnectNodes(nodeKey);
	};

	// 빈 핸들 클릭 시 텍스트 노드 생성 및 연결
	const handleCreateTextNode = async (e: React.MouseEvent) => {
		e.stopPropagation();

		if (dialogue.nextNodeKey) {
			return; // 이미 연결되어 있으면 리턴
		}

		if (!useEditorStore.getState().canCreateNewNode()) {
			useEditorStore.getState().showToast?.(`노드 개수가 최대 100개 제한에 도달했습니다.`, "warning");
			return;
		}

		try {
			await useEditorStore.getState().createAndConnectTextNode(nodeKey, "text");
		} catch (error) {
			console.error("노드 생성 중 오류:", error);
			useEditorStore.getState().showToast?.("노드 생성 중 오류가 발생했습니다.", "warning");
		}
	};

	return (
		<div
			data-node-key={nodeKey}
			className={`
      sw-node-card min-w-[200px] max-w-[300px]
      ${selected ? "sw-node-card--selected" : ""}
    `}
			ref={containerRef}
		>
			{/* Header */}
			<div className="sw-node-card__header sw-node-card__header--text">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-1.5">
						<ChatBubbleLeftIcon className="w-3.5 h-3.5" />
						<span className="text-xs font-medium">텍스트</span>
					</div>
				</div>
			</div>

			{/* Content - 실제 텍스트 표시 */}
			<div className="p-3 space-y-2">
				{/* Speaker - 실제 텍스트 */}
				<div>
					<span className="text-xs text-gray-500 uppercase tracking-wide">화자</span>
					<p className="text-sm font-medium text-gray-900 sw-select-text">{dialogue.speakerText || "(없음)"}</p>
				</div>

				{/* Content Text - 실제 텍스트 */}
				<div>
					<span className="text-xs text-gray-500 uppercase tracking-wide">내용</span>
					<p className="text-sm text-gray-700 leading-relaxed line-clamp-3 whitespace-pre-wrap sw-select-text">
            {dialogue.contentText || "(내용 없음)"}
          </p>
				</div>

				{/* Speed indicator */}
				{dialogue.speed && (
					<div className="flex items-center text-xs text-gray-500">
						<span>속도: {dialogue.speed}</span>
					</div>
				)}

				{/* onShow Event Chip */}
				<OnShowChipSection onShow={dialogue.onShow} />

				{/* skippable 토글 */}
				<div className="mt-2 pt-2 border-t border-gray-200">
					<div className="flex items-center justify-between">
						<span className="text-xs text-gray-500 uppercase tracking-wide">skippable</span>
						<button
							className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${dialogue.isSkippable ? "bg-[var(--sw-color-primary)]" : "bg-gray-300"}`}
							onClick={(e) => {
								e.stopPropagation();
								toggleSkippable(nodeKey, dialogue);
							}}
						>
							<span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${dialogue.isSkippable ? "translate-x-5" : "translate-x-1"}`} />
						</button>
					</div>
				</div>

				{/* onTrySkip 슬롯 (라벨 + 우측 핸들만) */}
				{dialogue.isSkippable && (
					<div className="mt-2 pt-2 border-t border-gray-200" ref={trySkipRef}>
						<div className="flex items-center justify-between">
							<span className="text-xs text-gray-500 uppercase tracking-wide">onTrySkip</span>
						</div>
					</div>
				)}
			</div>

			{/* Connection handles */}
			<Handle type="target" position={Position.Left} className="!w-4 !h-4 !bg-gray-400 !border-2 !border-white" style={{ left: "-20px" }} />

			{/* Source Handle */}
			<Handle
				type="source"
				position={Position.Right}
				id="text-output"
				className={`
          !w-4 !h-4 !border-2 !border-white !cursor-pointer
          ${dialogue.nextNodeKey ? (isHovering ? "!bg-red-500" : "!bg-gray-600") : isHovering ? "!bg-gray-600" : "!bg-gray-400"}
        `}
				style={{ right: "-20px" }}
				onClick={dialogue.nextNodeKey ? handleDisconnect : handleCreateTextNode}
				onMouseEnter={() => setIsHovering(true)}
				onMouseLeave={() => setIsHovering(false)}
			/>

			<OnTrySkipHandle
				visible={!!dialogue.isSkippable}
				top={trySkipHandleTop}
				isConnected={!!dialogue.onTrySkipTarget}
				onClick={handleTrySkipHandleClick}
				// onHoverChange 미사용
			/>
		</div>
	);
}
