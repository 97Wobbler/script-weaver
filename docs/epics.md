# ScriptWeaver - Epic 및 스토리 정의

> **생성일**: 2025-01-13
> **프로젝트**: ScriptWeaver
> **상태**: Phase 4 - Implementation

---

## 📋 Epic 개요

| Epic | 주제 | 스토리 수 | 상태 |
|------|------|----------|------|
| Epic 1 | G-02 씬/이벤트 시스템 완성 | 2 | ✅ **완료** |
| Epic 2 | 사용자 경험 향상 | 3 | ✅ **완료** |
| Epic 3 | 폴리싱 및 UX 개선 | 1 | 📝 백로그 |

---

## Epic 1: G-02 씬/이벤트 시스템 완성

**목표**: 씬/이벤트 시스템의 마지막 미완성 기능들을 구현하여 G-02를 완료합니다.

**PRD 참조**: G-02 씬/이벤트 노드 시스템

### Story 1.1: Export JSON 구조 변경

**파일**: `docs/stories/STORY-000-Export-JSON-구조-변경.md`

- **설명**: Export JSON의 데이터 구조를 scenes/nodes 분리 형식으로 변경
- **스토리 포인트**: 5
- **우선순위**: 🔥 최우선 (STORY-001의 선행 작업)
- **상태**: ✅ **완료**

### Story 1.2: onEnter/onExit 연결 기능

**파일**: `docs/stories/STORY-001-onEnter-onExit-연결-기능.md`

- **설명**: 플로우 차트에서 노드 연결 관계를 기반으로 onEnter/onExit 자동 계산
- **스토리 포인트**: 8
- **우선순위**: 🔥 높음 (G-02 완성의 마지막 단계)
- **의존성**: Story 1.1 완료 후 진행
- **상태**: ✅ **완료**

---

## Epic 2: 사용자 경험 향상

**목표**: 기획자의 작업 효율을 높이는 핵심 기능들을 구현합니다.

**PRD 참조**: G-03 플로우 시뮬레이터, G-07 InputDialogue 노드

### Story 2.1: 플로우 시뮬레이터

**파일**: `docs/stories/STORY-002-플로우-시뮬레이터.md`

- **설명**: 대화 분기를 실제 게임처럼 플레이하며 검증할 수 있는 시뮬레이터
- **스토리 포인트**: 13
- **우선순위**: 🟡 중간
- **상태**: ✅ **완료** (2024-11-30)

### Story 2.2: InputDialogue 노드 UI

**파일**: `docs/stories/STORY-003-InputDialogue-노드-UI.md`

- **설명**: InputDialogue 노드 생성 및 편집 UI 구현
- **스토리 포인트**: 8
- **우선순위**: 🟡 중간
- **상태**: ✅ **완료**

### Story 2.3: ConditionRouterNode 노드 UI

**파일**: `docs/stories/STORY-005-ConditionRouterNode-노드-UI.md`

- **설명**: ConditionRouterNode 노드 생성 및 편집 UI 구현. 입력값 또는 플레이어 상태를 기반으로 조건부 분기를 수행하는 라우터 노드.
- **스토리 포인트**: 8-10
- **우선순위**: 🟡 중간
- **의존성**: Story 2.2 (InputDialogue) 완료 후 진행 권장 (독립적으로도 동작 가능)
- **상태**: ✅ **완료**

---

## Epic 3: 폴리싱 및 UX 개선

**목표**: MVP 완성 후 사용자 경험을 개선하는 폴리싱 작업을 수행합니다.

**PRD 참조**: Phase 3 폴리싱, 비기능 요건 - 접근성

### Story 3.1: 폴리싱 - UI/UX 개선

**파일**: `docs/stories/STORY-004-폴리싱-UI-UX-개선.md`

- **설명**: 노드 우클릭 메뉴, 장면 시작 노드 표시, 접근성 개선, 애니메이션
- **스토리 포인트**: 8
- **우선순위**: 🟢 낮음
- **상태**: 📝 계획됨

---

## 📊 진행 현황 요약

| 메트릭 | 값 |
|--------|-----|
| **총 Epic** | 3 |
| **총 Story** | 6 |
| **완료된 Story** | 5 (STORY-000, STORY-001, STORY-002, STORY-003, STORY-005) |
| **진행 중** | 0 |
| **백로그/drafted** | 1 (STORY-004) |
| **총 스토리 포인트** | 50-52 |
| **완료된 포인트** | 42-44 (84-88%) |

---

## 🎯 진행 현황

```
Epic 1 (G-02 완성) ✅
├── Story 1.1: Export JSON 구조 변경 ← ✅ 완료
└── Story 1.2: onEnter/onExit 연결   ← ✅ 완료

Epic 2 (사용자 경험) ✅
├── Story 2.1: 플로우 시뮬레이터    ← ✅ 완료
├── Story 2.2: InputDialogue 노드   ← ✅ 완료
└── Story 2.3: ConditionRouterNode ← ✅ 완료

Epic 3 (폴리싱)
└── Story 3.1: UI/UX 개선           ← 📝 drafted (다음 작업)
```

---

## 🐛 버그 수정 이력 (스토리 외)

| 일자 | 커밋 | 내용 |
|------|------|------|
| 2025-01-15 | `c00d0b0` | **BUG-002**: Text/Choice/Input 3종 노드 타입 변환 로직 수정 |
| 2025-01-15 | `7266165` | **UX 개선**: ConditionRouterNode 핸들 기반 연결로 전환 |
| 2025-01-15 | `873f72b` | **BUG-001**: Scene/Event/Router 노드 Del키 삭제 지원 |

---

**다음 작업 권장:**
- **STORY-004 (폴리싱 UI/UX 개선)**: Epic 3의 유일한 스토리, 우선순위 낮음

---

**작성자**: Bob (Scrum Master)
**최종 업데이트**: 2025-01-15
**리뷰어**: BMad Team
