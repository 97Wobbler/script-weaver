# STORY-003: InputDialogue 노드 생성 및 편집 UI

**상태**: ready-for-dev

## 📋 개요

현재 타입 정의만 존재하는 InputDialogue 노드의 실제 생성 및 편집 UI를 구현합니다. 사용자 입력을 받는 노드 타입으로, 정규식, placeholder, maxLength 등 런타임 속성을 지원합니다.

## 🎯 목표

- InputDialogue 노드 생성 기능 제공
- PropertyPanel에서 입력 노드 속성 편집 가능
- Export 시 InputDialogue 데이터 포함

## 📝 상세 요구사항

### 1. 노드 생성
- **툴바 버튼**: "입력 노드 추가" 버튼 추가
- **노드 타입**: `type: "input"`인 InputDialogue 노드 생성
- **기본 구조**: TextDialogue와 유사하나 입력 필드 속성 포함

### 2. InputDialogue 데이터 모델 (v3.0 설계)
```typescript
interface InputDialogue extends BaseDialogue {
  type: "input";
  // 입력 필드 속성
  placeholder?: string;        // 입력 필드 placeholder
  maxLength?: number;          // 최대 입력 길이
  pattern?: string;            // 정규식 패턴
  nextTarget?: DialogueTarget; // v3.0: 통합 타겟 패턴 (조건 판별 노드로 연결)
}
```

**v3.0 설계 원칙:**
- InputDialogue는 **입력만 담당** (단순화)
- 조건 판별은 **ConditionRouterNode**로 분리
- 입력값은 단일 파라미터 "input"으로 전달 (variableName 불필요)
- nextTarget을 통해 ConditionRouterNode로 연결

### 3. InputNode 컴포넌트
- **시각적 표현**: TextNode와 유사하나 입력 필드 아이콘 표시
- **핸들**: 입력 후 다음 노드 연결 핸들 (nextTarget 기반)
- **연결**: nextTarget을 통해 ConditionRouterNode로 연결 (v3.0 설계)

### 4. PropertyPanel 편집 UI
- **입력 필드 속성**:
  - placeholder 텍스트 입력
  - maxLength 숫자 입력
  - pattern (정규식) 입력
- **연결 설정**:
  - nextTarget 연결 UI (DialogueTarget 패턴)
  - targetType: "event" | "dialogue" | "condition-router"
  - 일반적으로 ConditionRouterNode로 연결
- **실시간 검증**: 정규식 패턴 유효성 검사

### 5. Export/Import
- Export JSON에 InputDialogue 포함
- Import 시 InputDialogue 복원

## ✅ Acceptance Criteria

- [ ] 툴바에서 InputDialogue 노드 생성 가능
- [ ] InputNode가 캔버스에 올바르게 렌더링됨
- [ ] PropertyPanel에서 모든 입력 속성 편집 가능 (placeholder, maxLength, pattern)
- [ ] PropertyPanel에서 nextTarget 연결 가능 (DialogueTarget 패턴)
- [ ] 정규식 패턴 유효성 검사 동작
- [ ] Export JSON에 InputDialogue 데이터 포함 (nextTarget 변환)
- [ ] Import 시 InputDialogue 복원
- [ ] 플로우 시뮬레이터에서 입력 필드 시뮬레이션 (STORY-002와 연동)
- [ ] ConditionRouterNode와의 연동 동작 확인

## 🔗 관련 문서

- PRD: G-07 InputDialogue 노드 생성 및 런타임 속성 지원
- 데이터 모델: `docs/02-architecture/data-model.md` (v3.0 설계 반영)
- 기술 결정: `docs/02-architecture/technical-decisions.md` (TD-018, TD-019, TD-020, TD-021)
- ConditionRouterNode: v3.0에서 추가된 조건 분기 노드 (InputDialogue와 연동)

## 📅 예상 작업 시간

**3-4일** (타입 정의는 이미 존재, UI 구현 중심)

---

**우선순위**: 🟡 **중간** (기능 완성도 향상)
**스토리 포인트**: 8

---

## Dev Agent Record

### Context Reference
- `docs/stories/STORY-003-InputDialogue-노드-UI.context.xml` (2025-01-13 생성)

### Notes
- v3.0 설계 반영: nextTarget 패턴 사용, variableName 제거
- ConditionRouterNode와의 연동 고려 필요
- 기존 TextNode, ChoiceNode 패턴 참고하여 구현


