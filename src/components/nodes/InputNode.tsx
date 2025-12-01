import React, { useLayoutEffect, useRef, useState } from "react";
import { Handle, Position } from "reactflow";
import type { NodeProps } from "reactflow";
import type { InputDialogue } from "../../types/dialogue";
import { useEditorStore } from "../../store/editorStore";
import OnShowChipSection from "../common/OnShowChipSection";
import OnTrySkipHandle from "../common/OnTrySkipHandle";
import { useSkippable } from "../../hooks/useSkippable";
import { PencilSquareIcon } from "@heroicons/react/24/outline";

interface InputNodeData {
	dialogue: InputDialogue;
	nodeKey: string;
}

export default function InputNode({ data, selected }: NodeProps<InputNodeData>) {
	const { dialogue, nodeKey } = data;
	const { toggleSkippable, clearOnTrySkipTarget } = useSkippable();
	const [isHovering, setIsHovering] = useState(false);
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

		const ro = new ResizeObserver(recalc);
		if (containerRef.current) ro.observe(containerRef.current);
		if (trySkipRef.current) ro.observe(trySkipRef.current);
		return () => ro.disconnect();
	}, [dialogue.isSkippable, dialogue.onTrySkipTarget]);

	const handleTrySkipHandleClick = (e: React.MouseEvent) => {
		e.stopPropagation();
		clearOnTrySkipTarget(nodeKey, dialogue);
	};

	const handleDisconnect = (e: React.MouseEvent) => {
		e.stopPropagation();
		useEditorStore.getState().disconnectNodes(nodeKey);
	};

	// 빈 핸들 클릭 시 노드 생성 및 연결 (v3.0: nextTarget 기반)
	const handleCreateNode = async (e: React.MouseEvent) => {
		e.stopPropagation();

		if (dialogue.nextTarget) {
			return; // 이미 연결되어 있으면 리턴
		}

		if (!useEditorStore.getState().canCreateNewNode()) {
			useEditorStore.getState().showToast?.(`노드 개수가 최대 100개 제한에 도달했습니다.`, "warning");
			return;
		}

		// TODO: nextTarget 연결 로직 구현 (ConditionRouterNode 생성 또는 기존 노드 연결)
		// 현재는 기본 텍스트 노드 생성으로 대체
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
			<div className="sw-node-card__header sw-node-card__header--input">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-1.5">
						<PencilSquareIcon className="w-3.5 h-3.5" />
						<span className="text-xs font-medium">입력</span>
					</div>
				</div>
			</div>

			{/* Content - 실제 텍스트 표시 */}
			<div className="p-3 space-y-2">
				{/* Speaker - 실제 텍스트 */}
				{dialogue.speakerText && (
					<div>
						<span className="text-xs text-gray-500 uppercase tracking-wide">화자</span>
						<p className="text-sm font-medium text-gray-900 sw-select-text">{dialogue.speakerText}</p>
					</div>
				)}

				{/* Content Text - 실제 텍스트 */}
				<div>
					<span className="text-xs text-gray-500 uppercase tracking-wide">내용</span>
					<p className="text-sm text-gray-700 leading-relaxed line-clamp-3 whitespace-pre-wrap sw-select-text">{dialogue.contentText || "(내용 없음)"}</p>
				</div>

				{/* Input Field Properties */}
				{(dialogue.placeholder || dialogue.maxLength || dialogue.pattern) && (
					<div className="mt-2 pt-2 border-t border-gray-200 space-y-1">
						<span className="text-xs text-gray-500 uppercase tracking-wide">입력 필드 속성</span>
						{dialogue.placeholder && (
							<div className="text-xs text-gray-600">
								<span className="font-medium">Placeholder:</span> {dialogue.placeholder}
							</div>
						)}
						{dialogue.maxLength && (
							<div className="text-xs text-gray-600">
								<span className="font-medium">최대 길이:</span> {dialogue.maxLength}
							</div>
						)}
						{dialogue.pattern && (
							<div className="text-xs text-gray-600">
								<span className="font-medium">패턴:</span> {dialogue.pattern}
							</div>
						)}
					</div>
				)}

				{/* nextTarget 정보 */}
				{dialogue.nextTarget && (
					<div className="mt-2 pt-2 border-t border-gray-200">
						<div className="text-xs text-gray-500 uppercase tracking-wide">연결 대상</div>
						<div className="text-xs text-gray-600 mt-1">
							<span className="font-medium">타입:</span> {dialogue.nextTarget.targetType}
						</div>
						<div className="text-xs text-gray-600">
							<span className="font-medium">키:</span> {dialogue.nextTarget.targetKey}
						</div>
						{dialogue.nextTarget.description && (
							<div className="text-xs text-gray-500 italic mt-1">{dialogue.nextTarget.description}</div>
						)}
					</div>
				)}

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

				{/* onTrySkip 슬롯 */}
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

			{/* Source Handle - nextTarget 연결 */}
			<Handle
				type="source"
				position={Position.Right}
				id="input-output"
				className={`
          !w-4 !h-4 !border-2 !border-white !cursor-pointer
          ${dialogue.nextTarget ? (isHovering ? "!bg-red-500" : "!bg-gray-600") : isHovering ? "!bg-gray-600" : "!bg-gray-400"}
        `}
				style={{ right: "-20px" }}
				onClick={dialogue.nextTarget ? handleDisconnect : handleCreateNode}
				onMouseEnter={() => setIsHovering(true)}
				onMouseLeave={() => setIsHovering(false)}
			/>

			<OnTrySkipHandle
				visible={!!dialogue.isSkippable}
				top={trySkipHandleTop}
				isConnected={!!dialogue.onTrySkipTarget}
				onClick={handleTrySkipHandleClick}
			/>
		</div>
	);
}
