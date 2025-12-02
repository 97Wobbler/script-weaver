# STORY-015: InputDialogue 후손 정렬 버그 수정

**상태**: 📝 백로그

## 📋 개요

입력(InputDialogue) 노드에서 우클릭 컨텍스트 메뉴 또는 더블클릭으로 "후손 정렬"을 실행할 때, 특정 구조(조건 라우터와 연결된 경우)에서 정렬이 작동하지 않는 버그가 있습니다. 레이아웃 러너의 후손 탐색 로직을 수정하여 입력 노드도 다른 노드와 동일하게 후손 정렬이 되도록 합니다.

## 🎯 목표

- InputDialogue 노드에서도 후손 정렬 기능이 일관되게 동작하도록 수정
- `_findRelatedNodes`의 재귀 로직을 정리해, 조건 라우터를 경유하는 경우에도 올바르게 후손을 탐색

## 📝 상세 요구사항

1. **버그 재현 조건 정리**
   - 입력 노드의 `nextTarget`이 ConditionRouter 노드를 가리키는 구조
   - 입력 노드에서:
     - 우클릭 → 컨텍스트 메뉴 → 후손 정렬
     - 더블클릭 → 후손 정렬
   - 위 동작에서 레이아웃 변화가 일어나지 않음

2. **원인 분석 (가설)**
   - `_findRelatedNodes`에서 InputDialogue → ConditionRouter → 그 이후 자식 노드들로 이어지는 경로 탐색이 누락되었을 가능성
   - 특정 노드 타입에 대한 분기 처리 부족 또는 무한 루프 방지를 위한 가드로 인해 early return 발생 가능성

3. **수정 방향**
   - `_findRelatedNodes`에서 InputDialogue/ConditionRouter 관련 분기 로직을 명시적으로 보강
   - 이미 구현된 "후손 수집" 로직과 일관성 있게, 노드 타입별 아웃바운드 엣지를 모두 따라가도록 정리

## ✅ Acceptance Criteria

- [ ] 입력 노드에서 우클릭 → 후손 정렬 시, 조건 라우터를 포함한 후손 노드들이 올바르게 정렬된다.
- [ ] 입력 노드에서 더블클릭 → 후손 정렬 시에도 동일하게 정상 동작한다.
- [ ] 텍스트/선택지/씬/이벤트 노드의 기존 후손 정렬 동작에 회귀가 발생하지 않는다.

## 🔗 관련 문서

- `docs/03-implementation/todo.md` – 단기 계획: 입력 노드 후손 정렬 문제 해결
- `src/store/domains/layoutDomain.ts` – `_findRelatedNodes`
- `docs/epics.md` – Epic 10: 리팩터링 및 품질 개선

## 📅 예상 작업 시간

**1-2일**

## 📋 Tasks

- [ ] 1. 버그 재현 케이스 프로젝트/그래프 구성
- [ ] 2. `_findRelatedNodes` 및 관련 레이아웃 러너 로직 분석
- [ ] 3. InputDialogue/ConditionRouter 대응 분기 보강
- [ ] 4. 후손 정렬 동작 회귀 테스트 (모든 노드 타입)
