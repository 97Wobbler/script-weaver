import { useCallback } from "react";
import type { Dialogue } from "../types/dialogue";
import { useEditorStore } from "../store/editorStore";

export function useSkippable() {
	const { updateDialogue, pushToHistory } = useEditorStore();

	const toggleSkippable = useCallback((nodeKey: string, dialogue: Dialogue) => {
		const current = !!dialogue.isSkippable;
		const next = !current;
		const updated: Dialogue = { ...dialogue, isSkippable: next };
		if (!next) {
			// onTrySkip 연결 해제
			(updated as unknown as { onTrySkipTarget?: undefined }).onTrySkipTarget = undefined;
		}
		updateDialogue(nodeKey, updated);
		pushToHistory(`skippable: ${next ? "ON" : "OFF"}`);
	}, [updateDialogue, pushToHistory]);

	const clearOnTrySkipTarget = useCallback((nodeKey: string, dialogue: Dialogue) => {
		if (dialogue.onTrySkipTarget) {
			const updated: Dialogue = { ...dialogue, onTrySkipTarget: undefined } as Dialogue;
			updateDialogue(nodeKey, updated);
			pushToHistory("onTrySkip 연결 해제");
		}
	}, [updateDialogue, pushToHistory]);

	return { toggleSkippable, clearOnTrySkipTarget };
}


