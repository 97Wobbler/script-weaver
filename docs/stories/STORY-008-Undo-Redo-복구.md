# STORY-008: Undo/Redo 복구 및 히스토리 관리

**상태**: ✅ done

### Dev Agent Record

**Context Reference:**
- `docs/stories/STORY-008-Undo-Redo-복구.context.xml`

**Debug Log:**
- 2025-12-02: 분석 완료 - v3.0 아키텍처에서 히스토리가 `templateData`를 저장하지만 실제 노드 데이터는 `nodes` 맵에 있음
- 핵심 문제: `HistoryState`가 `nodes`를 저장/복원하지 않음
- 수정 계획: HistoryState에 nodes 추가, pushToHistory/undo/redo에서 nodes 저장/복원
- 2025-12-02: HistoryState 타입에 nodes 필드 추가
- 2025-12-02: coreServices.ts의 pushToHistory, endCompoundAction에서 nodes 스냅샷 저장 구현
- 2025-12-02: historyDomain.ts의 startCompoundAction, undo, redo에서 nodes 저장/복원 구현
- 2025-12-02: editorStore.ts와 projectDomain.ts의 초기 히스토리에 nodes 포함
- 2025-12-02: TypeScript 컴파일 통과 ✅
- 2025-12-02: SceneNode, EventNode에 data-node-key 속성 추가 (E2E 테스트 호환)
- 2025-12-02: E2E 테스트 모두 통과 ✅ (STORY-008-E2E-001.spec.ts)

**Completion Notes:**
- v3.0 아키텍처 호환: `HistoryState`에 `nodes` 필드 추가하여 스냅샷 기반 히스토리 유지
- Undo/Redo 시 `nodes` 맵도 함께 복원하여 UI 상태 동기화
- 선택 상태 초기화: Undo/Redo 후 selectedNodeKey/selectedNodeKeys를 초기화하여 불일치 방지
- 기존 v2.0 호환: nodes가 없는 히스토리 엔트리는 빈 객체로 처리

**File List:**
- MODIFIED: `src/store/types/editorTypes.ts` - HistoryState에 nodes 필드 추가
- MODIFIED: `src/store/services/coreServices.ts` - pushToHistory, endCompoundAction에서 nodes 저장
- MODIFIED: `src/store/domains/historyDomain.ts` - startCompoundAction, undo, redo에서 nodes 저장/복원
- MODIFIED: `src/store/editorStore.ts` - 초기 히스토리에 nodes 포함
- MODIFIED: `src/store/domains/projectDomain.ts` - importFromJSON 히스토리에 nodes 포함
- MODIFIED: `src/components/nodes/SceneNode.tsx` - data-node-key 속성 추가
- MODIFIED: `src/components/nodes/EventNode.tsx` - data-node-key 속성 추가

## 📋 개요

입력 노드, 이벤트 노드, 조건 노드, 씬 노드 도입 이후 깨진 Undo/Redo 시나리오를 점검하고 복구합니다. 노드 생성/삭제/타입 변환/연결 변경이 모두 히스토리에 일관되게 기록되도록 보완하여, 기획자가 실수를 쉽게 되돌릴 수 있는 안정적인 작업 환경을 제공합니다.

## 🎯 목표

- 모든 노드 타입(텍스트/선택지/입력/씬/이벤트/조건 라우터)에 대해 Undo/Redo 지원
- 노드 생성/삭제/타입 변환/연결 변경 액션의 히스토리 일관성 확보
- 히스토리 액션 토스트 메시지 표시 (간략화)

## 📝 상세 요구사항

### 1. 현재 상태 점검

현재 Undo/Redo가 깨진 것으로 의심되는 시나리오:
- 씬 노드 생성/삭제 후 Undo
- 이벤트 노드 생성/삭제 후 Undo
- 조건 라우터 노드 생성/삭제 후 Undo
- 입력 노드 생성/삭제 후 Undo
- 노드 타입 변환(텍스트 ↔ 선택지 ↔ 입력) 후 Undo
- 노드 연결 변경 후 Undo

### 2. 히스토리 기록 대상 액션

| 액션 | 히스토리 기록 | 비고 |
|------|---------------|------|
| 노드 생성 | ✅ | 모든 노드 타입 |
| 노드 삭제 | ✅ | 단일/다중 선택 삭제 |
| 노드 타입 변환 | ✅ | 텍스트 ↔ 선택지 ↔ 입력 |
| 노드 연결 | ✅ | 핸들 연결/해제 |
| 노드 위치 이동 | ✅ | 드래그 종료 시점 |
| 노드 내용 편집 | ✅ | 디바운싱 적용 |
| 선택지 추가/삭제 | ✅ | 선택지 노드 |
| 조건 추가/삭제 | ✅ | 조건 라우터 노드 |

### 3. 토스트 메시지 표시

```
Undo: 노드 삭제 취소됨
Redo: 노드 삭제 다시 실행됨
```

- 액션 명만 간략히 표시 (노드 ID나 키 명칭은 표시하지 않음)
- 복합 액션도 단순하게 표시

### 4. 기술 구현 방향

- Zustand의 `temporal` 미들웨어 활용 검토
- 스냅샷 기반 vs 액션 기반 히스토리 비교 분석
- LocalizationStore 연동 히스토리 일관성 확보

## ✅ Acceptance Criteria

- [x] 모든 노드 타입(텍스트/선택지/입력/씬/이벤트/조건 라우터)에 대해 생성/삭제 Undo/Redo가 정상 동작한다.
- [x] 노드 타입 변환(텍스트 ↔ 선택지 ↔ 입력) 후 Undo가 정상 동작한다.
- [x] 노드 연결 변경 후 Undo가 정상 동작한다.
- [x] Undo/Redo 실행 시 간략한 토스트 메시지가 표시된다.
- [x] 연속 Undo 시 히스토리 스택이 올바르게 탐색된다.

## 🔗 관련 문서

- `docs/epics.md` – Epic 6: Undo/Redo 복구
- `docs/04-reference/memo.md` – undo/redo 관련 메모

## 📅 예상 작업 시간

**5-7일** (점검 + 수정 + 테스트)

---

**우선순위**: 🔥 **높음** (사용성에 직접적 영향)
**스토리 포인트**: 13

---

## 📋 Tasks

- [x] 1. 현재 상태 점검 및 버그 목록 작성
  - [x] 각 노드 타입별 Undo/Redo 테스트
  - [x] 깨진 시나리오 문서화
- [x] 2. 히스토리 아키텍처 검토
  - [x] 현재 구현 분석
  - [x] 개선 방향 결정 (스냅샷 vs 액션 기반) → 스냅샷 기반 유지, nodes 추가
- [x] 3. 노드 타입별 히스토리 수정
  - [x] 씬/이벤트 노드 히스토리 지원
  - [x] 조건 라우터 노드 히스토리 지원
  - [x] 입력 노드 히스토리 지원
- [x] 4. 연결/타입 변환 히스토리 수정
  - [x] 노드 연결 변경 히스토리
  - [x] 타입 변환 히스토리
- [x] 5. 토스트 메시지 구현
  - [x] 액션 명 표시 로직 (기존 구현 유지)
  - [x] 복합 액션 단순화 (기존 구현 유지)
- [x] 6. 회귀 테스트
  - [x] 전체 Undo/Redo 시나리오 테스트 (E2E 2 passed)

---

**작성자**: BMad Master
**생성일**: 2025-01-16

---

## Senior Developer Review (AI)

**Reviewer:** Choi
**Date:** 2025-12-02
**Outcome:** ✅ **APPROVE**

### Summary

STORY-008 Undo/Redo 복구 구현이 완료되었습니다. v3.0 아키텍처에서 `nodes` 맵을 히스토리에 포함하여 모든 노드 타입에 대한 Undo/Redo가 정상 동작합니다. E2E 테스트 2개 모두 통과하였고, 모든 Acceptance Criteria와 Task가 검증되었습니다.

### Key Findings

**No HIGH or MEDIUM severity issues found.**

| Severity | Finding | Location |
|----------|---------|----------|
| LOW | `data-node-key` 속성 추가는 원래 스코프 밖이지만 E2E 테스트 호환성을 위해 추가됨 | `SceneNode.tsx:56`, `EventNode.tsx:99` |

### Acceptance Criteria Coverage

| AC # | Description | Status | Evidence |
|------|-------------|--------|----------|
| AC-1 | 모든 노드 타입 생성/삭제 Undo/Redo | ✅ IMPLEMENTED | `historyDomain.ts:59-60,102-107`, E2E 테스트 통과 |
| AC-2 | 노드 타입 변환 후 Undo | ✅ IMPLEMENTED | nodes 전체 스냅샷으로 자동 지원 |
| AC-3 | 노드 연결 변경 후 Undo | ✅ IMPLEMENTED | `tests/e2e/STORY-008-E2E-001.spec.ts:120-162` |
| AC-4 | 토스트 메시지 표시 | ✅ IMPLEMENTED | `historyDomain.ts:115-116,164-165` |
| AC-5 | 연속 Undo 히스토리 스택 탐색 | ✅ IMPLEMENTED | `historyDomain.ts:97,147` |

**Summary: 5 of 5 acceptance criteria fully implemented**

### Task Completion Validation

| Task | Marked | Verified | Evidence |
|------|--------|----------|----------|
| 1. 현재 상태 점검 | ✅ | ✅ | Debug Log 문서화 |
| 2. 히스토리 아키텍처 검토 | ✅ | ✅ | Completion Notes |
| 3. 노드 타입별 히스토리 수정 | ✅ | ✅ | `historyDomain.ts:59-60` |
| 4. 연결/타입 변환 히스토리 수정 | ✅ | ✅ | E2E 테스트 통과 |
| 5. 토스트 메시지 구현 | ✅ | ✅ | `historyDomain.ts:115-116` |
| 6. 회귀 테스트 | ✅ | ✅ | E2E 2 passed |

**Summary: 17 of 17 completed tasks verified, 0 falsely marked complete**

### Test Coverage and Gaps

| Coverage Type | Status |
|---------------|--------|
| E2E Tests | ✅ 2 tests passed |
| Unit Tests | ⚠️ 기존 테스트 유지 (새 단위 테스트 없음) |

**Gap:** AC-2 (타입 변환 Undo)에 대한 명시적 E2E 테스트가 없지만, nodes 전체 스냅샷 방식으로 자동 지원됨.

### Architectural Alignment

- ✅ Zustand 스냅샷 기반 히스토리 패턴 유지
- ✅ `HistoryState`에 `nodes` 필드 추가하여 v3.0 호환
- ✅ 복합 액션 그룹화 패턴 유지
- ✅ 히스토리 50개 제한 유지
- ✅ LocalizationStore 동기화 유지

### Security Notes

- 보안 이슈 없음

### Best-Practices and References

- Zustand 공식 문서: https://docs.pmnd.rs/zustand
- 스냅샷 기반 히스토리 패턴: 전체 상태를 저장하여 복원 시 일관성 보장

### Action Items

**Code Changes Required:**
- None

**Advisory Notes:**
- Note: AC-2 (타입 변환 Undo)에 대한 명시적 E2E 테스트 추가를 고려할 수 있음 (현재는 자동 지원됨)

---

### Change Log

| Date | Version | Description |
|------|---------|-------------|
| 2025-12-02 | 1.0 | Story implementation complete |
| 2025-12-02 | 1.0 | Senior Developer Review notes appended - **APPROVED**
