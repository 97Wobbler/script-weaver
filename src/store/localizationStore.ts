import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ChoiceDialogue, EditorNodeWrapper, NodeWrapper, TemplateDialogues } from "../types/dialogue";
import { runLocalizationSync } from "./services/localizationSync";

// 로컬라이제이션 데이터 타입
export interface LocalizationData {
  [key: string]: string; // key -> 실제 텍스트 매핑
}

// 키 생성 결과 타입
export interface KeyGenerationResult {
  key: string;
  isExisting: boolean; // 기존 키 재사용 여부
  conflictingNodes?: string[]; // 같은 키를 사용하는 노드들
}

export interface KeyGenerationContext {
  templateKey?: string;
  sceneKey?: string;
}

// 키 수정 옵션
export interface KeyUpdateOption {
  updateAll: boolean; // true: 모든 텍스트 함께 변경, false: 새 키로 분리
}

type EditorStateView = {
  /** @deprecated v3.0에서 제거됨 - 하위 호환성 유지 */
  templateData?: TemplateDialogues;
  sceneNodes?: Record<string, unknown>;
  templateName?: string;
  /** @deprecated v3.0에서 제거됨 - 하위 호환성 유지 */
  currentTemplate?: string;
  /** @deprecated v3.0에서 제거됨 - 하위 호환성 유지 */
  currentScene?: string;
  // v3.0: 새로운 통합 nodes 맵
  nodes?: Record<string, NodeWrapper>;
  updateNode?: (nodeKey: string, updates: Partial<NodeWrapper>) => void;
};

interface LocalizationStore {
  // 데이터
  localizationData: LocalizationData;

  // ID 추적 상태 (숫자 기반 키 생성용)
  lastSpeakerId: number;
  lastLineId: number;
  lastChoiceId: number;

  // EditorStore 참조 (실제 저장)
  editorStoreRef: { getState: () => EditorStateView } | EditorStateView | null;

  // 기본 액션들
  setText: (key: string, text: string) => void;
  getText: (key: string) => string | undefined;
  deleteKey: (key: string) => void;

  // 키 자동 생성 시스템 (숫자 ID 기반)
  generateSpeakerKey: (speakerName: string, context?: KeyGenerationContext) => KeyGenerationResult;
  generateTextKey: (text: string, context?: KeyGenerationContext) => KeyGenerationResult;
  generateChoiceKey: (text: string, context?: KeyGenerationContext) => KeyGenerationResult;

  // 중복 텍스트 감지
  findExistingKey: (text: string) => string | null;
  findNodesUsingKey: (key: string) => string[]; // 해당 키를 사용하는 노드들 반환

  // 키 수정 및 분리
  updateKeyText: (oldKey: string, newText: string, option: KeyUpdateOption) => string; // 새 키 반환

  // 일괄 수정
  bulkUpdateText: (key: string, newText: string) => void;

  // 유틸리티
  getAllKeys: () => string[];
  getKeyUsageCount: (key: string) => number;
  getNextId: (keyType: "speaker" | "text" | "choice") => number;

  // 데이터 초기화
  resetLocalization: () => void;
  importLocalizationData: (data: LocalizationData) => void;
  exportLocalizationData: () => LocalizationData;

  // EditorStore 참조 설정 (임시 해결책)
  _setEditorStore: (editorStore: { getState: () => EditorStateView } | EditorStateView) => void;

  // 에디터 데이터로부터 로컬라이제이션 동기화
  syncFromEditor: () => void;
}

// 숫자 ID 기반 키 생성 함수들
const createSpeakerKey = (id: number): string => {
  return `npc_${id}`;
};

const createTextKey = (id: number): string => {
  return `line_${id}`;
};

const createChoiceKey = (id: number): string => {
  return `choice_${id}`;
};

const normalizeKeySegment = (value: string | undefined): string | undefined => {
  const normalized = (value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s./-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");

  return normalized || undefined;
};

const resolveEditorState = (editorRef: LocalizationStore["editorStoreRef"]): EditorStateView | undefined => {
  if (!editorRef) return undefined;
  const hasGetter = typeof (editorRef as { getState?: () => EditorStateView }).getState === "function";
  return hasGetter
    ? (editorRef as { getState: () => EditorStateView }).getState()
    : (editorRef as EditorStateView);
};

const resolveKeyContext = (
  explicitContext: KeyGenerationContext | undefined,
  editorRef: LocalizationStore["editorStoreRef"]
): { templateKey?: string; sceneKey?: string } => {
  const editorState = resolveEditorState(editorRef);
  const templateCandidate =
    explicitContext?.templateKey ||
    (editorState?.currentTemplate && editorState.currentTemplate !== "default" ? editorState.currentTemplate : undefined) ||
    editorState?.templateName;
  const sceneCandidate =
    explicitContext?.sceneKey ||
    editorState?.currentScene ||
    "main";

  return {
    templateKey: normalizeKeySegment(templateCandidate),
    sceneKey: normalizeKeySegment(sceneCandidate),
  };
};

const createScopedKey = (
  localizationData: LocalizationData,
  prefix: string,
  kind: "npc" | "line" | "choice"
): string => {
  const keyPrefix = `${prefix}_${kind}_`;
  const maxId = Object.keys(localizationData).reduce((max, key) => {
    if (!key.startsWith(keyPrefix)) return max;
    const suffix = key.slice(keyPrefix.length);
    if (!/^\d+$/.test(suffix)) return max;
    return Math.max(max, Number(suffix));
  }, 0);

  return `${keyPrefix}${maxId + 1}`;
};

const createLocalizationDialogueUpdate = (
  nodeWrapper: NodeWrapper,
  key: string,
  newText: string
): Partial<NodeWrapper> | undefined => {
  if (nodeWrapper.nodeType !== "dialogue") return undefined;

  const dialogue = nodeWrapper.dialogue;
  let nextDialogue = dialogue;
  let changed = false;

  if (dialogue.speakerKeyRef === key && dialogue.speakerText !== newText) {
    nextDialogue = { ...nextDialogue, speakerText: newText };
    changed = true;
  }

  if (dialogue.textKeyRef === key && dialogue.contentText !== newText) {
    nextDialogue = { ...nextDialogue, contentText: newText };
    changed = true;
  }

  if (dialogue.type === "choice") {
    let choices = dialogue.choices;
    let choicesChanged = false;

    Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
      if (choice.textKeyRef !== key || choice.choiceText === newText) return;
      choices = {
        ...choices,
        [choiceKey]: {
          ...choice,
          choiceText: newText,
        },
      };
      choicesChanged = true;
    });

    if (choicesChanged) {
      nextDialogue = {
        ...nextDialogue,
        choices,
      } as ChoiceDialogue;
      changed = true;
    }
  }

  return changed ? { dialogue: nextDialogue } as Partial<NodeWrapper> : undefined;
};

export const useLocalizationStore = create<LocalizationStore>()(
  persist(
    (set, get) => ({
      localizationData: {},

      lastSpeakerId: 0,
      lastLineId: 0,
      lastChoiceId: 0,

      editorStoreRef: null,

      setText: (key, text) => {
        set((state) => ({
          localizationData: {
            ...state.localizationData,
            [key]: text,
          },
        }));
      },

      getText: (key) => {
        const state = get();
        return state.localizationData[key];
      },

      deleteKey: (key) =>
        set((state) => {
          const newData = { ...state.localizationData };
          delete newData[key];
          return { localizationData: newData };
        }),

      generateSpeakerKey: (speakerName, context) => {
        const state = get();
        const existingKey = get().findExistingKey(speakerName);

        if (existingKey) {
          return {
            key: existingKey,
            isExisting: true,
            conflictingNodes: get().findNodesUsingKey(existingKey),
          };
        }

        const resolvedContext = resolveKeyContext(context, state.editorStoreRef);
        const nextId = state.lastSpeakerId + 1;
        const newKey = resolvedContext.templateKey
          ? createScopedKey(state.localizationData, resolvedContext.templateKey, "npc")
          : createSpeakerKey(nextId);

        // ID 증가
        set((prevState) => ({
          ...prevState,
          lastSpeakerId: nextId,
        }));

        return {
          key: newKey,
          isExisting: false,
        };
      },

      generateTextKey: (text, context) => {
        const state = get();
        const existingKey = get().findExistingKey(text);

        if (existingKey) {
          return {
            key: existingKey,
            isExisting: true,
            conflictingNodes: get().findNodesUsingKey(existingKey),
          };
        }

        const resolvedContext = resolveKeyContext(context, state.editorStoreRef);
        const nextId = state.lastLineId + 1;
        const newKey = resolvedContext.templateKey && resolvedContext.sceneKey
          ? createScopedKey(state.localizationData, `${resolvedContext.templateKey}_${resolvedContext.sceneKey}`, "line")
          : createTextKey(nextId);

        // ID 증가
        set((prevState) => ({
          ...prevState,
          lastLineId: nextId,
        }));

        return {
          key: newKey,
          isExisting: false,
        };
      },

      generateChoiceKey: (text, context) => {
        const state = get();
        const existingKey = get().findExistingKey(text);

        if (existingKey) {
          return {
            key: existingKey,
            isExisting: true,
            conflictingNodes: get().findNodesUsingKey(existingKey),
          };
        }

        const resolvedContext = resolveKeyContext(context, state.editorStoreRef);
        const nextId = state.lastChoiceId + 1;
        const newKey = resolvedContext.templateKey && resolvedContext.sceneKey
          ? createScopedKey(state.localizationData, `${resolvedContext.templateKey}_${resolvedContext.sceneKey}`, "choice")
          : createChoiceKey(nextId);

        // ID 증가
        set((prevState) => ({
          ...prevState,
          lastChoiceId: nextId,
        }));

        return {
          key: newKey,
          isExisting: false,
        };
      },

      findExistingKey: (text) => {
        const state = get();
        for (const [key, value] of Object.entries(state.localizationData)) {
          if (value === text) {
            return key;
          }
        }
        return null;
      },

      findNodesUsingKey: (key) => {
        // EditorStore와 연동하여 해당 키를 사용하는 노드들 찾기
        const editorRef = get().editorStoreRef;
        if (!editorRef) return [];
        const hasGetter = typeof (editorRef as { getState?: () => EditorStateView }).getState === "function";
        const editorState: EditorStateView = hasGetter
          ? (editorRef as { getState: () => EditorStateView }).getState()
          : (editorRef as EditorStateView);
        const nodes: string[] = [];
        const nodeMap = editorState?.nodes || {};
        Object.entries(nodeMap).forEach(([nodeKey, nodeWrapper]) => {
          const node = nodeWrapper as { nodeType?: string; dialogue?: EditorNodeWrapper["dialogue"] };
          if (node.nodeType !== "dialogue" || !node.dialogue) return;

          const dialogue = node.dialogue;

          if (dialogue.speakerKeyRef === key) {
            nodes.push(`${nodeKey} (화자)`);
          }

          if (dialogue.textKeyRef === key) {
            nodes.push(`${nodeKey} (내용)`);
          }

          if (dialogue.type === "choice" && dialogue.choices) {
            Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
              if (choice.textKeyRef === key) {
                nodes.push(`${nodeKey} (선택지: ${choiceKey})`);
              }
            });
          }
        });

        if (nodes.length > 0) return nodes;

        const templateData = editorState?.templateData as TemplateDialogues | undefined;
        if (!templateData) return [];

        Object.entries(templateData).forEach(([templateKey, template]) => {
          Object.entries(template).forEach(([sceneKey, scene]) => {
            Object.entries(scene).forEach(([nodeKey, nodeWrapper]: [string, EditorNodeWrapper]) => {
              const dialogue = nodeWrapper.dialogue;

              // 화자 키 검증
              if (dialogue.speakerKeyRef === key) {
                nodes.push(`${templateKey}/${sceneKey}/${nodeKey} (화자)`);
              }

              // 텍스트 키 검증
              if (dialogue.textKeyRef === key) {
                nodes.push(`${templateKey}/${sceneKey}/${nodeKey} (내용)`);
              }

              // 선택지 키 검증
              if (dialogue.type === "choice" && dialogue.choices) {
                Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
                  if (choice.textKeyRef === key) {
                    nodes.push(`${templateKey}/${sceneKey}/${nodeKey} (선택지: ${choiceKey})`);
                  }
                });
              }
            });
          });
        });

        return nodes;
      },

      updateKeyText: (oldKey, newText, option) => {

        if (option.updateAll) {
          // 모든 텍스트 함께 변경 - 기존 키의 텍스트만 업데이트
          get().setText(oldKey, newText);
          return oldKey;
        } else {
          // 새 키로 분리 - 기존 키는 그대로 두고 새 키 생성
          const existingKey = get().findExistingKey(newText);
          if (existingKey) {
            return existingKey;
          } else {
            // 키 타입에 따라 적절한 새 키 생성
            let newKey: string;
            if (oldKey.startsWith("npc_")) {
              newKey = get().generateSpeakerKey(newText).key;
            } else if (oldKey.startsWith("line_")) {
              newKey = get().generateTextKey(newText).key;
            } else if (oldKey.startsWith("choice_")) {
              newKey = get().generateChoiceKey(newText).key;
            } else {
              // 기본값으로 line 타입 사용
              newKey = get().generateTextKey(newText).key;
            }

            get().setText(newKey, newText);
            return newKey;
          }
        }
      },

      bulkUpdateText: (key, newText) => {
        get().setText(key, newText);

        const editorState = resolveEditorState(get().editorStoreRef);
        if (!editorState?.nodes || typeof editorState.updateNode !== "function") return;

        Object.entries(editorState.nodes).forEach(([nodeKey, nodeWrapper]) => {
          const updates = createLocalizationDialogueUpdate(nodeWrapper, key, newText);
          if (updates) {
            editorState.updateNode?.(nodeKey, updates);
          }
        });
      },

      getAllKeys: () => {
        const state = get();
        return Object.keys(state.localizationData);
      },

      getKeyUsageCount: (key) => {
        return get().findNodesUsingKey(key).length;
      },

      getNextId: (keyType: "speaker" | "text" | "choice") => {
        const state = get();
        if (keyType === "speaker") {
          return state.lastSpeakerId + 1;
        } else if (keyType === "text") {
          return state.lastLineId + 1;
        } else if (keyType === "choice") {
          return state.lastChoiceId + 1;
        }
        return 0;
      },

      resetLocalization: () =>
        set({
          localizationData: {},
          lastSpeakerId: 0,
          lastLineId: 0,
          lastChoiceId: 0,
        }),

      importLocalizationData: (data) => set({ localizationData: data }),

      exportLocalizationData: () => {
        const state = get();
        return state.localizationData;
      },

      // EditorStore 참조 설정 (임시 해결책)
      _setEditorStore: (editorStore) => {
        set((state) => ({
          ...state,
          editorStoreRef: editorStore,
        }));
      },

      // 에디터 데이터로부터 로컬라이제이션 동기화
      syncFromEditor: () => {
        const editorRef = get().editorStoreRef;
        if (!editorRef) return;
        const hasGetter = typeof (editorRef as { getState?: () => EditorStateView }).getState === "function";
        const editor: EditorStateView = hasGetter
          ? (editorRef as { getState: () => EditorStateView }).getState()
          : (editorRef as EditorStateView);
        const { localizationData } = runLocalizationSync({
          templateData: editor.templateData || {},
          sceneNodes: editor.sceneNodes as Record<string, { scene?: { key?: string; startNodeKey?: string } }> | undefined,
          templateName: editor.templateName,
          currentTemplate: editor.currentTemplate || "",
          currentScene: editor.currentScene || "",
        });
        if (Object.keys(localizationData).length === 0) return;
        set((state) => ({ localizationData, lastSpeakerId: state.lastSpeakerId || 0, lastLineId: state.lastLineId || 0, lastChoiceId: state.lastChoiceId || 0 }));
      },
    }),
    {
      name: "localization-store",
      version: 1,
      onRehydrateStorage: () => (state) => {
        // localStorage에서 복원된 데이터가 있는지 확인
        const storedData = localStorage.getItem('script-weaver-localization');
        if (!storedData || storedData === '{}') {
          // 저장된 데이터가 없으면 완전히 초기화
          if (state) {
            state.localizationData = {};
            state.lastSpeakerId = 0;
            state.lastLineId = 0;
            state.lastChoiceId = 0;
          }
        }
      },
    }
  )
);
