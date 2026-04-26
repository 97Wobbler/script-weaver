import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import PropertyPanel from "@/components/PropertyPanel";
import { useEditorStore } from "@/store/editorStore";
import type { NodeWrapper } from "@/types/dialogue";
import { DialogueSchema } from "@/schemas/dialogue";
import { exportToGameJSON, exportToJSONV3, importFromJSON } from "@/utils/importExport";

const position = { x: 0, y: 0 };

const createDialogueNode = (overrides: Partial<NodeWrapper> = {}): NodeWrapper => ({
  nodeKey: "node_1",
  nodeType: "dialogue",
  position,
  dialogue: {
    type: "text",
    speakerText: "Ari",
    contentText: "Move now.",
    textKeyRef: "line_1",
    metadata: [
      {
        type: "emotion",
        key: "urgent",
        params: { intensity: 0.8 },
      },
      {
        type: "custom_fx",
        key: "glitch",
        params: { shader: "scanline" },
      },
    ],
  },
  ...overrides,
});

const setNodes = (nodes: Record<string, NodeWrapper>, selectedNodeKey = "node_1") => {
  useEditorStore.setState((state) => ({
    ...state,
    nodes,
    selectedNodeKey,
  }));
};

describe("STORY-021-INT-001: dialogue metadata editor and persistence", () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditor();
  });

  it("allows add, edit, and remove metadata entries through the property panel", () => {
    setNodes({
      node_1: {
        nodeKey: "node_1",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "text",
          contentText: "Line",
        },
      },
    });

    render(React.createElement(PropertyPanel));

    fireEvent.click(screen.getByText("+ 추가"));
    let node = useEditorStore.getState().nodes.node_1;
    expect(node.nodeType === "dialogue" && node.dialogue.metadata).toEqual([
      { type: "emotion", key: "new_cue" },
    ]);

    fireEvent.change(screen.getByLabelText("type"), { target: { value: "camera" } });
    fireEvent.blur(screen.getByLabelText("type"));
    fireEvent.change(screen.getByLabelText("key"), { target: { value: "close_up" } });
    fireEvent.blur(screen.getByLabelText("key"));
    fireEvent.change(screen.getByLabelText("params JSON"), {
      target: { value: '{"durationMs": 400}' },
    });
    fireEvent.blur(screen.getByLabelText("params JSON"));

    node = useEditorStore.getState().nodes.node_1;
    expect(node.nodeType === "dialogue" && node.dialogue.metadata).toEqual([
      { type: "camera", key: "close_up", params: { durationMs: 400 } },
    ]);

    fireEvent.click(screen.getByText("삭제"));
    node = useEditorStore.getState().nodes.node_1;
    expect(node.nodeType === "dialogue" && node.dialogue.metadata).toBeUndefined();
  });

  it("preserves ordered known and unknown metadata through project JSON export and import", () => {
    const nodes = { node_1: createDialogueNode() };
    const exported = exportToJSONV3("Metadata Test", nodes, { line_1: "Move now." });
    const imported = importFromJSON(exported);
    const importedNode = imported.nodes?.node_1;

    expect(importedNode?.nodeType).toBe("dialogue");
    expect(importedNode?.nodeType === "dialogue" && importedNode.dialogue.metadata).toEqual([
      { type: "emotion", key: "urgent", params: { intensity: 0.8 } },
      { type: "custom_fx", key: "glitch", params: { shader: "scanline" } },
    ]);
  });

  it("includes metadata on runtime dialogue node export", () => {
    const runtime = JSON.parse(
      exportToGameJSON({ node_1: createDialogueNode() }, { line_1: "Move now." })
    );

    expect(runtime.nodes.main_0.metadata).toEqual([
      { type: "emotion", key: "urgent", params: { intensity: 0.8 } },
      { type: "custom_fx", key: "glitch", params: { shader: "scanline" } },
    ]);
  });

  it("preserves metadata when converting dialogue node types", () => {
    setNodes({ node_1: createDialogueNode() });

    useEditorStore.getState().convertNodeType("node_1", "choice");
    let node = useEditorStore.getState().nodes.node_1;
    expect(node.nodeType === "dialogue" && node.dialogue.metadata?.[1].type).toBe("custom_fx");

    useEditorStore.getState().convertNodeType("node_1", "input");
    node = useEditorStore.getState().nodes.node_1;
    expect(node.nodeType === "dialogue" && node.dialogue.metadata?.map((entry) => entry.key)).toEqual([
      "urgent",
      "glitch",
    ]);
  });

  it("keeps existing files without metadata valid and rejects malformed entries", () => {
    expect(
      DialogueSchema.parse({
        type: "text",
        contentText: "No metadata here",
      })
    ).toEqual({
      type: "text",
      contentText: "No metadata here",
    });

    expect(() =>
      DialogueSchema.parse({
        type: "text",
        metadata: [{ type: "  ", key: "urgent" }],
      })
    ).toThrow();

    expect(() =>
      DialogueSchema.parse({
        type: "text",
        metadata: [{ type: "emotion", key: "urgent", params: ["bad"] }],
      })
    ).toThrow();
  });
});
