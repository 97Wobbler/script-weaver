# Test Design: v3.0 리팩토링 회귀 테스트

**Date:** 2025-11-09
**Author:** Choi
**Status:** Draft

---

## Executive Summary

**Scope:** v3.0 아키텍처 마이그레이션 후 회귀 버그 검증을 위한 테스트 설계

**Risk Summary:**

- Total risks identified: 12
- High-priority risks (≥6): 4
- Critical categories: TECH, DATA, BUS

**Coverage Summary:**

- Smoke scenarios: 3 (0.5 hours)
- P0 scenarios: 8 (16 hours)
- P1 scenarios: 12 (12 hours)
- P2/P3 scenarios: 6 (3 hours)
- **Total effort**: 31.5 hours (~4 days)

---

## Risk Assessment

### High-Priority Risks (Score ≥6)

| Risk ID | Category | Description | Probability | Impact | Score | Mitigation | Owner | Timeline |
| ------- | -------- | ----------- | ----------- | ------ | ----- | ------------ | ------- | -------- |
| R-001 | **TECH** | PropertyPanel이 구버전 데이터 구조(templateData) 참조 → selectedNode가 undefined | 3 | 3 | **9** | PropertyPanel.tsx 72-73줄 수정: `nodes` 직접 접근으로 변경 | DEV | 즉시 |
| R-002 | **DATA** | nodes 구조 변경으로 인한 데이터 손실 가능성 (templateData → nodes 마이그레이션) | 2 | 3 | 6 | 마이그레이션 로직 검증 및 E2E 테스트 | QA | 1주 |
| R-003 | **BUS** | 노드 선택 후 속성 편집 불가 → 사용자 워크플로 완전 차단 | 3 | 2 | 6 | 회귀 테스트 자동화로 조기 감지 체계 구축 | QA | 1주 |
| R-004 | **TECH** | v3.0 persist 타입 호환성 문제로 localStorage 복원 실패 가능성 | 2 | 3 | 6 | persist middleware 타입 검증 및 복원 테스트 | DEV | 1주 |

### Medium-Priority Risks (Score 3-4)

| Risk ID | Category | Description | Probability | Impact | Score | Mitigation | Owner |
| ------- | -------- | ----------- | ----------- | ------ | ----- | ------------ | ------- |
| R-005 | TECH | Canvas 선택 상태와 PropertyPanel 동기화 실패 | 2 | 2 | 4 | React Flow 이벤트 핸들러 검증 | DEV |
| R-006 | DATA | SceneNode/EventNode 참조 누락으로 연결 끊김 | 1 | 3 | 3 | 노드 타입별 렌더링 테스트 | QA |
| R-007 | TECH | 다중 선택 시 PropertyPanel 표시 오류 | 2 | 2 | 4 | 다중 선택 UI 상태 테스트 | QA |
| R-008 | BUS | LocalizationStore 동기화 지연으로 키 참조 불일치 | 1 | 3 | 3 | 동기화 타이밍 검증 | DEV |

### Low-Priority Risks (Score 1-2)

| Risk ID | Category | Description | Probability | Impact | Score | Action |
| ------- | -------- | ----------- | ----------- | ------ | ----- | ------- |
| R-009 | OPS | Undo/Redo 히스토리 스택 메모리 누수 | 1 | 2 | 2 | 모니터링 |
| R-010 | TECH | 레이아웃 엔진 성능 저하 (100개 노드 제한) | 1 | 2 | 2 | 성능 테스트 |
| R-011 | BUS | 드래그 앤 드롭 이벤트 핸들러 미작동 | 1 | 1 | 1 | 수동 검증 |
| R-012 | DATA | Export JSON 스키마 버전 불일치 | 1 | 2 | 2 | 스키마 검증 |

### Risk Category Legend

- **TECH**: Technical/Architecture (데이터 구조 변경, 타입 불일치, 통합 오류)
- **SEC**: Security (접근 제어, 인증, 데이터 노출)
- **PERF**: Performance (SLA 위반, 성능 저하, 리소스 제한)
- **DATA**: Data Integrity (데이터 손실, 손상, 불일치)
- **BUS**: Business Impact (UX 저해, 비즈니스 로직 오류, 매출 영향)
- **OPS**: Operations (배포, 설정, 모니터링)

---

## Test Coverage Plan

### Test ID Convention

**Format:** `{epic}-{level}-{sequence}`

**Components:**
- **Epic**: `REFACTOR-V3` (v3.0 리팩토링 작업)
- **Level**:
  - `SMOKE` - Smoke tests
  - `E2E` - End-to-End tests
  - `INT` - Integration tests
  - `COMP` - Component tests
  - `UNIT` - Unit tests
- **Sequence**: 001부터 순차 증가

**Examples:**
- `REFACTOR-V3-SMOKE-001`: 노드 생성 가능 여부
- `REFACTOR-V3-E2E-001`: 노드 선택 → PropertyPanel 표시 (텍스트 노드)
- `REFACTOR-V3-INT-001`: LocalizationStore 동기화
- `REFACTOR-V3-COMP-001`: 씬 노드 렌더링

---

### Smoke Tests (Priority: P0-Smoke) - Run on every commit (BEFORE P0)

**Criteria**: 빠른 빌드 차단 이슈 감지 (<5분)

| Test ID | Requirement | Test Level | Test Count | Execution Time | Owner |
| ------- | ----------- | ---------- | ---------- | -------------- | ----- |
| REFACTOR-V3-SMOKE-001 | 노드 생성 가능 여부 | Unit | 1 | 30s | DEV |
| REFACTOR-V3-SMOKE-002 | PropertyPanel 렌더링 | Component | 1 | 30s | DEV |
| REFACTOR-V3-SMOKE-003 | 프로젝트 저장/로드 기본 동작 | Integration | 1 | 1min | DEV |

**Total Smoke**: 3 tests, 0.5 hours development, 2 minutes execution

---

### P0 (Critical) - Run on every commit (AFTER Smoke)

**Criteria**: 핵심 워크플로 차단 + High risk (≥6) + 우회 방법 없음

| Test ID | Requirement | Test Level | Risk Link | Test Count | Owner | Notes |
| ------- | ----------- | ---------- | --------- | ---------- | ----- | ----- |
| REFACTOR-V3-E2E-001 | 노드 선택 → PropertyPanel 표시 | E2E | R-001, R-003 | 2 | QA | 텍스트/선택지 노드 각각 |
| REFACTOR-V3-E2E-002 | PropertyPanel에서 텍스트 편집 | E2E | R-001, R-003 | 2 | QA | speaker, content 수정 |
| REFACTOR-V3-E2E-003 | 프로젝트 저장 → 로드 후 데이터 복원 | E2E | R-002, R-004 | 2 | QA | templateData → nodes 마이그레이션 |
| REFACTOR-V3-INT-001 | LocalizationStore 동기화 | Integration | R-008 | 1 | DEV | 키 생성/수정 동기화 |
| REFACTOR-V3-COMP-001 | 씬/이벤트 노드 렌더링 | Component | R-006 | 1 | DEV | v3.0 새 노드 타입 |

**Total P0**: 8 tests, 16 hours (E2E: 2h/test, Integration: 1h, Component: 1h)

### P1 (High) - Run on PR to main

**Criteria**: 중요 기능 + Medium risk (3-4) + 일반적인 워크플로

| Test ID | Requirement | Test Level | Risk Link | Test Count | Owner | Notes |
| ------- | ----------- | ---------- | --------- | ---------- | ----- | ----- |
| REFACTOR-V3-E2E-004 | 다중 노드 선택 | E2E | R-007 | 2 | QA | Ctrl+클릭, 드래그 선택 |
| REFACTOR-V3-INT-002 | 노드 생성 후 자동 배치 | Integration | R-010 | 2 | DEV | 텍스트/선택지 노드 |
| REFACTOR-V3-INT-003 | Undo/Redo 히스토리 관리 | Integration | R-009 | 2 | DEV | 단일/복합 액션 |
| REFACTOR-V3-INT-004 | CSV/JSON Export 검증 | Integration | R-012 | 2 | DEV | 스키마 버전 체크 |
| REFACTOR-V3-COMP-002 | Canvas 이벤트 핸들링 | Component | R-005 | 2 | DEV | 클릭, 드래그, 연결 |
| REFACTOR-V3-INT-005 | 노드 타입 변환 | Integration | R-006 | 2 | DEV | Text ↔ Choice |

**Total P1**: 12 tests, 12 hours (각 1h)

---

### P2 (Medium) - Run nightly/weekly

**Criteria**: 부가 기능 + Low risk (1-2) + 엣지 케이스

| Test ID | Requirement | Test Level | Risk Link | Test Count | Owner | Notes |
| ------- | ----------- | ---------- | --------- | ---------- | ----- | ----- |
| REFACTOR-V3-E2E-005 | 드래그 앤 드롭 이벤트 | E2E | R-011 | 1 | QA | 이벤트 칩 → 노드 변환 |
| REFACTOR-V3-UNIT-001 | 레이아웃 엔진 성능 | Unit | R-010 | 2 | DEV | 100개 노드 제한 |
| REFACTOR-V3-UNIT-002 | Persist middleware 타입 복원 | Unit | R-004 | 2 | DEV | selectedNodeKeys Set 변환 |
| REFACTOR-V3-INT-006 | 노드 삭제 시 LocalizationStore 정리 | Integration | R-008 | 1 | DEV | 미사용 키 제거 |

**Total P2**: 6 tests, 3 hours (각 0.5h)

### P3 (Low) - Run on-demand

현재 범위에 P3 시나리오 없음 (회귀 버그 검증에 집중)

---

## Execution Order

### Smoke Tests (<5 min)

**Purpose**: 빌드 차단 이슈 조기 발견

- [ ] 노드 생성 가능 여부 (30s)
- [ ] PropertyPanel 렌더링 (30s)
- [ ] 프로젝트 저장/로드 (1min)

**Total**: 3 scenarios

### P0 Tests (<10 min)

**Purpose**: 핵심 경로 검증

- [ ] 노드 선택 → PropertyPanel 표시 (E2E)
- [ ] PropertyPanel 텍스트 편집 (E2E)
- [ ] 프로젝트 데이터 복원 (E2E)
- [ ] LocalizationStore 동기화 (Integration)
- [ ] 씬/이벤트 노드 렌더링 (Component)

**Total**: 8 scenarios

### P1 Tests (<30 min)

**Purpose**: 중요 기능 커버리지

- [ ] 다중 노드 선택 (E2E)
- [ ] 노드 자동 배치 (Integration)
- [ ] Undo/Redo (Integration)
- [ ] Export 검증 (Integration)
- [ ] Canvas 이벤트 (Component)
- [ ] 노드 타입 변환 (Integration)

**Total**: 12 scenarios

### P2/P3 Tests (<60 min)

**Purpose**: 전체 회귀 커버리지

- [ ] 드래그 앤 드롭 (E2E)
- [ ] 레이아웃 성능 (Unit)
- [ ] Persist 타입 복원 (Unit)
- [ ] 키 정리 (Integration)

**Total**: 6 scenarios

---

## Resource Estimates

### Test Development Effort

| Priority | Count | Hours/Test | Total Hours | Notes |
| -------- | ----- | ---------- | ----------- | ----- |
| Smoke | 3 | 0.17 | 0.5 | 빠른 빌드 차단 검증 |
| P0 | 8 | 2.0 | 16 | 복잡한 E2E, 데이터 마이그레이션 |
| P1 | 12 | 1.0 | 12 | 표준 Integration/Component |
| P2 | 6 | 0.5 | 3 | 단순 Unit 테스트 |
| P3 | 0 | 0 | 0 | N/A |
| **Total** | **29** | **-** | **31.5** | **~4 days** |

### Prerequisites

**Test Data:**

- ✅ EditorStore 픽스처 - `tests/fixtures/editorStore.fixture.ts`
  - v2.0 구버전 데이터 구조 샘플
  - v3.0 신버전 데이터 구조 샘플
  - 마이그레이션 검증 유틸리티
  - 100개 노드 대규모 프로젝트 (성능 테스트용)
- ✅ LocalizationStore 픽스처 - `tests/fixtures/localizationStore.fixture.ts`
  - 키 생성 패턴 검증 데이터
  - 동기화 시나리오 테스트 데이터
  - 다국어, 특수문자, 엣지 케이스 샘플

**Tooling:**

- Playwright (E2E, Component 테스트)
- Vitest (Unit, Integration 테스트)
- @testing-library/react (컴포넌트 렌더링)

**Environment:**

- Node.js 18+
- TypeScript 5.8+
- React 19

---

## Quality Gate Criteria

### Pass/Fail Thresholds

- **P0 pass rate**: 100% (예외 없음)
- **P1 pass rate**: ≥95% (실패 시 승인 필요)
- **P2/P3 pass rate**: ≥90% (참고용)
- **High-risk mitigations**: 100% 완료 또는 승인된 면제

### Coverage Targets

- **Critical paths**: ≥80% (노드 선택, 편집, 저장/로드)
- **Security scenarios**: N/A (프론트엔드 단독 앱)
- **Business logic**: ≥70% (LocalizationStore, EditorStore)
- **Edge cases**: ≥50% (다중 선택, 타입 변환)

### Non-Negotiable Requirements

- [ ] 모든 P0 테스트 통과
- [ ] R-001 (PropertyPanel 버그) 수정 완료
- [ ] 데이터 마이그레이션 무손실 검증 (R-002)
- [ ] localStorage 복원 안정성 검증 (R-004)

---

## Mitigation Plans

### R-001: PropertyPanel이 구버전 데이터 구조 참조 (Score: 9)

**Mitigation Strategy:**

1. **즉시 수정** (2시간):
   ```typescript
   // PropertyPanel.tsx 72-73줄 수정
   // BEFORE:
   const currentSceneData = templateData?.[currentTemplate || ""]?.[currentScene || ""];
   const selectedNode = selectedNodeKey ? currentSceneData?.[selectedNodeKey] : undefined;

   // AFTER:
   const selectedNode = selectedNodeKey ? nodes[selectedNodeKey] : undefined;
   ```

2. **검증 테스트** (E2E):
   - 노드 클릭 → PropertyPanel에 올바른 데이터 표시
   - 텍스트 편집 → 실시간 업데이트 확인

**Owner:** DEV
**Timeline:** 즉시 (2시간)
**Status:** Planned
**Verification:** P0 테스트 2개 통과 (노드 선택, 텍스트 편집)

### R-002: 데이터 마이그레이션 손실 가능성 (Score: 6)

**Mitigation Strategy:**

1. **마이그레이션 로직 검증** (`projectDomain.ts:migrateToNewArchitecture`):
   - v2.0 샘플 데이터로 마이그레이션 테스트
   - 노드 개수, 연결 관계, 텍스트 내용 무손실 검증

2. **E2E 테스트**:
   - 구버전 JSON 로드 → 마이그레이션 → 새버전 JSON 저장
   - 데이터 일관성 검증 (노드, 연결, LocalizationStore)

**Owner:** QA
**Timeline:** 1주
**Status:** Planned
**Verification:** P0 테스트 2개 통과 (프로젝트 저장/로드)

### R-003: 노드 선택 후 속성 편집 불가 (Score: 6)

**Mitigation Strategy:**

1. **회귀 테스트 자동화** (Playwright):
   - 노드 생성 → 선택 → 텍스트 입력 → 저장 전체 플로우
   - 매 커밋마다 실행 (CI/CD 통합)

2. **조기 감지 체계**:
   - P0 테스트 실패 시 즉시 빌드 차단
   - Slack/Discord 알림

**Owner:** QA
**Timeline:** 1주
**Status:** Planned
**Verification:** CI/CD 파이프라인에 P0 테스트 통합

### R-004: persist 타입 호환성 문제 (Score: 6)

**Mitigation Strategy:**

1. **타입 검증** (`editorStore.ts:552-555`):
   - selectedNodeKeys가 Set이 아닌 경우 안전하게 변환
   - persist middleware 복원 후 타입 확인

2. **Unit 테스트**:
   - localStorage 저장 → 복원 → Set 타입 검증
   - Edge case: Array/Object로 저장된 경우 변환 확인

**Owner:** DEV
**Timeline:** 1주
**Status:** Planned
**Verification:** P2 테스트 2개 통과 (Persist 타입 복원)

---

## Assumptions and Dependencies

### Assumptions

1. v3.0 리팩토링 범위가 20개 파일, ~1000줄 변경으로 제한됨
2. 기존 localStorage 데이터는 v2.0 스키마 기준
3. 사용자 워크플로는 "노드 생성 → 편집 → 저장 → 로드" 순서

### Dependencies

1. Playwright 설치 및 설정 - Required by 2025-11-12
2. Vitest 설정 완료 - Required by 2025-11-12
3. v2.0 → v3.0 마이그레이션 샘플 데이터 준비 - Required by 2025-11-13

### Risks to Plan

- **Risk**: R-001 수정 시 추가 버그 발생 가능성
  - **Impact**: 테스트 일정 1-2일 지연
  - **Contingency**: 코드 리뷰 강화, 단위 테스트 먼저 작성 (TDD)

---

## Approval

**Test Design Approved By:**

- [ ] Product Manager: **______** Date: **______**
- [ ] Tech Lead: **______** Date: **______**
- [ ] QA Lead: **______** Date: **______**

**Comments:**

---

## Appendix

### Knowledge Base References

- `risk-governance.md` - Risk classification framework (6 categories, scoring)
- `test-levels-framework.md` - Test level selection (Unit/Integration/E2E)
- `test-priorities-matrix.md` - P0-P3 prioritization criteria

### Related Documents

- PRD: [prd.md](../../01-product/prd.md)
- Architecture: [architecture.md](../../02-architecture/architecture.md)
- Refactoring Commit: `e01c7d4` (v3.0 아키텍처 마이그레이션 완료)

### Critical Code Locations

**버그 발견 위치:**

- [PropertyPanel.tsx:72-73](../../../src/components/PropertyPanel.tsx#L72-L73) - templateData 참조 버그
- [editorStore.ts:552-555](../../../src/store/editorStore.ts#L552-L555) - persist 타입 변환
- [projectDomain.ts](../../../src/store/domains/projectDomain.ts) - 마이그레이션 로직

**테스트 대상 핵심 파일:**

- `src/components/PropertyPanel.tsx` - 노드 속성 편집 UI
- `src/components/Canvas.tsx` - 노드 선택 및 렌더링
- `src/store/editorStore.ts` - 통합 상태 관리
- `src/store/localizationStore.ts` - 키 동기화

---

**Generated by**: BMad TEA Agent - Test Architect Module
**Workflow**: `bmad/bmm/testarch/test-design`
**Version**: 4.0 (BMad v6)
