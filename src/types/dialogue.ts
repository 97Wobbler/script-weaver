// 대화 출력 속도 상수
export const DialogueSpeed = {
  SLOW: "SLOW",
  NORMAL: "NORMAL",
  FAST: "FAST",
} as const;

export type DialogueSpeed = (typeof DialogueSpeed)[keyof typeof DialogueSpeed];

export type DialogueMetadataType = "emotion" | "camera" | "sfx" | (string & {});

export interface DialogueMetadataEntry {
  type: DialogueMetadataType;
  key: string;
  params?: Record<string, unknown>;
}

// v3.0: 통합 타겟 타입 (모든 노드의 "다음으로 가는 곳"을 통일)
export interface DialogueTarget {
  targetType: "event" | "dialogue" | "condition-router" | "end";
  targetKey: string;
  description?: string; // 기획자용 메모
}

// 액션 타입 (분기 후 동작 정의)
export interface DialogueAction {
  nextNodeKey?: string;
  callbackKey?: string;
}

export interface OnShowChip {
  chipId: string;
  eventKey: string;
}

// 기본 대화 구조 (모든 노드가 공유) - 컨텐츠-키 분리 아키텍처 적용
export interface BaseDialogue {
  type: "text" | "choice" | "input";

  // 실제 텍스트 (사용자가 입력하는 내용)
  speakerText?: string;
  contentText?: string;

  // 키 참조 (LocalizationStore와 연동)
  speakerKeyRef?: string;
  textKeyRef?: string;

  isSkippable?: boolean;
  // v3.0: onTrySkip 연결 대상 (DialogueTarget 타입 사용)
  onTrySkipTarget?: DialogueTarget;
  // onShow 이벤트 칩 (텍스트/선택지 공통)
  onShow?: OnShowChip[];
  // v3.0: 글자 출력 속도 (모든 노드에서 사용 가능)
  speed?: DialogueSpeed;
  // STORY-021: dialogue-level presentation/runtime cue metadata
  metadata?: DialogueMetadataEntry[];
}

// 텍스트 노드 (단순 텍스트 표시 후 자동 진행)
export interface TextDialogue extends BaseDialogue {
  type: "text";
  nextNodeKey?: string;
  // speed는 BaseDialogue로 이동 (v3.0)
}

// 선택지 노드 (여러 선택지 제시 및 분기) - 선택지에도 실제 텍스트 추가
export interface ChoiceDialogue extends BaseDialogue {
  type: "choice";
  choices: {
    [choiceKey: string]: {
      // 실제 텍스트 (사용자가 입력하는 내용)
      choiceText: string;
      // 키 참조 (LocalizationStore와 연동)
      textKeyRef?: string;
      nextNodeKey: string;
      onSelectedCallbackKey?: string;
    };
  };
  // speed는 BaseDialogue로 이동 (v3.0)
  shuffle?: boolean;
}

// 입력 노드 (사용자 입력 처리) - v3.0 재설계
export interface InputDialogue extends BaseDialogue {
  type: "input";
  // 입력 필드 속성
  placeholder?: string;        // 입력 필드 placeholder
  maxLength?: number;          // 최대 입력 길이
  pattern?: string;            // 정규식 패턴
  // v3.0: 통합 타겟 패턴 (조건 판별 노드로 연결)
  nextTarget?: DialogueTarget;
}

// 합집합 타입 (Discriminated Union)
export type Dialogue = TextDialogue | ChoiceDialogue | InputDialogue;

// 씬 메타데이터
export interface SceneMeta {
  key: string;
  description?: string;
  startNodeKey?: string;
}

// 이벤트 액션
export interface EventAction {
  eventKey: string; // 스크립트에 보낼 키
  description?: string; // 기획자가 작성하는 이벤트 설명 (주석)
  // eventType은 제거됨 - 노드 위치/연결에 따라 자동 결정됨
  // onEnter: 대화 노드 앞에 배치
  // onExit: 이벤트 노드 뒤에 연결된 노드 없음
  // onShow: 대화 노드 안에 칩으로 포함
  // onTrySkip: 대화 노드의 onTrySkip 핸들로부터 연결
}

// ===== v3.0 평탄한 데이터 구조 =====

// v3.0: ConditionRouterNode (조건 라우터 노드)
export interface ConditionRouterNode {
  type: "condition-router";
  conditions: {
    [conditionKey: string]: {
      description: string;        // 기획자용 메모: "입력값이 '정답'과 일치하면", "player.level > 10이면" 등
      nextTarget: DialogueTarget; // 조건 만족 시 이동할 타겟
    };
  };
  defaultNextTarget?: DialogueTarget; // 모든 조건 불일치 시 이동할 타겟
  position: { x: number; y: number }; // 캔버스 좌표
}

// v3.1: 명시적 종료 노드
export interface EndNode {
  type: "end";
  label?: string;
  description?: string;
}

// 기본 노드 래퍼 (모든 노드의 공통 속성)
export interface BaseNodeWrapper {
  nodeKey: string;
  nodeType: "dialogue" | "scene" | "event" | "condition-router" | "end";
  position: { x: number; y: number };
  hidden?: boolean;
}

// 대화 노드 래퍼
export interface EditorNodeWrapper extends BaseNodeWrapper {
  nodeType: "dialogue";
  dialogue: Dialogue;
}

// 씬 노드 래퍼
export interface SceneNodeWrapper extends BaseNodeWrapper {
  nodeType: "scene";
  scene: SceneMeta;
}

// 이벤트 노드 래퍼
export interface EventNodeWrapper extends BaseNodeWrapper {
  nodeType: "event";
  event: EventAction;
  childNodeKey?: string;
}

// 조건 라우터 노드 래퍼 (v3.0)
export interface ConditionRouterNodeWrapper extends BaseNodeWrapper {
  nodeType: "condition-router";
  router: ConditionRouterNode;
}

export interface EndNodeWrapper extends BaseNodeWrapper {
  nodeType: "end";
  end: EndNode;
}

// 노드 유니온 타입 (타입 가드용)
export type NodeWrapper = EditorNodeWrapper | SceneNodeWrapper | EventNodeWrapper | ConditionRouterNodeWrapper | EndNodeWrapper;

// ===== 레거시 타입 (하위 호환성 - 추후 제거 예정) =====
/** @deprecated v3.0에서 제거됨. NodeWrapper 사용 권장 */
export type Scene = { [nodeKey: string]: EditorNodeWrapper };
/** @deprecated v3.0에서 제거됨. 단일 템플릿만 지원 */
export type TemplateDialogues = { [templateKey: string]: { [sceneKey: string]: Scene } };
/** @deprecated v3.0에서 제거됨. NodeWrapper 사용 권장 */
export type SceneNodes = { [nodeKey: string]: SceneNodeWrapper };
/** @deprecated v3.0에서 제거됨. NodeWrapper 사용 권장 */
export type EventNodes = { [nodeKey: string]: EventNodeWrapper };

// 에디터 상태
export interface EditorState {
  // v3.0 필수 필드
  templateName: string;
  selectedNodeKey?: string;
  nodes: { [nodeKey: string]: NodeWrapper };
  selectedNodeKeys?: Set<string>;
  // ConditionRouterNode는 nodes에 포함됨 (NodeWrapper 유니온 타입에 포함)

  // 레거시 필드 (하위 호환성 - optional)
  /** @deprecated v3.0에서 제거됨 */
  currentTemplate?: string;
  /** @deprecated v3.0에서 제거됨 */
  templateData?: TemplateDialogues;
  /** @deprecated v3.0에서 제거됨 */
  currentScene?: string;
  /** @deprecated v3.0에서 제거됨 */
  sceneNodes?: SceneNodes;
  /** @deprecated v3.0에서 제거됨 */
  eventNodes?: EventNodes;

  // UI 상태 (다른 도메인에서 추가)
  showToast?: (message: string, type: "success" | "info" | "warning") => void;
}

// CSV Export용 타입 - v3.0 평탄한 구조 (templateKey/sceneKey 제거)
export interface DialogueCSVRow {
  nodeKey: string;
  textKey: string;
  speakerKey: string;
  // 실제 텍스트 필드
  speakerText: string;
  contentText: string;
  type: string;
  choices_textKeys: string; // 세미콜론으로 구분
  choices_texts: string; // 실제 선택지 텍스트들 (세미콜론으로 구분)
  choices_nextKeys: string; // 세미콜론으로 구분
}

export interface LocalizationCSVRow {
  key: string;
  ko: string; // 한국어 원문
}

// 유효성 검사 결과
export interface ValidationResult {
  isValid: boolean;
  errors: Array<{
    nodeKey: string;
    field: string;
    message: string;
  }>;
  warnings: Array<{
    nodeKey: string;
    field: string;
    message: string;
  }>;
}

// 데이터 마이그레이션 관련 타입
export interface MigrationResult {
  success: boolean;
  migratedNodes: number;
  errors: string[];
}
