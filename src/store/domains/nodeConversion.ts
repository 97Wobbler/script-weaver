import type { ChoiceDialogue, Dialogue, InputDialogue, TextDialogue } from "../../types/dialogue";

export type ConvertibleDialogueType = "text" | "choice" | "input";

interface BuildConvertedDialogueOptions {
  createDefaultChoices: () => ChoiceDialogue["choices"];
}

const extractNextNodeKey = (dialogue: Dialogue): string => {
  if (dialogue.type === "text") {
    return dialogue.nextNodeKey || "";
  }

  if (dialogue.type === "choice") {
    const firstChoiceKey = Object.keys(dialogue.choices)[0];
    return firstChoiceKey ? dialogue.choices[firstChoiceKey].nextNodeKey : "";
  }

  const nextTarget = dialogue.nextTarget;
  return nextTarget?.targetType === "dialogue" ? nextTarget.targetKey : "";
};

export const buildConvertedDialogue = (
  currentDialogue: Dialogue,
  targetType: ConvertibleDialogueType,
  options: BuildConvertedDialogueOptions
): Dialogue => {
  const commonFields = {
    speakerText: currentDialogue.speakerText,
    contentText: currentDialogue.contentText,
    speakerKeyRef: currentDialogue.speakerKeyRef,
    textKeyRef: currentDialogue.textKeyRef,
    speed: currentDialogue.speed,
    isSkippable: currentDialogue.isSkippable,
    onTrySkipTarget: currentDialogue.onTrySkipTarget,
    onShow: currentDialogue.onShow,
    metadata: currentDialogue.metadata,
  };
  const nextNodeKey = extractNextNodeKey(currentDialogue);

  if (targetType === "text") {
    return {
      ...commonFields,
      type: "text",
      nextNodeKey,
    } as TextDialogue;
  }

  if (targetType === "choice") {
    const choices = options.createDefaultChoices();
    if (nextNodeKey) {
      choices.choice_1.nextNodeKey = nextNodeKey;
    }

    return {
      ...commonFields,
      type: "choice",
      choices,
      shuffle: false,
    } as ChoiceDialogue;
  }

  return {
    ...commonFields,
    type: "input",
    placeholder: "",
    maxLength: 100,
    nextTarget: nextNodeKey
      ? {
          targetType: "dialogue",
          targetKey: nextNodeKey,
        }
      : undefined,
  } as InputDialogue;
};
