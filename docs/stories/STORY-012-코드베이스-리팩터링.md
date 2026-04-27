# STORY-012: 코드베이스 리팩터링 (고위험/고효율)

**상태**: 📝 백로그

## 📋 개요

Canvas, Simulator, Node 도메인 등에서 중복 로직과 유틸 함수를 통합합니다. 타입 정의와 도메인 경계를 명확화하여 추후 기능 추가 시 변경 범위를 최소화합니다.

## 🎯 목표

- 중복 코드 제거 및 유틸 함수 통합
- 큰 컴포넌트 분리 (Canvas, App, PropertyPanel)
- 타입 정의 정리 및 도메인 경계 명확화
- 유지보수성 및 확장성 향상

## 📝 상세 요구사항

### 1. 큰 컴포넌트 분리

| 컴포넌트 | 현재 라인 | 분리 대상 |
|----------|----------|----------|
| `Canvas.tsx` | ~1,400 | 이벤트 핸들러, 컨텍스트 메뉴, 키보드 핸들러 |
| `App.tsx` | ~600 | 탭 관리, 시뮬레이터 모달, 툴바 |
| `PropertyPanel.tsx` | ~500 | 노드 타입별 패널, 공통 패널 |

### 2. 노드 타입 모듈화

```typescript
// 현재: 각 노드 컴포넌트에 로직 혼재
// 개선: BaseDialogueNode 추상화

interface BaseDialogueNode {
  key: string;
  type: NodeType;
  // 공통 속성...
}

// 노드 생성/검증/직렬화 로직 통합
const nodeFactory = {
  create: (type: NodeType) => {...},
  validate: (node: BaseDialogueNode) => {...},
  serialize: (node: BaseDialogueNode) => {...}
};
```

### 3. 노드 변환 로직 범용화

```typescript
// 현재: 하드코딩된 타입별 변환
if (targetType === "choice") {...}
else if (targetType === "text") {...}

// 개선: 전략 패턴
const conversionStrategies: Record<string, ConversionStrategy> = {
  "text-to-choice": textToChoiceStrategy,
  "choice-to-text": choiceToTextStrategy,
  "text-to-input": textToInputStrategy,
  // ...
};
```

### 4. 중복 로직 통합 대상

- 노드 선택/해제 로직
- 노드 연결/해제 로직
- 히스토리 기록 로직
- 로컬라이징 키 생성 로직

### 5. 타입 정의 정리

- 중복/미사용 타입 제거
- 타입 파일 구조 정리 (`types/` 폴더)
- 도메인별 타입 분리

## ✅ Acceptance Criteria

- [ ] Canvas.tsx가 800라인 이하로 분리된다.
- [ ] App.tsx가 400라인 이하로 분리된다.
- [ ] 노드 생성/검증/직렬화 로직이 통합된 팩토리로 관리된다.
- [ ] 노드 타입 변환이 전략 패턴으로 구현된다.
- [ ] 중복된 유틸 함수가 단일 모듈로 통합된다.
- [ ] 기존 기능이 모두 정상 동작한다 (회귀 테스트).

## 🔗 관련 문서

- `docs/epics.md` – Epic 10: 리팩터링 및 품질 개선
- `docs/archive/reference/memo.md` – 리팩터링 관련 메모

## 📅 예상 작업 시간

**7-10일**

---

**우선순위**: 🟡 **중간** (기능 추가 전 수행 권장)
**스토리 포인트**: 13

---

## 📋 Tasks

- [ ] 1. 컴포넌트 분리
  - [ ] Canvas.tsx → CanvasEventHandlers, CanvasContextMenu, CanvasKeyboardHandler
  - [ ] App.tsx → TabManager, SimulatorModal, Toolbar
  - [ ] PropertyPanel.tsx → NodeTypePanel 컴포넌트들
- [ ] 2. 노드 타입 모듈화
  - [ ] BaseDialogueNode 인터페이스 정의
  - [ ] NodeFactory 구현
  - [ ] 기존 노드 로직 마이그레이션
- [ ] 3. 노드 변환 전략 패턴
  - [ ] ConversionStrategy 인터페이스 정의
  - [ ] 각 변환 전략 구현
  - [ ] 기존 변환 로직 교체
- [ ] 4. 유틸 함수 통합
  - [ ] 중복 함수 식별
  - [ ] 공통 유틸 모듈 생성
  - [ ] 기존 코드에서 통합 유틸 사용
- [ ] 5. 타입 정리
  - [ ] 미사용 타입 제거
  - [ ] 타입 파일 구조 개선
- [ ] 6. 회귀 테스트
  - [ ] 전 기능 테스트
  - [ ] 버그 수정

---

**작성자**: BMad Master
**생성일**: 2025-01-16
