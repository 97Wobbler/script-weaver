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
		const currentSceneData = state.templateData[state.currentTemplate]?.[state.currentScene];
		const sourceNode = currentSceneData?.[data.sourceNodeKey];
		if (sourceNode && (sourceNode.dialogue.type === "text" || sourceNode.dialogue.type === "choice")) {
			const updatedDialogue = {
				...sourceNode.dialogue,
				onShow: undefined,
			} as Dialogue;
			state.updateDialogue(data.sourceNodeKey, updatedDialogue);
		}
	}

	state.pushToHistory(`이벤트 칩을 이벤트 노드로 변환: ${data.eventKey}`);
	return eventNodeKey;
}


