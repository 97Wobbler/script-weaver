import type { EditorState, TemplateDialogues, ValidationResult } from "../../types/dialogue";
import type { IEditorStore, ICoreServices } from "../types/editorTypes";
import { exportToJSONV3, exportToGameJSON as exportToGameJSONUtil, exportToCSVV3, importFromJSON as importFromJSONUtil, validateTemplateData } from "../../utils/importExport";
import { useLocalizationStore } from "../localizationStore";
import { migrateTemplateData, needsMigration } from "../../utils/migration";

/**
 * Project Domain - 프로젝트 및 데이터 관리
 *
 * ## 📋 주요 책임
 * - **프로젝트 설정**: 현재 템플릿/씬 전환 및 관리
 * - **구조 생성**: 새 템플릿/씬 생성 및 초기화
 * - **데이터 검증**: 개별 씬 및 전체 프로젝트 유효성 검사
 * - **Import/Export**: JSON/CSV 형식의 데이터 가져오기/내보내기
 * - **데이터 관리**: 초기화, 로컬 저장소 관리, 마이그레이션
 *
 * ## 🔄 의존성 관리
 * - **Core Services**: 히스토리 기록 (검증 제외, 독립적 동작)
 * - **LocalizationStore**: Import/Export 시 텍스트 데이터 동기화
 * - **Migration Utils**: 레거시 데이터 구조 업그레이드
 * - **독립성**: 다른 도메인과 순환 의존성 없음
 *
 * ## 🎯 핵심 특징
 * - **구조 보장**: 템플릿/씬 존재 보장 및 자동 생성
 * - **검증 시스템**: 노드 참조 무결성 및 연결 관계 검증
 * - **양방향 동기화**: EditorStore ↔ LocalizationStore 일관성
 * - **마이그레이션 지원**: 이전 버전 데이터 자동 업그레이드
 * - **에러 핸들링**: 안전한 Import 실패 처리 및 복구
 *
 * @description 9개 public 메서드 + 헬퍼 함수들
 */
export interface IProjectDomain {
  // ===== 기본 액션 =====
  setCurrentTemplate: (templateKey: string) => void;
  setCurrentScene: (sceneKey: string) => void;

  // ===== 템플릿/씬 관리 =====
  createTemplate: (templateKey: string) => void;
  createScene: (templateKey: string, sceneKey: string) => void;

  // ===== 검증 액션 =====
  validateCurrentScene: () => { isValid: boolean; errors: string[] };
  validateAllData: () => ValidationResult;

  // ===== Import/Export 액션 =====
  exportToJSON: () => string;
  exportToCSV: () => { dialogue: string; localization: string };
  importFromJSON: (jsonString: string) => void;

  // ===== 데이터 관리 액션 =====
  resetEditor: () => void;
  loadFromLocalStorage: () => void;
  migrateToNewArchitecture: () => void;
}

// ===== 헬퍼 함수들 =====

/**
 * 빈 씬을 생성합니다.
 */
const createEmptyScene = () => ({});

/**
 * 기본 템플릿을 생성합니다.
 */
const createEmptyTemplate = (): TemplateDialogues => ({
  main: createEmptyScene(),
});

/**
 * 템플릿이 존재하지 않으면 생성합니다.
 */
const ensureTemplateExists = (templateData: TemplateDialogues, templateKey: string): TemplateDialogues => {
  if (!templateData[templateKey]) {
    return {
      ...templateData,
      [templateKey]: createEmptyTemplate()[templateKey] || createEmptyScene(),
    };
  }
  return templateData;
};

/**
 * 씬이 존재하지 않으면 생성합니다.
 */
const ensureSceneExists = (templateData: TemplateDialogues, templateKey: string, sceneKey: string): TemplateDialogues => {
  const updatedTemplateData = ensureTemplateExists(templateData, templateKey);

  if (!updatedTemplateData[templateKey][sceneKey]) {
    return {
      ...updatedTemplateData,
      [templateKey]: {
        ...updatedTemplateData[templateKey],
        [sceneKey]: createEmptyScene(),
      },
    };
  }
  return updatedTemplateData;
};

/**
 * 씬에서 노드를 조회합니다.
 */
const getNode = (scene: Record<string, unknown>, nodeKey: string) => {
  return scene[nodeKey];
};

// Project Domain 구현
export const createProjectDomain = (
  get: () => IEditorStore,
  set: (partial: Partial<IEditorStore>) => void,
  coreServices: ICoreServices,
  updateLocalizationStoreRef: () => void,
  initialState: EditorState
): IProjectDomain => {
  return {
    // 기본 설정
    setCurrentTemplate: (templateKey: string) => {
      set({ currentTemplate: templateKey });
      updateLocalizationStoreRef();
    },

    setCurrentScene: (sceneKey: string) => {
      set({ currentScene: sceneKey });
      updateLocalizationStoreRef();
    },

    // 템플릿/씬 관리
    createTemplate: (templateKey: string) => {
      const state = get();
      set({
        templateData: ensureTemplateExists(state.templateData || {}, templateKey),
      });
    },

    createScene: (templateKey: string, sceneKey: string) => {
      const state = get();
      set({
        templateData: ensureSceneExists(state.templateData || {}, templateKey, sceneKey),
      });
    },

    // 검증
    validateCurrentScene: () => {
      const state = get();
      const currentScene = state.templateData?.[state.currentTemplate || ""]?.[state.currentScene || ""];
      const errors: string[] = [];

      if (!currentScene) {
        return { isValid: false, errors: ["현재 씬이 존재하지 않습니다."] };
      }

      Object.entries(currentScene).forEach(([nodeKey, node]) => {
        const dialogue = (node as any).dialogue;

        // 기본 필드 검증
        if (!dialogue.contentText?.trim() && !dialogue.textKeyRef?.trim()) {
          errors.push(`노드 ${nodeKey}: 내용 텍스트가 비어있습니다.`);
        }

        // 타입별 검증
        if (dialogue.type === "text") {
          // 텍스트 노드는 nextNodeKey가 있어야 함 (또는 마지막 노드)
          if (dialogue.nextNodeKey && !getNode(currentScene, dialogue.nextNodeKey)) {
            errors.push(`노드 ${nodeKey}: 존재하지 않는 노드 '${dialogue.nextNodeKey}'를 참조합니다.`);
          }
        } else if (dialogue.type === "choice") {
          // 선택지 노드는 최소 1개의 선택지가 있어야 함
          const choiceCount = Object.keys(dialogue.choices).length;
          if (choiceCount === 0) {
            errors.push(`노드 ${nodeKey}: 선택지가 없습니다.`);
          }

          // 각 선택지의 nextNodeKey 검증
          Object.entries(dialogue.choices).forEach(([choiceKey, choice]) => {
            const c = choice as any;
            if (!c.nextNodeKey) {
              errors.push(`노드 ${nodeKey}, 선택지 ${choiceKey}: nextNodeKey가 비어있습니다.`);
            } else if (!getNode(currentScene, c.nextNodeKey)) {
              errors.push(`노드 ${nodeKey}, 선택지 ${choiceKey}: 존재하지 않는 노드 '${c.nextNodeKey}'를 참조합니다.`);
            }
          });
        }
      });

      return {
        isValid: errors.length === 0,
        errors,
      };
    },

    validateAllData: () => {
      const state = get();
      return validateTemplateData(state.templateData || {});
    },

    // Import/Export - LocalizationStore 연동 (v3.0: nodes 기반)
    exportToJSON: () => {
      const state = get();
      const localizationStore = useLocalizationStore.getState();
      const localizationData = localizationStore.exportLocalizationData();

      // v3.0: nodes 구조 export
      return exportToJSONV3(state.templateName, state.nodes, localizationData);
    },

    // STORY-011: v3.0 CSV Export 사용
    exportToCSV: () => {
      const state = get();
      const localizationStore = useLocalizationStore.getState();
      const localizationData = localizationStore.exportLocalizationData();
      return exportToCSVV3(state.nodes, localizationData);
    },

    importFromJSON: (jsonString: string) => {
      const importResult = importFromJSONUtil(jsonString);

      // STORY-014: v3.0 형식인 경우 중복 키 검증
      if (importResult.nodes) {
        // 씬/이벤트 노드 키 중복 검증
        const sceneNodes: import("../types/dialogue").SceneNodeWrapper[] = [];
        const eventNodes: import("../types/dialogue").EventNodeWrapper[] = [];
        
        Object.values(importResult.nodes).forEach((node) => {
          if (node.nodeType === "scene") {
            sceneNodes.push(node as import("../types/dialogue").SceneNodeWrapper);
          } else if (node.nodeType === "event") {
            eventNodes.push(node as import("../types/dialogue").EventNodeWrapper);
          }
        });

        // 중복 키 검증 (간단한 버전 - 경고만 출력)
        const sceneKeys = new Map<string, string[]>();
        const eventKeys = new Map<string, string[]>();
        
        sceneNodes.forEach((node) => {
          const sceneKey = node.scene?.key;
          if (sceneKey) {
            if (!sceneKeys.has(sceneKey)) {
              sceneKeys.set(sceneKey, []);
            }
            sceneKeys.get(sceneKey)!.push(node.nodeKey);
          }
        });

        eventNodes.forEach((node) => {
          const eventKey = node.event?.eventKey;
          if (eventKey) {
            if (!eventKeys.has(eventKey)) {
              eventKeys.set(eventKey, []);
            }
            eventKeys.get(eventKey)!.push(node.nodeKey);
          }
        });

        // 중복 키 경고 출력
        const warnings: string[] = [];
        sceneKeys.forEach((nodeKeys, sceneKey) => {
          if (nodeKeys.length > 1) {
            warnings.push(`씬 키 중복: "${sceneKey}"가 ${nodeKeys.length}개 노드에서 사용됨`);
          }
        });
        eventKeys.forEach((nodeKeys, eventKey) => {
          if (nodeKeys.length > 1) {
            warnings.push(`이벤트 키 중복: "${eventKey}"가 ${nodeKeys.length}개 노드에서 사용됨`);
          }
        });

        if (warnings.length > 0) {
          console.warn("⚠️ Import 시 중복 키 감지:", warnings);
          // 경고만 출력하고 계속 진행 (자동 정정은 붙여넣기 시점에만 수행)
        }

        set({
          nodes: importResult.nodes,
          templateName: importResult.templateName || "Untitled Project",
          templateData: {}, // v3.0은 templateData 사용 안함
          currentTemplate: "default",
          currentScene: "main",
          selectedNodeKey: undefined,
          selectedNodeKeys: new Set<string>(),
          // 히스토리 초기화 (v3.0: nodes 포함)
          history: [
            {
              templateData: {},
              localizationData: importResult.localizationData,
              nodes: JSON.parse(JSON.stringify(importResult.nodes)),
              timestamp: Date.now(),
              action: "JSON 파일 Import (v3.0)",
            },
          ],
          historyIndex: 0,
          isUndoRedoInProgress: false,
        });
      } else {
        // v2.0 또는 레거시 형식
        // STORY-011: Import된 localizationData 사용 (기존 스토어 데이터 대신)
        set({
          templateData: importResult.templateData,
          currentTemplate: Object.keys(importResult.templateData)[0] || "default",
          currentScene: "main",
          selectedNodeKey: undefined,
          selectedNodeKeys: new Set<string>(),
          // 히스토리 초기화 (v2.0: nodes 없음)
          history: [
            {
              templateData: JSON.parse(JSON.stringify(importResult.templateData)),
              localizationData: importResult.localizationData, // 수정: Import된 데이터 사용
              nodes: {}, // v2.0 호환성: 빈 nodes
              timestamp: Date.now(),
              action: "JSON 파일 Import",
            },
          ],
          historyIndex: 0,
          isUndoRedoInProgress: false,
        });
      }

      // LocalizationStore 업데이트
      const localizationStore = useLocalizationStore.getState();
      localizationStore.importLocalizationData(importResult.localizationData);

      // 마이그레이션이 필요한 경우 실행
      if (importResult.needsMigration) {
        get().migrateToNewArchitecture();
      }

      return importResult;
    },

    // 데이터 초기화/로드/마이그레이션
    resetEditor: () => set(initialState as any),

    loadFromLocalStorage: () => {
      // persist 미들웨어가 자동으로 처리하므로 별도 구현 불필요
    },

    migrateToNewArchitecture: () => {
      const state = get();

      // 마이그레이션 필요 여부 체크
      if (!needsMigration(state.templateData as any)) {
        return;
      }

      // LocalizationStore 가져오기
      const localizationStore = useLocalizationStore.getState();
      const existingLocalizationData = localizationStore.exportLocalizationData();

      // 마이그레이션 실행
      const migrationResult = migrateTemplateData(state.templateData as any, existingLocalizationData);

      if (migrationResult.result.success) {
        // 성공적으로 마이그레이션된 경우 데이터 업데이트
        set({
          templateData: migrationResult.migratedData,
        });

        // LocalizationStore에 새 데이터 적용
        localizationStore.importLocalizationData(migrationResult.localizationData);
      } else {
        console.error("마이그레이션 실패:", migrationResult.result.errors);
      }
    },
  };
};
