import React, { useLayoutEffect, useRef, useState } from "react";
import { Handle, Position } from "reactflow";
import type { NodeProps } from "reactflow";
import type { ChoiceDialogue } from "../../types/dialogue";
import { useEditorStore } from "../../store/editorStore";
import OnShowChipSection from "../common/OnShowChipSection";
import OnTrySkipHandle from "../common/OnTrySkipHandle";
import { useSkippable } from "../../hooks/useSkippable";
import { QueueListIcon } from "@heroicons/react/24/outline";

interface ChoiceNodeData {
	dialogue: ChoiceDialogue;
	nodeKey: string;
}

export default function ChoiceNode({ data, selected }: NodeProps<ChoiceNodeData>) {
	const { dialogue, nodeKey } = data;
	const { disconnectNodes, createAndConnectChoiceNode, canCreateNewNode, showToast } = useEditorStore();
	const { toggleSkippable, clearOnTrySkipTarget } = useSkippable();
	const [hoveredChoice, setHoveredChoice] = useState<string | null>(null);
	// onTrySkip 핸들의 hover 상태는 외부에서 소비하지 않아 로컬 상태 필요 없음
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
	}, [dialogue, dialogue.isSkippable, dialogue.onTrySkipTarget]);

	const handleTrySkipHandleClick = (e: React.MouseEvent) => {
		e.stopPropagation();
		clearOnTrySkipTarget(nodeKey, dialogue);
	};

	// 선택지 연결 제거 핸들러
	const handleDisconnectChoice = (choiceKey: string) => (e: React.MouseEvent) => {
		e.stopPropagation();
		disconnectNodes(nodeKey, choiceKey);
	};

	// 빈 선택지 핸들 클릭 시 텍스트 노드 생성 및 연결
	const handleCreateTextNode = (choiceKey: string) => async (e: React.MouseEvent) => {
		e.stopPropagation();

		const choice = dialogue.choices[choiceKey];
		if (choice?.nextNodeKey) {
			return; // 이미 연결되어 있으면 리턴
		}

		if (!canCreateNewNode()) {
			showToast?.(`노드 개수가 최대 100개 제한에 도달했습니다.`, "warning");
			return;
		}

		try {
			await createAndConnectChoiceNode(nodeKey, choiceKey, "text");
		} catch (error) {
			console.error("노드 생성 중 오류:", error);
			showToast?.("노드 생성 중 오류가 발생했습니다.", "warning");
		}
	};

	const choiceEntries = Object.entries(dialogue.choices);

	return (
		<div
			data-node-key={nodeKey}
			className={`
      sw-node-card min-w-[250px] max-w-[350px]
      ${selected ? "sw-node-card--selected" : ""}
    `}
			ref={containerRef}
		>
			{/* Header */}
			<div className="sw-node-card__header sw-node-card__header--choice">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-1.5">
						<QueueListIcon className="w-3.5 h-3.5" />
						<span className="text-xs font-medium">선택지</span>
					</div>
				</div>
			</div>

			{/* Content - 실제 텍스트 표시 */}
			<div className="p-3 space-y-3">
				{/* Speaker - 실제 텍스트 */}
				<div>
					<span className="text-xs text-gray-500 uppercase tracking-wide">화자</span>
					<p className="text-sm font-medium text-gray-900 sw-select-text">{dialogue.speakerText || "(없음)"}</p>
				</div>

				{/* Content Text - 실제 텍스트 */}
				<div>
					<span className="text-xs text-gray-500 uppercase tracking-wide">질문</span>
					<p className="text-sm text-gray-700 leading-relaxed line-clamp-3 whitespace-pre-wrap sw-select-text">{dialogue.contentText || "(질문 없음)"}</p>
				</div>

				{/* Choices - 실제 텍스트 표시 */}
				<div>
					<span className="text-xs text-gray-500 uppercase tracking-wide">선택지 ({choiceEntries.length}개)</span>
					<div className="space-y-2 mt-1">
						{choiceEntries.map(([choiceKey, choice]) => (
							<div
								key={choiceKey}
								className="flex items-center justify-between bg-gray-50 px-2 py-1 rounded text-xs relative"
								onMouseEnter={() => setHoveredChoice(choiceKey)}
								onMouseLeave={() => setHoveredChoice(null)}>
								{/* 실제 선택지 텍스트 표시 */}
								<span className="flex-1 truncate">{choice.choiceText || "(선택지 텍스트 없음)"}</span>

								{/* Handle을 각 선택지 항목 내에 배치 */}
								<Handle
									type="source"
									position={Position.Right}
									id={`choice-${choiceKey}`}
									className={`
                    !w-4 !h-4 !border-2 !border-white !absolute !cursor-pointer
                    ${choice.nextNodeKey ? (hoveredChoice === choiceKey ? "!bg-red-500" : "!bg-gray-600") : hoveredChoice === choiceKey ? "!bg-gray-600" : "!bg-gray-400"}
                  `}
									style={{
										right: "-20px",
										top: "50%",
										transform: "translateY(-50%)",
									}}
									onClick={choice.nextNodeKey ? handleDisconnectChoice(choiceKey) : handleCreateTextNode(choiceKey)}
								/>
							</div>
						))}
					</div>
				</div>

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

				{/* Additional info */}
				<div className="flex items-center gap-4 text-xs text-gray-500">
					{dialogue.speed && <span>속도: {dialogue.speed}</span>}
					{dialogue.shuffle && <span>셔플: 활성</span>}
				</div>
			</div>

			{/* Input handle */}
			<Handle type="target" position={Position.Left} className="!w-4 !h-4 !bg-gray-400 !border-2 !border-white" style={{ left: "-20px" }} />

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
