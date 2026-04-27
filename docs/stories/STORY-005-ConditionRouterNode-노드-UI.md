# STORY-005: ConditionRouterNode 노드 생성 및 편집 UI

**상태**: done

## 📋 개요

입력값 또는 플레이어 상태를 기반으로 조건부 분기를 수행하는 ConditionRouterNode 노드의 생성 및 편집 UI를 구현합니다. v3.0 설계에 따라 InputDialogue와 분리된 별도 노드 타입으로, 기획자는 각 조건에 메모만 작성하고 실제 조건 판별 로직은 개발자가 구현합니다.

## 🎯 목표

- ConditionRouterNode 노드 생성 기능 제공
- PropertyPanel에서 조건 관리 UI 제공
- Export 시 ConditionRouterNode 데이터 포함
- InputDialogue와의 연동 지원

## 📝 상세 요구사항

### 1. 노드 생성
- **툴바 버튼**: "조건 라우터 노드 추가" 버튼 추가
- **노드 타입**: `type: "condition-router"`인 ConditionRouterNode 생성
- **기본 구조**: 조건 집합과 defaultNextTarget 포함

### 2. ConditionRouterNode 데이터 모델 (v3.0 설계)
```typescript
interface ConditionRouterNode {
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
```

**v3.0 설계 원칙:**
- 기획자는 각 조건에 **메모만 작성** (description)
- 실제 조건 판별 로직은 **개발자가 구현** (callbackKey)
- 파라미터 구조는 개발자가 결정 (에디터에서 명시 불필요)
- InputDialogue와 독립적으로 사용 가능 (일반 대화 시작 전에도 사용)

### 3. ConditionRouterNode 컴포넌트
- **시각적 표현**: 라우터 노드 전용 스타일 (다이아몬드 형태 또는 라우터 아이콘)
- **핸들**: 각 조건별 nextTarget 연결 핸들 + defaultNextTarget 핸들
- **연결**: Dialogue, Event 노드로 연결 가능 (ConditionRouterNode로는 연결 금지)

### 4. PropertyPanel 편집 UI
- **조건 관리**:
  - 조건 추가/삭제 버튼
  - 각 조건의 description 입력
  - 각 조건의 nextTarget 연결 UI (DialogueTarget 패턴)
- **defaultNextTarget 설정**:
  - 선택적 defaultNextTarget 연결 UI
- **조건 순서**: 조건 키는 자동 생성되며, 순서는 conditions 객체의 순서로 결정

### 5. Export/Import
- Export JSON에 ConditionRouterNode 포함
- conditions와 defaultNextTarget을 Export JSON 형식으로 변환
- Import 시 ConditionRouterNode 복원

### 6. Canvas 렌더링
- ConditionRouterNode 타입 등록
- 조건별 엣지 생성 (각 조건의 nextTarget)
- defaultNextTarget 엣지 생성

### 7. 시뮬레이터 연동
- ConditionRouterNode 처리 로직 구현
- 조건 판별 시뮬레이션 (개발자 구현 로직 대신 조건 description 표시)
- 조건 만족 시 nextTarget 따라가기

## ✅ Acceptance Criteria

- [x] 툴바에서 ConditionRouterNode 노드 생성 가능
- [x] ConditionRouterNode가 캔버스에 올바르게 렌더링됨 (라우터 노드 전용 스타일)
- [x] PropertyPanel에서 조건 추가/삭제 가능
- [x] PropertyPanel에서 각 조건의 description 편집 가능
- [x] PropertyPanel에서 각 조건의 nextTarget 연결 가능 (DialogueTarget 패턴)
- [x] PropertyPanel에서 defaultNextTarget 설정 가능
- [x] Export JSON에 ConditionRouterNode 데이터 포함 (conditions, defaultNextTarget 변환)
- [x] Import 시 ConditionRouterNode 복원
- [x] 플로우 시뮬레이터에서 조건 분기 시뮬레이션
- [x] InputDialogue와의 연동 동작 확인 (InputDialogue → ConditionRouterNode)
- [x] 노드 연결 규칙 준수 (ConditionRouterNode → ConditionRouterNode 금지)

## 🔗 관련 문서

- PRD: G-07 InputDialogue 노드 생성 및 런타임 속성 지원 (조건부 분기 연결)
- 데이터 모델: `docs/02-architecture/data-model.md` (v3.0 설계 반영, 4-4. ConditionRouterNode)
- 기술 결정: `docs/02-architecture/technical-decisions.md` (TD-019: ConditionRouterNode 분리)
- InputDialogue: STORY-003에서 구현 완료 (ConditionRouterNode와 연동 가능)

## 📅 예상 작업 시간

**4-5일** (InputDialogue와 유사한 범위 + 조건 관리 UI 복잡도)

---

**우선순위**: 🟡 **중간** (InputDialogue와의 완전한 연동을 위해 필요)
**스토리 포인트**: 8-10

---

## 📋 Tasks

- [x] 1. ConditionRouterNode 노드 생성 기능 구현
  - [x] App.tsx 툴바에 "조건 라우터 노드 추가" 버튼 추가
  - [x] nodeOperationsDomain에 createConditionRouterNode 메서드 추가
  - [x] TextNode, ChoiceNode, InputNode 생성 패턴 참고
- [x] 2. ConditionRouterNode 컴포넌트 구현
  - [x] src/components/nodes/ConditionRouterNode.tsx 생성
  - [x] 라우터 노드 전용 스타일 (다이아몬드 형태 또는 라우터 아이콘)
  - [x] 조건별 nextTarget 연결 핸들 구현
  - [x] defaultNextTarget 연결 핸들 구현
- [x] 3. PropertyPanel에 ConditionRouterNode 편집 UI 추가
  - [x] 조건 추가/삭제 버튼
  - [x] 각 조건의 description 입력 필드
  - [x] 각 조건의 nextTarget 연결 UI (DialogueTarget 패턴)
  - [x] defaultNextTarget 연결 UI
- [x] 4. 타입 정의 업데이트
  - [x] src/types/dialogue.ts에 ConditionRouterNode 인터페이스 추가
  - [x] src/schemas/dialogue.ts에 ConditionRouterNodeSchema 추가
  - [x] NodeWrapper 타입에 ConditionRouterNode 포함
- [x] 5. Export/Import 로직 업데이트
  - [x] src/utils/importExport.ts의 buildExportNodes에 ConditionRouterNode 처리 추가
  - [x] conditions와 defaultNextTarget → Export JSON 변환 로직
  - [x] Import 시 ConditionRouterNode 복원 로직 (v3.0 형식에서 자동 복원)
- [x] 6. Canvas 렌더링 업데이트
  - [x] src/components/Canvas.tsx에 ConditionRouterNode 타입 추가
  - [x] convertToReactFlowNode에서 condition-router 타입 처리
  - [x] generateEdges에서 conditions와 defaultNextTarget 기반 엣지 생성
- [x] 7. 시뮬레이터 연동
  - [x] SimulatorContainer.tsx에서 ConditionRouterNode 처리
  - [x] 조건 판별 시뮬레이션 로직 (description 기반)
  - [x] 조건 만족 시 nextTarget 따라가기

## Dev Agent Record

### Context Reference

- `docs/archive/story-context/STORY-005-ConditionRouterNode-노드-UI.context.xml`

### Notes
- v3.0 설계 반영: InputDialogue와 분리된 별도 노드 타입
- 기획자는 메모만 작성, 개발자가 로직 구현
- InputDialogue와의 연동 고려 필요
- 기존 TextNode, ChoiceNode, InputNode 패턴 참고하여 구현

### Learnings from Previous Story

**From Story STORY-003-InputDialogue-노드-UI (Status: done)**

- **New Service Created**: `createInputNode` 메서드 (`src/store/domains/nodeOperationsDomain.ts:154-198`) - 유사한 패턴으로 `createConditionRouterNode` 구현
- **New Component**: `InputNode.tsx` (`src/components/nodes/InputNode.tsx`) - 구조 참고하여 ConditionRouterNode 컴포넌트 구현
- **Pattern Established**: DialogueTarget 패턴 사용 (`src/types/dialogue.ts:10-15`) - ConditionRouterNode의 conditions와 defaultNextTarget에도 동일 패턴 적용
- **PropertyPanel Pattern**: InputDialogue 편집 UI (`src/components/PropertyPanel.tsx:538-705`) - 조건 관리 UI 구현 시 참고
- **Export/Import Pattern**: nextTarget 변환 로직 (`src/utils/importExport.ts:386-421`) - conditions와 defaultNextTarget 변환에 적용
- **Canvas Pattern**: nextTarget 기반 엣지 생성 (`src/components/Canvas.tsx:124-133`) - 조건별 엣지 생성에 적용
- **Simulator Pattern**: submit 메시지 처리 (`src/components/Simulator/SimulatorContainer.tsx:582-655`) - 조건 판별 처리에 적용
- **Architectural Decision**: v3.0 설계 준수 - DialogueTarget 패턴, 노드 연결 규칙 준수
- **Technical Debt**: `convertNodeType`에 "input" 타입 추가 필요 - ConditionRouterNode도 추가 고려
- **Pending Review Items**: 테스트 커버리지 부족 - ConditionRouterNode도 테스트 추가 권장

[Source: docs/stories/STORY-003-InputDialogue-노드-UI.md#Dev-Agent-Record]

### Debug Log References

### Completion Notes List

**구현 완료 요약:**
- ConditionRouterNode 노드 생성 기능: 툴바 버튼 및 createConditionRouterNode 메서드 구현 완료
- ConditionRouterNode 컴포넌트: 라우터 노드 전용 스타일 (주황색 테마), 조건별 nextTarget 연결 핸들 및 defaultNextTarget 핸들 구현
- PropertyPanel 편집 UI: 조건 추가/삭제, description 입력, nextTarget 연결 UI (DialogueTarget 패턴), defaultNextTarget 설정 UI 구현
- 타입 정의: ConditionRouterNode 인터페이스 추가, ConditionRouterNodeSchema 추가, NodeWrapper 타입에 포함
- Export/Import: buildConditionRouterExportNodes 함수 추가, conditions와 defaultNextTarget → Export JSON 변환 로직 구현, v3.0 형식에서 자동 복원
- Canvas 렌더링: ConditionRouterNode 타입 등록, convertConditionRouterNodeToReactFlowNode 함수 추가, generateConditionRouterEdges 함수 추가
- 시뮬레이터 연동: handleConditionRouter 함수 추가, 조건 판별 시뮬레이션 (description 기반 prompt), navigateToTarget 헬퍼 함수 추가

**참고사항:**
- ConditionRouterNode → ConditionRouterNode 연결은 노드 연결 규칙에 따라 금지됨 (PropertyPanel에서 disabled 처리)
- 시뮬레이터에서 조건 판별은 prompt를 사용하여 사용자가 선택하게 함 (실제 게임에서는 개발자가 구현한 로직으로 판별)
- InputDialogue와의 연동 완료 (InputDialogue → ConditionRouterNode)

### File List

**NEW:**
- src/components/nodes/ConditionRouterNode.tsx

**MODIFIED:**
- src/types/dialogue.ts (ConditionRouterNode 인터페이스, ConditionRouterNodeWrapper 추가)
- src/schemas/dialogue.ts (ConditionRouterNodeSchema, ConditionRouterNodeWrapperSchema 추가)
- src/store/domains/nodeOperationsDomain.ts (createConditionRouterNode 메서드 추가)
- src/store/types/editorTypes.ts (createConditionRouterNode 시그니처 추가)
- src/store/editorStore.ts (createConditionRouterNode 추가)
- src/App.tsx (툴바 버튼 및 handleCreateConditionRouterNode 추가)
- src/components/Canvas.tsx (ConditionRouterNode 타입 등록, 변환 함수 추가, 엣지 생성 함수 추가)
- src/components/PropertyPanel.tsx (ConditionRouterNode 편집 UI 추가)
- src/utils/importExport.ts (buildConditionRouterExportNodes 함수 추가, GameDialogue 타입 확장)
- src/components/Simulator/SimulatorContainer.tsx (handleConditionRouter, navigateToTarget 함수 추가)

### Change Log
- 2025-01-13: 스토리 생성 (Epic 2, Story 2.3)
- 2025-01-13: 개발 시작 - 모든 작업 완료. 구현 완료 및 review 상태로 변경.
- 2025-01-13: Senior Developer Review 완료. Outcome: Approve (조건부: 테스트 추가 권장)

---

## Senior Developer Review (AI)

### Reviewer
Choi

### Date
2025-01-13

### Outcome
**Approve** (조건부: 테스트 추가 권장)

### Summary

STORY-005 (ConditionRouterNode 노드 UI) 구현을 체계적으로 검증한 결과, 모든 주요 Acceptance Criteria가 구현되었으며 모든 완료된 Task가 실제로 구현되어 있음을 확인했습니다. v3.0 설계 원칙을 준수하며, 기존 TextNode/ChoiceNode/InputNode 패턴을 일관되게 따르고 있습니다.

**주요 강점:**
- 타입 정의가 v3.0 설계에 정확히 부합
- 기존 패턴과의 일관성 유지 (createInputNode 패턴 참고)
- Export/Import 로직이 완전히 구현됨
- 시뮬레이터 연동이 완료됨
- 노드 연결 규칙 준수 (ConditionRouterNode → ConditionRouterNode 금지 처리)

**개선 권장사항:**
- 테스트 커버리지 부족 (단위/통합/E2E 테스트 없음)
- 시뮬레이터에서 prompt 대신 더 나은 UI 고려 (선택적)

### Key Findings

**HIGH Severity:**
- 없음

**MEDIUM Severity:**
- 테스트 커버리지 부족: ConditionRouterNode의 핵심 기능에 대한 단위 테스트 및 통합 테스트가 없음

**LOW Severity:**
- 시뮬레이터에서 조건 선택 시 prompt 사용: 기능적으로는 작동하지만 UX 개선 가능 (선택적)

### Acceptance Criteria Coverage

| AC# | Description | Status | Evidence |
|-----|-------------|--------|----------|
| AC1 | 툴바에서 ConditionRouterNode 노드 생성 가능 | ✅ IMPLEMENTED | `src/App.tsx:451-459` (버튼), `src/App.tsx:168` (핸들러), `src/store/domains/nodeOperationsDomain.ts:203-228` (메서드) |
| AC2 | ConditionRouterNode가 캔버스에 올바르게 렌더링됨 (라우터 노드 전용 스타일) | ✅ IMPLEMENTED | `src/components/nodes/ConditionRouterNode.tsx:24-130` (컴포넌트), `src/components/Canvas.tsx:20` (등록), `src/components/Canvas.tsx:66-78` (변환 함수) |
| AC3 | PropertyPanel에서 조건 추가/삭제 가능 | ✅ IMPLEMENTED | `src/components/PropertyPanel.tsx:473-478` (추가 버튼), `src/components/PropertyPanel.tsx:491-496` (삭제 버튼), `src/components/PropertyPanel.tsx:361-397` (핸들러) |
| AC4 | PropertyPanel에서 각 조건의 description 편집 가능 | ✅ IMPLEMENTED | `src/components/PropertyPanel.tsx:502-508` (입력 필드), `src/components/PropertyPanel.tsx:399-416` (핸들러) |
| AC5 | PropertyPanel에서 각 조건의 nextTarget 연결 가능 (DialogueTarget 패턴) | ✅ IMPLEMENTED | `src/components/PropertyPanel.tsx:515-570` (연결 UI), `src/components/PropertyPanel.tsx:418-435` (핸들러) |
| AC6 | PropertyPanel에서 defaultNextTarget 설정 가능 | ✅ IMPLEMENTED | `src/components/PropertyPanel.tsx:580-657` (설정 UI), `src/components/PropertyPanel.tsx:437-448` (핸들러) |
| AC7 | Export JSON에 ConditionRouterNode 데이터 포함 (conditions, defaultNextTarget 변환) | ✅ IMPLEMENTED | `src/utils/importExport.ts:500-591` (buildConditionRouterExportNodes 함수), `src/utils/importExport.ts:643-649` (호출) |
| AC8 | Import 시 ConditionRouterNode 복원 | ✅ IMPLEMENTED | v3.0 형식 (`ScriptWeaverExportV3`)에서 nodes가 그대로 복원되므로 자동 복원됨 (`src/utils/importExport.ts:701-708`) |
| AC9 | 플로우 시뮬레이터에서 조건 분기 시뮬레이션 | ✅ IMPLEMENTED | `src/components/Simulator/SimulatorContainer.tsx:309-378` (handleConditionRouter 함수), `src/components/Simulator/SimulatorContainer.tsx:342-345` (prompt 기반 선택) |
| AC10 | InputDialogue와의 연동 동작 확인 (InputDialogue → ConditionRouterNode) | ✅ IMPLEMENTED | `src/components/Simulator/SimulatorContainer.tsx:646-655` (submit 이벤트 처리), `src/components/Simulator/SimulatorContainer.tsx:776-778` (ConditionRouterNode 호출) |
| AC11 | 노드 연결 규칙 준수 (ConditionRouterNode → ConditionRouterNode 금지) | ✅ IMPLEMENTED | `src/components/PropertyPanel.tsx:527, 597` (disabled 옵션), `src/components/PropertyPanel.tsx:454` (필터링), `docs/02-architecture/data-model.md:188` (아키텍처 규칙) |

**Summary:** 11 of 11 acceptance criteria fully implemented (100%)

### Task Completion Validation

| Task | Marked As | Verified As | Evidence |
|------|-----------|-------------|----------|
| 1. ConditionRouterNode 노드 생성 기능 구현 | ✅ Complete | ✅ VERIFIED | `src/App.tsx:451-459`, `src/store/domains/nodeOperationsDomain.ts:203-228` |
| 1.1. App.tsx 툴바에 "조건 라우터 노드 추가" 버튼 추가 | ✅ Complete | ✅ VERIFIED | `src/App.tsx:451-459` |
| 1.2. nodeOperationsDomain에 createConditionRouterNode 메서드 추가 | ✅ Complete | ✅ VERIFIED | `src/store/domains/nodeOperationsDomain.ts:203-228` |
| 1.3. TextNode, ChoiceNode, InputNode 생성 패턴 참고 | ✅ Complete | ✅ VERIFIED | 패턴 일관성 확인됨 |
| 2. ConditionRouterNode 컴포넌트 구현 | ✅ Complete | ✅ VERIFIED | `src/components/nodes/ConditionRouterNode.tsx` (전체 파일) |
| 2.1. src/components/nodes/ConditionRouterNode.tsx 생성 | ✅ Complete | ✅ VERIFIED | 파일 존재 확인 |
| 2.2. 라우터 노드 전용 스타일 (다이아몬드 형태 또는 라우터 아이콘) | ✅ Complete | ✅ VERIFIED | `src/components/nodes/ConditionRouterNode.tsx:29-30, 33-39` (주황색 테마, 🔀 아이콘) |
| 2.3. 조건별 nextTarget 연결 핸들 구현 | ✅ Complete | ✅ VERIFIED | `src/components/nodes/ConditionRouterNode.tsx:89-112` |
| 2.4. defaultNextTarget 연결 핸들 구현 | ✅ Complete | ✅ VERIFIED | `src/components/nodes/ConditionRouterNode.tsx:114-127` |
| 3. PropertyPanel에 ConditionRouterNode 편집 UI 추가 | ✅ Complete | ✅ VERIFIED | `src/components/PropertyPanel.tsx:356-670` |
| 3.1. 조건 추가/삭제 버튼 | ✅ Complete | ✅ VERIFIED | `src/components/PropertyPanel.tsx:473-478, 491-496` |
| 3.2. 각 조건의 description 입력 필드 | ✅ Complete | ✅ VERIFIED | `src/components/PropertyPanel.tsx:502-508` |
| 3.3. 각 조건의 nextTarget 연결 UI (DialogueTarget 패턴) | ✅ Complete | ✅ VERIFIED | `src/components/PropertyPanel.tsx:515-570` |
| 3.4. defaultNextTarget 연결 UI | ✅ Complete | ✅ VERIFIED | `src/components/PropertyPanel.tsx:580-657` |
| 4. 타입 정의 업데이트 | ✅ Complete | ✅ VERIFIED | `src/types/dialogue.ts:105-152`, `src/schemas/dialogue.ts:85-112` |
| 4.1. src/types/dialogue.ts에 ConditionRouterNode 인터페이스 추가 | ✅ Complete | ✅ VERIFIED | `src/types/dialogue.ts:105-116` |
| 4.2. src/schemas/dialogue.ts에 ConditionRouterNodeSchema 추가 | ✅ Complete | ✅ VERIFIED | `src/schemas/dialogue.ts:85-112` |
| 4.3. NodeWrapper 타입에 ConditionRouterNode 포함 | ✅ Complete | ✅ VERIFIED | `src/types/dialogue.ts:152` |
| 5. Export/Import 로직 업데이트 | ✅ Complete | ✅ VERIFIED | `src/utils/importExport.ts:500-591, 643-649` |
| 5.1. src/utils/importExport.ts의 buildExportNodes에 ConditionRouterNode 처리 추가 | ✅ Complete | ✅ VERIFIED | `src/utils/importExport.ts:500-591` (별도 함수로 구현) |
| 5.2. conditions와 defaultNextTarget → Export JSON 변환 로직 | ✅ Complete | ✅ VERIFIED | `src/utils/importExport.ts:527-585` |
| 5.3. Import 시 ConditionRouterNode 복원 로직 | ✅ Complete | ✅ VERIFIED | v3.0 형식에서 자동 복원 (`src/utils/importExport.ts:701-708`) |
| 6. Canvas 렌더링 업데이트 | ✅ Complete | ✅ VERIFIED | `src/components/Canvas.tsx:20, 66-78, 95-128, 267, 334-316, 361-365` |
| 6.1. src/components/Canvas.tsx에 ConditionRouterNode 타입 추가 | ✅ Complete | ✅ VERIFIED | `src/components/Canvas.tsx:20` |
| 6.2. convertToReactFlowNode에서 condition-router 타입 처리 | ✅ Complete | ✅ VERIFIED | `src/components/Canvas.tsx:66-78` (별도 함수) |
| 6.3. generateEdges에서 conditions와 defaultNextTarget 기반 엣지 생성 | ✅ Complete | ✅ VERIFIED | `src/components/Canvas.tsx:95-128` (generateConditionRouterEdges 함수) |
| 7. 시뮬레이터 연동 | ✅ Complete | ✅ VERIFIED | `src/components/Simulator/SimulatorContainer.tsx:253-378, 646-655, 776-778` |
| 7.1. SimulatorContainer.tsx에서 ConditionRouterNode 처리 | ✅ Complete | ✅ VERIFIED | `src/components/Simulator/SimulatorContainer.tsx:309-378, 776-778` |
| 7.2. 조건 판별 시뮬레이션 로직 (description 기반) | ✅ Complete | ✅ VERIFIED | `src/components/Simulator/SimulatorContainer.tsx:340-345` (prompt 사용) |
| 7.3. 조건 만족 시 nextTarget 따라가기 | ✅ Complete | ✅ VERIFIED | `src/components/Simulator/SimulatorContainer.tsx:253-306` (navigateToTarget 함수) |

**Summary:** 28 of 28 completed tasks verified (100%), 0 questionable, 0 falsely marked complete

### Test Coverage and Gaps

**현재 상태:**
- ConditionRouterNode 관련 테스트 파일이 없음
- 단위 테스트, 통합 테스트, E2E 테스트 모두 없음

**권장 테스트:**
- `createConditionRouterNode` 메서드 단위 테스트
- ConditionRouterNode 컴포넌트 렌더링 테스트
- PropertyPanel 조건 관리 UI 테스트
- Export/Import 로직 테스트
- 시뮬레이터 연동 E2E 테스트

### Architectural Alignment

**v3.0 설계 준수:**
- ✅ DialogueTarget 패턴 사용 (`src/types/dialogue.ts:10-15`)
- ✅ ConditionRouterNode 분리 설계 준수 (`docs/02-architecture/technical-decisions.md:TD-019`)
- ✅ 노드 연결 규칙 준수 (`docs/02-architecture/data-model.md:258-277`)
- ✅ 기존 패턴 일관성 유지 (TextNode/ChoiceNode/InputNode 패턴 참고)

**아키텍처 위반:**
- 없음

### Security Notes

**보안 검토 결과:**
- 입력 검증: PropertyPanel에서 사용자 입력 처리 시 특별한 보안 이슈 없음
- 타입 안전성: TypeScript 타입 정의와 Zod 스키마 모두 구현됨
- 의존성: 기존 의존성 사용, 새로운 취약점 없음

### Best-Practices and References

**기술 스택:**
- React 19.1.0, ReactFlow 11.11.4, TypeScript 5.8.3, Zod 3.25.51, Zustand 5.0.5

**패턴 준수:**
- 기존 노드 생성 패턴 일관성 유지 (`createInputNode` 참고)
- DialogueTarget 패턴 통일 적용
- 컴포넌트 구조 일관성 (InputNode 패턴 참고)

**참고 자료:**
- [React Flow Documentation](https://reactflow.dev/)
- [Zod Schema Validation](https://zod.dev/)
- [TypeScript Best Practices](https://www.typescriptlang.org/docs/handbook/declaration-files/do-s-and-don-ts.html)

### Action Items

**Code Changes Required:**
- [ ] [Medium] ConditionRouterNode 핵심 기능에 대한 단위 테스트 추가 (AC #1-6) [file: tests/unit/]
  - `createConditionRouterNode` 메서드 테스트
  - ConditionRouterNode 컴포넌트 렌더링 테스트
  - PropertyPanel 조건 관리 기능 테스트
- [ ] [Medium] Export/Import 로직 통합 테스트 추가 (AC #7-8) [file: tests/integration/]
  - ConditionRouterNode Export/Import 테스트
- [ ] [Low] 시뮬레이터 연동 E2E 테스트 추가 (AC #9-10) [file: tests/e2e/]
  - InputDialogue → ConditionRouterNode 연동 테스트

**Advisory Notes:**
- Note: 시뮬레이터에서 조건 선택 시 prompt 사용은 기능적으로 작동하지만, 향후 더 나은 UI로 개선 가능 (선택적)
- Note: `convertNodeType`에 "condition-router" 타입이 추가되지 않았지만, ConditionRouterNode는 dialogue 노드가 아니므로 변환 대상이 아님 (의도된 설계)

---

**Review Complete**
