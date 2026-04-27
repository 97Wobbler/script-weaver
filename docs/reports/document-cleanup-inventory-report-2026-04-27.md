# Document Cleanup Inventory Report

작성일: 2026-04-27

## 조사 범위

`docs/` 하위 기존 문서 61개를 전수 조사했다. 이 보고서는 조사 결과를 남기기 위한 임시 리포트이며, 어떤 문서도 삭제하지 않았다.

후속 정리 적용: 2026-04-27에 삭제 없이 generated/stale/historical 문서를 `docs/archive/` 하위로 이동하고, `docs/README.md`와 주요 깨진 참조를 갱신했다. 아래의 "전체 파일별 판단" 표는 정리 전 원래 위치 기준으로 작성된 inventory다.

조사 기준:

- 파일 위치와 문서 구조
- 첫 헤딩/본문 요약
- 현재 코드/계획과의 정합성
- 중복 여부
- 깨진 참조 여부
- generated/context/report 성격 여부

## 요약 판단

### 보존 우선

현재 또는 향후 작업의 source of truth에 가깝다.

- `docs/03-implementation/zep-quiz-script-weaver-master-plan.md`
- `docs/03-implementation/zep-quiz-script-weaver-progress.yaml`
- `docs/02-architecture/data-model.md`
- `docs/04-reference/localization-key-policy.md`
- `docs/04-reference/end-node-model.md`
- `docs/04-reference/onshow-chip-model.md`
- `docs/04-reference/custom-metadata-schema.md`
- `docs/04-reference/versioning-and-collaboration.md`
- `docs/test-regression-checklist.md`
- `docs/epics.md`

### 보존하되 갱신 필요

프로젝트 이해에 중요하지만 현재 내용이 낡았거나 새 서버 중심 계획과 충돌한다.

- `docs/README.md`
- `docs/01-product/product-brief.md`
- `docs/01-product/prd.md`
- `docs/02-architecture/architecture.md`
- `docs/02-architecture/technical-decisions.md`
- `docs/03-implementation/features.md`
- `docs/03-implementation/task-log.md`
- `docs/stories/README.md`

주요 근거:

- `docs/README.md`와 여러 story가 정리 전에는 없는 파일 `docs/03-implementation/todo.md`를 참조했다.
- `docs/README.md`는 React 18을 링크하고, 실제 package와 architecture는 React 19.1.0 기준이다.
- `docs/01-product/prd.md`는 "프론트엔드-Only", "서버 API / DB out of scope", "서버 없는 SPA"를 전제로 하지만, 최신 마스터 플랜은 `script-weaver` 서버와 저장 인프라를 1차 목표로 둔다.
- `docs/02-architecture/architecture.md`는 "백엔드/데이터베이스 없음"을 전제로 하므로 서버 계획 반영이 필요하다.
- `docs/02-architecture/technical-decisions.md`는 React 18 결정을 기록하지만 현재 의존성은 React 19 계열이다.
- `docs/stories/README.md`는 STORY-000~002를 "계획됨"으로 표시하지만 `docs/sprint-status.yaml`과 `docs/epics.md`는 완료 또는 후속 상태를 기록한다.

### 아카이브 또는 제거 후보

현재 주요 작업의 source of truth가 아니고, generated output, 오래된 readiness/status, raw planning note, historical execution report 성격이 강하다. 바로 삭제하지 말고, 필요한 내용이 최신 문서에 흡수되었는지 확인한 뒤 정리한다.

- `docs/archive/planning/plan-1.md` ~ `plan-4.md`
- `docs/archive/bmad/bmm-readiness-assessment-2025-01-13.md`
- `docs/archive/bmad/bmm-workflow-status.yaml`
- `docs/archive/bmad/project-scan-report.json`
- `docs/archive/reports/dialogue-pipeline-compatibility-report-2026-04-26.md`
- `docs/stories/*.context.xml`
- `docs/archive/reports/test-execution-report.md`
- `docs/archive/reports/bug-fix-report.md`
- `docs/archive/reports/test-automation-summary.md`
- `docs/archive/reports/test-design-refactoring-v3.0.md`
- `docs/archive/reference/memo.md`

## 고위험 정리 포인트

1. 정리 전 `todo.md` 참조가 여러 곳에 남아 있었지만 실제 파일은 없었다.
   - 발견 위치: `docs/README.md`, `docs/01-product/product-brief.md`, `docs/stories/STORY-010`, `STORY-014`~`STORY-022`
   - 정리 결과: active 문서의 해당 참조를 `docs/epics.md`, ZEP Quiz master plan, archive 경로로 교체했다.
   - 판단: 최신 계획은 `docs/epics.md`, story 파일, ZEP Quiz master plan/progress YAML로 재정렬해야 한다.

2. "프론트엔드-only" 전제가 최신 서버 계획과 충돌한다.
   - 발견 위치: PRD, Architecture, 일부 story
   - 판단: 과거 MVP 전제와 미래 서버 전제를 구분해 문서화해야 한다.

3. BMad workflow/status와 story 상태가 서로 다르다.
   - `docs/archive/bmad/bmm-readiness-assessment-2025-01-13.md`는 story 5개와 sprint 없음이라고 기록한다.
   - `docs/epics.md`는 STORY-000~022 전체를 기록한다.
   - `docs/sprint-status.yaml`은 STORY-000~006 중심이다.
   - 판단: 현재도 BMad 파일을 사용할지 결정하지 않으면 혼란이 계속된다.

4. context XML은 story 본문과 상태가 어긋난다.
   - 예: `STORY-005` 본문은 done이지만 context XML은 drafted다.
   - 판단: 자동화가 더 이상 읽지 않는다면 제거 후보로 강하다.

5. historical test/report 문서가 현재 regression source와 섞여 있다.
   - `docs/test-regression-checklist.md`는 현행 체크리스트로 보존 가치가 높다.
   - `docs/archive/reports/test-execution-report.md`, `docs/archive/reports/bug-fix-report.md`, `docs/archive/reports/test-automation-summary.md`는 특정 시점 기록이다.
   - 판단: 현재 체크리스트에 필요한 내용만 흡수하고 reports/archive로 격리하거나 제거 가능하다.

## 전체 파일별 판단

| 위치 | 내용 요약 | 판단 | 근거 |
| --- | --- | --- | --- |
| `docs/01-product/goals-2026.md` | 2026년 제품 목표와 상위 로드맵. 대형 그래프, 협업, 번역 워크플로 등 장기 목표. | 보존하되 갱신 필요 | 장기 방향은 유용하지만 최신 ZEP Quiz 서버 중심 계획과의 관계가 아직 연결되지 않았다. |
| `docs/01-product/prd.md` | 프론트엔드-only Dialogue Editor MVP PRD. 데이터 모델, UX, 기술 스택, AC 포함. | 보존하되 대폭 갱신 | 제품 원형 설명은 중요하지만 서버/API/DB를 out of scope로 둔 전제가 최신 마스터 플랜과 충돌한다. |
| `docs/01-product/product-brief.md` | 제품 한 줄 요약, 페르소나, 핵심 가치, 당시 상태. | 보존하되 갱신 필요 | 신규 참여자용 브리프 가치가 있으나 "MVP Phase 완료, G-02 진행 중" 등 상태가 낡았고 없는 `todo.md`를 참조한다. |
| `docs/02-architecture/architecture.md` | SPA 구조, 기술 스택, 컴포넌트/상태관리 아키텍처. | 보존하되 갱신 필요 | 현재 클라이언트 구조 설명은 유용하지만 "백엔드/DB 없음" 전제가 서버 계획과 충돌한다. 서버 전환 전/후 아키텍처로 분리 필요. |
| `docs/02-architecture/data-model.md` | v3.0 DialogueTarget, 노드 타입, 데이터 구조 설명. | 보존 | 최신 schema와 story/reference 문서의 중심 계약으로 보인다. ZEP Quiz v3 adapter 계획에도 직접 필요하다. |
| `docs/02-architecture/technical-decisions.md` | 기술 선택과 트레이드오프 기록. | 보존하되 갱신 필요 | ADR 성격이라 보존 가치가 높지만 React 18 결정과 현재 React 19 의존성이 어긋난다. 서버 도입 결정도 추가 필요. |
| `docs/03-implementation/features.md` | 구현 기능 65개 테이블. | 보존하되 갱신 필요 | 기능 인벤토리로 유용하지만 실제 현재 UI/코드와 동기화 검증이 필요하다. 일부 위치 컴포넌트가 리팩터링 후 바뀌었을 수 있다. |
| `docs/03-implementation/task-log.md` | 과거 완료 작업 요약과 날짜별 작업 기록. | 보존 또는 아카이브 | 히스토리 가치는 있으나 현재 작업 지시 문서로 쓰기엔 오래됐다. 최신 작업 로그와 분리하는 편이 좋다. |
| `docs/03-implementation/zep-quiz-script-weaver-master-plan.md` | ZEP Quiz 연동 4-phase 마스터 플랜. | 보존 | 최신 실행 기준 문서다. AGENTS.md도 이 문서를 기준으로 지정한다. |
| `docs/03-implementation/zep-quiz-script-weaver-progress.yaml` | ZEP Quiz 마스터 플랜 진행 상태 추적 YAML. | 보존 | 작업 완료 시 업데이트해야 하는 추적 파일이다. |
| `docs/04-reference/custom-metadata-schema.md` | STORY-021용 커스텀 메타데이터 스키마 approval gate. | 보존 | metadata/event 확장과 ZEP Quiz v3 schema 지원에 재사용 가능하다. |
| `docs/04-reference/end-node-model.md` | 명시적 end node 모델과 editor/export/simulator 계약. | 보존 | Phase 4의 end node 실행 지원과 직접 연결된다. |
| `docs/04-reference/localization-key-policy.md` | LocalizationStore, export/import, key format 정책. | 보존 | legacy/v3 export, localizeKeys 생성과 직접 관련된다. |
| `docs/archive/reference/memo.md` | 임시 메모, 리팩터링/검증/레이아웃 아이디어 목록. | 제거 후보 | 내용 대부분이 story/epic/reference로 승격됐거나 중복된다. 남길 항목만 issue/story로 흡수 후 제거 가능하다. |
| `docs/04-reference/onshow-chip-model.md` | onShow chip list 모델과 simulator semantics 결정. | 보존 | event/onShow 확장 설계의 source of truth로 가치가 높다. |
| `docs/04-reference/versioning-and-collaboration.md` | project snapshot/version/collaboration 설계 참고. | 보존 | script-weaver 서버/source-of-truth 계획과 연결 가능하다. 서버 저장 모델 설계 시 재사용 가치가 높다. |
| `docs/README.md` | docs 인덱스와 문서 작성 가이드. | 보존하되 갱신 필요 | 인덱스 역할은 필요하지만 없는 `todo.md` 링크와 오래된 구조 설명이 있다. 새 master plan/progress tracker도 반영해야 한다. |
| `docs/archive/planning/plan-1.md` | 이벤트 노드/onEnter/onExit/onShow/onTrySkip 초기 raw planning. | 제거 후보 | 이미 archive이고, 결정 내용은 STORY-001, onShow reference, data model에 흡수된 것으로 보인다. |
| `docs/archive/planning/plan-2.md` | 이벤트/choice/input lifecycle 상세 답변 메모. | 제거 후보 | raw Q&A 성격이며 최신 reference 문서와 story로 대체 가능하다. |
| `docs/archive/planning/plan-3.md` | 로컬라이징 키 자동 할당과 tab 정책 메모. | 제거 후보 | 핵심 결정은 `localization-key-policy.md`에 정리되어 있어 중복이다. |
| `docs/archive/planning/plan-4.md` | PRD/현 구현 불일치 정리와 todo.md 정리 제안. | 아카이브 유지 또는 제거 후보 | 문서 정리 근거로 잠깐 유용하지만 이미 archive이며 최신 조사 후에는 제거 가능성이 높다. |
| `docs/archive/bmad/bmm-readiness-assessment-2025-01-13.md` | BMad implementation readiness 평가. | 제거 후보 | story 5개, sprint 없음 등 현재 상태와 맞지 않는다. 과거 기록 외 실행 가치가 낮다. |
| `docs/archive/bmad/bmm-workflow-status.yaml` | BMM methodology phase status. | 제거 후보 | 현재 실제 작업 추적은 sprint-status와 ZEP progress YAML로 분산되어 있고, BMM phase gate가 활성인지 불명확하다. |
| `docs/archive/reports/bug-fix-report.md` | v3.0 refactoring critical bug fix report. | 아카이브 또는 제거 후보 | 특정 시점의 수정 리포트다. 현재 코드 기준 검증 문서로 쓰기 어렵고, 필요한 이력만 task-log나 release note로 흡수 가능하다. |
| `docs/epics.md` | Epic 1~15와 STORY-000~022 정의, 우선순위. | 보존하되 갱신 필요 | 현행 backlog의 중심 문서다. 다만 최신 ZEP Quiz master plan과 우선순위를 연결해야 한다. |
| `docs/archive/bmad/project-scan-report.json` | 2025-01-13 deep scan machine report. 절대 경로 포함. | 제거 후보 | generated snapshot이고 오래된 `/Users/whchoi/dev/script-weaver` 경로를 포함한다. 최신 source of truth가 아니다. |
| `docs/refactor-plan-epic10.md` | Epic 10 refactor slice plan for Canvas/App/PropertyPanel. | 보존 또는 아카이브 | 구체적인 refactor approval plan이라 재사용 가능하다. 실제 리팩터링 완료 여부 확인 후 archive 판단. |
| `docs/archive/reports/dialogue-pipeline-compatibility-report-2026-04-26.md` | ZEP dialogue pipeline 초기 조사 및 Prism debate 보강. 상단 deprecated. | 제거 후보 또는 archive | 최신 master plan으로 대체됐고 상단에 deprecated가 명시됐다. 근거 자료가 필요하면 reports/archive로 보존, 아니면 제거 가능. |
| `docs/sprint-status.yaml` | story/epic 진행 상태 YAML. | 보존하되 갱신 필요 | STORY-000~006 일부만 관리한다. 계속 쓸 경우 STORY-007~022와 master plan 관계를 반영해야 한다. |
| `docs/stories/README.md` | stories 디렉토리 인덱스. | 보존하되 대폭 갱신 | STORY-000~004 중심으로 오래됐고 진행 상태도 낡았다. 제거보다 최신 인덱스로 재작성하는 편이 좋다. |
| `docs/stories/STORY-000-Export-JSON-구조-변경.md` | scenes/nodes 분리 export 구조 변경 story. | 보존 | v3 export 구조의 기원과 AC를 담는다. 최신 ZEP Quiz v3 adapter에도 맥락이 필요하다. |
| `docs/stories/STORY-001-onEnter-onExit-연결-기능.md` | onEnter/onExit callback 계산 및 표시 story. | 보존 | event lifecycle의 핵심 설계 근거다. |
| `docs/stories/STORY-002-플로우-시뮬레이터.md` | 플레이 모드/시뮬레이터 story. | 보존 | runtime/schema 검증에서 simulator 의미가 중요하다. |
| `docs/archive/story-context/STORY-003-InputDialogue-노드-UI.context.xml` | STORY-003 generated context XML. | 제거 후보 | 본문 story와 중복되고 generated status가 오래됐다. 자동화가 읽지 않으면 제거 가능하다. |
| `docs/stories/STORY-003-InputDialogue-노드-UI.md` | InputDialogue 노드 story, review 기록 포함. | 보존하되 상태 정리 | 구현/리뷰 기록과 미해결 follow-up이 있다. YAML/epics와 상태를 일치시켜야 한다. |
| `docs/archive/story-context/STORY-004-폴리싱-UI-UX-개선.context.xml` | STORY-004 generated context XML. | 제거 후보 | 본문 story에 완료 내용이 있고 XML은 generated duplicate다. |
| `docs/stories/STORY-004-폴리싱-UI-UX-개선.md` | UI/UX polishing story, done 상태. | 보존 또는 아카이브 | 완료 기록으로 가치가 있다. active backlog에서는 archive 가능하다. |
| `docs/archive/story-context/STORY-005-ConditionRouterNode-노드-UI.context.xml` | STORY-005 generated context XML. | 제거 후보 | 본문은 done인데 XML metadata는 drafted로 충돌한다. |
| `docs/stories/STORY-005-ConditionRouterNode-노드-UI.md` | ConditionRouterNode story, done 및 review 기록. | 보존 | condition-router는 ZEP Quiz 최신 schema 지원의 핵심이다. |
| `docs/archive/story-context/STORY-006-에디터-디자인-폴리싱.context.xml` | STORY-006 generated context XML. | 제거 후보 | 본문 story와 중복되는 generated context다. |
| `docs/stories/STORY-006-에디터-디자인-폴리싱.md` | editor design polishing story, review 상태. | 보존 또는 아카이브 | UI 히스토리로는 유용하나 active plan과 직접 연결되지는 않는다. 상태 정리 필요. |
| `docs/stories/STORY-007-시뮬레이터-새탭-모드.md` | simulator 새 탭/BroadcastChannel 동기화 backlog. | 보존 | simulator 개선 backlog로 남길 가치가 있다. 서버 계획과 직접 충돌하지 않는다. |
| `docs/stories/STORY-008-Undo-Redo-복구.md` | Undo/Redo 복구 backlog. | 보존 | editor 안정성 작업으로 유효하다. |
| `docs/stories/STORY-009-출력-속도-제어.md` | text speed/pause tag runtime story. | 보존 | runtime 표현력 확장 backlog로 유효하다. |
| `docs/stories/STORY-010-로컬라이징-탭-고도화.md` | localization tab UX 고도화 backlog. | 보존하되 참조 수정 | 유효한 backlog지만 없는 `todo.md`를 참조한다. |
| `docs/stories/STORY-011-Export-스키마-재정의.md` | runtime export schema 재정의 story. | 보존하되 master plan과 병합 검토 | ZEP Quiz legacy/v3 dual publish와 겹친다. 삭제보다 master plan Phase 1~3으로 통합하는 편이 좋다. |
| `docs/stories/STORY-012-코드베이스-리팩터링.md` | codebase refactor backlog. | 보존 | 구조 개선 backlog로 유효하다. `refactor-plan-epic10.md`와 연결되어 있다. |
| `docs/stories/STORY-013-회귀-테스트-플랜.md` | regression test plan story. | 보존하되 상태 정리 | `docs/test-regression-checklist.md`가 실물 산출물로 보인다. story 상태를 done 또는 archive로 정리할 수 있다. |
| `docs/stories/STORY-014-씬-이벤트-키-중복-방지.md` | scene/event key uniqueness backlog. | 보존하되 참조 수정 | 데이터 무결성 작업으로 유효하지만 없는 `todo.md`를 참조한다. |
| `docs/stories/STORY-015-입력-노드-후손-정렬-버그.md` | input descendants layout bug backlog. | 보존하되 참조 수정 | 구체적인 버그 story로 유효하지만 없는 `todo.md`를 참조한다. |
| `docs/stories/STORY-016-로컬라이징-키-네이밍-개선.md` | localization key naming backlog. | 보존하되 reference와 동기화 | `localization-key-policy.md`가 이미 정책을 담고 있어 story 상태 정리가 필요하다. |
| `docs/stories/STORY-017-onShow-칩-UX-개선.md` | onShow chip UX backlog. | 보존하되 reference와 동기화 | `onshow-chip-model.md`가 approval decision을 담고 있으므로 story에 반영 필요. |
| `docs/stories/STORY-018-전역-lint-any-정리-2차.md` | lint/any cleanup backlog. | 보존 | 코드 품질 backlog로 유효하다. |
| `docs/stories/STORY-019-명시적-종료-노드.md` | explicit end node backlog. | 보존하되 reference와 동기화 | `end-node-model.md`가 계약을 이미 정의한다. story 상태를 다음 작업 가능 상태로 정리할 수 있다. |
| `docs/stories/STORY-020-콜백-키-CRUD-페이지.md` | callback key CRUD/search backlog. | 보존하되 ZEP plan과 연결 | ZEP Quiz callback handoff와 관련이 크다. 없는 `todo.md` 참조만 수정 필요. |
| `docs/stories/STORY-021-커스텀-메타데이터-시스템.md` | custom metadata backlog. | 보존하되 reference와 동기화 | `custom-metadata-schema.md`가 상세 스키마를 제공한다. |
| `docs/stories/STORY-022-버전-관리-및-협업.md` | version/collaboration design backlog. | 보존하되 ZEP plan과 연결 | 서버/source-of-truth 계획과 맞닿아 있으므로 보존 가치가 높다. |
| `docs/archive/reports/test-automation-summary.md` | test automation setup completion report. | 아카이브 또는 제거 후보 | 특정 시점 완료 보고서다. 현행 테스트 실행 기준은 `test-regression-checklist.md`가 더 적합하다. |
| `docs/archive/reports/test-design-refactoring-v3.0.md` | v3.0 refactor regression test design. | 아카이브 또는 제거 후보 | 설계 리포트로는 가치가 있으나 현행 체크리스트와 중복된다. 남길 내용은 checklist로 흡수 가능하다. |
| `docs/archive/reports/test-execution-report.md` | v3.0 refactor test execution result. | 제거 후보 | 과거 실패/통과 결과 기록이다. 현재 브랜치 상태를 보장하지 않으므로 active docs에서 제거 가능하다. |
| `docs/test-regression-checklist.md` | 현행 regression test checklist와 실행 명령. | 보존 | 실제 merge 전 검증 절차 문서로 유효하다. |

## 추천 정리 순서

1. `docs/README.md`를 먼저 고친다.
   - 없는 `todo.md` 링크 제거
   - ZEP Quiz master plan/progress tracker 추가
   - active/reference/archive/reports 구분 명시

2. generated/stale 파일을 archive/remove 후보로 확정한다.
   - `docs/stories/*.context.xml`
   - `docs/archive/bmad/project-scan-report.json`
   - `docs/archive/bmad/bmm-readiness-assessment-2025-01-13.md`
   - `docs/archive/bmad/bmm-workflow-status.yaml`

3. product/architecture 문서를 최신 방향으로 개정한다.
   - MVP frontend-only와 future server mode를 분리
   - ZEP Quiz server/source-of-truth 계획 반영

4. story 상태 체계를 하나로 정한다.
   - `docs/epics.md`
   - `docs/sprint-status.yaml`
   - `docs/stories/README.md`
   - 이 세 파일의 상태를 맞춘다.

5. historical report/test 문서를 archive로 보낼지 제거할지 결정한다.
   - 보존이 필요한 결론은 `test-regression-checklist.md`, `task-log.md`, reference 문서로 흡수한다.

## 삭제 전 확인 질문

실제 삭제 전에 아래 결정을 먼저 내려야 한다.

1. BMad workflow/status 파일을 계속 사용할 것인가?
2. story context XML을 읽는 자동화가 아직 있는가?
3. 과거 테스트 리포트를 release/history 목적으로 남겨야 하는가?
4. `docs/archive/planning` raw notes를 git history만으로 대체해도 되는가?
5. 기존 frontend-only PRD를 "legacy MVP PRD"로 남길지, 새 PRD로 덮어쓸지?
