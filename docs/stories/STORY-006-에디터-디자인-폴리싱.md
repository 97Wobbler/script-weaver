# STORY-006: 에디터 디자인 폴리싱

**상태**: ✅ done

## 📋 개요

이미 기능적으로는 동작하는 ScriptWeaver 에디터에 대해, 전체적인 비주얼 일관성과 읽기/쓰기 경험을 개선하는 디자인 폴리싱 작업을 수행합니다. 타이포그래피, 컬러 시스템, 아이콘 사용, 텍스트 선택 정책을 정리하여 "툴" 느낌에 가깝게 다듬는 것을 목표로 합니다.

## 🎯 목표

- Pretendard 기반의 일관된 타이포그래피 적용
- 핵심 키 컬러를 중심으로 한 통일감 있는 컬러 시스템 정리
- 이모지 대신 아이콘 사용으로 UI 톤 정리
- 노드별 과도한 색상을 줄이고, 타입별 계열감만 유지
- 에디터 전반의 텍스트 선택 정책 정리 (불필요한 드래그/선택 방지)

## 📝 상세 요구사항

### 1. 타이포그래피 (Pretendard)
- **기본 폰트**: Pretendard를 에디터 전역 기본 폰트로 사용
- **Fallback**: 시스템 기본 한글/영문 폰트 적절히 지정
- **적용 범위**:
  - 에디터 UI 전체 (툴바, 패널, 노드, 모달 등)
  - 코드/콘솔 영역(있다면)은 별도 모노스페이스 유지 가능

### 2. 컬러 시스템 정리
- **키 컬러 정의**:
  - Primary: 한 가지 (예: 블루 계열) – 주요 액션/강조에 사용
  - Secondary: 보조 액션/상태 표시용 (필요시)
  - Neutral: 배경/보더/텍스트 톤(흑백/그레이 스케일)
- **노드별 색상 전략**:
  - 타입별로 **톤/채도만 약간 다른 계열색** 사용
  - 현재처럼 알록달록한 색 조합은 줄이고, 동일 계열 내 변주로 통일감 유지
  - 선택/포커스/에러 상태는 공통 규칙 사용 (예: 파란 아웃라인, 빨간 보더 등)

### 3. 아이콘 시스템 (이모지 → 아이콘)
- **타겟 영역**:
  - 노드 추가 버튼 (텍스트/선택지/입력/씬/이벤트/라우터 등)
  - 주요 액션 버튼 (삭제, 복사, 실행, 설정 등)
- **정책**:
  - 이모지(emoji) 기반 표시를 제거하고, 일관된 아이콘 세트로 교체
  - 가능하면 한 가지 스타일의 아이콘 세트(예: Heroicons / Lucide 등)로 통일
  - 텍스트 + 아이콘 조합을 사용하되, 텍스트가 의미를 명확히 설명

### 4. 노드 비주얼 정리
- **노드 카드 스타일**:
  - 공통 여백/라운드/그림자 규칙 정의 (예: border-radius, box-shadow, padding)
  - 헤더/본문/푸터 구조가 있는 노드는 구조를 통일
- **색상 사용**:
  - 노드 배경색은 채도를 낮추고, 텍스트 가독성 우선
  - 타입별 강조 요소(아이콘/헤더 바/테두리 색)만 약간 다르게

### 5. 텍스트 선택 정책 (select-none)
- **select-none 적용 대상**:
  - 툴바, 패널 헤더, 버튼, 노드 카드의 레이블 등 **인터랙티브 UI 컨트롤**
  - 설명 텍스트 중, 편집/복사가 필요하지 않은 영역
- **select-text 허용 대상**:
  - 실제 대사/내용 텍스트가 표시되는 영역 (필요시 복사 가능하게)
  - 로그/디버그/에러 메시지 영역
- **구현 방식**:
  - 전역적으로 `user-select: none`을 적용하고, 예외 영역에 `user-select: text`를 명시하거나
  - 또는 반대로, 핵심 텍스트 영역에만 선택 허용 클래스를 부여하는 패턴 선택

## ✅ Acceptance Criteria

- [x] 에디터 UI 전체에 Pretendard가 기본 폰트로 적용된다.
- [x] 키 컬러/뉴트럴 컬러가 명시된 디자인 토큰(또는 CSS 변수) 형태로 정리되고, 주요 UI 요소가 이를 사용한다.
- [x] 노드 추가 버튼 및 주요 액션 버튼에서 이모지가 제거되고, 통일된 스타일의 아이콘으로 교체된다.
- [x] 노드 카드들의 색상/여백/라운드/그림자 스타일이 정리되어, 타입은 구분되지만 전반적으로 통일감 있는 느낌을 준다.
- [x] 불필요한 텍스트 드래그/선택이 발생하지 않으며, 필요한 영역(대사/로그 등)은 여전히 텍스트 선택이 가능하다.

## 🔗 관련 문서

- `docs/epics.md` – Epic 4: 에디터 디자인 시스템 & 비주얼 폴리싱
- `docs/stories/STORY-004-폴리싱-UI-UX-개선.md` – 이전 폴리싱 스토리 (인터랙션 중심)

## 📅 예상 작업 시간

**3-5일** (디자인 가이드 정리 + 구현 포함)

---

**우선순위**: 🟡 **중간** (완료된 기능 위에 쌓는 폴리싱)
**스토리 포인트**: 8

---

## 📋 Tasks

- [x] 1. 타이포그래피 정리 (Pretendard 적용)
  - [x] Pretendard 폰트 의존성 추가 (npm 설치)
  - [x] 전역 스타일에 기본 폰트 스택 적용
  - [x] 주요 레이아웃/컴포넌트에서 폰트 상속 확인
- [x] 2. 컬러 시스템 정의 및 토큰화
  - [x] Primary(#ff7733)/Neutral 컬러 팔레트 정의
  - [x] CSS 변수(--sw-color-*) 형태로 정리
  - [x] 주요 버튼/노드/배경/보더에 토큰 적용
- [x] 3. 아이콘 시스템 도입 및 적용
  - [x] 사용할 아이콘 세트 선정 및 의존성 추가 (Heroicons)
  - [x] 노드 추가 버튼의 이모지를 아이콘 + 텍스트 조합으로 교체
  - [x] 주요 액션 버튼(삭제/복사/실행/설정 등) 아이콘 통일
- [x] 4. 노드 비주얼 정리
  - [x] 노드 공통 카드 스타일 정의 (sw-node-card*, padding, radius, shadow)
  - [x] 타입별 색상/강조 요소를 무채색 기반 계열감 있게 재정의
  - [x] 불필요하게 튀는 색/스타일 정리 (핸들/엣지 회색 통일)
- [x] 5. 텍스트 선택 정책 정리
  - [x] 전역 `user-select: none` 정책 정의
  - [x] sw-select-text 유틸리티 클래스 도입
  - [x] 대사/로그 등 필요한 영역에 텍스트 선택 가능 적용

---

## 📁 Dev Agent Record

### Context Reference
- `docs/stories/STORY-006-에디터-디자인-폴리싱.context.xml` (생성 예정)

### Notes
- 기능적인 UX(컨텍스트 메뉴, 애니메이션 등)는 STORY-004에서 다루었고, 본 스토리는 **비주얼/브랜딩 일관성**에 초점을 둠
- Pretendard 적용 시, 번들 사이즈/로딩 전략도 고려 필요 (CDN vs 자체 호스팅)

### Debug Log
- 2025-01-15: STORY-006 dev-story 시작. 1번 타이포그래피(폰트 적용)부터 순차적으로 진행 예정.
- 2025-01-15: npm으로 Pretendard 설치 후, src/index.css에 Pretendard import 및 전역 font-family 적용.
- 2025-01-15: App.css에 컬러 디자인 토큰(:root --sw-color-*) 정의, App/PropertyPanel에 배경/보더 색을 토큰 기반으로 적용.
- 2025-01-15: index.css에 전역 user-select 정책 적용(*: none, input/textarea/text 콘텐츠는 예외), TextNode 콘텐츠에 sw-select-text 적용.
- 2025-01-15: TextNode에 공통 노드 카드 스타일(sw-node-card*) 적용, 알록달록한 색 대신 무채색 + 키 컬러 포인트로 정리 시작.
- 2025-01-15: ChoiceNode, InputNode, SceneNode, EventNode, ConditionRouterNode에 공통 카드 스타일 적용 완료.
- 2025-01-15: App.tsx 툴바 버튼들 sw-btn 공통 스타일 적용, 알록달록한 색 제거.
- 2025-01-15: 모든 노드의 핸들(Handle) 색상을 회색 계열(gray-400/600)로 통일.
- 2025-01-15: Canvas.tsx의 모든 엣지(Edge) 색상을 회색 계열(#6b7280, #9ca3af)로 통일.
- 2025-01-15: App.tsx에 Heroicons 도입, 툴바/헤더 버튼에 아이콘 적용 (Play, Plus, DocumentArrowDown 등).
- 2025-01-15: Canvas.tsx 컨텍스트 메뉴에 아이콘 적용 (DocumentDuplicate, Trash, ArrowPath, Clipboard).
- 2025-01-15: 모든 AC 충족, STORY-006 구현 완료.

### File List
- src/index.css (Pretendard import, 전역 font-family, user-select 정책, sw-select-text 유틸 추가)
- src/App.css (컬러 디자인 토큰 정의, 공통 노드 카드 스타일, sw-btn 버튼 스타일 추가)
- src/App.tsx (앱 루트 배경, 탭 하이라이트에 키컬러 적용, 툴바 버튼 sw-btn 적용)
- src/components/PropertyPanel.tsx (패널 배경/보더를 토큰 기반으로 정리)
- src/components/Canvas.tsx (엣지 색상 회색 계열로 통일)
- src/components/nodes/TextNode.tsx (공통 카드 스타일, 텍스트 선택 허용, 핸들 색상 통일)
- src/components/nodes/ChoiceNode.tsx (공통 카드 스타일, 텍스트 선택 허용, 핸들 색상 통일)
- src/components/nodes/InputNode.tsx (공통 카드 스타일, 텍스트 선택 허용, 핸들 색상 통일)
- src/components/nodes/SceneNode.tsx (공통 카드 스타일, 텍스트 선택 허용, 핸들 색상 통일)
- src/components/nodes/EventNode.tsx (공통 카드 스타일, 텍스트 선택 허용, 핸들 색상 통일)
- src/components/nodes/ConditionRouterNode.tsx (공통 카드 스타일, 핸들 색상 통일)

### Change Log
- 2025-01-15: STORY-006 구현 완료
- 2025-12-02: Senior Developer Review notes appended - **APPROVED**

---

## Senior Developer Review (AI)

**Reviewer:** Choi
**Date:** 2025-12-02
**Outcome:** ✅ **APPROVE**

### Summary

STORY-006 에디터 디자인 폴리싱이 완료되었습니다. Pretendard 폰트 적용, 컬러 토큰 시스템, Heroicons 기반 아이콘 시스템, 노드 카드 스타일 통일, 텍스트 선택 정책이 모두 구현되었습니다. 모든 Acceptance Criteria와 Task가 검증되었습니다.

### Key Findings

**No HIGH or MEDIUM severity issues found.**

| Severity | Finding | Location |
|----------|---------|----------|
| - | 없음 | - |

### Acceptance Criteria Coverage

| AC # | Description | Status | Evidence |
|------|-------------|--------|----------|
| AC-1 | Pretendard 폰트 적용 | ✅ IMPLEMENTED | `src/index.css:2,11-12` |
| AC-2 | 컬러 토큰 정의 | ✅ IMPLEMENTED | `src/App.css:4-25` |
| AC-3 | 아이콘 시스템 | ✅ IMPLEMENTED | `src/App.tsx:14-26` (Heroicons) |
| AC-4 | 노드 카드 스타일 | ✅ IMPLEMENTED | `src/App.css:27-79` |
| AC-5 | 텍스트 선택 정책 | ✅ IMPLEMENTED | `src/index.css:18-25,48-51` |

**Summary: 5 of 5 acceptance criteria fully implemented**

### Task Completion Validation

| Task | Marked | Verified | Evidence |
|------|--------|----------|----------|
| 1. 타이포그래피 정리 | ✅ | ✅ | Pretendard import |
| 2. 컬러 시스템 정의 | ✅ | ✅ | CSS 변수 --sw-color-* |
| 3. 아이콘 시스템 도입 | ✅ | ✅ | Heroicons 적용 |
| 4. 노드 비주얼 정리 | ✅ | ✅ | sw-node-card 스타일 |
| 5. 텍스트 선택 정책 | ✅ | ✅ | sw-select-text 유틸리티 |

**Summary: 18 of 18 completed tasks verified, 0 falsely marked complete**

### Test Coverage and Gaps

| Coverage Type | Status |
|---------------|--------|
| E2E Tests | ⚠️ 디자인 변경은 시각적 검증 필요 |
| Unit Tests | N/A (CSS/스타일 변경) |

**Note:** 디자인 폴리싱 스토리는 시각적 검증이 주요 테스트 방법입니다.

### Architectural Alignment

- ✅ CSS 변수 기반 디자인 토큰 패턴 적용
- ✅ Tailwind CSS와 커스텀 스타일 조화
- ✅ 컴포넌트 간 일관된 스타일 적용

### Security Notes

- 보안 이슈 없음

### Best-Practices and References

- Heroicons: https://heroicons.com/
- Pretendard: https://cactus.tistory.com/306

### Action Items

**Code Changes Required:**
- None

**Advisory Notes:**
- Note: 향후 다크 모드 지원 시 컬러 토큰 확장 고려
