import { useEditorStore } from "../store/editorStore";
import type { Dialogue, EditorState } from "../types/dialogue";

interface EventChipDragData {
	type: "event-chip";
	chipId: string;
	eventKey: string;
	sourceNodeKey?: string;
}

export function convertEventChipToNode(data: EventChipDragData) {
	const state = useEditorStore.getState() as unknown as EditorState & {
		createEventNode: (eventKey: string, eventType: "onEnter" | "onShow" | "onTrySkip" | "onExit") => string;
		updateDialogue: (nodeKey: string, dialogue: Dialogue) => void;
		pushToHistory: (msg: string) => void;
	};

	const eventNodeKey = state.createEventNode(data.eventKey, "onEnter");

	if (data.sourceNodeKey) {
		// v3.0: 통합 nodes 맵 사용
		const node = state.nodes[data.sourceNodeKey];
		if (node && node.nodeType === "dialogue") {
			const sourceNode = node as import("../types/dialogue").EditorNodeWrapper;
			if (sourceNode.dialogue.type === "text" || sourceNode.dialogue.type === "choice") {
				const updatedDialogue = {
					...sourceNode.dialogue,
					onShow: undefined,
				} as Dialogue;
				state.updateDialogue(data.sourceNodeKey, updatedDialogue);
			}
		}
	}

	state.pushToHistory(`이벤트 칩을 이벤트 노드로 변환: ${data.eventKey}`);
	return eventNodeKey;
}


