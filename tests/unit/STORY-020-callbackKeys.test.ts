import { describe, expect, it } from "vitest";
import { inventoryCallbackKeys } from "@/utils/callbackKeys";
import type { NodeWrapper } from "@/types/dialogue";

const position = { x: 0, y: 0 };

describe("STORY-020: callback key inventory", () => {
  it("includes event node keys and dialogue/choice callback references", () => {
    const nodes: Record<string, NodeWrapper> = {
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
    };

    const inventory = inventoryCallbackKeys(nodes);

    expect(inventory).toEqual([
      {
        key: "choice_accept",
        type: "choice.onSelected",
        usages: [
          {
            nodeKey: "choice_menu",
            field: "dialogue.choices.accept.onSelectedCallbackKey",
          },
        ],
      },
      {
        key: "show_intro",
        type: "dialogue.onShow",
        usages: [
          {
            nodeKey: "text_intro",
            field: "dialogue.onShow[0].eventKey",
          },
        ],
      },
      {
        key: "skip_callback",
        type: "dialogue.onTrySkip",
        description: "skip requested",
        usages: [
          {
            nodeKey: "text_intro",
            field: "dialogue.onTrySkipTarget",
            relatedNodeKey: "event_skip",
          },
        ],
      },
      {
        key: "skip_callback",
        type: "event",
        description: "skip requested",
        usages: [
          {
            nodeKey: "event_skip",
            field: "event.eventKey",
          },
        ],
      },
    ]);
  });

  it("identifies usage locations for condition-router childless event callbacks", () => {
    const nodes: Record<string, NodeWrapper> = {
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
          defaultNextTarget: {
            targetType: "event",
            targetKey: "event_default",
          },
        },
      },
      event_default: {
        nodeKey: "event_default",
        nodeType: "event",
        position,
        event: {
          eventKey: "default_event_key",
          description: "fallback event",
        },
      },
      event_success: {
        nodeKey: "event_success",
        nodeType: "event",
        position,
        event: {
          eventKey: "success_event_key",
          description: "success event",
        },
      },
    };

    expect(inventoryCallbackKeys(nodes)).toContainEqual({
      key: "event_success",
      type: "condition.callback",
      description: "success event",
      usages: [
        {
          nodeKey: "router",
          field: "router.conditions.success.nextTarget",
          relatedNodeKey: "event_success",
        },
      ],
    });
    expect(inventoryCallbackKeys(nodes)).toContainEqual({
      key: "event_default",
      type: "condition.defaultCallback",
      description: "fallback event",
      usages: [
        {
          nodeKey: "router",
          field: "router.defaultNextTarget",
          relatedNodeKey: "event_default",
        },
      ],
    });
  });

  it("includes derived onEnter and onExit callback keys when graph shape implies them", () => {
    const nodes: Record<string, NodeWrapper> = {
      event_enter: {
        nodeKey: "event_enter",
        nodeType: "event",
        position,
        event: {
          eventKey: "enter_scene",
          description: "before line",
        },
        childNodeKey: "line",
      },
      line: {
        nodeKey: "line",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "text",
          contentText: "Line",
          nextNodeKey: "event_exit",
        },
      },
      event_exit: {
        nodeKey: "event_exit",
        nodeType: "event",
        position,
        event: {
          eventKey: "exit_scene",
          description: "after line",
        },
      },
      choice: {
        nodeKey: "choice",
        nodeType: "dialogue",
        position,
        dialogue: {
          type: "choice",
          contentText: "Pick",
          choices: {
            first: {
              choiceText: "First",
              nextNodeKey: "event_choice_exit",
            },
          },
        },
      },
      event_choice_exit: {
        nodeKey: "event_choice_exit",
        nodeType: "event",
        position,
        event: {
          eventKey: "choice_exit",
          description: "choice done",
        },
      },
    };

    const inventory = inventoryCallbackKeys(nodes);

    expect(inventory).toContainEqual({
      key: "enter_scene",
      type: "onEnter",
      description: "before line",
      usages: [
        {
          nodeKey: "line",
          field: "onEnterCallbackKey",
          relatedNodeKey: "event_enter",
        },
      ],
    });
    expect(inventory).toContainEqual({
      key: "exit_scene",
      type: "onExit",
      description: "after line",
      usages: [
        {
          nodeKey: "line",
          field: "onExitCallbackKey",
          relatedNodeKey: "event_exit",
        },
      ],
    });
    expect(inventory).toContainEqual({
      key: "choice_exit",
      type: "onExit",
      description: "choice done",
      usages: [
        {
          nodeKey: "choice",
          field: "onExitCallbackKey",
          relatedNodeKey: "event_choice_exit",
        },
      ],
    });
  });
});
