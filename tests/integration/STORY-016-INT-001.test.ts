import { describe, it, expect, beforeEach } from "vitest";
import { useEditorStore } from "@/store/editorStore";
import { useLocalizationStore } from "@/store/localizationStore";
import { runLocalizationSync } from "@/store/services/localizationSync";

describe("STORY-016-INT-001: contextual localization key naming", () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditor();
    useLocalizationStore.getState().resetLocalization();
    useLocalizationStore.getState()._setEditorStore({ getState: useEditorStore.getState });
  });

  it("generates contextual speaker, line, and choice keys when context is supplied", () => {
    const localizationStore = useLocalizationStore.getState();

    const speaker = localizationStore.generateSpeakerKey("NPC", {
      templateKey: "Intro Template",
      sceneKey: "Forest.Scene",
    });
    localizationStore.setText(speaker.key, "NPC");

    const line = useLocalizationStore.getState().generateTextKey("Hello", {
      templateKey: "Intro Template",
      sceneKey: "Forest.Scene",
    });
    useLocalizationStore.getState().setText(line.key, "Hello");

    const choice = useLocalizationStore.getState().generateChoiceKey("Continue", {
      templateKey: "Intro Template",
      sceneKey: "Forest.Scene",
    });

    expect(speaker.key).toBe("intro_template_npc_1");
    expect(line.key).toBe("intro_template_forest_scene_line_1");
    expect(choice.key).toBe("intro_template_forest_scene_choice_1");
  });

  it("falls back to legacy global keys when no context is available", () => {
    const localizationStore = useLocalizationStore.getState();
    localizationStore._setEditorStore({});

    const speaker = localizationStore.generateSpeakerKey("NPC");
    const line = localizationStore.generateTextKey("Hello");
    const choice = localizationStore.generateChoiceKey("Continue");

    expect(speaker.key).toBe("npc_1");
    expect(line.key).toBe("line_1");
    expect(choice.key).toBe("choice_1");
  });

  it("uses editor template and scene context for newly created dialogue nodes", () => {
    const editorStore = useEditorStore.getState();
    editorStore.updateTemplateName("quest_one");
    editorStore.setCurrentScene("Forest");

    editorStore.createTextNode("Hello", "Guide");

    const localizationData = useLocalizationStore.getState().localizationData;
    expect(localizationData.quest_one_npc_1).toBe("Guide");
    expect(localizationData.quest_one_forest_line_1).toBe("Hello");
  });

  it("keeps imported legacy keys unchanged when text is edited in-place", () => {
    const editorStore = useEditorStore.getState();
    const nodeKey = editorStore.createTextNode("Legacy line", "Legacy speaker");
    const node = useEditorStore.getState().nodes[nodeKey];
    if (!node || node.nodeType !== "dialogue") {
      throw new Error("Expected created dialogue node");
    }

    useLocalizationStore.getState().importLocalizationData({
      npc_1: "Legacy speaker",
      line_1: "Legacy line",
    });
    editorStore.updateNode(nodeKey, {
      dialogue: {
        ...node.dialogue,
        speakerKeyRef: "npc_1",
        textKeyRef: "line_1",
      },
    });

    editorStore.updateNodeText(nodeKey, "Updated speaker", "Updated line");

    const localizationData = useLocalizationStore.getState().localizationData;
    expect(localizationData.npc_1).toBe("Updated speaker");
    expect(localizationData.line_1).toBe("Updated line");
    expect(Object.keys(localizationData)).not.toContain("quest_one_forest_line_1");
  });

  it("sync helper uses the same contextual key format", () => {
    const result = runLocalizationSync({
      templateName: "Quest One",
      currentTemplate: "default",
      currentScene: "Forest",
      templateData: {
        default: {
          Forest: {
            node_1: {
              nodeKey: "node_1",
              nodeType: "dialogue",
              position: { x: 0, y: 0 },
              dialogue: {
                type: "choice",
                speakerText: "Guide",
                contentText: "Choose",
                choices: {
                  choice_a: {
                    choiceText: "Go",
                    nextNodeKey: "",
                  },
                },
              },
            },
          },
        },
      },
    });

    expect(result.localizationData.quest_one_npc_1).toBe("Guide");
    expect(result.localizationData.quest_one_forest_line_1).toBe("Choose");
    expect(result.localizationData.quest_one_forest_choice_1).toBe("Go");
  });
});
