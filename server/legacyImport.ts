import type { Dialogue, NodeWrapper } from "../src/types/dialogue";
import type { ZepQuizLegacyDialogue, ZepQuizLegacyJSON } from "../src/utils/importExport";

export const importZepQuizLegacyJSON = (artifact: ZepQuizLegacyJSON): Record<string, NodeWrapper> => {
  const nodes: Record<string, NodeWrapper> = {};

  Object.entries(artifact.content).forEach(([sceneKey, scene], sceneIndex) => {
    const nodeKeys = Object.keys(scene);
    const sceneNodeKey = `scene_${sceneKey}`;
    nodes[sceneNodeKey] = {
      nodeKey: sceneNodeKey,
      nodeType: "scene",
      scene: {
        key: sceneKey,
        startNodeKey: nodeKeys[0],
      },
      position: { x: 0, y: sceneIndex * 260 },
    };

    Object.entries(scene).forEach(([nodeKey, dialogue], nodeIndex) => {
      nodes[nodeKey] = {
        nodeKey,
        nodeType: "dialogue",
        dialogue: toScriptWeaverDialogue(dialogue),
        position: { x: 260 + nodeIndex * 260, y: sceneIndex * 260 },
      };
    });
  });

  return nodes;
};

const toScriptWeaverDialogue = (dialogue: ZepQuizLegacyDialogue): Dialogue => {
  const base = {
    type: dialogue.type,
    speakerKeyRef: dialogue.speakerKey,
    textKeyRef: dialogue.textKey,
    isSkippable: dialogue.isSkippable,
    speed: dialogue.speed?.toUpperCase() as Dialogue["speed"],
  };

  if (dialogue.type === "choice") {
    return {
      ...base,
      type: "choice",
      choices: Object.fromEntries(
        Object.entries(dialogue.choices || {}).map(([choiceKey, choice]) => [
          choiceKey,
          {
            choiceText: "",
            textKeyRef: choice.textKey,
            nextNodeKey: choice.nextNodeKey || "",
            onSelectedCallbackKey: choice.onSelectCallbackKey,
            ...(choice.params ? { params: choice.params } : {}),
          },
        ])
      ),
      shuffle: dialogue.shuffle,
    };
  }

  if (dialogue.type === "input") {
    return {
      ...base,
      type: "input",
      ...(dialogue.onSubmitCallbackKey
        ? {
            nextTarget: {
              targetType: "event",
              targetKey: dialogue.onSubmitCallbackKey,
            },
          }
        : {}),
    };
  }

  return {
    ...base,
    type: "text",
    nextNodeKey: dialogue.nextNodeKey,
  };
};
