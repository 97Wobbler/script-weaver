import React, { useState } from "react";
import { Handle, Position } from "reactflow";
import type { NodeProps } from "reactflow";
import type { ConditionRouterNodeWrapper, ConditionRouterNode } from "../../types/dialogue";
import { useEditorStore } from "../../store/editorStore";

interface ConditionRouterNodeData {
	router: ConditionRouterNode;
	nodeKey: string;
}

export default function ConditionRouterNodeComponent({ data, selected }: NodeProps<ConditionRouterNodeData>) {
	const { router, nodeKey } = data;
	const [isHovering, setIsHovering] = useState<{ [key: string]: boolean }>({});
	const conditionKeys = Object.keys(router.conditions);

	const handleDisconnect = (e: React.MouseEvent, handleId: string) => {
		e.stopPropagation();

		const state = useEditorStore.getState();
		const node = state.nodes[nodeKey];
		if (!node || node.nodeType !== "condition-router") return;

		const routerNode = node as ConditionRouterNodeWrapper;
		let updatedRouter: ConditionRouterNode = routerNode.router;

		if (handleId === "default") {
			// 기본 연결 해제
			updatedRouter = {
				...updatedRouter,
				defaultNextTarget: undefined,
			};
		} else {
			// 특정 조건의 nextTarget 해제 (설명은 유지, targetKey만 비우기)
			const condition = updatedRouter.conditions[handleId];
			if (!condition) return;

			updatedRouter = {
				...updatedRouter,
				conditions: {
					...updatedRouter.conditions,
					[handleId]: {
						...condition,
						nextTarget: {
							...condition.nextTarget,
							targetKey: "",
						},
					},
				},
			};
		}

		const updatedNode: ConditionRouterNodeWrapper = {
			...routerNode,
			router: updatedRouter,
		};

		state.updateNode(nodeKey, updatedNode as any);
		state.showToast?.("연결을 해제했습니다.", "info");
	};

	return (
		<div
			data-node-key={nodeKey}
			className={`
      bg-white border-2 rounded-lg shadow-sm min-w-[200px] max-w-[300px]
      ${selected ? "border-orange-500 shadow-md" : "border-orange-300 hover:border-orange-400"}
    `}
		>
			{/* Header */}
			<div className="bg-orange-50 px-3 py-2 border-b border-gray-200 rounded-t-lg">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-2">
						<span className="text-xs font-medium text-orange-700">조건 라우터</span>
						<span className="text-xs text-orange-500">🔀</span>
					</div>
				</div>
			</div>

			{/* Content */}
			<div className="p-3 space-y-2">
				{/* Conditions */}
				{conditionKeys.length > 0 ? (
					<div className="space-y-2">
						<span className="text-xs text-gray-500 uppercase tracking-wide">조건</span>
						{conditionKeys.map((conditionKey, index) => {
							const condition = router.conditions[conditionKey];
							return (
								<div
									key={conditionKey}
									className="p-2 bg-gray-50 rounded border border-gray-200 relative"
									onMouseEnter={() => setIsHovering({ ...isHovering, [conditionKey]: true })}
									onMouseLeave={() => setIsHovering({ ...isHovering, [conditionKey]: false })}
								>
									<div className="text-xs text-gray-600 mb-1">
										<span className="font-medium">조건 {index + 1}:</span> {condition.description || "(설명 없음)"}
									</div>
									{condition.nextTarget && condition.nextTarget.targetKey && (
										<div className="text-xs text-gray-500 mt-1">
											→ {condition.nextTarget.targetType}: {condition.nextTarget.targetKey}
										</div>
									)}

									{/* 각 조건별 출력 핸들 - 슬롯 중앙 정렬 */}
									<Handle
										key={`condition-${conditionKey}`}
										type="source"
										position={Position.Right}
										id={`condition-${conditionKey}`}
										className={`
                      !w-4 !h-4 !border-2 !border-white !absolute !cursor-pointer
                      ${condition.nextTarget && condition.nextTarget.targetKey
												? isHovering[conditionKey]
													? "!bg-red-500"
													: "!bg-orange-500"
												: isHovering[conditionKey]
												? "!bg-orange-500"
												: "!bg-gray-300"}
                    `}
										style={{
											right: "-20px",
											top: "50%",
											transform: "translateY(-50%)",
										}}
										onClick={(e) => handleDisconnect(e, conditionKey)}
									/>
								</div>
							);
						})}
					</div>
				) : (
					<div className="text-xs text-gray-400 italic">조건이 없습니다. PropertyPanel에서 추가하세요.</div>
				)}

				{/* Default Next Target 슬롯 (항상 표시) */}
				<div className="mt-2 pt-2 border-t border-gray-200 relative">
					<div className="text-xs text-gray-500 uppercase tracking-wide">기본 연결</div>
					{router.defaultNextTarget && router.defaultNextTarget.targetKey ? (
						<>
							<div className="text-xs text-gray-600 mt-1">
								<span className="font-medium">타입:</span> {router.defaultNextTarget.targetType}
							</div>
							<div className="text-xs text-gray-600">
								<span className="font-medium">키:</span> {router.defaultNextTarget.targetKey}
							</div>
							{router.defaultNextTarget.description && (
								<div className="text-xs text-gray-500 italic mt-1">{router.defaultNextTarget.description}</div>
							)}
						</>
					) : (
						<div className="text-xs text-gray-400 italic mt-1">
							아직 기본 연결이 설정되지 않았습니다. 오른쪽 핸들을 드래그하여 연결하세요.
						</div>
					)}

					{/* Default Next Target handle - 기본 연결 슬롯 중앙 정렬 */}
					<Handle
						type="source"
						position={Position.Right}
						id="default-next-target"
						className={`
              !w-4 !h-4 !border-2 !border-white !absolute !cursor-pointer
              ${router.defaultNextTarget && router.defaultNextTarget.targetKey
								? isHovering["default"]
									? "!bg-red-500"
									: "!bg-orange-400"
								: isHovering["default"]
								? "!bg-orange-400"
								: "!bg-gray-300"}
            `}
						style={{
							right: "-20px",
							top: "50%",
							transform: "translateY(-50%)",
						}}
						onClick={(e) => handleDisconnect(e, "default")}
						onMouseEnter={() => setIsHovering({ ...isHovering, default: true })}
						onMouseLeave={() => setIsHovering({ ...isHovering, default: false })}
					/>
				</div>
			</div>

			{/* Connection handles */}
			{/* Input handle (왼쪽) */}
			<Handle type="target" position={Position.Left} className="!w-4 !h-4 !bg-gray-400 !border-2 !border-white" style={{ left: "-20px" }} />
		</div>
	);
}
