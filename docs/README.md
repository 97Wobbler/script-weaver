# ScriptWeaver Docs

최종 업데이트: 2026-04-27

이 디렉토리는 ScriptWeaver의 제품 정의, 아키텍처, 구현 계획, reference 계약, backlog/story, 조사 리포트, historical archive를 분리해 관리한다.

## Active Documents

### Product

- [Product Brief](./01-product/product-brief.md): 제품 개요, 페르소나, 가치 제안.
- [PRD](./01-product/prd.md): 기존 frontend-only MVP 요구사항. 서버 중심 계획과 충돌하는 부분은 개정 필요.
- [2026 Product Goals](./01-product/goals-2026.md): 장기 제품 목표.

### Architecture

- [Architecture](./02-architecture/architecture.md): 현재 SPA 중심 구조. 서버/source-of-truth 계획 반영 필요.
- [Data Model](./02-architecture/data-model.md): v3 dialogue/node schema의 핵심 계약.
- [Technical Decisions](./02-architecture/technical-decisions.md): 기술 결정 로그. React 19 및 서버 도입 ADR 추가 필요.

### Implementation

- [Features](./03-implementation/features.md): 구현 기능 인벤토리.
- [Task Log](./03-implementation/task-log.md): 과거 완료 작업 기록.
- [ZEP Quiz Script Weaver Master Plan](./03-implementation/zep-quiz-script-weaver-master-plan.md): ZEP Quiz 연동의 최신 실행 기준.
- [ZEP Quiz Script Weaver Progress](./03-implementation/zep-quiz-script-weaver-progress.yaml): 마스터 플랜 진행 상태 추적 파일.

### Reference

- [Custom Metadata Schema](./04-reference/custom-metadata-schema.md)
- [End Node Model](./04-reference/end-node-model.md)
- [Localization Key Policy](./04-reference/localization-key-policy.md)
- [onShow Chip Model](./04-reference/onshow-chip-model.md)
- [Versioning and Collaboration](./04-reference/versioning-and-collaboration.md)

### Planning And Backlog

- [Epics](./epics.md): STORY-000~022와 epic 단위 backlog.
- [Sprint Status](./sprint-status.yaml): 기존 story 진행 상태. 범위가 STORY-000~006 중심이라 갱신 필요.
- [Stories](./stories/): 개별 story 문서. 인덱스는 [stories/README.md](./stories/README.md)에 있다.
- [Regression Test Checklist](./test-regression-checklist.md): merge 전 검증 기준.
- [Epic 10 Refactor Plan](./refactor-plan-epic10.md): Canvas/App/PropertyPanel 리팩터링 승인 계획.

### Reports

- [Document Cleanup Inventory Report](./reports/document-cleanup-inventory-report-2026-04-27.md): 문서 정리 전수조사 리포트.

## Archive

`docs/archive/`는 현재 실행 기준이 아닌 historical/generated 문서를 보관한다. 삭제 대신 이동해 추적성을 유지한다.

- `archive/bmad/`: BMad readiness/status, project scan snapshot.
- `archive/planning/`: raw planning notes.
- `archive/reference/`: reference로 승격되지 않은 임시 메모.
- `archive/reports/`: 과거 테스트/버그/조사 리포트와 deprecated report.
- `archive/story-context/`: generated story context XML.

## Reading Paths

신규 참여자:

1. [Product Brief](./01-product/product-brief.md)
2. [Architecture](./02-architecture/architecture.md)
3. [Data Model](./02-architecture/data-model.md)
4. [Epics](./epics.md)

ZEP Quiz 연동 작업자:

1. [ZEP Quiz Script Weaver Master Plan](./03-implementation/zep-quiz-script-weaver-master-plan.md)
2. [ZEP Quiz Script Weaver Progress](./03-implementation/zep-quiz-script-weaver-progress.yaml)
3. [Data Model](./02-architecture/data-model.md)
4. [Localization Key Policy](./04-reference/localization-key-policy.md)
5. [Regression Test Checklist](./test-regression-checklist.md)

문서 정리 작업자:

1. [Document Cleanup Inventory Report](./reports/document-cleanup-inventory-report-2026-04-27.md)
2. 이 README
3. [Epics](./epics.md)
4. [stories/README.md](./stories/README.md)

## Maintenance Rules

- 주요 작업 기준 문서는 active 위치에 둔다.
- 특정 시점 실행 결과, generated context, deprecated 조사 문서는 archive로 이동한다.
- ZEP Quiz master plan의 작업을 완료하거나 상태가 바뀌면 [progress YAML](./03-implementation/zep-quiz-script-weaver-progress.yaml)을 함께 업데이트한다.
- 문서 링크는 실제 존재하는 파일만 가리킨다. 없는 `todo.md` 같은 placeholder 링크를 만들지 않는다.
- 제품/아키텍처 문서에서 과거 frontend-only MVP 전제와 future server/source-of-truth 전제를 구분한다.
