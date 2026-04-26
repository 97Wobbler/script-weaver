import { describe, it, expect, beforeEach } from "vitest";
import { createBulkLocalizationPatch } from "@/components/LocalizationTab";
import { useEditorStore } from "@/store/editorStore";
import { useLocalizationStore } from "@/store/localizationStore";
import { exportLocalizationCSV, importLocalizationCSV } from "@/utils/importExport";
import type { EditorNodeWrapper } from "@/types/dialogue";

const getDialogueNode = (nodeKey: string): EditorNodeWrapper => {
  const node = useEditorStore.getState().nodes[nodeKey];
  if (!node || node.nodeType !== "dialogue") {
    throw new Error(`Expected dialogue node: ${nodeKey}`);
  }
  return node;
};

describe("STORY-010-INT-002: localization bulk edit and CSV workflow", () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditor();
    useLocalizationStore.getState().resetLocalization();
    useLocalizationStore.getState()._setEditorStore({ getState: useEditorStore.getState });
  });

  it("bulk edits only selected localization rows and syncs the matching nodes", () => {
    const editorStore = useEditorStore.getState();
    const textNodeKey = editorStore.createTextNode("Original line", "Guide");
    const choiceNodeKey = editorStore.createChoiceNode("Choose", "Guide");
    editorStore.addChoice(choiceNodeKey, "choice_a", "Accept", "");

    const textNode = getDialogueNode(textNodeKey);
    const choiceNode = getDialogueNode(choiceNodeKey);
    if (choiceNode.dialogue.type !== "choice") {
      throw new Error("Expected choice node");
    }

    const speakerKey = textNode.dialogue.speakerKeyRef;
    const textKey = textNode.dialogue.textKeyRef;
    const choiceKey = choiceNode.dialogue.choices.choice_a.textKeyRef;

    if (!speakerKey || !textKey || !choiceKey) {
      throw new Error("Expected localization keys");
    }

    const patch = createBulkLocalizationPatch([textKey, choiceKey], "Bulk edited");
    Object.entries(patch).forEach(([key, text]) => {
      useLocalizationStore.getState().bulkUpdateText(key, text);
    });

    const updatedTextNode = getDialogueNode(textNodeKey);
    const updatedChoiceNode = getDialogueNode(choiceNodeKey);
    if (updatedChoiceNode.dialogue.type !== "choice") {
      throw new Error("Expected choice node");
    }

    expect(updatedTextNode.dialogue.speakerText).toBe("Guide");
    expect(updatedTextNode.dialogue.contentText).toBe("Bulk edited");
    expect(updatedChoiceNode.dialogue.choices.choice_a.choiceText).toBe("Bulk edited");
    expect(useLocalizationStore.getState().localizationData[speakerKey]).toBe("Guide");
    expect(useLocalizationStore.getState().localizationData[textKey]).toBe("Bulk edited");
    expect(useLocalizationStore.getState().localizationData[choiceKey]).toBe("Bulk edited");
  });

  it("round-trips selected localization values through the CSV schema", () => {
    const localizationData = {
      story_npc_1: "Guide",
      story_line_1: "Proceed, now",
      story_choice_1: "Line one\nLine two",
    };

    const csv = exportLocalizationCSV(localizationData, [
      "story_line_1",
      "story_choice_1",
    ]);

    expect(csv.split("\n")[0]).toBe("key,ko");
    expect(csv).not.toContain("story_npc_1");

    const imported = importLocalizationCSV(csv);
    expect(imported).toEqual({
      story_line_1: "Proceed, now",
      story_choice_1: "Line one\nLine two",
    });
  });
});
