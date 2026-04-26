import { useEditorStore } from "../store/editorStore";
import type { Dialogue, EditorState } from "../types/dialogue";
import { normalizeOnShowChips, toStoredOnShow } from "./onShowChips";

interface EventChipDragData {
	type: "event-chip";
	chipId: string;
	eventKey: string;
	sourceNodeKey?: string;
	sourceOnShowIndex?: number;
}

export function convertEventChipToNode(data: EventChipDragData) {
	const state = useEditorStore.getState() as unknown as EditorState & {
		createEventNode: (eventKey: string, description?: string) => string;
		updateDialogue: (nodeKey: string, dialogue: Dialogue) => void;
		pushToHistory: (msg: string) => void;
	};

	const eventNodeKey = state.createEventNode(data.eventKey);

	if (data.sourceNodeKey) {
		// v3.0: 통합 nodes 맵 사용
		const node = state.nodes[data.sourceNodeKey];
		if (node && node.nodeType === "dialogue") {
			const sourceNode = node as import("../types/dialogue").EditorNodeWrapper;
			const chips = normalizeOnShowChips(sourceNode.dialogue.onShow);
			const nextChips = chips.filter(
				(chip, index) => !(
					chip.chipId === data.chipId &&
					(typeof data.sourceOnShowIndex !== "number" || index === data.sourceOnShowIndex)
				)
			);
			if (nextChips.length !== chips.length) {
				const updatedDialogue = {
					...sourceNode.dialogue,
					onShow: toStoredOnShow(nextChips),
				} as Dialogue;
				state.updateDialogue(data.sourceNodeKey, updatedDialogue);
			}
		}
	}

	state.pushToHistory(`이벤트 칩을 이벤트 노드로 변환: ${data.eventKey}`);
	return eventNodeKey;
}
