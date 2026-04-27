# ScriptWeaver - Technical Decisions Log

> **최종 업데이트**: 2025-01-13
> **목적**: 주요 기술 결정사항과 그 이유를 기록
> **정리 메모(2026-04-27)**: 일부 결정은 초기 프로젝트 상태를 반영한다. 현재 의존성은 React 19 계열이며, 서버/source-of-truth 도입 결정은 별도 ADR로 추가해야 한다.

---

## 📋 목차

1. [프레임워크 및 라이브러리](#프레임워크-및-라이브러리)
2. [아키텍처 패턴](#아키텍처-패턴)
3. [데이터 관리](#데이터-관리)
4. [UI/UX 결정](#uiux-결정)

---

## 프레임워크 및 라이브러리

### TD-001: React 18 + TypeScript 선택

**날짜**: 2025-06 (프로젝트 시작)

**결정**: React 18 + TypeScript를 메인 프레임워크로 사용

**이유**:
1. **타입 안전성**: TypeScript로 런타임 오류 사전 방지
2. **생태계**: React Flow, Zustand 등 풍부한 라이브러리
3. **개발 생산성**: 컴포넌트 기반, Hot Module Replacement
4. **유지보수성**: 타입 기반 리팩토링 용이

**대안 검토**:
- Vue 3 + TypeScript: 러닝 커브는 낮지만 생태계가 React보다 작음
- Svelte: 경량이지만 노드 에디터 라이브러리 부족
- Vanilla JS: 타입 안전성 부족, 개발 생산성 낮음

**트레이드오프**:
- ✅ 타입 안전성, 생태계, 생산성
- ❌ 번들 크기 (상대적으로 큼)

**상태**: ✅ 확정

---

### TD-002: React Flow 선택

**날짜**: 2025-06

**결정**: 노드 기반 에디터로 React Flow 사용

**이유**:
1. **커스터마이징**: 노드/엣지 완전 커스터마이징 가능
2. **성능**: 100개 이상 노드 렌더링 성능 보장
3. **라이선스**: MIT 라이선스 (상용 사용 가능)
4. **React 통합**: React 컴포넌트로 노드 정의

**대안 검토**:
- Rete.js: 강력하지만 React 통합이 React Flow보다 복잡
- GoJS: 상용 라이선스 필요 ($$)
- 직접 구현: 개발 비용 너무 높음

**트레이드오프**:
- ✅ 커스터마이징, 성능, 라이선스
- ❌ 번들 크기 증가 (~200KB)

**상태**: ✅ 확정

---

### TD-003: Zustand 상태 관리

**날짜**: 2025-06

**결정**: Redux 대신 Zustand 사용

**이유**:
1. **단순성**: 보일러플레이트 최소화
2. **TypeScript 지원**: 타입 추론 우수
3. **번들 크기**: Redux보다 작음 (~3KB vs ~10KB)
4. **Persist 미들웨어**: localStorage 통합 간편

**대안 검토**:
- Redux Toolkit: 강력하지만 보일러플레이트 여전히 많음
- Jotai/Recoil: Atomic 모델은 이 프로젝트에 과한 복잡도
- Context API: 성능 문제 (불필요한 리렌더링)

**트레이드오프**:
- ✅ 단순성, 번들 크기, TypeScript 지원
- ❌ Redux DevTools 통합 제한적

**상태**: ✅ 확정

---

### TD-004: Vite 빌드 도구

**날짜**: 2025-06

**결정**: Create React App 대신 Vite 사용

**이유**:
1. **개발 서버 속도**: Webpack보다 10배 이상 빠름
2. **HMR**: Hot Module Replacement 반응 속도 우수
3. **번들링**: Rollup 기반 최적화
4. **미래 지향**: ESM 기반, 현대적 접근

**대안 검토**:
- Create React App: 느린 개발 서버, 유지보수 중단 우려
- Webpack: 설정 복잡, 개발 서버 느림
- Parcel: 자동 설정 편하지만 커스터마이징 제한

**트레이드오프**:
- ✅ 개발 속도, 빌드 최적화
- ❌ CRA보다 초기 설정 필요

**상태**: ✅ 확정

---

### TD-005: Tailwind CSS 스타일링

**날짜**: 2025-06

**결정**: CSS-in-JS 대신 Tailwind CSS 사용

**이유**:
1. **프로토타이핑 속도**: 유틸리티 클래스로 빠른 개발
2. **일관성**: 디자인 시스템 자동 적용
3. **번들 크기**: 사용하지 않는 스타일 자동 제거 (PurgeCSS)
4. **러닝 커브**: HTML에서 직접 스타일링

**대안 검토**:
- Styled Components: 런타임 오버헤드, 번들 크기 증가
- Emotion: CSS-in-JS 장점 있지만 Tailwind보다 느림
- SCSS: 클래스 네이밍 규칙 필요, 유지보수 복잡

**트레이드오프**:
- ✅ 개발 속도, 일관성, 번들 크기
- ❌ HTML이 장황해짐 (클래스 많음)

**상태**: ✅ 확정

---

### TD-006: Zod 런타임 검증

**날짜**: 2025-06

**결정**: Zod를 사용한 런타임 타입 검증

**이유**:
1. **TypeScript 통합**: 스키마에서 타입 자동 추출
2. **런타임 검증**: JSON 파일 import 시 안전성
3. **에러 메시지**: 사용자 친화적 검증 오류
4. **가벼움**: ~13KB (Yup보다 가벼움)

**대안 검토**:
- Yup: 더 무겁고 TypeScript 통합 약함
- io-ts: 함수형 프로그래밍 스타일, 러닝 커브 높음
- class-validator: 클래스 기반, React와 맞지 않음

**트레이드오프**:
- ✅ TypeScript 통합, 가벼움
- ❌ 복잡한 검증 로직 작성 시 장황

**상태**: ✅ 확정

---

## 아키텍처 패턴

### TD-007: 컨텐츠-키 분리 아키텍처

**날짜**: 2025-06

**결정**: 기획자 입력 텍스트와 로컬라이징 키 완전 분리

**이유**:
1. **기획자 UX**: 키 관리 부담 제거
2. **일관성**: 키 생성 규칙 자동 적용
3. **중복 방지**: 동일 텍스트 자동 재사용
4. **번역 워크플로**: CSV로 key-value 추출 용이

**대안 검토**:
- 직접 키 입력: 기획자 부담 증가, 실수 가능성
- 자동 키 생성만 (수정 불가): 유연성 부족
- 키 없이 텍스트만 사용: 다국어 지원 불가

**구현**:
```typescript
// 기획자 인터페이스
interface EditorNode {
  speakerText: string;  // 실제 텍스트
  contentText: string;  // 실제 텍스트
}

// 백그라운드 매핑
interface LocalizationStore {
  localizationData: { [key: string]: string };
}

// 최종 출력
interface GameDialogue {
  speakerKey: string;  // 키 참조
  textKey: string;     // 키 참조
}
```

**트레이드오프**:
- ✅ 기획자 UX, 일관성, 중복 방지
- ❌ 동기화 로직 복잡도, 메모리 증가

**상태**: ✅ 확정

---

### TD-008: 단일 캔버스 렌더링

**날짜**: 2025-09

**결정**: 모든 씬을 하나의 캔버스에서 동시 렌더링

**이유**:
1. **전체 흐름 파악**: 씬 간 연결 시각화
2. **탐색 간소화**: 탭 전환 불필요
3. **씬 간 연결**: 시각적으로 표현 가능

**대안 검토**:
- 씬별 탭: 씬 간 연결 표현 어려움
- 계층적 뷰: 복잡도 높음
- 미니맵만 제공: 전체 흐름 파악 제한

**트레이드오프**:
- ✅ 전체 흐름 파악, 씬 간 연결
- ❌ 노드 수 증가 시 복잡도, 성능 저하 가능

**상태**: ✅ 확정

---

### TD-009: 레이아웃 엔진 추상화

**날짜**: 2025-06

**결정**: 레이아웃 알고리즘을 인터페이스로 분리

**이유**:
1. **확장성**: 다양한 레이아웃 알고리즘 실험
2. **교체 가능**: Dagre, ELK 등 쉽게 전환
3. **플러그인 아키텍처**: 추후 웹워커 기반 최적화

**구현**:
```typescript
interface ILayoutEngine {
  calculateLayout(
    nodes: Node[],
    edges: Edge[]
  ): { nodes: Node[]; edges: Edge[] };
}

class DagreLayoutEngine implements ILayoutEngine {
  calculateLayout(nodes, edges) {
    // Dagre 기반 구현
  }
}
```

**트레이드오프**:
- ✅ 확장성, 교체 가능성
- ❌ 초기 추상화 비용

**상태**: ✅ 확정

---

### TD-010: Undo/Redo 커맨드 패턴

**날짜**: 2025-06

**결정**: 커맨드 패턴 기반 히스토리 관리

**이유**:
1. **유연성**: 복잡한 작업 단위 캡슐화
2. **일관성**: EditorStore + LocalizationStore 동시 관리
3. **확장성**: 새로운 작업 타입 쉽게 추가

**구현**:
```typescript
interface HistoryAction {
  undo: () => void;
  redo: () => void;
  description: string;
}

class HistoryManager {
  execute(action: HistoryAction): void;
  undo(): void;
  redo(): void;
}
```

**대안 검토**:
- Immer + Patches: 세밀한 제어 어려움
- Redux DevTools: Zustand 통합 제한적
- 스냅샷 기반: 메모리 사용량 매우 높음

**트레이드오프**:
- ✅ 유연성, 일관성
- ❌ 구현 복잡도, 메모리 사용량

**상태**: ✅ 확정

---

## 데이터 관리

### TD-011: localStorage 기반 저장

**날짜**: 2025-06

**결정**: 백엔드 없이 localStorage만 사용

**이유**:
1. **단순성**: 서버 불필요, 배포 간편
2. **빠른 MVP**: 백엔드 개발 시간 제거
3. **오프라인 지원**: 네트워크 없이 작동
4. **정적 호스팅**: GitHub Pages 가능

**대안 검토**:
- IndexedDB: 용량 크지만 API 복잡
- 백엔드 API: MVP에 과한 복잡도
- 파일 시스템 API: 브라우저 호환성 낮음

**제한사항**:
- 5MB 용량 제한
- 협업 기능 불가
- 버전 관리 어려움

**마이그레이션 계획**:
- 단기: localStorage 유지
- 중기: IndexedDB 마이그레이션 (용량 확장)
- 장기: 백엔드 API 통합 (협업 기능)

**트레이드오프**:
- ✅ 단순성, 빠른 MVP, 정적 호스팅
- ❌ 용량 제한, 협업 불가

**상태**: ✅ 확정 (단기)

---

### TD-012: JSON 기반 프로젝트 저장

**날짜**: 2025-06

**결정**: 프로젝트 데이터를 JSON 파일로 저장/불러오기

**이유**:
1. **호환성**: 모든 도구에서 읽기 가능
2. **버전 관리**: Git으로 관리 가능
3. **디버깅**: 텍스트 기반, 수동 수정 가능
4. **TypeScript**: 타입 정의와 1:1 매핑

**대안 검토**:
- 바이너리 포맷: 압축률 높지만 디버깅 어려움
- XML: 장황하고 파싱 느림
- YAML: 사람이 읽기 쉽지만 표준화 부족

**트레이드오프**:
- ✅ 호환성, 디버깅 용이
- ❌ 파일 크기 (바이너리보다 큼)

**상태**: ✅ 확정

---

## UI/UX 결정

### TD-013: 노드 수 100개 제한

**날짜**: 2025-06

**결정**: 한 템플릿당 최대 100개 노드로 제한

**이유**:
1. **성능 보장**: React Flow 권장 사항
2. **브라우저 한계**: 렌더링 성능 유지
3. **사용성**: 100개 이상은 관리 어려움

**대안 검토**:
- 무제한: 성능 저하 위험
- 50개 제한: 너무 제한적
- 동적 로딩: 복잡도 증가

**완화 방안**:
- 씬별 필터링으로 가시적 노드 수 감소
- 추후 가상화 (Virtualization) 도입 검토

**트레이드오프**:
- ✅ 성능 보장, 사용성
- ❌ 대규모 프로젝트 제한

**상태**: ✅ 확정 (추후 재검토 가능)

---

### TD-014: 키 UI 완전 제거

**날짜**: 2025-07

**결정**: 에디터에서 로컬라이징 키 UI 완전 제거

**이유**:
1. **기획자 UX**: 키는 기획자가 신경쓸 필요 없음
2. **일관성**: 백그라운드 자동 관리
3. **실수 방지**: 수동 키 입력 오류 제거

**대안 검토**:
- 키 표시만: 혼란만 가중
- 키 수정 허용: 일관성 깨짐
- 키 제안 모달: UX 복잡도 증가

**예외**:
- 로컬라이징 탭에서는 키 목록 표시 (읽기 전용)

**트레이드오프**:
- ✅ 기획자 UX, 일관성
- ❌ 고급 사용자 제한 (키 직접 제어 불가)

**상태**: ✅ 확정

---

### TD-015: 실시간 자동 저장 (1초 debounce)

**날짜**: 2025-06

**결정**: 모든 변경사항을 1초 debounce 후 localStorage 저장

**이유**:
1. **데이터 손실 방지**: 브라우저 종료/새로고침 안전
2. **UX**: 수동 저장 버튼 불필요
3. **성능**: Debounce로 저장 빈도 제어

**대안 검토**:
- 수동 저장만: 데이터 손실 위험
- 즉시 저장: localStorage 쓰기 빈도 과다
- 5초 debounce: 너무 긴 대기 시간

**트레이드오프**:
- ✅ 데이터 안전성, UX
- ❌ localStorage 쓰기 빈도 (상대적)

**상태**: ✅ 확정

---

## 데이터 모델 및 타입 설계

### TD-018: 통합 타겟 패턴 도입 (DialogueTarget)

**날짜**: 2025-01-13

**결정**: 모든 노드의 "다음으로 가는 곳"을 `DialogueTarget` 타입으로 통일

**이유**:
1. **일관성**: TextDialogue, ChoiceDialogue, InputDialogue 모두 동일한 패턴 사용
2. **확장성**: ConditionRouterNode 추가 시 기존 패턴 재사용
3. **단순화**: nextNodeKey/callbackKey 분리 불필요, 하나의 타겟으로 통합
4. **유지보수성**: Export 시 처리 로직 통일

**대안 검토**:
- 기존 방식 유지 (nextNodeKey + callbackKey 분리): 각 노드 타입마다 다른 패턴, 일관성 부족
- DialogueAction 유지: 레거시 타입, 확장성 제한

**구현**:
```typescript
interface DialogueTarget {
  targetType: "event" | "dialogue" | "condition-router";
  targetKey: string;
  description?: string; // 기획자용 메모
}
```

**Export 시 처리 규칙**:
- `targetType === "event"` + 이벤트의 `childNodeKey` 있음 → 그 대화의 `onEnterCallbackKey`로 설정
- `targetType === "event"` + 이벤트의 `childNodeKey` 없음 → `callbackKey`로만 설정
- `targetType === "dialogue"` → `nextNodeKey`로 설정
- `targetType === "condition-router"` → 조건 판별 로직 실행 후 분기

**트레이드오프**:
- ✅ 일관성, 확장성, 단순화
- ❌ 기존 코드 마이그레이션 필요 (하위 호환성 무시 결정)

**상태**: ✅ 확정

---

### TD-019: ConditionRouterNode 분리

**날짜**: 2025-01-13

**결정**: InputDialogue와 조건 판별 로직을 별도 노드로 분리

**이유**:
1. **단일 책임 원칙**: InputDialogue는 입력만, ConditionRouterNode는 조건 판별만
2. **재사용성**: 일반 대화 시작 전에도 플레이어 상태 기반 분기 가능
3. **기획자 친화**: 기획자는 메모만 작성, 개발자가 로직 구현
4. **원래 목표 유지**: 기획자는 흐름만 작성, 로직은 개발자 담당

**대안 검토**:
- InputDialogue에 조건 판별 내장: 책임 과다, 재사용성 낮음
- 조건식 에디터에서 작성: 원래 목표(기획자 친화)와 거리감

**구현**:
```typescript
interface ConditionRouterNode {
  type: "condition-router";
  conditions: {
    [conditionKey: string]: {
      description: string; // 기획자용 메모
      nextTarget: DialogueTarget;
    };
  };
  defaultNextTarget?: DialogueTarget;
}
```

**UX 개선**:
- InputDialogue 생성 시 자동으로 ConditionRouterNode 연결 제안
- 기본 조건(success/fail) 자동 생성

**트레이드오프**:
- ✅ 단일 책임, 재사용성, 기획자 친화
- ❌ 노드 2개 필요 (입력 + 조건 판별)

**상태**: ✅ 확정

---

### TD-020: InputDialogue 단순화

**날짜**: 2025-01-13

**결정**: InputDialogue는 입력만 담당, 조건 판별은 ConditionRouterNode로 분리

**이유**:
1. **단순화**: InputDialogue의 책임 최소화
2. **일관성**: 다른 노드들과 동일한 패턴 (nextTarget 사용)
3. **확장성**: 복잡한 조건 판별은 ConditionRouterNode에서 처리

**변경 사항**:
- 제거: `onSuccessCallbackKey`, `onFailedCallbackKey`, `inputResultActions`, `variableName`, `validationMessage`
- 추가: `placeholder`, `maxLength`, `pattern`, `nextTarget`
- 입력값은 단일 파라미터 "input"으로 전달

**트레이드오프**:
- ✅ 단순화, 일관성
- ❌ 기존 InputDialogue 사용 코드 마이그레이션 필요

**상태**: ✅ 확정

---

### TD-021: speed를 BaseDialogue로 이동

**날짜**: 2025-01-13

**결정**: `speed` 필드를 TextDialogue, ChoiceDialogue에서 BaseDialogue로 이동

**이유**:
1. **일관성**: 모든 대화 노드에서 출력 속도 제어 가능
2. **확장성**: InputDialogue에서도 속도 제어 가능
3. **단순화**: 중복 필드 제거

**트레이드오프**:
- ✅ 일관성, 확장성
- ❌ 기존 코드 마이그레이션 필요 (하위 호환성 무시 결정)

**상태**: ✅ 확정

---

### TD-022: 노드 연결 규칙 명시

**날짜**: 2025-01-13

**결정**: 노드 간 연결 허용 여부를 명시적으로 정의

**이유**:
1. **명확성**: 개발자가 연결 규칙을 명확히 이해
2. **검증**: 에디터에서 잘못된 연결 방지
3. **문서화**: 아키텍처 문서에 명시

**연결 규칙**:
- ✅ 허용: 대화 → 대화, 대화 → 이벤트, 대화 → 라우터, 이벤트 → 대화, 이벤트 → 라우터, 라우터 → 대화, 라우터 → 이벤트
- ❌ 금지: 이벤트 → 이벤트, 라우터 → 라우터

**트레이드오프**:
- ✅ 명확성, 검증 가능
- ❌ 구현 복잡도 증가 (연결 검증 로직 필요)

**상태**: ✅ 확정

---

### TD-023: 도메인 기반 아키텍처 (7개 도메인 분할)

**날짜**: 2025-01-13

**결정**: EditorStore를 7개 도메인으로 분할하여 관리

**이유**:
1. **관심사 분리**: 각 도메인이 명확한 책임을 가짐
2. **순환 의존성 방지**: CoreServices를 통한 단방향 의존성
3. **테스트 용이성**: 각 도메인을 독립적으로 테스트 가능
4. **유지보수성**: 코드 변경 시 영향 범위 최소화

**도메인 구조**:
- **CoreServices**: 도메인 간 공통 서비스 (히스토리, 노드 키 생성, 레이아웃 실행)
- **ProjectDomain**: 프로젝트/템플릿/씬 관리, Import/Export
- **HistoryDomain**: Undo/Redo, 복합 액션 관리
- **NodeDomain**: 노드 기본 CRUD, 선택 관리, 연결 관리
- **NodeOperationsDomain**: 노드 복잡한 연산 (생성, 복사, 삭제, 자동 연결)
- **LayoutDomain**: 노드 위치 계산, 자동 정렬

**구현**:
```typescript
// 각 도메인은 독립적인 클래스로 구현
class NodeDomain implements INodeDomain {
  constructor(
    private getState: DomainGetState,
    private setState: DomainSetState,
    private coreServices: ICoreServices
  ) {}
  // 도메인별 메서드 구현
}
```

**트레이드오프**:
- ✅ 관심사 분리, 테스트 용이성, 유지보수성
- ❌ 초기 구조화 비용, 파일 수 증가

**상태**: ✅ 확정

---

### TD-024: Scene/Event 노드 자동 ID 생성

**날짜**: 2025-01-13

**결정**: Scene/Event 노드 생성 시 `scene_01`, `event_01` 형식으로 자동 번호 부여

**이유**:
1. **일관성**: 노드 ID 형식 통일
2. **가독성**: 순차적 번호로 노드 식별 용이
3. **중복 방지**: 기존 노드 번호 확인 후 다음 번호 자동 생성

**구현**:
```typescript
// 기존 노드들의 번호 추출
const existingNumbers = existingNodes
  .map(node => node.nodeKey.match(/^scene_(\d+)$/)?.[1])
  .filter(Boolean)
  .map(Number);

// 다음 번호 결정
const nextNumber = existingNumbers.length > 0
  ? Math.max(...existingNumbers) + 1
  : 1;

const nodeKey = `scene_${String(nextNumber).padStart(2, "0")}`;
```

**트레이드오프**:
- ✅ 일관성, 가독성, 중복 방지
- ❌ 삭제된 노드 번호는 재사용 안 됨 (의도적)

**상태**: ✅ 확정

---

### TD-025: UI/UX 통일성 개선

**날짜**: 2025-01-13

**결정**: 모든 대화 노드의 텍스트 라벨을 "대사"로 통일, Choice/Condition 노드 패널 디자인 개선

**이유**:
1. **일관성**: 모든 대화 노드가 동일한 필드명 사용
2. **기획자 UX**: 혼란 최소화, 직관적 이해
3. **시각적 통일**: Choice/Condition 노드 패널을 ConditionRouterNode 패널과 유사한 스타일로 통일

**변경 사항**:
- TextNode: "내용" → "대사"
- ChoiceNode: "질문" → "대사"
- InputNode: "내용" → "대사"
- Choice 노드 패널: 카드 스타일 적용, "선택지 N" 번호 표시
- Condition 노드 패널: 조건과 기본 연결을 동일한 카드 스타일로 통일

**트레이드오프**:
- ✅ 일관성, 기획자 UX
- ❌ 기존 사용자 적응 필요 (최소)

**상태**: ✅ 확정

---

## 보류/검토 중

### TD-016: IndexedDB 마이그레이션

**날짜**: 2025-11

**상태**: 🔄 검토 중

**배경**: localStorage 5MB 제한

**장점**:
- 용량 제한 완화 (~50MB 이상)
- 구조화된 데이터 저장

**단점**:
- API 복잡도 증가
- 비동기 처리 필요

**결정 기한**: 사용자 피드백 수집 후 (MVP 이후)

---

### TD-017: 웹워커 기반 레이아웃 계산

**날짜**: 2025-11

**상태**: 🔄 검토 중

**배경**: 대규모 노드 레이아웃 계산 시 UI 블로킹

**장점**:
- 메인 스레드 해방
- 성능 향상

**단점**:
- 구현 복잡도
- 디버깅 어려움

**결정 기한**: 노드 수 제한 완화 필요 시 (Post-MVP)

---

## 관련 문서

- [아키텍처 문서](./architecture.md)
- [데이터 모델](./data-model.md)
- [제품 요구사항 명세](../01-product/prd.md)

---

**작성자**: Winston (Architect), BMad Team
**리뷰어**: Amelia (Developer), John (Product Manager)
**승인자**: Choi (Project Owner)
