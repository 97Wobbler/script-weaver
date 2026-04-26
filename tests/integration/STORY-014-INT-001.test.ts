import { describe, it, expect, beforeEach, vi } from "vitest";
import { useEditorStore } from "@/store/editorStore";
import { exportToJSONV3 } from "@/utils/importExport";
import type { EventNodeWrapper, NodeWrapper, SceneNodeWrapper } from "@/types/dialogue";

const getSceneKeys = (nodes: Record<string, NodeWrapper>): string[] => {
  return Object.values(nodes)
    .filter((node): node is SceneNodeWrapper => node.nodeType === "scene")
    .map((node) => node.scene.key);
};

const getEventKeys = (nodes: Record<string, NodeWrapper>): string[] => {
  return Object.values(nodes)
    .filter((node): node is EventNodeWrapper => node.nodeType === "event")
    .map((node) => node.event.eventKey);
};

const pasteSelectedNodes = (nodeKeys: string[]) => {
  const store = useEditorStore.getState();
  store.selectMultipleNodes(nodeKeys);
  store.copySelectedNodes();
  store.pasteNodes({ x: 800, y: 400 });
  return useEditorStore.getState();
};

describe("STORY-014-INT-001: scene and event key uniqueness", () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditor();
  });

  it("renames a pasted scene key when it collides with an existing scene", () => {
    const store = useEditorStore.getState();
    const sceneNodeKey = store.createSceneNode("intro", "Intro");

    const state = pasteSelectedNodes([sceneNodeKey]);
    const pastedSceneKeys = Array.from(state.selectedNodeKeys)
      .map((nodeKey) => state.nodes[nodeKey])
      .filter((node): node is SceneNodeWrapper => node?.nodeType === "scene")
      .map((node) => node.scene.key);

    expect(getSceneKeys(state.nodes)).toContain("intro");
    expect(pastedSceneKeys).toEqual(["intro_copy"]);
  });

  it("renames a pasted event key when it collides with an existing event", () => {
    const store = useEditorStore.getState();
    const eventNodeKey = store.createEventNode("open_gate", "Open gate");

    const state = pasteSelectedNodes([eventNodeKey]);
    const pastedEventKeys = Array.from(state.selectedNodeKeys)
      .map((nodeKey) => state.nodes[nodeKey])
      .filter((node): node is EventNodeWrapper => node?.nodeType === "event")
      .map((node) => node.event.eventKey);

    expect(getEventKeys(state.nodes)).toContain("open_gate");
    expect(pastedEventKeys).toEqual(["open_gate_copy"]);
  });

  it("renames scene and event keys across a multi-node paste batch", () => {
    const store = useEditorStore.getState();
    const introSceneKey = store.createSceneNode("intro", "Intro");
    const branchSceneKey = store.createSceneNode("branch", "Branch");
    const openEventKey = store.createEventNode("open_gate", "Open gate");
    const closeEventKey = store.createEventNode("close_gate", "Close gate");

    const state = pasteSelectedNodes([
      introSceneKey,
      branchSceneKey,
      openEventKey,
      closeEventKey,
    ]);
    const pastedNodes = Array.from(state.selectedNodeKeys).map((nodeKey) => state.nodes[nodeKey]);

    expect(
      pastedNodes
        .filter((node): node is SceneNodeWrapper => node?.nodeType === "scene")
        .map((node) => node.scene.key)
        .sort()
    ).toEqual(["branch_copy", "intro_copy"]);
    expect(
      pastedNodes
        .filter((node): node is EventNodeWrapper => node?.nodeType === "event")
        .map((node) => node.event.eventKey)
        .sort()
    ).toEqual(["close_gate_copy", "open_gate_copy"]);
  });

  it("renames duplicate scene and event keys on v3 import", () => {
    const project = {
      version: "3.0.0",
      templateName: "duplicate_import",
      localizationData: {},
      nodes: {
        scene_a: {
          nodeKey: "scene_a",
          nodeType: "scene",
          scene: { key: "intro" },
          position: { x: 0, y: 0 },
        },
        scene_b: {
          nodeKey: "scene_b",
          nodeType: "scene",
          scene: { key: "intro" },
          position: { x: 100, y: 0 },
        },
        event_a: {
          nodeKey: "event_a",
          nodeType: "event",
          event: { eventKey: "open_gate" },
          position: { x: 0, y: 100 },
        },
        event_b: {
          nodeKey: "event_b",
          nodeType: "event",
          event: { eventKey: "open_gate" },
          position: { x: 100, y: 100 },
        },
      },
    };

    useEditorStore.getState().importFromJSON(JSON.stringify(project));

    const state = useEditorStore.getState();
    expect(getSceneKeys(state.nodes).sort()).toEqual(["intro", "intro_copy"]);
    expect(getEventKeys(state.nodes).sort()).toEqual(["open_gate", "open_gate_copy"]);
  });

  it("warns when duplicate scene or event keys are exported", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const nodes = {
      scene_a: {
        nodeKey: "scene_a",
        nodeType: "scene",
        scene: { key: "intro" },
        position: { x: 0, y: 0 },
      },
      scene_b: {
        nodeKey: "scene_b",
        nodeType: "scene",
        scene: { key: "intro" },
        position: { x: 100, y: 0 },
      },
    } satisfies Record<string, NodeWrapper>;

    exportToJSONV3("duplicate_export", nodes, {});

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('scene key "intro" is duplicated')
    );
    warnSpy.mockRestore();
  });
});
