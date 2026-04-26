import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PropertyPanel from "@/components/PropertyPanel";
import SimulatorContainer from "@/components/Simulator/SimulatorContainer";
import { useEditorStore } from "@/store/editorStore";
import type { NodeWrapper } from "@/types/dialogue";
import { convertEventChipToNode } from "@/utils/dragDrop";
import { importFromJSON } from "@/utils/importExport";
import { inventoryCallbackKeys } from "@/utils/callbackKeys";

vi.mock("@/components/Simulator/DialogueIframe", async () => {
  const React = await import("react");
  return {
    default: React.forwardRef<HTMLIFrameElement>((_, ref) => (
      <iframe ref={ref} title="dialogue" />
    )),
  };
});

const position = { x: 0, y: 0 };

const setNodes = (nodes: Record<string, NodeWrapper>, selectedNodeKey?: string) => {
  useEditorStore.setState((state) => ({
    ...state,
    nodes,
    selectedNodeKey,
  }));
};

describe("STORY-017-INT-001: onShow chip list model", () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditor();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("normalizes legacy object onShow to a one-item canonical list during import", () => {
    const imported = importFromJSON(
      JSON.stringify({
        version: "3.0.0",
        templateName: "legacy_onshow",
        nodes: {
          text_intro: {
            nodeKey: "text_intro",
            nodeType: "dialogue",
            position,
            dialogue: {
              type: "text",
              contentText: "Intro",
              onShow: {
                chipId: "chip_legacy",
                eventKey: "legacy_show",
              },
            },
          },
        },
        localizationData: {},
      })
    );

    const node = imported.nodes?.text_intro;
    expect(node?.nodeType === "dialogue" && node.dialogue.onShow).toEqual([
      { chipId: "chip_legacy", eventKey: "legacy_show" },
    ]);
  });

  it("appends dropped event chips to the PropertyPanel onShow drop zone", () => {
    setNodes(
      {
        text_intro: {
          nodeKey: "text_intro",
          nodeType: "dialogue",
          position,
          dialogue: {
            type: "text",
            contentText: "Intro",
            onShow: [{ chipId: "chip_existing", eventKey: "existing_show" }],
          },
        },
      },
      "text_intro"
    );

    render(<PropertyPanel />);

    fireEvent.drop(screen.getByTestId("onshow-drop-zone"), {
      dataTransfer: {
        getData: (type: string) =>
          type === "application/json"
            ? JSON.stringify({
                type: "event-chip",
                chipId: "chip_source",
                eventKey: "dropped_show",
              })
            : "",
      },
    });

    const node = useEditorStore.getState().nodes.text_intro;
    expect(node.nodeType === "dialogue" && node.dialogue.onShow?.map((chip) => chip.eventKey)).toEqual([
      "existing_show",
      "dropped_show",
    ]);
  });

  it("copies event-node payloads into the PropertyPanel onShow drop zone", () => {
    setNodes(
      {
        text_intro: {
          nodeKey: "text_intro",
          nodeType: "dialogue",
          position,
          dialogue: {
            type: "text",
            contentText: "Intro",
          },
        },
        event_camera: {
          nodeKey: "event_camera",
          nodeType: "event",
          position,
          event: {
            eventKey: "camera_shake",
          },
        },
      },
      "text_intro"
    );

    render(<PropertyPanel />);

    fireEvent.drop(screen.getByTestId("onshow-drop-zone"), {
      dataTransfer: {
        getData: (type: string) =>
          type === "application/json"
            ? JSON.stringify({
                type: "event-node",
                sourceNodeKey: "event_camera",
              })
            : "",
      },
    });

    const nodes = useEditorStore.getState().nodes;
    expect(
      nodes.text_intro.nodeType === "dialogue" &&
        nodes.text_intro.dialogue.onShow?.map((chip) => chip.eventKey)
    ).toEqual(["camera_shake"]);
    expect(nodes.event_camera).toBeDefined();
  });

  it("converts one dragged onShow chip to an event node without removing sibling chips", () => {
    setNodes({
      text_intro: {
        nodeKey: "text_intro",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "text",
          contentText: "Intro",
          onShow: [
            { chipId: "chip_first", eventKey: "first_show" },
            { chipId: "chip_second", eventKey: "second_show" },
          ],
        },
      },
    });

    const eventNodeKey = convertEventChipToNode({
      type: "event-chip",
      chipId: "chip_first",
      eventKey: "first_show",
      sourceNodeKey: "text_intro",
      sourceOnShowIndex: 0,
    });

    const nodes = useEditorStore.getState().nodes;
    expect(nodes[eventNodeKey].nodeType === "event" && nodes[eventNodeKey].event.eventKey).toBe(
      "first_show"
    );
    expect(
      nodes.text_intro.nodeType === "dialogue" &&
        nodes.text_intro.dialogue.onShow?.map((chip) => chip.eventKey)
    ).toEqual(["second_show"]);
  });

  it("inventories multiple onShow callback keys in stored order", () => {
    setNodes({
      text_intro: {
        nodeKey: "text_intro",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "text",
          contentText: "Intro",
          onShow: [
            { chipId: "chip_first", eventKey: "first_show" },
            { chipId: "chip_second", eventKey: "second_show" },
          ],
        },
      },
    });

    const onShowItems = inventoryCallbackKeys(useEditorStore.getState().nodes).filter(
      (item) => item.type === "dialogue.onShow"
    );

    expect(onShowItems.map((item) => item.key)).toEqual(["first_show", "second_show"]);
    expect(onShowItems.map((item) => item.usages[0].field)).toEqual([
      "dialogue.onShow[0].eventKey",
      "dialogue.onShow[1].eventKey",
    ]);
  });

  it("logs multiple simulator onShow events in stored order without blocking display setup", async () => {
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    setNodes({
      text_intro: {
        nodeKey: "text_intro",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "text",
          contentText: "Intro",
          onShow: [
            { chipId: "chip_first", eventKey: "first_show" },
            { chipId: "chip_second", eventKey: "second_show" },
          ],
        },
      },
    });

    render(<SimulatorContainer startNodeKey="text_intro" onClose={() => {}} />);

    await waitFor(() => {
      expect(consoleLog).toHaveBeenCalledWith("[시뮬레이션] onShow 이벤트[1/2]: first_show");
      expect(consoleLog).toHaveBeenCalledWith("[시뮬레이션] onShow 이벤트[2/2]: second_show");
    });
  });
});
