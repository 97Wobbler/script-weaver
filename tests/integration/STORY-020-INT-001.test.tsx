import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CallbackKeysTab from "@/components/CallbackKeysTab";
import { useEditorStore } from "@/store/editorStore";
import { useLocalizationStore } from "@/store/localizationStore";
import { filterCallbackKeyInventory, inventoryCallbackKeys } from "@/utils/callbackKeys";
import type { NodeWrapper } from "@/types/dialogue";

const position = { x: 0, y: 0 };

const setNodes = (nodes: Record<string, NodeWrapper>) => {
  useEditorStore.setState((state) => ({
    ...state,
    nodes,
  }));
};

describe("STORY-020-INT-001: callback key management UI", () => {
  beforeEach(() => {
    useEditorStore.getState().resetEditor();
    useLocalizationStore.getState().resetLocalization();
    useLocalizationStore.getState()._setEditorStore({ getState: useEditorStore.getState });
  });

  it("lists callback keys and searches by key, type, and usage location", () => {
    setNodes({
      event_skip: {
        nodeKey: "event_skip",
        nodeType: "event",
        position,
        event: {
          eventKey: "skip_callback",
          description: "skip requested",
        },
      },
      text_intro: {
        nodeKey: "text_intro",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "text",
          contentText: "Intro",
          onShow: [{
            chipId: "chip_show_intro",
            eventKey: "show_intro",
          }],
          onTrySkipTarget: {
            targetType: "event",
            targetKey: "event_skip",
          },
        },
      },
      choice_menu: {
        nodeKey: "choice_menu",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "choice",
          contentText: "Choose",
          choices: {
            accept: {
              choiceText: "Accept",
              nextNodeKey: "text_intro",
              onSelectedCallbackKey: "choice_accept",
            },
          },
        },
      },
    });

    const showToast = vi.fn();
    render(<CallbackKeysTab showToast={showToast} />);

    expect(screen.getAllByText("skip_callback")).toHaveLength(2);
    expect(screen.getByText("show_intro")).toBeInTheDocument();
    expect(screen.getByText("choice_accept")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("콜백 키 검색"), {
      target: { value: "dialogue.onShow" },
    });
    expect(screen.getByText("show_intro")).toBeInTheDocument();
    expect(screen.queryByText("choice_accept")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("콜백 키 검색"), {
      target: { value: "choice_menu" },
    });
    expect(screen.getByText("choice_accept")).toBeInTheDocument();
    expect(screen.queryByText("show_intro")).not.toBeInTheDocument();

    const filtered = filterCallbackKeyInventory(
      inventoryCallbackKeys(useEditorStore.getState().nodes),
      { searchTerm: "event_skip", type: "all" }
    );
    expect(filtered.map((item) => item.key)).toEqual(["skip_callback", "skip_callback"]);
  });

  it("renames callback keys across known direct and event-backed usages", () => {
    setNodes({
      event_shared: {
        nodeKey: "event_shared",
        nodeType: "event",
        position,
        event: {
          eventKey: "shared_callback",
          description: "shared event",
        },
        childNodeKey: "text_intro",
      },
      text_intro: {
        nodeKey: "text_intro",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "text",
          contentText: "Intro",
          onShow: [{
            chipId: "chip_show_intro",
            eventKey: "shared_callback",
          }],
          nextNodeKey: "event_exit",
        },
      },
      choice_menu: {
        nodeKey: "choice_menu",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "choice",
          contentText: "Choose",
          choices: {
            accept: {
              choiceText: "Accept",
              nextNodeKey: "text_intro",
              onSelectedCallbackKey: "shared_callback",
            },
          },
        },
      },
      event_exit: {
        nodeKey: "event_exit",
        nodeType: "event",
        position,
        event: {
          eventKey: "shared_callback",
          description: "exit event",
        },
      },
    });

    const result = useEditorStore
      .getState()
      .renameCallbackKey("shared_callback", "renamed_callback");

    expect(result.success).toBe(true);
    expect(result.count).toBeGreaterThanOrEqual(4);

    const nodes = useEditorStore.getState().nodes;
    const textNode = nodes.text_intro;
    const choiceNode = nodes.choice_menu;

    expect(nodes.event_shared.nodeType === "event" && nodes.event_shared.event.eventKey).toBe(
      "renamed_callback"
    );
    expect(nodes.event_exit.nodeType === "event" && nodes.event_exit.event.eventKey).toBe(
      "renamed_callback"
    );
    expect(textNode.nodeType === "dialogue" && textNode.dialogue.onShow?.[0]?.eventKey).toBe(
      "renamed_callback"
    );
    expect(
      choiceNode.nodeType === "dialogue" &&
        choiceNode.dialogue.type === "choice" &&
        choiceNode.dialogue.choices.accept.onSelectedCallbackKey
    ).toBe("renamed_callback");
  });

  it("renames condition-router callback targets represented by childless event node keys", () => {
    setNodes({
      router: {
        nodeKey: "router",
        nodeType: "condition-router",
        position,
        router: {
          type: "condition-router",
          position,
          conditions: {
            success: {
              description: "has item",
              nextTarget: {
                targetType: "event",
                targetKey: "event_success",
              },
            },
          },
        },
      },
      event_success: {
        nodeKey: "event_success",
        nodeType: "event",
        position,
        event: {
          eventKey: "success_callback",
          description: "success event",
        },
      },
    });

    const result = useEditorStore
      .getState()
      .renameCallbackKey("event_success", "event_success_renamed");

    expect(result.success).toBe(true);
    const nodes = useEditorStore.getState().nodes;
    expect(nodes.event_success).toBeUndefined();
    expect(nodes.event_success_renamed).toBeDefined();
    expect(useEditorStore.getState().eventNodes?.event_success).toBeUndefined();
    expect(useEditorStore.getState().eventNodes?.event_success_renamed).toBeDefined();
    expect(
      nodes.router.nodeType === "condition-router" &&
        nodes.router.router.conditions.success.nextTarget.targetKey
    ).toBe("event_success_renamed");
  });

  it("warns instead of silently deleting used callback keys", () => {
    setNodes({
      text_intro: {
        nodeKey: "text_intro",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "text",
          contentText: "Intro",
          onShow: [{
            chipId: "chip_show_intro",
            eventKey: "show_intro",
          }],
        },
      },
    });

    const showToast = vi.fn();
    render(<CallbackKeysTab showToast={showToast} />);

    const row = screen.getByText("show_intro").closest("tr");
    if (!row) {
      throw new Error("Expected callback row");
    }

    fireEvent.click(within(row).getByText("삭제"));

    expect(showToast).toHaveBeenCalledWith(
      "show_intro 키는 1곳에서 사용 중이어서 삭제할 수 없습니다.",
      "warning"
    );
    expect(screen.getByText("show_intro")).toBeInTheDocument();
  });
});
