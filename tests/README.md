# Script Weaver - Test Automation Suite

**v3.0 리팩토링 회귀 테스트**

이 테스트 스위트는 v3.0 아키텍처 마이그레이션 후 회귀 버그를 검증하기 위해 설계되었습니다.

---

## 📁 테스트 구조

```
tests/
├── smoke/                     # Smoke 테스트 (3개, 2분 실행)
│   ├── REFACTOR-V3-SMOKE-001.test.ts      # 노드 생성 가능 여부
│   ├── REFACTOR-V3-SMOKE-002.test.tsx     # PropertyPanel 렌더링
│   └── REFACTOR-V3-SMOKE-003.test.ts      # 프로젝트 저장/로드 기본 동작
│
├── e2e/                       # E2E 테스트 (Playwright)
│   ├── REFACTOR-V3-E2E-001.spec.ts        # 노드 선택 → PropertyPanel 표시 @p0
│   ├── REFACTOR-V3-E2E-002.spec.ts        # PropertyPanel 텍스트 편집 @p0
│   └── REFACTOR-V3-E2E-003.spec.ts        # 프로젝트 저장/로드 복원 @p0
│
├── integration/               # Integration 테스트 (Vitest)
│   └── REFACTOR-V3-INT-001.test.ts        # LocalizationStore 동기화 @p0
│
├── unit/                      # Unit 테스트 (Vitest)
│   └── REFACTOR-V3-COMP-001.test.tsx      # 씬/이벤트 노드 렌더링 @p0
│
├── fixtures/                  # 테스트 픽스처 (예정)
└── setup.ts                   # 테스트 설정
```

---

## 🚀 테스트 실행 방법

### 전체 테스트 실행

```bash
# 모든 테스트 (Smoke + Unit + Integration + E2E)
npm test

# Smoke 테스트만 (빠른 빌드 차단 검증)
npm run test:smoke

# Unit + Integration 테스트
npm run test:unit
npm run test:integration

# E2E 테스트만
npm run test:e2e
```

### 우선순위별 실행

```bash
# P0 테스트 (Smoke + E2E @p0 태그)
npm run test:p0

# P1 테스트 (E2E @p1 태그)
npm run test:p1
```

### UI 모드 실행

```bash
# Vitest UI (Unit/Integration)
npm run test:ui

# Playwright UI (E2E)
npm run test:e2e:ui

# Playwright Headed 모드 (브라우저 보면서 실행)
npm run test:e2e:headed
```

### 커버리지 측정

```bash
npm run test:coverage
```

---

## 📊 테스트 우선순위

### Smoke Tests (P0-Smoke) - 빌드 차단 검증

**실행 시점**: 매 커밋마다 (P0 이전)
**목표 시간**: <2분

| Test ID                   | 설명                         | 시간 |
| ------------------------- | ---------------------------- | ---- |
| REFACTOR-V3-SMOKE-001     | 노드 생성 가능 여부          | 30s  |
| REFACTOR-V3-SMOKE-002     | PropertyPanel 렌더링         | 30s  |
| REFACTOR-V3-SMOKE-003     | 프로젝트 저장/로드 기본 동작 | 1min |

### P0 Tests (Critical) - 핵심 경로 검증

**실행 시점**: 매 커밋마다 (Smoke 이후)
**목표 시간**: <10분

| Test ID               | 설명                                 | Level       | Risk Link   |
| --------------------- | ------------------------------------ | ----------- | ----------- |
| REFACTOR-V3-E2E-001   | 노드 선택 → PropertyPanel 표시       | E2E         | R-001, R-003|
| REFACTOR-V3-E2E-002   | PropertyPanel 텍스트 편집            | E2E         | R-001, R-003|
| REFACTOR-V3-E2E-003   | 프로젝트 저장/로드 복원              | E2E         | R-002, R-004|
| REFACTOR-V3-INT-001   | LocalizationStore 동기화             | Integration | R-008       |
| REFACTOR-V3-COMP-001  | 씬/이벤트 노드 렌더링                | Component   | R-006       |

---

## 🐛 발견된 주요 버그 (R-001)

**Critical Bug**: PropertyPanel이 구버전 데이터 구조 참조

**위치**: `src/components/PropertyPanel.tsx:72-73`

**문제**:
```typescript
// ❌ BAD (현재 코드)
const currentSceneData = templateData?.[currentTemplate || ""]?.[currentScene || ""];
const selectedNode = selectedNodeKey ? currentSceneData?.[selectedNodeKey] : undefined;
```

**수정**:
```typescript
// ✅ GOOD (수정 필요)
const selectedNode = selectedNodeKey ? nodes[selectedNodeKey] : undefined;
```

**증상**: 노드 선택 시 PropertyPanel이 비어있음

**회귀 방지 테스트**: `REFACTOR-V3-E2E-001`, `REFACTOR-V3-E2E-002`

---

## 🎯 Quality Gate 기준

### Pass/Fail Thresholds

- **Smoke pass rate**: 100% (예외 없음)
- **P0 pass rate**: 100% (예외 없음)
- **P1 pass rate**: ≥95% (실패 시 승인 필요)

### Coverage Targets

- **Critical paths**: ≥80% (노드 선택, 편집, 저장/로드)
- **Business logic**: ≥70% (LocalizationStore, EditorStore)

---

## 🛠️ 테스트 도구

### Playwright (E2E)

- **버전**: 1.56+
- **브라우저**: Chromium
- **설정**: `playwright.config.ts`

### Vitest (Unit/Integration)

- **버전**: 4.0+
- **환경**: happy-dom (lightweight DOM)
- **설정**: `vitest.config.ts`

### Testing Library

- **@testing-library/react**: 컴포넌트 렌더링
- **@testing-library/jest-dom**: 매처 확장

---

## 📝 테스트 작성 가이드

### Test ID 규칙

**Format**: `REFACTOR-V3-{LEVEL}-{SEQ}`

- **LEVEL**: SMOKE, E2E, INT, COMP, UNIT
- **SEQ**: 001부터 순차

**Example**: `REFACTOR-V3-E2E-001`

### 테스트 템플릿

```typescript
import { test, expect } from '@playwright/test';

/**
 * Test ID: REFACTOR-V3-E2E-XXX
 * Requirement: [요구사항 설명]
 * Test Level: E2E
 * Priority: P0
 * Risk Link: R-XXX
 * Notes: [추가 정보]
 */
test.describe('REFACTOR-V3-E2E-XXX: [제목] @p0', () => {
  test('should [기대 동작]', async ({ page }) => {
    // Given: [전제 조건]

    // When: [실행]

    // Then: [검증]
  });
});
```

---

## 🔍 트러블슈팅

### E2E 테스트 실패

**문제**: `baseURL http://localhost:5173 연결 실패`

**해결**:
```bash
# 개발 서버가 실행 중인지 확인
npm run dev

# 또는 별도 터미널에서 E2E 실행
npm run test:e2e
```

### Vitest 테스트 타임아웃

**문제**: 테스트가 느리게 실행됨

**해결**:
```typescript
// 개별 테스트 타임아웃 조정
test('slow test', async () => {
  // ...
}, { timeout: 10000 });
```

### PropertyPanel 테스트 실패

**원인**: R-001 버그 (templateData 참조)

**해결**: `src/components/PropertyPanel.tsx:72-73` 수정 후 재실행

---

## 📦 CI/CD 통합 (예정)

### GitHub Actions

```yaml
# .github/workflows/tests.yml
name: Regression Tests

on: [push, pull_request]

jobs:
  smoke:
    runs-on: ubuntu-latest
    steps:
      - run: npm ci
      - run: npm run test:smoke

  p0:
    needs: smoke
    runs-on: ubuntu-latest
    steps:
      - run: npm ci
      - run: npm run test:p0
```

---

## 📚 참고 문서

- [Test Design Document](../docs/test-design-refactoring-v3.0.md)
- [PRD](../docs/01-product/prd.md)
- [Architecture](../docs/02-architecture/architecture.md)

---

**Generated by**: BMad TEA Agent
**Version**: v3.0
**Last Updated**: 2025-11-09
