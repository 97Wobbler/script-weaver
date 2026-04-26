import { describe, it, expect, beforeEach } from "vitest";
import {
  filterLocalizationEntries,
  getLocalizationKeyType,
  type LocalizationFilterOptions,
} from "@/components/LocalizationTab";
import { useEditorStore } from "@/store/editorStore";
import { useLocalizationStore } from "@/store/localizationStore";
import type { EditorNodeWrapper } from "@/types/dialogue";

const defaultFilters: LocalizationFilterOptions = {
  searchTerm: "",
  keyType: "all",
  emptyOnly: false,
  usage: "all",
};

const getDialogueNode = (nodeKey: string): EditorNodeWrapper => {
  const node = useEditorStore.getState().nodes[nodeKey];
  if (!node || node.nodeType !== "dialogue") {
    throw new Error(`Expected dialogue node: ${nodeKey}`);
  }
  return node;
};

describe("STORY-010-INT-001: localization search, filters, and sync", () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditor();
    useLocalizationStore.getState().resetLocalization();
    useLocalizationStore.getState()._setEditorStore({ getState: useEditorStore.getState });
  });

  it("filters localization rows by key, value, empty state, type, and usage", () => {
    const entries: Array<[string, string]> = [
      ["quest_intro_npc_1", "Guide"],
      ["quest_intro_forest_line_1", "Open the gate"],
      ["quest_intro_forest_choice_1", ""],
      ["legacy_misc", "Unused note"],
    ];
    const usage = new Map<string, number>([
      ["quest_intro_npc_1", 1],
      ["quest_intro_forest_line_1", 1],
      ["quest_intro_forest_choice_1", 0],
      ["legacy_misc", 0],
    ]);
    const getUsageCount = (key: string) => usage.get(key) || 0;

    expect(getLocalizationKeyType("quest_intro_npc_1")).toBe("speaker");
    expect(getLocalizationKeyType("quest_intro_forest_line_1")).toBe("text");
    expect(getLocalizationKeyType("quest_intro_forest_choice_1")).toBe("choice");
    expect(getLocalizationKeyType("legacy_misc")).toBe("other");

    expect(
      filterLocalizationEntries(entries, { ...defaultFilters, searchTerm: "gate" }, getUsageCount)
    ).toEqual([["quest_intro_forest_line_1", "Open the gate"]]);

    expect(
      filterLocalizationEntries(entries, { ...defaultFilters, keyType: "choice" }, getUsageCount)
    ).toEqual([["quest_intro_forest_choice_1", ""]]);

    expect(
      filterLocalizationEntries(entries, { ...defaultFilters, emptyOnly: true }, getUsageCount)
    ).toEqual([["quest_intro_forest_choice_1", ""]]);

    expect(
      filterLocalizationEntries(entries, { ...defaultFilters, usage: "unused" }, getUsageCount)
    ).toEqual([
      ["quest_intro_forest_choice_1", ""],
      ["legacy_misc", "Unused note"],
    ]);
  });

  it("updates dialogue speaker and content text when localization text is edited", () => {
    const editorStore = useEditorStore.getState();
    const nodeKey = editorStore.createTextNode("Original line", "Original speaker");
    const node = getDialogueNode(nodeKey);
    const speakerKey = node.dialogue.speakerKeyRef;
    const textKey = node.dialogue.textKeyRef;

    if (!speakerKey || !textKey) {
      throw new Error("Expected generated localization keys");
    }

    useLocalizationStore.getState().bulkUpdateText(speakerKey, "Updated speaker");
    useLocalizationStore.getState().bulkUpdateText(textKey, "Updated line");

    const updatedNode = getDialogueNode(nodeKey);
    expect(updatedNode.dialogue.speakerText).toBe("Updated speaker");
    expect(updatedNode.dialogue.contentText).toBe("Updated line");
    expect(useLocalizationStore.getState().localizationData[speakerKey]).toBe("Updated speaker");
    expect(useLocalizationStore.getState().localizationData[textKey]).toBe("Updated line");
  });

  it("updates choice text when localization text is edited", () => {
    const editorStore = useEditorStore.getState();
    const nodeKey = editorStore.createChoiceNode("Choose", "Guide");
    editorStore.addChoice(nodeKey, "choice_a", "Accept", "");

    const node = getDialogueNode(nodeKey);
    if (node.dialogue.type !== "choice") {
      throw new Error("Expected choice node");
    }

    const choiceKey = node.dialogue.choices.choice_a.textKeyRef;
    if (!choiceKey) {
      throw new Error("Expected choice localization key");
    }

    useLocalizationStore.getState().bulkUpdateText(choiceKey, "Proceed");

    const updatedNode = getDialogueNode(nodeKey);
    if (updatedNode.dialogue.type !== "choice") {
      throw new Error("Expected choice node");
    }
    expect(updatedNode.dialogue.choices.choice_a.choiceText).toBe("Proceed");
    expect(useLocalizationStore.getState().localizationData[choiceKey]).toBe("Proceed");
  });
});
