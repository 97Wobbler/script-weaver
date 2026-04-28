import { describe, expect, it } from "vitest";
import { exportToZepQuizLegacyJSON, type ZepQuizLegacyExportWarning } from "@/utils/importExport";
import type { NodeWrapper } from "@/types/dialogue";

const position = { x: 0, y: 0 };

describe("ZEP Quiz legacy JSON export", () => {
  it("exports a text-only scene using original scene and node keys", () => {
    const nodes: Record<string, NodeWrapper> = {
      scene_intro: {
        nodeKey: "scene_intro",
        nodeType: "scene",
        scene: {
          key: "intro",
          startNodeKey: "intro_01",
        },
        position,
      },
      intro_01: {
        nodeKey: "intro_01",
        nodeType: "dialogue",
        dialogue: {
          type: "text",
          speakerKeyRef: "npc_guide",
          textKeyRef: "intro_line_01",
          nextNodeKey: "intro_02",
          speed: "NORMAL",
        },
        position,
      },
      intro_02: {
        nodeKey: "intro_02",
        nodeType: "dialogue",
        dialogue: {
          type: "text",
          speakerKeyRef: "npc_guide",
          textKeyRef: "intro_line_02",
        },
        position,
      },
    };

    expect(exportToZepQuizLegacyJSON(nodes)).toEqual({
      content: {
        intro: {
          intro_01: {
            type: "text",
            speakerKey: "npc_guide",
            textKey: "intro_line_01",
            nextNodeKey: "intro_02",
            speed: "normal",
          },
          intro_02: {
            type: "text",
            speakerKey: "npc_guide",
            textKey: "intro_line_02",
          },
        },
      },
      metadata: {
        localizeKeys: ["intro_line_01", "intro_line_02", "npc_guide"],
      },
    });
  });

  it("exports choice branches and choice localization keys", () => {
    const nodes: Record<string, NodeWrapper> = {
      scene_branch: {
        nodeKey: "scene_branch",
        nodeType: "scene",
        scene: {
          key: "branch",
          startNodeKey: "branch_choice",
        },
        position,
      },
      branch_choice: {
        nodeKey: "branch_choice",
        nodeType: "dialogue",
        dialogue: {
          type: "choice",
          speakerKeyRef: "npc_guide",
          textKeyRef: "branch_prompt",
          choices: {
            accept: {
              choiceText: "Accept",
              textKeyRef: "branch_choice_accept",
              nextNodeKey: "branch_accept",
              onSelectedCallbackKey: "accept_selected",
            },
            decline: {
              choiceText: "Decline",
              textKeyRef: "branch_choice_decline",
              nextNodeKey: "branch_decline",
            },
          },
          shuffle: true,
        },
        position,
      },
      branch_accept: {
        nodeKey: "branch_accept",
        nodeType: "dialogue",
        dialogue: {
          type: "text",
          textKeyRef: "branch_accept_line",
        },
        position,
      },
      branch_decline: {
        nodeKey: "branch_decline",
        nodeType: "dialogue",
        dialogue: {
          type: "text",
          textKeyRef: "branch_decline_line",
        },
        position,
      },
    };

    const exported = exportToZepQuizLegacyJSON(nodes);

    expect(exported.content.branch.branch_choice).toEqual({
      type: "choice",
      speakerKey: "npc_guide",
      textKey: "branch_prompt",
      choices: {
        accept: {
          textKey: "branch_choice_accept",
          nextNodeKey: "branch_accept",
          onSelectCallbackKey: "accept_selected",
        },
        decline: {
          textKey: "branch_choice_decline",
          nextNodeKey: "branch_decline",
        },
      },
      shuffle: true,
    });
    expect(Object.keys(exported.content.branch)).toEqual(["branch_choice", "branch_accept", "branch_decline"]);
    expect(exported.metadata.localizeKeys).toEqual([
      "branch_accept_line",
      "branch_choice_accept",
      "branch_choice_decline",
      "branch_decline_line",
      "branch_prompt",
      "npc_guide",
    ]);
  });

  it("exports input callback from event targets and warns about unsupported legacy fields", () => {
    const warnings: ZepQuizLegacyExportWarning[] = [];
    const nodes: Record<string, NodeWrapper> = {
      scene_input: {
        nodeKey: "scene_input",
        nodeType: "scene",
        scene: {
          key: "password",
          startNodeKey: "password_input",
        },
        position,
      },
      password_input: {
        nodeKey: "password_input",
        nodeType: "dialogue",
        dialogue: {
          type: "input",
          speakerKeyRef: "npc_guard",
          textKeyRef: "password_prompt",
          placeholder: "Code",
          maxLength: 6,
          pattern: "^[0-9]+$",
          metadata: [{ type: "sfx", key: "keypad" }],
          onShow: [{ chipId: "chip_1", eventKey: "flash_keypad" }],
          nextTarget: {
            targetType: "event",
            targetKey: "submit_password",
          },
        },
        position,
      },
      submit_password: {
        nodeKey: "submit_password",
        nodeType: "event",
        event: {
          eventKey: "onSubmitPassword",
        },
        position,
      },
      router_password: {
        nodeKey: "router_password",
        nodeType: "condition-router",
        router: {
          type: "condition-router",
          conditions: {},
          position,
        },
        position,
      },
    };

    const exported = exportToZepQuizLegacyJSON(nodes, {}, { onWarning: (warning) => warnings.push(warning) });

    expect(exported).toEqual({
      content: {
        password: {
          password_input: {
            type: "input",
            speakerKey: "npc_guard",
            textKey: "password_prompt",
            onSubmitCallbackKey: "onSubmitPassword",
          },
        },
      },
      metadata: {
        localizeKeys: ["npc_guard", "password_prompt"],
      },
    });
    expect(warnings.map((warning) => warning.field || warning.nodeKey)).toEqual([
      "router_password",
      "onShow",
      "metadata",
      "placeholder",
      "maxLength",
      "pattern",
    ]);
  });
});
