# ScriptWeaver - Architecture Document

> **최종 업데이트**: 2025-01-13
> **아키텍처 버전**: 3.0 (ConditionRouterNode, 도메인 분할)
> **정리 메모(2026-04-27)**: 이 문서는 현재 SPA 중심 아키텍처를 설명한다. 서버/source-of-truth 전환 계획은 `docs/03-implementation/zep-quiz-script-weaver-master-plan.md`에 있으며, 본 문서는 이후 서버 모드를 반영해 개정해야 한다.

---

## 📋 목차

1. [시스템 개요](#시스템-개요)
2. [핵심 아키텍처 결정사항](#핵심-아키텍처-결정사항)
3. [컴포넌트 구조](#컴포넌트-구조)
4. [데이터 흐름](#데이터-흐름)
5. [상태 관리](#상태-관리)
6. [주요 설계 패턴](#주요-설계-패턴)

---

## 시스템 개요

### 아키텍처 스타일
**프론트엔드 단독 SPA (Single Page Application)**

- 백엔드/데이터베이스 없음
- 모든 데이터는 클라이언트 측 localStorage 관리
- 정적 배포 가능 (GitHub Pages, Netlify 등)

### 기술 스택

| 레이어 | 기술 | 선택 이유 |
|--------|------|----------|
| UI 프레임워크 | React 19.1.0 + TypeScript 5.8.3 | 타입 안전성, 생태계, 개발 생산성 |
| 빌드 도구 | Vite 6.3.5 | 빠른 개발 서버, 최적화된 번들링 |
| 노드 시각화 | React Flow 11.11.4 | 노드/엣지 커스터마이징, MIT 라이선스 |
| 상태 관리 | Zustand 5.0.5 | 단순성, 보일러플레이트 최소화 |
| 스타일링 | Tailwind CSS 4.1.8 | 유틸리티 우선, 빠른 프로토타이핑 |
| 검증 | Zod 3.25.51 | 런타임 타입 검증, TypeScript 통합 |
| 레이아웃 엔진 | Dagre, ELK.js | 그래프 레이아웃 알고리즘 |

---

## 핵심 아키텍처 결정사항

### 1. 컨텐츠-키 분리 아키텍처 (ADR-001)

**결정**: 기획자가 입력하는 실제 텍스트와 로컬라이징 키를 완전히 분리

**배경**:
- 기획자가 키 관리에 신경쓰지 않고 텍스트 작성에 집중
- 키 중복 자동 방지
- 번역 워크플로 간소화

**구현**:
```typescript
// 기획자 인터페이스: 실제 텍스트
interface EditorNodeWrapper {
  dialogue: {
    speakerText: string;  // 실제 텍스트
    contentText: string;  // 실제 텍스트
  }
}

// 백그라운드: 키 매핑
interface LocalizationStore {
  localizationData: {
    [key: string]: string;  // key -> 텍스트
  }
}

// 최종 출력: 키 참조만
interface GameDialogue {
  speakerKey: string;  // 키 참조
  textKey: string;     // 키 참조
}
```

**트레이드오프**:
- ✅ 기획자 UX 향상
- ✅ 키 관리 일관성
- ❌ 동기화 로직 복잡도 증가
- ❌ 메모리 사용량 증가 (실제 텍스트 + 키)

---

### 2. 단일 캔버스 렌더링 (ADR-002)

**결정**: 모든 씬/노드를 하나의 캔버스에서 동시 렌더링

**배경**:
- 전체 대화 흐름을 한눈에 파악
- 씬 간 연결 시각화
- 탐색 복잡도 감소

**구현**:
- React Flow의 단일 캔버스에 모든 노드 렌더
- 씬별 필터링/하이라이팅으로 가독성 확보
- 노드 타입별 시각적 구분 (색상, 아이콘)

**트레이드오프**:
- ✅ 전체 흐름 파악 용이
- ✅ 씬 간 연결 시각화
- ❌ 노드 수 증가 시 성능 저하 가능 (현재 100개 제한)
- ❌ 캔버스 복잡도 증가

---

### 3. 레이아웃 엔진 추상화 (ADR-003)

**결정**: 레이아웃 알고리즘을 인터페이스로 분리

**배경**:
- 다양한 레이아웃 알고리즘 실험 필요
- Dagre, ELK 등 외부 라이브러리 교체 가능성
- 성능 최적화 여지 확보

**구현**:
```typescript
interface ILayoutEngine {
  calculateLayout(nodes, edges): { nodes, edges };
}

class DagreLayoutEngine implements ILayoutEngine {
  // Dagre 기반 구현
}

// 추후 확장 가능
class ELKLayoutEngine implements ILayoutEngine {
  // ELK 기반 구현
}
```

**트레이드오프**:
- ✅ 레이아웃 알고리즘 교체 용이
- ✅ 플러그인 아키텍처 기반
- ❌ 초기 추상화 비용

---

### 4. Undo/Redo 시스템 (ADR-004)

**결정**: 커맨드 패턴 기반 히스토리 관리

**배경**:
- 편집 작업 되돌리기 필수
- LocalizationStore와 EditorStore 동시 관리
- 복잡한 작업 단위 처리 (다중 노드 삭제 등)

**구현**:
```typescript
interface HistoryAction {
  undo: () => void;
  redo: () => void;
  description: string;
}

class HistoryManager {
  private undoStack: HistoryAction[] = [];
  private redoStack: HistoryAction[] = [];

  execute(action: HistoryAction): void;
  undo(): void;
  redo(): void;
}
```

**트레이드오프**:
- ✅ 유연한 히스토리 관리
- ✅ 복잡한 작업 단위 지원
- ❌ 메모리 사용량 증가
- ❌ 구현 복잡도 증가

---

## 컴포넌트 구조

### 레이어 아키텍처

```
┌─────────────────────────────────────┐
│         Presentation Layer          │  React Components
│  (App, Canvas, PropertyPanel, ...)  │
├─────────────────────────────────────┤
│          Domain Layer               │  Business Logic
│  (NodeOperations, LayoutEngine, ...)│
├─────────────────────────────────────┤
│          State Layer                │  Zustand Stores
│  (EditorStore, LocalizationStore)   │
├─────────────────────────────────────┤
│         Infrastructure Layer        │  Utils, Services
│  (importExport, validation, ...)    │
└─────────────────────────────────────┘
```

### 주요 컴포넌트

#### Presentation Layer
- **App.tsx**: 루트 컴포넌트, 탭 관리
- **Canvas.tsx**: React Flow 캔버스, 노드/엣지 렌더링
- **PropertyPanel.tsx**: 노드 속성 편집 패널
- **LocalizationTab.tsx**: 로컬라이징 데이터 관리

#### Domain Layer (v3.0 도메인 분할)
- **CoreServices**: 도메인 간 공통 서비스 (히스토리, 노드 키 생성, 레이아웃 실행)
- **ProjectDomain**: 프로젝트/템플릿/씬 관리, Import/Export
- **HistoryDomain**: Undo/Redo, 복합 액션 관리
- **NodeDomain**: 노드 기본 CRUD, 선택 관리, 연결 관리
- **NodeOperationsDomain**: 노드 복잡한 연산 (생성, 복사, 삭제, 자동 연결)
- **LayoutDomain**: 노드 위치 계산, 자동 정렬
- **LocalizationSyncService**: 키 동기화 로직

#### State Layer
- **EditorStore**: 통합 노드 관리 (dialogue, scene, event, condition-router), 선택 상태, 히스토리
- **LocalizationStore**: key-value 매핑 관리, 키 생성/동기화

---

## 데이터 흐름

### 노드 생성 플로우

```mermaid
sequenceDiagram
    participant User
    participant Canvas
    participant EditorStore
    participant LocalizationStore

    User->>Canvas: 노드 추가 버튼 클릭
    Canvas->>EditorStore: createTextNode()
    EditorStore->>EditorStore: 새 노드 데이터 생성
    EditorStore->>LocalizationStore: generateTextKey()
    LocalizationStore-->>EditorStore: 키 반환
    EditorStore->>EditorStore: 노드에 키 할당
    EditorStore-->>Canvas: 상태 업데이트
    Canvas-->>User: 새 노드 렌더링
```

### 로컬라이징 동기화 플로우

```mermaid
sequenceDiagram
    participant User
    participant Tab
    participant SyncService
    participant EditorStore
    participant LocalizationStore

    User->>Tab: 로컬라이징 탭 진입
    Tab->>SyncService: syncLocalization()
    SyncService->>EditorStore: getAllNodes()
    EditorStore-->>SyncService: 노드 목록
    SyncService->>SyncService: 키 생성 규칙 적용
    SyncService->>LocalizationStore: updateKeys()
    LocalizationStore-->>SyncService: 완료
    SyncService-->>Tab: 동기화 완료
    Tab-->>User: 최신 키 목록 표시
```

---

## 상태 관리

### EditorStore (Zustand) - v3.0 통합 구조

```typescript
interface EditorStore {
  // v3.0 통합 데이터 구조
  templateName: string;
  nodes: { [nodeKey: string]: NodeWrapper }; // dialogue, scene, event, condition-router 통합
  selectedNodeKey?: string;
  selectedNodeKeys: Set<string>; // 다중 선택 지원

  // 노드 작업 (v3.0)
  createTextNode: (contentText?, speakerText?) => string;
  createChoiceNode: (contentText?, speakerText?) => string;
  createInputNode: (contentText?, speakerText?) => string;
  createConditionRouterNode: () => string; // v3.0 추가
  createSceneNode: (sceneKey, description) => string;
  createEventNode: (eventKey, description?) => string;
  updateNode: (nodeKey, updates: Partial<NodeWrapper>) => void;
  deleteNode: (nodeKey) => void;
  deleteSelectedNodes: () => void; // 다중 삭제

  // 연결 작업
  connectNodes: (fromNodeKey, toNodeKey, choiceKey?) => void;
  disconnectNodes: (fromNodeKey, choiceKey?) => void;

  // 레이아웃
  arrangeAllNodes: () => Promise<void>;
  arrangeSelectedNodeDescendants: (nodeKey) => Promise<void>;

  // 히스토리
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}
```

### LocalizationStore (Zustand + Persist)

```typescript
interface LocalizationStore {
  // 데이터
  localizationData: { [key: string]: string };
  lastSpeakerId: number;
  lastLineId: number;
  lastChoiceId: number;

  // 키 생성
  generateSpeakerKey: (text) => KeyGenerationResult;
  generateTextKey: (text) => KeyGenerationResult;
  generateChoiceKey: (text) => KeyGenerationResult;

  // 키 관리
  setText: (key, text) => void;
  deleteKey: (key) => void;
  findExistingKey: (text) => string | null;
}
```

---

## 주요 설계 패턴

### 1. Repository Pattern (LocalizationStore)
- 데이터 접근 로직 중앙화
- 키 생성/수정/삭제 일관성 보장

### 2. Command Pattern (Undo/Redo)
- 작업 단위 캡슐화
- 히스토리 관리 용이

### 3. Strategy Pattern (LayoutEngine)
- 레이아웃 알고리즘 교체 가능
- 플러그인 아키텍처

### 4. Observer Pattern (Zustand Subscriptions)
- 상태 변경 자동 감지
- UI 자동 업데이트

---

## 성능 최적화

### 1. 노드 수 제한 (100개)
- 브라우저 렌더링 성능 보장
- React Flow 권장 사항 준수

### 2. Debounce 입력
- 텍스트 입력 시 1초 debounce
- localStorage 저장 빈도 제어

### 3. Memoization
- React.memo로 불필요한 리렌더링 방지
- useMemo/useCallback 활용

### 4. 레이아웃 계산 최적화
- 변경된 노드만 재계산
- 레이아웃 캐싱

---

## 보안 고려사항

### 1. XSS 방지
- React 기본 이스케이핑 활용
- dangerouslySetInnerHTML 사용 금지

### 2. 데이터 검증
- Zod 스키마 기반 런타임 검증
- 파일 업로드 시 타입/크기 체크

### 3. localStorage 용량 관리
- 5MB 제한 모니터링
- 자동 정리 기능

---

## 확장성 고려사항

### 단기 (완료)
- ✅ InputDialogue 노드 추가 (v3.0)
- ✅ ConditionRouterNode 노드 추가 (v3.0)
- ✅ 플로우 시뮬레이터
- ✅ 도메인 기반 아키텍처 (7개 도메인 분할)
- ✅ Scene/Event 노드 자동 ID 생성
- ✅ 레이아웃 시스템 개선 (후손 정렬)

### 중기 (3-6개월)
- 웹워커 기반 레이아웃 계산
- IndexedDB 마이그레이션 (용량 확장)
- 커스텀 메타데이터 지원

### 장기 (6-12개월)
- 백엔드 API 통합 (협업 기능)
- 실시간 다중 사용자 편집
- 버전 관리 (Git 통합)

---

## 관련 문서

- [데이터 모델](./data-model.md)
- [기술 결정 로그](./technical-decisions.md)
- [제품 요구사항 명세](../01-product/prd.md)

---

**작성자**: Winston (Architect)
**리뷰어**: BMad Team
**승인자**: Choi (Project Owner)
